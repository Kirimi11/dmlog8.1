// 両方の面がクリーチャーのカードの、もう1つの面。カード検索（cards.jsx）は起動の時に読むので、大きい fc.js を引き込まないように分けた
// もう1つの面（呪文ではなく、名前がちがう）
export const otherFaceFC = (c) => { const f = c && !c._sw && (!String(c.n || "").includes("／") || /WDフィールド/.test(c.t || "")) && (c.b || [])[0]; return f && f.n && f.n !== c.n && !/呪文/.test(f.t || "") && !/呪文/.test(c.t || "") ? f : null; };
// もう1つの面を表にしたカード（元のカードは _sw。バトルゾーン以外へ行ったら SoloPlay の place が戻す）
export function faceCardFC(c) {
  const f = otherFaceFC(c);
  if (!f) return c;
  if (c._faceFC && c._faceFC.e === f.e) return c._faceFC;
  const o = { ...c, n: f.n, c: f.c || c.c, k: f.k, t: f.t, r: f.r || [], p: f.p, e: f.e, a: f.a, b: undefined, _sw: c, _fc2: true };
  try { Object.defineProperty(c, "_faceFC", { value: o, configurable: true, writable: true, enumerable: false }); } catch { /* 凍ったカード */ }
  return o;
}
