// 横画面の対戦の部品（2026-12-24）：攻撃の矢印・動いた効果の小さい箱・選ぶ時の帯
// 見た目だけの部品。盤面の状態は変えない。絵はすべてここで描く（ほかのゲームの絵や部品は使わない）
import React, { useLayoutEffect, useRef, useState } from "react";
import { CardImage, CIV_COLOR, useLandscape } from "./cards.jsx";
import { markBg } from "./markDefs.js";
import KwText from "./KwText.jsx";
import { rectIn } from "./rotate.js";
import { fitOpt, textLen, OPT_GAP } from "./optFit.js";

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
export function DuelArrow({ root, from, to, color = "#ff4d3d", z = 29 }) {
  const [p, setP] = useState(null), last = useRef("");
  const at = (t) => { if (t && typeof t === "object") return t; const e = t && root.current && root.current.querySelector(t); if (!e) return null; const r = rectIn(e.getBoundingClientRect()); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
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
    <svg data-atkarrow="1" aria-hidden="true" style={{ position: "fixed", left: 0, top: 0, width: "calc(var(--vw, 1vw) * 100)", height: "calc(var(--vh, 1vh) * 100)", zIndex: z, pointerEvents: "none", overflow: "visible" }}>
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

// マナの文明の印（12-25。本人が選んだ「帯」）：文明の色を1本につなぎ、中に枚数。いつも 光・水・闇・火・自然 の順。fit：帯に使える幅
// [明るい色, まん中, 濃い色]
const CIV_BAND = { 光: ["#f7e3a1", "#d9ae3f", "#94690f"], 水: ["#a9d8f7", "#4a9bdc", "#1b568f"], 闇: ["#cdb5ee", "#8a63c4", "#472a75"], 火: ["#f9b49f", "#dc5a40", "#8f2718"], 自然: ["#b3dfbc", "#4fa566", "#1d5a31"] };
export const CivBand = ({ map, size = 18, fit = 110 }) => {
  const K = Object.keys(CIV_BAND), L = Object.entries(map || {}).filter(([, n]) => n > 0).sort((a, b) => ((K.indexOf(a[0]) + 9) % 9) - ((K.indexOf(b[0]) + 9) % 9));
  if (!L.length) return null;
  const w = Math.min(Math.round(size * 1.5), Math.floor(fit / L.length));
  return (
    <span data-civband={L.length} style={{ display: "inline-flex", borderRadius: Math.round(size * 0.3), overflow: "hidden", verticalAlign: "middle", boxShadow: "0 0 0 1px rgba(255,255,255,.16), 0 1px 3px rgba(0,0,0,.4)" }}>
      {L.map(([v, n], i) => {
        const [a, m, d] = CIV_BAND[v] || ["#dfe2ea", "#9297a5", "#555a68"];
        return <span key={v} title={`${v} ${n}枚`} aria-label={`${v}${n}枚`} style={{ width: w, height: size, lineHeight: `${size}px`, textAlign: "center", fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: "-.02em", fontSize: Math.min(Math.round(size * 0.7), Math.floor(w * (n > 9 ? 0.72 : 1.1))), color: "#fff", textShadow: `0 1px 1px ${d}`, background: `linear-gradient(180deg, ${m}, ${d})`, boxShadow: `inset 0 1px 0 ${a}88${i ? ", inset 1px 0 0 rgba(0,0,0,.28)" : ""}` }}>{n}</span>;
      })}
    </span>
  );
};

// 自分のクリーチャーを選ぶ時の「攻撃できる／攻撃できない＋理由」の字。m：{ t: 字, ok: 1＝できる・0＝できない }
export const AtkMark = ({ m, s = 9.5 }) => <span data-atkmark={m.ok ? 1 : 0} style={{ padding: "0 5px", borderRadius: 7, background: m.ok ? "rgba(18,112,58,.96)" : "rgba(140,36,46,.96)", border: "1px solid rgba(255,255,255,.75)", color: "#fff", fontSize: s, fontWeight: 800, lineHeight: `${Math.round(s * 1.45)}px`, whiteSpace: "nowrap" }}>{m.t}</span>;

// マナ・墓地・手札・山札などから選ぶ時の画面：暗い中に、選べるカードを大きく並べる（選べないカードは下に小さく）。選び方の決まりは処理パネルのまま
const fitW = (n, W, H) => { for (let w = 132; w >= 72; w -= 4) if (Math.ceil(n / Math.max(1, Math.floor((W + 10) / (w + 10)))) * (Math.round(w * 1.4) + 14) <= H) return w; return 72; };
// 12-28：タップ中（x.tap）は、盤面と同じ横向き・暗め。横向きのカードは高さ w で並べ、行に入る枚数と段の高さを数えて大きさを決める。brk：ここで段を変える（タップ中とアンタップの境目）
const packH = (l, w, W, brk) => {
  let x = 0, h = 0, H = 0;
  l.forEach((c, i) => { const cw = c.tap ? Math.round(w * 1.4) : w, ch = c.tap ? w : Math.round(w * 1.4); if (i && (x + cw > W || i === brk)) { H += h + 10; x = h = 0; } x += cw + 10; h = Math.max(h, ch); });
  return H + h;
};
const tapBrk = (l, w, W) => { const i = l.findIndex((c, k) => k && !!c.tap !== !!l[k - 1].tap); return i > 0 && !l.slice(i).some((c) => !!c.tap !== !!l[i].tap) && l.reduce((a, c) => a + (c.tap ? Math.round(w * 1.4) : w) + 10, -10) > W ? i : -1; };
// アンタップする効果は、選ぶ意味のあるタップ中のカードを先に（タップする効果は、アンタップ中を先に）。選べることは変えない
export const tapSorted = (items, to) => (to ? [...items.filter((x) => !!x.tap === (to === "untap")), ...items.filter((x) => !!x.tap !== (to === "untap"))] : items);
const fitTap = (l, W, H) => { for (let w = 132; w >= 72; w -= 4) if (packH(l, w, W, tapBrk(l, w, W)) <= H) return w; return 72; };
// x.dest：カードの行き先（12-28。splitPlan.js の destOf）、x.up：入れ替えるために持ち上げているカード
// side：左に出す中身（コストの軽減など）、headR：上の帯の右に出す中身、none：選べる物がない時の字
export function ChooseTray({ items, top, bar, glow, bind, back, style, side = null, headR = null, tall = false /* 縦画面：side を上、headR を題の下に */, none = "選べるカードがありません" }) {
  const el = useRef(null), [sz, setSz] = useState([600, 220]);
  useLayoutEffect(() => { const e = el.current; if (e && (Math.abs(e.clientWidth - sz[0]) > 1 || Math.abs(e.clientHeight - sz[1]) > 1)) setSz([e.clientWidth, e.clientHeight]); });
  const A1 = items.filter((x) => x.can || x.on || x.plain), B = items.filter((x) => !x.can && !x.on && !x.plain), W = sz[0] - 28;
  // 横向きと縦向きがまざって入りきらない時は、アンタップ・タップ中に分けて並べる（段が低くなって、送らずに収まる）
  const A = A1.filter((x, i) => i && !!x.tap !== !!A1[i - 1].tap).length > 1 /* もう分かれている時（アンタップする効果など）はそのまま */ && !A1.some((x) => x.sec) && packH(A1, 72, W, tapBrk(A1, 72, W)) > sz[1] - (B.length ? 104 : 14) ? tapSorted(A1, "tap") : A1;
  // 12-25：x.sec（置き場所の名前）が2つ以上ある時は、置き場所ごとに見出しをつけて分けて並べる（S-NEO進化：墓地／バトルゾーン）
  const secs = [...new Set(A.map((x) => x.sec).filter(Boolean))], G = secs.length > 1 ? secs.map((t) => [t, A.filter((x) => x.sec === t)]) : A.length ? [[null, A]] : [];
  const nW = (l) => (l.length || 1) + Math.ceil(l.filter((x) => x.tap).length * 0.45), H = sz[1] - (B.length ? 104 : 14);
  const rowsN = (w) => G.reduce((a, [t, l]) => a + (t ? 26 : 0) + Math.ceil(nW(l) / Math.max(1, Math.floor((W + 10) / (w + 10)))) * (Math.round(w * 1.4) + 14), 0);
  const side2 = G.length > 1 && W > H * 1.5; // 横長の画面：見出しごとのかたまりを左右に並べる
  const [w, rs] = G.length < 2 ? [A.some((x) => x.tap) ? fitTap(A, W, H) : fitW(nW(A), W, H), 0] : (() => {
    for (let v = 132; v > 64; v -= 4) {
      if (!side2) { if (rowsN(v) <= H) return [v, 0]; continue; }
      const n = Math.max(1, Math.floor((H - 26) / (Math.round(v * 1.4) + 14)));
      if (G.reduce((a, [, l]) => a + Math.ceil(nW(l) / n), 0) * (v + 10) + (G.length - 1) * 18 <= W && 26 + n * (Math.round(v * 1.4) + 14) <= H + 14) return [v, n];
    }
    let n = 1; // 入りきらない時は、いちばん少ない段にして下へ送る
    if (side2) while (n < 9 && G.reduce((a, [, l]) => a + Math.ceil(nW(l) / n), 0) * 74 + (G.length - 1) * 18 > W) n++;
    return [64, side2 ? n : 0];
  })(), wb = A.length ? 52 : fitW(B.length || 1, W, sz[1] - 40);
  const one = (x, w) => (
    <div key={x.k} data-tcard={x.can || x.on ? "1" : "0"} aria-pressed={!!x.on} {...bind(x)} style={{ position: "relative", width: x.tap ? Math.round(w * 1.4) : w, height: x.tap ? w : Math.round(w * 1.4), flexShrink: 0, borderRadius: 5, cursor: x.can ? "pointer" : "default", touchAction: "pan-x pan-y", WebkitTouchCallout: "none", userSelect: "none", WebkitUserSelect: "none", ...(x.can || x.on || x.plain ? {} : { opacity: 0.5, filter: "grayscale(.7)" }) }}>
      <div data-tapped={x.tap ? 1 : undefined} style={x.tap ? { position: "absolute", left: Math.round(w * 0.2), top: -Math.round(w * 0.2), width: w, height: Math.round(w * 1.4), transform: "rotate(90deg)" } : undefined}>
      <div style={x.tap ? { filter: "brightness(.62) saturate(.75)" } : undefined}>{x.face !== false && x.c ? <CardImage card={x.c} name={x.n} img={x.img} width={w} /> : back(w)}</div>
      {(x.can || x.on) && <span style={{ position: "absolute", inset: 0, borderRadius: 5, pointerEvents: "none", ...(x.dest ? { boxShadow: `0 0 0 3px ${x.dest.c}, 0 0 12px ${x.dest.c}` } : glow[x.on ? "on" : "cand"]) }} />}
      </div>
      {x.up && <span style={{ position: "absolute", inset: -3, borderRadius: 7, border: "4px solid #ff6a3d", boxShadow: "0 0 16px #ff6a3d", pointerEvents: "none" }} />}
      {x.dest && <b data-dest={x.dest.key} style={{ position: "absolute", left: -3, right: -3, top: "42%", padding: "3px 2px", background: x.dest.c, border: "1.5px solid #fff", borderRadius: 6, boxSizing: "border-box", color: "#fff", fontSize: w < 60 ? 9 : x.dest.t.length > 6 ? 11.5 : 14, lineHeight: 1.25, textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,.6)", pointerEvents: "none" }}>{x.dest.t}へ</b>}
      {x.on && x.ord > 0 && <b style={{ position: "absolute", left: "50%", top: "24%", marginLeft: -16, width: 32, height: 32, borderRadius: 16, background: "#ff6a3d", border: "2px solid #fff", boxSizing: "border-box", color: "#fff", fontSize: 17, lineHeight: "28px", textAlign: "center" }}>{x.ord}</b>}
      {(x.tags || []).length > 0 && <span style={{ position: "absolute", left: 1, right: 1, bottom: 3, display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center", pointerEvents: "none" }}>{x.tags.map((t) => t.t ? <AtkMark key={t.t} m={t} s={w < 60 ? 8.5 : 10} /> : <span key={t} style={{ padding: "0 5px", borderRadius: 7, background: "rgba(8,11,22,.88)", border: "1px solid #8d9bc4", color: "#fff", fontSize: w < 60 ? 8.5 : 10, fontWeight: 800, lineHeight: "14px", whiteSpace: "nowrap" }}>{t}</span>)}</span>}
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
          <div style={side2 ? { display: "flex", justifyContent: "center", alignItems: "flex-start", gap: 18 } : { display: "flex", flexDirection: "column", gap: 8 }}>
          {G.map(([t, l]) => <div key={t || "a"} data-traysec={t || undefined} style={side2 ? { width: Math.max(96, Math.ceil(nW(l) / rs) * (w + 10)), flexShrink: 1 } : undefined}>
            {t && <div style={{ textAlign: "center", color: "#ffd34d", fontSize: 12.5, fontWeight: 700, lineHeight: "18px", marginBottom: 4 }}>{t}（{l.length}枚）</div>}
            {(() => { const bk = tapBrk(l, w, W); return (bk > 0 ? [l.slice(0, bk), l.slice(bk)] : [l]).map((p, i) => <div key={i} style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", alignItems: "center", marginTop: i ? 10 : 0 }}>{p.map((x) => one(x, w))}</div>); })()}
          </div>)}
          </div>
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

// 効果を選ぶ画面（12-25）：何の効果か・選んだ数・決めるボタンをいつも見える所に置き、選択肢は送らずに読める大きさで並べる
// items：{ k, title, text（文か部品）, len（部品の時の文の長さ）, on, cnt（何回選んだか）, mark, card, go, inc, dec }。inc があると、増やす・減らすのボタンを出す
const stp = (off) => ({ width: 52, height: 40, borderRadius: 9, border: "1.5px solid #7f92cc", background: "#1b2748", color: "#fff", fontSize: 22, lineHeight: 1, fontWeight: 700, fontFamily: "inherit", opacity: off ? 0.3 : 1, cursor: off ? "default" : "pointer" });
export function OptTray({ items, src, title, note, count, left, right, extra, foot, tall, pic, find, style }) {
  const el = useRef(null), [sz, setSz] = useState([600, 220]);
  const [q, setQ] = useState("");
  useLayoutEffect(() => { const e = el.current; if (e && (Math.abs(e.clientWidth - sz[0]) > 1 || Math.abs(e.clientHeight - sz[1]) > 1)) setSz([e.clientWidth, e.clientHeight]); });
  const lens = items.map((x) => x.len ?? textLen(x.text)), step = items.some((x) => x.inc), cards = items.some((x) => x.card), plain = !step && !cards && lens.every((l) => l <= 16);
  const F = fitOpt(lens, sz[0] - 20, sz[1] - 8, { extra: 50 + (step ? (tall ? 14 : 48) : 0), tall, side: cards ? 58 : 0, min: cards || (tall && step) ? 230 : 150 });
  const stepper = (x) => x.inc && (
    <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: tall ? 0 : 8, cursor: "default" }}>
      <button aria-label={`${x.title}を減らす`} disabled={!x.dec} onClick={x.dec || undefined} style={stp(!x.dec)}>−</button>
      <b style={{ minWidth: tall ? 36 : 46, textAlign: "center", fontSize: 17, color: x.cnt ? "#ffd34d" : "#8794bd" }}>{x.cnt || 0}回</b>
      <button aria-label={`${x.title}を増やす`} disabled={x.full} onClick={x.inc} style={stp(x.full)}>＋</button>
    </div>
  );
  const btnCss = ".dmOptFoot button{min-height:46px!important;padding:6px 18px!important;border-radius:10px!important;font-size:15px!important;font-weight:800!important;white-space:nowrap;justify-content:center!important;text-align:center!important}.dmOptFoot>div{margin:0!important;gap:10px!important;justify-content:center}";
  return (
    <div data-opttray="1" style={{ position: "fixed", inset: 0, zIndex: 30, display: "flex", flexDirection: "column", gap: 6, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <style>{btnCss}</style>
      <div style={{ flexShrink: 0, display: "flex", flexWrap: tall ? "wrap" : "nowrap", alignItems: "center", gap: 8, padding: "0 8px" }}>
        <div data-optleft="1" style={{ flex: tall ? 1 : "0 0 150px", minWidth: 0, display: "flex", gap: 6 }}>{left}</div>
        <div style={{ order: tall ? 3 : 0, flex: tall ? "1 0 100%" : 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
          {pic}
          <div style={{ minWidth: 0 }}>
            {src && <div style={{ fontSize: 12, fontWeight: 700, color: "#b9c6ea", lineHeight: 1.3 }}>{src}</div>}
            <b data-opttitle="1" style={{ display: "block", fontSize: 16, lineHeight: 1.3, color: "#ffd34d" }}>{title}</b>
          </div>
        </div>
        <div style={{ flex: tall ? 1 : "0 0 150px", display: "flex", gap: 6, justifyContent: "flex-end" }}>{right}</div>
      </div>
      {note && <div style={{ flexShrink: 0, maxHeight: 52, overflowY: "auto", padding: "0 14px", fontSize: 12, lineHeight: 1.4, color: "#b9c6ea", textAlign: "center" }}>{note}</div>}
      {extra}
      {find && ( // 一覧にない名前・種族を、文字を入れて探す
        <div data-optfind="1" style={{ flexShrink: 0, padding: "0 14px" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={find.ph} aria-label={find.ph} style={{ width: "100%", boxSizing: "border-box", height: 38, padding: "0 12px", borderRadius: 9, border: "1px solid #46558a", background: "#141d38", color: "#fff", fontSize: 16, fontFamily: "inherit" }} />
          {q.trim() && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 132, overflowY: "auto", padding: "6px 0" }}>
              {find.get(q).map((o) => <button key={o.text} onClick={() => (find.go(o), setQ(""))} style={{ minHeight: 36, padding: "4px 12px", borderRadius: 9, border: "1px solid #7f92cc", background: "#1b2748", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>{o.text}</button>)}
              {!find.get(q).length && <span style={{ fontSize: 12, color: "#9fb0dc", padding: 8 }}>見つかりません</span>}
            </div>
          )}
        </div>
      )}
      <div ref={el} data-optscroll="1" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "4px 10px", display: "flex", flexDirection: "column", boxSizing: "border-box" }}>
        <div data-optcols={F.cols} style={{ margin: "auto 0", display: "grid", gridTemplateColumns: `repeat(${F.cols}, minmax(0, 1fr))`, gap: OPT_GAP }}>
          {items.map((x) => (
            <div key={x.k} role="button" tabIndex={0} data-opt={x.k} aria-pressed={!!x.on} onClick={x.go} style={{ position: "relative", minWidth: 0, display: "flex", flexDirection: "column", boxSizing: "border-box", padding: "7px 11px 8px", borderRadius: 10, border: `2px solid ${x.on ? "#ffd34d" : "#3f4f86"}`, background: x.on ? "linear-gradient(180deg,#2c3c74,#1c2850)" : "linear-gradient(180deg,#18223f,#10182f)", boxShadow: x.on ? "0 0 12px rgba(255,211,77,.35)" : "none", cursor: "pointer", touchAction: "pan-x pan-y" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 24, marginBottom: 3, fontSize: 13, fontWeight: 800, color: x.on ? "#ffd34d" : "#9fb0dc" }}>
                <span style={{ flex: 1, minWidth: 0, ...(x.card ? { color: "#fff" } : {}) }}>{x.title}</span>
                {x.mark}
                {tall && stepper(x)}
                {!step && <span aria-hidden="true" style={{ width: 20, height: 20, flexShrink: 0, boxSizing: "border-box", borderRadius: 6, border: `2px solid ${x.on ? "#ffd34d" : "#5d6da3"}`, background: x.on ? "#ffd34d" : "transparent", color: "#10182f", fontSize: 15, lineHeight: "16px", textAlign: "center" }}>{x.on ? "✓" : ""}</span>}
              </div>
              <div style={{ flex: 1, display: "flex", gap: 8, alignItems: plain ? "center" : "flex-start" }}>
                {x.card && x.card.c && <CardImage card={x.card.c} name={x.card.n} img={x.card.art} width={50} />}
                <div style={{ flex: 1, minWidth: 0, fontSize: plain ? 17 : F.font, fontWeight: plain ? 700 : 400, lineHeight: 1.5, ...(plain ? { textAlign: "center", padding: "10px 0 14px" } : {}) }}>{x.text}</div>
              </div>
              {!tall && stepper(x)}
            </div>
          ))}
        </div>
      </div>
      <div className="dmOptFoot" data-optfoot="1" style={{ flexShrink: 0, display: "flex", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: 12, padding: "0 10px" }}>
        {count && <b data-optcount="1" style={{ color: "#ffd34d", fontSize: 16, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{count}</b>}
        {foot}
      </div>
    </div>
  );
}

// シールドの状態を見る画面（12-25）：見るだけ。上に選んだ側のシールドを大きく並べ、押した1つの中身（重なりを上から順・城・印）を出す
// sides：[{ k, l（見出し）, list（shieldView.js の形）, rules: [{ n, t }] }]、at：いま見ている [側, 番号]、info(カード) → { sub, text }、act：{ l, go }（自分のシールドだけ）
export function ShieldView({ sides, at, setAt, tall, back, exCol, info, onZoom, onClose, act, style }) {
  const S = sides.find((x) => x.k === at[0]) || sides[0], i = Math.min(at[1], S.list.length - 1), x = S.list[i], row = useRef(null), [W, setW] = useState(400);
  useLayoutEffect(() => { const e = row.current; if (e && Math.abs(e.clientWidth - W) > 1) setW(e.clientWidth); });
  const n = S.list.length, w = Math.max(38, Math.min(tall ? 66 : 74, Math.floor((W - 20) / Math.max(1, n)) - 12)), h = Math.round(w * 1.4);
  const tags = (x) => [x.stack[0].n ? ["表向き", "#b8860b"] : ["裏向き", "#46558a"], ...(x.stack.length > 1 ? [[`${x.stack.length}枚重なり`, markBg("shpile")]] : []), ...(x.castles.length ? [["城", markBg("shcas")]] : []), ...(x.ex != null ? [["EXライフ", exCol(x.exk)]] : []), ...(x.added ? [["追加", markBg("shadd")]] : []), ...(x.seen ? [["見た", markBg("shsaw")]] : [])];
  const chip = ([t, bg]) => <span key={t} style={{ padding: "0 6px", borderRadius: 7, background: bg, color: "#fff", fontSize: 10.5, fontWeight: 800, lineHeight: "17px", whiteSpace: "nowrap" }}>{t}</span>;
  const line = (k, c, head, d) => (
    <div key={k} data-shline={k} style={{ display: "flex", gap: 10, padding: "7px 0", borderTop: "1px solid #26335f" }}>
      <span style={{ flexShrink: 0, cursor: c.n ? "pointer" : "default" }} onClick={c.n ? () => onZoom({ c: c.c, n: c.n, img: c.art }) : undefined}>{c.n ? <CardImage card={c.c} name={c.n} img={c.art} width={52} /> : back(52)}</span>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.45 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#9fb0dc" }}>{head}</div>
        <b style={{ fontSize: 14 }}>{c.n || "裏向きのカード"}</b>
        {c.n ? <><div style={{ fontSize: 11.5, color: "#b9c6ea" }}>{info(c.c).sub}</div><KwText text={info(c.c).text} /></> : <div style={{ color: "#b9c6ea" }}>{d || "中身は見られません"}</div>}
      </div>
    </div>
  );
  return (
    <div data-shview={S.k} style={{ position: "fixed", inset: 0, zIndex: 40, display: "flex", flexDirection: "column", gap: 6, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 6px" }}>
        {sides.map((s) => <button key={s.k} data-shside={s.k} onClick={() => setAt([s.k, 0])} style={{ minHeight: 40, padding: "4px 12px", borderRadius: 9, border: `1.5px solid ${s === S ? "#ffd34d" : "#46558a"}`, background: s === S ? "#26345f" : "transparent", color: s === S ? "#ffd34d" : "#cfd8f5", fontSize: 13, fontWeight: 800, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer" }}>{s.l} {s.list.length}</button>)}
        <span style={{ flex: 1 }} />
        <button data-shclose="1" onClick={onClose} style={{ minHeight: 40, padding: "4px 16px", borderRadius: 9, border: "1px solid #6d7ba6", background: "rgba(18,24,44,.96)", color: "#fff", fontSize: 13, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>閉じる</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", gap: 8 }}>
        <div ref={row} style={{ ...(tall ? { flexShrink: 0, maxHeight: "44%" } : { width: "46%" }), overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box", padding: "6px 10px" }}>
          {!n && <div style={{ textAlign: "center", color: "#b9c6ea", fontSize: 13, padding: 20 }}>シールドはありません</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 12px", justifyContent: "center", alignItems: "flex-start" }}>
            {S.list.map((y, j) => {
              const d = Math.min(3, y.stack.length - 1);
              return (
                <button key={j} data-shone={j} aria-pressed={j === i} aria-label={`左から${j + 1}つ目のシールド`} onClick={() => setAt([S.k, j])} style={{ width: w, padding: 0, border: "none", background: "transparent", color: "#fff", fontFamily: "inherit", cursor: "pointer" }}>
                  <span style={{ position: "relative", display: "block", width: w, height: h + d * 5, borderRadius: 5, outline: j === i ? "3px solid #ffd34d" : y.ex != null ? `2px solid ${exCol(y.exk)}` : "none", outlineOffset: 2 }}>
                    {y.stack.slice(0, d + 1).map((c, z) => ({ c, z })).reverse().map(({ c, z }) => <span key={z} style={{ position: "absolute", left: 0, top: z * 5, display: "block", borderRadius: 5, boxShadow: z ? "none" : "0 1px 5px rgba(0,0,0,.6)", filter: z ? "brightness(.7)" : "none" }}>{c.n ? <CardImage card={c.c} name={c.n} img={c.art} width={w} /> : back(w)}</span>)}
                  </span>
                  <b style={{ display: "block", marginTop: 5, fontSize: 13, color: j === i ? "#ffd34d" : "#cfd8f5" }}>{j + 1}</b>
                  <span style={{ display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center", marginTop: 1 }}>{tags(y).slice(1).map(chip)}</span>
                </button>
              );
            })}
          </div>
          {S.rules.length > 0 && (
            <div data-shrules="1" style={{ marginTop: 12, padding: "7px 10px", borderRadius: 9, border: "1px solid #3f4f86", background: "#121b35", fontSize: 12.5, lineHeight: 1.45 }}>
              <b style={{ color: "#ffd34d" }}>このシールドゾーンにかかっている効果</b>
              {S.rules.map((r, j) => <div key={j} style={{ marginTop: 3 }}>{r.n ? <b>《{r.n}》</b> : null}{r.t}</div>)}
            </div>
          )}
        </div>
        <div data-shdetail="1" style={{ flex: 1, minHeight: 0, minWidth: 0, overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box", margin: "0 6px", padding: "8px 12px", borderRadius: 10, background: "#0f1730", border: "1px solid #33416e" }}>
          {x && <>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5, paddingBottom: 7 }}>
              <b style={{ fontSize: 15, color: "#ffd34d", marginRight: 4 }}>左から{i + 1}つ目</b>
              {tags(x).map(chip)}
              <span style={{ flex: 1 }} />
              {S.k === "me" && act && <button data-shact="1" onClick={() => act.go(x.id)} style={{ minHeight: 34, padding: "2px 10px", borderRadius: 8, border: "1px solid #46558a", background: "transparent", color: "#cfd8f5", fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>{act.l}</button>}
            </div>
            {x.ex != null && <div style={{ fontSize: 13, paddingBottom: 6 }}>{x.ex ? `《${x.ex}》` : "クリーチャー"}のEXライフのシールドです。</div>}
            {x.seen && <div style={{ fontSize: 13, paddingBottom: 6 }}>効果で一度中身を見たシールドです。</div>}
            {x.added && <div style={{ fontSize: 13, paddingBottom: 6 }}>ゲームの途中で増えたシールドです。</div>}
            {x.castles.map((c, j) => line(`c${j}`, c, "このシールドに付いている城"))}
            {x.stack.map((c, j) => line(`s${j}`, c, x.stack.length < 2 ? "シールドのカード" : j === 0 ? "一番上" : j === x.stack.length - 1 ? `${j + 1}枚目（一番下）` : `${j + 1}枚目`))}
          </>}
        </div>
      </div>
    </div>
  );
}
