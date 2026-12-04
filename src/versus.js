// 対戦：同じ合言葉を入れた2人を、サーバー（api/room.js）経由でつなぐ
// 合言葉はそのまま送らず、SHA-256 にした値を部屋の番号にする

export async function roomKey(pass) {
  const data = new TextEncoder().encode("dmlog-vs:" + pass.trim());
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function playerId() {
  try {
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

export const vsJoin = (room) => call({ op: "join", room, pid: playerId() });
export const vsSendMsg = (room, seat, msg) => call({ op: "send", room, seat, msg });
export const vsSendSnap = (room, seat, snap) => call({ op: "snap", room, seat, snap });
export const vsRestart = (room, seat) => call({ op: "restart", room, seat });
export async function vsPoll(room, seat, since) {
  const r = await fetch(`/api/room?room=${room}&seat=${seat}&since=${since}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export const VS_ERR = {
  no_store: "対戦用のデータ置き場がまだ設定されていません（Vercel の Storage で Upstash Redis を追加してください）",
  full: "この合言葉の部屋はもう2人そろっています。別の合言葉にしてください",
  busy: "同時に入ろうとした人がいました。もう一度試してください",
};
