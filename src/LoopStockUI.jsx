// 効果をためるループの画面（12-25）：どのクリーチャーの効果をいくつためるか・まとめて使う数・使っている途中の帯
// 判定は loopStock.js、処理は SoloPlay.jsx の bulk
import React, { useState } from "react";
import { CardImage } from "./cards.jsx";
import { sumCount, lapsFor } from "./loopStock.js";

const L = "max(8px, env(safe-area-inset-left, 0px), var(--dmSL, 0px))", R = "max(8px, env(safe-area-inset-right, 0px), var(--dmSR, 0px))";
const box = (P, z = 46) => ({ position: "fixed", left: L, right: R, top: "max(8px, env(safe-area-inset-top, 0px))", zIndex: z, maxWidth: 640, margin: "0 auto", boxSizing: "border-box", display: "flex", flexDirection: "column", background: P.card || "#fff", color: P.text, border: `2px solid ${P.accent}`, borderRadius: 14, padding: 12, boxShadow: "0 6px 24px rgba(0,0,0,.35)", fontSize: 13 });
const field = (P) => ({ width: 64, height: 40, boxSizing: "border-box", textAlign: "center", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 17, fontWeight: 700, fontVariantNumeric: "tabular-nums" });
const mid = { display: "flex", alignItems: "center", justifyContent: "center" };
const num = (v) => v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, "").slice(0, 5);

// どのクリーチャーに何回当てるか。S：{ name, via, per, max, cnt:{ id: 数 }, from }、rows：[{ id, c, n, img, text, tap }]
export function StockPlan({ S, P, sbtn, rows, onSet, onGo, onClose }) {
  const [step, setStep] = useState(10);
  const T = sumCount(S.cnt), left = S.max == null ? null : S.max - T;
  const kind = rows.some((r) => !String((r.c && r.c.t) || "").includes("クリーチャー")) ? "カード" : "クリーチャー"; // タマシードも当てられる効果なら「カード」
  return (
    <div data-stockplan="1" style={{ ...box(P), maxWidth: 860, maxHeight: "min(calc(100dvh - 20px), 720px)" }}>
      <b style={{ fontSize: 16 }}>どの{kind}の効果をためますか？</b>
      <div style={{ color: P.sub, fontSize: 12, margin: "4px 0 8px", lineHeight: 1.5 }}>
        {S.via && S.via !== S.name ? `《${S.name}》の効果の《${S.via}》` : `《${S.name}》の効果`}を当てる回数を決めてください。当てた数だけ、その{kind}の「出た時」がたまります。
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 12, color: P.sub }}>
        1回に増やす数
        {[1, 10, 100].map((n) => <button key={n} data-step={n} aria-pressed={step === n} onClick={() => setStep(n)} style={sbtn(step === n, { ...mid, minWidth: 48, minHeight: 36, padding: "4px 8px" })}>{n}</button>)}
        {left != null && <span style={{ marginLeft: "auto" }}>残り <b style={{ color: P.text, fontSize: 15 }}>{left}</b></span>}
      </div>
      <div style={{ overflowY: "auto", flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 6, alignContent: "start" }}>
        {rows.map((r) => {
          const n = S.cnt[r.id] || 0;
          return (
            <div key={r.id} data-stockrow={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: 6, borderRadius: 10, border: `2px solid ${n ? P.accent : P.line}`, background: n ? P.tray : "transparent", opacity: r.text || n ? 1 : 0.6 }}>
              <CardImage card={r.c} name={r.n} img={r.img} width={44} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", fontSize: 12.5, lineHeight: 1.35 }}>《{r.n}》</b>
                <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 11, lineHeight: 1.4, color: P.sub }}>{r.text || "出た時の効果なし"}</span>
              </div>
              <button aria-label={`《${r.n}》を減らす`} disabled={!n} onClick={() => onSet(r.id, n - step)} style={sbtn(false, { width: 40, ...mid, height: 44, padding: 0, fontSize: 20, opacity: n ? 1 : 0.35 })}>−</button>
              <input data-stockn={r.id} value={n || ""} placeholder="0" inputMode="numeric" pattern="[0-9]*" aria-label={`《${r.n}》の数`} onChange={(e) => onSet(r.id, num(e.target.value))} style={{ ...field(P), width: 56 }} />
              <button aria-label={`《${r.n}》を増やす`} disabled={left === 0} onClick={() => onSet(r.id, n + step)} style={sbtn(true, { width: 40, ...mid, height: 44, padding: 0, fontSize: 20, opacity: left === 0 ? 0.35 : 1 })}>＋</button>
            </div>
          );
        })}
        {!rows.length && <div style={{ color: P.sub, padding: 8 }}>当てられるカードがバトルゾーンにいません。</div>}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
        <span style={{ flex: 1, fontSize: 12, color: P.sub, lineHeight: 1.4 }}>合計 <b style={{ color: P.text, fontSize: 16 }}>{T}</b>回{S.from !== "wait" && T > 0 ? `（ループをあと${lapsFor(T, S.per)}周）` : ""}</span>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44, padding: "8px 14px" })}>戻る</button>
        <button data-stockgo="1" onClick={onGo} disabled={!T} style={sbtn(true, { minHeight: 44, padding: "8px 18px", fontSize: 14, opacity: T ? 1 : 0.4 })}>この数でためる</button>
      </div>
    </div>
  );
}

// 同じ効果をまとめて使う数。A：{ name, max }
export function BulkAsk({ A, P, sbtn, onGo, onClose }) {
  const [n, setN] = useState("");
  const qs = [5, 10, 50, 100].filter((x) => x < A.max);
  return (
    <div data-bulkpanel="1" style={box(P)}>
      <b style={{ fontSize: 15 }}>《{A.name}》をまとめて使う（×{A.max}）</b>
      <div style={{ color: P.sub, fontSize: 12, margin: "4px 0 10px", lineHeight: 1.5 }}>1つ目の選び方を、残りにも使います。同じ選び方ができなくなったら、そこで選べます。途中でいつでも止められます。</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {qs.map((x) => <button key={x} onClick={() => onGo(x)} style={sbtn(false, { minHeight: 44, minWidth: 56 })}>{x}回</button>)}
        <button data-bulkall="1" onClick={() => onGo(A.max)} style={sbtn(true, { minHeight: 44, padding: "8px 14px" })}>全部（{A.max}回）</button>
        <input value={n} onChange={(e) => setN(num(e.target.value))} inputMode="numeric" pattern="[0-9]*" placeholder="回数" aria-label="まとめて使う回数" style={field(P)} />
        <button onClick={() => +n > 0 && onGo(+n)} disabled={!(+n > 0)} style={sbtn(false, { minHeight: 44, opacity: +n > 0 ? 1 : 0.4 })}>この回数</button>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44, marginLeft: "auto" })}>戻る</button>
      </div>
    </div>
  );
}

// まとめて使っている途中。B：{ name, items, done, total, ask, before }
export function BulkBar({ B, P, sbtn, onStop }) {
  const it = B.items.find((i) => i.n > 0);
  const auto = !B.ask && !B.before; // 自動で進めている間：押しまちがいを防ぐ（選ぶ画面は SoloPlay の bulkAuto で出さない）
  return (
    <>
    {auto && <div style={{ position: "fixed", inset: 0, zIndex: 46 }} />}
    <div data-bulkbar="1" style={{ ...box(P, 47), flexDirection: "row", alignItems: "center", gap: 10, padding: "8px 10px", maxWidth: 520 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b style={{ fontSize: 13, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>《{B.name}》{it && it.xn ? `→《${it.xn}》` : ""}</b>
        <div style={{ height: 5, borderRadius: 3, background: P.line, margin: "4px 0", overflow: "hidden" }}><div style={{ width: `${Math.round((B.done / Math.max(1, B.total)) * 100)}%`, height: "100%", background: P.accent }} /></div>
        <b style={{ fontSize: 13, marginRight: 8, fontVariantNumeric: "tabular-nums" }}>{B.done}/{B.total}</b>
        <span style={{ fontSize: 11.5, color: B.ask ? P.accent : P.sub, fontWeight: B.ask ? 700 : 400 }}>{B.before ? "いまの効果を終えると始まります" : B.ask ? "ここは選んでください（次からも同じ選び方をします）" : B.slow ? "相手に誘発する能力があるので、1回ずつ使っています" : "まとめて使っています"}</span>
      </div>
      <button data-bulkstop="1" onClick={onStop} style={sbtn(true, { minHeight: 44, padding: "8px 16px" })}>止める</button>
    </div>
    </>
  );
}
