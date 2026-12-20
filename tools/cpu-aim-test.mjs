// CPUの狙い（src/cpuAim.js。担当 cpurl）のテスト：node tools/cpu-aim-test.mjs
// 勝ち筋の決め方・計画・計画の進み具合・先読みに渡る・判断の記録
import "./cpu-rl/common.mjs";
const A = await import(new URL("../src/cpuAim.js", import.meta.url).href);
const L = await import(new URL("../src/cpuLook.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const s0 = { type: "ビートダウン", turn: 5, shield: 4, oshield: 4, board: 2, oboard: 1, myPow: 9000, oPow: 3000, mana: 5, hand: 3 };
ok(A.pickAim(s0).k === "race", "速いデッキで盤面が互角以上：殴り切る");
ok(A.pickAim({ ...s0, olethal: true }).k === "hold", "次のターンにとどめを受けそう：耐える");
ok(A.pickAim({ ...s0, olethal: true, pf: { atk: 0.5 } }).k === "race", "攻めると教えてもらっていれば攻める");
ok(A.pickAim({ ...s0, type: "コントロール", board: 0, oboard: 0, myPow: 0, oPow: 0, fin: ["F"], finCost: 7, oshield: 5 }).k === "fin", "遅いデッキで切り札がある：切り札を出す");
ok(A.pickAim({ ...s0, combo: { have: 0.6, pieces: ["A", "B"], got: ["A"], goal: "B" } }).k === "combo", "コンボの部品が半分以上：コンボ");
ok(A.pickAim({ ...s0, type: "", turn: 2, board: 0, oboard: 0, myPow: 0, oPow: 0, oshield: 5 }).k === "build", "序盤：準備");
ok(A.pickAim({ ...s0, pf: { atk: -0.5 } }).k === "hold", "慎重にと教えてもらっていれば守る");
const fa = A.pickAim({ ...s0, type: "コントロール", board: 0, oboard: 0, myPow: 0, oPow: 0, fin: ["切り札X"], finCost: 7, oshield: 5 });
ok(fa.plan.length >= 2 && /切り札X/.test(fa.plan[0]) && /あと2枚/.test(fa.plan[0]), `計画（${fa.plan.join("→")}）`);
ok(/足りない部品：《B》/.test(A.pickAim({ ...s0, combo: { have: 0.6, pieces: ["A", "B"], got: ["A"] } }).plan[0]), "コンボの計画は足りない部品を出す");
// 計画の進み具合
const c = (n, o = {}) => ({ id: Math.random(), c: { n, creature: true, power: 3000, blocker: false, ...o } });
const H = { P: [{ hand: [], board: [c("a"), c("b")], mana: [c("m"), c("m")], shield: [c("s")], grave: [], deck: [] }, { hand: [], board: [], mana: [], shield: [c("s"), c("s")], grave: [], deck: [] }] };
ok(A.aimProgress(H, 0, { k: "race" }, { oshield: 5 }) > A.aimProgress(H, 0, { k: "race" }, { oshield: 2 }), "殴り切る：シールドを多く割ったほど進む");
ok(A.aimProgress(H, 0, { k: "combo", pieces: ["a", "x"] }) === 0.5, "コンボ：そろった部品の割合");
// 先読みに渡る
const cards = { A: { n: "A", k: "2", c: ["火"], t: "クリーチャー", a: [], p: "3000" }, B: { n: "B", k: "5", c: ["火"], t: "クリーチャー", a: ["W・ブレイカー"], p: "7000" } };
const deck = ["A", "A", "B", "B", "A", "B", "A", "B", "A", "B"];
const view = { me: { hand: ["A", "B"], mana: [{ n: "A" }, { n: "A" }, { n: "B" }], board: [{ n: "B", p: 7000, b: 2 }], shield: deck.slice(0, 5), deck: [...deck, ...deck], grave: [], turn: 4 }, opp: { hand: 4, mana: [{ n: "A" }], board: [], shield: 5, deck: 20, grave: [], turn: 4, pool: deck }, used: [], cur: "me" };
const r = L.lookDecide({ view, cards, kind: "charge", opts: [0, 1], n: 2, aim: { k: "race" } });
ok(Array.isArray(r.prog) && r.prog.length === 2, "先読みは候補ごとの計画の進み具合も返す");
// 構築意図を出発点にする（src/build/buildIntent.js の形）
const it = { src: "cobuild", type: "踏み倒し", plan: "Xをメクレイドで出して勝つ", stance: "defend", fins: [{ n: "切り札X", turn: 5, how: "メクレイド（《Y》）" }], keep: ["切り札X", "Y"] };
const ia = A.pickAim({ ...s0, type: "", board: 1, oboard: 1, myPow: 3000, oPow: 3000, mana: 4, finCost: 7, intent: it });
ok(ia.k === "fin" && /メクレイド/.test(ia.plan[0]) && ia.plan.some((p) => /温存：《Y》/.test(p)) && /構築の狙い/.test(ia.why) && ia.intent.src === "cobuild", `構築意図の切り札・出し方・温存が狙いと計画に入る（${ia.plan.join("→")}）`);
ok(A.pickAim({ ...s0, type: "", intent: { ...it, stance: "attack", type: "速攻" } }).k === "race", "構築意図が先に攻める型なら殴り切る");
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const hc = (n, o = {}) => ({ n, cost: 3, dup: 0, playable: false, civ: ["火"], ...o });
const hand = [hc("Y"), hc("Z", { cost: 9 })];
const sNo = C.baseCharge(hand[0], hand, 3, { mana: 3, deck: { dq: {}, civTurn: {} } });
const sKeep = C.baseCharge(hand[0], hand, 3, { mana: 3, deck: { dq: {}, civTurn: {}, intent: it } });
ok(sKeep < sNo, "温存するカードはほかに置けるカードがあればマナに置きにくい");
const solo = [hc("Y")];
ok(C.baseCharge(solo[0], solo, 3, { mana: 3, deck: { dq: {}, civTurn: {}, intent: it } }) === C.baseCharge(solo[0], solo, 3, { mana: 3, deck: { dq: {}, civTurn: {} } }), "ほかに置けるカードがなければ温存カードでも置ける");
// 判断の記録
for (let i = 0; i < 205; i++) A.recordThink({ g: "1", t: 1, kind: "use", cands: [{ label: "x", rate: 50 }], pick: "x" });
const th = A.loadThink();
ok(th.length === 200 && th[0].kind === "use" && th[0].at, "判断の記録は新しい200件まで");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
