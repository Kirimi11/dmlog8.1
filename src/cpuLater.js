// CPU対戦（実験）：答えなかった質問を「あとで答える」にためておく
// 記録（プロフィール）の notes.later に置く（書き出し・読み込みでも残る。まぜ方は mergeLater：質問の id ごとに1つ）
//   [{ id, qk, at（聞いた時刻）, st（ためた時刻）, q（質問の中身：q・kind・card・cands・sit・turn・keys・fam・cat など）, done（答えた・消した時刻） }]
// 答えた・消したものも done をつけてしばらく残す（ほかの端末から読み込んだ時に、また出てこないように）
const MAX_OPEN = 60;
const MAX_DONE = 80;
const KEEP = ["id", "qk", "at", "q", "t", "kind", "card", "cands", "sit", "turn", "keys", "fam", "cat", "ca", "a0"];

const listOf = (n) => (Array.isArray(n.later) ? n.later : (n.later = []));
function tidy(list) {
  const open = list.filter((x) => x && !x.done).sort((a, b) => (a.st || 0) - (b.st || 0)).slice(-MAX_OPEN);
  const done = list.filter((x) => x && x.done).sort((a, b) => (a.done || 0) - (b.done || 0)).slice(-MAX_DONE);
  return [...open, ...done];
}
// 質問（チャットの1つ）をためる。もうあれば何もしない。ps：質問の keys の記録
export function laterAdd(ps, item, now = Date.now()) {
  if (!item || !item.id || item.kind === "teach" || item.kind === "query" || item.a) return false;
  let added = false;
  ps.filter(Boolean).forEach((p) => {
    const n = (p.notes = p.notes || {});
    const l = listOf(n);
    if (l.some((x) => x && x.id === item.id)) return;
    const q = Object.fromEntries(KEEP.filter((k) => item[k] !== undefined).map((k) => [k, item[k]]));
    n.later = tidy([...l, { id: item.id, qk: item.qk || "", at: item.at || now, st: now, q }]);
    added = true;
  });
  return added;
}
// 答えた・消した（どの記録にあっても）
export function laterDone(ps, id, now = Date.now()) {
  ps.filter(Boolean).forEach((p) => {
    const n = p.notes;
    if (!n || !Array.isArray(n.later)) return;
    n.later = tidy(n.later.map((x) => (x && x.id === id && !x.done ? { ...x, done: now } : x)));
  });
}
// 同じ質問（qk）をもうためているか（答えたものも入れる）
export const laterHasQk = (ps, qk) => !!qk && ps.some((p) => p && p.notes && Array.isArray(p.notes.later) && p.notes.later.some((x) => x && x.qk === qk));
// まだ答えていないものの一覧（新しい順）。mutedKeys：しばらく聞かない種類（fam・cat）→ muted をつける
export function laterList(ps, mutedKeys = []) {
  const m = new Map();
  ps.filter(Boolean).forEach((p) => (Array.isArray(p.notes && p.notes.later) ? p.notes.later : []).forEach((x) => {
    if (!x || !x.id) return;
    const o = m.get(x.id);
    m.set(x.id, o ? { ...o, done: Math.max(+o.done || 0, +x.done || 0) || undefined } : x);
  }));
  const mk = new Set(mutedKeys);
  return [...m.values()]
    .filter((x) => !x.done)
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .map((x) => ({ ...x, muted: !!(x.q && (mk.has(x.q.fam) || mk.has(x.q.cat))) }));
}
// 読み込みでまぜる：質問の id ごとに1つ。どちらかで答えていれば答えたことにする
export function mergeLater(keepNotes, otherNotes) {
  const b = otherNotes && otherNotes.later;
  if (!Array.isArray(b) || !b.length) return;
  const a = listOf(keepNotes);
  const m = new Map(a.filter((x) => x && x.id).map((x) => [x.id, x]));
  b.forEach((x) => {
    if (!x || !x.id) return;
    const o = m.get(x.id);
    if (!o) m.set(x.id, { ...x });
    else if (x.done && !(o.done >= x.done)) m.set(x.id, { ...o, done: x.done });
  });
  keepNotes.later = tidy([...m.values()]);
}
