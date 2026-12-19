// 引き継ぎコードでのクラウド保存（Vercel のサーバー関数）。データ置き場は対戦の部屋（api/room.js）と同じ Upstash Redis。
// コードそのものは送られてこない（ブラウザで SHA-256 にした値 id が来る。ここでもう一度 SHA-256 にした値を置き場の名前にする）。
// アプリの localStorage のキーごとに置く。大きい値は 30万字ずつに分ける（Vercel の1回の送受信は 4.5MB、Upstash の1回の送りは 1MB を目安に）。
//   POST { op: "list", id, since }                      → { ver, items: { キー: { h, v, n, at } } }   since より新しいものだけ
//   POST { op: "get", id, key, i }                      → { h, n, data }                              i 番目の部分
//   POST { op: "part", id, up, i, data }                → { ok }                                      大きい値の途中の部分（10分だけ置く）
//   POST { op: "put", id, key, base, h, n, up, data }   → { ok, v, ver } / 409 { conflict, cur }      最後の部分。クラウドの値が base（前にそろえた値）のままの時だけ書く
//   POST { op: "del", id, key, base }                   → 同上（消した印を置く）
//   POST { op: "wipe", id }                             → { ok }   このコードのデータを全部消す
import { createHash } from "node:crypto";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 400 * 24 * 3600; // 1年あまり使わなければ消える（使うたびにのびる）
export const PART = 300000; // 1つの部分の最大の字数（日本語でも1MB未満。Upstash の1回の送りの上限は 10MB＝2026-12-19 に試して確かめた、Vercel の送受信は 4.5MB）
const MAX_PARTS = 40; // 1つの値は約1200万字まで
const MAX_TOTAL = 40 * 1024 * 1024; // 1つのコードで約40MB（字数）まで
const MAX_KEYS = 400;
const RATE = 120; // 1つのコードで1分に送れる回数

// データ置き場がないとき（手元での開発・テスト）はメモリに置く。Vercel 上では使わない（503 を返し、アプリは今までどおり端末だけで動く）
const mem = globalThis.__dmlogSync || (globalThis.__dmlogSync = new Map());
function memRun([cmd, k, ...a]) {
  const v = mem.get(k);
  switch (cmd) {
    case "GET":
      return v == null ? null : v;
    case "SET": {
      if (a.includes("NX") && v != null) return null;
      mem.set(k, a[0]);
      return "OK";
    }
    case "DEL":
      return mem.delete(k) ? 1 : 0;
    case "INCR":
    case "INCRBY": {
      const n = (+v || 0) + (cmd === "INCR" ? 1 : +a[0]);
      mem.set(k, String(n));
      return n;
    }
    case "HGET":
      return v && v[a[0]] != null ? v[a[0]] : null;
    case "HSET": {
      const h = v || {};
      for (let i = 0; i < a.length; i += 2) h[a[i]] = a[i + 1];
      mem.set(k, h);
      return 1;
    }
    case "HLEN":
      return v ? Object.keys(v).length : 0;
    case "HGETALL":
      return v ? Object.entries(v).flat() : [];
    case "RENAME": {
      if (v == null) throw new Error("ERR no such key");
      mem.set(a[0], v);
      mem.delete(k);
      return "OK";
    }
    case "EXPIRE":
      return 1;
    default:
      throw new Error("cmd " + cmd);
  }
}
async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) {
      const e = new Error("no_store");
      e.status = 503;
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
const okId = (x) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
const okKey = (k) => typeof k === "string" && k.length > 0 && k.length <= 120 && !/[\u0000-\u001f]/.test(k);
const okHash = (h) => typeof h === "string" && h.length <= 80;
const okUp = (u) => typeof u === "string" && /^[0-9a-z]{8,32}$/.test(u);
const kid = (k) => encodeURIComponent(k);
const K = (id) => {
  const s = "dms:" + sha("dmlog-sync:" + id).slice(0, 40);
  return {
    meta: `${s}:meta`, // キー → { h, v, n, at, sz }
    ver: `${s}:ver`, // 変わるたびに1つ増える
    size: `${s}:size`,
    rate: `${s}:rate`,
    lock: (k) => `${s}:lock:${kid(k)}`,
    val: (k, i) => `${s}:val:${kid(k)}:${i}`,
    stg: (up, i) => `${s}:stg:${up}:${i}`,
  };
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { op, id } = body;
    if (op === "ping") {
      // 置き場が使えるか（アプリが「引き継ぎ」の欄を出すかどうか）
      await redis([["GET", "dms:ping"]]);
      return res.status(200).json({ ok: true });
    }
    if (!okId(id)) return res.status(400).json({ error: "bad" });
    const k = K(id);

    if (op === "list") {
      const since = Math.max(0, parseInt(body.since || "0", 10) || 0);
      const [ver] = await redis([["GET", k.ver]]);
      const v = +ver || 0;
      if (v <= since) return res.status(200).json({ ver: v, items: {} });
      const [arr] = await redis([["HGETALL", k.meta]]);
      const items = {};
      for (let i = 0; i < (arr || []).length; i += 2) {
        try {
          const m = JSON.parse(arr[i + 1]);
          if (m.v > since) items[arr[i]] = m;
        } catch {
          /* 読めないものは飛ばす */
        }
      }
      return res.status(200).json({ ver: v, items });
    }

    if (op === "get") {
      const { key } = body;
      const i = parseInt(body.i || "0", 10) || 0;
      if (!okKey(key) || i < 0 || i >= MAX_PARTS) return res.status(400).json({ error: "bad" });
      const [m, data] = await redis([["HGET", k.meta, key], ["GET", k.val(key, i)]]);
      const meta = m ? JSON.parse(m) : null;
      return res.status(200).json({ h: meta ? meta.h : null, n: meta ? meta.n : 0, del: meta ? !!meta.del : true, data: data == null ? null : data });
    }

    if (op === "wipe") {
      // このコードのクラウドのデータを全部消す（コードを作り直した時の前のコード・テストの後かたづけ）
      const [arr] = await redis([["HGETALL", k.meta]]);
      const cmds = [];
      for (let i = 0; i < (arr || []).length; i += 2) {
        let n = 0;
        try {
          n = JSON.parse(arr[i + 1]).n || 0;
        } catch {
          n = 0;
        }
        for (let j = 0; j < Math.max(n, 1); j++) cmds.push(["DEL", k.val(arr[i], j)]);
        cmds.push(["DEL", k.lock(arr[i])]);
      }
      cmds.push(["DEL", k.meta], ["DEL", k.ver], ["DEL", k.size], ["DEL", k.rate]);
      for (let i = 0; i < cmds.length; i += 200) await redis(cmds.slice(i, i + 200));
      return res.status(200).json({ ok: true, keys: (arr || []).length / 2 });
    }

    // ここから下は書く操作：1つのコードで1分に RATE 回まで
    const [cnt] = await redis([["INCR", k.rate], ["EXPIRE", k.rate, 60]]);
    if (cnt > RATE) return res.status(429).json({ error: "rate" });

    if (op === "part") {
      const i = parseInt(body.i, 10);
      if (!okUp(body.up) || !(i >= 0 && i < MAX_PARTS - 1) || typeof body.data !== "string" || body.data.length > PART) return res.status(400).json({ error: "bad" });
      await redis([["SET", k.stg(body.up, i), body.data, "EX", "600"]]);
      return res.status(200).json({ ok: true });
    }

    if (op === "put" || op === "del") {
      const { key, base } = body;
      const isDel = op === "del";
      const n = isDel ? 0 : parseInt(body.n, 10);
      if (!okKey(key) || !okHash(body.h || "") || (base != null && !okHash(base))) return res.status(400).json({ error: "bad" });
      if (!isDel && (!(n >= 1 && n <= MAX_PARTS) || typeof body.data !== "string" || body.data.length > PART || (n > 1 && !okUp(body.up)))) return res.status(400).json({ error: "bad" });
      const [got, curS, keysN, total] = await redis([["SET", k.lock(key), "1", "NX", "PX", "8000"], ["HGET", k.meta, key], ["HLEN", k.meta], ["GET", k.size]]);
      if (!got) return res.status(409).json({ error: "busy" });
      const unlock = () => redis([["DEL", k.lock(key)]]).catch(() => {});
      const cur = curS ? JSON.parse(curS) : null;
      const curH = cur ? (cur.del ? "" : cur.h) : null;
      const newH = isDel ? "" : body.h;
      // クラウドの値が、この端末が前にそろえた値（base）とちがう：ほかの端末が先に書いた → まとめて送り直してもらう
      if (cur && curH !== newH && curH !== (base == null ? null : base)) {
        await unlock();
        return res.status(409).json({ conflict: true, cur });
      }
      const sz = isDel ? 0 : (n - 1) * PART + body.data.length;
      if (!cur && keysN >= MAX_KEYS) {
        await unlock();
        return res.status(413).json({ error: "keys" });
      }
      const delta = sz - ((cur && cur.sz) || 0);
      if (delta > 0 && (+total || 0) + delta > MAX_TOTAL) {
        await unlock();
        return res.status(413).json({ error: "full" });
      }
      try {
        const cmds = [];
        if (!isDel) {
          for (let i = 0; i < n - 1; i++) cmds.push(["RENAME", k.stg(body.up, i), k.val(key, i)]);
          cmds.push(["SET", k.val(key, n - 1), body.data, "EX", String(TTL)]);
          for (let i = 0; i < n - 1; i++) cmds.push(["EXPIRE", k.val(key, i), TTL]);
        }
        for (let i = n; i < ((cur && cur.n) || 0); i++) cmds.push(["DEL", k.val(key, i)]);
        cmds.push(["INCR", k.ver]);
        const out = await redis(cmds);
        const ver = out[out.length - 1];
        const meta = { h: newH, v: ver, n, at: Date.now(), sz, ...(isDel ? { del: true } : {}) };
        await redis([
          ["HSET", k.meta, key, JSON.stringify(meta)],
          ["INCRBY", k.size, delta],
          ["EXPIRE", k.meta, TTL],
          ["EXPIRE", k.ver, TTL],
          ["EXPIRE", k.size, TTL],
          ["DEL", k.lock(key)],
        ]);
        return res.status(200).json({ ok: true, v: ver, ver });
      } catch (e) {
        await unlock();
        if (/no such key/i.test(String(e && e.message))) return res.status(409).json({ error: "parts" }); // 途中の部分が消えていた：はじめから送り直す
        throw e;
      }
    }
    return res.status(400).json({ error: "op" });
  } catch (e) {
    return res.status((e && e.status) || 500).json({ error: String((e && e.message) || e).slice(0, 200) });
  }
}
