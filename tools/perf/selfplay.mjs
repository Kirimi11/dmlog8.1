// アプリの自己対戦の速さを測る（12-28）：本物のブラウザで自己対戦の画面を開いたまま動かし、1試合・打ち直し1回の時間と、10分でこなせる試合数を出す
//   npx vite build のあと：PW=/tmp/pw node tools/perf/selfplay.mjs [--sec 240] [--dist 前の版のdist] [--seed 1] [--phone 0（スマホの休みなし）] [--shot フォルダ] [--slow 4（計算を4分の1の速さに）]
import fs from "node:fs"; import path from "node:path";
import { serve, browser, person, ROOT } from "../pvp/lib.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const SEC = +arg("sec", 240), decks = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks;
const S = await serve({ dist: arg("dist", "") || undefined }), b = await browser();
const p = await person(b, S.url, { name: "A", deck: decks[0], w: 440, h: 956, seed: +arg("seed", 1) }), g = p.g;
await g.context().addInitScript((phone) => {
  const mm = window.matchMedia.bind(window);
  window.matchMedia = (q) => (/pointer: *coarse/.test(q) ? { matches: phone, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
  if (window.top !== window) return;
  const W0 = window.Worker; window.__outs = []; // 係の返事を覗く
  window.Worker = class extends W0 { constructor(...a) { super(...a); if (/self-sim/.test(String(a[0]))) (this.postMessage = (m, ...r) => ((window.__ask = m), super.postMessage(m, ...r))), this.addEventListener("message", ({ data: m }) => (m.t === "end" ? window.__outs.push([m.out.why, m.out.turn, m.out.ms, m.out.errs]) : m.t === "err" && window.__outs.push([m.m]))); } };
  let v = 0; window.__plays = [];
  Object.defineProperty(window, "__dmlogSelfBusy", { get: () => v, set: (x) => { const t = performance.now(), c = document.querySelector("[data-selfnow]"); if (x && !v) window.__plays.push({ t0: t }); if (!x && v) { const e = window.__plays[window.__plays.length - 1]; e.t1 = t; e.ph = c ? c.innerText.slice(0, 200).replace(/\n/g, "｜") : ""; } v = x; } });
}, arg("phone", "1") !== "0");
await g.evaluate(() => ["dmlog_lab", "dmlog_train_on", "dmlog_build_on"].forEach((k) => localStorage.setItem(k, "1")));
await g.reload(); await g.waitForTimeout(1500);
await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await g.waitForTimeout(700);
await g.locator("text=CPUの自己対戦").first().click(); await g.waitForTimeout(1200);
if (+arg("slow", 0)) await (await g.context().newCDPSession(g)).send("Emulation.setCPUThrottlingRate", { rate: +arg("slow") });
const T0 = Date.now(); await g.locator("button", { hasText: /^自己対戦を始める/ }).first().click();
while (Date.now() - T0 < SEC * 1000) { await g.waitForTimeout(Math.min(5000, SEC * 100)); if (arg("ask", "") && (await g.evaluate(() => { const p = window.__plays[window.__plays.length - 1]; return p && !p.t1 && performance.now() - p.t0 > 12000; }))) { console.log("12秒より長い試合"); break; }
  if (arg("v", "")) console.log(Math.round((Date.now() - T0) / 1000), (await g.locator("[data-selfnow]").first().innerText()).replace(/\n/g, "｜")); }
const lab = (await g.locator("[data-selfnow]").first().innerText()).replace(/\n/g, "｜"); if (!/^自己対戦/.test(lab)) console.log("止まっている：" + lab);
if (arg("shot", "")) await g.screenshot({ path: path.join(arg("shot"), "self.png") });
if (arg("ask", "")) fs.writeFileSync(arg("ask"), JSON.stringify(await g.evaluate(() => window.__ask))); // 最後に頼んだ試合（長く終わらない物を調べる時）
const L = await g.evaluate(() => window.__plays), done = L.filter((x) => x.t1);
const R = done.filter((x) => /振り返り（/.test(x.ph)), G = done.filter((x) => !/振り返り（/.test(x.ph)), av = (l) => (l.length ? (l.reduce((a, x) => a + x.t1 - x.t0, 0) / l.length / 1000).toFixed(1) : "-");
let mem = 0; const bc = await b.newBrowserCDPSession(); for (const q of (await bc.send("SystemInfo.getProcessInfo")).processInfo) if (q.type === "renderer") mem = Math.max(mem, +(/VmHWM:\s+(\d+)/.exec(fs.readFileSync(`/proc/${q.id}/status`, "utf8")) || [0, 0])[1] / 1024);
console.log(JSON.stringify({ "いちばん多い時のメモリMB": Math.round(mem), 秒: Math.round((Date.now() - T0) / 1000), 試合: G.length, "1試合の秒": av(G), 打ち直し: R.length, "打ち直し1回の秒": av(R), "全体のうち動いていた割合": +(done.reduce((a, x) => a + x.t1 - x.t0, 0) / (Date.now() - T0)).toFixed(2), errs: [...new Set(p.errs)].filter((x) => !/vibrate/.test(x)).slice(0, 5) }));
console.log(G.map((x) => ((x.t1 - x.t0) / 1000).toFixed(0)).join(" "), "/", R.map((x) => ((x.t1 - x.t0) / 1000).toFixed(0)).join(" "));
if (arg("v", "")) console.log((await g.evaluate(() => window.__outs)).map((x) => x.join(" ")).join("\n"));
await b.close(); process.exit(0);
