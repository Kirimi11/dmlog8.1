// 公開前の試し対戦：CPUどうしをブラウザなしで戦わせて、止まり・例外・終わらない対戦を見つける（2026-12-24）
// 使い方：node tools/cpumatch/run.mjs                … 公開前の確認（既定の24試合・数分）
//   --games 40 --seed 1 --jobs 4   本数・種の始まり・同時に流す数
//   --a 名前 --b 名前               デッキの名前の一部で組を絞る（tier-lists.json と --decks の JSON から）
//   --decks ファイル                 デッキの一覧を足す（DmLog の書き出し JSON の deckLists か [{name,cards:[{n,q}]}]）
//   --vs <コミット>                 新旧くらべ：いまのプログラムと、そのコミットのプログラムを、同じデッキの組・同じ種で席を入れかえて2回ずつ戦わせ、新しいほうの勝率を出す
//     --oldlook 0（前のほうだけ先読みなし）を足すと、先読みの効き目も測れる
//     --lookmargin 0.15 / --lookkinds use,atk（新しいほう）、--oldmargin / --oldkinds（前のほう）：先読みの答えのしぼり方の試し
//   --replay <id>                   前の結果（OUT）にある1試合を同じ種とデッキでもう一度流し、くわしく出す（コンマで並べると何試合でも。--vs と一緒なら新旧くらべ）
//   --out /tmp/cpumatch             結果の置き場所（results.jsonl）
// jsdom は環境変数 JSDOM でも渡せる（例：/tmp/jsd/node_modules/jsdom/lib/api.js）。仕組みは game.mjs の先頭
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const R = new URL("../..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt("out", "/tmp/cpumatch");
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.JSDOM) try { await import("jsdom"); } catch { if (fs.existsSync("/tmp/jsd/node_modules/jsdom/lib/api.js")) process.env.JSDOM = "/tmp/jsd/node_modules/jsdom/lib/api.js"; else { console.log("jsdom がありません（環境変数 JSDOM に場所を入れる）"); process.exit(2); } }
const bundle = path.join(OUT, "screen.js"), worker = path.join(OUT, "look.js");
const eb = (src, out, R = new URL("../..", import.meta.url).pathname) => {
  const b = spawnSync(path.join(R, "node_modules/.bin/esbuild"), [src, "--bundle", "--format=iife", "--platform=browser", `--outfile=${out}`, "--jsx=automatic", "--keep-names", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":true,"DEV":false,"MODE":"production"}', '--define:import.meta.url="http://localhost/assets/x.js"', '--define:process.env.NODE_ENV="production"', "--log-level=error"], { cwd: R, encoding: "utf8" });
  if (b.status) { console.log("まとめられない：", b.stderr); process.exit(1); }
};
eb("tools/cpumatch/entry.jsx", bundle);
eb("src/cpuLookWorker.js", worker);
const vs = opt("vs");
const bundleOld = path.join(OUT, "screen-old.js"), workerOld = path.join(OUT, "look-old.js");
if (vs) {
  const W = path.join(OUT, "old-src");
  fs.rmSync(W, { recursive: true, force: true });
  fs.mkdirSync(W, { recursive: true });
  const t = spawnSync("sh", ["-c", `git archive ${vs.replace(/[^\w./-]/g, "")} src package.json | tar -x -C "${W}"`], { cwd: R, encoding: "utf8" });
  if (t.status) { console.log("前の版を出せない：", t.stderr); process.exit(1); }
  fs.symlinkSync(path.join(R, "node_modules"), path.join(W, "node_modules"));
  fs.mkdirSync(path.join(W, "tools/cpumatch"), { recursive: true });
  fs.copyFileSync(path.join(R, "tools/cpumatch/entry.jsx"), path.join(W, "tools/cpumatch/entry.jsx"));
  eb("tools/cpumatch/entry.jsx", bundleOld, W);
  eb("src/cpuLookWorker.js", workerOld, W);
}
let decks = JSON.parse(fs.readFileSync(path.join(R, "public/tier-lists.json"), "utf8")).decks.map((d) => ({ name: d.archetype, cards: d.cards }));
if (opt("decks")) { const j = JSON.parse(fs.readFileSync(opt("decks"), "utf8")); decks = decks.concat((Array.isArray(j) ? j : j.deckLists || []).map((d) => ({ name: d.name, cards: (d.cards || []).map((c) => ({ n: c.n, q: c.q })) }))); }
decks = decks.filter((d) => d.cards.reduce((s, c) => s + (+c.q || 0), 0) >= 40);
const resF = path.join(OUT, "results.jsonl");
let jobs = [];
const replay = opt("replay");
if (replay) {
  const all = fs.readFileSync(resF, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  jobs = replay.split(",").map((id) => (all.filter((x) => x.job && x.job.id === id).pop() || {}).job).filter(Boolean);
  if (!jobs.length) { console.log("その試合の記録がありません"); process.exit(2); }
} else {
  const games = +opt("games", "24"), seed0 = +opt("seed", "1");
  const A = opt("a") ? decks.filter((d) => d.name.includes(opt("a"))) : decks;
  const B = opt("b") ? decks.filter((d) => d.name.includes(opt("b"))) : decks;
  if (!A.length || !B.length) { console.log("その名前のデッキがありません：" + decks.map((d) => d.name).join("・")); process.exit(2); }
  const pairs = [];
  A.forEach((a) => B.forEach((b) => { if ((A.length > 1 || B.length > 1) && a === b) return; pairs.push([a, b]); }));
  const rng = (x) => () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  for (let g = 0; g < games; g++) {
    let a, b;
    if (opt("a") || opt("b")) [a, b] = pairs[g % pairs.length]; // 名前で絞った時は、組を順に
    else { // どのデッキも同じくらい出るように：デッキの並びを混ぜて、となりどうしを戦わせる（1周でどのデッキも1回）
      const half = Math.floor(decks.length / 2), rd = Math.floor(g / half), rnd = rng(seed0 * 7919 + rd + 1), sh = decks.map((d) => [rnd(), d]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
      [a, b] = [sh[(g % half) * 2], sh[(g % half) * 2 + 1]];
    }
    jobs.push({ id: `s${seed0 + g}`, seed: seed0 + g, a, b });
  }
}
if (vs) jobs = jobs.flatMap((j) => [{ ...j, id: j.id + "n", old: "b" }, { ...j, id: j.id + "o", old: "a" }]); // 同じ種・同じデッキで、新しいほうの席だけ入れかえる
const ab = { w: 0, l: 0, dkN: 0, dkO: 0 };
const N = +opt("jobs", "4"), escs = {}, tot = {}, wins = {};
let next = 0, bad = 0, errN = 0;
const t0 = Date.now();
const fout = fs.createWriteStream(resF, { flags: replay || opt("append") ? "a" : "w" });
const lk = { new: { margin: +opt("lookmargin", "0"), kinds: opt("lookkinds") }, old: { margin: +opt("oldmargin", "0"), kinds: opt("oldkinds") } };
const one = (job) => new Promise((ok) => {
  const p = spawn(process.execPath, ["--max-old-space-size=3000", "tools/cpumatch/game.mjs"], { cwd: R, env: { ...process.env, ...(replay ? { FULL: "1" } : {}), JOB: JSON.stringify({ ...job, bundle, worker, bundleOld, workerOld, look: opt("look") === "0" ? false : undefined, lookOld: opt("oldlook") === "0" ? false : undefined, lk, maxTurn: +opt("maxturn", "60") }) }, stdio: ["ignore", "pipe", "pipe"] });
  let so = "", se = "";
  p.stdout.on("data", (d) => (so += d));
  p.stderr.on("data", (d) => (se = (se + d).slice(-2000)));
  p.on("exit", (code) => {
    const m = /\nRESULT (.*)\n/.exec(so), h = /\nHANG (.*)\n/.exec(so);
    const r = m ? JSON.parse(m[1]) : { id: job.id, seed: job.seed, a: job.a.name, b: job.b.name, why: h ? "固まり" : "落ちた", errs: [{ who: "?", m: h ? "まとめたファイルの行：" + h[1] : `code ${code} ${se.slice(-600)}` }] };
    fout.write(JSON.stringify({ ...r, job }) + "\n");
    tot[r.why] = (tot[r.why] || 0) + 1;
    if (r.why === "決着") { const k = `${r.a} 対 ${r.b}`; const o = (wins[k] = wins[k] || { a: 0, b: 0, deckout: 0 }); o[r.win]++; }
    (r.esc || []).forEach((x) => (escs[x] = (escs[x] || 0) + 1));
    if (job.old && r.why === "決着") { const nw = r.win !== job.old; nw ? ab.w++ : ab.l++; if (/deckout/.test(r.reason)) nw ? ab.dkO++ : ab.dkN++; }
    const ng = r.why !== "決着" || (r.errs || []).length;
    if (ng) bad++; errN += (r.errs || []).length;
    if (ng || !opt("quiet")) console.log(`${ng ? "NG" : "OK"} ${r.id} ${r.a} 対 ${r.b}：${r.why}${r.win ? "（" + (r.win === "a" ? r.a : r.b) + "の勝ち・" + r.reason + "）" : ""} ターン${r.turn || "?"} 実時間${r.sec || "?"}秒${(r.req || []).length ? " 手で処理の依頼" + r.req.length : ""}${(r.errs || []).length ? ` エラー${r.errs.length}：${r.errs[0].m.split("\n").slice(0, 3).join(" ").slice(0, 300)}` : ""}`);
    if (process.env.DBG) console.log((/CM .*/.exec(so) || [""])[0]);
    if (replay && jobs.length === 1 && r.scene) console.log(JSON.stringify(r, null, 1));
    ok();
  });
});
await Promise.all(Array.from({ length: N }, async () => { while (next < jobs.length) await one(jobs[next++]); }));
fout.end();
if (opt("a") || opt("b") || opt("table")) Object.entries(wins).forEach(([k, o]) => console.log(`  ${k}：${o.a}勝${o.b}敗`));
if (vs) { const n = ab.w + ab.l, p = ab.w / Math.max(1, n); console.log(`新しいほう ${ab.w}勝${ab.l}敗（${(p * 100).toFixed(1)}%±${(196 * Math.sqrt((p * (1 - p)) / Math.max(1, n))).toFixed(1)}）・山札切れの負け 新${ab.dkN}・前${ab.dkO}`); }
Object.entries(escs).sort((x, y) => y[1] - x[1]).slice(0, 20).forEach(([t, n]) => console.log(`  見張りが抜けた ${n}回：${t}`));
console.log(`\n試し対戦 ${jobs.length}試合（${Math.round((Date.now() - t0) / 1000)}秒）：${Object.entries(tot).map(([k, n]) => `${k}${n}`).join("・")}・エラー${errN}　${bad ? `NG ${bad}試合（もう一度流す：node tools/cpumatch/run.mjs --replay ${"<id>"}）` : "ALL OK"}`);
process.exitCode = bad ? 1 : 0;
