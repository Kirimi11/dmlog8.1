// CPUの改善の提案（担当 cpurl。2026-12-22）：node tools/cpu-propose-test.mjs
// 提案は勝手に入れない・入れる／入れない・入れないものは二度と出さない・負け方のくせを見つける・自己対戦の重みを入れる
import "./cpu-rl/common.mjs";
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };
const Pr = await import(new URL("../src/cpuPropose.js", import.meta.url).href);
const R = await import(new URL("../src/cpuReview.js", import.meta.url).href);
const V = await import(new URL("../src/cpuValue.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
[Pr.PROP_KEY, R.REVIEW_KEY, V.VALUE_KEY].forEach((k) => localStorage.removeItem(k));
const p = Pr.propose({ key: "k1", kind: "policy", title: "t", why: "w", ev: "e1", data: { text: "x" } });
ok(p && p.st === "new" && Pr.openProposals().length === 1, "提案は「まだ決めていない」で出る（勝手に入れない）");
Pr.propose({ key: "k1", kind: "policy", title: "t", why: "w", ev: "e2" });
ok(Pr.openProposals().length === 1 && Pr.openProposals()[0].ev === "e2", "同じ提案は証拠を新しくするだけ");
let applied = 0;
Pr.decide(p.id, false, () => applied++);
ok(!applied && Pr.openProposals().length === 0 && !Pr.propose({ key: "k1", kind: "policy", title: "t" }), "入れないにしたものは入れず、二度と出さない");
const q = Pr.propose({ key: "k2", kind: "policy", title: "t2" });
Pr.decide(q.id, true, () => applied++);
ok(applied === 1 && Pr.listProposals().find((x) => x.key === "k2").st === "adopted", "入れるを押した時だけ入る");
// 負け方のくせ：序盤に1体だけで遠いシールドを割って負ける
const game = (g, win, early) => {
  R.reviewNote(g, early ? "atk" : "use", "X", {}, { t: 2, hand: [], mana: 2, bz: [{ n: "X", p: 2000 }], ob: [], sh: 5, osh: 5 });
  R.reviewFinish(win);
  const all = R.loadReviews();
  all[all.length - 1].end = Date.now() - 120000; // 次の対戦は別にする
  localStorage.setItem(R.REVIEW_KEY, JSON.stringify(all));
};
[[1, true, true], [2, true, true], [3, true, false], [4, false, false], [5, true, true]].forEach(([g, win, e]) => game(g, win, e));
const a = Pr.analyzeReviews({});
ok(a.length === 1 && /4敗/.test(a[0].ev) && /3戦/.test(a[0].ev), "対戦の記録から負け方のくせを見つけ、証拠を数で出す：" + (a[0] && a[0].ev));
ok(!Pr.analyzeReviews({ taughtJudge: true }).length, "もう教えてあれば提案しない");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
