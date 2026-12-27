import React from "react";
// 案22：デッキの一覧の並べ替え（固定したデッキはいつも先頭。見せる順だけで、保存している順は変えない）
const KEY = "dmlog_deck_list_order";
export const ORDERS = [["", "追加した順"], ["edit", "最近直した順"], ["name", "名前の順"], ["rec", "記録が多い順"]];
export const readOrder = () => {
  try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; }
};
export function orderLists(lists, by, isPinned, matches) {
  if (!by) return lists;
  const count = new Map();
  if (by === "rec") for (const m of matches || []) for (const k of [m.myDeckList && m.myDeckList.id, "名:" + (m.myDeck || "").trim()]) if (k) count.set(k, (count.get(k) || 0) + 1);
  const rec = (l) => Math.max(count.get(l.id) || 0, count.get("名:" + (l.name || "").trim()) || 0);
  const cmp = { edit: (a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")), name: (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ja"), rec: (a, b) => rec(b) - rec(a) }[by];
  if (!cmp) return lists;
  return [...lists.filter((l) => isPinned(l.id)), ...lists.filter((l) => !isPinned(l.id)).sort(cmp)];
}
export function OrderPick({ value, onChange, style }) {
  return (
    <select
      aria-label="デッキの並べ替え"
      value={value}
      onChange={(e) => {
        try { localStorage.setItem(KEY, e.target.value); } catch (x) {}
        onChange(e.target.value);
      }}
      style={style}
    >
      {ORDERS.map(([k, l]) => (
        <option key={k} value={k}>{l}</option>
      ))}
    </select>
  );
}
