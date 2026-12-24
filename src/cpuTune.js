// CPU のデッキごとの調整（担当 cpureal・2026-12-24）：本物の処理の対戦を何千回も打って学んだ「このデッキでは、このカードをマナに置きやすい・使いやすい、攻撃を強気に」。
// { decks: [{ name, cards: [名前], w: { c: { 名前: 点 }, u: { 名前: 点 }, g: { atk, blk, aim } } }] }
// c：マナに置く点（rankCharge）・u：使う点（pickUse）に足す。g：攻撃・ブロック・クリーチャーを攻撃する、の強さ（0〜1）に足す。
// 教えたこと（方針・お手本）があるカードには足さない（呼ぶ側で確かめる）。「改善の提案」で入れた時（cpuFlags().tune）だけ使う。
export const TUNE_KEY = "dmlog_cpu_tune"; // 測る用・端末の上書き
let ship = null, raw = null, cur = null;
export async function loadTune() {
  if (ship) return ship;
  try {
    const r = await fetch(`${(import.meta.env && import.meta.env.BASE_URL) || "/"}cpu-tune.json`);
    ship = r.ok ? await r.json() : null;
  } catch {
    ship = null;
  }
  return ship;
}
const table = () => {
  let t = null;
  try { t = localStorage.getItem(TUNE_KEY); } catch { t = null; }
  if (t !== raw) { raw = t; try { cur = t ? JSON.parse(t) : null; } catch { cur = null; } }
  return cur || ship;
};
// names：自分のデッキのカード名。いちばん近いデッキ（種類の6割以上が同じ）の調整
export function tuneFor(names, T = table()) {
  if (!T) return null;
  const K0 = T.k ? { k: T.k } : null;
  if (!Array.isArray(T.decks) || !names || !names.length) return K0;
  const s = new Set(names);
  let best = null, bv = 0.6;
  for (const d of T.decks) {
    const k = (d.cards || []).filter((n) => s.has(n)).length / Math.max(1, Math.max(s.size, (d.cards || []).length));
    if (k >= bv) (bv = k), (best = d);
  }
  return best ? { ...best.w, ...(K0 || {}) } : K0;
}
export const tuneAdd = (ctx, k, n) => (ctx && ctx.tune && ctx.tune[k] && +ctx.tune[k][n]) || 0;
// 「改善の提案」で入れた、判断の点の強さの調整を足す（端末の中だけ）
export function addKnob(o) {
  let T = null;
  try { T = JSON.parse(localStorage.getItem(TUNE_KEY) || "null"); } catch { T = null; }
  T = T && typeof T === "object" ? T : {};
  T.k = { ...(T.k || {}), ...Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k in KNOBS && Number.isFinite(v))) };
  localStorage.setItem(TUNE_KEY, JSON.stringify(T));
  return T;
}
// 判断の点の強さ（全部のデッキに共通。決まった数 d に、学んだ分を足す）
export const tk = (ctx, name, d) => d + ((ctx && ctx.tune && ctx.tune.k && +ctx.tune.k[name]) || 0);
// 学ぶ時にずらす幅
export const KNOBS = {
  cCost: 0.3, cDup: 1.5, cPlay: 2, cOver: 2, cCiv: 2, cImp: 3, cRole: 1, cCombo: 1, cPlan: 4, cKeep: 3, cOverFin: 3, cMeta: 1, cMult: 2,
  uCost: 0.7, uPlan: 8, uWaste: 4, uDraw: 4, uRole: 1, uMeta: 1, uCombo: 1, uCre: 3, uRem: 3, uBst: 3, uHnd: 3, uDrw: 3,
  gAtk: 0.25, gBlk: 0.25, gAim: 0.25, gEdge: 0.25, gHold: 1.2, nMar: 0.05,
  pFin: 3, pFinOver: 3, pCnt: 0.5, pNow: 0.4, pCre: 1, pRem: 1, pDraw: 1, pBst: 1, pBlk: 1, pHnd: 1, // 先読みの計画（cpuPlan.js）
};
