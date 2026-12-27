// CSシミュレーターに混ぜる「自分の1人」の画面（12-27 ユーザー指示「csシミュの中に1個だけ自分のリストを混ぜて行う」）：
// 選ぶ一覧（待合画面と同じ DeckPickList）・分布の下の行・結果の欄。計算は csSim.js（withMe・meCoverage・meSummary）
import React from "react";
import { findCard } from "./cards.jsx";
import { cardZone } from "./deckrules.js";
import { DeckPickList } from "./DeckPickList.jsx";

const sum = (cs) => cs.reduce((n, x) => n + (+x.q || 0), 0);
const inMain = (db, cards) => (cards || []).filter((x) => { const c = findCard(db, x.n); return c && cardZone(c) === "main"; });
// 選べるデッキ：メインデッキがちょうど40枚のもの
export function meLists(db, lists) {
  return !db ? [] : (lists || []).map((l) => ({ id: l.id, name: l.name || "名前のないデッキ", cards: l.cards || [], main: sum(inMain(db, l.cards)) })).filter((l) => l.main === 40);
}

export function MePick({ P, btn, db, lists, all, cur, onPick, onClose }) {
  const rows = lists.map((l) => ({ id: l.id, name: l.name, total: sum(l.cards), main: l.main, preview: [...l.cards].sort((a, b) => b.q - a.q).slice(0, 3) }));
  return (
    <div role="dialog" aria-label="自分のデッキを選ぶ" onClick={(e) => (e.stopPropagation(), onClose())} style={{ position: "fixed", inset: 0, zIndex: 130, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, maxHeight: "80vh", overflowY: "auto", boxSizing: "border-box", background: P.bg, color: P.text, borderRadius: "14px 14px 0 0", padding: "12px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <b style={{ flex: 1 }}>自分のデッキを選ぶ</b>
          <button onClick={onClose} style={btn(false)}>閉じる</button>
        </div>
        <DeckPickList P={P} sbtn={btn} cardDb={db} cur={cur} rows={rows} onPick={onPick} />
        {!rows.length && <div style={{ fontSize: 13, lineHeight: 1.7 }}>{db ? "メインデッキが40枚のデッキがありません。「デッキ」の画面で作ると、ここで選べます。" : "カードの情報を読み込んでいます…"}</div>}
        {rows.length > 0 && all > rows.length && <div style={{ fontSize: 11.5, color: P.sub }}>メインデッキが40枚でない{all - rows.length}個は出していません。</div>}
      </div>
    </div>
  );
}

// 2. デッキとリスト の下に出す行。mix：withMe の答え、stale：保存したデッキが40枚でなくなった・消えた
export function MeRow({ P, btn, me, mix, decks, stale, busy, onOpen, onRemove, onPlay, noPlay }) {
  if (!me)
    return (
      <div style={{ borderTop: `1px solid ${P.line}`, marginTop: 6, paddingTop: 8 }}>
        <button onClick={onOpen} disabled={busy} style={btn(false)}>自分を1人混ぜる</button>
        <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4 }}>自分のデッキを持った1人を入れて、その人の成績を分けて出します。</div>
      </div>
    );
  const d = decks[mix.at];
  return (
    <div data-csme="1" style={{ border: `2px solid ${P.accent}`, borderRadius: 10, marginTop: 8, padding: "6px 8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
        <b style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>自分：{me.name}</b>
        <span>1人</span>
        <button onClick={onOpen} disabled={busy} style={{ ...btn(false), padding: "5px 10px", fontSize: 12 }}>変える</button>
        <button onClick={onRemove} disabled={busy} style={{ ...btn(false), padding: "5px 10px", fontSize: 12 }}>外す</button>
      </div>
      <div style={{ fontSize: 11.5, color: P.sub }}>
        {mix.scaled ? `大会のルールで決めた${mix.players}人のうちの1人として入れます。` : d ? `「${d.name}」${d.count}人のうち1人を、自分に入れ替えます（参加${mix.players}人のまま）。` : mix.players > mix.before ? `同じ種類のデッキがないので、1人足します（${mix.before}人 → ${mix.players}人）。` : `同じ種類のデッキがないので、1人足します（参加${mix.players}人のまま）。`}
        {stale ? "いまの保存デッキは40枚ではないか、消えているので、前に選んだ時のリストを使っています。" : ""}
      </div>
      <button data-csenter="1" onClick={onPlay} disabled={busy || !!noPlay} style={{ ...btn(true), marginTop: 6, opacity: busy || noPlay ? 0.45 : 1 }}>自分でプレイして参加</button>
      <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>{noPlay || "この大会に出て、自分の試合だけCPUと対戦します。"}</div>
    </div>
  );
}

const Match = ({ P, title, rows }) =>
  rows.length > 0 && (
    <div style={{ marginTop: 6 }}>
      <div style={{ fontSize: 11.5, color: P.sub }}>{title}</div>
      {rows.map((x) => (
        <div key={x.name} style={{ display: "flex", gap: 8, fontSize: 12.5 }}>
          <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{x.name}（{x.count}人）</span>
          <span>{x.w}勝{x.l}敗</span>
        </div>
      ))}
    </div>
  );
// 結果のいちばん上の欄。m：meSummary の答え
export function MeResult({ P, m, name, old }) {
  const cell = (label, v, sub) => (
    <div style={{ flex: 1, minWidth: 86 }}>
      <div style={{ fontSize: 11, color: P.sub }}>{label}</div>
      <b style={{ fontSize: 19, lineHeight: 1.3 }}>{v}</b>
      <div style={{ fontSize: 11, color: P.sub }}>{sub}</div>
    </div>
  );
  return (
    <div data-csmeresult="1" style={{ border: `2px solid ${P.accent}`, borderRadius: 10, padding: "8px 10px", margin: "8px 0" }}>
      <b style={{ overflowWrap: "anywhere" }}>{name}</b>
      {old && <div style={{ fontSize: 12, color: "#b5432e" }}>この後でリストが変わりました。もう一度「回す」を押してください。</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
        {cell("優勝", `${m.champ}%`, `五分なら${m.even.champ}%`)}
        {m.cut > 1 && cell("決勝進出", `${m.top}%`, `五分なら${m.even.top}%`)}
        {cell("予選の勝ち数", `${m.wins}勝`, `${m.rounds}回戦の平均`)}
      </div>
      <Match P={P} title="得意な相手" rows={m.good} />
      <Match P={P} title="苦手な相手" rows={m.bad} />
      {!m.good.length && !m.bad.length && <div style={{ fontSize: 12, marginTop: 6 }}>{m.games ? "まだ差の出ている相手はいません。" : "まだ自分の試合を測っていません。"}</div>}
      <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>
        {m.few ? `まだ${m.games}試合なので目安です。` : `${m.games}試合から計算しました。`}
        {m.rest > 0 ? `相手${m.people}人のうち${m.rest}人分は測っていないので、五分で計算しています${m.none ? `（${m.none}人はリストなし）` : ""}。` : ""}
        CPUがこのデッキを使った時の結果で、あなたのプレイではありません。
      </div>
    </div>
  );
}
