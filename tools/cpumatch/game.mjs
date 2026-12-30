// 試し対戦（tools/cpumatch）：1試合を、ブラウザなしで動かす（run.mjs から呼ぶ）。
// jsdom の画面を2つ作り、それぞれで本物の SoloPlay.jsx（CPUの画面）を動かして、端末の中の部屋（cpu:〜）で戦わせる。
// 時計・タイマー・乱数はすべてこちらで作る（仮の時計）ので、同じ種（seed）とデッキなら、いつ流しても同じ試合になる。
// 環境変数 JOB＝{ id, seed, a:{name,cards}, b:{name,cards}, bundle, worker, maxTurn, look }。結果は最後の1行「RESULT {…}」
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { Worker as Thread } from "node:worker_threads";
const { JSDOM, VirtualConsole } = await import(process.env.JSDOM || "jsdom");
const J = JSON.parse(process.env.JOB);
const ROOT = process.env.REPO || new URL("../..", import.meta.url).pathname;
const pub = path.join(ROOT, "public");
const wall0 = Date.now();

// ---- 仮の時計（2つの画面と先読みで共通） ----
const T0 = 1798000000000;
let now = 0, tseq = 0, fired = 0;
const heap = []; // [時刻, 順番, id]
const timers = new Map();
const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < heap.length && less(heap[a], heap[m])) m = a; if (a + 1 < heap.length && less(heap[a + 1], heap[m])) m = a + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r; };
const addTimer = (who, f, ms, every, args) => { const id = ++tseq; const d = Math.max(every ? 1 : 0, +ms || 0); timers.set(id, { who, f, every: every ? d : 0, args }); push([now + d, ++tseq, id]); return id; };

// ---- 記録 ----
const errs = []; // { who, at, m }
const err = (who, m) => { m = String(m); if (errs.length < 40) errs.push({ who, at: Math.round(now / 1000), turn: turnOf(), m: m.slice(0, 700) }); };
const rng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const rooms = new Map(), results = {}, lab = {}, kit = { cycles: 0, bounces: 0, turns: 0, max: 0, log: [] };
const roomId = `cpu-${J.id}`;
const room = () => rooms.get(roomId);
function turnOf() { const r = room(); return r ? r.log.filter((m) => m.t === "turn").length + 1 : 0; }
const clockSrc = `(() => { const D = Date; const N = () => ${T0} + __cmNow(); globalThis.Date = class Date extends D { constructor(...a) { if (a.length) super(...a); else super(N()); } static now() { return N(); } }; Math.random = __cmRandom; })()`;
const files = new Map();
const readPub = (p) => { if (!files.has(p)) { const f = path.join(pub, p); files.set(p, fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, "utf8") : null); } return files.get(p); };
process.on("unhandledRejection", (e) => err("?", "unhandledRejection " + ((e && e.stack) || e)));
// 新旧くらべ（run.mjs の --vs）：bundleOld・workerOld があれば、J.old の側（a か b）の画面は前の版のプログラムで動かす
const scr = (f) => new vm.Script(fs.readFileSync(f, "utf8"), { filename: f });
const progs = { new: { b: scr(J.bundle), w: scr(J.worker) } };
if (J.old) progs.old = { b: scr(J.bundleOld), w: scr(J.workerOld) };

function screen(who, seed) {
  const prog = progs[J.old === who ? "old" : "new"];
  const vc = new VirtualConsole();
  vc.on("error", (...a) => { const t = a.map((x) => (x && x.stack) || String(x)).join(" "); if (!/Not implemented/.test(t)) err(who, t); });
  vc.on("jsdomError", (e) => { if (!/Not implemented|Could not load/.test(e.message)) err(who, (e.detail && e.detail.stack) || e.stack || e.message); });
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: `http://localhost/?cpu=1&cpupid=${J.id}${who}&cpufast=1`, pretendToBeVisual: true, runScripts: "outside-only", virtualConsole: vc });
  const w = dom.window;
  const st = (f, ms, ...a) => addTimer(who, f, ms, false, a);
  const clr = (id) => void timers.delete(id);
  Object.assign(w, {
    __cmNow: () => now, __cmRandom: rng(seed), setTimeout: st, setInterval: (f, ms, ...a) => addTimer(who, f, ms, true, a), clearTimeout: clr, clearInterval: clr,
    requestAnimationFrame: (f) => st(() => f(now), 16), cancelAnimationFrame: clr,
    __dmlogCpuRooms: rooms, __dmlogCpuResults: results, __dmlogLab: lab, __dmlogCpuLoopKit: kit,
  });
  w.eval(clockSrc);
  if (process.env.FLAGS) w.localStorage.setItem("dmlog_cpu_flags", process.env.FLAGS); // 改善の提案を入れた形で流す（例：FLAGS='{"fturn":1}'）
  Object.defineProperty(w, "performance", { value: { now: () => now, mark() {}, measure() {}, timeOrigin: T0 }, configurable: true });
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  w.ResizeObserver = w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.HTMLElement.prototype.scrollIntoView = w.HTMLElement.prototype.scrollTo = function () {};
  w.scrollTo = () => {};
  // CPU は「見えているボタン」を offsetParent と innerText で探す。jsdom にはどちらもないので、display:none の中と position:fixed 自身だけを「見えない」とする
  Object.defineProperty(w.HTMLElement.prototype, "offsetParent", { configurable: true, get() {
    if (!this.isConnected || /position:\s*fixed/.test(this.getAttribute("style") || "")) return null;
    for (let e = this; e; e = e.parentElement) { const c = e.getAttribute("style"); if (c && /display:\s*none/.test(c)) return null; }
    return this.parentElement;
  } });
  Object.defineProperty(w.HTMLElement.prototype, "innerText", { configurable: true, get() { return this.textContent; }, set(v) { this.textContent = v; } });
  w.HTMLCanvasElement.prototype.getContext = () => null;
  if (!w.structuredClone) w.structuredClone = (x) => w.JSON.parse(JSON.stringify(x));
  w.fetch = async (u) => {
    const t = readPub(String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""));
    return t != null ? { ok: true, status: 200, json: async () => w.JSON.parse(t), text: async () => t, arrayBuffer: async () => new ArrayBuffer(0) } : { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };
  // 先読み（src/cpuLookWorker.js）：別の入れ物で動かし、答えは仮の時計で LOOK_MS（450）後に返す
  w.Worker = J.look === false || (J.old === who && J.lookOld === false) ? undefined : class {
    constructor(u) {
      if (!/cpuLookWorker/.test(String(u))) throw new Error("この道具では使わない");
      const self = { console: { log() {}, warn() {}, error: (...a) => err(who + "先読み", a.join(" ")) }, __cmNow: () => now, __cmRandom: rng(seed ^ 0x5bd1e995), setTimeout: st, clearTimeout: clr, performance: { now: () => now }, fetch: w.fetch, URL };
      self.self = self;
      // 先読みの試し（--lookmargin・--lookkinds）：勝率の差が小さい答え・決めた種類のほかの答えは、ふつうの手（0番）にもどす
      const LK = (J.lk || {})[J.old === who ? "old" : "new"] || {};
      self.postMessage = (m) => {
        if (m && m.best > 0 && m.rate && ((LK.margin && m.rate[m.best] - m.rate[0] < LK.margin) || (LK.kinds && !LK.kinds.includes(this.kinds.get(m.id))))) m = { ...m, best: 0 };
        const s = JSON.stringify(m); st(() => { if (this.onmessage && !this.dead) this.onmessage({ data: w.JSON.parse(s) }); }, 450); };
      this.kinds = new Map();
      this.ctx = vm.createContext(self);
      vm.runInContext(clockSrc, this.ctx);
      prog.w.runInContext(this.ctx);
      this.self = self;
    }
    postMessage(m) { this.kinds.set(m.id, m.kind); const s = JSON.stringify(m); st(() => { if (!this.dead && this.self.onmessage) this.self.onmessage({ data: vm.runInContext("JSON", this.ctx).parse(s) }); }, 0); }
    terminate() { this.dead = true; }
  };
  prog.b.runInContext(dom.getInternalVMContext());
  return dom;
}

// ---- 固まり（同じ所を回り続けて戻ってこない）の見張り：別のスレッドから今いる場所を聞く ----
const beat = new Int32Array(new SharedArrayBuffer(4));
const HANG = +(process.env.HANG_SEC || 40);
const dog = new Thread(`
const { workerData: { beat, HANG }, parentPort } = require("node:worker_threads");
const { Session } = require("node:inspector");
let last = -1, n = 0;
setInterval(() => {
  const v = Atomics.load(beat, 0);
  if (v !== last) { last = v; n = 0; return; }
  if (++n < HANG) return;
  n = -1e9;
  const s = new Session(); s.connectToMainThread();
  s.on("Debugger.paused", (m) => {
    const f = m.params.callFrames.slice(0, 14).map((x) => (x.functionName || "(名前なし)") + ":" + (x.location.lineNumber + 1)).join(" < ");
    require("node:fs").writeSync(1, "\\nHANG " + f + "\\n");
    process.kill(process.pid, "SIGKILL");
  });
  s.post("Debugger.enable"); s.post("Debugger.pause");
  setTimeout(() => { require("node:fs").writeSync(1, "\\nHANG 場所は取れなかった\\n"); process.kill(process.pid, "SIGKILL"); }, 8000);
}, 1000);`, { eval: true, workerData: { beat, HANG } });
dog.unref();

const drain = () => new Promise((r) => setImmediate(r));
const PRE = process.env.PROGRESS ? process.env.PROGRESS : null;
let lastN = -1, lastAt = 0, out = null, peak = 0;
const step = async () => {
  let e;
  do { if (!heap.length) return false; e = pop(); } while (!timers.has(e[2]));
  const t = timers.get(e[2]);
  now = Math.max(now, e[0]);
  if (t.every) push([now + t.every, ++tseq, e[2]]); else timers.delete(e[2]);
  const w0 = Date.now();
  try { if (typeof t.f === "function") t.f(...(t.args || [])); } catch (x) { err(t.who, (x && x.stack) || x); }
  await drain();
  peak = Math.max(peak, Date.now() - w0);
  if (++fired % 50 === 0) Atomics.add(beat, 0, 1);
  return true;
};
const runUntil = async (f, limit) => { const z = now + limit; while (now < z) { if (f()) return true; if (!(await step())) break; } return f(); };
const maxTurn = J.maxTurn || 60;
const doms = {};
try {
  doms.a = screen("a", J.seed * 2 + 1);
  const jobOf = (d) => ({ pass: `cpu:${J.id}`, cards: d.cards, deckName: `CPU：${d.name}` });
  const D = [J.a, J.b].map((d) => ({ name: d.name, cards: d.cards }));
  const go = (who, d) => doms[who].window.__cmStart(doms[who].window.JSON.parse(JSON.stringify(jobOf(d))), doms[who].window.JSON.parse(JSON.stringify(D))).catch((x) => err(who, (x && x.stack) || x));
  go("a", J.a);
  await drain();
  if (!(await runUntil(() => room() && room().seats.p1, 120000))) out = { why: "始まらない" };
  else {
    doms.b = screen("b", J.seed * 2 + 2);
    go("b", J.b);
    await drain();
    while (!out) {
      const ra = results[`${roomId}|${J.id}a`], rb = results[`${roomId}|${J.id}b`];
      if (ra || rb) { out = { why: "決着", win: (ra ? ra.win : !rb.win) ? "a" : "b", reason: (ra || rb).reason }; break; }
      const r = room();
      const n = (r ? r.log.length : 0) + (kit.act || 0);
      if (n !== lastN) { lastN = n; lastAt = now; }
      else if (now - lastAt > 75000) { out = { why: "止まり" }; break; }
      if (turnOf() > maxTurn) { out = { why: "終わらない" }; break; }
      if (Date.now() - wall0 > (J.maxWall || 600) * 1000) { out = { why: "時間がかかりすぎ" }; break; }
      if (!(await step())) { out = { why: "止まり" }; break; }
    }
  }
} catch (x) { err("道具", (x && x.stack) || x); out = { why: "道具のエラー" }; }
const r = room() || { log: [], snap: {}, seats: {} };
const res = { id: J.id, old: J.old, seed: J.seed, a: J.a.name, b: J.b.name, first: r.seats.first === "p1" ? "a" : "b", ...out, turn: turnOf(), msgs: r.log.length, req: r.log.filter((m) => m.t === "req").map((m) => String(m.text || m.label || (m.step && m.step.text) || "").slice(0, 80)), sec: Math.round((Date.now() - wall0) / 100) / 10, vsec: Math.round(now / 1000), peak, errs, look: Object.fromEntries(Object.entries(doms).map(([k, d]) => [k, d.window.__dmlogCpuLook || null])) };
// 止まりの見張りが働いて抜けた場面（同じ画面が続いたので、キャンセル・破棄・中止を押した）。止まってはいないが、人との対戦では引っかかるところ
res.esc = Object.values(doms).flatMap((d) => [...(d.window.__dmlogCpuEsc || [])]).concat([lab[J.id + "a"], lab[J.id + "b"]].flatMap((l) => (l || []).filter((x) => /処理が終わらないので、ここで中止/.test(x))));
const deckLeft = (k) => { const l = lab[J.id + k] || []; const m = l.length && /:d(\d+):/.exec(l[l.length - 1]); return m ? +m[1] : null; };
res.deck = { a: deckLeft("a"), b: deckLeft("b") };
if (out.why !== "決着" || errs.length || res.esc.length || process.env.FULL) {
  // 止まった場面：両方の画面に出ているボタンと、終わりのほうの動き・やりとり
  const txt = (d) => d ? [...d.window.document.querySelectorAll("button")].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 60).join("｜").slice(0, 900) : "";
  // 出ている効果の枠の文（「この効果を使わない」か「決定」のボタンのまわり）
  const pan = (d) => { let e = d && [...d.window.document.querySelectorAll("button")].find((b) => /この効果を使わない|^決定|^選ばない/.test(b.textContent.trim())); for (let i = 0; e && i < 6 && e.textContent.length < 120; i++) e = e.parentElement; return e ? e.textContent.slice(0, 700) : ""; };
  if (process.env.DBG) console.log("CM", JSON.stringify([doms.a.window.__cm, doms.b.window.__cm]).slice(0, 3000));
  res.scene = { a: txt(doms.a), b: txt(doms.b), panA: pan(doms.a), panB: pan(doms.b), labA: (lab[J.id + "a"] || []).slice(-(process.env.FULL ? 400 : 25)), labB: (lab[J.id + "b"] || []).slice(-(process.env.FULL ? 400 : 25)), log: r.log.slice(-8).map((m) => JSON.stringify(m).slice(0, 260)) };
}
fs.writeSync(1, "\nRESULT " + JSON.stringify(res) + "\n");
process.exit(0);
