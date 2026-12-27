// CPUの学習のバックアップと復元（2026-12-27 ユーザー「間違えて消しちゃってもいいようにバックアップ取っといて復元できるように」）。
// ・しまう物の一覧は learnKeys.js の1か所だけ。reset：リセットが消す物だけ・hand：学習を全部・before：復元で入れかわる物（復元の前の状態）
// ・場所は IndexedDB（localStorage は5MBまでで、記録と取り合いになるため）。この端末だけ（書き出し・引き継ぎコードには入れない）
// ・新しい順に、自動（reset・before）5つ・手で取った物5つ。いっぱいなら古い物から消してもう一度。それでも入らなければ失敗を返し、リセット・復元はしない
// ・復元は、先に今の状態をしまう。書けなければ元のまま。強化学習のモデルには ep（戻した時刻）を付けて、ほかの端末の前のリセットに負けないようにする（まとめ方：importMerge.js）。
//   ほかの教えは、ほかの端末と両方で変わった時は今までどおり「どちらも残す」。考え方・呼び名は新しいほうが勝つので、戻して変わった分だけ時刻を今にする
import { LEARN, LEARN_KEYS, RESET_KEYS, learnSum } from "./learnKeys.js";
import { RL_KEY, loadShipped, resetRL } from "./cpuRL.js";
import { killBg } from "./cpuLearnBg.js";

export const KEEP_AUTO = 5, KEEP_HAND = 5;
const DB = "dmlog-learn-backup", ST = "kv", IDX = "index";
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
      tx.onerror = tx.onabort = () => ng(tx.error || new Error("保存できません"));
    });
  } finally { db.close(); }
};
let chain = Promise.resolve();
const later = (f) => { const p = chain.then(f); chain = p.catch(() => {}); return p; }; // 書く順番を守る

const jp = (s) => { try { return JSON.parse(s); } catch { return null; } };
const get = (k) => localStorage.getItem(k);
const readNow = (keys) => Object.fromEntries(keys.map((k) => [k, get(k)]));
const auto = (x) => x.why !== "hand";
const readIdx = async () => { const v = await run("readonly", (s) => s.get(IDX)); return (Array.isArray(v) ? v : []).sort((a, b) => b.at - a.at); };

const same = (a, b) => { const k = Object.keys(b); return !!a && Object.keys(a).length === k.length && k.every((x) => a[x] === b[x]); };
const put = async (why, data, hold = "") => {
  const list = await readIdx(), sum = learnSum(data);
  // 直前の物と同じ中身なら増やさない（何度も押して、古い大事な物を押し出さないように）
  const last = list.find((x) => auto(x) === (why !== "hand"));
  if (last && same(await run("readonly", (s) => s.get("d:" + last.id)), data)) return { ...last, dup: 1 };
  const at = Math.max(Date.now(), list.length ? list[0].at + 1 : 0);
  const meta = { id: `b${at.toString(36)}${Math.random().toString(36).slice(2, 5)}`, at, why, sum, keys: Object.keys(data).length, size: Object.values(data).reduce((a, v) => a + (v || "").length, 0) };
  const n = { true: +auto(meta), false: +!auto(meta) };
  let keep = [meta, ...list].filter((x) => x === meta || x.id === hold || n[auto(x)]++ < (auto(x) ? KEEP_AUTO : KEEP_HAND));
  for (;;) {
    const ids = new Set(keep.map((x) => x.id));
    try {
      await run("readwrite", (s) => { list.forEach((x) => !ids.has(x.id) && s.delete("d:" + x.id)); s.put(data, "d:" + meta.id); return s.put(keep, IDX); });
      break;
    } catch (e) {
      const i = keep.findLastIndex((x) => x !== meta && x.id !== hold); // いっぱい：いちばん古い物を消してもう一度
      if (i < 0) throw e;
      keep = keep.filter((_, j) => j !== i);
    }
  }
  // 本当に入ったか読み直す
  const back = await run("readonly", (s) => s.get("d:" + meta.id));
  if (!back || Object.keys(data).some((k) => back[k] !== data[k])) throw new Error("保存できません");
  return meta;
};

export const listBackups = () => later(readIdx).catch(() => []);
// 手で取る。返り値：入った物、だめなら null
export const takeBackup = (why = "hand", keys = LEARN_KEYS, hold = "") => later(() => put(why, readNow(keys), hold)).catch((e) => (console.error("learn backup", e), null));

const tell = (keys) => new Set(LEARN.filter((x) => x.ev && keys.includes(x.k)).map((x) => x.ev)).forEach((e) => window.dispatchEvent(new Event(e)));

// まだ何も学んでいない最初の状態か（しまう物がないので、バックアップを増やさない）
const blank = (keys) => { const m = jp(get(RL_KEY)); return keys.every((k) => (k === RL_KEY ? m && m.w && !m.games && !m.bc : get(k) == null)); };
// 学習をリセット：先にバックアップ。返り値 { m：最初の状態のモデル, b：消す物がなければ null } か { error: "save"（バックアップが取れない）|"net"（最初の状態を読めない） }。error の時は何も消えていない
export async function resetLearn() {
  const s = await loadShipped();
  if (!s) return { error: "net" };
  killBg();
  const none = blank(RESET_KEYS), b = none ? null : await takeBackup("reset", RESET_KEYS);
  if (!none && !b) return { error: "save" };
  RESET_KEYS.forEach((k) => k !== RL_KEY && localStorage.removeItem(k)); // モデルは消さずに最初の状態で上書き
  const m = resetRL(s);
  tell(RESET_KEYS);
  return { m, b };
}

// 戻す時の中身の直し（ほかの端末とまとめても負けないように）
function fix(k, v, cur, now) {
  if (typeof v !== "string") return v;
  if (k === RL_KEY) {
    const o = jp(v), c = jp(cur);
    return o && o.w ? JSON.stringify({ ...o, ep: Math.max(now, ((c && +c.ep) || 0) + 1) }) : v;
  }
  if (k === "dmlog_cpu_nick" || k === "dmlog_cpu_princ") {
    const o = jp(v), c = jp(cur) || {};
    if (!o) return v;
    let n = 0;
    Object.keys(o).forEach((x) => o[x] && typeof o[x] === "object" && c[x] && JSON.stringify(c[x]) !== JSON.stringify(o[x]) && (n++, (o[x] = { ...o[x], at: now })));
    return n ? JSON.stringify(o) : v;
  }
  return v;
}
// 全部書くか、何も変えないか
function writeAll(data) {
  const ks = Object.keys(data), old = readNow(ks);
  const set = (d) => ks.forEach((k) => d[k] != null && get(k) !== d[k] && localStorage.setItem(k, d[k]));
  const del = (d) => ks.forEach((k) => d[k] == null && get(k) != null && localStorage.removeItem(k));
  try {
    del(data);
    try { set(data); } catch { ks.forEach((k) => get(k) !== data[k] && localStorage.removeItem(k)); set(data); } // いっぱい：入れかえる物を先に消してから
    if (ks.some((k) => get(k) !== (data[k] ?? null))) throw new Error("書けていない");
    return true;
  } catch (e) {
    console.error("learn restore", e);
    ks.forEach((k) => get(k) !== old[k] && localStorage.removeItem(k));
    set(old);
    return false;
  }
}
// 復元。返り値 { ok, b：復元の前のバックアップ } か { error: "gone"|"save"|"write" }
export async function restoreBackup(id) {
  const data = await later(() => run("readonly", (s) => s.get("d:" + id))).catch(() => null);
  if (!data) return { error: "gone" };
  const keys = Object.keys(data);
  killBg();
  const cur = readNow(keys);
  const none = blank(keys), b = none ? null : await takeBackup("before", keys, id);
  if (!none && !b) return { error: "save" };
  const now = Date.now();
  if (!writeAll(Object.fromEntries(keys.map((k) => [k, fix(k, data[k], cur[k], now)])))) return { error: "write" };
  tell(keys);
  await later(async () => { const l = await readIdx(); return run("readwrite", (s) => s.put(l.map((x) => (x.id === id ? { ...x, used: now } : x)), IDX)); }).catch(() => {}); // 戻した印（「元に戻す」の帯を消す）
  return { ok: true, b, keys };
}
