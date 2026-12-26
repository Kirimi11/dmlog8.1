// CPUと構築する：実在のリストを土台にして、少しだけ入れ替えて型を作る（2026-12-20 作り直し）。
// 前の作り方（役わりの枠を全カードから埋める）は、実在のリストの中心カードが抜けたり、型に合わないカード
// （ジョーカーズにマナ加速など）が入ったりして精度が低かった。いまは
//   ①軸を含む実在のリスト（今週のサンプル・自分のデッキ）を土台に選ぶ
//   ②土台の中心（軸・4枚入っているカード・切り札）は残し、入れ替えは多くても8枚
//   ③入れるカードは土台と同じ文明で、効果文が読め、実在のリストで使われているもの（新案だけは例外）
//   ④枚数（40枚・殿堂・プレミアム殿堂）と、土台からの役わりの枚数（3コスト以下・S・トリガー・除去・平均コスト）の幅を守る
//   ⑤土台・いちばん近い強いリストとの近さを計り、幅を外れた案や土台から離れすぎた案は出さない
import { short, CIVS } from "./buildCards.js";
import { axisOf, buildPool, autoAxes, generate, aimOf, resolveName } from "./buildGen.js";
import { soloStats } from "./buildSolo.js";
import { activeFor, sceneOf, teachPass, teachReport } from "./buildTeachUse.js"; // 組み方の教え

const sumQ = (cards) => cards.reduce((a, x) => a + (+x.q || 0), 0);
export const overlap = (a, b) => {
  const m = new Map(b.map((x) => [x.n, +x.q || 0]));
  return a.reduce((s, x) => s + Math.min(+x.q || 0, m.get(x.n) || 0), 0) / Math.max(1, Math.max(sumQ(a), sumQ(b)));
};

// 役わりの数（土台との比べ）
export function statsOf(cards, infoOf) {
  const s = { n: 0, low: 0, trig: 0, rem: 0, draw: 0, avg: 0, uniq: 0, unknown: [] };
  cards.forEach((x) => {
    const i = infoOf(x.n);
    s.uniq++;
    if (!i) return s.unknown.push(x.n);
    const q = +x.q || 0;
    s.n += q;
    if (i.cost <= 3) s.low += q;
    if (i.roles.has("trigger")) s.trig += q;
    if (i.roles.has("removal")) s.rem += q;
    if (i.roles.has("draw")) s.draw += q;
    s.avg += Math.min(i.cost, 10) * q;
  });
  s.avg = s.n ? Math.round((s.avg / s.n) * 10) / 10 : 0;
  return s;
}
// 土台の幅（同じ型のリストが複数あればその幅、なければ土台±の目安）
export function profileOf(lists, infoOf) {
  const ss = lists.map((l) => statsOf(l.cards, infoOf));
  const rng = (k, tol) => [Math.min(...ss.map((s) => s[k])) - tol, Math.max(...ss.map((s) => s[k])) + tol];
  return { low: rng("low", 4), trig: rng("trig", 4), rem: rng("rem", 4), avg: rng("avg", 0.6), uniq: [Math.max(8, Math.min(...ss.map((s) => s.uniq)) - 3), Math.max(...ss.map((s) => s.uniq)) + 4] };
}
export function checkStats(cards, prof, infoOf) {
  const s = statsOf(cards, infoOf);
  const bad = [];
  if (s.unknown.length) bad.push(`読めないカード：${s.unknown.map(short).join("")}`);
  if (s.n !== 40) bad.push(`${s.n}枚`);
  [
    ["low", "3コスト以下"],
    ["trig", "S・トリガー"],
    ["rem", "除去"],
    ["avg", "平均コスト"],
    ["uniq", "カードの種類"],
  ].forEach(([k, l]) => {
    if (s[k] < prof[k][0] || s[k] > prof[k][1]) bad.push(`${l}${s[k]}（目安${Math.round(prof[k][0] * 10) / 10}〜${Math.round(prof[k][1] * 10) / 10}）`);
  });
  return { ok: !bad.length, bad, s };
}

// 幅からはみ出した分（枚数の目安。教えに合わせる入れ替えで、ほかの役わりを崩さないため）
export function bandOver(cards, prof, infoOf, free = new Set()) {
  const s = statsOf(cards, infoOf);
  return [["low", 1], ["trig", 1], ["rem", 1], ["avg", 5]].filter(([k]) => !free.has(k)).reduce((a, [k, w]) => a + Math.max(0, prof[k][0] - s[k], s[k] - prof[k][1]) * w, 0);
}

// 軸を含む実在のリスト。ctx.decks（今週のサンプル＋自分のデッキ）から、軸の入っている枚数の多い順
export function basesFor(ax, ctx) {
  const names = new Set(ax.names);
  const out = [];
  ctx.decks.forEach((d) => {
    const total = sumQ(d.cards);
    if (total < 38 || total > 42) return;
    const axq = d.cards.filter((c) => names.has(c.n)).reduce((a, c) => a + (+c.q || 0), 0);
    const same = ax.sample && ax.sample === d;
    if (!axq && !same) return;
    const known = d.cards.every((c) => ctx.infoOf(c.n));
    if (!known) return;
    out.push({ d, axq, score: axq + (same ? 10 : 0) + (d.src === "tier" ? 2 : 0) });
  });
  return out.sort((a, b) => b.score - a.score).map((x) => x.d);
}
// 軸が実在のリストに入っていないとき：軸とつながりが強く、文明の合う実在のリストを土台にする
export function nearestBase(ax, ctx, pool) {
  const ai = ax.names.map((n) => ctx.infoOf(n)).filter(Boolean);
  const civ = new Set(ai.flatMap((i) => i.civ.filter((v) => CIVS.includes(v))));
  const syn = new Map(pool.map((x) => [x.n, x.syn]));
  let best = null;
  ctx.decks.forEach((d) => {
    if (sumQ(d.cards) !== 40 || !d.cards.every((c) => ctx.infoOf(c.n))) return;
    const dc = new Set(d.cards.flatMap((c) => ctx.infoOf(c.n).civ.filter((v) => CIVS.includes(v))));
    if (civ.size && ![...civ].every((v) => dc.has(v))) return;
    const s = d.cards.reduce((a, c) => a + (syn.get(c.n) || 0) * (+c.q || 0), 0) + (d.src === "tier" ? 2 : 0);
    if (s > 0 && (!best || s > best.s)) best = { d, s };
  });
  return best ? best.d : null;
}

// 土台の中で守るカード（軸・4枚入り・切り札・入れたいカード）
function protectedOf(base, ax, include, infoOf) {
  const p = new Set([...ax.names, ...include]);
  base.cards.forEach((c) => {
    const i = infoOf(c.n);
    if ((+c.q || 0) >= 4) p.add(c.n);
    if (i && i.roles.has("fin") && i.cost >= 6 && (+c.q || 0) >= 2) p.add(c.n);
  });
  return p;
}
// 土台の中でのカードの価値：土台のほかのカードと一緒に使われている度合い＋枚数
function valueIn(n, cards, ctx) {
  const m = ctx.cooc.get(n);
  const co = m ? cards.reduce((a, c) => a + (c.n !== n ? m.get(c.n) || 0 : 0), 0) : 0;
  return co / Math.max(1, cards.length) + (cards.find((c) => c.n === n) || { q: 0 }).q * 0.5;
}

// 入れ替えの方針ごとに、入れる候補の点と、抜く候補の選び方
const POLICY = {
  core: { label: "王道型", n: 4, inScore: (x) => x.coBase * 3 + x.pop + x.cooc, why: () => "同じ型のほかのリストでよく使われている" },
  aggro: { label: "速攻型", n: 6, outPick: "heavy", inOk: (x) => x.i.cost <= 3 && (x.i.creature || x.i.roles.has("draw")), inScore: (x) => x.coBase * 2 + (x.i.roles.has("speed") ? 1 : 0) + x.cooc + (3 - x.i.cost) * 0.3, why: (x) => `${x.i.cost}コストの軽い動き` },
  control: { label: "受け重視型", n: 6, inOk: (x) => x.i.roles.has("trigger") || x.i.roles.has("removal") || x.i.roles.has("blocker"), inScore: (x) => x.coBase * 2 + x.pop + (x.i.roles.has("trigger") ? 1 : 0), why: (x) => (x.i.roles.has("trigger") ? "S・トリガーで受ける" : x.i.roles.has("removal") ? "除去" : "ブロッカー") },
  meta: { label: "環境メタ型", n: 4, inOk: (x) => x.meta >= 0.08, inScore: (x) => x.meta * 10 + x.coBase, why: (x) => x.metaWhy || "環境に刺さる" },
  cheat: { label: "踏み倒し型", n: 6, inOk: (x) => x.i.roles.has("cheat") || x.i.roles.has("reanim") || x.i.roles.has("reduce"), inScore: (x) => x.syn * 2 + x.coBase, why: (x) => x.why0 || "軸を早く出す" },
  novel: { label: "新案", n: 6, novel: true, inOk: (x) => x.novel || (x.syn >= 1.5 && !(x.coBase > 0)), inScore: (x) => x.syn * 3 + (x.novel ? 1 : 0), why: (x) => x.why0 || "効果文で軸とつながる" },
};

// 1つの案（土台＋入れ替え）
export function swapVariant(kind, base, ax, pool, ctx, prefs, reg, prof) {
  const P = POLICY[kind];
  const infoOf = ctx.infoOf;
  const exclude = new Set(prefs.excludeN || []);
  const include = prefs.includeN || [];
  const prot = protectedOf(base, ax, include, infoOf);
  const civ = new Set(base.cards.flatMap((c) => (infoOf(c.n) || { civ: [] }).civ.filter((v) => CIVS.includes(v))));
  const civOk = (i) => i.civ.filter((v) => CIVS.includes(v)).every((v) => civ.has(v));
  let cards = base.cards.map((c) => ({ n: c.n, q: Math.min(+c.q || 0, ctx.maxCopies(c.n, reg)) })).filter((c) => c.q > 0 && !exclude.has(c.n));
  const swaps = [];
  // 似たリスト（土台と35%以上同じ）の中で、そのカードを入れている数（入れ替え1枚ごとの根拠）
  const like = ctx.decks.filter((d) => d !== base && d.cards !== base.cards && overlap(d.cards, base.cards) >= 0.35);
  const adopt = (n) => (like.length ? `似たリスト${like.length}個中${like.filter((d) => d.cards.some((c) => c.n === n)).length}個が採用` : "似たリストなし");
  // 使いたくない・殿堂で減ったぶんは、あとで埋める
  const baseNames = new Set(cards.map((c) => c.n));
  const coBaseOf = (n) => {
    const m = ctx.cooc.get(n);
    return m ? base.cards.reduce((a, c) => a + (m.get(c.n) || 0), 0) / (base.cards.length * 4) : 0;
  };
  const cands = pool
    .filter((x) => !baseNames.has(x.n) && !exclude.has(x.n) && x.i && x.i.main && civOk(x.i) && ctx.maxCopies(x.n, reg) > 0 && x.i.text)
    .map((x) => ({ ...x, coBase: coBaseOf(x.n) }))
    // 実在のリストで使われていないカードは新案だけ
    .filter((x) => (P && P.novel) || (ctx.freq.get(x.n) || 0) > 0)
    .filter((x) => !P || !P.inOk || P.inOk(x))
    .sort((a, b) => (P ? P.inScore(b) - P.inScore(a) : 0));
  const addIn = (x, q, why) => {
    const lim = ctx.maxCopies(x.n, reg);
    const have = cards.find((c) => c.n === x.n);
    const add = Math.min(q, lim - (have ? have.q : 0), 40 - sumQ(cards));
    if (add <= 0) return 0;
    if (have) have.q += add;
    else cards.push({ n: x.n, q: add });
    return add;
  };
  // 入れたいカード
  include.forEach((n) => {
    if (cards.some((c) => c.n === n)) return;
    const x = pool.find((p) => p.n === n) || { n, i: infoOf(n) };
    if (!x.i) return;
    const outs = cards.filter((c) => !prot.has(c.n)).sort((a, b) => valueIn(a.n, cards, ctx) - valueIn(b.n, cards, ctx));
    let need = Math.min(4, ctx.maxCopies(n, reg));
    for (const o of outs) {
      if (need <= 0) break;
      const take = Math.min(o.q, need);
      o.q -= take;
      need -= take;
      swaps.push({ out: o.n, q: take, in: n, why: "入れたいと言われたカード" });
    }
    cards = cards.filter((c) => c.q > 0);
    addIn(x, Math.min(4, ctx.maxCopies(n, reg)), "入れたい");
  });
  // 方針どおりの入れ替え
  if (P) {
    let moved = 0;
    const outsOrder = () =>
      cards
        .filter((c) => !prot.has(c.n))
        .sort((a, b) => (P.outPick === "heavy" ? (infoOf(b.n).cost - infoOf(a.n).cost) * 10 : 0) + valueIn(a.n, cards, ctx) - valueIn(b.n, cards, ctx));
    for (const x of cands) {
      if (moved >= P.n) break;
      // 入れる価値が抜く価値を下回るなら止める（王道型：同じ型の別のリストのほうが多く使っているときだけ）
      if (kind === "core" && x.coBase < 0.08) break;
      const o = outsOrder()[0];
      if (!o) break;
      if (kind === "aggro" && infoOf(o.n).cost <= x.i.cost) continue;
      const q = Math.min(o.q, ctx.maxCopies(x.n, reg), P.n - moved);
      if (q <= 0) break;
      o.q -= q;
      cards = cards.filter((c) => c.q > 0);
      const got = addIn(x, q);
      if (got < q) {
        // 戻す
        const back = cards.find((c) => c.n === o.n);
        if (back) back.q += q - got;
        else cards.push({ n: o.n, q: q - got });
      }
      if (got > 0) {
        swaps.push({ out: o.n, q: got, in: x.n, why: P.why(x), novel: !!x.novel, num: `${adopt(x.n)}・抜いた${short(o.n)}は${adopt(o.n)}` });
        moved += got;
        prot.add(x.n);
      }
    }
  }
  // 40枚にそろえる（殿堂などで減ったぶん）：土台で多く入っているカードを足す→同じ型でよく使われるカード
  for (const c of [...cards].sort((a, b) => valueIn(b.n, cards, ctx) - valueIn(a.n, cards, ctx))) {
    if (sumQ(cards) >= 40) break;
    const lim = ctx.maxCopies(c.n, reg);
    while (c.q < Math.min(4, lim) && sumQ(cards) < 40) c.q++;
  }
  for (const x of cands) {
    if (sumQ(cards) >= 40) break;
    addIn(x, 40 - sumQ(cards));
  }
  if (sumQ(cards) !== 40) return null;
  const chk = checkStats(cards, prof, infoOf);
  const simBase = overlap(cards, base.cards);
  return { kind, label: P ? P.label : base.src === "mine" ? "あなたのリスト型" : "環境の定番型", cards, swaps, base: { name: base.name, src: base.src }, simBase, check: chk };
}

// 組み方の教えを、1つのデッキに当てはめる（案づくりと、直す画面の提案で使う）。当てはまる教えがなければ null
// → { cards, swaps:[{ out, in, q, why, teach }], taught:[どの教えで何が変わったか] }
export function withTeach(cards, base, o) {
  if (!(o.lessons || []).length) return null;
  const { ctx, ax, reg, pool } = o;
  const by = o.byName || new Map(pool.map((x) => [x.n, x]));
  const U = { infoOf: ctx.infoOf, meta: (n) => (by.has(n) ? { all: by.get(n).meta || 0, by: by.get(n).metaBy || {} } : null) };
  const S = sceneOf({ cards, names: ax.names || [], deckNames: [base.name, ...(o.deckNames || [])].filter(Boolean), kind: o.kind, reg, env: o.env, lookup: ctx.find, infoOf: ctx.infoOf });
  const les = activeFor(o.lessons, S);
  if (!les.length) return null;
  const inc = o.include || [];
  const prof = o.prof || profileOf([base], ctx.infoOf);
  const r = teachPass(cards, { ref: base.cards, pool, ctx, reg, U, lessons: les, core: new Set([...(ax.names || []), ...inc]), prot: protectedOf(base, { names: ax.names || [] }, inc, ctx.infoOf), exclude: new Set(o.exclude || []), band: (cs, free) => bandOver(cs, prof, ctx.infoOf, free), soft: o.soft });
  return { ...r, taught: teachReport(les, r.cards, base.cards, U, (n) => ctx.maxCopies(n, reg)), now: teachReport(les, cards, base.cards, U, (n) => ctx.maxCopies(n, reg)) };
}

const civOf = (cards, infoOf) => [...new Set(cards.flatMap((c) => (infoOf(c.n) || { civ: [] }).civ.filter((v) => CIVS.includes(v))))];
const pct = (x) => `${Math.round((x || 0) * 100)}%`;
const pt = (d) => `${d >= 0 ? "+" : ""}${Math.round(d * 100)}ポイント`;

// 案を作る。比べる基準は「同じ型のCS入賞リスト」（今週のサンプル）。基準がない型は、環境でいちばん強い入賞リスト。
// → { ax, cands:[…], refs:[{ key, name, cards }], tried:[] }。cand.ref に比べる入賞リストの key
export function forge(prefs, ctx, env, opt = {}) {
  const reg = prefs.reg || "original";
  const p2 = { ...prefs, includeN: (prefs.include || []).map((n) => resolveName(ctx, n)).filter(Boolean), excludeN: (prefs.exclude || []).map((n) => resolveName(ctx, n)).filter(Boolean) };
  const tierDecks = ctx.decks.filter((d) => d.src === "tier" && sumQ(d.cards) === 40);
  const strongest = [...tierDecks].sort((a, b) => {
    const ea = (env.decks || []).find((e) => e.key === a.key) || {};
    const eb = (env.decks || []).find((e) => e.key === b.key) || {};
    return (eb.strength || 0) * (1 + (eb.share || 0) / 50) - (ea.strength || 0) * (1 + (ea.share || 0) / 50);
  })[0];
  const axes = prefs.axis && prefs.axis.auto ? autoAxes(ctx, env, { ...opt, reg }).map((a) => ({ axis: a.axis, name: a.name, why: a.why, novel: a.kind === "novel" })) : [{ axis: prefs.axis }];
  const cands = [];
  const refs = new Map();
  let firstAx = null;
  const pools = new Map();
  const lookup = (n) => ctx.find(n);
  // 組み方の教え（opt.teach）を案に使う。base：比べる入賞リスト。soft：ふつうの教えで動かしてよい枚数
  const maxOf = (n) => ctx.maxCopies(n, reg);
  const teachOn = (c, base, ax, A, prof, pool, soft) => {
    const r = withTeach(c.cards, base, { lessons: opt.teach, ax, ctx, env, reg, pool, prof, soft, kind: c.kind, deckNames: [A && A.name, prefs.axis && prefs.axis.deck], include: p2.includeN, exclude: p2.excludeN });
    if (!r) return c;
    c.cards = r.cards;
    // 教えの前に入れた物を抜いた時は、入れ替えの記録も合わせる
    c.swaps = [...(c.swaps || []), ...r.swaps].filter((w) => r.cards.some((x) => x.n === w.in));
    c.taught = r.taught;
    if (r.swaps.length) c.check = checkStats(c.cards, prof, ctx.infoOf);
    return c;
  };
  const finish = (c, ax, ref, A) => {
    c.id = `c${Date.now().toString(36)}${cands.length}`;
    c.ref = ref.key;
    c.civ = civOf(c.cards, ctx.infoOf);
    c.solo = soloStats(c.cards, lookup, { runs: opt.soloRuns || 200, fins: ax.names.filter((n) => (ctx.infoOf(n) || { roles: new Set() }).roles.has("fin")) });
    if (A && A.name) {
      c.axisName = A.name;
      c.axisWhy = `軸に${A.name}を選んだ理由：${A.why}`;
      c.label = `${A.name}・${c.label}`;
    }
    if (cands.some((o) => overlap(o.cards, c.cards) > 0.92)) return;
    cands.push(c);
  };
  axes.forEach((A) => {
    const ax = axisOf({ ...p2, axis: A.axis }, ctx);
    if (!ax.names.length && !ax.sample) return;
    if (!firstAx) firstAx = ax;
    const pool = buildPool(ax, ctx, env);
    pool.forEach((x) => !pools.has(x.n) && pools.set(x.n, x));
    const bases = basesFor(ax, ctx);
    const ref = bases.find((d) => d.src === "tier") || (ax.sample && ax.sample.src === "tier" ? ax.sample : null);
    const refUse = ref || strongest;
    if (!refUse) return;
    refs.set(refUse.key, { key: refUse.key, name: refUse.name, cards: refUse.cards });
    // 土台の幅：入賞リストと、それに似た（5割以上同じ）リスト
    const like = ctx.decks.filter((d) => overlap(d.cards, refUse.cards) >= 0.5);
    const prof = profileOf(like.length ? like : [refUse], ctx.infoOf);
    // 教えどおりの型：入賞リストから、教えに合わせる所だけを入れ替える（入賞リストとの勝率の差が、そのまま教えの効き目になる）
    if (ref && (opt.teach || []).length) {
      const v = teachOn({ kind: "teach", label: "教えどおりの型", cards: ref.cards.map((c) => ({ n: c.n, q: Math.min(+c.q || 0, maxOf(c.n)) })).filter((c) => c.q > 0), swaps: [], base: { name: ref.name, src: ref.src } }, ref, ax, A, prof, pool, 10);
      if (v.taught && v.taught.length && sumQ(v.cards) === 40) {
        v.simBase = overlap(v.cards, ref.cards);
        v.check = checkStats(v.cards, prof, ctx.infoOf);
        v.same = !v.swaps.length; // 入賞リストが、もう教えに合っている
        v.why = {};
        v.cards.forEach((x) => (v.why[x.n] = [`入賞リスト（${ref.name}）のカード`]));
        v.swaps.forEach((w) => (v.why[w.in] = [`${short(w.out)}と入れ替え：${w.why}`]));
        v.aim = v.same ? `${ref.name}の入賞リストが、もう教えに合っています。` : `${ref.name}の入賞リストを、教えに合わせて${v.swaps.reduce((a, w) => a + w.q, 0)}枚入れ替え。`;
        finish(v, ax, refUse, A);
      }
    }
    if (ref) {
      ["core", "aggro", "control", "meta", "cheat", "novel"].forEach((k) => {
        const v = swapVariant(k, ref, ax, pool, ctx, p2, reg, prof);
        if (!v || !v.swaps.length) return;
        teachOn(v, ref, ax, A, prof, pool, 4);
        v.why = {};
        v.cards.forEach((x) => (v.why[x.n] = [`入賞リスト（${ref.name}）のカード`]));
        v.swaps.forEach((w) => (v.why[w.in] = [`${short(w.out)}と入れ替え：${w.why}（${w.num || ""}）`]));
        v.novel = k === "novel";
        v.aim = `${ref.name}の入賞リストを土台に${v.swaps.length}か所入れ替え。` + aimOf({ ...v, kind: k === "novel" ? "novel" : k }, ax, ctx, null);
        finish(v, ax, refUse, A);
      });
      // 自分のデッキ（軸入り）を土台にした案
      bases
        .filter((d) => d.src === "mine")
        .slice(0, 1)
        .forEach((mine) => {
          const v = swapVariant("core", mine, ax, pool, ctx, p2, reg, profileOf([mine, refUse], ctx.infoOf));
          if (!v) return;
          teachOn(v, mine, ax, A, profileOf([mine, refUse], ctx.infoOf), pool, 4);
          v.label = `あなたの${mine.name}型`;
          v.why = {};
          v.cards.forEach((x) => (v.why[x.n] = [`あなたのリスト（${mine.name}）のカード`]));
          v.swaps.forEach((w) => (v.why[w.in] = [`${short(w.out)}と入れ替え：${w.why}（${w.num || ""}）`]));
          v.aim = `あなたの${mine.name}を土台に${v.swaps.length}か所入れ替え。`;
          finish(v, ax, refUse, A);
        });
    }
    // 新しい型（土台なしで、効果文のつながりから組む）。基準は同じ型の入賞リスト、なければ環境でいちばん強い入賞リスト
    const g = generate({ ...prefs, axis: A.axis }, ctx, env, { kinds: ref ? ["novel", "cheat"] : ["novel", "cheat", "core", "aggro", "control"], max: 5 });
    g.cands.forEach((c) => {
      const chk = checkStats(c.cards, profileOf(tierDecks.length ? tierDecks : [refUse], ctx.infoOf), ctx.infoOf);
      const v = { ...c, kind: "new", label: c.novel ? "新しい型" : `新しく組んだ${c.label}`, novel: true, swaps: [], base: null, simBase: overlap(c.cards, refUse.cards), check: chk };
      if (sumQ(v.cards) === 40) {
        teachOn(v, refUse, ax, A, profileOf(tierDecks.length ? tierDecks : [refUse], ctx.infoOf), pool, 6);
        v.simBase = overlap(v.cards, refUse.cards);
        v.swaps.forEach((w) => (v.why = { ...v.why, [w.in]: [w.why] }));
        v.swaps = [];
      }
      v.aim = `入賞リストを使わず新しく組んだ形。${c.aim || ""}`;
      finish(v, ax, refUse, A);
    });
  });
  return { ax: firstAx || { names: [], sample: null, races: [] }, cands: cands.slice(0, opt.max || 12), refs: [...refs.values()], pool: [...pools.values()] };
}

// 出してよいかの判定。res：案の試合結果、refRes：比べる入賞リストの試合結果、un：自動で処理できないカード
export const GATE = { margin: 0.04, minRefWr: 0.35, worstDrop: 0.12, heavy: 0.1 };
export function judge(c, res, refRes, un = {}, refCards = []) {
  if (c.check && !c.check.ok) return { ok: false, why: `役わりの枚数が崩れる（${c.check.bad.join("・")}）` };
  const refUn = refCards.filter((x) => un[x.n]).map((x) => x.n);
  if (refUn.length) return { ok: false, unreliable: true, why: `比べる入賞リストに自動で処理できないカード（${refUn.slice(0, 3).map(short).join("・")}）があり、強さを正しく測れない` };
  const u = c.cards.filter((x) => un[x.n]).map((x) => x.n);
  if (u.length) return { ok: false, why: `自動で処理できないカード（${u.slice(0, 3).map(short).join("・")}）が入り、未検証` };
  if (!res) return { ok: false, need: true };
  if (res.error) return { ok: false, why: res.error };
  if (!refRes || refRes.error) return { ok: false, unreliable: true, why: "比べる入賞リストを試合させられなかった" };
  if (refRes.wwr < GATE.minRefWr) return { ok: false, unreliable: true, why: `比べる入賞リストが簡単な対戦で${pct(refRes.wwr)}しか勝てず、この型は強さを正しく測れない` };
  const d = res.wwr - refRes.wwr;
  if (d < GATE.margin) return { ok: false, d, why: `入賞リストに${pt(d)}で、はっきり上回らない` };
  let worst = null;
  res.per.forEach((p) => {
    const r = refRes.per.find((x) => x.key === p.key);
    if (!r || p.weight < GATE.heavy) return;
    const dd = p.wr - r.wr;
    if (!worst || dd < worst.d) worst = { d: dd, name: p.name };
  });
  if (worst && worst.d < -GATE.worstDrop) return { ok: false, d, why: `全体は${pt(d)}だが、${worst.name}に${pt(worst.d)}下がる` };
  return { ok: true, d, why: `入賞リストに${pt(d)}（${pct(refRes.wwr)}→${pct(res.wwr)}）` };
}

// 本物の対戦で測る前のふるい：役わりの枚数が崩れていない・入賞リストにない「自動で処理できないカード」を足していない
export function preCheck(c, refCards = [], un = {}) {
  if (c.check && !c.check.ok) return { ok: false, why: `役わりの枚数が崩れる（${c.check.bad.join("・")}）` };
  const inRef = new Set(refCards.map((x) => x.n));
  const add = c.cards.filter((x) => un[x.n] && !inRef.has(x.n)).map((x) => x.n);
  if (add.length) return { ok: false, why: `入賞リストにない、自動で処理できないカード（${add.slice(0, 3).map(short).join("・")}）が入り、正しく測れない` };
  return { ok: true };
}
