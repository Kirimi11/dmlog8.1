import React from "react";
// 案37：初手ドローを引き直すたびに、「初動」に選んだカードが最初の5枚にあった回数を数える
const cost = (x) => parseInt((x.c && x.c.k) || "", 10);
export function DrawTally({ deck, starters, P }) {
  const seen = React.useRef({ deck: null, n: 0, hit: 0, key: "" });
  const picked = (starters || []).filter(Boolean);
  const key = picked.join("|");
  const isStart = (x) => (picked.length ? picked.includes(x.n) : cost(x) <= 2);
  const hand = deck.slice(5, 10);
  const ok = hand.filter(isStart);
  const s = seen.current;
  if (s.key !== key) Object.assign(s, { key, n: 0, hit: 0, deck: null });
  if (s.deck !== deck) { s.deck = deck; s.n++; if (ok.length) s.hit++; }
  const what = picked.length ? "初動" : "コスト2以下のカード";
  return (
    <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, fontSize: 13, lineHeight: 1.6 }}>
      <div>最初の5枚：{ok.length ? <b>{what}が{ok.length}枚あります</b> : <b style={{ color: "#e0614b" }}>{what}がありません</b>}</div>
      <div style={{ fontSize: 12, color: P.sub }}>
        {s.n}回引いて{s.hit}回あり（{Math.round((s.hit / s.n) * 100)}%）{picked.length ? "" : "。初動にしたいカードは「初動チェック」で選べます"}
      </div>
    </div>
  );
}
