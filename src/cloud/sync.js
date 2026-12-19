// クラウド保存（Googleログイン + Firestore）。設定（config.js）があるときだけ読み込まれる。
// しくみ：
//  ・アプリは今までどおり localStorage で動く。ここは localStorage とクラウド（users/{uid}/data/{キー}）をそろえるだけ
//  ・この端末で保存したら（localStorage.setItem をのぞく）、2.5秒まとめてからクラウドへ。画面を閉じる・裏に回す時はすぐ
//  ・クラウドの変更は onSnapshot で受け取る。「前にそろえた時の値（base）」とくらべて、
//      この端末が変わっていなければクラウドの値にする／クラウドが変わっていなければこの端末の値を送る／両方変わったらまとめる（syncCore.js）
//  ・はじめてログインした端末は base がないので、この端末のデータとクラウドのデータを「まとめる」（書き出しの「まとめる」と同じ。消さない）
//  ・大きい値は 25万字ずつ users/{uid}/parts に分けて置く
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, connectAuthEmulator, signInWithCredential } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc, onSnapshot, writeBatch, getDoc, runTransaction } from "firebase/firestore";
import { firebaseConfig, useEmulator } from "./config.js";
import { isSyncedKey, decide, mergeValue, hashOf, splitValue, docIdOf } from "./syncCore.js";
import { setCloud, getCloud, cloudActions } from "./state.js";

const DEBOUNCE = 2500;
const FIRST_WAIT = 8000; // 最初の読み込みをこれ以上待たない（オフラインなど）。そのあとは届いたときにそろえる

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
if (useEmulator) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

// この画面（タブ）の見分け。自分が送った変更の印
const DEV = Math.random().toString(36).slice(2, 10);
const ls = () => window.localStorage;

// ---- いまのログインのぶんの状態 ----
let uid = null;
let base = {}; // キー → 前にそろえた時の hashOf
let remote = new Map(); // キー → { h, n, del }
let dirty = new Set();
let stale = new Set(); // クラウドから書きかえたが、画面（React）にまだ反映していないキー
let timer = null;
let applying = false; // クラウドの値を localStorage に書いている間（自分の変更として数えない）
let unsub = null;
let queue = Promise.resolve();
let pendingWrites = 0;
let mounted = false; // アプリの画面を出した後か
let helpers = {};

const baseKey = () => `dmlog_cloud_base:${uid}`;
let baseTimer = null;
const saveBase = () => {
  clearTimeout(baseTimer);
  baseTimer = setTimeout(() => {
    try {
      Storage.prototype.setItem.call(ls(), baseKey(), JSON.stringify(base));
    } catch {
      /* 入らなくても次に開いた時にまとめ直すだけ */
    }
  }, 300);
};
const setBase = (k, h) => {
  if (base[k] === h) return;
  base[k] = h;
  saveBase();
};

const refreshStatus = (extra = {}) => {
  const off = (typeof navigator !== "undefined" && navigator.onLine === false) || (uid && !online && getCloud().phase === "ready");
  setCloud({ status: off ? "offline" : dirty.size || pendingWrites ? "saving" : "saved", ...extra });
};

// ---- この端末の保存をのぞく ----
let patched = false;
function patchStorage() {
  if (patched) return;
  patched = true;
  const P = Storage.prototype;
  const set0 = P.setItem;
  const rm0 = P.removeItem;
  P.setItem = function (k, v) {
    set0.call(this, k, v);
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
  const now = () => flush();
  window.addEventListener("pagehide", now);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  window.addEventListener("online", () => {
    refreshStatus();
    flush();
  });
  window.addEventListener("offline", () => refreshStatus());
}
function onLocal(k) {
  if (!uid || applying || !isSyncedKey(k)) return;
  dirty.add(k);
  refreshStatus();
  clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE);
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
  // 同じ画面の中のほかの部分（CPUの画面など）にも知らせる
  try {
    window.dispatchEvent(new CustomEvent("dmlog-cloud-pulled", { detail: { key: k } }));
  } catch {
    /* 何もしない */
  }
}

// ---- クラウドへ送る ----
// 送る時は「クラウドの値が、前にそろえた時（base）のままなら書く」（トランザクション）。
// ちがっていたら（ほかの端末が先に書いた）、クラウドの値とまとめてから書き直す。オフラインの時は送らず、つながってから
class Conflict extends Error {
  constructor(d) {
    super("conflict");
    this.d = d;
  }
}
async function uploadTx(k, v) {
  const id = docIdOf(k);
  const ref = doc(db, "users", uid, "data", id);
  const h = hashOf(v);
  const expect = base[k];
  let n = 0;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : null;
    const curH = cur ? (cur.del ? "" : cur.h) : undefined;
    if (cur && curH !== h && curH !== expect) throw new Conflict(cur);
    const meta = { k, h, at: Date.now(), dev: DEV };
    if (v == null) tx.set(ref, { ...meta, del: true, n: 0, v: null });
    else {
      const parts = splitValue(v);
      if (parts.length === 1) tx.set(ref, { ...meta, n: 0, v });
      else {
        n = parts.length;
        parts.forEach((p, i) => tx.set(doc(db, "users", uid, "parts", `${id}~${i}`), { k, i, h, v: p }));
        tx.set(ref, { ...meta, n, v: null });
      }
    }
    // 前より分けた数が減ったら、余った分を消す
    for (let i = n; i < ((cur && cur.n) || 0); i++) tx.delete(doc(db, "users", uid, "parts", `${id}~${i}`));
  });
  remote.set(k, { h, n, del: v == null });
  setBase(k, h);
}
async function upload(k, v) {
  const myUid = uid;
  pendingWrites++;
  refreshStatus();
  try {
    for (let tries = 0; tries < 4; tries++) {
      try {
        await uploadTx(k, v);
        if (uid === myUid) setCloud({ lastSyncAt: Date.now(), error: "" });
        return;
      } catch (e) {
        if (!(e instanceof Conflict) || uid !== myUid) throw e;
        // ほかの端末が先に書いた：その値とまとめる
        dataCache.set(k, e.d);
        const r = { h: e.d.del ? "" : e.d.h, n: e.d.n || 0, del: !!e.d.del };
        remote.set(k, r);
        const R = await readRemote(k, r);
        if (R === undefined) continue;
        const L = ls().getItem(k);
        v = mergeValue(k, L, R, helpers);
        if (v !== L) {
          writeLocal(k, v);
          if (mounted) {
            stale.add(k);
            setCloud({ remoteNew: getCloud().remoteNew + 1 });
          }
        }
        setBase(k, r.h);
        if (hashOf(v) === r.h) return;
      }
    }
    throw new Error("retry");
  } catch (e) {
    if (uid !== myUid) return;
    dirty.add(k); // あとでもう一度（つながった時・次の変更の時・しばらくして）
    const code = (e && e.code) || "";
    if (code && !/unavailable|failed-precondition|aborted|deadline/.test(code)) setCloud({ error: code });
    clearTimeout(retryTimer);
    retryTimer = setTimeout(flush, 15000);
  } finally {
    pendingWrites--;
    refreshStatus();
  }
}
let retryTimer = null;
let online = false; // サーバーとつながっている（最後の知らせがサーバーから来た）

export function flush() {
  clearTimeout(timer);
  if (!uid || !dirty.size) return queue;
  if (!online || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    refreshStatus();
    return queue; // つながってから送る（オフラインの間に書くと、ほかの端末の変更を上書きしてしまうため）
  }
  const keys = [...dirty];
  dirty.clear();
  queue = queue.then(async () => {
    for (const k of keys) {
      let L;
      try {
        L = ls().getItem(k);
      } catch {
        continue;
      }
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
        const R = await readRemote(k, r);
        if (R !== undefined) {
          v = mergeValue(k, L, R, helpers);
          if (v !== L) writeLocal(k, v);
        }
      }
      await upload(k, v);
    }
  });
  refreshStatus();
  return queue;
}

// ---- クラウドから受け取る ----
const dataCache = new Map(); // キー → 文書の中身（分けていない値はここにある）
async function readRemote(k, r) {
  const d = dataCache.get(k);
  if (!d || d.del) return null;
  if (!d.n) return d.v ?? null;
  const id = docIdOf(k);
  const parts = [];
  for (let i = 0; i < d.n; i++) {
    const s = await getDoc(doc(db, "users", uid, "parts", `${id}~${i}`)).catch(() => null);
    const p = s && s.exists() ? s.data() : null;
    if (!p || p.h !== d.h) return undefined; // まだそろっていない（次の知らせで読み直す）
    parts.push(p.v);
  }
  const v = parts.join("");
  return hashOf(v) === d.h ? v : undefined;
}

async function onRemote(k, d) {
  if (!isSyncedKey(k)) return;
  dataCache.set(k, d);
  const r = { h: d.del ? "" : d.h, n: d.n || 0, del: !!d.del };
  remote.set(k, r);
  let L;
  try {
    L = ls().getItem(k);
  } catch {
    return;
  }
  const hL = hashOf(L);
  if (r.h === hL) {
    setBase(k, hL);
    stale.delete(k);
    return;
  }
  if (r.h === base[k]) return; // クラウドは前のまま（この端末の変更はあとで送る）
  if (d.del && base[k] === undefined) {
    // はじめての端末：クラウドで消したものでも、この端末のデータは消さずに送る
    if (L != null) dirty.add(k);
    return;
  }
  const R = await readRemote(k, r);
  if (R === undefined) return;
  const res = decide(k, L, R, base[k], helpers);
  if (res.act === "pull") {
    writeLocal(k, res.value);
    setBase(k, r.h);
    if (mounted) {
      stale.add(k);
      setCloud({ remoteNew: getCloud().remoteNew + 1, lastSyncAt: Date.now() });
    } else setCloud({ lastSyncAt: Date.now() });
  } else if (res.act === "push") {
    dirty.add(k);
  } else if (res.act === "merge") {
    if (res.value !== L) {
      writeLocal(k, res.value);
      if (mounted) {
        stale.add(k);
        setCloud({ remoteNew: getCloud().remoteNew + 1 });
      }
    }
    setBase(k, r.h); // 次の flush で、まとめた値を送る
    if (hashOf(res.value) !== r.h) dirty.add(k);
    else setBase(k, r.h);
  } else setBase(k, hL);
}

function listen() {
  return new Promise((resolve) => {
    let first = true;
    const done = () => {
      if (!first) return;
      first = false;
      resolve();
    };
    setTimeout(done, FIRST_WAIT);
    unsub = onSnapshot(
      collection(db, "users", uid, "data"),
      { includeMetadataChanges: true },
      (snap) => {
        const changes = snap.docChanges();
        changes.forEach((c) => {
          const d = c.doc.data();
          const k = d.k;
          if (!k) return;
          const dd = c.type === "removed" ? { k, h: "", del: true, n: 0 } : d;
          queue = queue.then(() => onRemote(k, dd)).catch(() => {});
        });
        const fromServer = !snap.metadata.fromCache;
        online = fromServer;
        queue.then(() => {
          if (dirty.size) {
            clearTimeout(timer);
            timer = setTimeout(flush, first ? 0 : DEBOUNCE);
          }
          refreshStatus(fromServer ? { lastSyncAt: getCloud().lastSyncAt || Date.now() } : {});
          if (fromServer || (typeof navigator !== "undefined" && navigator.onLine === false)) done();
        });
      },
      (e) => {
        setCloud({ error: String((e && e.code) || e) });
        done();
      }
    );
  });
}

// ---- ログインしたら：クラウドとそろえてから画面を出す ----
async function startSync(user) {
  uid = user.uid;
  remote = new Map();
  dataCache.clear();
  dirty = new Set();
  stale = new Set();
  mounted = false;
  online = false;
  try {
    base = JSON.parse(ls().getItem(baseKey()) || "null") || {};
  } catch {
    base = {};
  }
  setCloud({ phase: "loading", remoteNew: 0, error: "" });
  patchStorage();
  // まとめる時に使う関数（大きいファイルなので、ここで読む）
  const [cpu, deck] = await Promise.all([import("../cpu.js").catch(() => null), import("../cpuDeck.js").catch(() => null)]);
  helpers = { mergeTaught: cpu && cpu.mergeTaught, mergeDeckInfo: deck && deck.mergeDeckInfo };
  await listen();
  await queue;
  // クラウドにまだないキー・この端末で変えたキーを送る
  for (let i = 0; i < ls().length; i++) {
    const k = ls().key(i);
    if (!isSyncedKey(k)) continue;
    const r = remote.get(k);
    const hL = hashOf(ls().getItem(k));
    if (!r || (r.h !== hL && hL !== base[k])) dirty.add(k);
  }
  flush();
  mounted = true;
  setCloud({ phase: "ready" });
  refreshStatus();
}

function stopSync() {
  if (unsub) unsub();
  unsub = null;
  clearTimeout(timer);
  clearTimeout(retryTimer);
  uid = null;
  mounted = false;
  online = false;
}

// ---- ログイン・ログアウト ----
export async function signIn() {
  setCloud({ error: "" });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e && e.code) || "";
    if (/popup-closed-by-user|cancelled-popup-request/.test(code)) return;
    if (/popup-blocked|operation-not-supported|web-storage-unsupported|internal-error/.test(code)) {
      await signInWithRedirect(auth, provider);
      return;
    }
    setCloud({ error: code || String(e) });
  }
}
export async function logout() {
  await flush();
  await queue.catch(() => {});
  stopSync();
  await signOut(auth);
}
export function reflect() {
  stale.clear();
  setCloud({ remoteNew: 0 });
}

let started = false;
export function startCloud() {
  if (started) return;
  started = true;
  cloudActions.logout = logout;
  cloudActions.signIn = signIn;
  cloudActions.syncNow = flush;
  getRedirectResult(auth).catch((e) => setCloud({ error: String((e && e.code) || e) }));
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      stopSync();
      setCloud({ ready: true, user: null, phase: "idle" });
      return;
    }
    if (uid === user.uid) return;
    stopSync();
    setCloud({ ready: true, user: { uid: user.uid, email: user.email || "", name: user.displayName || "", photo: user.photoURL || "" } });
    await startSync(user);
  });
  if (useEmulator) {
    // テストだけ：エミュレーターの仮の Google アカウントでログインする・ほかの人の場所を読む
    window.__dmlogCloudTest = {
      signInAs: (sub, email) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true, name: email.split("@")[0] }))),
      read: (path) => getDoc(doc(db, path)).then((s) => (s.exists() ? s.data() : null)),
      write: (path, v) => {
        const b = writeBatch(db);
        b.set(doc(db, path), v);
        return b.commit();
      },
      flush: () => flush(),
      uid: () => uid,
    };
  }
}
