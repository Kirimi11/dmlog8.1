// 画面なしの対戦：盤面を並べる（場面集・本物の処理の先読み）。put(s, find, p)：s＝SoloPlay の盤面（自分のデッキで始まったばかりのもの）を p の形にする。
// p：{ turn, hand:[名前], handN:枚数, mana:[名前か{n,tap}], manaN, battle:[名前か{n,tap,un（下の枚数）}], shield:枚数か[名前], grave:[名前], deckN:山札の枚数 }
const Z = ["hand", "mana", "battle", "grave", "shield"];
export function put(s, find, p) {
  for (const z of Z) { s.z.deck.push(...s.z[z]); s.z[z] = []; }
  for (const id of s.z.deck) s.cards[id] = { ...s.cards[id], tap: false, up: false, under: [] };
  let n = 1;
  const take = (nm) => { const i = s.z.deck.findIndex((id) => s.cards[id].n === nm); if (i >= 0) return s.z.deck.splice(i, 1)[0]; const c = find(nm); if (!c) return null; const id = `x${n++}`; s.cards[id] = { id, n: c.n, c, tap: false, up: true, under: [] }; return id; };
  for (const z of ["battle", "mana", "grave", "hand", "shield"]) for (const x of Array.isArray(p[z]) ? p[z] : []) {
    const o = typeof x === "string" ? { n: x } : x, id = take(o.n);
    if (id == null) continue;
    s.cards[id] = { ...s.cards[id], up: z !== "shield", tap: !!o.tap, ...(z === "battle" ? { bt: o.sick ? p.turn : (p.turn || 1) - 1 } : {}) };
    if (z === "battle") for (let k = 0; k < (o.un || 0) && s.z.deck.length > 12; k++) { const u = s.z.deck.pop(); s.cards[u] = { ...s.cards[u], up: true }; s.cards[id] = { ...s.cards[id], under: [...s.cards[id].under, u] }; }
    s.z[z].push(id);
  }
  const fill = (z, k) => { while (s.z[z].length < k && s.z.deck.length) { const id = s.z.deck.pop(); s.cards[id] = { ...s.cards[id], up: z !== "shield" }; s.z[z].push(id); } };
  fill("hand", p.handN || 0); fill("mana", p.manaN || 0); fill("shield", typeof p.shield === "number" ? p.shield : (p.shield || []).length || 5);
  const dn = p.deckN == null ? 26 : p.deckN;
  while (s.z.deck.length > dn) s.z.deck.pop();
  s.turn = p.turn;
  return s;
}
// 自分にも見えていないカード（山札・裏向きのシールド）を混ぜなおす
export function reshuffle(s, rnd) {
  const sh = s.z.shield.filter((id) => !s.cards[id].up && !(s.cards[id].under || []).length), pool = [...s.z.deck, ...sh];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let k = 0;
  s.z.shield = s.z.shield.map((id) => { if (!sh.includes(id)) return id; const x = pool[k++]; s.cards[x] = { ...s.cards[x], up: false, sh0: s.cards[id].sh0 }; return x; });
  s.z.deck = pool.slice(k);
  s.z.deck.forEach((x) => (s.cards[x] = { ...s.cards[x], up: false, sh0: undefined }));
  return s;
}
// 考えていた場面 q（SoloPlay の lookPick が作る）を、2人分のCPUの画面にそのまま並べ、q.ids[j] の手を最初に選ばせる。見えないカードは rnd で混ぜなおす。
// wa：考えていた側・wb：相手（相手のデッキで始まったばかりの画面）・fb(名前)：カード。画面なし（look.js）と、アプリの自己対戦の振り返り（build/buildReal.js の stage）で使う
export function stageBoth(wa, wb, q, j, rnd, fb) {
  const os = q.opp || {}, clone = (x) => JSON.parse(JSON.stringify(x)), y = wb.__dmlogCpuNow();
  wa.__dmlogSim = { force: q.k !== "f" ? { k: q.k, who: q.who, id: q.ids[j] } : q.opts[j] ? { k: "f", clicks: clone(q.opts[j]) } : null };
  wb.__dmlogSim = {};
  wb.__dmlogCpuLoad(put(clone(y.st), fb, { turn: os.turn || q.st.turn, hand: q.known || [], handN: os.hand || 0, mana: (os.mana || []).filter((m) => m && m.n), battle: (os.battle || []).filter((b) => b && b.n).map((b) => ({ n: b.n, tap: b.tap, un: b.u || 0 })), shield: Array.isArray(os.shield) ? os.shield.length : 5, grave: (os.grave || []).filter(Boolean), deckN: typeof os.deck === "number" ? os.deck : 25 }));
  wa.__dmlogCpuLoad(reshuffle(clone(q.st), rnd), { once: q.once, r: q.r, ...(q.fx ? { fx: clone(q.fx) } : {}) });
}
