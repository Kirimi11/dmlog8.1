// 案44：記録のデッキ名・大会名をまとめて直す（画面を使わない計算だけ）。直した分は undo に残し、1回分だけ元に戻せる
export const FIELDS = [["myDeck", "自分のデッキ"], ["opponentDeck", "相手のデッキ"], ["tournament", "大会名"]];
export const UNDO_KEY = "dmlog_bulk_undo";
const v = (m, f) => (m[f] || "").trim();
const pad = (n) => String(n).padStart(2, "0");
export const dayOf = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// 今ある名前と件数（多い順。未記入は最後）
export function nameList(matches, f) {
  const c = new Map();
  for (const m of matches || []) c.set(v(m, f), (c.get(v(m, f)) || 0) + 1);
  return [...c].map(([name, n]) => ({ name, n })).sort((a, b) => (!a.name) - (!b.name) || b.n - a.n || (a.name < b.name ? -1 : 1));
}
// その名前の記録を、日と大会ごとにまとめる（新しい順）
export function groupsOf(matches, f, name) {
  const g = new Map();
  for (const m of matches || []) {
    if (v(m, f) !== name) continue;
    const d = dayOf(m.date), k = `${d}_${v(m, "tournament")}`;
    if (!g.has(k)) g.set(k, { k, d, t: v(m, "tournament"), l: [] });
    g.get(k).l.push(m);
  }
  return [...g.values()].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)).map((x) => ({ ...x, l: [...x.l].sort((a, b) => (a.round || 0) - (b.round || 0) || (a.date < b.date ? -1 : 1)) }));
}
// 直す。大会名は、その日のその大会の記録を全部直す時だけ、ポイントと写真も一緒に動かす
export function applyBulk({ matches, points = [], photos = {} }, { field, ids, to, board }) {
  const S = new Set(ids), name = String(to || "").trim(), items = [], moves = [];
  if (!name) return null;
  const next = matches.map((m) => (S.has(m.id) && v(m, field) !== name ? (items.push([m.id, m[field] || ""]), { ...m, [field]: name }) : m));
  if (!items.length) return null;
  let p = points, ph = photos;
  if (field === "tournament") {
    const was = new Set(matches.filter((m) => S.has(m.id) && v(m, field) && v(m, field) !== name).map((m) => JSON.stringify([v(m, field), dayOf(m.date)])));
    for (const s of was) {
      const [old, d] = JSON.parse(s);
      if (matches.some((m) => !S.has(m.id) && v(m, field) === old && dayOf(m.date) === d)) continue;
      const mv = { old, d, points: [], photos: [] };
      if (!p.some((x) => x.tournament === name && x.date === d)) p = p.map((x) => (x.tournament === old && x.date === d ? (mv.points.push(x.id), { ...x, tournament: name }) : x));
      const a = `${old}__${d}`, b = `${name}__${d}`;
      if (Array.isArray(ph[a]) && ph[a].length) {
        mv.photos = ph[a].map((x) => x.id);
        const { [a]: take, ...rest } = ph;
        ph = { ...rest, [b]: [...(rest[b] || []), ...take] };
      }
      if (mv.points.length || mv.photos.length) moves.push(mv);
    }
  }
  return { matches: next, points: p, photos: ph, undo: { board, field, to: name, items, moves, at: Date.now() } };
}
// 元に戻す。そのあとで手で直した記録は、そのまま残す
export function undoBulk({ matches, points = [], photos = {} }, u) {
  const old = new Map(u.items);
  let n = 0;
  const next = matches.map((m) => (old.has(m.id) && v(m, u.field) === u.to ? (n++, { ...m, [u.field]: old.get(m.id) }) : m));
  let p = points, ph = photos;
  for (const mv of u.moves || []) {
    p = p.map((x) => (mv.points.includes(x.id) && x.tournament === u.to ? { ...x, tournament: mv.old } : x));
    const b = `${u.to}__${mv.d}`, a = `${mv.old}__${mv.d}`, back = (ph[b] || []).filter((x) => mv.photos.includes(x.id));
    if (back.length) {
      const left = ph[b].filter((x) => !mv.photos.includes(x.id));
      ph = { ...ph, [a]: [...(ph[a] || []), ...back], [b]: left };
      if (!left.length) delete ph[b];
    }
  }
  return { matches: next, points: p, photos: ph, n };
}
export const loadUndo = () => { try { return JSON.parse(localStorage.getItem(UNDO_KEY) || "null"); } catch { return null; } };
export const saveUndo = (u) => { try { u ? localStorage.setItem(UNDO_KEY, JSON.stringify(u)) : localStorage.removeItem(UNDO_KEY); return true; } catch { return false; } };
