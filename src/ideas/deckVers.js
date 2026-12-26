// 案41：デッキのリストの版。カードを入れ替えるたびに、前のリストと日時を端末に残す（1デッキ30まで）
// 記録に付けたリストがある対戦はそのリストの版に、ない対戦は、対戦した時に使っていた版に数える
export const VERS_KEY = "dmlog_deck_vers";
const MAX = 30, SHORT = 6 * 3600 * 1000;
export const sigOf = (cards) => (cards || []).filter((c) => c && c.n && +c.q > 0).map((c) => `${c.n}\t${+c.q}`).sort().join("\n");
const cut = (cards) => (cards || []).filter((c) => c && c.n && +c.q > 0).map((c) => ({ n: c.n, q: +c.q }));
const count = (cards) => cut(cards).reduce((a, c) => a + c.q, 0);
const T = (v) => (typeof v === "number" ? v : Date.parse(v) || 0);
const isOf = (m, l) => (m.myDeckList ? m.myDeckList.id === l.id : !!(l.name || "").trim() && (m.myDeck || "").trim() === (l.name || "").trim());
export function loadVers() {
  try { const v = JSON.parse(localStorage.getItem(VERS_KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
// 保存の前と後のデッキの一覧から、カードが変わったデッキの版を足す。続けて直している間（6時間・その間の記録なし）は1つにまとめる
export function addVers(vers, prev, next, matches, now = Date.now()) {
  const old = new Map((prev || []).map((l) => [l.id, l]));
  let out = vers;
  for (const l of next || []) {
    const p = old.get(l.id);
    if (!p || sigOf(p.cards) === sigOf(l.cards)) continue;
    const list = (vers[l.id] || []).slice();
    if (!list.length && count(p.cards) >= 40) list.push({ at: 0, cards: cut(p.cards) }); // 1枚ずつ保存しても、直す前のリストを残す
    if (!list.length) continue;
    const last = list[list.length - 1];
    const full = count(l.cards) >= 40;
    const quick = full && list.length > 1 && now - last.at < SHORT && !(matches || []).some((m) => isOf(m, l) && T(m.date) >= last.at);
    if (quick) list.pop();
    if (full && sigOf(list[list.length - 1].cards) !== sigOf(l.cards)) list.push({ at: now, cards: cut(l.cards) });
    if (out === vers) out = { ...vers };
    out[l.id] = list.slice(-MAX);
  }
  return out;
}
export function noteVers(prev, next, matches) {
  try {
    const v = loadVers(), n = addVers(v, prev, next, matches);
    if (n !== v) localStorage.setItem(VERS_KEY, JSON.stringify(n));
  } catch { /* 残せなくても、デッキの保存は続ける */ }
}
export function diffCards(a, b) {
  const x = new Map(cut(a).map((c) => [c.n, c.q])), y = new Map(cut(b).map((c) => [c.n, c.q]));
  const out = [];
  for (const n of new Set([...x.keys(), ...y.keys()])) { const d = (y.get(n) || 0) - (x.get(n) || 0); if (d) out.push({ n, d }); }
  return out.sort((p, q) => q.d - p.d);
}
// 版ごとの成績（新しい順）。戦っていない版は、いまの版のほかは出さない
export function versionRows(list, matches, vers = loadVers()) {
  let vs = (vers[list.id] || []).map((v) => ({ ...v }));
  const cur = sigOf(list.cards);
  if (!vs.length || sigOf(vs[vs.length - 1].cards) !== cur) vs.push({ at: vs.length ? Date.now() : 0, cards: cut(list.cards) });
  const mine = (matches || []).filter((m) => isOf(m, list));
  for (const m of mine) { // 記録に付いているリストが、どの版とも違う時は、その版を足す
    const c = m.myDeckList && m.myDeckList.cards;
    if (c && c.length && !vs.some((v) => sigOf(v.cards) === sigOf(c))) vs.push({ at: T(m.date), cards: cut(c), rec: true });
  }
  vs.sort((a, b) => a.at - b.at);
  const now = vs.filter((v) => sigOf(v.cards) === cur).pop();
  const own = vs.filter((v) => !v.rec);
  for (const v of vs) v.w = v.l = v.d = 0;
  for (const m of mine) {
    const c = m.myDeckList && m.myDeckList.cards, t = T(m.date);
    const same = c && c.length ? vs.filter((v) => sigOf(v.cards) === sigOf(c)) : null;
    const pool = same && same.length ? same : own;
    const v = pool.filter((x) => x.at <= t).pop() || pool[0];
    if (v) v[m.result === "win" ? "w" : m.result === "lose" ? "l" : "d"]++;
  }
  const used = vs.filter((v) => v === now || v.w + v.l + v.d);
  return used.map((v, i) => ({ ...v, now: v === now, r: v.w + v.l ? Math.round((v.w / (v.w + v.l)) * 100) : null, diff: i ? diffCards(used[i - 1].cards, v.cards) : [] })).reverse();
}
// 2つの端末の分をまとめる（書き出しの読み込み）
export function mergeVers(cur, inc) {
  const out = { ...(cur || {}) };
  for (const [id, l] of Object.entries(inc || {})) {
    if (!Array.isArray(l)) continue;
    const seen = new Set((out[id] || []).map((v) => v.at + sigOf(v.cards)));
    out[id] = [...(out[id] || []), ...l.filter((v) => v && Array.isArray(v.cards) && !seen.has(v.at + sigOf(v.cards)))].sort((a, b) => a.at - b.at).slice(-MAX);
  }
  return out;
}
