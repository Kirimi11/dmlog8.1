import React from "react";
// 案9：書きかけの記録。外側を押して閉じても、次に開いた時に続きから書ける（この端末だけ・1つだけ）
const KEY = "dmlog_form_draft";
const filled = (d) => [d.opponent, d.opponentDeck, d.note].some((v) => (v || "").trim()) || (d.keyCards || []).length > 0 || (d.batchRounds || []).some((r) => (r.opponent || r.opponentDeck || "").trim());
export function keepDraft(d) {
  try {
    if (filled(d)) localStorage.setItem(KEY, JSON.stringify({ ...d, at: Date.now() }));
  } catch (e) {}
}
export function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    return d && Date.now() - d.at < 7 * 86400000 ? d : null;
  } catch (e) {
    return null;
  }
}
export const dropDraft = () => {
  try { localStorage.removeItem(KEY); } catch (e) {}
};
export function DraftBar({ onUse, styles, color }) {
  const [d, setD] = React.useState(readDraft);
  if (!d) return null;
  const what = d.batchMode ? `${d.tournament || "大会"}・${(d.batchRounds || []).length}戦` : [d.opponentDeck || d.opponent, d.myDeck && `自分 ${d.myDeck}`].filter(Boolean).join("・");
  const end = () => { dropDraft(); setD(null); };
  return (
    <div role="status" style={{ ...styles.backupCard, display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", marginBottom: 12, fontSize: 13 }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>書きかけがあります</b>
        <span style={{ display: "block", fontSize: 12, color, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{what}</span>
      </span>
      <button onClick={() => { onUse(d); end(); }} style={{ ...styles.backupBannerBtn, minHeight: 36 }}>続きから</button>
      <button onClick={end} style={{ ...styles.chip, minHeight: 36 }}>消す</button>
    </div>
  );
}
