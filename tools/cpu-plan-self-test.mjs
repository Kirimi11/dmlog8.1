// 自分で方針に気づくしくみ（cpuPlanDraft.js・条件つきの部品）の確かめ
import assert from "node:assert";
import { envOf } from "./selfplay/joseki-lib.mjs";
import { lookup } from "./cpu-rl/common.mjs";
import { rng } from "../src/headless/rng.js";
const D = await import("../src/cpuPlanDraft.js"), J = await import("../src/cpuJoseki.js"), P = await import("../src/cpuDeckPlan.js"), L = await import("../src/cpuJosekiLearn.js"), { foeTraits } = await import("../src/cpuMeta.js"), { nextPlan, slimPlan, planGoods, sameness } = await import("./selfplay/plan-lib.mjs");
const E = envOf().map((d) => ({ ...d, cards: d.cards.map((x) => ({ ...x, c: lookup(x.n) })) }));
for (const d of E) { // どのデッキでも案が出て、部品はそのデッキのカードだけ
  const B = D.draft(d.cards, E.filter((x) => x !== d)), n = d.cards.map((c) => c.n);
  assert(B.length >= 6, d.name);
  B.forEach((b) => b.ps.forEach((p) => assert((!p.n || n.includes(p.n)) && (p.l || []).every((x) => n.includes(x)), b.id)));
}
{ // 条件つき：性質が分からない間は使わない・合えば先に使う・外れたら切り替わる
  const a = { k: "go", n: "A", if: "rush" }, b = { k: "go", n: "B" }, c = { k: "go", n: "C", if: "!rush" };
  const n = (tr) => J.whenNow([b, a, c], tr).map((p) => p.n).join("");
  assert.equal(n(null), "B"); assert.equal(n({ rush: 0.9 }), "AB"); assert.equal(n({ rush: 0.1 }), "CB");
  assert(J.whenNow([a], { rush: 1 }).every((p) => p.if === undefined)); assert(/攻撃/.test(J.partText(a))); assert(/でない/.test(J.partText(c)));
}
{ // 見積もり：ある性質の相手にだけ効く束を、条件つきで残す。はっきりしない束は入れない
  const F = E.map((d) => ({ name: d.name, rate: 1, tr: foeTraits(d.cards) })), B = [["x", "always"], ["y", "rush"], ["z", "none"]].map(([id]) => ({ id, g: id, ps: [{ k: "go", n: id }] })), M = D.newModel(B, F), r = rng(5);
  for (let i = 0; i < 6000; i++) { const f = F[i % F.length], on = [0, 1, 2].filter(() => r() < 0.4), p = 0.4 + (on.includes(0) ? 0.15 : 0) + (on.includes(1) ? (f.tr.rush >= 0.5 ? 0.2 : -0.2) : 0); D.addGame(M, B, F, f, i % 2, on, r() < p ? 1 : 0); }
  const R = D.decide(M, B, F), g = (id) => R.on.find((x) => x.id === id);
  assert.equal(g("x").w, ""); assert(g("y") && g("y").w !== ""); assert(!g("z") || g("z").gain < 0.03);
}
{ // クラウドの結果：形の合う物だけ受け取る
  const x = { dn: "D", foe: "", aw: 5, an: 9, bw: 3, bn: 9, c: [{ k: "stand", n: "A", t: 2, if: "!rush" }, { k: "pull", l: ["A", "B"] }] };
  assert.deepEqual(L.cleanJo([x])[0].c, x.c);
  // 相手1つだけの練習の案（止める札だけで、先に見る札がない物も）は、全部そのまま受け取れる
  E.slice(0, 4).forEach((d) => E.filter((f) => f !== d).slice(0, 4).forEach((f) => D.foeDraft(d.cards, f, [], []).forEach((b) => assert.deepEqual((L.cleanJo([{ ...x, foe: "F", c: b.ps }])[0] || {}).c, b.ps)))); assert.equal(L.cleanJo([{ ...x, c: [{ k: "stand", n: "A", t: 2, if: "<b>" }] }]).length, 0);
  const all = {}, a = nextPlan(all, E); all[a.me.name] = slimPlan({ ...a.st, ph: "good", c: x.c, aw: 5, an: 9, bw: 3, bn: 9 });
  assert.equal(a.me.rate, Math.max(...E.map((d) => d.rate))); assert.notEqual(nextPlan(all, E).me.name, a.me.name); assert.equal(planGoods(all).length, 1);
}
assert.equal(sameness([{ f: "a", o: [[0, 1], [1, 2]] }, { f: "a", o: [[0, 1], [1, 2]] }, { f: "a", o: [[2, 1]] }]), 1 / 3);
{ // 組み合わせ：両方使えた時だけ勝ちやすい組を見つける。文のつながり
  const r = rng(9), N = ["A", "B", "C", "D"], G = Array.from({ length: 400 }, () => { const u = N.filter(() => r() < 0.5), w = r() < 0.4 + (u.includes("A") && u.includes("C") ? 0.3 : 0) ? 1 : 0; return { res: w - 0.47, used: u, o: u.map((n, i) => [n, i]) }; });
  const p = D.pairsOf(N, G)[0]; assert.equal([p.a, p.b].join(), "A,C"); assert.equal(p.order, 1);
  E.forEach((d) => { const l = D.links(d.cards.filter((x) => x.c)); if (process.env.V) console.log(d.name, l.map((x) => x.join("→")).join("、")); });
}
{ // 組は候補の1つ：殴れば勝てる・次に負けそう・要るカードがもう無い時は目指さない。戻ればまた候補になる
  const ps = [{ k: "stand", n: "X", t: 1 }, { k: "spare", n: "A", t: 1, o: 1 }, { k: "seek", n: "A", l: ["B"], o: 1 }], s = (x) => J.optNow(ps, { lethal: false, danger: false, left: () => 2, ...x }).length;
  assert.equal(s({}), 3); assert.equal(s({ lethal: true }), 1); assert.equal(s({ danger: true }), 1); assert.equal(s({ left: (n) => (n === "B" ? 0 : 2) }), 2);
  E.forEach((d) => D.draft(d.cards, E.filter((x) => x !== d)).filter((b) => b.id.startsWith("組")).forEach((b) => assert(b.ps.every((p) => p.o))));
}
console.log("全部 OK");
