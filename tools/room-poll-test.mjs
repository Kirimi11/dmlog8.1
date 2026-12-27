// 対戦の部屋の通信を減らした所（12-27）：変わっていない時は置き場1回・取りこぼしなし・古い画面と新しい画面が同じ部屋・見に行く間（src/vsPace.js）。node tools/room-poll-test.mjs
//   REST=http://127.0.0.1:番号 を渡すと、メモリの置き場のかわりに、手元の本物の Redis（tools/redis-rest.mjs）で同じ事を確かめる
for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "VERCEL"]) delete process.env[k];
if (process.env.REST) { if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.REST)) throw new Error("手元だけ"); process.env.KV_REST_API_URL = process.env.REST; process.env.KV_REST_API_TOKEN = "x"; }
let cnt = 0, ng = 0; globalThis.__dmlogRoomCount = (c) => (cnt += c.length);
const { default: room } = await import("../api/room.js"), { vsPace, PACE, PACE_MAX } = await import("../src/vsPace.js");
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + JSON.stringify(x)}`); };
const hex = () => Array.from({ length: 32 }, () => "0123456789abcdef"[(Math.random() * 16) | 0]).join("");
let R = hex();
const call = async (method, x) => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return res; }, json(j) { out = JSON.parse(JSON.stringify(j)); } }; await room({ method, query: x, body: x }, res); return { code, ...out }; };
const post = (op, x) => call("POST", { op, room: R, ...x }), old = (seat, since = 0, x = {}) => call("GET", { room: R, seat, since: String(since), ...x });
// 画面のまね：src/versus.js の vsPoll を、そのまま使う
globalThis.fetch = ((f) => async (u, o) => { if (!String(u).startsWith("/api/room")) return f(u, o); const r = o && o.method === "POST" ? await call("POST", JSON.parse(o.body)) : await call("GET", Object.fromEntries(new URLSearchParams(u.split("?")[1]))); return { ok: r.code < 400, status: r.code, json: async () => { const { code, ...j } = r; return j; } }; })(globalThis.fetch);
const load = async (n) => (await import("../src/versus.js?" + n)).vsPoll, P1 = await load(1), P2 = await load(2);
const count = async (f) => { cnt = 0; const r = await f(); return [cnt, r]; };

await post("join", { pid: "A" });
{ let n = (await P1(R, "p1", 0)).next; const [c, r] = await count(() => P1(R, "p1", n)); ok("相手を待っている間：1回", c === 1 && r.same && !r.opp && !r.items.length, [c, r]); }
await post("join", { pid: "B" });
let a = await P1(R, "p1", 0), b = await P2(R, "p2", 0);
ok("始まりの知らせが2人に1回ずつ届く", a.items.length === 1 && a.items[0].t === "start" && b.items.length === 1 && (await P1(R, "p1", 1)).items.length === 0, [a, b]);
{ const [c, r] = await count(() => P1(R, "p1", 1)); ok("動きがない時は、置き場1回・返事は短い", c === 1 && r.same === 1, [c, r]); }
{ const [c] = await count(() => post("snap", { seat: "p2", snap: { v: 11, x: "あ" } })); ok("盤面を送るのは、はじめだけ2回", c === 2, c); }
{ const [c] = await count(() => post("snap", { seat: "p2", snap: { v: 12, x: "い" } })); ok("盤面を送るのは1回", c === 1, c); }
{ const [c, r] = await count(() => P1(R, "p1", 1)); ok("相手の盤面だけ変わった：2回で、新しい盤面が届く", c === 2 && r.opp.v === 12 && !r.items.length, [c, r]); }
{ const [c, r] = await count(() => P1(R, "p1", 1)); ok("その次は1回。覚えてある盤面が返る", c === 1 && r.opp.v === 12, [c, r]); }
ok("自分の盤面を送っても、自分は読み直さない", (await post("snap", { seat: "p1", snap: { v: 5 } })).ok && (await P1(R, "p1", 1)).same === 1);
await post("send", { seat: "p1", msg: { t: "atk" } });
ok("自分のメッセージでは、読み直さない", (await P1(R, "p1", 1)).same === 1);
{ const [c, r] = await count(() => P2(R, "p2", 1)); ok("相手のメッセージと盤面がいっしょに届く", c === 3 && r.items.length === 1 && r.items[0].t === "atk" && r.items[0].i === 1 && r.opp.v === 5 && r.next === 2, [c, r]); }
await post("send", { seat: "p2", msg: { t: "ack" } });
{ const r = await P1(R, "p1", 1); ok("自分の分も番号は進む。盤面が前と同じでも、覚えてある物が付く", r.items.map((x) => x.t).join() === "atk,ack" && r.next === 3 && r.opp.v === 12, r); }
// 古い画面（m・v を付けない）
{ const [c, r] = await count(() => old("p1", 1)); ok("古い画面には、前と同じ形で全部返す（2回）", c === 2 && r.items.length === 2 && r.opp.v === 12 && !("same" in r), [c, r]); }
// 処理中の印
{ await old("p2", 3, { bz: "1" }); const w = await P1(R, "p1", 3, { w: 1 }); ok("相手が処理中の印が届く（古い画面が付けた印も）", w.live === 1); ok("待っていない時は、印を返さない", !(await P1(R, "p1", 3)).live);
  await P2(R, "p2", 3); const [c] = await count(() => P2(R, "p2", 3, { bz: 1 })); ok("印を付ける時は2回", c === 2, c); }
ok("読む所が変わったら、全部もらい直す（続きから再開）", (await P1(R, "p1", 0)).items.length === 3);
{ const r = await post("restart", { seat: "p2" }); const x = await P1(R, "p1", 3), y = await P2(R, "p2", 2); ok("もう一戦の知らせは、押した人にも届く", r.first && x.items.pop().t === "start" && y.items.pop().t === "start"); }
// 盤面を seats に置く前から続いている部屋（公開の直後）
if (!process.env.REST) { const R0 = R; R = hex(); await post("join", { pid: "A" }); await post("join", { pid: "B" }); globalThis.__dmlogRooms.set(`dmvs:${R}:snap:p2`, JSON.stringify({ v: 77 })); const p = await load(3), r = await p(R, "p1", 0); ok("公開の前に置いた盤面も読める", r.opp && r.opp.v === 77 && (await p(R, "p1", r.next)).opp.v === 77); await post("snap", { seat: "p2", snap: { v: 78 } }); ok("その後の新しい盤面に替わる", (await p(R, "p1", r.next)).opp.v === 78); R = R0; }
// でたらめに送って、取りこぼし・順番ちがいがないか。盤面は、いっしょに届いたメッセージより古くならない
{ let bad = 0, got = 0; for (let g = 0; g < 12; g++) { R = hex(); await post("join", { pid: "A" }); await post("join", { pid: "B" }); const poll = await load("f" + g); let since = 0, seq = 0, seen = 0, lastV = 0, stop = false;
    const send = (async () => { for (let i = 0; i < 60; i++) { const k = ++seq; await post("snap", { seat: "p2", snap: { v: k } }); if (Math.random() < 0.6) await post("send", { seat: "p2", msg: { t: "m", k } }); if (Math.random() < 0.3) await post("send", { seat: "p1", msg: { t: "me" } }); if (Math.random() < 0.5) await new Promise((r) => setTimeout(r, Math.random() * 3)); } stop = true; })();
    const take = async () => { const r = await poll(R, "p1", since); since = r.next; const v = r.opp ? r.opp.v : 0; if (v < lastV) bad++; lastV = v; for (const m of r.items) if (m.t === "m") { got++; if (m.k <= seen) bad++; seen = m.k; if (v < m.k) bad++; } };
    while (!stop) { await take(); await new Promise((r) => setTimeout(r, Math.random() * 2)); } await send; await take();
    const all = (await old("p1", 0)).items.filter((m) => m.t === "m"); if (lastV !== seq || (all.length && seen !== all[all.length - 1].k)) bad++; }
  ok(`でたらめに送っても、取りこぼし・逆もどりなし（${got}個）`, !bad && got > 200, bad); }
// 動きはじめに続けて送った盤面：間が延びている人には、途中の盤面も順に見せる
{ const { snapTrail } = await import("../src/vsPace.js"), wait = (ms) => new Promise((r) => setTimeout(r, ms)); R = hex(); await post("join", { pid: "A" }); await post("join", { pid: "B" }); const tr = snapTrail(), p = await load("t1"), q = await load("t2"); let t = 1000;
  const snd = (g, burst) => post("snap", { seat: "p2", snap: tr({ v: ++t, g }, burst, t) });
  await snd(1, -1e9); let r = await p(R, "p1", 0); const s0 = r.next; await q(R, "p1", 0); ok("ふだんは、前の盤面を付けない", r.opp.v === 1001 && !r.more && !("pv" in r.opp));
  await wait(1150); await snd(1, 1002); await snd(1, 1002); await post("send", { seat: "p2", msg: { t: "act" } }); await snd(1, 1002);
  const l = []; let c; [c, r] = await count(() => p(R, "p1", s0)); l.push(r); const c0 = c; [c, r] = await count(async () => { let x; do { x = await p(R, "p1", l[l.length - 1].next); l.push(x); } while (x.more); return x; });
  ok("途中の盤面が順に届き、メッセージは最後の盤面といっしょ。通信は増えない", l.map((x) => x.opp.v).join() === "1002,1003,1004" && l.map((x) => x.items.length).join() === "0,0,1" && c0 === 3 && c === 0 && !l.some((x) => "pv" in x.opp), [l, c0, c]);
  ok("その次からは、いつもどおり", (await p(R, "p1", r.next)).same === 1);
  await q(R, "p1", s0); await snd(1, 1002); r = await q(R, "p1", s0 + 1); ok("間が延びていない人には、最後の盤面だけ（前と同じ）", r.opp.v === 1005 && !r.more, r); }
// 見に行く間
ok("動きがある間は、いつも0.9秒", [{}, { calm: true }, { wait: true }, { idle: true }].every((x) => vsPace({ ...x, still: 4999 }) === PACE));
{ const T = [0, 6e3, 12e3, 3e4, 1e5, 1e6, 1e7]; ok("相手の番・待っている時は、どれだけ止まっても2秒まで", T.every((still) => vsPace({ still }) <= PACE_MAX && vsPace({ still, wait: true }) <= 1300)); ok("自分の番で何もない時は4秒まで、対戦の外は5秒まで", T.every((still) => vsPace({ still, calm: true }) <= 4000 && vsPace({ still, idle: true }) <= 5000)); }
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
