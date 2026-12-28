// 人どうしの対戦の自動テストの土台（12-25）：dist をこの機械の中だけで配り、本物の api/room.js をメモリの置き場で動かす。
// 本番のサーバー・本番の部屋には一度もつながらない（外への通信は全部止める。置き場の環境変数も消してから読む）。部屋は終わると消える
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "VERCEL"]) delete process.env[k];
const req = createRequire(path.join(process.env.PW || "/tmp/pw", "x.js"));
const MT = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", png: "image/png", webmanifest: "application/json" };
const all = JSON.parse(fs.readFileSync(path.join(ROOT, "public/cards.json"), "utf8")), list = Array.isArray(all) ? all : all.list || Object.values(all), byI = new Map(list.map((c) => [c.i, c]));
const COL = { 火: "#c8452f", 水: "#2f7fc8", 自然: "#3d9a4a", 光: "#d9b63a", 闇: "#5a4a78" };
const art = (i) => { const c = byI.get(i) || { n: "?", c: [] }; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="300" height="420"><rect width="100" height="140" rx="5" fill="${COL[(c.c || [])[0]] || "#999"}"/><rect x="6" y="6" width="88" height="13" fill="#fff"/><text x="50" y="16" font-size="10" text-anchor="middle" textLength="${Math.min(84, c.n.length * 10)}" lengthAdjust="spacingAndGlyphs">${c.n.replace(/[<&]/g, "")}</text></svg>`; }; // 公式の絵は読まない
export async function serve(o = {}) { // o.dist：別の版の画面（公開の直後に、古い画面と新しい画面が同じ部屋に入る時のまね）。o.sync：引き継ぎコードの置き場（api/sync.js）も動かす
  const { default: room } = await import(new URL("../../api/room.js", import.meta.url)), { default: friend } = await import(new URL("../../api/friend.js", import.meta.url));
  const API = { "/api/room": room, "/api/friend": friend, ...(o.sync ? { "/api/sync": (await import(new URL("../../api/sync.js", import.meta.url))).default } : {}) };
  const DIST = o.dist || path.join(ROOT, "dist"), net = { down: 0, calls: 0, bad: [], cmds: 0, by: {}, out: 0, store: 0 }; // cmds：置き場の命令の数（12-27。無料の枠は月50万回）、by：呼び出しの種類ごとの回数、out：返事の大きさ、store：置き場から読んだ大きさ
  globalThis.__dmlogRoomCount = (c) => { net.cmds += c.length; for (const [k] of c) net.by["#" + k] = (net.by["#" + k] || 0) + 1; }; globalThis.__dmlogFriendCount = (c) => { net.fr = (net.fr || 0) + c.length; };
   // down：この時刻まで、部屋の通信を失敗させる（電波が切れた時のまね）
  const srv = http.createServer((q, s) => {
    const p = decodeURIComponent(q.url.split("?")[0]), send = (t, b) => (s.setHeader("content-type", t), s.end(b));
    if (API[p]) {
      net.calls++;
      if (Date.now() < net.down) { s.statusCode = 503; return s.end("{}"); }
      let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { q.body = b; const kind = p.slice(5) + ":" + (q.method === "GET" ? "poll" : (b.match(/"op":"(\w+)"/) || [])[1]); net.by[kind] = (net.by[kind] || 0) + 1; s.status = (c) => { s.statusCode = c; if (c >= 400) net.bad.push(c); return s; }; s.json = (o) => { const t = JSON.stringify(o); net.out += Buffer.byteLength(t); s.setHeader("content-type", "application/json"); s.end(t); }; API[p](q, s); }); return;
    }
    if (/^\/(cardimg|prodimg|matimg)\//.test(p)) return send("image/svg+xml", art(p.replace(/^\/\w+\//, "").replace(/\.jpg$/, "")));
    const f = path.join(DIST, path.normalize(p === "/" ? "/index.html" : p));
    if (f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile()) return send((MT[f.split(".").pop()] || "application/octet-stream") + ";charset=utf-8", fs.readFileSync(f));
    s.statusCode = 404; s.end("{}");
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.on("listening", r));
  return { srv, net, url: `http://127.0.0.1:${srv.address().port}/` };
}
export async function browser() {
  const { chromium } = req("playwright");
  let exe, args = [];
  try { const sp = (await import(req.resolve("@sparticuz/chromium"))).default; exe = await sp.executablePath(); args = sp.args.filter((a) => a !== "--single-process"); } catch { /* playwright のブラウザを使う */ }
  return chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}), args });
}
// 1人分の画面（保存データは人ごとに別）。乱数は種で決める
export async function person(b, url, { name, deck, w, h, seed, dir }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: "block" }), errs = [];
  if (dir) await c.addInitScript((d) => localStorage.setItem("dmlog_duel_dir", d), dir); // 画面の向きの選び（src/rotate.js）
  await c.route((u) => !String(u).startsWith(url), (r) => r.abort());
  await c.addInitScript((s) => { let x = s >>> 0; Math.random = () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, seed);
  const g = await c.newPage();
  g.on("pageerror", (e) => errs.push(e.message.slice(0, 300)));
  g.on("console", (m) => m.type() === "error" && !/Failed to load|net::/.test(m.text()) && errs.push("表示 " + m.text().slice(0, 300)));
  g.on("dialog", (d) => d.accept());
  await g.goto(url); await g.waitForFunction(() => window.storage);
  await g.evaluate(async ([d, self]) => { localStorage.setItem("dmlog_deck_on", "1"); if (self) ["dmlog_lab", "dmlog_train_on"].forEach((k) => localStorage.setItem(k, "1")), localStorage.setItem("dmlog_cpu_selfwant", '{"on":1}'); await window.storage.set("deck_lists", JSON.stringify([{ id: "d0", name: d.name, cards: d.cards, format: "original", archetype: d.name }]), false); }, [deck, !!process.env.SELF]); // SELF=1：裏の自己対戦を始めたままにして遊ぶ
  await g.goto(url); await g.waitForTimeout(1200);
  return { name, g, c, errs, w, h };
}
