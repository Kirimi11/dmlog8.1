// CPU対戦の「続きから」その2：対戦の途中で写し、画面を全部作り直して決着まで進める（くわしく見る時は tools/headless/resume.mjs）
import { resumeMatch, DECKS } from "./headless/resume.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
// ---- CPUどうしの対戦を途中で写し、全部作り直して決着まで（自分の番・相手の番・効果で選んでいる途中） ----
for (const [seed, a, b, want] of [[2, 2, 7, null], [5, 5, 7, /効果/], [13, 4, 4, /bの番/]]) {
  const r = await resumeMatch({ seed, a: DECKS[a], b: DECKS[b], cuts: 3, want: want && ((k) => want.test(k)) });
  ok(`写して作り直す：${r.a}×${r.b}（${r.cuts.map((c) => `T${c.turn}${c.kind}`).join("、")}）`, r.end === "決着" && r.cuts.length > 0 && r.cuts.every((c) => c.same) && !r.errs.length, JSON.stringify([r.end, r.cuts, r.errs]).slice(0, 600));
}
// ---- 急いで操作している時に閉じた形：片方にまだ届いていない知らせがある一瞬を写す（45：相手の返事待ちの効果の途中。CPUが中止していた） ----
for (const [seed, a, b] of [[45, 0, 1], [50, 5, 7]]) {
  const r = await resumeMatch({ seed, a: DECKS[a], b: DECKS[b], cuts: 4, live: true });
  ok(`届いていない知らせごと写す：${r.a}×${r.b}（${r.cuts.map((c) => `T${c.turn}${c.kind}`).join("、")}）`, r.end === "決着" && r.cuts.length > 1 && r.cuts.every((c) => c.same || /act/.test(c.kind) /* 戻してすぐ届く分だけ盤面が進む */) && !r.errs.length, JSON.stringify([r.end, r.cuts, r.errs]).slice(0, 600));
}
// ---- アプリが新しくなった後（状態が増えた版）に、前の版で写した物から続ける ----
for (const [seed, a, b] of [[2, 2, 7], [9, 0, 8]]) {
  const r = await resumeMatch({ seed, a: DECKS[a], b: DECKS[b], cuts: 3, nv: true, want: (k) => !/効果|渡す/.test(k) });
  ok(`新しい版で続ける：${r.a}×${r.b}（${r.cuts.map((c) => `T${c.turn}${c.kind}`).join("、")}）`, r.end === "決着" && r.cuts.length > 1 && r.cuts[0].named && r.cuts[0].idle && r.cuts[0].zz === '["新しい状態",{"a":1},5]' && r.cuts.every((c) => c.same) && !r.errs.length, JSON.stringify([r.end, r.cuts, r.errs]).slice(0, 900));
}
process.exit(ng ? 1 : 0);
