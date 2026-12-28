// 場面のファイル（tools/qa/s-*.mjs。export default [場面…]）を動かす。
//   node tools/qa/run.mjs s-env1            … 全部（4つに分けて同時に）。違った物だけ、起きたことを出す
//   node tools/qa/run.mjs s-env1 49537 -v   … その番号だけ、くわしく
import { spawn } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), [, , file, ...rest] = process.argv, V = rest.includes("-v"), nums = rest.filter((x) => /^\d/.test(x)), sh = rest.find((x) => /^@/.test(x));
const N = +(process.env.N || 4);
const { default: S } = await import(path.resolve(path.dirname(me), file.replace(/\.mjs$/, "") + ".mjs"));
if (!nums.length && !sh) {
  const out = await Promise.all(Array.from({ length: N }, (_, i) => new Promise((done) => { const p = spawn(process.execPath, [me, file, "@" + i, ...(V ? ["-v"] : [])], { stdio: ["ignore", "pipe", "pipe"] }); let t = "", e = ""; p.stdout.on("data", (d) => (t += d)); p.stderr.on("data", (d) => (e += d)); p.on("close", (c) => done(t + (c ? `\n!! 組${i} が落ちた ${e.slice(-600)}` : ""))); })));
  const t = out.join("\n"), ok = (t.match(/^OK /gm) || []).length, ng = (t.match(/^NG .*/gm) || []);
  console.log(t.split("\n").filter((l) => l && !/^OK /.test(l)).join("\n")); console.log(`== ${file}：${S.length}件  OK ${ok}・NG ${ng.length}`);
  process.exit(ng.length || ok < S.length ? 1 : 0);
}
const { scene, brief } = await import("./lib.mjs");
const L = S.filter((o, i) => (nums.length ? nums.includes(String(o.q)) : i % N === +sh.slice(1) && (!process.env.QA_PICK || Math.floor(i / N) % +process.env.QA_PICK === 0))); // QA_PICK=3：3件に1件だけ
for (const o of L) {
  let r; try { r = await scene(o, V); } catch (e) { r = { ng: (e && e.stack) || e }; }
  // 12-27：動きがない間は、相手の画面に届くまで長くて数秒かかる（src/vsPace.js）。違った時は、長めに待って、もう1度だけ見る
  if (!o.still && (r.ng || !r.ok || r.errs.length)) try { const r2 = await scene({ ...o, still: 28, patience: o.patience || 10 }, V); if (r2.ok && !r2.errs.length) r = r2; } catch { /* 1回目の結果を出す */ }
  if (r.ng) { console.log(`NG ${o.q} ${o.t || ""}：${String(r.ng).slice(0, 400)}`); continue; }
  const bad = !r.ok || r.errs.length;
  console.log(`${bad ? "NG" : "OK"} ${o.q} ${o.t || ""}${r.stuck ? "　止まり:" + r.stuck : ""}${r.left.length ? "　使わなかった答え:" + r.left.join(" ") : ""}${r.endErr ? "　" + r.endErr : ""}${r.errs.length ? "　エラー:" + r.errs.join(" ").slice(0, 300) : ""}`);
  if (bad || V) console.log(brief(r) + "\n　" + (V ? r.log.slice(-80) : r.log.filter((l) => !/^. 　見える/.test(l)).slice(-14)).join("\n　") + (V ? "\n　記録A " + r.a.L.join(" / ").slice(0, 900) + "\n　記録B " + r.b.L.join(" / ").slice(0, 900) : ""));
}
if (process.env.QA_IDLE) console.log(`待った所 ${globalThis.__idleN || 0}`);
process.exit(0);
