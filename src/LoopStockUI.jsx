// 効果をためるループの画面（12-25）：どのクリーチャーの効果をいくつためるか・まとめて使う数・使っている途中の帯
// 判定は loopStock.js、処理は SoloPlay.jsx の bulk
import React, { useState } from "react";
import { CardImage } from "./cards.jsx";
import { NumIn } from "./NumPad.jsx";
import { sumCount, lapsFor } from "./loopStock.js";
import { NUM_ALL, numAdd, numDrop, numSize, numHas } from "./numSet.js";

const L = "max(8px, var(--sa-left, env(safe-area-inset-left, 0px)), var(--dmSL, 0px))", R = "max(8px, var(--sa-right, env(safe-area-inset-right, 0px)), var(--dmSR, 0px))";
const T = "max(8px, var(--sa-top, env(safe-area-inset-top, 0px)), calc(var(--dmTopB, 0px) + 4px))"; // 上の列（メニューなど）をふさがない所から
const box = (P, z = 46) => ({ maxHeight: `calc(var(--vh, 1dvh) * 100 - ${T} - max(12px, var(--sa-bottom, env(safe-area-inset-bottom, 0px))))`, overflowY: "auto", position: "fixed", left: L, right: R, top: T, zIndex: z, maxWidth: 640, margin: "0 auto", boxSizing: "border-box", display: "flex", flexDirection: "column", background: P.card || "#fff", color: P.text, border: `2px solid ${P.accent}`, borderRadius: 14, padding: 12, boxShadow: "0 6px 24px rgba(0,0,0,.35)", fontSize: 13 });
const field = (P) => ({ width: 64, height: 40, boxSizing: "border-box", textAlign: "center", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 17, fontWeight: 700, fontVariantNumeric: "tabular-nums" });
const mid = { display: "flex", alignItems: "center", justifyContent: "center" };
const num = (v) => v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, "").slice(0, 5);

// どのクリーチャーに何回当てるか。S：{ name, via, per, max, cnt:{ id: 数 }, from }、rows：[{ id, c, n, img, text, tap }]
export function StockPlan({ S, P, sbtn, rows, onSet, onGo, onClose }) {
  const [step, setStep] = useState(10);
  const T = sumCount(S.cnt), left = S.max == null ? null : S.max - T;
  const kind = rows.some((r) => !String((r.c && r.c.t) || "").includes("クリーチャー")) ? "カード" : "クリーチャー"; // タマシードも当てられる効果なら「カード」
  return (
    <div data-stockplan="1" style={{ ...box(P), maxWidth: 860, maxHeight: `min(calc(var(--vh, 1dvh) * 100 - ${T} - 12px), 720px)` }}>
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
            <div key={r.id} data-stockrow={r.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: 6, borderRadius: 10, border: `2px solid ${n ? P.accent : P.line}`, background: n ? P.tray : "transparent", opacity: r.text || n ? 1 : 0.6 }}>
              <CardImage card={r.c} name={r.n} img={r.img} width={44} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", fontSize: 12.5, lineHeight: 1.35 }}>《{r.n}》</b>
                <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 11, lineHeight: 1.4, color: P.sub }}>{r.text || "出た時の効果なし"}</span>
              </div>
              <button aria-label={`《${r.n}》を減らす`} disabled={!n} onClick={() => onSet(r.id, n - step)} style={sbtn(false, { width: 40, ...mid, height: 44, padding: 0, fontSize: 20, opacity: n ? 1 : 0.35 })}>−</button>
              <NumIn P={P} data-stockn={r.id} value={n || ""} placeholder="0" aria-label={`《${r.n}》の数`} onChange={(e) => onSet(r.id, num(e.target.value))} style={{ ...field(P), width: 56 }} />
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
        <NumIn P={P} value={n} onChange={(e) => setN(num(e.target.value))} placeholder="回数" aria-label="まとめて使う回数" style={field(P)} />
        <button onClick={() => +n > 0 && onGo(+n)} disabled={!(+n > 0)} style={sbtn(false, { minHeight: 44, opacity: +n > 0 ? 1 : 0.4 })}>この回数</button>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44, marginLeft: "auto" })}>戻る</button>
      </div>
    </div>
  );
}

// ループの宣言でためた効果の残りを破棄する数。A：{ name, max }
export function DropAsk({ A, P, sbtn, onGo, onClose }) {
  const [n, setN] = useState("");
  return (
    <div data-droppanel="1" style={box(P)}>
      <b style={{ fontSize: 15 }}>《{A.name}》の残りを破棄しますか？</b>
      <div style={{ color: P.sub, fontSize: 12, margin: "4px 0 10px", lineHeight: 1.5 }}>ループの宣言でためた{A.max}つだけが対象です。まちがえた時は、戻すボタン「↶」で取り消せます。</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button data-dropall="1" onClick={() => onGo(A.max)} style={sbtn(true, { minHeight: 44, padding: "8px 14px" })}>全部破棄（{A.max}）</button>
        <NumIn P={P} data-dropn="1" value={n} onChange={(e) => setN(num(e.target.value))} placeholder="数" aria-label="破棄する数" style={field(P)} />
        <button data-dropgo="1" onClick={() => +n > 0 && onGo(+n)} disabled={!(+n > 0)} style={sbtn(false, { minHeight: 44, opacity: +n > 0 ? 1 : 0.4 })}>この数だけ破棄</button>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44, marginLeft: "auto" })}>戻る</button>
      </div>
    </div>
  );
}

// まとめて宣言する数字。N：{ name, max（待機にたまった分を使う時の上限。ループの宣言の時は null）, v："0〜9・12・∞" }
export function NumPlan({ N, P, sbtn, onSet, onGo, onClose }) {
  const [a, setA] = useState(""), [b, setB] = useState("");
  const n = numSize(N.v), over = N.max != null && n > N.max, hasInf = N.v.includes("∞"), list = N.v ? N.v.split("・") : [];
  const add = (v) => onSet(numAdd(N.v, v)), put = () => (a === "" ? null : (add(b === "" ? a : `${a}〜${b}`), setA(""), setB("")));
  return (
    <div data-numplan="1" style={box(P)}>
      <b style={{ fontSize: 16 }}>どの数字を宣言しますか？</b>
      <div style={{ color: P.sub, fontSize: 12, margin: "4px 0 8px", lineHeight: 1.5 }}>《{N.name}》で選ぶ数字です。1回につき1つなので、選んだ数字の数だけ使います{N.max != null ? `（使えるのは${N.max}回分）` : ""}。</div>
      {N.said && <div data-numsaid={N.said} style={{ fontSize: 12, marginBottom: 6 }}><span style={{ color: P.sub }}>もう宣言した数字 </span><b>{N.said}</b></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 8 }}>
        {Array.from({ length: 14 }, (_, i) => { const on = numHas(N.v || "", i) && !!N.v, was = !!N.said && numHas(N.said, i); return <button key={i} data-numkey={i} aria-pressed={on} onClick={() => onSet(on ? numDrop(N.v, String(i)) : numAdd(N.v, String(i)))} style={sbtn(on, { minHeight: 40, padding: 0, justifyContent: "center", fontSize: 15, opacity: was && !on ? 0.45 : 1 })}>{i}</button>; })}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        <button data-numset="all" onClick={() => onSet(NUM_ALL)} style={sbtn(false, { minHeight: 44 })}>0〜999と∞</button>
        <button data-numset="999" onClick={() => add("0〜999")} style={sbtn(false, { minHeight: 44 })}>0〜999</button>
        <button data-numset="inf" aria-pressed={hasInf} onClick={() => onSet(hasInf ? numDrop(N.v, "∞") : numAdd(N.v, "∞"))} style={sbtn(hasInf, { minHeight: 44, minWidth: 48, fontSize: 17 })}>∞</button>
        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <NumIn P={P} data-numa="1" value={a} onChange={(e) => setA(num(e.target.value))} placeholder="数字" aria-label="数字（範囲の始め）" style={field(P)} />
        〜
        <NumIn P={P} data-numb="1" value={b} onChange={(e) => setB(num(e.target.value))} placeholder="なし" aria-label="範囲の終わり（1つだけなら空のまま）" style={field(P)} />
        <button data-numadd="1" onClick={put} disabled={a === ""} style={sbtn(true, { minHeight: 44, opacity: a === "" ? 0.4 : 1 })}>足す</button>
        </span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", minHeight: 36, maxHeight: 120, overflowY: "auto" }}>
        {list.map((p) => <button key={p} data-numchip={p} onClick={() => onSet(numDrop(N.v, p))} aria-label={`${p}を外す`} style={sbtn(true, { minHeight: 36, padding: "4px 10px" })}>{p}　×</button>)}
        {!list.length && <span style={{ color: P.sub, fontSize: 12, alignSelf: "center" }}>まだ選んでいません</span>}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
        <span style={{ flex: 1, fontSize: 12, color: over ? P.accent : P.sub }}>合計 <b style={{ color: P.text, fontSize: 16 }}>{n}</b>回{over ? "（多すぎます）" : N.max != null ? `　あと${N.max - n}回` : ""}</span>
        <button onClick={onClose} style={sbtn(false, { minHeight: 44, padding: "8px 14px" })}>戻る</button>
        <button data-numgo="1" onClick={onGo} disabled={!n || over} style={sbtn(true, { minHeight: 44, padding: "8px 18px", fontSize: 14, opacity: n && !over ? 1 : 0.4 })}>宣言する</button>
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
    <div data-bulkbar="1" style={{ ...box(P, 47), top: "max(8px, var(--sa-top, env(safe-area-inset-top, 0px)), calc(var(--dmTopB, 0px) + 4px))", flexDirection: "row", alignItems: "center", gap: 10, padding: "8px 10px", maxWidth: 520 }}>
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
