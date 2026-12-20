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
  assert.deepEqual(r.body, { deck: true, lab: true, build: true });
});
await t("パスワード違い", async () => {
  const r = await call({ op: "start", feature: "deck", code: "WRONG" });
  assert.equal(r.status, 401);
  assert.equal(sent.length, 0);
});
let token;
await t("パスワード→LINEのコード→券", async () => {
  const r = await call({ op: "start", feature: "deck", code: " " + dp("deck").toUpperCase().replace(/-/g, " ") + " " });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  const otp = sent[0].match(/(\d{6})/)[1];
  assert.equal(r.body.rid.length, 32);
  const bad = await call({ op: "verify", feature: "deck", rid: r.body.rid, otp: otp === "000000" ? "111111" : "000000" });
  assert.equal(bad.status, 401);
  const wrongF = await call({ op: "verify", feature: "lab", rid: r.body.rid, otp });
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
await t("新しいパスワード：覚えやすい形・3つとも別・前のパスワードでは開かない", async () => {
  const ps = ["deck", "lab", "build"].map(dp);
  ps.forEach((p) => assert.match(p, /^[a-z]{3,9}-[a-z]{3,9}-[a-z]{3,9}-\d{2}$/));
  assert.equal(new Set(ps).size, 3);
  assert.ok(!ps.some((p) => /test|pass/i.test(p)));
  const before = sent.length;
  const old = await call({ op: "start", feature: "deck", code: PASS });
  assert.equal(old.status, 401, "前のパスワードでは開かない");
  const crossed = await call({ op: "start", feature: "deck", code: dp("lab") });
  assert.equal(crossed.status, 401, "ほかの機能のパスワードでは開かない");
  assert.equal(sent.length, before);
});
await t("まとめて受け取る：開いた端末＋今のパスワードが合ったときだけ、3つを1通で（1日1回）", async () => {
  const before = sent.length;
  const no1 = await call({ op: "sendall", code: dp("deck") });
  assert.equal(no1.status, 403, "開いていない端末からは送らない");
  const no2 = await call({ op: "sendall", tokens: { deck: makeToken("deck") } });
  assert.equal(no2.status, 401, "パスワードなしでは送らない");
  const no3 = await call({ op: "sendall", code: "WRONG", tokens: { deck: makeToken("deck") } });
  assert.equal(no3.status, 401);
  assert.equal(sent.length, before, "ここまで LINE は鳴らない");
  const ok = await call({ op: "sendall", code: PASS, tokens: { deck: makeToken("deck") } });
  assert.equal(ok.status, 200, "前のパスワードでも受け取れる");
  const msg = sent[before];
  ["deck", "lab", "build"].forEach((f) => assert.ok(msg.includes(dp(f)), f));
  const again = await call({ op: "sendall", code: dp("lab"), tokens: { lab: makeToken("lab") } });
  assert.equal(again.status, 429);
  assert.equal(again.body.error, "passlimit");
  assert.equal(sent.length, before + 1);
});
await t("新しいパスワードは最初の確かめで1回だけ自動で LINE へ", async () => {
  const before = sent.length;
  await call({ op: "check", tokens: {} });
  await call({ op: "check", tokens: {} });
  await call({ op: "check", tokens: { deck: makeToken("deck") } });
  // 自動の1通（前のテストの確かめで送られている）＋「まとめて受け取る」の1通だけ
  assert.equal(sent.filter((m) => m.includes("DmLogのパスワード")).length, 2);
  assert.equal(sent.length, before, "2回目からは送らない");
});
await t("CPUと構築する：実験機能の券＋構築のパスワード→LINEのコード", async () => {
  const before = sent.length;
  const labT = makeToken("lab");
  const gone = await call({ op: "sendpass", feature: "build", code: dp("lab"), tokens: { lab: labT } });
  assert.equal(gone.status, 400, "構築だけを送る口はない");
  const no = await call({ op: "start", feature: "build", code: dp("build") });
  assert.equal(no.status, 403, "実験機能の券がないと頼めない");
  const no2 = await call({ op: "start", feature: "build", code: dp("lab"), tokens: { lab: labT } });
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
    for (const body of [{ op: "start", feature: f }, { op: "start", feature: f, code: "WRONG" }, { op: "start", feature: f, code: "WRONG", tokens: { lab: makeToken("lab") } }, { op: "sendall" }, { op: "sendall", code: "WRONG", tokens: { lab: makeToken("lab") } }, { op: "verify", feature: f, rid: "0".repeat(32), otp: "123456" }, { op: "status" }, { op: "check", tokens: {} }]) await call(body);
  }
  assert.equal(sent.length, before);
});
await t("コードは5回外すと使えなくなる", async () => {
  const before = sent.length;
  const r = await call({ op: "start", feature: "lab", code: dp("lab") });
  const otp = sent[before].match(/(\d{6})/)[1];
  const wrong = otp === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await call({ op: "verify", feature: "lab", rid: r.body.rid, otp: wrong })).status, 401);
  assert.equal((await call({ op: "verify", feature: "lab", rid: r.body.rid, otp })).status, 410);
});
await t("同じ接続元からの試しすぎ", async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await call({ op: "start", feature: "deck", code: "WRONG" }, "9.9.9.9");
  assert.equal(last.status, 429);
});
await t("LINE へ送る回数の上限", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await call({ op: "start", feature: "deck", code: dp("deck") });
  assert.equal(last.status, 429);
});
await t("LINE に送れないときは line", async () => {
  const keep = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 429, text: async () => "" });
  const r = await call({ op: "start", feature: "lab", code: dp("lab") }, "8.8.8.8");
  globalThis.fetch = keep;
  assert.ok(r.status === 502 || r.status === 429, String(r.status));
});
await t("準備がまだの機能は off", async () => {
  delete process.env.UNLOCK_LAB_HASH;
  const r = await call({ op: "start", feature: "lab", code: dp("lab") });
  assert.equal(r.status, 503);
  const s = await call({ op: "status" });
  assert.equal(s.body.lab, false);
  const c = await call({ op: "check", tokens: { lab: makeToken("lab") } });
  assert.equal(c.body.on.lab, false);
  assert.equal(s.body.deck, false, "片方だけの準備では、両方とも前のまま");
});
console.log(`unlock: ${ok}/14 OK`);
