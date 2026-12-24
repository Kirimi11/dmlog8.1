// バトルゾーンのカードの印（2026-12-24）：印が多い時・カードが混み合っている時は、絵と名前にかぶせず、文の枠の所に短い印で並べる
// 印1つ：{ k: 種類, s: 短い字, l: 名前, t: 説明, bg: 色 }。入りきらない分は「+数」。中身は MarkList（カードを押した時）で全部出す
import React from "react";

const chip = (m, i) => (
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
      {rest > 0 && chip({ k: "more", s: `+${rest}`, bg: "#2b2a33", t: list.slice(n).map((m) => m.l).join("・") }, n)}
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
  if (b.nk && noAtk) L.push({ k: "noatk", s: "攻✕", l: "攻撃できない", t: "このターンは攻撃できません", bg: "#7a2230" });
  if (b.sl > 0) L.push(b.ig ? { k: "seal", s: "無視", l: "能力無視", t: "能力が無視されています", bg: "#4a4a5a" } : { k: "seal", s: `封${b.sl}`, l: `封印${b.sl}`, t: "封印が付いている間は、能力がなく攻撃もブロックもできません", bg: "#4a4a5a" });
  if (typeof b.b === "number" && b.b >= 2) L.push({ k: "brk", s: b.b >= 99 ? "×全" : `×${b.b}`, l: "ブレイク数", t: `シールドを${b.b >= 99 ? "すべて" : `${b.b}つ`}ブレイクします`, bg: "#2b2a33" });
  if (b.hy) L.push({ k: "hyper", s: "HM", l: "ハイパーモード", t: "ハイパーモードを解放中です", bg: "linear-gradient(135deg,#e0457b,#d9822b)" });
  if (typeof b.ex === "number") L.push({ k: "ex", s: "EX", l: "EXライフ", t: "同じ色の枠のシールドが身代わりになります", bg: exBg });
  if (b.u > 0) L.push({ k: "under", s: `下${b.u}`, l: `下のカード${b.u}枚`, t: (b.un || []).filter(Boolean).map((n) => `《${n}》`).join(""), bg: "#33333d" });
  return L;
}
