// 盤面の見た目を写す（12-24）：node tools/ui/shot.mjs <場面.json> <出力フォルダ>
// 場面.json：[{ name, w, h, q:{ me, opp, mk(印の数), omk, marks:{番号:数}, tap:何枚に1枚, evo, hand, oppTurn, head:上の帯の高さ }, tapOn:押すカードの番号 }]
// 要るもの：playwright と @sparticuz/chromium（PW=/tmp/pw のように入れた場所を渡す）。カードの絵は手元で作った仮の絵（公式の絵は読まない）
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import { build } from "esbuild";
const R = new URL("../..", import.meta.url).pathname, req = createRequire(path.join(process.env.PW || "/tmp/pw", "x.js"));
const { chromium: pw } = req("playwright"); const spart = (await import(req.resolve("@sparticuz/chromium"))).default;
const SRC = process.env.SRC || path.join(R, "src"); // 前の見た目を写す時は、前の src を別の場所に出して渡す
const patch = { name: "shot", setup(b) {
  b.onResolve({ filter: /src\/(SoloPlay|cards)\.jsx$/ }, (a) => ({ path: path.join(SRC, path.basename(a.path)) }));
  b.onLoad({ filter: /SoloPlay\.jsx$/ }, (a) => { let t = fs.readFileSync(a.path, "utf8"); const rep = (x, y) => { if (!t.includes(x)) throw new Error("見つからない：" + x); t = t.replace(x, y); };
    rep("const [vs, setVs] = useState(null)", "const [vs, setVs] = useState(globalThis.__shot ? globalThis.__shot.vs : null)");
    rep("const [vsTurn, setVsTurn] = useState(null)", "const [vsTurn, setVsTurn] = useState(globalThis.__shot ? globalThis.__shot.turn : null)");
    rep('const [vsPhase, setVsPhase] = useState("lobby")', 'const [vsPhase, setVsPhase] = useState(globalThis.__shot ? "game" : "lobby")');
    t = t.replace('=> !!vs && String(vs.room).startsWith("cpu-") && !cpuMode && labOn()', '=> !!vs && String(vs.room).startsWith("cpu-") && !cpuMode && (labOn() || !!(globalThis.__shot && globalThis.__shot.lab))');
    return { contents: t, loader: "jsx", resolveDir: path.dirname(a.path) }; });
} };
const out = await build({ entryPoints: [path.join(R, "tools/ui/shot-page.jsx")], bundle: true, format: "esm", write: false, jsx: "automatic", plugins: [patch], nodePaths: [path.join(R, "node_modules")], define: { "import.meta.env": '{"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}' }, loader: { ".png": "dataurl", ".svg": "dataurl", ".jpg": "dataurl", ".webp": "dataurl" }, logLevel: "error" });
const js = out.outputFiles[0].contents;
const all = JSON.parse(fs.readFileSync(path.join(R, "public/cards.json"), "utf8")), L = Array.isArray(all) ? all : all.list || Object.values(all), byI = new Map(L.map((c) => [c.i, c]));
const CC = { 火: "#c8452f", 水: "#2f7fc8", 自然: "#3d9a4a", 光: "#d9b63a", 闇: "#5a4a78" }; // 仮の絵：上に名前、中に絵のかわりの形、下に文の枠
const svg = (i) => { const c = byI.get(i) || { n: "?", c: [] }, a = CC[(c.c || [])[0]] || "#999", h = [...i].reduce((x, y) => (x * 31 + y.charCodeAt(0)) % 360, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="300" height="420"><rect width="100" height="140" rx="5" fill="#1d1d22"/><rect x="4" y="4" width="92" height="132" rx="3" fill="${a}"/><rect x="6" y="6" width="88" height="13" fill="#fff"/><text x="50" y="16" font-size="10" text-anchor="middle" font-family="WenQuanYi Zen Hei" textLength="${Math.min(84, c.n.length * 10)}" lengthAdjust="spacingAndGlyphs">${c.n}</text><rect x="6" y="21" width="88" height="62" fill="hsl(${h},60%,78%)"/><circle cx="50" cy="48" r="17" fill="hsl(${(h + 150) % 360},55%,45%)"/><path d="M20 83 Q50 52 80 83Z" fill="hsl(${(h + 150) % 360},55%,35%)"/><rect x="6" y="86" width="88" height="40" fill="#f7f1e2"/><path d="M10 93h78M10 100h70M10 107h76" stroke="#999" stroke-width="2"/></svg>`; };
const srv = http.createServer((q, s) => { const p = decodeURIComponent(q.url.split("?")[0]); const send = (t, b) => (s.setHeader("content-type", t), s.end(b));
  if (p === "/") return send("text/html", '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><div id="root"></div><script type="module" src="/b.js"></script>');
  if (p === "/b.js") return send("text/javascript", js);
  if (/^\/(cardimg|prodimg)\//.test(p)) return send("image/svg+xml", svg(p.replace(/^\/\w+\//, "").replace(/\.jpg$/, "")));
  const f = path.join(R, "public", path.normalize(p)); if (f.startsWith(path.join(R, "public")) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(/json$/.test(f) ? "application/json" : "application/octet-stream", fs.readFileSync(f));
  s.statusCode = 404; s.end("{}"); }).listen(0, "127.0.0.1"); await new Promise((r) => srv.on("listening", r));
const O = process.argv[3]; fs.mkdirSync(O, { recursive: true });
const exe = await spart.executablePath();
const Q = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const one = async (x) => { // 3つずつ並べて写す
  const b = await pw.launch({ executablePath: exe, args: spart.args, headless: true });
  const g = await (await b.newContext({ viewport: { width: x.w || 390, height: x.h || 664 }, deviceScaleFactor: 2, hasTouch: true })).newPage(); const errs = []; g.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  await g.goto(`http://127.0.0.1:${srv.address().port}/?q=${encodeURIComponent(JSON.stringify(x.q))}`); await g.waitForSelector('[data-zone="battle"]', { timeout: 15000 }).catch(() => {}); if (!(await g.$('[data-zone="battle"]'))) { console.log(x.name, "NG 画面が出ない", errs[0]); return b.close(); } await g.waitForTimeout(x.wait || 500);
  if (x.tapOn != null) { await g.locator('[data-zone="battle"] [data-cid]').nth(x.tapOn).click(); await g.waitForTimeout(300); }
  if (x.oppOn != null) { await g.locator(`[data-zone="opp"] [data-oppc="${x.oppOn}"]`).click(); await g.waitForTimeout(300); }
  for (const t of x.press || []) { await g.locator(t).first().click(); await g.waitForTimeout(300); } // 押すもの（CSS か text=）
  if (x.drag) { const c = await g.locator(`[data-zone="${x.drag[0]}"] [data-cid]`).nth(x.drag[1]).boundingBox(), z = await g.locator(`[data-zone="${x.drag[2]}"]`).last().boundingBox(); await g.mouse.move(c.x + 12, c.y + 20); await g.mouse.down(); await g.mouse.move(c.x + 12, c.y - 10, { steps: 3 }); await g.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 5 }); await g.waitForTimeout(120); if (!x.keep) { await g.mouse.up(); await g.waitForTimeout(500); } }
  if (x.hold) { const c = await g.locator(`[data-zone="${x.hold[0]}"] [data-cid]`).nth(x.hold[1]).boundingBox(); await g.mouse.move(c.x + 12, c.y + 20); await g.mouse.down(); await g.waitForTimeout(550); await g.mouse.up(); await g.waitForTimeout(200); }
  if (x.turn) { await g.setViewportSize({ width: x.turn[0], height: x.turn[1] }); await g.waitForTimeout(500); }
  await g.screenshot({ path: path.join(O, x.name + ".png") });
  const m = await g.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; }; const cs = [...document.querySelectorAll('[data-zone="battle"] [data-cid]')].map((e) => e.getBoundingClientRect()); const sc = document.querySelector("#sc"); return { log: ((document.querySelector("[aria-label^=ログ]") || {}).ariaLabel || "").replace(/\D/g, ""), zoom: window.__zoom ? window.__zoom.n : undefined, sheet: document.querySelectorAll("[data-paysheet]").length, n: cs.length, rows: new Set(cs.map((c) => Math.round((c.top + c.bottom) / 2))).size, short: cs.length ? Math.round(Math.min(...cs.map((c) => Math.min(c.width, c.height)))) : 0, opp: r('[data-zone="opp"]'), bz: r('[data-zone="battle"]'), sh: r('[data-zone="shield"]'), mana: r('[data-zone="mana"]'), hand: r('[data-zone="hand"]'), out: [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && getComputedStyle(b).visibility !== 'hidden' && !b.closest('[style*="overflow"][style*="auto"]:not(#sc)') && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((b) => (b.getAttribute('aria-label') || b.innerText).slice(0, 12)), hit: (() => { const L = [...document.querySelectorAll('[data-land] button, [data-land] [data-zone="shield"], [data-land] [data-zone="hand"], [data-land] [data-zone="mana"], [data-land] [data-zone="grave"], [data-land] [data-zone="deck"], [data-land] [data-brkpick], [data-land] [data-zone="opp"]')].filter((e) => e.offsetWidth && !e.closest('.dmCard') && !e.closest('.dmHand')); const R = L.map((e) => e.getBoundingClientRect()), o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { if (L[i].contains(L[j]) || L[j].contains(L[i])) continue; const a = R[i], b = R[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) o.push((L[i].innerText || L[i].dataset.zone).slice(0, 8) + '×' + (L[j].innerText || L[j].dataset.zone).slice(0, 8)); } return o.slice(0, 6); })(), over: sc.scrollHeight - sc.clientHeight, xover: sc.scrollWidth - sc.clientWidth }; });
  console.log(x.name, JSON.stringify(m), errs.length ? "ERR " + errs[0] : ""); await b.close();
};
await Promise.all([0, 1, 2].map(async () => { while (Q.length) await one(Q.shift()); }));
srv.close(); process.exit(0);
