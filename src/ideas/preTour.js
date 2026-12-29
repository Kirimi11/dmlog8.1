// 案48：大会前の1枚まとめの中身（画面を使わない計算だけ）
const rec = (l) => ({ w: l.filter((m) => m.result === "win").length, l: l.filter((m) => m.result === "lose").length });
const t = (v) => (v || "").trim();
// 相手のリストから、相手の番でも急に使われるカード（受け札）を枚数の多い順に
const GUARD = [["S・トリガー", /^(スーパー・)?S・トリガー|このクリーチャーに「S・トリガー」を与える/m], ["G・ストライク", /^G・ストライク/m], ["S・バック", /^S・バック/m], ["ニンジャ・ストライク", /^(ウラ・)?ニンジャ・ストライク/m], ["革命0トリガー", /^革命0トリガー/m], ["攻撃の時に出る", /^(侵略|革命チェンジ)/m]];
export function guardCards(cards, textOf) {
  return (cards || []).map((c) => {
    const e = String(textOf(c.n) || "").replace(/（[^）]*）/g, ""), k = GUARD.find(([, re]) => re.test(e));
    return k ? { n: c.n, q: +c.q || 1, k: k[0] } : null;
  }).filter(Boolean).sort((a, b) => b.q - a.q);
}
export function preRows({ dist, matches, my, rate, top = 6, keyOf }) {
  const K = (n) => (keyOf ? keyOf(t(n)) : t(n)); // 呼び名だけ変わったデッキの記録も合わせる（src/deckNames.js）
  const mine = (matches || []).filter((m) => t(m.myDeck) === t(my));
  return (dist || []).filter((d) => d.share > 0).slice(0, top).map((d) => {
    const all = (matches || []).filter((m) => K(m.opponentDeck) === K(d.name)), l = mine.filter((m) => K(m.opponentDeck) === K(d.name));
    const lost = all.filter((m) => m.result === "lose");
    const why = new Map(), key = new Map();
    for (const m of lost) for (const x of String(m.note || "").match(/#[^\s#]+/g) || []) why.set(x.slice(1), (why.get(x.slice(1)) || 0) + 1);
    for (const m of all) for (const x of new Set(m.keyCards || [])) key.set(x, (key.get(x) || 0) + 1);
    const best = (mp, n) => [...mp].sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
    return { name: d.name, share: d.share, rate: rate(my, d.name), ...rec(l), first: rec(l.filter((m) => m.turnOrder === "first")), second: rec(l.filter((m) => m.turnOrder === "second")), why: best(why, 2), keys: best(key, 3) };
  });
}
// 当たりやすさで重みを付けた勝率の見込み（一覧に出していない相手も入れる）
export function totalRate({ dist, my, rate }) {
  let s = 0, p = 0;
  for (const d of dist || []) if (d.share > 0) (s += d.share), (p += d.share * rate(my, d.name));
  return s ? p / s : null;
}
