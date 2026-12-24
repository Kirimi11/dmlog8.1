// このターンの回数の見せ方（2026-12-25）。数は turnCount.js の tallyOf（対戦の処理と同じ記録）から
import React from "react";
import { COUNTS, needLine } from "./turnCount.js";

const KIND = { gz: "G・ゼロ", red: "コスト", atk: "攻撃の条件", sum: "召喚の条件", in: "出す条件", oth: "条件" };
// カードを押した時・使う画面：そのカードの条件と、いまの回数
export function TurnLines({ needs, T, okOf, P, style }) {
  const L = (needs || []).filter((n) => KIND[n.why] && !n.nth).map((n) => ({ n, l: needLine(n, T, okOf && okOf(n)) })).filter((x) => x.l);
  if (!L.length) return null;
  return (
    <div data-turnlines="1" style={{ display: "grid", gap: 4, margin: "8px 0", ...style }}>
      {L.map(({ n, l }, i) => (
        <div key={i} data-turnline={n.key} data-ok={l.ok ? 1 : 0} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 8, padding: "6px 9px", borderRadius: 8, background: P.card, border: `1.5px solid ${l.ok ? "#35d07f" : P.line}`, fontSize: 12.5, color: P.text }}>
          <span style={{ fontSize: 10.5, color: P.sub, whiteSpace: "nowrap" }}>{KIND[n.why]}</span>
          <b>{l.t}</b>
          {l.d && <b style={{ fontSize: 12, color: l.ok ? "#2fae6b" : P.accent }}>{l.d}</b>}
        </div>
      ))}
    </div>
  );
}
// いつでも開ける一覧：デッキのカードが使う回数と、0より多い回数だけ
export function TurnPanel({ T, uses, cards, okOf, P, head }) {
  const keys = Object.keys(COUNTS).filter((k) => T[k] != null && (T[k] > 0 || (uses.has(k) && k[0] !== "o")));
  const cell = (k) => (
    <div key={k} data-turnkey={k} style={{ display: "flex", alignItems: "baseline", gap: 6, padding: "6px 9px", borderRadius: 8, background: P.card, border: `1px solid ${uses.has(k) ? P.accent : P.line}` }}>
      <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: P.sub }}>{COUNTS[k][0]}</span>
      <b style={{ fontSize: 17, color: P.text, fontVariantNumeric: "tabular-nums" }}>{COUNTS[k][1] ? T[k] : T[k] ? "あり" : "まだ"}</b>
      <span style={{ fontSize: 11, color: P.sub }}>{COUNTS[k][1]}</span>
    </div>
  );
  const sec = (t, ks) => ks.length > 0 && <div key={t} style={{ marginTop: 10 }}><b style={{ fontSize: 12.5, color: P.accent }}>{t}</b><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 6, marginTop: 4 }}>{ks.map(cell)}</div></div>;
  return (
    <div data-turnpanel="1">
      <b style={{ fontSize: 15, color: P.text }}>このターンの回数</b>
      <span style={{ marginLeft: 8, fontSize: 11.5, color: P.sub }}>{head}</span>
      {cards.length > 0 && <div style={{ marginTop: 10 }}><b style={{ fontSize: 12.5, color: P.accent }}>手札のカードの条件</b>{cards.map((c) => <div key={c.id} style={{ marginTop: 6, fontSize: 12.5, color: P.text }}>《{c.n}》<TurnLines needs={c.needs} T={c.T} okOf={(n) => okOf(c.id, n)} P={P} style={{ margin: "3px 0 0" }} /></div>)}</div>}
      {sec("自分", keys.filter((k) => k[0] !== "o"))}
      {sec("相手", keys.filter((k) => k[0] === "o"))}
      {!keys.length && !cards.length && <div style={{ marginTop: 10, fontSize: 12.5, color: P.sub }}>このターンは、まだ何も数えていません。</div>}
    </div>
  );
}
