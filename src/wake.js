// 12-26：対戦中と一人回しの間は、触らなくても画面が暗くならないようにする（Screen Wake Lock）。使えない端末では何もしない
// ほかのアプリへ移ると端末が勝手に離すので、画面に戻った時に取り直す。盤面を閉じたら離す
import { useEffect } from "react";
import { matchUp } from "./cpuQuiet.js";
// 12-27（電池）：still ミリ秒より長く触っていなければ離す（あとは端末の「自動ロック」にまかせる）。触ればまた点けたままに戻る
export const STILL_MS = 10 * 60 * 1000;
let lock = null, want = 0, busy = false;
const take = async () => {
  if (!want || lock || busy || typeof navigator === "undefined" || !navigator.wakeLock || document.visibilityState !== "visible") return;
  busy = true;
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!want) l.release().catch(() => {});
    else { lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); }
  } catch { /* 電池が少ない時など：次に画面へ戻った時にまた試す */ }
  busy = false;
};
const drop = () => { const l = lock; lock = null; if (l) l.release().catch(() => {}); };
export const wakeOn = () => !!lock;
// 点けたままにし始める。返り値は、やめる関数
export function holdWake(still = 0) {
  want++; take();
  let at = Date.now(), t = 0;
  const look = () => { const left = at + still - Date.now(); if (left > 0) t = setTimeout(look, left); else { t = 0; if (want < 2) drop(); } };
  const f = () => { at = Date.now(); if (still && !t) look(); take(); };
  if (still) look();
  document.addEventListener("visibilitychange", f);
  document.addEventListener("pointerup", f); // 押した時でないと許さない端末のため（もう取っていれば何もしない）
  return () => { clearTimeout(t); want--; document.removeEventListener("visibilitychange", f); document.removeEventListener("pointerup", f); if (!want) drop(); };
}
export function useWake(on, still = 0) {
  useEffect(() => {
    if (!on || typeof document === "undefined") return undefined;
    const up = matchUp(), off = holdWake(still); // useWake を使うのは盤面だけなので、ここで「対戦中・一人回し」も数える
    return () => (up(), off());
  }, [on, still]);
}
