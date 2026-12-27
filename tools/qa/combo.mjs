// カードの組み合わせを自動で動かして、おかしい所を見つける道具（12-26。くわしくは共有の reports/combo-sweep.md）
//   node tools/qa/combo.mjs pair [--deck 名前] [--ev sum,atk…] [--from 0 --to 100]   … 2枚の組。1枚だけの時（もう1枚は能力なしの写し「無能・〜」）に出る誘発が、2枚の時も出るかを比べる
//   node tools/qa/combo.mjs fuzz [--n 400] [--seed 1] [--deck 名前] [--vs 名前]       … デッキのカードで乱数の盤面を作り、乱数で使う・攻撃する・答える
//   node tools/qa/combo.mjs one '<場面のJSON>' [-v]                                   … 見つけた1件をもう一度（結果のファイルの sc をそのまま渡す）
//   node tools/qa/combo.mjs stat [--two /tmp/combo/stat1.jsonl --n 3000]              … ずっと働く能力（コスト・パワー・攻撃できるか）。まず1枚ずつ、何が変わるかを全カードで測り（--two なし）、変える物どうしの2枚を足し算と比べる（--two）
//   node tools/qa/combo.mjs perm [--g enter,leave…] [--n 40] [--seed 1]               … 同じ出来事に働くカードを2枚ならべ、並べる順を入れかえても同じ結果になるか・1枚の時の誘発が消えないか（効果の種類 × 種類の表）
//   node tools/qa/combo.mjs twice                                                … 1つの出来事に、同じカードの2種類の誘発が同時に出ないか（同じ文を2か所で読んでいる物を探す）
//   node tools/qa/combo.mjs solo [--list ファイル] [--ev sum,atk,kill]               … 1枚ずつ、使う・攻撃する・破壊される を「する」方で動かし、例外と止まりだけを見る（--list は [[名前,場面]…] の JSON）
//   node tools/qa/combo.mjs idle [--side me,opp]                                     … どのゾーンも多い盤面に置いただけで、何か起きる（勝つ・動く・待機に入る）カードを探す
//   node tools/qa/combo.mjs stay [--ev sum,atk,end]                              … 「相手のカードの効果では離れない」（ドギラゴン逆）を付けた場から、離れてしまうカードを探す（結果の gone）
// 結果：/tmp/combo/<名前>.jsonl（--out で変える）。見る所は check() と pair の比べ方
import { spawn } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), R = path.join(path.dirname(me), "../.."), J = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
const [, , mode, ...av] = process.argv, opt = (k, d) => { const i = av.indexOf("--" + k); return i < 0 ? d : av[i + 1]; }, V = av.includes("-v");
export const DECKS = () => { const m = new Map(), add = (n, l) => { if (m.has(n)) { const h = m.get(n); for (const c of l) if (!h.includes(c)) h.push(c); } else m.set(n, [...l]); };
  for (const f of ["public/tier-lists.json", "tools/headless/bench-decks.json", ...(process.env.DECKS || "").split(",").filter(Boolean)]) for (const d of (path.isAbsolute(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : J(f)).decks) add(d.archetype || d.name, (d.cards || []).map((c) => c.n)); return m; };
const NO = "無能・";
const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pickN = (r, l, n) => { const c = [...l], o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(r() * c.length), 1)[0]); return o; };

// ---- 仕事の一覧 ----
const base = J("public/cards.json"), byN = new Map(base.map((c) => [c.n, c]));
const typ = (n) => String((byN.get(n.replace(NO, "")) || {}).t || ""), isCr = (n) => /クリーチャー/.test(typ(n)), isSp = (n) => /^呪文/.test(typ(n)), isEvo = (n) => /進化/.test(typ(n)) && !/NEO/.test(typ(n));
const HY = /超次元|サイキック|ドラグハート|GR|ドルマゲドン|零龍|最終禁断|禁断/;
const spc = (n) => HY.test(typ(n));
export function pairJobs() {
  const out = [], evs = (opt("ev", "sum,atk,kill,bounce") || "").split(","), D = opt("deck", ""), seen = new Set();
  for (const [dn, l0] of DECKS()) { if (D && !dn.includes(D)) continue; const l = l0.filter((n) => byN.has(n));
    for (const x of l) for (const y of l) { if (x === y || (isSp(x) && !isCr(x)) || spc(y) && !isCr(y)) continue;
      for (const ev of evs) { if (ev !== "sum" && !isCr(y)) continue; const k = [x, y, ev].join("|"); if (seen.has(k)) continue; seen.add(k); out.push({ m: "pair", d: dn, x, y, ev, pool: l, seed: seen.size }); } } }
  return out;
}
// 同じカードが2枚：誘発の数は、1枚の時のちょうど2倍のはず（「各ターンに1度」も1枚につき1回）。side：自分に2枚／相手に2枚／1枚ずつ
export function dupJobs() {
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("").replace(/（[^）]*）/g, ""), qa = J("public/qa.json").by, l = base.filter((c) => !/^呪文/.test(c.t || "") && !spc(c.n) && !/エグザイル|オレガ|オーラ|ドリーム|セル|ルール|儀|ランド|カード|城|クロスギア/.test(c.t || "") && /(?<!この)(?:クリーチャー|エレメント|カード|シールド|タマシード|呪文|手札|マナゾーン|墓地|山札)[^。、このに]{0,16}(?:出た|離れた|破壊された|攻撃する|引いた|捨てた|捨てられた|唱えた|置かれた|置いた|加えた|加えられた|選んだ|タップした|使った|実行した|召喚した|ブレイクされた)(?:時|たび)、/.test(T(c.n)));
  l.sort((p, q) => (qa[q.n] || []).length - (qa[p.n] || []).length);
  return l.flatMap((c) => (opt("side", "me,opp,vs")).split(",").map((side) => ({ m: "dup", x: c.n, side, pool: [c.n, "聖魔連結王 ドルファディロム", "ボルシャック・ドラゴン", "デーモン・ハンド"] })));
}
function dupScene(j, f) { // f：2枚それぞれ、本物（1）か写し（0）
  const X = (r) => ({ n: r ? j.x : NO + j.x, ...(isEvo(j.x) ? { under: [NO + j.x] } : {}) }), DO = NO + "聖魔連結王 ドルファディロム", BO = NO + "ボルシャック・ドラゴン", DS = NO + "デーモン・ハンド", sh = Array(5).fill(BO), dk = Array(20).fill(BO), mv = (from, to) => (x) => x.fx(x.A, [{ k: "pick", from, n: 1, may: false, to, f: {}, cond: "カード" }]);
  const xa = j.side === "me" ? f.map(X) : j.side === "vs" ? [X(f[0])] : [], xb = j.side === "opp" ? f.map(X) : j.side === "vs" ? [X(f[1])] : [];
  return { A: { battle: [...xa, BO, BO], hand: [DS, BO, BO, DO], mana: Array(9).fill(BO), grave: [BO, BO, DO], shield: sh, deck: dk }, B: { battle: [...xb, BO, { n: BO, tap: 1 }], mana: Array(7).fill(BO), hand: [BO, BO], grave: [BO], shield: sh, deck: dk }, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }]), mv("hand", "grave"), mv("hand", "mana"), mv("mana", "hand"), mv("shield", "hand"), mv("grave", "hand"), "put " + DO, "use " + DS, "atk " + BO, "kill " + BO, "bounce " + BO], max: 600, dcl: false };
}
// 全部のカードから：X＝ほかのカードに働く物（誘発・かわりに・無視・与える・制限）、Y＝何かの「〜時」を持つ物
export function wideJobs() {
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）/g, ""), n = +opt("n", 400), s0 = +opt("seed", 1), XR = new RegExp(opt("xr", "他の|自分の.{0,14}(?:が|は)|相手の.{0,14}(?:が|は)|(?:かわり|代わり)に|無視|すべて|与える|誰も|各プレイヤー")), YR = new RegExp(opt("yr", "時、|する時|した時|(?:かわり|代わり)に")), qa = J("public/qa.json").by;
  const ok = base.filter((c) => !spc(c.n) && !/エグザイル|オレガ|オーラ|ドリーム|セル|ルール|儀|ランド|カード/.test(c.t || "")), wt = (c) => 1 + Math.min(6, (qa[c.n] || []).length) + (/^dm(?:2[4-6])/.test(c.i || "") ? 4 : 0);
  const bag = (l) => { const o = []; for (const c of l) for (let i = wt(c); i--; ) o.push(c.n); return o; }, X = bag(ok.filter((c) => !/^(?:呪文)/.test(c.t || "") && XR.test(T(c.n)))), Y = bag(ok.filter((c) => YR.test(T(c.n)))), cr = ok.filter((c) => isCr(c.n) && !isEvo(c.n)), out = [];
  for (let i = 0; i < n; i++) { const r = rng(s0 * 100003 + i), x = X[Math.floor(r() * X.length)]; let y = Y[Math.floor(r() * Y.length)]; if (x === y) continue; const c = byN.get(y), near = cr.filter((k) => k.n !== x && k.n !== y && (k.c || []).some((v) => (c.c || []).includes(v)) && (k.r || []).some((v) => (c.r || []).some((w) => w.includes(v) || v.includes(w)))), pool = [...pickN(r, near, 5), ...pickN(r, cr, 4)].map((k) => k.n);
    const evs = isCr(y) ? ["sum", "sum", "atk", "kill", "bounce"] : ["sum"]; out.push({ m: "pair", d: "wide", x, y, ev: evs[Math.floor(r() * evs.length)], xs: r() < 0.4 ? "opp" : "me", by: r() < 0.5 ? "opp" : "me", pool: [...pool, x, y], seed: s0 * 100003 + i, ...(av.includes("--yes") ? { yes: 1 } : {}), ...(av.includes("--add") ? { add: 1 } : {}) }); }
  return out;
}
// 無視：《∞龍 ゲンムエンペラー》がいる時、コスト5以下のクリーチャーは「能力なしの写し」と全部同じ結果になるはず（全カード）。--ig 封印：封印されたクリーチャーも同じ
export function ignJobs() {
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("").replace(/（[^）]*）/g, ""), l = base.filter((c) => /^(?!.*(?:呪文|タマシード)).*クリーチャー/.test(c.t || "") && !spc(c.n) && +c.k <= 5 && !/^0/.test(c.p || "") && T(c.n) && !(c.b || []).length), out = [];
  for (const c of l) for (const s of (opt("sc", "1,2,3")).split(",")) out.push({ m: "ign", x: c.n, s: +s, pool: [c.n, "聖魔連結王 ドルファディロム", "ボルシャック・ドラゴン", "デーモン・ハンド"], seal: opt("ig", "") === "封印" ? 1 : 0 });
  return out;
}
function ignScene(j, sx) {
  const X = { n: sx ? NO + j.x : j.x, ...(isEvo(j.x) ? { under: [NO + j.x] } : {}), ...(j.seal ? { seal: ["青銅の鎧"] } : {}) }, DO = NO + "聖魔連結王 ドルファディロム", BO = NO + "ボルシャック・ドラゴン", DS = NO + "デーモン・ハンド", G = j.seal ? [] : ["∞龍 ゲンムエンペラー"], xn = X.n.split("／")[0];
  const m = 9, sh = Array(5).fill(BO), dk = Array(20).fill(BO);
  if (j.s === 1) return { A: { battle: [...G, BO, BO], hand: [DS, DO], grave: [DO], mana: Array(m).fill(BO), shield: sh, deck: dk }, B: { battle: [{ ...X, tap: 1 }, BO], mana: Array(7).fill(BO), hand: [BO, BO], grave: [BO], shield: sh, deck: dk }, go: ["put " + DO, "use " + DS, "use " + DO, "atk " + BO], max: 260, dcl: false };
  if (j.s === 2) return { A: { battle: [...G, BO], mana: Array(m).fill(BO), shield: sh, deck: dk, hand: 1 }, B: { battle: [X, BO], mana: Array(7).fill(BO), hand: [BO, BO], grave: [BO], shield: sh, deck: dk }, go: ["kill " + xn], max: 260, dcl: false };
  // 4・5：X のそばで、引く・捨てる・マナに置く・シールドを動かす・墓地から戻す・ほかのクリーチャーの攻撃と破壊（4＝自分の X、5＝相手の X）。6・7：ターンの終わりと、次のターンのはじめ
  const mv = (from, to, o = {}) => (x) => x.fx(x.A, [{ k: "pick", from, n: 1, may: false, to, f: {}, cond: "カード", ...o }]);
  if (j.s === 4 || j.s === 5) return { A: { battle: [...G, ...(j.s === 4 ? [X] : []), BO, BO], hand: [DS, BO, BO], mana: Array(m).fill(BO), grave: [BO, BO], shield: sh, deck: dk }, B: { battle: [...(j.s === 5 ? [X] : []), BO, { n: BO, tap: 1 }], mana: Array(7).fill(BO), hand: [BO, BO], grave: [BO], shield: sh, deck: dk }, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }]), mv("hand", "grave"), mv("hand", "mana"), mv("mana", "hand"), mv("shield", "hand"), mv("grave", "hand"), mv("hand", "shield"), "use " + DS, "atk " + BO, "kill " + BO], max: 420, dcl: false };
  if (j.s === 6 || j.s === 7) return { A: { battle: [...G, ...(j.s === 6 ? [X] : []), BO], hand: [BO], mana: Array(m).fill(BO), grave: [BO], shield: sh, deck: dk }, B: { battle: [...(j.s === 7 ? [X] : []), BO], mana: Array(7).fill(BO), hand: [BO, BO], grave: [BO], shield: sh, deck: dk }, go: ["end", "wait 3", (x) => x.B.S().vsTurn !== "me" && x.B.S().nextTurn(), "wait 3"], max: 420, dcl: false };
  return { A: { battle: [...G, X, BO], hand: [DO, BO], mana: Array(m).fill(BO), grave: [BO], shield: sh, deck: dk }, B: { battle: [{ n: BO, tap: 1 }], mana: Array(7).fill(BO), hand: [BO, BO], shield: sh, deck: dk }, go: ["use " + DO, "atk " + xn, "tomana " + xn], max: 260, dcl: false };
}
const FILL = "予言者クルト";
const soloScene = (j) => { const r = rng(j.seed + 11), pl = j.pool.filter((n) => n !== j.x), any = (k) => Array.from({ length: k }, () => NO + pl[Math.floor(r() * pl.length)]), up = (n) => (isEvo(n) ? { under: [NO + n] } : {}), inB = j.ev !== "sum", x1 = j.x.split("／")[0];
  if (j.ev === "opp") return { A: { battle: [NO + "ボルシャック・ドラゴン", any(1)[0]], hand: ["デーモン・ハンド", ...any(4)], mana: any(12), grave: any(7), deck: any(20), shield: any(4) }, B: { battle: [{ n: j.x, ...up(j.x) }, ...any(2), { n: "アクア・ハルカス", tap: 1 }], hand: any(4), mana: any(10), grave: any(6), shield: any(5), deck: any(20) }, go: OPPGO(j, pl), max: 420, dcl: true }; return { A: { battle: [...(inB ? [{ n: j.x, ...up(j.x) }] : []), NO + j.x.split("／")[0] === NO + j.x && !isSp(j.x) ? { n: NO + j.x, ...up(j.x) } : any(1)[0], ...any(2)], hand: [...(inB ? [] : [j.x]), ...any(5)], mana: any(12), grave: any(7), deck: any(20), shield: any(4) }, B: { battle: [...any(2), "青銅の鎧", { n: "アクア・ハルカス", tap: 1 }], hand: any(4), mana: any(6), grave: any(4), shield: any(5), deck: any(20) }, go: j.ev === "end" ? ["end", "b:end", "wait 3"] : j.ev === "opp" ? OPPGO(j, pl) : [(j.ev === "sum" ? "use " : j.ev + " ") + x1], max: j.ev === "opp" ? 420 : 300, dcl: true }; };
// ev opp：X は相手の場。自分がクリーチャーを出す・呪文を唱える・攻撃する・墓地から出す・引く・捨てる
const OPPGO = (j, pl) => [(x) => x.fx(x.A, [{ k: "draw", n: 2 }]), (x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {}, cond: "カード" }]), (x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 1, may: false, to: "battle", f: { type: "クリーチャー" }, cond: "クリーチャー" }]), "use デーモン・ハンド", "atk " + (NO + "ボルシャック・ドラゴン")];
function pairScene(j, sx, sy) { // sx・sy：その札を能力なしにする
  const r = rng(j.seed), N = (n, s) => (s ? NO + n : n), X = N(j.x, sx), Y = N(j.y, sy), ot = j.pool.filter((n) => n !== j.x && n !== j.y), cr = ot.filter((n) => isCr(n) && !spc(n));
  const z = pickN(r, cr, 2).map((n) => NO + n), pl = [...j.pool].filter((n) => !spc(n)), more = (k) => Array.from({ length: k }, () => NO + pl[Math.floor(r() * pl.length)]);
  const inB = j.ev !== "sum", evoB = (n) => (isEvo(n) ? { n: "", under: [NO + (cr[0] || pl[0])] } : {});
  const put = (n, b) => ({ ...evoB(b), n, ...(spc(b) ? {} : {}) });
  const A = { battle: [put(X, j.x), ...z, ...(inB ? [put(Y, j.y)] : [])], hand: [...(inB ? [] : [Y]), ...more(3)], mana: more(9), grave: more(5), deck: more(18), shield: more(5) };
  const B = { battle: [FILL, "青銅の鎧", { n: "アクア・ハルカス", tap: 1 }], hand: 3, mana: 5, grave: 2, shield: 5, deck: 20 };
  const y1 = Y.split("／")[0], go = [(j.ev === "sum" ? "use " : j.ev + " ") + y1];
  if (j.xs === "opp") { A.battle.shift(); B.battle.unshift(put(X, j.x)); }
  return { A, B, go: j.by === "opp" && ["kill", "bounce", "tomana"].includes(j.ev) ? go.map((g) => "b:" + g) : go, max: 260, dcl: !!j.yes };
}
export function fuzzJobs() {
  const out = [], n = +opt("n", 200), s0 = +opt("seed", 1), D = opt("deck", ""), W = opt("vs", ""), ds = [...DECKS()].map(([k, l]) => [k, l.filter((x) => byN.has(x))]), a = ds.filter(([k]) => k.includes(D)), b = ds.filter(([k]) => k.includes(W));
  for (let i = 0; i < n; i++) { const r = rng(s0 * 100003 + i); out.push(av.includes("--wide") ? { m: "fuzz", seed: s0 * 100003 + i, a: "wide", b: "wide" } : { m: "fuzz", seed: s0 * 100003 + i, a: a[Math.floor(r() * a.length)][0], b: b[Math.floor(r() * b.length)][0] }); }
  return out;
}
const D0 = DECKS();
// --wide：環境デッキのかわりに、全部のカードから選んだ12枚の組（同じ文明・種族を多めに）どうし
const wideDeck = (r) => { const c0 = WPOOL()[Math.floor(r() * WPOOL().length)], l = WPOOL(), near = l.filter((k) => (k.c || []).some((v) => (c0.c || []).includes(v)) && (k.r || []).some((v) => (c0.r || []).some((w) => w.includes(v) || v.includes(w)))); return [c0, ...pickN(r, near, 5), ...pickN(r, l, 8)].map((c) => c.n); };
let WP = null; const WPOOL = () => (WP = WP || (() => { const qa = J("public/qa.json").by; return base.filter((c) => !spc(c.n) && !/エグザイル|オレガ|オーラ|ドリーム|セル|ルール|儀|ランド|カード/.test(c.t || "") && ((qa[c.n] || []).length >= 2 || /^dm(?:2[3-6])/.test(c.i || ""))); })());
function fuzzScene(j) {
  const r = rng(j.seed), wd = {}, deckOf = (n) => (n === "wide" ? (wd[n + Object.keys(wd).length] = wideDeck(r)) : D0.get(n).filter((x) => byN.has(x)));
  const side = (n) => { const l = deckOf(n), m = l.filter((x) => !spc(x)), hy = l.filter(spc), any = (k) => Array.from({ length: k }, () => m[Math.floor(r() * m.length)]), perm = m.filter((x) => !isSp(x) || isCr(x)), cr = m.filter((x) => isCr(x) && !isEvo(x));
    const bt = Array.from({ length: 1 + Math.floor(r() * 4) }, () => perm[Math.floor(r() * perm.length)]).map((x) => ({ n: x, ...(isEvo(x) && cr.length ? { under: [cr[Math.floor(r() * cr.length)]] } : {}), ...(r() < 0.25 ? { tap: 1 } : {}) }));
    return { battle: bt, hand: any(4 + Math.floor(r() * 3)), mana: any(6 + Math.floor(r() * 5)), grave: any(2 + Math.floor(r() * 5)), shield: any(1 + Math.floor(r() * 5)), deck: any(18), ...(hy.length ? { hyper: pickN(r, hy, 8) } : {}) }; };
  const A = side(j.a), B = side(j.b), go = [], n = 3 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) go.push(r() < 0.12 && i ? "end" : r() < 0.55 ? "~use" : "~atk");
  return { A, B, go, max: 420 };
}

// ---- 1件を動かす ----
let lib = null; const TT = {};
export const idleJobs = () => { const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）/g, ""); return base.filter((c) => !/^呪文/.test(c.t || "") && !spc(c.n) && /以上|以下|あれば|なければ|いれば|枚につき|体につき/.test(T(c.n))).flatMap((c) => opt("side", "me,opp").split(",").map((side) => ({ m: "idle", x: c.n, side, pool: [c.n, "聖魔連結王 ドルファディロム", "ボルシャック・ドラゴン", "アクア・ハルカス", "デーモン・ハンド"] }))); };
const idleScene = (j, on) => { const DO = NO + "聖魔連結王 ドルファディロム", BO = NO + "ボルシャック・ドラゴン", HA = NO + "アクア・ハルカス", X = { n: on ? j.x : NO + j.x, ...(isEvo(j.x) ? { under: [NO + j.x] } : {}) }, R = (n) => Array.from({ length: n }, (_, i) => [DO, BO, HA][i % 3]);
  return { A: { battle: [...(j.side === "me" ? [X] : []), ...R(19)], hand: R(11), mana: R(41), grave: R(21), shield: R(11), deck: R(20) }, B: { battle: [...(j.side === "opp" ? [X] : []), ...R(12)], hand: R(11), mana: R(20), grave: R(21), shield: R(11), deck: R(20) }, go: ["wait 2"], max: 120, dcl: false }; };
export function soloJobs() {
  const cr = base.filter((c) => /クリーチャー/.test(c.t || "") && !isEvo(c.n) && !spc(c.n)), s0 = +opt("seed", 1), evs = opt("ev", "sum,atk,kill").split(","), l = opt("list") ? JSON.parse(fs.readFileSync(opt("list"), "utf8")) : base.filter((c) => !spc(c.n)).flatMap((c) => evs.filter((e) => e === "sum" || isCr(c.n)).map((e) => [c.n, e]));
  const tx = J("public/cards-text.json"), RX = { end: /ターンの(?:はじめ|終わり)|ターン中/, opp: /相手|クリーチャーが|呪文を/ }; return l.filter(([n, e]) => byN.has(n) && !spc(n) && (!RX[e] || RX[e].test([].concat(tx[n] || []).join("")))).map(([n, ev], i) => { const r = rng(s0 * 7 + i), c = byN.get(n), near = cr.filter((k) => k.n !== n && (k.c || []).some((v) => (c.c || []).includes(v)) && (k.r || []).some((v) => (c.r || []).some((w) => w.includes(v) || v.includes(w)))); return { m: "solo", x: n, ev, seed: i, pool: [...pickN(r, near, 6), ...pickN(r, cr, 4)].map((k) => k.n).concat(n, ev === "opp" ? ["ボルシャック・ドラゴン"] : []) }; });
}
// 同じ出来事に働くカードどうし（効果の種類 × 種類）。並べる順だけを変えて比べる
const OT = "(?:自分の|相手の|他の|クリーチャーが|カードが|エレメントが|いずれかの|誰かが|プレイヤーが|相手が|自分が)[^。、]*";
const PG = { enter: OT + "(?:出る|出た|召喚する|召喚した|出す|出した)時", leave: OT + "(?:破壊される|破壊された|離れる|離れた|置かれる|置かれた)時", atk: OT + "(?:攻撃する|攻撃した|ブロックする|ブロックした)時", spell: "呪文を?[^。、]*(?:唱える|唱えた)時", draw: OT + "(?:引く|引いた)時", disc: OT + "(?:捨てる|捨てた|捨てられる|捨てられた)時", brk: "シールド[^。、]*(?:ブレイクする|ブレイクした|ブレイクされる|ブレイクされた|離れる|離れた|加える|加えた|置かれる|置かれた)時", mana: "マナゾーン[^。、]*(?:置く|置いた|置かれる|置かれた|離れる|離れた)時", end: "ターンの(?:終わり|はじめ)に" };
// 離れない：相手の場の全部に「相手のカードの効果では離れない」（ドギラゴン逆）を付けて、場から動かすカードを1枚ずつ使い、離れてしまう物を探す（--ev sum,atk,end　--tx 文の正規表現）
export function stayJobs() {
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）/g, ""), RX = new RegExp(opt("tx", "相手の?(?:[^。\\n]{0,30})(?:クリーチャー|カード|エレメント|ゾーン)[^。\\n]{0,40}(?:破壊|戻|置|加え|シールド化|出)|クリーチャー(?:を|・|すべて)[^。\\n]{0,20}(?:破壊|戻|置)|相手は[^。\\n]*(?:クリーチャー|エレメント|カード|バトルゾーン)")), RE = { sum: /./, atk: /攻撃|ブレイク|バトル/, end: /ターンの(?:はじめ|終わり)/ }, evs = opt("ev", "sum").split(",").map((e) => (RE[e] ? e : "sum"));
  return base.filter((c) => !spc(c.n) && RX.test(T(c.n)) && /クリーチャー|カード|エレメント/.test(T(c.n))).flatMap((c) => evs.filter((e) => RE[e].test(T(c.n)) && (e === "sum" || isCr(c.n))).map((ev, i) => ({ m: "stay", x: c.n, ev, seed: i, pool: [c.n, "聖魔連結王 ドルファディロム", "ボルシャック・ドラゴン", "デーモン・ハンド", "青銅の鎧"] })));
}
// ev keep：X が相手の場にいて「相手のカードの効果では離れない」。破壊・手札に戻す・マナ送りの呪文を使っても、X が残り、ほかのゾーンも変わらないか（「かわりに」を先に使わないか）を見る
export function keepJobs() {
  const l = base.filter((c) => isCr(c.n) && !spc(c.n) && !/^呪文/.test(c.t || "") && new RegExp(opt("tx", "かわりに|離れ|破壊され|EXライフ|エスケープ|セイバー|とどまる|リンク|スター進化")).test([].concat(TXT()[c.n] || []).join("\n").replace(/（[^）]*）/g, "")));
  return l.map((c, i) => ({ m: "stay", x: c.n, ev: "keep", seed: i, pool: [c.n, "ボルシャック・ドラゴン", "デーモン・ハンド", "スパイラル・ゲート", "ナチュラル・トラップ", "聖魔連結王 ドルファディロム"] }));
}
let txC = null; const TXT = () => (txC ||= J("public/cards-text.json"));
async function keepJob(j, V) {
  const BO = NO + "ボルシャック・ドラゴン", x1 = j.x.split("／")[0], out = [], sn = (s) => Object.fromEntries(["battle", "hand", "mana", "grave", "shield", "deck"].map((z) => [z, s.z[z].length])); let id = null, z0 = null;
  const chk = (t) => (x) => { const s = x.B.st(), z1 = sn(s); if (!s.z.battle.includes(id)) out.push(`${t}：離れた`); const d = Object.keys(z1).filter((z) => z1[z] !== z0[z]); if (d.length) out.push(`${t}：${d.map((z) => `${z}${z0[z]}→${z1[z]}`).join(",")}`); z0 = z1; };
  const zz = { hand: Array(3).fill(BO), mana: Array(6).fill(BO), grave: Array(4).fill(BO), deck: Array(15).fill(BO), shield: Array(5).fill(BO) };
  const sc = { a: ["相:" + x1], A: { ...zz, battle: [BO], hand: ["スパイラル・ゲート"] }, B: { ...zz, battle: [{ n: j.x, ...(isEvo(j.x) ? { under: [BO] } : {}) }, BO] }, max: 300, dcl: true, go: [(x) => { id = x.B.st().z.battle[0]; x.B.S().change("点検：離れない", (s) => (s.tmp = [...(s.tmp || []), { id, text: "相手のカードの効果では離れない", oppStay: true, until: "mystart", power: 0, kws: [], bplus: 0, ref: null, srcName: "烈しき切札 ドギラゴン逆", n: 1 }])); z0 = sn(x.B.st()); }, "wait 1",
    ...["kill", "bounce", "tomana"].flatMap((k) => [k === "bounce" ? "spell スパイラル・ゲート" : `${k} ${x1}`, "wait 1", chk(k)])] };
  const o = await run(sc, 5, polT, V); return { id: `keep ${j.x}`, bad: o.ng ? ["落ちた " + o.ng] : o.bad, gone: out, bl: out.length && o.r && o.r.b ? o.r.b.L.slice(-5) : undefined, o: V ? o : undefined, sc: j };
}
// ev st：本物の流れ。《ウィリデ・ゴル・ゲルス》で攻撃→《烈しき切札 ドギラゴン逆》に革命チェンジ→極限ファイナル革命→ブレイクしたシールドの X（S・トリガーなど）を B が使う
export function strigJobs() {
  const l = stayJobs().filter((j) => j.ev === "sum" && /S・トリガー|S・バック|G・ストライク|S・トリガー・プラス|シールドゾーンから|手札に加える/.test([].concat(TXT()[j.x] || []).join("\n")));
  return l.map((j, i) => ({ ...j, ev: "st", seed: i, pool: [j.x, "ボルシャック・ドラゴン", "聖魔連結王 ドルファディロム"] }));
}
async function strigJob(j, V) {
  const BO = NO + "ボルシャック・ドラゴン", W = "ウィリデ・ゴル・ゲルス", DG = "烈しき切札 ドギラゴン逆", out = []; let ids = [];
  const sc = { a: ["/^革命チェンジ$/", "ドギラゴン逆"], A: { battle: [W, BO, "青銅の鎧", { n: "アクア・ハルカス", tap: 1 }, { n: NO + "聖魔連結王 ドルファディロム", under: [BO] }], hand: [DG, BO], mana: Array(6).fill(BO), grave: [BO], shield: Array(5).fill(BO), deck: Array(15).fill(BO) }, B: { battle: [BO, "青銅の鎧"], hand: [BO, BO], mana: Array(9).fill(BO), grave: [BO, "青銅の鎧"], shield: Array(5).fill(j.x), deck: Array(15).fill(BO) }, max: 420, sec: 90,
    go: [(x) => { const h = x.A.S().hist; h.entries[0] = { ...h.entries[0] }; /* 同じ2画面を使い回すので、前の場面の「極限ファイナル革命を使った」を消す */ ids = x.A.st().z.battle.slice(1); }, "atk ウィリデ", "wait 1", (x) => { const s = x.A.st(), dg = s.z.battle.find((i) => s.cards[i].n === DG); if (!(s.tmp || []).some((t) => t.oppStay) && !s.noLose) out.push("極限ファイナル革命を使っていない"); for (const i of [...ids, dg]) if (i == null || !s.z.battle.includes(i)) out.push(s.cards[i] ? s.cards[i].n : "ドギラゴン逆がいない"); }] };
  const o = await run(sc, 5, () => { const y = polY(1); return (q) => (q.P.k === "b" ? y(q) : null); }, V); return { id: `st ${j.x}`, bad: o.ng ? ["落ちた " + o.ng] : o.bad, gone: out, bl: out.length && o.r && o.r.a ? o.r.a.L.slice(-6) : undefined, o: V ? o : undefined, sc: j };
}
async function stayJob(j, V) {
  if (j.ev === "st") return strigJob(j, V);
  if (j.ev === "keep") return keepJob(j, V);
  const sc = soloScene(j), out = [], BO = NO + "ボルシャック・ドラゴン"; let ids = [];
  sc.B = { ...sc.B, battle: [BO, { n: "青銅の鎧" }, { n: "アクア・ハルカス", tap: 1 }, { n: NO + "聖魔連結王 ドルファディロム", under: [BO] }] };
  sc.go = [(x) => { ids = [...x.B.st().z.battle]; x.B.S().change("点検：離れない", (s) => (s.tmp = [...(s.tmp || []), ...ids.map((id) => ({ id, text: "相手のカードの効果では離れない", oppStay: true, until: "mystart", power: 0, kws: [], bplus: 0, ref: null, srcName: "烈しき切札 ドギラゴン逆", n: 1 }))])); }, "wait 1", ...sc.go.filter((g) => g !== "wait 3" && g !== "b:end"), "wait 1", (x) => { const s = x.B.st(); for (const i of ids) if (!s.z.battle.includes(i)) out.push(s.cards[i] ? s.cards[i].n : i); if (V) console.log("残り", s.z.battle.map((i) => s.cards[i].n).join("・")); }];
  const o = await run(sc, 5, () => polY(1), V); return { id: `${j.ev} ${j.x}`, bad: o.ng ? ["落ちた " + o.ng] : o.bad, gone: out, bl: out.length && o.r && o.r.b ? o.r.b.L.slice(-6) : undefined, o: V ? o : undefined, sc: j };
}
export function permJobs() {
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）/g, ""), n = +opt("n", 40), s0 = +opt("seed", 1), out = [], r = rng(s0 * 7919), rp = (e) => /かわりに/.test(e) ? 2 : 1;
  for (const g of opt("g", Object.keys(PG).join()).split(",")) { const R = new RegExp(PG[g]), L = base.filter((c) => !/^呪文/.test(c.t || "") && !spc(c.n) && !/エグザイル|オレガ|オーラ|ドリーム|セル|ルール|儀|ランド|クロスギア|城/.test(c.t || "") && T(c.n).split("\n").some((l) => R.test(l) && !/このクリーチャーが(?:出|破壊|離れ|攻撃)[^。、]*時/.test(l))).map((c) => c.n), C = L.filter((x) => T(x).split("\n").some((l) => R.test(l) && /かわりに/.test(l))), P = C.length > 5 ? C : L;
    for (let i = 0; i < n; i++) { const x = (i % 2 ? P : L)[Math.floor(r() * (i % 2 ? P : L).length)], y = (i % 4 === 1 ? P : L)[Math.floor(r() * (i % 4 === 1 ? P : L).length)]; if (x === y) continue; for (const s of ["me", "opp"]) out.push({ m: "perm", g, x, y, s, yes: 1, pool: [x, y, "聖魔連結王 ドルファディロム", "ボルシャック・ドラゴン", "デーモン・ハンド"] }); } }
  return out;
}
function permScene(j, l) { // l：場に並べる順（x・y・無能の x・y）
  const DO = NO + "聖魔連結王 ドルファディロム", BO = NO + "ボルシャック・ドラゴン", DS = NO + "デーモン・ハンド", bt = l.map(([n, on]) => ({ n: on ? n : NO + n, ...(isEvo(n) ? { under: [NO + n] } : {}) })), me = j.s === "me" ? bt : [], op = j.s === "opp" ? bt : [], mv = (from, to) => (x) => x.fx(x.A, [{ k: "pick", from, n: 1, may: false, to, f: {}, cond: "カード" }]);
  const go = { enter: ["put " + DO, "use " + DO], leave: ["kill " + BO, "bounce " + BO], atk: ["atk " + BO], spell: ["use " + DS], draw: [(x) => x.fx(x.A, [{ k: "draw", n: 2 }])], disc: [mv("hand", "grave")], brk: [mv("shield", "hand"), "atk " + BO], mana: [mv("hand", "mana"), mv("mana", "hand")], end: ["end", "wait 3", (x) => x.B.S().vsTurn !== "me" && x.B.S().nextTurn(), "wait 3"] }[j.g];
  return { A: { battle: [...me, BO, BO], hand: [DS, DO, BO, BO], mana: Array(9).fill(BO), grave: [DO, BO, BO], shield: Array(5).fill(BO), deck: Array(20).fill(BO) }, B: { battle: [...op, BO, { n: BO, tap: 1 }], hand: [BO, BO, BO], mana: Array(7).fill(BO), grave: [BO, BO], shield: Array(5).fill(BO), deck: Array(20).fill(BO) }, go, max: 420, dcl: false };
}
// ずっと働く能力：場に置くだけで、手札のコスト・クリーチャーのパワー・ブレイクの数・攻撃できるか・攻撃先が変わるか
const SH = ["予言者クルト", "ボルシャック・ドラゴン", "アクア・ハルカス", "デーモン・ハンド", "フェアリー・ライフ", "聖魔連結王 ドルファディロム", "青銅の鎧"], SW = ["ボルシャック・ドラゴン", "アクア・ハルカス", "聖魔連結王 ドルファディロム"], SV = ["青銅の鎧", "ボルシャック・ドラゴン"], SP = [...new Set([...SH, ...SW, ...SV])];
export function statJobs() {
  if (opt("two")) { const L = fs.readFileSync(opt("two"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.d && Object.keys(r.d).length && !(r.bad || []).length), r = rng(+opt("seed", 1)), out = [], seen = new Set(), n = +opt("n", 3000);
    for (let t = 0; out.length < n && t < n * 50; t++) { const [p, q] = pickN(r, L, 2), k = Object.keys(p.d).filter((x) => x in q.d); if (!k.length || p.x === q.x) continue; const id = [p.x + p.s, q.x + q.s].sort().join(); if (seen.has(id)) continue; seen.add(id); out.push({ m: "stat", x: p.x, s: p.s, y: q.x, u: q.s, pool: [p.x, q.x, ...SP] }); } return out; }
  const tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）/g, "").split("\n");
  return base.filter((c) => !/^呪文/.test(c.t || "") && !spc(c.n) && T(c.n).some((l) => !/時、/.test(l) && /相手の|自分の|各|クリーチャーは|呪文|すべて|カード/.test(l) && /コスト|パワー|攻撃|ブロック|ブレイカー|アタッカー|ファイター|召喚|唱え|使え/.test(l))).flatMap((c) => ["me", "opp"].map((s) => ({ m: "stat", x: c.n, s, pool: [c.n, ...SP] })));
}
async function statRun(j, a, b) {
  const X = (n, r) => ({ n: r ? n : NO + n, ...(isEvo(n) ? { under: [NO + n] } : {}) }), me = [], op = []; (j.s === "me" ? me : op).push(X(j.x, a)); if (j.y) (j.u === "me" ? me : op).push(X(j.y, b));
  const out = {}, go = [(x) => { const S = x.A.S(), s = x.A.st(), t = x.B.st(), q = (n) => n.replace(NO, ""), my = s.z.battle.slice(-SW.length), en = t.z.battle.slice(-SV.length), bs = S.boardStats(s), bt = x.B.S().boardStats(t), sn = (S.oppSnap || {}).battle || [];
    s.z.hand.slice(0, SH.length).forEach((i, k) => { const c = s.cards[i], md = /呪文/.test(c.c.t || "") ? "spell" : "creature", reds = S.redsFor(i, md), on = {}; reds.forEach((r) => r.type === "toggle" && (on[r.key] = r.on !== false)); out["コスト " + q(SH[k])] = S.payInfo({ id: i, mode: md, alt: null, reds, on, sel: [], manual: 0 }).cost; });
    my.forEach((i, k) => { const n = q(SW[k]), v = bs[i] || {}; out["自パワー " + n] = v.pow != null ? v.pow : v.power; out["自ブレイク " + n] = v.breaks; out["自攻撃 " + n] = +!!S.canAttack(i); en.forEach((e, m) => { const w = sn[sn.length - SV.length + m]; out[`攻撃先 ${n}→${SV[m]}${m}`] = +!!(w && S.canHitCr(i) && S.atkTargetOk(i, w, t.cards[e].c)); }); });
    en.forEach((i, k) => { const v = bt[i] || {}; out["敵パワー " + SV[k]] = v.pow != null ? v.pow : v.power; out["敵ブレイク " + SV[k]] = v.breaks; }); out.場 = s.z.battle.length * 10 + t.z.battle.length; }];
  const N = (l) => l.map((n) => NO + n), o = await run({ A: { battle: [...me, ...N(SW)], hand: N(SH), mana: Array(8).fill(NO + "ボルシャック・ドラゴン"), shield: 5, deck: 20 }, B: { battle: [...op, { n: NO + SV[0], tap: 1 }, NO + SV[1]], hand: N(SV), mana: Array(5).fill(NO + "青銅の鎧"), shield: 5, deck: 20 }, go }, 5, polN);
  return { out, o };
}
async function boot() {
  const TXT = new Set([...D0.values()].flat());
  globalThis.__pubPatch = (p, t) => {
    if (p === "cards.json" || p === "/cards.json") { const l = JSON.parse(t); return JSON.stringify([...l, ...l.filter((c) => TXT.has(c.n) || JFULL.has(c.n)).map((c) => ({ ...c, n: c.n.split("／").map((x) => NO + x).join("／"), ...(c.b ? { b: c.b.map((f) => ({ ...f, n: NO + f.n })) } : {}) }))]); }
    if (/cards-text\.json$/.test(p)) { const m = JSON.parse(t); for (const n of [...TXT, ...JFULL]) if (m[n]) m[n.split("／").map((x) => NO + x).join("／")] = [].concat(m[n]).map(() => ""); return JSON.stringify(m); }
    return t; };
  lib = await import("./lib.mjs");
  const p0 = globalThis.__srcPatch;
  globalThis.__srcPatch = (f, s, w) => { let t = (p0 && p0(f, s, w)) || s; if (!/SoloPlay\.jsx$/.test(f)) return t === s ? null : t;
    const put = (a, b) => { if (!t.includes(a)) throw new Error("combo：入れかえる所がない " + a); t = t.replace(a, b); };
    put("  const setF = (v) => {\n", "  const setF = (v) => {\n    if (v && v.steps && v.steps.length && window.__cmb) window.__cmb.on(v);\n");
    put("  const advance = (f, skipIf) => {\n", "  const advance = (f, skipIf) => {\n    if (window.__cmb) window.__cmb.on(f);\n");
    put("  const flash = (m, ms = 2000) => {\n", "  const flash = (m, ms = 2000) => {\n    if (window.__cmb) window.__cmb.fl.push(String(m));\n");
    return t; };
}
const JFULL = new Set(), STB = {};
const nn = (n) => n.split("／").map((x) => (x.startsWith(NO) ? x : NO + x)).join("／"), fixN = (o) => { const f = (x) => (typeof x === "string" ? (x.startsWith(NO) ? nn(x.slice(NO.length)) : x) : { ...x, n: f(x.n), ...(x.under ? { under: x.under.map(f) } : {}) }); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(f) : v])); };
// 盤面の点検
const flat = (s, ids) => ids.flatMap((i) => { const c = s.cards[i]; return !c ? [i] : [i, ...flat(s, c.under || []), ...flat(s, c.seal || [])]; });
const allOf = (P) => { const s = P.st(), l = []; for (const z of Object.keys(s.z)) for (const i of flat(s, s.z[z])) l.push([i, z]); return l; };
function check(x, C) {
  const bad = [];
  for (const P of [x.A, x.B]) {
    const s = P.st(), l = allOf(P), cnt = {}, K = P.k.toUpperCase();
    for (const [i, z] of l) (cnt[i] = cnt[i] || []).push(z);
    const dup = Object.entries(cnt).filter(([, z]) => z.length > 1); if (dup.length) bad.push(`${K} 同じカードが2か所：${dup.map(([i, z]) => `${(s.cards[i] || {}).n}（${z.join("と")}）`).join("、")}`);
    const lost = (C.ids[P.k] || []).filter((i) => !cnt[i]); if (lost.length) bad.push(`${K} 消えたカード：${lost.map((i) => (s.cards[i] || {}).n || C.nm[P.k][i]).join("、")}`);
    C.ids[P.k] = Object.keys(cnt); for (const i of C.ids[P.k]) C.nm[P.k][i] = (s.cards[i] || {}).n;
    if (s.z.use && s.z.use.length) bad.push(`${K} 使っている途中のカードが残った：${s.z.use.map((i) => s.cards[i].n)}`);
    if (s.z.look && s.z.look.length) bad.push(`${K} 見ているカードが残った：${s.z.look.map((i) => s.cards[i].n)}`);
    const sp = s.z.battle.filter((i) => /^呪文/.test(String((s.cards[i].c || {}).t || ""))); if (sp.length) bad.push(`${K} 場に呪文：${sp.map((i) => s.cards[i].n)}`);
    if (P.S().pendRef.current.length) bad.push(`${K} 待機に入らない誘発が残った`);
    const O = P === x.A ? x.B : x.A, sn = O.S().oppSnap || {}, bn = (sn.battle || []).map((y) => (y && (y.n || y)) || "?").join(), mn = s.z.battle.map((i) => s.cards[i].n).join();
    if (!C.over && sn.battle && bn !== mn && !/裏|\?/.test(bn)) bad.push(`${K} 相手から見える場がちがう：${mn} ／ ${bn}`);
  }
  return bad;
}
async function run(sc, seed, pol, v) {
  if (TT.n >= 40) { TT.ok = false; TT.n = 0; } TT.n = (TT.n || 0) + 1;
  if (!TT.ok) { const w = { battle: [FILL, FILL], hand: 3, mana: 5, grave: 4, shield: 5, deck: 20 }; try { await lib.scene({ q: 0, A: w, B: w, go: ["kill " + FILL, "wait 1"], T: TT, end: () => true }); } catch { TT.ok = false; } } // 作ったばかりの2画面は、最初の1回だけ「各ターンはじめて」などが働かないので、捨て場面を1つ流す
  const q = [], fl = [], C = { ids: {}, nm: { a: {}, b: {} } }, r = rng(seed), bad = [], acts = [];
  const wire = (x) => { for (const P of [x.A, x.B]) { P.w.__dmlogSweepLog = []; P.w.__dmlogSweepSeen = new Set(); const seen = new Set(), st = []; P.w.__cmb = { on: (f) => { if (f && f.key != null && !seen.has(f.key)) { seen.add(f.key); st.push(f); } }, fl, st }; C.ids[P.k] = [...new Set(allOf(P).map(([i]) => i))]; for (const i of C.ids[P.k]) C.nm[P.k][i] = P.st().cards[i].n; } x.C = C; C.x = x; };
  const tw = [], n0 = { A: 0, B: 0 };
  const twice = (x, g) => { for (const k of ["A", "B"]) { const P = x[k], l = P.w.__dmlogSweepLog.slice(n0[k]), m = {}; n0[k] = P.w.__dmlogSweepLog.length; for (const e of l) if (e.src != null) (m[e.src] = m[e.src] || []).push(e.kind); for (const [i, v] of Object.entries(m)) if (new Set(v).size > 1) tw.push(`${typeof g === "string" ? g : "操作"}→${k}《${(P.st().cards[i] || {}).n || ""}》${v.join("+")}`); } }; // 同じカードが、1つの出来事に2種類の誘発をした（二重に働いていないか見る）
  const fin = async (x, g) => { twice(x, g); C.over = C.over || !!(x.A.S().vsResultRef.current || x.B.S().vsResultRef.current); const id0 = { a: [...C.ids.a], b: [...C.ids.b] }; let cb = check(x, C); if (cb.length) { await x.T.run(5); C.ids = id0; cb = check(x, C); } for (const b of cb) bad.push(`${typeof g === "string" ? g : "操作"}→${b}`); };
  // 乱数の操作（~use・~atk）：いま使える物から選ぶ
  const go = sc.go.map((g) => (g === "~use" ? (x) => { if (C.over) return; const P = x.A.S().vsTurn === "me" ? x.A : x.B, s = P.st(), h = [...s.z.hand].filter((i) => !isEvo(s.cards[i].n) || s.z.battle.length); if (!h.length) return; const i = h[Math.floor(r() * h.length)]; acts.push(`使う ${s.cards[i].n}`); x.log.push(`${P.k.toUpperCase()} ▶ 使う ${s.cards[i].n}`); P.S().useAny(i); }
    : g === "~atk" ? (x) => { if (C.over) return; const P = x.A.S().vsTurn === "me" ? x.A : x.B, S = P.S(), s = P.st(), l = s.z.battle.filter((i) => S.canAttack(i)); if (!l.length) return; const i = l[Math.floor(r() * l.length)], tg = (S.oppSnap.battle || []).map((y, k) => [y, k]).filter(([y]) => y && y.tap), t = tg.length && r() < 0.3 ? tg[Math.floor(r() * tg.length)][1] : -1; x.log.push(`${P.k.toUpperCase()} ▶ 攻撃 ${s.cards[i].n}${t < 0 ? "" : " > " + S.oppSnap.battle[t].n}`); if (t < 0) S.attack(i, "player"); else S.attack(i, "creature", t); }
      : g === "end" ? (x) => { if (C.over) return; const P = x.A.S().vsTurn === "me" ? x.A : x.B; x.log.push(`${P.k.toUpperCase()} ▶ ターン終了`); P.S().endTurn(); } : g));
  let res; try { res = await lib.scene({ q: 1, A: fixN(sc.A), B: fixN(sc.B), go, ...(sc.a ? { a: sc.a } : {}), T: TT, ready: wire, each: fin, max: sc.max, sec: sc.sec || 90, patience: 3, ...(pol ? { pol: pol(r), dcl: () => (sc.a ? sc.dcl == null || sc.dcl : sc.dcl == null ? r() < 0.7 : sc.dcl) } : {}) }, v); } catch (e) { TT.ok = false; if (process.env.STK) console.log(e.stack); return { ng: String((e && e.stack) || e).slice(0, 500) }; }
  const x = C.x, L = [], st = [];
  if (x) for (const P of [x.A, x.B]) { const nm = (i) => (P.st().cards[i] || {}).n || ""; for (const e of P.w.__dmlogSweepLog) L.push({ p: P.k, s: e.src, n: e.name, k: e.kind, key: e.key, on: nm(e.src) }); for (const f of P.w.__cmb.st) st.push({ p: P.k, n: f.name, k: f.kind, key: f.key }); P.w.__cmb = null; }
  if (res.stuck && process.env.DUMP) for (const k of ["A", "B"]) { // 止まった時の、2つの画面の「途中の効果」を見る（DUMP=1）
    if (!C.x) break; const s = C.x[k].S(), f = (e) => e && { n: e.name, k: e.kind, i: e.i, st: (e.steps || []).map((y) => JSON.stringify(y).slice(0, 220)), w: (e.wait || []).map((q) => [q.name, q.kind, JSON.stringify(q.steps).slice(0, 160)]) };
    console.log("DUMP", k, JSON.stringify(f(s.fxRef.current)), "待ち", JSON.stringify((s.pendRef.current || []).map(f)), "聞く", !!s.nioQ, "支払い", !!s.pay, "進化", !!s.evoNow, "選択", JSON.stringify(s.vsBusyWhy || null));
  }
  if (res.stuck) { const w = res.log && res.log.length > (sc.max || 1e9) ? "長い" : "止まり"; bad.push(w + " " + res.stuck); TT.ok = false; }
  for (const e of res.errs || []) bad.push("例外 " + String(e).slice(0, 260)); if ((res.errs || []).length) TT.ok = false;
  const man = [...new Set([...fl, ...(res.a ? [...res.a.L, ...res.b.L] : [])].filter((t) => /手で処理|手動で処理|自動で処理できません|見つからない/.test(t)))]; for (const m of man) bad.push("手で処理 " + m.slice(0, 160));
  if (sc.go.some((g) => typeof g === "string" && /end/.test(g)) || C.over || (res.log && res.log.length > (sc.max || 1e9))) TT.ok = false;
  return { tw, bad: [...new Set(bad)], L, st, log: res.log, r: res };
}
// いつも「する」方を選ぶ人（pair の --yes・perm・solo）。答えない人には null。nt：能力なしの写しから先に選ぶ
const polY = (nt) => { const M = { a: { last: "", same: 0, key: "", used: new Set(), n: 0 }, b: { last: "", same: 0, key: "", used: new Set(), n: 0 } }; return async ({ P, T, cs, bs, st, see, press, say, DEC }) => {
  const m = M[P.k], f = P.fx(), key = f && st ? `${f.key || f.name}|${f.i}|${st.k}` : ""; if (key !== m.key) (m.key = key), (m.used = new Set()), (m.n = 0); if (see === m.last) m.same++; else { m.last = see; m.same = 0; } if (m.same > 6 || ++m.n > 24) return null; if (m.same < 1) return true;
  if (press(P, /^確認した$/)) return true;
  if (st && st.k === "plsel") return press(P, /^相手$/) || null;
  if (P.S().evoNow && cs.length) { if (m.ev && press(P, /^(進化|合体|決定|重ねて|この上)/)) { m.ev = 0; return true; } const c = cs.filter((x) => !x.n.startsWith("シールド"))[0]; if (!c) return null; m.ev = 1; say(P, `進化元 ${c.n}`); c.e.click(); await T.run(0.3); return true; }
  if (P.S().pay || P.S().evoNow || (!st && cs.length) || (st && /^(rest|order)$/.test(st.k))) return null; // st なし：待機の順番選び（いつもの答え方に任せる）
  const dec = () => (bs.some((b) => DEC.test(b.textContent.trim()) && !b.disabled && !(b.props && b.props.disabled)) ? press(P, DEC) : false), tap = async (c) => { m.used.add(c.n + "#" + cs.indexOf(c)); say(P, `先頭 ${c.n}`); c.e.click(); await T.run(0.3); return true; };
  if (st && st.k === "manual") return press(P, /^処理した/) || null;
  if (st && st.k === "shieldstack") return press(P, /^(各シールド|左から1)/) || null;
  if (st && st.k === "oshv") return press(P, /つ目$/) || null;
  if (st && st.k === "crossto") return press(P, /^《/) || null;
  if (st && st.k === "choosew") { const b = bs.filter((x) => !SKIP.test(x.textContent.trim()) && !/すべての手順|^ほか$/.test(x.textContent))[0]; if (b) { say(P, `［${b.textContent.trim().slice(0, 30)}］`); b.click(); await T.run(0.2); return true; } return null; }
  if (st && st.k === "declare") { if (!m.used.has("数")) { m.used.add("数"); return press(P, /^\d+枚$/) || press(P, /^[3-5]$/) || null; } return press(P, /^(宣言|決定|OK)/) || null; }
  if (st && st.k === "modes") { if (dec()) return true; const nm = (c) => c.n.replace("✓", ""), k = [...m.used].filter((x) => /^M/.test(x)).length; if (k && m.same < 3 && press(P, DEC)) return true; const e = cs.filter((c) => /^効果/.test(c.n) && !/✓/.test(c.n) && !m.used.has("M" + nm(c)))[0]; if (e && k < 3) { m.used.add("M" + nm(e)); say(P, `先頭 ${e.n}`); e.e.click(); await T.run(0.3); return true; } if (k) return null; return press(P, /^＋$/) || null; }
  if (st && st.k === "aura") { const e = cs.filter((c) => !c.n.startsWith("シールド"))[0]; return e && !m.used.size ? tap(e) : press(P, /付け|GR召喚/) || dec() || null; }
  if (m.used.size && dec()) return true;
  const w = (x) => (x.startsWith("シールド") ? 3 : x.startsWith(NO + "ボル") ? 0 : x.startsWith(NO) ? 1 : 2), l = (nt ? [...cs].sort((p, q) => w(p.n) - w(q.n) || (p.n < q.n ? -1 : p.n > q.n ? 1 : 0)) : cs).filter((c) => !m.used.has(c.n + "#" + cs.indexOf(c)) && !(c.n.startsWith("シールド") && !(st && /shield/.test(st.from || st.k))));
  if (l.length) { await tap(l[0]); return true; }
  return dec() || press(P, /から選ぶ$/) || press(P, /^(する|使う|はい|出す|引く|唱える|召喚|置く|戻す|捨てる|破壊|払う|支払)/) || null; }; };
const polT = () => { const y = polY(1); return (o) => (o.P.k === "b" ? y(o) : null); }; // stay --ev keep：B だけ「する」。A は名前で選ぶ
const polN = () => async ({ P, T, st, cs, press, say, DEC }) => { if (st && st.k === "plsel") return press(P, /^相手$/) || null; if (st && st.k === "oact" && cs.length && P.st().oppAtk) { say(P, `先頭 ${cs[0].n}`); cs[0].e.click(); await T.run(0.3); press(P, DEC); return true; } return null; };
// 乱数で答える人
const SKIP = /相手がした事|もう一戦|大きく見る|部屋を出る|次の対戦|コピー|再戦|^[−＋]$|制限|^攻撃を終える|^破棄|^(相手|自分)の(攻撃|ターン)|^攻撃の終わり$|^相手のターンの終わり$|^消去$|中止|待たずに|一覧|くわしく|戻る|元に|もどす|キャンセル|閉じ|投了|ログ|縮小|盤面|隠す|ルール|見る|メモ|まとめて使|ループ|順番を入れ|左へ|右へ|▲|▼|↑|↓|全画面|設定|拡大|裏面|表面/;
const polR = (r) => { const M = { a: { last: "", same: 0 }, b: { last: "", same: 0 } }; return async ({ P, T, cs, bs, st, see, say, press, DEC, doc }) => {
  if (P.S().vsResultRef.current) return false; // 勝ち負けが決まった
  if (st && st.k === "modes" && r() < 0.5) { const l = bs.filter((b) => b.textContent.trim() === "＋"); if (l.length) { l[Math.floor(r() * l.length)].click(); say(P, "乱［＋］"); await T.run(0.2); return true; } }
  const m = M[P.k]; if (see === m.last) m.same++; else { m.last = see; m.same = 0; } const same = m.same; if (same > 12 || r() < 0.12) return null;
  if (T.C.now - (P._t || 0) < 300 && same < 1) return true;
  const bl = bs.filter((b) => !SKIP.test(b.textContent.trim())), dec = bs.find((b) => DEC.test(b.textContent.trim()));
  if (st && st.k === "declare") { const el = doc(P).querySelectorAll("input").find((e) => e.props["data-num"] === "declare"); if (el) { const n = String(1 + Math.floor(r() * 9)); el.props.onChange({ target: { value: n } }); await T.run(0.2); say(P, `数字 ${n}`); press(P, /^(決定|OK|この数字|次へ|選ぶ|宣言)/); return true; } }
  if (st && st.k === "modes" && dec && r() < 0.7) { press(P, DEC); return true; }
  if (cs.length && r() < 0.75) { const c = cs[Math.floor(r() * cs.length)]; say(P, `乱 ${c.n}`); c.e.click(); await T.run(0.25); if (r() < 0.6) press(P, DEC); return true; }
  if (dec && r() < 0.6) { press(P, DEC); return true; }
  if (bl.length) { const b = bl[Math.floor(r() * bl.length)]; say(P, `乱［${b.textContent.trim().slice(0, 40)}］`); b.click(); await T.run(0.2); return true; }
  return null; }; };
const tally = (L) => { const m = {}; for (const e of L) { const k = `${e.p}:${e.n}|${e.k}`; m[k] = (m[k] || 0) + 1; } return m; };
// おかしい物は、新しい2画面でもう一度動かして、同じになる物だけ残す（前の場面の残りのせいにしない）
async function job(j) { const r = await job1(j); if (!(r.bad.length || (r.miss || []).length || (r.ext || []).length)) return r; TT.ok = false; const q = await job1(j); TT.ok = false; return { ...q, once: r.bad.length && !q.bad.length ? r.bad : undefined }; }
async function job1(j) {
  if (j.m === "idle") { const c0 = idleScene(j, 1), p = await run(c0, 5, polN), z0 = ["battle", "hand", "mana", "grave", "shield", "deck"], w = (o) => ["a", "b"].map((k) => ["b", "h", "m", "g", "s", "d"].map((z) => o.r[k][z].length).join()).join(" / "), e = ["A", "B"].map((k) => z0.map((z) => c0[k][z].length).join()).join(" / "), bad = p.ng ? ["落ちた " + p.ng] : [...p.bad]; if (!p.ng) { if (w(p) !== e) bad.push(`枚数 ${e} → ${w(p)}`); const L = [...p.r.a.L, ...p.r.b.L]; if (L.length) bad.push("記録 " + L.slice(0, 2).join(" / ").slice(0, 160)); if ((p.st || []).length) bad.push("待機 " + p.st.map((x) => `${x.p}:${x.n}|${x.k}`).join().slice(0, 120)); } return { id: `${j.side} ${j.x}`, bad, sc: j }; }
  if (j.m === "twice") { const o = await run(dupScene(j, [1, 0]), 5, polN), l = (o.tw || []).filter((q) => q.includes(`《${j.x}》`)); return { id: `${j.x} ${j.side}`, bad: l.length ? ["二重 " + l.join(" / ")] : [], sc: j }; }
  if (j.m === "stay") return stayJob(j);
  if (j.m === "solo") { const o = await run(soloScene(j), 5, () => polY(1)); return { id: `${j.ev} ${j.x}`, bad: o.ng ? ["落ちた " + o.ng] : o.bad, sc: j }; }
  if (j.m === "perm") {
    const X = (n) => [j.x, n], Y = (n) => [j.y, n], o = []; for (const l of [[X(1), Y(1)], [Y(1), X(1)], [X(1), Y(0)], [X(0), Y(1)]]) o.push(await run(permScene(j, l), 5, () => polY(1))); const bad = [], miss = [], id = `${j.g} ${j.s === "opp" ? "相手の" : ""}${j.x} ＋ ${j.y}`;
    if (o.some((q) => q.ng)) return { id, bad: ["落ちた " + o.map((q) => q.ng || "").join().slice(0, 200)], sc: j };
    const t = o.map((q) => tally(q.L || [])), z = (q) => ["a", "b"].flatMap((k) => ["b", "h", "m", "g", "s", "d"].map((w) => `${k}${w}${q.r[k][w].length}`)).join(" "), solo = new Set([...o[2].bad, ...o[3].bad]);
    bad.push(...[...new Set([...o[0].bad, ...o[1].bad])].filter((b) => !solo.has(b)));
    for (const k of new Set(t.flatMap((q) => Object.keys(q)))) { const [a, b, c, d] = t.map((q) => q[k] || 0); if (a !== b) miss.push(`順 ${k} ${a}・${b}`); else if (a < Math.max(c, d)) miss.push(`足りない ${k} ${a}（X ${c}・Y ${d}）`); }
    const [p, q] = [z(o[0]).split(" "), z(o[1]).split(" ")], df = p.map((v, i) => (v !== q[i] ? `${v}→${q[i]}` : "")).filter(Boolean); if (df.length) miss.push("結果 " + df.join(" "));
    return { id, bad, miss, sc: j };
  }
  if (j.m === "stat") {
    const df = (p, q) => { const d = {}; for (const k of Object.keys(q)) if (p[k] !== q[k]) d[k] = typeof p[k] === "number" && typeof q[k] === "number" ? p[k] - q[k] : 1; return d; }, id = `${j.s === "opp" ? "相手の" : ""}${j.x}${j.y ? " ＋ " + (j.u === "opp" ? "相手の" : "") + j.y : ""}`;
    if (!j.y) { const p = await statRun(j, 1), q = STB[/進化/.test(typ(j.x)) + j.s + typ(j.x) + JSON.stringify([byN.get(j.x).c, byN.get(j.x).r, byN.get(j.x).k])] ||= await statRun(j, 0); return { id, x: j.x, s: j.s, bad: [...new Set([p.o.ng, q.o.ng, ...(p.o.bad || [])].filter(Boolean))], d: p.o.ng || q.o.ng ? {} : df(p.out, q.out), sc: j }; }
    const [q, a, b, w] = [await statRun(j, 0, 0), await statRun(j, 1, 0), await statRun(j, 0, 1), await statRun(j, 1, 1)], D = [], n = [q, a, b, w].map((z) => z.out.場);
    if (n.every((z) => z === n[0])) for (const k of Object.keys(q.out)) { const [o, da, db, dw] = [q.out[k], a.out[k] - q.out[k], b.out[k] - q.out[k], w.out[k] - q.out[k]]; const bo = /攻撃/.test(k), ok = bo ? dw === da || dw === db : dw === da + db || (/コスト/.test(k) && ((w.out[k] <= 2 && da + db <= dw) || (Math.min(a.out[k], b.out[k]) <= 2 && dw <= da + db))) /* 下限（1や2）で止まった分 */ || (/ブレイク/.test(k) && w.out[k] === Math.min(99, 1 + Math.floor(w.out[k.replace("ブレイク", "パワー")] / 6000))) /* パワード・ブレイカー */ || (/パワー/.test(k) && w.out[k] === 0); if (!ok) D.push(`${k}：なし ${o}・X ${a.out[k]}・Y ${b.out[k]}・2枚 ${w.out[k]}`); }
    return { id, bad: [q, a, b, w].some((z) => z.o.ng) ? ["落ちた"] : (w.o.bad || []), miss: D, sc: j };
  }
  if (j.m === "dup") {
    const o = [await run(dupScene(j, [1, 1]), 5, polN), await run(dupScene(j, [1, 0]), 5, polN), await run(dupScene(j, [0, 1]), 5, polN)], [t, t1, t2] = o.map((q) => tally(q.L || [])), D = [];
    for (const k of new Set([...Object.keys(t), ...Object.keys(t1), ...Object.keys(t2)])) if (k.includes(j.x) && (t[k] || 0) !== (t1[k] || 0) + (t2[k] || 0)) D.push(`${k} ${t[k] || 0}（1枚目 ${t1[k] || 0}・2枚目 ${t2[k] || 0}）`);
    return { id: `${j.x} ${{ me: "自分に2枚", opp: "相手に2枚", vs: "1枚ずつ" }[j.side]}`, bad: o.some((q) => q.ng) ? ["落ちた " + o.map((q) => q.ng || "").join()] : (o[0].bad || []).filter((b) => !(o[1].bad || []).includes(b) && !(o[2].bad || []).includes(b)), miss: D, sc: j };
  }
  if (j.m === "ign") { // 違いだけを短く
    const o = [await run(ignScene(j, 0), 5, polN), await run(ignScene(j, 1), 5, polN)], cn = (l) => { const m = {}; for (const x of l) { const n = x.replace(/無能・/g, ""); m[n] = (m[n] || 0) + 1; } return m; }, D = [], tr = Object.keys(tally(o[0].L || [])).filter((k) => k.includes(j.x) && !/\|tograve/.test(k)); // 「墓地に置かれた時」は無視されない（46838）
    if (o.some((q) => q.ng)) D.push("落ちた " + o.map((q) => q.ng || "").join()); else { for (const k of ["a", "b"]) for (const z of ["b", "h", "m", "g", "s", "d"]) { const [u, v] = o.map((q) => cn(q.r[k][z])); for (const n of new Set([...Object.keys(u), ...Object.keys(v)])) if ((u[n] || 0) !== (v[n] || 0)) D.push(`${k}${{ b: "場", h: "手", m: "マ", g: "墓", s: "盾", d: "山" }[z]} ${n === j.x ? "X" : n} ${v[n] || 0}→${u[n] || 0}`); } if (o[0].r.stuck !== o[1].r.stuck) D.push("止まり " + o[0].r.stuck); }
    const p = D.join("、"), w = "";
    return { id: `${j.x} 場面${j.s}`, bad: [...(p !== w ? ["ちがう " + p] : []), ...(tr.length ? ["誘発 " + tr.join()] : [])], sc: j }; }
  if (j.m === "fuzz") { const sc = fuzzScene(j), o = await run(sc, j.seed + 7, polR); const nq = o.L ? tally(o.L) : {}, ns = o.st ? tally(o.st) : {};
    return { id: j.seed, d: `${j.a} 対 ${j.b}`, bad: o.ng ? ["落ちた " + o.ng] : o.bad, un: Object.entries(nq).filter(([k, n]) => n > (ns[k] || 0)).map(([k, n]) => `${k} ${n}→${ns[k] || 0}`), sc: j, log: o.bad && o.bad.length ? o.log.filter((l) => !/^. 　見える/.test(l)) : undefined }; }
  const PP = j.yes ? polY : polN, o = [await run(pairScene(j, 0, 0), 5, PP), await run(pairScene(j, 0, 1), 5, PP), await run(pairScene(j, 1, 0), 5, PP), ...(j.add ? [await run(pairScene(j, 1, 1), 5, PP)] : [])], [t, t1, t2] = o.map((q) => tally(q.L || [])), miss = [], ext = [];
  for (const k of new Set([...Object.keys(t), ...Object.keys(t1), ...Object.keys(t2)])) { const a = t[k] || 0, b = t1[k] || 0, c = t2[k] || 0; if (a < Math.max(b, c)) miss.push(`${k} ${a}（X ${b}・Y ${c}）`); else if (a > b + c && b + c) ext.push(`${k} ${a}（X ${b}・Y ${c}）`); }
  const solo = new Set([...(o[1].bad || []), ...(o[2].bad || [])]);
  // --add：2枚が影響し合ったか（枚数の変わり方が、1枚ずつの時の足し算にならない）。影響し合った物だけ、記録を残して人が読む
  let inter; if (j.add && o.every((q) => q.r && !q.ng && !q.r.stuck)) { const vec = (q) => ["a", "b"].flatMap((k) => [...["b", "h", "m", "g", "s", "d"].map((z) => q.r[k][z].length), q.r[k].b.filter((x) => x[0] === "↷").length, ...["b"].map((z) => q.r[k][z].reduce((w, x) => w + (x.match(/,|\{/g) || []).length, 0))]), v = o.map(vec); const d = v[0].map((x, i) => x - v[1][i] - v[2][i] + v[3][i]); if (d.some(Boolean)) inter = { d: d.join(), L: o.slice(0, 3).map((q) => [...q.r.a.L.map((l) => "A:" + l), ...q.r.b.L.map((l) => "B:" + l)].join(" / ").replace(/無能・/g, "＿").slice(0, 700)) }; }
  return { inter, id: `${j.xs === "opp" ? "相手の" : ""}${j.x} ＋ ${j.by === "opp" && /kill|bounce/.test(j.ev) ? "相手が" : ""}${j.ev} ${j.y}`, d: j.d, bad: o[0].ng ? ["落ちた " + o[0].ng] : (o[0].bad || []).filter((b) => !solo.has(b)), solo: [...solo], miss, ext, nq: Object.keys(t).length, sc: { ...j } };
}
if (process.argv[1] === me) {
  if (mode === "work") { // 子：標準入力から仕事を受け取る
    const jobs = JSON.parse(fs.readFileSync(av[0], "utf8")), out = av[1]; for (const j of jobs) if (j.pool) j.pool.forEach((n) => JFULL.add(n));
    await boot(); for (const j of jobs) { let r; try { r = await job(j); } catch (e) { r = { id: j.id, bad: ["道具 " + ((e && e.stack) || e)], sc: j }; TT.ok = false; } fs.appendFileSync(out, JSON.stringify(r) + "\n"); }
    process.exit(0);
  } else if (mode === "one") { const j = JSON.parse(av[0]); if (j.pool) j.pool.forEach((n) => JFULL.add(n)); await boot();
    if (j.m === "fuzz") { const sc = fuzzScene(j); console.log(JSON.stringify(sc).slice(0, 3000)); const o = await run(sc, j.seed + 7, polR, V); console.log((o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(o.ng || o.bad.join("\n")); console.log(o.r ? lib.brief(o.r) : ""); }
    else if (j.m === "stay") { const q = await stayJob(j, true); console.log((q.o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(q.gone.join("・") + "\n" + q.bad.join("\n") + (q.o.r ? "\n記録A " + q.o.r.a.L.join(" / ").slice(0, 900) + "\n記録B " + q.o.r.b.L.join(" / ").slice(0, 1200) : "")); }
    else if (j.m === "solo") { const o = await run(soloScene(j), 5, () => polY(1), V); console.log((o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(o.ng || JSON.stringify(tally(o.L)) + o.bad.join("\n") + "\n" + lib.brief(o.r) + "\n記録A " + o.r.a.L.join(" / ").slice(0, 900) + "\n記録B " + o.r.b.L.join(" / ").slice(0, 700)); }
    else if (j.m === "perm") for (const [t, l] of [["XY", [[j.x, 1], [j.y, 1]]], ["YX", [[j.y, 1], [j.x, 1]]], ["Xだけ", [[j.x, 1], [j.y, 0]]], ["Yだけ", [[j.x, 0], [j.y, 1]]]]) { const o = await run(permScene(j, l), 5, () => polY(1), V); console.log("==== " + t + "\n" + (o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(o.ng || JSON.stringify(tally(o.L)) + o.bad.join("\n") + "\n" + lib.brief(o.r) + "\n記録A " + o.r.a.L.join(" / ").slice(0, 900) + "\n記録B " + o.r.b.L.join(" / ").slice(0, 700)); }
    else if (j.m === "stat") { const r = await job(j); console.log(JSON.stringify(r.d || r.miss, null, 1), r.bad.join()); if (j.y) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) console.log(a, b, JSON.stringify((await statRun(j, a, b)).out)); }
    else if (j.m === "dup") for (const f of [[1, 1], [1, 0], [0, 1]]) { const o = await run(dupScene(j, f), 5, polN, V); console.log("==== " + f + "\n" + (o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(o.ng || JSON.stringify(tally(o.L)) + o.bad.join("\n") + "\n" + lib.brief(o.r) + "\n記録A " + o.r.a.L.join(" / ").slice(0, 900) + "\n記録B " + o.r.b.L.join(" / ").slice(0, 700)); }
    else if (j.m === "ign") for (const b of [0, 1]) { const o = await run(ignScene(j, b), 5, polN, V); console.log((o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log(o.ng || lib.brief(o.r) + "\n記録A " + o.r.a.L.join(" / ").slice(0, 900) + "\n記録B " + o.r.b.L.join(" / ").slice(0, 700)); }
    else for (const [a, b, t] of [[0, 0, "2枚"], [0, 1, "Xだけ"], [1, 0, "Yだけ"]]) { const o = await run(pairScene(j, a, b), 5, j.yes ? polY : polN, V); console.log(`==== ${t}`); console.log((o.log || []).filter((l) => V || !/^. 　見える/.test(l)).join("\n")); console.log("誘発", JSON.stringify(tally(o.L || []))); console.log(o.ng || o.bad.join("\n")); if (V && o.r) console.log(lib.brief(o.r) + "\n記録A " + o.r.a.L.join(" / ").slice(0, 1500) + "\n記録B " + o.r.b.L.join(" / ").slice(0, 700)); }
    process.exit(0);
  } else { // 親：仕事を分けて、子を何本か動かす（子は少しずつ作り直す：メモリのため）
    let jobs = mode === "pair" ? pairJobs().map((j) => ({ ...j, ...(av.includes("--yes") ? { yes: 1 } : {}), ...(av.includes("--add") ? { add: 1 } : {}) })) : mode === "twice" ? dupJobs().filter((j) => j.side !== "vs").map((j) => ({ ...j, m: "twice" })) : mode === "dup" ? dupJobs() : mode === "stat" ? statJobs() : mode === "perm" ? permJobs() : mode === "solo" ? soloJobs() : mode === "stay" ? (opt("ev") === "keep" ? keepJobs() : opt("ev") === "st" ? strigJobs() : stayJobs()) : mode === "idle" ? idleJobs() : mode === "ign" ? ignJobs() : mode === "wide" ? wideJobs() : fuzzJobs(); { const E = +opt("every", 1); jobs = jobs.slice(+opt("from", 0), +opt("to", 1e9)).filter((_, i) => i % E === +opt("off", 0)); } const N = +opt("p", 4), B = +opt("batch", 60), dir = "/tmp/combo", out = opt("out", `${dir}/${mode}.jsonl`); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(out, "");
    const bs = []; for (let i = 0; i < jobs.length; i += B) bs.push(jobs.slice(i, i + B)); const t0 = Date.now(); let n = 0;
    await Promise.all(Array.from({ length: N }, async () => { while (bs.length) { const b = bs.shift(), f = `${dir}/j${process.pid}-${++n}.json`; fs.writeFileSync(f, JSON.stringify(b)); await new Promise((done) => { const p = spawn(process.execPath, ["--max-old-space-size=3000", me, "work", f, out], { stdio: ["ignore", "ignore", "pipe"] }); let e = "", k = setTimeout(() => p.kill(), 1800000); p.stderr.on("data", (d) => (e += d)); p.on("exit", (c) => { clearTimeout(k); if (c) fs.appendFileSync(out, JSON.stringify({ id: "子が落ちた", bad: [String(c) + e.slice(-400)], sc: b[0] }) + "\n"); fs.unlinkSync(f); done(); }); }); } }));
    const L = fs.readFileSync(out, "utf8").trim().split("\n").map((l) => JSON.parse(l)); console.log(`${L.length}件・${Math.round((Date.now() - t0) / 1000)}秒　おかしい ${L.filter((x) => x.bad && x.bad.length).length}　誘発が足りない ${L.filter((x) => x.miss && x.miss.length).length}　多い ${L.filter((x) => x.ext && x.ext.length).length}　→ ${out}`);
  }
}
