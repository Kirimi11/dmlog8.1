// ループを行うと何が得られるか（12-28）。紙の対戦と同じ順：始まりの盤面 → 得られる結果 → 回す。文と数は loopShow.js、置き場所は SoloPlay.jsx
import React, { useState } from "react";
import { sumText, ZONES, freeText } from "./loopShow.js";
import { CardImage } from "./cards.jsx";

export const LoopHead = ({ S, size = 14 }) => (S ? <b data-loophead={S.kind} style={{ display: "block", fontSize: size, lineHeight: 1.35 }}>{S.head}</b> : null);
// 前 → 後の数
export const LoopRows = ({ S, P }) => (S && S.rows.length ? (
  <div data-looprows={S.rows.length} style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 12.5, lineHeight: 1.5 }}>
    {S.rows.map((r) => <span key={r.l} style={{ whiteSpace: "nowrap" }}><span style={{ color: P.sub }}>{r.l} </span>{r.from} → <b style={{ color: P.accent }}>{r.to}</b></span>)}
  </div>
) : null);
const Lab = ({ P, children }) => <div style={{ fontSize: 11, fontWeight: 700, color: P.sub, margin: "2px 0" }}>{children}</div>;
// 始まりの盤面：ループで使うカードだけを、場・手札・マナ・墓地に分けて。small：一覧の中（絵は小さく、名前は横）
export function LoopStartBoard({ ex, P, pic, small }) {
  if (!ex) return null;
  const st = ex.st, zs = ZONES.filter(([z]) => st[z].length), f = freeText(st), txt = [f && ["マナ", f], ...(st.deck.length ? [["山札", st.deck.join("、")]] : [])].filter(Boolean);
  if (!zs.length && !txt.length) return null;
  const card = (x, i) => {
    const c = (pic && pic(x.n)) || null, nm = <>{x.n}{x.c ? <b> ×{x.c}</b> : null}{x.u && x.u.length ? <span style={{ color: P.sub }}>（下に{x.u.join("・")}）</span> : null}</>;
    return small ? (
      <span key={i} data-loopcard={x.n} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, lineHeight: 1.3 }}><CardImage card={c} name={x.n} width={20} /><span>{nm}</span></span>
    ) : (
      <span key={i} data-loopcard={x.n} style={{ width: 76, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 10.5, lineHeight: 1.25, textAlign: "center", overflowWrap: "anywhere" }}><CardImage card={c} name={x.n} width={48} /><span>{nm}</span></span>
    );
  };
  const row = (k, t, body) => <div key={k} data-loopzone={k} style={{ display: "flex", gap: 6, alignItems: small ? "baseline" : "flex-start", marginBottom: small ? 2 : 4 }}><span style={{ flex: "0 0 38px", fontSize: 11, color: P.sub, paddingTop: small ? 0 : 2 }}>{t}</span>{body}</div>;
  return (
    <div data-loopboard={small ? "small" : "1"}>
      <Lab P={P}>始まりの盤面</Lab>
      {zs.map(([z, t]) => row(z, t, <span style={{ display: "flex", flexWrap: "wrap", gap: small ? "2px 10px" : "4px 6px", minWidth: 0 }}>{st[z].map(card)}</span>))}
      {txt.map(([t, b]) => row(`t${t}`, t === "マナ" && zs.some(([z]) => z === "mana") ? "" : t, <span style={{ fontSize: small ? 11 : 12, lineHeight: 1.4 }}>{b}</span>))}
    </div>
  );
}
// 得られる結果（いちばん大きく）。n：選んでいる回数（なければ1周分）
export function LoopResult({ S, n, P, size = 17 }) {
  if (!S) return null;
  const per = S.per || [], sum = S.sum === false ? [] : sumText(S, n || 5).map((t) => t.replace(/^.* (＋\d.*)$/, "$1"));
  return (
    <div data-loopbody="1" style={{ margin: "4px 0 8px", lineHeight: 1.5 }}>
      <Lab P={P}>得られる結果</Lab>
      <LoopHead S={S} size={size} />
      <LoopRows S={S} P={P} />
      {per.length > (S.kind === "plus" ? 1 : 0) && per.map((p) => <div key={p.l} data-loopper="1" style={{ fontSize: 12.5 }}><span style={{ color: P.sub }}>1周ごとに </span>{p.l} <b style={{ color: P.accent }}>＋{p.n}</b></div>)}
      {per.length > 0 && sum.length > 0 && <div data-loopsum={n || 5} style={{ fontSize: 12.5 }}>{n ? <><b>{n}周で</b> {sum.join("・")}</> : <span style={{ color: P.sub }}>5周なら {sum.join("・")}</span>}</div>}
      {S.note && <div style={{ fontSize: 11.5, color: P.sub }}>{S.note}</div>}
    </div>
  );
}
// 1周の手順：小さく。押すと全部
export function LoopSteps({ L, P }) {
  const [open, setOpen] = useState(false), lab = (L && L.labels) || [];
  if (!lab.length) return null;
  return <button data-loopsteps={open ? "1" : "0"} aria-expanded={open} onClick={() => setOpen(!open)} style={{ display: "block", width: "100%", textAlign: "left", border: 0, background: "none", padding: "6px 0", color: P.sub, fontSize: 11, lineHeight: 1.4, fontFamily: "inherit", cursor: "pointer", ...(open ? { maxHeight: 120, overflowY: "auto" } : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }}>{open ? "▾" : "▸"} 1周の手順（{lab.length}手）：{lab.join(" → ")}</button>;
}
// 相手の画面に出す説明。閉じるだけで、相手の手は止めない
export function LoopTold({ ex, P, sbtn, pic, onClose, style }) {
  return (
    <div data-looptold="1" role="status" style={{ background: P.card, color: P.text, border: `2px solid ${P.accent}`, borderRadius: 12, padding: 10, boxSizing: "border-box", boxShadow: "0 4px 16px rgba(0,0,0,.3)", fontSize: 12, overflowY: "auto", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ flex: 1, minWidth: 0, fontSize: 13 }}>相手がループを{ex.n ? `${ex.n}回` : ""}行います</b>
        <button data-looptoldclose="1" onClick={onClose} style={sbtn(false, { minHeight: 40, padding: "4px 16px" })}>閉じる</button>
      </div>
      <LoopStartBoard ex={ex} P={P} pic={pic} />
      <LoopResult S={ex} n={ex.n} P={P} />
    </div>
  );
}
