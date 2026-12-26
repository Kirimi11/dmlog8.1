import React from "react";
// 案6：大会名と自分のデッキを、いちばん新しい記録からひと押しで入れる
export function SameAsLast({ matches, tournament, myDeck, onUse, styles }) {
  let last = null;
  for (const m of matches || []) if (((m.tournament || "").trim() || (m.myDeck || "").trim()) && (!last || m.date > last.date)) last = m;
  if (!last || tournament.trim() || myDeck.trim()) return null;
  const t = (last.tournament || "").trim();
  const d = (last.myDeck || "").trim();
  return (
    <button onClick={() => onUse(last)} style={{ ...styles.weekNavBtn, width: "100%", minHeight: 44, height: "auto", padding: "8px 12px", fontSize: 13, lineHeight: 1.4, margin: "0 0 12px", textAlign: "left" }}>
      <b>前回と同じ</b>：{[t, d].filter(Boolean).join("・")}
    </button>
  );
}
