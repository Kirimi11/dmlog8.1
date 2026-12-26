// 12-25：ブレイクされたシールドを見せる画面。S・トリガーなどがある時は、ここで「使う／使わない」を選ぶ（決まりは SoloPlay の trigDecide のまま）。
// ない時（BreakShow）は、少しの間だけ見せて勝手に消える。押す操作のじゃまはしない
import React, { useState } from "react";
import { CardImage } from "./cards.jsx";
import { ChooseBar } from "./DuelBoard.jsx";
import KwText from "./KwText.jsx";

const head = (left) => <b style={{ padding: "6px 12px", borderRadius: 9, background: "#2f7fb8", color: "#fff", fontSize: 14, whiteSpace: "nowrap" }}>シールド 残り{left}</b>;
const cw = (n, W, H, tall) => Math.max(64, Math.min(tall ? 150 : 156, Math.floor((W - 24) / Math.min(n, tall ? 3 : 6)) - 14, Math.floor(H / 1.4)));

// cards：{ id, c, n, img, opts: [{ k, l, on }] }（opts が空なら手札に入るだけのカード）
export function BreakTray({ cards, left, tall, vp, info, onToggle, onNone, onUse, onPeek, onZones, onZoom, style }) {
  const can = cards.filter((x) => x.opts.length), [at, setAt] = useState(can[0] ? can[0].id : null);
  const f = cards.find((x) => x.id === at) || can[0] || cards[0], on = can.reduce((n, x) => n + x.opts.filter((o) => o.on).length, 0), inf = f && f.c ? info(f.c) : null;
  const w = cw(cards.length, tall ? vp.w : vp.w * 0.56, tall ? vp.h * 0.28 : vp.h - 210, tall);
  return (
    <div data-breaktray={cards.length} style={{ position: "fixed", inset: 0, zIndex: 56, display: "flex", flexDirection: "column", gap: 8, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, padding: "0 8px" }}>{head(left)}<b style={{ flex: 1, minWidth: 180, color: "#ffd34d", fontSize: 15.5, textAlign: tall ? "left" : "center" }}>{tall ? "使うカードをまとめて宣言" : "ブレイクされたシールド：使うカードをまとめて宣言"}{on > 1 && <span data-decln={on} style={{ display: "block", fontSize: 11.5, fontWeight: 600, color: "#cfd8f5" }}>宣言したあと、好きな順で1つずつ使います</span>}</b></div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", gap: 10, padding: "0 8px" }}>
        <div style={{ flex: tall ? "0 1 auto" : 1, minWidth: 0, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", ...(tall ? { maxHeight: "60%" } : {}) }}>
          <div style={{ margin: "auto", padding: 6, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center", alignItems: "flex-start" }}>
            {cards.map((x) => {
              const any = x.opts.some((o) => o.on);
              return (
                <div key={x.id} style={{ width: w, textAlign: "center", opacity: x.opts.length ? 1 : 0.55 }}>
                  <button data-brkcard={x.id} aria-pressed={any} aria-label={x.n} onClick={() => { setAt(x.id); if (x.opts.length === 1) onToggle(x.opts[0].k); }} style={{ display: "block", padding: 0, border: "none", background: "transparent", borderRadius: 6, cursor: "pointer", boxShadow: any ? "0 0 0 4px #ffd34d, 0 0 18px 4px rgba(255,211,77,.6)" : f === x ? "0 0 0 2px #9fb0dc" : "none", filter: x.opts.length && !any ? "brightness(.6)" : "none" }}><CardImage card={x.c} name={x.n} img={x.img} width={w} /></button>
                  {x.opts.map((o) => <button key={o.k} data-trig={o.k} aria-pressed={o.on} onClick={() => (setAt(x.id), onToggle(o.k))} style={{ width: "100%", minHeight: 40, marginTop: 7, padding: "2px 4px", borderRadius: 9, border: `1.5px solid ${o.on ? "#ffd34d" : "#6d7ba6"}`, background: o.on ? "#5a4305" : "#141c38", color: o.on ? "#ffd34d" : "#cfd8f5", fontSize: 12, fontWeight: 800, lineHeight: 1.25, fontFamily: "inherit", cursor: "pointer" }}>{o.l}<br />{o.on ? "使う" : "使わない"}</button>)}
                  {!x.opts.length && <div style={{ marginTop: 6, fontSize: 12 }}>手札に入ります</div>}
                </div>
              );
            })}
          </div>
        </div>
        {inf && (
          <div data-brktext={f.n} style={{ boxSizing: "border-box", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "9px 12px", borderRadius: 11, border: "1.5px solid #6f86cf", background: "#0f1838", fontSize: 13, lineHeight: 1.55, ...(tall ? { flex: "0 1 auto" } : { width: "36%", alignSelf: "center", maxHeight: "100%" }) }}>
            <b style={{ fontSize: 15 }}>{f.n}</b> <button onClick={() => onZoom({ c: f.c, n: f.n, img: f.img })} style={{ marginLeft: 6, minHeight: 30, padding: "0 10px", borderRadius: 7, border: "1px solid #6d7ba6", background: "transparent", color: "#cfd8f5", fontSize: 11.5, fontFamily: "inherit" }}>大きく見る</button>
            <div style={{ fontSize: 11.5, color: "#b9c6ea" }}>{inf.sub}</div>
            <KwText key={f.n} text={inf.text} style={{ marginTop: 3 }} />
          </div>
        )}
      </div>
      <ChooseBar btns={[{ l: "使わない", go: onNone }, { l: `宣言する（${on}枚）`, main: true, off: !on, go: onUse }, { l: "盤面を見る", go: onPeek }, { l: "墓地・マナ", go: onZones }]} style={{ position: "relative", flexShrink: 0 }} />
    </div>
  );
}

export const BreakShow = ({ cards, left, vp }) => {
  const tall = vp.h > vp.w, w = cw(cards.length, vp.w * 0.86, vp.h * (tall ? 0.24 : 0.5), tall);
  return (
    <div data-breakshow={cards.length} style={{ position: "fixed", inset: 0, zIndex: 31, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 9, pointerEvents: "none", animation: "dmBigK 1.7s ease forwards" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>{head(left)}<b style={{ padding: "6px 14px", borderRadius: 9, background: "rgba(8,11,22,.92)", color: "#ffd34d", fontSize: 14 }}>ブレイクされたシールド</b></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 9, justifyContent: "center", maxWidth: "94%" }}>{cards.map((x) => <span key={x.id} style={{ borderRadius: 7, boxShadow: "0 0 0 2px #5ec8ff, 0 0 20px rgba(94,200,255,.6)" }}><CardImage card={x.c} name={x.n} img={x.img} width={w} /></span>)}</div>
    </div>
  );
};

// S・トリガー・G・ストライクを使った時：画面いっぱいの字と大きいカード（約1秒。押す操作のじゃまはしない）
// list（12-25）：2つ以上をまとめて宣言した時は、全部のカードを並べて「同時に宣言！」を1回だけ
export const TrigCut = ({ title, sub, card, list, opp, ms, vp }) => {
  if (list) {
    const tall = vp.h > vp.w, n = list.length, row = Math.min(n, tall ? (n > 4 ? 3 : 2) : 6), rows = Math.ceil(n / row), lw = Math.round(Math.max(54, Math.min(170, (vp.w * 0.9) / row - 14, ((vp.h * (tall ? 0.62 : 0.56)) / rows - 26) / 1.4))), c1 = opp ? "#ff9d6e" : "#ffd34d", fs = Math.round(Math.min(vp.w * 0.085, vp.h * 0.12, 48));
    return (
      <div data-declcut={n} style={{ position: "fixed", inset: 0, zIndex: 58, overflow: "hidden", pointerEvents: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: tall ? 16 : 8, background: "radial-gradient(circle, rgba(20,16,44,.78), rgba(4,6,14,.95))", animation: `dmDeclBg ${ms}ms ease forwards` }}>
        <style>{"@keyframes dmDeclBg{0%{opacity:0}8%{opacity:1}86%{opacity:1}100%{opacity:0}}@keyframes dmDeclC{0%{transform:scale(.5);opacity:0}12%{transform:scale(1.06);opacity:1}20%,100%{transform:scale(1);opacity:1}}"}</style>
        <span style={{ fontSize: fs, fontWeight: 900, fontStyle: "italic", lineHeight: 1.1, textAlign: "center", color: c1, WebkitTextStroke: "2px #2a1405", paintOrder: "stroke fill", textShadow: "0 4px 10px rgba(0,0,0,.7)" }}>{title}{n === 1 ? "を宣言！" : <>{tall ? <br /> : " "}{n}つ同時に宣言！</>}</span>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, maxWidth: row * (lw + 14) + 4, animation: `dmDeclC ${ms}ms ease forwards` }}>
          {list.map((x, i) => <div key={i} style={{ width: lw, textAlign: "center" }}><span style={{ display: "block", borderRadius: 7, boxShadow: `0 0 0 3px ${c1}, 0 0 26px ${c1}` }}><CardImage card={x.c} name={x.n} img={x.img} width={lw} /></span><b style={{ display: "block", marginTop: 6, fontSize: 11.5, color: "#fff", whiteSpace: "nowrap" }}>{x.l}</b></div>)}
        </div>
        <b style={{ color: "#fff", fontSize: 13, padding: "0 12px", textAlign: "center", textShadow: "0 1px 4px #000" }}>{sub}</b>
      </div>
    );
  }
  const w = Math.round(Math.min(230, vp.h * 0.5, vp.w * 0.46)), g = Math.round(w * 0.7);
  const s = Math.round(Math.min(vp.w * 0.105, vp.h * 0.15, 66, vp.w > vp.h ? (vp.w / 2 - g - 34) / (title.length * 0.98) : 99)), col = opp ? "#ff9d6e" : "#ffd34d", big = { position: "absolute", fontSize: s, fontWeight: 900, fontStyle: "italic", lineHeight: 1.05, letterSpacing: ".04em", color: col, WebkitTextStroke: "2px #2a1405", paintOrder: "stroke fill", textShadow: `0 0 22px ${opp ? "rgba(255,110,60,.8)" : "rgba(255,190,40,.8)"}, 0 4px 10px rgba(0,0,0,.7)`, whiteSpace: "nowrap" };
  return (
    <div data-trigcut={title} style={{ position: "fixed", inset: 0, zIndex: 58, overflow: "hidden", pointerEvents: "none", background: "radial-gradient(circle, rgba(20,16,44,.72), rgba(4,6,14,.93))", animation: `dmTrigBg ${ms}ms ease forwards` }}>
      <style>{"@keyframes dmTrigBg{0%{opacity:0}10%{opacity:1}82%{opacity:1}100%{opacity:0}}@keyframes dmTrigC{0%{transform:translate(-50%,-50%) scale(.5)}14%{transform:translate(-50%,-50%) scale(1.06)}24%,100%{transform:translate(-50%,-50%) scale(1)}}@keyframes dmTrigL{0%{transform:translateX(-60px) rotate(-5deg);opacity:0}16%,100%{transform:none;transform:rotate(-5deg);opacity:1}}@keyframes dmTrigR{0%,12%{transform:translateX(60px) rotate(-5deg);opacity:0}30%,100%{transform:rotate(-5deg);opacity:1}}"}</style>
      {card && <span style={{ position: "absolute", left: "50%", top: "50%", borderRadius: 9, boxShadow: `0 0 0 4px ${col}, 0 0 50px ${col}`, animation: `dmTrigC ${ms}ms ease forwards` }}><CardImage card={card.c} name={card.n} img={card.img} width={w} /></span>}
      <span style={{ ...big, ...(vp.h > vp.w ? { left: "5%", top: `calc(50% - ${Math.round(w * 0.7) + s + 26}px)` } : { right: `calc(50% + ${g}px)`, top: "14%" }), animation: `dmTrigL ${ms}ms ease forwards` }}>{title}</span>
      <span style={{ ...big, fontSize: Math.round(Math.min(vp.w * 0.12, vp.h * 0.17)), ...(vp.h > vp.w ? { right: "6%", top: `calc(50% + ${Math.round(w * 0.7) + 14}px)` } : { left: `calc(50% + ${g}px)`, bottom: "15%" }), animation: `dmTrigR ${ms}ms ease forwards` }}>発動！</span>
      {sub && <b style={{ position: "absolute", left: 0, right: 0, bottom: "5%", textAlign: "center", color: "#fff", fontSize: 14, textShadow: "0 1px 4px #000" }}>{sub}</b>}
    </div>
  );
};
