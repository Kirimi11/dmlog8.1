// 12-26：はい・いいえを聞く、アプリの中の窓（window.confirm のかわり）。端末の窓は、切り替えた横画面でも縦の向きで出てしまうため
// askBox("聞くこと", { ok, no, title, card: { c, n, art }, danger }) → Promise<true|false>。画面と同じ向き（#root の中）に、いちばん上へ出す
import React, { useEffect, useRef } from "react";
import { useBack } from "./pageBack.js";
import { createRoot } from "react-dom/client";
import { CardImage } from "./cards.jsx";
import { measureIn, vw, vh } from "./rotate.js";

function Box({ q, ok, no, title, card, danger, opts, end }) {
  useEffect(() => {
    const f = (e) => { if (opts) return; if (e.key === "Escape") end(false); else if (e.key === "Enter") { e.preventDefault(); end(true); } };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useBack(() => !opts && end(false), true, 9); // 端末の「戻る」は「やめる」と同じ
  const until = useRef(Date.now() - tapAt < 1200 ? Date.now() + 450 : 0);
  const guard = (e) => { if (!e.nativeEvent.isTrusted) return; const t = Date.now(); if (t < until.current) { until.current = t + 450; e.stopPropagation(); e.preventDefault(); } else if (e.target.closest("button")) askTap(); };
  const bt = (main) => ({ flex: 1, minWidth: 0, minHeight: 50, padding: "8px 12px", borderRadius: 11, border: main ? "none" : "1px solid #6d7ba6", background: main ? (danger ? "linear-gradient(180deg,#d6564a,#a5322a)" : "linear-gradient(180deg,#3d62c4,#274492)") : "#1b2546", color: "#fff", fontSize: 16, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" });
  const [head, ...rest] = String(q).split("\n"), low = vh() < 500;
  return (
    <div data-askbox="1" onClickCapture={guard} onClick={() => !card && !opts && end(false)} style={{ position: "fixed", inset: 0, zIndex: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box", background: "rgba(4,6,14,.72)", fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', sans-serif" }}>
      <div role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{ width: Math.min(card && low ? 540 : 400, vw() - 32), boxSizing: "border-box", padding: 18, borderRadius: 16, border: "2px solid #4d62a8", background: "#0f1838", color: "#fff", boxShadow: "0 16px 40px rgba(0,0,0,.6)" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          {card && card.c && <span style={{ flexShrink: 0 }}><CardImage card={card.c} name={card.n} img={card.art} width={low ? 96 : 84} /></span>}
          <div style={{ flex: 1, minWidth: 0 }}>
            {title && <div style={{ fontSize: 12.5, fontWeight: 700, color: "#b9c6ea", marginBottom: 4 }}>{title}</div>}
            <b data-askq="1" style={{ display: "block", fontSize: 17, lineHeight: 1.5 }}>{head}</b>
            {rest.length > 0 && <div style={{ marginTop: 6, fontSize: 13.5, lineHeight: 1.55, color: "#d3dcf5", whiteSpace: "pre-wrap" }}>{rest.join("\n")}</div>}
          </div>
        </div>
        {opts ? ( // 12-27：いくつかの中から1つ選ぶ（番号で返す）。必ず1つ選ぶので、閉じるボタンはない
          <div data-askopts="1" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14, maxHeight: Math.max(140, vh() - (low ? 190 : 330)), overflowY: "auto" }}>
            {opts.map((x, i) => (
              <button key={i} data-ask={`o${i}`} onClick={() => end(i)} style={{ ...bt(!x.no), flex: "none", minHeight: 50, display: "flex", alignItems: "center", gap: 10, textAlign: "left", fontSize: 15 }}>
                {x.c && <span style={{ flexShrink: 0, pointerEvents: "none" }}><CardImage card={x.c} name={x.n} img={x.art} width={40} /></span>}
                <span style={{ flex: 1, minWidth: 0 }}>{x.t}</span>
              </button>
            ))}
          </div>
        ) : (
        <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
          <button data-ask="no" onClick={() => end(false)} style={bt(false)}>{no || "やめる"}</button>
          <button data-ask="ok" onClick={() => end(true)} style={bt(true)}>{ok || "はい"}</button>
        </div>
        )}
      </div>
    </div>
  );
}

// 12-27：「使わない」などを続けて押した時に、次に出た別の窓まで答えてしまわないようにする（直前に押していた時だけ、出てすぐの指を捨てる）
let tapAt = 0;
export const askTap = () => { tapAt = Date.now(); };
let chain = Promise.resolve(); // 2つ重なったら、順番に聞く
export function askBox(q, o = {}) {
  if (window.__dmAsk) return Promise.resolve(window.__dmAsk(q, o.opts)).then((v) => (o.opts ? +v || 0 : !!v)); // 自動の試験
  const one = () => new Promise((res) => {
    const el = document.createElement("div"); measureIn().appendChild(el);
    const r = createRoot(el); let done = false;
    const end = (v) => { if (done) return; done = true; res(v); setTimeout(() => (r.unmount(), el.remove()), 0); };
    r.render(<Box q={q} {...o} end={end} />);
  });
  const p = chain.then(one); chain = p.catch(() => {}); return p;
}
