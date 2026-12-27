import React from "react";
// 案26：ホームの成績を「全部・今月・直近30戦」で切り替える
const calc = (l) => {
  const n = (r) => l.filter((m) => m.result === r).length;
  const win = n("win"), lose = n("lose"), draw = n("draw");
  return { win, lose, draw, total: l.length, rate: win + lose ? (win / (win + lose)) * 100 : 0 };
};
export function rangeStat(all, matches, range) {
  if (range === "all") return all;
  const ms = matches || [];
  const now = new Date();
  const l = range === "month"
    ? ms.filter((m) => { const d = new Date(m.date); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); })
    : [...ms].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 30);
  return { ...calc(l), turn: { first: calc(l.filter((m) => m.turnOrder === "first")), second: calc(l.filter((m) => m.turnOrder === "second")) } };
}
export function RangeTabs({ value, onChange, styles }) {
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
      {[["all", "全部"], ["month", "今月"], ["last", "直近30戦"]].map(([k, t]) => (
        <button key={k} aria-pressed={value === k} onClick={() => onChange(k)} style={{ ...styles.chip, ...(value === k ? styles.chipActive : {}), flex: 1, minHeight: 32 }}>{t}</button>
      ))}
    </div>
  );
}
