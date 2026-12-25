// マーク解説（2026-12-24）：対戦画面の印の見た目と意味。中身は markDefs.js。画面の上に重ねるだけで、対戦・選びかけの状態には触らない
import React from "react";
import { MARKS } from "./markDefs.js";
import { chip } from "./BattleMarks.jsx";

export const openMarkGuide = () => window.dispatchEvent(new Event("dm-markguide")); // 選ぶ画面など、離れた所のボタンから開く
const pill = (m, text, r = 8) => <span style={{ padding: "0 6px", borderRadius: r, border: "1.5px solid #fff", background: m.bg, color: "#fff", fontSize: 10, fontWeight: 800, lineHeight: "16px", whiteSpace: "nowrap", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }}>{text}</span>;
const box = (style, kid) => <span style={{ position: "relative", display: "inline-block", width: 21, height: 29, borderRadius: 3, background: "linear-gradient(160deg,#8d97ab,#5d667b)", ...style }}>{kid}</span>;
// 実際の印と同じ見た目の見本
export function MarkSample({ k }) {
  const m = { k, ...MARKS[k] };
  if (m.how === "btn") return <span style={{ width: 24, height: 24, boxSizing: "border-box", borderRadius: 12, border: "2px solid #fff", background: m.bg, color: "#fff", fontSize: 12, lineHeight: "20px", textAlign: "center", boxShadow: "0 1px 3px rgba(0,0,0,.35)" }}>{m.s}</span>;
  if (m.how === "ring") return box({ boxShadow: `0 0 0 2px ${m.bg}, 0 0 9px 3px ${m.bg}` });
  if (m.how === "line") return box({ outline: `2.5px solid ${m.bg}`, outlineOffset: 1 });
  if (m.how === "num") return box({ outline: `3px solid ${m.bg}`, outlineOffset: -1 }, <span style={{ position: "absolute", right: 1, top: 1, width: 15, height: 15, borderRadius: 8, background: m.bg, color: "#fff", fontSize: 10, fontWeight: 700, lineHeight: "15px", textAlign: "center" }}>{m.s}</span>);
  if (m.how === "sh") return box({ background: "linear-gradient(135deg,#2a3f7a,#14204a)", outline: `2px solid ${m.bg}`, outlineOffset: 1 }, <span style={{ position: "absolute", left: "50%", bottom: 2, transform: "translateX(-50%)", padding: "0 3px", borderRadius: 6, background: m.bg, color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "12px" }}>{m.s}</span>);
  if (m.how === "pill") return pill(m, m.s);
  return <>{chip(m, 0)}{m.w && pill(m, m.w)}</>;
}
export default function MarkGuide({ P, now = [], onClose }) {
  const keys = Object.keys(MARKS), used = keys.filter((k) => now.includes(k));
  const row = (k) => (
    <div key={k} data-markrow={k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: `1px solid ${P.line}`, minWidth: 0 }}>
      <span style={{ width: 92, flexShrink: 0, display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}><MarkSample k={k} /></span>
      <span style={{ fontSize: 12, lineHeight: 1.45, color: P.sub, minWidth: 0 }}><b style={{ color: P.text }}>{MARKS[k].l}</b><br />{MARKS[k].t}</span>
    </div>
  );
  const sec = (title, ks) => ks.length > 0 && (
    <div key={title} style={{ marginTop: 10 }}>
      <b style={{ fontSize: 13, color: P.accent }}>{title}</b>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 290px), 1fr))", columnGap: 18 }}>{ks.map(row)}</div>
    </div>
  );
  return (
    <div data-markguide="1" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: "max(10px, var(--sa-top, env(safe-area-inset-top, 0px))) max(10px, var(--sa-right, env(safe-area-inset-right, 0px)), var(--dmSR, 0px)) max(10px, var(--sa-bottom, env(safe-area-inset-bottom, 0px)), var(--dmSB, 0px)) max(10px, var(--sa-left, env(safe-area-inset-left, 0px)), var(--dmSL, 0px))", boxSizing: "border-box" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 940, maxHeight: "100%", overflowY: "auto", overscrollBehavior: "contain", background: P.bg, color: P.text, borderRadius: 14, border: `1px solid ${P.line}`, padding: "0 14px 14px", boxSizing: "border-box" }}>
        <div style={{ position: "sticky", top: 0, zIndex: 1, display: "flex", alignItems: "center", gap: 8, padding: "10px 0 8px", background: P.bg, borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>マーク解説</b>
          <button data-markclose="1" onClick={onClose} style={{ padding: "7px 14px", minHeight: 36, borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>閉じる</button>
        </div>
        {sec("いま場に出ている印", used)}
        {[...new Set(keys.map((k) => MARKS[k].g))].map((g) => sec(g, keys.filter((k) => MARKS[k].g === g && !used.includes(k))))}
      </div>
    </div>
  );
}
