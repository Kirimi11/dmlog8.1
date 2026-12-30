// 呪文をコストを支払わずに唱えられる番の組み立て（2026-12-30）。カード名・デッキ名は使わない。
// デッキに「手札と墓地がそろえば回せるループ」（cpuBook.js の手順書）がある時、引く・山札を見る・墓地やマナから拾う呪文を、どの順で唱えれば部品がそろうかを、
// 自分の山札の並びを何通りも仮に決めて最後まで唱えてみて決める。見るのは自分のデッキの中身（枚数）だけで、並び・裏向きのシールド・相手の手札は見ない
const num = (s) => +String(s).replace(/[^\d]/g, "") || 0;
// 呪文の文 → 手札・墓地・マナ・山札の動き。分からない文は無視する（盤面をさわる効果など）。何も動かなければ null
export function freeOps(text) {
  const t = String(text || "").normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, ""), out = [];
  const md = t.match(/次の中から(\d+)回選ぶ/);
  for (const l of t.split("\n")) {
    const s = l.replace(/^▶/, "");
    let m, k = md && /^▶/.test(l) ? num(md[1]) : 1;
    if (/マナゾーンのカードと手札をまるごと入れ替え/.test(s)) { out.push({ k: "turnover" }); continue; }
    if (/自分のシールドをすべて(?:ブレイクする|手札に加える)/.test(s)) { if ((m = s.match(/カードを(\d+)枚引/))) out.push({ k: "draw", n: num(m[1]) }); out.push({ k: "allshield" }); continue; }
    if (/^相手|^各|相手は?カードを/.test(s)) continue;
    if ((m = s.match(/自分の山札の上から(\d+)枚を見る。(?:それらを1枚ずつ、手札、マナゾーン、墓地、山札の下に置く|その中から1枚をマナゾーンに、残りを墓地に置く)/))) { const o = /それらを1枚ずつ/.test(m[0]) ? { k: "split" } : { k: "mill", n: num(m[1]) }; for (; k > 0; k--) out.push(o); }
    else if ((m = s.match(/(?:^|。)(?:自分は)?カードを(\d+)枚引く/))) for (; k > 0; k--) out.push({ k: "draw", n: num(m[1]) });
    else if ((m = s.match(/種族を1つ選ぶ。その種族のクリーチャーを(\d+)体(?:まで)?、自分の墓地から手札に戻/))) out.push({ k: "race", n: num(m[1]) });
    else if ((m = s.match(/呪文を(\d+)枚(?:まで)?、自分の墓地から手札に戻/))) out.push({ k: "spell", n: num(m[1]) });
    else if (/自分のシールドを1つ手札に加え/.test(s)) out.push({ k: "shield" });
    else if (/自分の山札の上から1枚をマナゾーンに置く。その後、カードを1枚、自分のマナゾーンから手札に戻/.test(s)) out.push({ k: "swap" });
    if (/チャージャー/.test(s)) out.charger = true;
  }
  if (!out.length) return null;
  return out.charger ? Object.assign(out, { charger: true }) : out;
}
// T：カードの種類 [{ n, ops（呪文として使えなければ null）, sp（呪文の面がある）, races（クリーチャーとしての種族） }]、盤面は種類の番号の配列
const cnt = (l, i) => { let c = 0; for (const x of l) if (x === i) c++; return c; };
const cut = (l, i) => { const j = l.indexOf(i); if (j >= 0) l.splice(j, 1); return j >= 0; };
export function makeFree(T, goal) {
  const need = T.map((_, i) => (goal.hand[i] || 0) + (goal.grave[i] || 0)), part = (i) => need[i] > 0;
  const dig = T.map((x) => (x.ops || []).reduce((a, o) => a + (o.k === "draw" ? 2 * o.n : o.k === "split" ? 3.5 : o.k === "mill" ? 3 : o.k === "shield" ? 1.5 : o.k === "allshield" ? 4 : o.k === "turnover" ? 5 : o.k === "swap" || o.k === "spell" ? 1 : 0), 0));
  const done = (s) => T.every((_, i) => cnt(s.hand, i) >= (goal.hand[i] || 0) && cnt(s.grave, i) >= (goal.grave[i] || 0));
  const lack = (s, i) => Math.max(0, need[i] - cnt(s.hand, i) - cnt(s.grave, i));
  // 手札に欲しい度合い：部品（墓地の部品は、墓地から拾える札が手札にあればそのままでよい）→ たくさん見られる呪文
  const want = (s, i, from) => {
    if (part(i)) { const g = !!(T[i].ops || []).some((o) => o.k === "race"), h = cnt(s.hand, i); return (from !== "grave" ? 20 * (lack(s, i) > 0) : 0) + (g && !h ? 15 : 0) + (h < (goal.hand[i] || 0) ? 4 : 1); }
    return T[i].ops ? 1 + dig[i] : 0.1;
  };
  const best = (l, f) => { let b = -1, v = -1e9; for (const i of l) { const x = f(i); if (x > v) (v = x), (b = i); } return b; };
  // 見たカードの置き場所：手札 → マナ → 墓地 → 山札の下 の順に1枚ずつ
  const put = {
    hand: (s, i) => want(s, i, "deck"),
    mana: (s, i) => -want(s, i, "deck") - (part(i) ? 50 : 0) + (T[i].ops ? 0 : 2),
    grave: (s, i) => (part(i) ? 20 : 0) + (T[i].ops ? dig[i] * 0.5 : 0) + (T[i].races.length ? 0.5 : 0),
  };
  const raceOf = (s) => { let b = null, v = 0; const l = {}; for (const i of s.grave) for (const r of T[i].races) (l[r] = l[r] || []).push(i); for (const [r, ids] of Object.entries(l)) { const x = ids.map((i) => (T[i].ops || part(i) ? want(s, i, "grave") : 0)).sort((a, c) => c - a).slice(0, 3).reduce((a, c) => a + c, 0); if (x > v) (v = x), (b = r); } return { r: b, v }; };
  const takeRace = (s, r, n) => { const l = s.grave.filter((i) => T[i].races.includes(r)).sort((a, b) => want(s, b, "grave") - want(s, a, "grave")).slice(0, n); l.forEach((i) => { cut(s.grave, i); s.hand.push(i); }); };
  // 1枚唱える。rc：選ぶ種族（なければ良い物）
  const cast = (s, i, rc) => {
    cut(s.hand, i);
    for (const o of T[i].ops) {
      if (o.k === "draw") for (let k = 0; k < o.n && s.deck.length; k++) s.hand.push(s.deck.pop());
      else if (o.k === "mill") { const l = s.deck.splice(-o.n); if (l.length) { const m = best(l, (x) => put.mana(s, x)); cut(l, m); s.mana.push(m); s.grave.push(...l); } }
      else if (o.k === "split") { const l = s.deck.splice(-4); for (const z of ["hand", "mana", "grave"]) { if (!l.length) break; const x = best(l, (y) => put[z](s, y)); cut(l, x); s[z].push(x); } if (l.length) s.deck.unshift(l[0]); }
      else if (o.k === "race") { const r = rc || raceOf(s).r; if (r) takeRace(s, r, o.n); }
      else if (o.k === "spell") for (let k = 0; k < o.n; k++) { const l = s.grave.filter((x) => T[x].sp); if (!l.length) break; const x = best(l, (y) => want(s, y, "grave")); cut(s.grave, x); s.hand.push(x); }
      else if (o.k === "shield") { if (s.shield.length) s.hand.push(s.shield.pop()); }
      else if (o.k === "allshield") s.hand.push(...s.shield.splice(0));
      else if (o.k === "turnover") { const h = s.hand; s.hand = s.mana; s.mana = h; }
      else if (o.k === "swap") { if (s.deck.length) s.mana.push(s.deck.pop()); if (s.mana.length) { const x = best(s.mana, (y) => want(s, y, "mana")); if (want(s, x, "mana") > 1) cut(s.mana, x), s.hand.push(x); } }
    }
    (T[i].ops.charger ? s.mana : s.grave).push(i);
  };
  const copy = (s) => ({ hand: [...s.hand], grave: [...s.grave], mana: [...s.mana], deck: [...s.deck], shield: [...s.shield] });
  // 引かずにそろうか（墓地から拾うだけの手を4手まで）→ 手順 [{ i, r }]
  const route = (s0) => {
    if (done(s0)) return [];
    if (need.some((n, i) => n > cnt(s0.hand, i) + cnt(s0.grave, i))) return null;
    let q = [{ s: s0, p: [] }]; const seen = new Set();
    for (let d = 0; d < 4; d++) {
      const nx = [];
      for (const { s, p } of q) for (const i of new Set(s.hand)) {
        const o = T[i].ops; if (!o || o.length !== 1 || !["race", "spell"].includes(o[0].k)) continue;
        const rs = o[0].k === "race" ? [...new Set(s.grave.flatMap((x) => (part(x) ? T[x].races : [])))] : [null];
        for (const r of rs) {
          const c = copy(s); cast(c, i, r); const np = [...p, { i, r }];
          if (done(c)) return np;
          const k = [[...c.hand].sort(), [...c.grave].sort()].join("|"); if (!seen.has(k)) seen.add(k), nx.push({ s: c, p: np });
        }
      }
      q = nx;
    }
    return null;
  };
  // ふつうの順：たくさん見る → 拾う。山札は keep 枚より減らさない
  const score = (s, i, keep) => {
    const o = T[i].ops; if (!o) return -1;
    let v = 0;
    if (s.deck.length - o.reduce((a, x) => a + (x.k === "draw" || x.k === "mill" ? x.n : x.k === "split" ? 3 : x.k === "swap" ? 1 : 0), 0) < keep) return -1; // 山札は keep 枚より減らさない
    for (const x of o) {
      if (x.k === "draw") v += 10;
      else if (x.k === "split") v += 9;
      else if (x.k === "mill") v += 6;
      else if (x.k === "swap") v += !s.mana.length ? -99 : 2 + Math.min(8, Math.max(...s.mana.map((y) => (part(y) && !lack(s, y) ? 0 : want(s, y, "mana")))) * 0.6);
      else if (x.k === "spell") { const l = s.grave.filter((y) => T[y].sp && (!part(y) || lack(s, y))); v += l.length ? 1 + Math.max(...l.map((y) => dig[y])) : -99; }
      else if (x.k === "shield") v += s.shield.length > 1 ? 3 : -99;
      else if (x.k === "allshield") v += s.shield.length > 2 ? 4 : -99; // 失敗すると守りがなくなるので、ほかに見る札がなくなってから
      else if (x.k === "turnover") { const g = (l) => l.reduce((a, y) => a + (part(y) ? (lack(s, y) || !cnt(s.hand, y) ? 4 : 1) : dig[y]), 0); const d = g(s.mana) - g(s.hand.filter((y) => y !== i)); v += d > 0 ? Math.min(12, d) : -99; }
      else if (x.k === "race") { const { r } = raceOf(s), c = r ? s.grave.filter((y) => T[y].races.includes(r) && T[y].ops && y !== i).length : 0; v += c && (!part(i) || cnt(s.hand, i) > 1 || s.grave.some((y) => y === i && T[y].races.includes(r))) ? 1.5 + Math.min(3, c) : -99; }
    }
    return v;
  };
  const play = (s, keep) => { // 最後まで唱える → そろったか
    for (let n = 0; n < 24; n++) {
      if (route(s)) return true;
      const i = best([...new Set(s.hand)], (x) => score(s, x, keep) + Math.random() * 0.5);
      if (i < 0 || score(s, i, keep) <= 0) return false;
      cast(s, i);
    }
    return false;
  };
  return { T, need, done, route, raceOf, want, put, score, cast, copy, play };
}
// いまの番に、次に何を唱えるか。S：{ hand, grave, mana, pool（山札と裏向きのシールド：どちらにあるか分からない）, shield（枚数）, ok(i)＝いま唱えられるか }（種類の番号）
// → { i, r（種族）, p（そろう見込み） } か null（そろう見込みがない・手がない）
export function freePlan(F, S, { K = 40, keep = 2, min = 0.05, only = null, late = null } = {}) {
  const at = () => { const l = [...S.pool]; for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return { hand: [...S.hand], grave: [...S.grave], mana: [...S.mana], shield: l.splice(0, S.shield), deck: l }; };
  const s0 = at(), rt = F.route(s0);
  if (rt) return rt.length ? { ...rt[0], p: 1 } : { i: -1, p: 1 };
  let best = null;
  for (const i of new Set(S.hand)) {
    if (!F.T[i].ops || (only && !only(i)) || F.score(s0, i, keep) <= 0) continue;
    let w = 0;
    for (let k = 0; k < K; k++) { const s = at(); F.cast(s, i); if (F.play(s, keep)) w++; }
    const p = w / K, v = p + F.score(s0, i, keep) * 0.002 - (late ? late(i) : 0); // late：なるべく後に回したい札（相手の場を片づけられる呪文など）
    if (!best || v > best.v) best = { i, p, v, r: F.T[i].ops.some((o) => o.k === "race") ? F.raceOf(s0).r : null };
  }
  return best && best.p >= min ? best : null;
}

// 相手のクリーチャーをまとめて片づける呪文か → いまの手札・墓地の枚数で、foe（[{ cost, p }]）を何体どかせるか。t：呪文の文
export function wipeOf(text, foe, { hand, grave }) {
  const t = String(text || "").normalize("NFKC").replace(/\([^()]*\)/g, ""), n = num((t.match(/次の中から(\d+)回選ぶ/) || [])[1]) || 1, d = num((t.match(/カードを(\d+)枚引く/) || [])[1]);
  if (/手札の枚数以下のコストを持つ相手のクリーチャーをすべて、持ち主の手札に戻/.test(t)) return foe.filter((x) => x.cost <= hand - 1 + d).length;
  const m = t.match(/相手のクリーチャーすべてのパワーを、?自分の墓地にあるカード1枚につき-(\d+)/);
  if (m) return foe.filter((x) => x.p <= num(m[1]) * grave * n).length;
  if (/相手のクリーチャーをすべて(?:破壊|持ち主の(?:手札|マナゾーン|山札))/.test(t)) return foe.length;
  return 0;
}
// 大きいカードを出すまでに、何を手札・マナに集めるか。R：{ ax（タダにするカード）, out:[マナから出せるカード], via:[それを手札から出せる、軽いカード], part:[手札で使う部品], gr:[墓地で使う部品] }
// S：{ hand, mana：名前の配列 }。to：置く先（hand・mana・grave・deck）→ 点（大きいほどそこに置きたい。-60以下は置かない）か null（ふつうの判断）
export function freeKeep(R, S, n, to) {
  const has = (z, l) => S[z].some((x) => l.includes(x)), o = has("hand", R.out), v = has("hand", R.via), late = S.mana.length >= 6;
  if (n === R.ax) return S.mana.includes(R.ax) ? (to === "hand" ? -60 : null) : to === "mana" ? 100 : -90; // 1枚はマナに
  if (R.out.includes(n)) return o ? null : to === "hand" ? 100 : -90;
  if (R.via.includes(n)) return v || late ? null : to === "hand" ? (o ? 90 : 60) : -70; // マナが足りるまでの近道
  if (R.part.includes(n)) return to === "hand" ? 35 : to === "grave" && R.gr.includes(n) ? 30 : null;
  return null;
}
// そろえる前のマナの置き方。cur：置こうとしている札、hand：[{ n, cost }]、b：手順書（need・aux）、outs(n)：その札をマナから出せるカードがデッキにあるか、mana：マナの名前 → 置く札の番号（替えなければ -1）
// ・タダにするカード（重くて手札からは使えない）は、2枚目のマナから、1枚だけ先に置く　・手札と墓地で使う部品は、ほかに置ける札があれば置かない
export function freeCharge(hand, cur, b, { mana, turn, outs, hold = () => false, keep = [] }) {
  const parts = [...b.need.hand, ...b.need.grave, ...keep], ax = hand.findIndex((x) => b.need.aux.includes(x.n) && x.cost > mana.length + 2 && outs(x.n));
  if (turn >= 2 && ax >= 0 && !hold(hand[ax].n) && !b.need.aux.some((n) => mana.includes(n))) return ax === cur ? -1 : ax;
  if (!parts.includes(hand[cur].n) || hand.filter((x) => x.n === hand[cur].n).length > parts.filter((n) => n === hand[cur].n).length) return -1;
  return hand.findIndex((x, i) => i !== cur && !parts.includes(x.n) && !hold(x.n)); // 並びは、ふつうの判断で置きたい順
}
// 文に「〜を1枚、自分のマナゾーンから出す」があるか（手札・墓地からも選べる物は別）。kind：フィールド・クリーチャーなど、出す物の種類
export const outOfMana = (text, type) => String(text || "").split(/[\n。]/).some((l) => { const m = l.match(/(?:^|、)([^、]+?)を(?:最大)?\d+(?:体|枚|つ)(?:まで)?、?自分のマナゾーンから(?:選び、)?(?:バトルゾーンに)?出/); return !!m && !/^相手|コスト\d+以下|より|その|このクリーチャー/.test(m[1]) && m[1].split("または").some((w) => String(type || "").includes(w.replace(/^自分の|\d+(?:体|枚)$/g, ""))); });
