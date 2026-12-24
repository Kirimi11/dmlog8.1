// 不具合の報告：サーバー（api/report.js）とのやりとり
import { ownerKey, unlockKeys } from "../unlockList.js";

async function call(body) {
  try {
    const r = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    let j = {};
    try {
      j = await r.json();
    } catch {
      /* 何もしない */
    }
    if (r.status === 200) return j;
    return { error: j.error || (r.status === 404 ? "off" : r.status === 413 ? "big" : "net") };
  } catch {
    return { error: "net" };
  }
}
// 端末の券（持ち主の券は、いちばん新しいパスワード機能のもの）
const read = (k) => {
  try {
    return localStorage.getItem(k) || "";
  } catch {
    return "";
  }
};
const ownerToken = () => read(`dmlog_unlock_${ownerKey()}`);
// 送れるのは、デッキ機能か、それより上を開いた端末だけ。券は確かめるためだけに送る（報告には残らない）
export const sendReport = (r) => call({ op: "send", r, tokens: unlockKeys().map((f) => read(`dmlog_unlock_${f}`)).filter(Boolean) });
export const listReports = () => call({ op: "list", token: ownerToken() });
export const getReport = (id, k) => call({ op: "get", token: ownerToken(), id, k });
export const setReport = (id, st) => call({ op: "set", token: ownerToken(), id, st });
