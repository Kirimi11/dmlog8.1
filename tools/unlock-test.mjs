// デッキ機能・実験機能の二段階の解放（api/unlock.js）の確認。LINE には実際に送らず、送ったコードを横取りして使う
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const sha = (s) => createHash("sha256").update(s).digest("hex");
const PASS = "TEST-PASS-123";
process.env.UNLOCK_DECK_HASH = sha("dmlog-deck:" + PASS);
process.env.UNLOCK_LAB_HASH = sha("dmlog-lab:" + PASS);
process.env.LINE_CHANNEL_ACCESS_TOKEN = "t";
process.env.LINE_USER_ID = "u";
delete process.env.VERCEL;
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;

const sent = [];
globalThis.fetch = async (url, opt) => {
  assert.match(String(url), /api\.line\.me\/v2\/bot\/message\/push/);
  sent.push(JSON.parse(opt.body).messages[0].text);
  return { ok: true, status: 200, text: async () => "" };
};
const { default: handler, tokenOk, makeToken, buildPass, derivePass } = await import("../api/unlock.js");
const dp = (f) => derivePass(f);

let ip = 0;
async function call(body, who) {
  const out = {};
  const res = {
    setHeader() {},
    status(c) {
      out.status = c;
      return this;
    },
    json(j) {
      out.body = j;
      return this;
    },
  };
  await handler({ method: "POST", body, headers: { "x-real-ip": who || "1.1.1." + ++ip } }, res);
  return out;
}
let ok = 0;
const t = (name, fn) => fn().then(() => { ok++; console.log("OK " + name); }, (e) => { console.error("NG", name, e.message); process.exitCode = 1; });

await t("status", async () => {
  const r = await call({ op: "status" });
  assert.deepEqual(r.body, { deck: true, lab: true, build: true, train: true });
});
await t("パスワード違い", async () => {
  const r = await call({ op: "start", feature: "deck", code: "WRONG" });
  assert.equal(r.status, 401);
  assert.equal(sent.length, 0);
});
let token;
await t("パスワード→LINEのコード→券", async () => {
  const r = await call({ op: "start", feature: "deck", code: " test-pass-123 " });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  const otp = sent[0].match(/(\d{6})/)[1];
  assert.equal(r.body.rid.length, 32);
  const bad = await call({ op: "verify", feature: "deck", rid: r.body.rid, otp: otp === "000000" ? "111111" : "000000" });
  assert.equal(bad.status, 401);
  const wrongF = await call({ op: "verify", feature: "lab", rid: r.body.rid, otp, tokens: { deck: makeToken("deck") } });
  assert.equal(wrongF.status, 410);
  const good = await call({ op: "verify", feature: "deck", rid: r.body.rid, otp });
  assert.equal(good.status, 200);
  token = good.body.token;
  assert.ok(tokenOk(token, "deck"));
  assert.ok(!tokenOk(token, "lab"));
  const again = await call({ op: "verify", feature: "deck", rid: r.body.rid, otp });
  assert.equal(again.status, 410, "コードは使い捨て");
});
await t("券の確認・書きかえた券は通らない", async () => {
  const r = await call({ op: "check", tokens: { deck: token } });
  assert.equal(r.body.deck, true);
  assert.equal(r.body.lab, false);
  const [b, s] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ f: "lab", exp: Date.now() + 1e9, n: "x" })).toString("base64url") + "." + s;
  const r2 = await call({ op: "check", tokens: { deck: "1", lab: forged } });
  assert.equal(r2.body.deck, false);
  assert.equal(r2.body.lab, false);
  assert.ok(!tokenOk(b + ".AAAA", "deck"));
  assert.ok(!tokenOk(makeToken("deck", Date.now() - 500 * 864e5), "deck"), "期限切れ");
  const lab = await call({ op: "check", tokens: { lab: makeToken("lab") } });
  assert.equal(lab.body.deck, true, "実験機能の券でデッキ機能も開く");
});
await t("デッキ機能・実験機能は前のパスワード、CPUと構築するは別の覚えやすいパスワード", async () => {
  const bp = dp("build");
  assert.match(bp, /^[a-z]{3,9}-[a-z]{3,9}-[a-z]{3,9}-\d{2}$/);
  const before = sent.length;
  const x1 = await call({ op: "start", feature: "deck", code: bp });
  assert.equal(x1.status, 401, "構築のパスワードではデッキ機能は開かない");
  const x2 = await call({ op: "start", feature: "build", code: PASS, tokens: { lab: makeToken("lab") } });
  assert.equal(x2.status, 401, "前のパスワードでは構築は開かない");
  assert.equal(sent.length, before);
  const gone = await call({ op: "sendall", code: PASS, tokens: { deck: makeToken("deck") } });
  assert.equal(gone.status, 400, "まとめて受け取る口はない（開いた端末にパスワードの入力欄を出さない）");
});
await t("構築のパスワードは最初の確かめで1回だけ自動で LINE へ", async () => {
  const autos = () => sent.filter((m) => m.includes("DmLogのお知らせ"));
  await call({ op: "check", tokens: {} });
  await call({ op: "check", tokens: { deck: makeToken("deck") } });
  assert.equal(autos().length, 1);
  assert.ok(autos()[0].includes(dp("build")));
  assert.ok(!autos()[0].includes(PASS), "前のパスワードは書かない");
});
await t("CPUと構築する：実験機能の券＋構築のパスワード→LINEのコード", async () => {
  const before = sent.length;
  const labT = makeToken("lab");
  const no = await call({ op: "start", feature: "build", code: dp("build") });
  assert.equal(no.status, 403, "実験機能の券がないと頼めない");
  const no2 = await call({ op: "start", feature: "build", code: PASS, tokens: { lab: labT } });
  assert.equal(no2.status, 401, "実験機能のパスワードでは開かない");
  assert.equal(sent.length, before, "パスワードが合うまで LINE には送らない");
  const r = await call({ op: "start", feature: "build", code: dp("build"), tokens: { lab: labT } });
  assert.equal(r.status, 200);
  assert.match(sent[before], /CPUと構築する/);
  const otp = sent[before].match(/(\d{6})/)[1];
  const good = await call({ op: "verify", feature: "build", rid: r.body.rid, otp, tokens: { lab: labT } });
  assert.equal(good.status, 200);
  assert.ok(tokenOk(good.body.token, "build"));
  const c = await call({ op: "check", tokens: { lab: labT, build: good.body.token } });
  assert.equal(c.body.build, true);
  const c2 = await call({ op: "check", tokens: { build: good.body.token } });
  assert.equal(c2.body.build, false, "実験機能の券がなければ閉じる");
});
await t("どの解放も、パスワードが合う前に LINE に送らない", async () => {
  const before = sent.length;
  for (const f of ["deck", "lab", "build"]) {
    for (const body of [{ op: "start", feature: f }, { op: "start", feature: f, code: "WRONG" }, { op: "start", feature: f, code: "WRONG", tokens: { lab: makeToken("lab") } }, { op: "verify", feature: f, rid: "0".repeat(32), otp: "123456" }, { op: "status" }, { op: "check", tokens: {} }]) await call(body);
  }
  assert.equal(sent.length, before);
});
await t("段階的：実験機能はデッキ機能を開いた端末だけ", async () => {
  const before = sent.length;
  const r = await call({ op: "start", feature: "lab", code: PASS });
  assert.equal(r.status, 403);
  assert.equal(sent.length, before);
});
await t("コードは5回外すと使えなくなる", async () => {
  const before = sent.length;
  const r = await call({ op: "start", feature: "lab", code: PASS, tokens: { deck: makeToken("deck") } });
  const otp = sent[before].match(/(\d{6})/)[1];
  const wrong = otp === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await call({ op: "verify", feature: "lab", rid: r.body.rid, otp: wrong, tokens: { deck: makeToken("deck") } })).status, 401);
  assert.equal((await call({ op: "verify", feature: "lab", rid: r.body.rid, otp, tokens: { deck: makeToken("deck") } })).status, 410);
});
await t("同じ接続元からの試しすぎ", async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await call({ op: "start", feature: "deck", code: "WRONG" }, "9.9.9.9");
  assert.equal(last.status, 429);
});
await t("LINE へ送る回数の上限", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await call({ op: "start", feature: "deck", code: PASS });
  assert.equal(last.status, 429);
});
await t("LINE に送れないときは line", async () => {
  const keep = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 429, text: async () => "" });
  const r = await call({ op: "start", feature: "lab", code: PASS, tokens: { deck: makeToken("deck") } }, "8.8.8.8");
  globalThis.fetch = keep;
  assert.ok(r.status === 502 || r.status === 429, String(r.status));
});
await t("準備がまだの機能は off", async () => {
  delete process.env.UNLOCK_LAB_HASH;
  const r = await call({ op: "start", feature: "lab", code: PASS, tokens: { deck: makeToken("deck") } });
  assert.equal(r.status, 503);
  const s = await call({ op: "status" });
  assert.equal(s.body.lab, false);
  const c = await call({ op: "check", tokens: { lab: makeToken("lab") } });
  assert.equal(c.body.on.lab, false);
  assert.equal(s.body.deck, false, "片方だけの準備では、両方とも前のまま");
});
console.log(`unlock: ${ok}/14 OK`);
