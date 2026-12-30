// 予測・提案の計算（次回の使用候補・相性の見込み・相手デッキの分布）。2026-12-21 作り直し（ユーザー指示「使用率のグラフやAI対戦などで精度を上げて作り直して」）。
// 画面（BattleRecord.jsx）からも、過去の記録で精度を測る道具（tools/predict-backtest.mjs）からも使う純粋な関数だけ。
//
// しくみ
// - 相性：①自分の記録ぜんぶから「デッキの地力」と「自分の腕（記録した側の勝ちやすさ）」を推定（重みつきロジスティック回帰＝Bradley-Terry）
//   ②その見込みを土台に、その組み合わせの実際の記録・取りこんだ相性・CPUどうしの対戦結果を足して寄せる（記録が少ない組は土台に近く、多い組は記録に近い）。
//   記録は新しいほど重く見る。名前の表記ゆれ（全角半角・空白・記号）は同じデッキとして数える。
// - 相手デッキの分布：自分の記録（新しいほど重い）＋取りこんだ週間使用率＋DUEL HUB のCS入賞の割合（tier-lists.json）＋全期間の記録を少し。
// - 使用候補：分布 × 相性 の期待勝率に、確からしさ（誤差の幅）をつける。
// 重さなどの数（PRED）は、過去の記録で「その日より前のデータだけで予想 → 実際と照合」をくり返して決めた（tools/predict-backtest.mjs）。

export const PRED = {
  halfLifeDays: 30, // 相性の記録の重みが半分になる日数
  lambda: 8, // デッキの地力を 0 に寄せる強さ（記録が少ないデッキの地力を大きく出しすぎない）
  pairK: 2, // 組み合わせの記録が何戦ぶんあれば土台と半々か
  reverseW: 0.3, // 相手として当たった記録（自分が使っていない側）を、そのデッキを使う時の相性に使う重み
  extW: 1, // 取りこんだ相性（日付なし）の1戦の重み
  cpuW: 0.2, // CPUどうしの対戦の1戦の重み（CPU の強さはまだ人ほど確かでないので軽く）
  cpuMax: 3, // CPUの対戦から足すのは最大何戦ぶんまで（15試合で上限。貯まるほど重くなる）
  simW: 0.5, // 似たデッキの記録の重み
  catLogit: 0.3, // 型（アグロ・ソリティア・コントロール）の三すくみ
  oppHalfLife: 5, // 相手デッキの分布：自分の記録の重みが半分になる日数
  extN: 40, // 取りこんだ週間使用率1週ぶんを何戦ぶんとして数えるか
  extHalfLife: 5, // 取りこんだ使用率の重みが半分になる日数
  tierN: 30, // DUEL HUB の入賞の割合を何戦ぶんとして数えるか
  baseN: 1, // 直近の長めの記録を何戦ぶん混ぜるか
  baseDays: 120, // その「長め」の日数
  extLagDays: 0,
};

const DAY = 864e5;
const CATEGORY_ADVANTAGE = { アグロ: "ソリティア", ソリティア: "コントロール", コントロール: "アグロ" };

// 表記ゆれをそろえた名前
export function canonDeck(n) {
  return String(n || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･\-_/＆&+＋()（）]/g, "");
}

// 名前の近さ（0〜1）。BattleRecord.jsx の deckNameSimilarity と同じ考え方
export function deckSim(a, b) {
  const na = canonDeck(a);
  const nb = canonDeck(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (Math.min(na.length, nb.length) >= 3 && (na.includes(nb) || nb.includes(na))) return 0.8;
  if (na.length < 2 || nb.length < 2) return 0;
  const grams = (t) => {
    const m = {};
    for (let i = 0; i < t.length - 1; i++) {
      const g = t.slice(i, i + 2);
      m[g] = (m[g] || 0) + 1;
    }
    return m;
  };
  const ga = grams(na);
  const gb = grams(nb);
  let inter = 0;
  let tot = 0;
  Object.keys(ga).forEach((g) => {
    inter += Math.min(ga[g], gb[g] || 0);
    tot += ga[g];
  });
  Object.keys(gb).forEach((g) => {
    tot += gb[g];
  });
  return tot ? (2 * inter) / tot : 0;
}

const sig = (x) => 1 / (1 + Math.exp(-x));
const logit = (p) => Math.log(Math.max(1e-4, Math.min(1 - 1e-4, p)) / (1 - Math.max(1e-4, Math.min(1 - 1e-4, p))));
const tms = (d) => {
  const t = new Date(d).getTime();
  return Number.isFinite(t) ? t : 0;
};

// 表示名：いちばん多く出てきた書き方。canon：名前 → 同じデッキの印（src/deckNames.js の keyOf。なければ表記ゆれだけそろえる）
function nameBook(canon = canonDeck) {
  const cnt = {};
  return {
    add(n, w = 1) {
      const k = canon(n);
      if (!k) return k;
      if (!cnt[k]) cnt[k] = {};
      const raw = String(n).trim();
      cnt[k][raw] = (cnt[k][raw] || 0) + w;
      return k;
    },
    name(k) {
      const m = cnt[k];
      if (!m) return k;
      return Object.keys(m).sort((a, b) => m[b] - m[a])[0];
    },
    keys: () => Object.keys(cnt),
  };
}

// ---------------------------------------------------------------- 相性
// matches：自分の記録、opt：{ now, externalMatchups, cpu: [{ my, opp, w, l }], categories: {名前: 型}, similars: {名前: [名前]}, params }
export function fitMatchupModel(matches, opt = {}) {
  const P = { ...PRED, ...(opt.params || {}) };
  const now = opt.now != null ? opt.now : Date.now();
  const canon = (opt.names && opt.names.keyOf) || canonDeck; // 呼び名だけ変わったデッキ（アビス → クローシスアビス）の記録は、合わせて見る
  const book = nameBook(canon);
  const games = [];
  // 新しさの重みは「いちばん新しい記録」から測る（しばらく記録していなくても、記録どうしの重みの比は変えない）
  let latest = 0;
  (matches || []).forEach((m) => {
    const t = tms(m.date);
    if (t <= now && t > latest) latest = t;
  });
  (matches || []).forEach((m) => {
    const my = (m.myDeck || "").trim();
    const op = (m.opponentDeck || "").trim();
    if (!my || !op) return;
    if (m.result !== "win" && m.result !== "lose") return;
    const t = tms(m.date);
    if (t > now) return;
    const age = Math.max(0, (latest - t) / DAY);
    const r = Math.pow(0.5, age / P.halfLifeDays);
    const x = book.add(my, r);
    const y = book.add(op, r);
    games.push({ x, y, o: m.result === "win" ? 1 : 0, w: r, user: true });
  });
  (opt.externalMatchups || []).forEach((e) => {
    const my = (e.myDeck || "").trim();
    const op = (e.opponentDeck || "").trim();
    if (!my || !op || canon(my) === canon(op)) return;
    const win = +e.win || 0;
    const lose = +e.lose || 0;
    if (win + lose <= 0) return;
    const x = book.add(my, P.extW);
    const y = book.add(op, P.extW);
    if (win) games.push({ x, y, o: 1, w: win * P.extW, user: false });
    if (lose) games.push({ x, y, o: 0, w: lose * P.extW, user: false });
  });

  // CPUどうしの対戦（環境デッキどうし・自分のデッキ対環境）も地力の推定に入れる（1戦 cpuW の重み。貯まるほど効く）
  (opt.cpu || []).forEach((c) => {
    const w = +c.w || 0;
    const l = +c.l || 0;
    if (!c.my || !c.opp || canon(c.my) === canon(c.opp) || w + l <= 0) return;
    const x = book.add(c.my, 0.001);
    const y = book.add(c.opp, 0.001);
    if (w) games.push({ x, y, o: 1, w: w * P.cpuW, user: false, cpu: true });
    if (l) games.push({ x, y, o: 0, w: l * P.cpuW, user: false, cpu: true });
  });

  // ① 地力 s と自分の腕 h（重みつきロジスティック回帰。L2 で 0 に寄せる）
  const decks = book.keys();
  const idx = {};
  decks.forEach((k, i) => (idx[k] = i));
  const s = new Float64Array(decks.length);
  let h = 0;
  const own = games.filter((g) => g.user);
  const ownW = own.reduce((a, g) => a + g.w, 0);
  if (ownW > 0) h = logit((own.reduce((a, g) => a + g.w * g.o, 0) + 1) / (ownW + 2));
  // 対角のニュートン法（各デッキの地力を、そのデッキの試合の重みに合わせた歩幅で直す）
  for (let it = 0; it < 60 && games.length; it++) {
    const gs = new Float64Array(decks.length);
    const hs = new Float64Array(decks.length);
    let gh = 0;
    let hh = 0;
    games.forEach((g) => {
      if (g.x === g.y) return;
      const p = sig((g.user ? h : 0) + s[idx[g.x]] - s[idx[g.y]]);
      const e = (p - g.o) * g.w;
      const q = p * (1 - p) * g.w;
      gs[idx[g.x]] += e;
      gs[idx[g.y]] -= e;
      hs[idx[g.x]] += q;
      hs[idx[g.y]] += q;
      if (g.user) {
        gh += e;
        hh += q;
      }
    });
    let move = 0;
    for (let i = 0; i < s.length; i++) {
      const d = (0.8 * (gs[i] + P.lambda * s[i])) / (hs[i] + P.lambda);
      s[i] -= d;
      move = Math.max(move, Math.abs(d));
    }
    if (hh > 0) h -= (0.8 * gh) / (hh + 0.1);
    if (move < 1e-4) break;
  }
  const str = {};
  decks.forEach((k, i) => (str[k] = s[i]));

  // ② 組み合わせごとの記録（X を使って Y と当たったときに X が勝つ向き）
  const pair = {};
  const addP = (x, y, win, w) => {
    const k = `${x}\u0000${y}`;
    if (!pair[k]) pair[k] = { w: 0, n: 0, raw: 0, rawW: 0 };
    pair[k].w += win * w;
    pair[k].n += w;
  };
  games.forEach((g) => {
    if (g.x === g.y || g.cpu) return;
    if (g.user) {
      addP(g.x, g.y, g.o, g.w);
      addP(g.y, g.x, 1 - g.o, g.w * P.reverseW);
      const k = `${g.x}\u0000${g.y}`;
      pair[k].raw += 1;
      pair[k].rawW += g.o;
    } else {
      addP(g.x, g.y, g.o, g.w);
      addP(g.y, g.x, 1 - g.o, g.w);
    }
  });
  const cpu = {};
  (opt.cpu || []).forEach((c) => {
    const x = canon(c.my);
    const y = canon(c.opp);
    const n = (+c.w || 0) + (+c.l || 0);
    if (!x || !y || x === y || !n) return;
    // 両方の向きに入れる（Y から見ると勝ち負けが逆）
    const add = (k, w, l) => {
      const o = cpu[k] || { w: 0, l: 0 };
      o.w += w;
      o.l += l;
      cpu[k] = o;
    };
    add(`${x}\u0000${y}`, +c.w || 0, +c.l || 0);
    add(`${y}\u0000${x}`, +c.l || 0, +c.w || 0);
  });
  const cats = {};
  Object.entries(opt.categories || {}).forEach(([n, c]) => c && (cats[canon(n)] = c));
  const sims = {};
  Object.entries(opt.similars || {}).forEach(([n, l]) => Array.isArray(l) && l.length && (sims[canon(n)] = l.map(canon)));

  const prior = (x, y) => {
    let z = h + (str[x] || 0) - (str[y] || 0);
    const cx = cats[x];
    const cy = cats[y];
    if (cx && cy) {
      if (CATEGORY_ADVANTAGE[cx] === cy) z += P.catLogit;
      else if (CATEGORY_ADVANTAGE[cy] === cx) z -= P.catLogit;
    }
    return sig(z);
  };

  // X（自分が使う）が Y に勝つ見込み。→ { p(0〜1), n（その組の実際の記録の数）, nEff（重みつきの根拠の量）, cpu（CPU の試合数）, prior }
  const rate = (myName, oppName) => {
    const x = canon(myName);
    const y = canon(oppName);
    if (!x || !y) return { p: sig(h), n: 0, nEff: 0, cpu: 0, prior: sig(h) };
    if (x === y) return { p: sig(h), n: 0, nEff: 0, cpu: 0, prior: sig(h) };
    const p0 = prior(x, y);
    let W = 0;
    let N = 0;
    const d = pair[`${x}\u0000${y}`];
    if (d) {
      W += d.w;
      N += d.n;
    }
    if ((!d || d.n < 1) && sims[y]) {
      sims[y].forEach((sy) => {
        const ds = pair[`${x}\u0000${sy}`];
        if (ds && ds.n > 0) {
          W += ds.w * P.simW;
          N += ds.n * P.simW;
        }
      });
    }
    const c = cpu[`${x}\u0000${y}`];
    let cg = 0;
    if (c) {
      cg = c.w + c.l;
      const cn = Math.min(P.cpuMax, cg * P.cpuW);
      W += cn * ((c.w + 0.5) / (cg + 1));
      N += cn;
    }
    const p = (W + P.pairK * p0) / (N + P.pairK);
    return { p, n: d ? d.raw : 0, wins: d ? d.rawW : 0, nEff: N, cpu: cg, prior: p0 };
  };
  return { rate, h, strength: str, name: (k) => book.name(k), decks, canon };
}

// ---------------------------------------------------------------- 相手デッキの分布
// 次に当たりそうな相手デッキの割合。→ [{ name, share(0〜1), src: { own, ext, tier } }]（多い順）
// opt：{ now, externalMeta, tier（tier-lists.json）, params, knownNames（表示に使う名前。自分の記録にある名前に寄せる）, names（src/deckNames.js の deckNames。呼び名のちがいをつなぐ） }
export function forecastOpponents(matches, opt = {}) {
  const P = { ...PRED, ...(opt.params || {}) };
  const now = opt.now != null ? opt.now : Date.now();
  const names = opt.names || null, canon = (names && names.keyOf) || canonDeck;
  const book = nameBook(canon);
  const acc = {};
  const add = (name, w, src) => {
    if (!(w > 0)) return;
    const k = book.add(name, w);
    if (!k) return;
    if (!acc[k]) acc[k] = { w: 0, own: 0, ext: 0, tier: 0, base: 0 };
    acc[k].w += w;
    acc[k][src] += w;
  };
  const past = (matches || []).filter((m) => (m.opponentDeck || "").trim() && tms(m.date) <= now);
  past.forEach((m) => {
    const age = (now - tms(m.date)) / DAY;
    add(m.opponentDeck, Math.pow(0.5, age / P.oppHalfLife), "own");
  });
  // 直近の長め（baseDays 日）の記録を、ならして少しだけ混ぜる（その日たまたま当たらなかったデッキも残す）
  const recentBase = past.filter((m) => now - tms(m.date) <= P.baseDays * DAY);
  if (recentBase.length && P.baseN > 0) {
    recentBase.forEach((m) => add(m.opponentDeck, P.baseN / recentBase.length, "base"));
  }
  // 取りこんだ週間使用率（週ごとに合計を1に直す）
  const byWeek = {};
  (opt.externalMeta || []).forEach((e) => {
    if (!e || !e.weekKey || !e.deckType || !(+e.percentage > 0)) return;
    const t = tms(e.weekKey + "T00:00:00");
    // extLagDays：その週のデータが手に入るまでの日数（過去の検証では週が終わってから＝7日）
    if (t + (P.extLagDays || 0) * DAY > now) return;
    (byWeek[e.weekKey] = byWeek[e.weekKey] || []).push(e);
  });
  Object.entries(byWeek).forEach(([wk, list]) => {
    const tot = list.reduce((a, e) => a + +e.percentage, 0) || 100;
    // 週の真ん中を基準に古さを測る
    const age = Math.max(0, (now - (tms(wk + "T00:00:00") + 3.5 * DAY)) / DAY);
    const f = P.extN * Math.pow(0.5, age / P.extHalfLife);
    list.forEach((e) => add(e.deckType, (+e.percentage / tot) * f, "ext"));
  });
  // DUEL HUB のCS入賞の割合（集計の週が近いときだけ）
  const tier = opt.tier;
  if (tier && Array.isArray(tier.decks) && tier.week) {
    const age = (now - tms(tier.week + "T00:00:00")) / DAY;
    if (age > -7 && age < 21) {
      const tot = tier.decks.reduce((a, d) => a + (+d.rate || 0), 0) || 100;
      const f = P.tierN * Math.pow(0.5, Math.max(0, age) / P.extHalfLife);
      tier.decks.forEach((d) => add((names && names.tierName(d.archetype)) || d.archetype || d.key, ((+d.rate || 0) / tot) * f, "tier"));
    }
  }
  // 外のデータの名前を、自分の記録にある近い名前に寄せる（同じデッキが別の名前で2つ並ばないように）
  const known = Array.from(new Set([...(opt.knownNames || []), ...past.map((m) => m.opponentDeck.trim())]));
  const keys = Object.keys(acc);
  const merged = {};
  keys.forEach((k) => {
    const a = acc[k];
    let dest = k;
    // 使用率に名前があるデッキは、似た名前の昔の記録（「アビス」→「黒緑アビス」）に寄せない
    if (a.own === 0 && a.base === 0 && !(names && names.inMeta(book.name(k)))) {
      let best = null;
      let bs = 0;
      known.forEach((n) => {
        const sc = deckSim(book.name(k), n);
        if (sc > bs) {
          bs = sc;
          best = n;
        }
      });
      if (best && bs >= 0.8) dest = canon(best);
    }
    if (!merged[dest]) merged[dest] = { w: 0, own: 0, ext: 0, tier: 0, base: 0 };
    ["w", "own", "ext", "tier", "base"].forEach((f) => (merged[dest][f] += a[f]));
  });
  const knownName = {};
  known.forEach((n) => {
    const k = canon(n);
    if (!knownName[k]) knownName[k] = n;
  });
  const sum = Object.values(merged).reduce((a, x) => a + x.w, 0);
  if (!(sum > 0)) return [];
  return Object.entries(merged)
    .map(([k, a]) => ({
      name: names && names.inMeta(book.name(k)) ? names.nameOf(book.name(k)) : knownName[k] || book.name(k),
      share: a.w / sum,
      src: { own: a.own + a.base, ext: a.ext, tier: a.tier },
    }))
    .sort((a, b) => b.share - a.share);
}

// ---------------------------------------------------------------- 使用候補
// dist：forecastOpponents の結果、myDecks：候補の名前。→ [{ myDeck, expectedRate(%), lo, hi, sampleSize, cpuGames, top: [{ opp, share, rate }] }]（期待勝率の高い順）
export function recommendDecks(model, dist, myDecks, opt = {}) {
  const topN = opt.topN || 3;
  const rows = (dist || []).filter((d) => d.share > 0);
  if (!rows.length) return [];
  const seen = new Set();
  const out = [];
  (myDecks || []).forEach((my) => {
    const k = canonDeck(my);
    if (!k || seen.has(k)) return;
    seen.add(k);
    let e = 0;
    let v = 0;
    let n = 0;
    let cg = 0;
    const per = rows.map((d) => {
      const r = model.rate(my, d.name);
      e += d.share * r.p;
      // 誤差：組ごとのばらつき（根拠の量 nEff + 土台ぶん）を分布の重みで合わせる
      v += d.share * d.share * ((r.p * (1 - r.p)) / (r.nEff + PRED.pairK + 1));
      n += r.n;
      cg += r.cpu;
      return { opp: d.name, share: d.share, rate: r.p * 100, n: r.n };
    });
    const se = Math.sqrt(v) * 100;
    out.push({
      myDeck: my,
      expectedRate: e * 100,
      lo: Math.max(0, e * 100 - 1.28 * se),
      hi: Math.min(100, e * 100 + 1.28 * se),
      sampleSize: n,
      cpuGames: cg,
      top: per.sort((a, b) => b.share - a.share).slice(0, topN),
    });
  });
  return out.sort((a, b) => b.expectedRate - a.expectedRate);
}

// ---------------------------------------------------------------- CPU どうしの対戦結果をデッキ名の組に直す
// bench：localStorage dmlog_build_bench（{ "相手key::デッキの中身の署名": { w, l, n } }）
// myLists：[{ name, cards }]（自分のデッキ）、opps：[{ key, name }]（tier-lists.json の decks。key と archetype）
// sigOf：デッキの中身 → 署名（buildReal.js の deckSig）
export function cpuPairsFromBench(bench, myLists, opps, sigOf) {
  const out = [];
  if (!bench || typeof bench !== "object") return out;
  const bySig = {};
  (myLists || []).forEach((d) => {
    if (d && d.name && Array.isArray(d.cards) && d.cards.length) bySig[sigOf(d.cards)] = d.name;
  });
  const oppName = {};
  (opps || []).forEach((o) => o && o.key && (oppName[o.key] = o.archetype || o.name || o.key));
  Object.entries(bench).forEach(([k, r]) => {
    const i = k.indexOf("::");
    if (i < 0 || !r) return;
    const ok = k.slice(0, i);
    const sg = k.slice(i + 2);
    const my = bySig[sg];
    const opp = oppName[ok];
    if (!my || !opp) return;
    const w = +r.w || 0;
    const l = +r.l || 0;
    if (w + l > 0) out.push({ my, opp, w, l });
  });
  return out;
}

// ---------------------------------------------------------------- 精度を測る（その日より前のデータだけで予想 → 実際と照合）
// → { days, games, brier, logloss, acc, distOverlap, expErr }（低いほど良い：brier・logloss・expErr。高いほど良い：acc・distOverlap）
export function backtest(matches, opt = {}) {
  const P = { ...PRED, ...(opt.params || {}) };
  const ms = (matches || [])
    .filter((m) => (m.myDeck || "").trim() && (m.opponentDeck || "").trim() && (m.result === "win" || m.result === "lose"))
    .slice()
    .sort((a, b) => tms(a.date) - tms(b.date));
  const dayOf = (m) => new Date(tms(m.date) + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
  const days = Array.from(new Set(ms.map(dayOf)));
  const from = opt.fromDay || days[Math.min(days.length - 1, opt.skipDays != null ? opt.skipDays : 10)];
  const to = opt.toDay || "9999";
  let brier = 0;
  let ll = 0;
  let acc = 0;
  let g = 0;
  let ov = 0;
  let nd = 0;
  let ee = 0;
  let eg = 0;
  let wins = 0;
  days.forEach((day) => {
    if (day < from || day > to) return;
    const start = new Date(day + "T00:00:00+09:00").getTime();
    const before = ms.filter((m) => tms(m.date) < start);
    const today = ms.filter((m) => dayOf(m) === day);
    if (!before.length || !today.length) return;
    const pred = opt.predictor
      ? opt.predictor(before, start)
      : (() => {
          const model = fitMatchupModel(before, { ...opt, now: start, params: P });
          const dist = forecastOpponents(before, { ...opt, now: start, params: P });
          return { rate: (a, b) => model.rate(a, b).p, dist };
        })();
    today.forEach((m) => {
      const p = Math.max(0.02, Math.min(0.98, pred.rate(m.myDeck, m.opponentDeck)));
      const o = m.result === "win" ? 1 : 0;
      brier += (p - o) * (p - o);
      ll += -(o * Math.log(p) + (1 - o) * Math.log(1 - p));
      acc += (p >= 0.5) === (o === 1) ? 1 : 0;
      wins += o;
      g++;
    });
    // 相手の分布の重なり
    const act = {};
    today.forEach((m) => {
      const k = canonDeck(m.opponentDeck);
      act[k] = (act[k] || 0) + 1 / today.length;
    });
    const pd = {};
    (pred.dist || []).forEach((d) => {
      const k = canonDeck(d.name);
      pd[k] = (pd[k] || 0) + d.share;
    });
    let o = 0;
    Object.keys(act).forEach((k) => (o += Math.min(act[k], pd[k] || 0)));
    ov += o;
    nd++;
    // 使ったデッキの期待勝率と、その日の実際の勝率のずれ
    const byDeck = {};
    today.forEach((m) => {
      const k = m.myDeck.trim();
      (byDeck[k] = byDeck[k] || []).push(m);
    });
    Object.entries(byDeck).forEach(([my, list]) => {
      if (list.length < 3) return;
      let e = 0;
      (pred.dist || []).forEach((d) => (e += d.share * pred.rate(my, d.name)));
      const sw = (pred.dist || []).reduce((a, d) => a + d.share, 0) || 1;
      e /= sw;
      const actual = list.filter((m) => m.result === "win").length / list.length;
      ee += Math.abs(e - actual) * list.length;
      eg += list.length;
    });
  });
  return {
    days: nd,
    games: g,
    brier: g ? brier / g : null,
    logloss: g ? ll / g : null,
    acc: g ? acc / g : null,
    distOverlap: nd ? ov / nd : null,
    expErr: eg ? ee / eg : null,
    winShare: g ? wins / g : null, // 「いつも勝ち」と予想したときの的中率
  };
}

// 名前を、候補の中のいちばん近い名前に寄せる（近さ min 以上がなければ null）
export function mapDeckName(name, candidates, min = 0.8) {
  let best = null;
  let bs = 0;
  (candidates || []).forEach((c) => {
    const sc = deckSim(name, c);
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  });
  return bs >= min ? best : null;
}
