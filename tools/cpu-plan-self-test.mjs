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
  assert.deepEqual(L.cleanJo([x])[0].c, x.c); assert.equal(L.cleanJo([{ ...x, c: [{ k: "stand", n: "A", t: 2, if: "<b>" }] }]).length, 0);
  const all = {}, a = nextPlan(all, E); all[a.me.name] = slimPlan({ ...a.st, ph: "good", c: x.c, aw: 5, an: 9, bw: 3, bn: 9 });
  assert.equal(a.me.rate, Math.max(...E.map((d) => d.rate))); assert.notEqual(nextPlan(all, E).me.name, a.me.name); assert.equal(planGoods(all).length, 1);
}
assert.equal(sameness([{ f: "a", u: ["x", "y"] }, { f: "a", u: ["x", "y"] }, { f: "a", u: ["z"] }]), 1 / 3);
console.log("全部 OK");
