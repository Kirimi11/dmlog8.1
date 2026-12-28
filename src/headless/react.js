// 画面なしの対戦（src/headless）：React のかわり。SoloPlay.jsx をそのまま動かすための、必要な分だけの小さな実装（2026-12-24）。
// 使っているもの：useState・useEffect・useLayoutEffect・useMemo・useRef・useCallback・useReducer・useSyncExternalStore・useDeferredValue・lazy・Suspense・Fragment。
// 順番は本物の React 18 に合わせる：ふつうの更新は次の 0ms のタイマー、押した時の更新はその直後（microtask）。効果は子から親へ、片付けを全部してから始める。
import { El, dispatchClick, setBatch } from "./dom.js";
export const Fragment = Symbol("Fragment");
export const Suspense = Symbol("Suspense");
export const StrictMode = Symbol("StrictMode");
const TEXT = Symbol("text"), LIST = Symbol("list");
const NOKIDS = [];
export function createElement(type, config, ...kids) {
  const props = { ...(config || {}) };
  const key = props.key === undefined ? null : props.key;
  delete props.key;
  if (kids.length === 1) props.children = kids[0];
  else if (kids.length) props.children = kids;
  return { $: 1, type, key, props };
}
export const jsx = (type, props, key) => ({ $: 1, type, key: key === undefined ? null : key, props });
export const jsxs = jsx;
export const isValidElement = (x) => !!x && x.$ === 1;
export class Component { constructor(p) { this.props = p; } setState(s) { const n = typeof s === "function" ? s(this.state, this.props) : s; this.state = { ...this.state, ...n }; if (this.$i) mark(this.$i); } }
Component.prototype.isClass = true;
export const lazy = (load) => {
  let st = 0, C = null, p = null;
  const wait = new Set();
  return function Lazy(props) {
    if (st === 2) return jsx(C, props);
    wait.add(cur);
    if (!p) p = load().then((m) => { st = 2; C = m.default; wait.forEach((i) => !i.dead && mark(i, true)); wait.clear(); });
    return null;
  };
};
export const memo = (C) => C;
export const forwardRef = (F) => function Fwd(p) { return F(p, p.ref || null); };

let env = null; // { setTimeout, onError }
export const setEnv = (e) => (env = e);
let cur = null, hi = 0, force = false; // いま描いている部品
let inEvent = false, sched = 0, flushing = false;
const dirty = new Set();
let passive = [], layout = [];
const mark = (i, f) => {
  if (i.dead) return;
  i.dirty = f ? 2 : i.dirty || 1;
  dirty.add(i);
  if (cur === i) return;
  if (flushing) return;
  if (inEvent) { if (sched !== 2) (sched = 2), queueMicrotask(() => { if (sched === 2) flush(); }); }
  else if (!sched) (sched = 1), env.setTimeout(() => { if (sched === 1) flush(); }, 0);
};
setBatch((f) => { const o = inEvent; inEvent = true; try { return f(); } finally { inEvent = o; } });
export const stats = { render: 0, flush: 0 };
function flush() {
  if (flushing) return;
  flushing = true;
  stats.flush++;
  let guard = 0;
  try {
    while (dirty.size || passive.length) {
      if (passive.length) { runPassive(); if (!dirty.size) continue; }
      if (++guard > 60) { env.onError(new Error("Maximum update depth exceeded")); dirty.clear(); break; }
      const list = [...dirty].sort((a, b) => a.depth - b.depth);
      dirty.clear();
      for (const i of list) if (!i.dead && i.dirty) { try { renderComp(i, i.el); } catch (e) { env.onError(e); } }
      commit();
    }
  } finally { flushing = false; sched = 0; }
}
const runFx = (e) => { try { const r = e.f(); e.un = typeof r === "function" ? r : null; } catch (x) { env.onError(x); } };
const runUn = (e) => { if (e.un) { const u = e.un; e.un = null; try { u(); } catch (x) { env.onError(x); } } };
let refs = [], unPassive = [];
let host0 = null; // 今の画面のいちばん上（探した結果を使い回す目印を進める）
function commit() {
  if (host0) host0.$ver = (host0.$ver || 0) + 1;
  const L = layout; layout = [];
  for (const e of L) runUn(e);
  const R = refs; refs = [];
  for (const [r, v] of R) setRef(r, v);
  for (const e of L) if (!e.i.dead) runFx(e);
}
function runPassive() {
  const P = passive, U = unPassive; passive = []; unPassive = [];
  for (const e of U) runUn(e);
  for (const e of P) runUn(e);
  for (const e of P) if (!e.i.dead) runFx(e);
}
const setRef = (r, v) => { if (!r) return; if (typeof r === "function") r(v); else r.current = v; };
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false; return true; };
const hook = (init) => { const hs = cur.hooks; if (hi === hs.length) hs.push(init()); return hs[hi++]; };
export function useReducer(red, init, f) {
  const i = cur;
  const h = hook(() => {
    const o = { v: f ? f(init) : typeof init === "function" && red === basic ? init() : init, q: null, red };
    o.set = (a) => {
      if (i.dead) return;
      if (!o.q && !i.dirty) { try { const n = o.red(o.v, a); if (Object.is(n, o.v)) return; (o.q = []).push({ a, n, e: 1 }); } catch { (o.q = []).push({ a }); } }
      else (o.q = o.q || []).push({ a });
      mark(i);
    };
    return o;
  });
  h.red = red;
  if (h.q) {
    const q = h.q; h.q = null;
    let v = h.v;
    for (const u of q) v = u.e ? u.n : red(v, u.a);
    if (!Object.is(v, h.v)) (h.v = v), (changed = true);
  }
  return [h.v, h.set];
}
let changed = false;
const basic = (s, a) => (typeof a === "function" ? a(s) : a);
export const useState = (init) => useReducer(basic, init);
export const useRef = (v) => hook(() => ({ current: v }));
export const useMemo = (f, d) => { const h = hook(() => ({ d: null, v: undefined, o: 0 })); if (!h.o || !same(h.d, d)) (h.v = f()), (h.d = d), (h.o = 1); return h.v; };
export const useCallback = (f, d) => useMemo(() => f, d);
export const useDeferredValue = (v) => v;
export const useId = () => hook(() => ({ v: `:r${++ids}:` })).v;
let ids = 0;
export const useContext = (c) => c.v;
export const createContext = (v) => ({ v, Provider: Fragment });
const fxHook = (f, d, lay) => { const i = cur; const h = hook(() => ({ i, f: null, d: undefined, un: null, lay, n: 0 })); if (!h.n || !d || !same(h.d, d)) fxq.push([h, f, d]); };
let fxq = [];
export const useEffect = (f, d) => fxHook(f, d, false);
export const useInsertionEffect = (f, d) => fxHook(f, d, true);
export const useLayoutEffect = (f, d) => fxHook(f, d, true);
export function useSyncExternalStore(sub, get) {
  const [, tick] = useReducer((x) => x + 1, 0);
  const v = get(), r = useRef(v);
  r.current = v;
  useEffect(() => { const c = () => { if (!Object.is(get(), r.current)) tick(); }; c(); return sub(c); }, [sub]);
  return v;
}
export const startTransition = (f) => f();

function renderComp(i, el) {
  const sameEl = i.el === el && i.hooks;
  const T = i.type;
  let out;
  stats.render++;
  const o = [cur, hi, changed, fxq];
  cur = i;
  try {
    if (T.prototype && T.prototype.isClass) {
      if (!i.obj) (i.obj = new T(el.props)), (i.obj.$i = i), (i.hooks = []);
      i.obj.props = el.props;
      i.dirty = 0; dirty.delete(i);
      out = i.obj.render(); changed = true; fxq = [];
    } else {
      if (!i.hooks) i.hooks = [];
      let n = 0, ch = false;
      const f2 = i.dirty === 2;
      do {
        i.dirty = 0; dirty.delete(i);
        hi = 0; changed = false; fxq = [];
        out = T(el.props);
        ch = ch || changed;
        if (++n > 25) throw new Error("Too many re-renders");
      } while (i.dirty);
      if (sameEl && !ch && !f2) return; // 何も変わっていない：子も効果もそのまま
    }
    const q = fxq;
    i.el = el;
    i.kids = reconcile(i, i.kids, out);
    for (const [h, f, d] of q) { h.f = f; h.d = d; h.n = 1; (h.lay ? layout : passive).push(h); }
  } finally { [cur, hi, changed, fxq] = o; }
}
const typeOf = (c) => (Array.isArray(c) ? LIST : typeof c === "object" ? c.type : TEXT);
function reconcile(p, old, c) {
  // 1つだけの子
  if (c == null || typeof c === "boolean" || c === "") { if (old.length) for (const k of old) unmount(k); return NOKIDS; }
  if (!Array.isArray(c)) {
    if (old.length === 1 && old[0].type === typeOf(c) && (old[0].type === TEXT || (old[0].key === c.key && !old[0].idx))) { update(old[0], c); return old; }
    const t = typeOf(c), k = c.key == null ? null : c.key;
    let hit = null;
    if (t !== TEXT) for (const x of old) if (!hit && x.type === t && x.key === k && (k !== null || !x.idx)) hit = x;
    for (const x of old) if (x !== hit) unmount(x);
    if (hit) { hit.idx = 0; update(hit, c); return [hit]; }
    return [mount(p, c, 0)];
  }
  return reconcileList(p, old, c);
}
function reconcileList(p, old, list) {
  const out = [];
  let map = null, oi = 0, fast = true;
  const keyOf = (x, j) => (x.key != null ? "k" + x.key : "i" + j);
  const used = old.length ? new Set() : null;
  for (let j = 0; j < list.length; j++) {
    const c = list[j];
    if (c == null || typeof c === "boolean" || c === "") continue;
    const t = typeOf(c), k = typeof c === "object" && !Array.isArray(c) && c.key != null ? c.key : null;
    let hit = null;
    if (used) {
      if (fast) { const x = old[oi]; if (x && x.type === t && (k != null ? x.key === k : x.key == null && x.idx === j)) (hit = x), oi++; else fast = false; }
      if (!hit) {
        if (!map) { map = new Map(); for (const x of old) if (!used.has(x)) map.set(x.key != null ? "k" + x.key : "i" + x.idx, x); }
        const x = map.get(k != null ? "k" + k : "i" + j);
        if (x && x.type === t && !used.has(x)) hit = x;
      }
    }
    if (hit) { used.add(hit); hit.idx = j; update(hit, c); out.push(hit); }
    else out.push(mount(p, c, j));
  }
  if (used) for (const x of old) if (!used.has(x)) unmount(x);
  return out;
}
function mount(p, c, idx) {
  const t = typeOf(c);
  if (t === TEXT) return { type: TEXT, text: String(c), p, idx, key: null, kids: NOKIDS, depth: p.depth + 1, dead: false };
  if (t === LIST) { const i = { type: LIST, el: c, p, idx, key: null, kids: NOKIDS, depth: p.depth + 1, dead: false }; i.kids = reconcileList(i, NOKIDS, c); return i; }
  const i = typeof t === "string" ? new El(t) : { type: t };
  i.type = t; i.p = p; i.idx = idx; i.key = c.key; i.kids = NOKIDS; i.depth = p.depth + 1; i.dead = false; i.el = c; i.dirty = 0; i.hooks = null; i.obj = null;
  if (typeof t === "string") {
    i.props = c.props;
    if (c.props.children !== undefined) i.kids = reconcile(i, NOKIDS, c.props.children);
    if (c.props.ref) refs.push([c.props.ref, i]);
  } else if (typeof t === "symbol") i.kids = reconcile(i, NOKIDS, c.props.children);
  else if (typeof t === "function") renderComp(i, c);
  else throw new Error("部品の種類がわからない：" + String(t));
  return i;
}
function update(i, c) {
  if (i.type === TEXT) return void (i.text = String(c));
  if (i.type === LIST) { if (i.el !== c) (i.el = c), (i.kids = reconcileList(i, i.kids, c)); return; }
  if (i.el === c && !i.dirty) return;
  if (typeof i.type === "string") {
    const r0 = i.props.ref, r1 = c.props.ref;
    i.el = c; i.props = c.props; i.$st = null; i.$ds = null;
    i.kids = reconcile(i, i.kids, c.props.children);
    if (r0 !== r1) { if (r0) refs.push([r0, null]); if (r1) refs.push([r1, i]); }
  } else if (typeof i.type === "symbol") { i.el = c; i.kids = reconcile(i, i.kids, c.props.children); }
  else renderComp(i, c);
}
function unmount(i) {
  i.dead = true;
  if (i.hooks) for (const h of i.hooks) if (h && h.i === i && h.un) { if (h.lay) runUn(h); else unPassive.push(h); }
  if (typeof i.type === "string" && i.props.ref) setRef(i.props.ref, null);
  if (i.obj && i.obj.componentWillUnmount) i.obj.componentWillUnmount();
  dirty.delete(i);
  for (const k of i.kids) unmount(k);
  if (unPassive.length && !passive.length) passive.push({ i: { dead: true }, un: null });
}
export function createRoot(host) {
  host0 = host;
  let gone = false; // 12-28：片づけた後に、前に頼んだ描画が動かないようにする（本物の React と同じ。動くと、いない画面が対戦に混ざる）
  return {
    render(el) {
      const run = () => { if (gone) return; flushing = true; try { host.kids = reconcile(host, host.kids, el); commit(); } catch (e) { env.onError(e); } finally { flushing = false; } sched = 0; flush(); };
      env.setTimeout(run, 0);
    },
    unmount() { gone = true; for (const k of host.kids) unmount(k); host.kids = NOKIDS; runPassive(); },
  };
}
// 前の対戦の残りを消す（同じ部品で次の対戦を始める前に）
export const reset = () => { dirty.clear(); passive = []; layout = []; refs = []; unPassive = []; sched = 0; flushing = false; };
export const Children = { toArray: (c) => (Array.isArray(c) ? c.flat(9) : [c]).filter((x) => x != null && typeof x !== "boolean"), map: (c, f) => Children.toArray(c).map(f), forEach: (c, f) => Children.toArray(c).forEach(f), count: (c) => Children.toArray(c).length, only: (c) => c };
export const cloneElement = (e, p, ...k) => createElement(e.type, { key: e.key, ...e.props, ...p }, ...(k.length ? k : e.props.children !== undefined ? [].concat(e.props.children) : []));
const React = { Fragment, Suspense, StrictMode, createElement, isValidElement, Component, PureComponent: Component, lazy, memo, forwardRef, useState, useReducer, useRef, useMemo, useCallback, useEffect, useLayoutEffect, useInsertionEffect, useDeferredValue, useId, useContext, createContext, useSyncExternalStore, startTransition, Children, cloneElement };
export default React;
