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

export const vsJoin = (room) => route({ op: "join", room, pid: playerId() });
// 担当 hunt4：メッセージは部屋ごとに順番に送り、通信が一時的に切れても少し待って送り直す（mid で二重に届いても1回だけ処理する）
const sendQ = new Map();
export const vsSendMsg = (room, seat, msg, onRetry) => {
  const m = { ...(msg || {}), mid: (msg && msg.mid) || Math.random().toString(36).slice(2, 9) + Date.now().toString(36) };
  const run = async () => {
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
export const vsLook = (room, wid, key) => call({ op: "look", room, wid, key });
export const vsWatchLeave = (room, wid, key) => call({ op: "wleave", room, wid, key });
export const vsRestart = (room, seat, o = {}) => route({ op: "restart", room, seat, ...o }); // 担当 cpureset：o＝{ first, redo }（CPUの部屋だけ）
// f：{ bz：自分がいま効果などを処理している（選んでいる）, w：相手の処理を待っている }。w の返事の live＝相手がいま処理している（担当 orderwait 12-25）
export async function vsPoll(room, seat, since, f = {}) {
  if (isLocal(room)) {
    const r = lroom(room);
    const items = r.log.slice(since).map((m, j) => ({ ...clone(m), i: since + j }));
    const opp = r.snap[seat === "p1" ? "p2" : "p1"];
    return { items, next: since + items.length, opp: opp ? clone(opp) : null };
  }
  const r = await fetch(`/api/room?room=${room}&seat=${seat}&since=${since}${f.bz ? "&bz=1" : ""}${f.w ? "&w=1" : ""}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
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
