// CPUと構築する（試作）：聞き取りの答えから、型のちがうデッキ案を5〜10個つくる。
// カードの点＝軸とのつながり（効果文のシナジー・出し方）＋サンプルリストで一緒に使われる度合い（共起）＋環境での使われ方
// ＋役わりの枠＋直しから覚えた好み＋環境メタの刺さり。型ごとに役わりの枠（初動・受け・切り札など）を変えて組む。
// 世に出ていない組み合わせ（共起0でつながりの強いカード）でつくった案は「新案」。判断の理由は構造化して残す（codes）。
import { cardInfo, linkOf, landTurn, racesNamedIn, short, ROLE_LABEL, CIVS } from "./buildCards.js";
import { soloStats } from "./buildSolo.js";
import { classifyMeta, metaHits } from "../cpuMeta.js";

export const VARIANTS = {
  sample: { label: "環境の定番型", quota: {} },
  core: { label: "王道型", quota: { low: 10, early: 8, draw: 6, removal: 6, trigger: 6, fin: 6 } },
  aggro: { label: "速攻型", quota: { low: 16, early: 14, speed: 8, trigger: 4, fin: 4 }, cap: 5 },
  control: { label: "受け重視型", quota: { low: 10, trigger: 10, removal: 8, draw: 8, blocker: 4, fin: 4 } },
  ramp: { label: "ランプ型", quota: { low: 10, boost: 10, draw: 6, trigger: 6, fin: 8 } },
  cheat: { label: "踏み倒し型", quota: { low: 10, cheat: 8, reanim: 4, reduce: 4, mill: 4, early: 6, fin: 8 } },
  meta: { label: "環境メタ型", quota: { low: 10, early: 8, lock: 6, trigger: 6, removal: 4, fin: 5 } },
  novel: { label: "新案", quota: { low: 10, early: 8, draw: 6, trigger: 6, fin: 6 } },
};
// 型ごとの点の重み（syn：軸とのつながり、cooc：共起、pop：環境で使われている、meta：環境メタ）
const W = {
  sample: { syn: 1, cooc: 2, pop: 1, meta: 0 },
  core: { syn: 1.6, cooc: 2.2, pop: 1, meta: 0.3 },
  aggro: { syn: 1.4, cooc: 1.5, pop: 0.8, meta: 0.2 },
  control: { syn: 1.2, cooc: 1.5, pop: 1, meta: 0.6 },
  ramp: { syn: 1.4, cooc: 1.4, pop: 0.8, meta: 0.2 },
  cheat: { syn: 2.4, cooc: 1, pop: 0.6, meta: 0.1 },
  meta: { syn: 1.2, cooc: 1.5, pop: 0.8, meta: 2.5 },
  novel: { syn: 2.8, cooc: 0.3, pop: 0.3, meta: 0.2 },
};

const norm = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・＝=ー\-‐―~〜《》]/g, "");
const sumQ = (m) => [...m.values()].reduce((a, b) => a + b, 0);
const jac = (a, b) => {
  const A = new Set(a);
  const B = new Set(b);
  let i = 0;
  A.forEach((x) => B.has(x) && i++);
  return i / (A.size + B.size - i || 1);
};

// ctx をつくる。list：全カード、find(name)：カード、races：全種族、tier：tier-lists.json、lists：自分のデッキ、
// learn：buildLearn の学習、owned：{ 名前: 枚数 }、maxCopies(name, reg)、env：buildEnv の envDecks
export function makeCtx({ list, find, races = [], tier = null, lists = [], learn = null, owned = {}, maxCopies, env = null }) {
  const decks = [
    ...((tier && tier.decks) || []).map((d) => ({ name: d.archetype, key: d.key, cards: d.cards, src: "tier", w: 1 })),
    ...(lists || []).filter((l) => l && Array.isArray(l.cards) && l.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 30).map((l) => ({ name: l.name, key: l.id, cards: l.cards, src: "mine", w: 0.6 })),
  ];
  // 共起：同じデッキに入っている（少ないほうの枚数 × デッキの重み）
  const cooc = new Map();
  const freq = new Map();
  decks.forEach((d) => {
    const cs = d.cards.filter((c) => c && c.n);
    cs.forEach((a) => {
      freq.set(a.n, (freq.get(a.n) || 0) + d.w);
      let m = cooc.get(a.n);
      if (!m) cooc.set(a.n, (m = new Map()));
      cs.forEach((b) => b.n !== a.n && m.set(b.n, (m.get(b.n) || 0) + Math.min(+a.q || 1, +b.q || 1) * d.w));
    });
  });
  // 環境での使われ方（環境のデッキの重み × 枚数）
  const pop = new Map();
  ((env && env.decks) || []).forEach((d) => d.cards.forEach((c) => pop.set(c.n, (pop.get(c.n) || 0) + (d.weight || 0.05) * (+c.q || 1))));
  const namedCache = new Map();
  const namedRaces = (i) => {
    if (!namedCache.has(i.n)) namedCache.set(i.n, racesNamedIn(i, races).filter((r) => !i.races.includes(r) || /の/.test(i.text)));
    return namedCache.get(i.n);
  };
  const infoOf = (n) => {
    const c = find(n);
    return c ? cardInfo(c) : null;
  };
  return { list, find, races, tier, decks, cooc, freq, pop, learn: learn || {}, owned: owned || {}, maxCopies: maxCopies || (() => 4), env, namedRaces, infoOf };
}

// 名前（ゆれあり）→ カード名
export function resolveName(ctx, s) {
  const c = ctx.find(s);
  if (c) return c.n;
  const k = norm(s);
  if (k.length < 2) return null;
  const hit = ctx.list.find((x) => norm(x.n).startsWith(k)) || ctx.list.find((x) => norm(x.n).includes(k));
  return hit ? hit.n : null;
}

// 入力（ゆれあり）に合うカードの候補（正式名称の確認用）。sure：入力が正式名称そのもの
export function nameCands(ctx, s, max = 4) {
  const k = norm(s);
  const hit = ctx.find(s);
  if (hit && norm(hit.n) === k) return { sure: true, cands: [hit.n] };
  const out = [];
  const add = (n) => n && !out.includes(n) && out.push(n);
  if (hit) add(hit.n);
  if (k.length >= 2) {
    const sc = (x) => (ctx.freq.get(x.n) || 0) * 2 + (ctx.pop.get(x.n) || 0) - x.n.length / 100;
    const a = ctx.list.filter((x) => norm(x.n).startsWith(k) || norm(x.y || "").startsWith(k));
    const b = ctx.list.filter((x) => !a.includes(x) && (norm(x.n).includes(k) || norm(x.y || "").includes(k)));
    [...a.sort((p, q) => sc(q) - sc(p)), ...b.sort((p, q) => sc(q) - sc(p))].forEach((x) => add(x.n));
  }
  return { sure: false, cands: out.slice(0, max) };
}

// 軸を決める。prefs.axis：{ cards:[名前], deck:デッキタイプ名, races:[] }
export function axisOf(prefs, ctx) {
  const ax = prefs.axis || {};
  const names = new Set((ax.cards || []).map((n) => resolveName(ctx, n)).filter(Boolean));
  let sample = null;
  if (ax.deck) {
    sample = ctx.decks.find((d) => norm(d.name) === norm(ax.deck)) || ctx.decks.find((d) => norm(d.name).includes(norm(ax.deck)) || norm(ax.deck).includes(norm(d.name)));
    if (sample) {
      // サンプルの切り札と、多く入っているカード
      const infos = sample.cards.map((c) => ({ c, i: ctx.infoOf(c.n) })).filter((x) => x.i);
      infos
        .filter((x) => x.i.roles.has("fin"))
        .sort((a, b) => (+b.c.q || 0) - (+a.c.q || 0) || b.i.cost - a.i.cost)
        .slice(0, 2)
        .forEach((x) => names.add(x.c.n));
      if (!names.size) infos.sort((a, b) => (+b.c.q || 0) - (+a.c.q || 0)).slice(0, 2).forEach((x) => names.add(x.c.n));
    }
  }
  const races = [...(ax.races || [])];
  if (!names.size && races.length) {
    ctx.list
      .filter((c) => (c.r || []).some((r) => races.some((x) => r.includes(x))))
      .map((c) => cardInfo(c))
      .filter((i) => i.main && i.roles.has("fin"))
      .sort((a, b) => (ctx.freq.get(b.n) || 0) - (ctx.freq.get(a.n) || 0) || b.power - a.power)
      .slice(0, 2)
      .forEach((i) => names.add(i.n));
  }
  // 軸のカードが入っているサンプル（いちばん多く入っているもの）
  if (!sample && names.size) {
    let best = 0;
    ctx.decks.forEach((d) => {
      const q = d.cards.filter((c) => names.has(c.n)).reduce((a, c) => a + (+c.q || 0), 0);
      if (q > best) {
        best = q;
        sample = d;
      }
    });
  }
  return { names: [...names], sample, races };
}

// 型ごとに文明を決める（軸の文明＋点の高いカードの文明。多くても3色）
function civsFor(axisInfos, scored, max = 3) {
  const civ = new Set(axisInfos.flatMap((i) => i.civ.filter((v) => CIVS.includes(v))));
  if (civ.size >= max) return [...civ];
  const cnt = {};
  scored.slice(0, 40).forEach((x) => x.i.civ.filter((v) => CIVS.includes(v)).forEach((v) => (cnt[v] = (cnt[v] || 0) + Math.max(0, x.s))));
  const total = Object.values(cnt).reduce((a, b) => a + b, 0) || 1;
  // 点のかたまりが大きい文明だけ足す（色を増やしすぎない）
  Object.entries(cnt)
    .sort((a, b) => b[1] - a[1])
    .forEach(([v, s]) => {
      if (civ.has(v) || civ.size >= max) return;
      if (!civ.size || s / total >= (civ.size >= 2 ? 0.3 : 0.18)) civ.add(v);
    });
  return [...civ];
}

// 1つのデッキ案を組む
function assemble(kind, ax, pool, ctx, prefs, reg) {
  const V = VARIANTS[kind];
  const w = W[kind];
  const axisInfos = ax.names.map((n) => ctx.infoOf(n)).filter(Boolean);
  const exclude = new Set((prefs.exclude || []).map((n) => resolveName(ctx, n)).filter(Boolean));
  const include = (prefs.include || []).map((n) => resolveName(ctx, n)).filter(Boolean);
  const style = prefs.style || {};
  const learn = ctx.learn || {};
  const cardAdj = learn.cardAdj || {};
  const roleAdj = learn.roleAdj || {};
  const score = (x) => {
    let s = w.syn * x.syn + w.cooc * x.cooc + w.pop * x.pop + w.meta * x.meta + Math.max(-3, Math.min(3, cardAdj[x.n] || 0));
    x.i.roles.forEach((r) => (s += (roleAdj[r] || 0) * 0.5));
    if (kind === "novel" && x.novel) s += 1.5;
    if (V.cap && x.land > V.cap) s -= 3;
    if (style.speed && x.land > 6) s -= style.speed;
    if (style.def && (x.i.roles.has("trigger") || x.i.roles.has("blocker"))) s += style.def * 0.8;
    if (style.big && x.i.roles.has("fin")) s += style.big * 0.6;
    if (learn.costAdj) s -= learn.costAdj * Math.max(0, x.i.cost - 5) * 0.3;
    if (x.unauto) s -= 0.15;
    return s;
  };
  const scored = pool.filter((x) => !exclude.has(x.n) && ctx.maxCopies(x.n, reg) > 0).map((x) => ({ ...x, s: score(x) }));
  scored.sort((a, b) => b.s - a.s);
  const civ = kind === "sample" ? null : civsFor(axisInfos, scored, style.colors || 3);
  const civFit = (i) => !civ || !i.civ.filter((v) => CIVS.includes(v)).length || i.civ.filter((v) => CIVS.includes(v)).every((v) => civ.includes(v));
  const deck = new Map();
  const why = {};
  const codes = [];
  const add = (x, q, code, text) => {
    const lim = Math.min(ctx.maxCopies(x.n, reg), 40 - sumQ(deck) + (deck.get(x.n) || 0));
    const v = Math.max(deck.get(x.n) || 0, Math.min(q, lim));
    if (v <= 0) return false;
    deck.set(x.n, v);
    (why[x.n] = why[x.n] || []).push(text);
    codes.push({ n: x.n, k: code, s: Math.round((x.s || 0) * 100) / 100, syn: Math.round(x.syn * 100) / 100, cooc: Math.round(x.cooc * 100) / 100, meta: Math.round(x.meta * 100) / 100, roles: [...x.i.roles] });
    return true;
  };
  const byName = new Map(scored.map((x) => [x.n, x]));
  const copies = (x) => (x.i.roles.has("fin") && x.i.cost >= 7 && !ax.names.includes(x.n) ? (x.s > 4 ? 3 : 2) : x.s > 2 ? 4 : 3);
  // 定番型：サンプルをもとに
  if (kind === "sample") {
    if (!ax.sample) return null;
    ax.sample.cards.forEach((c) => {
      const x = byName.get(c.n) || { n: c.n, i: ctx.infoOf(c.n), s: 1, syn: 0, cooc: 1, meta: 0 };
      if (!x.i || exclude.has(c.n)) return;
      add(x, +c.q || 1, "sample", `「${ax.sample.name}」のサンプルに${c.q}枚`);
    });
  }
  // 軸と入れたいカード
  ax.names.forEach((n) => {
    const x = byName.get(n) || { n, i: ctx.infoOf(n), s: 9, syn: 0, cooc: 0, pop: 0, meta: 0 };
    if (x.i && !exclude.has(n)) add(x, 4, "axis", "軸のカード");
  });
  include.forEach((n) => {
    const x = byName.get(n) || { n, i: ctx.infoOf(n), s: 5, syn: 0, cooc: 0, pop: 0, meta: 0 };
    if (x.i) add(x, x.i.roles.has("fin") ? 3 : 4, "include", "入れたいと言われたカード");
  });
  const roleQ = (r) => [...deck.entries()].reduce((a, [n, q]) => {
    const i = ctx.infoOf(n);
    return a + (i && i.roles.has(r) ? q : 0);
  }, 0);
  // 役わりの枠を埋める
  Object.entries(V.quota).forEach(([r, need]) => {
    for (const x of scored) {
      if (sumQ(deck) >= 40 || roleQ(r) >= need) break;
      if (deck.has(x.n) || !x.i.roles.has(r) || !civFit(x.i)) continue;
      add(x, Math.min(copies(x), need - roleQ(r) + 1), "role", `${ROLE_LABEL[r]}の枠${x.why0 ? "・" + x.why0 : ""}`);
    }
  });
  // 残りは点の高い順
  for (const x of scored) {
    if (sumQ(deck) >= 40) break;
    if (deck.has(x.n) || !civFit(x.i)) continue;
    add(x, copies(x), x.syn >= 1 ? "syn" : x.cooc >= 0.3 ? "cooc" : "fill", x.why0 || "点が高い");
  }
  // 足りなければ枚数を増やす
  for (const [n] of [...deck.entries()].sort((a, b) => (byName.get(b[0]) || { s: 0 }).s - (byName.get(a[0]) || { s: 0 }).s)) {
    if (sumQ(deck) >= 40) break;
    const lim = ctx.maxCopies(n, reg);
    while (deck.get(n) < Math.min(4, lim) && sumQ(deck) < 40) deck.set(n, deck.get(n) + 1);
  }
  if (sumQ(deck) < 36) return null;
  const cards = [...deck.entries()].map(([n, q]) => ({ n, q }));
  return { kind, label: V.label, cards, why, codes, civ: civ || [...new Set(cards.flatMap((c) => (ctx.infoOf(c.n) || { civ: [] }).civ))].filter((v) => CIVS.includes(v)) };
}

// 候補のカードの集まり（共起の範囲＋全カードのうち軸とつながるもの）と、それぞれの点の材料
export function buildPool(ax, ctx, env) {
  const axisInfos = ax.names.map((n) => ctx.infoOf(n)).filter(Boolean);
  const seen = new Map();
  const put = (n, i) => {
    if (!i || !i.main || seen.has(n)) return;
    seen.set(n, { n, i });
  };
  ctx.cooc.forEach((_, n) => put(n, ctx.infoOf(n)));
  // 全カードから、軸とつながるもの（種族の指定・出し方の条件・踏み倒し）
  const axRaces = new Set([...axisInfos.flatMap((i) => ctx.namedRaces(i)), ...(ax.races || [])]);
  ctx.list.forEach((c) => {
    if (seen.has(c.n)) return;
    const rs = c.r || [];
    const hasRace = rs.some((r) => [...axRaces].some((x) => r.includes(x)) || axisInfos.some((a) => a.races.includes(r)));
    if (!hasRace && !/メクレイド|コストを支払わずに|墓地から|コストを\d少なく|侵略|革命チェンジ/.test([(c.a || []).join(""), c.e || ""].join(""))) return;
    const i = cardInfo(c);
    if (!i.main) return;
    const l = axisInfos.reduce((m, a) => Math.max(m, linkOf(a, i, ctx).s, linkOf(i, a, ctx).s * 0.6), 0);
    if (l >= 1 || hasRace) put(c.n, i);
  });
  const coocMax = Math.max(1e-9, ...[...seen.keys()].map((n) => ax.names.reduce((a, x) => a + ((ctx.cooc.get(x) && ctx.cooc.get(x).get(n)) || 0), 0)));
  const popMax = Math.max(1e-9, ...ctx.pop.values());
  const envRows = ((env && env.decks) || []).filter((d) => d.weight > 0).map((d) => ({ w: d.weight, name: d.name, rows: d.cards.map((c) => ({ n: c.n, q: c.q, c: ctx.find(c.n) })).filter((x) => x.c) }));
  const out = [];
  const boost = 0;
  seen.forEach((x) => {
    let syn = 0;
    let why0 = "";
    axisInfos.forEach((a) => {
      const l1 = linkOf(a, x.i, ctx);
      const l2 = linkOf(x.i, a, ctx);
      const v = Math.max(l1.s, l2.s * 0.6);
      if (v > syn) {
        syn = v;
        why0 = (l1.s >= l2.s * 0.6 ? l1.why : l2.why)[0] || "";
      }
    });
    const co = ax.names.reduce((a, n) => a + ((ctx.cooc.get(n) && ctx.cooc.get(n).get(x.n)) || 0), 0);
    const cooc = co / coocMax;
    if (!why0 && cooc > 0.2) why0 = `サンプルで軸と一緒に使われている`;
    const pop = (ctx.pop.get(x.n) || 0) / popMax;
    let meta = 0;
    let metaWhy = "";
    const metaBy = {}; // デッキごとの刺さり（組み方の教え「〜に刺さる」が使う）
    const c = ctx.find(x.n);
    if (c && envRows.length && classifyMeta(c).length) {
      envRows.forEach((e) => {
        const h = metaHits([{ n: x.n, q: 1, c }], e.rows).cards[x.n];
        if (h && h.hit) {
          meta += h.hit * e.w;
          metaBy[e.name] = h.hit;
          if (!metaWhy || h.hit > 0.5) metaWhy = `${e.name}に刺さる（${h.why || ""}）`;
        }
      });
    }
    const land = landTurn(x.i, axisInfos, boost);
    const novel = co === 0 && !(ctx.freq.get(x.n) > 0) && syn >= 1.2;
    out.push({ ...x, syn, cooc, pop, meta, metaBy, land: land.t, landHow: land.how, novel, why0: why0 || metaWhy, metaWhy });
  });
  return out;
}

// 型の狙いの説明
export function aimOf(cand, ax, ctx, solo) {
  const infos = cand.cards.map((c) => ctx.infoOf(c.n)).filter(Boolean);
  const cnt = (r) => cand.cards.reduce((a, c) => a + ((ctx.infoOf(c.n) || { roles: new Set() }).roles.has(r) ? c.q : 0), 0);
  const fin = ax.names.map((n) => ctx.infoOf(n)).filter(Boolean)[0] || infos.filter((i) => i.roles.has("fin")).sort((a, b) => b.cost - a.cost)[0];
  const lt = fin ? landTurn(fin, infos, cnt("boost")) : null;
  const parts = [];
  if (fin && lt) parts.push(`${short(fin.n)}を${solo && solo.finAvg ? Math.round(solo.finAvg) : lt.t}ターン目ごろに出す（${(solo && Object.keys(solo.how || {}).sort((a, b) => solo.how[b] - solo.how[a])[0]) || lt.how}）`);
  const kindAim = {
    sample: "勝っている形をそのまま使い、軸に合わせて少し直す",
    core: "初動・受け・切り札をそろえた形",
    aggro: "軽いクリーチャーで早くシールドを割り、受けを最小限に",
    control: "S・トリガーと除去で受けて、切り札で返す",
    ramp: "マナを増やして重い切り札を早く出す",
    cheat: "コストを払わない出し方で重い切り札を早く出す",
    meta: "使用率の高い相手に刺さるカードを多めに",
    novel: "サンプルにない組み合わせ（効果文のつながりから）",
  }[cand.kind];
  parts.push(kindAim);
  parts.push(`3コスト以下${cnt("low")}・受け${cnt("trigger") + cnt("blocker")}・切り札${cnt("fin")}枚`);
  return parts.join("。");
}

const rangeOf = (solo) => {
  if (!solo || solo.finAvg == null) return "";
  if (solo.finAvg <= 4.2) return "速攻";
  if (solo.finAvg <= 5.4) return "中速";
  return "コントロール";
};

// 所持していないカードと代わりの候補
export function missingOf(cand, pool, ctx) {
  const owned = ctx.owned || {};
  if (!Object.keys(owned).length) return [];
  const civ = new Set(cand.civ);
  const inDeck = new Set(cand.cards.map((c) => c.n));
  return cand.cards
    .filter((c) => (owned[c.n] || 0) < c.q)
    .map((c) => {
      const i = ctx.infoOf(c.n);
      const main = i && [...i.roles][0];
      const subs = pool
        .filter((x) => !inDeck.has(x.n) && (owned[x.n] || 0) > 0 && x.i && i && Math.abs(x.i.cost - i.cost) <= 1 && (!main || x.i.roles.has(main)) && x.i.civ.every((v) => !CIVS.includes(v) || civ.has(v)))
        .sort((a, b) => b.syn + b.cooc - (a.syn + a.cooc))
        .slice(0, 3)
        .map((x) => x.n);
      return { n: c.n, need: c.q, have: owned[c.n] || 0, subs };
    });
}

// prefs：{ axis:{cards,deck,races}, reg:"original"|"advance"|"zero", discard:[], include:[], exclude:[], style:{speed,def,big,colors} }
// → { ax, cands:[{ id, kind, label, aim, cards, why, codes, civ, solo, range, novel, missing }], pool }
export function generate(prefs, ctx, env, opt = {}) {
  if (prefs.axis && prefs.axis.auto) return generateAuto(prefs, ctx, env, opt);
  const reg = prefs.reg || "original";
  const ax = axisOf(prefs, ctx);
  if (!ax.names.length && !ax.sample) return { ax, cands: [], pool: [], error: "軸のカードかデッキタイプが見つかりませんでした" };
  const pool = buildPool(ax, ctx, env);
  const style = prefs.style || {};
  let kinds = ["sample", "core", "aggro", "control", "ramp", "cheat", "meta", "novel"];
  if (style.speed) kinds = ["sample", "aggro", "core", "meta", "cheat", "control", "ramp", "novel"];
  else if (style.def) kinds = ["sample", "control", "core", "meta", "ramp", "cheat", "aggro", "novel"];
  else if (style.big) kinds = ["sample", "cheat", "ramp", "core", "control", "meta", "aggro", "novel"];
  if (opt.kinds) kinds = opt.kinds;
  const out = [];
  kinds.forEach((k) => {
    if (k === "cheat" && !pool.some((x) => x.i.roles.has("cheat") || x.i.roles.has("reanim"))) return;
    if (k === "novel" && pool.filter((x) => x.novel).length < 3) return;
    const c = assemble(k, ax, pool, ctx, prefs, reg);
    if (!c) return;
    if (k === "novel" && c.cards.filter((x) => (pool.find((p) => p.n === x.n) || {}).novel).length < 2) return;
    const names = c.cards.map((x) => x.n);
    if (out.some((o) => jac(o.cards.map((x) => x.n), names) > 0.8)) return;
    out.push(c);
  });
  const lookup = (n) => ctx.find(n);
  out.forEach((c, i) => {
    c.id = `c${Date.now().toString(36)}${i}`;
    c.solo = soloStats(c.cards, lookup, { runs: opt.soloRuns || 300, fins: ax.names.filter((n) => (ctx.infoOf(n) || { roles: new Set() }).roles.has("fin")) });
    c.range = rangeOf(c.solo);
    c.aim = aimOf(c, ax, ctx, c.solo);
    c.novel = c.kind === "novel";
    c.missing = missingOf(c, pool, ctx);
  });
  return { ax, cands: out.slice(0, opt.max || 10), pool };
}

// ---- おまかせ（軸を決めない） ----
// 軸の候補：①環境のデッキのうち、強さ（優勝÷入賞）と使用率、簡単な対戦での重みつき勝率（simWr があれば）が高いもの
// ②新案：サンプルにも自分のデッキにも入っていない切り札のうち、効果文でつながるカードがいちばん多いもの
// simWr：{ 環境デッキの key: 重みつき勝率 }（BuildScreen が少ない試合数で測って渡す。なくても動く）
export function autoAxes(ctx, env, opt = {}) {
  const sim = opt.simWr || {};
  const live = ((env && env.decks) || []).filter((d) => d.cards && d.cards.length);
  const scored = live
    .map((d) => {
      const wr = sim[d.key];
      const sc = d.strength * (1 + d.share / 50) * (wr != null ? 0.5 + wr * 1.5 : 1);
      const why = [`優勝${d.wins}/入賞${d.entries}（強さ${d.strength}）`, `使用率${d.share}%`, wr != null ? `簡単な対戦で環境に${Math.round(wr * 100)}%` : ""].filter(Boolean).join("・");
      return { kind: "env", axis: { deck: d.name }, name: d.name, sc, why, wr };
    })
    .sort((a, b) => b.sc - a.sc);
  const out = scored.slice(0, opt.envN || 3);
  // 新案の軸
  const used = new Set([...ctx.freq.keys()]);
  const staples = [...ctx.freq.keys()].map((n) => ctx.infoOf(n)).filter((i) => i && i.main);
  let best = null;
  ctx.list.forEach((c) => {
    if (used.has(c.n) || ctx.maxCopies(c.n, opt.reg || "original") <= 0) return;
    const t = [(c.a || []).join(""), c.e || ""].join("");
    if (!/侵略|革命チェンジ|メクレイド|コストを支払わずに|墓地から|G・ゼロ|J・O・E|シンパシー/.test(t)) return;
    const i = cardInfo(c);
    if (!i.main || !i.roles.has("fin") || !i.creature) return;
    // 環境で使われているカードとのつながり（出し方の元・踏み倒し・種族の指定）
    let links = 0;
    staples.forEach((x) => {
      if (linkOf(i, x, ctx).s >= 1.2) links++;
    });
    if (links >= 4 && (!best || links > best.links || (links === best.links && i.power > best.i.power))) best = { i, links };
  });
  if (best) out.push({ kind: "novel", axis: { cards: [best.i.n] }, name: short(best.i.n), sc: 0, why: `サンプルにないカード。環境で使われているカード${best.links}種と効果文でつながる` });
  return out;
}
export function generateAuto(prefs, ctx, env, opt = {}) {
  const axes = autoAxes(ctx, env, { ...opt, reg: prefs.reg });
  if (!axes.length) return { ax: { names: [], sample: null, races: [] }, cands: [], pool: [], error: "環境のデッキが読めなかったので、おまかせでは組めませんでした" };
  const all = [];
  const pools = new Map();
  let firstAx = null;
  axes.forEach((a, ai) => {
    const kinds = a.kind === "novel" ? ["novel", "core", "cheat"] : ai === 0 ? ["sample", "core", "meta"] : ["sample", "core"];
    const g = generate({ ...prefs, axis: a.axis }, ctx, env, { ...opt, kinds, max: kinds.length });
    if (!g.cands.length) return;
    if (!firstAx) firstAx = g.ax;
    g.pool.forEach((x) => !pools.has(x.n) && pools.set(x.n, x));
    g.cands.forEach((c) => {
      const names = c.cards.map((x) => x.n);
      if (all.some((o) => jac(o.cards.map((x) => x.n), names) > 0.8)) return;
      c.axisName = a.name;
      c.axisWhy = `軸に${a.name}を選んだ理由：${a.why}`;
      c.label = `${a.name}・${c.label}`;
      if (a.kind === "novel") c.novel = true;
      c.codes = [{ k: "auto-axis", n: a.name, why: a.why, sc: Math.round(a.sc * 100) / 100 }, ...(c.codes || [])];
      all.push(c);
    });
  });
  return { ax: firstAx || { names: [], sample: null, races: [] }, cands: all.slice(0, opt.max || 10), pool: [...pools.values()], axes };
}

// 1枚入れかえたときのデッキ（直し）
export function swapCards(cards, outN, inN, q = null) {
  const m = new Map(cards.map((c) => [c.n, c.q]));
  const oq = m.get(outN) || 0;
  if (outN) m.delete(outN);
  if (inN) m.set(inN, (m.get(inN) || 0) + (q || oq || 1));
  return [...m.entries()].map(([n, q2]) => ({ n, q: q2 }));
}
