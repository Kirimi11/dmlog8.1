import React from "react";
// 案3：記録の一覧を、勝ち・負け・先後・自分のデッキで絞るボタン
export const quickHit = (m, q) => (!q.result || m.result === q.result) && (!q.turn || m.turnOrder === q.turn) && (!q.deck || (m.myDeck || "").trim() === q.deck);
export const quickPick = (list, q) => (q.result || q.turn || q.deck ? list.filter((m) => quickHit(m, q)) : list);

export function QuickPickBar({ q, setQ, matches, styles }) {
  const decks = [];
  for (const m of matches || []) {
    const d = (m.myDeck || "").trim();
    if (d && !decks.includes(d)) decks.push(d);
  }
  if ((matches || []).length < 5) return null;
  const btn = (key, val, label) => {
    const on = q[key] === val;
    return (
      <button key={key + val} aria-pressed={on} onClick={() => setQ({ ...q, [key]: on ? "" : val })} style={{ ...styles.chip, ...(on ? styles.chipActive : {}), minHeight: 34, padding: "0 13px", flexShrink: 0 }}>
        {label}
      </button>
    );
  };
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 8, alignItems: "center" }}>
      {btn("result", "win", "勝ち")}
      {btn("result", "lose", "負け")}
      {btn("turn", "first", "先手")}
      {btn("turn", "second", "後手")}
      <select
        aria-label="自分のデッキで絞る"
        value={q.deck}
        onChange={(e) => setQ({ ...q, deck: e.target.value })}
        style={{ ...styles.chip, ...(q.deck ? styles.chipActive : {}), flex: 1, minWidth: 0, height: 34, padding: "0 6px" }}
      >
        <option value="">自分のデッキ</option>
        {decks.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
    </div>
  );
}
