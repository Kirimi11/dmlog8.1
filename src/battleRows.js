// バトルゾーンの並べ方（2026-12-24）：1列で大きく置けない数になったら、小さくせずに2段（それでも小さすぎる時は3段・4段）に分ける
// widths(w)：カードの幅が w の時の、1体ごとの横幅（タップ・オーラなどを足したもの）の一覧
export const GAP = 6, ROW_GAP = 8, PAD_V = 26;
export const lines = (ws, avail) => { let n = 1, x = 0; for (const w of ws) { if (x && x + GAP + w > avail) { n++; x = w; } else x += (x ? GAP : 0) + w; } return n; };
export const zoneH = (w, r, pad = PAD_V, ratio = 1.4) => r * Math.round(w * ratio) + (r - 1) * ROW_GAP + pad;
// r 段に入る一番せまい横幅。並べる枠をこの幅にすると、8＋1 のように片よらず 5＋4 に分かれる（順番は変えない）
export function rowWidth(ws, r) {
  let lo = Math.max(0, ...ws), hi = ws.reduce((a, w) => a + w + GAP, -GAP);
  while (lo < hi) { const m = (lo + hi) >> 1; if (lines(ws, m) <= r) hi = m; else lo = m + 1; }
  return lo;
}
// strict：横画面のように場所の高さが決まっている時（はみ出さない大きさまで小さくする）
// base：少ない時の幅、room：この場所に使える高さ（分からない時は null）。→ { w, rows, max: 並べる枠の幅 }
export function fitRows({ widths, base, avail, room = null, pad = PAD_V, strict = false, ratio = 1.4 /* カードの高さ÷幅 */ }) {
  const most = (r) => { for (let w = base; w >= (strict ? 18 : 32); w -= 2) if (lines(widths(w), avail) <= r) return w; return 0; };
  const w1 = most(1);
  if (w1 >= base * 0.86) return { w: w1, rows: 1, max: avail }; // 少ない時は今までどおり1列
  const low = strict ? 18 : Math.min(42, base); // 高さが足りなくても、これより小さくはしない（足りない分は画面を縦に動かす）
  let pick = { w: w1, rows: 1, max: avail };
  for (const r of [2, 3, 4]) {
    let w = most(r);
    if (room != null) while (w > low && zoneH(w, r, pad, ratio) > room) w -= 2;
    if (w > pick.w + 3) pick = { w, rows: r, max: rowWidth(widths(w), r) };
    if (pick.w >= Math.min(42, base)) break; // 2段で読める大きさなら、3段にはしない
  }
  return pick.w ? pick : { w: strict ? 18 : 32, rows: 9, max: avail };
}
