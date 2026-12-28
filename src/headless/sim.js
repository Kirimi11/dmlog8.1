// 画面なしの対戦（src/headless）：本物の SoloPlay.jsx（CPUの画面）を2人分動かして対戦させる。Node（tools/headless）でも、ブラウザの Web Worker でも同じ物を使う（2026-12-24）。
// 時計・タイマー・乱数は自分で作るので、同じ種なら同じ対戦になり、待ち時間なしで進む。
// load(名前, window) → src/headless/entry.js の中身（1人分ずつ別の部品）。fetchPub(道) → 文（cards.json など）
import { makeWindow } from "./dom.js";
export { rng } from "./rng.js";
import { rng } from "./rng.js";
const T0 = 1798000000000;
// たまっている Promise を全部進める（Node は setImmediate、ブラウザは MessageChannel）
const drain = typeof setImmediate === "function" ? () => new Promise((r) => setImmediate(r)) : (() => { const c = new MessageChannel(), q = []; c.port1.onmessage = () => q.shift()(); return () => new Promise((r) => { q.push(r); c.port2.postMessage(0); }); })();
export function makeClock() {
  let seq = 0, heap = [];
  const timers = new Map();
  const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < heap.length && less(heap[a], heap[m])) m = a; if (a + 1 < heap.length && less(heap[a + 1], heap[m])) m = a + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r; };
  const C = {
    now: 0, fired: 0, onError: () => {}, real: new Set(),
    reset() { heap = []; timers.clear(); C.now = 0; C.fired = 0; },
    add(f, ms, every, args) { const id = ++seq, d = Math.max(every ? 1 : 0, +ms || 0); timers.set(id, { f, every: every ? d : 0, args }); push([C.now + d, ++seq, id]); return id; },
    clear: (id) => void timers.delete(id),
    async step() {
      let e;
      do { if (!heap.length) return false; e = pop(); } while (!timers.has(e[2]));
      const t = timers.get(e[2]);
      C.now = Math.max(C.now, e[0]);
      if (t.every) push([C.now + t.every, ++seq, e[2]]); else timers.delete(e[2]);
      try { if (typeof t.f === "function") t.f(...(t.args || [])); } catch (x) { C.onError(x); }
      C.fired++;
      await drain();
      while (C.real.size) await Promise.all([...C.real]);
      return true;
    },
  };
  return C;
}
// 2人分の画面。1回作れば、play() を何回でも呼べる（部品とカードを読み直さない）
export async function makePair({ load, fetchPub, tag = "", Worker = null, resetStorage = true, slow = "" }) {
  const C = makeClock(), P = { C, S: {}, rooms: new Map(), results: {}, lab: {}, kit: {}, errs: [], onError: null, look: null };
  const fetchOf = async (u, o) => {
    if (P.api && /^\/api\//.test(String(u))) return P.api(String(u), o); // 人との対戦の部屋を試す時だけ（tools/vs-replay-test.mjs）
    const t = await fetchPub(String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""));
    return t != null ? { ok: true, status: 200, json: async () => (typeof t === "string" ? JSON.parse(t) : t), text: async () => (typeof t === "string" ? t : JSON.stringify(t)), arrayBuffer: async () => new ArrayBuffer(0) } : { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };
  P.err = (who, x) => { if (P.errs.length < 40) P.errs.push({ who, at: Math.round(C.now / 1000), m: String((x && x.stack) || x).slice(0, 900) }); };
  for (const k of ["a", "b"]) {
    const s = (P.S[k] = { rnd: Math.random, k });
    const base = { now: () => T0 + C.now, perf: () => C.now, random: () => s.rnd(), setTimeout: (f, ms, ...a) => C.add(f, ms, false, a), clearTimeout: C.clear, setInterval: (f, ms, ...a) => C.add(f, ms, true, a), clearInterval: C.clear, fetch: fetchOf };
    s.w = makeWindow({ ...base, search: `?cpu=1&cpupid=${tag}${k}${slow === k ? "" : "&cpufast=1"}`, Worker: Worker ? Worker(P, k, base) : undefined, shared: { __dmlogCpuRooms: P.rooms, __dmlogCpuResults: P.results, __dmlogLab: P.lab, __dmlogCpuLoopKit: P.kit } });
    s.e = await load(`${tag}${k}`, s.w);
    s.e.setEnv({ setTimeout: (f, ms) => C.add(f, ms, false, []), onError: (x) => P.err(k, x) });
    await s.e.loadCards();
    await s.e.loadCardText().catch(() => {});
  }
  C.onError = (x) => P.err("?", x);
  P.room = () => P.rooms.get(`cpu-${tag}`);
  P.turnOf = () => { const r = P.room(); return r ? r.log.filter((m) => m.t === "turn").length + 1 : 0; };
  P.stop = () => { for (const k of ["a", "b"]) { const s = P.S[k]; if (s.root) { try { s.root.unmount(); } catch { /* 片付けは失敗してもよい */ } s.root = null; } if (s.e.resetLook) s.e.resetLook(); s.e.reset(); } C.reset(); };
  // J：{ seed, first:"a"|"b", a:{name,cards,storage}, b, guide（動画のまとめを入れる）, onStep, maxTurn, maxWall }
  P.play = async (J) => {
    const wall0 = Date.now();
    P.stop();
    P.errs.length = 0;
    P.rooms.clear();
    for (const o of [P.results, P.lab]) for (const k of Object.keys(o)) delete o[k];
    Object.assign(P.kit, { cycles: 0, bounces: 0, turns: 0, max: 0, act: 0, log: [] });
    if (J.first) { const log = []; Object.defineProperty(log, "push", { value(m) { return Array.prototype.push.call(this, m.t === "start" ? { ...m, first: J.first === "a" ? "p1" : "p2" } : m); } }); P.rooms.set(`cpu-${tag}`, { seats: {}, log, snap: {} }); } // 先攻を決めて始める
    const go = async (k) => {
      const s = P.S[k], d = J[k], ls = s.w.localStorage;
      s.rnd = rng(J.seed * 2 + (k === "a" ? 1 : 2));
      if (resetStorage) ls.clear();
      // J.quiet：アプリの自己対戦と同じく、保存に何も書かない形で動かす（cpuQuiet.js の確かめ用）。J.jobs：{ a, b } CPUの画面に渡す中身をそのまま（アプリの自己対戦。selfWorker.js）
      if (s.w.__dmlogQuiet) { for (const n of ["getItem", "setItem", "removeItem", "clear"]) if (s.lsF) ls[n] = s.lsF[n]; delete s.w.__dmlogQuiet; }
      s.lsF = { getItem: ls.getItem, setItem: ls.setItem, removeItem: ls.removeItem, clear: ls.clear };
      s.w.__dmlogCpuJobs = J.jobs ? { [`${tag}${k}`]: { ...J.jobs[k], pass: `cpu:${tag}` } } : J.quiet ? { [`${tag}${k}`]: { pass: `cpu:${tag}`, cards: d.cards, deckName: `CPU：${d.name}`, prof: d.prof, flags: d.flags || {}, guides: [J.a, J.b].map((x) => ({ name: x.name, cards: x.cards })), quiet: 1 } } : undefined;
      if (!J.quiet) ls.setItem("dmlog_cpu_job", JSON.stringify({ pass: `cpu:${tag}`, cards: d.cards, deckName: `CPU：${d.name}`, prof: d.prof, ...(d.flags ? { flags: d.flags } : {}), ...(d.fixes ? { fixes: d.fixes } : {}), ...(d.jo ? { jo: d.jo } : {}), ...(d.rec ? { rec: 1 } : {}), ...(d.scene ? { scene: d.scene } : {}) /* 決めた盤面から始める（startScene.js） */ }));
      for (const n of ["__dmlogSim", "__dmlogFix", "__dmlogRv", "__dmlogFixHit", "__dmlogJo", "__dmlogJoHit", "__dmlogJoFirst", "__dmlogBook", "__dmlogBookX", "__dmlogBookNear", "__dmlogBookOps"]) delete s.w[n];
      delete s.w.__dmlogFlags; // 席ごとのスイッチ（自己対戦。CpuHost.jsx が job から入れる）
      for (const [n, v] of Object.entries(d.storage || {})) ls.setItem(n, typeof v === "string" ? v : JSON.stringify(v));
      for (const n of Object.keys(s.w)) if (/^__(so|dmlogCpu(Look|Esc|Trace|Pred|Intent|Z|Rv))/.test(n) && typeof s.w[n] !== "function") delete s.w[n];
      if (J.guide !== false && !J.quiet) for (const x of [J.a, J.b]) await s.e.learnGuide({ name: x.name, cards: x.cards.map((c) => ({ ...c })) }, { builtinOnly: true }).catch(() => {});
      const el = s.w.document.body;
      el.kids = [];
      s.root = s.e.createRoot(el);
      s.root.render(s.e.createElement(s.e.CpuHost));
    };
    let out = null, lastN = -1, lastAt = 0;
    await go("a");
    while (C.now < 120000 && !(P.room() && P.room().seats.p1)) if (!(await C.step())) break;
    if (!P.room() || !P.room().seats.p1) out = { why: "始まらない" };
    else {
      await go("b");
      lastAt = C.now;
      while (!out) {
        const ra = P.results[`cpu-${tag}|${tag}a`], rb = P.results[`cpu-${tag}|${tag}b`];
        if (ra || rb) { out = { why: "決着", win: (ra ? ra.win : !rb.win) ? "a" : "b", reason: (ra || rb).reason }; break; }
        const r = P.room(), n = (r ? r.log.length : 0) + (P.kit.act || 0);
        if (n !== lastN) (lastN = n), (lastAt = C.now);
        else if (C.now - lastAt > 75000) { out = { why: "止まり" }; break; }
        if (P.turnOf() > (J.maxTurn || 60)) { out = { why: "終わらない" }; break; }
        if (Date.now() - wall0 > (J.maxWall || 300) * 1000) { out = { why: "時間がかかりすぎ" }; break; }
        if (J.onStep) { const x = J.onStep(P); if (x && (x.then ? await x : x)) { out = { why: "とちゅうで終わり" }; break; } }
        if (!(await C.step())) { out = { why: "止まり" }; break; }
      }
    }
    const r = P.room() || { log: [] };
    return { seed: J.seed, a: J.a.name, b: J.b.name, first: (r.log.filter((m) => m.t === "start").pop() || {}).first === "p1" ? "a" : "b", ...out, turn: P.turnOf(), msgs: r.log.length, req: r.log.filter((m) => m.t === "req").length, sec: (Date.now() - wall0) / 1000, vsec: Math.round(C.now / 1000), errs: P.errs.slice(), esc: ["a", "b"].flatMap((k) => P.S[k].w.__dmlogCpuEsc || []), look: { a: P.S.a.w.__dmlogCpuLook, b: P.S.b.w.__dmlogCpuLook }, lab: { a: P.lab[`${tag}a`] || [], b: P.lab[`${tag}b`] || [] } };
  };
  return P;
}
