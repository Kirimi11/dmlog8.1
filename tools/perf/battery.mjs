// 電池の減りの目安を測る（12-27）：画面ごとに、処理の時間・描き直し・見張りの回数を1秒あたりで出す。実物の iPhone の電池は測れないので、前と後を比べる目安
//   npx vite build のあと：PW=/tmp/pw node tools/perf/battery.mjs [--only 記録,一人回し] [--sec 12] [--dist 前の版のdist] [--still 秒：触らずに待ってから測る] [--shot フォルダ] [--prof 1：重い関数] [--eval 式：その画面で動かす]
// cpu：画面の計算（別の計算の係も入る）、gpu：絵をまとめる係、task：画面の本体、描：描き直し、枠：出した絵の枚数、時：見張り（タイマー）が動いた回数
import fs from "node:fs"; import path from "node:path";
import { serve, browser, person, ROOT } from "../pvp/lib.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const SEC = +arg("sec", 12), ONLY = arg("only", ""), STILL = +arg("still", 0), SHOT = arg("shot", "");
const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks, deck = (n) => decks.find((d) => d.name.includes(n)) || decks[0];
const S = await serve({ dist: arg("dist", "") || undefined }), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const press = async (g, re, ms = 1500) => { await g.locator("button", { hasText: re }).first().click({ timeout: 8000 }); await g.waitForTimeout(ms); };
const open = async (b, o = {}) => {
  const p = await person(b, S.url, { name: "A", deck: deck(o.deck || "レッドゾーン"), w: 440, h: 956, seed: o.seed || 1 });
  await p.g.evaluate(() => ["dmlog_lab", "dmlog_train_on", "dmlog_build_on"].forEach((k) => localStorage.setItem(k, "1")));
  await p.g.reload(); await p.g.waitForTimeout(1500); return p;
};
const toDeck = async (g) => { await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await g.waitForTimeout(700); };
// 効果の確認などが出ていたら閉じ、番が来るまで進める
const ANS = [/^確認した/, /^攻撃を受ける/, /^とどめを受ける/, /^受ける/, /^ブロックしない/, /^選ばない/, /^使わない/, /^何も使わない/, /^この効果を使わない/, /^OK/, /^しない$/, /^(残り)?\d+枚まとめて引く/, /^1枚引く/, /^決定(?!（0)/, /^次へ$/];
const step = (g, end) => g.evaluate(([A, end]) => { const L = [...document.querySelectorAll("button")].filter((b) => b.offsetWidth && !b.disabled); for (const a of A) { const b = L.find((x) => new RegExp(a).test(x.innerText.trim())); if (b) return b.click(), "答え"; } const t = L.find((x) => x.innerText.trim() === "ターン終了"); if (t && end) t.click(); return t ? "番" : ""; }, [ANS.map((r) => r.source), end]);
const myTurn = async (g, sec = 90) => { const t = Date.now(); let n = 0; while (Date.now() - t < sec * 1000) { n = (await step(g, false)) === "番" ? n + 1 : 0; if (n > 3) return true; await nap(400); } return false; };
const cpuGame = async (b, turns) => { const p = await open(b); await toDeck(p.g); await p.g.locator("text=CPUと対戦").first().click(); await p.g.waitForTimeout(1500); await press(p.g, /^このCPUと対戦する/, 2500); await press(p.g, /^先攻$/, 300); await press(p.g, /^対戦開始/, 6000); await myTurn(p.g); for (let i = 0; i < turns; i++) { await step(p.g, true); await nap(1500); await myTurn(p.g); } return p; };
const SC = {
  記録: (b) => open(b),
  デッキ: async (b) => { const p = await open(b); await toDeck(p.g); return p; },
  一人回し: async (b) => { const p = await open(b); await toDeck(p.g); await p.g.locator("text=一人回し").first().click(); await p.g.waitForTimeout(3000); return p; },
  CPU戦の自分の番: (b) => cpuGame(b, 2),
  人との対戦の自分の番: (b) => vsGame(b, 1),
  人との対戦の相手の番: (b) => vsGame(b, 0),
  自己対戦: async (b) => { const p = await open(b); await toDeck(p.g); await p.g.locator("text=CPUの自己対戦").first().click(); await p.g.waitForTimeout(1200); await press(p.g, /^自己対戦を始める/, 500); await press(p.g, /^閉じる$/, 300); await p.g.locator("button", { hasText: /^ホーム$/ }).last().click(); await nap(12000); return p; },
};
async function vsGame(b, mine) {
  const A = await open(b), B = await person(b, S.url, { name: "B", deck: deck("ジョーカーズ"), w: 440, h: 956, seed: 7 }), w = "perf" + Math.floor(performance.now()) + mine;
  for (const p of [A, B]) { const g = p.g; await toDeck(g); await g.locator("text=人と対戦").first().click(); await nap(800); await g.locator('input[placeholder^="合言葉"]').first().fill(w); await press(g, /^デッキを選ぶ/, 800); await press(g, /このデッキで対戦する/); }
  for (const p of [A, B]) await press(p.g, /^対戦開始$/, 500).catch(() => {});
  await nap(8000);
  const a = await myTurn(A.g, 12); if (a !== !!mine) { await step(a ? A.g : B.g, true); await nap(6000); }
  return A;
}
const measure = async (b, p, sec) => {
  const c = await p.g.context().newCDPSession(p.g), bc = await b.newBrowserCDPSession(); await c.send("Performance.enable");
  const snap = async () => { const m = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])), q = (await bc.send("SystemInfo.getProcessInfo")).processInfo, s = (t) => q.filter((x) => (t === "GPU" ? x.type === "GPU" : x.type !== "GPU")).reduce((a, x) => a + x.cpuTime, 0); return { m, cpu: s(""), gpu: s("GPU"), t: performance.now() }; };
  const a = await snap(); await nap(sec * 1000); const z = await snap(), d = (z.t - a.t) / 1000, per = (x) => +(x / d).toFixed(1);
  // 描き直しと見張りの回数は、別に4秒だけ数える（数えること自体が重いので）
  const ev = {}; bc.on("Tracing.dataCollected", (x) => x.value.forEach((e) => (ev[e.name] = (ev[e.name] || 0) + 1)));
  await bc.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "devtools.timeline.frame"] } }); await nap(4000);
  const done = new Promise((r) => bc.once("Tracing.tracingComplete", r)); await bc.send("Tracing.end"); await done; const e4 = (k) => +((ev[k] || 0) / 4).toFixed(1);
  return { cpu: per((z.cpu - a.cpu) * 1000), gpu: per((z.gpu - a.gpu) * 1000), task: per((z.m.TaskDuration - a.m.TaskDuration) * 1000), 字の計算: per((z.m.RecalcStyleDuration + z.m.LayoutDuration - a.m.RecalcStyleDuration - a.m.LayoutDuration) * 1000), 描: e4("Paint"), 枠: e4("DrawFrame"), 時: e4("TimerFire"), 動: await p.g.evaluate(() => [...new Set([document, ...[...document.querySelectorAll("iframe")].map((f) => f.contentDocument)].flatMap((x) => x.getAnimations().filter((a) => a.playState === "running").map((a) => a.animationName || "移り変わり")))].join(" ")) };
};
// --prof 1：糸（スレッド）ごとの時間と、時間のかかっている関数・見張りの上位
const prof = async (b, p, sec) => {
  const th = () => { const o = {}; for (const pid of fs.readdirSync("/proc").filter((x) => /^\d+$/.test(x))) try { if (!/chromium/.test(fs.readFileSync(`/proc/${pid}/cmdline`, "utf8"))) continue; for (const t of fs.readdirSync(`/proc/${pid}/task`)) { const s = fs.readFileSync(`/proc/${pid}/task/${t}/stat`, "utf8"), m = s.match(/\((.*)\) (.*)/), f = m[2].split(" "); o[pid + "/" + t] = [m[1], +f[11] + +f[12]]; } } catch { /* 終わった */ } return o; };
  const c = await p.g.context().newCDPSession(p.g); await c.send("Profiler.enable"); await c.send("Profiler.start"); const a = th(); await nap(sec * 1000); const z = th(), by = {}; for (const k in z) { const d = (z[k][1] - (a[k] ? a[k][1] : 0)) * 10 / sec; if (d > 1) by[z[k][0]] = (by[z[k][0]] || 0) + d; }
  console.log("  糸(ms/秒)", Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k, v]) => k + ":" + Math.round(v)).join(" "));
  const { profile: q } = await c.send("Profiler.stop"), self = {}, id = new Map(q.nodes.map((n) => [n.id, n])); q.samples.forEach((s, i) => { const n = id.get(s).callFrame, k = `${n.functionName || "?"} ${n.url.split("/").pop()}:${n.lineNumber}:${n.columnNumber}`; self[k] = (self[k] || 0) + q.timeDeltas[i] / 1000 / sec; });
  console.log("  関数(ms/秒)\n   ", Object.entries(self).sort((x, y) => y[1] - x[1]).filter(([k]) => !/\(idle\)/.test(k)).slice(0, 30).map(([k, v]) => v.toFixed(2) + " " + k).join("\n    "));
};
const row = (n, r) => console.log(n.padEnd(14, "　"), JSON.stringify(r).replace(/[{}"]/g, ""));
for (const [n, f] of Object.entries(SC)) {
  if (ONLY && !ONLY.split(",").includes(n)) continue;
  const b = await browser();
  try {
    const p = await f(b); await nap(1500 + STILL * 1000); row(n, await measure(b, p, SEC)); if (arg("prof", "")) await prof(b, p, 8);
    if (arg("eval", "")) console.log("  ", JSON.stringify(await p.g.evaluate(arg("eval", ""))));
    if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); await p.g.screenshot({ path: path.join(SHOT, n + ".png") }); }
    if (p.errs.length) console.log("  エラー", p.errs.slice(0, 2));
  } catch (e) { console.log(n, "NG", String(e.message).slice(0, 200)); }
  await b.close();
}
// CPUの番：自分は何もせず番を渡し、CPUの番 N 回分の処理の時間（1回あたり）
if (!ONLY || ONLY.includes("CPUの番")) {
  const b = await browser(), N = +arg("turns", 4);
  try {
    const p = await cpuGame(b, 1); if (arg("prof", "")) { await step(p.g, true); await nap(1200); await prof(b, p, 14); await myTurn(p.g); }
    const bc = await b.newBrowserCDPSession(), q = async () => (await bc.send("SystemInfo.getProcessInfo")).processInfo.reduce((a, x) => a + x.cpuTime, 0);
    // 番を渡してから戻ってくるまで（長くて20秒）を足す。戻ってこない時（人の答え待ち）もその20秒までで切る
    let ms = 0, t = 0, k = 0; for (; k < N; k++) { if (!(await step(p.g, true))) break; const a = await q(), t0 = Date.now(); await nap(1200); await myTurn(p.g, 19); ms += ((await q()) - a) * 1000; t += (Date.now() - t0) / 1000; await myTurn(p.g, 5); }
    row("CPUの番", { 回: k, "1回の秒": +(t / Math.max(1, k)).toFixed(1), "1秒の処理ms": Math.round(ms / t) });
  } catch (e) { console.log("CPUの番 NG", String(e.message).slice(0, 200)); }
  await b.close();
}
S.srv.close(); process.exit(0);
