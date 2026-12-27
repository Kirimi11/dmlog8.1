// バトルゾーンのカードの印（2026-12-24）：印が多い時・カードが混み合っている時は、絵と名前にかぶせず、文の枠の所に短い印で並べる
// 印1つ：{ k: 種類, s: 短い字, l: 名前, t: 説明, bg: 色 }。入りきらない分は「+数」。中身は MarkList（カードを押した時）で全部出す
import React from "react";
import { mark } from "./markDefs.js";

export const chip = (m, i) => (
  <span key={m.k + i} data-mark={m.k} title={m.t} style={{ flexShrink: 0, minWidth: 13, height: 13, boxSizing: "border-box", padding: "0 1px", borderRadius: 4, border: "1px solid rgba(255,255,255,.85)", background: m.bg, color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "11px", textAlign: "center", whiteSpace: "nowrap" }}>{m.s}</span>
);
const wOf = (m) => 5 + [...m.s].reduce((a, c) => a + (/[ -~×]/.test(c) ? 5.2 : 8.6), 0); // おおよその幅
// w：立っている時のカードの幅。tap の時は、横向きのカードの文の枠（左）に積む
export function MarkChips({ list, w, tap, bottom = 17 }) {
  if (!list.length) return null;
  const line = tap ? Math.round(w * 1.4 * 0.42) : w, max = tap ? Math.max(1, Math.floor((w - bottom) / 14)) : 1;
  const fit = (n) => { let r = 1, x = 0; const all = [...list.slice(0, n), ...(n < list.length ? [{ s: `+${list.length - n}` }] : [])]; for (const m of all) { const c = wOf(m); if (x && x + 1 + c > line) { r++; x = c; } else x += (x ? 1 : 0) + c; } return r <= max; };
  let n = list.length;
  while (n > 1 && !fit(n)) n--;
  const rest = list.length - n;
  return (
    <span data-marks={list.map((m) => m.k).join(",")} style={{ position: "absolute", left: tap ? 1 : 0, bottom, zIndex: 3, width: line, display: "flex", flexWrap: tap ? "wrap-reverse" : "nowrap", justifyContent: tap ? "flex-start" : "center", gap: 1, pointerEvents: "none" }}>
      {list.slice(0, n).map(chip)}
      {rest > 0 && chip(mark("more", { s: `+${rest}`, t: list.slice(n).map((m) => m.l).join("・") }), n)}
    </span>
  );
}
export function MarkList({ list, P }) {
  if (!list.length) return null;
  return (
    <div data-marklist={list.length} style={{ marginTop: 6, display: "grid", gap: 3, fontSize: 11.5, lineHeight: 1.5 }}>
      {list.map((m, i) => (
        <div key={m.k + i} style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
          <span style={{ flexShrink: 0, minWidth: 34, textAlign: "center", padding: "0 4px", borderRadius: 5, background: m.bg, color: "#fff", fontSize: 10, fontWeight: 800, lineHeight: "17px" }}>{m.s}</span>
          <span style={{ color: P.sub }}><b style={{ color: P.text }}>{m.l}</b>{m.t ? `：${m.t}` : ""}</span>
        </div>
      ))}
    </div>
  );
}
// 相手のクリーチャー（相手から届いた盤面の1体）に付いている印
export function oppMarks(b, { exBg, noAtk }) {
  const L = [];
  if (b.nk && noAtk) L.push(mark("noatk"));
  if (b.sl > 0) L.push(b.ig ? mark("ignore") : mark("seal", { s: `封${b.sl}`, l: `封印${b.sl}`, t: "能力がなく、攻撃もブロックもできません。コマンドが出ると1つ外れます" }));
  if (typeof b.b === "number" && b.b >= 2) L.push(mark("brk", { s: b.b >= 99 ? "×全" : `×${b.b}`, t: `シールドを${b.b >= 99 ? "すべて" : `${b.b}つ`}ブレイクします` }));
  if (b.hy) L.push(mark("hyper"));
  if (typeof b.ex === "number") L.push(mark("ex", { s: "EX", bg: exBg }));
  if (b.os || b.sy) L.push(mark("stay", { t: b.sy ? "効果で、バトルゾーンを離れません" : "あなたのカードの効果では離れません。バトルに負けた時・パワーが0以下の時は破壊されます" }));
  if (b.u > 0) L.push(mark("under", { s: `下${b.u}`, l: `下のカード${b.u}枚`, t: (b.un || []).filter(Boolean).map((n) => `《${n}》`).join("") }));
  return L;
}
