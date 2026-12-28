// 「自己対戦中」の表示の中身（2026-12-24 ユーザー「自己対戦を進めてる時は対戦中みたいなの出るようにして」）。
// 自己対戦のしくみ（いまは cpuSelfBg.js の簡単な対戦。あとで本物のカード処理に替わる）とは切り離してあり、動かす側は selfNowSet で今の様子を渡すだけ。
// 表示：SelfNow.jsx（自己対戦の画面のカード・ほかの画面の小さな印）
export const SELF_NOW_EV = "dmlog-self-now";
const zero = { on: false, phase: "", game: 0, total: 0, a: "", b: "", w: 0, l: 0, wl: "", last: "", found: "", endAt: 0, tickAt: 0, why: "", rest: 0 };
let now = { ...zero };
let hidAt = 0; // 画面が隠れた時刻（隠れている間は端末が計算を止めることがある）
const fire = () => {
  try {
    window.dispatchEvent(new Event(SELF_NOW_EV));
  } catch {
    // 画面のない所では知らせない
  }
};
export const selfNow = () => now;
// 動かす側から：{ on, phase（何をしているか）, game, total, a, b（デッキの名前）, w, l（今の勝ち負け）, wl（何の勝ち負けか）, last（前の試合の結果）, ended（1試合終わった）, why（止まった理由） }
export function selfNowSet(x, t = Date.now()) {
  const { ended, ...rest } = x || {};
  now = { ...now, ...rest, tickAt: t, ...(ended ? { endAt: t } : {}) };
  if (now.on && !(x && "why" in x)) now.why = "";
  fire();
  return now;
}
export function selfNowReset(x = {}) {
  now = { ...zero, endAt: now.endAt, ...x, tickAt: Date.now() };
  fire();
}
export const STALE_MS = 20000; // これより長く知らせがなければ「止まっている」とみる
const WHY = { stop: "自分で止めた", stopping: "止めている途中", nodeck: "デッキがない", nocand: "試す考え方がもうない", error: "エラーで止まった", hidden: "画面が隠れていた", match: "対戦中", measure: "ほかの測る対戦が動いている", heavy: "この端末では重くなるので、対戦中は休んでいる（終わると続きから）", long: "ループや長いターンの間は、対戦が重くならないように休んでいる（少したつと続きから）", crash: "何度か途中で閉じてしまったので、自動では始めていない", limit: "今日の分が終わった", time: "30分たったので、電池のために自動で止まりました", "": "まだ始めていない" };
export const whyText = (w) => WHY[w] || w || WHY[""];
// 今の様子 → { run: 動いているか, label: 印の言葉, why: 止まっている理由 }
export function selfNowView(s = now, t = Date.now(), hidden = typeof document !== "undefined" && document.visibilityState === "hidden") {
  if (!s.on) return { run: false, label: "停止中", why: s.why === "" && s.endAt ? "自分で止めた" : whyText(s.why) };
  if (s.why) return { run: s.why === "stopping", label: s.why === "stopping" ? "止めています" : "停止中", why: whyText(s.why) };
  if (t - s.tickAt > STALE_MS) return { run: false, label: "停止中", why: hidden || (hidAt && s.tickAt <= hidAt + STALE_MS && t - hidAt < 24 * 3600e3 && hidAt >= s.tickAt - 2000) ? "画面が隠れていたので止まっている（続きは自動で始まります）" : "計算に時間がかかっている" };
  return { run: true, label: s.rest ? "自己対戦（休けい中）" : "自己対戦中", why: "" };
}
if (typeof document !== "undefined" && document.addEventListener)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hidAt = Date.now();
    else if (now.on) fire();
  });
