// 12-28：「可能ならこれを選ぶ・攻撃する」の決まり（src/fx/mustpick.js）と、CPUの簡単な対戦（cpuSim.js）：node tools/mustpick-test.mjs
import fs from "node:fs";
const M = await import(new URL("../src/fx/mustpick.js", import.meta.url).href), G = await import(new URL("../src/fx/gstrike.js", import.meta.url).href), S = await import(new URL("../src/cpuSim.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8")), arr = Object.values(JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8")));
const card = (n) => { const x = arr.find((y) => y && y.n === n) || {}; return { ...x, n, t: x.t || "クリーチャー", e: (texts[n] || [""])[0] }; };
let fail = 0; const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const B = [{ n: "A", p: 9000 }, { n: "同期", p: 2000, pr: 1 }, { n: "C", p: 3000 }], nm = (l) => l.map((o) => o.n).join();
ok(nm(G.gsCands(B)) === "同期", "G・ストライク：先に選ぶ物があれば、それだけ");
ok(nm(G.gsCands([B[0], { ...B[1], ns: 1 }, B[2]])) === "A,C", "選ばれない（ns）なら、ほかを選べる");
ok(nm(G.gsCands(B, (o) => o.n === "同期")) === "A,C", "「〜によって選ばれない」なら、ほかを選べる");
ok(nm(G.gsCands(B, undefined, [], () => false)) === "A,同期,C", "その能力を無視していれば、どれでも");
ok(nm(G.gsCands([{ n: "A", na: 1 }])) === "A", "「攻撃されない」だけなら選べる");
ok(["同期の妖精／ド浮きの動悸", "歓楽のタギャースツ", "救済のラクシャ ミルク", "歓扉逆夢 バイギャラドスツ", "雨森まもり", "ワールプール・クロウラー"].every((n) => M.isMustSel(card(n))) && !M.isMustSel(card("ドンジャングルS7")), "文の見分け");
ok(M.nxNg({ nxs: 1 }, { spell: true }) && !M.nxNg({ nxs: 1 }, { creature: true }) && M.nxNg({ nxsK: 5 }, { sk: 5 }) && !M.nxNg({ nxsK: 5 }, { sk: 6 }) && M.nxNg({ nxaK: 5 }, { ck: 3 }), "「〜によって選ばれない」の印");
const O = ["自分のクリーチャー1体と相手のクリーチャー1体", "相手のクリーチャー2体", "自分のクリーチャー2体"].map((text) => ({ text }));
ok(M.mustModes(O, 0).length === 3 && M.mustModes(O, 1).length === 2 && M.mustModes(O, 2).length === 1, "バトルさせる2体：いない・1体・2体");
ok(M.mustModes([{ text: "自分のクリーチャーを1体アンタップする。" }, { text: "相手のクリーチャーを1体選ぶ" }], 1).length === 2, "「次の中から選ぶ」の選択肢はへらさない");
ok(M.lureBest([{ i: 0, p: 14000, v: 8 }, { i: 1, p: 3000, v: 3 }, { i: 2, p: 5000, v: 5 }], 6000).i === 2 && M.lureBest([{ i: 0, p: 14000 }, { i: 1, p: 9000 }], 6000).i === 1, "引き寄せられた時：勝てる物のうち価値の高い物、なければ小さい物");
// 簡単な対戦（先読み）
const c = (n, o = {}) => ({ id: n + Math.random(), c: { ...S.simCard(card(n)), ...o }, tap: false });
ok(S.simCard(card("ドンジャングルS7")).lure && !S.simCard(card("ドンジャングルS7")).must && S.simCard(card("同期の妖精／ド浮きの動悸")).must === 1, "simCard の印");
const mk = (my, op) => ({ P: [{ board: my, shield: [], hand: [], deck: [], mana: [], grave: [], turn: 5 }, { board: op, shield: [], hand: [], deck: [], mana: [], grave: [], turn: 4 }], opt: {}, winner: null, rng: () => 0.5, agents: [{}, { block: () => null }] });
{ const a = c("ボルシャック・ドラゴン"), d = { ...c("ドンジャングルS7"), tap: true }, g = mk([a], [d]); S.resolveAttack(g, 0, a, { t: "pl" }, null, 0); ok(g.winner === null, "先読み：シールド0でも、タップしたドンジャングルがいればとどめにならない"); }
{ const a = c("ボルシャック・ドラゴン"), g = mk([a], [c("ドンジャングルS7")]); S.resolveAttack(g, 0, a, { t: "pl" }, null, 0); ok(g.winner === 0, "先読み：アンタップしていれば、とどめになる"); }
console.log(fail ? `NG ${fail}` : "すべて OK"); process.exit(fail ? 1 : 0);
