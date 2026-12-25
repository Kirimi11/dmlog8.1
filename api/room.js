// 対戦の部屋（Vercel のサーバー関数）。同じ合言葉を入れた2人を同じ部屋に入れ、メッセージを中継する。
// データ置き場は Upstash Redis（Vercel の Storage から追加すると KV_REST_API_URL / KV_REST_API_TOKEN が入る）。
// 合言葉そのものは送られてこない（ブラウザで SHA-256 にした値が部屋の番号）。部屋は最後の書き込みから12時間で消える。
//   POST { op: "join", room, pid }            → { seat: "p1"|"p2", first, len }
//   POST { op: "send", room, seat, msg }      → { ok }   メッセージ（攻撃・ターン終了など）を積む
//   POST { op: "snap", room, seat, snap }     → { ok }   見えている盤面（最新の1つだけ持つ）
//   POST { op: "restart", room, seat }        → { first }
//   GET  に bz=1 を付ける：この席がいま効果などを処理している印（10秒で消える）／w=1：相手の印があるかを live で返す（待っている間だけ）
//   GET  ?room=&seat=&since=                  → { items: [{ i, ...msg }], next, opp }  since 番目からのメッセージと相手の盤面
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 12 * 3600;

// データ置き場がないとき（手元での開発・テスト）はメモリに置く。Vercel 上では使わない
const mem = globalThis.__dmlogRooms || (globalThis.__dmlogRooms = new Map());
const memEx = new Map(); // 期限（手元だけ）
const memNow = () => (globalThis.__dmlogRoomNow ? globalThis.__dmlogRoomNow() : Date.now());
function memRun([cmd, k, ...a]) {
  const v = mem.get(k);
  switch (cmd) {
    case "RPUSH": {
      const l = v || [];
      l.push(...a);
      mem.set(k, l);
      return l.length;
    }
    case "LRANGE": {
      const l = v || [];
      const s = +a[0];
      const e = +a[1] < 0 ? l.length + +a[1] : +a[1];
      return l.slice(s, e + 1);
    }
    case "LLEN":
      return (v || []).length;
    case "HGETALL":
      return v ? Object.entries(v).flat() : [];
    case "HSETNX": {
      const h = v || {};
      if (h[a[0]] != null) return 0;
      h[a[0]] = a[1];
      mem.set(k, h);
      return 1;
    }
    case "HSET": {
      const h = v || {};
      for (let i = 0; i < a.length; i += 2) h[a[i]] = a[i + 1];
      mem.set(k, h);
      return 1;
    }
    case "SET":
      mem.set(k, a[0]);
      if (a[1] === "EX") memEx.set(k, memNow() + +a[2] * 1000);
      return "OK";
    case "GET":
      return v == null || (memEx.has(k) && memNow() > memEx.get(k)) ? null : v;
    case "EXPIRE":
      return 1;
    default:
      throw new Error("cmd " + cmd);
  }
}

async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) {
      const e = new Error("no_store");
      e.code = 503;
      throw e;
    }
    return cmds.map(memRun);
  }
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error(`store ${r.status}`);
  const j = await r.json();
  return j.map((x) => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}

const keys = (room) => ({ seats: `dmvs:${room}:seats`, log: `dmvs:${room}:log`, snap: (seat) => `dmvs:${room}:snap:${seat}`, bz: (seat) => `dmvs:${room}:bz:${seat}` });
const hash = (arr) => {
  const h = {};
  for (let i = 0; i < (arr || []).length; i += 2) h[arr[i]] = arr[i + 1];
  return h;
};
const okRoom = (r) => typeof r === "string" && /^[0-9a-f]{32,64}$/.test(r);
const okSeat = (s) => s === "p1" || s === "p2";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const q = req.query || Object.fromEntries(new URL(req.url, "http://x").searchParams);
      const { room, seat } = q;
      const since = Math.max(0, parseInt(q.since || "0", 10) || 0);
      if (!okRoom(room) || !okSeat(seat)) return res.status(400).json({ error: "bad" });
      const k = keys(room);
      const other = seat === "p1" ? "p2" : "p1";
      const [items, opp, ...ex] = await redis([
        ["LRANGE", k.log, String(since), "-1"],
        ["GET", k.snap(other)],
        ...(q.w ? [["GET", k.bz(other)]] : []),
        ...(q.bz ? [["SET", k.bz(seat), "1", "EX", "10"]] : []),
      ]);
      return res.status(200).json({ items: (items || []).map((s, j) => ({ ...JSON.parse(s), i: since + j })), next: since + (items || []).length, opp: opp ? JSON.parse(opp) : null, ...(q.w && ex[0] ? { live: 1 } : {}) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { op, room } = body;
    if (!okRoom(room)) return res.status(400).json({ error: "bad" });
    const k = keys(room);
    if (op === "join") {
      const pid = String(body.pid || "").slice(0, 40);
      if (!pid) return res.status(400).json({ error: "bad" });
      const [arr] = await redis([["HGETALL", k.seats]]);
      const h = hash(arr);
      let seat = h.p1 === pid ? "p1" : h.p2 === pid ? "p2" : null;
      let first = h.first || null;
      if (!seat) {
        if (!h.p1) seat = "p1";
        else if (!h.p2) seat = "p2";
        else return res.status(409).json({ error: "full" });
        const [got] = await redis([["HSETNX", k.seats, seat, pid]]);
        if (!got) return res.status(409).json({ error: "busy" });
        // 2人そろったら、先攻をランダムに決めて始める
        if (seat === "p2") {
          first = Math.random() < 0.5 ? "p1" : "p2";
          await redis([
            ["HSET", k.seats, "first", first],
            ["RPUSH", k.log, JSON.stringify({ t: "start", first, from: "server", at: Date.now() })],
          ]);
        }
      }
      const [len] = await redis([["LLEN", k.log], ["EXPIRE", k.seats, TTL], ["EXPIRE", k.log, TTL]]);
      return res.status(200).json({ seat, first, len });
    }
    const seat = body.seat;
    if (!okSeat(seat)) return res.status(400).json({ error: "bad" });
    if (op === "send") {
      const msg = JSON.stringify({ ...(body.msg || {}), from: seat, at: Date.now() });
      if (msg.length > 20000) return res.status(413).json({ error: "big" });
      await redis([["RPUSH", k.log, msg], ["EXPIRE", k.log, TTL]]);
      return res.status(200).json({ ok: true });
    }
    if (op === "snap") {
      const snap = JSON.stringify(body.snap || {});
      if (snap.length > 60000) return res.status(413).json({ error: "big" });
      await redis([["SET", k.snap(seat), snap, "EX", String(TTL)]]);
      return res.status(200).json({ ok: true });
    }
    if (op === "restart") {
      const first = Math.random() < 0.5 ? "p1" : "p2";
      await redis([
        ["HSET", k.seats, "first", first],
        ["RPUSH", k.log, JSON.stringify({ t: "start", first, from: seat, at: Date.now() })],
        ["EXPIRE", k.log, TTL],
      ]);
      return res.status(200).json({ first });
    }
    return res.status(400).json({ error: "op" });
  } catch (e) {
    return res.status(e.code || 500).json({ error: e.message || "error" });
  }
}
