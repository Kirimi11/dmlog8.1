// 1周の手順を本物の処理で進める時の画面（12-25）：進めている間の帯・「ループ」ボタンの中身・途中まで進める
// 判定は loopMacro.js、処理は SoloPlay.jsx の macStep
import React, { useState } from "react";
import { NumIn } from "./NumPad.jsx";
import { LoopHead, LoopStartBoard, LoopCols } from "./LoopShowUI.jsx";
import { stopList } from "./loopMacro.js";

const L = "max(8px, var(--sa-left, env(safe-area-inset-left, 0px)), var(--dmSL, 0px))", R = "max(8px, var(--sa-right, env(safe-area-inset-right, 0px)), var(--dmSR, 0px))", T = "max(8px, var(--sa-top, env(safe-area-inset-top, 0px)))";
const BAR = `max(${T}, calc(var(--dmTopB, 0px) + 4px))`; // 帯は、上の列のボタンをふさがない所に
const box = (P, z) => ({ position: "fixed", left: L, right: R, top: BAR, zIndex: z, maxWidth: 560, margin: "0 auto", boxSizing: "border-box", display: "flex", flexDirection: "column", background: P.card || "#fff", color: P.text, border: `2px solid ${P.accent}`, borderRadius: 14, padding: 12, boxShadow: "0 6px 22px rgba(0,0,0,.35)", fontSize: 13, maxHeight: `min(calc(var(--vh, 1dvh) * 100 - ${BAR} - max(12px, var(--sa-bottom, env(safe-area-inset-bottom, 0px)))), 640px)` });

// 進めている間・1周が終わって待っている間の帯。M：{ name, ui:"run"|"human"|"rest", lap, i, len, deck, msg, cont（続けて回せる）, macro }
export function MacBar({ M, P, sbtn, onStop, onMore, onGo, onPol }) {
  const btn = (k, l, go, main) => <button key={k} data-mac={k} onClick={go} style={sbtn(!!main, { minHeight: 40, padding: "6px 12px", whiteSpace: "nowrap" })}>{l}</button>;
  return (
    <div data-macbar={M.ui} style={{ position: "fixed", left: L, right: R, top: BAR, zIndex: 62, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{ pointerEvents: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: 560, padding: "6px 8px 6px 12px", borderRadius: 14, background: P.card || "#fff", color: P.text, border: `2px solid ${P.accent}`, boxShadow: "0 4px 14px rgba(0,0,0,.35)", fontSize: 12.5 }}>
        <span style={{ flex: "1 1 130px", minWidth: 0, lineHeight: 1.45 }}>
          <b style={{ display: "block" }}>{M.ui === "human" ? "ここは自分で選んでください" : M.ui === "rest" ? `${M.lap}周しました` : `${M.lap}周目を進めています`}</b>
          <span style={{ color: P.sub, fontSize: 11.5 }}>{M.msg || (M.ui === "rest" ? "" : `手順 ${Math.min(M.i + 1, M.len)}／${M.len}`)}{M.deck != null ? `${M.msg || M.ui !== "rest" ? "　" : ""}山札 残り${M.deck}枚` : ""}</span>
        </span>
        {M.ui === "rest" && btn("more", "もう1周", onMore, true)}
        {M.ui === "rest" && M.cont && btn("go", "続けて回す", onGo)}
        {M.pol && onPol && btn("pol", M.pol === "ask" ? "引いたカードにする" : "毎回選ぶ", () => onPol(M.pol === "ask" ? "drawn" : "ask"))}
        {btn("stop", M.macro ? "マクロをやめる" : "ループをやめる", onStop)}
      </div>
    </div>
  );
}

// 「ループ」「ループ開始」ボタンの中身：新しく始める物と、保存したループ・証明したループの一覧。いま始められる物は明るくして上、始められない物は暗くして下（押すと足りない物を全部出す）
// rows：[{ key, kind:"done"|"saved"|"macro"|"off", L, ready, why, miss:[足りない物], lap（先に1周見せる） }]。盤面が変わると、開いたままで明るさも変わる
const needText = (t) => { const m = String(t).match(/^(.+)に(《.+》)が(\d+枚)?ない$/); return m ? `あと${m[2]}が${m[3] || ""}${m[1] === "バトルゾーン" ? "場" : m[1]}に必要` : t; };
export function LoopStart({ rows, P, sbtn, onNew, onGo, onDel, onClose, show, exOf, pic }) {
  const [open, setOpen] = useState(null);
  const on = rows.filter((r) => r.ready), off = rows.filter((r) => !r.ready).sort((a, b) => (a.miss || []).length - (b.miss || []).length);
  const label = (r) => (r.kind === "macro" ? "1周進める" : r.kind === "done" && !r.lap ? "すぐ行う" : "1周を自動で進める");
  const row = (r) => {
    const miss = r.miss || [], sel = !r.ready && open === r.key;
    return (
      <div key={r.key} data-looprow={r.key} data-ready={r.ready ? "1" : "0"} data-savedloop={r.L.id} role="button" tabIndex={0} onClick={() => (r.ready ? onGo(r) : setOpen(sel ? null : r.key))} style={{ flexShrink: 0, display: "flex", gap: 8, alignItems: "center", padding: "8px 10px", borderRadius: 10, cursor: "pointer", border: `1.5px solid ${r.ready ? "#f2c14e" : P.line}`, background: r.ready ? "rgba(242,193,78,.16)" : "transparent", boxShadow: r.ready ? "0 0 10px rgba(242,193,78,.35)" : "none" }}>
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.45, opacity: r.ready || sel ? 1 : 0.6 }}>
          <span style={{ display: "block", fontSize: 11, color: P.sub }}>{r.L.name}</span>
          <LoopCols left={(r.ready || sel) && exOf ? <LoopStartBoard ex={exOf(r.L)} P={P} pic={pic} small /> : null}>
            {(r.ready || sel) && <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: P.sub, marginTop: 2 }}>得られる結果</span>}
            <LoopHead S={show && show(r.L)} size={r.ready ? 16 : 15} />
            <span style={{ fontSize: 11.5, color: P.sub }}>{!r.ready ? (miss.length && !sel ? `${needText(miss[0])}${miss.length > 1 ? `　ほか${miss.length - 1}` : ""}` : miss.length ? "足りない物" : r.why) : r.kind === "macro" ? "選ぶ所で止まり、あとは自動で進みます" : r.lap ? `${r.why ? `${r.why}。` : ""}1周して元に戻れば、回数を選べます` : ""}</span>
            {sel && miss.map((x, i) => <span key={i} data-loopmiss="1" style={{ display: "block", fontSize: 12.5 }}>・{needText(x)}</span>)}
            {sel && miss.length > 0 && r.why && r.why !== miss[0] && <span style={{ display: "block", fontSize: 11.5, color: P.sub }}>{r.why}</span>}
            {sel && r.kind !== "done" && onDel && <button data-loopdel={r.L.id} onClick={(e) => (e.stopPropagation(), onDel(r.L))} style={sbtn(false, { minHeight: 32, padding: "3px 10px", marginTop: 6 })}>このループを消す</button>}
            {r.ready && <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <button data-loopgo={r.key} onClick={(e) => (e.stopPropagation(), onGo(r))} style={sbtn(true, { minHeight: 44, whiteSpace: "nowrap" })}>{label(r)}</button>
              {r.kind !== "done" && onDel && <button data-loopdel={r.L.id} aria-label={`「${r.L.name}」を消す`} onClick={(e) => (e.stopPropagation(), onDel(r.L))} style={sbtn(false, { minHeight: 44, padding: "0 10px", color: P.sub })}>消す</button>}
            </div>}
          </LoopCols>
        </div>
      </div>
    );
  };
  return (
    <div data-loopstart="1" style={{ ...box(P, 46), maxWidth: 780 }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
        <b style={{ flex: 1, fontSize: 15 }}>ループ</b>
        <button onClick={onClose} style={sbtn(false, { minHeight: 38 })}>閉じる</button>
      </div>
      {onNew && <button data-loopnew="1" onClick={onNew} style={sbtn(true, { minHeight: 46, width: "100%", marginBottom: 8, justifyContent: "flex-start", textAlign: "left", padding: "6px 12px" })}><span><span style={{ display: "block", fontSize: 13.5 }}>ループ開始</span><span style={{ display: "block", fontSize: 11, fontWeight: 400 }}>ここを始めにして、1周したら「1周終わり」</span></span></button>}
      <div data-looplist={rows.length} style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 8, padding: 2 }}>
        {on.length > 0 && <div style={{ fontSize: 11.5, color: P.sub }}>この盤面で始められる</div>}
        {on.map(row)}
        {off.length > 0 && <div style={{ fontSize: 11.5, color: P.sub }}>いまは始められない（押すと足りない物が分かります）</div>}
        {off.map(row)}
      </div>
    </div>
  );
}

// 途中まで進める：N周（0でもよい）と、次の1周のどこまで進めるか
export function PartPlan({ L: D, P, sbtn, onGo, onClose }) {
  const [n, setN] = useState("0"), [at, setAt] = useState(null), rows = stopList(D.ops);
  return (
    <div data-partplan="1" style={box(P, 46)}>
      <b style={{ fontSize: 15 }}>どこまで進めますか？</b>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: "8px 0", color: P.sub, fontSize: 12.5 }}>
        先に回す数
        <NumIn P={P} data-partn="1" value={n} onChange={(e) => setN(e.target.value.replace(/[^0-9]/g, "").slice(0, 5))} aria-label="先に回す数" style={{ width: 72, height: 40, boxSizing: "border-box", textAlign: "center", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 17, fontWeight: 700 }} />
        周。そのあと、次の1周を選んだ手順まで進めます
      </div>
      <div style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        {rows.map((r, k) => (
          <button key={r.i} data-partstep={r.i} aria-pressed={at === r.i} onClick={() => setAt(r.i)} style={{ flexShrink: 0, textAlign: "left", padding: "9px 10px", minHeight: 42, borderRadius: 9, border: `2px solid ${at === r.i ? P.accent : P.line}`, background: at != null && r.i <= at ? P.tray : "transparent", color: P.text, fontSize: 12.5, lineHeight: 1.4, fontFamily: "inherit", cursor: "pointer" }}>{k + 1}. {r.text}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 10 }}>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44 })}>戻る</button>
        <button data-partgo="1" disabled={at == null} onClick={() => onGo(+n || 0, at)} style={sbtn(true, { minHeight: 44, padding: "8px 18px", opacity: at == null ? 0.4 : 1 })}>ここまで進める</button>
      </div>
    </div>
  );
}
