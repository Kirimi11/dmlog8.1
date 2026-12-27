// 引き継ぎコードでのクラウド保存（サーバーは api/sync.js。置き場は Upstash Redis）。ログインはなし。
// しくみ：
//  ・はじめて開いた時に、長いランダムなコード（80ビット）を作って端末に置き、この端末のデータをクラウドへ送る
//  ・アプリは今までどおり localStorage で動く。ここは localStorage とクラウドをそろえるだけ（localStorage.setItem をのぞく）
//  ・送るのは、変わってから少し待って（使っている間は2分に1回まで）・画面を閉じる/裏に回す時。無料枠の回数を使いすぎないため
//  ・ほかの端末の変更は、開いた時・画面にもどった時・3分ごとに見に行く
//  ・送る時は「クラウドの値が、前にそろえた時（base）のままなら書く」。ちがえばまとめて送り直す（syncCore.js の decide・mergeValue。書き出しの「まとめる」と同じ決まり）
//  ・別の端末のコードを入れたら、この端末のデータとそのコードのデータを「まとめる」（消さない）
//  ・サーバーが使えない（置き場がない・手元の開発）時は、今までどおり端末だけで動く
import { isSyncedKey, decide, mergeValue, hashOf, splitValue, makeCode, normCode, sealValue, openValue } from "./syncCore.js";
import { setCloud, getCloud } from "./state.js";
import { noteMove, tellMove } from "../friend/move.js"; // フレンドも、引き継ぎコードについていく

const API = "/api/sync";
const CODE_KEY = "dmlog_sync_code";
const MIN_GAP = 120000; // 使っている間、送るのは2分に1回まで
const FIRST_DELAY = 15000; // 変わってから送るまで（最短）
const POLL = 180000; // ほかの端末の変更を見に行く間かく
const KEEPALIVE_MAX = 60000; // 画面を閉じる時の送り（keepalive）は64KBまで

const ls = () => window.localStorage;
const rawSet = Storage.prototype.setItem;
const rawGet = (k) => {
  try {
    return ls().getItem(k);
  } catch {
    return null;
  }
};

let code = "";
let id = "";
let base = {}; // キー → 前にそろえた時の hashOf
let ver = 0; // クラウドの変更の番号（ここまで見た）
let remote = new Map(); // キー → { h, v, n, del }
let dirty = new Set();
let stale = new Set(); // クラウドから書きかえたが、画面（React）にまだ反映していないキー
let applying = false;
let queue = Promise.resolve();
let timer = null;
let pollTimer = null;
let lastFlush = 0;
let lastPoll = 0;
let busy = 0;
let netDown = false;
let mounted = false;
let touched = false; // アプリを開いてから、人が画面にさわったか（さわっていなければ届いた変更はすぐ画面に出す）
let helpers = {};

// ---- サーバーとのやりとり ----
async function api(body, opt = {}) {
  const s = JSON.stringify(body);
  let r;
  try {
    r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: s, keepalive: !!opt.keepalive && s.length < KEEPALIVE_MAX });
  } catch (e) {
    netDown = true;
    const err = new Error("net");
    err.net = true;
    throw err;
  }
  netDown = false;
  let j = null;
  try {
    j = await r.json();
  } catch {
    j = null;
  }
  if (!r.ok) {
    const err = new Error((j && j.error) || "http " + r.status);
    err.status = r.status;
    err.body = j;
    throw err;
  }
  return j || {};
}
async function sha256hex(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const idOf = (c) => sha256hex("dmlog-sync:" + c);
const baseKey = () => `dmlog_sync_base:${id.slice(0, 16)}`;
let baseTimer = null;
const saveBase = () => {
  clearTimeout(baseTimer);
  baseTimer = setTimeout(() => {
    try {
      rawSet.call(ls(), baseKey(), JSON.stringify({ ver, h: base }));
    } catch {
      /* 入らなくても次にまとめ直すだけ */
    }
  }, 300);
};
const setBase = (k, h) => {
  if (base[k] === h) return;
  base[k] = h;
  saveBase();
};
const refreshStatus = (extra = {}) => {
  const off = netDown || (typeof navigator !== "undefined" && navigator.onLine === false);
  setCloud({ status: off ? "offline" : busy ? "saving" : dirty.size ? "pending" : "saved", ...extra });
};

// ---- この端末の保存をのぞく ----
let patched = false;
function patchStorage() {
  if (patched) return;
  patched = true;
  const P = Storage.prototype;
  const rm0 = P.removeItem;
  P.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === window.localStorage) onLocal(k);
  };
  P.removeItem = function (k) {
    rm0.call(this, k);
    if (this === window.localStorage) onLocal(k);
  };
  // CPUの画面（見えない iframe）や別のタブが保存した時
  window.addEventListener("storage", (e) => {
    if (e.storageArea === window.localStorage && e.key) onLocal(e.key);
  });
  window.addEventListener("pagehide", () => flush({ now: true, keepalive: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush({ now: true, keepalive: true });
    else wake();
  });
  window.addEventListener("focus", wake);
  window.addEventListener("online", () => {
    netDown = false;
    wake(true);
  });
  window.addEventListener("offline", () => refreshStatus());
  const touch = () => (touched = true);
  window.addEventListener("pointerdown", touch, { once: true, capture: true });
  window.addEventListener("keydown", touch, { once: true, capture: true });
}
function onLocal(k) {
  if (!id || applying || !isSyncedKey(k)) return;
  dirty.add(k);
  refreshStatus();
  schedule();
}
function schedule() {
  if (timer || !dirty.size) return;
  const wait = Math.max(FIRST_DELAY, lastFlush + MIN_GAP - Date.now());
  timer = setTimeout(() => {
    timer = null;
    flush({ now: true });
  }, wait);
}
// 画面にもどった時など：しばらく見ていなければ、ほかの端末の変更を見に行く
function wake(force) {
  if (!id || document.visibilityState === "hidden") return;
  if (force || Date.now() - lastPoll > 30000) poll().then(() => dirty.size && schedule());
}

// クラウドの値を localStorage に書く（null なら消す）
function writeLocal(k, v) {
  applying = true;
  try {
    if (v == null) ls().removeItem(k);
    else ls().setItem(k, v);
  } catch {
    /* 容量いっぱいなど。次の変更でまたそろえる */
  } finally {
    applying = false;
  }
}
function markStale(k) {
  if (!mounted) return;
  stale.add(k);
  if (!touched) setCloud({ epoch: getCloud().epoch + 1, remoteNew: 0 }); // まださわっていなければ、そのまま画面に出す
  else setCloud({ remoteNew: getCloud().remoteNew + 1 });
}

// ---- クラウドから読む ----
async function readRemote(k, m) {
  if (!m || m.del) return null;
  const parts = [];
  for (let i = 0; i < (m.n || 1); i++) {
    const r = await api({ op: "get", id, key: k, i });
    if (r.h !== m.h || r.data == null) return undefined; // まだそろっていない（次に読み直す）
    parts.push(r.data);
  }
  const v = await openValue(k, code, parts.join("")).catch(() => undefined);
  return v !== undefined && hashOf(v) === m.h ? v : undefined;
}
async function onRemote(k, m) {
  if (!isSyncedKey(k)) return;
  const r = { h: m.del ? "" : m.h, v: m.v, n: m.n || 0, del: !!m.del };
  remote.set(k, r);
  const L = rawGet(k);
  const hL = hashOf(L);
  if (r.h === hL) {
    setBase(k, hL);
    stale.delete(k);
    return;
  }
  if (r.h === base[k]) return; // クラウドは前のまま（この端末の変更はあとで送る）
  if (r.del && base[k] === undefined) {
    if (L != null) dirty.add(k); // はじめての端末：クラウドで消したものでも、この端末のデータは消さずに送る
    return;
  }
  const R = await readRemote(k, r);
  if (R === undefined) return;
  const res = decide(k, L, R, base[k], helpers);
  if (res.act === "pull") {
    writeLocal(k, res.value);
    setBase(k, r.h);
    markStale(k);
  } else if (res.act === "push") {
    dirty.add(k);
  } else if (res.act === "merge") {
    if (res.value !== L) {
      writeLocal(k, res.value);
      markStale(k);
    }
    setBase(k, r.h); // 次の送りで、まとめた値を送る
    if (hashOf(res.value) !== r.h) dirty.add(k);
  } else setBase(k, hL);
}
export function poll() {
  if (!id) return queue;
  lastPoll = Date.now();
  queue = queue
    .then(async () => {
      const r = await api({ op: "list", id, since: ver });
      for (const [k, m] of Object.entries(r.items || {})) await onRemote(k, m);
      if (r.ver > ver) {
        ver = r.ver;
        saveBase();
      }
      setCloud({ lastSyncAt: getCloud().lastSyncAt || Date.now(), error: "" });
    })
    .catch(() => {})
    .finally(() => refreshStatus());
  return queue;
}

// ---- クラウドへ送る ----
const rid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
async function upload(k, v, opt) {
  for (let tries = 0; tries < 5; tries++) {
    const h = hashOf(v);
    try {
      let r, sent = 0;
      if (v == null) r = await api({ op: "del", id, key: k, base: base[k] ?? null }, opt);
      else {
        const parts = splitValue(await sealValue(k, code, v)); // 方針（SEALED）は鍵をかけて送る
        const up = rid();
        sent = parts.length;
        for (let i = 0; i < parts.length - 1; i++) await api({ op: "part", id, up, i, data: parts[i] });
        r = await api({ op: "put", id, key: k, base: base[k] ?? null, h, n: parts.length, up, data: parts[parts.length - 1] }, opt);
      }
      remote.set(k, { h, v: r.v, n: sent, del: v == null });
      setBase(k, h);
      setCloud({ lastSyncAt: Date.now(), error: "" });
      return true;
    } catch (e) {
      if (e.status === 409 && e.body && e.body.conflict) {
        // ほかの端末が先に書いた：その値とまとめる
        const m = e.body.cur;
        const rr = { h: m.del ? "" : m.h, v: m.v, n: m.n || 0, del: !!m.del };
        remote.set(k, rr);
        const R = await readRemote(k, rr).catch(() => undefined);
        if (R === undefined) continue;
        const L = rawGet(k);
        v = mergeValue(k, L, R, helpers);
        if (v !== L) {
          writeLocal(k, v);
          markStale(k);
        }
        setBase(k, rr.h);
        if (hashOf(v) === rr.h) return true;
        continue;
      }
      if (e.status === 409 || e.status === 429) {
        await new Promise((res) => setTimeout(res, 1000 + tries * 1500));
        continue;
      }
      if (e.status === 413) setCloud({ error: "full" });
      return false;
    }
  }
  return false;
}
export function flush(opt = {}) {
  if (!id || !dirty.size) return queue;
  if (!opt.now) {
    schedule();
    return queue;
  }
  clearTimeout(timer);
  timer = null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    refreshStatus();
    return queue;
  }
  const keys = [...dirty];
  dirty.clear();
  lastFlush = Date.now();
  busy++;
  refreshStatus();
  queue = queue
    .then(async () => {
      for (const k of keys) {
        const L = rawGet(k);
        const hL = hashOf(L);
        const r = remote.get(k);
        if (r && r.h === hL) {
          setBase(k, hL);
          stale.delete(k);
          continue;
        }
        if (hL === base[k] && r) continue; // 変わっていない
        let v = L;
        if (stale.has(k) && r && !r.del) {
          // 画面がまだ古いまま保存した：クラウドの値とまとめてから送る（クラウドの変更を消さない）
          const R = await readRemote(k, r).catch(() => undefined);
          if (R !== undefined) {
            v = mergeValue(k, L, R, helpers);
            if (v !== L) writeLocal(k, v);
          }
        }
        const done = await upload(k, v, opt).catch(() => false);
        if (!done) dirty.add(k);
      }
    })
    .catch(() => {})
    .finally(() => {
      busy--;
      refreshStatus();
      if (dirty.size) schedule();
    });
  return queue;
}

// ---- はじめる・コードを入れる・作り直す ----
function loadBase() {
  try {
    const o = JSON.parse(rawGet(baseKey()) || "null");
    base = (o && o.h) || {};
    ver = (o && o.ver) || 0;
  } catch {
    base = {};
    ver = 0;
  }
}
function markAllLocal() {
  for (let i = 0; i < ls().length; i++) {
    const k = ls().key(i);
    if (!isSyncedKey(k)) continue;
    const r = remote.get(k);
    const hL = hashOf(rawGet(k));
    if (!r || (r.h !== hL && hL !== base[k])) dirty.add(k);
  }
}
async function useCode(c) {
  code = c;
  id = await idOf(c);
  remote = new Map();
  stale = new Set();
  loadBase();
  setCloud({ code: c });
}
let started = false;
export async function startSync() {
  if (started) return;
  started = true;
  try {
    await startSyncInner();
  } finally {
    setCloud({ checked: true }); // 起動時の確かめが終わった（上の帯「まだバックアップしていません」はこれを待つ）
  }
}
async function startSyncInner() {
  // サーバーが使えるか（置き場がない・手元の開発なら何もしない＝今までどおり）
  let ok = false;
  try {
    await api({ op: "ping" });
    ok = true;
  } catch (e) {
    ok = false;
  }
  const saved = normCode(rawGet(CODE_KEY));
  if (!ok && !saved) return; // 一度も使っていない端末で、置き場がない
  patchStorage();
  const [cpu, deck] = await Promise.all([import("../cpu.js").catch(() => null), import("../cpuDeck.js").catch(() => null)]);
  helpers = { mergeTaught: cpu && cpu.mergeTaught, mergeDeckInfo: deck && deck.mergeDeckInfo };
  let c = saved;
  if (!c) {
    c = makeCode((b) => crypto.getRandomValues(b));
    rawSet.call(ls(), CODE_KEY, c);
  }
  await useCode(c);
  setCloud({ enabled: true });
  mounted = true;
  await poll();
  markAllLocal();
  flush({ now: true });
  clearInterval(pollTimer);
  pollTimer = setInterval(() => document.visibilityState !== "hidden" && wake(true), POLL);
}

// 別の端末のコードを入れる：そのコードのデータと、この端末のデータをまとめる。戻り値 { ok, error }
export async function enterCode(input) {
  const c = normCode(input);
  if (!c) return { ok: false, error: "format" };
  if (c === code) return { ok: false, error: "same" };
  const nid = await idOf(c);
  let r;
  try {
    r = await api({ op: "list", id: nid, since: 0 });
  } catch (e) {
    return { ok: false, error: e.net ? "net" : "server" };
  }
  if (!r.ver) return { ok: false, error: "notfound" };
  await queue.catch(() => {});
  await noteMove(code, false);
  rawSet.call(ls(), CODE_KEY, c);
  tellMove();
  await useCode(c);
  base = {}; // この端末では、はじめてのコード：全部まとめる
  ver = 0;
  const was = mounted;
  mounted = false;
  for (const [k, m] of Object.entries(r.items || {})) await onRemote(k, m).catch(() => {});
  ver = r.ver;
  saveBase();
  mounted = was;
  markAllLocal();
  setCloud({ epoch: getCloud().epoch + 1, remoteNew: 0 });
  stale.clear();
  flush({ now: true });
  return { ok: true };
}
// 新しいコードにする（前のコードには、これからの変更が届かなくなる）
export async function renewCode() {
  await queue.catch(() => {});
  const c = makeCode((b) => crypto.getRandomValues(b));
  await noteMove(code, true);
  rawSet.call(ls(), CODE_KEY, c);
  tellMove();
  await useCode(c);
  base = {};
  ver = 0;
  markAllLocal();
  flush({ now: true });
}
export function reflect() {
  stale.clear();
  setCloud({ remoteNew: 0, epoch: getCloud().epoch + 1 });
}
export const syncNow = () => flush({ now: true });

if (typeof window !== "undefined" && new URLSearchParams(location.search).has("synctest")) {
  // テストだけ：すぐ送る・すぐ見に行く
  window.__dmlogSync = { flush: () => flush({ now: true }), poll: () => poll(), code: () => code, state: () => ({ ver, base, dirty: [...dirty] }) };
}
