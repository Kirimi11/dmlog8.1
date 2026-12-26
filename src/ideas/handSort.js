// 案34：手札をコストの小さい順に見せる（見せ方だけ。手札そのものの順は変えない）
const cost = (c) => { const v = c && c.c && c.c.k; const n = typeof v === "number" ? v : parseInt(v, 10); return Number.isFinite(n) ? n : 99; };
export function sortHand(ids, st, opt) {
  if (!opt || !opt.handSort || ids.length < 2) return ids;
  return ids.map((id, i) => [id, cost(st.cards[id]), String((st.cards[id] || {}).n || ""), i]).sort((a, b) => a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[3] - b[3])).map((x) => x[0]);
}
