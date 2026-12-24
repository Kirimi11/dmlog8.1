// デッキごとの調整（src/cpuTune.js）を本物の処理の対戦から学ぶ（2026-12-24）：1試合ごとに、両方のCPUのカードの点をでたらめにずらして打ち、勝ち負けとの関係（回帰）から、上げる・下げる点を決める。
//   node tools/headless/tune.mjs play --n 3000 --sigma 4 [--base 重み.json] [--decks 名前,名前（片方はかならずこの中から）] --out /tmp/es1.jsonl [--append]
//   node tools/headless/tune.mjs fit /tmp/es1.jsonl [--base 重み.json] --out 新しい重み.json [--l2 1] [--step 2]
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };

const D = JSON.parse(fs.readFileSync(path.join(HERE, "bench-decks.json"), "utf8")).decks;
import { KNOBS } from "../../src/cpuTune.js";
const KN = Object.keys(KNOBS), KM = args.includes("--knobs"); // --knobs：カードごとではなく、全部のデッキに共通の「判断の点の強さ」を学ぶ
const names = (d) => [...new Set(d.cards.map((c) => c.n))], G = ["atk", "blk", "aim"];
const base = opt("base") ? JSON.parse(fs.readFileSync(opt("base"), "utf8")) : { decks: [] };
const w0 = (d) => (base.decks.find((x) => x.name === d.name) || {}).w || { c: {}, u: {}, g: {} };
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
if (args[0] === "play") {
  const N = +opt("n", 1000), sg = +opt("sigma", 4), sd0 = +opt("seed", 1), F = JSON.parse(opt("flags", '{"cost":1,"swap":1,"first":1,"tune":1}')), OUT = opt("out", "/tmp/es.jsonl");
  const A = opt("decks") ? opt("decks").split(",").map((n) => D.find((d) => d.name.includes(n))) : D;
  const jobs = [], R = mul(sd0 * 7919), g = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(6.283185 * R()), r3 = (x) => Math.round(x * 100) / 100;
  const perK = (d) => { const e = {}, k = {}; for (const n of KN) { e[n] = r3(g() * +opt("ksig", 1)); k[n] = Math.round((((base.k || {})[n] || 0) + e[n] * KNOBS[n]) * 1000) / 1000; } return { ...d, e, storage: { dmlog_cpu_flags: F, dmlog_cpu_tune: { k, decks: [] } } }; };
  const per = KM ? perK : (d) => { const b = w0(d), e = { c: {}, u: {}, g: {} }, w = { c: {}, u: {}, g: {} }; for (const n of names(d)) for (const k of ["c", "u"]) { e[k][n] = r3(g() * sg); w[k][n] = r3((b[k][n] || 0) + e[k][n]); } for (const k of G) { e.g[k] = r3((g() * sg) / 16); w.g[k] = r3((b.g[k] || 0) + e.g[k]); } return { ...d, e, storage: { dmlog_cpu_flags: F, dmlog_cpu_tune: { decks: [{ name: d.name, cards: names(d), w }] } } }; };
  for (let i = 0; i < N; i++) { const a = A[Math.floor(R() * A.length)]; let b = a; while (b === a) b = D[Math.floor(R() * D.length)]; const [x, y] = R() < 0.5 ? [a, b] : [b, a]; jobs.push({ id: `e${sd0}x${i}`, seed: sd0 * 100000 + i, first: R() < 0.5 ? "a" : "b", a: per(x), b: per(y) }); }
  const f = fs.createWriteStream(OUT, { flags: args.includes("--append") ? "a" : "w" }), CH = 12, t0 = Date.now(); let nx = 0, done = 0;
  const run = (list) => new Promise((ok) => {
    const p = spawn(process.execPath, ["--max-old-space-size=3000", path.join(HERE, "one.mjs")], { env: { ...process.env, JOBS: JSON.stringify(list), OPT: JSON.stringify(opt("look") === "0" ? { look: false } : {}) }, stdio: ["ignore", "pipe", "ignore"] });
    let so = "", k = 0, t = null; const beat = () => { clearTimeout(t); t = setTimeout(() => p.kill("SIGKILL"), 200000); }; beat();
    p.stdout.on("data", (d) => { so += d; let i; while ((i = so.indexOf("\n")) >= 0) { const l = so.slice(0, i); so = so.slice(i + 1); if (!l.startsWith("RESULT ")) continue; const r = JSON.parse(l.slice(7)), J = list[k++]; done++; beat(); f.write(JSON.stringify({ id: J.id, a: J.a.name, b: J.b.name, first: J.first, win: r.why === "決着" ? r.win : null, turn: r.turn, ea: J.a.e, eb: J.b.e }) + "\n"); if (done % 200 === 0) console.log(done, Math.round((Date.now() - t0) / 1000) + "秒"); } });
    p.on("exit", () => { clearTimeout(t); k < list.length - 1 ? run(list.slice(k + 1)).then(ok) : ok(); });
  });
  await Promise.all([0, 1, 2, 3].map(async () => { while (nx < jobs.length) { const i = nx; nx += CH; await run(jobs.slice(i, i + CH)); } }));
  f.end(); console.log("おわり", done, Math.round((Date.now() - t0) / 1000) + "秒");
} else {
  const S = args.slice(1).filter((x) => /\.jsonl$/.test(x)).flatMap((f) => fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l))).filter((r) => r.win);
  const step = +opt("step", 1), out = { decks: [] }, sig = (x) => 1 / (1 + Math.exp(-x));
  // 組み合わせごとの勝率（先攻も）を引いてから、デッキごとに残りを回帰
  const M = {}; for (const r of S) for (const k of ["a", "b"]) { const m = r[k] + ">" + r[k === "a" ? "b" : "a"]; const o = (M[m] = M[m] || [0, 0]); o[0] += r.win === k ? 1 : 0; o[1]++; }
  let fw = 0; for (const r of S) fw += r.win === r.first ? 1 : 0; fw = fw / S.length - 0.5;
  if (KM) {
    const X = [], Y = [];
    for (const r of S) { const m = M[r.a + ">" + r.b]; const q = (m[0] + 2.5) / (m[1] + 5); Y.push((r.win === "a" ? 1 : 0) - q - (r.first === "a" ? fw : -fw)); X.push(KN.map((n) => r.ea[n] - r.eb[n])); }
    const k = { ...(base.k || {}) };
    const res = KN.map((n, i) => { let xy = 0, xx = 0; for (let j = 0; j < Y.length; j++) (xy += X[j][i] * Y[j]), (xx += X[j][i] ** 2); return { n, b: xy / xx, z: xy / xx / (0.49 / Math.sqrt(xx)) }; }).sort((p, q) => Math.abs(q.z) - Math.abs(p.z));
    for (const x of res) if (Math.abs(x.z) >= +opt("minz", 1)) k[x.n] = Math.round(((k[x.n] || 0) + Math.max(-2, Math.min(2, x.z / 2)) * step * KNOBS[x.n]) * 1000) / 1000;
    for (const x of res) console.log(x.n, "1σで", (x.b * 100).toFixed(1) + "%", "z", x.z.toFixed(1), "→", k[x.n]);
    out.k = k; out.decks = base.decks || [];
    if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify(out));
    process.exit(0);
  }
  for (const d of D) {
    const X = [], Y = [], ks = names(d).flatMap((n) => [["c", n], ["u", n]]).concat(G.map((g) => ["g", g]));
    for (const r of S) for (const k of ["a", "b"]) if (r[k] === d.name) { const o = M[r[k] + ">" + r[k === "a" ? "b" : "a"]], m = (o[0] + 5 * 0.5) / (o[1] + 5); Y.push((r.win === k ? 1 : 0) - m - (r.first === k ? fw : -fw)); const e = r["e" + k]; X.push(ks.map(([t, n]) => e[t][n] / (t === "g" ? 0.0625 : 1))); }
    if (Y.length < 50) { const b = base.decks.find((x) => x.name === d.name); if (b) out.decks.push(b); continue; }
    // 1つずつの回帰の傾き（ずらしは互いに無関係なので、これで十分）と、その誤差
    const res = ks.map(([t, n], i) => { let xy = 0, xx = 0; for (let j = 0; j < Y.length; j++) (xy += X[j][i] * Y[j]), (xx += X[j][i] ** 2); const b = xy / xx, se = 0.49 / Math.sqrt(xx); return { t, n, b, z: b / se, xx: xx / Y.length }; });
    const b0 = w0(d), w = { c: { ...b0.c }, u: { ...b0.u }, g: { ...b0.g } };
    // 縮めた推定：確からしいものほど大きく動かす（z/2 のシグマ分。上限 step×2シグマ）
    for (const x of res) { const sg = Math.sqrt(x.xx), mv = Math.max(-2, Math.min(2, x.z / 2)) * step * sg * (Math.abs(x.z) < +opt("minz", 0) ? 0 : 1); w[x.t][x.n] = Math.round(((w[x.t][x.n] || 0) + mv * (x.t === "g" ? 0.0625 : 1)) * 100) / 100; }
    out.decks.push({ name: d.name, cards: names(d), w });
    console.log(`■${d.name}（${Y.length}）`, res.sort((p, q) => Math.abs(q.z) - Math.abs(p.z)).slice(0, 7).map((x) => `${x.t === "c" ? "マナ" : x.t === "u" ? "使う" : ""}${x.n.split("／")[0].slice(0, 12)} ${x.z.toFixed(1)}`).join("・"), "予想される伸び", (res.reduce((s, x) => s + x.b * Math.max(-2, Math.min(2, x.z / 2)) * step * Math.sqrt(x.xx), 0) * 100).toFixed(1) + "%（まぐれなら" + ((res.length * 0.5 * step * 0.49 / Math.sqrt(Y.length)) * 100).toFixed(1) + "%）");
  }
  if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify(out));
}
