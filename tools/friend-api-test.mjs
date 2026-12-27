// フレンド：サーバー（api/friend.js）の決まりを確かめる。データ置き場はメモリ。node tools/friend-api-test.mjs
for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "VERCEL"]) delete process.env[k];
const { default: friend, cleanName } = await import("../api/friend.js");
const { default: room } = await import("../api/room.js");
import { createHash } from "node:crypto";
let ng = 0, T = Date.parse("2026-12-27T00:00:00Z"), cnt = 0;
globalThis.__dmlogFriendNow = () => T; globalThis.__dmlogFriendCount = (c) => (cnt += c.length);
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + JSON.stringify(x)}`); };
const call = async (h, body, ip) => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return res; }, json(j) { out = JSON.parse(JSON.stringify(j)); } }; await h({ method: "POST", headers: { "x-real-ip": ip }, body }, res); return { code, ...out }; };
const key = (n) => createHash("sha256").update("dmlog-friend:" + n).digest("hex");
const P = (n) => (op, x = {}) => call(friend, { op, key: key(n), ...x }, "ip-" + n);
const store = () => JSON.stringify([...globalThis.__dmlogFriends]);
const min = (n) => (T += n * 60000);
const A = P("a"), B = P("b"), C = P("c"), X = P("x");
const newP = async (p, name) => { await p("me", { make: true }); await p("name", { name }); return (await p("me")).me.code; };
const befriend = async (p, q) => { await p("add", { code: (await q("me")).me.code }); const r = (await q("list")).req[0]; return q("ans", { id: r.id, ok: true }); };

ok("何もしていない人には、何も作らない", (await A("me")).none && (await A("tick", { st: 1 })).none && store() === "[]");
const ca = await newP(A, "ゆう"), cb = await newP(B, "たろう"), cc = await newP(C, "はな");
ok("フレンドコードは10字で、同じ人にはいつも同じ", /^[2-9A-HJ-NP-Z]{10}$/.test(ca) && (await A("me", { make: true })).me.code === ca && ca !== cb);
ok("印は、そのままの形でもフレンドコードからも、置き場に出ない", !store().includes(key("a")) && !JSON.stringify(await A("list")).includes(key("a")));
ok("名前は12字まで・見えない字は取る・空はだめ", cleanName("  a\u202eb\u200b\u0000c  d ") === "abc d" && [...cleanName("あ".repeat(50))].length === 12 && (await A("name", { name: " \u200b " })).code === 400);
ok("名前に書いた記号は、ただの字として残る", cleanName("<img src=x>") === "<img src=x>".slice(0, 12));

ok("ない・短いコード、自分のコード", (await A("add", { code: "ABCDE-FGHJK" })).error === "notfound" && (await A("add", { code: "ABC" })).error === "format" && (await A("add", { code: ca })).error === "self");
const s1 = await A("add", { code: ` ${cb.slice(0, 5).toLowerCase()}-${cb.slice(5)} ` });
ok("申請した人への返事に、相手の情報は何もない", s1.code === 200 && JSON.stringify(Object.keys(s1).sort()) === '["code","ok"]' && !JSON.stringify(await A("list")).includes("たろう"));
ok("申請しただけでは、フレンドにも相手のオンラインも見えない", (await A("list")).friends.length === 0 && (await A("list")).out.length === 1);
const r1 = (await B("tick", { st: 1 })).req[0];
ok("受けた人には、名前と届き方が見える", r1.n === "ゆう" && r1.how === "code" && Object.keys(r1).sort().join() === "at,how,id,n", r1);
const uidA = r1.id;
// ---- なりすまし・ほかの人の申請 ----
ok("ほかの人が、その申請を承認できない", (await C("ans", { id: uidA, ok: true })).code === 410 && (await A("ans", { id: uidA, ok: true })).code === 410 && (await A("list")).friends.length === 0);
ok("フレンドコード・相手の番号・印のハッシュを印のかわりにしても、入れない", (await Promise.all([ca, uidA, createHash("sha256").update("dmlog-friend-key:" + key("a")).digest("hex"), undefined, "", { a: 1 }].map((k) => call(friend, { op: "list", key: k }, "z")))).every((r) => r.code === 400 || r.none));
ok("登録していない印では、何も見えない・何もできない", (await Promise.all(["list", "tick", "add", "ans", "del", "name", "code", "inv", "hide", "undo"].map((op) => X(op, { id: uidA, code: cb, name: "x", on: 1 })))).every((r) => r.none));
ok("送られていない申請は承認できない", (await B("ans", { id: "0".repeat(24), ok: true })).code === 410);
await B("ans", { id: uidA, ok: true });
const la = await A("list"), lb = await B("list"), idB = la.friends[0].id;
ok("承認すると、お互いの一覧に出る", la.friends[0].n === "たろう" && lb.friends[0].n === "ゆう" && lb.req.length === 0 && la.out.length === 0);
ok("渡すのは、番号・名前・様子だけ", Object.keys(la.friends[0]).sort().join() === "id,n,s");
ok("申請した人に「フレンドになった」が1回届く", (await A("tick", { st: 1 })).ok[0].n === "たろう" && (await A("tick", { st: 1, seen: [idB] })).ok.length === 0 && (await A("tick", { st: 1 })).ok.length === 0);
// ---- オンライン ----
await B("tick", { st: 1 }); ok("オンライン", (await A("list")).friends[0].s === 1);
await B("tick", { st: 2 }); ok("対戦中", (await A("list")).friends[0].s === 2 && (await A("inv", { id: idB })).error === "busy");
await B("tick", { st: 1, end: 1 }); ok("対戦が終わるとオンラインにもどる", (await A("list")).friends[0].s === 1);
min(3); ok("開いていなければオフライン", (await A("list")).friends[0].s === 0);
await B("hide", { on: true }); await B("tick", { st: 1 }); await B("list"); await B("tick", { st: 2 });
ok("オンラインを見せない設定：何をしていてもオフライン。招待しても、対戦中かどうかが分からない", (await A("list")).friends[0].s === 0 && (await A("inv", { id: idB })).iid);
await B("hide", { on: false }); await B("tick", { st: 1 }); min(5); await B("tick", { st: 1 });
// ---- 招待 ----
ok("フレンドでない人は招待できない・申請中も招待できない", (await C("inv", { id: idB })).code === 403 && (await A("inv", { id: "0".repeat(24) })).code === 403);
let v = await A("inv", { id: idB }), got = (await B("tick", { st: 1 })).inv;
ok("招待が1つ届く。部屋の合言葉は、受けるまで渡さない", got.length === 1 && got[0].n === "ゆう" && got[0].iid === v.iid && !/pass|fr-/.test(JSON.stringify([v, got])));
ok("ほかの人は、招待に答える・のぞく・やめることができない", (await C("ians", { iid: v.iid, a: "ok" })).code === 410 && (await C("iwait", { iid: v.iid })).code === 410 && (await C("istop", { iid: v.iid })).code === 410 && (await A("ians", { iid: v.iid, a: "ok" })).code === 410 && (await A("iwait", { iid: v.iid })).st === "wait");
let y = await B("ians", { iid: v.iid, a: "ok" });
ok("受けると、2人に同じ部屋の合言葉が届く", /^fr-[0-9a-f]{32}$/.test(y.pass) && (await A("iwait", { iid: v.iid })).pass === y.pass);
ok("2台目の端末では、もう答えられない。招待も消える", (await B("ians", { iid: v.iid, a: "ok" })).code === 410 && (await B("tick", { st: 1 })).inv.length === 0);
v = await A("inv", { id: idB }); await B("ians", { iid: v.iid, a: "no" }); ok("断ると、送った人に伝わる", (await A("iwait", { iid: v.iid })).st === "no");
v = await A("inv", { id: idB }); await A("istop", { iid: v.iid }); ok("やめると、相手からも消え、受けられない", (await B("tick", { st: 1 })).inv.length === 0 && (await B("ians", { iid: v.iid, a: "ok" })).code === 410);
v = await A("inv", { id: idB }); min(1.6); ok("90秒で切れる", (await A("iwait", { iid: v.iid })).st === "end" && (await B("tick", { st: 1 })).inv.length === 0 && (await B("ians", { iid: v.iid, a: "ok" })).code === 410);
await A("inv", { id: idB }); v = await A("inv", { id: idB }); ok("続けて送っても、相手に出る招待は1つ", (await B("tick", { st: 1 })).inv.map((x) => x.iid).join() === v.iid);
min(6);
for (const both of [false, true, true, true, true, true]) { // 同時に招待し合う：順番・重なり方がちがっても、同じ部屋になる
  const [p, q] = both ? await Promise.all([A("inv", { id: idB }), B("inv", { id: uidA })]) : [await A("inv", { id: idB }), await B("inv", { id: uidA })];
  const pa = p.pass || (await A("iwait", { iid: p.iid })).pass, pb = q.pass || (await B("iwait", { iid: q.iid })).pass;
  ok(`同時に招待し合うと、同じ部屋に入る（${both ? "同時" : "順に"}）`, pa && pa === pb && !(await A("tick", { st: 1 })).inv.length && !(await B("tick", { st: 1 })).inv.length, [p, q]);
  min(6);
}
for (let i = 0; i < 12; i++) await A("inv", { id: idB }); ok("招待の送りすぎは止める", (await A("inv", { id: idB })).error === "limit"); min(6);
// ---- 断る・外す ----
await C("add", { code: ca }); let q1 = (await A("list")).req[0]; await A("ans", { id: q1.id, ok: false });
ok("断っても、相手には分からない", (await C("list")).out.length === 1 && !JSON.stringify(await C("list")).includes("ゆう"));
const again = await C("add", { code: ca }); ok("断った相手からは、もう届かない。返事は同じ", again.code === 200 && again.ok && !again.friend && (await A("list")).req.length === 0);
await C("undo", { k: (await C("list")).out[0].k }); await C("add", { code: ca }); ok("取り消して送り直しても届かない", (await A("list")).req.length === 0);
min(31 * 1440); await A("me"); await C("me"); await C("add", { code: ca }); ok("30日たてば届く", (await A("list")).req.length === 1); await A("ans", { id: (await A("list")).req[0].id, ok: false });
await A("add", { code: cc }); ok("断った人の方から申請すれば、相手に届く", (await C("list")).req[0].n === "ゆう");
await C("add", { code: ca }); ok("お互いに申請したら、すぐフレンド", (await C("list")).friends.length === 1 && (await A("list")).friends.length === 2 && (await C("list")).req.length === 0);
const idC = (await A("list")).friends.find((x) => x.n === "はな").id;
ok("ほかの人のフレンドを外せない", (await B("del", { id: idC })).ok && (await A("list")).friends.length === 2 && (await C("list")).friends.length === 1);
await A("del", { id: idC }); ok("外すと、お互いの一覧から消え、招待もできない", (await A("list")).friends.length === 1 && (await C("list")).friends.length === 0 && (await C("inv", { id: uidA })).code === 403);
// ---- 名前・コード ----
await A("name", { name: "ゆうた" }); ok("名前を変えると、フレンドの一覧も変わる", (await B("list")).friends[0].n === "ゆうた");
const ca2 = (await A("code")).code_ || (await A("me")).me.code; ok("コードを作り直すと、前のコードは使えない。フレンドはそのまま", ca2 !== ca && (await C("add", { code: ca })).error === "notfound" && (await A("list")).friends.length === 1);
// ---- 回数 ----
for (let i = 0; i < 12; i++) await X("me"); const Z = P("z"); await newP(Z, "ぜ");
const codes = []; for (let i = 0; i < 11; i++) codes.push((await Z("add", { code: "ABCDEFGHJ" + "23456789ABC"[i] })).error);
ok("コードを続けて試すと止まる（10分に10回）", codes.slice(0, 10).every((x) => x === "notfound") && codes[10] === "limit", codes); min(11);
const many = []; for (let i = 0; i < 22; i++) many.push((await call(friend, { op: "me", make: true, key: key("m" + i) }, "same")).code);
ok("同じ所から、続けてたくさん作れない（1時間に20人）", many.slice(0, 20).every((x) => x === 200) && many[21] === 429, many);
{ const D = P("d"); const cd = await newP(D, "で"); for (let i = 0; i < 34; i++) await call(friend, { op: "me", make: true, key: key("n" + i) }, "ip" + i), await call(friend, { op: "name", name: "n" + i, key: key("n" + i) }, "ip" + i), await call(friend, { op: "add", code: cd, key: key("n" + i) }, "ip" + i);
  ok("届いてたまる申請は30件まで", (await D("list")).req.length === 30); }
// ---- 対戦している相手 ----
const R = "cd".repeat(32), rp = (op, x) => call(room, { op, room: R, ...x }), D2 = P("e"), E2 = P("f"); await rp("join", { pid: "PE" });
await newP(D2, "えい");
ok("相手がいなければ申請できない", (await D2("rask", { room: R, seat: "p1", pid: "PE" })).error === "alone"); await rp("join", { pid: "PF" });
ok("席の持ち主でなければ、申請も受け取りもできない", (await D2("rask", { room: R, seat: "p1", pid: "PF" })).code === 403 && (await C("rget", { room: R, seat: "p2", pid: "PX" })).code === 403 && (await C("rask", { room: R, seat: "p2" })).code === 400);
ok("申請がなければ、何も届かない", !(await E2("rget", { room: R, seat: "p2", pid: "PF" })).req);
const k1 = await D2("rask", { room: R, seat: "p1", pid: "PE" }), log = JSON.stringify([...globalThis.__dmlogRooms].filter(([k]) => k.endsWith(":log")));
ok("部屋には「申請が来た」とだけ出る（名前・番号・コードは出ない）", k1.ok && /"t\\*":\\*"fr/.test(log) && !/えい/.test(log) && !log.includes((await D2("me")).me.code));
const g = await E2("rget", { room: R, seat: "p2", pid: "PF" });
ok("相手に届く。フレンドコードがなかった人にも", g.req.n === "えい" && g.req.how === "vs");
ok("名前がなければ、承認の時に決める", (await E2("ans", { id: g.req.id, ok: true })).error === "name" && (await E2("ans", { id: g.req.id, ok: true, name: "えふ" })).ok);
ok("申請した人に、フレンドになった事だけが分かる", (await D2("rask", { room: R, seat: "p1", pid: "PE" })).friend === true && (await D2("list")).friends[0].n === "えふ");
ok("もうフレンドの相手に申請しても、二重に届かない", (await E2("rget", { room: R, seat: "p2", pid: "PF" })).friend && !(await E2("list")).req.length);
// ---- 引き継ぎ ----
const A2 = P("a2"); // 新しい引き継ぎコード（同じ端末・または引き継いだ端末）
ok("引き継ぎコードが同じ端末では、同じコードとフレンド", (await P("a")("list")).friends.length === 1);
await A2("link", { from: key("a"), drop: true });
ok("引き継ぎコードを作り直しても、フレンドコード・フレンドが続き、前の印では入れない", (await A2("me")).me.code === ca2 && (await A2("list")).friends[0].n === "たろう" && (await A("me")).none);
const M = P("m"), cm = await newP(M, "もと"); await befriend(M, B); await befriend(M, C); await C("add", { code: cb }); await Z("add", { code: cm });
const before = store(); const ch = await A2("link", { from: key("m") });
ok("引き継いだ先にもフレンドコードがある時は、変えずに聞く", ch.choose.from.code === cm && ch.choose.key.code === ca2 && ch.choose.from.friends === 2 && store().length >= before.length - 60 && (await M("me")).me.code === cm);
await A2("link", { from: key("m"), use: "from" });
const lm = await A2("list");
ok("選んだコードになり、フレンドも申請も両方残る。同じ人は2つにならない", lm.me.code === cm && lm.friends.map((x) => x.n).sort().join() === "たろう,はな" && lm.req.some((x) => x.n === "ぜ"), lm);
ok("選ばなかったコードは使えない。前の端末も、同じ物を見る", (await Z("add", { code: ca2 })).error === "notfound" && (await M("me")).me.code === cm);
ok("フレンドの側も、1人にまとまる", (await B("list")).friends.filter((x) => x.n === "もと").length === 1 && (await B("list")).friends.every((x) => x.n !== "ゆうた"), await B("list"));
const inv2 = await A2("inv", { id: (await A2("list")).friends.find((x) => x.n === "たろう").id }); ok("まとめた後も招待できる", (await B("tick", { st: 1 })).inv[0].iid === inv2.iid);
ok("前の印を知らない人は、つなげない", (await X("link", { from: key("nobody") })).none && (await X("me")).none);
// ---- 通信の回数 ----
cnt = 0; await A2("tick", { st: 1 }); const t1 = cnt; cnt = 0; await A2("tick", { st: 2, slow: true }); const t2 = cnt; cnt = 0; await A2("list"); const t3 = cnt; cnt = 0; await A2("tick", { st: 1, on: 0 }); const t4 = cnt;
ok("見に行く回数：同じ端末の続きは2、オンラインの印がまだ残っていれば1", t2 === 2 && t4 === 1, [t2, t4]);
ok(`置き場を使う回数：はじめに見に行く1回で3、一覧で${t3}（フレンドの人数で増えない）`, t1 === 3 && t3 <= 7, [t1, t2, t3]);
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
