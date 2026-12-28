// ループの1周が「次もまた同じ手順で始められるか」を確かめる部品（12-28。《アルカディア・スパーク》で決める創世竜のループ）
// ① manaSteady：全部アンタップの状態から始めると、1周目だけアンタップのマナが1枚減って見えた。終わった形からもう2周まねて、減らなければ続く
// ② searchOk：めくった札から取る所（《グレートブルーの海幻》を好きな回数）。1周の中に「取る札だけが手札に移って、ほかは元に戻る」くり返しがあれば、必ず取れる

const isUntap = (o) => /^pick\|mana\|untap\|/.test(o.sl || "");
export function manaSteady(ops, s, civsOf, cardCivs) {
  const isNest = (o) => o.k === "loop" && (o.L || {}).untap > 0;
  if (!ops || !s || !s.z || !ops.some((o) => isUntap(o) || isNest(o))) return false;
  // 手順の中で、マナのカードそのものが動く・手でタップする所があれば、ここでは決めない
  if (ops.some((o) => o.k === "tap" || o.k === "hand" || (/^(do|next)$/.test(o.k) && !isUntap(o) && /\|mana\|/.test(`${o.sl || ""}|`) && !o.skip && (o.refs || []).length))) return false;
  const cards = Object.values(s.cards), cv = {}, civOf = (n) => cv[n] || (cv[n] = (cards.find((c) => c.n === n) || {}).c || null);
  const M = s.z.mana.map((id) => ({ c: civsOf(id) || [], tap: !!s.cards[id].tap })), up = () => M.filter((m) => !m.tap), f0 = up().length;
  // 払う手順だけを順に並べる：{ k:"pay", n（枚数）, c（要る文明） }・{ k:"un", n }。文明は、その支払いで使うカードの文明（1つずつ要る）
  const L = [];
  let last = null;
  for (const o of ops) {
    if (o.k === "use" && o.ref) last = o.ref.n;
    else if (o.k === "pay") { const n = (o.refs || []).filter((x) => x.z === "mana").length, c = last && civOf(last); if (!c) return false; L.push({ k: "pay", n, c: (cardCivs(c) || []).slice(0, n) }); } else if (isNest(o)) L.push({ k: "all", c: o.civ || [], n: o.L.tail == null ? 1 : o.L.tail, free: ((o.L.parts || {}).free) || 0 }); else if (isUntap(o)) L.push({ k: "un", n: (o.refs || []).length });
  }
  const T = [...L, ...L];
  // at の後、次のアンタップまでに要る文明ごとの枚数
  const need = (at) => { const m = {}; for (let i = at + 1; i < T.length && T[i].k === "pay"; i++) T[i].c.forEach((c) => (m[c] = (m[c] || 0) + 1)); return m; };
  const has = (c) => up().filter((m) => m.c.includes(c)).length;
  for (let i = 0; i < T.length; i++) {
    const o = T[i], nx = need(i);
    let left = o.n;
    if (o.k === "pay") {
      for (const c of o.c) { const m = up().filter((y) => y.c.includes(c)).sort((x, y) => x.c.length - y.c.length)[0]; if (!m) return false; m.tap = true; left--; }
      while (left > 0) { const l = up(), m = l.find((y) => y.c.every((c) => !nx[c] || has(c) > nx[c])) || l[0]; if (!m) return false; m.tap = true; left--; }
    } else if (o.k === "all") { // はさんだマナアンタップのループ：n枚（その文明）だけタップで残る
      if (up().length < o.free) return false;
      M.forEach((m) => (m.tap = false));
      while (left-- > 0) { const m = up().find((y) => !o.c.length || y.c.some((c) => o.c.includes(c))) || up()[0]; if (!m) return false; m.tap = true; }
    } else {
      while (left > 0) { const l = M.filter((y) => y.tap), m = l.find((y) => y.c.some((c) => nx[c] && has(c) < nx[c])) || l[0]; if (!m) break; m.tap = false; left--; }
    }
    if ((i + 1) % L.length === 0 && up().length < f0) return false;
  }
  return true;
}

const cnt = (l) => (l || []).reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
const loose = (z) => { const o = {}; Object.keys(z || {}).forEach((k) => (o[k] = cnt((z[k] || []).map((x) => (k === "mana" || k === "battle" ? String(x).replace(/\|T(?=\||$)/g, k === "mana" ? "" : "|") : x))))); return o; };
// x から y へ：names だけが山札から手札に移り、ほかは同じか
function onlyTook(x, y, names) {
  const A = loose(x), B = loose(y), N = cnt(names);
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) for (const n of new Set([...Object.keys(A[k] || {}), ...Object.keys(B[k] || {})])) {
    const d = ((B[k] || {})[n] || 0) - ((A[k] || {})[n] || 0), want = k === "deck" ? -(N[n] || 0) : k === "hand" ? N[n] || 0 : 0;
    if (d !== want) return false;
  }
  return true;
}
// snaps：1周の中の区切り（始めと終わりも入れる。{ q, z, res, stk, once }）、ops：1周の手順 → { ok, names, why }。めくる所がなければ null
export function searchOk(snaps, ops) {
  const L = (ops || []).filter((o) => o.rnd && !o.whole && (o.refs || []).length); // whole：見た札を全部同じ所へ置く所は、何がめくれても同じ
  if (!(ops || []).some((o) => o.rnd && !o.whole)) return null;
  const all = L.flatMap((o) => o.refs.map((r) => r.n));
  for (const o of L) {
    const names = o.refs.map((r) => r.n);
    if (/^pick\|deck\|/.test(o.sl || "") && o.refs.every((r) => r.z === "deck")) continue; // 山札を全部見て取る所は、山札にあれば必ず取れる
    if (o.refs.some((r) => r.z !== "look")) return { ok: false, names: all, why: `めくった《${names[0]}》を必ず取れるか分からない` };
    let ok = false;
    for (let j = 0; j < snaps.length && !ok; j++) {
      if (!(snaps[j].q > o.q)) continue;
      for (let i = j - 1; i >= 0 && !ok; i--) {
        const a = snaps[i], b = snaps[j];
        if (a.q > o.q || b.busy) continue;
        const less = Object.keys(a.stk || {}).some((k) => ((b.stk || {})[k] || 0) < a.stk[k]), once = (b.once || []).some((y) => !(a.once || []).includes(y));
        const mana = (b.res && a.res && b.res.mana >= a.res.mana && b.res.cr >= a.res.cr) || false;
        if (!less && !once && mana && onlyTook(a.z, b.z, names)) ok = true;
      }
    }
    if (!ok) return { ok: false, names: all, why: `《${names[0]}》を取るまで好きなだけめくれることが、この1周では分からない。めくる動きだけで元の盤面に戻る形なら認められます` };
  }
  return { ok: true, names: all, why: "" };
}

// ── 山札の中身を本人が知っているか ──
// K：知っているカードの Set。1つの操作の前 p と後 n を比べて直す。shuf：その操作で切り直しがあったか、label：操作の名前
// 返す値：この操作で山札から出たカード [{ id, at（上から何枚目だったか）, kn（知っていたか）, all（山札を全部見た）}]
const OPEN = ["hand", "grave", "mana", "battle", "look", "hyper"];
export function deckSee(K, p, n, shuf, label) {
  const D0 = (p && p.z && p.z.deck) || [], D1 = (n && n.z && n.z.deck) || [], out = [];
  if (D0 === D1) return out;
  const in1 = new Set(D1), in0 = new Set(D0);
  D0.forEach((id, i) => { if (!in1.has(id)) out.push({ id, at: i, kn: K.has(id), all: !D1.length }), K.delete(id); });
  const came = D1.filter((id) => !in0.has(id)), a = D0.filter((id) => in1.has(id)), b = D1.filter((id) => in0.has(id));
  const mixed = a.some((id, i) => id !== b[i]) || (shuf && (!came.length || /山札を?シャッフル|加えてシャッフル|切り直/.test(label || "")));
  const seen = (id) => OPEN.some((z) => (p.z[z] || []).some((h) => h === id || ((p.cards[h] || {}).under || []).includes(id))) || ((p.z.shield || []).includes(id) && (p.cards[id] || {}).up);
  const one = came.length > 0 && came.every((id) => seen(id) && (n.cards[id] || {}).n === (n.cards[came[0]] || {}).n); // 切っても、同じ名前だけなら（1枚だけの時も）並びが分かる（《パーリ騎士の心絵》で墓地の1枚を山札へ）
  if (mixed && !(one && !a.length)) return K.clear(), out;
  came.forEach((id) => ((!shuf || one) && seen(id) ? K.add(id) : K.delete(id)));
  return out;
}

// ── 1つの決まり：次の1周の手順が使う物だけを見て、同じ手順でもう1周始められるか（12-28 ユーザー「山札を経由しても他の状況がループに影響しなければループとみなす」）──
// A・B：1周の前と後 { s, kd（山札の知っているカード）}、parts：lapParts の答え、srch：searchOk の答え、pulls：1周の間に山札から出たカード、low：1周の間でいちばん少なかった山札の枚数、steady：マナはまわる（manaSteady）
// → { ok, why, left（あと何周できるか。いくらでもなら null）, dk（始まりの盤面に要る山札の条件）}
const names = (s, z) => cnt((s.z[z] || []).map((i) => (s.cards[i] || {}).n));
const ZJ = { hand: "手札", grave: "墓地", hyper: "超次元", mana: "マナ" };
const usedIds = (ops) => new Set((ops || []).filter((o) => !o.any && !o.whole && !/^rest\|/.test(o.sl || "")).flatMap((o) => [o.ref, o.src, ...(o.refs || [])]).filter((r) => r && r.id != null).map((r) => r.id));
export function nextLap({ A, B, ops, parts, srch, pulls, low, steady }) {
  const s0 = A.s, s1 = B.s, no = (why, dkNg) => ({ ok: false, why, left: null, dk: null, deck: !!dkNg });
  if (!ops || !parts) return no("");
  // 1) 山札から来て手順で使ったカード：好きなだけめくって取れる物か、本人が並びを知っていた物だけ
  const U = usedIds(ops), D0 = s0.z.deck, D1 = s1.z.deck, nm = (s, i) => (s.cards[i] || {}).n, took = new Set((ops || []).filter((o) => o.rnd).flatMap((o) => (o.refs || []).map((r) => r.id))), dk = { at: [], in: [], min: 0 };
  for (const p of pulls || []) {
    if (!U.has(p.id)) continue;
    const i = D0.indexOf(p.id), n = nm(s0, p.id) || nm(s1, p.id);
    if (took.has(p.id) && ((srch && srch.ok) || (p.all && D1.length <= D0.length))) { if (i >= 0 && !dk.in.includes(n)) dk.in.push(n); continue; }
    if (!p.kn) return no(took.has(p.id) && srch && srch.why ? srch.why : `1周の途中で山札から来た《${n}》を使っている。次の周でも来るとは言えない`, true);
    if (i < 0) continue; // 1周の中で自分で置いて引いた物：始まりの盤面には要らない
    if (nm(s1, D1[i]) !== n || !B.kd.has(D1[i])) return no(`山札の上から${i + 1}枚目が《${n}》に戻っていない`, true);
    if (dk.at.every((x) => x.i !== i)) dk.at.push({ i, n });
  }
  dk.at.sort((x, y) => x.i - y.i);
  // 2) 減っていく物：次の1周に要る枚数を割るまでの周の数
  let left = null, why = "";
  const cap = (have, need, d, w) => { if (d >= 0) return; const l = Math.max(0, Math.floor((have - need) / -d) + 1); if (have < need) return void ((left = 0), (why = w)); if (left == null || l < left) (left = l), (why = w); };
  const use = D0.length - Math.min(low == null ? D0.length : low, D0.length);
  if (use > 0) dk.min = use + 1;
  cap(D1.length, use + 1, D1.length - D0.length, `山札が1周で${D0.length - D1.length}枚へる`);
  for (const z of ["hand", "grave", "hyper", "mana"]) {
    const a = names(s0, z), b = names(s1, z), want = cnt(parts[z]);
    for (const n of Object.keys(want)) {
      if ((b[n] || 0) < want[n]) { if (D1.some((i) => nm(s1, i) === n) && !D0.some((i) => nm(s0, i) === n)) return no(`次の1周に要る《${n}》が山札に行ったまま。必ず引けるとは言えない`); return no(`次の1周に要る《${n}》が${ZJ[z]}に戻っていない`); }
      cap(b[n] || 0, want[n], (b[n] || 0) - (a[n] || 0), `${ZJ[z]}の《${n}》が1周で${(a[n] || 0) - (b[n] || 0)}枚へる`);
    }
  }
  const anyN = (ops || []).filter((o) => o.any).length; // どのカードでもよい所：手札の枚数だけ見る
  if (anyN) cap(s1.z.hand.length, 1, s1.z.hand.length - s0.z.hand.length, `手札が1周で${s0.z.hand.length - s1.z.hand.length}枚へる`);
  const up = (s) => s.z.mana.filter((i) => s.cards[i] && !s.cards[i].tap).length;
  if (!steady) { if (up(s1) < (parts.free || 0)) return no(`使えるマナが次の1周に${parts.free - up(s1)}枚足りない`); cap(up(s1), parts.free || 0, up(s1) - up(s0), `使えるマナが1周で${up(s0) - up(s1)}枚へる`); }
  if (left === 0) return { ...no(why), end: true }; // end：同じ1周はできたが、次の1周の分がもうない
  const net = Object.entries({ hand: "手札", mana: "マナ", grave: "墓地", battle: "バトルゾーンのカード", shield: "シールド", deck: "山札" }).map(([z, l]) => ({ l, n: (s1.z[z] || []).length - (s0.z[z] || []).length })).filter((x) => x.n);
  return { ok: true, why, left, net, dk: dk.at.length || dk.in.length || dk.min ? dk : null };
}
