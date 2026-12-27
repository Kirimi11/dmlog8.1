// フレンド（12-27）の端末の側：サーバー（api/friend.js）とのやりとりと、今の様子の入れ物。画面は FriendScreen.jsx・FriendHost.jsx・FriendAsk.jsx
// 本人の印（key）は、引き継ぎコードから作る（SHA-256）。だから引き継ぎコードを入れた別の端末でも、同じフレンドコード・フレンド・届いた申請が続く。
//   印は画面・記録・書き出しに出さない。フレンドコードから印は作れない
import { useEffect, useState } from "react";
import { normCode } from "../cloud/syncCore.js";
import { keyOf, loadMoves, saveMoves } from "./move.js";

const CODE = "dmlog_sync_code", ROOM = "dmlog_fr_room", HAD = "dmlog_fr_had"; // HAD：この引き継ぎコードでフレンドを使っていた印
const FAST = 20000, SLOW = 60000, STILL = 180000; // 見に行く間隔：ふだん20秒。3分さわっていない・フレンドがいない・人と対戦中は60秒（無料の枠のため）
let st = {
  on: false, // 使える端末（デッキ機能を開いている）
  me: null, // { code, n, hide }。null はまだフレンドコードがない・読み込み前
  ready: false, // 一度サーバーに聞いた
  friends: [], req: [], out: [], inv: [], ok: [],
  wait: null, // 自分が送った招待 { id, n, iid, until }
  choose: null, // 引き継ぎで、フレンドコードが2つになった { from, key }
  ask: {}, // 対戦の部屋ごとの申請の様子：部屋 → sent・got・friend
  lost: false, // 引き継ぎコードが別の端末で作り直されて、この端末からは使えなくなった
  net: false,
  play: 0, // 0 していない・1 CPUや一人回し・2 人と対戦
};
const subs = new Set();
export const frState = () => st;
const set = (p) => { st = { ...st, ...p }; [...subs].forEach((f) => f(st)); }; // 写しを回す：受けた側が付け直しても終わる
export function useFriend() {
  const [s, f] = useState(st);
  useEffect(() => { subs.add(f); f(st); return () => subs.delete(f); }, []);
  return s;
}
export const FR_ERR = {
  no_store: "いまはフレンドの機能を使えません。少し待ってからもう一度開いてください",
  net: "通信できませんでした。電波を確かめて、もう一度押してください",
  limit: "続けて押しすぎました。10分ほど待ってからもう一度押してください",
  format: "フレンドコードは10文字です（例：ABCDE-FGH23）",
  notfound: "そのフレンドコードは見つかりませんでした。相手の画面のコードを確かめてください",
  self: "これは自分のフレンドコードです。相手のコードを入れてください",
  name: "先に、相手に見せる名前を決めてください",
  full: "フレンドは50人までです。だれかを外してから、もう一度押してください",
  full_opp: "相手のフレンドがいっぱいで、登録できませんでした",
  out_full: "返事を待っている申請が多すぎます。いらない申請を取り消してください",
  gone: "もう終わっています（取り消された・別の端末で答えた・時間が過ぎた）",
  busy: "いま対戦中です。終わってからもう一度誘ってください",
  nofriend: "フレンドではなくなっているため、招待できませんでした",
  alone: "相手がまだ部屋にいません",
  seat: "部屋に入り直してから、もう一度押してください",
  sync: "まだ準備ができていません。通信できる所でアプリを開き直してください",
};
export const errText = (e) => FR_ERR[e && e.code] || "うまくいきませんでした。少し待ってからもう一度押してください";

const get = (k) => { try { return window.localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { v == null ? window.localStorage.removeItem(k) : window.localStorage.setItem(k, v); } catch { /* 覚えられなくても続ける */ } };
const nowCode = () => normCode(get(CODE));
async function api(op, x = {}, key) {
  const k = key || (await keyOf(nowCode()));
  if (!k) throw Object.assign(new Error("sync"), { code: "sync" });
  let r, j;
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000); // 通信が返ってこない時に、見に行くのが止まったままにならないように
  try { r = await fetch("/api/friend", { signal: stop.signal, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, key: k, ...x }) }); } catch { throw Object.assign(new Error("net"), { code: "net" }); } finally { clearTimeout(late); }
  try { j = await r.json(); } catch { j = null; }
  if (!r.ok || !j) throw Object.assign(new Error((j && j.error) || "server"), { code: (j && j.error) || "server" });
  if (st.net) set({ net: false });
  return j;
}

// 引き継ぎコードが変わっていたら、前の印のフレンド情報を新しい印につなぐ。両方にあれば choose を出して、選んでもらう
let moving = null;
const move = (use) => (moving = (moving || Promise.resolve()).catch(() => {}).then(async () => {
  if (st.choose && !use) return;
  const key = await keyOf(nowCode());
  for (let u = use, m; key && (m = loadMoves()[0]); u = null) {
    if (m.from !== key) {
      const r = await api("link", { from: m.from, drop: !!m.drop, ...(u ? { use: u } : {}) });
      if (r.choose) return set({ choose: r.choose });
    }
    saveMoves(loadMoves().filter((x) => x.from !== m.from));
  }
  if (st.choose) set({ choose: null });
}));
export const frChoose = async (use) => { await move(use); await frList(); };

const kept = (l, d) => (Array.isArray(l) ? l : d);
const take = (r) => {
  if (r.none) return set({ ready: true, me: null, friends: [], req: [], out: [], inv: [] });
  const at = Date.now();
  set({
    ready: true, ...(r.me ? { me: r.me } : {}), friends: kept(r.friends, st.friends), out: kept(r.out, st.out), req: kept(r.req, st.req),
    ...(r.inv ? { inv: r.inv.map((x) => ({ ...x, until: at + x.left * 1000 })) } : {}),
    ...(r.ok ? { ok: [...st.ok, ...r.ok.filter((x) => !st.ok.some((y) => y.id === x.id) && !seen.has(x.id))] } : {}),
  });
};
export async function frList() { await move(); take(await api("list")); }
// フレンドの画面を開いた時：まだフレンドコードがなければ、ここで出す
export async function frOpen(fresh) {
  await move();
  if (st.choose) return;
  const key = await keyOf(nowCode()), r = await api("me");
  // この引き継ぎコードで前に使っていたのに、なくなっている：別の端末で引き継ぎコードを作り直した。黙って新しいコードを出さない
  if (r.none && !fresh && key && get(HAD) === key.slice(0, 8)) return set({ ready: true, me: null, lost: true });
  take(r.none ? await api("me", { make: true }) : r);
  set({ lost: false });
  put(HAD, key.slice(0, 8));
  take(await api("list"));
  if (r.none) next(FAST);
}

// ---- 見に行く（アプリを開いて見ている間だけ） ----
const seen = new Set(); // 出し終わった「フレンドになりました」
let timer = null, touch = 0, quick = 0, play = 0, endVs = false, last = 0, fails = 0, running = false, lit = null; // lit：オンラインの印を付けた時 { at, k }。70秒残るので、毎回は付け直さない（無料の枠のため）
const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const slow = () => Date.now() > quick && (play === 2 || !st.friends.length || Date.now() - touch > STILL);
const next = (ms) => { clearTimeout(timer); if (st.on) timer = setTimeout(tick, ms); };
async function tick() {
  if (!st.on || running) return;
  if (!visible()) return; // 見えるようになったら、また始める
  running = true;
  try {
    if (!st.ready) { // はじめの1回：フレンドコードを持っているか。持っていなければ、もう聞かない
      await move();
      take(await api("me"));
      if (st.me) take(await api("list"));
    }
    if (st.me && !st.choose) {
      const s = slow(), done = [...seen], had = st.ok.length, k = `${play === 2 ? 2 : 1}${s}${st.me.hide}`, on = s || endVs || !lit || lit.k !== k || Date.now() - lit.at > 35000;
      take(await api("tick", { st: play === 2 ? 2 : 1, slow: s, ...(on ? {} : { on: 0 }), ...(endVs ? { end: 1 } : {}), ...(done.length ? { seen: done } : {}) }));
      if (on) lit = { at: Date.now(), k };
      done.forEach((x) => seen.delete(x)); endVs = false;
      if (st.ok.length > had) { quick = 0; take(await api("list")); } // フレンドになった：一覧も新しくする
    }
    fails = 0;
  } catch (e) { if (++fails > 2) set({ net: true }); if (e.code === "no_store") fails = 9; }
  running = false; last = Date.now();
  if (st.me || !st.ready) next(fails ? Math.min(300000, FAST * 2 ** fails) : slow() ? SLOW : FAST);
}
export function frStart() {
  if (st.on || typeof window === "undefined") return;
  set({ on: true });
  touch = Date.now();
  const t = () => { const was = Date.now() - touch > STILL; touch = Date.now(); if (was && Date.now() - last > FAST) next(0); };
  window.addEventListener("pointerdown", t, { passive: true });
  document.addEventListener("visibilitychange", () => visible() && next(Date.now() - last > 5000 ? 0 : FAST));
  next(1500);
}
// 引き継ぎコードが変わった（src/cloud/sync.js から）
if (typeof window !== "undefined") window.addEventListener("dmlog-friend-move", () => { if (!st.on) return; set({ ready: false, choose: null, lost: false }); next(500); });
// 対戦の画面から：0 していない・1 CPUや一人回し・2 人と対戦
export const frPlay = (v) => { if (v === play) return; if (play === 2 && v !== 2) endVs = true; play = v; set({ play: v }); if (st.me && (v === 2 || endVs)) next(300); };
export const frOkSeen = (id) => { seen.add(id); set({ ok: st.ok.filter((x) => x.id !== id) }); };

// ---- 申請・一覧 ----
const again = () => frList().catch(() => {});
export const frAdd = async (code) => { const r = await api("add", { code }); await again(); quick = Date.now() + STILL; next(FAST); return r; };
export const frUndo = async (k) => { await api("undo", { k }); await again(); };
export const frAns = async (id, ok, name) => {
  const drop = () => set({ req: st.req.filter((x) => x.id !== id) });
  try { const r = await api("ans", { id, ok, name }); drop(); await again(); return r; } catch (e) { if (e.code === "gone") { drop(); await again(); } throw e; }
};
export const frDel = async (id) => { await api("del", { id }); await again(); };
export const frName = async (name) => { if (!st.me) await frOpen(); const r = await api("name", { name }); set({ me: { ...(st.me || {}), n: r.n } }); return r; };
export const frHide = async (on) => { await api("hide", { on }); set({ me: { ...st.me, hide: on } }); };
export const frCode = async () => { const r = await api("code"); set({ me: { ...st.me, code: r.code } }); };
export const showFr = (c) => (c ? `${c.slice(0, 5)}-${c.slice(5)}` : "");

// ---- 対戦している相手への申請（席の持ち主だけ。相手の情報は、承認されるまで届かない） ----
const askSet = (room, v) => set({ ask: { ...st.ask, [room]: v } });
export async function frRoomAsk(room, seat, pid) {
  const r = await api("rask", { room, seat, pid });
  askSet(room, r.friend ? "friend" : "sent");
  quick = Date.now() + STILL; next(FAST);
  if (r.friend) await again();
  else setTimeout(() => (st.ask[room] || "") === "sent" && frRoomCheck(room, seat, pid), 6000); // もうフレンドだった時は、相手の画面が受け取った後に分かる
  return r;
}
export async function frRoomGet(room, seat, pid) {
  const r = await api("rget", { room, seat, pid });
  if (r.friend) askSet(room, "friend");
  if (!r.req) return r;
  askSet(room, "got:" + r.req.id);
  set({ req: [r.req, ...st.req.filter((x) => x.id !== r.req.id)] });
  if (!st.me) { take(await api("me")); next(FAST); }
  return r;
}
// 申請した後に、だれかとフレンドになった知らせが来た時：この部屋の相手かどうかを確かめる
export const frRoomCheck = (room, seat, pid) => api("rask", { room, seat, pid }).then((r) => { if (r.friend) { askSet(room, "friend"); again(); } }).catch(() => {});
export const frRoomDone = (room, v) => askSet(room, v);

// ---- 招待 ----
let wt = null;
const enter = (pass, n) => { put(ROOM, JSON.stringify({ pass, n, at: Date.now() })); set({ wait: null, inv: [] }); clearTimeout(wt); window.dispatchEvent(new CustomEvent("dmlog-friend-go", { detail: { pass, n } })); };
export const isFrPass = (p) => /^fr-[0-9a-f]{32}$/.test(String(p || ""));
export const frRoom = () => { try { const r = JSON.parse(get(ROOM) || "null"); return r && isFrPass(r.pass) && Date.now() - r.at < 12 * 3600e3 ? r : null; } catch { return null; } };
export const frRoomName = (pass) => { const r = frRoom(); return r && r.pass === pass ? r.n : ""; };
export const frRoomClear = () => put(ROOM, null);
export const frBack = () => { const r = frRoom(); if (r) enter(r.pass, r.n); };
export async function frInvite(f) {
  if (st.wait) return;
  const r = await api("inv", { id: f.id });
  if (r.st === "ok") return enter(r.pass, f.n);
  const w = { id: f.id, n: f.n, iid: r.iid, until: Date.now() + r.left * 1000 };
  set({ wait: w });
  const look = async () => {
    if (!st.wait || st.wait.iid !== w.iid) return;
    let s = null;
    try { s = visible() ? await api("iwait", { iid: w.iid }) : null; } catch (e) { s = e.code === "gone" ? { st: "end" } : null; }
    if (!st.wait || st.wait.iid !== w.iid) return;
    if (s && s.st === "ok") return enter(s.pass, w.n);
    if ((s && s.st !== "wait") || (!s && Date.now() > w.until + 5000)) return set({ wait: { ...w, end: (s && s.st) || "end" } });
    wt = setTimeout(look, 3000);
  };
  wt = setTimeout(look, 2000);
}
export function frInviteStop() {
  const w = st.wait;
  clearTimeout(wt);
  set({ wait: null });
  if (w && !w.end) api("istop", { iid: w.iid }).catch(() => {});
}
export async function frInvAns(x, a) {
  try {
    const r = await api("ians", { iid: x.iid, a });
    set({ inv: st.inv.filter((y) => y.iid !== x.iid) });
    if (a === "ok") { if (st.wait) frInviteStop(); enter(r.pass, x.n); }
  } catch (e) {
    if (e.code !== "net") set({ inv: st.inv.filter((y) => y.iid !== x.iid) });
    throw e;
  }
}
