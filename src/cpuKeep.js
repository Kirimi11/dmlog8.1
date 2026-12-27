// CPU対戦の「続きから」（2026-12-24）：対戦の途中の状態を丸ごと端末に覚え、閉じても離れても戻れるようにする。
// ・SoloPlay の状態は、数百の useState・useRef に分かれている。CPU対戦の時だけ、それを順番ごと控える入れ物（useKeep）を通して、漏れなく覚える
//   （人との対戦・一人回しは、React とブラウザのものをそのまま使うので何も変わらない）
// ・自分の画面とCPUの画面（iframe）と部屋（versus.js）を同じ瞬間に写す。タイマーで後から動くもの（待機に入れる途中など）がある間は写さない＝「落ち着いた時」だけ覚える
// ・覚える場所は IndexedDB（記録などが入っている localStorage とは別なので、容量を食い合わない）
// ・アプリが新しくなっても続けられるように、状態は順番でなく名前で覚える（名前の並びは組み立ての時に作る：tools/keep-names.mjs）。増えた状態は初めの値、なくなった状態は捨てる。
//   処理の途中の形は版で変わりやすいので、版が変わった時は「効果も攻撃も動いていなかった、いちばん新しい所」（SAFE）から続ける
import React from "react";

// 状態の意味を変えて、前の版の途中の対戦がもう合わない時だけ、1つ増やす（増やすと、前の版の対戦は続けられず、新しく始める案内が出る）
export const KEEP_FMT = 1;

// ---- 値を文にする（同じ物を指す参照・Set・Map・undefined もそのまま戻る） ----
// 返り値：{ j：文, bad：文にできなかった所（関数・Promise・画面の部品） }
// fnOk(名前)：もう使わない関数か（使わないなら、なくなってよい）
export function pack(root, fnOk = null) {
  const ids = new Map(), out = [], bad = [];
  const tag = (x) => Object.prototype.toString.call(x).slice(8, -1);
  const enc = (v, at, nm) => {
    if (v === null || typeof v === "string" || typeof v === "boolean") return v;
    if (typeof v === "number") return Number.isFinite(v) ? v : v !== v ? [-2] : v > 0 ? [-3] : [-4];
    if (v === undefined) return [-1];
    if (typeof v === "function" && fnOk && fnOk(nm)) return null;
    if (typeof v !== "object") { bad.push(at + ":" + typeof v); return null; }
    if (v instanceof Tm) return null; // 動いているタイマーの番号は持ちこさない
    let k = ids.get(v);
    if (k !== undefined) return [k];
    const t = tag(v);
    if (t !== "Object" && t !== "Array" && t !== "Set" && t !== "Map" && t !== "Date") { bad.push(at + ":" + t); return null; }
    ids.set(v, (k = out.length));
    out.push(null);
    if (t === "Array") out[k] = [1, Array.from(v, (x, j) => enc(x, at + "." + j))];
    else if (t === "Set") out[k] = [2, [...v].map((x) => enc(x, at + ".*"))];
    else if (t === "Map") out[k] = [3, [...v].map(([a, b]) => [enc(a, at + ".k"), enc(b, at + "." + String(a).slice(0, 20))])];
    else if (t === "Date") out[k] = [4, +v];
    else { const o = {}; for (const n of Object.keys(v)) o[n] = enc(v[n], at + "." + n, n); out[k] = [0, o]; }
    return [k];
  };
  const r = enc(root, "");
  return { j: JSON.stringify([r, out]), bad };
}
export function unpack(j) {
  const [r, out] = JSON.parse(j);
  const obj = out.map(([t, b]) => (t === 1 ? new Array(b.length) : t === 2 ? new Set() : t === 3 ? new Map() : t === 4 ? new Date(b) : {}));
  const dec = (v) => (Array.isArray(v) ? (v[0] >= 0 ? obj[v[0]] : [undefined, NaN, Infinity, -Infinity][-1 - v[0]]) : v);
  out.forEach(([t, b], k) => {
    const o = obj[k];
    if (t === 1) b.forEach((x, j2) => (o[j2] = dec(x)));
    else if (t === 2) b.forEach((x) => o.add(dec(x)));
    else if (t === 3) b.forEach(([a, x]) => o.set(dec(a), dec(x)));
    else if (t === 0) for (const n in b) o[n] = dec(b[n]);
  });
  return dec(r);
}

// ---- 状態とタイマーの控え ----
// SoloPlay の中で、useState・useRef・useEffect・setTimeout・setInterval のかわりに使う。
// useState(初めの値, NK)・useRef(初めの値, NK)：覚えない（画面の大きさ・一時の知らせなど）
// setTimeout・setInterval の3つ目に見張りの印（[名前, …中身]）：待っている間も覚えてよい。続きから始める時に、同じ名前の見張りをもう一度始める（["-"] は始め直さなくてよいもの）
export const NK = "nokeep";
class Tm { constructor(id) { this.id = id; } }
const PLAIN = { on: false, begin: () => PLAIN.api, api: { useState: React.useState, useRef: React.useRef, useEffect: React.useEffect, setTimeout: (...a) => setTimeout(...a), clearTimeout: (t) => clearTimeout(t), setInterval: (...a) => setInterval(...a), clearInterval: (t) => clearInterval(t) } };
function makeKeep(boot, ver, names) {
  const nm = names ? names.split(",") : null, named = !!(boot && boot.named && nm);
  const V0 = boot && boot.vals ? new Map(boot.vals) : null;
  const vals = V0 && (named ? { has: (k) => V0.has(nm[k]), get: (k) => V0.get(nm[k]) } : V0);
  const cur = [], sets = [], live = new Set();
  let i = 0, depth = 0;
  const K = { on: true, at: 0, n: 0, boot: boot || null, since: () => 0 };
  const add = (raw, every) => (f, ms, job) => {
    const t = new Tm(0);
    t.fx = depth > 0;
    t.job = Array.isArray(job) ? job : null;
    t.f = f;
    live.add(t);
    t.id = raw(() => { if (!every) live.delete(t); f(); }, ms);
    return t;
  };
  const clr = (raw) => (t) => { if (t instanceof Tm) { live.delete(t); raw(t.id); } else if (t != null) raw(t); };
  const api = {
    useState(init, o) {
      const k = i++;
      const r = React.useState(o !== NK && vals && vals.has(k) ? () => vals.get(k) : init);
      if (o !== NK && (!cur[k] || !Object.is(cur[k].v, r[0]))) { cur[k] = { v: r[0] }; K.n++; if (K.poke) K.poke(); }
      let s = sets[k];
      if (!s || s.raw !== r[1]) { const raw = r[1]; s = sets[k] = (v) => { K.at = Date.now(); raw(v); }; s.raw = raw; }
      return [r[0], s];
    },
    useRef(init, o) {
      const k = i++;
      const r = React.useRef(null);
      if (!sets[k]) { sets[k] = 1; r.current = o !== NK && vals && vals.has(k) ? vals.get(k) : init; }
      if (o !== NK) cur[k] = r;
      return r;
    },
    useEffect(f, d) {
      React.useEffect(() => {
        const t0 = new Set(live);
        depth++;
        let u;
        try { u = f(); } finally { depth--; }
        // 片付けのない効果が始めたタイマーは、描き直しても始まり直さないので「途中」に数える
        if (typeof u !== "function") for (const t of live) if (!t0.has(t)) t.fx = false;
        return u;
      }, d);
    },
    setTimeout: add(setTimeout, false), clearTimeout: clr(clearTimeout), setInterval: add(setInterval, true), clearInterval: clr(clearInterval),
  };
  K.begin = () => ((i = 0), api);
  K.named = () => !!nm && i === nm.length; // 名前の並びと、本当の状態の数が合っているか
  // 落ち着いているか：後から動くタイマーがなく、変えた状態の描き直しも済んでいる
  K.busy = () => { for (const t of live) if (!t.fx && !t.job) return t; return null; };
  K.calm = () => !K.busy() && Date.now() - K.at > 60;
  K.pack = () => {
    const v = [], nd = K.named();
    cur.forEach((c, k) => {
      if (!c) return;
      const x = "v" in c ? c.v : c.current;
      if (typeof x === "function" || (x && typeof x === "object" && typeof x.nodeType === "number")) return; // いちばん新しい関数・画面の部品：描き直すと入る
      v.push([nd ? nm[k] : k, x]);
    });
    return pack({ ver, named: nd, vals: v, jobs: [...live].filter((t) => t.job && t.job[0] !== "-").map((t) => t.job) }, K.fnOk);
  };
  return K;
}

// SoloPlay のいちばん初めに呼ぶ。on：控える画面か（はじめに決めたら変わらない）。boot：続きから始める時の中身（unpack したもの）
export function useKeep(on, boot, ver, names = "") {
  const box = React.useRef(null);
  if (!box.current) {
    box.current = on ? makeKeep(boot, ver, names) : PLAIN;
    if (on) try { window.__dmlogKeep = box.current; } catch { /* なくてもよい */ }
  }
  return box.current;
}

// ---- 待ち時間の時計（CPU対戦だけ） ----
// 触っていない間（1分より後）・画面が止まっていた間は進まない。CPUの画面とも同じものを使う
const topW = () => { try { const w = window.top || window; void w.document; return w; } catch { return window; } };
export const cpuClock = () => { const w = topW(); return w.__dmlogCpuClock || (w.__dmlogCpuClock = { off: 0 }); };
export function clockTick(C, now, touch) {
  const gap = now - (C.last || now);
  C.last = now;
  if (gap > 5000 || now - touch > 60000) C.off += Math.max(0, gap);
}

// ---- 覚える場所（IndexedDB。1つの対戦だけ） ----
const DB = "dmlog-cpu-keep", ST = "kv", KEY = "last", SAFE = "safe";
const idb = () => new Promise((ok, ng) => {
  const r = window.indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(ST);
  r.onsuccess = () => ok(r.result);
  r.onerror = r.onblocked = () => ng(r.error || new Error("blocked"));
});
const run = async (mode, f) => {
  const db = await idb();
  try {
    return await new Promise((ok, ng) => {
      const tx = db.transaction(ST, mode), q = f(tx.objectStore(ST));
      tx.oncomplete = () => ok(q && q.result);
      tx.onerror = tx.onabort = () => ng(tx.error);
    });
  } finally { db.close(); }
};
let gameKey = ""; // いまの対戦（部屋と何戦目か）
let calm = null; // いちばん新しい「何も動いていない所」（次に途中の所を覚える時に SAFE へ移す）
let have = false, gen = 0; // have：いまの対戦を覚えてある
let chain = Promise.resolve();
const later = (f) => (chain = chain.then(f, f));
export const keepSaved = () => have;
export const loadKeep = () => later(() => run("readonly", (s) => s.get(KEY)).catch(() => null)).then((v) => v || null);
// 続きに使う物を選ぶ。返り値：{ v, moved }（moved：アプリが新しくなったので、少し前の落ち着いた所から）。続けられない時は { v, moved:null }
export async function pickKeep(ver, names) {
  const v = await loadKeep();
  if (!v || !v.me || !v.cpu || !v.info) return null;
  if (v.ver === ver) return { v, moved: false };
  const s = v.idle ? v : await later(() => run("readonly", (x) => x.get(SAFE)).catch(() => null));
  return s && s.key === v.key && s.idle && s.named && s.fmt === KEEP_FMT && names ? { v: s, moved: true } : { v, moved: null };
}
export function dropKeep() { have = false; calm = null; gen++; return later(() => run("readwrite", (s) => (s.delete(SAFE), s.delete(KEY))).catch(() => {})); }
const saveKeep = (v) => { const g = gen, c = v.idle ? null : calm; calm = v.idle ? v : null; return later(() => (g !== gen ? null : run("readwrite", (s) => (c && s.put(c, SAFE), s.put(v, KEY))).then(() => { if (g === gen) have = true; }))); };

// 対戦を丸ごと写す。写せない時は null（理由は why に）
const LS = ["dmlog_cpu_job", "dmlog_cpu_plan", "dmlog_cpu_cand"]; // CPUの画面が使う、この対戦だけの覚え書き
export function capture(K, C, room, off, why = {}) {
  if (!K || !C || !K.on || !C.on) return (why.w = "画面がまだ"), null;
  const r = topW().__dmlogCpuRooms && topW().__dmlogCpuRooms.get(room);
  if (!r) return (why.w = "部屋がない"), null;
  // まだ片方に届いていない知らせがあれば、それもいっしょに覚える（取りに行くのは約1秒おきなので、待っていると番が渡る時などに何手も前のままになる。12-25）
  const n = Math.min(r.log.length, K.since(), C.since());
  if (!K.calm() || !C.calm()) return (why.w = "動いている途中", why.t = K.busy() || C.busy()), null;
  const a = K.pack(), b = C.pack();
  if (a.bad.length || b.bad.length) return (why.w = "写せない物：" + [...a.bad, ...b.bad].slice(0, 6).join(" ")), null;
  // 部屋の記録は、両方が受け取った分は番号だけ残す
  const idle = n === r.log.length && !!(K.idle && C.idle && K.idle() && C.idle());
  return { me: a.j, cpu: b.j, named: K.named() && C.named(), idle, fmt: KEEP_FMT, room, r: JSON.stringify({ seats: r.seats, n, tail: r.log.slice(n), snap: r.snap }), clock: Date.now() - off };
}
// 覚えたものから、部屋と時計を戻し、自分の画面とCPUの画面に渡す中身を作る
export function revive(v) {
  const w = topW(), r = JSON.parse(v.r), me = unpack(v.me);
  unpack(v.cpu); // こわれていれば、ここで分かる
  (w.__dmlogCpuRooms || (w.__dmlogCpuRooms = new Map())).set(v.room, { seats: r.seats, log: [...Array.from({ length: r.n }, () => ({ t: "past" })), ...(r.tail || [])], snap: r.snap });
  Object.assign(cpuClock(), { off: Date.now() - v.clock, last: 0 });
  gameKey = v.key || "";
  Object.entries(v.ls || {}).forEach(([k, x]) => { try { localStorage.setItem(k, x); } catch { /* いっぱい */ } });
  w.__dmlogCpuBoot = { room: v.room, cpu: v.cpu }; // CPUの画面（CpuHost.jsx）が読む
  return me;
}

// 対戦中、落ち着くたびに覚える。返り値は止める関数
let flushNow = null;
export const keepFlush = () => (flushNow ? flushNow() : null); // 画面を閉じる前に呼ぶ
export function startSaver(K, o) {
  if (gameKey !== o.key) dropKeep(); // 新しい対戦が始まったら、前の対戦の続きは消える
  gameKey = o.key;
  let sig = "", touch = Date.now(), at = 0, gap = 1500;
  const C = cpuClock();
  const cpuK = () => { for (const f of document.querySelectorAll('iframe[title="CPU"]')) { try { if (f.contentWindow.__dmlogKeep) return f.contentWindow.__dmlogKeep; } catch { /* まだ開いていない */ } } return null; };
  const go = () => {
    try {
      const c = cpuK(), s = c ? `${K.n}|${c.n}` : "";
      if (!c || s === sig) return;
      const t0 = performance.now();
      const v = capture(K, c, o.room, C.off);
      gap = Math.max(1500, (performance.now() - t0) * 25); // 重くならないように、かかった時間の25倍は間をあける
      if (!v) return;
      sig = s;
      at = Date.now();
      const ls = {};
      LS.forEach((k) => { const x = localStorage.getItem(k); if (x != null) ls[k] = x; });
      saveKeep({ ...v, ls, ver: o.ver, key: o.key, info: o.info(), at }).catch(() => { sig = ""; wake(); });
    } catch (e) { console.error("keep", e); }
  };
  const mark = () => (touch = Date.now());
  const EV = ["pointerdown", "keydown", "touchstart"];
  EV.forEach((e) => window.addEventListener(e, mark, { passive: true }));
  // 12-27：0.1秒おきに見るのは、まだ覚えていない変化がある間だけ。盤面が変わると、控え（makeKeep）が poke で起こす。何も変わらない間は止まっている（電池）
  let t2 = 0;
  const dirty = () => { const c = cpuK(); return !!c && sig !== `${K.n}|${c.n}`; };
  const wake = () => { if (!t2 && !end) t2 = setTimeout(spin, 100); };
  const hook = () => { K.poke = wake; const c = cpuK(); if (c && c.poke !== wake) { c.poke = wake; wake(); } }; // CPUの画面は開き直されることがある
  let end = false;
  const spin = () => { t2 = 0; if (Date.now() - at > gap) go(); if (dirty()) wake(); };
  hook(); wake();
  const t = setInterval(() => { clockTick(C, Date.now(), touch); hook(); }, 500);
  // 落ち着く時は、続けて操作していると一瞬しかない。0.5秒おきだと何度も外して1ターン近く古いままになった（12-25）ので、細かく見る（変わっていない・動いている間は、すぐ戻るだけ）
  // 隠れた時にちょうど動いている途中なら、止められるまでの間に落ち着いたらすぐ覚える（間をあけない）
  const hide = () => { go(); if (cpuK() && sig !== `${K.n}|${cpuK().n}`) at = 0; };
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", hide);
  flushNow = go;
  return () => {
    clearInterval(t);
    end = true;
    clearTimeout(t2);
    if (K.poke === wake) K.poke = null;
    EV.forEach((e) => window.removeEventListener(e, mark));
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", hide);
    if (flushNow === go) flushNow = null;
  };
}
