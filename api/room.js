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
//   GET  に bz=1 を付ける：この席がいま効果などを処理している印（12秒で消える）／w=1：相手の印があるかを live で返す（待っている間だけ）
//   GET  ?room=&seat=&since=                  → { items: [{ i, ...msg }], next, opp, m, v }  since 番目からのメッセージと相手の盤面
// 置き場の回数を減らす（12-27。無料の枠は月50万回。1つの命令が1回。Lua は中の命令も1回ずつ数えられるので使わない）：
//   部屋の物は1つのハッシュ（seats）にまとめる：p1・p2・first、s:<席> 盤面、v:<席> 盤面の版、m:<席> その席に届いた物の版、b:<席> 処理中の時刻、観戦の一覧、any 許可された観戦があるか、wv:<席>・wvv:<席> 観戦用の盤面と版
//   GET に m= と v= を付けると、まず版だけを1回で見て、変わっていなければ { same:1 } だけを返す。版は、必ず中身を置いた後に変える。先に版を読んでから中身を読むので、取りこぼさない
//   m・v を付けない古い画面には、前と同じ形で全部返す。盤面を seats に置く前から続いている部屋は、前の置き場（snap）も見る
//   期限（12時間）は、新しい欄ができた時と、メッセージ20個ごとにつけ直す
import { createHash, randomBytes } from "node:crypto";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 12 * 3600;
const MAX_WATCH = 3; // 1つの部屋で観戦できる人数（頼んでいる人も入れる）。データ置き場の無料の枠（月50万回）で決めた：くわしくは docs/reports/less-poll.md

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
    case "HMGET":
      return a.map((f) => (v && v[f] != null ? v[f] : null));
    case "HSETNX": {
      const h = v || {};
      if (h[a[0]] != null) return 0;
      h[a[0]] = a[1];
      mem.set(k, h);
      return 1;
    }
    case "HSET": {
      const h = v || {};
      let n = 0;
      for (let i = 0; i < a.length; i += 2) {
        if (!(a[i] in h)) n++;
        h[a[i]] = String(a[i + 1]);
      }
      mem.set(k, h);
      return n;
    }
    case "SET":
      mem.set(k, a[0]);
      if (a[1] === "EX") memEx.set(k, memNow() + +a[2] * 1000);
      return "OK";
    case "GET":
      return v == null || (memEx.has(k) && memNow() > memEx.get(k)) ? null : v;
    case "HDEL":
      a.forEach((f) => v && delete v[f]);
      if (v && !Object.keys(v).length) mem.delete(k);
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
  if (globalThis.__dmlogRoomCount) globalThis.__dmlogRoomCount(cmds); // テスト：置き場を使った回数を数える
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

const keys = (room) => ({ h: `dmvs:${room}:seats`, log: `dmvs:${room}:log`, old: (seat) => `dmvs:${room}:snap:${seat}` });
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
const ver = () => randomBytes(5).toString("hex");
const both = () => ["m:p1", ver(), "m:p2", ver()]; // 2人とも読む物を置いた
const note = (k, x) => [["RPUSH", k.log, JSON.stringify({ t: "watch", ...x, from: "server", at: Date.now() })], ["HSET", k.h, ...both()], ["EXPIRE", k.log, TTL]];
const keep = (k) => [["EXPIRE", k.h, TTL], ["EXPIRE", k.log, TTL]];
// 席のハッシュに書く。新しい欄ができた時（はじめて・部屋が消えた後）は、期限をつけ直す
const hset = async (k, pre, f) => { const l = await redis([...pre, ["HSET", k.h, ...f]]); if (l[l.length - 1] > 0) await redis([["EXPIRE", k.h, TTL]]); return l; };
const redisM = async (cmds, first) => { if (!first) return redis(cmds); const [a, ...l] = await redis([first, ...cmds]); return [...l, a]; }; // first：先に読む物（答えは最後に付ける）
const jp = (x) => (x ? JSON.parse(x) : null);
// 1人ぶんを消す。ほかに許可した人がいなければ、置いてある観戦用の盤面も消す
const dropW = (k, all, wid) => [["HDEL", k.h, wid, wid + ":p1", wid + ":p2", ...(all.some((x) => x.wid !== wid && x.p1 && x.p2) ? [] : ["any", "wv:p1", "wv:p2", "wvv:p1", "wvv:p2"])]];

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
      const now = memNow(), say = q.bz ? ["b:" + seat, String(now)] : null, live = (b) => (q.w && b && now - +b < 12000 ? { live: 1 } : {});
      const head = ["HMGET", k.h, "m:" + seat, "v:" + other, "b:" + other];
      if (q.m && q.v) {
        const [[m, v, b]] = say ? await hset(k, [head], say) : await redis([head]);
        if ((m || "0") === q.m && (v || "0") === q.v) return res.status(200).json({ same: 1, ...live(b) });
        // メッセージは変わらず盤面だけなら、盤面だけ読む。メッセージがある時は、その後の盤面も読む（盤面がメッセージより古くならないように）
        const [x, items] = (m || "0") === q.m ? await redis([["HMGET", k.h, "s:" + other, "v:" + other]]) : (await redis([["LRANGE", k.log, String(since), "-1"], ["HMGET", k.h, "s:" + other, "v:" + other]])).reverse();
        const l = items || [];
        return res.status(200).json({ items: l.map((s, j) => ({ ...JSON.parse(s), i: since + j })), next: since + l.length, opp: x[1] === q.v ? null : jp(x[0]), m: m || "0", v: x[1] || "0", ...live(b) });
      }
      // 初めの1回（m= と v= が空）と、古い画面（付いていない）：全部返す
      const [items, [s, v, b], [m] = []] = await redisM([["LRANGE", k.log, String(since), "-1"], ["HMGET", k.h, "s:" + other, "v:" + other, "b:" + other]], q.m != null ? ["HMGET", k.h, "m:" + seat] : null);
      if (say) await hset(k, [], say);
      const opp = s || (items && items.length + since ? (await redis([["GET", k.old(other)]]))[0] : null);
      return res.status(200).json({ items: (items || []).map((x, j) => ({ ...JSON.parse(x), i: since + j })), next: since + (items || []).length, opp: jp(opp), m: m || "0", v: v || "0", ...live(b) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { op, room } = body;
    if (!okRoom(room)) return res.status(400).json({ error: "bad" });
    const k = keys(room);
    if (op === "join") {
      const pid = String(body.pid || "").slice(0, 40);
      if (!pid) return res.status(400).json({ error: "bad" });
      const h = hash((await redis([["HGETALL", k.h]]))[0]);
      const wl = watchers(h).map(({ wid, n, p1, p2 }) => ({ wid, n, p1, p2 })); // 読み直した人にも、観戦している人が分かるように
      let seat = h.p1 === pid ? "p1" : h.p2 === pid ? "p2" : null;
      let first = h.first || null;
      if (!seat) {
        if (!h.p1) seat = "p1";
        else if (!h.p2) seat = "p2";
        else return res.status(409).json({ error: "full" });
        const [got] = await redis([["HSETNX", k.h, seat, pid]]);
        if (!got) return res.status(409).json({ error: "busy" });
        // 2人そろったら、先攻をランダムに決めて始める
        if (seat === "p2") {
          first = Math.random() < 0.5 ? "p1" : "p2";
          await redis([
            ["RPUSH", k.log, JSON.stringify({ t: "start", first, from: "server", at: Date.now() })],
            ["HSET", k.h, "first", first, ...both()],
          ]);
        }
      }
      const [len] = await redis([["LLEN", k.log], ...keep(k)]);
      return res.status(200).json({ seat, first, len, ...(wl.length ? { w: wl } : {}) });
    }
    if (op === "watch") {
      const pid = String(body.pid || "").slice(0, 40), name = String(body.name || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim().slice(0, 12);
      if (!pid || !name) return res.status(400).json({ error: "bad" });
      const h = hash((await redis([["HGETALL", k.h]]))[0]), l = watchers(h), me = sha(pid);
      if (!h.p1 || !h.p2) return res.status(409).json({ error: "watch_none" });
      if (h.p1 === pid || h.p2 === pid) return res.status(409).json({ error: "watch_player" });
      const old = l.filter((x) => x.h === me); // 同じ端末からの頼み直し：前の分は消して、許可もやり直し
      if (l.length - old.length >= MAX_WATCH) return res.status(409).json({ error: "watch_full" });
      const wid = "w" + randomBytes(6).toString("hex"), key = randomBytes(24).toString("hex");
      await redis([
        ...old.flatMap((x) => [...dropW(k, l, x.wid), ...note(k, { k: "off", wid: x.wid, n: x.n })]),
        ["HSET", k.h, wid, JSON.stringify({ n: name, k: sha(key), h: me })],
        ...note(k, { k: "ask", wid, n: name }),
      ]);
      return res.status(200).json({ wid, key });
    }
    if (op === "look" || op === "wleave") {
      const { wid, key } = body;
      if (typeof wid !== "string" || !/^w[0-9a-f]{12}$/.test(wid)) return res.status(410).json({ error: "watch_off" });
      const [[w, p1, p2, va, vb]] = await redis([["HMGET", k.h, wid, wid + ":p1", wid + ":p2", "wvv:p1", "wvv:p2"]]), x = w ? JSON.parse(w) : null;
      if (!x || typeof key !== "string" || sha(key) !== x.k) return res.status(410).json({ error: "watch_off" });
      if (op === "wleave") {
        const l = watchers(hash((await redis([["HGETALL", k.h]]))[0]));
        await redis([...dropW(k, l, wid), ...note(k, { k: "off", wid, n: x.n })]);
        return res.status(200).json({ ok: true });
      }
      if (p1 !== "1" || p2 !== "1") return res.status(200).json({ st: "wait", p1: p1 === "1", p2: p2 === "1" });
      const v = `${va || 0}.${vb || 0}`; // 前に見た版と同じなら、盤面は読まない（同じ1回で、許可が続いているかは毎回確かめている）
      if (body.v === v) return res.status(200).json({ same: 1 });
      const [[a, b]] = await redis([["HMGET", k.h, "wv:p1", "wv:p2"]]);
      return res.status(200).json({ st: "on", a: jp(a), b: jp(b), v });
    }
    const seat = body.seat;
    if (!okSeat(seat)) return res.status(400).json({ error: "bad" });
    if (op === "send") {
      const msg = JSON.stringify({ ...(body.msg || {}), from: seat, at: Date.now() });
      if (msg.length > 20000) return res.status(413).json({ error: "big" });
      const [len] = await hset(k, [["RPUSH", k.log, msg]], ["m:" + (seat === "p1" ? "p2" : "p1"), ver()]);
      if (len % 20 === 1) await redis(keep(k));
      return res.status(200).json({ ok: true });
    }
    if (op === "snap") {
      const snap = JSON.stringify(body.snap || {});
      if (snap.length > 60000) return res.status(413).json({ error: "big" });
      const f = ["s:" + seat, snap, "v:" + seat, ver()];
      if (body.wv) {
        // 観戦用の盤面：席の持ち主が送り、2人とも許可した人がいる時だけ置く
        const wv = JSON.stringify(body.wv), [[own, any]] = await redis([["HMGET", k.h, seat, "any"]]);
        if (wv.length <= 60000 && body.pid && own === String(body.pid) && any) f.push("wv:" + seat, wv, "wvv:" + seat, ver());
      }
      await hset(k, [], f);
      return res.status(200).json({ ok: true });
    }
    if (op === "wans") {
      const h = hash((await redis([["HGETALL", k.h]]))[0]);
      if (!body.pid || h[seat] !== String(body.pid)) return res.status(403).json({ error: "bad" }); // 相手や観戦する人が、かわりに許可できないように
      const l = watchers(h), x = l.find((y) => y.wid === body.wid);
      if (!x) return res.status(200).json({ ok: true });
      if (!body.ok) await redis([...dropW(k, l, x.wid), ...note(k, { k: "off", wid: x.wid, n: x.n, by: seat })]);
      else {
        const [, now] = await redis([["HSET", k.h, `${x.wid}:${seat}`, "1"], ["HMGET", k.h, x.wid, x.wid + ":p1", x.wid + ":p2"]]);
        const on = now[1] === "1" && now[2] === "1";
        if (now[0]) await redis([...(on ? [["HSET", k.h, "any", "1"]] : []), ...note(k, { k: on ? "on" : "half", wid: x.wid, n: x.n, by: seat })]);
      }
      return res.status(200).json({ ok: true });
    }
    if (op === "restart") {
      const first = Math.random() < 0.5 ? "p1" : "p2";
      await redis([
        ["RPUSH", k.log, JSON.stringify({ t: "start", first, from: seat, at: Date.now() })],
        ["HSET", k.h, "first", first, ...both()],
        ...keep(k),
      ]);
      return res.status(200).json({ first });
    }
    return res.status(400).json({ error: "op" });
  } catch (e) {
    return res.status(e.code || 500).json({ error: e.message || "error" });
  }
}
