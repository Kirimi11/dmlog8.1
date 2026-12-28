// 12-28：何回でも「上から見て、好きな順で下に置く」ができる時に、山札を並べかえる画面。できる並びの決まりは deckArr.js
import React, { useState } from "react";
import { CardImage } from "./cards.jsx";
import { arrNext, arrKind } from "./deckArr.js";
export default function DeckArr({ deck, cards, k, P, sbtn, onGo, onClose, style }) {
  const [pick, setPick] = useState([]), can = new Set(arrNext(deck, k, pick)), kind = arrKind(deck.length, k), nm = (id) => (cards[id] || {}).n || "カード";
  return (
    <div data-deckarr={kind} style={{ background: P.card, color: P.text, border: `2px solid ${P.accent}`, borderRadius: 14, padding: 12, boxSizing: "border-box", boxShadow: "0 6px 22px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", fontSize: 12.5, ...style }}>
      <b style={{ fontSize: 15 }}>上に置きたいカードを、上から順に押してください</b>
      <div style={{ color: P.sub, lineHeight: 1.5, margin: "4px 0 8px" }}>{kind === "all" ? "選ばなかったカードは、いまの並びのまま下に残ります。" : kind === "group" ? `山札が${k}の倍数なので、同じ${k}枚の組の中だけ並べかえられます。` : "1枚だけ選べます。"}</div>
      <div style={{ overflowY: "auto", minHeight: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", gap: 6 }}>
        {deck.map((id) => { const i = pick.indexOf(id), on = i >= 0, c = cards[id] || {}; return (
          <button key={id} data-arrcard={nm(id)} aria-pressed={on} disabled={!on && !can.has(id)} onClick={() => setPick(on ? pick.slice(0, i) : [...pick, id])} style={{ position: "relative", border: `2px solid ${on ? P.accent : P.line}`, borderRadius: 9, padding: 4, background: "transparent", color: P.text, fontFamily: "inherit", fontSize: 10.5, lineHeight: 1.25, opacity: on || can.has(id) ? 1 : 0.35, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, overflowWrap: "anywhere", cursor: "pointer" }}>
            <CardImage card={c.c} name={nm(id)} img={c.art} width={48} />{nm(id)}
            {on && <span style={{ position: "absolute", top: 2, left: 2, minWidth: 22, height: 22, lineHeight: "22px", borderRadius: 11, background: P.accent, color: "#fff", fontWeight: 700, fontSize: 13 }}>{i + 1}</span>}
          </button>
        ); })}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 10 }}>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44 })}>戻る</button>
        <button onClick={() => setPick([])} disabled={!pick.length} style={sbtn(false, { minHeight: 44, opacity: pick.length ? 1 : 0.4 })}>選び直す</button>
        <button data-arrgo="1" disabled={!pick.length} onClick={() => onGo(pick)} style={sbtn(true, { minHeight: 44, padding: "8px 18px", opacity: pick.length ? 1 : 0.4 })}>この順にする</button>
      </div>
    </div>
  );
}
