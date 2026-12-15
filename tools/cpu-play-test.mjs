// CPUの攻撃の判断（attackEdge）と使うカードの選び方（pickUse と計画・マナの使い切り）のテスト：node tools/cpu-play-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const { makePlan } = await import(new URL("../src/cpuPlan.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
// ほとんど攻撃しない人のまね（攻撃の強さが低い）
const shy = { atk: { pl: 0, cr: 0 }, turnT: { 3: 5, 4: 5, 5: 5 }, atkT: {}, notes: {} };
ok(C.aggression(shy) < 0.5, `くせ：攻撃の強さが低い（${C.aggression(shy)}）`);
// 1. とどめをさせる：くせに関係なく攻撃
ok(C.attackEdge(shy, { lethal: true, oshield: 1, oblk: 1, oboard: 2 }, { p: 1000 }) === 1, "とどめをさせるときは必ず攻撃");
// 2. 相手の盤面が空：攻撃
ok(C.attackEdge(shy, { oshield: 5, oblk: 0, oboard: 0, board: 1, shield: 5 }, { p: 3000 }) >= 0.7, "相手の盤面が空なら攻撃");
// 3. 相手に強いクリーチャーがいる・シールドも多い：むやみに攻撃しない（くせのまま）
ok(C.attackEdge(shy, { oshield: 5, oblk: 0, oboard: 1, omax: 6000, board: 1, shield: 5 }, { p: 3000 }) < 0.5, "倒されるだけの攻撃はしない");
// 4. こちらのほうが強い・ブロッカーなし：攻撃
ok(C.attackEdge(shy, { oshield: 4, oblk: 0, oboard: 1, omax: 2000, board: 1, shield: 5 }, { p: 5000 }) >= 0.7, "失うものがなければ攻撃");
// 5. 相手のシールドが少ない：押し切る
ok(C.attackEdge(shy, { oshield: 2, oblk: 0, oboard: 1, omax: 6000, board: 2, shield: 5 }, { p: 3000 }) >= 0.7, "相手のシールドが2枚なら、相手が強くても押す");
ok(C.attackEdge(shy, { oshield: 2, oblk: 0, oboard: 1, omax: 2000, board: 2, shield: 5 }, { p: 3000 }) >= 0.85, "シールドが少なければ押し切る");
// 6. ブロッカーがいる：こちらが強ければ攻撃、弱ければしない
ok(C.attackEdge(shy, { oshield: 5, oblk: 1, oblkP: 2000, oboard: 1, omax: 2000, board: 1, shield: 5 }, { p: 5000 }) >= 0.5, "ブロッカーより強ければ攻撃");
ok(C.attackEdge(shy, { oshield: 5, oblk: 1, oblkP: 6000, oboard: 1, omax: 6000, board: 1, shield: 5 }, { p: 3000 }) === 0, "ブロッカーより弱ければ攻撃しない");
// 7. 教えてもらった方針は守る：「守りを固めて」「攻撃しない」
const K = "相手：攻撃テスト";
C.teachCpu("攻撃しないで", { keys: [K] });
ok(C.attackEdge(shy, { pol: C.loadPolicies(K), oshield: 5, oblk: 0, oboard: 0, board: 1, shield: 5 }, { p: 3000 }) === 0, "「攻撃しない」なら盤面が空でも攻撃しない");
ok(C.attackEdge(shy, { pol: C.loadPolicies(K), lethal: true }, { p: 3000 }) === 1, "「攻撃しない」でも、とどめはさす");
const K2 = "相手：守りテスト";
C.teachCpu("守りを固めて", { keys: [K2] });
const def = C.attackEdge(shy, { pol: C.loadPolicies(K2), oshield: 5, oblk: 0, oboard: 1, omax: 2000, board: 1, shield: 5 }, { p: 5000 });
ok(def < 0.5, `「守り」なら、失うものがないだけでは攻撃しない（${def}）`);
// 8. 自分のシールドが少ないときは、ブロッカーを守りに残す
ok(C.attackEdge(null, { oshield: 4, oblk: 0, oboard: 1, omax: 2000, board: 1, shield: 1 }, { p: 5000, blocker: true }) < 0.5, "シールドが少ないときブロッカーは残す");

// ---- 使うカード ----
let id = 0;
const card = (n, cost, x = {}) => ({ id: ++id, n, cost, civ: ["火"], tags: { creature: 1 }, playable: true, ...x });
// 9. 計画どおり：4マナで計画が4コストなら、よく使う3コストより4コスト
{
  const c3 = card("火3", 3), c4 = card("火4", 4);
  const habit = { use: { 火3: { c: 10, t: 4 * 10 } }, notes: {} }; // 4ターン目に3コストをよく使うくせ
  ok(C.pickUse([c3, c4], habit, 4, [], { free: 4 }).n === "火4", "計画がなくてもマナを使い切るほう（4コスト）");
  const pl = makePlan([c3, c4], [["火"], ["火"], ["火"], ["火"]], true, { turn: 4, free: 4 });
  console.log("   ", pl.text);
  ok(pl.now.join() === "火4", "計画：4ターン目に4コスト");
  ok(C.pickUse([c3, c4], habit, 4, [], { free: 4, plan: { ...pl, w: 1 }, charged: true }).n === "火4", "計画のカードを、くせより先に使う");
  // 計画が「3コスト+2コスト」なら、5コストではなく計画どおり
  const a = card("火2", 2), b = card("火3b", 3), d = card("火5", 5);
  ok(C.pickUse([a, b, d], null, 5, [], { free: 5, plan: { now: ["火2", "火3b"], later: ["火5"], w: 1, done: [] }, charged: true }).n !== "火5", "計画の組み合わせ（2+3）を使う");
  ok(C.pickUse([a, d], null, 5, [], { free: 5, plan: { now: ["火2", "火3b"], later: ["火5"], w: 1, done: ["火3b"] }, charged: true }).n === "火2", "使い終わった計画のカードは引く");
}
// 10. 計画のカードがマナに置かないと払えない：マナに置く前は、ほかのカードを使わずに待つ
{
  const c2 = card("火2x", 2);
  ok(C.pickUse([c2], null, 4, [], { free: 3, plan: { now: ["火4x"], later: [], charge: "水7", w: 1, done: [] }, charged: false }) === null, "マナに置いてから計画のカードを使う（待つ）");
  ok(C.pickUse([c2], null, 4, [], { free: 3, plan: { now: ["火4x"], later: [], charge: "水7", w: 1, done: [] }, charged: true }).n === "火2x", "マナに置いたあとで払えなければ、ほかのカード");
}
// 11. 計画がない：マナを使い切る組み合わせ（5マナで 3+2 を 4 より先に）
{
  const a = card("火2y", 2), b = card("火3y", 3), d = card("火4y", 4);
  const u = C.pickUse([a, b, d], null, 5, [], { free: 5 });
  ok(u.n === "火3y" || u.n === "火2y", `5マナ：3+2で使い切る（${u.n}）`);
}
// 12. 計画：3文明の呪文は、3つの文明を別々のマナで払えないなら計画に入れない（多色のマナ1枚では払えない）
{
  const sp = { id: ++id, n: "3色呪文", cost: 4, civ: ["光", "闇", "火"], tags: { spell: 1 } };
  const m2 = card("火2z", 2);
  const pl = makePlan([sp, m2], [["光", "闇", "火"], ["火"], ["火"], ["火"]], true, { turn: 4, free: 4 });
  console.log("   ", pl.text);
  ok(!pl.now.includes("3色呪文") && pl.now.includes("火2z"), "払えない3色の呪文は計画に入れない");
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
