// アプリを閉じていても進む自己対戦（GitHub Actions の self-play.yml から呼ぶ）。node 22.15 以上。npm install は要らない（TypeScript だけ TSC で渡す）
//   node tools/selfplay/run.mjs --state self-play.json --minutes 30 [--jobs 4] [--seeds 2]
// 環境デッキ（public/tier-lists.json。毎週新しくなる。使用率の高いデッキほど多く選ぶ）どうしで「今までの提案を入れたCPU」対「それに1つ足したCPU」。結果は勝ち負けの数だけ書く（だれでも読める所に置くので、本人の物は何も入れない）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { OFFLINE_PROPS } from "../../src/cpuOfflineProps.js";
import { flagsOf } from "../../src/cpuSelfReal.js";
import { review } from "./review.mjs";
import { blankRev } from "../../src/cpuSelfReview.js";
import { learnJoseki } from "./joseki-lib.mjs";
import { learnBook } from "./book-lib.mjs";
import { blankBkl, bookGoods, SHARE as BOOK_SHARE } from "../../src/cpuBookLearn.js";
import { learnPlan, nextPlan, slimPlan, planGoods } from "./plan-lib.mjs";
import { blankJol, pruneJol, goods, trackOf, isOpen } from "../../src/cpuJosekiLearn.js";
import { knobKeys, knobOf, judge, confirmed } from "../../src/cpuSelfCloud.js";
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOOK = ["infer", "traps", "usejudge"]; // 簡単な先読みの中だけで効く物は、先読みをつけて測る（ほかは先読みなし。強さに差がなく2倍速い）
export const WEAK = ["infer", "traps", "usejudge", "civ", "field", "dig", "curve", "empty"]; // 差が出ていない提案は、土台に入れない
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
// 振り返り（review.mjs）に使う時間の割合と、その土台のCPU
export const SHARE = 0.85;
export const JO_SHARE = 0.95; // その時間のうち、方針に気づく練習（plan-lib.mjs）と定石に使う割合。1手ずつの振り返りは差が出なかったので、わずかに
export const strong = (props = OFFLINE_PROPS) => Object.fromEntries(props.filter((x) => x.kind === "flag" && !x.noPlay && !flagsOf(x).some((k) => WEAK.includes(k))).flatMap((p) => flagsOf(p).map((k) => [k, 1])));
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
    if (j.v === 1 && j.rec) return { v: 1, at: j.at || 0, games: j.games || 0, rec: j.rec, odd: j.odd || [], runs: j.runs || [], plan: j.plan && typeof j.plan === "object" ? j.plan : {}, rev: j.rev && j.rev.v === 2 ? { ...blankRev(), ...j.rev } : blankRev(), jo: j.jo && j.jo.v === 1 ? { ...blankJol(), ...j.jo } : blankJol(), book: j.book && j.book.v === 1 ? j.book : blankBkl() };
  } catch { /* はじめて・壊れている：最初から */ }
  return { v: 1, at: 0, games: 0, rec: {}, odd: [], runs: [], rev: blankRev(), jo: blankJol(), book: blankBkl() };
}
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
function round(c, seed, seeds, jobs, left) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "self-")), "o.jsonl");
  spawnSync(process.execPath, [path.join(ROOT, "tools/headless/bench.mjs"), "--deckfile", path.join(ROOT, "public/tier-lists.json"), "--by", "rate", "--test", JSON.stringify(c.test), "--base", JSON.stringify(c.base), "--seed", String(seed), "--seeds", String(seeds), "--jobs", String(jobs), "--out", f, ...(c.look ? [] : ["--look", "0"])], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], timeout: left });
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
  const st = readState(f), t0 = Date.now(), end = t0 + min * 60000, left = Date.now() + min * 60000 * (1 - SHARE);
  let g0 = st.games, last = 0;
  while (Date.now() + last * 0.7 < left) {
    const c = nextOf(st, plan(st));
    if (!c) { console.log("試す物がもうない"); break; }
    const sig = JSON.stringify([c.base, c.test]);
    if (st.rec[c.key] && st.rec[c.key].sig !== sig) delete st.rec[c.key]; // 土台か中身が変わった：最初から数え直す
    const r0 = st.rec[c.key], t = Date.now(), seed = ((r0 && r0.seed) || 0) + 1;
    const x = round(c, seed, seeds, jobs, Math.max(60000, left - t + 240000));
    last = Date.now() - t;
    if (!x.n) { console.log("試合ができなかった"); process.exitCode = 1; break; }
    const r = add(st, c.key, x);
    Object.assign(r, { sig, seed: seed + seeds - 1 });
    st.odd = [...st.odd, ...x.odd.map((o) => ({ ...o, at: Date.now() }))].slice(-30);
    console.log(`${c.key} ${r.w}勝${r.l}敗 ${r.st}（この回 ${x.n}試合 ${Math.round(last / 1000)}秒${x.odd.length ? `・決着しない/エラー ${x.odd.length}` : ""}）`);
  }
  // 残りの時間：1戦ごとに振り返って直す（2026-12-27。土台は、強くなった提案を全部入れたCPU）
  const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "public/tier-lists.json"), "utf8")).decks.filter((d) => !(d.unresolved || []).length && (d.cards || []).reduce((a, c) => a + c.q, 0) === 40).map((d) => ({ name: d.archetype, rate: d.rate, cards: d.cards.map(({ n, q }) => ({ n, q })) }));
  const n0 = st.rev.n, flags = strong();
  if (st.rev.sig && st.rev.sig !== JSON.stringify(flags)) st.rev = { ...blankRev(), seed: st.rev.seed, won: st.rev.won }; // 土台のCPUが変わった：最初から
  st.rev.sig = JSON.stringify(flags);
  // ループの盤面を作る練習（cpuBookLearn.js）：全体の時間の1割まで
  if (!st.book || st.book.v !== 1 || st.book.sig !== st.rev.sig) st.book = { ...blankBkl(), seed: (st.book && st.book.seed) || 0, sig: st.rev.sig };
  if (decks.length > 1) st.games += await learnBook({ st: st.book, decks, end: Date.now() + min * 60000 * BOOK_SHARE, jobs, flags, say: (x) => console.log(x) });
  st.bookWon = bookGoods(st.book);
  // 定石：使用率の高い順に2デッキずつ（終わったら次のデッキ）。週が変わって消えたデッキの分は外す
  if (st.jo.sig !== st.rev.sig) st.jo = { ...blankJol(), seed: st.jo.seed, sig: st.rev.sig };
  pruneJol(st.jo, decks.map((d) => d.name));
  const jn0 = st.jo.n, jt = Date.now() + (end - Date.now()) * JO_SHARE;
  // 自分で方針に気づく練習（plan-lib.mjs）：1デッキずつ（新しく環境に出てきたデッキも、使用率の順に自動で始まる）。全部終わったら定石へ
  st.plan = st.plan || {};
  while (decks.length > 2 && jt - Date.now() > 60000) {
    const P = nextPlan(st.plan, decks);
    if (!P) break;
    const k0 = P.st.games || 0, fl = { ...flags, moves: 1 };
    st.plan[P.me.name] = P.st;
    await learnPlan({ st: P.st, me: P.me, decks, end: jt, jobs, flags: fl, say: (x) => console.log(x) });
    const d = (P.st.games || 0) - k0;
    st.games += d;
    if (["good", "none"].includes(P.st.ph)) st.plan[P.me.name] = slimPlan(P.st);
    if (!d) break;
  }
  if (decks.length > 1) while (jt - Date.now() > 60000) {
    const f = decks.slice().sort((a, b) => b.rate - a.rate).filter((d) => isOpen(trackOf(st.jo, d.name)) || (decks.filter((x) => x !== d).sort((a, b) => b.rate - a.rate).slice(0, 3).some((e) => isOpen(trackOf(st.jo, d.name, e.name))))).slice(0, 2);
    if (!f.length) break;
    await learnJoseki({ st: st.jo, decks, focus: f, minutes: Math.min(20, (jt - Date.now()) / 60000), jobs, flags, say: (x) => x && console.log(x) });
  }
  st.joWon = [...planGoods(st.plan), ...goods(st.jo)];
  st.games += st.jo.n - jn0;
  if (decks.length > 1 && end - Date.now() > 60000) await review({ st: st.rev, decks, minutes: (end - Date.now()) / 60000, jobs, flags, say: (x) => console.log(x) });
  st.rev.log = st.rev.log.slice(-20);
  st.games += st.rev.n - n0;
  st.at = Date.now();
  st.runs = [...st.runs, { at: t0, min: Math.round((Date.now() - t0) / 60000), games: st.games - g0 }].slice(-20);
  fs.writeFileSync(f, JSON.stringify(st) + "\n");
  console.log(`合計 ${st.games - g0}試合（これまで ${st.games}）`);
}
