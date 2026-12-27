// 自己対戦の結果の決め方（逐次検定）と、前の形の自己対戦（提案を1つずつ足して試す。2026-12-24〜12-27）が端末に残した勝ち負けの読み出し。
// 今の自己対戦は1戦ごとに振り返って直す形（cpuSelfReview.js・cpuSelfBg.js）。提案を1つずつ試すのは、アプリを閉じている間の分（tools/selfplay/run.mjs）が続けている
export const SELF_KEY = "dmlog_cpu_selfreal"; // { rec: { 提案の key: { w, l, n } }, odd: [{ a, b, why, at }] }
export function loadSelf() {
  try {
    const j = JSON.parse(localStorage.getItem(SELF_KEY) || "null");
    return j && typeof j === "object" ? { rec: j.rec || {}, odd: j.odd || [] } : { rec: {}, odd: [] };
  } catch {
    return { rec: {}, odd: [] };
  }
}
export const flagsOf = (p) => [p && p.data && p.data.flag, ...((p && p.data && p.data.flags) || [])].filter(Boolean);
// 逐次検定：勝率57%とみるか50%とみるか。strong＝勝ち越し、none＝差なし、""＝まだ
const P1 = 0.57;
export function verdict(r) {
  const { w = 0, l = 0 } = r || {};
  const s = w * Math.log(P1 / 0.5) + l * Math.log((1 - P1) / 0.5);
  return s > Math.log(0.9 / 0.05) ? "strong" : s < Math.log(0.1 / 0.95) || ((r && r.n) || 0) >= 600 ? "none" : ""; // 600試合で決まらなければ差なし
}
export const selfLine = (r) => (r && r.n ? `この端末の自己対戦（本物の処理）：${r.w}勝${r.l}敗${verdict(r) === "strong" ? "。勝ち越し" : verdict(r) === "none" ? "。差は出ませんでした" : "（まだ途中）"}` : "");
