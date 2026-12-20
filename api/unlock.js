// デッキ機能・実験機能（CPU対戦）を開く（Vercel のサーバー関数）。
// 1) パスワードをサーバーで確かめる → 2) 合っていれば持ち主の LINE に6桁のコードを送る → 3) そのコードが合えば、署名つきの「開いた券」を返す。
// 券は端末に置き、起動のたびにここで確かめる（端末の記録を書きかえただけでは開かない）。
// 必要な環境変数（どれかがないと、その機能は「準備中」= 前と同じ端末だけの判定のまま）：
//   LINE_NOTIFY_URL・LINE_NOTIFY_SECRET（DayLog の /api/notify と共有の合言葉。こちらを優先）、または LINE_CHANNEL_ACCESS_TOKEN・LINE_USER_ID（直接送る）
//   UNLOCK_DECK_HASH・UNLOCK_LAB_HASH（パスワードの SHA-256。作り方は docs/features/app-data.md）
//   KV_REST_API_URL・KV_REST_API_TOKEN（対戦の部屋と同じデータ置き場。回数制限と使い捨てコードを置く）
//   UNLOCK_SECRET（任意。券の署名の鍵。ないときは上の鍵から作る）
//   POST { op: "status" }                          → { deck, lab }（それぞれ使えるか）
//   POST { op: "start", feature, code }            → { rid } LINE にコードを送った / 401 code / 429 limit / 502 line / 503 off
//   POST { op: "verify", feature, rid, otp }       → { token } / 401 otp / 410 expired / 429 limit
//   POST { op: "check", tokens: { deck, lab } }    → { deck, lab, on: { deck, lab } }（券が正しいか。on は使えるかどうか）
//   POST { op: "start", feature: "build", code, tokens: { lab } } → CPUと構築する：実験機能の券と、CPUと構築するのパスワードを確かめて LINE にコードを送る
//   POST { op: "sendall", code, tokens: { deck, lab, build } } → 開いた端末（どれかの券）から、今のパスワード（どれか1つ。前のパスワードも可）が合えば、
//                                                       3つのパスワードを1通にまとめて持ち主の LINE に送る（全体で1日1回。401 code / 403 need / 429 passlimit）
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { WORDS } from "./_words.js";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
// パスワード（2026-12-20〜）：3つともサーバーの鍵から作り（derivePass）、どこにも保存しない。持ち主の LINE にまとめて送れる（op "sendall"）。
// 前のパスワード（UNLOCK_DECK_HASH・UNLOCK_LAB_HASH の値）は、もう開くのには使えず、「まとめて受け取る」の確かめにだけ使える。
// 開いた端末の券は鍵（secret）が同じなのでそのまま使える。
const FEATURES = {
  deck: { salt: "dmlog-deck:", env: "UNLOCK_DECK_HASH", derived: true, name: "デッキ機能" },
  lab: { salt: "dmlog-lab:", env: "UNLOCK_LAB_HASH", derived: true, name: "実験機能（CPU対戦）" },
  // CPUと構築する（2026-12-20〜）：デッキ機能・実験機能と同じ流れ（パスワード → LINE のコード）。パスワードは実験機能とは別（ユーザー指示）。
  // パスワードは3つとも同じ作り方（derivePass）。受け取りは「まとめて受け取る」（op "sendall"）。無条件で押せて LINE が鳴る形にはしない（2026-12-20 ユーザー指示）。
  // 実験機能を開いた端末（実験機能の券がある）だけが頼める。回数の制限（接続元・LINE への送信・1つのコード）もほかと共通
  build: { needs: "lab", derived: true, name: "CPUと構築する" },
};
const OTP_TTL = 300; // コードの有効期限（秒）
const OTP_TRIES = 5; // 1つのコードで外してよい回数
const IP_LIMIT = 10; // 1つの接続元から15分に試せる回数（パスワード・コードの合計）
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
// LINE への送り方：DayLog の送信口（LINE_NOTIFY_URL と LINE_NOTIFY_SECRET。鍵は DayLog だけが持つ）、なければ直接（LINE_CHANNEL_ACCESS_TOKEN と LINE_USER_ID）
const relayOk = () => !!(process.env.LINE_NOTIFY_URL && process.env.LINE_NOTIFY_SECRET);
const lineOk = () => relayOk() || !!(process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_USER_ID);
// その機能を「LINE のコードつき」で開く準備ができているか
const hashOk = (f) => /^[0-9a-f]{64}$/i.test(process.env[FEATURES[f].env] || "");
// 2つの機能は同時に切りかえる（片方だけだと、実験機能の端末の記録からデッキ機能が開けてしまうため）
export const ready = (f) => !!FEATURES[f] && hashOk("deck") && hashOk("lab") && lineOk() && storeOk();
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
  const others = ["deck", "lab", "build"].filter((x) => x !== f);
  let p = rawPass(f);
  for (let i = 1; i < 5 && others.some((o) => rawPass(o) === p); i++) p = rawPass(f, ":" + i);
  return p;
}
export const buildPass = () => derivePass("build");
const normPass = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const passOk = (f, code) => !!normPass(code) && sameHex(sha("p:" + normPass(code)), sha("p:" + normPass(derivePass(f))));
const passText = () => `DmLogのパスワード\n・デッキ機能：${derivePass("deck")}\n・実験機能（CPU対戦）：${derivePass("lab")}\n・CPUと構築する：${derivePass("build")}\n設定のそれぞれの欄に入れると、次にLINEで6桁のコードが届きます。このパスワードは誰にも教えないでください。`;
// 新しいパスワードにしたとき、最初の1回だけ自動で持ち主の LINE に送る（起動時の確かめのついで。送れたら二度と送らない）
async function autoSendOnce() {
  const key = "dmun:passauto:" + PASS_VER;
  const [first] = await redis([["SET", key, "1", "NX"]]);
  if (!first) return;
  try {
    await linePush(passText());
  } catch {
    await redis([["DEL", key]]); // 送れなかったら次の確かめでもう一度
  }
}
// 前のパスワード（環境変数のハッシュ）。開くのには使わない。「まとめて受け取る」の確かめにだけ
const oldPassOk = (code) => ["deck", "lab"].some((f) => /^[0-9a-f]{64}$/i.test(process.env[FEATURES[f].env] || "") && sameHex(sha(FEATURES[f].salt + code), String(process.env[FEATURES[f].env]).toLowerCase()));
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

function ipOf(req) {
  const h = req.headers || {};
  return String(h["x-real-ip"] || String(h["x-forwarded-for"] || "").split(",")[0] || "local").trim().slice(0, 64);
}
// 回数を1つ数えて、上限をこえたら true
async function over(key, limit, ttl) {
  // 期限は最初の1回目からの時間（試すたびに延びないように）
  const [, n] = await redis([["SET", key, "0", "EX", String(ttl), "NX"], ["INCR", key]]);
  return n > limit;
}

async function linePush(text) {
  if (relayOk()) {
    const q = await fetch(process.env.LINE_NOTIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-notify-secret": process.env.LINE_NOTIFY_SECRET },
      body: JSON.stringify({ text }),
    });
    if (!q.ok) throw new Error(`LINE relay ${q.status}`);
    return;
  }
  const r = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}` },
    body: JSON.stringify({ to: process.env.LINE_USER_ID, messages: [{ type: "text", text }] }),
  });
  if (!r.ok) throw new Error(`LINE ${r.status}`);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const op = body.op;
    if (op === "status") return res.status(200).json({ deck: ready("deck"), lab: ready("lab"), build: ready("build") });
    if (op === "check") {
      const t = body.tokens || {};
      const on = { deck: ready("deck"), lab: ready("lab"), build: ready("build") };
      const lab = on.lab && tokenOk(t.lab, "lab");
      // 実験機能の券があればデッキ機能も開いている
      const deck = on.deck && (tokenOk(t.deck, "deck") || lab);
      // CPUと構築するは、実験機能も開いているときだけ
      const build = on.build && lab && tokenOk(t.build, "build");
      if (on.deck) {
        try {
          await autoSendOnce();
        } catch {
          /* 送れなくても確かめの答えは返す */
        }
      }
      return res.status(200).json({ deck, lab, build, on });
    }
    if (op === "sendall") {
      if (!ready("deck")) return res.status(503).json({ error: "off" });
      const ipA = sha("ip:" + ipOf(req)).slice(0, 24);
      if (await over(`dmun:ip:${ipA}`, IP_LIMIT, 900)) return res.status(429).json({ error: "limit" });
      const t = body.tokens || {};
      // 開いた端末からだけ（どれかの券）
      if (!["deck", "lab", "build"].some((k) => tokenOk(t[k], k))) return res.status(403).json({ error: "need" });
      const code = String(body.code || "").trim().toUpperCase().slice(0, 200);
      if (!code || !(["deck", "lab", "build"].some((k) => passOk(k, code)) || oldPassOk(code))) return res.status(401).json({ error: "code" });
      const [first] = await redis([["SET", "dmun:passsent:all", "1", "EX", "86400", "NX"]]);
      if (!first) return res.status(429).json({ error: "passlimit" });
      if (await over(`dmun:send:${Math.floor(Date.now() / 3600e3)}`, SEND_LIMIT, 3600)) {
        await redis([["DEL", "dmun:passsent:all"]]);
        return res.status(429).json({ error: "limit" });
      }
      try {
        await linePush(passText());
      } catch {
        await redis([["DEL", "dmun:passsent:all"]]);
        return res.status(502).json({ error: "line" });
      }
      return res.status(200).json({ sent: true });
    }
    const f = body.feature;
    if (!FEATURES[f]) return res.status(400).json({ error: "bad" });
    if (!ready(f)) return res.status(503).json({ error: "off" });
    const ip = sha("ip:" + ipOf(req)).slice(0, 24);
    if (await over(`dmun:ip:${ip}`, IP_LIMIT, 900)) return res.status(429).json({ error: "limit" });

    if (op === "start") {
      if (!needOk(f, body.tokens)) return res.status(403).json({ error: "need" });
      const code = String(body.code || "").trim().toUpperCase().slice(0, 200);
      if (!code || !passOk(f, code)) return res.status(401).json({ error: "code" });
      if (await over(`dmun:send:${Math.floor(Date.now() / 3600e3)}`, SEND_LIMIT, 3600)) return res.status(429).json({ error: "limit" });
      const otp = String(randomInt(0, 1e6)).padStart(6, "0");
      const rid = randomBytes(16).toString("hex");
      await redis([["SET", `dmun:otp:${rid}`, JSON.stringify({ f, h: sha("otp:" + rid + ":" + otp) }), "EX", String(OTP_TTL)]]);
      try {
        await linePush(`DmLogの${FEATURES[f].name}を開くコード：${otp}\n5分間だけ使えます。心当たりがなければ、このコードは誰にも教えないでください。`);
      } catch {
        await redis([["DEL", `dmun:otp:${rid}`]]);
        return res.status(502).json({ error: "line" });
      }
      return res.status(200).json({ rid });
    }
    if (op === "verify") {
      const rid = String(body.rid || "");
      const otp = String(body.otp || "").replace(/\D/g, "");
      if (!/^[0-9a-f]{32}$/.test(rid)) return res.status(400).json({ error: "bad" });
      const [raw] = await redis([["GET", `dmun:otp:${rid}`]]);
      const rec = raw ? JSON.parse(raw) : null;
      if (!rec || rec.f !== f) return res.status(410).json({ error: "expired" });
      if (await over(`dmun:try:${rid}`, OTP_TRIES, OTP_TTL)) {
        await redis([["DEL", `dmun:otp:${rid}`]]);
        return res.status(410).json({ error: "expired" });
      }
      if (otp.length !== 6 || !sameHex(sha("otp:" + rid + ":" + otp), rec.h)) return res.status(401).json({ error: "otp" });
      // 使い捨て（同時に2回送られても、消せたほうだけに券を出す）
      const [gone] = await redis([["DEL", `dmun:otp:${rid}`]]);
      if (!gone) return res.status(410).json({ error: "expired" });
      if (FEATURES[f].needs && !needOk(f, body.tokens)) return res.status(403).json({ error: "need" });
      return res.status(200).json({ token: makeToken(f) });
    }
    return res.status(400).json({ error: "bad" });
  } catch (e) {
    return res.status(e.code || 500).json({ error: e.code === 503 ? "off" : "server" });
  }
}
