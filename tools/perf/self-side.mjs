// 裏の自己対戦が、操作と対戦のじゃまをしていないかを測る（12-28）：同じ画面・同じ種で、自己対戦なし／ありをくらべる
//   npx vite build のあと：PW=/tmp/pw node tools/perf/self-side.mjs [--on 0,1] [--turns 6（CPU対戦で渡す番の数）] [--only 対戦,画面,メモリ] [--seed 1] [--pad 1500（端末の保存をこのKBまで増やす）] [--shot フォルダ]
// 考え：CPUの先読み1回の時間（ミリ秒）と、その中で打てた回数。遅れ：画面の1枚が34ミリ秒より長くかかった分（1秒あたりミリ秒）。長い仕事：50ミリ秒をこえた処理（1分あたりの回数と、いちばん長い物）
import fs from "node:fs"; import path from "node:path";
import { serve, browser, person, ROOT } from "../pvp/lib.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }, nap = (ms) => new Promise((r) => setTimeout(r, ms));
const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks, S = await serve({ dist: arg("dist", "") || undefined }), only = arg("only", "対戦,画面").split(","), SHOT = arg("shot", "");
const ANS = ["^確認した", "^攻撃を受ける", "^とどめを受ける", "^受ける", "^ブロックしない", "^選ばない", "^使わない", "^何も使わない", "^この効果を使わない", "^OK", "^しない$", "^(残り)?\\d+枚まとめて引く", "^1枚引く", "^決定(?!（0)", "^次へ$"];
const step = (g, end) => g.evaluate(([A, end]) => { const L = [...document.querySelectorAll("button")].filter((b) => b.offsetWidth && !b.disabled); for (const a of A) { const b = L.find((x) => new RegExp(a).test(x.innerText.trim())); if (b) return b.click(), "答え"; } const t = L.find((x) => x.innerText.trim() === "ターン終了"); if (t && end) t.click(); return t ? "番" : ""; }, [ANS, end]);
const myTurn = async (g, sec) => { const t = Date.now(); let n = 0; while (Date.now() - t < sec * 1000) { n = (await step(g, false)) === "番" ? n + 1 : 0; if (n > 3) return true; await nap(300); } return false; };
const press = async (g, re, ms) => { await g.locator("button", { hasText: re }).first().click({ timeout: 8000 }); await nap(ms); };
async function open(b, on) {
  const p = await person(b, S.url, { name: "A", deck: decks[0], w: 440, h: 956, seed: +arg("seed", 1) }), g = p.g;
  await g.context().addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (/pointer: *coarse/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
    const T = window.top, W0 = window.Worker; T.__m = T.__m || { look: [], self: [0, 0], fr: [0, 0], long: [], pause: 0 };
    window.Worker = class extends W0 { constructor(...a) { super(...a); const u = String(a[0]); this.$at = new Map();
      if (/ookWorker/.test(u)) this.addEventListener("message", ({ data: m }) => { const t = this.$at.get(m.id); if (t) T.__m.look.push([performance.now() - t, m.n || 0]); });
      if (/self-sim/.test(u)) this.addEventListener("message", ({ data: m }) => m.t === "end" && T.__m.self[m.out.v != null || m.out.why === "途中" ? 1 : 0]++); }
      postMessage(m, ...r) { if (m && m.id != null) this.$at.set(m.id, performance.now()); return super.postMessage(m, ...r); } };
    if (T !== window) return;
    let last = 0; const f = (t) => { if (last) (T.__m.fr[0] += t - last), (T.__m.fr[1] += Math.max(0, t - last - 34)); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => T.__m.long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] });
  });
  await g.evaluate(([on, pad]) => { ["dmlog_lab", "dmlog_train_on", "dmlog_build_on"].forEach((k) => localStorage.setItem(k, "1")); if (on) localStorage.setItem("dmlog_cpu_selfwant", '{"on":1}'); if (pad) localStorage.setItem("pad", "あ".repeat(pad * 500)); }, [on, +arg("pad", 1500)]);
  await g.reload(); await nap(on ? 14000 : 3000); return p;
}
const reset = (g) => g.evaluate(() => { const m = window.__m; m.look = []; m.self = [0, 0]; m.fr = [0, 0]; m.long = []; window.__t0 = performance.now(); });
const read = (g) => g.evaluate(() => ({ ...window.__m, sec: (performance.now() - window.__t0) / 1000 }));
const av = (l) => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : 0);
const row = (n, on, m, x = {}) => console.log(`${n}・自己対戦${on ? "あり" : "なし"}`, JSON.stringify({ 秒: Math.round(m.sec), "遅れms/秒": +(m.fr[1] / (m.fr[0] / 1000)).toFixed(1), "長い仕事/分": +((m.long.length / m.sec) * 60).toFixed(1), 最長ms: Math.max(0, ...m.long), 自己対戦の試合: m.self[0], 打ち直し: m.self[1], ...x }));
for (const on of arg("on", "0,1").split(",").map(Number)) {
  if (only.includes("メモリ") && on) { // --only メモリ --min 10：ホームに置いたまま、係のメモリが増え続けないか（30秒ごと。いちばん大きい画面の本体、MB）
    const b = await browser(), p = await open(b, 1), bc = await b.newBrowserCDPSession(), end = Date.now() + +arg("min", 10) * 60000; await reset(p.g);
    while (Date.now() < end) { await nap(30000); let mem = 0; for (const q of (await bc.send("SystemInfo.getProcessInfo")).processInfo) if (q.type === "renderer") mem = Math.max(mem, +(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${q.id}/status`, "utf8")) || [0, 0])[1] / 1024); const m = await read(p.g); console.log(`${Math.round(m.sec)}秒 ${m.self[0]}試合 打ち直し${m.self[1]} ${Math.round(mem)}MB`); }
    await b.close();
  }
  if (only.includes("画面")) {
    const b = await browser(), p = await open(b, on), g = p.g;
    if (SHOT && on) await g.screenshot({ path: path.join(SHOT, "chip-home.png") });
    await reset(g); const t = Date.now(); let k = 0; // さわらない10秒 → 送る・下のタブを替える20秒
    await nap(10000); row("画面（さわらない）", on, await read(g)); await reset(g);
    while (Date.now() - t < 30000) { await g.mouse.wheel(0, k++ % 8 < 4 ? 300 : -300); await nap(120); if (k % 25 === 0) await g.locator("button", { hasText: /^(ホーム|分析|デッキ)$/ }).nth((k / 25) % 3).click().catch(() => {}); }
    row("画面（さわる）", on, await read(g), { エラー: p.errs.filter((x) => !/vibrate/.test(x)).slice(0, 2) }); await b.close();
  }
  if (only.includes("対戦")) {
    const b = await browser(), p = await open(b, on), g = p.g;
    await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await nap(700); if (SHOT && on) await g.screenshot({ path: path.join(SHOT, "chip-deck.png") });
    await g.locator("text=CPUと対戦").first().click(); await nap(1500); await press(g, /^このCPUと対戦する/, 2500); await press(g, /^先攻$/, 300); await press(g, /^対戦開始/, 6000);
    await myTurn(g, 60); await reset(g); let cpu = 0, k = 0, idle = [0, 0];
    for (; k < +arg("turns", 6); k++) { if (!(await step(g, true))) break; const a = Date.now(); await nap(800); if (!(await myTurn(g, 60))) break; cpu += Date.now() - a; const f0 = await g.evaluate(() => [...window.__m.fr]); await nap(5000); const f1 = await g.evaluate(() => [...window.__m.fr]); idle[0] += f1[0] - f0[0]; idle[1] += f1[1] - f0[1]; if (SHOT && on && !k) await g.screenshot({ path: path.join(SHOT, "match.png") }); }
    const m = await read(g);
    row("CPU対戦", on, m, { 番: k, "CPUの1番の秒": +(cpu / 1000 / Math.max(1, k)).toFixed(1), 考えた回数: m.look.length, 考えms: Math.round(av(m.look.map((x) => x[0]))), 打てた回数: +av(m.look.map((x) => x[1])).toFixed(1), "自分の番の遅れms/秒": +(idle[1] / Math.max(1, idle[0] / 1000)).toFixed(1), 重い印: await g.evaluate(() => localStorage.getItem("dmlog_cpu_selfheavy")), エラー: p.errs.filter((x) => !/vibrate/.test(x)).slice(0, 2) });
    await b.close();
  }
}
S.srv.close(); process.exit(0);
