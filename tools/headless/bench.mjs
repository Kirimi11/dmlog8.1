// 強さを本物の処理で測る（2026-12-24）：環境デッキの決まった組・決まった種・席と先攻の入れかえで、CPUどうしを戦わせる。npm install は要らない（TypeScript が Node に付いていること）。
//   node tools/headless/bench.mjs --table --seeds 4            今のCPUどうしの総当たり（デッキごとの勝率）。1組×先攻2通り×seeds
//   node tools/headless/bench.mjs --test '{"real":1}' --seeds 4 強化（dmlog_cpu_flags）を入れたCPU 対 今のCPU。同じ組・同じ種・同じ先攻で、デッキを入れかえて2試合ずつ（デッキの差は打ち消される）
//   --base '{"x":1}'  くらべる相手のほうの強化　--decks 名前,名前  --opp 名前,名前  --seed 1（種の始まり）  --jobs 4  --look 0（簡単な先読みなし）  --out ファイル  --replay <id>
// 誤差のめやす：400試合で±4.9%、800で±3.5%、1600で±2.5%（95%）。
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), R = path.join(HERE, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes("--" + k);
export const benchDecks = () => {
  const t = JSON.parse(fs.readFileSync(path.join(HERE, "bench-decks.json"), "utf8")).decks;
  return t;
};
const OUT = opt("out", "/tmp/bench.jsonl");
const D = benchDecks();
const pick = (s) => (s ? s.split(",").map((n) => D.find((d) => d.name.includes(n)) || (() => { throw new Error("デッキがない：" + n); })()) : D);
let jobs = [];
if (opt("replay")) { const l = fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x)).filter((x) => x.job && x.job.id === opt("replay")).pop(); jobs = [{ ...l.job, full: 1 }]; }
else {
  const A = pick(opt("decks")), B = pick(opt("opp") || opt("decks")), s0 = +opt("seed", 1), n = +opt("seeds", 2), fl = opt("test") ? JSON.parse(opt("test")) : null, bf = opt("base") ? JSON.parse(opt("base")) : null;
  const extra = { ...(opt("look") === "0" ? { look: false } : {}), ...(opt("hook") ? { hook: path.resolve(opt("hook")) } : {}) };
  const seen = new Set();
  const st = (f) => (f ? { storage: { dmlog_cpu_flags: f } } : {});
  let k = 0;
  for (let s = s0; s < s0 + n; s++) for (const a of A) for (const b of B) {
    const id = [a.name, b.name].sort().join("|") + s;
    if (a === b || seen.has(id)) continue;
    seen.add(id);
    const seed = s * 1000 + (++k % 1000);
    if (!fl) for (const first of ["a", "b"]) jobs.push({ id: `${s}x${k}${first}`, seed, first, a, b, ...extra });
    else { const first = (s + k) % 2 ? "a" : "b"; jobs.push({ id: `${s}x${k}p`, seed, first, a: { ...a, ...st(fl), t: 1 }, b: { ...b, ...st(bf) }, ...extra }, { id: `${s}x${k}q`, seed, first, a: { ...a, ...st(bf) }, b: { ...b, ...st(fl), t: 1 }, ...extra }); }
  }
}
const run = (job) => new Promise((ok) => {
  const p = spawn(process.execPath, ["--max-old-space-size=2500", path.join(HERE, "one.mjs")], { env: { ...process.env, JOB: JSON.stringify(job) }, stdio: ["ignore", "pipe", "pipe"] });
  let so = "", se = "";
  const kill = setTimeout(() => p.kill("SIGKILL"), (job.maxWall || 300) * 1000 + 30000);
  p.stdout.on("data", (d) => (so += d));
  p.stderr.on("data", (d) => (se = (se + d).slice(-1500)));
  p.on("exit", (c) => { clearTimeout(kill); const m = /\nRESULT (.*)\n/.exec(so); ok(m ? JSON.parse(m[1]) : { id: job.id, a: job.a.name, b: job.b.name, why: c === null ? "固まり" : "落ちた", errs: [{ m: se }] }); });
});
const t0 = Date.now(), res = [], fout = fs.createWriteStream(OUT, { flags: opt("replay") || has("append") ? "a" : "w" });
let nx = 0;
await Promise.all(Array.from({ length: Math.min(+opt("jobs", 4), jobs.length) }, async () => { while (nx < jobs.length) { const j = jobs[nx++], r = await run(j); res.push({ ...r, job: j }); fout.write(JSON.stringify({ ...r, job: j }) + "\n"); } }));
fout.end();
if (opt("replay")) console.log(JSON.stringify({ ...res[0], job: undefined }, null, 1));
else report(res);
function report(res) {
  const dec = res.filter((r) => r.why === "決着"), bad = res.filter((r) => r.why !== "決着"), er = res.filter((r) => (r.errs || []).length);
  const pc = (w, n) => `${n ? ((w / n) * 100).toFixed(1) : "-"}%`, se = (w, n) => (n ? (196 * Math.sqrt(((w / n) * (1 - w / n)) / n)).toFixed(1) : "-");
  console.log(`${res.length}試合・${Math.round((Date.now() - t0) / 1000)}秒・決着${dec.length}${bad.length ? "・" + Object.entries(bad.reduce((o, r) => ((o[r.why] = (o[r.why] || 0) + 1), o), {})).map(([k, n]) => k + n).join("・") : ""}・エラーのある試合${er.length}・手で処理の依頼${res.reduce((s, r) => s + (r.req || 0), 0)}・平均${(dec.reduce((s, r) => s + r.turn, 0) / dec.length).toFixed(1)}ターン・先攻の勝ち${pc(dec.filter((r) => r.win === r.first).length, dec.length)}`);
  const by = {}, add = (k, w) => { const o = (by[k] = by[k] || [0, 0]); o[0] += w; o[1]++; };
  if (jobs.some((j) => j.a.t || j.b.t)) {
    let w = 0; const pairs = {};
    for (const r of dec) { const t = r.job.a.t ? "a" : "b", v = r.win === t ? 1 : 0; w += v; add("使うデッキ " + r[t], v); add("相手のデッキ " + r[t === "a" ? "b" : "a"], v); (pairs[r.id.slice(0, -1)] = pairs[r.id.slice(0, -1)] || []).push(v); }
    const ps = Object.values(pairs).filter((p) => p.length === 2).map((p) => (p[0] + p[1]) / 2), m = ps.reduce((a, b) => a + b, 0) / ps.length, sd = Math.sqrt(ps.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, ps.length - 1) / ps.length);
    console.log(`強化したCPUの勝率 ${pc(w, dec.length)}（${w}勝${dec.length - w}敗）・組で見て ${(m * 100).toFixed(1)}%±${(sd * 196).toFixed(1)}`);
  } else for (const r of dec) { add("デッキ " + r.a, r.win === "a" ? 1 : 0); add("デッキ " + r.b, r.win === "b" ? 1 : 0); if (has("pairs")) add(`組 ${r.a} 対 ${r.b}`, r.win === "a" ? 1 : 0); }
  Object.entries(by).sort((x, y) => (x[0].split(" ")[0] < y[0].split(" ")[0] ? -1 : x[0].split(" ")[0] > y[0].split(" ")[0] ? 1 : y[1][0] / y[1][1] - x[1][0] / x[1][1])).forEach(([k, [w, n]]) => console.log(`  ${k}：${pc(w, n)}±${se(w, n)}（${n}）`));
  const es = {}; er.concat(bad).forEach((r) => { const k = r.why !== "決着" ? r.why + " " + r.a + "対" + r.b : (r.errs[0].m || "").split("\n").slice(0, 2).join(" ").slice(0, 200); (es[k] = es[k] || []).push(r.id); });
  Object.entries(es).slice(0, 12).forEach(([k, ids]) => console.log(`  NG ${ids.length}：${k}（${ids.slice(0, 4).join(" ")}）`));
}
