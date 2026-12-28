// ループを行うと何が得られるか（12-28）。紙の対戦と同じ順：始まりの盤面 → 得られる結果 → 回す。文と数は loopShow.js、置き場所は SoloPlay.jsx
import React, { useState } from "react";
import { sumText, ZONES, freeText } from "./loopShow.js";
import { CardImage } from "./cards.jsx";
import { NumIn } from "./NumPad.jsx";

export const LoopHead = ({ S, size = 14 }) => (S ? <b data-loophead={S.kind} style={{ display: "block", fontSize: size, lineHeight: 1.35 }}>{S.head}</b> : null);
// 前 → 後の数
export const LoopRows = ({ S, P }) => (S && S.rows.length ? (
  <div data-looprows={S.rows.length} style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 12.5, lineHeight: 1.5 }}>
    {S.rows.map((r) => <span key={r.l} style={{ whiteSpace: "nowrap" }}><span style={{ color: P.sub }}>{r.l} </span>{r.from} → <b style={{ color: P.accent }}>{r.to}</b></span>)}
  </div>
) : null);
// 説明の画面の中を2つに分ける：横に広い時は左が始まりの盤面・右が結果とボタン、縦では上から順に（12-28）
export const LoopCols = ({ left, children }) => <div data-loopcols="1" style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", alignItems: "flex-start" }}><div style={{ flex: "1 1 270px", minWidth: 0 }}>{left}</div><div style={{ flex: "1.5 1 340px", minWidth: 0 }}>{children}</div></div>;
// 「行う」「やめる」の列：長くてスクロールする時も、いつも下に見える
export const loopFoot = (P) => ({ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", position: "sticky", bottom: -10, zIndex: 1, background: P.card || "#fff", padding: "6px 0 10px", marginBottom: -10 });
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
      <span key={i} data-loopcard={x.n} style={{ width: 74, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 10.5, lineHeight: 1.25, textAlign: "center", overflowWrap: "anywhere" }}><CardImage card={c} name={x.n} width={48} /><span>{nm}</span></span>
    );
  };
  const row = (k, t, body, wide) => <div key={k} data-loopzone={k} style={{ display: "flex", gap: small ? 6 : 4, alignItems: small || wide ? "baseline" : "flex-start", maxWidth: "100%", ...(small || wide ? { flex: "1 0 100%" } : {}) }}><span style={{ flex: `0 0 ${small || wide ? 34 : 24}px`, fontSize: 11, color: P.sub, paddingTop: small || wide ? 0 : 2 }}>{t}</span>{body}</div>;
  return (
    <div data-loopboard={small ? "small" : "1"}>
      <Lab P={P}>始まりの盤面</Lab>
      <div style={{ display: "flex", flexWrap: "wrap", gap: small ? "2px 0" : "6px 10px" }}>
      {zs.map(([z, t]) => row(z, t, <span style={{ display: "flex", flexWrap: "wrap", gap: small ? "2px 10px" : "4px 6px", minWidth: 0 }}>{st[z].map(card)}</span>))}
      {txt.map(([t, b]) => row(`t${t}`, t === "マナ" && zs.some(([z]) => z === "mana") ? "" : t, <span style={{ fontSize: small ? 11 : 12, lineHeight: 1.4 }}>{b}</span>, true))}
      </div>
    </div>
  );
}
// 得られる結果（いちばん大きく）。n：選んでいる回数（なければ1周分）
export function LoopResult({ S, n, P, size = 18 }) {
  if (!S) return null;
  const per = S.per || [], sum = S.sum === false ? [] : sumText(S, n || 5).map((t) => t.replace(/^.* (＋\d.*)$/, "$1"));
  return (
    <div data-loopbody="1" style={{ margin: "2px 0 8px", padding: "4px 10px 6px", borderRadius: 10, border: "1.5px solid #f2c14e", background: "rgba(242,193,78,.14)", lineHeight: 1.5 }}>
      <Lab P={P}>得られる結果</Lab>
      <LoopHead S={S} size={size} />
      <LoopRows S={S} P={P} />
      {per.length > (S.kind === "plus" ? 1 : 0) && per.map((p) => <div key={p.l} data-loopper="1" style={{ fontSize: 12.5, display: "flex", gap: 8, alignItems: "baseline" }}><span style={{ minWidth: 0 }}><span style={{ color: P.sub }}>1周ごとに </span>{p.l} </span><b style={{ color: P.accent, whiteSpace: "nowrap" }}>＋{p.n}</b></div>)}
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
    <div data-looptold="1" role="status" style={{ background: P.card, color: P.text, border: `2px solid ${P.accent}`, borderRadius: 12, padding: "0 10px 6px", boxSizing: "border-box", boxShadow: "0 4px 16px rgba(0,0,0,.3)", fontSize: 12, overflowY: "auto", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, position: "sticky", top: 0, zIndex: 1, background: P.card, padding: "6px 0" }}>
        <b style={{ flex: 1, minWidth: 0, fontSize: 13 }}>相手がループを{ex.n ? `${ex.n}回` : ""}行います</b>
        <button data-looptoldclose="1" onClick={onClose} style={sbtn(false, { minHeight: 40, padding: "4px 16px" })}>閉じる</button>
      </div>
      <LoopCols left={<LoopStartBoard ex={ex} P={P} pic={pic} />}><LoopResult S={ex} n={ex.n} P={P} /></LoopCols>
    </div>
  );
}

// 1周の中に「どのカードでもよい」選ぶ所がある時：行う前に、選び方と、どこまで行うかを決める
// onGo(選び方, 止まる条件か null, 周の数か null)。max：回れる周の上限（引きすぎて負ける数は選べない）
export function LoopChoose({ P, sbtn, max, deck, grave, names, word, onGo }) {
  const [pol, setPol] = useState("drawn"), [end, setEnd] = useState("n"), [v, setV] = useState({ n: "", card: "", deck: "", grave: "" });
  const chip = (on, l, go, k) => <button key={k} data-loopopt={k} aria-pressed={on} onClick={go} style={sbtn(on, { minHeight: 40, padding: "4px 10px" })}>{l}</button>, N = Math.floor(+v[end]) || 0, top = max == null ? 99999 : max;
  const bad = end === "card" ? (names.includes(v.card) ? "" : "カードを選んでください") : !(N > 0) && !(end === "deck" && v.deck !== "") ? "数を入れてください" : end === "n" && N > top ? `山札などが足りるのは、あと${top}周までです` : end === "deck" && (N < 1 || N >= deck) ? `1枚から${deck - 1}枚までです（0枚にすると負けます）` : end === "grave" && N <= grave ? `いま${grave}枚あります。それより多い数を入れてください` : "";
  const num = (k, u) => <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><NumIn P={P} data-loopnum={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })} aria-label={u} style={{ width: 72, height: 40, boxSizing: "border-box", textAlign: "center", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 17 }} />{u}</label>;
  const Row = ({ t, children }) => <div style={{ margin: "4px 0", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 8px" }}><div style={{ fontSize: 11, fontWeight: 700, color: P.sub }}>{t}</div><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{children}</div></div>;
  return (
    <div data-loopchoose="1" style={{ width: "100%" }}>
      {Row({ t: `選ぶカード${word ? `（${word}）` : ""}`, children: [["drawn", "引いたカード"], ["same", "前と同じカード"], ["ask", "毎回選ぶ"]].map(([k, l]) => chip(pol === k, l, () => setPol(k), k)) })}
      {Row({ t: "どこまで行うか", children: [["n", "回数"], ["card", "カードを引くまで"], ["deck", "山札の残り"], ["grave", "墓地の枚数"]].map(([k, l]) => chip(end === k, l, () => setEnd(k), `e${k}`)) })}
      <div style={{ margin: "8px 0 2px", display: "flex", flexWrap: "wrap", gap: "6px 12px", alignItems: "center" }}>
        {end === "card" ? <select data-loopnum="card" value={v.card} onChange={(e) => setV({ ...v, card: e.target.value })} aria-label="引きたいカード" style={{ height: 40, maxWidth: "100%", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16 }}><option value="">引きたいカード</option>{names.map((n) => <option key={n}>{n}</option>)}</select> : num(end, end === "n" ? `周${max != null ? `（あと${max}周まで）` : ""}` : end === "deck" ? `枚になるまで（いま${deck}枚）` : `枚になるまで（いま${grave}枚）`)}
      <button data-loopchoosego="1" disabled={!!bad} onClick={() => onGo(pol, end === "n" ? null : end === "card" ? { k: end, n: v.card } : { k: end, n: N }, end === "n" ? N : max)} style={sbtn(true, { minHeight: 44, padding: "6px 20px", opacity: bad ? 0.4 : 1 })}>この選び方で行う</button>
      </div>
      {bad && v[end] !== "" ? <div style={{ color: P.accent, fontSize: 11.5 }}>{bad}</div> : null}
    </div>
  );
}
const cntT = (l) => Object.entries(l.reduce((m, n) => ((m[n] = (m[n] || 0) + 1), m), {})).map(([n, c]) => `《${n}》${c > 1 ? `×${c}` : ""}`).join("");
export function LoopSum({ X, P, sbtn, onClose, style }) {
  return (
    <div data-loopsummary="1" role="status" style={{ background: P.card, color: P.text, border: `2px solid ${P.accent}`, borderRadius: 12, padding: 10, boxSizing: "border-box", boxShadow: "0 4px 16px rgba(0,0,0,.3)", fontSize: 12.5, lineHeight: 1.5, overflowY: "auto", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}><b style={{ flex: 1 }}>{X.why}</b><button onClick={onClose} style={sbtn(false, { minHeight: 40, padding: "4px 16px" })}>閉じる</button></div>
      <div><b>引いた {X.dr.length}枚：</b>{cntT(X.dr) || "なし"}</div>
      <div><b>{X.w || "捨てた"} {X.dis.length}枚：</b>{cntT(X.dis) || "なし"}</div>
    </div>
  );
}
