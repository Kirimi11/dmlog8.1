// 画面なしの対戦（src/headless）：document・window のかわり。CPU がボタンやカードを探して押すのに要る分だけ（2026-12-24）。
// 要素は react.js の部品の木をそのまま使う（別に作り直さないので速い）。大きさ・位置はすべて 0（見えない画面と同じ）。
let batch = (f) => f();
export const setBatch = (f) => (batch = f);
const hyphen = (k) => (k.startsWith("--") ? k : k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
const UNITLESS = /^(opacity|zIndex|flex|flexGrow|flexShrink|fontWeight|lineHeight|order|zoom|orphans|widows|gridRow|gridColumn|gridArea|columnCount|aspectRatio|lineClamp|WebkitLineClamp|fillOpacity|strokeOpacity|scale)$|^--/;
const cssVal = (k, v) => (v == null || typeof v === "boolean" || v === "" ? "" : typeof v === "number" && v !== 0 && !UNITLESS.test(k) ? v + "px" : String(v).trim());
const ZERO = { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
const isEl = (k) => typeof k.type === "string";
export const kidsOf = (n, out = []) => { for (const k of n.kids) isEl(k) ? out.push(k) : k.kids.length && kidsOf(k, out); return out; };
const walk = (n, f) => { const ks = n.kids; for (let j = 0; j < ks.length; j++) { const k = ks[j]; if (typeof k.type === "string" && f(k)) return k; if (k.kids.length) { const r = walk(k, f); if (r) return r; } } return null; };
const textOf = (n) => { if (n.text !== undefined) return n.text; const ks = n.kids; if (ks.length === 1) return textOf(ks[0]); let s = ""; for (let j = 0; j < ks.length; j++) s += textOf(ks[j]); return s; };
// ---- 探し方（この画面で使う形だけ：タグ・[属性]・[属性="値"]・[属性*="値"]・:not([属性])・空白で親子・カンマ） ----
const cache = new Map();
const parseSel = (s) => {
  let r = cache.get(s);
  if (r) return r;
  r = splitTop(s, ",").map((one) => splitTop(one.trim(), " ").filter(Boolean).map((x) => {
    const m = /^([a-zA-Z][a-zA-Z0-9]*|\*)?((?:\[[^\]]*\]|\.[\w-]+|#[\w-]+)*)$/.exec(x);
    if (!m) throw new Error("この探し方は用意していない：" + s);
    const at = [...(m[2] || "").matchAll(/\[([\w-]+)(?:([*^$]?=)"?([^"\]]*)"?)?\]|\.([\w-]+)|#([\w-]+)/g)].map((a) => (a[4] ? ["class", "~=", a[4]] : a[5] ? ["id", "=", a[5]] : [a[1], a[2] || "", a[3]]));
    return { tag: m[1] && m[1] !== "*" ? m[1].toLowerCase() : null, at };
  }));
  cache.set(s, r);
  return r;
};
const splitTop = (s, ch) => { const out = []; let b = 0, q = false, a = ""; for (const c of s) { if (c === '"') q = !q; else if (!q && c === "[") b++; else if (!q && c === "]") b--; if (c === ch && !b && !q) out.push(a), (a = ""); else a += c; } out.push(a); return out; };
const hit1 = (e, p) => {
  if (p.tag && e.type !== p.tag) return false;
  for (const [n, op, v] of p.at) {
    const g = e.getAttribute(n);
    if (g == null) return false;
    if (op === "=" ? g !== v : op === "*=" ? !g.includes(v) : op === "^=" ? !g.startsWith(v) : op === "~=" ? !g.split(/\s+/).includes(v) : false) return false;
  }
  return true;
};
const matches = (e, sel) => sel.some((ps) => { let j = ps.length - 1; if (!hit1(e, ps[j])) return false; let p = e.parentElement; for (j--; j >= 0; j--) { while (p && !hit1(p, ps[j])) p = p.parentElement; if (!p) return false; p = p.parentElement; } return true; });
// 同じ画面のままなら、前に探した結果を使う（CPU は同じボタンを何度も探す）。画面が描き直されると root.$ver が進む
const QC = new WeakMap();
const cached = (root, s, f) => { if (root.$ver === undefined) return f(); let m = QC.get(root); if (!m || m.v !== root.$ver) QC.set(root, (m = { v: root.$ver, q: new Map() })); let r = m.q.get(s); if (r === undefined) m.q.set(s, (r = f())); return r; };
const queryAll = (root, s) => { const sel = parseSel(s), out = []; walk(root, (e) => { if (matches(e, sel)) out.push(e); return false; }); return out; };
const query = (root, s) => { const sel = parseSel(s); return walk(root, (e) => matches(e, sel)); };

export class Target {
  addEventListener(t, f) { const m = (this.$ls = this.$ls || {}); (m[t] = m[t] || new Set()).add(f); }
  removeEventListener(t, f) { if (this.$ls && this.$ls[t]) this.$ls[t].delete(f); }
  emit(ev) { const s = this.$ls && this.$ls[ev.type]; if (s) for (const f of [...s]) typeof f === "function" ? f.call(this, ev) : f.handleEvent(ev); }
}
const ATTR = { classname: "className", for: "htmlFor", tabindex: "tabIndex" };
export class El extends Target {
  constructor(tag) { super(); this.type = tag; this.props = {}; this.kids = []; this.p = null; this.dead = false; this.depth = 0; this.scrollTop = this.scrollLeft = 0; }
  get tagName() { return this.type.toUpperCase(); }
  get nodeName() { return this.tagName; }
  get nodeType() { return 1; }
  get isConnected() { let n = this; while (n.p) { if (n.dead) return false; n = n.p; } return !n.dead && !!n.$root; }
  get parentElement() { let n = this.p; while (n && typeof n.type !== "string") n = n.p; return n || null; }
  get parentNode() { return this.parentElement; }
  get children() { return kidsOf(this); }
  get firstElementChild() { return kidsOf(this)[0] || null; }
  get childNodes() { return kidsOf(this); }
  get textContent() { return this.$text !== undefined ? this.$text : textOf(this); }
  set textContent(v) { this.$text = String(v); }
  get innerText() { return this.textContent; }
  get style() {
    if (this.$st) return this.$st;
    const o = {}, s = this.props.style || {};
    for (const k in s) { const v = cssVal(k, s[k]); if (v !== "") o[k] = v; }
    o.setProperty = (k, v) => (o[k] = v); o.removeProperty = (k) => delete o[k]; o.getPropertyValue = (k) => o[k] || "";
    return (this.$st = o);
  }
  get styleText() { const s = this.style; let t = ""; for (const k in s) if (typeof s[k] !== "function") t += `${hyphen(k)}: ${s[k]}; `; return t.trim(); }
  get dataset() { if (this.$ds) return this.$ds; const o = {}; for (const k in this.props) if (k.startsWith("data-")) { const v = this.getAttribute(k); if (v != null) o[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v; } return (this.$ds = o); }
  getAttribute(n) {
    if (n === "style") return this.props.style ? this.styleText : null;
    if (n === "class") n = "className";
    const v = this.props[n] !== undefined ? this.props[n] : this.props[ATTR[n]];
    if (v == null || typeof v === "function") return null;
    if (typeof v === "boolean") return /^(data|aria)-/.test(n) ? String(v) : v ? "" : null;
    return String(v);
  }
  hasAttribute(n) { return this.getAttribute(n) != null; }
  setAttribute(n, v) { this.props = { ...this.props, [n]: v }; }
  removeAttribute(n) { const { [n]: _, ...r } = this.props; this.props = r; }
  get id() { return this.getAttribute("id") || ""; }
  get className() { return this.getAttribute("class") || ""; }
  get classList() { return { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  get placeholder() { return this.props.placeholder || ""; }
  get disabled() { return !!this.props.disabled; }
  get value() { return this.$v !== undefined ? this.$v : this.props.value != null ? String(this.props.value) : this.props.defaultValue != null ? String(this.props.defaultValue) : ""; }
  set value(v) { this.$v = String(v); }
  get checked() { return this.$c !== undefined ? this.$c : !!(this.props.checked ?? this.props.defaultChecked); }
  get offsetParent() { // 見えない（display:none の中・position:fixed 自身）なら null
    const s0 = this.props.style;
    if (this.dead || (s0 && s0.position === "fixed")) return null;
    let n = this;
    for (; n.p; n = n.p) { if (n.dead) return null; if (typeof n.type === "string") { const s = n.props.style; if (s && s.display === "none") return null; } }
    return n.$root ? this.parentElement : null;
  }
  get offsetWidth() { return 0; } get offsetHeight() { return 0; } get clientWidth() { return 0; } get clientHeight() { return 0; } get scrollHeight() { return 0; } get scrollWidth() { return 0; } get offsetTop() { return 0; } get offsetLeft() { return 0; }
  getBoundingClientRect() { return ZERO; }
  getClientRects() { return []; }
  scrollIntoView() {} scrollTo() {} focus() {} blur() {} select() {} setPointerCapture() {} releasePointerCapture() {} setSelectionRange() {} append() {} appendChild(x) { return x; } removeChild(x) { return x; } remove() {} getContext() { return null; }
  contains(x) { for (let n = x; n; n = n.p) if (n === this) return true; return false; }
  closest(s) { const sel = parseSel(s); for (let e = this; e; e = e.parentElement) if (matches(e, sel)) return e; return null; }
  matches(s) { return matches(this, parseSel(s)); }
  querySelector(s) { return query(this, s); }
  querySelectorAll(s) { return queryAll(this, s); }
  click() { dispatchClick(this); }
  dispatchEvent(ev) { fire(this, ev.type, ev); return true; }
}
const HANDLER = { click: "onClick", input: "onChange", change: "onChange", pointerdown: "onPointerDown", pointerup: "onPointerUp", keydown: "onKeyDown", submit: "onSubmit" };
export function fire(target, type, native = {}) {
  if (!target.isConnected) return;
  let stop = false, def = false;
  const ev = { type, target, nativeEvent: native, bubbles: true, button: 0, clientX: 0, clientY: 0, key: native.key, preventDefault() { def = true; }, stopPropagation() { stop = true; }, persist() {}, isPropagationStopped: () => stop, get defaultPrevented() { return def; } };
  const path = [];
  for (let e = target; e; e = e.parentElement) path.push(e);
  const win = path.length && path[path.length - 1].win; if (win) win.event = ev; // window.event：本人が押した時だけある（SoloPlay の macOp）
  batch(() => {
    const h = HANDLER[type];
    if (h) {
      const run = (e, n) => { const f = e.props[n]; if (f && !(e.props.disabled && /^(button|input|select|textarea)$/.test(e.type))) { ev.currentTarget = e; f(ev); } };
      for (let j = path.length - 1; j >= 0 && !stop; j--) run(path[j], h + "Capture");
      for (let j = 0; j < path.length && !stop; j++) run(path[j], h);
      if (type === "input" || type === "change") { target.$v = undefined; target.$c = undefined; }
    }
  });
  if (win) win.event = undefined;
  return def;
}
export function dispatchClick(e) {
  if (globalThis.__dmlogClick) globalThis.__dmlogClick(e);
  if (e.props.disabled && /^(button|input|select|textarea)$/.test(e.type)) return;
  const box = e.type === "input" && /^(checkbox|radio)$/.test(e.props.type || "");
  if (box) e.$c = e.props.type === "radio" ? true : !e.checked;
  const def = fire(e, "click");
  if (box) { if (!def) fire(e, "change"); e.$c = undefined; }
  else if (!def) { const l = e.closest("label"); if (l && !/^(button|a|input|select|textarea)$/.test(e.type)) { const x = l.querySelector("input"); if (x) dispatchClick(x); } }
}

// 1人分の画面。o：{ now, random, setTimeout, clearTimeout, setInterval, clearInterval, search, fetch, Worker, shared, onError }
export function makeWindow(o) {
  const store = () => { const m = new Map(); return { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => void m.set(String(k), String(v)), removeItem: (k) => void m.delete(String(k)), clear: () => m.clear(), key: (j) => [...m.keys()][j] ?? null, get length() { return m.size; } }; };
  const w = new Target();
  const body = new El("body");
  body.$root = true;
  body.$ver = 0;
  const html = new El("html");
  const doc = new Target();
  Object.assign(doc, {
    body, documentElement: html, head: new El("head"), visibilityState: "visible", hidden: false, activeElement: body, cookie: "", readyState: "complete", title: "",
    createElement: (t) => new El(t), createTextNode: (t) => ({ text: t, kids: [] }), querySelector: (s) => cached(body, "1" + s, () => query(body, s)), querySelectorAll: (s) => cached(body, s, () => queryAll(body, s)).slice(),
    getElementById: (id) => walk(body, (e) => e.props.id === id), elementFromPoint: () => null, execCommand: () => false, dispatchEvent: (e) => (doc.emit(e), true),
  });
  class Ev { constructor(t, d) { this.type = t; Object.assign(this, d); } preventDefault() {} stopPropagation() {} }
  class Input extends El {}
  Object.defineProperty(Input.prototype, "value", Object.getOwnPropertyDescriptor(El.prototype, "value"));
  const RD = Date, D = class Date extends RD { constructor(...a) { if (a.length) super(...a); else super(o.now()); } static now() { return o.now(); } };
  const M = Object.create(null); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = o.random;
  const Obs = class { observe() {} unobserve() {} disconnect() {} };
  const loc = new URL("http://localhost/" + (o.search || ""));
  Object.assign(w, {
    window: w, self: w, document: doc, location: { href: loc.href, search: loc.search, hash: "", origin: loc.origin, protocol: "http:", host: "localhost", hostname: "localhost", pathname: "/", reload() {}, replace() {}, assign() {} },
    localStorage: store(), sessionStorage: store(), navigator: { userAgent: "headless", language: "ja", onLine: true, vibrate: () => false, platform: "", maxTouchPoints: 0 },
    setTimeout: o.setTimeout, clearTimeout: o.clearTimeout, setInterval: o.setInterval, clearInterval: o.clearInterval, requestAnimationFrame: (f) => o.setTimeout(() => f(o.perf()), 16), cancelAnimationFrame: o.clearTimeout,
    performance: { now: o.perf, mark() {}, measure() {}, timeOrigin: 0 }, Date: D, Math: M, fetch: o.fetch, Worker: o.Worker, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    getComputedStyle: (e) => (e && e.style) || {}, ResizeObserver: Obs, IntersectionObserver: Obs, MutationObserver: Obs, Image: class extends El { constructor() { super("img"); } set src(v) { this.$src = v; } get src() { return this.$src; } }, Event: Ev, CustomEvent: Ev,
    HTMLElement: El, HTMLInputElement: Input, innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, scrollX: 0, scrollY: 0, scrollTo() {}, confirm: () => undefined, alert() {}, prompt: () => null, getSelection: () => null, open: () => null, history: { pushState() {}, replaceState() {}, back() {}, state: null }, screen: { width: 1024, height: 768 }, indexedDB: undefined,
    caches: undefined, Audio: undefined, AudioContext: undefined, Notification: undefined,
    dispatchEvent: (e) => (w.emit(e), true),
  }, o.shared || {});
  w.top = w.parent = w; w.globalThis = w; if (w.document && w.document.body) w.document.body.win = w;
  return w;
}
// SoloPlay などの部品に「window のもの」として渡す名前（まとめる道具 tools/headless/build が、部品の先頭でこの名前に入れかえる）
export const NAMES = ["window", "self", "document", "location", "localStorage", "sessionStorage", "navigator", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date", "Math", "fetch", "Worker", "matchMedia", "getComputedStyle", "ResizeObserver", "IntersectionObserver", "MutationObserver", "Image", "Event", "CustomEvent", "HTMLElement", "HTMLInputElement", "confirm", "alert", "prompt", "indexedDB", "history", "screen", "caches", "Audio", "AudioContext", "globalThis"];
