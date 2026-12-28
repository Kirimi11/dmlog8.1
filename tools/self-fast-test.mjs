// アプリの自己対戦の「続きから」と休み方（12-28。src/cpuSelfMark.js・cpuSelfBg.js・selfSim.js）。
//   node tools/self-fast-test.mjs            覚える中身だけ（npm test で動く）
//   PW=/tmp/pw node tools/self-fast-test.mjs --web [--shot フォルダ]   本物のブラウザで：閉じる・裏に回す・ほかの画面・対戦中・係が使えない端末（npx vite build のあと）
import fs from "node:fs"; import path from "node:path";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { loadMark, saveMark, MARK_KEY, selfPace, setSelfPace } = await import("../src/cpuSelfMark.js");
const { NOT_LEARN } = await import("../src/learnKeys.js");
const D = { name: "赤", cards: [{ n: "甲", q: 40 }] }, M = { A: D, B: D, i: 1, seed: 7, run: 1 };
saveMark(M);
ok(loadMark().seed === 7 && loadMark().run === 1 && !loadMark().rev, "途中の1戦を、デッキの組と種だけで覚える");
ok(mem[MARK_KEY].length < 300, "保存は小さい");
saveMark({ ...M, ...loadMark(true) }); saveMark(loadMark(true));
ok(loadMark(true) === null && loadMark(), "続きから始めて2回続けて同じ所で落ちたら、その試合はあきらめて新しく始める");
saveMark(M); mem[MARK_KEY] = mem[MARK_KEY].replace('"ver":"dev"', '"ver":"old"');
ok(loadMark() === null, "アプリの版が変わったら、静かに最初から");
mem[MARK_KEY] = "{こわれた"; ok(loadMark() === null, "こわれていても止まらない");
saveMark({ ...M, rev: { picks: "x".repeat(5e5) } }); ok(!mem[MARK_KEY], "大きすぎる時は覚えない");
ok(selfPace() === "full" && (setSelfPace("calm"), selfPace() === "calm") && (setSelfPace("full"), selfPace() === "full"), "休み方の選びを覚える（はじめは休まず続ける）");
ok(NOT_LEARN.includes(MARK_KEY) && NOT_LEARN.includes("dmlog_cpu_selfpace"), "引き継ぎ・学習の控えには入れない");

if (process.argv.includes("--web")) {
  const { serve, browser, person, ROOT } = await import("./pvp/lib.mjs");
  const S = await serve(), b = await browser(), deck = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks[0], si = process.argv.indexOf("--shot"), SH = si > 0 ? process.argv[si + 1] : "";
  const open = async (w, h, seed, block) => {
    const p = await person(b, S.url, { name: "A", deck, w, h, seed }), g = p.g;
    if (block) await g.context().route(/self-sim/, (r) => r.abort());
    await g.context().addInitScript(() => {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/pointer: *coarse/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
      if (window.top !== window) return;
      let hid = false; Object.defineProperty(document, "hidden", { get: () => hid }); window.__hide = (v) => { hid = v; };
      const W0 = window.Worker; window.__sim = { made: 0, asks: [], ends: [] };
      window.Worker = class extends W0 {
        constructor(...a) { super(...a); this.$s = /self-sim/.test(String(a[0])); if (this.$s) { window.__sim.made++; this.addEventListener("message", ({ data: m }) => m.t === "end" && window.__sim.ends.push({ win: m.out.win, turn: m.out.turn, why: m.out.why })); } }
        postMessage(m, ...r) { if (this.$s && m.t === "play") window.__sim.asks.push({ seed: m.seed, a: m.a.name, b: m.b.name, stage: !!m.stage }); return super.postMessage(m, ...r); }
      };
    });
    await g.evaluate(() => ["dmlog_lab", "dmlog_train_on", "dmlog_build_on"].forEach((k) => localStorage.setItem(k, "1")));
    p.go = async () => { await g.reload(); await g.waitForTimeout(1200); await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await g.waitForTimeout(600); await g.locator("text=CPUの自己対戦").first().click(); await g.waitForTimeout(500); };
    p.start = () => g.locator("button", { hasText: /^自己対戦を(続きから)?始める/ }).first().click();
    p.sim = () => g.evaluate(() => window.__sim);
    p.mark = () => g.evaluate(() => JSON.parse(localStorage.getItem("dmlog_cpu_selfmark") || "null"));
    p.rev = () => g.evaluate(() => (JSON.parse(localStorage.getItem("dmlog_cpu_selfrev") || "null") || {}).n || 0);
    p.till = async (f, sec = 40) => { const t = Date.now(); while (Date.now() - t < sec * 1000) { if (await f()) return true; await g.waitForTimeout(40); } return false; };
    await p.go(); return p;
  };
  const one = async () => { // 閉じる
    const p = await open(440, 956, 3); if (SH) await p.g.screenshot({ path: path.join(SH, "self-tate.png") });
    await p.start(); await p.till(async () => (await p.sim()).asks.length); const m0 = await p.mark(), a0 = (await p.sim()).asks[0];
    await p.go(); await p.till(async () => (await p.sim()).asks.length); // 1試合目の途中で閉じて開く
    const a1 = (await p.sim()).asks[0];
    ok(m0.run === 1 && a0.seed === m0.seed && JSON.stringify(a1) === JSON.stringify(a0), `試合の途中で閉じると、次に開いた時に自動で、同じ組・同じ配りの試合の続きになる（${a1.a} 対 ${a1.b}）`);
    await p.till(async () => ((await p.mark()) || {}).rev && (await p.mark()).rev.off >= 1); const n0 = await p.rev(), off = (await p.mark()).rev.off;
    await p.go(); await p.till(async () => (await p.sim()).asks.length >= 1); const z = (await p.sim()).asks[0], n1 = await p.rev();
    ok(z.stage && n1 === n0, `打ち直しの途中（${off}場面終わった所）で閉じると、残りの場面から続ける。終わった試合は数え直さない（${n0}戦のまま）`);
    if (SH) { await p.g.waitForTimeout(3000); await p.g.screenshot({ path: path.join(SH, "self-run.png") }); }
    await p.g.locator("button", { hasText: /^自己対戦を止める/ }).click(); await p.g.waitForTimeout(1500);
    const lab = await p.g.locator("button", { hasText: /^自己対戦を続きから始める/ }).count(), s0 = (await p.sim()).asks.length; await p.go(); await p.g.waitForTimeout(2500);
    ok(lab === 1 && (await p.sim()).asks.length === 0 && s0 > 0, "自分で止めた時は、開いただけでは始まらず、ボタンが「続きから始める」になる");
    ok(!p.errs.filter((x) => !/vibrate/.test(x)).length, `エラーなし ${p.errs.filter((x) => !/vibrate/.test(x))[0] || ""}`); await p.g.context().close();
  };
  const two = async () => { // 裏に回す・対戦中・ほかの画面
    const p = await open(956, 440, 5), g = p.g; if (SH) await g.screenshot({ path: path.join(SH, "self-yoko.png") });
    await p.start(); await p.till(async () => (await p.sim()).ends.length >= 1);
    await p.till(async () => { const s = await p.sim(); return s.asks.length > s.ends.length; });
    await g.evaluate(() => window.__hide(true)); await g.waitForTimeout(1600); const e0 = (await p.sim()).ends.length; await g.waitForTimeout(4000); const s1 = await p.sim();
    ok(s1.ends.length === e0 && s1.made === 1, "裏に回っている間は、その場で止まって待つ");
    await g.evaluate(() => window.__hide(false)); ok(await p.till(async () => (await p.sim()).ends.length > e0, 15) && (await p.sim()).made === 1, "戻ると、同じ試合がそのまま続く");
    await p.till(async () => { const s = await p.sim(); return s.asks.length > s.ends.length && !s.asks[s.asks.length - 1].stage; }); await g.evaluate(() => (window.__dmlogRealBusy = 1)); await g.waitForTimeout(1800);
    const s2 = await p.sim(), k = s2.asks.length; await g.waitForTimeout(3000); const idle = (await p.sim()).asks.length === k, part = s2.asks.length > s2.ends.length;
    await g.evaluate(() => (window.__dmlogRealBusy = 0)); await p.till(async () => (await p.sim()).asks.length > k, 15); const s3 = await p.sim();
    ok(idle && part && s3.made === 2 && s3.asks[k].seed === s3.asks[k - 1].seed, "対戦などが始まると係を片付けて場所をゆずり、終わると同じ配りの試合を打ち直す");
    await g.locator("button", { hasText: /^閉じる$/ }).click(); await g.waitForTimeout(400); await g.locator("button", { hasText: /^ホーム$/ }).last().click(); const rest = await p.till(async () => (await g.locator("[data-selfchip]").innerText().catch(() => "")).includes("休けい中"), 25);
    ok(rest, "ほかの画面にすると、休みながらになる");
    const k2 = (await p.sim()).asks.length; await g.locator("[data-selfchip]").click(); const back = await p.till(async () => (await p.sim()).asks.length > k2 + 3, 25); if (!back) console.log((await g.locator("[data-selfnow],[data-selfchip]").allInnerTexts()).join("／"), k2, (await p.sim()).asks.length); ok(back, "自己対戦の画面に戻ると、休まず続ける");
    await g.locator("button", { hasText: /^休みながら/ }).click(); ok(await p.till(async () => (await g.locator("[data-selfnow]").innerText()).includes("休けい中"), 25), "「休みながら」を選ぶと、開いていても休む");
    ok(!p.errs.filter((x) => !/vibrate/.test(x)).length, `エラーなし ${p.errs.filter((x) => !/vibrate/.test(x))[0] || ""}`); await g.context().close();
  };
  const three = async () => { // 係が使えない端末
    const p = await open(440, 956, 9, true); await p.start();
    ok(await p.till(async () => p.g.evaluate(() => document.querySelectorAll('iframe[src*="cpu=1"]').length === 2), 40), "係を読めない端末では、前の形（見えない画面2つ）で続ける"); await p.g.context().close();
  };
  await Promise.all([one(), two(), three()]); await b.close();
}
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
