// 知られているループを全部回す：node tools/loops-web/run.mjs [ID…|頭の字*]（くわしくは lib.mjs）
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runOne } from "./lib.mjs";
const here = new URL(".", import.meta.url);
const L = []; for (const f of fs.readdirSync(here).filter((f) => /^l-.*\.mjs$/.test(f)).sort()) L.push(...(await import(new URL(f, here))).default);
const ids = process.argv.slice(2), sh = process.env.SHARD, pick = L.filter((o) => !ids.length || ids.some((i) => (/\*$/.test(i) ? o.id.startsWith(i.slice(0, -1)) : o.id === i)));
if (sh == null && pick.length > 3) { // 3つずつ並べ、1つのプロセスは5場面まで（メモリが足りずに落ちていた。12-28）。落ちたら NG
  const q = pick.map((o) => o.id); let bad = 0;
  await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) { const l = q.splice(0, 5); bad += (await new Promise((d) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...l], { env: { ...process.env, SHARD: "all" }, stdio: "inherit" }).on("exit", (c) => d(c === 0 ? 0 : 1)))); } }));
  console.log(bad ? "NG" : `OK ${pick.length}個`); process.exit(bad ? 1 : 0);
}
let ng = 0; for (const o of pick) if (!(await runOne(o))) ng++;
process.exit(ng ? 1 : 0);
