// 引き継ぎコードでのクラウド保存の今の様子。画面（設定の「データの引き継ぎ」・上の帯）が見る小さな入れ物
import { useEffect, useState } from "react";

let st = {
  enabled: false, // サーバーの置き場が使える（使えない時は今までどおり端末だけ。欄も出さない）
  code: "",
  status: "saved", // saved（保存済み）/ pending（保存待ち）/ saving（保存中）/ offline（オフライン）/ error
  lastSyncAt: 0,
  remoteNew: 0, // 別の端末から届いた変更（画面に反映していない数）
  epoch: 0, // アプリを作り直した回数（コードを入れた時・「画面に反映」）
  error: "",
  checked: false, // 起動時にサーバーを確かめ終わったか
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
