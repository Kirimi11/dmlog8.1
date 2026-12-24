// 横画面の対戦の部品（2026-12-24）：場のカード（絵だけ）・攻撃の矢印・動いた効果の小さい箱・選ぶ時の帯
// 見た目だけの部品。盤面の状態は変えない。絵はすべてここで描く（ほかのゲームの絵や部品は使わない）
import React, { useLayoutEffect, useRef, useState } from "react";
import { CardImage, CIV_COLOR, useLandscape } from "./cards.jsx";
import { MarkChips } from "./BattleMarks.jsx";
import { mark as markDef, markBg } from "./markDefs.js";

export const ART_H = 1.16; // 場のカードの高さ ÷ 幅
const oct = (k) => `polygon(${k}% 0, ${100 - k}% 0, 100% ${k * 0.86}%, 100% ${100 - k * 0.86}%, ${100 - k}% 100%, ${k}% 100%, 0 ${100 - k * 0.86}%, 0 ${k * 0.86}%)`;
const OCT = oct(15);
const RING = { cand: markBg("cand"), on: markBg("on"), can: markBg("can"), zone: markBg("zone") };
// カードの絵のある所（カードの高さに対する上と下の割合）。ツインパクトは上の面、横向きのカードは横の絵
const crop = (card, land, w) => {
  const [a, b] = land ? [0.14, 0.62] : /／/.test((card && card.n) || "") ? [0.075, 0.325] : [0.13, 0.6];
  const H = (w * ART_H) / (b - a), W = land ? H * 1.4 : H / 1.4;
  return { width: Math.round(W), left: Math.round((w - W) / 2), top: Math.round(-a * H) };
};
const outline = "0 0 2px #000, 0 0 2px #000, 1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000, 0 2px 3px #000";
const badge = (w, bg, side) => { const s = Math.round(Math.max(14, Math.min(24, w * 0.25))); return { position: "absolute", top: -2, [side]: -3, zIndex: 3, minWidth: s, height: s, boxSizing: "border-box", padding: "0 2px", borderRadius: side === "left" ? s : 5, background: bg, border: "1.5px solid #fff", color: "#fff", fontSize: Math.round(s * 0.62), fontWeight: 900, lineHeight: `${s - 3}px`, textAlign: "center", textShadow: "0 1px 1px #000", pointerEvents: "none" }; };
export function ArtCard({ card, name, img, w, back, tap, glow, ring, power, up, cost, breaks, breaksUp, chips, mark, children }) {
  const land = useLandscape(back ? null : card);
  const h = Math.round(w * ART_H), civ = card && card.c && card.c.length ? card.c : ["無色"], col = civ.map((c) => CIV_COLOR[c] || "#9a9a9a"), c = back ? null : crop(card, land, w);
  const fill = col.length > 1 ? `linear-gradient(135deg, ${col.join(", ")})` : col[0], g = RING[glow] || ring, pf = Math.max(11, Math.round(w * 0.25));
  return (
    <div data-art={tap ? "tap" : "1"} style={{ position: "relative", width: w, height: h }}>
      {g && <span style={{ position: "absolute", inset: -3, clipPath: OCT, background: g, animation: glow === "cand" ? "dmGlow 1.2s ease-in-out infinite" : "none", pointerEvents: "none" }} />}
      <span style={{ position: "absolute", inset: 0, clipPath: OCT, background: "#0a0d18" }} />
      <span style={{ position: "absolute", inset: 1, clipPath: OCT, background: back ? "#c9a64a" : fill }} />
      <span style={{ position: "absolute", inset: w < 45 ? 2.5 : 4, clipPath: OCT, background: back ? "linear-gradient(135deg,#2a3f7a,#14204a)" : fill, overflow: "hidden" }}>
        <span style={{ position: "absolute", inset: 0, filter: tap ? "brightness(.38) grayscale(.75)" : "none", transition: "filter .2s" }}>
          {back ? <span style={{ position: "absolute", left: "30%", right: "30%", top: "32%", bottom: "32%", border: "2px solid #c9a64a", transform: "rotate(45deg)" }} /> : (
            <>
              <span style={{ position: "absolute", left: "12%", right: "12%", top: "24%", color: "#fff", fontSize: Math.max(8, Math.round(w / 9)), fontWeight: 700, lineHeight: 1.2, textAlign: "center" }}>{name}</span>
              <CardImage bare card={card} name={name} img={img} width={c.width} wide={land} style={{ position: "absolute", left: c.left - (w < 45 ? 2.5 : 4), top: c.top - (w < 45 ? 2.5 : 4), maxWidth: "none" }} />
            </>
          )}
          {!back && <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "38%", background: "linear-gradient(transparent, rgba(0,0,0,.72))" }} />}
        </span>
      </span>
      {tap && (
        <svg viewBox="0 0 24 24" width={Math.round(w * 0.4)} height={Math.round(w * 0.4)} aria-label={markDef("tapd").l} style={{ position: "absolute", left: "50%", top: "42%", transform: "translate(-50%,-50%)", zIndex: 2, pointerEvents: "none", filter: "drop-shadow(0 1px 2px #000)" }}>
          <path d="M20 12a8 8 0 1 1-2.6-5.9" fill="none" stroke="#dfe6ff" strokeWidth="2.6" strokeLinecap="round" /><path d="M21.5 2.5v6h-6z" fill="#dfe6ff" />
        </svg>
      )}
      {cost != null && !back && <span title={markDef("cost").l} style={badge(w, col[0], "left")}>{cost}</span>}
      {breaks >= 2 && !back && <span title={`シールドを${breaks >= 99 ? "すべて" : `${breaks}つ`}ブレイク`} style={badge(w, markBg(breaksUp ? "brkup" : "brk"), "right")}>{breaks >= 99 ? "全" : breaks}</span>}
      {power != null && !back && <b style={{ position: "absolute", left: 0, right: 0, bottom: Math.round(w * 0.03), zIndex: 2, textAlign: "center", color: up ? "#8dffb0" : "#fff", fontSize: pf, fontWeight: 900, lineHeight: 1, letterSpacing: "-.03em", textShadow: outline, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{power}</b>}
      {chips && chips.length > 0 && <MarkChips list={chips} w={w + 4} tap={false} bottom={power != null ? pf + 3 : 5} />}
      {mark > 0 && <span style={{ position: "absolute", inset: 0, zIndex: 3, clipPath: OCT, background: "rgba(224,83,61,.35)", pointerEvents: "none" }}><span style={{ position: "absolute", left: "50%", top: "40%", transform: "translate(-50%,-50%)", minWidth: 20, borderRadius: 10, background: markBg("num"), color: "#fff", fontSize: 12, fontWeight: 800, lineHeight: "20px", textAlign: "center" }}>{mark}</span></span>}
      {children}
    </div>
  );
}

// 攻撃の矢印：from・to は盤面の部品を探す字（または { x, y }）。動く盤面に合わせて測り直す。押す操作のじゃまはしない
export function DuelArrow({ root, from, to, color = "#ff4d3d" }) {
  const [p, setP] = useState(null), last = useRef("");
  const at = (t) => { if (t && typeof t === "object") return t; const e = t && root.current && root.current.querySelector(t); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
  useLayoutEffect(() => {
    const f = () => { const a = at(from), b = at(to), k = a && b ? [a.x, a.y, b.x, b.y].map(Math.round).join() : ""; if (k !== last.current) { last.current = k; setP(k ? [a, b] : null); } };
    f();
    if (typeof to === "object") return;
    const t = setInterval(f, 250);
    return () => clearInterval(t);
  });
  if (!p) return null;
  const [a, b] = p, len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 24) return null;
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.12, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.12, deg = (Math.atan2(b.y - my, b.x - mx) * 180) / Math.PI;
  return (
    <svg data-atkarrow="1" aria-hidden="true" style={{ position: "fixed", left: 0, top: 0, width: "100vw", height: "100vh", zIndex: 29, pointerEvents: "none", overflow: "visible" }}>
      <path d={`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke="rgba(0,0,0,.55)" strokeWidth="11" strokeLinecap="round" />
      <path d={`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
      <path className="dmFlow" d={`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="2.5" strokeDasharray="3 13" strokeLinecap="round" />
      <path d="M12 0 L-12 -12 L-6 0 L-12 12 Z" transform={`translate(${b.x} ${b.y}) rotate(${deg})`} fill={color} stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}

// 動いた効果の小さい箱：カード名と、いま動いている文だけ。勝手に消える。押せない（下のボタンはそのまま押せる）
export const EffStack = ({ list, style }) => (
  <div data-effbox={list.length} aria-live="polite" style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 4, pointerEvents: "none", ...style }}>
    {list.map((x) => (
      <div key={x.k} style={{ padding: "5px 9px 6px", borderRadius: 7, background: "rgba(10,14,28,.9)", border: `1px solid ${x.opp ? "#c0604a" : "#4a78c8"}`, borderLeftWidth: 4, color: "#fff", boxShadow: "0 3px 10px rgba(0,0,0,.4)", animation: "dmRevealK .18s ease-out" }}>
        <b style={{ display: "block", fontSize: 11, color: x.opp ? "#ffb9a6" : "#a9c8ff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.opp ? "相手の" : ""}{x.n}</b>
        {x.t && <span style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 11.5, lineHeight: 1.4 }}>{x.t}</span>}
      </div>
    ))}
  </div>
);

// 選ぶ時の帯：上に指示、下に数と決定。ボタンは処理パネルの中の同じボタンを押すだけ（決まりは処理パネルの1か所のまま）
export const ChooseTop = ({ text, style }) => <div data-choosetop="1" style={{ position: "absolute", left: 0, right: 0, zIndex: 9, display: "flex", justifyContent: "center", pointerEvents: "none", ...style }}><b style={{ maxWidth: "92%", padding: "7px 18px", borderRadius: 8, background: "rgba(8,11,22,.94)", borderBottom: "2px solid #ffd34d", color: "#fff", fontSize: 13.5, lineHeight: 1.35, textAlign: "center" }}>{text}</b></div>;
const cb = (on, main) => ({ minHeight: 44, minWidth: main ? 128 : 60, padding: "6px 14px", borderRadius: 10, border: main ? "1.5px solid #9fc0ff" : "1px solid #6d7ba6", background: main ? "linear-gradient(180deg,#3563cc,#1d3a8c)" : "rgba(18,24,44,.96)", color: "#fff", fontSize: main ? 15 : 12.5, fontWeight: 800, fontFamily: "inherit", opacity: on ? 1 : 0.45, cursor: on ? "pointer" : "default", whiteSpace: "nowrap" });
export const ChooseBar = ({ count, btns, style }) => (
  <div data-choosebar="1" style={{ position: "absolute", left: 0, right: 0, zIndex: 9, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, pointerEvents: "none", ...style }}>
    {count && <b style={{ padding: "4px 14px", borderRadius: 8, background: "rgba(8,11,22,.94)", color: "#ffd34d", fontSize: 16, fontVariantNumeric: "tabular-nums" }}>{count}</b>}
    {btns.map((b) => <button key={b.l} onClick={b.go} disabled={b.off} style={{ ...cb(!b.off, b.main), pointerEvents: "auto" }}>{b.l}</button>)}
  </div>
);

// 使ったカードを、まん中に少しの間だけ大きく見せる（押す操作のじゃまはしない）
export const BigPlay = ({ card, name, img, how, opp, h }) => (
  <div data-bigplay="1" style={{ position: "fixed", inset: 0, zIndex: 31, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, pointerEvents: "none", animation: "dmBigK 1.15s ease forwards" }}>
    <span style={{ borderRadius: 8, boxShadow: `0 0 0 3px ${opp ? "#e0705a" : "#5ec8ff"}, 0 0 34px ${opp ? "rgba(224,112,90,.7)" : "rgba(94,200,255,.7)"}, 0 10px 24px rgba(0,0,0,.6)` }}><CardImage card={card} name={name} img={img} width={Math.round(Math.min(230, h * 0.44))} /></span>
    <b style={{ padding: "3px 14px", borderRadius: 8, background: "rgba(8,11,22,.88)", color: how ? "#ffd34d" : "#fff", fontSize: 13 }}>{how || (opp ? "相手が使用" : "使用")}</b>
  </div>
);
