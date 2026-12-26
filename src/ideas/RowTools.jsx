import React from "react";
// 案15：デッキ別の一覧の、検索・並べ替え・「3戦以上だけ」
const norm = (t) => String(t || "").normalize("NFKC").toLowerCase().replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
export const rowTool0 = { q: "", by: "n", min: false };
export function toolRows(rows, t) {
  const q = norm(t.q.trim());
  const l = rows.filter((r) => (!q || norm(r.name).includes(q)) && (!t.min || r.total >= 3));
  if (t.by === "hi") l.sort((a, b) => b.rate - a.rate || b.total - a.total);
  if (t.by === "lo") l.sort((a, b) => a.rate - b.rate || b.total - a.total);
  return l;
}
export function RowTools({ t, setT, styles }) {
  const chip = (on, label, f) => (
    <button key={label} aria-pressed={on} onClick={f} style={{ ...styles.chip, ...(on ? styles.chipActive : {}), minHeight: 34 }}>{label}</button>
  );
  return (
    <div style={{ marginBottom: 10 }}>
      <input value={t.q} onChange={(e) => setT({ ...t, q: e.target.value })} placeholder="デッキ名で検索" style={styles.searchInput} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {[["n", "戦った数"], ["hi", "勝率が高い"], ["lo", "勝率が低い"]].map(([k, l]) => chip(t.by === k, l, () => setT({ ...t, by: k, min: k === "n" ? t.min : true })))}
        {chip(t.min, "3戦以上だけ", () => setT({ ...t, min: !t.min }))}
      </div>
    </div>
  );
}
