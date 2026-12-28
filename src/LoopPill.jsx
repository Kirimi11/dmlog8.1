// 「このループを行う」の小さい帯（12-28）。いつもは見出し1行と「行う」だけ。見出しを押すと、残りの文（more）が開く。文と「行う」の働きは SoloPlay の loopDoRow
// mid：盤面のまん中の区切りに浮かべる（上の列のボタンと、場のカードをふさがない）。ない時は、置いた所の中で開く
import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
export default function LoopPill({ head, short = null /* mid の時の見出し（せまいので短く） */, more, P, onGo, mid = false, yoko = false, sideW = 104 }) {
  const [open, setOpen] = useState(false), el = useRef(null);
  useEffect(() => {
    if (!open || !mid) return;
    const f = (e) => { if (!(el.current && el.current.contains(e.target))) setOpen(false); }; // ほかの所を押したら、たたむ（押した物はそのまま働く）
    document.addEventListener("pointerdown", f, true);
    return () => document.removeEventListener("pointerdown", f, true);
  }, [open, mid]);
  const I = open ? ChevronUp : ChevronDown, h = mid ? 28 : 38;
  const btn = { position: "relative", height: h, border: "none", fontFamily: "inherit", cursor: "pointer", fontWeight: 700 };
  const big = <span aria-hidden="true" style={{ position: "absolute", inset: mid ? "-8px 0" : "-3px 0" }} />; // 押せる所は見た目より広く
  return (
    <div ref={el} data-loopdo={mid ? "mid" : "1"} style={{ pointerEvents: "auto", fontSize: 12, ...(mid ? { position: "absolute", zIndex: 6, left: "50%", top: "50%", transform: "translate(-50%, -50%)", maxWidth: `min(440px, calc(100% - ${sideW * 2}px))` } : { marginBottom: 6 }) }}>
      <div style={{ display: "flex", alignItems: "center", borderRadius: h / 2, background: P.card, color: P.text, border: `2px solid ${P.accent}`, boxSizing: "border-box", height: h, ...(mid ? { boxShadow: "0 2px 8px rgba(0,0,0,.4)" } : {}) }}>
        <button data-loopmore={open ? "1" : "0"} aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btn, flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 4, padding: "0 6px 0 10px", background: "none", color: "inherit", fontSize: 12 }}>
          {big}
          <span aria-hidden="true" style={{ color: P.accent }}>↻</span>
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(mid && short) || head}</span>
          <I size={14} style={{ flexShrink: 0, color: P.sub }} />
        </button>
        <button data-loopgo="1" onClick={onGo} style={{ ...btn, height: h - 4, flexShrink: 0, minWidth: 52, padding: "0 12px", borderRadius: h / 2, background: P.accent, color: "#fff", fontSize: 12.5 }}>{big}行う</button>
      </div>
      {open && <div data-loopfull="1" style={{ boxSizing: "border-box", padding: "8px 12px", marginTop: 4, borderRadius: 10, background: P.card, color: P.text, border: `1px solid ${P.accent}`, lineHeight: 1.55, overflowY: "auto", overscrollBehavior: "contain", ...(mid ? { position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: "calc(100% + 4px)", width: yoko ? "min(520px, 60vw)" : "min(400px, 88vw)", maxHeight: yoko ? 112 : 220, boxShadow: "0 6px 18px rgba(0,0,0,.4)" } : {}) }}>
        <b style={{ display: "block", fontSize: 13 }}>{head}</b>
        {more}
      </div>}
    </div>
  );
}
