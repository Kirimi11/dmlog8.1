// ループを行うと何が得られるか（12-28）：見出しの短い1行（LoopHead）と、開いた時の中身（LoopBody）。文と数は loopShow.js、置き場所は SoloPlay.jsx
import React, { useState } from "react";
import { sumText } from "./loopShow.js";

export const LoopHead = ({ S, size = 14 }) => (S ? <b data-loophead={S.kind} style={{ display: "block", fontSize: size, lineHeight: 1.35 }}>{S.head}</b> : null);
// 前 → 後の数
export const LoopRows = ({ S, P }) => (S && S.rows.length ? (
  <div data-looprows={S.rows.length} style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 12.5, lineHeight: 1.5 }}>
    {S.rows.map((r) => <span key={r.l} style={{ whiteSpace: "nowrap" }}><span style={{ color: P.sub }}>{r.l} </span>{r.from} → <b style={{ color: P.accent }}>{r.to}</b></span>)}
  </div>
) : null);
// n：選んでいる回数（なければ1周分）。L：手順（小さく。押すと全部）
export function LoopBody({ S, L, n, P }) {
  const [open, setOpen] = useState(false);
  if (!S) return null;
  const lab = L.labels || [], per = S.kind === "end" && S.per.length < 1 ? [] : S.per, sum = sumText(S, n);
  return (
    <div data-loopbody="1" style={{ margin: "4px 0 8px", lineHeight: 1.5 }}>
      <LoopRows S={S} P={P} />
      {per.map((p) => <div key={p.l} data-loopper="1" style={{ fontSize: 12.5 }}><span style={{ color: P.sub }}>1周ごとに </span>{p.l} <b style={{ color: P.accent }}>＋{p.n}</b></div>)}
      {per.length > 0 && <div data-loopsum={n || 5} style={{ fontSize: 12.5 }}>{n ? <><b>{n}周で</b> {sum.map((t) => t.replace(/^.* (＋\d.*)$/, "$1")).join("・")}</> : <span style={{ color: P.sub }}>5周なら {sumText(S, 5).map((t) => t.replace(/^.* (＋\d.*)$/, "$1")).join("・")}</span>}</div>}
      {S.note && <div style={{ fontSize: 11.5, color: P.sub }}>{S.note}</div>}
      {lab.length > 0 && <button data-loopsteps={open ? "1" : "0"} onClick={() => setOpen(!open)} style={{ display: "block", width: "100%", textAlign: "left", border: 0, background: "none", padding: "4px 0", color: P.sub, fontSize: 11, lineHeight: 1.4, fontFamily: "inherit", cursor: "pointer", ...(open ? { maxHeight: 84, overflowY: "auto" } : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }}>{open ? "▾" : "▸"} 1周の手順：{lab.join(" → ")}</button>}
    </div>
  );
}
