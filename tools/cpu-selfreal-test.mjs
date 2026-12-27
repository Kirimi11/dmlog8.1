// 自己対戦の進め方（src/cpuSelfReal.js）：試す考え方の選び方・席の入れかえ・勝ち越しの決め方・止めた試合を数えない
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { runSelf, loadSelf, verdict, candidates, selfLine } = await import("../src/cpuSelfReal.js");
const { cpuFlags } = await import("../src/cpuFlags.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const props = [
  { key: "A", kind: "flag", title: "強い", data: { flags: ["x", "y"] } },
  { key: "B", kind: "flag", title: "同じ", data: { flag: "z" } },
  { key: "C", kind: "flag", title: "表示だけ", noPlay: true, data: { flag: "v" } },
  { key: "D", kind: "flag", title: "入れた物", data: { flag: "on" } },
];
ok(candidates({ on: 1 }, props).map((p) => p.key).join() === "A,B", "表示だけ・もう入れた物は試さない");
let n = 0, seatA = 0; const seen = [];
const rnd = () => ((n * 7919) % 100) / 100;
const play = async (a, b, o) => {
  n++;
  const plusA = o.flagsA.x || o.flagsA.z, me = plusA ? "a" : "b", you = plusA ? "b" : "a";
  if (plusA) seatA++;
  ok(o.flagsA.on && o.flagsB.on && !(o[me === "a" ? "flagsB" : "flagsA"].x || o[me === "a" ? "flagsB" : "flagsA"].z), "") ;
  if (n === 5) return { win: null, why: "止まり" };
  const strong = o.flagsA.x || o.flagsB.x;
  seen.push(strong ? "A" : "B");
  return { win: strong ? (n % 4 ? me : you) : n % 2 ? me : you };
};
const log = console.log; console.log = (s) => /^NG/.test(s) && log(s);
const end = [];
const why = await runSelf({ decks: [{ name: "1", cards: [] }, { name: "2", cards: [] }], flags: () => ({ on: 1 }), play, props, rnd, onEnd: (c, x, v) => end.push(c.key + v) });
console.log = log;
ok(why === "nocand" && end.join() === "Astrong,Bnone", `勝ち越し・差なしが決まったら次へ（${end}・${n}試合）`);
ok(Math.abs(seatA * 2 - n) <= 2, "席を入れかえている");
ok(loadSelf().odd.length === 1 && loadSelf().odd[0].why === "止まり", "決着しなかった試合を残す");
ok(/勝ち越し/.test(selfLine(loadSelf().rec.A)), selfLine(loadSelf().rec.A));
delete mem.dmlog_cpu_selfreal;
let k = 0;
await runSelf({ decks: [{ name: "1", cards: [] }], flags: () => ({ on: 1 }), play: async () => (k++, { win: "a" }), stop: () => k > 0, props });
ok(!Object.keys(loadSelf().rec).length, "途中で止めた試合は数えない");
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
