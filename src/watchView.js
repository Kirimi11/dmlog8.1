// 観戦（12-26）：対戦している人の画面から、観戦する人だけに送る盤面を作る（送る先は api/room.js の wv。相手には届かない所）。
// 入れる物：手札・場・マナ・墓地・超次元・かかっている効果・処理している効果・操作の文。
// 入れない物：裏向きのシールドの中身・山札の中身と、山札の上から見ているカード（公開している時だけ出す）・超GRの並び・裏向きのカードの名前
import { brief, effBrief } from "./cpuReplay.js";
export function hiddenIds(st) {
  const h = new Set(), C = st.cards || {}, z = st.z || {};
  const deep = (id, f) => { const c = C[id]; if (!c) return; f(id, c); (c.under || []).forEach((u) => deep(u, f)); };
  (z.shield || []).forEach((id) => deep(id, (x, c) => c.up !== true && h.add(x)));
  ["deck", "gr"].forEach((k) => (z[k] || []).forEach((id) => deep(id, (x) => h.add(x))));
  if (!st.reveal) (z.look || []).forEach((id) => deep(id, (x) => h.add(x)));
  ["battle", "mana", "hyper", "abyss"].forEach((k) => (z[k] || []).forEach((id) => deep(id, (x, c) => { if (c.up === false) h.add(x); (c.seal || []).forEach((s) => h.add(typeof s === "object" ? s.id : s)); })));
  return h;
}
// o：{ dn:デッキ名, first:先攻か, me:自分の番か, g:何戦目, ph, log:相手に送るのと同じ（隠した）操作の文, eff, p:場のパワー, ds:していること, fx, more:待っている効果の数, res:勝ち負け }
export function watchView(st, o) {
  const N = [], map = new Map(), no = (n) => { if (!map.has(n)) (map.set(n, N.length), N.push(n)); return map.get(n); };
  const hid = hiddenIds(st), cards = { ...st.cards };
  hid.forEach((id) => { if (cards[id]) cards[id] = { id, n: "", up: false, tap: !!cards[id].tap, under: cards[id].under || [] }; });
  const w = {};
  (st.z.battle || []).forEach((id, i) => { if (!hid.has(id) && o.p && o.p[i] != null) w[id] = o.p[i]; });
  const s = brief({ ...st, cards }, no, w);
  try { const e = effBrief(o.eff ? o.eff(st) : []); if (e !== "[]") s.e = e; } catch { /* 出せない時は書かない */ }
  const f = o.fx;
  return {
    s, N, dn: String(o.dn || "").slice(0, 40), f: o.first ? 1 : 0, me: o.me ? 1 : 0, t: st.turn || 0, g: o.g || 0, ph: o.ph || "lobby", log: o.log || [],
    ...(o.ds || f ? { d: { s: o.ds || "fx", ...(f && f.name && !hid.has(f.src) ? { n: f.name } : {}), ...(o.more ? { q: o.more } : {}) } } : {}),
    ...(o.res ? { r: { win: o.res.win ? 1 : 0, reason: o.res.reason || "", ...(o.res.draw ? { draw: 1 } : {}) } } : {}),
  };
}
