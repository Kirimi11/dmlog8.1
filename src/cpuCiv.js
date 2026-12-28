// マナの色の逆算（2026-12-28。cpuFlags().civ の時だけ）：マナに置く札を「次の番に何を出すか」から選ぶ。どのデッキにも効く形で、カード名は使わない。
// 次の番に出したい札（手札）の文明がマナに足りない時、その文明を出せる札を今の番に置く。
// 多色はタップして置かれるので、出す番に置いても間に合わない。次の番に置いて間に合うのは単色だけ（手札にあるか、山札から引けるか）。
// l：手札 [{ id, n, cost, civ, dead }]、m：マナの文明 [[…]…]、free：今使えるマナ、rest：まだ見えていない自分のカード（山札とシールド）の文明 [[…]…]、w(札)：大事さ（切り札ほど大きい）
const need = (c) => new Set(c.civ || []);
export const mono = (v, l) => l.filter((x) => x.length === 1 && x[0] === v).length;
// 今の番に使える札の値打ち（1枚。c を置いた時）
function nowV(c, r, m, free, w) {
  const mu = (c.civ || []).length > 1, av = free + (mu ? 0 : 1), M = new Set(m.flat().concat(mu ? [] : c.civ || []));
  return Math.max(0, ...r.filter((x) => !x.dead && x.cost > 0 && x.cost <= av && [...need(x)].every((v) => M.has(v))).map((x) => w(x)));
}
// 次の番に出せる札の値打ち（c を置いた時）。g：その札
export function nextV(c, r, m, rest, w) {
  const M = new Set(m.flat().concat(c.civ || [])), k = m.length + 1;
  let best = { v: 0, g: null, p: 0 };
  for (const g of r) {
    if (g.dead || !(g.cost > 0) || g.cost > k + 1) continue;
    const miss = [...need(g)].filter((v) => !M.has(v)), o = r.filter((x) => x !== g);
    let p = 1;
    if (miss.length > 1) p = 0;
    else if (miss.length) p = o.some((x) => (x.civ || []).length === 1 && x.civ[0] === miss[0]) ? 1 : rest.length ? mono(miss[0], rest) / rest.length : 0;
    else if (g.cost > k && !o.some((x) => (x.civ || []).length <= 1)) p = 0.5; // 次の番に、タップせずに置ける札がいる
    const v = p * w(g);
    if (v > best.v + 1e-9) best = { v, g, p };
  }
  return best;
}
// → { j（置く札の番号）, g（出したい札の名前）, civ（足す文明） } | null（今の選び方のままでよい）
export function civCharge(l, cur, { m, free, rest, w, min = 1.5 }) {
  if (l.length < 2 || m.length > 7) return null;
  const val = (i) => { const c = l[i], r = l.filter((_, k) => k !== i), n = nextV(c, r, m, rest, w); return { i, c, n, t: nowV(c, r, m, free, w) + n.v * 0.9 - (r.some((x) => x.n === c.n) ? 0 : w(c) * 0.25) }; };
  const a = val(cur), M = new Set(m.flat());
  const adds = (x) => !!x.n.g && x.n.p >= 1 && (x.c.civ || []).some((v) => !M.has(v) && (x.n.g.civ || []).includes(v));
  // 今の選び方が、もう足りない文明を足している：それがないと主役を出せないなら、その選び方を支える（先読みの小さな差で変えない）
  if (adds(a)) {
    const o = l.map((_, i) => i).filter((i) => i !== cur && l[i].n !== l[cur].n).map(val).filter((x) => !adds(x)).sort((x, y) => y.t - x.t)[0];
    return o && a.t >= o.t + min ? { j: cur, g: a.n.g.n, civ: (a.c.civ || []).filter((v) => !M.has(v) && (a.n.g.civ || []).includes(v)) } : null;
  }
  let b = null;
  for (let i = 0; i < l.length; i++) {
    if (l[i].n === l[cur].n) continue;
    const x = val(i);
    // 足りない文明を足す札だけ（ほかの選び方は、今までの決め方のまま）
    if (!adds(x) || a.n.g === x.n.g) continue;
    if (x.t >= a.t + min && (!b || x.t > b.t)) b = x;
  }
  return b && { j: b.i, g: b.n.g.n, civ: (b.c.civ || []).filter((v) => !M.has(v) && (b.n.g.civ || []).includes(v)) };
}
