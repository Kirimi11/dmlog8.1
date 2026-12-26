// 案42：1か月のまとめの数字（相手の名前は使わない）
const pad = (n) => String(n).padStart(2, "0");
const ym = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const rec = (l) => {
  const w = l.filter((m) => m.result === "win").length, x = l.filter((m) => m.result === "lose").length;
  return { n: l.length, w, l: x, d: l.length - w - x, r: w + x ? Math.round((w / (w + x)) * 100) : null };
};
const by = (l, f) => {
  const m = new Map();
  for (const x of l) { const k = f(x); if (k) m.set(k, [...(m.get(k) || []), x]); }
  return m;
};
const top = (l, k, n) => [...by(l, (m) => (m[k] || "").trim())].map(([name, x]) => ({ name, ...rec(x) })).sort((a, b) => b.n - a.n || b.w - a.w).slice(0, n);
export function monthSum(matches, points, y, mo) {
  const key = `${y}-${pad(mo + 1)}`;
  const l = (matches || []).filter((m) => ym(m.date) === key), p = (points || []).filter((x) => String(x.date || "").startsWith(key));
  const events = new Set([...l.filter((m) => (m.tournament || "").trim()).map((m) => `${m.tournament.trim()}_${new Date(m.date).getDate()}`), ...p.filter((x) => (x.tournament || "").trim()).map((x) => `${x.tournament.trim()}_${+x.date.slice(8, 10)}`)]).size;
  const rank = p.map((x) => (x.rank === "" || x.rank == null ? 0 : Number(x.rank))).filter((r) => r >= 1);
  const medals = [["優勝", 1, 1], ["2位", 2, 2], ["ベスト4", 3, 4], ["ベスト8", 5, 8]].map(([t, a, b]) => [t, rank.filter((r) => r >= a && r <= b).length]);
  const turn = ["first", "second"].map((t) => rec(l.filter((m) => m.turnOrder === t)));
  return { y, mo, ...rec(l), events, medals, mine: top(l, "myDeck", 3), opp: top(l, "opponentDeck", 5), first: turn[0], second: turn[1] };
}
