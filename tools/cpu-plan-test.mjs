// 先読みの計画（src/cpuPlan.js）のテスト：node tools/cpu-plan-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const { makePlan, planStale } = await import(new URL("../src/cpuPlan.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
let id = 0;
const card = (n, cost, civ, x = {}) => ({ id: ++id, n, cost, civ: [civ], tags: {}, ...x });
// 1. マナを毎ターン使い切る：2マナ（火）・手札 3/4/2 の火と、使えない7コストの水 → 今は3、次は4、マナには7コスト
{
  const h = [card("火3", 3, "火"), card("火4", 4, "火"), card("火2", 2, "火"), card("水7", 7, "水")];
  const p = makePlan(h, [["火"], ["火"]], false, { turn: 3 });
  console.log("   ", p.text);
  ok(p.charge === "水7", "使えないカードをマナに");
  ok(p.now.join() === "火3" && p.steps[1].cards.includes("火4"), "3ターン目に3コスト、4ターン目に4コスト（マナを使い切る）");
  ok(/計画：3ターン目に《火3》、4ターン目に《火4》/.test(p.text), "ログの1行");
}
// 2. 文明：火2枚のマナ・水3コストを使いたい → 水の色を出せる（使えない）水6をマナに
{
  const h = [card("水3", 3, "水"), card("水6", 6, "水"), card("火2", 2, "火")];
  const p = makePlan(h, [["火"], ["火"]], false, { turn: 3, horizon: 2 });
  console.log("   ", p.text);
  ok(p.charge === "水6" && p.now.includes("水3"), "使う予定のカードの文明が出るようにマナに置く");
}
// 2b. 多色のカードはタップしてマナに置く：1マナ（火）・手札 火2・火/光の多色5・火4 → 多色を置くと2コストが使えないので、火4を置いて火2を使う
{
  const h = [card("火2", 2, "火"), { ...card("多色5", 5, "火"), civ: ["火", "光"] }, card("火4", 4, "火")];
  const p = makePlan(h, [["火"]], false, { turn: 2, horizon: 2 });
  console.log("   ", p.text);
  ok(p.charge !== "多色5" && p.now.includes("火2"), "多色はタップして置くので、使いたいターンは単色をマナに");
}
// 2c. このターンのマナを使ったあとで立て直すときは、タップしたマナを数えない（「計画を変えた。2ターン目に…」と使えないカードを出さない）
{
  const h = [card("火2", 2, "火"), card("火3", 3, "火")];
  const p = makePlan(h, [["火"], ["火"]], true, { turn: 2, horizon: 2, free: 0 });
  console.log("   ", p.text);
  ok(!p.now.length && p.steps[1].cards.length > 0, "マナを使い切ったあとは、このターンに使うカードを計画しない");
}
// 2d. 文明は別のマナが1枚ずついる：闇のマナが1枚なら、闇のカードは同じターンに1枚まで
{
  const h = [card("闇2a", 2, "闇"), card("闇2b", 2, "闇"), card("火3", 3, "火")];
  const p = makePlan(h, [["光", "闇", "火"], ["火"], ["火"], ["火"]], true, { turn: 4, horizon: 1 });
  console.log("   ", p.text);
  ok(p.now.filter((n) => n.startsWith("闇")).length <= 1, "闇のマナ1枚で闇のカードを2枚使う計画にしない");
  const { civFit } = await import(new URL("../src/cpuPlan.js", import.meta.url).href);
  ok(civFit([{ civ: ["闇"] }, { civ: ["闇"] }], [["光", "闇"], ["闇", "火"]]) && !civFit([{ civ: ["闇"] }, { civ: ["闇"] }], [["光", "闇"], ["火"]]), "文明の割り当て（civFit）");
}
// 3. 切り札はマナに置かない（いまは使えなくても）
{
  const h = [card("切り札", 8, "火"), card("A", 2, "火"), card("B", 2, "火")];
  const p = makePlan(h, [["火"]], false, { turn: 2, role: (n) => (n === "切り札" ? "fin" : "") });
  console.log("   ", p.text);
  ok(p.charge !== "切り札" && p.keep["切り札"], "切り札は残す");
}
// 4. 組み合わせ：A のあとで B をよく使う → 同じターンに
{
  const h = [card("A", 2, "火"), card("B", 2, "火"), card("C", 2, "火")];
  const p = makePlan(h, [["火"], ["火"], ["火"], ["火"]], true, { turn: 4, combo: { "A→B": 5 } });
  ok(p.now.includes("A") && p.now.includes("B"), "組み合わせを同じターンに：" + p.text);
}
// 5. 前の計画に近いものを選ぶ（同じくらいの良さなら変えない）
{
  const h = [card("X", 3, "火"), card("Y", 3, "火"), card("Z", 1, "火")];
  const p1 = makePlan(h, [["火"], ["火"]], false, { turn: 3, prev: { steps: [{ turn: 3, cards: ["Y"] }] } });
  const p2 = makePlan(h, [["火"], ["火"]], false, { turn: 3, prev: { steps: [{ turn: 3, cards: ["X"] }] } });
  ok(p1.now.includes("Y") && p2.now.includes("X"), "前の計画どおりに動く（Y→Y・X→X）");
}
// 6. 引いた・捨てたカードで立て直す
ok(!planStale([1, 2], new Set([1, 2])) && planStale([1, 2, 3], new Set([1, 2])) && planStale([1], new Set([1, 2])), "手札が変わったら立て直す");
// 7. 手の選び方に効く（rankCharge・pickUse）
{
  const h = [{ id: 1, n: "重い", cost: 8, tags: {} }, { id: 2, n: "予定", cost: 5, tags: {}, playable: true }, { id: 3, n: "軽い", cost: 2, tags: {}, playable: true }];
  ok(C.pickCharge(h, null, 3).n === "重い", "計画なし：重いカードをマナに");
  ok(C.pickCharge(h, null, 3, { plan: { charge: "軽い", keep: { 予定: 1 }, now: [], later: ["予定"], w: 1 } }).n === "軽い", "計画のマナに置くカード");
  ok(C.pickCharge(h.slice(1), null, 3, { plan: { charge: null, keep: { 予定: 1 }, now: [], later: [], w: 1 } }).n === "軽い", "計画で使うカードはマナに置かない");
  ok(C.pickUse(h.slice(1), null, 5).n === "予定", "計画なし：大きいほうから使う");
  ok(C.pickUse(h.slice(1), null, 5, [], { plan: { now: ["軽い"], later: ["予定"], keep: {}, w: 1 } }).n === "軽い", "計画のカードから使う");
  // 多色はタップしてマナに置く：このターンに計画で使うマナが足りなくなるなら、単色を置く
  const h2 = [{ id: 4, n: "多色", cost: 6, tags: {}, multi: true }, { id: 5, n: "単色", cost: 5, tags: {} }];
  const pl2 = { charge: null, keep: {}, now: ["軽い"], later: [], w: 1, steps: [{ turn: 3, used: 2, cards: ["軽い"] }] };
  ok(C.pickCharge(h2, null, 3, { turn: 3, free: 1, plan: pl2 }).n === "単色", "計画で使うマナが足りなくなる多色はマナに置かない");
  ok(C.pickCharge(h2, null, 3, { turn: 3, free: 2, plan: pl2 }).n === "多色", "マナが足りるなら多色を置いてよい");
}
// 8. 「先を考えて」で計画を強く（方針 plan）
{
  C.teachCpu("プレイを考える時は先の方までどう言う進め方するかを手札を見ながら考えてその道筋に沿ってプレイして", {});
  const pf = C.policyNow(null, { pol: C.loadPolicies(), turn: 3 });
  ok(pf.plan >= 1, "ユーザーの文で計画を強める（plan " + pf.plan + "）");
}
// 9. 手札が多くても速い
{
  const h = Array.from({ length: 11 }, (_, i) => card("c" + i, 1 + (i % 6), ["火", "水", "自然"][i % 3]));
  const t0 = Date.now();
  const p = makePlan(h, [["火"], ["水"], ["自然"], ["火"]], false, { turn: 5 });
  ok(p && Date.now() - t0 < 1500, `手札11枚でも ${Date.now() - t0}ms：` + p.text);
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
