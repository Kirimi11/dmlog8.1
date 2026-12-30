// マナに置いておくと、自分のデッキのほかのカードで「自分のマナゾーンから」出せる札（2026-12-30）。どのデッキにも効く形で、カード名は使わない。
// 手札にあっても重くて使えない札が、マナにあれば軽いカードから出せるなら、先にマナへ置く
//（《森夢龍 フィオナ・フォレスト》のデッキの《完全水中要塞 アカシック3》を、手札に持ったまま負けていた）。
import { parseFilter, matchFilter } from "./effects.js";
const memo = new Map();
// カードの文 → 「自分のマナゾーンから出す」物の条件。手札・墓地からも選べる時は、マナに置かなくてよいので数えない
export function manaOut(text) {
  const t = String(text || "");
  if (!memo.has(t)) {
    const out = [];
    for (const l of t.split(/[\n。▶]/)) {
      const m = l.match(/(?:^|、)([^、]+?)を(?:最大)?(\d+)(?:体|枚|つ)(?:まで)?、?自分のマナゾーンから(?:選び、)?(?:バトルゾーンに)?出/);
      if (!m || /^(?:相手|このクリーチャー)|と(?:同じ|コストが同じ)|より|その/.test(m[1])) continue;
      for (const w of m[1].replace(/^自分の/, "").split("または")) { const f = parseFilter(w.replace(/\d+(?:体|枚)$/, "")); if (f && !f.loose) out.push(f); }
    }
    memo.set(t, out);
  }
  return memo.get(t);
}
// hand：手札 [{ n, cost, c }]、deck：自分のデッキ [{ n, cost, t（文） }]、mana：マナ [カード]、o：{ mana（枚数）, hold（n → 残す札か） } → 先にマナへ置く札の番号（なければ -1）
export function seatCharge(hand, deck, mana, o) {
  let best = -1, bv = 0;
  hand.forEach((x, i) => {
    if (!(x.cost > o.mana + 2)) return; // もうすぐ手札から使える
    for (const s of deck) {
      if (s.n === x.n || !(s.cost > 0) || s.cost >= x.cost) continue;
      const fs = manaOut(s.t).filter((f) => matchFilter(f, x.c));
      if (!fs.length || mana.some((m) => fs.some((f) => matchFilter(f, m)))) continue; // もうマナに出せる物がある
      const v = x.cost - s.cost + (hand.some((y) => y.n === s.n) ? 10 : 0); // 出すカードも手札にあるほうから
      if (v > bv) (bv = v), (best = i);
    }
  });
  return best >= 0 && !(o.hold && o.hold(hand[best].n)) ? best : -1;
}
