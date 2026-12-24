// アプリを閉じていても進む自己対戦（GitHub Actions の self-play.yml から呼ぶ）。node 22.15 以上。npm install は要らない（TypeScript だけ TSC で渡す）
//   node tools/selfplay/run.mjs --state self-play.json --minutes 30 [--jobs 4] [--seeds 2]
// 環境デッキ（public/tier-lists.json）どうしで「今までの提案を入れたCPU」対「それに1つ足したCPU」。結果は勝ち負けの数だけ書く（だれでも読める所に置くので、本人の物は何も入れない）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { OFFLINE_PROPS } from "../../src/cpuOfflineProps.js";
import { flagsOf } from "../../src/cpuSelfReal.js";
import { knobKeys, knobOf, judge, confirmed } from "../../src/cpuSelfCloud.js";
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOOK = ["infer", "traps", "usejudge"]; // 簡単な先読みの中だけで効く物は、先読みをつけて測る（ほかは先読みなし。強さに差がなく2倍速い）
export const WEAK = ["infer", "traps", "usejudge"]; // 差が出ていない提案は、土台に入れない
// 試す物の一覧。土台＝その前までの強くなった提案（＋見つかった調整）
export function plan(st, props = OFFLINE_PROPS) {
  const base = {}, out = [];
  for (const p of props.filter((x) => x.kind === "flag" && !x.noPlay)) {
    const f = Object.fromEntries(flagsOf(p).map((k) => [k, 1]));
    out.push({ key: p.key, base: { ...base }, test: { ...base, ...f }, look: flagsOf(p).some((k) => LOOK.includes(k)) });
    if (!flagsOf(p).some((k) => WEAK.includes(k))) Object.assign(base, f);
  }
  const good = Object.fromEntries(knobKeys().filter((k) => (st.rec[k] || {}).st === "good").map((k) => [knobOf(k).k, knobOf(k).v]));
  const tb = Object.keys(good).length ? { ...base, tune: good } : base;
  for (const k of knobKeys()) {
    const o = knobOf(k);
    if (o.k in good) continue; // 片方が当たった調整の、もう片方は試さない
    out.push({ key: k, base: tb, test: { ...tb, tune: { ...good, [o.k]: o.v } }, look: false });
  }
  return out;
}
export const nextOf = (st, list) => list.find((c) => !["good", "none"].includes((st.rec[c.key] || {}).st));
// 結果を足す。pairs：[-1|0|1, …]、w・l・n：試合の数
export function add(st, key, x) {
  const r = (st.rec[key] = st.rec[key] || { w: 0, l: 0, n: 0, p: 0, s: 0, s2: 0, st: "run", seed: 0 });
  for (const k of ["w", "l", "n"]) r[k] += x[k];
  const to = r.st === "check" ? (r.c = r.c || { p: 0, s: 0, s2: 0 }) : r;
  for (const d of x.pairs) (to.p++, (to.s += d), (to.s2 += d * d));
  if (r.st === "run") { const v = judge(r); r.st = v === "strong" ? "check" : v || "run"; }
  else if (r.st === "check") r.st = confirmed(r.c) || "check";
  st.games += x.n;
  return r;
}
export function readState(f) {
  try {
    const j = JSON.parse(fs.readFileSync(f, "utf8"));
    if (j.v === 1 && j.rec) return { v: 1, at: j.at || 0, games: j.games || 0, rec: j.rec, odd: j.odd || [], runs: j.runs || [] };
  } catch { /* はじめて・壊れている：最初から */ }
  return { v: 1, at: 0, games: 0, rec: {}, odd: [], runs: [] };
}
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
function round(c, seed, seeds, jobs, left) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "self-")), "o.jsonl");
  spawnSync(process.execPath, [path.join(ROOT, "tools/headless/bench.mjs"), "--deckfile", path.join(ROOT, "public/tier-lists.json"), "--test", JSON.stringify(c.test), "--base", JSON.stringify(c.base), "--seed", String(seed), "--seeds", String(seeds), "--jobs", String(jobs), "--out", f, ...(c.look ? [] : ["--look", "0"])], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], timeout: left });
  const x = { w: 0, l: 0, n: 0, pairs: [], odd: [] }, by = {};
  for (const l of fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n") : []) {
    let r; try { r = JSON.parse(l); } catch { continue; }
    x.n++;
    const t = r.job.a.t ? "a" : "b";
    if (r.why !== "決着" || (r.errs || []).length) x.odd.push({ a: r.job.a.name, b: r.job.b.name, why: r.why === "決着" ? "エラー" : r.why, id: r.id, key: c.key });
    if (r.why !== "決着" || !r.win) continue;
    x[r.win === t ? "w" : "l"]++;
    (by[r.id.slice(0, -1)] = by[r.id.slice(0, -1)] || []).push(r.win === t ? 1 : 0);
  }
  x.pairs = Object.values(by).filter((v) => v.length === 2).map(([a, b]) => a + b - 1);
  return x;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const f = opt("state", "self-play.json"), min = +opt("minutes", 30), jobs = +opt("jobs", 4), seeds = +opt("seeds", 2);
  const st = readState(f), t0 = Date.now(), end = t0 + min * 60000;
  let g0 = st.games, last = 0;
  while (Date.now() + last * 0.7 < end) {
    const c = nextOf(st, plan(st));
    if (!c) { console.log("試す物がもうない"); break; }
    const sig = JSON.stringify([c.base, c.test]);
    if (st.rec[c.key] && st.rec[c.key].sig !== sig) delete st.rec[c.key]; // 土台か中身が変わった：最初から数え直す
    const r0 = st.rec[c.key], t = Date.now(), seed = ((r0 && r0.seed) || 0) + 1;
    const x = round(c, seed, seeds, jobs, Math.max(60000, end - t + 240000));
    last = Date.now() - t;
    if (!x.n) { console.log("試合ができなかった"); process.exitCode = 1; break; }
    const r = add(st, c.key, x);
    Object.assign(r, { sig, seed: seed + seeds - 1 });
    st.odd = [...st.odd, ...x.odd.map((o) => ({ ...o, at: Date.now() }))].slice(-30);
    console.log(`${c.key} ${r.w}勝${r.l}敗 ${r.st}（この回 ${x.n}試合 ${Math.round(last / 1000)}秒${x.odd.length ? `・決着しない/エラー ${x.odd.length}` : ""}）`);
  }
  st.at = Date.now();
  st.runs = [...st.runs, { at: t0, min: Math.round((Date.now() - t0) / 60000), games: st.games - g0 }].slice(-20);
  fs.writeFileSync(f, JSON.stringify(st, null, 1) + "\n");
  console.log(`合計 ${st.games - g0}試合（これまで ${st.games}）`);
}
