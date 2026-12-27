// 強さを本物の処理で測る（2026-12-24）：環境デッキの決まった組・決まった種・席と先攻の入れかえで、CPUどうしを戦わせる。npm install は要らない（TypeScript が Node に付いていること）。
//   node tools/headless/bench.mjs --table --seeds 4            今のCPUどうしの総当たり（デッキごとの勝率）。1組×先攻2通り×seeds
//   node tools/headless/bench.mjs --test '{"real":1}' --seeds 4 強化（dmlog_cpu_flags）を入れたCPU 対 今のCPU。同じ組・同じ種・同じ先攻で、デッキを入れかえて2試合ずつ（デッキの差は打ち消される）
//   --base '{"x":1}'  くらべる相手のほうの強化　--decks 名前,名前  --opp 名前,名前  --seed 1（種の始まり）  --jobs 4  --look 0（簡単な先読みなし）  --out ファイル  --replay <id>
//   --half p 片方だけ　--rec 盤面を残す　--hook 仕組み.mjs　--hookopt JSON　--chunk 9（1つの Node で続けて打つ数）　--append 前の結果に足す
// 誤差のめやす：400試合で±4.9%、800で±3.5%、1600で±2.5%（95%）。
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { envPair } from "../../src/cpuSelfDecks.js";
import { rng } from "../../src/headless/rng.js";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), R = path.join(HERE, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes("--" + k);
export const benchDecks = () => {
  const t = JSON.parse(fs.readFileSync(opt("deckfile") ? path.resolve(opt("deckfile")) : path.join(HERE, "bench-decks.json"), "utf8")).decks;
  return opt("deckfile") ? t.filter((d) => !(d.unresolved || []).length && (d.cards || []).reduce((a, c) => a + c.q, 0) === 40).map((d) => ({ name: d.archetype || d.name, rate: d.rate, cards: d.cards.map(({ n, q }) => ({ n, q })) })) : t; // --deckfile：public/tier-lists.json の形
};
const OUT = opt("out", "/tmp/bench.jsonl");
const D = benchDecks();
const pick = (s) => (s ? s.split(",").map((n) => D.find((d) => d.name.includes(n)) || (() => { throw new Error("デッキがない：" + n); })()) : D);
let jobs = [], only = null;
if (opt("replay")) { const l = fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x)).filter((x) => x.job && x.job.id === opt("replay")).pop(); jobs = fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x)).filter((x) => x.ch === l.ch).sort((x, y) => x.k - y.k).map((x) => x.job); only = l.job.id; }
else {
  const A = pick(opt("decks")), B = pick(opt("opp") || opt("decks")), s0 = +opt("seed", 1), n = +opt("seeds", 2), fl = opt("test") ? JSON.parse(opt("test")) : null, bf = opt("base") ? JSON.parse(opt("base")) : null;
  const seen = new Set();
  // f.tune が { 点の名前: ずらす数 } なら、判断の点の強さの調整（cpuTune.js）
  const st = (f) => (f ? { storage: { dmlog_cpu_flags: f.tune ? { ...f, tune: 1 } : f, ...(f.tune && typeof f.tune === "object" ? { dmlog_cpu_tune: { k: f.tune } } : {}) } } : {});
  let k = 0;
  // --by rate：総当たりのかわりに、同じ数の組を使用率の高いデッキほど多く選ぶ（自己対戦と同じ選び方。cpuSelfDecks.js）
  const pairsOf = (s) => (opt("by") === "rate" ? Array.from({ length: (A.length * (A.length - 1)) / 2 }, (_, i) => envPair(A, rng(s * 1000 + i))) : A.flatMap((a) => B.map((b) => [a, b])));
  for (let s = s0; s < s0 + n; s++) for (const [a, b] of pairsOf(s)) {
    const id = opt("by") === "rate" ? `${k}-${s}` : [a.name, b.name].sort().join("|") + s;
    if (a === b || seen.has(id)) continue;
    seen.add(id);
    const seed = s * 1000 + (++k % 1000);
    if (!fl) for (const first of ["a", "b"]) jobs.push({ id: `${s}x${k}${first}`, seed, first, a: { ...a, ...st(bf) }, b: { ...b, ...st(bf) } }); // --base だけ：両方が同じ強化で総当たり
    else { const first = (s + k) % 2 ? "a" : "b"; jobs.push({ id: `${s}x${k}p`, seed, first, a: { ...a, ...st(fl), t: 1 }, b: { ...b, ...st(bf) } }, { id: `${s}x${k}q`, seed, first, a: { ...a, ...st(bf) }, b: { ...b, ...st(fl), t: 1 } }); }
  }
}
if (opt("half")) jobs = jobs.filter((j) => j.id.endsWith(opt("half"))); // --half p：強化したほうが --decks のデッキを使う試合だけ（q＝今のCPUの分は、前に同じ種で測った結果を使いまわす）
const s0c = has("append") && fs.existsSync(OUT) ? 1 + Math.max(-1, ...fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x).ch || 0)) : 0;
const OPT = { ...(opt("look") === "0" ? { look: false } : {}), ...(opt("hook") ? { hook: path.resolve(opt("hook")) } : {}), ...(opt("hookopt") ? { ho: JSON.parse(opt("hookopt")) } : {}), ...(has("rec") ? { rec: 1 } : {}), ...(has("lab") ? { lab: 1 } : {}), ...(has("miss") ? { miss: 1 } : {}), ...(only ? { only } : {}) };
const run = (list, on) => new Promise((ok) => {
  const p = spawn(process.execPath, ["--max-old-space-size=3000", path.join(HERE, "one.mjs")], { env: { ...process.env, JOBS: JSON.stringify(list), OPT: JSON.stringify(OPT) }, stdio: ["ignore", "pipe", "pipe"] });
  let so = "", se = "", k = 0;
  p.stdout.on("data", (d) => { so += d; let i; while ((i = so.indexOf("\n")) >= 0) { const l = so.slice(0, i); so = so.slice(i + 1); if (l.startsWith("RESULT ")) { on(JSON.parse(l.slice(7)), k++); beat(); } } });
  p.stderr.on("data", (d) => (se = (se + d).slice(-1500)));
  let t = null; const beat = () => { clearTimeout(t); t = setTimeout(() => p.kill("SIGKILL"), 400000); }; beat();
  p.on("exit", (c) => { clearTimeout(t); if (!only && k < list.length) { on({ id: list[k].id, a: list[k].a.name, b: list[k].b.name, why: c === null ? "固まり" : "落ちた", errs: [{ m: se }] }, k); const rest = list.slice(k + 1); if (rest.length) return run(rest, (r, i) => on(r, k + 1 + i)).then(ok); } ok(); });
});
const t0 = Date.now(), res = [], fout = fs.createWriteStream(OUT, { flags: opt("replay") || has("append") ? "a" : "w" });
const CH = +opt("chunk", 9), chunks = only ? [jobs] : Array.from({ length: Math.ceil(jobs.length / CH) }, (_, i) => jobs.slice(i * CH, (i + 1) * CH));
let nx = 0;
await Promise.all(Array.from({ length: Math.min(+opt("jobs", 4), chunks.length) }, async () => { while (nx < chunks.length) { const c = nx++; await run(chunks[c], (r, k) => { const o = { ...r, ch: s0c + c, k, job: chunks[c][k] }; res.push(o); if (!only) fout.write(JSON.stringify(o) + "\n"); }); } }));
fout.end();
if (opt("replay")) console.log(JSON.stringify({ ...res.pop(), job: undefined, rec: undefined }, null, 1));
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
