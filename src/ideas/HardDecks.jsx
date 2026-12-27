import React from "react";
import { FoldSection } from "../Fold.jsx";
// 案30：5戦以上して負け越している相手と、その相手に一番勝てている自分のデッキ
const rec = (l) => {
  const w = l.filter((m) => m.result === "win").length, n = l.filter((m) => m.result === "lose").length;
  return { w, l: n, t: w + n, r: w + n ? (w / (w + n)) * 100 : 0 };
};
export function hardDecks(matches) {
  const by = new Map();
  for (const m of matches || []) {
    const o = (m.opponentDeck || "").trim();
    if (o) by.set(o, [...(by.get(o) || []), m]);
  }
  return [...by]
    .map(([name, l]) => {
      const mine = new Map();
      for (const m of l) { const d = (m.myDeck || "").trim(); if (d) mine.set(d, [...(mine.get(d) || []), m]); }
      const best = [...mine].map(([d, x]) => ({ d, ...rec(x) })).filter((x) => x.t >= 2 && x.r >= 50).sort((a, b) => b.r - a.r || b.t - a.t)[0];
      return { name, ...rec(l), best };
    })
    .filter((x) => x.t >= 5 && x.r < 50)
    .sort((a, b) => b.l - b.w - (a.l - a.w) || a.r - b.r);
}
export function HardSection({ matches, practiceOf, onPractice, styles, icon, open, onToggle, hintColor, colors }) {
  const rows = React.useMemo(() => hardDecks(matches), [matches]);
  if (!rows.length) return null;
  return (
    <FoldSection styles={styles} icon={icon} title="負け越している相手" hint={rows.slice(0, 2).map((r) => `${r.name} ${Math.round(r.r)}%`).join("・")} hintColor={hintColor} open={open} onToggle={onToggle}>
      {rows.slice(0, 8).map((r) => (
        <div key={r.name} style={{ padding: "8px 0", borderTop: `1px solid ${colors.line}`, fontSize: 13.5 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <b style={{ flex: 1, minWidth: 0 }}>{r.name}</b>
            <span style={{ color: colors.sub }}>{r.w}勝{r.l}敗</span>
            <b style={{ width: 44, textAlign: "right", color: colors.bad }}>{Math.round(r.r)}%</b>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: colors.sub, marginTop: 2 }}>
            <span style={{ flex: 1, minWidth: 0 }}>{r.best ? `勝てているデッキ：${r.best.d}（${r.best.w}勝${r.best.l}敗）` : "勝ち越しているデッキは、まだありません"}</span>
            {/* 案40：相手のデッキのリストがある時だけ */}
            {(() => { const d = practiceOf && practiceOf(r.name); return d ? <button data-practice={d.id} onClick={() => onPractice(d)} style={{ ...styles.chip, minHeight: 36, whiteSpace: "nowrap" }}>CPUと練習</button> : null; })()}
          </div>
        </div>
      ))}
    </FoldSection>
  );
}
