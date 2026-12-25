// 12-25：墓地・マナなどを見る窓（画面いっぱい）。左（縦は上）の札でゾーンを、上のボタンで自分・相手を切り替える。
// カードを押すと、まず大きく見えて文が読める。動かす時は「まとめて動かす」から（前からある一覧が開く）。中身は zoneView.js が決める
import { vw } from "./rotate.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import KwText from "./KwText.jsx";
import { CardImage } from "./cards.jsx";

const fit = (n, W, H, max) => { for (let w = max; w > 62; w -= 4) if (Math.ceil(n / Math.max(1, Math.floor((W + 10) / (w + 10)))) * (Math.round(w * 1.4) + 12) <= H) return w; return 62; };
const btn = { minHeight: 42, padding: "4px 12px", borderRadius: 9, border: "1px solid #6d7ba6", background: "rgba(18,24,44,.96)", color: "#fff", fontSize: 13, fontWeight: 800, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer", touchAction: "manipulation" };

export default function ZoneView({ side, zone, tabs, items, hasOpp, tall, back, info, note, onSide, onZone, onItem, sel, onSel, onZoom, onClose, onMove, extra, deco, style }) {
  const el = useRef(null), [sz, setSz] = useState([600, 280]);
  useLayoutEffect(() => { const e = el.current; if (e && (Math.abs(e.clientWidth - sz[0]) > 1 || Math.abs(e.clientHeight - sz[1]) > 1)) setSz([e.clientWidth, e.clientHeight]); });
  const T = tabs.find((t) => t.k === zone) || tabs[0], x = items.find((y) => y.k === sel);
  const w = fit(items.length + Math.ceil(items.filter((y) => y.tap).length * 0.45), sz[0] - 24, sz[1] - 20, tall ? 104 : 112), h = Math.round(w * 1.4);
  const inf = x && x.c ? info(x.c) : null, W = vw(), pw = tall ? Math.min(128, Math.round(W * 0.3)) : W > 800 ? 132 : 86;
  return (
    <div data-zoneview={`${side}:${zone}`} role="dialog" aria-label={`${side === "me" ? "自分" : "相手"}の${T.l}`} style={{ position: "fixed", inset: 0, zIndex: 57, display: "flex", flexDirection: "column", gap: 7, boxSizing: "border-box", background: "rgba(6,9,20,.98)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "0 6px" }}>
        {hasOpp && [["me", "自分", "#2f5fc4", "#8fb1ff"], ["opp", "相手", "#a8352c", "#ff9d8c"]].map(([k, l, bg, bd]) => <button key={k} data-zvside={k} aria-pressed={side === k} onClick={() => onSide(k)} style={{ ...btn, border: `1.5px solid ${side === k ? "#fff" : bd}`, background: side === k ? bg : "transparent" }}>{l}</button>)}
        <b style={{ minWidth: 0, padding: "7px 12px", borderRadius: 9, background: T.col, fontSize: tall ? 14 : 16, whiteSpace: "nowrap" }}>{T.l}{tall && hasOpp ? "" : `　${items.length}枚`}</b>
        {!tall && note && W > 700 && <span style={{ fontSize: 12, color: "#cfd8f5" }}>{note}</span>}
        <span style={{ flex: 1 }} />
        {onMove && <button data-zvmove="1" onClick={onMove} style={{ ...btn, ...(tall ? { padding: "4px 8px", fontSize: 12 } : {}) }}>まとめて動かす</button>}
        <button data-zvclose="1" onClick={onClose} style={{ ...btn, ...(tall ? { padding: "4px 10px" } : { padding: "4px 18px" }) }}>閉じる</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", gap: 7, padding: "0 6px" }}>
        <div style={{ flexShrink: 0, ...(tall ? { display: "grid", gridTemplateColumns: `repeat(${tabs.length === 5 ? 5 : tabs.length > 6 ? 4 : 3}, 1fr)`, gap: 5 } : { display: "flex", flexDirection: "column", gap: 5, width: 104, overflowY: "auto" }) }}>
          {tabs.map((t) => <button key={t.k} data-zvtab={t.k} aria-pressed={t.k === T.k} onClick={() => onZone(t.k)} style={{ ...btn, padding: "3px 4px", fontSize: tall ? 12 : 13, ...(tall ? {} : { flex: "1 0 42px" }), border: `1.5px solid ${t.k === T.k ? "#fff" : t.col}`, background: t.k === T.k ? t.col : "rgba(18,24,44,.96)" }}>{t.l} <span style={{ fontVariantNumeric: "tabular-nums", opacity: t.n ? 1 : 0.5 }}>{t.n}</span></button>)}
        </div>
        <div ref={el} data-zvscroll="1" style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box", padding: 12, borderRadius: 12, border: `2px solid ${T.col}`, background: `linear-gradient(${T.col}3a, ${T.col}3a), #0a0f22` }}>
          {tall && note && <div style={{ fontSize: 12, color: "#dfe6fb", marginBottom: 8 }}>{note}</div>}
          {!items.length && <div style={{ textAlign: "center", color: "#cfd8f5", fontSize: 13, padding: 24 }}>カードはありません</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            {items.map((y) => (
              <button key={y.k} data-zvcard={y.k} data-tapped={y.tap ? 1 : undefined} aria-label={y.n || "裏向きのカード"} onClick={() => onItem(y)} style={{ position: "relative", width: y.tap ? h : w, height: y.tap ? w : h, flexShrink: 0, padding: 0, border: "none", background: "transparent", borderRadius: 5, cursor: "pointer", touchAction: "pan-y", fontFamily: "inherit" }}>
                <span style={{ position: "absolute", left: "50%", top: "50%", width: w, height: h, transform: `translate(-50%,-50%) rotate(${y.tap ? 90 : 0}deg)`, borderRadius: 5, outline: y.k === sel ? "3px solid #ffd34d" : "none", outlineOffset: 2, filter: y.tap ? "brightness(.72)" : "none" }}>{y.c ? <CardImage card={y.c} name={y.n} img={y.img} width={w} /> : back(w)}</span>
                {y.under > 0 && <b style={{ position: "absolute", left: 3, top: 3, padding: "0 5px", borderRadius: 7, background: "rgba(8,11,22,.9)", border: "1px solid #9fb0dc", color: "#fff", fontSize: 10.5 }}>下{y.under}</b>}
                {deco && deco(y)}
              </button>
            ))}
          </div>
        </div>
        {x && (
          <div data-zvinfo={x.n || ""} style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: 7, boxSizing: "border-box", padding: 9, borderRadius: 12, border: "1.5px solid #6f86cf", background: "#0f1838", ...(tall ? { maxHeight: "52%" } : { width: "40%" }) }}>
            <div style={{ flex: "0 1 auto", minHeight: 0, display: "flex", gap: 10 }}>
              <span onClick={x.c ? () => onZoom({ c: x.c, n: x.n, img: x.img }) : undefined} style={{ flexShrink: 0, cursor: "pointer" }}>{x.c ? <CardImage card={x.c} name={x.n} img={x.img} width={pw} /> : back(pw)}</span>
              <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", fontSize: 13, lineHeight: 1.5 }}>
                <button aria-label="カードを閉じる" data-zvback="1" onClick={() => onSel(null)} style={{ ...btn, float: "right", width: 42, padding: 0, margin: "0 0 4px 6px" }}>×</button>
                <b style={{ display: "block", fontSize: 15, lineHeight: 1.3 }}>{x.n || "裏向きのカード"}</b>
                {inf ? <><div style={{ fontSize: 11.5, color: "#b9c6ea", margin: "2px 0 4px" }}>{inf.sub}</div><KwText text={inf.text} /></> : <div style={{ color: "#b9c6ea" }}>中身は見られません</div>}
              </div>
            </div>
            {extra && <div style={{ flexShrink: 0, maxHeight: "50%", overflowY: "auto" }}>{extra(x)}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
