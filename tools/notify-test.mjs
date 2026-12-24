// 解放の6けたのコードの送り先（api/_notify.js・api/unlock.js）：Discord あり・なし・送れない時（node tools/notify-test.mjs）
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
for (const k of Object.keys(process.env)) if (/^(KV_|UPSTASH_|LINE_|UNLOCK_|REPORT_|DISCORD_|VERCEL)/.test(k)) delete process.env[k];
const sha = (s) => createHash("sha256").update(s).digest("hex");
const HK = "https://discord.com/api/webhooks/" + "1".repeat(18) + "/" + "TESTTOKEN_".repeat(4); // 作りものの値
const LINE = { LINE_CHANNEL_ACCESS_TOKEN: "t", LINE_USER_ID: "u" };
process.env.UNLOCK_DECK_HASH = sha("dmlog-deck:TEST-PASS");
process.env.UNLOCK_LAB_HASH = sha("dmlog-lab:TEST-PASS");
let sent = [], down = null;
globalThis.fetch = async (u, o) => {
  const d = String(u).startsWith("https://discord.com/");
  if (!d) assert.match(String(u), /^https:\/\/api\.line\.me\//);
  if (d) assert.equal(o.redirect, "error");
  if (d && down === "throw") throw new Error("fetch failed " + u);
  const b = JSON.parse(o.body);
  if (d) assert.deepEqual(b.allowed_mentions, { parse: [] });
  if (d ? down === "404" : down === "all") return { ok: false, status: 404 };
  if (d && down === "all") return { ok: false, status: 500 };
  sent.push([d ? "discord" : "line", d ? b.content : b.messages[0].text]);
  return { ok: true, status: 200 };
};
const logs = [];
for (const k of ["log", "error", "warn", "info"]) { const f = console[k]; console[k] = (...a) => (logs.push(a.join(" ")), f(...a)); }
const { default: handler } = await import("../api/unlock.js");
let ip = 0;
const call = async (body) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await handler({ method: "POST", body, headers: { "x-real-ip": `2.2.2.${++ip}` } }, r); return r; };
const start = async (env, dn = null) => {
  for (const k of ["DISCORD_WEBHOOK_URL", ...Object.keys(LINE), "REPORT_NOTIFY"]) delete process.env[k];
  Object.assign(process.env, env);
  globalThis.__dmlogUnlock.clear();
  sent = [];
  down = dn;
  return call({ op: "start", feature: "deck", code: "test-pass" });
};
let ng = 0;
const t = async (n, f) => { try { await f(); console.log("OK", n); } catch (e) { ng++; console.log("NG", n, e.message); } };
const okVia = async (r, via) => {
  assert.equal(r.code, 200);
  assert.equal(r.body.via, via);
  assert.deepEqual(sent.map((x) => x[0]), [via]);
  const otp = sent[0][1].match(/(\d{6})/)[1];
  assert.ok(!JSON.stringify(r.body).includes(otp) && !JSON.stringify(r.body).includes("TESTTOKEN"));
  const v = await call({ op: "verify", feature: "deck", rid: r.body.rid, otp });
  assert.ok(v.code === 200 && v.body.token, "届いたコードで開く");
  assert.equal((await call({ op: "verify", feature: "deck", rid: r.body.rid, otp })).code, 410, "使い捨てのまま");
  assert.ok(!logs.some((l) => l.includes(otp) || l.includes("TESTTOKEN")), "記録に出ない");
};
await t("Discord があれば Discord だけに送る", async () => okVia(await start({ ...LINE, DISCORD_WEBHOOK_URL: HK }), "discord"));
await t("Discord がなければ LINE", async () => okVia(await start(LINE), "line"));
await t("Discord の URL の形がおかしければ LINE", async () => okVia(await start({ ...LINE, DISCORD_WEBHOOK_URL: "https://evil.com/api/webhooks/1/2" }), "line"));
await t("Discord に送れない時（消した・つながらない）は LINE", async () => { for (const d of ["404", "throw"]) await okVia(await start({ ...LINE, DISCORD_WEBHOOK_URL: HK }, d), "line"); });
await t("報告だけの設定（REPORT_NOTIFY=off）はコードに効かない", async () => okVia(await start({ ...LINE, DISCORD_WEBHOOK_URL: HK, REPORT_NOTIFY: "off" }), "discord"));
await t("Discord だけでも使える", async () => okVia(await start({ DISCORD_WEBHOOK_URL: HK }), "discord"));
await t("どちらにも送れなければ、コードは無効になり 502", async () => {
  const r = await start({ ...LINE, DISCORD_WEBHOOK_URL: HK }, "all");
  assert.equal(r.code, 502);
  assert.deepEqual(r.body, { error: "line" });
  assert.ok(![...globalThis.__dmlogUnlock.keys()].some((k) => k.startsWith("dmun:otp:")));
});
await t("パスワードが違えば、どこにも送らない", async () => {
  await start(LINE);
  sent = [];
  process.env.DISCORD_WEBHOOK_URL = HK;
  assert.equal((await call({ op: "start", feature: "deck", code: "x" })).code, 401);
  assert.equal(sent.length, 0);
});
console.log(ng ? `${ng} NG` : "notify ALL OK");
process.exit(ng ? 1 : 0);
