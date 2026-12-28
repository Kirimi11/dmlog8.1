// デッキの方針の案を、CPUが自分で作る（2026-12-28 ユーザー「プレイの方針などはわざわざこちらが伝えなくても、試合をしていく中でその内容に気づいて自己学習できるような AI を作りたい」
// 「自分が通す強い動きを覚えておくのはもちろん、対面ごとにこういうプレイが必要みたいなのは相手のデッキを見てから判断できるように」）。
// 使う物：カードの文・デッキの中の枚数・環境デッキ・ふつうに打った試合の記録だけ。人に教わった方針は使わない。カードの名前は書かない。
// 案＝束 { id, g, ps:[部品] }（部品の形は cpuJoseki.js）。g が同じ束は、どれか1つだけ使う。良し悪しは、束をくじで組み合わせて打って見る（下の model*・pick）
// 前に効かなかった形（1手ずつの直し・カードを使う順だけ・ずっと攻める／待つ）は案に入れない。結果は reports/joseki.md・self-review.md
import { cardTags } from "./cpuPolicy.js";
import { classifyMeta, metaHits, foeTraits, TRAITS } from "./cpuMeta.js";
import { blr0, blrAdd, blrView } from "./cpuJosekiLearn.js";

const txt = (c) => [c, ...(c.b || [])].map((f) => [(f.a || []).join(" "), f.e || ""].join("\n")).join("\n").normalize("NFKC").replace(/\([^)]*\)/g, "");
const cost = (c) => +String(c.k ?? "").split(/[／/]/)[0] || 0;
const isSpell = (c) => /呪文/.test(c.t || "") && !/クリーチャー|タマシード|フィールド|城/.test([c, ...(c.b || [])].map((f) => f.t || "").join(" "));
const isCre = (c) => /クリーチャー/.test([c, ...(c.b || [])].map((f) => f.t || "").join(" "));
export const TR = Object.keys(TRAITS);

// 場に残って働くカードらしさ：自分に続けて得がある文・出た時の大きい動き・打点
const engine = (c) => { const e = txt(c); return (e.match(/各ターン|自分のターン中|する時、|した時、|コストを\d+少なく|離れる時/g) || []).length * 1.2 + (e.match(/出た時/g) || []).length + (/[WTQ]・ブレイカー/.test(e) ? 1 : 0) + Math.min(cost(c), 8) / 3; };

// deck：[{ n, q, c }]、foes：[{ name, cards:[{ n, q, c }] }]、games：[{ won, res, used:[カード名] }]（ふつうに打った試合。res＝相手・先攻の分を引いた勝ち）
// tps：負けた試合の分かれ目で別の手を試した結果 [{ k:"u"（使う）|"c"（マナに置く）, over:選んだカード, alt:[{ to, d:勝つ見込みの差 }] }]
export function draft(deck, foes, games = [], tps = []) {
  const out = [], put = (id, g, ps) => ps.length && out.push({ id, g, ps }), L = deck.filter((x) => x.c), names = L.map((x) => x.n);
  const cnt = (f) => L.reduce((a, x) => a + (f(x.c) ? x.q : 0), 0);
  // ① 軸：いつも場に立てておくカード（1体・2体）と、手放さない枚数
  const ax = L.filter((x) => !isSpell(x.c) && x.q >= 2 && cost(x.c) >= 3).sort((a, b) => engine(b.c) * Math.min(b.q, 4) - engine(a.c) * Math.min(a.q, 4)).slice(0, 5);
  ax.forEach((x, i) => {
    for (const t of x.q >= 3 && i < 3 ? [1, 2] : [1]) put(`軸${t}:${x.n}`, "軸:" + x.n, [{ k: "stand", n: x.n, t }, { k: "spare", n: x.n, t }]);
  });
  // ② 軸が立っている間に、マナを増やす・シールドを増やす
  if (cnt((c) => cardTags(c).boost) >= 6) ax.slice(0, 3).forEach((x) => put(`伸ばす:${x.n}`, "伸ばす", [{ k: "grow", n: x.n, t: 8 }]));
  if (cnt((c) => /シールド化/.test(txt(c))) >= 6) ax.slice(0, 2).forEach((x) => put(`盾:${x.n}`, "盾", [{ k: "feed", n: x.n }]));
  // ③ 枚数の少ない決め手：ふつうの試合で、使えた時によく勝ったカードを探しに行く
  const win = (n) => { const a = games.filter((g) => g.used.includes(n)), b = games.filter((g) => !g.used.includes(n)), m = (l) => l.reduce((s, g) => s + g.res, 0) / Math.max(1, l.length); return a.length >= 8 && b.length >= 8 ? (m(a) - m(b)) / Math.sqrt(0.22 / a.length + 0.22 / b.length) : 0; };
  const rare = L.filter((x) => x.q <= 2 && !ax.slice(0, 3).includes(x)).map((x) => ({ n: x.n, z: win(x.n) })).filter((x) => x.z > 1).sort((a, b) => b.z - a.z);
  if (rare.length) ax.slice(0, 2).forEach((x) => put(`探す:${x.n}`, "探す", [{ k: "seek", n: x.n, l: rare.slice(0, 2).map((y) => y.n) }]));
  // ④ メタのカード：環境のどんな性質のデッキに刺さるかを文から計算し、その性質の相手に早く出す
  const F = foes.map((f) => ({ tr: foeTraits(f.cards), h: metaHits(L, f.cards).cards }));
  const mt = L.filter((x) => cost(x.c) <= 4 && classifyMeta(x.c).length).map((x) => {
    const best = TR.map((m) => { const a = F.filter((f) => f.tr[m] >= 0.5), b = F.filter((f) => !(f.tr[m] >= 0.5)), av = (l) => l.reduce((s, f) => s + ((f.h[x.n] || {}).hit || 0), 0) / Math.max(1, l.length); return a.length ? { m, hi: av(a), d: av(a) - (b.length ? av(b) : 0) } : { m, hi: 0, d: 0 }; }).sort((p, q) => q.hi + q.d - p.hi - p.d)[0];
    return { ...x, best };
  }).filter((x) => x.best.hi >= 0.15).sort((a, b) => b.best.hi - a.best.hi);
  mt.slice(0, 4).forEach((x) => put(`メタ:${x.n}`, "メタ:" + x.n, [{ k: "pref", n: x.n, m: x.best.m, t: 4 }]));
  // ⑤ 早い番から置いておくと働き続けるカード
  L.filter((x) => !isSpell(x.c) && x.q >= 3 && cost(x.c) <= 3 && !ax.slice(0, 3).includes(x)).sort((a, b) => engine(b.c) - engine(a.c)).slice(0, 3).forEach((x) => put(`早出し:${x.n}`, "早出し:" + x.n, [{ k: "go", n: x.n }]));
  // ⑥ 相手の番に手札から使うカードを1枚持っておく
  L.filter((x) => /ニンジャ・ストライク|S・バック|革命0トリガー/.test(txt(x.c))).slice(0, 2).forEach((x) => put(`構える:${x.n}`, "構える:" + x.n, [{ k: "spare", n: x.n, t: 1 }]));
  // ⑦ 墓地を使うデッキ：捨てる順・戻す順（大きい物から）
  const rev = cnt((c) => /墓地から/.test(txt(c))), dis = cnt((c) => /自分の手札[^。]{0,16}捨て/.test(txt(c))), big = L.filter((x) => isCre(x.c)).sort((a, b) => cost(b.c) - cost(a.c)).slice(0, 5).map((x) => x.n);
  if (rev >= 6 && big.length > 1) put("墓地から", "墓地から", [{ k: "pull", l: big }]);
  if (rev >= 6 && dis >= 4 && big.length > 1) put("捨てる", "捨てる", [{ k: "toss", l: big }]);
  // ⑧ 負けた試合の分かれ目：別の手のほうが、何度やっても良かったカード（先に使う）・マナに置かないほうが良かったカード（1枚残す）
  const sc = {}, note = (k, d) => { const e = (sc[k] = sc[k] || { n: 0, s: 0, q: 0 }); e.n++; e.s += d; e.q += d * d; };
  tps.forEach((x) => x.alt.forEach((a) => { if (x.k === "u") { if (a.to !== "-") note("u|" + a.to, a.d); } else if (x.over !== "-") note("c|" + x.over, a.d); }));
  Object.entries(sc).map(([k, e]) => ({ k: k[0], n: k.slice(2), z: e.s / Math.sqrt(e.q + 0.02), c: e.n })).filter((x) => x.c >= 4 && x.z > 1.2).sort((a, b) => b.z - a.z).slice(0, 5).forEach((x) => put(`分かれ目${x.k === "u" ? "使う" : "残す"}:${x.n}`, (x.k === "u" ? "早出し:" : "構える:") + x.n, [x.k === "u" ? { k: "go", n: x.n } : { k: "spare", n: x.n, t: 1 }]));
  // ⑨ 受けの薄い相手には早く詰める（いつから）
  for (const t of [4, 6]) put(`詰める${t}`, "詰める", [{ k: "press", m: "thin", t }]);
  return out.filter((b) => b.ps.every((p) => !p.n || names.includes(p.n)));
}

// ---- 効き目の見積もり：勝ち＝相手＋先攻＋束＋束×相手の性質。性質との掛け算を見るので、ある性質の相手にだけ効く束も分かる
export const newModel = (B, foes) => { const nt = TR.length, m = blr0(2 + foes.length, B.length * (1 + nt)); for (let i = 0; i < B.length * nt; i++) { const k = 2 + foes.length + B.length + i; m.A[k][k] = 260; } for (let i = 0; i < B.length; i++) { const k = 2 + foes.length + i; m.A[k][k] = 90; } return m; };
const mid = (foes) => TR.map((t) => foes.reduce((a, f) => a + f.tr[t], 0) / foes.length);
const row = (B, foes, f, first, on) => { const c = mid(foes); return [1, first ? 0.5 : -0.5, ...foes.map((x) => (x === f ? 1 : 0)), ...B.map((_, i) => (on.includes(i) ? 1 : 0)), ...B.flatMap((_, i) => TR.map((t, j) => (on.includes(i) ? f.tr[t] - c[j] : 0)))]; };
export const addGame = (m, B, foes, f, first, on, won) => blrAdd(m, row(B, foes, f, first, on), won);
const effOf = (v, B, foes, f) => { const c = mid(foes), nt = TR.length; return B.map((_, i) => v[i] + TR.reduce((a, t, j) => a + v[B.length + i * nt + j] * (f.tr[t] - c[j]), 0)); };
// 次の試合に入れる束：見込みからくじを引き、その相手に効きそうな物（同じ g は1つ・4つまで）。はじめの warm 試合は当てずっぽう
export function pick(m, B, foes, f, rnd, gs, warm = 200) {
  const e = m.k < warm ? B.map(() => rnd() - 0.6) : effOf(blrView(m).draw(gs), B, foes, f), used = new Set(), on = [];
  for (const [v, i] of e.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0])) if (v > 0 && on.length < 4 && !used.has(B[i].g)) used.add(B[i].g), on.push(i);
  return on;
}
const uniq = (l) => l.filter((p, i) => !l.some((q, j) => j < i && JSON.stringify(q) === JSON.stringify(p)));
// 決める：束ごとに「いつも」「性質 m の相手だけ」「m でない相手だけ」のうち、環境の割合で重みをつけた得がいちばん大きい形。得が min に足りない束は入れない
export function decide(m, B, foes, { min = 0.012, max = 5 } = {}) {
  const v = blrView(m).mean, E = foes.map((f) => effOf(v, B, foes, f)), W = foes.map((f) => Math.max(1, f.rate || 1)), all = W.reduce((a, b) => a + b, 0);
  const L = B.map((b, i) => {
    const gain = (ok) => foes.reduce((a, f, j) => a + (ok(f) ? W[j] * E[j][i] : 0), 0) / all, l = [{ w: "", g: gain(() => true) }];
    for (const t of TR) for (const no of [0, 1]) { const ok = (f) => (f.tr[t] >= 0.5) !== !!no; if (foes.some(ok) && !foes.every(ok)) l.push({ w: (no ? "!" : "") + t, g: gain(ok) - 0.006 }); }
    const w = l.sort((a, b2) => b2.g - a.g)[0];
    return { i, id: b.id, g: b.g, gain: w.g, w: w.w, by: Object.fromEntries(foes.map((f, j) => [f.name, Math.round(E[j][i] * 1000) / 10])) };
  }).sort((a, b) => b.gain - a.gain);
  const used = new Set(), on = [];
  for (const x of L) if (x.gain >= min && on.length < max && !used.has(x.g)) used.add(x.g), on.push(x);
  return { on, all: L, c: uniq(on.flatMap((x) => B[x.i].ps.map((p) => ({ ...p, ...(x.w ? { if: x.w } : {}) })))) };
}
