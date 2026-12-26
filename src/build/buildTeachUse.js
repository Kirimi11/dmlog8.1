// CPUと構築する：組み方の教え（buildTeach.js）を、デッキ案に使う所（2026-12-26〜）。
// ・activeFor：そのデッキに当てはまる教えだけを選ぶ（場面・例外・切っている物）。同じ事の食いちがいは、場面のせまいほう・新しいほうを使う
// ・teachPass：土台（入賞リスト）から、教えに合うように1枚ずつ入れ替える。ふつうの教えは「寄せる点」（枚数に限り）、
//   「絶対」「必ず」は守りきるまで入れ替える。入賞リストの役わりの幅・文明・殿堂はできるだけ守る
// ・teachReport：どの教えで何が何枚変わったか（守りきれなかった物も）
import { CIVS, short } from "./buildCards.js";
import { sameDeck } from "./buildEnv.js";
import { deckIntent } from "./buildIntent.js";
import { effsLabel, fLabel, teachLabel } from "./buildTeach.js";

const sumQ = (cs) => cs.reduce((a, x) => a + (+x.q || 0), 0);
const mainCiv = (i) => i.civ.filter((v) => CIVS.includes(v));

// U：{ infoOf(n), meta(n)→{ all, by:{デッキ名:0〜1} } }
export function fits(f, n, U) {
  if (!f) return false;
  // 同じ種類・同じカードは何度も聞かれるので覚えておく（U ごと）
  const fc = U.fc || (U.fc = new Map());
  let m = fc.get(f);
  if (!m) fc.set(f, (m = new Map()));
  if (!m.has(n)) m.set(n, fits0(f, n, U));
  return m.get(n);
}
function fits0(f, n, U) {
  if (f.names) return f.names.includes(n);
  const i = U.infoOf(n);
  if (!i) return false;
  if (f.role && !(f.role === "def" ? i.roles.has("trigger") || i.roles.has("blocker") : i.roles.has(f.role))) return false;
  if (f.cmin != null && i.cost < f.cmin) return false;
  if (f.cmax != null && i.cost > f.cmax) return false;
  if (f.civ && !i.civ.includes(f.civ)) return false;
  if (f.multi && (f.multi === "mono" ? mainCiv(i).length !== 1 : mainCiv(i).length < 2)) return false;
  if (f.race && !i.races.some((r) => r.includes(f.race))) return false;
  if (f.type === "creature" && !i.creature) return false;
  if (f.type === "spell" && !i.spell) return false;
  if (f.vs) {
    const m = (U.meta && U.meta(n)) || { all: 0, by: {} };
    if (f.vs === "env" ? m.all < 0.08 : !Object.entries(m.by || {}).some(([k, v]) => v >= 0.3 && sameDeck(k, f.vs))) return false;
  }
  return true;
}
export const countF = (f, cards, U) => cards.reduce((a, x) => a + (fits(f, x.n, U) ? +x.q || 0 : 0), 0);

// ---- 場面 ----
const typeCache = new Map();
export function typeOfDeck(cards, lookup) {
  const k = cards.map((x) => x.n + x.q).sort().join("|");
  if (!typeCache.has(k)) {
    if (typeCache.size > 60) typeCache.clear();
    let t = "";
    try {
      t = (deckIntent(cards, lookup, { solo: { finAvg: null } }) || {}).type || "";
    } catch {
      t = "";
    }
    typeCache.set(k, t);
  }
  return typeCache.get(k);
}
// デッキの型（いくつか）。3コスト以下がとても多いデッキは、切り札があっても「速攻」の教えに当てはめる
export function typesOfDeck(cards, name, lookup, infoOf) {
  const t = new Set([typeOfDeck(cards, lookup)].filter(Boolean));
  if (/ループ/.test(name || "")) t.add("ループ");
  const low = cards.reduce((a, x) => a + (((infoOf(x.n) || {}).cost ?? 99) <= 3 ? +x.q || 0 : 0), 0);
  if (low >= 22 && !t.has("コントロール") && !t.has("ランプ")) t.add("速攻");
  return t;
}
const KIND_TYPE = { aggro: "速攻", control: "コントロール", ramp: "ランプ", cheat: "踏み倒し", meta: "メタビート" };
// S：{ cards, names（軸のカード）, deckNames（このデッキの呼び名）, kind（案の型）, reg, env, lookup, infoOf }
export function sceneOf(S) {
  const infos = S.cards.map((x) => ({ q: +x.q || 0, i: S.infoOf(x.n) })).filter((x) => x.i);
  const civ = new Set();
  CIVS.forEach((v) => infos.reduce((a, x) => a + (x.i.civ.includes(v) ? x.q : 0), 0) >= 4 && civ.add(v));
  const types = typesOfDeck(S.cards, (S.deckNames || []).join(" "), S.lookup, S.infoOf);
  if (KIND_TYPE[S.kind]) types.add(KIND_TYPE[S.kind]);
  let share = null;
  const envShare = (t) => {
    if (!share) {
      share = {};
      ((S.env && S.env.decks) || []).forEach((d) => {
        typesOfDeck(d.cards, d.name, S.lookup, S.infoOf).forEach((ty) => (share[ty] = (share[ty] || 0) + (d.weight || 0)));
      });
    }
    return share[t] || 0;
  };
  return { ...S, infos, civ, types, envShare };
}
function condOk(c, S) {
  if (c.k === "civ") return S.civ.has(c.v);
  if (c.k === "type") return S.types.has(c.v);
  if (c.k === "deck") return (S.deckNames || []).some((n) => n && sameDeck(n, c.v));
  if (c.k === "card") return S.cards.some((x) => x.n === c.v) || (S.names || []).includes(c.v);
  if (c.k === "race") return S.infos.reduce((a, x) => a + (x.i.races.some((r) => r.includes(c.v)) ? x.q : 0), 0) >= 8;
  if (c.k === "reg") return (S.reg || "original") === c.v;
  if (c.k === "env") return S.envShare(c.v) >= 0.25;
  return false;
}
export function applies(l, S) {
  if (!l || l.off || !(l.eff || []).length) return false;
  const by = {};
  (l.cond || []).forEach((c) => (by[c.k] = by[c.k] || []).push(c));
  // 文明だけは「赤と緑のデッキ」のように全部、ほかの同じ種類はどれか1つ
  if (!Object.entries(by).every(([k, cs]) => (k === "civ" ? cs.every((c) => condOk(c, S)) : cs.some((c) => condOk(c, S))))) return false;
  return !(l.not || []).some((c) => condOk(c, S));
}
const dirOf = (e) => (e.a === "lean" ? (e.v > 0 ? 1 : -1) : e.a === "n" || e.a === "avg" || e.a === "kinds" ? (e.op === ">=" ? 1 : -1) : 0);
const keyOf = (e) => `${e.a === "lean" ? "n" : e.a}:${JSON.stringify(e.f || "")}`;
export function activeFor(lessons, S) {
  const on = (lessons || []).filter((l) => applies(l, S));
  const rank = (l) => (l.hard ? 1e15 : 0) + (l.cond || []).length * 1e14 + (l.at || 0);
  const taken = {};
  const out = [];
  [...on]
    .sort((a, b) => rank(b) - rank(a))
    .forEach((l) => {
      const eff = l.eff.filter((e) => {
        const o = taken[keyOf(e)] || [];
        return !o.some((p) => {
          if (p.a === "pair" || e.a === "pair" || p.a === "four") return false;
          if (dirOf(p.e) === dirOf(e)) return true; // 同じ向きなら、上のほうだけ
          if (p.e.a === "n" && e.a === "n") return p.e.op === ">=" ? e.v < p.e.v : e.v > p.e.v; // 両立しない枚数
          return true;
        });
      });
      eff.forEach((e) => (taken[keyOf(e)] = [...(taken[keyOf(e)] || []), { a: e.a, e }]));
      if (eff.length) out.push({ ...l, eff });
    });
  return out;
}

// ---- 目標の枚数 ----
// 「多め・少なめ」は、比べる入賞リスト（ref）の枚数から決める
export function goalsOf(lessons, ref, U) {
  const out = [];
  lessons.forEach((l) =>
    l.eff.forEach((e) => {
      const g = { l, w: l.hard ? 6 : l.sure === false ? 0.5 : 1 };
      if (e.a === "lean") {
        const have = countF(e.f, ref, U);
        const d = e.f.names ? Math.round(Math.abs(e.v) * 2) : Math.abs(e.v) >= 2 ? 5 : 3;
        const top = e.f.names ? 4 * e.f.names.length : 40;
        out.push({ ...g, e: { a: "n", f: e.f, op: e.v > 0 ? ">=" : "<=", v: Math.max(0, Math.min(top, e.v > 0 ? have + d : have - d)) }, lean: 1 });
      } else out.push({ ...g, e });
    })
  );
  return out;
}
// 目標からどれだけ離れているか（枚数）
export function gapOf(e, cards, U, maxOf = () => 4) {
  if (e.a === "n") {
    const h = countF(e.f, cards, U);
    return e.op === ">=" ? Math.max(0, e.v - h) : Math.max(0, h - e.v);
  }
  if (e.a === "pair") return cards.some((x) => fits(e.if, x.n, U)) ? Math.max(0, e.v - countF(e.f, cards, U)) : 0;
  const infos = cards.map((x) => ({ q: +x.q || 0, n: x.n, i: U.infoOf(x.n) })).filter((x) => x.i);
  if (e.a === "avg") {
    const avg = infos.reduce((a, x) => a + Math.min(x.i.cost, 10) * x.q, 0) / Math.max(1, sumQ(infos));
    return Math.max(0, e.op === "<=" ? avg - e.v : e.v - avg) * 8;
  }
  const civQ = CIVS.map((v) => [v, infos.reduce((a, x) => a + (x.i.civ.includes(v) ? x.q : 0), 0)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  if (e.a === "colors") {
    const keep = new Set(civQ.slice(0, e.v).map((x) => x[0]));
    return infos.reduce((a, x) => a + (mainCiv(x.i).every((v) => keep.has(v)) ? 0 : x.q), 0);
  }
  if (e.a === "civmin") return civQ.filter((x) => x[1] >= 4).reduce((a, x) => a + Math.max(0, e.v - x[1]), 0);
  if (e.a === "kinds") {
    const d = e.op === "<=" ? cards.length - e.v : e.v - cards.length;
    return d > 0 ? d * 1.5 + cards.reduce((a, x) => a + (x.q < 4 ? 0.02 * x.q : 0), 0) : 0;
  }
  if (e.a === "four")
    return infos.reduce((a, x) => a + (x.q < Math.min(4, maxOf(x.n)) && !(x.i.roles.has("fin") && x.i.cost >= 7) ? 0.35 + 0.05 * x.q : 0), 0);
  return 0;
}
const nowText = (e, cards, U) => {
  if (e.a === "n" || e.a === "pair") return countF(e.f, cards, U);
  const infos = cards.map((x) => ({ q: +x.q || 0, i: U.infoOf(x.n) })).filter((x) => x.i);
  if (e.a === "avg") return Math.round((infos.reduce((a, x) => a + Math.min(x.i.cost, 10) * x.q, 0) / Math.max(1, sumQ(infos))) * 10) / 10;
  if (e.a === "colors") return new Set(infos.flatMap((x) => mainCiv(x.i))).size;
  if (e.a === "civmin") return CIVS.map((v) => [v, infos.reduce((a, x) => a + (x.i.civ.includes(v) ? x.q : 0), 0)]).filter((x) => x[1] >= 4).map((x) => `${x[0]}${x[1]}`).join("・");
  if (e.a === "kinds") return cards.length;
  return infos.filter((x) => x.q === 4).length;
};
const EW = { avg: "平均コスト", colors: "色の数", civmin: "文明ごとの枚数", kinds: "カードの種類", four: "4枚入りの種類" };
const unit = (e) => (e.a === "n" || e.a === "pair" || e.a === "civmin" ? "枚" : e.a === "colors" ? "色" : e.a === "kinds" || e.a === "four" ? "種" : "");
// どの教えで、何が何枚から何枚になったか。→ [{ id, say, hard, ok, items:[{ t, ok, from, to }] }]
export function teachReport(lessons, cards, ref, U, maxOf) {
  const m = new Map();
  goalsOf(lessons, ref, U).forEach((g) => {
    if (g.e.a === "pair" && !cards.some((x) => fits(g.e.if, x.n, U))) return;
    const ok = gapOf(g.e, cards, U, maxOf) < 0.3 || (g.e.a === "four" && nowText(g.e, cards, U) > nowText(g.e, ref, U));
    const from = nowText(g.e, ref, U);
    const to = nowText(g.e, cards, U);
    const nm = g.e.f ? fLabel(g.e.f) : EW[g.e.a];
    const r = m.get(g.l.id) || { id: g.l.id, say: teachLabel(g.l), hard: !!g.l.hard, ok: true, items: [] };
    m.set(g.l.id, r);
    const same = r.items.find((x) => x.nm === nm); // 「5枚以上」と「7枚まで」は1つに
    if (same) {
      same.ok = same.ok && ok;
      r.ok = r.ok && ok;
      return;
    }
    r.items.push({ nm, t: `${nm} ${from === to ? `${to}${unit(g.e)}` : `${from}→${to}${unit(g.e)}`}`, ok, from, to });
    r.ok = r.ok && ok;
  });
  return [...m.values()];
}

// 教えに合うように入れ替える。
// o：{ ref（比べる入賞リストのカード）, pool, ctx, reg, U, lessons（activeFor の結果）, prot（守るカード）, core（軸など。絶対の教えでも抜かない）,
//      exclude, band(cards)（役わりの幅からはみ出した分）, soft（ふつうの教えで動かしてよい枚数）, hard（絶対の教えの時）}
// → { cards, swaps:[{ out, in, q, why, teach:[id] }] }
export function teachPass(cards0, o) {
  const { ref, pool, ctx, U } = o;
  const goals = (o.goals || goalsOf(o.lessons, ref, U)).filter(Boolean);
  if (!goals.length) return { cards: cards0, swaps: [] };
  const maxOf = (n) => ctx.maxCopies(n, o.reg);
  const refQ = new Map(ref.map((x) => [x.n, +x.q || 0]));
  const exclude = o.exclude || new Set();
  const civ = new Set(ref.flatMap((x) => mainCiv(U.infoOf(x.n) || { civ: [] })));
  goals.forEach((g) => (g.e.f && g.e.f.civ && g.l.hard && civ.add(g.e.f.civ)));
  const byName = new Map(pool.map((x) => [x.n, x]));
  // カードの価値（0〜1くらい）：入賞リストで一緒に使われている度合い・環境での使われ方・軸とのつながり
  const co = (n) => {
    const m = ctx.cooc.get(n);
    return m ? ref.reduce((a, c) => a + (c.n !== n ? m.get(c.n) || 0 : 0), 0) / (ref.length * 4) : 0;
  };
  const vc = new Map();
  const val = (n) => {
    if (!vc.has(n)) {
      const x = byName.get(n) || { syn: 0, cooc: 0, pop: 0 };
      vc.set(n, Math.min(1, co(n)) * 0.6 + (x.cooc || 0) * 0.2 + (x.pop || 0) * 0.1 + Math.min(1, (x.syn || 0) / 2) * 0.2 + (refQ.has(n) ? 0.25 + refQ.get(n) * 0.05 : 0));
    }
    return vc.get(n);
  };
  const named = new Set(goals.flatMap((g) => (g.e.f && g.e.f.names) || []));
  const okIn = (n) => {
    const i = U.infoOf(n);
    return !!i && i.main && !exclude.has(n) && maxOf(n) > 0 && mainCiv(i).every((v) => civ.has(v)) && (named.has(n) || ( !!i.text && ((ctx.freq.get(n) || 0) > 0 || (byName.get(n) || { syn: 0 }).syn >= 1)));
  };
  const told = goals.filter((g) => !g.lean && g.e.a === "n" && g.e.op === ">="); // 枚数まで言われた物は、少しなじみのないカードでも候補にする
  const fit2 = (n, hardOnly) => told.some((g) => fits(g.e.f, n, U)) || hardOnly || named.has(n) || refQ.has(n) || val(n) >= 0.12 || (byName.get(n) || { syn: 0 }).syn >= 1; // ふつうの教えのために、縁のないカードは入れない
  const cands = pool.filter((x) => okIn(x.n)).map((x) => x.n);
  named.forEach((n) => okIn(n) && !cands.includes(n) && cands.push(n));
  cands.sort((a, b) => val(b) - val(a));
  // 役わりの幅は、教えが直接ふれている物だけ外す（「S・トリガーを増やす」時に、S・トリガーの幅で止めない）
  const free = new Set();
  goals.forEach(({ e }) => {
    const f = e.f || {};
    if (e.a === "avg" || f.cmin != null || f.cmax != null || ["low", "early", "fin"].includes(f.role)) free.add("low").add("avg");
    if (["trigger", "def", "blocker"].includes(f.role)) free.add("trig");
    if (f.role === "removal") free.add("rem");
  });
  const band = (cs) => (o.band ? o.band(cs, free) : 0);
  const cost = (cs, only) => goals.reduce((a, g) => a + (only && !only(g) ? 0 : g.w * gapOf(g.e, cs, U, maxOf)), 0) + band(cs) * 0.6;
  const put = (cs, out, inn) => {
    const r = cs.map((x) => ({ ...x }));
    const p = r.find((x) => x.n === out);
    p.q--;
    const q = r.find((x) => x.n === inn);
    if (q) q.q++;
    else r.push({ n: inn, q: 1 });
    return r.filter((x) => x.q > 0);
  };
  let cards = cards0.map((x) => ({ n: x.n, q: +x.q || 0 }));
  const moves = [];
  let used = 0;
  const step = (hardOnly) => {
    const now = cost(cards, hardOnly ? (g) => g.l.hard : null);
    const open = goals.filter((g) => (!hardOnly || g.l.hard) && gapOf(g.e, cards, U, maxOf) > 0.05);
    if (!open.length) return false;
    const q = new Map(cards.map((x) => [x.n, x.q]));
    const ins = new Set();
    open.forEach((g) => {
      if (g.e.f && (g.e.a === "pair" || g.e.op === ">=")) cands.filter((n) => (q.get(n) || 0) < maxOf(n) && fits(g.e.f, n, U)).slice(0, 14).forEach((n) => ins.add(n));
      else {
        cands.filter((n) => (q.get(n) || 0) < maxOf(n) && !(g.e.f && fits(g.e.f, n, U))).slice(0, 14).forEach((n) => ins.add(n));
        cards.forEach((x) => x.q < maxOf(x.n) && okIn(x.n) && ins.add(x.n));
      }
      if (g.e.a === "avg") cands.filter((n) => (q.get(n) || 0) < maxOf(n) && (g.e.op === "<=" ? U.infoOf(n).cost <= 3 : U.infoOf(n).cost >= 6)).slice(0, 14).forEach((n) => ins.add(n));
      if (g.e.a === "civmin") CIVS.filter((v) => civ.has(v)).forEach((v) => cands.filter((n) => (q.get(n) || 0) < maxOf(n) && U.infoOf(n).civ.includes(v)).slice(0, 8).forEach((n) => ins.add(n)));
    });
    const touched = new Set(moves.map((m) => m.in));
    const cutting = new Set(moves.map((m) => m.out));
    let best = null;
    for (const c of cards) {
      if (o.core.has(c.n)) continue;
      // 土台の中心（4枚入り・切り札）は、教えがそのカードを減らしたい時のほかは、なるべく抜かない
      const keep = !o.prot.has(c.n) ? 0 : open.some((g) => (g.e.op === "<=" && g.e.f && fits(g.e.f, c.n, U)) || g.e.a === "colors" || (g.e.a === "avg" && (g.e.op === "<=" ? U.infoOf(c.n).cost >= 6 : U.infoOf(c.n).cost <= 3))) ? 0.3 : hardOnly ? 0.6 : 0.95;
      if (touched.has(c.n)) continue; // 入れた物をまた抜かない
      for (const n of ins) {
        if (n === c.n || cutting.has(n) || !fit2(n, hardOnly)) continue;
        const next = put(cards, c.n, n);
        const d = now - cost(next, hardOnly ? (g) => g.l.hard : null);
        if (d < 0.25) continue;
        const num = told.some((g) => open.includes(g) && fits(g.e.f, n, U)); // 枚数で言われた物は、少し強めに寄せる
        const s = Math.min(d, hardOnly ? 9 : 1.6) + (val(n) - val(c.n)) * (num ? 0.8 : 1.4) + (touched.has(n) ? 0.6 : refQ.has(n) ? 0.15 : 0) + (cutting.has(c.n) ? 0.2 : 0) + (c.q === 1 ? 0.03 : 0) - (num ? keep * 0.6 : keep);
        if (s > 0 && (!best || s > best.s)) best = { s, out: c.n, in: n, next };
      }
    }
    if (!best) return false;
    const hit = goals.filter((g) => gapOf(g.e, best.next, U, maxOf) < gapOf(g.e, cards, U, maxOf) - 0.01);
    cards = best.next;
    moves.push({ out: best.out, in: best.in, hit });
    return true;
  };
  // 「絶対」「必ず」：守れるまで（軸と入れたいカードだけは抜かない）
  for (let k = 0; k < (o.hard ?? 24); k++) if (!step(true)) break;
  // ふつうの教え：寄せる
  for (used = moves.length; used < Math.max(moves.length, o.soft ?? 8); used++) if (!step(false)) break;
  // 色を減らしきれない時は、中途半端に抜くと色事故が増えるだけなので、その教えは今回は使わない（守りきれなかったと出す）
  const half = goals.find((g) => g.e.a === "colors" && !g.l.hard && gapOf(g.e, cards, U, maxOf) > 0.05);
  if (half && moves.length) return teachPass(cards0, { ...o, goals: goals.filter((g) => g !== half) });
  // まとめる
  const swaps = [];
  moves.forEach((m) => {
    const s = swaps.find((x) => x.out === m.out && x.in === m.in);
    const ids = m.hit.map((g) => g.l.id);
    if (s) {
      s.q++;
      ids.forEach((id) => !s.teach.includes(id) && s.teach.push(id));
    } else swaps.push({ out: m.out, in: m.in, q: 1, teach: [...new Set(ids)], why: "" });
  });
  const name = new Map(o.lessons.map((l) => [l.id, teachLabel(l)]));
  swaps.forEach((s) => {
    const i = U.infoOf(s.in);
    s.why = s.teach.length ? `教え「${s.teach.map((id) => name.get(id)).join("」「")}」に合わせて` : "役わりの枚数をそろえる";
    s.num = i ? `${i.cost}コスト` : "";
  });
  return { cards, swaps };
}

// ---- 数字（返事・Gemini に渡す） ----
export function seenIn(f, decks, U) {
  const v = decks.map((d) => countF(f, d.cards, U));
  if (!v.length) return null;
  return { avg: Math.round((v.reduce((a, x) => a + x, 0) / v.length) * 10) / 10, min: Math.min(...v), max: Math.max(...v), n: v.length };
}
const STAT_F = [["3コスト以下", { cmax: 3 }], ["2コスト", { cmin: 2, cmax: 2 }], ["S・トリガー", { role: "trigger" }], ["初動", { role: "early" }], ["ドロー・サーチ", { role: "draw" }], ["除去", { role: "removal" }], ["切り札", { role: "fin" }], ["多色", { multi: 1 }], ["呪文", { type: "spell" }]];
export const deckLine = (name, cards, U) => `${name}：${STAT_F.map(([l, f]) => `${l}${countF(f, cards, U)}`).join("・")}・種類${cards.length}・平均コスト${nowText({ a: "avg" }, cards, U)}`;
export const statText = (decks, U) => decks.slice(0, 10).map((d) => deckLine(d.name, d.cards, U)).join("\n");
export { effsLabel, short };
