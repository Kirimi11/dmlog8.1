import React from "react";
// 案12：カレンダーで、記録のない月から、記録のある月へひと押しで動く
const ym = (d) => d.getFullYear() * 12 + d.getMonth();
export function CalJump({ month, matches, points, onGo, styles }) {
  const cur = ym(month);
  const has = new Set();
  for (const m of matches || []) has.add(ym(new Date(m.date)));
  if (!has.size) for (const p of points || []) if (p.date) has.add(ym(new Date(p.date + "T12:00:00")));
  const today = ym(new Date());
  const go = (k) => onGo(new Date(Math.floor(k / 12), k % 12, 1));
  const name = (k) => `${Math.floor(k / 12) !== month.getFullYear() ? `${Math.floor(k / 12)}年` : ""}${(k % 12) + 1}月`;
  const btn = (k, t) => (
    <button key={t} onClick={() => go(k)} style={{ ...styles.chip, minHeight: 36, padding: "0 14px" }}>{t}</button>
  );
  const list = [];
  if (!has.has(cur)) {
    const prev = [...has].filter((k) => k < cur).sort((a, b) => b - a)[0];
    const next = [...has].filter((k) => k > cur).sort((a, b) => a - b)[0];
    if (prev != null) list.push(btn(prev, `‹ 記録のある${name(prev)}へ`));
    if (next != null) list.push(btn(next, `記録のある${name(next)}へ ›`));
  }
  if (cur !== today) list.push(btn(today, "今月へ"));
  return list.length ? <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, margin: "0 0 10px" }}>{list}</div> : null;
}
