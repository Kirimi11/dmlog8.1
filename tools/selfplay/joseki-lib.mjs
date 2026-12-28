// 定石の対戦をまとめて打つ道具（画面なし）
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { trackOf, isOpen, isCheck, seatJo, nextTry, noteJo, gap, foeParts, LOOK_N, TRY_N } from "../../src/cpuJosekiLearn.js";
import { joText } from "../../src/cpuJoseki.js";
import { rng } from "../../src/headless/rng.js";
export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const tier = () => JSON.parse(fs.readFileSync(path.join(ROOT, "public/tier-lists.json"), "utf8"));
export const envOf = (t = tier()) => t.decks.filter((d) => !(d.unresolved || []).length && (d.cards || []).reduce((a, c) => a + c.q, 0) === 40).map((d) => ({ name: d.archetype, rate: d.rate, cards: d.cards.map(({ n, q }) => ({ n, q })) }));
// next() → 次の試合（なければ null）、on(結果, 試合)。終わる時刻 end をこえたら新しい試合を始めない
export async function pool({ next, on, jobs = 4, end = Infinity, one = "joseki-one.mjs" }) {
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok) => {
    let p = null, t = null, J = null, crash = 0, over = false;
    const stop = () => { over = true; clearTimeout(t); p.kill("SIGKILL"); ok(); };
    const go = () => { J = Date.now() > end ? null : next(); if (!J) return stop(); clearTimeout(t); t = setTimeout(() => p.kill("SIGKILL"), 4 * 60000); p.send(J); };
    const boot = () => {
      p = fork(path.join(ROOT, "tools/selfplay", one), [], { execArgv: ["--max-old-space-size=3000"], stdio: ["ignore", "ignore", "inherit", "ipc"] });
      p.on("exit", () => { clearTimeout(t); if (over) return; if (J) on({ id: J.id, why: "落ちた", win: null, hit: {} }, J); if (++crash > 20) return ok(); boot(); });
      p.on("message", (m) => { if (!m.ready) { const j = J; J = null; on(m, j); } go(); });
    };
    boot();
  })));
}

// 学びを進める（st：cpuJosekiLearn.js の blankJol の形）
const names = (d) => [...new Set(d.cards.map((c) => c.n))];
export async function learnJoseki({ st, decks, focus = decks, minutes = 30, jobs = 4, flags = {}, foes = 3, o = {}, say = () => {}, raw = () => {} }) {
  const T0 = tier(), top = (d) => decks.filter((x) => x.name !== d.name).sort((a, b) => b.rate - a.rate).slice(0, foes);
  const size = (T) => (T.ph === "look" ? T.g.length : (o.lookN || LOOK_N) + (T.ph === "try" ? T.n : (o.tryN || TRY_N) + (T.ph === "sure" ? 1000 : 0) + T.an + T.bn));
  // 次の学び：ベースが終わっていないデッキを先に（進みの少ない順）、ベースの答えが出たデッキは対処へ
  const pickT = () => {
    const l = focus.flatMap((d) => { const T = trackOf(st, d.name); if (isOpen(T)) return [{ d, T, foe: null, s: size(T) }]; return top(d).map((f) => ({ d, foe: f, T: trackOf(st, d.name, f.name) })).filter((x) => isOpen(x.T)).map((x) => ({ ...x, s: 1e4 + size(x.T) })); });
    return l.sort((a, b) => a.s - b.s)[0] || null;
  };
  // 確かめの試合は、同じ配り・同じ相手で「あり」と「なし」を1組にして打つ。twin：待っている片方、half：先に終わった片方の結果
  const twin = [], half = new Map();
  const next = () => {
    while (twin.length) { const J = twin.shift(); if (isCheck(Object.values(J.me)[0].T)) return J; }
    const x = pickT();
    if (!x) return null;
    const seed = 100000 + (st.seed = (st.seed || 0) + 1), r = rng(seed), A = x.d;
    let B = x.foe;
    if (!B) { const rest = decks.filter((d) => d !== A); let v = r() * rest.reduce((a, d) => a + Math.max(1, d.rate), 0); B = rest.find((d) => (v -= Math.max(1, d.rate)) < 0) || rest[0]; }
    const mk = (d, foe, T) => { const y = nextTry(T, r); return { T, y, dn: d.name, foe, jo: seatJo(st, d, x.foe, y.c) }; };
    const p = mk(A, x.foe && x.foe.name, x.T), TB = focus.includes(B) && !x.foe && !isCheck(x.T) ? trackOf(st, B.name) : null, q = TB && ["look", "try"].includes(TB.ph) && TB.ph === x.T.ph ? mk(B, null, TB) : null;
    // 席は半分ずつ入れかえる。先攻は種で決まる
    const sw = seed % 2 === 1, first = r() < 0.5 ? "a" : "b", S = sw ? { a: B, b: A } : { a: A, b: B };
    const J = { id: String(seed), seed, first, ...S, rec: x.T.ph === "look", flags, tier: T0, jo: { a: (sw ? q && q.jo : p.jo) || null, b: (sw ? p.jo : q && q.jo) || null }, me: { [sw ? "b" : "a"]: p, ...(q ? { [sw ? "a" : "b"]: q } : {}) } };
    if (isCheck(x.T)) {
      const k = sw ? "b" : "a";
      const of = (arm, c) => ({ ...J, id: seed + arm, jo: { [k]: seatJo(st, A, x.foe, c) }, me: { [k]: { ...p, y: { on: [], c, arm } } } });
      twin.push(of("b", []));
      return of("a", x.T.c);
    }
    return J;
  };
  await pool({
    jobs, end: Date.now() + minutes * 60000, next,
    on: (m, J) => {
      raw({ id: J.id, a: J.a.name, b: J.b.name, first: J.first, win: m.win, why: m.why, turn: m.turn, c: Object.fromEntries(Object.entries(J.me).map(([k, p]) => [k, { ph: p.T.ph, on: p.y.c, foe: p.foe, hit: (m.hit || {})[k] }])), dg: m.dg });
      if (!m.win) return void say(`${J.id} ${J.a.name} 対 ${J.b.name}：${m.why}`);
      st.n++;
      if (/[ab]$/.test(J.id)) { // 組の両方が終わってから足す
        const [[k, p]] = Object.entries(J.me), h = half.get(J.seed), v = m.win === k ? 1 : 0;
        if (h == null) return void half.set(J.seed, v);
        half.delete(J.seed);
        const wa = p.y.arm === "a" ? v : h, wb = p.y.arm === "a" ? h : v, ev = noteJo(p.T, { pair: wa - wb, wa, wb }, [], [], o);
        return void (ev ? say(`【${p.dn}${p.foe ? "＞" + p.foe : ""}】${ev} あり${p.T.aw}/${p.T.an}・なし${p.T.bw}/${p.T.bn}（同じ配りの組で ${(gap(p.T).d * 100).toFixed(1)}%±${(gap(p.T).se * 196).toFixed(1)}）：${joText(p.T.c)}`, true) : say(null, true));
      }
      for (const [k, p] of Object.entries(J.me)) {
        const F = k === "a" ? J.b : J.a, D = J[k], ev = noteJo(p.T, { foe: F.name, first: J.first === k, won: m.win === k, dg: m.dg && m.dg[k], on: p.y.on, arm: p.y.arm }, names(D), p.foe ? [] : decks.filter((d) => d !== D).map((d) => d.name), { ...o, ...(p.foe ? { parts: foeParts(D, F, trackOf(st, p.dn)) } : {}) });
        if (ev) say(`【${p.dn}${p.foe ? "＞" + p.foe : ""}】${ev} ${ev === "try" ? "候補：" + joText(p.T.parts) : ev === "check" ? `見込み+${Math.round(p.T.est * 100)}%：${joText(p.T.c)}` : p.T.an ? `あり${p.T.aw}/${p.T.an}・なし${p.T.bw}/${p.T.bn}（${(gap(p.T).d * 100).toFixed(1)}%±${(gap(p.T).se * 196).toFixed(1)}）` : ""}`, true);
      }
      if (st.n % 50 === 0) say(null, true);
    },
  });
  return st;
}
