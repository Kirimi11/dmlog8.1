// マナの置き順（2026-12-28。cpuFlags().curve の時だけ）：手札を、今の番から3つ先の番まで「どれを置いて、どれを使うか」で並べてみて、いちばん無駄なく動ける順に置く。どのデッキにも効く形で、カード名は使わない。
// 多色はタップして置かれるので、使うカードのない番（1ターン目など）に置き、使いたい番には単色を置く。マナを増やすカードを早く使うと、その先の番に使えるマナが増える所まで数える。
// l：手札 [{ n, cost, civ, dead, boost, stay }]、m：マナの文明 [[…]…]、fm：そのうち今使えるマナの文明、w(札)：大事さ、skip：この番はもう使えない（マナだけ置く）
const G = 0.8, UP = 1.2; // UP：マナが1枚多い事の値打ち（3つ先の番より後も使えるので）
function casts(r, use) { // その番に使う組（2枚まで）。値打ちの高い順に6つ
  const cs = new Set(use.flat()), k = use.length, ok = r.map((x, i) => i).filter((i) => !r[i].dead && r[i].cost > 0 && r[i].cost <= k && (r[i].civ || []).every((v) => cs.has(v)));
  const o = [[]], seen = new Set();
  const add = (s) => { const key = s.map((i) => r[i].n).sort().join("|"); if (!seen.has(key)) seen.add(key), o.push(s); };
  ok.forEach((i) => add([i]));
  ok.forEach((i, a) => ok.slice(a + 1).forEach((j) => { if (r[i].cost + r[j].cost <= k) add([i, j]); }));
  return o;
}
export function curveBest(l, c, { m, fm = m, w, turns = 3 }) { // → { v, at }：at＝その並べ方で、マナを増やすカードを最初に使う番（0＝今。使わなければ 9）
  const go = (t, r, mana, use0, ch) => { // ch：置く札（決めてある時）。返り値：そこから先の値打ち
    let best = { v: -1e9, at: 9 };
    const sn = new Set(), opts = ch ? [ch] : [...r.filter((x) => !sn.has(x.n) && sn.add(x.n)), null]; // null：引いたカードを置く（タップして入る物として数える）
    for (const x of opts) {
      const mu = !x || (x.civ || []).length !== 1, r2 = x ? r.filter((y) => y !== x) : r, use = mu ? use0 : [...use0, x.civ], lose = x && !r2.some((y) => y.n === x.n) ? w(x) * 0.25 : 0, all = [...mana, x ? x.civ || [] : []];
      const v = casts(r2, use).map((s) => ({ s, v: s.reduce((a, i) => a + w(r2[i]) + (r2[i].boost ? UP : 0), 0) })).sort((a, b) => b.v - a.v);
      const last = t + 1 >= turns, L = last ? v.slice(0, 1) : v.slice(0, 6);
      for (const { s, v: q } of L) {
        const up = s.filter((i) => r2[i].boost).length;
        const nx = last ? { v: 0, at: 9 } : go(t + 1, r2.filter((_, i) => !s.includes(i)), up ? [...all, ...Array(up).fill([])] : all, up ? [...all, ...Array(up).fill([])] : all, null), z = q - lose + G * nx.v;
        if (z > best.v + 1e-9) best = { v: z, at: up ? t : nx.at };
      }
    }
    return best;
  };
  return go(0, l, m, fm, l[c]);
}
export const curveVal = (l, c, o) => curveBest(l, c, o).v;
// 置く札を替えるのは、マナを増やすカードを早く使えるようになる時だけ（全部の番に広げると、448組で232勝→222勝だった）
// → { j（置く札の番号）, d（今の選び方との差） } | null。o.keep：今の札がいちばん良くて、ほかより早く使えるなら { j: cur } で支える
export function curveCharge(l, cur, o) {
  if (l.length < 2 || o.m.length > 5) return null;
  const sn = new Set([l[cur].n]), { v: a, at: ra } = curveBest(l, cur, o), min = o.min ?? 0.3;
  let b = null, up = -1e9;
  l.forEach((x, i) => { if (sn.has(x.n)) return; sn.add(x.n); const { v, at } = curveBest(l, i, o); up = Math.max(up, v); if (v >= a + min && at < ra && at <= 1 && (!b || v > b.v)) b = { j: i, v, d: v - a }; });
  return b || (o.keep && a >= up + min ? { j: cur, v: a, d: a - up } : null);
}
