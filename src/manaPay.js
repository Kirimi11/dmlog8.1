// 召喚・詠唱のほかに、マナをタップして支払う時（逆転撃の支払い・クロスギアのクロス・ルナティック進化など）の決まり（12-27）
//   mana：[{ id, civs:[文明], key }]（アンタップしているマナ）、n：枚数、civs：それぞれ別のカードで払う文明（同じ文明が2つあれば2枚要る。総合ルール112.2a）
// 足りない文明（別々のカードに割り当てる）
export const civLack = (civs, pools) => {
  const own = new Array(pools.length).fill(-1);
  const put = (v, seen) => pools.some((p, j) => !seen[j] && p.includes(civs[v]) && ((seen[j] = true), own[j] < 0 || put(own[j], seen)) && ((own[j] = v), true));
  return (civs || []).filter((_, v) => !put(v, []));
};
export const canPayMana = (mana, n, civs) => mana.length >= n && n >= civs.length && !civLack(civs, mana.map((m) => m.civs)).length;
// 選んだ物（sel）に m を足しても、残りの枚数で文明をそろえられるか
export const payFits = (sel, m, n, civs) => civLack(civs, [...sel, m]).length <= n - sel.length - 1;
// 支払い方が1通りしかない（全部タップする・どれを選んでも同じカード）なら、そのカード。選ぶ余地があれば null
export const onlyWay = (mana, n, civs) => {
  if (!canPayMana(mana, n, civs)) return null;
  const got = [];
  for (const m of mana) if (got.length < n && payFits(got.map((x) => x.civs), m.civs, n, civs)) got.push(m);
  const rest = mana.filter((m) => !got.includes(m));
  const other = got.some((o) => rest.some((i) => i.key !== o.key && !civLack(civs, got.map((x) => (x === o ? i.civs : x.civs))).length)); // 1枚だけ入れかえて別の払い方になるか（マトロイドの交換で、これだけ見ればよい）
  return got.length === n && !other ? got.map((m) => m.id) : null;
};
// 逆転撃をまとめて支払う形：[{ name, n, civs }] → { n, civs, label, names }
export const gyakuSum = (l) => ({ n: l.reduce((a, g) => a + g.n, 0), civs: l.flatMap((g) => g.civs), label: l.map((g) => `${g.civs.join("/")}(${g.n})`).join("＋"), names: l.map((g) => `《${g.name}》`).join("") });
