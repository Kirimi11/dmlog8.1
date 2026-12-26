import React from "react";
// 案28：相手デッキ図鑑を、よく当たるデッキから並べ、そのデッキとの成績を出す
export function profileStats(matches) {
  const by = new Map();
  for (const m of matches || []) {
    const d = (m.opponentDeck || "").trim();
    if (!d) continue;
    const r = by.get(d) || { n: 0, w: 0, l: 0 };
    r.n++;
    if (m.result === "win") r.w++;
    else if (m.result === "lose") r.l++;
    by.set(d, r);
  }
  return by;
}
export const byMet = (stats) => (a, b) => ((stats.get((b.deckType || "").trim()) || {}).n || 0) - ((stats.get((a.deckType || "").trim()) || {}).n || 0);
export function MetNote({ stats, name, color, strong }) {
  const r = stats.get((name || "").trim());
  if (!r) return null;
  const t = r.w + r.l;
  return (
    <div style={{ fontSize: 12.5, color, marginTop: 3 }}>
      対戦 {r.n}回・{r.w}勝{r.l}敗{t ? <b style={{ color: strong }}>　勝率{Math.round((r.w / t) * 100)}%</b> : null}
    </div>
  );
}
