// 案5：入力の候補を「最近の記録で多い順」に。最近の60戦に出ていない名前は、今までどおり全体で多い順で後ろに
export function recentFirst(matches, field, names, n = 60) {
  const last = [...(matches || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, n);
  const c = new Map();
  for (const m of last) {
    const v = (m[field] || "").trim();
    if (v) c.set(v, (c.get(v) || 0) + 1);
  }
  const at = new Map(names.map((v, i) => [v, i]));
  return [...names].sort((a, b) => (c.get(b) || 0) - (c.get(a) || 0) || at.get(a) - at.get(b));
}
