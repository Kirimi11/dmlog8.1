// 12-27：ブロックの画面で、選んだクリーチャーの文の窓を置く場所。
// 縦：自分の場のすぐ下（手札とシールドの上）。横：ブロックできるクリーチャー・攻撃しているクリーチャー・題・ボタンに、できるだけ重ならない所
const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
// W・H：画面、s：端の余白、card：選んだカード、own：自分の場、keep：[{ r: 避ける物, w: 重さ }]、bar：下のボタンの上の端（縦）、nat：窓の中身の高さ
export function blockPlace({ tall, W, H, s, card, own, keep = [], bar, nat }) {
  if (tall) {
    const width = Math.min(W - s.l - s.r, 460), lo = bar - 8;
    const top = Math.max(s.t, Math.min((own ? own.bottom : card.bottom) + 8, lo - Math.min(nat, 120)));
    return { left: Math.round((W - width) / 2), top: Math.round(top), width, maxHeight: Math.round(lo - top) };
  }
  const width = Math.round(Math.min(320, Math.max(230, W * 0.29))), all = H - s.t - s.b;
  let best = null;
  for (const h of [...new Set([nat, 220, 160].map((x) => Math.min(nat, x, all)))])
    for (let left = s.l; left + width <= W - s.r + 0.5; left += 8)
      for (let top = s.t; top + h <= H - s.b + 0.5; top += 8) {
        const me = { left, top, right: left + width, bottom: top + h };
        const far = Math.max(0, card.left - me.right, me.left - card.right) + Math.max(0, card.top - me.bottom, me.top - card.bottom);
        const v = keep.reduce((n, k) => n + (hit(me, k.r) * k.w) / 100, 0) + far * 0.03 + (nat - h) * 0.1;
        if (!best || v < best.v - 1e-6) best = { v, left, top, h };
      }
  return best ? { left: Math.round(best.left), top: Math.round(best.top), width, maxHeight: Math.round(best.h) } : { left: s.l, top: s.t, width, maxHeight: all };
}
