// 引き継ぎコードのサーバー（api/sync.js）のテスト：node tools/sync-api-test.mjs
// 置き場はメモリ（KV の環境変数がない時）。書く・読む・前の値が変わっていたら書かない（409）・大きい値・回数の制限
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.VERCEL;
const { default: handler, PART } = await import(new URL("../api/sync.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const call = (body, method = "POST") => new Promise((resolve) => {
  const res = { code: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
  handler({ method, body: JSON.stringify(body) }, res);
});
const id = "a".repeat(64);
const id2 = "b".repeat(64);

ok((await call({ op: "ping" })).code === 200, "ping");
ok((await call({ op: "list", id: "short" })).code === 400, "id が正しくなければ 400");
ok((await call({}, "GET")).code === 405, "POST だけ");
let r = await call({ op: "list", id, since: 0 });
ok(r.j.ver === 0 && !Object.keys(r.j.items).length, "はじめは空");
r = await call({ op: "put", id, key: "matches", base: null, h: "h1", n: 1, data: "[1]" });
ok(r.code === 200 && r.j.ver === 1, "書ける");
r = await call({ op: "list", id, since: 0 });
ok(r.j.ver === 1 && r.j.items.matches.h === "h1", "一覧に出る");
ok(!Object.keys((await call({ op: "list", id, since: 1 })).j.items).length, "since より新しいものだけ");
ok(!(await call({ op: "list", id: id2, since: 0 })).j.ver, "ほかのコードからは見えない");
r = await call({ op: "get", id, key: "matches", i: 0 });
ok(r.j.data === "[1]" && r.j.h === "h1", "読める");
r = await call({ op: "put", id, key: "matches", base: "h0", h: "h2", n: 1, data: "[2]" });
ok(r.code === 409 && r.j.conflict && r.j.cur.h === "h1", "前の値が変わっていたら書かない（409 といまの値）");
r = await call({ op: "put", id, key: "matches", base: "h1", h: "h2", n: 1, data: "[2]" });
ok(r.code === 200 && r.j.ver === 2, "前の値どおりなら書ける");
// 大きい値（3つに分ける）
const P = "x".repeat(PART);
await call({ op: "part", id, up: "up12345678", i: 0, data: P });
await call({ op: "part", id, up: "up12345678", i: 1, data: P });
r = await call({ op: "put", id, key: "tournament_photos", base: null, h: "hb", n: 3, up: "up12345678", data: "yz" });
ok(r.code === 200, "大きい値を分けて書ける");
const g = await Promise.all([0, 1, 2].map((i) => call({ op: "get", id, key: "tournament_photos", i })));
ok(g.map((x) => x.j.data).join("") === P + P + "yz", "分けた値を読むと元どおり");
r = await call({ op: "put", id, key: "tournament_photos", base: "hb", h: "hc", n: 2, up: "nope0000", data: "q" });
ok(r.code === 409 && r.j.error === "parts", "途中の部分がなければ 409（送り直し）");
ok((await call({ op: "put", id, key: "x", base: null, h: "h", n: 1, data: "y".repeat(PART + 1) })).code === 400, "1回で送れる字数に上限");
r = await call({ op: "del", id, key: "matches", base: "h2" });
ok(r.code === 200, "消した印を置ける");
r = await call({ op: "list", id, since: 2 });
ok(r.j.items.matches && r.j.items.matches.del, "消した印が一覧に出る");
const S = await import(new URL("../src/cloud/syncCore.js", import.meta.url).href);
ok(S.CHUNK === PART, "端末の分け方とサーバーの上限が同じ");
// 全部消す
r = await call({ op: "wipe", id });
ok(r.code === 200, "全部消せる");
r = await call({ op: "list", id, since: 0 });
ok(!r.j.ver && !Object.keys(r.j.items).length, "消したら空");
ok((await call({ op: "get", id, key: "tournament_photos", i: 1 })).j.data == null, "分けた部分も消える");
// 回数の制限
let last;
for (let i = 0; i < 125; i++) last = await call({ op: "put", id: id2, key: "k" + (i % 3), base: null, h: "h" + i, n: 1, data: "1" });
ok(last.code === 429 || last.code === 409, "1分に送れる回数に上限");

console.log(fail ? `NG ${fail}` : "すべてOK");
process.exit(fail ? 1 : 0);
