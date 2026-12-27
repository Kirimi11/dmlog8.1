// パスワードを自分で決める（api/unlock.js の passstart・passset）：node tools/passchange-test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
for (const k of Object.keys(process.env)) if (/^(KV_|UPSTASH_|LINE_|UNLOCK_|REPORT_|DISCORD_|VERCEL)/.test(k)) delete process.env[k];
const sha = (s) => createHash("sha256").update(s).digest("hex");
Object.assign(process.env, { LINE_CHANNEL_ACCESS_TOKEN: "t", LINE_USER_ID: "u", UNLOCK_DECK_HASH: sha("dmlog-deck:TEST-PASS"), UNLOCK_LAB_HASH: sha("dmlog-lab:TEST-PASS") });
const sent = [];
let down = false;
globalThis.fetch = async (u, o) => { assert.match(String(u), /api\.line\.me/); if (down) return { ok: false, status: 500 }; sent.push(JSON.parse(o.body).messages[0].text); return { ok: true, status: 200 }; };
const logs = [], answers = [];
for (const k of ["log", "error", "warn", "info"]) { const f = console[k]; console[k] = (...a) => (logs.push(a.join(" ")), f(...a)); }
const { default: handler, makeToken, tokenOk, derivePass } = await import("../api/unlock.js");
const mem = globalThis.__dmlogUnlock;
let ip = 0;
const call = async (body, who) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; answers.push(JSON.stringify(b)); return this; } }; await handler({ method: "POST", body, headers: { "x-real-ip": who || `3.3.${ip >> 8}.${++ip & 255}` } }, r); return r; };
const own = () => Object.fromEntries(["deck", "lab", "build", "train"].map((k) => [k, makeToken(k)])); // 全部の機能の券
const NEW = "おぼえやすい Neko-2026"; // テスト用の作りもの
const code = () => sent.at(-1).match(/(\d{6})/)[1];
const fresh = () => { for (const k of [...mem.keys()]) if (/^dmun:(send|ip|try|otp)/.test(k)) mem.delete(k); };
const open = (feature, p) => call({ op: "start", feature, code: p, tokens: { lab: makeToken("lab"), deck: makeToken("deck") } });
const change = async (feature, pass) => { const r = await call({ op: "passstart", set: { [feature]: pass }, tokens: own() }); assert.equal(r.code, 200); return call({ op: "passset", rid: r.body.rid, otp: code(), tokens: own() }); };
let ng = 0;
const t = async (n, f) => { fresh(); try { await f(); console.log("OK", n); } catch (e) { ng++; console.log("NG", n, e.message.split("\n")[0]); } };
const oldB = derivePass("build"), oldT = derivePass("train");
await t("変える前：自動のパスワードで開く", async () => { assert.equal((await open("build", oldB)).code, 200); assert.equal((await open("train", oldT)).code, 200); });
await t("全部の機能の券がある端末だけ：1つでも足りない・券なしでは始められず、何も送らない", async () => {
  const n = sent.length;
  const less = (k) => { const o = own(); delete o[k]; return o; };
  const bad = [undefined, null, "", "1", {}, [], { train: makeToken("train") }, less("lab"), less("build"), less("train"), { ...own(), build: makeToken("train") }, { ...own(), build: "1" }, { ...own(), train: makeToken("train", Date.now() - 500 * 864e5) }, makeToken("train")];
  for (const tokens of bad) for (const op of ["passstart", "passset"]) assert.equal((await call({ op, set: { build: NEW }, rid: "0".repeat(32), otp: "123456", tokens })).code, 403);
  assert.equal((await call({ op: "passstart", set: { build: NEW }, token: makeToken("train") })).code, 403, "前の版の送り方（券1つ）");
  assert.equal(sent.length, n);
  assert.equal((await call({ op: "passstart", set: { build: NEW }, tokens: less("deck") })).code, 200, "実験機能の券はデッキ機能を兼ねる");
});
await t("最初の2つ（デッキ・実験）は変えられない", async () => { for (const f of ["deck", "lab", "zzz", "constructor"]) assert.equal((await call({ op: "passstart", set: { build: NEW, [f]: NEW }, tokens: own() })).code, 400); });
await t("6文字未満だけ断る", async () => {
  for (const p of ["", "abcde", "  abcde  ", undefined, 123456, {}]) assert.equal((await call({ op: "passstart", set: { build: p }, tokens: own() })).body.error, "short");
  assert.equal((await call({ op: "passstart", set: { build: "a".repeat(101) }, tokens: own() })).body.error, "long");
  assert.equal((await call({ op: "passstart", set: { build: "aaaaaa" }, tokens: own() })).code, 200);
});
await t("コードが合うまでは変わらない・5回外すと無効", async () => {
  const r = await call({ op: "passstart", set: { build: NEW }, tokens: own() });
  const c = code(), bad = c === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await call({ op: "passset", rid: r.body.rid, otp: bad, tokens: own() })).code, 401);
  assert.equal((await call({ op: "passset", rid: r.body.rid, otp: c, tokens: own() })).code, 410);
  assert.equal(mem.get("dmun:pass:build"), undefined);
  assert.equal((await open("build", oldB)).code, 200);
});
await t("別の用のコードは通らない（開くコードで変える・変えるコードで開く）", async () => {
  const a = await open("build", oldB);
  assert.equal((await call({ op: "passset", rid: a.body.rid, otp: code(), tokens: own() })).code, 410);
  const b = await call({ op: "passstart", set: { build: NEW }, tokens: own() });
  assert.equal((await call({ op: "verify", feature: "build", rid: b.body.rid, otp: code(), tokens: { lab: makeToken("lab") } })).code, 410);
  assert.equal(mem.get("dmun:pass:build"), undefined);
});
const before = makeToken("build");
await t("変わる：新しいものだけ通る・前の自動のものは通らない・もう一方はそのまま", async () => {
  const n0 = sent.length;
  const r = await change("build", NEW);
  assert.equal(sent.length, n0 + 1, "届くのはコードの1通だけ");
  assert.deepEqual([r.code, r.body], [200, { ok: true }]);
  for (const p of [NEW, NEW.toLowerCase(), ` ${NEW} `]) assert.equal((await open("build", p)).code, 200);
  fresh();
  for (const p of [oldB, "", "ちがうもの", NEW + "x"]) assert.equal((await open("build", p)).code, 401);
  assert.equal((await open("train", oldT)).code, 200);
  assert.equal((await open("train", NEW)).code, 401);
  assert.equal((await open("deck", "TEST-PASS")).code, 200);
});
await t("新しいパスワードのあとも、開くには6桁のコードが要る・開いている端末の券はそのまま", async () => {
  const r = await open("build", NEW);
  assert.ok(!r.body.token);
  const v = await call({ op: "verify", feature: "build", rid: r.body.rid, otp: code(), tokens: { lab: makeToken("lab") } });
  assert.ok(tokenOk(v.body.token, "build") && tokenOk(before, "build"));
});
await t("もう一度変えると、1つ前に決めたものも通らない", async () => { await change("build", "べつのことば123"); assert.equal((await open("build", NEW)).code, 401); assert.equal((await open("build", "べつのことば123")).code, 200); });
await t("2ついっしょ：コードは1通で両方変わる・前のパスワードは聞かない", async () => {
  const n = sent.length;
  const r = await call({ op: "passstart", set: { build: "ふたつめB-1", train: "ふたつめT-1" }, tokens: own() });
  assert.equal(sent.length, n + 1);
  assert.match(sent.at(-1), /「CPUと構築する」と「自己対戦で鍛えるCPU」/);
  assert.equal((await call({ op: "passset", rid: r.body.rid, otp: code(), tokens: own() })).code, 200);
  assert.equal(sent.length, n + 1);
  assert.equal((await open("build", "ふたつめB-1")).code, 200);
  assert.equal((await open("train", "ふたつめT-1")).code, 200);
  fresh();
  assert.equal((await open("train", oldT)).code, 401);
  assert.equal((await open("train", "ふたつめB-1")).code, 401);
  fresh();
  assert.equal((await call({ op: "passstart", set: { build: "ながいもの123", train: "abc" }, tokens: own() })).body.error, "short", "片方が短ければ、どちらも変えない");
  for (const set of [undefined, null, {}, [], "x"]) assert.equal((await call({ op: "passstart", set, tokens: own() })).code, 400);
  mem.delete("dmun:pass:train");
});
await t("保存はハッシュだけ・毎回ちがうソルト", async () => {
  const a = mem.get("dmun:pass:build").v;
  assert.match(a, /^s1:[0-9a-f]{32}:[0-9a-f]{64}$/);
  await change("build", "べつのことば123");
  assert.notEqual(mem.get("dmun:pass:build").v, a);
});
await t("自動の送信に、決めたパスワードは出ない", async () => {
  mem.delete([...mem.keys()].find((k) => k.startsWith("dmun:passauto")) || "x");
  await call({ op: "check", tokens: {} });
  const m = sent.at(-1);
  assert.ok(/CPUと構築するのパスワード：自分で決めたもの/.test(m) && !m.includes(oldB) && m.includes(oldT));
});
await t("置き場が読めない時は、自動のパスワードに戻らない", async () => { const g = mem.get; mem.get = function (k) { if (String(k).startsWith("dmun:pass:")) throw new Error("down"); return g.call(mem, k); }; try { assert.equal((await open("build", oldB)).code, 500); } finally { delete mem.get; } });
await t("試す回数の制限は解放と同じ（15分に10回・1時間に6通）", async () => {
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await call({ op: "passset", rid: "0".repeat(32), otp: "1", tokens: own() }, "8.8.8.8")).code);
  assert.equal(codes[10], 429);
  fresh();
  const s = [];
  for (let i = 0; i < 7; i++) s.push((await call({ op: "passstart", set: { build: NEW }, tokens: own() })).code);
  assert.deepEqual(s, [200, 200, 200, 200, 200, 200, 429]);
});
await t("コードを送れない時は 502 で、変わらない", async () => { down = true; const a = mem.get("dmun:pass:build").v; assert.equal((await call({ op: "passstart", set: { build: NEW }, tokens: own() })).code, 502); down = false; assert.equal(mem.get("dmun:pass:build").v, a); });
await t("元の文字は、保存・記録・知らせ・返事のどこにもない", async () => { const all = [...logs, ...answers, ...sent, ...[...mem].flat().map((x) => JSON.stringify(x))].join("\n").normalize("NFKC").toUpperCase(); for (const p of ["NEKO-2026", "べつのことば"]) assert.ok(!all.includes(p)); });
console.log(ng ? `${ng} NG` : "passchange ALL OK");
process.exit(ng ? 1 : 0);
