// 12-28：1つのページとして開く画面の共通の形。画面いっぱいに出し、うしろは見せない・動かさない。上に「戻る」と題名。
// 新しい機能の画面は、下から出る窓ではなく、これを使う（窓のままでよいのは、短い確認・小さな選択・対戦中に盤面を見ながら使う物だけ）
//   P：palette()、title・sub：題名、onBack：戻る、right：題名の右に置く物、under：題名の下にいつも出しておく物、foot：いちばん下にいつも出しておく物
//   maxW：中身の幅、busy：いまは戻れない、bodyRef・bodyId・bodyStyle：送る所、attrs：外側の印（data-… など）、back：戻るボタンの印、portal：重なりの低い所（下のタブより下）から開く時に、いちばん外へ出す
import React from "react";
import { createPortal } from "react-dom";
import { measureIn } from "./rotate.js";
import { useBack } from "./pageBack.js";

const S = (k, n, solo = "") => `calc(max(var(--sa-${k}, env(safe-area-inset-${k}, 0px))${solo ? `, var(${solo}, 0px)` : ""}) + ${n}px)`;
const L = S("left", 12, "--dmSL"), R = S("right", 12, "--dmSR");
// もともと画面いっぱいの画面（形はそのまま）に、端末の「戻る」だけを付ける。lv 0：タブの中の画面（いつもいちばん下）
export const OnBack = ({ f, lv = 1 }) => (useBack(f, true, lv), null);
export const PAGE_FONT = "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif";

export const BackBtn = ({ P, onClick, disabled, label = "戻る", ...a }) => (
  <button type="button" data-pageback="1" onClick={onClick} disabled={disabled} {...a} style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 1, minHeight: 44, padding: "0 12px 0 4px", marginLeft: -4, border: "none", background: "transparent", color: P.accent, fontSize: 15, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer", opacity: disabled ? 0.45 : 1 }}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    {label}
  </button>
);

export default function PageBox({ P, title, sub, onBack, right, under, foot, z = 120, maxW = 640, busy, bodyRef, bodyId, bodyStyle, attrs, back, portal = false, children }) {
  const go = () => !busy && onBack && onBack();
  useBack(go);
  const wide = { width: "100%", maxWidth: maxW, margin: "0 auto", boxSizing: "border-box" };
  const el = (
    <div data-page="1" role="dialog" aria-label={typeof title === "string" ? title : undefined} {...attrs} onClick={(e) => e.stopPropagation()} style={{ position: "fixed", inset: 0, zIndex: z, display: "flex", flexDirection: "column", boxSizing: "border-box", background: P.bg, color: P.text, fontFamily: PAGE_FONT, textAlign: "left" }}>
      <div style={{ flexShrink: 0, borderBottom: `1px solid ${P.line}`, padding: `${S("top", 4, "--dmST")} ${R} 4px ${L}` }}>
        <div style={{ ...wide, position: "relative", display: "flex", alignItems: "center", gap: 6, minHeight: 44 }}>
          <BackBtn P={P} onClick={go} disabled={busy} {...back} />
          <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
            <b style={{ fontSize: 16, overflowWrap: "anywhere" }}>{title}</b>
            {sub ? <div style={{ fontSize: 11, color: P.sub }}>{sub}</div> : null}
          </div>
          {right}
        </div>
      </div>
      {under && <div style={{ flexShrink: 0, padding: `0 ${R} 0 ${L}`, borderBottom: `1px solid ${P.line}` }}><div style={wide}>{under}</div></div>}
      <div ref={bodyRef} id={bodyId} data-pagebody="1" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", padding: `12px ${R} ${foot ? "12px" : S("bottom", 24, "--dmSB")} ${L}` }}>
        <div style={{ ...wide, ...bodyStyle }}>{children}</div>
      </div>
      {foot && <div style={{ flexShrink: 0, padding: `8px ${R} ${S("bottom", 10, "--dmSB")} ${L}`, borderTop: `1px solid ${P.line}`, background: P.card }}><div style={wide}>{foot}</div></div>}
    </div>
  );
  return portal ? createPortal(el, measureIn()) : el;
}
