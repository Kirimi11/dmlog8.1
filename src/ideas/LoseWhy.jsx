import React from "react";
import { FoldSection } from "../Fold.jsx";
// 案8：負けた理由をひと押しで残す。保存データの形は変えず、メモに「#手札事故」のように書く
export const WHYS = ["手札事故", "色事故", "プレイミス", "相性", "トリガー", "相手が上振れ"];
const has = (note, w) => new RegExp(`#${w}(?![^\\s#])`).test(note || "");
export function toggleWhy(note, w) {
  const t = String(note || "");
  if (has(t, w)) return t.replace(new RegExp(`\\s*#${w}(?![^\\s#])`), "").trim();
  return `${t.trim()} #${w}`.trim();
}
export function WhyChips({ note, setNote, styles }) {
  return (
    <>
      <label style={styles.fieldLabel}>負けた理由（任意・分析で回数が出ます）</label>
      <div style={styles.chipRow}>
        {WHYS.map((w) => (
          <button key={w} aria-pressed={has(note, w)} onClick={() => setNote(toggleWhy(note, w))} style={{ ...styles.chip, minHeight: 32, ...(has(note, w) ? styles.chipActive : {}) }}>
            {w}
          </button>
        ))}
      </div>
    </>
  );
}
export function whyCount(matches) {
  const lose = (matches || []).filter((m) => m.result === "lose");
  const rows = WHYS.map((w) => ({ w, n: lose.filter((m) => has(m.note, w)).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  return { rows, marked: lose.filter((m) => WHYS.some((w) => has(m.note, w))).length };
}
export function WhySection({ matches, styles, icon, open, onToggle, hintColor, bar }) {
  const { rows, marked } = whyCount(matches);
  if (!rows.length) return null;
  return (
    <FoldSection styles={styles} icon={icon} title="負けた理由" hint={`${rows[0].w} ${rows[0].n}回（書いた負け ${marked}戦）`} hintColor={hintColor} open={open} onToggle={onToggle}>
      {rows.map((r) => (
        <div key={r.w} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", fontSize: 13 }}>
          <span style={{ width: 92, flexShrink: 0 }}>{r.w}</span>
          <span style={{ flex: 1, height: 10, borderRadius: 5, background: "rgba(128,140,170,.22)" }}>
            <span style={{ display: "block", height: "100%", borderRadius: 5, width: `${(r.n / rows[0].n) * 100}%`, background: bar }} />
          </span>
          <b style={{ width: 76, textAlign: "right" }}>{r.n}回・{Math.round((r.n / marked) * 100)}%</b>
        </div>
      ))}
    </FoldSection>
  );
}
