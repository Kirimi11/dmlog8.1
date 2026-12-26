// 12-26：対戦中と一人回しの間は、触らなくても画面が暗くならないようにする（Screen Wake Lock）。使えない端末では何もしない
// ほかのアプリへ移ると端末が勝手に離すので、画面に戻った時に取り直す。盤面を閉じたら離す
import { useEffect } from "react";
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
export function useWake(on) {
  useEffect(() => {
    if (!on || typeof document === "undefined") return;
    want++; take();
    const f = () => take();
    document.addEventListener("visibilitychange", f);
    document.addEventListener("pointerup", f); // 押した時でないと許さない端末のため（もう取っていれば何もしない）
    return () => { want--; document.removeEventListener("visibilitychange", f); document.removeEventListener("pointerup", f); if (!want) drop(); };
  }, [on]);
}
