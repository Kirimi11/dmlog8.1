// クラウド保存の今の様子（ログインした人・保存の状態）。画面（設定のアカウント欄・ログイン画面）が見る小さな入れ物。
// Firebase は読み込まない（設定がない時に大きなファイルを読まないように）
import { useEffect, useState } from "react";
import { cloudEnabled } from "./config.js";

let st = {
  enabled: cloudEnabled,
  ready: false, // ログインの確認が終わった
  user: null, // { uid, email, name, photo }
  phase: "idle", // idle / loading（最初の読み込み）/ ready
  status: "saved", // saved（保存済み）/ saving（保存中）/ offline（オフライン）/ error
  lastSyncAt: 0,
  remoteNew: 0, // 別の端末から届いた変更（画面に反映していない数）
  error: "",
};
const subs = new Set();
export const getCloud = () => st;
export function setCloud(p) {
  st = { ...st, ...p };
  subs.forEach((f) => f(st));
}
export function useCloud() {
  const [s, set] = useState(st);
  useEffect(() => {
    subs.add(set);
    set(st);
    return () => subs.delete(set);
  }, []);
  return s;
}
// sync.js が入れる操作（ログアウトなど）
export const cloudActions = { logout: null, signIn: null, syncNow: null, reflect: null };
