// CPU どうしを自動で対戦させて、止まり・エラー・「手で処理」の依頼を数える回帰確認の道具（担当 全カード自動化1・2026-12-19）
// 使い方（先に npx vite build）：
//   node tools/bot-cpuvs.mjs --data <DmLogの書き出しJSON> [--games 6] [--sec 240] [--deck 名前の一部]
//   ブラウザ：playwright の chromium。なければ環境変数 DMLOG_CHROME_MOD に「executablePath() と args を default で出すモジュール」のパスを入れる
//            （例：@sparticuz/chromium。node_modules を /tmp などに入れて使う。リポジトリには入れない）
// しくみ：dist に bot.html を書き、vite preview で出す。bot.html に ?cpu=1 の CPU 画面を2つ並べ、同じ端末内の部屋（cpu:〜）で対戦させる。
//   部屋の記録（window.__dmlogCpuRooms）から、ターンの数・勝ち負け・req（相手に手で処理を頼んだ数）・止まり（一定時間なにも起きない）を見る。
// 結果は1試合1行。最後に「止まり N・エラー N・手で処理の依頼 N」。
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const dataF = opt("--data");
const games = +opt("--games", "6");
const sec = +opt("--sec", "240");
const stallSec = +opt("--stall", "60");
const only = opt("--deck", "");
const port = +opt("--port", "4179");
if (!dataF) { console.log("使い方：node tools/bot-cpuvs.mjs --data <書き出しJSON> [--games 6] [--sec 240]"); process.exit(2); }
const data = JSON.parse(fs.readFileSync(dataF, "utf8"));
let decks = (data.deckLists || []).filter((d) => (d.cards || []).reduce((a, c) => a + (c.q || 0), 0) >= 40);
if (only) decks = decks.filter((d) => d.name.includes(only)).concat(decks.filter((d) => !d.name.includes(only)));
if (decks.length < 1) { console.log("40枚のデッキがありません"); process.exit(2); }
if (!fs.existsSync(path.join(root, "dist/index.html"))) { console.log("先に npx vite build"); process.exit(2); }

fs.writeFileSync(path.join(root, "dist/bot.html"), `<!doctype html><meta charset="utf-8"><title>bot</title><body style="margin:0;display:flex">
<script>
window.__botStart = async (id, a, b) => {
  document.body.innerHTML = "";
  const add = (deck, pid) => { localStorage.setItem("dmlog_cpu_job", JSON.stringify({ pass: "cpu:" + id, cards: deck.cards, deckName: "CPU：" + deck.name })); const f = document.createElement("iframe"); f.src = "/?cpu=1&cpupid=" + pid; f.style.cssText = "width:390px;height:844px;border:0"; document.body.appendChild(f); };
  add(a, id + "a");
  for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 500)); const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); if (r && r.seats.p1) break; }
  add(b, id + "b");
};
window.__botLog = (id) => { const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); return r ? r.log.map((m) => m.t + ":" + m.from).join(" ") : ""; };
window.__botState = (id) => { const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); if (!r) return null;
  const c = (t) => r.log.filter((m) => m.t === t).length;
  const won = r.log.find((m, i) => m.t === "won" || m.t === "lost" || (m.t === "start" && m.from !== "server" && r.log.slice(0, i).some((x) => x.t === "turn"))); // 始め直し（1試合が終わって次の試合）
  const last = won ? r.log.indexOf(won) : r.log.length;
  return { n: r.log.length, ends: r.log.slice(0, last).filter((m) => m.t === "turn").length, req: c("req"), reqs: r.log.filter((m) => m.t === "req").map((m) => String(m.text || m.label || (m.step && m.step.text) || JSON.stringify(m).slice(0, 80)).slice(0, 80)).slice(-20), won: won ? (won.t === "start" ? "始め直し" : won.t) + ":" + won.from : "", seats: r.seats }; };
</script></body>`);

const srv = spawn(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "preview", "--port", String(port), "--strictPort"], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
await new Promise((ok) => { srv.stdout.on("data", (d) => /Local/.test(String(d)) && ok()); setTimeout(ok, 8000); });

let launchOpt = { headless: true };
if (process.env.DMLOG_CHROME_MOD) { const m = (await import(process.env.DMLOG_CHROME_MOD)).default; launchOpt = { headless: true, executablePath: await m.executablePath(), args: m.args }; }
const { chromium } = await import("playwright");
let br = null; // 1試合ごとにブラウザを立ち上げ直す（--single-process のブラウザは2つ目の画面で止まることがある）
let tot = { stall: 0, err: 0, req: 0, done: 0 };
const reqAll = {};
try {
  for (let g = 0; g < games; g++) {
    const a = decks[g % decks.length], b = decks[(g + 1) % decks.length];
    if (br) await br.close().catch(() => {});
    br = await chromium.launch(launchOpt);
    const ctx = await br.newContext({ viewport: { width: 800, height: 900 } });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 160)));
    pg.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|api\//.test(m.text())) errs.push(m.text().slice(0, 160)); });
    for (let k = 0; ; k++) { try { await pg.goto(`http://127.0.0.1:${port}/bot.html`, { waitUntil: "domcontentloaded", timeout: 90000 }); break; } catch (e) { if (k >= 2) throw e; await pg.waitForTimeout(3000); } }
    const id = "bot" + g + Date.now().toString(36);
    await pg.evaluate(([id, a, b]) => window.__botStart(id, a, b), [id, a, b]);
    const t0 = Date.now(); let last = -1, lastAt = Date.now(), st = null, why = "時間切れ";
    while (Date.now() - t0 < sec * 1000) {
      await pg.waitForTimeout(2000);
      st = await pg.evaluate((id) => window.__botState(id), id).catch(() => null);
      if (!st) continue;
      if (st.n !== last) { last = st.n; lastAt = Date.now(); }
      if (st.won) { why = "決着"; break; }
      if (Date.now() - lastAt > stallSec * 1000) { why = "止まり"; break; }
    }
    st = st || { n: 0, ends: 0, req: 0, reqs: [] };
    if (why === "止まり") tot.stall++;
    if (why === "決着") tot.done++;
    tot.err += errs.length; tot.req += st.req;
    (st.reqs || []).forEach((t) => (reqAll[t] = (reqAll[t] || 0) + 1));
    // CPUの先読み（担当 cpurl）：聞いた・答えがあった・答えがなかった・手を変えた回数と、1回の考える時間
    const lk = (await Promise.all(pg.frames().map((f) => f.evaluate(() => window.__dmlogCpuLook || null).catch(() => null)))).filter(Boolean).reduce((a, x) => ({ ask: a.ask + x.ask, ans: a.ans + x.ans, none: a.none + x.none, chg: a.chg + x.chg, ms: a.ms + x.ms }), { ask: 0, ans: 0, none: 0, chg: 0, ms: 0 });
    const lkT = lk.ask ? `・先読み ${lk.ask}回（答え${lk.ans}・なし${lk.none}・手を変えた${lk.chg}・平均${Math.round(lk.ms / Math.max(1, lk.ans + lk.none))}ミリ秒）` : "";
    // CPUの狙い（担当 cpurl）：判断の記録（dmlog_cpu_think）の狙いの数と、構築意図が入った数
    const th = await pg.evaluate(() => { try { const a = JSON.parse(localStorage.getItem("dmlog_cpu_think") || "[]"); const aims = a.filter((x) => x.kind === "aim"); return { aims: aims.length, it: aims.filter((x) => x.aim && x.aim.intent).length, last: aims.length ? aims[aims.length - 1].aim.text + "／" + (aims[aims.length - 1].aim.why || "") : "" }; } catch { return null; } }).catch(() => null);
    const itd = (await Promise.all(pg.frames().map((f) => f.evaluate(() => window.__dmlogCpuIntent || null).catch(() => null)))).filter(Boolean);
    console.log(`   構築意図：${JSON.stringify(itd).slice(0, 200)}`);
    const rv = await pg.evaluate(() => { try { const a = JSON.parse(localStorage.getItem("dmlog_cpu_review") || "[]"); const g = a[a.length - 1]; return g ? { n: g.turns.length, end: !!g.end, hand: g.turns.filter((t) => t.snap && t.snap.hand).length } : null; } catch { return null; } }).catch(() => null);
    if (rv) console.log(`   振り返り：${rv.n}ターン（盤面つき ${rv.hand}）${rv.end ? "・終わりあり" : ""}`);
    if (th && th.aims) console.log(`   狙い ${th.aims}回（構築意図あり ${th.it}）：${th.last.slice(0, 90)}`);
    console.log(`${why === "止まり" || errs.length ? "NG" : "OK"} ${g + 1}. ${a.name} 対 ${b.name}：${why}（${st.won || "-"}）ターン${st.ends} 通信${st.n} 手で処理の依頼${st.req}${lkT}${errs.length ? " エラー" + errs.length + "：" + errs[0] : ""}`);
    if (why !== "決着" && process.env.BOT_SHOT) { await pg.screenshot({ path: `/tmp/bot-stall-${g}.png` }); console.log((await pg.evaluate((id) => window.__botLog(id), id)).slice(-600)); }
    await ctx.close();
  }
} finally {
  if (br) await br.close().catch(() => {});
  srv.kill();
}
console.log(`\n決着 ${tot.done}/${games}・止まり ${tot.stall}・エラー ${tot.err}・手で処理の依頼 ${tot.req}`);
Object.entries(reqAll).sort((x, y) => y[1] - x[1]).slice(0, 15).forEach(([t, n]) => console.log(`  依頼 ${n}回：${t}`));
process.exit(tot.stall || tot.err ? 1 : 0);
