// 環境デッキの総当たりで苦手を見つける（担当 cpurl。2026-12-23）：node tools/cpu-rl/matchups.mjs <look-eval の LOG のファイル> [件数=6]
// look-eval.mjs を LOG=ファイル つきで回した結果から、先読みするCPUの勝率が低い「相手のデッキ」「自分のデッキ」「組み合わせ（5戦以上）」を出す。
import { readFileSync } from "node:fs";
const [f, k = "6"] = process.argv.slice(2);
const g = JSON.parse(readFileSync(f, "utf8"));
const agg = (key) => {
  const m = {};
  g.forEach((x) => {
    const id = key(x);
    (m[id] = m[id] || [0, 0])[0] += x[2];
    m[id][1]++;
  });
  return Object.entries(m).map(([id, [w, n]]) => ({ id, r: w / n, n }));
};
const show = (t, a, min = 1) => console.log(t + "：" + a.filter((x) => x.n >= min).sort((x, y) => x.r - y.r).slice(0, +k).map((x) => `${x.id} ${Math.round(x.r * 100)}%（${x.n}戦）`).join("／"));
show("苦手な相手のデッキ", agg((x) => x[1]));
show("うまく使えない自分のデッキ", agg((x) => x[0]));
show("苦手な組み合わせ", agg((x) => x[0] + " 対 " + x[1]), 5);
