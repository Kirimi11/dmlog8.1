import React from "react";
// 案19：大会の中の1戦の見出し。相手のデッキを大きく、相手の名前と先後を小さく
export function RowHead({ m, icon, styles, turn }) {
  const sub = [m.opponentDeck ? m.opponent : "", turn].filter(Boolean).join("・");
  return (
    <>
      <span style={{ ...styles.rowOpponent, fontWeight: 700 }}>
        {icon && <img src={icon} alt="" style={{ ...styles.rowDeckIcon, marginRight: 4 }} />}
        {m.opponentDeck || m.opponent || <span style={styles.rowOpponentBlank}>相手のデッキ未記入</span>}
      </span>
      {sub && <span style={{ fontSize: 11.5, color: styles.rowDeck.color }}>{sub}</span>}
    </>
  );
}
