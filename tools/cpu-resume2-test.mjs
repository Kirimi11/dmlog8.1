// CPU対戦の「続きから」その2：対戦の途中で写し、画面を全部作り直して決着まで進める（くわしく見る時は tools/headless/resume.mjs）
import { resumeMatch, DECKS } from "./headless/resume.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
// ---- CPUどうしの対戦を途中で写し、全部作り直して決着まで（自分の番・相手の番・効果で選んでいる途中） ----
for (const [seed, a, b, want] of [[2, 2, 7, null], [5, 5, 7, /効果/], [13, 4, 4, /bの番/]]) {
  const r = await resumeMatch({ seed, a: DECKS[a], b: DECKS[b], cuts: 3, want: want && ((k) => want.test(k)) });
  ok(`写して作り直す：${r.a}×${r.b}（${r.cuts.map((c) => `T${c.turn}${c.kind}`).join("、")}）`, r.end === "決着" && r.cuts.length > 0 && r.cuts.every((c) => c.same) && !r.errs.length, JSON.stringify([r.end, r.cuts, r.errs]).slice(0, 600));
}
process.exit(ng ? 1 : 0);
