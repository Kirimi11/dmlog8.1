// フレンド（12-27）：Vercel のサーバー関数。置き場は対戦の部屋（api/room.js）と同じ Upstash Redis。
// 本人の見分け方：引き継ぎコードから端末が作る「印」（key。SHA-256 の64字。src/friend/client.js）。サーバーには印のハッシュだけを置く（印そのものは置かない・返さない・記録に出さない）。
//   人に見せるフレンドコード（10字）は印とは別の物で、できるのは申請を送ることだけ。どの操作にも印が要る。
//   相手の番号（uid）は、フレンドと、申請を受けた人にしか渡さない。uid だけでは何もできない
//   POST { op: "me", key, make }                → { me } / { none }     make：なければ作る（フレンドコードを出す）
//   POST { op: "list", key }                    → { me, friends:[{ id, n, s }], req, out }   s：0 オフライン・1 オンライン・2 対戦中
//   POST { op: "tick", key, st, slow, end, seen, on } → { req, inv, ok }    アプリを開いている間だけ。st：1 開いている・2 人と対戦中
//   POST { op: "add", key, code }               → { ok }                申請。断られている時も同じ返事
//   POST { op: "undo", key, k }・{ op: "ans", key, id, ok, name }・{ op: "del", key, id }
//   POST { op: "name", key, name }・{ op: "hide", key, on }・{ op: "code", key }
//   POST { op: "link", key, from, use, drop }   → 引き継ぎコードが変わった時：from（前の印）のフレンド情報を key で使えるようにする。両方にあれば { choose }
//   POST { op: "rask", key, room, seat, pid }   → 対戦している相手に申請／{ op: "rget", … } → 相手からの申請を受け取る（席の持ち主だけ）
//   POST { op: "inv", key, id }                 → { iid, left } / { st:"ok", pass }   招待／{ op: "iwait", key, iid }／{ op: "ians", key, iid, a }／{ op: "istop", key, iid }
import { createHash, randomBytes, randomInt } from "node:crypto";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const DAY = 24 * 3600;
const TTL = 400 * DAY; // 引き継ぎコードのデータ（api/sync.js）と同じ。使った日にのびる
const REQ_TTL = 30 * DAY; // 申請が残る日数
const NO_TTL = 30 * DAY; // 断った相手からの申請を受け取らない日数
const INV = 90; // 招待の有効な秒数
const MAX_F = 50; // フレンドの人数
const MAX_REQ = 30; // 届いてたまる申請
const MAX_OUT = 20; // 返事を待っている申請
const ABC = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32字。10字で50ビット
const ROOM_TTL = 12 * 3600;

// 手元の開発・テストだけのメモリの置き場（Vercel では使わない）。部屋の置き場は api/room.js の物を読む
const mem = globalThis.__dmlogFriends || (globalThis.__dmlogFriends = new Map());
const now = () => (globalThis.__dmlogFriendNow ? globalThis.__dmlogFriendNow() : Date.now());
const isRoom = (k) => k.startsWith("dmvs:");
function memRun([cmd, k, ...a]) {
  const rooms = globalThis.__dmlogRooms || (globalThis.__dmlogRooms = new Map());
  if (isRoom(k)) {
    const v = rooms.get(k);
    if (cmd === "HGETALL") return v ? Object.entries(v).flat() : [];
    if (cmd === "HMGET") return a.map((f) => (v && v[f] != null ? v[f] : null));
    if (cmd === "RPUSH") return rooms.set(k, [...(v || []), ...a]), 1;
    if (cmd === "HSET") return rooms.set(k, { ...(v || {}), ...hash(a) }), 1;
    if (cmd === "EXPIRE") return 1;
    throw new Error("cmd " + cmd);
  }
  const e = mem.get(k), live = e && (!e.x || e.x > now()) ? e : null, v = live ? live.v : null;
  switch (cmd) {
    case "GET": return v;
    case "MGET": return [k, ...a].map((x) => memRun(["GET", x]));
    case "SET": {
      if (a.includes("NX") && v != null) return null;
      const i = a.indexOf("EX");
      mem.set(k, { v: String(a[0]), x: i > 0 ? now() + +a[i + 1] * 1000 : 0 });
      return "OK";
    }
    case "INCR": return mem.set(k, { v: String((+v || 0) + 1), x: live ? live.x : 0 }), (+v || 0) + 1;
    case "DEL": return [k, ...a].filter((x) => mem.delete(x)).length;
    case "HGET": return v && v[a[0]] != null ? v[a[0]] : null;
    case "HGETALL": return v ? Object.entries(v).flat() : [];
    case "HLEN": return v ? Object.keys(v).length : 0;
    case "HSET": {
      const h = { ...(v || {}) };
      for (let i = 0; i < a.length; i += 2) h[a[i]] = String(a[i + 1]);
      mem.set(k, { v: h, x: live ? live.x : 0 });
      return 1;
    }
    case "HDEL": {
      if (!v) return 0;
      const h = { ...v }, n = a.filter((f) => f in h && delete h[f]).length;
      if (Object.keys(h).length) mem.set(k, { v: h, x: live.x }); else mem.delete(k);
      return n;
    }
    case "EXPIRE": if (live) live.x = now() + +a[0] * 1000; return live ? 1 : 0;
    default: throw new Error("cmd " + cmd);
  }
}
async function redis(cmds) {
  if (!cmds.length) return [];
  if (globalThis.__dmlogFriendCount) globalThis.__dmlogFriendCount(cmds); // テスト：置き場を使った回数を数える
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) throw Object.assign(new Error("no_store"), { status: 503 });
    return cmds.map(memRun);
  }
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error(`store ${r.status}`);
  return (await r.json()).map((x) => {
    if (x.error) throw new Error("store");
    return x.result;
  });
}

const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const hash = (arr) => { const h = {}; for (let i = 0; i < (arr || []).length; i += 2) h[arr[i]] = arr[i + 1]; return h; };
const jp = (s) => { try { return JSON.parse(s); } catch { return null; } };
const bad = (status, error, more) => Object.assign(new Error(error), { status, more });
const okKey = (k) => typeof k === "string" && /^[0-9a-f]{64}$/.test(k);
const okUid = (x) => typeof x === "string" && /^[0-9a-f]{24}$/.test(x);
// 名前：字として出すだけ。見えない字・向きを変える字を取り、12字まで（絵文字は1つを1字と数える）
export const cleanName = (s) => [...String(s ?? "").slice(0, 200).replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\u2028\u2029\u115f\u1160\u2800\u3164\uffa0]/gu, "").replace(/\s+/g, " ").trim()].slice(0, 12).join("").trim();
export const normFr = (s) => String(s ?? "").slice(0, 60).normalize("NFKC").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/[01OI]/g, "");
const K = {
  a: (key) => "dmfr:a:" + sha("dmlog-friend-key:" + key), // 印のハッシュ → uid
  u: (u) => "dmfr:u:" + u, // { c フレンドコード, n 名前, d 使った日, "k:<印のハッシュの置き場>": 1 }
  c: (c) => "dmfr:c:" + c, // フレンドコード → uid
  f: (u) => "dmfr:f:" + u, // フレンド：uid → { n, at }
  box: (u) => "dmfr:b:" + u, // 届いた物：r:<uid> 申請 ／ i:<招待の番号> 招待 ／ o:<uid> フレンドになった知らせ ／ h オンラインを見せない
  out: (u) => "dmfr:o:" + u, // 返事を待っている申請：uid → { t, at }
  no: (u) => "dmfr:n:" + u, // 断った相手：uid → いつまで
  on: (u) => "dmfr:on:" + u,
  vs: (u) => "dmfr:vs:" + u,
  iv: (i) => "dmfr:iv:" + i, // 招待 { from, to, pass, at }
  is: (i) => "dmfr:is:" + i, // 招待の返事：ok・no・busy・stop・ok><番号>（同時に招待し合った時は、そちらの部屋へ）
  ip: (a, b) => `dmfr:ip:${a}:${b}`, // a から b への、いまの招待の番号
};
const ref = (me, u) => sha(`out:${me}:${u}`).slice(0, 16); // 申請した側には、相手の番号を渡さずこの札だけを渡す
const J = JSON.stringify;
// 期限は最初の1回目からの時間（試すたびに延びないように）
async function limit(key, n, ttl) {
  const [, c] = await redis([["SET", "dmfr:r:" + key, "0", "EX", String(ttl), "NX"], ["INCR", "dmfr:r:" + key]]);
  if (c > n) throw bad(429, "limit");
}
const ipOf = (req) => { const h = req.headers || {}; return sha("fr-ip:" + String(h["x-real-ip"] || String(h["x-forwarded-for"] || "").split(",")[0] || "local").trim().slice(0, 64)).slice(0, 24); };
const newCode = () => Array.from({ length: 10 }, () => ABC[randomInt(32)]).join("");
async function takeCode(uid) {
  for (let i = 0; i < 5; i++) {
    const c = newCode(), [got] = await redis([["SET", K.c(c), uid, "EX", String(TTL), "NX"]]);
    if (got) return c;
  }
  throw bad(503, "again");
}
async function make(key, req) {
  await limit("make:" + ipOf(req), 20, 3600);
  const uid = randomBytes(12).toString("hex"), ak = K.a(key);
  const [got] = await redis([["SET", ak, uid, "EX", String(TTL), "NX"]]);
  if (!got) return (await redis([["GET", ak]]))[0]; // もう1台の端末が同時に作った
  const c = await takeCode(uid);
  await redis([["HSET", K.u(uid), "c", c, "n", "", "d", String(Math.floor(now() / 864e5)), "k:" + ak, "1"], ["EXPIRE", K.u(uid), TTL]]);
  return uid;
}
const pub = (h, box) => ({ code: h.c || "", n: h.n || "", hide: !!(box && box.h) });
const reqs = (box) => Object.entries(box).filter(([k]) => k.startsWith("r:")).map(([k, v]) => ({ id: k.slice(2), ...jp(v) })).filter((x) => x.at > now() - REQ_TTL * 1000).sort((a, b) => b.at - a.at).map(({ id, n, how, at }) => ({ id, n, how, at }));
const invs = (box) => Object.entries(box).filter(([k]) => k.startsWith("i:")).map(([k, v]) => ({ iid: k.slice(2), ...jp(v) })).map(({ iid, from, n, at }) => ({ iid, id: from, n, left: Math.ceil(INV - (now() - at) / 1000) }));
const oks = (box) => Object.entries(box).filter(([k]) => k.startsWith("o:")).map(([k, v]) => ({ id: k.slice(2), n: (jp(v) || {}).n || "" }));
const put = (k, ...a) => [["HSET", k, ...a], ["EXPIRE", k, TTL]];
// 2人をフレンドにする。a が承認した側、b が申請した側（b には知らせを置く）
async function befriend(a, an, b, bn) {
  const [fa, fb] = await redis([["HGETALL", K.f(a)], ["HGETALL", K.f(b)]]), ha = hash(fa), hb = hash(fb);
  if ((!(b in ha) && Object.keys(ha).length >= MAX_F) || (!(a in hb) && Object.keys(hb).length >= MAX_F)) throw bad(409, !(b in ha) && Object.keys(ha).length >= MAX_F ? "full" : "full_opp");
  const at = now();
  await redis([
    ...put(K.f(a), b, J({ n: bn, at })), ...put(K.f(b), a, J({ n: an, at })),
    ["HDEL", K.box(a), "r:" + b], ["HDEL", K.box(b), "r:" + a], ["HDEL", K.out(a), b], ["HDEL", K.out(b), a], ["HDEL", K.no(a), b], ["HDEL", K.no(b), a],
    ...put(K.box(b), "o:" + a, J({ n: an, at })),
  ]);
}
// uid から to へ申請を置く。返事は、断られている時・もう送ってある時も同じ（断られた事を知らせない）
async function ask(uid, me, to, how, t) {
  if (to === uid) throw bad(409, "self");
  const [f, box, no, nb, no2, out] = await redis([["HGET", K.f(uid), to], ["HGETALL", K.box(uid)], ["HGET", K.no(to), uid], ["HGETALL", K.box(to)], ["HGET", K.no(uid), to], ["HGETALL", K.out(uid)]]);
  if (f) return { ok: true, friend: true };
  const mine = hash(box), theirs = hash(nb), o = hash(out);
  if (mine["r:" + to]) { // 相手からもう申請が来ている：承認と同じ
    const r = jp(mine["r:" + to]) || {};
    await befriend(uid, me.n, to, r.n || "");
    return { ok: true, friend: true, n: r.n || "" };
  }
  const old = Object.entries(o).filter(([, v]) => ((jp(v) || {}).at || 0) < now() - REQ_TTL * 1000).map(([k]) => k);
  if (!(to in o) && Object.keys(o).length - old.length >= MAX_OUT) throw bad(409, "out_full");
  const cmds = [...(old.length ? [["HDEL", K.out(uid), ...old]] : []), ...put(K.out(uid), to, J({ t, at: now() })), ...(no2 ? [["HDEL", K.no(uid), to]] : [])];
  const blocked = +no > now(), many = Object.keys(theirs).filter((k) => k.startsWith("r:")).length >= MAX_REQ;
  if (!blocked && !many) cmds.push(...put(K.box(to), "r:" + uid, J({ n: me.n, how, at: now() })));
  await redis(cmds);
  return { ok: true };
}
// 対戦の部屋の席の持ち主か（pid は席に着いた端末だけが知っている。相手には渡していない）
async function seatOf(b) {
  if (typeof b.room !== "string" || !/^[0-9a-f]{32,64}$/.test(b.room) || !["p1", "p2"].includes(b.seat) || !b.pid) throw bad(400, "bad");
  const base = `dmvs:${b.room}:`, other = b.seat === "p1" ? "p2" : "p1";
  const [[p1, p2], fr] = await redis([["HMGET", base + "seats", "p1", "p2"], ["HGETALL", base + "fr"]]), h = { p1, p2 };
  if (h[b.seat] !== String(b.pid)) throw bad(403, "seat");
  if (!h[other]) throw bad(409, "alone");
  return { base, other, fr: hash(fr) };
}
const endInv = (i, v) => [["HDEL", K.box(v.to), "i:" + i], ["DEL", K.ip(v.from, v.to)]];

const uids = new Map(); // このサーバー関数が動いている間だけの覚え
async function run(b, req) {
  const { op, key } = b;
  if (!okKey(key)) throw bad(400, "bad");
  // tick（20秒ごと）だけは、印 → uid を5分まで覚えた物を使う（置き場の無料の枠のため）。ほかの操作は必ず置き場で確かめる
  const memo = op === "tick" ? uids.get(K.a(key)) : null;
  let uid = memo && memo.x > now() ? memo.uid : (await redis([["GET", K.a(key)]]))[0];
  if (op === "tick" && uid && !(memo && memo.x > now())) { if (uids.size > 500) uids.clear(); uids.set(K.a(key), { uid, x: now() + 300000 }); }
  if (op === "link") uids.clear();

  if (op === "me") {
    if (!uid) {
      if (!b.make) return { none: true };
      uid = await make(key, req);
    }
    const [u, bx] = await redis([["HGETALL", K.u(uid)], ["HGETALL", K.box(uid)]]), h = hash(u), d = String(Math.floor(now() / 864e5));
    if (h.d !== d) await redis([["HSET", K.u(uid), "d", d], ["EXPIRE", K.a(key), TTL], ["EXPIRE", K.c(h.c), TTL], ...["u", "f", "box", "out", "no"].map((x) => ["EXPIRE", K[x](uid), TTL])]);
    return { me: pub(h, hash(bx)) };
  }

  if (op === "link") {
    const { from, use } = b;
    if (!okKey(from) || from === key) throw bad(400, "bad");
    await limit("link:" + sha(from).slice(0, 24), 20, 3600);
    const [old] = await redis([["GET", K.a(from)]]);
    if (!old) return { ok: true, none: !uid };
    const drop = b.drop ? [["DEL", K.a(from)]] : [];
    if (!uid || uid === old) {
      await redis([["SET", K.a(key), old, "EX", String(TTL)], ["HSET", K.u(old), "k:" + K.a(key), "1"], ...drop, ...(b.drop ? [["HDEL", K.u(old), "k:" + K.a(from)]] : [])]);
      return { ok: true };
    }
    // 両方にフレンドコードがある：どちらを使うかは本人が選ぶ。選ばなかった方のフレンドと申請も、選んだ方に移す
    const both = await redis([old, uid].flatMap((x) => [["HGETALL", K.u(x)], ["HGETALL", K.f(x)], ["HGETALL", K.box(x)], ["HGETALL", K.out(x)], ["HGETALL", K.no(x)]]));
    const S = [0, 5].map((i) => both.slice(i, i + 5).map(hash)), info = (s) => ({ code: s[0].c, n: s[0].n, friends: Object.keys(s[1]).length });
    if (use !== "from" && use !== "key") return { choose: { from: info(S[0]), key: info(S[1]) } };
    const [W, w, L, l] = use === "from" ? [old, S[0], uid, S[1]] : [uid, S[1], old, S[0]], name = w[0].n || l[0].n, at = now(), cmds = [];
    if (!w[0].n && l[0].n) cmds.push(["HSET", K.u(W), "n", name]);
    for (const [f, v] of Object.entries(l[1])) {
      cmds.push(["HDEL", K.f(f), L]);
      if (f === W) { cmds.push(["HDEL", K.f(W), L]); continue; }
      cmds.push(...(f in w[1] ? [] : put(K.f(W), f, v)), ["HSET", K.f(f), W, J({ n: name, at })]);
    }
    for (const [k, v] of Object.entries(l[2])) if (k.startsWith("r:")) {
      const f = k.slice(2);
      cmds.push(["HDEL", K.out(f), L]);
      if (f !== W && !(f in w[1]) && !(f in l[1]) && !w[2][k]) cmds.push(...put(K.box(W), k, v), ["HSET", K.out(f), W, J({ t: "フレンドコードで申請", at: (jp(v) || {}).at || at })]);
    }
    for (const [f, v] of Object.entries(l[3])) {
      cmds.push(["HDEL", K.box(f), "r:" + L]);
      if (f !== W && !(f in w[1]) && !(f in w[3])) cmds.push(...put(K.out(W), f, v), ["HSET", K.box(f), "r:" + W, J({ n: name, how: "code", at: (jp(v) || {}).at || at })]);
    }
    for (const [f, v] of Object.entries(l[4])) if (f !== W && !(f in w[4])) cmds.push(...put(K.no(W), f, v));
    const keys = [...new Set([K.a(key), ...Object.keys(l[0]).filter((k) => k.startsWith("k:")).map((k) => k.slice(2))])].filter((k) => !(b.drop && k === K.a(from)));
    keys.forEach((k) => cmds.push(["SET", k, W, "EX", String(TTL)], ["HSET", K.u(W), "k:" + k, "1"]));
    cmds.push(...drop, ...(b.drop ? [["HDEL", K.u(W), "k:" + K.a(from)]] : []), ["HDEL", K.box(W), "r:" + L], ["HDEL", K.out(W), L], ["DEL", K.c(l[0].c), K.u(L), K.f(L), K.box(L), K.out(L), K.no(L), K.on(L), K.vs(L)]);
    for (let i = 0; i < cmds.length; i += 200) await redis(cmds.slice(i, i + 200));
    return { ok: true };
  }

  if (op === "rget") {
    // 対戦の相手からの申請を、自分の「届いた申請」に入れる（まだフレンドコードがなければ、ここで作る）
    const r = await seatOf(b), from = r.fr[r.other];
    if (!from) return {};
    if (!uid) uid = await make(key, req);
    if (from === uid) return { self: true };
    await redis([["HSET", r.base + "fr", "id:" + b.seat, uid]]); // 申請した側が、承認されたかを確かめるため（番号は渡さない）
    const [f, no, u, bx] = await redis([["HGET", K.f(uid), from], ["HGET", K.no(uid), from], ["HGETALL", K.u(from)], ["HGETALL", K.box(uid)]]), h = hash(u), box = hash(bx);
    if (f) return { friend: true };
    if (+no > now() || !h.n) return {};
    const n = Object.keys(box).filter((k) => k.startsWith("r:")).length;
    if (!box["r:" + from] && n >= MAX_REQ) return {};
    await redis([...put(K.box(uid), "r:" + from, J({ n: h.n, how: "vs", at: now() })), ...put(K.out(from), uid, J({ t: "対戦した相手", at: now() }))]);
    return { req: { id: from, n: h.n, how: "vs", at: now() } };
  }

  if (!uid) return { none: true };

  if (op === "tick") {
    const seen = (Array.isArray(b.seen) ? b.seen : []).filter(okUid).slice(0, 20), box = hash((await redis([["HGETALL", K.box(uid)]]))[0]), cmds = [];
    // on: 0：オンラインの印はまだ残っている（端末が、付けた時刻から決める）。付け直さない
    if (!box.h && b.on !== 0) cmds.push(b.st === 2 ? ["SET", K.vs(uid), "1", "EX", "140"] : ["SET", K.on(uid), "1", "EX", b.slow ? "140" : "70"]);
    if (b.end) cmds.push(["DEL", K.vs(uid)]);
    const dead = Object.keys(box).filter((k) => (k.startsWith("i:") && (jp(box[k]) || {}).at < now() - INV * 1000) || (k.startsWith("r:") && (jp(box[k]) || {}).at < now() - REQ_TTL * 1000)), gone = [...seen.map((x) => "o:" + x).filter((x) => x in box), ...dead];
    if (gone.length) cmds.push(["HDEL", K.box(uid), ...gone]);
    await redis(cmds);
    return { req: reqs(box), inv: invs(box).filter((x) => x.left > 0), ok: oks(box).filter((x) => !seen.includes(x.id)) };
  }

  const [uh, bx] = await redis([["HGETALL", K.u(uid)], ["HGETALL", K.box(uid)]]), u = hash(uh), box = hash(bx);

  if (op === "list") {
    const [fa, oa] = await redis([["HGETALL", K.f(uid)], ["HGETALL", K.out(uid)], ...(box.h ? [] : [["SET", K.on(uid), "1", "EX", "70"]])]), f = hash(fa), ids = Object.keys(f), out = hash(oa);
    const [st] = ids.length ? await redis([["MGET", ...ids.flatMap((x) => [K.on(x), K.vs(x)])]]) : [[]];
    return {
      me: pub(u, box), req: reqs(box),
      friends: ids.map((id, i) => ({ id, n: (jp(f[id]) || {}).n || "", s: st[i * 2 + 1] ? 2 : st[i * 2] ? 1 : 0 })),
      out: Object.entries(out).map(([k, v]) => ({ k: ref(uid, k), ...jp(v) })).filter((x) => x.at > now() - REQ_TTL * 1000).map(({ k, t, at }) => ({ k, t, at })),
    };
  }
  if (op === "add") {
    if (!u.n) throw bad(409, "name");
    const c = normFr(b.code);
    if (c.length !== 10) throw bad(400, "format");
    await limit("add:" + uid, 10, 600);
    await limit("addip:" + ipOf(req), 60, 3600);
    const [to] = await redis([["GET", K.c(c)]]);
    if (!to) throw bad(404, "notfound");
    return ask(uid, u, to, "code", `コード ${c.slice(0, 5)}-${c.slice(5)}`);
  }
  if (op === "undo") {
    const o = hash((await redis([["HGETALL", K.out(uid)]]))[0]), to = Object.keys(o).find((x) => ref(uid, x) === b.k);
    if (to) await redis([["HDEL", K.out(uid), to], ["HDEL", K.box(to), "r:" + uid]]);
    return { ok: true };
  }
  if (op === "ans") {
    const { id } = b, r = okUid(id) && jp(box["r:" + id]); // 自分に届いた申請だけ。ほかの人への申請や、送られていない申請は承認できない
    if (!r) throw bad(410, "gone");
    if (!b.ok) {
      await redis([["HDEL", K.box(uid), "r:" + id], ...put(K.no(uid), id, String(now() + NO_TTL * 1000))]);
      return { ok: true };
    }
    let n = u.n;
    if (!n) {
      n = cleanName(b.name);
      if (!n) throw bad(409, "name");
      await redis([["HSET", K.u(uid), "n", n]]);
    }
    await befriend(uid, n, id, r.n);
    return { ok: true, n: r.n };
  }
  if (op === "del") {
    if (!okUid(b.id)) throw bad(400, "bad");
    await redis([["HDEL", K.f(uid), b.id], ["HDEL", K.f(b.id), uid], ["HDEL", K.box(uid), "o:" + b.id, ...Object.keys(box).filter((k) => k.startsWith("i:") && (jp(box[k]) || {}).from === b.id)], ["DEL", K.ip(uid, b.id), K.ip(b.id, uid)]]);
    return { ok: true };
  }
  if (op === "name") {
    const n = cleanName(b.name);
    if (!n) throw bad(400, "name");
    if (n === u.n) return { ok: true, n };
    await limit("name:" + uid, 10, 3600);
    const f = Object.keys(hash((await redis([["HGETALL", K.f(uid)]]))[0]));
    await redis([["HSET", K.u(uid), "n", n], ...f.map((x) => ["HSET", K.f(x), uid, J({ n, at: now() })])]);
    return { ok: true, n };
  }
  if (op === "hide") {
    await redis(b.on ? [...put(K.box(uid), "h", "1"), ["DEL", K.on(uid), K.vs(uid)]] : [["HDEL", K.box(uid), "h"]]);
    return { ok: true };
  }
  if (op === "code") {
    await limit("code:" + uid, 5, 3600);
    const c = await takeCode(uid);
    await redis([["HSET", K.u(uid), "c", c], ["DEL", K.c(u.c)]]);
    return { code: c };
  }
  if (op === "rask") {
    if (!u.n) throw bad(409, "name");
    await limit("rask:" + uid, 20, 600);
    const r = await seatOf(b), theirs = r.fr[r.other];
    if (theirs === uid) throw bad(409, "self");
    if (theirs && box["r:" + theirs]) return ask(uid, u, theirs, "vs", "対戦した相手"); // 相手からも来ている：そのままフレンドに
    if (r.fr[b.seat] === uid) { // もう申請してある：承認されていれば、それだけを知らせる
      const o = r.fr["id:" + r.other], [f] = o ? await redis([["HGET", K.f(uid), o]]) : [];
      return { ok: true, ...(f ? { friend: true } : {}) };
    }
    await redis([["HSET", r.base + "fr", b.seat, uid], ["EXPIRE", r.base + "fr", ROOM_TTL], ["RPUSH", r.base + "log", J({ t: "fr", to: r.other, from: "server", at: now() })], ["HSET", r.base + "seats", "m:" + r.other, randomBytes(5).toString("hex")] /* 届いた物の版（api/room.js） */, ["EXPIRE", r.base + "log", ROOM_TTL]]);
    return { ok: true };
  }

  // ---- 招待（フレンドだけ） ----
  if (op === "inv") {
    const { id } = b;
    if (!okUid(id)) throw bad(400, "bad");
    const [f1, f2, busy, was] = await redis([["HGET", K.f(uid), id], ["HGET", K.f(id), uid], ["GET", K.vs(id)], ["GET", K.ip(uid, id)]]);
    if (!f1 || !f2) throw bad(403, "nofriend");
    if (busy) throw bad(409, "busy");
    await limit("inv:" + uid, 12, 300);
    const iid = randomBytes(12).toString("hex"), at = now(), mine = { from: uid, to: id, pass: "fr-" + randomBytes(16).toString("hex"), at };
    // 先に自分の招待を置いてから、相手の招待を見る。同時に招待し合っても、少なくともどちらか一方は両方を見る
    if (was) await redis([["SET", K.is(was), "stop", "EX", String(INV + 30), "NX"], ["HDEL", K.box(id), "i:" + was]]); // 前に送った招待は取り消す（同じ人からの窓が2つ出ないように）
    const [, , , , back] = await redis([["SET", K.iv(iid), J(mine), "EX", String(INV + 30)], ["SET", K.ip(uid, id), iid, "EX", String(INV)], ...put(K.box(id), "i:" + iid, J({ from: uid, n: u.n, at })), ["GET", K.ip(id, uid)]]);
    if (back) {
      const [ov, os] = await redis([["GET", K.iv(back)], ["GET", K.is(back)]]), o = jp(ov);
      if (o && !os && o.at > now() - INV * 1000) {
        const win = iid < back ? iid : back, lose = win === iid ? back : iid; // どちらの端末でも同じ部屋になるように、番号の小さい方に決める
        await redis([["SET", K.is(win), "ok", "EX", String(INV + 30), "NX"], ["SET", K.is(lose), "ok>" + win, "EX", String(INV + 30), "NX"], ...endInv(iid, mine), ...endInv(back, o)]);
        return { st: "ok", pass: (win === iid ? mine : o).pass };
      }
    }
    return { iid, left: INV };
  }
  if (op === "iwait" || op === "istop" || op === "ians") {
    if (!okUid(b.iid)) throw bad(400, "bad");
    const [v0, s] = await redis([["GET", K.iv(b.iid)], ["GET", K.is(b.iid)]]), v = jp(v0);
    if (!v || v[op === "ians" ? "to" : "from"] !== uid) throw bad(410, "gone"); // 送った人・送られた人の、本人だけ
    const dead = v.at < now() - INV * 1000;
    if (op === "iwait") {
      if (s && s.startsWith("ok>")) { const w = jp((await redis([["GET", K.iv(s.slice(3))]]))[0]); return w ? { st: "ok", pass: w.pass } : { st: "end" }; }
      return s === "ok" ? { st: "ok", pass: v.pass } : s ? { st: s } : dead ? { st: "end" } : { st: "wait", left: Math.ceil(INV - (now() - v.at) / 1000) };
    }
    const a = op === "istop" ? "stop" : ["ok", "no", "busy"].includes(b.a) ? b.a : "no";
    if (a === "ok") {
      if (dead) throw bad(410, "gone");
      const [f] = await redis([["HGET", K.f(uid), v.from]]);
      if (!f) throw bad(403, "nofriend");
    }
    const [got] = await redis([["SET", K.is(b.iid), a, "EX", String(INV + 30), "NX"], ...endInv(b.iid, v)]);
    if (!got && a === "ok") throw bad(410, "gone"); // やめた後・もう1台の端末で先に答えた
    return a === "ok" ? { ok: true, pass: v.pass } : { ok: true };
  }
  throw bad(400, "op");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const raw = req.body, b = typeof raw === "string" ? jp(raw || "{}") : raw;
    if (!b || typeof b !== "object") return res.status(400).json({ error: "bad" });
    return res.status(200).json(await run(b, req));
  } catch (e) {
    return res.status((e && e.status) || 500).json({ error: e && e.status ? e.message : "server" });
  }
}
