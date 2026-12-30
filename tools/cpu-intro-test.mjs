// CPUのループの導入（src/cpuIntro.js・スイッチ intro）：足りない部品の数え方・手放さない札・始める条件・導入の周の順番・シールドの部品の取り出し
import { introOf, introNeed, introWant, introHold, introReady, introNext, introGet, introPut, JAS, EM } from "../src/cpuIntro.js";
import { KIT2, kit2Next } from "../src/cpuLoopKit.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };
const { host: H, untap: S, bounce: A, spark: P, pearl: Q, blue: B } = KIT2;
const d = introOf([H, S, A, Q, P, B, "地龍神の魔陣"]);
ok(d && d.id === "sousei" && !introOf(["ジョギラゴン＆ジョニー 〜Jの旅路〜"]) && !introOf([H, S]), "部品の入ったデッキだけが対象");
const st = (o) => ({ hand: [], mana: [], battle: [], under: [], ...o });
ok(introNeed(d, st({ hand: [H], mana: [S] })).n === 3, "創世竜1・アトランティス・足す1枚が足りない＝3");
ok(introNeed(d, st({ battle: [H], hand: [H, Q], mana: [S, A, "x", "y"] })).n === 0, "そろった");
ok(introNeed(d, st({ battle: [H, H], mana: [S, A, Q, "x"] })).n === 1, "3つともマナ：創世竜2体では2つまでしか使えないので足りない");
ok(introWant(d, st({ hand: [H] }), H) > introWant(d, st({ hand: [H, H] }), H), "2体目までは欲しい・3体目は要らない");
ok(introHold(d, st({ hand: [H, H, "x"] }), H, "mana") && !introHold(d, st({ hand: [H, H, H] }), H, "mana"), "2体しかない創世竜は手放さない");
ok(!introHold(d, st({ hand: [S], mana: [] }), S, "mana") && introHold(d, st({ hand: [Q], mana: [S, A] }), Q, "mana"), "部品はマナに置いてよい（3つ目は手札に残す）");
ok(introReady(d, st({ battle: [H, H], hand: ["地龍神の魔陣"], mana: [S, A, Q, 1, 2, 3, 4] })) && !introReady(d, st({ battle: [H], mana: [S, A, 1, 2, 3, 4, 5] })), "足す1枚だけない時は、探すカードがあれば始める・創世竜が1体なら始めない");
// 盤面をまねて、導入の周を回す
let id = 100;
const c = (n, civ, tap) => ({ id: ++id, n, civ: [civ], tap: !!tap });
const board = (o) => ({ b: [{ id: 1, n: H, up: true, under: [] }, { id: 2, n: H, up: true, under: [] }], hand: [], m: [], deck: Array(22).fill("d"), grave: [], cost: {}, left: 2, kit: {}, ...o });
const s = board({ hand: [c(Q)], m: [c(S, "自然"), c(A, "水"), c("a", "自然"), c("b", "自然"), c("e", "水"), c("f", "自然")] });
const play = (x) => { // 1手を反映（支払いは文明の合う1枚）
  const from = x.from === "hand" ? s.hand : s.m, civ = x.n === A || x.n === B || x.n === EM ? "水" : "自然";
  const i = from.findIndex((y) => y.id === x.id), card = from.splice(i, 1)[0];
  if (x.from === "mana") s.left--;
  const p = s.m.find((y) => !y.tap && y.civ.includes(civ)) || null;
  if (!p) throw new Error("払えない " + x.n);
  p.tap = true;
  const h = s.b.find((y) => y.id === x.host);
  if (x.why === "feed") { s.kit.rf = { n: x.n, host: h.id, c: h.under.filter((n) => n === x.n).length }; s.kit.rpure = 0; }
  if (x.pure) s.kit.rpure = (s.kit.rpure || 0) + 1;
  s.kit.rmid = x.why === "untap" ? 1 : 0;
  h.under.push(card.n);
  if (x.n === Q) { s.deck.splice(0, 2).forEach((n, k) => s.m.push(c(n === "d" ? "m" : n, k ? "水" : "自然", true))); const g = s.m.map((y) => ({ y, v: introGet(x.miss, y.n, s.hand.map((z) => z.n)) })).sort((a, b) => b.v - a.v)[0].y; s.m = s.m.filter((y) => y !== g); s.hand.push(g); }
  if (x.n === S) s.m.filter((y) => y.tap).slice(0, 4).forEach((y) => (y.tap = false));
  if (x.n === A) { h.under.forEach((n) => s.hand.push(c(n))); h.under = []; }
  s.kit.acts = (s.kit.acts || 0) + 1;
};
s.deck[7] = P; s.deck[12] = B;
const seq = [];
let end = null;
for (let k = 0; k < 60; k++) { const x = introNext(s); if (!x || x.stop) { end = x; break; } seq.push(x.why); play(x); }
ok(seq.slice(0, 3).join() === "feed,untap,bounce", "心絵 → スコーピオン → アトランティス の順");
ok(end === null && s.m.length >= 10 && [P, Q, B].every((n) => s.hand.some((y) => y.n === n)), `マナ6枚から始めて、マナ${s.m.length}枚とスパーク・心絵・海幻がそろう（${seq.length}手）`);
ok(s.deck.length >= 3, "自分の山札を使い切らない");
const n2 = kit2Next({ ...s, opp: { deck: 20, cre: 1 }, cost: { [S]: 1, [A]: 1, [P]: 8, [Q]: 1, [B]: 1 }, kit: { sparks: 0, acts: 0 } });
ok(n2 && !n2.stop, "そのまま、ユーザーの証明のループに入る");
ok(introNext(board({ b: [{ id: 1, n: H, up: true, under: [] }], hand: [c(Q), c(S), c(A)], m: [c("a", "自然"), c("b", "水")] })) === null, "創世竜が1体なら始めない");
// 山札をひと回り見てもない部品：エメラルでシールドから取り出す
{ // 12-30：部品がぜんぶ見えていて、足りないのがマナだけなら、山札が少なくても伸ばしきる（届かないなら前のまま止まる）
  const st = (d) => board({ hand: [c(S), c(A), c(Q), c(B), c(P), c(JAS)], m: Array(7).fill(0).map((_, i) => c("m", i % 2 ? "水" : "自然")), deck: Array(d).fill("d"), kit: { acts: 5 } });
  ok((introNext(st(6)) || {}).why === "feed" && introNext(st(6)).n === JAS && ((introNext(st(4)) || {}).why !== "feed"), "決め切れる時だけ山札を使い切る");
}
const e = introNext(board({ hand: [c(S), c(A), c(Q), c(B), c(EM), c("x"), c("y")], m: Array(12).fill(0).map((_, i) => c("m", i % 2 ? "水" : "自然")), deck: Array(8).fill("d"), kit: { blk: 9, acts: 5 } }));
ok(e && e.n === EM && introPut([H, H, "x"], "x") > introPut([S, "x"], S), "山札になければ、エメラルでシールドから探す（部品はシールドに置かない）");
ok(introGet([P], "m", [], "look") < 0 && introGet([P], P, [], "look") > 0 && introGet([], JAS, []) > 0, "海幻では要る部品だけ取る（自分の山札を減らさない）");
{
  const { guideMode } = await import("../src/cpuGuide.js");
  globalThis.__ttGuideMode = 1;
  ok(guideMode([H, S, A, Q, B]) === "slim" && guideMode(["ジョギラゴン＆ジョニー 〜Jの旅路〜"]) === "full", "動画の回し方：創世竜ループは今までの入れ方のまま・ほかのデッキは全部");
  delete globalThis.__ttGuideMode;
}
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
