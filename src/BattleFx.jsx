// 12-25：シールドブレイクと、手札から捨てたカードの見せ方。見た目だけ（何を選ぶか・何枚かの決まりは SoloPlay のまま）
import React from "react";
import { CardImage } from "./cards.jsx";
import { PICK_TITLE, pickSay } from "./pickTell.js";
import { ChooseBar } from "./DuelBoard.jsx";
import { showW } from "./ShowView.jsx";
import { markBg } from "./markDefs.js";
import KwText from "./KwText.jsx";

// 攻撃する側が、ブレイクするシールドを選ぶ画面。list：shieldView.js の形、pick：選んだ番号（選んだ順）、n：ブレイクする数、opts：使うブレイカー能力
export function ShieldPick({ list, pick, n, title, sub, opts, tall, vp, back, exCol, onTog, btns, style }) {
  const w = showW(list.length, vp.w - 40, vp.h - (tall ? (vp.h < 620 ? 250 : 330) : 190), tall ? 118 : 128, 46);
  return (
    <div data-shpickview={list.length} style={{ position: "fixed", inset: 0, zIndex: 44, display: "flex", flexDirection: "column", gap: 8, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, textAlign: "center", padding: "4px 10px 0" }}>
        <b style={{ color: "#ffd34d", fontSize: tall ? 16.5 : 18 }}>{title}</b>
        <div style={{ fontSize: 12, color: "#b9c6ea" }}>{sub}</div>
        {opts && opts.length > 1 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 6 }}>{opts.map((o) => <button key={o.l} aria-pressed={o.on} onClick={o.go} style={{ minHeight: 40, padding: "4px 12px", borderRadius: 9, border: `1.5px solid ${o.on ? "#ffd34d" : "#46558a"}`, background: o.on ? "#26345f" : "transparent", color: o.on ? "#ffd34d" : "#cfd8f5", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>{o.l}</button>)}</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex" }}>
        <div style={{ margin: "auto", padding: 8, display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center" }}>
          {list.map((y, i) => {
            const k = pick.indexOf(i), c = y.stack[0], g = [...(y.stack.length > 1 ? [[`束${y.stack.length}`, markBg("shpile")]] : []), ...(y.castles.length ? [["城", markBg("shcas")]] : []), ...(y.ex != null ? [["EXライフ", exCol(y.exk)]] : [])];
            return (
              <button key={i} data-shpick={i} aria-pressed={k >= 0} aria-label={`左から${i + 1}つ目のシールド`} onClick={() => onTog(i)} style={{ width: w, padding: 0, border: "none", background: "transparent", color: "#fff", fontFamily: "inherit", cursor: "pointer" }}>
                <span style={{ position: "relative", display: "block", width: w, borderRadius: 8, boxShadow: k >= 0 ? "0 0 0 4px #ff6a4d, 0 0 24px rgba(255,106,77,.85)" : "0 0 0 2px #5ec8ff, 0 0 14px rgba(94,200,255,.45)" }}>
                  {c.n ? <CardImage card={c.c} name={c.n} img={c.art} width={w} /> : back(w)}
                  {k >= 0 && <b style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 46, height: 46, lineHeight: "46px", borderRadius: 23, background: "#e0452c", border: "2px solid #fff", fontSize: 24, animation: "dmRevealK .16s ease-out" }}>{k + 1}</b>}
                </span>
                <b style={{ display: "block", marginTop: 7, fontSize: 13, color: k >= 0 ? "#ffb0a0" : "#cfd8f5" }}>左から{i + 1}</b>
                {g.map(([t, bg]) => <span key={t} style={{ margin: "0 1px", padding: "0 6px", borderRadius: 7, background: bg, fontSize: 10.5, fontWeight: 800, lineHeight: "17px" }}>{t}</span>)}
              </button>
            );
          })}
        </div>
      </div>
      <ChooseBar count={n < list.length ? `${pick.length}/${n}` : ""} btns={btns} style={{ position: "relative", flexShrink: 0 }} />
    </div>
  );
}

// シールドが割れる欠片：割れた場所（盤面の中の位置）から短く散る。押す操作のじゃまはしない
const BITS = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.3, r = 0.8 + ((i * 37) % 10) / 12; return [Math.cos(a) * r, Math.sin(a) * r, (i * 73) % 360, 0.7 + ((i * 29) % 10) / 18]; });
export const Shards = ({ list }) => (
  <div data-shards={list.length} aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 32, pointerEvents: "none" }}>
    <style>{"@keyframes dmShardK{0%{opacity:0;transform:none}8%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--dr)) scale(.35)}}@keyframes dmCrackK{0%{opacity:1;transform:scale(.7)}100%{opacity:0;transform:scale(1.9)}}"}</style>
    {list.map((r, j) => {
      const s = Math.max(26, r.w), x = r.x + r.w / 2, y = r.y + r.h / 2;
      return (
        <span key={j} style={{ position: "absolute", left: x, top: y }}>
          <span style={{ position: "absolute", left: -s * 0.8, top: -s * 0.8, width: s * 1.6, height: s * 1.6, borderRadius: "50%", background: "radial-gradient(circle, #fff 0, rgba(130,215,255,.85) 35%, rgba(94,200,255,0) 70%)", animation: `dmCrackK .45s ease-out ${j * 90}ms both` }} />
          {BITS.map(([dx, dy, rot, z], i) => <span key={i} style={{ "--dx": `${Math.round(dx * s * 1.9)}px`, "--dy": `${Math.round(dy * s * 1.9)}px`, "--dr": `${rot}deg`, position: "absolute", left: -s * 0.16, top: -s * 0.2, width: s * 0.38 * z, height: s * 0.5 * z, background: "linear-gradient(135deg, #f2fbff, #67c9f5 60%, #2f7fb8)", clipPath: i % 2 ? "polygon(50% 0, 100% 100%, 0 70%)" : "polygon(0 0, 100% 35%, 40% 100%)", animation: `dmShardK .75s cubic-bezier(.2,.7,.4,1) ${j * 90}ms both` }} />)}
        </span>
      );
    })}
  </div>
);

// 手札から捨てたカード（墓地に置かれて、だれでも見える物だけ）：中央に大きく、約1秒で勝手に消える
export const DiscShow = ({ title, cards, vp, opp }) => {
  const tall = vp.h > vp.w, w = showW(cards.length, vp.w * 0.86, vp.h * (tall ? 0.42 : 0.72), tall ? 168 : 158, 60), col = opp ? "#ff9d6e" : "#a98bff";
  return (
    <div data-discshow={cards.length} style={{ position: "fixed", inset: 0, zIndex: 31, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, pointerEvents: "none", animation: "dmBigK 1.4s ease forwards" }}>
      <b style={{ padding: "6px 14px", borderRadius: 9, background: "rgba(8,11,22,.94)", border: `1.5px solid ${col}`, color: "#fff", fontSize: 14.5 }}>{title}</b>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", maxWidth: "94%" }}>{cards.map((x) => <span key={x.k} style={{ borderRadius: 8, boxShadow: `0 0 0 3px ${col}, 0 0 26px ${col}` }}><CardImage card={x.c} name={x.n} img={x.img} width={w} /></span>)}</div>
    </div>
  );
};

// 通れば勝つ攻撃（相手のシールドが0の時だけ）：相手の側が光り、「とどめ」と出す。相手の手札などには触れない
export const FinishMark = () => (
  <div data-finish="1" aria-hidden="true" style={{ position: "absolute", inset: 0, zIndex: 6, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "inherit", pointerEvents: "none" }}>
    <span className="dmPulse" style={{ position: "absolute", inset: 0, borderRadius: "inherit", boxShadow: "inset 0 0 0 3px #ff4d3d, inset 0 0 40px rgba(255,70,50,.75), 0 0 22px rgba(255,70,50,.7)" }} />
    <b style={{ position: "relative", padding: "0 22px 4px", fontSize: 38, fontStyle: "italic", letterSpacing: ".12em", lineHeight: 1.25, color: "#fff", WebkitTextStroke: "6px #b3140a", paintOrder: "stroke fill", textShadow: "0 0 18px #ff4d3d, 0 3px 8px #000", animation: "dmRevealK .2s ease-out" }}>とどめ</b>
  </div>
);

// ツインパクトをどちらで使うか：大きいカードと、上と下の能力・コスト（軽くなった後）を見くらべて押す
// faces：{ k, l 押す所の字, n 名前, cost（コストの表示）, why（何で軽くなったか）, sub, text, spell, go }
export function TwinPick({ title, card, faces, extra, tall, vp, onZoom, onClose, style }) {
  const w = Math.round(tall ? Math.min(170, vp.h * 0.17) : Math.min(230, (vp.h - 120) / 1.4, vp.w * 0.26));
  return (
    <div data-twinpick="1" style={{ position: "fixed", inset: 0, zIndex: 40, display: "flex", flexDirection: "column", gap: 8, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, textAlign: "center", padding: "4px 10px 0" }}><b style={{ color: "#ffd34d", fontSize: tall ? 15.5 : 17, lineHeight: 1.35 }}>{title}</b></div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", alignItems: tall ? "stretch" : "center", gap: tall ? 10 : 18, padding: "0 10px" }}>
        <span onClick={() => onZoom(card)} style={{ flexShrink: 0, alignSelf: "center", cursor: "pointer", borderRadius: 8, boxShadow: "0 0 0 2px #5ec8ff, 0 0 20px rgba(94,200,255,.5)" }}><CardImage card={card.c} name={card.n} img={card.img} width={w} /></span>
        <div style={{ flex: 1, minHeight: 0, minWidth: 0, ...(tall ? {} : { alignSelf: "stretch" }), display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, padding: 3 }}>
          {extra}
          {faces.map((f) => (
            <button key={f.k} data-twin={f.k} onClick={f.go} style={{ flex: "0 1 auto", minHeight: 92, display: "flex", flexDirection: "column", textAlign: "left", padding: "9px 12px", borderRadius: 11, border: `2px solid ${f.spell ? "#6f9bff" : "#e0a83c"}`, background: f.spell ? "#10214a" : "#33260f", color: "#fff", fontFamily: "inherit", cursor: "pointer", overflow: "hidden" }}>
              <span style={{ flexShrink: 0, alignSelf: "stretch", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><b style={{ padding: "3px 10px", borderRadius: 8, background: f.spell ? "#2f5fd0" : "#b57912", fontSize: 14.5 }}>{f.l}</b><span style={{ fontSize: 14, fontWeight: 700 }}>コスト {f.cost}</span>{f.why}</span>
              <span style={{ flexShrink: 0, marginTop: 5, fontSize: 14, fontWeight: 800 }}>{f.n}<span style={{ marginLeft: 8, fontSize: 11.5, fontWeight: 400, color: "#c3cdea" }}>{f.sub}</span></span>
              <span style={{ minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", alignSelf: "stretch", marginTop: 3, fontSize: 12.5, lineHeight: 1.5, fontWeight: 400, width: "100%" }}><KwText text={f.text || "能力はありません"} /></span>
            </button>
          ))}
        </div>
      </div>
      <ChooseBar btns={[{ l: "やめる（使わない）", go: onClose }]} style={{ position: "relative", flexShrink: 0 }} />
    </div>
  );
}

// 12-26：相手が選んだモード・宣言した数字や種族などを、まん中に大きく見せる（押さなくても進み、自動で消える。下の操作のじゃまはしない）
export const PickShow = ({ p, card, vp, onClose, st }) => {
  const tall = vp.h > vp.w, one = p.kind !== "効果", W = Math.min(tall ? 420 : 620, vp.w - 20), cw = Math.round(tall ? 112 : Math.min(150, vp.h * 0.36)), n = p.items.reduce((a, x) => a + String(x.t).length, 0), fs = n > 150 ? 13 : n > 80 ? 14.5 : 16;
  return (
    <div data-pickshow={p.kind} role="status" style={{ position: "fixed", inset: 0, zIndex: 11, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", animation: "dmFadeK .18s ease", ...st }}>
      <div style={{ position: "relative", boxSizing: "border-box", width: W, maxHeight: "86%", overflow: "hidden", display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, border: "2px solid #ff9d6e", background: "rgba(9,13,30,.95)", color: "#fff", boxShadow: "0 0 30px rgba(255,157,110,.45), 0 12px 30px rgba(0,0,0,.6)" }}>
        {card && <span style={{ flexShrink: 0, borderRadius: 8, boxShadow: "0 0 0 2px #ff9d6e" }}><CardImage card={card} name={p.n} width={cw} /></span>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ paddingRight: 34, fontSize: 12, lineHeight: 1.4, color: "#ffc9a8", fontWeight: 700 }}>《{p.n}》</div>
          <b style={{ display: "block", margin: "1px 0 7px", fontSize: 14.5, color: "#ffd34d" }}>相手が{PICK_TITLE[p.kind]}</b>
          {p.items.map((x, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: i ? 6 : 0, padding: one ? "4px 12px" : "7px 10px", borderRadius: 9, border: "1.5px solid #ffd34d", background: "linear-gradient(180deg,#31427f,#1c2852)", fontSize: one ? (String(x.t).length > 8 ? 20 : 30) : fs, fontWeight: 700, lineHeight: 1.45 }}>
              <span style={{ flex: 1, minWidth: 0 }}>{pickSay(p, x)}</span>
              {x.c > 1 && <span style={{ flexShrink: 0, padding: "2px 9px", borderRadius: 8, background: "#ffd34d", color: "#1b1405", fontSize: 18 }}>×{x.c}</span>}
            </div>
          ))}
        </div>
        <button onClick={onClose} aria-label="閉じる" style={{ position: "absolute", top: 0, right: 0, width: 44, height: 44, padding: 0, border: 0, background: "transparent", color: "#fff", fontSize: 20, pointerEvents: "auto", cursor: "pointer" }}>×</button>
      </div>
    </div>
  );
};
