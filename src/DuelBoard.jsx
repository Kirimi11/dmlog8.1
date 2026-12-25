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
  <div data-choosebar="1" style={{ position: "absolute", left: 0, right: 0, zIndex: 9, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, flexWrap: "wrap", pointerEvents: "none", ...style }}>
    {count && <b style={{ padding: "4px 14px", borderRadius: 8, background: "rgba(8,11,22,.94)", color: "#ffd34d", fontSize: 16, fontVariantNumeric: "tabular-nums" }}>{count}</b>}
    {btns.map((b) => <button key={b.l} onClick={b.go} disabled={b.off} style={{ ...cb(!b.off, b.main), pointerEvents: "auto" }}>{b.l}</button>)}
  </div>
);

// マナの文明の印（12-25）：いつも 光・水・闇・火・自然 の順。しるしの形は全部ここで描いた物（公式のマークは使わない）
// [明るい色, まん中, 濃い色, しるしの形]
const PIP = {
  光: ["#f7e3a1", "#d9ae3f", "#94690f", "M8 .8 9.5 5 13.1 2.9 11 6.5 15.2 8 11 9.5 13.1 13.1 9.5 11 8 15.2 6.5 11 2.9 13.1 5 9.5 .8 8 5 6.5 2.9 2.9 6.5 5Z"],
  水: ["#a9d8f7", "#4a9bdc", "#1b568f", "M8 1C8 1 2.9 7 2.9 10.2a5.1 5.1 0 0 0 10.2 0C13.1 7 8 1 8 1Z"],
  闇: ["#cdb5ee", "#8a63c4", "#472a75", "M10.6 1.4A6.8 6.8 0 1 0 14.8 11 5.9 5.9 0 0 1 10.6 1.4Z"],
  火: ["#f9b49f", "#dc5a40", "#8f2718", "M8.7.8C9.2 4 13 5.7 13 10.1a5 5 0 0 1-10 0C3 7.8 4.5 6.6 5 4.8 6 5.7 6.5 6.5 6.7 7.5 8 5.8 8.9 3.6 8.7.8Z"],
  自然: ["#b3dfbc", "#4fa566", "#1d5a31", "M14.2 1.8C7 1.4 2.2 4.4 2.2 9.3c0 1.2.3 2.2.9 3L1.6 14.6l1 .8 1.7-2.1c.8.4 1.8.5 2.8.4C12 13.2 14 8.600 14.2 1.8ZM4.700 11.200C6 8.700 8 6.800 10.600 5.300 8.600 7.300 6.800 9.400 5.500 11.800Z"],
};
const PIP0 = ["#dfe2ea", "#9297a5", "#555a68", "M8 1.500 14.500 8 8 14.500 1.500 8Z"];
export const CivPips = ({ map, size = 18, dark = true, stack = false /* しるしの下に枚数（せまい枠） */ }) => {
  const K = Object.keys(PIP), L = Object.entries(map || {}).filter(([, n]) => n > 0).sort((a, b) => ((K.indexOf(a[0]) + 9) % 9) - ((K.indexOf(b[0]) + 9) % 9));
  if (!L.length) return null;
  const num = { fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: "-.02em", textAlign: "center" };
  return (
    <span data-civpips={L.length} style={{ display: "inline-flex", flexWrap: "wrap", gap: stack ? "2px 0" : size < 16 ? 2 : 4, justifyContent: "center", alignItems: "center" }}>
      {L.map(([v, n]) => {
        const [a, m, d, g] = PIP[v] || PIP0;
        const id = `cp${K.indexOf(v)}`, w = Math.round(size * 0.72);
        return (
          <span key={v} title={`${v} ${n}枚`} style={{ display: "inline-flex", alignItems: "center", flexShrink: 0, ...(stack ? { flexDirection: "column", gap: 2, width: size + 1 } : { gap: 1.5, height: size }) }}>
            <svg width={w} height={w} viewBox="0 0 16 16" aria-hidden="true" style={{ display: "block", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.4))" }}><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={dark ? a : m} /><stop offset="1" stopColor={dark ? m : d} /></linearGradient></defs><path d={g} fill={`url(#${id})`} fillRule="evenodd" /></svg>
            <span style={{ ...num, fontSize: Math.round(size * (n > 9 ? 0.56 : 0.68)), lineHeight: 1 }}>{n}</span>
          </span>
        );
      })}
    </span>
  );
};

// 自分のクリーチャーを選ぶ時の「攻撃できる／攻撃できない＋理由」の字。m：{ t: 字, ok: 1＝できる・0＝できない }
export const AtkMark = ({ m, s = 9.5 }) => <span data-atkmark={m.ok ? 1 : 0} style={{ padding: "0 5px", borderRadius: 7, background: m.ok ? "rgba(18,112,58,.96)" : "rgba(140,36,46,.96)", border: "1px solid rgba(255,255,255,.75)", color: "#fff", fontSize: s, fontWeight: 800, lineHeight: `${Math.round(s * 1.45)}px`, whiteSpace: "nowrap" }}>{m.t}</span>;

// マナ・墓地・手札・山札などから選ぶ時の画面：暗い中に、選べるカードを大きく並べる（選べないカードは下に小さく）。選び方の決まりは処理パネルのまま
const fitW = (n, W, H) => { for (let w = 132; w >= 72; w -= 4) if (Math.ceil(n / Math.max(1, Math.floor((W + 10) / (w + 10)))) * (Math.round(w * 1.4) + 14) <= H) return w; return 72; };
// side：左に出す中身（コストの軽減など）、headR：上の帯の右に出す中身、none：選べる物がない時の字
export function ChooseTray({ items, top, bar, glow, bind, back, style, side = null, headR = null, tall = false /* 縦画面：side を上、headR を題の下に */, none = "選べるカードがありません" }) {
  const el = useRef(null), [sz, setSz] = useState([600, 220]);
  useLayoutEffect(() => { const e = el.current; if (e && (Math.abs(e.clientWidth - sz[0]) > 1 || Math.abs(e.clientHeight - sz[1]) > 1)) setSz([e.clientWidth, e.clientHeight]); });
  const A = items.filter((x) => x.can || x.on || x.plain), B = items.filter((x) => !x.can && !x.on && !x.plain), W = sz[0] - 28;
  const w = fitW((A.length || 1) + Math.ceil(A.filter((x) => x.tap).length * 0.45), W, sz[1] - (B.length ? 74 : 10)), wb = A.length ? 52 : fitW(B.length || 1, W, sz[1] - 40);
  const one = (x, w) => (
    <div key={x.k} data-tcard={x.can || x.on ? "1" : "0"} aria-pressed={!!x.on} {...bind(x)} style={{ position: "relative", width: x.tap ? Math.round(w * 1.4) : w, height: Math.round(w * 1.4), flexShrink: 0, borderRadius: 5, cursor: x.can ? "pointer" : "default", touchAction: "pan-y", WebkitTouchCallout: "none", userSelect: "none", WebkitUserSelect: "none", ...(x.can || x.on || x.plain ? {} : { opacity: 0.5, filter: "grayscale(.7)" }) }}>
      <div data-tapped={x.tap ? 1 : undefined} style={x.tap ? { position: "absolute", left: Math.round(w * 0.2), top: 0, width: w, height: Math.round(w * 1.4), transform: "rotate(90deg)" } : undefined}>
      {x.face !== false && x.c ? <CardImage card={x.c} name={x.n} img={x.img} width={w} /> : back(w)}
      {(x.can || x.on) && <span style={{ position: "absolute", inset: 0, borderRadius: 5, pointerEvents: "none", ...glow[x.on ? "on" : "cand"] }} />}
      </div>
      {x.on && x.ord > 0 && <b style={{ position: "absolute", left: "50%", top: "24%", marginLeft: -16, width: 32, height: 32, borderRadius: 16, background: "#ff6a3d", border: "2px solid #fff", boxSizing: "border-box", color: "#fff", fontSize: 17, lineHeight: "28px", textAlign: "center" }}>{x.ord}</b>}
      {(x.tags || []).length > 0 && <span style={{ position: "absolute", left: 1, right: 1, bottom: x.tap ? Math.round(w * 0.2) + 2 : 3, display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center", pointerEvents: "none" }}>{x.tags.map((t) => t.t ? <AtkMark key={t.t} m={t} s={w < 60 ? 8.5 : 10} /> : <span key={t} style={{ padding: "0 5px", borderRadius: 7, background: "rgba(8,11,22,.88)", border: "1px solid #8d9bc4", color: "#fff", fontSize: w < 60 ? 8.5 : 10, fontWeight: 800, lineHeight: "14px", whiteSpace: "nowrap" }}>{t}</span>)}</span>}
    </div>
  );
  return (
    <div data-tray="1" style={{ position: "absolute", top: 0, bottom: 0, zIndex: 10, display: "flex", flexDirection: "column", gap: 6, background: "rgba(6,9,20,.97)", boxShadow: "0 0 0 100vmax rgba(6,9,20,.97)", ...style }}>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <ChooseTop text={top} style={{ position: "relative", ...(headR && !tall ? { left: "auto", marginRight: 184, justifyContent: "flex-start", paddingLeft: 10 } : {}) }} />
        {headR && <div style={tall ? { display: "flex", justifyContent: "center", marginTop: 6 } : { position: "absolute", right: 10, top: 2 }}>{headR}</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row" }}>
      {side && <div data-trayside="1" style={{ ...(tall ? { maxHeight: "36%" } : { width: "min(38%, 320px)" }), flexShrink: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "4px 10px", boxSizing: "border-box" }}>{side}</div>}
      <div ref={el} data-trayscroll="1" style={{ flex: 1, minWidth: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "6px 14px", display: "flex", flexDirection: "column", boxSizing: "border-box" }}>
        <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: 8 }}>
          {A.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>{A.map((x) => one(x, w))}</div>}
          {B.length > 0 && <div style={{ textAlign: "center", color: "#b9c6ea", fontSize: 11 }}>{A.length ? "選べないカード" : none}</div>}
          {!items.length && <div style={{ textAlign: "center", color: "#b9c6ea", fontSize: 13 }}>{none}</div>}
          {B.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>{B.map((x) => one(x, wb))}</div>}
        </div>
      </div>
      </div>
      <ChooseBar {...bar} style={{ position: "relative", flexShrink: 0, paddingBottom: 6 }} />
    </div>
  );
}

// 使ったカードを、まん中に少しの間だけ大きく見せる（押す操作のじゃまはしない）
export const BigPlay = ({ card, name, img, how, opp, h }) => (
  <div data-bigplay="1" style={{ position: "fixed", inset: 0, zIndex: 31, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, pointerEvents: "none", animation: "dmBigK 1.15s ease forwards" }}>
    <span style={{ borderRadius: 8, boxShadow: `0 0 0 3px ${opp ? "#e0705a" : "#5ec8ff"}, 0 0 34px ${opp ? "rgba(224,112,90,.7)" : "rgba(94,200,255,.7)"}, 0 10px 24px rgba(0,0,0,.6)` }}><CardImage card={card} name={name} img={img} width={Math.round(Math.min(230, h * 0.44))} /></span>
    <b style={{ padding: "3px 14px", borderRadius: 8, background: "rgba(8,11,22,.88)", color: how ? "#ffd34d" : "#fff", fontSize: 13 }}>{how || (opp ? "相手が使用" : "使用")}</b>
  </div>
);
