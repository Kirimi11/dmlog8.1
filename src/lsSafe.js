// 担当 a21：localStorage に保存する。端末の保存容量がいっぱい（QuotaExceeded）のときに黙って失敗しないようにする
// ①作り直せる一時データ（CPUが考えた候補・計画）を消してもう一度試す ②それでもだめなら画面に知らせる（dmlog-storage-full）
// 知らせは BattleRecord.jsx が受けて上の帯に出す（CPUの画面は見えない iframe なので、いちばん外の画面にも送る）
export const STORAGE_FULL_EVENT = "dmlog-storage-full";
// いっぱいのときに消してよいもの（消しても次の対戦で作り直す・学習の結果は変わらない）
const SCRATCH = ["dmlog_cpu_cand", "dmlog_cpu_plan", "dmlog_cpu_meta"]; // 担当 cpumeta：メタカードの今の判断

export function isQuotaError(e) {
  if (!e) return false;
  return e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014 || /quota/i.test(String(e.message || ""));
}

let lastNotice = 0;
// what：何を保存できなかったか（「CPUの学習」など。帯の文に入る）
export function notifyStorageFull(what) {
  const now = Date.now();
  if (now - lastNotice < 20000) return; // 続けて何度も出さない
  lastNotice = now;
  const fire = (w) => {
    try {
      w.dispatchEvent(new CustomEvent(STORAGE_FULL_EVENT, { detail: { what: what || "データ" } }));
    } catch {
      /* 何もしない */
    }
  };
  if (typeof window === "undefined") return;
  fire(window);
  try {
    if (window.top && window.top !== window) fire(window.top);
  } catch {
    /* 別のサイトの中なら送れない */
  }
}

// 保存できたら true。いっぱいなら一時データを消してもう一度試し、だめなら知らせて false
export function lsSet(key, value, what) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!isQuotaError(e)) return false;
  }
  try {
    SCRATCH.forEach((k) => k !== key && localStorage.removeItem(k));
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (isQuotaError(e)) notifyStorageFull(what);
    return false;
  }
}
