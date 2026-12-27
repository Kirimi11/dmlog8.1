// デッキ機能・実験機能（CPU対戦）を開く（Vercel のサーバー関数）。
// 1) パスワードをサーバーで確かめる → 2) 合っていれば持ち主の LINE に6桁のコードを送る → 3) そのコードが合えば、署名つきの「開いた券」を返す。
// 券は端末に置き、起動のたびにここで確かめる（端末の記録を書きかえただけでは開かない）。
// 必要な環境変数（どれかがないと、その機能は「準備中」= 前と同じ端末だけの判定のまま）：
//   DISCORD_CODE_WEBHOOK_URL（コード用。なければ DISCORD_WEBHOOK_URL。どちらかがあれば Discord へ。送れない時は下の LINE へ。送り方は _notify.js）
//   LINE_NOTIFY_URL・LINE_NOTIFY_SECRET（DayLog の /api/notify と共有の合言葉。こちらを優先）、または LINE_CHANNEL_ACCESS_TOKEN・LINE_USER_ID（直接送る）
//   UNLOCK_DECK_HASH・UNLOCK_LAB_HASH（パスワードの SHA-256。作り方は docs/features/app-data.md）
//   KV_REST_API_URL・KV_REST_API_TOKEN（対戦の部屋と同じデータ置き場。回数制限と使い捨てコードを置く）
//   UNLOCK_SECRET（任意。券の署名の鍵。ないときは上の鍵から作る）
//   POST { op: "status" }                          → { deck, lab }（それぞれ使えるか）
//   POST { op: "start", feature, code }            → { rid, via } コードを送った（via：discord か line） / 401 code / 429 limit / 502 line / 503 off
//   POST { op: "verify", feature, rid, otp }       → { token } / 401 otp / 410 expired / 429 limit
//   POST { op: "check", tokens: { deck, lab } }    → { deck, lab, on: { deck, lab } }（券が正しいか。on は使えるかどうか）
//   POST { op: "start", feature: "build", code, tokens: { lab } } → CPUと構築する：実験機能の券と、CPUと構築するのパスワードを確かめて LINE にコードを送る
//   POST { op: "passstart", set: { build, train }, tokens } → { rid, via }（変える分だけ入れる。tokens は全部の機能の券）/ 400 short / 403 need … パスワードを変える：6桁のコードを1通送る
//   POST { op: "passset", rid, otp, tokens }        → { ok } / 401 otp / 410 expired / 429 limit … コードが合えば、入れた分が全部変わる
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { WORDS } from "./_words.js";
import { UNLOCKS, allOpen, derivedKeys, ownerKey, unlockKeys } from "../src/unlockList.js";
import { codeOk, notifyOwner } from "./_notify.js";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
// 開き方は3つとも同じ「パスワード → 持ち主の LINE に届く6桁のコード」。デッキ機能 → 実験機能 → CPUと構築する の順に1つずつ開く（2026-12-20 ユーザー指示）。
// デッキ機能・実験機能のパスワードは環境変数のハッシュ（前からのもの）。CPUと構築するのパスワードはサーバーの鍵から作り（derivePass）、どこにも保存しない。
// 一覧は src/unlockList.js（画面と共通）。derived のパスワードは別（derivePass）。新しくしたときに1回だけ持ち主に送る（autoSendOnce）
const FEATURES = Object.fromEntries(UNLOCKS.map((x) => [x.key, x]));
const OTP_TTL = 300; // コードの有効期限（秒）
const OTP_TRIES = 5; // 1つのコードで外してよい回数
const IP_LIMIT = 10; // 1つの接続元から15分に試せる回数（パスワード・コードの合計）
// 持ち主の頼みで、IP_LIMIT だけを短い間外す時の終わりの時刻（2026-12-27 の1回だけ）。過ぎたら自動で元の制限に戻る。
// 外している間も、パスワードとコードの確かめ・コード1つで外せる回数（OTP_TRIES）・送る回数（SEND_LIMIT）はそのまま
export const FREE_UNTIL = Date.parse("2026-12-27T15:16:00+09:00");
const SEND_LIMIT = 6; // 1時間に LINE へ送る回数の上限（全体）
const TOKEN_DAYS = 400;

// 手元のテスト用（Vercel 上では使わない）
const mem = globalThis.__dmlogUnlock || (globalThis.__dmlogUnlock = new Map());
function memRun([cmd, k, ...a]) {
  const now = Date.now();
  const e = mem.get(k);
  const v = e && (!e.exp || e.exp > now) ? e.v : null;
  switch (cmd) {
    case "INCR": {
      const n = (+v || 0) + 1;
      mem.set(k, { v: String(n), exp: e && v != null ? e.exp : 0 });
      return n;
    }
    case "SET": {
      if (a.includes("NX") && v != null) return null;
      const ex = a[1] === "EX" ? now + +a[2] * 1000 : 0;
      mem.set(k, { v: a[0], exp: ex });
      return "OK";
    }
    case "GET":
      return v;
    case "DEL":
      return mem.delete(k) && v != null ? 1 : 0;
    default:
      throw new Error("cmd " + cmd);
  }
}
async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) {
      const e = new Error("no_store");
      e.code = 503;
      throw e;
    }
    return cmds.map(memRun);
  }
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error(`store ${r.status}`);
  const j = await r.json();
  return j.map((x) => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}

const sha = (s) => createHash("sha256").update(s).digest("hex");
const sameHex = (a, b) => {
  const x = Buffer.from(String(a || ""), "utf8");
  const y = Buffer.from(String(b || ""), "utf8");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
};
const storeOk = () => !!(URL_ && TOKEN) || !process.env.VERCEL;
// その機能を「LINE のコードつき」で開く準備ができているか
const hashOk = (f) => /^[0-9a-f]{64}$/i.test(process.env[FEATURES[f].env] || "");
// 2つの機能は同時に切りかえる（片方だけだと、実験機能の端末の記録からデッキ機能が開けてしまうため）
export const ready = (f) => !!FEATURES[f] && hashOk("deck") && hashOk("lab") && codeOk() && storeOk();
// 前の機能（実験機能）を開いた券があるか
const needOk = (f, tokens) => !FEATURES[f].needs || tokenOk((tokens || {})[FEATURES[f].needs], FEATURES[f].needs);
function secret() {
  // パスワードを変えても、開いた端末はそのまま（全部の端末を閉じたいときは UNLOCK_SECRET を変える）
  const s = process.env.UNLOCK_SECRET || `${process.env.LINE_CHANNEL_ACCESS_TOKEN || ""}|${TOKEN || ""}`;
  return sha("dmlog-unlock-key:" + s);
}
// パスワード：サーバーの鍵から作る「身近な単語3つ＋2桁の数字」（覚えやすく、鍵を知らないと分からない）。平文はどこにも保存しない。
// 入れるときは大文字・小文字・区切り（- や空白）を問わない。開くには、このあと持ち主の LINE に届く6桁のコードも要る。
// 鍵（UNLOCK_SECRET など）を変えるとパスワードも変わる（券も変わる＝全端末が閉じる）。パスワードだけ変えたいときは PASS_VER を上げる
const PASS_VER = "v1";
function rawPass(f, salt = "") {
  const h = createHmac("sha256", secret()).update(`dmlog-${f}-pass:${PASS_VER}${salt}`).digest();
  const w = (i) => WORDS[h.readUInt16BE(i) % WORDS.length];
  return `${w(0)}-${w(2)}-${w(4)}-${String(h.readUInt16BE(6) % 100).padStart(2, "0")}`;
}
export function derivePass(f) {
  // 3つとも別の組み合わせにする
  const others = unlockKeys().filter((x) => x !== f);
  let p = rawPass(f);
  for (let i = 1; i < 5 && others.some((o) => rawPass(o) === p); i++) p = rawPass(f, ":" + i);
  return p;
}
export const buildPass = () => derivePass("build");
const normPass = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
// 自分で決めたパスワード（2026-12-24〜。CPUと構築する・自己対戦で鍛えるCPU だけ）：ソルトつきの遅いハッシュ（scrypt）だけを置き場に置く。
// 元の文字は、保存・記録・知らせ・返事のどこにも出さない。決めたあとは、自動のパスワードは通らない。入れる時は大文字・小文字・全角・半角を問わない
const passKey = (f) => `dmun:pass:${f}`;
const PASS_MIN = 6;
const PASS_MAX = 100;
const ownPass = (s) => String(s || "").normalize("NFKC").trim().toUpperCase();
const slow = (s, salt) => new Promise((ok, ng) => scrypt(s, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? ng(e) : ok(k.toString("hex")))));
async function passHash(s) {
  const salt = randomBytes(16).toString("hex");
  return `s1:${salt}:${await slow(ownPass(s), salt)}`;
}
async function passOk(f, code) {
  if (!FEATURES[f].derived) return sameHex(sha(FEATURES[f].salt + String(code || "").trim().toUpperCase()), String(process.env[FEATURES[f].env] || "").toLowerCase());
  const [own] = await redis([["GET", passKey(f)]]); // 読めない時はエラーになり、自動のパスワードには戻らない
  if (own) {
    const [v, salt, h] = String(own).split(":");
    return v === "s1" && !!ownPass(code) && sameHex(await slow(ownPass(code), salt), h);
  }
  return !!normPass(code) && sameHex(sha("p:" + normPass(code)), sha("p:" + normPass(derivePass(f))));
}
async function passText(fs) {
  const own = await redis(fs.map((f) => ["GET", passKey(f)]));
  // 自分で決めた値はサーバーも知らないので送れない
  return `DmLogのお知らせ\n${fs.map((f, i) => `${FEATURES[f].name}のパスワード：${own[i] ? "自分で決めたもの" : derivePass(f)}`).join("\n")}\n設定の、その機能の欄に入れると、このお知らせと同じ所に6桁のコードが届きます。設定の「パスワードを変える」で、好きなものに変えられます。このパスワードは誰にも教えないでください。`;
}
// 作ったパスワードを、最初の1回だけ自動で持ち主に送る（起動時の確かめのついで。送れたら二度と送らない）。
// CPUと構築する・自己対戦で鍛えるCPU は前にいっしょに送った（v3）。そのあとに一覧へ足した機能は、1つずつ送る
async function autoSendOnce() {
  const old = ["build", "train"];
  for (const [id, fs] of [["v3", old], ...derivedKeys().filter((f) => !old.includes(f)).map((f) => [f, [f]])]) {
    const key = `dmun:passauto:${id}:${PASS_VER}`;
    const [first] = await redis([["SET", key, "1", "NX"]]);
    if (!first) continue;
    try {
      await notifyOwner(await passText(fs), "code");
    } catch {
      await redis([["DEL", key]]); // 送れなかったら次の確かめでもう一度
    }
  }
}
const b64 = (s) => Buffer.from(s).toString("base64url");
const sign = (body) => createHmac("sha256", secret()).update(body).digest("base64url");
export function makeToken(f, now = Date.now()) {
  const body = b64(JSON.stringify({ f, exp: now + TOKEN_DAYS * 864e5, n: randomBytes(6).toString("hex") }));
  return body + "." + sign(body);
}
export function tokenOk(t, f, now = Date.now()) {
  if (typeof t !== "string" || t.length > 400) return false;
  const [body, sig] = t.split(".");
  if (!body || !sig || !sameHex(sig, sign(body))) return false;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return p.f === f && typeof p.exp === "number" && p.exp > now;
  } catch {
    return false;
  }
}

// 持ち主か：一覧の全部の機能の券が正しいこと（1つでも足りなければ通らない。2026-12-27 のユーザー指示）
export const ownerOk = (tokens) => !!tokens && typeof tokens === "object" && allOpen((f) => tokenOk(tokens[f], f));
const readyAll = () => Object.fromEntries(unlockKeys().map((f) => [f, ready(f)]));

function ipOf(req) {
  const h = req.headers || {};
  return String(h["x-real-ip"] || String(h["x-forwarded-for"] || "").split(",")[0] || "local").trim().slice(0, 64);
}
// 接続元（api/report.js も使う）
export { ipOf };
// 回数を1つ数えて、上限をこえたら true
async function over(key, limit, ttl) {
  // 期限は最初の1回目からの時間（試すたびに延びないように）
  const [, n] = await redis([["SET", key, "0", "EX", String(ttl), "NX"], ["INCR", key]]);
  return n > limit;
}

// 6桁のコードを作って持ち主に送る。kind：何のためのコードか（機能の名前か "pass"。別の用のコードは通らない）。p：変える新しいパスワードのハッシュ { 機能: ハッシュ }
async function sendCode(res, kind, title, p) {
  if (await over(`dmun:send:${Math.floor(Date.now() / 3600e3)}`, SEND_LIMIT, 3600)) return res.status(429).json({ error: "limit" });
  const otp = String(randomInt(0, 1e6)).padStart(6, "0");
  const rid = randomBytes(16).toString("hex");
  await redis([["SET", `dmun:otp:${rid}`, JSON.stringify({ f: kind, h: sha("otp:" + rid + ":" + otp), ...(p ? { p } : {}) }), "EX", String(OTP_TTL)]]);
  let via;
  try {
    via = await notifyOwner(`${title}：${otp}\n5分間だけ使えます。心当たりがなければ、このコードは誰にも教えないでください。`, "code");
  } catch {
    await redis([["DEL", `dmun:otp:${rid}`]]);
    return res.status(502).json({ error: "line" });
  }
  return res.status(200).json({ rid, via }); // via：実際に送った先（画面の言葉をそろえるため）
}
// 6桁のコードを確かめて使い切る。合っていればその記録、だめなら答えを返して null
async function checkCode(res, body, kind) {
  const no = (s, error) => (res.status(s).json({ error }), null);
  const rid = String(body.rid || "");
  const otp = String(body.otp || "").replace(/\D/g, "");
  if (!/^[0-9a-f]{32}$/.test(rid)) return no(400, "bad");
  const [raw] = await redis([["GET", `dmun:otp:${rid}`]]);
  const rec = raw ? JSON.parse(raw) : null;
  if (!rec || rec.f !== kind) return no(410, "expired");
  if (await over(`dmun:try:${rid}`, OTP_TRIES, OTP_TTL)) {
    await redis([["DEL", `dmun:otp:${rid}`]]);
    return no(410, "expired");
  }
  if (otp.length !== 6 || !sameHex(sha("otp:" + rid + ":" + otp), rec.h)) return no(401, "otp");
  // 使い捨て（同時に2回送られても、消せたほうだけに答える）
  const [gone] = await redis([["DEL", `dmun:otp:${rid}`]]);
  return gone ? rec : no(410, "expired");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const op = body.op;
    if (op === "status") return res.status(200).json(readyAll());
    if (op === "check") {
      const t = body.tokens || {};
      const on = readyAll();
      const lab = on.lab && tokenOk(t.lab, "lab");
      // 実験機能の券があればデッキ機能も開いている
      const deck = on.deck && (tokenOk(t.deck, "deck") || lab);
      // 作ったパスワードの機能は、実験機能も開いているときだけ
      const more = Object.fromEntries(derivedKeys().map((f) => [f, !!(on[f] && lab && tokenOk(t[f], f))]));
      if (on.deck) {
        try {
          await autoSendOnce();
        } catch {
          /* 送れなくても確かめの答えは返す */
        }
      }
      return res.status(200).json({ deck, lab, ...more, on });
    }
    const ip = sha("ip:" + ipOf(req)).slice(0, 24);
    const tooMany = async () => Date.now() >= FREE_UNTIL && over(`dmun:ip:${ip}`, IP_LIMIT, 900);
    // パスワードを変える（自分で決められる2つだけ）。前のパスワードは聞かない（忘れても決め直せる）かわりに、持ち主の端末（全部の機能の券）と、毎回6桁のコードを確かめる。
    // 1通のコードで、いっしょに入れた分（1つか2つ）を全部変える
    if (op === "passstart" || op === "passset") {
      if (!ready(ownerKey())) return res.status(503).json({ error: "off" });
      if (await tooMany()) return res.status(429).json({ error: "limit" });
      if (!ownerOk(body.tokens)) return res.status(403).json({ error: "need" });
      if (op === "passstart") {
        const set = body.set && typeof body.set === "object" && !Array.isArray(body.set) ? Object.entries(body.set) : [];
        if (!set.length || set.some(([f]) => !Object.hasOwn(FEATURES, f) || !FEATURES[f].derived)) return res.status(400).json({ error: "bad" });
        for (const [, p] of set) {
          const n = typeof p === "string" && p.length <= 400 ? [...ownPass(p)].length : 0;
          if (n < PASS_MIN || n > PASS_MAX) return res.status(400).json({ error: n > PASS_MAX ? "long" : "short" });
        }
        const p = {};
        for (const [f, x] of set) p[f] = await passHash(x);
        return await sendCode(res, "pass", `DmLogの${Object.keys(p).map((f) => `「${FEATURES[f].name}」`).join("と")}のパスワードを変えるコード`, p);
      }
      const rec = await checkCode(res, body, "pass");
      if (!rec) return;
      await redis(Object.entries(rec.p).map(([f, h]) => ["SET", passKey(f), h]));
      return res.status(200).json({ ok: true });
    }
    const f = body.feature;
    if (!FEATURES[f]) return res.status(400).json({ error: "bad" });
    if (!ready(f)) return res.status(503).json({ error: "off" });
    if (await tooMany()) return res.status(429).json({ error: "limit" });

    if (op === "start") {
      if (!needOk(f, body.tokens)) return res.status(403).json({ error: "need" });
      const code = String(body.code || "").trim().toUpperCase().slice(0, 200);
      if (!code || !(await passOk(f, code))) return res.status(401).json({ error: "code" });
      return await sendCode(res, f, `DmLogの${FEATURES[f].name}を開くコード`);
    }
    if (op === "verify") {
      if (!(await checkCode(res, body, f))) return;
      if (FEATURES[f].needs && !needOk(f, body.tokens)) return res.status(403).json({ error: "need" });
      return res.status(200).json({ token: makeToken(f) });
    }
    return res.status(400).json({ error: "bad" });
  } catch (e) {
    return res.status(e.code || 500).json({ error: e.code === 503 ? "off" : "server" });
  }
}
