// 12-27：ブロックするかを選ぶ画面（盤面を暗くして、ブロックできるクリーチャーと攻撃しているクリーチャーだけ明るく残す）の、題・ボタン・カードの文の窓。
// ここは見た目と置き場所だけ。だれがブロックできるか・ブロックの処理は SoloPlay（canBlock・block・vsTake）
import React, { useLayoutEffect, useRef, useState } from "react";
import KwText from "./KwText.jsx";
import { RecvList, safeNow } from "./FieldPop.jsx";
import { blockPlace } from "./blockPlace.js";
import { vw, vh, rectIn } from "./rotate.js";

const base = { pointerEvents: "auto", fontFamily: "inherit", fontWeight: 800, color: "#fff", whiteSpace: "nowrap", touchAction: "manipulation" };
// 押せない時も、後ろのカードが透けないようにぬりつぶす
const big = (blue, off) => ({ ...base, flex: "1 1 0", minWidth: 0, maxWidth: 220, minHeight: 50, padding: "6px 8px", borderRadius: 12, fontSize: 16, cursor: off ? "default" : "pointer", ...(off ? { border: "1.5px solid #55659a", background: "#1a2342", color: "#8391bd" } : blue ? { border: "1.5px solid #9fc0ff", background: "linear-gradient(180deg,#3f73ea,#1d3a8c)" } : { border: "1.5px solid #fff", background: "linear-gradient(180deg,#eef1f8,#b9c1d3)", color: "#1b2338" }) });
const sub = (hot) => ({ ...base, minHeight: 44, padding: "4px 10px", borderRadius: 10, fontSize: 12.5, cursor: "pointer", border: hot ? "1.5px solid #ffd34d" : "1px solid #6d7ba6", background: "rgba(18,24,44,.96)", color: hot ? "#ffe08a" : "#fff" });

// side：小さいボタン（盤面を見る など）。横は右の列に縦に、縦は大きいボタンの上に並べる
export function BlockBar({ tate, title, why, count, no, yes, side, fixT, fixB, right, colW }) {
  const small = side.map((b) => <button key={b.l} data-blkside={b.l} onClick={b.go} style={{ ...sub(b.hot), ...(tate ? {} : { width: "100%", whiteSpace: "normal", lineHeight: 1.2, fontSize: 11.5, padding: "4px 4px" }) }}>{b.l}</button>);
  return (
    <>
      <div data-blktop="1" style={{ position: tate ? "fixed" : "absolute", left: 0, right: 0, top: tate ? fixT : 0, zIndex: 9, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
        <div data-blktitle="1" style={{ maxWidth: "94%", boxSizing: "border-box", padding: tate ? "7px 22px 8px" : "3px 22px 5px", borderRadius: 9, background: "rgba(8,11,22,.94)", borderBottom: "2px solid #ffd34d", color: "#fff", textAlign: "center" }}>
          <b style={{ display: "block", fontSize: tate ? 18 : 16, lineHeight: 1.3, color: "#ffe08a" }}>{title}</b>
          <span style={{ display: "block", fontSize: tate ? 12.5 : 11.5, lineHeight: 1.35 }}>{why}</span>
        </div>
      </div>
      {!tate && <div data-blkbar="side" style={{ position: "absolute", right: -right, width: colW, bottom: 6, zIndex: 9, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none" }}>{small}</div>}
      <div data-blkbar="main" style={{ position: tate ? "fixed" : "absolute", left: 0, right: 0, bottom: tate ? fixB : 4, zIndex: 9, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: tate ? "0 12px" : 0, boxSizing: "border-box", pointerEvents: "none" }}>
        {tate && <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 7 }}>{small}</div>}
        <b data-blkcount="1" style={{ padding: "1px 20px 2px", borderRadius: "9px 9px 3px 3px", background: "rgba(8,11,22,.94)", borderTop: "1.5px solid #ffd34d", color: "#ffd34d", fontSize: 16, lineHeight: 1.35, fontVariantNumeric: "tabular-nums" }}>{count}</b>
        <div style={{ display: "flex", justifyContent: "center", gap: 12, width: "100%" }}>
          <button data-blkno="1" onClick={no.go} disabled={no.off} style={big(false, no.off)}>{no.l}</button>
          <button data-blkyes="1" onClick={yes.go} disabled={yes.off} style={big(true, yes.off)}>ブロックする</button>
        </div>
      </div>
    </>
  );
}

// 選んだクリーチャーの文。盤面のカードを選び直せるように、ほかのブロックできるカードを避けて置く
export function BlockInfo({ id, tall, name, line, cost, text, recv, onName, onZoom, others }) {
  const el = useRef(null), last = useRef(""), [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const f = () => {
      const q = (x) => { const e = document.querySelector(x); return e ? rectIn(e.getBoundingClientRect()) : null; }, B = '[data-zone="battle"]';
      const card = q(`${B} .dmCard[data-cid="${id}"]`), box = el.current;
      if (!card || !box) return;
      const bar = q('[data-blkbar="main"]'), body = box.querySelector("[data-poptext]"), nat = Math.ceil(box.offsetHeight - body.offsetHeight + body.scrollHeight);
      const btns = [...document.querySelectorAll('[data-blkbar] button,[data-blkcount]')].map((e) => rectIn(e.getBoundingClientRect()));
      const keep = [{ r: card, w: 9 }, ...others.map((x) => q(`${B} .dmCard[data-cid="${x}"]`)).filter(Boolean).map((r) => ({ r, w: 6 })), ...btns.map((r) => ({ r, w: 9 })), ...[q("[data-blkfoe]")].filter(Boolean).map((r) => ({ r, w: 5 })), ...[q("[data-blktitle]")].filter(Boolean).map((r) => ({ r, w: 3 }))];
      const v = blockPlace({ tall, W: vw(), H: vh(), s: safeNow(), card, own: q(B), keep, bar: bar ? bar.top : vh() - 8, nat }), k = JSON.stringify(v);
      if (k !== last.current) { last.current = k; setPos(v); }
    };
    f();
    const t = setTimeout(f, 260); // カードが大きくなる動きの後
    window.addEventListener("resize", f);
    return () => (clearTimeout(t), window.removeEventListener("resize", f));
  }, [id, tall, text, others.join()]);
  return (
    <div ref={el} data-blkinfo={id} role="dialog" aria-label={`${name}の文`} style={{ position: "fixed", zIndex: 28, display: "flex", flexDirection: "column", boxSizing: "border-box", borderRadius: 12, border: "1.5px solid #6f9bff", background: "#0f1838", boxShadow: "0 6px 22px rgba(0,0,0,.6)", overflow: "hidden", color: "#fff", visibility: pos ? "visible" : "hidden", width: 280, ...(pos || {}) }}>
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "5px 6px 5px 10px", background: "rgba(74,98,176,.45)" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: "block", fontSize: 14, lineHeight: 1.25 }}>{name}</b>
          <span style={{ display: "block", fontSize: 11, color: "#b9c6ea", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cost != null ? `コスト${cost}　` : ""}{line}</span>
        </div>
        <button onClick={onZoom} style={{ ...sub(false), flexShrink: 0, minHeight: 40, fontSize: 12 }}>カードを見る</button>
      </div>
      <div data-poptext="1" style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "7px 10px 9px", fontSize: 12.5, lineHeight: 1.5 }}>
        {recv.length > 0 && <RecvList list={recv} onName={onName} style={{ marginBottom: 8 }} />}
        <KwText text={text || "能力はありません"} />
      </div>
    </div>
  );
}
