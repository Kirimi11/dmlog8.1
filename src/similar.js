// 【仮の提案2】似た働きのカードを探す（カードの詳細の「似た働きのカード」）。いらなければ、このファイルと cards.jsx の SimilarCards を消す
// 効果文だけで比べる（別のデータは要らない。新しいカードもそのまま入る）。純粋な関数
const KW = /^(?:[^。、]{1,14}|(?:進化|NEO進化|G-NEO進化|究極進化|S・トリガー|G・ストライク|革命チェンジ|侵略|ニンジャ・ストライク)[^。]*)$/;
const norm = (s) => String(s || "").normalize("NFKC").replace(/[（(][^（）()]*[）)]/g, "").replace(/《[^》]*》/g, "《》").replace(/[+\-−]?\d+/g, "#").replace(/光|水|闇|火|自然/g, "文").replace(/文(?:[、,/]?文)+/g, "文").replace(/バトルゾーンに(?=出)/g, "").replace(/このクリーチャー|このカード|このタマシード|このエレメント|これ/g, "此");
const grams = (s) => { const o = new Set(); for (let i = 0; i + 2 < s.length; i++) o.add(s.slice(i, i + 3)); return o; };
// cards：[{ n, t, e, b }]（e＝効果文）→ 索引
export function simIndex(cards) {
  const L = [], df = new Map();
  cards.forEach((c, i) => [c, ...(c.b || [])].forEach((f) => String((f && f.e) || "").split("\n").forEach((l) => {
    const t = norm(l).trim();
    if (t.length < 10 || KW.test(t)) return;
    const g = grams(t);
    g.forEach((x) => df.set(x, (df.get(x) || 0) + 1));
    L.push({ i, g });
  })));
  const W = new Map(); df.forEach((n, x) => W.set(x, Math.log(1 + L.length / n)));
  L.forEach((q) => { let s = 0; q.g.forEach((x) => (s += W.get(x) ** 2)); q.s = Math.sqrt(s); });
  return { cards, L, W };
}
// name のカードに似た物：[{ n, p：似ている度合い 0〜1 }]。行ごとにいちばん似た行を見て、平均する
export function similarTo(ix, name, max = 12) {
  const at = ix.cards.findIndex((c) => c.n === name);
  const my = ix.L.filter((q) => q.i === at);
  if (at < 0 || !my.length) return [];
  const sc = new Map(), wt = my.reduce((a, q) => a + q.s, 0);
  my.forEach((q) => {
    const best = new Map();
    for (const r of ix.L) {
      if (r.i === at) continue;
      const [a, b] = q.g.size < r.g.size ? [q.g, r.g] : [r.g, q.g];
      let s = 0; for (const x of a) if (b.has(x)) s += ix.W.get(x) ** 2;
      s /= q.s * r.s;
      if (s > 0.3 && s > (best.get(r.i) || 0)) best.set(r.i, s);
    }
    best.forEach((s, i) => sc.set(i, (sc.get(i) || 0) + (s * q.s) / wt));
  });
  // 同じくらい似ている時は、種類・文明・コストが近い物を先に
  const me = ix.cards[at], near = (c) => (String(c.t || "") === String(me.t || "") ? 0.04 : 0) + ((c.c || []).some((v) => (me.c || []).includes(v)) ? 0.04 : 0) - Math.min(8, Math.abs((parseInt(c.k, 10) || 0) - (parseInt(me.k, 10) || 0))) * 0.01;
  return [...sc].filter(([, p]) => p >= 0.25).map(([i, p]) => [i, p + near(ix.cards[i])]).sort((a, b) => b[1] - a[1]).slice(0, max).map(([i, p]) => ({ n: ix.cards[i].n, p }));
}
