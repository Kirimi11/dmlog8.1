// 新しい記録を、日付の新しい順の並びに混ぜる（今ある記録どうしの順は変えない）
export function mergeNew(entries, matches) {
  const out = [];
  let i = 0;
  for (const m of matches) {
    while (i < entries.length && entries[i].date > m.date) out.push(entries[i++]);
    out.push(m);
  }
  return [...out, ...entries.slice(i)];
}
