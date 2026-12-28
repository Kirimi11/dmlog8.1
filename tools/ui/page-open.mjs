// 12-28：機能の画面が「1つのページ」として開くか、全部の画面を本物のブラウザで見る（部分的な窓・うしろが見える窓になっていないか、端末の「戻る」で閉じるか）
// 使い方：npx vite build のあと  PW=/tmp/pw node tools/ui/page-open.mjs <絵を残すフォルダ> [yoko|tate] [a|b|c|d]（3つ目は一部だけ。別々に同時に流せる）
// 新しい機能の画面を足したら、下の WALK に開き方を1行足す
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const R = new URL("../..", import.meta.url).pathname, D = process.env.DIST || path.join(R, "dist"), OUT = process.argv[2] || "/tmp/page-open", yoko = process.argv[3] === "yoko";
fs.mkdirSync(OUT, { recursive: true });
const req = createRequire(path.join(process.env.PW || "/tmp/pw", "x.js"));
let pw; try { pw = req("playwright").chromium; } catch { pw = req("playwright-core").chromium; }
const spart = (await import(req.resolve("@sparticuz/chromium"))).default;
const MT = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", png: "image/png", svg: "image/svg+xml", webmanifest: "application/json" };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html"; const f = path.join(D, path.normalize(p));
  if (/^\/(cardimg|prodimg)\//.test(p)) { s.setHeader("content-type", "image/svg+xml"); return s.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="300" height="420"><rect width="100" height="140" rx="5" fill="#a33"/></svg>'); }
  if (f.startsWith(D) && fs.existsSync(f) && fs.statSync(f).isFile()) { s.setHeader("content-type", (MT[f.split(".").pop()] || "application/octet-stream") + ";charset=utf-8"); return s.end(fs.readFileSync(f)); }
  s.statusCode = 404; s.end("{}"); }).listen(0, "127.0.0.1");
await new Promise((r) => srv.on("listening", r));
const U = `http://127.0.0.1:${srv.address().port}/`;
const decks = JSON.parse(fs.readFileSync(path.join(R, "tools/headless/bench-decks.json"), "utf8")).decks.slice(0, 5), sam = JSON.parse(fs.readFileSync(path.join(R, "tools/screens/sample.json"), "utf8"));
const b = await pw.launch({ executablePath: await spart.executablePath(), args: spart.args.filter((a) => a !== "--single-process"), headless: true });
const c = await b.newContext({ viewport: yoko ? { width: 956, height: 440 } : { width: 440, height: 956 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: "block" }); // iPhone 17 Pro Max
await c.route((u) => !String(u).startsWith(U), (r) => r.abort());
await c.addInitScript(() => { const f = () => document.documentElement && (document.documentElement.style.setProperty("--sa-top", innerWidth > innerHeight ? "0px" : "59px"), document.documentElement.style.setProperty("--sa-bottom", "24px")); f(); document.addEventListener("DOMContentLoaded", f); });
const g = await c.newPage(); let ng = 0, n = 0; const errs = [];
g.on("pageerror", (e) => errs.push(e.message.slice(0, 200))); g.on("dialog", (d) => d.accept());
const ok = (t, v, x = "") => { if (!v) ng++; console.log(`${v ? "OK" : "NG"} ${t}${v ? "" : " " + x}`); };
await g.goto(U); await g.waitForFunction(() => window.storage);
await g.evaluate(async ([ds, d, on]) => { for (const k of ["dmlog_deck_on", "dmlog_lab", "dmlog_build_on", "dmlog_train_on", ...on]) localStorage.setItem(k, "1"); const put = (k, v) => window.storage.set(k, JSON.stringify(v), false); await put("deck_lists", ds.map((x, i) => ({ id: "d" + i, name: x.name, cards: x.cards, format: "original", archetype: x.name }))); await put("matches", d.matches); await put("tournament_points", d.tournamentPoints); }, [decks, sam, [...fs.readFileSync(path.join(R, "src/cpuLock.js"), "utf8").matchAll(/const (?:LAB|DECK) = "([^"]+)"/g)].map((m) => m[1])]);
await g.goto(U); await g.waitForTimeout(1500);
const wait = (ms) => g.waitForTimeout(ms);
const press = async (t, last = false) => { const l = g.locator("button, a, summary, [role=button], label").filter({ visible: true }), re = t instanceof RegExp ? t : null; const x = re ? l.filter({ hasText: re }) : g.getByRole("button", { name: t, exact: true }).or(g.getByText(t, { exact: true })).filter({ visible: true }); const k = await x.count(); if (!k) return false; await x.nth(last ? k - 1 : 0).evaluate((e) => (e.closest("button,a,summary,[role=button],label") || e).click()); await wait(700); return true; };
const st = () => g.evaluate(() => { const p = [...document.querySelectorAll("[data-page]")].pop(); const r = p && p.getBoundingClientRect(); return { n: document.querySelectorAll("[data-page]").length, h: history.state && history.state.dmPage, y: Math.round(scrollY), lock: getComputedStyle(document.documentElement).overflowY, full: !!r && r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, bg: p && getComputedStyle(p).backgroundColor, top: p && (() => { const e = document.elementFromPoint(innerWidth / 2, 2); return !!e && p.contains(e); })(), wide: p && [...p.querySelectorAll("*")].some((e) => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('[style*="overflow"] [style*="overflow"]') && getComputedStyle(e).position !== "fixed"), t: p && p.getAttribute("aria-label") }; });
// 開く → 画面いっぱいか → 絵 → 端末の「戻る」で閉じて、前の位置のままか。keep：開いたままにして中へ進む
const page = async (name, open, { keep = false, by = "back" } = {}) => {
  const a = await st(); let did = true;
  for (const o of [].concat(open)) did = (typeof o === "function" ? await o() : await press(o)) !== false && did;
  await wait(500); const s = await st();
  await g.screenshot({ path: path.join(OUT, `${yoko ? "y" : "t"}-${process.argv[4] || "all"}${String(++n).padStart(2, "0")}-${name}.png`) });
  ok(`${name}：1つのページで開く（${s.t}）`, did && s.n === a.n + 1 && s.full && s.top && /^rgb\(/.test(s.bg) && s.lock === "hidden" && s.h >= 1, JSON.stringify({ did, a, s }));
  if (keep || s.n <= a.n) return;
  if (by === "back") await g.evaluate(() => history.back()); else await g.locator("[data-pageback]").last().click();
  await wait(500); const z = await st();
  ok(`${name}：戻ると前の画面・同じ位置`, z.n === a.n && z.y === a.y && (z.h || 0) === (a.h || 0), JSON.stringify({ a, z }));
};
const back = async () => { await g.evaluate(() => history.back()); await wait(600); };
const tab = (t) => press(t, true);
export { g, press, page, back, tab, ok, wait, st };
const WALK = process.env.WALK;
if (WALK) await (await import(path.resolve(WALK))).default({ g, press, page, back, tab, ok, wait, st });
else await (await import("./page-open-walk.mjs")).default({ g, press, page, back, tab, ok, wait, st, part: (k) => !process.argv[4] || process.argv[4] === k });
ok("画面のエラーがない", !errs.length, errs.slice(0, 3).join(" / "));
await b.close(); srv.close();
console.log(ng ? `NG ${ng}` : "page-open ALL OK"); process.exit(ng ? 1 : 0);
