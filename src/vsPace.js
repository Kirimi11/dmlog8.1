// 人との対戦：次に相手の動きを見に行くまでの間（ミリ秒）。12-27。データ置き場の無料の枠（月50万回）で、なるべく多く遊べるように、動きがない間だけ延ばす
//   still：最後に動きがあってから（自分が送った・相手の盤面かメッセージが変わった）の長さ
//   wait：相手の返事・処理を待っている ／ calm：自分の番で、効果も攻撃も動いていなくて、相手も何もしていない（相手から先に何かが来ることはない）
//   idle：待合画面・対戦が終わった後
// 決まり：動きがある間は前と同じ0.9秒。相手の動きを待っている時は、どれだけ止まっていても2秒まで
export const PACE = 900;
export const PACE_MAX = 2000;
export function vsPace({ still = 0, wait = false, calm = false, idle = false }) {
  if (still < 5000) return PACE;
  if (idle) return still < 15000 ? 1500 : still < 60000 ? PACE_MAX : still < 600000 ? 3000 : 5000;
  if (wait) return still < 20000 ? PACE : 1300;
  if (calm) return still < 10000 ? 1500 : still < 20000 ? 2500 : 4000;
  return still < 10000 ? 1300 : still < 20000 ? 1700 : PACE_MAX;
}
// 間が延びている間に続けて2つ以上の盤面を送ると、相手は途中の盤面を見ないまま、最後の盤面だけを受け取る（出てすぐ離れたクリーチャーに気づかない）。
// だから、5秒ほど止まっていた後の動きはじめだけ、少し前に送った盤面も付けて送る（pv）。受け取る側は、古い物から順に見る（src/versus.js）
export const BURST_STILL = 4500, BURST_MS = 4800, TRAIL_MAX = 40000;
export function snapTrail() {
  let l = [], size = 0;
  return (snap, burst, now) => {
    if (now - burst >= BURST_MS) { l = []; size = 0; return snap; }
    if (l.length && l[0].v < burst) { l = []; size = 0; }
    const out = l.length ? { ...snap, pv: l.slice() } : snap;
    l.push(snap); size += JSON.stringify(snap).length;
    while (size > TRAIL_MAX && l.length) size -= JSON.stringify(l.shift()).length; // 1回に送れる大きさ（60000字）を超えないように
    return out;
  };
}
