// デッキを1つ選ぶ下からの画面（リプレイの途中から・好きな盤面で練習）。fit：似ている順に並べる時の 0〜1 の数
import React, { useMemo, useState } from "react";
import PageBox, { OnBack } from "./PageBox.jsx";
import { normCard, CardImage, findCard } from "./cards.jsx";
import { nickNames } from "./cardNick.js"; // カードの呼び名（略称）
import { allDecks } from "./sceneGo.js";

// 一覧から選ぶ画面は、1つのページで開く。下の Bottom（下からの小さい窓）は、盤面を見ながら使う物だけ
export const PickPage = ({ P, title, onClose, children, right }) => <PageBox P={P} title={title} onBack={onClose} right={right} z={330} attrs={{ "data-sheet": "1" }}>{children}</PageBox>;
export const Bottom = ({ P, title, onClose, children, tall, right }) => (
  <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 330, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end", justifyContent: "center", color: P.text }}>
    <OnBack f={onClose} />
    <div data-sheet="1" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 640, height: tall ? "82%" : "auto", maxHeight: "82%", display: "flex", flexDirection: "column", background: P.bg, borderRadius: "16px 16px 0 0", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px 6px", flexShrink: 0 }}>
        <b style={{ flex: 1, minWidth: 0, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</b>{right}
        <button onClick={onClose} style={btn(P)}>閉じる</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "4px 12px calc(env(safe-area-inset-bottom, 0px) + 16px)" }}>{children}</div>
    </div>
  </div>
);
export const btn = (P, on, o) => ({ minHeight: 44, padding: "0 12px", borderRadius: 10, fontSize: 13.5, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, ...o });

export default function DeckPick({ P, db, title, note, fit, onPick, onClose }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => { const l = allDecks().map((d) => ({ ...d, f: fit ? fit(d.cards) : 0 })); return fit ? l.sort((a, b) => b.f - a.f) : l; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const k = normCard(q.trim()), nick = k ? nickNames(q).map(normCard) : [], shown = k ? list.filter((d) => normCard(d.name).includes(k) || d.cards.some(([n]) => normCard(n).includes(k) || nick.includes(normCard(n)))) : list;
  return (
    <PickPage P={P} title={title} onClose={onClose}>
      {note && <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.6, marginBottom: 8 }}>{note}</div>}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="デッキ名・カード名でさがす" aria-label="デッキをさがす" style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", marginBottom: 8, borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
      {shown.map((d) => (
        <button key={d.id} data-deckpick="1" onClick={() => onPick(d)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 60, padding: "6px 10px", marginBottom: 6, borderRadius: 12, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
          {[...d.cards].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => <CardImage key={n} card={findCard(db, n)} name={n} width={32} />)}
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14, lineHeight: 1.4 }}>{d.name}</b><span style={{ fontSize: 12, color: P.sub }}>{d.cards.reduce((a, [, x]) => a + x, 0)}枚{fit && d.f > 0 ? `・見えたカードの${Math.round(d.f * 100)}%が入っている` : ""}</span></span>
        </button>
      ))}
      {!shown.length && <div style={{ fontSize: 13, color: P.sub, padding: "12px 0" }}>{list.length ? "合うデッキがありません" : "先に「デッキ作成」でデッキを作ってください"}</div>}
    </PickPage>
  );
}
