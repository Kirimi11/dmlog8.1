// 観戦：対戦している人の側（12-26）。頼まれた時の「許可する・断る」と、いつも見える「観戦 N人」、止めるボタン。相手と自分の2人とも許可した人だけが見られる
import React, { useState } from "react";
import { Eye } from "lucide-react";
export const watchOn = (l) => (l || []).filter((x) => x.p1 && x.p2);
export function watchStep(l, m) {
  const rest = l.filter((x) => x.wid !== m.wid), old = l.find((x) => x.wid === m.wid) || { wid: m.wid, n: String(m.n || "").slice(0, 12), p1: false, p2: false };
  if (m.k === "off") return rest;
  if (m.k === "ask") return [...rest, { ...old, p1: false, p2: false }];
  if (m.k === "on") return [...rest, { ...old, p1: true, p2: true }];
  if (m.k === "half" && (m.by === "p1" || m.by === "p2")) return [...rest, { ...old, [m.by]: true }];
  return l;
}
// 盤面と待合画面に出す小さい札（観戦を頼んだ人がいる間だけ）
export function WatchChip({ list, seat, P, onOpen, style }) {
  if (!list.length) return null;
  const on = watchOn(list).length, wait = !on && list.some((x) => x[seat]);
  return (
    <button data-watch="chip" onClick={onOpen} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 3, height: 22, padding: "0 8px", borderRadius: 11, border: `1px solid ${on ? "#1f6f8b" : P.line}`, background: on ? "#1f6f8b" : P.card, color: on ? "#fff" : P.text, fontSize: 11, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer", pointerEvents: "auto", ...style }}>
      <span aria-hidden="true" style={{ position: "absolute", inset: "-9px -6px" }} />
      <Eye size={12} />{wait ? "観戦：相手の許可待ち" : `観戦 ${on}人`}
    </button>
  );
}
// 頼まれた時の窓と、観戦している人の一覧
export default function WatchBox({ list, seat, P, onAns, open, setOpen }) {
  const [busy, setBusy] = useState("");
  const ask = list.filter((x) => !x[seat]);
  const go = async (x, ok) => { setBusy(x.wid); try { await onAns(x, ok); } finally { setBusy(""); } };
  const btn = (main) => ({ flex: 1, minHeight: 44, borderRadius: 10, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" });
  const box = { position: "fixed", zIndex: 62 /* 待合画面（50）・勝ち負け（58）より上 */, left: "50%", transform: "translateX(-50%)", top: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 8px)", width: "min(420px, calc(var(--vw, 1vw) * 100 - 20px))", boxSizing: "border-box", padding: "12px 14px", borderRadius: 14, background: P.bg, color: P.text, border: `2px solid ${P.accent}`, boxShadow: "0 8px 26px rgba(0,0,0,.35)", fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif" };
  return (
    <>
        {ask.length > 0 && !open && (
          <div data-watch="ask" role="alertdialog" aria-label="観戦の希望" style={box}>
            <div style={{ fontSize: 15, fontWeight: 800, overflowWrap: "anywhere" }}>「{ask[0].n}」さんが観戦したいそうです</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.6, margin: "4px 0 10px" }}>2人とも許可すると、お互いの手札もこの人に見えます。だれか分からない時は断ってください。{ask[0].p1 || ask[0].p2 ? "相手は許可しました。" : ""}</div>
            <div style={{ display: "flex", gap: 8 }}><button disabled={!!busy} onClick={() => go(ask[0], false)} style={btn(false)}>断る</button><button disabled={!!busy} onClick={() => go(ask[0], true)} style={btn(true)}>許可する</button></div>
          </div>
        )}
        {open && (
          <div data-watch="list" style={box}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}><b style={{ flex: 1, fontSize: 15 }}>観戦している人</b><button onClick={() => setOpen(false)} style={{ ...btn(false), flex: "none", minHeight: 36, padding: "0 12px", fontSize: 13 }}>閉じる</button></div>
            {!list.length && <div style={{ fontSize: 13 }}>いまはいません</div>}
            {list.map((x) => (
              <div key={x.wid} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: `1px solid ${P.line}`, fontSize: 14 }}>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}><b>{x.n}</b><span style={{ fontSize: 12, color: P.sub }}>　{x.p1 && x.p2 ? "お互いの手札が見えています" : x[seat] ? "相手の許可を待っています" : "まだ許可していません"}</span></span>
                {!x[seat] && <button disabled={!!busy} onClick={() => go(x, true)} style={{ ...btn(true), flex: "none", minHeight: 38, padding: "0 12px", fontSize: 13 }}>許可する</button>}
                <button disabled={!!busy} onClick={() => go(x, false)} style={{ ...btn(false), flex: "none", minHeight: 38, padding: "0 12px", fontSize: 13 }}>{x[seat] ? "止める" : "断る"}</button>
              </div>
            ))}
            <div style={{ fontSize: 11.5, color: P.sub, marginTop: 8, lineHeight: 1.6 }}>どちらか1人が止めると、その人にはすぐ見えなくなります。シールドと山札の中身は、観戦している人にも見えません。</div>
          </div>
        )}
    </>
  );
}
