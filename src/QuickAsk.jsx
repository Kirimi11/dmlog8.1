// 12-26：同じ効果が何体分も続く時の見せ方。どのカードの分か（TgtStrip）と、1回押すだけで決まる「使う／使わない」の窓（QuickAsk）
import React from "react";
import { CardImage } from "./cards.jsx";

// items：[{ k, no, st: "now"|"wait"|"done", c, n, img, back, opp, go }]（1体だけなら1つ）、say：「が破壊された」など、by：効果を持つカードの名前
export function TgtStrip({ items, say, sub, small, style }) {
  const now = items.find((x) => x.st === "now") || items[0], N = items.length, w = small ? 24 : 30;
  if (!now) return null;
  const at = items.indexOf(now), MAX = small ? 6 : 7, from = Math.max(0, Math.min(at - (MAX >> 1), N - MAX)), L = items.slice(from, from + MAX);
  const pic = (x) => {
    const on = x === now, ww = on ? w + 8 : w;
    return (
      <button key={x.k} data-tgt={x.st} data-tgtno={x.no} aria-label={`${x.no}体目：${x.n}${on ? "（いまの分）" : x.st === "done" ? "（決めた）" : ""}`} disabled={!x.go} onClick={x.go || undefined}
        style={{ position: "relative", flexShrink: 0, padding: 0, border: 0, background: "none", borderRadius: 4, lineHeight: 0, pointerEvents: x.go ? "auto" : "none", cursor: x.go ? "pointer" : "default", opacity: x.st === "done" ? 0.35 : 1, filter: x.st === "done" ? "grayscale(.8)" : "none", boxShadow: on ? "0 0 0 2px #ffd34d, 0 0 12px rgba(255,211,77,.7)" : "0 0 0 1px #5d6da3" }}>
        {x.back || !x.c ? <span style={{ display: "block", width: ww, height: Math.round(ww * 1.4), borderRadius: 4, boxSizing: "border-box", background: x.back ? "linear-gradient(135deg,#2a3f7a,#14204a)" : "#26315a", border: "1px solid #c9a64a" }} /> : <CardImage card={x.c} name={x.n} img={x.img} width={ww} />}
        {N > 1 && <b style={{ position: "absolute", left: -5, top: -6, minWidth: 16, height: 16, boxSizing: "border-box", padding: "0 3px", borderRadius: 8, background: on ? "#ffd34d" : x.st === "done" ? "#3d4a78" : "#1b2748", border: "1px solid rgba(255,255,255,.7)", color: on ? "#10182f" : "#fff", fontSize: 10, lineHeight: "14px", textAlign: "center" }}>{x.st === "done" ? "✓" : x.no}</b>}
      </button>
    );
  };
  return (
    <span data-tgtstrip={N} data-pk="std" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: small ? "5px 10px" : "6px 12px", pointerEvents: "none", ...style }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 2px 2px 6px" }}>{from > 0 && <i style={{ color: "#9fb0dc" }}>…</i>}{L.map(pic)}{from + MAX < N && <i style={{ color: "#9fb0dc" }}>…</i>}</span>
      <span style={{ minWidth: 0, textAlign: "left", lineHeight: 1.3 }}>
        <b data-tgtname="1" style={{ display: "block", fontSize: small ? 13 : 14.5, color: "#fff" }}>{now.opp ? "相手の" : ""}《{now.n}》<span style={{ color: "#ffd34d" }}>{say}</span></b>
        <span style={{ fontSize: 11.5, fontWeight: 400, color: "#b9c6ea" }}>{[N > 1 ? `${N}体中の${now.no}体目` : "", sub || ""].filter(Boolean).join("　")}</span>
      </span>
    </span>
  );
}

// 1回押すだけで決まる窓：盤面が見えるように下に出す。「使わない」はいつも同じ場所・同じ大きさ
// uses：[{ k, text, card, go }]、no：{ l, go }
export function QuickAsk({ strip, src, pic, uses, no, note, left, right, extra, tall, style, pad }) {
  const noBtn = <button data-quickno="1" onClick={no.go} style={{ flexShrink: 0, boxSizing: "border-box", ...(tall ? { width: "100%", height: 58 } : { width: 168, minHeight: 64 }), borderRadius: 12, border: "1.5px solid #8d9bc4", background: "#1b2748", color: "#fff", fontSize: 17, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", touchAction: "manipulation" }}>{no.l}</button>;
  return (
    <>
      <div data-quickback="1" style={{ position: "fixed", inset: 0, zIndex: 29, background: "rgba(6,9,20,.3)" }} />
      <div data-quickask="1" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, maxHeight: tall ? "62%" : "74%", display: "flex", flexDirection: "column", gap: tall ? 8 : 5, boxSizing: "border-box", padding: pad, borderTop: "2px solid #ffd34d", background: "rgba(8,12,26,.985)", boxShadow: "0 -10px 30px rgba(0,0,0,.55)", color: "#fff", ...style }}>
        <div style={{ flexShrink: 0, display: "flex", alignItems: "center", flexWrap: tall ? "wrap" : "nowrap", gap: 6 }}>
          <div style={{ display: "flex", gap: 6 }}>{left}</div>
          <div style={{ flex: tall ? "1 0 100%" : 1, order: tall ? 3 : 0, minWidth: 0 }}>{strip}</div>
          <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>{right}</div>
        </div>
        {extra}
        {note && <div style={{ flexShrink: 0, fontSize: 12, lineHeight: 1.4, color: "#b9c6ea", textAlign: "center" }}>{note}</div>}
        <div style={{ minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", gap: 8, alignItems: tall ? "stretch" : "center" }}>
          <div data-quickuses={uses.length} style={{ flex: "1 1 auto", minWidth: 0, minHeight: 0, maxHeight: tall ? undefined : 132, overflowY: "auto", overscrollBehavior: "contain", display: "grid", gridTemplateColumns: `repeat(${tall || uses.length < 2 ? 1 : 2}, minmax(0, 1fr))`, gap: 7 }}>
            {uses.map((x) => (
              <div key={x.k} role="button" tabIndex={0} data-opt={x.k} onClick={x.go} style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 56, boxSizing: "border-box", padding: "5px 11px 5px 8px", borderRadius: 11, border: "1.5px solid #6f93e6", background: "linear-gradient(180deg,#2b4fa8,#1a3176)", cursor: "pointer", touchAction: "pan-y" }}>
                {x.card && x.card.c ? <CardImage card={x.card.c} name={x.card.n} img={x.card.art} width={30} /> : pic}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#c8d7ff", lineHeight: 1.2 }}>{x.head || src}</span>
                  <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, lineHeight: 1.35 }}>{x.text}</span>
                  {x.sub && <span style={{ display: "block", fontSize: 10.5, color: "#c8d7ff", lineHeight: 1.3 }}>{x.sub}</span>}
                </span>
              </div>
            ))}
          </div>
          {noBtn}
        </div>
      </div>
    </>
  );
}
