// 対戦の部屋（Vercel のサーバー関数）。同じ合言葉を入れた2人を同じ部屋に入れ、メッセージを中継する。
// データ置き場は Upstash Redis（Vercel の Storage から追加すると KV_REST_API_URL / KV_REST_API_TOKEN が入る）。
// 合言葉そのものは送られてこない（ブラウザで SHA-256 にした値が部屋の番号）。部屋は最後の書き込みから12時間で消える。
//   POST { op: "join", room, pid }            → { seat: "p1"|"p2", first, len }
//   POST { op: "send", room, seat, msg }      → { ok }   メッセージ（攻撃・ターン終了など）を積む
//   POST { op: "snap", room, seat, snap }     → { ok }   見えている盤面（最新の1つだけ持つ）
//   POST { op: "restart", room, seat }        → { first }
// 観戦（12-26）：お互いの手札が見えるので、2人とも許可した人だけ。手札は「観戦用の盤面」（wv）に分けて置き、席の番号・部屋の番号では読めない
//   POST { op: "watch", room, pid, name }             → { wid, key }   観戦を頼む。key は頼んだ人だけに渡す札（サーバーには札のハッシュだけを置く）
//   POST { op: "wans", room, seat, pid, wid, ok }     → { ok }         許可する／断る・止める。席の持ち主（pid）だけができる
//   POST { op: "look", room, wid, key }               → { st: "wait", p1, p2 } ／ { st: "on", a, b }（1人目・2人目の盤面）。許可がなければ 410
//   POST { op: "wleave", room, wid, key }             → { ok }         観戦をやめる
//   snap に wv・pid を付けると、許可した人がいる間だけ、観戦用の盤面も置く（見る人がいない対戦は、送る物も回数も前のまま）
//   GET  に bz=1 を付ける：この席がいま効果などを処理している印（10秒で消える）／w=1：相手の印があるかを live で返す（待っている間だけ）
//   GET  ?room=&seat=&since=                  → { items: [{ i, ...msg }], next, opp }  since 番目からのメッセージと相手の盤面
import { createHash, randomBytes } from "node:crypto";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 12 * 3600;
const MAX_WATCH = 3; // 1つの部屋で観戦できる人数（頼んでいる人も入れる）。データ置き場の無料の枠（月50万回）で決めた：観戦1人で1時間に約2400回、対戦する2人で約13000回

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
    case "MGET":
      return [k, ...a].map((x) => memRun(["GET", x]));
    case "HDEL":
      a.forEach((f) => v && delete v[f]);
      return 1;
    case "DEL":
      [k, ...a].forEach((x) => mem.delete(x));
      return 1;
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

const keys = (room) => ({ seats: `dmvs:${room}:seats`, log: `dmvs:${room}:log`, snap: (seat) => `dmvs:${room}:snap:${seat}`, bz: (seat) => `dmvs:${room}:bz:${seat}`, w: `dmvs:${room}:w`, wv: (seat) => `dmvs:${room}:wv:${seat}` });
const hash = (arr) => {
  const h = {};
  for (let i = 0; i < (arr || []).length; i += 2) h[arr[i]] = arr[i + 1];
  return h;
};
const okRoom = (r) => typeof r === "string" && /^[0-9a-f]{32,64}$/.test(r);
const okSeat = (s) => s === "p1" || s === "p2";
// 観戦の一覧：wid → { n:名前, k:札のハッシュ, h:頼んだ端末のハッシュ }、wid:p1・wid:p2 → それぞれが許可した印
const sha = (x) => createHash("sha256").update(String(x)).digest("hex");
const watchers = (h) => Object.keys(h).filter((x) => /^w[0-9a-f]{12}$/.test(x)).map((wid) => ({ wid, ...JSON.parse(h[wid]), p1: h[wid + ":p1"] === "1", p2: h[wid + ":p2"] === "1" }));
const note = (k, x) => [["RPUSH", k.log, JSON.stringify({ t: "watch", ...x, from: "server", at: Date.now() })], ["EXPIRE", k.log, TTL]];
// 1人ぶんを消す。ほかに許可した人がいなければ、置いてある観戦用の盤面も消す
const dropW = (k, all, wid) => [["HDEL", k.w, wid, wid + ":p1", wid + ":p2"], ...(all.some((x) => x.wid !== wid && x.p1 && x.p2) ? [] : [["DEL", k.wv("p1"), k.wv("p2")]])];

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
      const [arr, warr] = await redis([["HGETALL", k.seats], ["HGETALL", k.w]]);
      const h = hash(arr);
      const wl = watchers(hash(warr)).map(({ wid, n, p1, p2 }) => ({ wid, n, p1, p2 })); // 読み直した人にも、観戦している人が分かるように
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
      return res.status(200).json({ seat, first, len, ...(wl.length ? { w: wl } : {}) });
    }
    if (op === "watch") {
      const pid = String(body.pid || "").slice(0, 40), name = String(body.name || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim().slice(0, 12);
      if (!pid || !name) return res.status(400).json({ error: "bad" });
      const [sa, wa] = await redis([["HGETALL", k.seats], ["HGETALL", k.w]]);
      const h = hash(sa), l = watchers(hash(wa)), me = sha(pid);
      if (!h.p1 || !h.p2) return res.status(409).json({ error: "watch_none" });
      if (h.p1 === pid || h.p2 === pid) return res.status(409).json({ error: "watch_player" });
      const old = l.filter((x) => x.h === me); // 同じ端末からの頼み直し：前の分は消して、許可もやり直し
      if (l.length - old.length >= MAX_WATCH) return res.status(409).json({ error: "watch_full" });
      const wid = "w" + randomBytes(6).toString("hex"), key = randomBytes(24).toString("hex");
      await redis([
        ...old.flatMap((x) => [...dropW(k, l, x.wid), ...note(k, { k: "off", wid: x.wid, n: x.n })]),
        ["HSET", k.w, wid, JSON.stringify({ n: name, k: sha(key), h: me })],
        ["EXPIRE", k.w, TTL],
        ...note(k, { k: "ask", wid, n: name }),
      ]);
      return res.status(200).json({ wid, key });
    }
    if (op === "look" || op === "wleave") {
      const { wid, key } = body;
      const [wa, vs] = await redis([["HGETALL", k.w], ...(op === "look" ? [["MGET", k.wv("p1"), k.wv("p2")]] : [])]);
      const l = watchers(hash(wa)), x = l.find((y) => y.wid === wid);
      if (!x || typeof key !== "string" || sha(key) !== x.k) return res.status(410).json({ error: "watch_off" });
      if (op === "wleave") {
        await redis([...dropW(k, l, wid), ...note(k, { k: "off", wid, n: x.n })]);
        return res.status(200).json({ ok: true });
      }
      if (!x.p1 || !x.p2) return res.status(200).json({ st: "wait", p1: x.p1, p2: x.p2 });
      const [a, b] = (vs || []).map((y) => (y ? JSON.parse(y) : null));
      return res.status(200).json({ st: "on", a: a || null, b: b || null });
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
      if (body.wv) {
        // 観戦用の盤面：席の持ち主が送り、2人とも許可した人がいる時だけ置く
        const wv = JSON.stringify(body.wv), [sa, wa] = await redis([["HGETALL", k.seats], ["HGETALL", k.w]]);
        if (wv.length <= 60000 && body.pid && hash(sa)[seat] === String(body.pid) && watchers(hash(wa)).some((x) => x.p1 && x.p2)) await redis([["SET", k.wv(seat), wv, "EX", String(TTL)]]);
      }
      return res.status(200).json({ ok: true });
    }
    if (op === "wans") {
      const [sa, wa] = await redis([["HGETALL", k.seats], ["HGETALL", k.w]]);
      if (!body.pid || hash(sa)[seat] !== String(body.pid)) return res.status(403).json({ error: "bad" }); // 相手や観戦する人が、かわりに許可できないように
      const l = watchers(hash(wa)), x = l.find((y) => y.wid === body.wid);
      if (!x) return res.status(200).json({ ok: true });
      if (!body.ok) await redis([...dropW(k, l, x.wid), ...note(k, { k: "off", wid: x.wid, n: x.n, by: seat })]);
      else {
        const [, now] = await redis([["HSET", k.w, `${x.wid}:${seat}`, "1"], ["HGETALL", k.w]]);
        const y = watchers(hash(now)).find((z) => z.wid === x.wid);
        if (y) await redis(note(k, { k: y.p1 && y.p2 ? "on" : "half", wid: x.wid, n: x.n, by: seat }));
      }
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
