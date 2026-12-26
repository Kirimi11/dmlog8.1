import React from "react";
// 案2：記録の一覧を日付の新しい順にそろえ、日が変わる所に「日付・大会・勝敗」の見出しを出す
const pad = (n) => String(n).padStart(2, "0");
export const dayOf = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
// 日付の新しい順。同じ日の中は今までの並びのまま（回戦の順は入れた順に任せる）
export function byDay(list) {
  return list
    .map((m, i) => [dayOf(m.date), i, m])
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : a[1] - b[1]))
    .map((x) => x[2]);
}
export function DayHead({ m, prev, all, color, first }) {
  const k = dayOf(m.date);
  if (!k || (prev && dayOf(prev.date) === k)) return null;
  const day = all.filter((x) => dayOf(x.date) === k);
  const n = (r) => day.filter((x) => x.result === r).length;
  const names = [...new Set(day.map((x) => (x.tournament || "").trim()).filter(Boolean))];
  const d = new Date(k + "T12:00:00");
  const y = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}年` : "";
  return (
    <li style={{ listStyle: "none", display: "flex", alignItems: "baseline", gap: 8, margin: first ? "2px 2px 4px" : "14px 2px 4px", fontSize: 12.5, color }}>
      <b style={{ flexShrink: 0 }}>{y}{d.getMonth() + 1}月{d.getDate()}日（{"日月火水木金土"[d.getDay()]}）</b>
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names.join("・")}</span>
      <b style={{ flexShrink: 0 }}>{n("win")}勝{n("lose")}敗{n("draw") ? `${n("draw")}分` : ""}</b>
    </li>
  );
}
