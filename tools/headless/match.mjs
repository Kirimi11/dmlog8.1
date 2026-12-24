// 画面なしの対戦の道具：本物の SoloPlay.jsx（CPUの画面）を2人分、1つの Node の中で動かして1試合する。
// 時計・タイマー・乱数はここで作るので、同じ種（seed）とデッキなら必ず同じ試合になる。tools/cpumatch（jsdom と React）と同じ流れで、npm install が要らず速い。
// playMatch({ id, seed, a, b, opt }) → { why, win, reason, turn, first, req, errs, esc, look, lab, sec }
import { ROOT } from "./hooks.mjs";
import fs from "node:fs";
import path from "node:path";
const { makeWindow } = await import(new URL("../../src/headless/dom.js", import.meta.url));
const React = await import(new URL("../../src/headless/react.js", import.meta.url));
globalThis.__scr = globalThis.__scr || {};
const pub = path.join(ROOT, "public"), files = new Map();
const readPub = (p) => { if (!files.has(p)) { const f = path.join(pub, p); files.set(p, fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, "utf8") : null); } return files.get(p); };
export const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const T0 = 1798000000000;
let uid = 0;
// 仮の時計
export function makeClock() {
  let seq = 0;
  const heap = [], timers = new Map();
  const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < heap.length && less(heap[a], heap[m])) m = a; if (a + 1 < heap.length && less(heap[a + 1], heap[m])) m = a + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r; };
  const C = {
    now: 0, fired: 0, onError: null, real: new Set(),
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
      await new Promise((r) => setImmediate(r));
      while (C.real.size) await Promise.all([...C.real]);
      return true;
    },
  };
  return C;
}
const pend = (C, p) => { C.real.add(p); p.finally(() => C.real.delete(p)); return p; };
export async function screen(C, name, o) {
  const st = (f, ms, ...a) => C.add(f, ms, false, a);
  const fetchPub = async (u) => {
    const t = readPub(String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""));
    return t != null ? { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t, arrayBuffer: async () => new ArrayBuffer(0) } : { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };
  const err = (x) => o.onError(name, (x && x.stack) || String(x));
  const base = { now: () => T0 + C.now, perf: () => C.now, random: rng(o.seed), setTimeout: st, clearTimeout: C.clear, setInterval: (f, ms, ...a) => C.add(f, ms, true, a), clearInterval: C.clear, fetch: fetchPub };
  let wn = 0;
  const Worker = o.look === false ? undefined : class {
    constructor(u) {
      if (!/cpuLookWorker/.test(String(u))) throw new Error("この道具では使わない");
      const n = `${name}W${++wn}`;
      const w = makeWindow({ ...base, random: rng(o.seed ^ 0x5bd1e995), shared: {} });
      w.postMessage = (m) => { const s = JSON.stringify(m); st(() => { if (this.onmessage && !this.dead) this.onmessage({ data: JSON.parse(s) }); }, o.lookMs || 450); };
      globalThis.__scr[n] = w;
      this.w = w;
      this.ready = pend(C, import(`file://${path.join(ROOT, "src/cpuLookWorker.js")}?s=${n}`).catch(err));
    }
    postMessage(m) { const s = JSON.stringify(m); st(() => { if (!this.dead && this.w.onmessage) try { this.w.onmessage({ data: JSON.parse(s) }); } catch (x) { err(x); } }, 0); }
    terminate() { this.dead = true; }
  };
  const w = makeWindow({ ...base, search: `?cpu=1&cpupid=${o.pid}&cpufast=1`, Worker, shared: o.shared });
  globalThis.__scr[name] = w;
  for (const [k, v] of Object.entries(o.storage || {})) w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  const load = (f) => import(`file://${path.join(ROOT, "src", f)}?s=${name}`);
  const [H, G, K] = await Promise.all([load("CpuHost.jsx"), load("cpuGuide.js"), load("cards.jsx")]);
  await K.loadCards();
  await K.loadCardText().catch(() => {});
  return { w, load, start() { const el = w.document.body; React.createRoot(el).render(React.createElement(H.default)); }, learnGuide: G.learnGuide };
}
export async function playMatch(J) {
  const wall0 = Date.now(), C = makeClock(), errs = [], n0 = ++uid;
  const rooms = new Map(), results = {}, lab = {}, kit = { cycles: 0, bounces: 0, turns: 0, max: 0, log: [] };
  const roomId = `cpu-${J.id}`, room = () => rooms.get(roomId);
  if (J.first) { const log = []; Object.defineProperty(log, "push", { value(m) { return Array.prototype.push.call(this, m.t === "start" ? { ...m, first: J.first === "a" ? "p1" : "p2" } : m); } }); rooms.set(roomId, { seats: {}, log, snap: {} }); } // 先攻を決めて始める
  const turnOf = () => { const r = room(); return r ? r.log.filter((m) => m.t === "turn").length + 1 : 0; };
  const onError = (who, m) => { if (errs.length < 40) errs.push({ who, at: Math.round(C.now / 1000), turn: turnOf(), m: String(m).slice(0, 900) }); };
  C.onError = (x) => onError("?", (x && x.stack) || x);
  React.setEnv({ setTimeout: (f, ms) => C.add(f, ms, false, []), onError: C.onError });
  const shared = { __dmlogCpuRooms: rooms, __dmlogCpuResults: results, __dmlogLab: lab, __dmlogCpuLoopKit: kit };
  const S = {};
  const go = async (k, d) => {
    const s = (S[k] = await screen(C, `${k}${n0}`, { pid: J.id + k, seed: J.seed * 2 + (k === "a" ? 1 : 2), shared, onError, look: J.look, lookMs: J.lookMs, storage: { dmlog_cpu_job: { pass: `cpu:${J.id}`, cards: d.cards, deckName: `CPU：${d.name}` }, ...(d.storage || {}) } }));
    for (const x of [J.a, J.b]) await s.learnGuide({ name: x.name, cards: x.cards.map((c) => ({ ...c })) }, { builtinOnly: true }).catch(() => {});
    if (d.setup) await d.setup(s);
    if (J.onScreen) await J.onScreen(k, s);
    s.start();
  };
  let out = null, lastN = -1, lastAt = 0;
  await go("a", J.a);
  const z = C.now + 120000;
  while (C.now < z && !(room() && room().seats.p1)) if (!(await C.step())) break;
  if (!room() || !room().seats.p1) out = { why: "始まらない" };
  else {
    await go("b", J.b);
    while (!out) {
      const ra = results[`${roomId}|${J.id}a`], rb = results[`${roomId}|${J.id}b`];
      if (ra || rb) { out = { why: "決着", win: (ra ? ra.win : !rb.win) ? "a" : "b", reason: (ra || rb).reason }; break; }
      const r = room(), n = (r ? r.log.length : 0) + (kit.act || 0);
      if (n !== lastN) (lastN = n), (lastAt = C.now);
      else if (C.now - lastAt > 75000) { out = { why: "止まり" }; break; }
      if (turnOf() > (J.maxTurn || 60)) { out = { why: "終わらない" }; break; }
      if (Date.now() - wall0 > (J.maxWall || 300) * 1000) { out = { why: "時間がかかりすぎ" }; break; }
      if (J.onStep && (await J.onStep({ C, S, room, turnOf }))) { out = { why: "とちゅうで終わり" }; break; }
      if (!(await C.step())) { out = { why: "止まり" }; break; }
    }
  }
  const r = room() || { log: [], seats: {} };
  return { id: J.id, seed: J.seed, a: J.a.name, b: J.b.name, first: (r.log.filter((m) => m.t === "start").pop() || {}).first === "p1" ? "a" : "b", ...out, turn: turnOf(), msgs: r.log.length, req: r.log.filter((m) => m.t === "req").length, sec: (Date.now() - wall0) / 1000, vsec: Math.round(C.now / 1000), errs, esc: Object.values(S).flatMap((s) => s.w.__dmlogCpuEsc || []), look: { a: S.a && S.a.w.__dmlogCpuLook, b: S.b && S.b.w.__dmlogCpuLook }, lab: { a: lab[J.id + "a"] || [], b: lab[J.id + "b"] || [] }, S, C };
}
