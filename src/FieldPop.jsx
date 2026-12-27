// 12-25：場のカードを押した時の小さい窓。名前・種類・コスト・能力の文と、すぐ下に「コスト＋能力の名前」の大きいボタン。
// 盤面は隠さない（暗くしない）。使えるかどうかの判定と処理は SoloPlay の fieldActs がする。ここは見た目と置き場所だけ
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import KwText from "./KwText.jsx";
import { markBg } from "./markDefs.js";
import { popPlace } from "./popPlace.js";
import { vw, vh, rectIn, measureIn } from "./rotate.js";

// 画面の端の、カメラ・角の丸みをよける幅
export const safeNow = () => {
  const d = document.createElement("div"), v = (k, c) => `max(8px, var(--sa-${k}, env(safe-area-inset-${k}, 0px)), var(--dmS${c}, 0px))`;
  d.style.cssText = `position:fixed;visibility:hidden;padding:${v("top", "T")} ${v("right", "R")} ${v("bottom", "B")} ${v("left", "L")}`;
  measureIn().appendChild(d);
  const c = getComputedStyle(d), n = (x) => Math.max(8, parseFloat(x) || 0), r = { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) };
  d.remove();
  return r;
};

const small = { flex: 1, minWidth: 0, minHeight: 42, padding: "4px 6px", borderRadius: 9, border: "1px solid #55659a", background: "#1b2546", color: "#fff", fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", fontFamily: "inherit", cursor: "pointer", touchAction: "manipulation" };

// ほかのカードから受けている効果：何のカードから・何を・いつまで
export const RecvList = ({ list, onName, style }) => (
  <div data-recv={list.length} style={{ padding: "6px 9px 7px", borderRadius: 9, border: "1px solid #3f8f63", background: "#12301f", color: "#fff", fontSize: 12.5, lineHeight: 1.45, ...style }}>
    <b style={{ fontSize: 11, color: "#8fe3a8" }}>受けている効果</b>
    {list.map((x, i) => (
      <div key={i} style={{ marginTop: 3 }}>
        <button onClick={() => onName && onName(x.n)} style={{ padding: "1px 7px", marginRight: 6, borderRadius: 7, border: `1px solid ${x.o ? "#e08a7d" : "#6f9bff"}`, background: x.o ? "#4a1d18" : "#1b2f63", color: "#fff", fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>{x.o ? "相手の" : ""}《{x.n}》{x.k > 1 ? `×${x.k}` : ""}</button>
        <b>{x.t}</b>{x.u ? <span style={{ fontSize: 11, color: "#b9d8c6" }}>　{x.u}</span> : null}
      </div>
    ))}
  </div>
);

export default function FieldPop({ id, name, sub, cost, text, acts, plain, recv = [], onName, tall, onClose }) {
  const el = useRef(null), at = useRef(0), [pos, setPos] = useState(null);
  const place = () => {
    const c = document.querySelector(`[data-zone="battle"] .dmCard[data-cid="${id}"]`), r = c && rectIn(c.getBoundingClientRect());
    setPos(popPlace(r, vw(), vh(), tall, safeNow()));
  };
  useLayoutEffect(() => { at.current = Date.now(); place(); }, [id, tall]);
  useEffect(() => {
    // 窓の外を押したら閉じる（押した物はそのまま働く。同じカードを押した時は、カードの側で閉じる）
    const out = (e) => { const t = e.target; if (!(el.current && el.current.contains(t)) && !(t.closest && t.closest(`.dmCard[data-cid="${id}"]`))) onClose(); };
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("resize", place);
    return () => (window.removeEventListener("pointerdown", out, true), window.removeEventListener("resize", place));
  }, [id, tall]);
  // 開いた直後の続けた指の動きで、能力を使ってしまわないように、少しの間は受け付けない
  const go = (f) => () => { if (Date.now() - at.current >= 300) (onClose(), f()); };
  return (
    <div ref={el} data-fieldpop={id} role="dialog" aria-label={`${name}の能力`} style={{ position: "fixed", zIndex: 28, display: "flex", flexDirection: "column", gap: 6, boxSizing: "border-box", padding: 6, borderRadius: 14, border: "1.5px solid #6f86cf", background: "rgba(13,19,42,.97)", boxShadow: "0 6px 22px rgba(0,0,0,.5)", visibility: pos ? "visible" : "hidden", color: "#fff", ...(pos || {}) }}>
      <div style={{ display: "flex", flexDirection: "column", minHeight: 84, flex: "0 1 auto", borderRadius: 9, background: "#0f1838", overflow: "hidden" }}>
        <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "rgba(74,98,176,.35)" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: "block", fontSize: 14, lineHeight: 1.25 }}>{name}</b>
            <span style={{ fontSize: 11, color: "#b9c6ea" }}>{sub}</span>
          </div>
          {cost != null && <span aria-label={`コスト${cost}`} style={{ flexShrink: 0, minWidth: 28, height: 28, boxSizing: "border-box", padding: "0 5px", borderRadius: 14, background: "#fff", color: "#16203f", fontSize: 15, fontWeight: 900, lineHeight: "28px", textAlign: "center" }}>{cost}</span>}
        </div>
        <div data-poptext="1" style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "7px 10px 9px", fontSize: 12.5, lineHeight: 1.5 }}>{recv.length > 0 && <RecvList list={recv} onName={onName} style={{ marginBottom: 8 }} />}<KwText text={text || "能力はありません"} /></div>
      </div>
      {acts.length > 0 && (
        <div style={{ flexShrink: 0, maxHeight: "62%", overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: 6 }}>
          {acts.map((a) => (
            <button key={a.k} data-popact={a.k} disabled={!!a.ng} onClick={go(a.go)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 52, boxSizing: "border-box", padding: "5px 10px 5px 7px", borderRadius: 11, border: a.ng ? "1.5px solid #46558a" : "1.5px solid #ffe2a8", background: a.ng ? "#1b2240" : markBg("act"), color: a.ng ? "#a9b4d6" : "#fff", fontFamily: "inherit", textAlign: "left", cursor: a.ng ? "default" : "pointer", touchAction: "manipulation", boxShadow: a.ng ? "none" : "0 3px 12px rgba(0,0,0,.45)" }}>
              <span style={{ flexShrink: 0, minWidth: 38, height: 38, boxSizing: "border-box", padding: "0 5px", borderRadius: 19, background: a.ng ? "#2c3660" : "#a8260f", color: a.ng ? "#a9b4d6" : "#fff", fontSize: /^\d+$/.test(a.cost) ? 20 : 11, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap" }}>{a.cost}</span>
              <span style={{ minWidth: 0 }}>
                <b style={{ display: "block", fontSize: 15.5, lineHeight: 1.2 }}>{a.l}</b>
                <span style={{ display: "block", fontSize: 11, lineHeight: 1.3, marginTop: 1, fontWeight: a.ng ? 700 : 400, color: a.ng ? "#ffb4a6" : "#fff" }}>{a.ng || a.d}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {[plain.filter((b) => b.w), plain.filter((b) => !b.w)].map((r, i) => r.length > 0 && (
        <div key={i} style={{ flexShrink: 0, display: "flex", gap: 6 }}>
          {r.map((b) => <button key={b.k} data-popplain={b.k} onClick={go(b.go)} style={{ ...small, ...(pos && pos.width < 270 ? { flex: "1 1 auto", padding: "4px 2px", fontSize: 11.5 } : {}), ...(b.w ? { background: b.w, border: "1px solid #ffd3c9" } : {}) }}>{b.l}</button>)}
        </div>
      ))}
    </div>
  );
}
