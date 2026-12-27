// 「次の段階」が早く開いていないかを見る（12-28）。場面のファイルを流しながら、画面を細かく見て、
//   早い・一瞬（tools/qa/h-wait.mjs）を数える。REPO=前のソース で前の版も見られる。OFF=300 のように、2人目の見に行く時刻をずらせる
//   node tools/qa/flash.mjs s-lupia s-atk1 …　（場面の答えの合否も出す。JOBS=4）
import { spawn } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), dir = path.dirname(me), [, , ...A] = process.argv, one = A.find((x) => x[0] === "@"), files = A.filter((x) => x[0] !== "@" && x[0] !== "-");
if (!one) {
  const jobs = +(process.env.JOBS || 4), q = files.flatMap((f) => Array.from({ length: 3 }, (_, i) => [f, i])); let ok = 0, ng = [], fl = [];
  const go = async () => { for (let x; (x = q.shift());) await new Promise((d) => { const p = spawn(process.execPath, [me, x[0], "@" + x[1]], { stdio: ["ignore", "pipe", "pipe"] }); let t = "", e = ""; p.stdout.on("data", (y) => (t += y)); p.stderr.on("data", (y) => (e += y)); p.on("close", (c) => { for (const l of t.split("\n")) if (/^NG|^早い|^一瞬/.test(l)) console.log(`${x[0]} ${l}`); for (const l of t.split("\n")) if (/^OK/.test(l)) ok++; else if (/^NG/.test(l)) ng.push(`${x[0]} ${l}`); else if (/^早い|^一瞬/.test(l)) fl.push(`${x[0]} ${l}`); if (c) ng.push(`${x[0]} 落ちた`), console.log(`${x[0]} 落ちた ${e.slice(0, 300)}`); d(); }); }); };
  await Promise.all(Array.from({ length: jobs }, go));
  console.log(`== OK ${ok}・NG ${ng.length}・早い ${fl.filter((l) => / 早い/.test(l)).length}・一瞬 ${fl.filter((l) => / 一瞬/.test(l)).length}（OFF=${process.env.OFF || 0}）`);
  process.exit(0);
}
const { scene } = await import("./lib.mjs"), { withWatch } = await import("./h-wait.mjs");
const { default: S } = await import(path.resolve(dir, files[0] + ".mjs"));
const L = S.filter((_, i) => i % 3 === +one.slice(1)).filter((o) => !process.env.Q || process.env.Q.split(",").includes(String(o.q)));
for (const o of L) {
  const out = new Map(), o1 = withWatch(o, out);
  let r; try { r = await scene(o1); if (!o.still && (r.ng || !r.ok || r.errs.length)) { const r2 = await scene({ ...o1, still: 28, patience: 10 }); if (r2.ok) r = r2; } } catch (e) { r = { ng: e.message }; }
  console.log(`${r.ng || !r.ok || r.errs.length ? "NG" : "OK"} ${o.q} ${o.t || ""}${r.ng ? " " + r.ng : ""}${r.stuck ? " 止まり:" + r.stuck : ""}`.replace(/\n/g, " ").slice(0, 300));
  for (const t of out.values()) console.log(`${t}　…${o.q} ${o.t || ""}`);
}
process.exit(0);
