// 横画面の対戦の部品（2026-12-24）：攻撃の矢印・動いた効果の小さい箱・選ぶ時の帯
// 見た目だけの部品。盤面の状態は変えない。絵はすべてここで描く（ほかのゲームの絵や部品は使わない）
import React, { useLayoutEffect, useRef, useState } from "react";
import { CardImage, CIV_COLOR, useLandscape } from "./cards.jsx";
import { markBg } from "./markDefs.js";

// カードの絵の所だけを、決めた大きさで見せる（表向きのシールド）
export function ShieldArt({ card, name, img, w }) {
  const h = Math.round(w * 1.4), land = useLandscape(card), [a, b] = land ? [0.14, 0.62] : /／/.test((card && card.n) || "") ? [0.075, 0.325] : [0.13, 0.6], H = h / (b - a), W = land ? H * 1.4 : H / 1.4;
  return (
    <span data-sharu="1" title={name} style={{ position: "relative", display: "block", width: w, height: h, borderRadius: Math.max(2, w / 14), overflow: "hidden", background: CIV_COLOR[((card && card.c) || [])[0]] || "#9a9a9a", boxSizing: "border-box" }}>
      <CardImage bare card={card} name={name} img={img} width={Math.round(W)} wide={land} style={{ position: "absolute", left: Math.round((w - W) / 2), top: Math.round(-a * H), maxWidth: "none" }} />
      <span style={{ position: "absolute", inset: 0, borderRadius: "inherit", boxShadow: "inset 0 0 0 1.5px #ffd34d" }} />
    </span>
  );
}
export const UpCount = ({ n, style }) => n > 0 && <b data-shup={n} title={`表向きのシールド ${n}枚`} style={{ minWidth: 13, padding: "0 3px", borderRadius: 7, background: markBg("shup"), color: "#2b1d00", fontSize: 9.5, lineHeight: "14px", textAlign: "center", ...style }}>{n}</b>;
// 墓地・マナにカードが入った・出た時の短い光（k が変わるたびに1回）
export const ZonePulse = ({ k, col, r = 8 }) => k > 0 && <span key={k} data-zpulse={k} className="dmZp" style={{ position: "absolute", inset: -1, borderRadius: r, pointerEvents: "none", boxShadow: `0 0 0 2px ${col}, 0 0 16px 4px ${col}, inset 0 0 14px ${col}` }} />;
// 片側の全部が一度に受けた時の、列を囲む線
export const SideRing = ({ k }) => k > 0 && (
  <svg key={k} data-sidering={k} className="dmZp" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 4, pointerEvents: "none", overflow: "visible", animationDuration: "1.5s" }}>
    <rect x="3" y="3" width="calc(100% - 6px)" height="calc(100% - 6px)" rx="16" fill="none" stroke={markBg("side")} strokeWidth="4" strokeOpacity=".45" />
    <rect x="3" y="3" width="calc(100% - 6px)" height="calc(100% - 6px)" rx="16" pathLength="100" fill="none" stroke="#f3d6ff" strokeWidth="3" strokeLinecap="round" strokeDasharray="26 74" style={{ animation: "dmRunK 1.1s linear 1 forwards" }} />
  </svg>
);
// 片側の全部が一度に受けたか：前と今の [{ k, tap, p }]。2体以上が、全部いなくなった・全部タップした・全部同じ向きにパワーが変わった時だけ
export function wholeHit(a, b) {
  if (!a || a.length < 2) return false;
  const B = new Map(b.map((x) => [x.k, x])), A = new Set(a.map((x) => x.k));
  if (b.some((x) => !A.has(x.k))) return false; // 新しく出た物がある時は、進化などかもしれないので出さない
  if (!b.length) return true;
  if (b.length !== a.length) return false;
  if (a.every((x) => !x.tap && B.get(x.k).tap)) return true;
  const d = a.map((x) => Math.sign((+B.get(x.k).p || 0) - (+x.p || 0)));
  return d[0] !== 0 && d.every((v) => v === d[0]);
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
