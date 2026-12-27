// 待合画面のデッキ選び（カードの絵つきの一覧。12-27 ユーザー指示「CPUのデッキも自分のデッキと同じように」）：自分のデッキとCPUのデッキの両方で、この1つを使う
// rows：[{ id, name, total, main, preview:[{n}], hide：中身を見せない（？の絵）, note：枚数のかわりの字, foot：下に付ける物 }]
import React from "react";
import { CardImage, findCard } from "./cards.jsx";

export function DeckPickList({ P, sbtn, rows, cur, cardDb, onPick, onEdit }) {
  return rows.map((d) => {
    const ok = d.hide || d.main >= 10;
    return (
      <div key={d.id} data-deckrow={d.id} style={{ marginBottom: 6 }}>
        <div style={{ display: "flex", gap: 6, alignItems: "stretch" }}>
          <button
            disabled={!ok}
            onClick={() => onPick(d.id)}
            style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: `${d.id === cur ? 2 : 1}px solid ${d.id === cur ? P.accent : P.line}`, background: P.card, color: P.text, textAlign: "left", fontFamily: "inherit", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.45 }}
          >
            <div style={{ display: "flex", gap: 2 }}>
              {d.hide
                ? [0, 1, 2].map((i) => <span key={i} aria-hidden="true" style={{ width: 28, height: 39, borderRadius: 4, border: `2px solid ${P.accent}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 900, color: P.accent }}>？</span>)
                : d.preview.map((x) => <CardImage key={x.n} card={cardDb ? findCard(cardDb, x.n) : null} name={x.n} width={28} />)}
            </div>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block", fontSize: 13.5 }}>{d.name}</b>
              <span style={{ fontSize: 11, color: P.sub }}>
                {d.note || `${d.total}枚`}{ok ? "" : "（メインデッキが10枚未満なので使えません）"}
                {d.id === cur ? "・使用中" : ""}
              </span>
            </span>
          </button>
          {onEdit && !d.hide && (
            <button onClick={() => onEdit(d.id)} style={sbtn(false, { borderRadius: 10 })}>
              編集
            </button>
          )}
        </div>
        {d.foot}
      </div>
    );
  });
}
