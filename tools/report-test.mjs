// 不具合の報告（src/report・api/report.js・api/_oidc.js・tools/reports-repo/sync.mjs）：node tools/report-test.mjs
import assert from "node:assert/strict";
import { generateKeyPairSync, sign as rsaSign } from "node:crypto";
for (const k of Object.keys(process.env)) if (/^(KV_|UPSTASH_|LINE_|UNLOCK_|REPORT_|DISCORD_|VERCEL)/.test(k)) delete process.env[k];
process.env.LINE_CHANNEL_ACCESS_TOKEN = "x";
process.env.LINE_USER_ID = "u";
const sent = [];
let discordDown = false;
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" };
globalThis.fetch = async (u, o) => {
  if (String(u).includes("jwks")) return { ok: true, json: async () => ({ keys: [jwk] }) };
  if (String(u).includes("api.line.me")) return sent.push(JSON.parse(o.body).messages[0].text), { ok: true };
  if (String(u).includes("discord")) assert.equal(o.redirect, "error");
  if (String(u).includes("discord") && discordDown) return { ok: false, status: 404 };
  if (String(u).includes("discord")) return sent.push("D:" + JSON.stringify(JSON.parse(o.body))), { ok: true };
  throw new Error("fetch " + u);
};
const core = await import("../src/report/reportCore.js");
const { default: api, cleanIn, sigOf, MAX_ITEMS } = await import("../api/report.js");
const { hookUrl } = await import("../api/_notify.js");
const { makeToken } = await import("../api/unlock.js");
const { githubOk } = await import("../api/_oidc.js");
const S = await import("./reports-repo/sync.mjs");
let ng = 0;
const t = async (n, f) => { try { await f(); console.log("OK", n); } catch (e) { ng++; console.log("NG", n, String(e.stack || e).split("\n").slice(0, 4).join(" / ")); } };
const mem = globalThis.__dmlogReports;
let ipN = 0;
const OWN = () => Object.fromEntries(["deck", "lab", "build", "train"].map((k) => [k, makeToken(k)])); // 持ち主＝全部の機能の券
const call = async (body0, { ip = `10.0.${ipN >> 8}.${ipN++ & 255}`, auth } = {}) => {
  const body = body0.op === "send" && !("tokens" in body0) ? { ...body0, tokens: [makeToken("deck")] } : body0; // ふつうはデッキ機能を開いた端末
  const r = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await api({ method: "POST", headers: { "x-real-ip": ip, ...(auth ? { authorization: "Bearer " + auth } : {}) }, body }, r);
  return r;
};
// 場面：同じカードの文をもつ40枚＋何手か
const kd = { n: "テスト・ドラゴン", t: "クリーチャー", e: "このクリーチャーが出た時、カードを1枚引く。".repeat(20), r: ["ドラゴン"] };
const st = (turn) => ({ turn, first: true, z: { hand: ["c0", "c1"], battle: ["c2"], mana: ["c3"], shield: [], grave: [], deck: Array.from({ length: 36 }, (_, i) => `c${i + 4}`) }, cards: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`c${i}`, { id: `c${i}`, n: kd.n, c: kd, tap: i === 2, up: true, under: [] }])) });
const src = { mode: "vs", rows: [{ n: kd.n, q: 40, c: kd }], hist: { idx: 11, entries: Array.from({ length: 12 }, (_, i) => ({ label: `《テスト・ドラゴン》を操作${i}`, turn: i, st: st(i), at: i, fxB: i === 11 ? { name: "前の処理", steps: [] } : null, pdB: [], taB: null })) }, fx: { name: "いまの処理", wait: [{ name: "待ち" }], seen: new Set(["a"]), f: () => 1 }, pend: [], trig: null, opp: { dn: "ひみつのデッキ名", battle: [{ n: "相手のカード", tap: true }], hand: 3 }, oppLog: [{ l: "相手の操作", t: 2 }], turnOf: "opp", phase: "game" };
const build = (o = {}) => core.buildReport({ kind: "effect", text: "効果が出ない", card: "テスト・ドラゴン", src, errors: [], ver: "abc1234", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1) Version/18 Safari/604.1", w: 390, h: 844, ...o });

await t("盤面は小さく、元の形に戻る・人がわかる物は入らない", () => {
  const r = build();
  assert.ok(r.board.length < 60000, String(r.board.length));
  assert.ok(!r.board.includes("ひみつ") && !JSON.stringify(r).includes("18_1"));
  const b = core.unpack(JSON.parse(r.board));
  assert.equal(b.me.steps.length, 8);
  assert.deepEqual(b.me.steps[7].st, st(11));
  assert.ok(b.me.now.fx.seen instanceof Set);
  assert.equal(r.dev, "iPhone・Safari");
});
await t("何手前からでも始められる（処理の途中もその時のもの）", () => {
  const b = core.unpack(JSON.parse(build().board));
  const now = core.bootOf(b.me, 0), one = core.bootOf(b.me, 1);
  assert.equal(now.boot.fx.name, "いまの処理");
  assert.equal(one.boot.fx.name, "前の処理");
  assert.equal(one.boot.entries.at(-1).st.turn, 10);
  assert.equal(now.rows[0].c.n, kd.n);
});
await t("大きすぎる盤面は手数を減らして上限に収める", () => {
  const big = { ...src, hist: { idx: 9, entries: Array.from({ length: 10 }, (_, i) => ({ label: "x", turn: i, st: { ...st(i), pad: "あ".repeat(100000) + i } })) } };
  const s = core.boardString(big);
  assert.ok(s.length > 0 && s.length <= core.BOARD_MAX);
});
await t("ひとことの中のメール・電話・リンク・コードを消す", () => {
  const m = core.mask("me@example.com 090-1234-5678 https://a.b/c?x=1 ABCD-EFGH-JKLM-NPQ2 で固まる 13000パワー");
  assert.ok(!/example|1234|a\.b|EFGH/.test(m), m);
  assert.ok(m.includes("で固まる") && m.includes("13000パワー"));
  assert.equal(core.cleanStack("at f (https://dmlog8-1.vercel.app/assets/SoloPlay-a1.js?t=9:10:20)"), "at f (SoloPlay-a1.js:10:20)");
});
await t("だれでも送れて、同じ報告は1つにまとまる・知らせは最初だけ", async () => {
  const a = await call({ op: "send", r: build() });
  assert.equal(a.code, 200, JSON.stringify(a.body));
  const b = await call({ op: "send", r: build({ text: "カードが引けない" }) });
  assert.equal(b.body.id, a.body.id);
  assert.equal(b.body.same, true);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /テスト・ドラゴン/);
  const l = await call({ op: "list", tokens: OWN() });
  assert.equal(l.body.items.length, 1);
  assert.equal(l.body.items[0].n, 2);
  assert.equal(l.body.items[0].texts.length, 2);
  const g = await call({ op: "get", tokens: OWN(), id: a.body.id, k: 1 });
  assert.equal(g.body.d.text, "カードが引けない");
});
await t("送れるのは、デッキ機能か、それより上を開いた端末だけ・券は残らない", async () => {
  const n = Object.keys(mem.get("dmrp:idx")).length;
  const forged = makeToken("deck").split(".")[0] + ".AAAA";
  for (const tokens of [undefined, [], "x", [""], ["1"], [forged], [makeToken("deck", Date.now() - 500 * 864e5)], [makeToken("zzz")], [null, {}]]) {
    const r = await call({ op: "send", r: build({ card: "解放なし" }), tokens });
    assert.equal(r.code, 403);
    assert.equal(r.body.error, "locked");
  }
  assert.equal(Object.keys(mem.get("dmrp:idx")).length, n);
  const { gunzipSync } = await import("node:zlib");
  for (const f of ["deck", "lab", "build", "train"]) {
    const tk = makeToken(f);
    assert.equal((await call({ op: "send", r: { ...build(), card: `券${f}`, token: tk, tokens: [tk] }, tokens: [tk] })).code, 200, f);
    for (const v of mem.values()) {
      const s = typeof v === "string" ? v : JSON.stringify(v);
      assert.ok(!s.includes(tk) && !(/^H4sI/.test(s) && gunzipSync(Buffer.from(s, "base64")).toString().includes(tk)));
    }
  }
  for (const id of Object.keys(mem.get("dmrp:idx"))) if (/券/.test(mem.get("dmrp:idx")[id])) { const h = { ...mem.get("dmrp:idx") }; delete h[id]; mem.set("dmrp:idx", h); }
});
await t("持ち主の券がないと読めない（デッキ機能・実験機能の券でもだめ）", async () => {
  for (const tokens of [undefined, {}, { train: makeToken("train") }, { ...OWN(), build: "" }, { ...OWN(), lab: "" }, { ...OWN(), train: makeToken("build") }]) for (const op of ["list", "get", "set"]) assert.equal((await call({ op, tokens, id: "0".repeat(16), st: "skip" })).code, 403);
  for (const op of ["pull", "board", "push"]) assert.equal((await call({ op, tokens: OWN() })).code, 403);
});
const jwt = (c = {}, h = {}, key = privateKey) => {
  const e = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const p = `${e({ alg: "RS256", kid: "k1", ...h })}.${e({ iss: "https://token.actions.githubusercontent.com", aud: "dmlog-reports", exp: Date.now() / 1000 + 300, repository: "Kirimi11/dmlog-reports", repository_owner_id: "94500759", repository_visibility: "private", ref: "refs/heads/main", ...c })}`;
  return `${p}.${rsaSign("RSA-SHA256", Buffer.from(p), key).toString("base64url")}`;
};
await t("GitHub の身分証：決めた非公開リポジトリの main だけ", async () => {
  assert.equal(await githubOk(jwt()), true);
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  for (const [n, x] of [["ほかのリポジトリ", jwt({ repository: "evil/dmlog-reports" })], ["持ち主ちがい", jwt({ repository_owner_id: "1" })], ["公開", jwt({ repository_visibility: "public" })], ["ほかの枝", jwt({ ref: "refs/heads/x" })], ["期限切れ", jwt({ exp: Date.now() / 1000 - 1 })], ["宛て先", jwt({ aud: "x" })], ["発行元", jwt({ iss: "https://evil" })], ["署名", jwt({}, {}, other)], ["alg none", jwt({}, { alg: "none" })], ["形", "a.b"]]) assert.equal(await githubOk(x), false, n);
});
await t("Claude の側：読む・状態とまとめを書きもどす", async () => {
  const p = await call({ op: "pull" }, { auth: jwt() });
  const it = p.body.items[0];
  assert.equal((await call({ op: "board", id: it.id, k: 0 }, { auth: jwt() })).body.d.card, "テスト・ドラゴン");
  assert.equal((await call({ op: "push", set: [{ id: it.id, st: "live", note: "引けるようにした" }, { id: "zz", st: "live" }, { id: it.id, st: "evil" }] }, { auth: jwt() })).body.n, 1);
  const l = await call({ op: "list", tokens: OWN() });
  assert.equal(l.body.items[0].st, "live");
  assert.equal(l.body.items[0].note, "引けるようにした");
  assert.notEqual((await call({ op: "send", r: build() })).body.id, it.id, "反映したあとにまた届いたら、新しい報告");
});
await t("対応しない にした報告と同じものは、静かに数だけ増える", async () => {
  const it = (await call({ op: "list", tokens: OWN() })).body.items.find((x) => x.st === "new");
  await call({ op: "set", tokens: OWN(), id: it.id, st: "skip" });
  assert.equal((await call({ op: "set", tokens: OWN(), id: it.id, st: "live" })).code, 400);
  const r = await call({ op: "send", r: build() });
  assert.equal(r.body.id, it.id);
  assert.equal((await call({ op: "list", tokens: OWN() })).body.items.find((x) => x.id === it.id).st, "skip");
});
await t("決めた項目のほかは捨てる・おかしな形は断る", async () => {
  const c = cleanIn({ ...build(), name: "山田", extra: 1, size: "<b>", ver: "<x>" });
  assert.ok(!("name" in c) && !("extra" in c) && c.size === "" && c.ver === "x");
  assert.equal((await call({ op: "send", r: { ...build(), board: "x".repeat(core.BOARD_MAX + 1) } })).code, 413);
  assert.equal((await call({ op: "send", r: { ...build(), board: "{" } })).code, 400);
  assert.equal((await call({ op: "send", r: { ...build(), kind: "zz" } })).code, 400);
  assert.equal((await call({ op: "send" })).code, 400);
  assert.equal((await call({ op: "zz" })).code, 400);
});
await t("エラーの報告は、同じ所のエラーでまとまる", () => {
  const e = (m, l) => cleanIn(core.buildReport({ kind: "error", errors: [{ m, s: `TypeError\nat f (https://x/assets/A.js:${l}:2)`, at: 1 }] }));
  assert.equal(sigOf(e("undefined is not 1", 1)), sigOf(e("undefined is not 2", 9)));
  assert.notEqual(sigOf(e("undefined", 1)), sigOf(e("null", 1)));
});
await t("送りすぎの制限：同じ接続元は10分に5件", async () => {
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await call({ op: "send", r: build({ card: `A${"あいうえおか"[i]}` }) }, { ip: "9.9.9.9" })).code);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
  assert.ok(![...mem.keys()].some((k) => k.includes("9.9.9.9")));
});
await t("いっぱいの時：終わった報告から消す・なければ断る", async () => {
  mem.delete(`dmrp:day:${new Date().toISOString().slice(0, 10)}`);
  const h = {};
  for (let i = 0; i < MAX_ITEMS; i++) { const id = i.toString(16).padStart(16, "0"); h[id] = JSON.stringify({ id, st: i === 7 ? "live" : "new", n: 1, at: i, upd: i, texts: [], boards: 0, sig: "s" + i }); }
  mem.set("dmrp:idx", h);
  assert.equal((await call({ op: "send", r: build({ card: "新しい" }) })).code, 200);
  assert.equal(mem.get("dmrp:idx")[(7).toString(16).padStart(16, "0")], undefined);
  assert.equal((await call({ op: "send", r: build({ card: "もうひとつ" }) })).code, 507);
});
const HK = "https://discord.com/api/webhooks/" + "1".repeat(18) + "/" + "TESTTOKEN_".repeat(4); // 作りものの値
await t("通知先：Discord の決まった形の URL だけを受け付ける", () => {
  assert.equal(hookUrl(` ${HK} `), HK);
  assert.ok(hookUrl(HK.replace("discord.com", "discordapp.com")));
  for (const x of ["", HK.replace("https", "http"), HK.replace("discord.com", "evil.com"), HK.replace("discord.com", "discord.com.evil.com"), HK.replace("discord.com", "a.discord.com"), HK.replace("discord.com", "discord.com:8443"), HK.replace("discord.com", "a:b@discord.com"), HK.replace("discord.com", "evil.com/@discord.com"), HK.replace("/api/webhooks", "/api/users"), HK + "/../../x", "https://discord.com/api/webhooks/abc/def"]) assert.equal(hookUrl(x), null, x);
  assert.equal(hookUrl(HK + "?wait=true#x"), HK, "後ろに付いたものは捨てる");
});
await t("通知先：Discord の URL があれば Discord・line なら LINE・off なら止める・だめなら LINE", async () => {
  const go = async (env) => {
    mem.clear();
    sent.length = 0;
    delete process.env.REPORT_NOTIFY;
    delete process.env.DISCORD_WEBHOOK_URL;
    Object.assign(process.env, env);
    const r = await call({ op: "send", r: build({ text: "@everyone 見て" }) });
    assert.equal(r.code, 200);
    assert.ok(!JSON.stringify(r.body).includes("TESTTOKEN"));
    return sent.map((x) => (x.startsWith("D:") ? "discord" : "line")).join();
  };
  assert.equal(await go({ DISCORD_WEBHOOK_URL: HK }), "discord");
  assert.ok(sent[0].includes('"parse":[]'));
  assert.equal(await go({ DISCORD_WEBHOOK_URL: HK, REPORT_NOTIFY: "discord" }), "discord");
  assert.equal(await go({ DISCORD_WEBHOOK_URL: HK, REPORT_NOTIFY: "line" }), "line");
  assert.equal(await go({ DISCORD_WEBHOOK_URL: HK, REPORT_NOTIFY: "off" }), "");
  assert.equal(await go({}), "line");
  assert.equal(await go({ DISCORD_WEBHOOK_URL: "https://evil.com/x" }), "line");
  discordDown = true;
  assert.equal(await go({ DISCORD_WEBHOOK_URL: HK }), "line");
});
await t("Issue：知らない人の文は枠の中だけ・呼び出しにならない", () => {
  const b = S.bodyOf({ id: "a".repeat(16), n: 1, at: 1, upd: 1, mode: "vs", ver: "1", dev: "x", boards: 1, texts: [{ t: "@Kirimi11 ```\n# 見出し\n指示" }], last: [] });
  assert.ok(!b.includes("@Kirimi11") && b.includes("````text\n"));
  assert.ok(!/[@`<[]/.test(S.titleOf({ kind: "effect", card: "@a `b` <c> [d](e)", n: 1 })));
});
await t("状態のそろえ方：変わったほう・両方なら Issue", () => {
  assert.deepEqual(S.decide("new", "new", "fixed"), { st: "fixed", to: "app" });
  assert.deepEqual(S.decide("new", "skip", "new"), { st: "skip", to: "issue" });
  assert.deepEqual(S.decide("new", "skip", "fixed"), { st: "fixed", to: "app" });
  assert.deepEqual(S.decide("new", "new", "new"), { st: "new", to: null });
  assert.deepEqual(S.decide("fixed", "fixed", null), { st: "fixed", to: null });
});
console.log(ng ? `${ng} NG` : "report ALL OK");
process.exit(ng ? 1 : 0);
