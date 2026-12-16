// CPUに教えた考え方（方針）のテスト：node tools/cpu-policy-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
const K = "相手：テスト";
const cards = [
  { id: 1, n: "ドローくん", cost: 3, tags: { spell: 1, draw: 1 }, playable: true },
  { id: 2, n: "でかいやつ", cost: 6, tags: { creature: 1 }, playable: true },
  { id: 3, n: "除去さん", cost: 4, tags: { spell: 1, removal: 1 }, playable: true },
];
// 方針なし：コストの大きいものから
ok(C.pickUse(cards, null, 5).n === "でかいやつ", "方針なし：大きいカードから使う");
let r = C.teachCpu("手札が少ない時はドローを優先", { keys: [K] });
console.log("   返事:", r);
const pol = C.loadPolicies(K);
ok(pol.length === 1 && pol[0].cond[0].k === "hand", "方針を条件つきで保存");
ok(C.pickUse(cards, null, 5, [], { pol, hand: 2 }).n === "ドローくん", "手札2枚：ドローを優先");
ok(C.pickUse(cards, null, 5, [], { pol, hand: 6 }).n === "でかいやつ", "手札6枚：条件を満たさないので変わらない");
C.teachCpu("除去は大きいクリーチャーに使う。切り札は温存", { keys: [K] });
let p2 = C.loadPolicies(K);
ok(!C.pickUse(cards.slice(2), null, 5, [], { pol: p2, obig: false }), "大きい相手がいないとき除去は使わない");
ok(C.pickUse(cards.slice(2), null, 5, [], { pol: p2, obig: true }).n === "除去さん", "大きい相手がいれば除去を使う");
r = C.teachCpu("相手にブロッカーがいる時は無理に攻めない。相手のシールドが2枚以下なら、全員で攻撃して、とどめを優先", { keys: [K] });
console.log("   返事:", r);
p2 = C.loadPolicies(K);
ok(C.aggression(null, { pol: p2, oblk: 1, oshield: 5 }) === 0, "ブロッカーがいると攻撃しない");
ok(C.aggression(null, { pol: p2, oblk: 0, oshield: 2 }) === 1, "シールド2枚以下で全員攻撃");
ok(C.aggression(null, { pol: p2, oblk: 0, oshield: 5 }) === 0.75, "条件なしはふつう");
ok(C.attackFirst(null, { pol: p2, oshield: 2, lethal: true }) === true, "打点が足りればとどめ優先で先に攻撃");
C.teachCpu("多色カードはマナに置く", { keys: [K] });
p2 = C.loadPolicies(K);
const ch = [{ id: 1, n: "単色", cost: 5, tags: {} }, { id: 2, n: "多色", cost: 2, multi: true, tags: {} }];
ok(C.pickCharge(ch, null, 3).n === "単色", "方針なし：重いほうをマナに");
ok(C.pickCharge(ch, null, 3, { pol: p2 }).n === "多色", "多色をマナに");
r = C.teachCpu("光のデッキの時は慎重に。今日はいい天気", { keys: [K] });
console.log("   返事:", r);
ok(/まだ見分けられない/.test(r) && /まだうまく使えない/.test(r), "読めない所は正直に伝える");
r = C.teachCpu("ふわっといい感じで", { keys: [K] });
console.log("   返事:", r);
const L = C.listTaught([K]);
console.log("   覚えたこと:", L.policies.map((x) => x.label));
ok(L.memos.length >= 2, "読めない文はメモに");
const before = L.policies.length;
C.forgetTaught(L.policies[0].id);
ok(C.listTaught([K]).policies.length === before - 1, "消せる");
// 同じことを2回教える → 強さが上がる
C.teachCpu("序盤はマナを伸ばす", { keys: [K] });
C.teachCpu("序盤はマナを伸ばす", { keys: [K] });
ok(C.loadPolicies(K).filter((x) => x.act.k === "charge").length === 1 && C.loadPolicies(K).find((x) => x.act.k === "charge").w === 2, "同じ教えは1つにまとめて強く");
// 反対のことを教える → 置きかわる
C.teachCpu("序盤はマナを置かない", { keys: [K] });
ok(C.loadPolicies(K).find((x) => x.act.k === "charge").act.v === "stop", "反対の教えで置きかわる");
// カードの条件つき
C.teachCpu("相手のシールドが2枚以下なら《でかいやつ》を使う", { keys: [K], cards: ["でかいやつ", "ドローくん"] });
p2 = C.loadPolicies(K);
ok(p2.some((x) => x.act.k === "card"), "カードの条件つき方針");
ok(C.pickUse(cards, null, 5, [], { pol: p2, hand: 6, oshield: 2, obig: true }).n === "でかいやつ", "条件を満たすとそのカードを使う");
// ALL_ME の方針は他の記録でも効く
C.teachCpu("ブロッカーは攻撃に使わず残して", {});
ok(C.loadPolicies(K).some((x) => x.act.k === "keepBlk"), "すべての対戦の方針も効く");
// buildCpuProfile に入る
const all = C.loadProfiles();
all[K].dl = [["でかいやつ", 4]];
localStorage.setItem("dmlog_cpu_prof", JSON.stringify(all));
ok((C.buildCpuProfile(K, [["でかいやつ", 4]]).notes.policy || []).length === C.loadPolicies(K).length, "buildCpuProfile に方針が入る");
// 書き出し・読み込み
const ex = JSON.parse(JSON.stringify(C.exportCpuData()));
const n0 = C.loadPolicies(K).length;
localStorage.setItem("dmlog_cpu_prof", "{}");
ok(C.loadPolicies(K).length === 0, "消した");
C.importCpuData(ex);
ok(C.loadPolicies(K).length === n0, "読み込みで方針が戻る");
// 残す側の記録（行数が多い）にも、読み込んだ方針を足す
const cur = C.loadProfiles();
cur[K].lines = 999;
cur[K].notes.policy = [];
localStorage.setItem("dmlog_cpu_prof", JSON.stringify(cur));
C.importCpuData(ex);
ok(C.loadPolicies(K).length === n0, "行数の多い記録を残しても方針は足す");
// 答えの読み取り・似たカードへの広がりのテスト（tools/cpu-answer-test.mjs）も続けて動かす
{
  const { spawnSync } = await import("node:child_process");
  const r2 = spawnSync(process.execPath, [new URL("./cpu-answer-test.mjs", import.meta.url).pathname], { encoding: "utf8" });
  console.log("---- cpu-answer-test ----\n" + (r2.stdout || "") + (r2.stderr || ""));
  ok(r2.status === 0, "答えの読み取りのテスト");
}
// 似た質問を聞きすぎないテスト（tools/cpu-ask-limit-test.mjs）も続けて動かす
{
  const { spawnSync } = await import("node:child_process");
  const r3 = spawnSync(process.execPath, [new URL("./cpu-ask-limit-test.mjs", import.meta.url).pathname], { encoding: "utf8" });
  console.log("---- cpu-ask-limit-test ----\n" + (r3.stdout || "") + (r3.stderr || ""));
  ok(r3.status === 0, "似た質問を聞きすぎないテスト");
}
// CPUに聞く・「あとで答える」のテスト（tools/cpu-recall-test.mjs）も続けて動かす
{
  const { spawnSync } = await import("node:child_process");
  const r4 = spawnSync(process.execPath, [new URL("./cpu-recall-test.mjs", import.meta.url).pathname], { encoding: "utf8" });
  console.log("---- cpu-recall-test ----\n" + (r4.stdout || "") + (r4.stderr || ""));
  ok(r4.status === 0, "CPUに聞く・あとで答えるのテスト");
}
// ふだんの言い方・あいまいな言い方（tools/cpu-vague-test.mjs）と先読みの計画（tools/cpu-plan-test.mjs）も続けて動かす
for (const [f, m] of [["cpu-vague-test.mjs", "ふだんの言い方・あいまいな言い方のテスト"], ["cpu-plan-test.mjs", "先読みの計画のテスト"], ["cpu-play-test.mjs", "CPUの攻撃・使うカードのテスト"], ["cpu-demo-test.mjs", "お手本モードとふつうの考え方の直しのテスト"], ["cpu-reason-test.mjs", "こみいった理由の文のテスト"], ["cpu-deck-test.mjs", "CPUのデッキの理解のテスト"], ["cpu-combo-test.mjs", "コンボ（ゴールとルート）のテスト"], ["cpu-princ-test.mjs", "ゲームの考え方・勝ち方のテスト"], ["cpu-quality-test.mjs", "CPUのおかしな手の直しのテスト"]]) {
  const { spawnSync } = await import("node:child_process");
  const r5 = spawnSync(process.execPath, [new URL("./" + f, import.meta.url).pathname], { encoding: "utf8" });
  console.log(`---- ${f} ----\n` + (r5.stdout || "") + (r5.stderr || ""));
  ok(r5.status === 0, m);
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
