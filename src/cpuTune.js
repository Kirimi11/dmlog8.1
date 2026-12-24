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
  if (!T || !Array.isArray(T.decks) || !names || !names.length) return null;
  const s = new Set(names);
  let best = null, bv = 0.6;
  for (const d of T.decks) {
    const k = (d.cards || []).filter((n) => s.has(n)).length / Math.max(1, Math.max(s.size, (d.cards || []).length));
    if (k >= bv) (bv = k), (best = d);
  }
  return best ? best.w : null;
}
export const tuneAdd = (ctx, k, n) => (ctx && ctx.tune && ctx.tune[k] && +ctx.tune[k][n]) || 0;
