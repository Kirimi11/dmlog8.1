import React from "react";
// 案14：自分のデッキごとの、先手と後手の勝率と差
const rate = (l) => {
  const w = l.filter((m) => m.result === "win").length, n = w + l.filter((m) => m.result === "lose").length;
  return { n, r: n ? (w / n) * 100 : null };
};
export function TurnByDeck({ matches, colors }) {
  const by = new Map();
  for (const m of matches || []) {
    const d = (m.myDeck || "").trim();
    if (!d || !m.turnOrder) continue;
    if (!by.has(d)) by.set(d, []);
    by.get(d).push(m);
  }
  const rows = [...by]
    .map(([d, l]) => ({ d, f: rate(l.filter((m) => m.turnOrder === "first")), s: rate(l.filter((m) => m.turnOrder === "second")) }))
    .filter((r) => r.f.n >= 3 && r.s.n >= 3)
    .sort((a, b) => b.f.n + b.s.n - a.f.n - a.s.n);
  if (!rows.length) return null;
  const cell = (x) => (
    <span style={{ width: 62, textAlign: "right", flexShrink: 0 }}>
      <b>{Math.round(x.r)}%</b>
      <span style={{ display: "block", fontSize: 10.5, color: colors.sub }}>{x.n}戦</span>
    </span>
  );
  const line = { display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderTop: `1px solid ${colors.line}`, fontSize: 13.5 };
  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ fontSize: 12.5, color: colors.sub, margin: "0 2px 6px" }}>自分のデッキごと（先手と後手が3戦以上ある物）。差が大きいほど、先手を取りたいデッキです。</div>
      <div style={{ border: `1px solid ${colors.line}`, borderRadius: 4, background: colors.bg }}>
        <div style={{ ...line, borderTop: "none", fontSize: 11.5, color: colors.sub }}>
          <span style={{ flex: 1 }}>デッキ</span>
          <span style={{ width: 62, textAlign: "right" }}>先手</span>
          <span style={{ width: 62, textAlign: "right" }}>後手</span>
          <span style={{ width: 48, textAlign: "right" }}>差</span>
        </div>
        {rows.map((r) => {
          const g = Math.round(r.f.r) - Math.round(r.s.r);
          return (
            <div key={r.d} style={line}>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.d}</span>
              {cell(r.f)}
              {cell(r.s)}
              <b style={{ width: 48, textAlign: "right", flexShrink: 0, color: Math.abs(g) >= 15 ? colors.strong : colors.sub }}>{g > 0 ? "+" : ""}{g}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}
