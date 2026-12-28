// 12-28：裏で自己対戦を動かしたまま全部のページを開いて、ほかのページの物（飛ぶカード・大きく出したカード・帯・盤面）が出ないかを、本物のブラウザで見る
// 使い方：npx vite build のあと  PW=/tmp/pw node tools/ui/page-bg.mjs <絵を残すフォルダ> [yoko|tate] [tab|deck|match]（3つ目は、一部だけ。別々に同時に流せる）
// 見方：表の画面（いちばん外の document）に足された物を全部覚え、盤面のページではない時に盤面の物が1つでもあれば NG。
//       iframe（裏の試合）は、画面の外に置いてあり、見えず、押せないことを確かめる
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const R = new URL("../..", import.meta.url).pathname, D = process.env.DIST || path.join(R, "dist"), OUT = process.argv[2] || "/tmp/page-bg", yoko = process.argv[3] === "yoko", part = (k) => !process.argv[4] || process.argv[4] === k;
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
const decks = JSON.parse(fs.readFileSync(path.join(R, "tools/headless/bench-decks.json"), "utf8")).decks.slice(0, 5);
decks[0] = { name: "零無", cards: [{ n: "滅亡の起源 零無", q: 1 }, ...decks[4].cards] }; // ゲーム開始時に動くカードが入ったデッキ
const b = await pw.launch({ executablePath: await spart.executablePath(), args: spart.args.filter((a) => a !== "--single-process"), headless: true });
const c = await b.newContext({ viewport: yoko ? { width: 956, height: 440 } : { width: 440, height: 956 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: "block" }); // iPhone 17 Pro Max
await c.route((u) => !String(u).startsWith(U), (r) => r.abort());
const g = await c.newPage(); let ng = 0; const errs = [];
g.on("pageerror", (e) => errs.push(e.message.slice(0, 200))); g.on("dialog", (d) => d.accept());
const ok = (t, v, x = "") => { if (!v) ng++; console.log(`${v ? "OK" : "NG"} ${t}${v ? "" : " " + x}`); };
await c.addInitScript(() => {
  const calls = (window.top.__calls = window.top.__calls || []), bg = window.top !== window; // 端末に出る物（振動・点けたまま・音・確認の窓）
  const note = (k) => (bg ? calls.push(k) : 0);
  try { navigator.vibrate = () => (note("vibrate"), true); if (navigator.wakeLock) navigator.wakeLock.request = async () => (note("wakeLock"), { release: async () => {}, addEventListener() {} }); } catch { /* なし */ }
  ["alert", "confirm", "prompt"].forEach((k) => { const f = window[k]; window[k] = (...a) => (note(k), bg ? undefined : f.apply(window, a)); });
  if (bg) return;
  window.__seen = []; window.__page = "";
  // 本物では、デッキの画面を開いている間は自己対戦が休む（cpuSelfBg.js の busyWhy）。ここではわざと休ませずに、裏で動いたまま全部のページを見る（__real＝1 で本物と同じに戻す）
  let scr = ""; Object.defineProperty(window, "__dmlogScreen", { get: () => (window.__real ? scr : ""), set: (v) => { scr = v; }, configurable: true });
  const Q = "[data-cid],[data-zone],[data-flylayer],[data-shards],[data-discshow],[data-pickshow],[data-landtop]";
  new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; const e = n.matches(Q) ? n : n.querySelector(Q); if (e) window.__seen.push([window.__page, [...e.attributes].map((a) => a.name).filter((k) => /^data-/.test(k)).join()]); }))).observe(document, { childList: true, subtree: true });
});
await g.goto(U); await g.waitForFunction(() => window.storage);
await g.evaluate(async (ds) => { for (const k of ["dmlog_deck_on", "dmlog_lab", "dmlog_build_on", "dmlog_train_on"]) localStorage.setItem(k, "1"); await window.storage.set("deck_lists", JSON.stringify(ds.map((d, i) => ({ id: "d" + i, name: d.name, cards: d.cards, format: "original", archetype: d.name }))), false); }, decks);
await g.goto(U); await g.waitForTimeout(1500);
const press = async (t, o = {}) => { const l = g.getByText(t, { exact: o.exact !== false }); const n = await l.count(); if (!n) return false; await l.nth(o.last ? n - 1 : 0).click({ timeout: 4000 }).catch(() => {}); await g.waitForTimeout(o.ms || 900); return true; };
const frames = () => g.evaluate(() => [...document.querySelectorAll("iframe")].map((f) => { const r = f.getBoundingClientRect(); let o = 1; for (let e = f; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return { t: f.title, off: r.right <= 0 || r.left >= innerWidth, o, st: (() => { try { return ((f.contentWindow.__dmlogCpuNow && f.contentWindow.__dmlogCpuNow()) || {}).st?.turn ?? -1; } catch { return -2; } })() }; }));
let n = 0;
// ページを開いて、少し待って、盤面の物が出ていないかを見る。board：盤面のページ
const look = async (name, { board = false, ms = 2500 } = {}) => {
  await g.evaluate((p) => { window.__page = p; window.__seen = []; }, name); await g.waitForTimeout(ms);
  await g.screenshot({ path: path.join(OUT, `${yoko ? "y" : "t"}-${process.argv[4] || "all"}${String(++n).padStart(2, "0")}-${name}.png`) });
  const r = await g.evaluate(() => ({ s: window.__seen, now: document.querySelectorAll("[data-cid],[data-flylayer]").length })), f = await frames();
  if (!board) ok(`${name}：盤面の物が出ない`, !r.s.length && !r.now, JSON.stringify(r.s.slice(0, 3)) + r.now);
  ok(`${name}：裏の画面は外に置かれて見えない（${f.length}つ・ターン ${f.map((x) => x.st).join("/")}）`, f.every((x) => x.off && x.o === 0), JSON.stringify(f));
};
const nav = (t) => press(t, { last: true });
const home = () => g.getByText("一人回し", { exact: true }).count();
const back = async () => { // デッキの最初の画面まで戻る
  for (let i = 0; i < 4; i++) {
    const pb = g.locator("[data-pageback]"); if (await pb.count()) { await pb.last().click({ timeout: 2000 }).catch(() => {}); await g.waitForTimeout(600); if ((await home()) && !(await g.locator('[role="dialog"],[data-page]').count())) return; continue; } // ページ（PageBox）は、その「戻る」で。下の画面の「もどる」を押さない
    for (const t of ["閉じる", "もどる", "戻る"]) { const l = g.getByRole("button", { name: t }).filter({ visible: true }); if (await l.count()) { await l.last().click({ timeout: 2000 }).catch(() => {}); await g.waitForTimeout(500); break; } }
    if ((await home()) && !(await g.locator('[role="dialog"],[data-page]').count())) return;
  }
};
await nav("デッキ");
await press("CPUの自己対戦"); await press("自己対戦を始める"); await press("戻る", { last: true });
await g.waitForFunction(() => document.querySelectorAll("iframe").length >= 2, null, { timeout: 40000 }).catch(() => {});
await g.waitForTimeout(3000);
ok("自己対戦が裏で動いている", (await frames()).length >= 2, JSON.stringify(await frames()));
if (part("tab")) for (const t of ["ホーム", "カレンダー", "分析", "ポイント", "設定", "デッキ"]) { await nav(t); await look(t, { ms: 1800 }); }
await nav("デッキ");
if (part("deck")) for (const t of ["一人回し", "デッキ作成", "プレイマット", "CPUと構築する", "CPUとチャット", "振り返り", "CSシミュレーター", "好きな盤面で練習", "人と対戦"]) { ok(`${t}を開く`, await press(t)); await look(t, { ms: 1800, board: t === "一人回し" }); await back(); }
await g.evaluate(() => { window.__real = 1; }); await g.waitForTimeout(1500); // CPU対戦は本物と同じ（自己対戦は休む）
if (part("match")) {
ok("CPUと対戦を開く", await press("CPUと対戦"));
await look("CPUと対戦の始める前", { ms: 1500 });
await press("このCPUと対戦する");
await look("CPUと対戦の待合画面", { ms: 7000 });
ok("対戦開始を押す", await press("対戦開始")); await look("CPUとの対戦", { board: true, ms: 7000 });
ok("対戦の画面には盤面が出る", await g.evaluate(() => document.querySelectorAll("[data-cid]").length > 3));
await press("メニュー", { exact: false }); await press("投了", { exact: false }); await press("投了する", { exact: false, last: true }); await g.waitForTimeout(3500);
if (await g.getByText("対戦ルーム", { exact: true }).count()) await look("対戦のあとの待合画面", { ms: 4000 }), ok("待合画面に出ている", await g.getByText("対戦ルーム", { exact: true }).isVisible()), (await press("リプレイを見る", { exact: false })) && (await look("リプレイ一覧", { ms: 1500 })); else ok("投了して待合画面に戻る", false, (await g.evaluate(() => document.body.innerText)).slice(-300));
}
const calls = await g.evaluate(() => window.__calls);
ok("裏の画面が、振動・音・点けたまま・確認の窓を出していない", !calls.length, JSON.stringify(calls.slice(0, 5)));
ok("画面のエラーがない", !errs.length, errs.slice(0, 3).join(" / "));
await b.close(); srv.close();
console.log(ng ? `NG ${ng}` : "page-bg ALL OK"); process.exit(ng ? 1 : 0);
