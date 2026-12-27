// 対戦：同じ合言葉を入れた2人を、サーバー（api/room.js）経由でつなぐ
// 合言葉はそのまま送らず、SHA-256 にした値を部屋の番号にする

export async function roomKey(pass) {
  // CPU対戦（実験）：「cpu:」で始まる合言葉は、この端末の中だけの部屋（サーバーを使わない）
  if (/^cpu:/.test(pass.trim())) return "cpu-" + pass.trim().slice(4).replace(/[^0-9a-z]/gi, "");
  const data = new TextEncoder().encode("dmlog-vs:" + pass.trim());
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function playerId() {
  try {
    const cp = new URLSearchParams(location.search).get("cpupid");
    if (cp) return cp;
    let id = localStorage.getItem("dmlog_vs_pid");
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("dmlog_vs_pid", id);
    }
    return id;
  } catch {
    return "anon" + Math.random().toString(36).slice(2);
  }
}

async function call(body) {
  const r = await fetch("/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error || `HTTP ${r.status}`);
    e.code = j.error;
    throw e;
  }
  return j;
}

// ---- 端末の中だけの部屋（CPU対戦）：api/room.js と同じ動きを、いちばん上の画面のメモリで行う ----
const isLocal = (room) => typeof room === "string" && room.startsWith("cpu-");
const localRooms = () => {
  let w = window;
  try {
    w = window.top || window;
    void w.document; // 別のサイトの中なら使えない
  } catch {
    w = window;
  }
  return w.__dmlogCpuRooms || (w.__dmlogCpuRooms = new Map());
};
const lroom = (room) => {
  const m = localRooms();
  if (!m.has(room)) m.set(room, { seats: {}, log: [], snap: {} });
  return m.get(room);
};
const clone = (x) => JSON.parse(JSON.stringify(x));
function localCall(body) {
  const r = lroom(body.room);
  const { op, seat } = body;
  if (op === "join") {
    const pid = body.pid;
    let me = r.seats.p1 === pid ? "p1" : r.seats.p2 === pid ? "p2" : null;
    if (!me) {
      if (!r.seats.p1) me = "p1";
      else if (!r.seats.p2) me = "p2";
      else throw Object.assign(new Error("full"), { code: "full" });
      r.seats[me] = pid;
      if (me === "p2") {
        r.seats.first = Math.random() < 0.5 ? "p1" : "p2";
        r.log.push({ t: "start", first: r.seats.first, from: "server", at: Date.now() });
      }
    }
    return { seat: me, first: r.seats.first || null, len: r.log.length };
  }
  if (op === "send") {
    r.log.push(clone({ ...(body.msg || {}), from: seat, at: Date.now() }));
    return { ok: true };
  }
  if (op === "snap") {
    r.snap[seat] = clone(body.snap || {});
    return { ok: true };
  }
  if (op === "restart") {
    const first = body.first === "p1" || body.first === "p2" ? body.first : Math.random() < 0.5 ? "p1" : "p2"; // 担当 cpureset：CPU対戦の始め直しは先攻を決めて渡す
    r.seats.first = first;
    if (body.redo) r.snap = {}; // 始め直す前の盤面を相手に見せない（新しい盤面が届くまで「読み込み中」）
    r.log.push({ t: "start", first, ...(body.redo ? { redo: 1 } : {}), from: seat, at: Date.now() });
    return { first };
  }
  throw new Error("bad");
}
const route = (body) => (isLocal(body.room) ? Promise.resolve().then(() => localCall(body)) : call(body));

const sendQ = new Map(); // 部屋ごとの送る順番
export const vsJoin = (room) => {
  if (isLocal(room)) sendQ.delete(room); // 12-28：CPUどうしは同じ部屋の名前で何試合も続ける。前の試合の送りかけ（もう動かない時計を待っている物）が残ると、次の試合の知らせがずっと出ない
  return route({ op: "join", room, pid: playerId() });
};
// 担当 hunt4：メッセージは部屋ごとに順番に送り、通信が一時的に切れても少し待って送り直す（mid で二重に届いても1回だけ処理する）
// prep：順番が来た時に、送る直前の中身を整える（12-28）
export const vsSendMsg = (room, seat, msg, onRetry, prep) => {
  const m = { ...(msg || {}), mid: (msg && msg.mid) || Math.random().toString(36).slice(2, 9) + Date.now().toString(36) };
  const run = async () => {
    if (prep) await prep(m);
    for (let k = 0; ; k++) {
      try {
        return await route({ op: "send", room, seat, msg: m });
      } catch (e) {
        if (k >= 9 || ["full", "bad", "big", "op"].includes(e.code)) throw e;
        if (k === 0 && onRetry) onRetry();
        await new Promise((ok) => setTimeout(ok, Math.min(8000, 500 * 2 ** k)));
      }
    }
  };
  const p = (sendQ.get(room) || Promise.resolve()).catch(() => {}).then(run);
  sendQ.set(room, p);
  return p;
};
export const vsSendSnap = (room, seat, snap, wv = null) => route({ op: "snap", room, seat, snap, ...(wv ? { wv, pid: playerId() } : {}) }); // wv：観戦用の盤面（2人とも許可した人がいる時だけ）
// 観戦（12-26）。CPUの部屋では使わない
export const vsWatch = (room, name) => call({ op: "watch", room, pid: playerId(), name });
export const vsWatchAns = (room, seat, wid, ok) => call({ op: "wans", room, seat, pid: playerId(), wid, ok: !!ok });
export const vsLook = (room, wid, key, v) => call({ op: "look", room, wid, key, ...(v ? { v } : {}) }); // v：前に見た版。同じなら { same:1 }
export const vsWatchLeave = (room, wid, key) => call({ op: "wleave", room, wid, key });
export const vsRestart = (room, seat, o = {}) => route({ op: "restart", room, seat, ...o }); // 担当 cpureset：o＝{ first, redo }（CPUの部屋だけ）
// f：{ bz：自分がいま効果などを処理している（選んでいる）, w：相手の処理を待っている }。w の返事の live＝相手がいま処理している（担当 orderwait 12-25）
// 12-27：前に受け取った版（m・v）を付けて聞く。変わっていなければ短い返事だけが来るので、覚えてある相手の盤面を返す（受け取る側から見ると、前と同じ形）
const seenV = new Map(); // 部屋と席 → { m, v, opp, next, at, q }　q：まだ見せていない途中の盤面と、最後の返事
export async function vsPoll(room, seat, since, f = {}) {
  if (isLocal(room)) {
    const r = lroom(room);
    const items = r.log.slice(since).map((m, j) => ({ ...clone(m), i: since + j }));
    const opp = r.snap[seat === "p1" ? "p2" : "p1"];
    return { items, next: since + items.length, opp: opp ? clone(opp) : null };
  }
  const id = room + seat, was = seenV.get(id), k = was && was.next === since ? was : null; // 読む所が違えば（続きから再開した時など）全部もらう
  if (k && k.q && k.q.length) { // 途中の盤面を、前に見に行った時の返事と同じ形で1つずつ返す（通信はしない）。more：続きがすぐある
    const x = k.q.shift(); k.opp = x.opp; k.next = x.next;
    return { ...x, ...(k.q.length ? { more: 1 } : {}) };
  }
  const slow = k && Date.now() - k.at > 1100;
  const r = await fetch(`/api/room?room=${room}&seat=${seat}&since=${since}&m=${k ? k.m : ""}&v=${k ? k.v : ""}${f.bz ? "&bz=1" : ""}${f.w ? "&w=1" : ""}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  if (k) k.at = Date.now();
  if (j.same && k) return { items: [], next: since, opp: k.opp, same: 1, ...(j.live ? { live: 1 } : {}) };
  if (!Array.isArray(j.items)) throw new Error("bad");
  if (j.m == null) return j; // 前のサーバー（公開を戻した時）
  const { pv, ...now } = j.opp || {}, opp = j.opp ? now : k ? k.opp : null; // pv：動きはじめに続けて送られた、少し前の盤面（src/vsPace.js）
  const cur = { m: j.m, v: j.v, opp, next: j.next, at: Date.now() }, last = { ...j, opp };
  seenV.clear(); // 覚えておくのは、いまの部屋だけ
  seenV.set(id, cur);
  const mid = slow && k.opp && Array.isArray(pv) ? pv.filter((x) => x && x.g === now.g && x.v > k.opp.v && x.v < now.v) : [];
  if (!mid.length) return last;
  Object.assign(cur, { opp: mid[0], next: since, q: [...mid.slice(1).map((x) => ({ items: [], next: since, opp: x })), last] });
  return { items: [], next: since, opp: mid[0], more: 1 };
}

// 12-27：CPU対戦の部屋だけ。自分の様子（処理中・待っている・動きの印）を置いて、相手の様子を返す
export function vsLocalSee(room, seat, f) {
  if (!isLocal(room)) return null;
  const r = lroom(room), fl = r.fl || (r.fl = {});
  fl[seat] = { ...f, at: Date.now(), n: r.log.length };
  const o = fl[seat === "p1" ? "p2" : "p1"];
  return o ? { ...o, len: r.log.length } : null;
}

export const VS_ERR = {
  no_store: "対戦用のデータ置き場がまだ設定されていません（Vercel の Storage で Upstash Redis を追加してください）",
  full: "この合言葉の部屋はもう2人そろっています。別の合言葉にしてください",
  watch_none: "この合言葉の部屋には、まだ対戦する2人がそろっていません",
  watch_player: "この端末は、いまその部屋で対戦しています。対戦している端末では観戦できません",
  watch_full: "観戦できる人数がいっぱいです（1つの部屋で3人まで）",
  watch_off: "観戦は断られたか、止められました",
  busy: "同時に入ろうとした人がいました。もう一度試してください",
};
