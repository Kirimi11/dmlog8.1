// 不具合を報告する画面（デッキ機能を開いた端末から上）。何が送られるかを、送る前に見せる。
import React, { useMemo, useState } from "react";
import { palette } from "../cards.jsx";
import { KINDS, TEXT_MAX, buildReport, recentCards, sceneText, unpack } from "./reportCore.js";
import { collect, appVer } from "./source.js";
import { sendReport } from "./api.js";

const ERR = {
  limit: "短い時間に何回も送られたので、しばらく受け付けられません。時間をおいてください。",
  full: "いま報告がいっぱいで受け付けられません。時間をおいてください。",
  locked: "報告は、デッキ機能を開いた端末だけが送れます。設定の「デッキ機能」を確かめてください。",
  off: "いまは報告を受け付けていません。",
  big: "送る量が大きすぎます。「盤面と操作も送る」を外すと送れます。",
  net: "送れませんでした。電波のよい所で、もう一度押してください。",
};

export default function ReportSheet({ preset = {}, onClose }) {
  const P = palette();
  const [got] = useState(() => collect()); // 開いた時の場面。書いているあいだに盤面が進んでも変わらない
  const cards = useMemo(() => recentCards(got.src), [got]);
  const [kind, setKind] = useState(preset.kind || "");
  const [card, setCard] = useState("");
  const [text, setText] = useState("");
  const [board, setBoard] = useState(true);
  const [look, setLook] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const make = () => buildReport({ kind: kind || "other", text, card, src: got.src, cpuSrc: got.cpuSrc, withBoard: board, errors: got.errors, ver: appVer(), ua: navigator.userAgent, w: window.innerWidth, h: window.innerHeight });
  const send = async () => {
    if (!kind) return setMsg("何が起きたかを1つ選んでください。");
    if (busy) return;
    setBusy(true);
    setMsg("");
    const r = await sendReport(make());
    setBusy(false);
    if (r.ok) return setDone(true);
    setMsg(ERR[r.error] || ERR.net);
  };
  const chip = (on) => ({ padding: "8px 12px", minHeight: 40, borderRadius: 20, border: `1.5px solid ${on ? P.accent : P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  const input = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" };
  const head = { fontSize: 13.5, fontWeight: 800, margin: "16px 0 7px" };
  const sub = { fontSize: 12, color: P.sub, lineHeight: 1.6 };
  const plain = { padding: "7px 12px", minHeight: 36, borderRadius: 16, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" };
  const seen = look ? preview(make()) : [];
  return (
    <div onClick={busy ? undefined : onClose} style={{ position: "fixed", inset: 0, zIndex: 100000, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="不具合を報告する" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, maxHeight: "calc(var(--vh, 1dvh) * 88)", overflowY: "auto", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", padding: "14px 16px calc(var(--sa-bottom, env(safe-area-inset-bottom, 0px)) + 16px)", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <b style={{ flex: 1, fontSize: 17 }}>不具合を報告する</b>
          <button onClick={onClose} disabled={busy} style={plain}>閉じる</button>
        </div>
        {done ? (
          <div style={{ padding: "26px 0 10px", textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>報告を送りました</div>
            <div style={{ ...sub, marginTop: 6 }}>ありがとうございます。確かめて、順に直していきます。</div>
          </div>
        ) : (
          <>
            <div style={head}>何が起きましたか？</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {KINDS.map(([k, l]) => (
                <button key={k} aria-pressed={kind === k} onClick={() => (setKind(k), setMsg(""))} style={chip(kind === k)}>{l}</button>
              ))}
            </div>
            <div style={head}>どのカードですか？（わかれば）</div>
            {cards.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 7 }}>
                {cards.map((n) => (
                  <button key={n} aria-pressed={card === n} onClick={() => setCard(card === n ? "" : n)} style={{ ...chip(card === n), padding: "6px 10px", minHeight: 34, fontSize: 12 }}>{n}</button>
                ))}
              </div>
            )}
            <input value={card} onChange={(e) => setCard(e.target.value)} maxLength={60} placeholder="カードの名前" aria-label="カードの名前" style={input} />
            <div style={head}>どうなりましたか？（ひとことで大丈夫）</div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={TEXT_MAX} rows={3} placeholder="例：破壊した時の効果が出なかった" aria-label="どうなったか" style={{ ...input, resize: "vertical", lineHeight: 1.5 }} />
            <div style={{ ...sub, marginTop: 4 }}>名前や連絡先は書かないでください。</div>
            <div style={{ marginTop: 14, padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card }}>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                <b>送るもの：</b>上に書いたこと、アプリの版、端末の種類と画面の大きさ、エラーの記録
                {got.src && board ? "、自分の盤面・手札・山札、見えている相手の盤面、直前の操作、デッキのカード名" : ""}
                {got.src && got.cpuSrc && board ? "、CPU側の盤面" : ""}
                <br />
                <b>送らないもの：</b>名前、デッキの名前、戦績、合言葉、引き継ぎコード
                <br />
                DmLogを作っている人と、直すのに使うAI（Claude）が読みます。
              </div>
              {got.src && (
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 13, fontWeight: 700 }}>
                  <input type="checkbox" checked={board} onChange={(e) => setBoard(e.target.checked)} style={{ width: 20, height: 20 }} />
                  盤面と操作も送る（直しやすくなります）
                </label>
              )}
              <button onClick={() => setLook(!look)} aria-expanded={look} style={{ ...plain, marginTop: 8 }}>{look ? "中身をしまう" : "送る中身を見る"}</button>
              {look && seen.map(([h, l], i) => (
                <div key={i} style={{ marginTop: 8, fontSize: 11.5, lineHeight: 1.6, wordBreak: "break-word" }}>
                  <b>{h}</b>
                  {l.map((x, j) => <div key={j} style={{ color: P.sub }}>{x}</div>)}
                </div>
              ))}
            </div>
            {msg && <div role="status" style={{ marginTop: 10, fontSize: 13, color: P.accent, fontWeight: 700 }}>{msg}</div>}
            <button onClick={send} disabled={busy} style={{ width: "100%", minHeight: 48, marginTop: 12, borderRadius: 12, border: "none", background: P.accent, color: "#fff", fontSize: 16, fontWeight: 800, fontFamily: "inherit", opacity: busy ? 0.6 : 1, cursor: "pointer" }}>{busy ? "送っています…" : "報告を送る"}</button>
          </>
        )}
      </div>
    </div>
  );
}

// 送る中身そのもの（作った報告から読み直して見せる）
export function preview(r) {
  const out = [["そのほか", [`版：${r.ver}`, `端末：${r.dev}・${r.size}`, ...(r.text ? [`ひとこと：${r.text}`] : []), ...r.errors.map((e) => `エラー：${e.m}`)]]];
  if (r.board) {
    const b = unpack(JSON.parse(r.board));
    out.push(...sceneText(b.me));
    if (b.me && b.me.deck) out.push(["デッキ", [b.me.deck.map((d) => `${d.n}×${d.q}`).join("、")]]);
    if (b.cpu) out.push(...sceneText(b.cpu).map(([h, l]) => [`CPU側：${h}`, l]));
  }
  return out;
}
