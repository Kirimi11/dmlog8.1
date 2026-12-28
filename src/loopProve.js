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
  const L = (ops || []).filter((o) => o.rnd && (o.refs || []).length);
  if (!(ops || []).some((o) => o.rnd)) return null;
  const all = L.flatMap((o) => o.refs.map((r) => r.n));
  for (const o of L) {
    const names = o.refs.map((r) => r.n);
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
