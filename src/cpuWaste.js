// マナに置く直前の用心（2026-12-30）。どのデッキにも効く形で、カード名は使わない。負けた対戦を数えて見つけた、だれが見ても損な置き方だけを替える：
//  ・この番に使えるカードをマナに置いて、そのカードを使えるだけのマナが余る（手札には、この番に使えない札がほかにある）
//  ・置く札の文明やタップのせいで、この番に何も使えない（ほかの札を置けば、何か使える）
// l：手札 [{ n, cost, civ, block（いま使えない・使っても意味がない）, prot（方針・コンボなどで残す札）, s（ふつうの判断の点） }]、cur：置こうとしている札の番号
// o：{ free（使えるマナの文明 [[…]…]）, mana（マナの枚数） } → { j, was, now } | { j: -1 }（置かずに使う） | null（そのまま）
const mono = (c) => (c.civ || []).filter((v) => v !== "無色").length <= 1;
export function canPay(x, pool) {
  if (x.block || !(x.cost > 0) || x.cost > pool.length) return false;
  const need = (x.civ || []).filter((v) => v !== "無色"), used = new Set();
  // 要る文明ごとに、別のマナを1枚ずつ
  const go = (i) => i >= need.length || pool.some((m, k) => { if (used.has(k) || !m.includes(need[i])) return false; used.add(k); if (go(i + 1)) return true; used.delete(k); return false; });
  return go(0);
}
// この番に使える分のコストの合計（いちばん多く使える組）
export function spend(cards, pool) {
  let s = new Set([0]);
  cards.filter((x) => canPay(x, pool)).forEach((x) => { s = new Set([...s, ...[...s].map((v) => v + x.cost).filter((v) => v <= pool.length)]); });
  return Math.max(...s);
}
export function wasteCharge(l, cur, o) {
  const c = l[cur];
  if (!c) return null;
  const rest = (i) => l.filter((_, k) => k !== i), pool = (x) => (mono(x) ? [...o.free, x.civ && x.civ.length ? x.civ : ["無色"]] : o.free);
  const w = spend(rest(cur), pool(c)), own = canPay(c, o.free), left = pool(c).length - w;
  const lost = own && left >= c.cost; // そのまま使えた札を置いて、その分のマナが余る
  if (!lost && w > 0) return null;
  const best = l.map((x, j) => ({ x, j, v: spend(rest(j), pool(x)) })).filter(({ x, j, v }) => j !== cur && x.n !== c.n && !x.prot && v > w && !(canPay(x, pool(x)) && pool(x).length - v >= x.cost)).sort((a, b) => (b.x.s || 0) - (a.x.s || 0) || b.v - a.v)[0];
  if (best) return { j: best.j, was: w, now: best.v };
  // 置き替える札がない：マナが足りていれば、置かずに使う
  if (lost && o.mana >= (l.length < 2 ? 5 : 7)) { const v = spend(l, o.free); if (v > w) return { j: -1, was: w, now: v }; }
  return null;
}
