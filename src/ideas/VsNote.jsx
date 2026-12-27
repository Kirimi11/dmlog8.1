import React from "react";
// 案7：相手のデッキを入れたら、そのデッキとの今までの成績を出す
const rec = (l) => {
  const w = l.filter((m) => m.result === "win").length, n = l.filter((m) => m.result === "lose").length;
  return { w, l: n, t: w + n, r: w + n ? Math.round((w / (w + n)) * 100) : null };
};
export function VsNote({ matches, my, opp, skipId, color, strong }) {
  const o = (opp || "").trim(), d = (my || "").trim();
  if (!o) return null;
  const all = (matches || []).filter((m) => m.id !== skipId && (m.opponentDeck || "").trim() === o);
  if (!all.length) return null;
  const a = rec(all), b = d ? rec(all.filter((m) => (m.myDeck || "").trim() === d)) : null;
  const one = (label, x) => (
    <span style={{ whiteSpace: "nowrap" }}>{label} <b style={{ color: strong }}>{x.w}勝{x.l}敗</b>{x.r != null ? `（${x.r}%）` : ""}</span>
  );
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 12.5, color, margin: "0 0 12px" }}>
      {b && b.t > 0 && one(`${d}で`, b)}
      {b && b.t === 0 && <span>{d}では初めて</span>}
      {one("全部のデッキで", a)}
    </div>
  );
}
