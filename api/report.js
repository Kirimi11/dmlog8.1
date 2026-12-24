// 不具合の報告（Vercel のサーバー関数）。送れるのはデッキ機能か、それより上（実験機能など）を開いた端末だけ。読めるのは持ち主の端末と、非公開リポジトリの自動処理（→ Claude）だけ。
// 置き場は対戦の部屋と同じ Upstash Redis。新しい鍵はいらない。くわしくは docs/features/reports.md。
//   POST { op: "send", r, tokens }               → { ok, id, same }  / 403 locked（解放の券がない。券は残さない）  / 400 bad / 413 big / 429 limit / 507 full / 503 off
//   POST { op: "list", token }                   → { items }         持ち主（いちばん新しいパスワード機能の券。src/unlockList.js）
//   POST { op: "get", token, id, k }             → { d }             盤面つきの中身
//   POST { op: "set", token, id, st }            → { ok }            st は new か skip
//   POST { op: "pull" } ＋ Authorization         → { items }         GitHub Actions の身分証（api/_oidc.js）
//   POST { op: "board", id, k } ＋ Authorization → { d }
//   POST { op: "push", set: [{ id, st, note }] } ＋ Authorization → { ok, n }
// 送りすぎの制限：1つの接続元から10分に5件・1日20件、全体で1日200件。置くのは300件まで。接続元は数えるためだけに使い、報告には残さない。
import { createHash, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { tokenOk, ownerOk, ipOf } from "./unlock.js";
import { unlockKeys } from "../src/unlockList.js";
import { notifyOwner } from "./_notify.js";
import { githubOk } from "./_oidc.js";
import { BOARD_MAX, KINDS, STATES, cleanStack, kindName, mask } from "../src/report/reportCore.js";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 180 * 24 * 3600;
export const MAX_ITEMS = 300;
const MAX_BOARDS = 3; // 同じ報告に付ける盤面の数
const MAX_TEXTS = 10;
const LIM = { ip10: 5, ipDay: 20, day: 200, noteDay: 5 }; // noteDay：知らせる回数（LINE の無料の通数を使いすぎない）

const mem = globalThis.__dmlogReports || (globalThis.__dmlogReports = new Map()); // 手元のテスト用（Vercel 上では使わない）
function memRun([cmd, k, ...a]) {
  const v = mem.get(k);
  switch (cmd) {
    case "GET": return v == null ? null : v;
    case "SET": if (a.includes("NX") && v != null) return null; mem.set(k, a[0]); return "OK";
    case "DEL": return mem.delete(k) ? 1 : 0;
    case "INCR": mem.set(k, String((+v || 0) + 1)); return +mem.get(k);
    case "HGET": return v && v[a[0]] != null ? v[a[0]] : null;
    case "HSET": mem.set(k, { ...(v || {}), [a[0]]: a[1] }); return 1;
    case "HDEL": { if (!v || v[a[0]] == null) return 0; const h = { ...v }; delete h[a[0]]; mem.set(k, h); return 1; }
    case "HGETALL": return v ? Object.entries(v).flat() : [];
    default: throw new Error("cmd " + cmd);
  }
}
async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) throw Object.assign(new Error("off"), { status: 503 });
    return cmds.map(memRun);
  }
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error(`store ${r.status}`);
  return (await r.json()).map((x) => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}
const sha = (s) => createHash("sha256").update(s).digest("hex");
const IDX = "dmrp:idx";
const bKey = (id, k) => `dmrp:b:${id}:${k}`;
const sKey = (sig) => `dmrp:sig:${sig}`;
async function over(key, limit, ttl) {
  const [, n] = await redis([["SET", key, "0", "EX", String(ttl), "NX"], ["INCR", key]]);
  return n > limit;
}
async function all() {
  const [a] = await redis([["HGETALL", IDX]]);
  const out = [];
  for (let i = 1; i < (a || []).length; i += 2) {
    try {
      out.push(JSON.parse(a[i]));
    } catch {
      /* 読めないものは飛ばす */
    }
  }
  return out.sort((x, y) => (y.upd || y.at) - (x.upd || x.at));
}
const save = (it) => ["HSET", IDX, it.id, JSON.stringify(it)];
// 書きかえは1つずつ（同時に届いた報告が、おたがいを消さないように）
async function locked(f) {
  const me = randomBytes(6).toString("hex");
  for (let i = 0; i < 12; i++) {
    const [got] = await redis([["SET", "dmrp:lock", me, "NX", "PX", "8000"]]);
    if (got) {
      try {
        return await f();
      } finally {
        const [v] = await redis([["GET", "dmrp:lock"]]).catch(() => [null]);
        if (v === me) await redis([["DEL", "dmrp:lock"]]).catch(() => {});
      }
    }
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 150));
  }
  throw Object.assign(new Error("busy"), { status: 503 });
}

// 送られてきたものから、決めた項目だけを、決めた長さで作り直す（ほかは捨てる）
export function cleanIn(r) {
  if (!r || typeof r !== "object") return null;
  const s = (x, n) => mask(typeof x === "string" ? x : "", n).replace(/\s*\n\s*/g, n > 100 ? "\n" : " ");
  const board = typeof r.board === "string" ? r.board : "";
  if (board.length > BOARD_MAX) return "big";
  if (board) {
    try {
      const b = JSON.parse(board);
      if (!b || typeof b !== "object" || !Array.isArray(b.cards) || !b.v) return null;
    } catch {
      return null;
    }
  }
  const o = {
    kind: KINDS.some((k) => k[0] === r.kind) ? r.kind : null,
    text: s(r.text, 300),
    card: s(r.card, 60),
    mode: ["solo", "vs", "cpu", "app"].includes(r.mode) ? r.mode : "app",
    ver: String(r.ver || "").replace(/[^\w.-]/g, "").slice(0, 12),
    dev: s(r.dev, 20),
    size: /^\d{2,5}×\d{2,5}$/.test(r.size || "") ? r.size : "",
    errors: (Array.isArray(r.errors) ? r.errors : []).slice(-3).map((e) => ({ m: s(e && e.m, 200), s: cleanStack(String((e && e.s) || "").slice(0, 3000)), at: +(e && e.at) || 0 })).filter((e) => e.m),
    last: (Array.isArray(r.last) ? r.last : []).slice(-3).map((x) => s(x, 160)).filter(Boolean),
    board,
  };
  return o.kind ? o : null;
}
// 同じ報告の見分け：カードがわかれば「種類＋カード」、なければ「種類＋エラーの文と場所」、それもなければ「種類＋ひとこと（か直前の操作）」
const norm = (x) => String(x || "").normalize("NFKC").toLowerCase().replace(/[\s。、．，・!！?？「」《》\d]/g, "");
export function sigOf(r) {
  const e = r.errors[r.errors.length - 1];
  const k = r.card ? `c:${norm(r.card)}` : e && (r.kind === "error" || r.kind === "stuck") ? `e:${norm(e.m)}|${norm(e.s.split("\n").find((l) => /\.js|\bat\b/.test(l)))}` : norm(r.text) ? `t:${norm(r.text)}` : r.last.length ? `l:${norm(r.last[r.last.length - 1])}` : `n:${randomBytes(6).toString("hex")}`;
  return sha(`${r.kind}|${k}`).slice(0, 32);
}

// 知らせる先は解放のコードと同じ（_notify.js）。REPORT_NOTIFY（任意・報告だけ）：line なら LINE に固定、off なら知らせない
async function push(text) {
  const to = String(process.env.REPORT_NOTIFY || "").trim().toLowerCase();
  if (to !== "off") await notifyOwner(text, to === "line" ? "line" : "report");
}
async function notify(it) {
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const [free] = await redis([["SET", "dmrp:nt:gap", "1", "EX", "600", "NX"]]); // 10分に1回まで
  if (!free || (await over(`dmrp:nt:day:${day}`, LIM.noteDay, 90000))) return void (await redis([["INCR", "dmrp:nt:rest"]]));
  const [rest] = await redis([["GET", "dmrp:nt:rest"], ["DEL", "dmrp:nt:rest"]]);
  const t = (it.texts[0] && it.texts[0].t) || "";
  await push(`DmLogに不具合の報告が届きました\n${kindName(it.kind)}${it.card ? `：${it.card}` : ""}${t ? `\n「${t.replace(/\n/g, " ").slice(0, 60)}」` : ""}${+rest ? `\nほかに${rest}件届いています` : ""}\n設定の「届いた報告」で見られます`);
}

const canSend = (tokens) => (Array.isArray(tokens) ? tokens.slice(0, 20) : []).some((t) => unlockKeys().some((f) => tokenOk(t, f)));
async function send(req, res, raw, tokens) {
  if (!canSend(tokens)) return res.status(403).json({ error: "locked" });
  const r = cleanIn(raw);
  if (r === "big") return res.status(413).json({ error: "big" });
  if (!r) return res.status(400).json({ error: "bad" });
  const ip = sha("rp:" + ipOf(req)).slice(0, 24);
  if ((await over(`dmrp:ip:${ip}`, LIM.ip10, 600)) || (await over(`dmrp:ipd:${ip}`, LIM.ipDay, 86400)) || (await over("dmrp:day:" + new Date().toISOString().slice(0, 10), LIM.day, 90000))) return res.status(429).json({ error: "limit" });
  const now = Date.now();
  const sig = sigOf(r);
  const { it, same, full } = await locked(async () => {
    const [old] = await redis([["GET", sKey(sig)]]);
    const [curS] = old ? await redis([["HGET", IDX, old]]) : [null];
    const cur = curS ? JSON.parse(curS) : null;
    const cmds = [];
    if (!cur) {
      const items = await all();
      if (items.length >= MAX_ITEMS) {
        // いっぱい：いちばん古い「反映済み」「対応しない」を消して空ける。なければ受け付けない
        const out = items.filter((x) => x.st === "live" || x.st === "skip").pop();
        if (!out) return { full: true };
        cmds.push(["HDEL", IDX, out.id], ...Array.from({ length: MAX_BOARDS }, (_, k) => ["DEL", bKey(out.id, k)]));
      }
    }
    const e = r.errors[r.errors.length - 1];
    const it = cur || { id: randomBytes(8).toString("hex"), sig, kind: r.kind, card: r.card, st: "new", n: 0, at: now, texts: [], boards: 0, note: "" };
    it.n++;
    it.upd = now;
    Object.assign(it, { mode: r.mode, ver: r.ver, dev: r.dev, last: r.last, ...(e ? { err: e.m } : {}) });
    if (r.text && it.texts.length < MAX_TEXTS && !it.texts.some((x) => x.t === r.text)) it.texts.push({ t: r.text, at: now, ver: r.ver });
    if ((r.board || e) && it.boards < MAX_BOARDS) cmds.push(["SET", bKey(it.id, it.boards++), gzipSync(JSON.stringify({ ...r, at: now })).toString("base64"), "EX", String(TTL)]);
    cmds.push(save(it), ["SET", sKey(sig), it.id, "EX", String(TTL)]);
    await redis(cmds);
    return { it, same: !!cur };
  });
  if (full) return res.status(507).json({ error: "full" });
  if (!same) {
    try {
      await notify(it);
    } catch {
      /* 知らせられなくても、報告は残っている */
    }
  }
  return res.status(200).json({ ok: true, id: it.id, same });
}
const okId = (x) => typeof x === "string" && /^[0-9a-f]{16}$/.test(x);
async function detail(res, body) {
  const k = +body.k || 0;
  if (!okId(body.id) || !(k >= 0 && k < MAX_BOARDS)) return res.status(400).json({ error: "bad" });
  const [z] = await redis([["GET", bKey(body.id, k)]]);
  if (!z) return res.status(404).json({ error: "none" });
  return res.status(200).json({ d: JSON.parse(gunzipSync(Buffer.from(z, "base64")).toString("utf8")) });
}
async function mark(list) {
  return locked(async () => {
    const cmds = [];
    let n = 0;
    for (const x of list) {
      const [s] = await redis([["HGET", IDX, x.id]]);
      if (!s) continue;
      const it = { ...JSON.parse(s), st: x.st, ...(x.note != null ? { note: mask(x.note) } : {}) };
      cmds.push(save(it));
      if (x.st === "live") cmds.push(["DEL", sKey(it.sig)]); // 直したあとにまた届いたら、新しい報告として出す
      n++;
    }
    if (cmds.length) await redis(cmds);
    return n;
  });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const op = body.op;
    if (op === "send") return await send(req, res, body.r, body.tokens);
    if (["list", "get", "set"].includes(op)) {
      if (!ownerOk(body.token)) return res.status(403).json({ error: "owner" });
      if (op === "list") return res.status(200).json({ items: await all() });
      if (op === "get") return await detail(res, body);
      if (!okId(body.id) || !["new", "skip"].includes(body.st)) return res.status(400).json({ error: "bad" });
      return res.status(200).json({ ok: (await mark([{ id: body.id, st: body.st }])) > 0 });
    }
    if (["pull", "board", "push"].includes(op)) {
      const m = String((req.headers || {}).authorization || "").match(/^Bearer (.+)$/);
      if (!m || !(await githubOk(m[1]))) return res.status(403).json({ error: "github" });
      if (op === "pull") return res.status(200).json({ items: await all() });
      if (op === "board") return await detail(res, body);
      const set = (Array.isArray(body.set) ? body.set : []).slice(0, 100).filter((x) => x && okId(x.id) && STATES.some((s) => s[0] === x.st));
      return res.status(200).json({ ok: true, n: await mark(set) });
    }
    return res.status(400).json({ error: "op" });
  } catch (e) {
    const s = e.status || e.code;
    return res.status(Number.isInteger(s) ? s : e instanceof SyntaxError ? 400 : 500).json({ error: s === 503 ? "off" : "server" });
  }
}
