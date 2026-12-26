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
    t = t.replace("  const [showPeek, setShowPeek]", "  globalThis.__sp = { get end() { return { setSplash, setVsPhase, setVsReady, setRoomRec, setVsResult, setCpuLast, setCpuKnown, setCpuJob }; }, setShards, setDisc, setOppMove, setOppSnap, get st() { return st; }, get oppSnap() { return oppSnap; } }; // 写す時だけ：短く出る物を、その場で出す\n  const [showPeek, setShowPeek]");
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
  if (/^\/(cardimg|prodimg|matimg)\//.test(p)) return send("image/svg+xml", svg(p.replace(/^\/\w+\//, "").replace(/\.jpg$/, "")));
  const f = path.join(R, "public", path.normalize(p)); if (f.startsWith(path.join(R, "public")) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(/json$/.test(f) ? "application/json" : "application/octet-stream", fs.readFileSync(f));
  s.statusCode = 404; s.end("{}"); }).listen(0, "127.0.0.1"); await new Promise((r) => srv.on("listening", r));
const O = process.argv[3]; fs.mkdirSync(O, { recursive: true });
const exe = await spart.executablePath();
const Q = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const one = async (x) => { // 3つずつ並べて写す
  const b = await pw.launch({ executablePath: exe, args: spart.args, headless: true });
  const g = await (await b.newContext({ viewport: { width: x.w || 390, height: x.h || 664 }, deviceScaleFactor: 2, hasTouch: true })).newPage(); const errs = []; g.on("dialog", (d) => d.accept().catch(() => {})); g.on("pageerror", (e) => errs.push(e.message.slice(0, 200))); if (x.sweep) await g.addInitScript(() => (window.__dmlogSweepOn = true));
  await g.goto(`http://127.0.0.1:${srv.address().port}/?q=${encodeURIComponent(JSON.stringify(x.q))}`); await g.waitForSelector('[data-zone="battle"]', { timeout: 15000 }).catch(() => {}); if (!(await g.$('[data-zone="battle"]'))) { console.log(x.name, "NG 画面が出ない", errs[0]); return b.close(); } await g.waitForTimeout(x.wait || 500);
  if (x.tapOn != null) { await g.locator('[data-zone="battle"] [data-cid]').nth(x.tapOn).click(); await g.waitForTimeout(300); }
  if (x.oppOn != null) { await g.locator(`[data-zone="opp"] [data-oppc="${x.oppOn}"]`).click(); await g.waitForTimeout(300); }
  for (const t of x.press || []) { await g.locator(t).first().click(); await g.waitForTimeout(300); } // 押すもの（CSS か text=）
  if (x.drag) { const c = await g.locator(`[data-zone="${x.drag[0]}"] [data-cid]`).nth(x.drag[1]).boundingBox(), z = await g.locator(`[data-zone="${x.drag[2]}"]`).last().boundingBox(); await g.mouse.move(c.x + 12, c.y + 20); await g.mouse.down(); await g.mouse.move(c.x + 12, c.y - 10, { steps: 3 }); await g.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 5 }); await g.waitForTimeout(120); if (!x.keep) { await g.mouse.up(); await g.waitForTimeout(x.after || 900); } }
  for (const t of x.then || []) { await g.locator(t).first().click(); await g.waitForTimeout(400); } // 動かした後に押すもの
  if (x.hold) { const c = await g.locator(`[data-zone="${x.hold[0]}"] [data-cid]`).nth(x.hold[1]).boundingBox(); await g.mouse.move(c.x + 12, c.y + 20); await g.mouse.down(); await g.waitForTimeout(550); await g.mouse.up(); await g.waitForTimeout(200); }
  if (x.at) { const c = await g.locator(x.at[0]).first().boundingBox(); await g.mouse.click(c.x + x.at[1], c.y + x.at[2]); await g.waitForTimeout(300); } // 要素の左上からのずれで押す（押せる範囲の確かめ）
  for (const [k, sel, dx, dy, to, tx, ty] of x.acts || []) { // 指でする操作を順に：["tap", 要素, 左上からのずれ] ["drag", 要素, ずれ, 行き先, ずれ]
    const p = async (s, a, b) => { const r = await g.locator(s).first().boundingBox(); return [r.x + (a ?? r.width / 2), r.y + (b ?? r.height / 2)]; };
    if (k === "tap") await g.touchscreen.tap(...await p(sel, dx, dy));
    else { await g.mouse.move(...await p(sel, dx, dy)); await g.mouse.down(); await g.mouse.move(...await p(sel, (dx ?? 20) + 4, (dy ?? 20) - 20), { steps: 3 }); await g.mouse.move(...await p(to, tx, ty), { steps: 10 }); if (k !== "hold") await g.mouse.up(); }
    await g.waitForTimeout(500);
  }
  if (x.run) console.log(x.name, "run", JSON.stringify(await new (Object.getPrototypeOf(async () => {}).constructor)("g", x.run)(g).catch((e) => "NG " + e.message.slice(0, 300)))); // 場面ごとの確かめ（g＝画面）
  for (const [js, ms, nm] of x.js || []) { await g.evaluate(js); await g.waitForTimeout(ms || 400); if (nm) await g.screenshot({ path: path.join(O, nm + ".png") }); } // 12-25：画面の中で動かす文 [文, 待つ時間, 写す名前]（x.sweep で window.__dmlogSweep が使える）
  if (x.turn) { await g.setViewportSize({ width: x.turn[0], height: x.turn[1] }); await g.waitForTimeout(500); }
  await g.screenshot({ path: path.join(O, x.name + ".png") });
  if (x.eval) console.log(x.name, "eval", JSON.stringify(await g.evaluate(x.eval)));
  const m = await g.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; }; const cs = [...document.querySelectorAll('[data-zone="battle"] [data-cid]')].map((e) => e.getBoundingClientRect()); const sc = document.querySelector("#sc"); const SA = { l: +(getComputedStyle(sc0()).getPropertyValue('--dmSL') || '0').replace('px', ''), r: +(getComputedStyle(sc0()).getPropertyValue('--dmSR') || '0').replace('px', ''), b: +(getComputedStyle(sc0()).getPropertyValue('--dmSB') || '0').replace('px', '') }; function sc0() { return document.querySelector('#sc'); }
    const act = [...document.querySelectorAll('button, [data-zone="mana"], [data-zone="grave"], [data-zone="deck"], [data-zone="hyper"], [data-zone="gr"], [data-zone="hand"] [data-cid]')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width && getComputedStyle(x.e).visibility !== 'hidden');
    const nm = (e) => (e.getAttribute('aria-label') || e.innerText || e.dataset.zone || 'card').replace(/\s+/g, ' ').slice(0, 12);
    const scrolled = (e) => { for (let p = e.parentElement; p && p.id !== 'sc'; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) { const a = p.getBoundingClientRect(), b = e.getBoundingClientRect(); if (b.right > a.right || b.left < a.left || b.bottom > a.bottom || b.top < a.top) return true; } return false; };
    const cam = act.filter((x) => !scrolled(x.e) && (x.r.left < SA.l - 1 || x.r.right > innerWidth - SA.r + 1)).map((x) => nm(x.e)), low = act.filter((x) => !scrolled(x.e) && x.r.bottom > innerHeight - SA.b + 1).map((x) => `${nm(x.e)}:${Math.round(x.r.bottom - (innerHeight - SA.b))}`), small = act.filter((x) => Math.min(x.r.width, x.r.height) < 44).map((x) => `${nm(x.e)} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`);
    return { big: !!document.querySelector("[data-big]"), cnt: Object.fromEntries(["hand", "battle", "mana"].map((z) => [z, document.querySelectorAll(`[data-zone="${z}"] [data-cid]`).length])), tray: document.querySelectorAll("[data-tcard]").length, cam, low: [...new Set(low)].slice(0, 14), small: [...new Set(small)].slice(0, 40), log: ((document.querySelector("[aria-label^=ログ]") || {}).ariaLabel || "").replace(/\D/g, ""), zoom: window.__zoom ? window.__zoom.n : undefined, sheet: document.querySelectorAll("[data-paysheet]").length, n: cs.length, rows: new Set(cs.map((c) => Math.round((c.top + c.bottom) / 2))).size, short: cs.length ? Math.round(Math.min(...cs.map((c) => Math.min(c.width, c.height)))) : 0, opp: r('[data-zone="opp"]'), bz: r('[data-zone="battle"]'), sh: r('[data-zone="shield"]'), mana: r('[data-zone="mana"]'), hand: r('[data-zone="hand"]'), out: [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && getComputedStyle(b).visibility !== 'hidden' && !b.closest('[style*="overflow"][style*="auto"]:not(#sc)') && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((b) => (b.getAttribute('aria-label') || b.innerText).slice(0, 12)), hit: (() => { const L = [...document.querySelectorAll('[data-land] button, [data-land] [data-zone="shield"], [data-land] [data-zone="hand"], [data-land] [data-zone="mana"], [data-land] [data-zone="grave"], [data-land] [data-zone="deck"], [data-land] [data-brkpick], [data-land] [data-zone="opp"]')].filter((e) => e.offsetWidth && !e.closest('.dmCard') && !e.closest('.dmHand')); const R = L.map((e) => e.getBoundingClientRect()), o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { if (L[i].contains(L[j]) || L[j].contains(L[i])) continue; const a = R[i], b = R[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) o.push((L[i].innerText || L[i].dataset.zone || 'card').slice(0, 8) + '×' + (L[j].innerText || L[j].dataset.zone || 'card').slice(0, 8)); } return o.slice(0, 6); })(), over: sc.scrollHeight - sc.clientHeight, xover: sc.scrollWidth - sc.clientWidth }; });
  console.log(x.name, JSON.stringify(m), errs.length ? "ERR " + errs[0] : ""); await b.close();
};
await Promise.all([0, 1, 2].map(async () => { while (Q.length) await one(Q.shift()); }));
srv.close(); process.exit(0);
