import React from "react";
// 案13：相性の行を「戦った数の順」と「勝率の順」で並べる
export const sortRows = (rows, by) => (by === "rate" ? rows : [...rows].sort((a, b) => b.total - a.total || b.rate - a.rate));
export function SortPick({ value, onChange, styles }) {
  return (
    <div style={{ display: "flex", gap: 6, margin: "8px 0 4px" }}>
      {[["n", "戦った数の順"], ["rate", "勝率の順"]].map(([k, t]) => (
        <button key={k} aria-pressed={value === k} onClick={() => onChange(k)} style={{ ...styles.chip, ...(value === k ? styles.chipActive : {}), minHeight: 32 }}>{t}</button>
      ))}
    </div>
  );
}
