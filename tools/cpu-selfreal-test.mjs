// 自己対戦の結果の決め方（src/cpuSelfReal.js）・裏の試合のCPUの中身（build/buildReal.js の seatJob）・相性の数え直し（cpuFlags.js）
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { loadSelf, verdict, selfLine } = await import("../src/cpuSelfReal.js");
const { cpuFlags } = await import("../src/cpuFlags.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
mem.dmlog_cpu_selfreal = JSON.stringify({ rec: { A: { w: 35, l: 11, n: 46 } }, odd: [] });
ok(/勝ち越し/.test(selfLine(loadSelf().rec.A)), selfLine(loadSelf().rec.A));
globalThis.window = { __dmlogFlags: { only: 1 } };
ok(cpuFlags().only === 1, "席ごとのスイッチが使われる");
ok(verdict({ w: 5, l: 4 }) === "", "少ない試合では決めない");
delete globalThis.window;
const { benchFresh } = await import("../src/cpuFlags.js");
mem.k = "{\"o\":1}";
ok(benchFresh("k") && !mem.k && mem.k_old === "{\"o\":1}", "CPUのしくみの版が変わったら（12-27：普段のCPUにそろえた）、前の分は残して測り直す");
mem.k = "{\"a\":1}";
ok(!benchFresh("k") && mem.k, "強化を入れるまでは相性の記録はそのまま");
mem.dmlog_cpu_flags = JSON.stringify({ review: 1 });
ok(!benchFresh("k") && mem.k, "表示だけの物を入れても測り直さない");
mem.dmlog_cpu_flags = JSON.stringify({ cost: 1 });
ok(benchFresh("k") && !mem.k && mem.k_old === "{\"a\":1}" && !benchFresh("k"), "手が変わる強化を入れたら、前の分は残して測り直す");
// 裏の試合のCPUは、普段のCPU対戦と同じ（12-27）：同じ記録（prof）を渡し、どの試合も端末の保存に書かない
const { seatJob } = await import("../src/build/buildReal.js"), { ALL_ME } = await import("../src/cpu.js");
const D = { name: "甲", cards: [{ n: "x", q: 4 }] }, J1 = seatJob("i", D, [D, D]), J2 = seatJob("i", D, [D, D], { flags: {}, hold: true });
ok(J1.prof === ALL_ME && J2.prof === ALL_ME && J1.quiet && J2.quiet, "どの裏の試合も、すべての対戦の記録（動きのくせ）を使い、端末に書かない");
ok(!("flags" in J1) && !J1.hold && J2.flags && J2.hold, "CSシミュレーターなどは端末で入れた改善のまま。触ると休むのは自己対戦だけ");
process.exit(ng ? 1 : 0);
