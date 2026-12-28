// 振り返りの「くわしい盤面」のページと、CPUが効果で選んだ物の札（2026-12-28）。データは src/reviewDetail.js・src/cpuPick.js、盤面の絵はリプレイの物（CpuReplay.jsx の Half・Pile）
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { measureIn } from "./rotate.js";
import PageBox, { PAGE_FONT } from "./PageBox.jsx";
import { CardImage, CardZoom, CIV_COLOR } from "./cards.jsx";
import { Half, Pile, btnOf } from "./CpuReplay.jsx";
import { cardOf } from "./cpuReplay.js";
import { pickText } from "./cpuPick.js";
import { manaOf } from "./reviewDetail.js";

// ページの上に重ねる（ページは、対戦の画面より上に出すため、いちばん外に置いている）
const Over = ({ P, z, children }) => createPortal(<div style={{ position: "relative", zIndex: z, color: P.text, fontFamily: PAGE_FONT }}>{children}</div>, measureIn());
const sn = (n) => String(n || "").split("／")[0];

// 効果で選んだ物1件：見たカード・選んだカード・行き先・理由
export function PickCard({ P, p, card, onZoom, onBoard }) {
  const [all, setAll] = useState(false);
  const x = pickText(p), own = p.k === "p" || p.k === "o", C = all ? p.c : p.c.slice(0, 8);
  return (
    <div data-pick={p.k} style={{ padding: "10px 11px", borderRadius: 12, border: `1px solid ${P.line}`, background: P.card, fontSize: 13, lineHeight: 1.55 }}>
      <div style={{ fontSize: 12, color: P.sub }}>{x.head}{own ? `：${x.seen.split("：")[0]}` : ""}</div>
      <div style={{ fontWeight: 800, fontSize: 14 }}>{x.did}</div>
      {own ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {C.map((y, i) => (
            <button key={i} type="button" disabled={!y.n} onClick={() => y.n && onZoom(y.n)} aria-label={`${y.n ? sn(y.n) : "裏向きのカード"}${y.s ? "（選んだ）" : y.no ? "（選べない）" : ""}`} style={{ width: 58, padding: 0, border: "none", background: "transparent", color: P.text, fontFamily: "inherit", cursor: "pointer", opacity: y.no ? 0.45 : 1 }}>
              <span style={{ display: "block", width: 58, height: 81, borderRadius: 5, overflow: "hidden", boxShadow: y.s ? `0 0 0 3px ${P.accent}` : "0 1px 3px rgba(0,0,0,.3)" }}>
                {y.n ? <CardImage card={card(y.n)} name={y.n} width={58} /> : <span style={{ display: "block", width: 58, height: 81, boxSizing: "border-box", borderRadius: 5, background: "linear-gradient(135deg, #2c3e66, #16203a)", border: "2px solid #6f86b8" }} />}
              </span>
              <span style={{ display: "block", fontSize: 10.5, lineHeight: 1.5, marginTop: 4, fontWeight: y.s ? 800 : 400, color: y.s ? P.accent : P.sub }}>{y.s ? `選んだ${y.q > 1 ? `${y.s}/${y.q}` : ""}` : y.no ? "選べない" : y.q > 1 ? `${y.q}枚` : "\u00a0"}</span>
            </button>
          ))}
        </div>
      ) : p.c.length > 1 ? (
        <div style={{ marginTop: 4 }}>{C.map((y, i) => <div key={i} style={{ fontSize: 12.5, color: y.s ? P.text : P.sub, fontWeight: y.s ? 700 : 400 }}>{y.s ? "選んだ：" : "ほか："}{y.n}</div>)}</div>
      ) : p.k === "y" ? <div style={{ fontSize: 12.5, color: P.sub, marginTop: 2 }}>{(p.c[0] || {}).n}</div> : null}
      {p.c.length > C.length && <button type="button" onClick={() => setAll(true)} style={{ ...btnOf(P), marginTop: 4 }}>ほか{p.c.length - C.length}種類も見る</button>}
      {x.rest && <div style={{ fontSize: 12, color: P.sub, marginTop: 2 }}>{x.rest}</div>}
      <div data-pickwhy="1" style={{ marginTop: 6, paddingTop: 6, borderTop: `1px dashed ${P.line}` }}><b>理由：</b>{x.why}</div>
      {x.more && <div style={{ fontSize: 12, color: P.sub }}>{x.more}</div>}
      {onBoard && <button type="button" onClick={onBoard} style={{ ...btnOf(P), marginTop: 8 }}>この時の盤面を見る</button>}
    </div>
  );
}

// マナ：枚数と文明ごとの数（多色は、それぞれに数える）
function Mana({ P, s, names, card, name }) {
  const m = manaOf(s, names, card);
  return (
    <div data-mana={name} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, padding: "4px 8px", fontSize: 12 }}>
      <span style={{ color: P.sub }}>{name}のマナ</span><b>{m.all}枚</b><span style={{ color: P.sub }}>使える{m.free}</span>
      {m.civ.map(([k, n]) => <span key={k} style={{ padding: "0 7px", borderRadius: 9, background: CIV_COLOR[k], color: "#fff", fontWeight: 800, lineHeight: "18px", textShadow: "0 0 2px rgba(0,0,0,.6)" }}>{k}{n}</span>)}
    </div>
  );
}

// 盤面のページ。D：loadDetail の物、at：はじめに見せる手
export default function ReviewBoard({ P, D, at = 0, card, onClose, z = 330 /* 対戦の画面（300）より上 */ }) {
  const { R } = D, { steps, names } = R, max = steps.length - 1;
  const [i, setI] = useState(Math.max(0, Math.min(max, at)));
  const [after, setAfter] = useState(false); // 選んだ手：選ぶ前（はじめ）・選んだ後
  const [zoom, setZoom] = useState(null); // { n, art, un:[名前] }
  const [pile, setPile] = useState(null);
  const [size, setSize] = useState([window.innerWidth, window.innerHeight]);
  useEffect(() => { const f = () => setSize([window.innerWidth, window.innerHeight]); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const go = (n) => { setI(Math.max(0, Math.min(max, n))); setAfter(false); };
  const s = steps[i], pk = s.pk || [], pre = pk.length > 0 && !after && i > 0, v = pre ? steps[i - 1] : s;
  const land = size[0] > size[1], W = land ? Math.min(900, size[0]) * 0.56 : Math.min(640, size[0]) - 24;
  const picks = steps.map((x, j) => ((x.pk || []).length ? j : -1)).filter((j) => j >= 0), next = picks.find((j) => j > i), prev = [...picks].reverse().find((j) => j < i);
  const ctxOf = (side) => ({ P, foe: "CPU", me: "あなた", names, card, mv: new Set(s.mv), W, sh: land, effs: [], effGo: () => {}, pile: (sd, k) => setPile({ side: sd, k }), zoom: (c) => setZoom({ n: c.n, art: c.art, un: c.un.map((u) => cardOf(side === "b" ? v.b : v.a, u, names).n) }) });
  const nav = (on, label, f) => <button type="button" disabled={!on} onClick={f} style={btnOf(P, false, { flex: 1, padding: "0 4px", fontSize: 12.5, opacity: on ? 1 : 0.4 })}>{label}</button>;
  const half = (side) => {
    const b = side === "b" ? v.b : v.a, name = side === "b" ? "CPU" : "あなた";
    return b ? <div data-half={side} style={{ display: "flex", flexDirection: "column", border: `1px solid ${P.line}`, borderRadius: 12, overflow: "hidden", marginTop: 8 }}><Half ctx={ctxOf(side)} side={side} s={b} act={(s.who === "cpu") === (side === "b")} name={name} /><Mana P={P} s={b} names={names} card={card} name={name} /></div> : null;
  };
  const board = <div>{half("b")}{half("a")}<div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6, marginTop: 6 }}>カードを押すと文が出ます。シールド・マナ・墓地は、押すと中身が出ます。あなたの手札は、CPUには見えていません。</div></div>;
  const text = (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, color: P.sub }}><b style={{ color: P.text }}>{s.who === "cpu" ? "CPU" : "あなた"}</b><span>{s.tn ? `${s.tw === "cpu" ? "CPU" : "あなた"}の${s.tn}ターン目` : "始まり"}</span><span style={{ marginLeft: "auto" }}>{i + 1}／{max + 1}</span></div>
      <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>{s.l}</div>
      {pk.map((p, j) => <div key={j} style={{ marginTop: 8 }}><PickCard P={P} p={p} card={card} onZoom={(n) => setZoom({ n, un: [] })} /></div>)}
      {pk.length > 0 && i > 0 && (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button type="button" aria-pressed={!after} onClick={() => setAfter(false)} style={btnOf(P, !after, { flex: 1 })}>選ぶ前の盤面</button>
          <button type="button" aria-pressed={after} onClick={() => setAfter(true)} style={btnOf(P, after, { flex: 1 })}>選んだ後の盤面</button>
        </div>
      )}
    </div>
  );
  return (
    <>
      <PageBox P={P} z={z} portal maxW={land ? 900 : 640} title="その時の盤面" onBack={onClose} attrs={{ "data-reviewboard": "1" }}
        foot={<div style={{ display: "flex", gap: 6 }}>{nav(prev != null, "前の選択", () => go(prev))}{nav(i > 0, "1つ前", () => go(i - 1))}{nav(i < max, "1つ次", () => go(i + 1))}{nav(next != null, "次の選択", () => go(next))}</div>}>
        {land ? <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}><div style={{ width: "57%", flexShrink: 0 }}>{board}</div><div style={{ flex: 1, minWidth: 0 }}>{text}</div></div> : <>{text}{board}</>}
      </PageBox>
      {pile && <Over P={P} z={z + 5}><Pile ctx={ctxOf(pile.side)} s={pile.side === "a" ? v.a : v.b} k={pile.k} side={pile.side} onClose={() => setPile(null)} /></Over>}
      {zoom && <Over P={P} z={z + 10}><CardZoom card={card(zoom.n)} name={zoom.n} img={zoom.art || undefined} onClose={() => setZoom(null)} footer={zoom.un.length ? <div><div style={{ color: "#fff", fontSize: 12.5, marginBottom: 4 }}>下にあるカード（{zoom.un.length}枚）</div><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{zoom.un.map((n, k) => <button key={k} type="button" aria-label={sn(n)} onClick={() => setZoom({ n, un: [] })} style={{ padding: 0, border: "none", background: "transparent", cursor: "pointer" }}><CardImage card={card(n)} name={n} width={62} /></button>)}</div></div> : null} /></Over>}
    </>
  );
}
