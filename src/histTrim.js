// 担当 a21：一人回し・対戦の操作の記録（戻す・ログ）に1つ足す。多すぎたら古い操作から消す
// ゲーム開始（entries[0]）は残し（ゲームの見分けに使う所があるため）、消した数を off に足す（ログの通し番号 i = off + 位置 がずれないように）。
// 消した操作も、ログの文（軽い）だけは old に残す（ログの画面・画像・試合のまとめで、試合のはじめから見られるように）
export const OLD_MAX = 3000;
export function pushHist(h, entry, max = 300) {
  const entries = h.entries.slice(0, h.idx + 1);
  entries.push(entry);
  if (entries.length <= max) return { ...h, entries, idx: entries.length - 1 };
  const cut = entries.length - max;
  const old = [...(h.old || []), ...entries.slice(1, cut + 1).map((e) => ({ label: e.label, turn: e.turn, at: e.at }))].slice(-OLD_MAX);
  return { ...h, entries: [entries[0], ...entries.slice(cut + 1)], idx: max - 1, off: (h.off || 0) + cut, old };
}
// 位置 j の操作の通し番号
export const histNo = (h, j) => (j > 0 ? j + (h.off || 0) : 0);
