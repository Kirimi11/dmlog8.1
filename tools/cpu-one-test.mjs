// 対戦するCPUは1つだけ：ほかの記録で教えたこと・例・使い方が、読む時に全部まとまるか（保存している記録は変えない）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const C = await import("../src/cpu.js");
let ng = 0;
const ok = (c, t) => { if (!c) ng++; console.log(c ? "OK" : "NG", t); };
const ALL = "自分：すべての対戦";
const pol = (id, v, at) => ({ id, act: { k: "atk", v }, cond: [], at });
const P = (name, me, x = {}) => ({ name, uid: "u" + name, me, games: 1, lines: 1, charge: {}, use: {}, atk: { pl: 0, cr: 0 }, order: {}, notes: {}, ...x });
const base = {
  [ALL]: P(ALL, true, { games: 5, use: { A: { c: 2, t: 6 } }, notes: { roles: { A: "x" }, policy: [pol("p1", "much", 10)], ex: [{ id: "e1", act: "atk" }] } }),
  "自分：B型": P("自分：B型", true, { use: { A: { c: 2, t: 6 } }, notes: { roles: { A: "y", B: "z" }, policy: [pol("p2", "stop", 20)], ex: [{ id: "e2", act: "atk" }], caution: 2 } }),
  "相手：C": P("相手：C", false, { dl: [["A", 4], ["C", 4]], use: { A: { c: 9, t: 9 }, C: { c: 1, t: 3 } }, notes: { ex: [{ id: "e3", act: "use" }] } }),
};
const KEY = C.PROF_KEY || "dmlog_cpu_prof";
mem[KEY] = JSON.stringify(base);
const before = mem[KEY];
const p = C.buildCpuProfile(ALL, [["A", 4], ["C", 4]]);
ok(p.notes.ex.length === 3, "覚えた例は全部の記録から");
ok(p.notes.policy.length === 1 && p.notes.policy[0].act.v === "stop" || p.notes.policy.length === 2, "教えた方針は全部の記録から");
ok(p.notes.roles.A === "x" && p.notes.roles.B === "z", "カードの役わり：まとめた記録が先、足りない分を足す");
ok(p.notes.caution === 2, "警戒の強さも足す");
ok(p.use.A.c === 2 && p.use.A.t === 6, "自分の記録にあるカードの使い方は、二重に足さない・相手の記録で変えない");
ok(p.use.C && p.use.C.t / p.use.C.c === 3, "自分の記録にないカードは、相手の記録の使い方を使う");
ok(C.loadExamples().length === 3 && C.loadPolicies().length === p.notes.policy.length, "対戦中の読み直しも同じ");
ok(mem[KEY] === before, "保存している記録は変えない");
// 同じ条件・同じ種類は、あとから教えたほうの1つだけ
const b2 = JSON.parse(before);
b2["自分：B型"].notes.policy = [{ ...pol("p3", "much", 30), w: 2 }];
mem[KEY] = JSON.stringify(b2);
ok(C.loadPolicies().length === 1 && C.loadPolicies()[0].id === "p3", "同じ意味の教えは1つ（あとから教えたほう）");
// 相手の記録しかない時
mem[KEY] = JSON.stringify({ "相手：C": base["相手：C"] });
const q = C.buildCpuProfile(ALL, [["A", 4], ["C", 4]]);
ok(q && q.use.C && q.notes.ex.length === 1, "相手の記録しかなくても使える");
mem[KEY] = "{}";
ok(C.buildCpuProfile(ALL, []) === null, "記録がなければ、ふつうのCPU");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
