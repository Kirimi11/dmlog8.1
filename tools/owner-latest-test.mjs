// 持ち主の条件＝パスワード機能を全部開いていること（src/unlockList.js）：一覧に1つ足すと、それも条件に入ること（node tools/owner-latest-test.mjs）
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
for (const k of Object.keys(process.env)) if (/^(KV_|UPSTASH_|LINE_|UNLOCK_|REPORT_|DISCORD_|VERCEL)/.test(k)) delete process.env[k];
const sha = (s) => createHash("sha256").update(s).digest("hex");
Object.assign(process.env, { LINE_CHANNEL_ACCESS_TOKEN: "t", LINE_USER_ID: "u", UNLOCK_DECK_HASH: sha("a"), UNLOCK_LAB_HASH: sha("b") });
const sent = [];
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
let ip = 0;
const run = async (h, body) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await h({ method: "POST", body, headers: { "x-real-ip": `4.4.4.${++ip}` } }, r); return r; };
const L = await import("../src/unlockList.js");
const nowOwner = L.ownerKey();
const oldNames = L.UNLOCKS.map((x) => x.key);
const added = process.argv[2] === "added"; // 1つ足した時（別の node で動かす）
if (added) L.UNLOCKS.push({ key: "zz1", name: "あたらしい機能", needs: "lab", derived: true });
const { default: unlock, makeToken, tokenOk, derivePass } = await import("../api/unlock.js");
const { default: report } = await import("../api/report.js");
globalThis.fetch = async (u, o) => {
  if (String(u).includes("line.me")) return sent.push(JSON.parse(o.body).messages[0].text), { ok: true };
  const r = await run(u === "/api/report" ? report : unlock, JSON.parse(o.body));
  return { status: r.code, json: async () => r.body };
};
const C = await import("../src/cpuLock.js");
const A = await import("../src/report/api.js");
let ng = 0;
const t = async (n, f) => { try { await f(); console.log("OK", n); } catch (e) { ng++; console.log("NG", n, String(e.message).split("\n")[0]); } };
// その段階までを開いた端末にする
const device = (keys) => { store.clear(); for (const k of keys) { store.set(k === "lab" ? "dmlog_lab" : `dmlog_${k}_on`, "1"); store.set(`dmlog_unlock_${k}`, makeToken(k)); } };
const newest = L.ownerKey();
const older = L.unlockKeys().filter((k) => k !== newest);
const tag = added ? "1つ足した時：" : "いま：";
if (!added) {
  await t("いちばん新しいのは「自己対戦で鍛えるCPU」", () => assert.equal(nowOwner, "train"));
  await t("一覧に足していないうちは、前からの順のまま", () => assert.deepEqual(oldNames, ["deck", "lab", "build", "train"]));
} else await t("足した機能がいちばん新しい", () => assert.equal(newest, "zz1"));
await t(tag + "全部開いた端末は、画面も出てサーバーも通る", async () => {
  device(L.unlockKeys());
  assert.equal(C.ownerOn(), true);
  assert.ok((await A.listReports()).items);
  assert.ok((await C.startPassChange({ [newest]: "test-word-1" })).rid);
});
await t(tag + "1つでも開いていない端末は、画面に出ず、サーバーも断る", async () => {
  const keys = L.unlockKeys();
  // 開いた機能の組み合わせを全部ためす（全部そろった時と、実験機能の券がデッキ機能を兼ねる時だけ通る）
  for (let m = 0; m < 2 ** keys.length; m++) {
    const on = keys.filter((_, i) => m & (2 ** i));
    device(on);
    const all = keys.every((k) => on.includes(k) || (k === "deck" && on.includes("lab")));
    const tokens = Object.fromEntries(on.map((k) => [k, makeToken(k)]));
    assert.equal(C.ownerOn(), all, on.join());
    const codes = async (h, ops, more) => { for (const op of ops) { globalThis.__dmlogUnlock.clear(); assert.equal((await run(h, { op, tokens, ...more })).code === 403, !all, `${op} ${on}`); } };
    await codes(report, ["list", "get", "set"], { id: "0".repeat(16), st: "skip" });
    await codes(unlock, ["passstart", "passset"], { set: { build: "test-word-1" }, rid: "0".repeat(32), otp: "123456" });
    if (!all) {
      assert.equal((await A.listReports()).error, "owner");
      assert.equal((await C.startPassChange({ build: "test-word-1" })).error, "need");
    }
  }
  // 券のない前の記録だけの端末には出さない
  for (const k of keys.filter((x) => x !== "deck")) { device(keys); store.delete(`dmlog_unlock_${k}`); assert.equal(C.ownerOn(), false, k); }
});
await t(tag + "端末の記録だけ書きかえても、起動時の確かめで閉じる", async () => {
  device(older);
  store.set(`dmlog_${newest}_on`, "1");
  store.set(`dmlog_unlock_${newest}`, makeToken(older.at(-1)));
  await C.checkUnlocks();
  assert.equal(C.ownerOn(), false);
  assert.equal(C.labOn(), true);
});
await t(tag + "ほかの機能（自己対戦など）と報告を送ることは、古い段階のまま使える", async () => {
  device(["deck", "lab", "build", "train"]);
  await C.checkUnlocks();
  assert.ok(C.deckOn() && C.labOn() && C.buildOn() && C.trainOn());
  assert.ok((await A.sendReport({ kind: "view", text: "見本", board: "", errors: [], last: [] })).ok);
});
if (added) {
  await t("足した機能のパスワードは持ち主に1回だけ届き、それで開けば持ち主の画面が使える", async () => {
    globalThis.__dmlogUnlock.clear();
    sent.length = 0;
    device(["deck", "lab", "build", "train"]);
    for (let i = 0; i < 3; i++) await C.checkUnlocks();
    const m = sent.filter((x) => x.includes("あたらしい機能のパスワード："));
    assert.equal(m.length, 1);
    assert.ok(m[0].includes(derivePass("zz1")) && !m[0].includes(derivePass("train")));
    const s = await C.startBuildUnlock(derivePass("zz1"), "zz1");
    assert.ok(s.rid, JSON.stringify(s));
    assert.ok((await C.finishBuildUnlock(s.rid, sent.at(-1).match(/(\d{6})/)[1], "zz1")).ok);
    assert.equal(C.ownerOn(), true);
    assert.ok((await A.listReports()).items);
    assert.ok(tokenOk(store.get("dmlog_unlock_zz1"), "zz1"));
  });
  await t("足した機能も「パスワードを変える」で決められる", async () => {
    const r = await C.startPassChange({ zz1: "test-word-9" });
    assert.ok((await C.finishPassChange(r.rid, sent.at(-1).match(/(\d{6})/)[1])).ok);
    assert.equal((await C.startBuildUnlock(derivePass("zz1"), "zz1")).error, "code");
    assert.ok((await C.startBuildUnlock("test-word-9", "zz1")).rid);
  });
} else {
  const { spawnSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "added"], { encoding: "utf8", timeout: 60000 });
  process.stdout.write(r.stdout + r.stderr);
  if (r.status) ng++;
  await t("条件に機能の名前を直に書いていない", async () => {
    const fs = await import("node:fs");
    for (const f of ["api/report.js", "src/report/api.js", "src/report/ReportInbox.jsx", "src/PassChange.jsx"]) assert.ok(!/["'`_]train\b/.test(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8")), f);
  });
}
console.log(ng ? `${ng} NG` : `owner-latest ALL OK${added ? "（足した時）" : ""}`);
process.exit(ng ? 1 : 0);
