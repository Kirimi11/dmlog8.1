import React from "react";
import { FoldSection } from "../Fold.jsx";
// 案32：大会の入賞の数を、自分のデッキごとにまとめる（ポイント・順位を入れた大会だけ）
const BANDS = [["優勝", (r) => r === 1], ["2位", (r) => r === 2], ["ベスト4", (r) => r === 3 || r === 4], ["ベスト8", (r) => r >= 5 && r <= 8]];
export function medalRows(points) {
  const l = (points || []).filter((p) => p.rank != null && p.rank !== "" && Number(p.rank) >= 1);
  const count = (x) => BANDS.map(([, f]) => x.filter((p) => f(Number(p.rank))).length);
  const by = new Map();
  for (const p of l) { const d = (p.deck || "").trim() || "デッキ未記入"; by.set(d, [...(by.get(d) || []), p]); }
  const rows = [...by].map(([d, x]) => ({ d, c: count(x), n: x.length })).filter((r) => r.c.some(Boolean));
  rows.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.c[i] !== b.c[i]) return b.c[i] - a.c[i]; return b.n - a.n; });
  return { all: count(l), n: l.length, rows };
}
export function MedalSection({ points, styles, icon, open, onToggle, hintColor, colors }) {
  const m = React.useMemo(() => medalRows(points), [points]);
  if (!m.rows.length) return null;
  const cell = (v, k, head) => <span key={k} style={{ width: 48, textAlign: "right", flexShrink: 0, color: head || v ? "inherit" : colors.sub, fontWeight: !head && v ? 700 : 400 }}>{head ? v : v || "−"}</span>;
  return (
    <FoldSection styles={styles} icon={icon} title="大会の入賞" hint={BANDS.map(([l], i) => (m.all[i] ? `${l} ${m.all[i]}回` : "")).filter(Boolean).join("・")} hintColor={hintColor} open={open} onToggle={onToggle}>
      <div style={{ display: "flex", fontSize: 11, color: colors.sub, padding: "2px 0 6px" }}><span style={{ flex: 1 }}>使ったデッキ</span>{BANDS.map(([l]) => cell(l, l, true))}</div>
      {m.rows.map((r) => (
        <div key={r.d} style={{ display: "flex", fontSize: 13.5, padding: "8px 0", borderTop: `1px solid ${colors.line}` }}>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.d}</span>
          {r.c.map((v, i) => cell(v, i))}
        </div>
      ))}
    </FoldSection>
  );
}
