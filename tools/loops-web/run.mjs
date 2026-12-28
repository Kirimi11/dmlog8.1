// 知られているループを全部回す：node tools/loops-web/run.mjs [ID…|頭の字*]（くわしくは lib.mjs）
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runOne } from "./lib.mjs";
const here = new URL(".", import.meta.url);
const L = []; for (const f of fs.readdirSync(here).filter((f) => /^l-.*\.mjs$/.test(f)).sort()) L.push(...(await import(new URL(f, here))).default);
const ids = process.argv.slice(2), sh = process.env.SHARD, pick = L.filter((o) => !ids.length || ids.some((i) => (/\*$/.test(i) ? o.id.startsWith(i.slice(0, -1)) : o.id === i)));
if (sh == null && pick.length > 3) { // 12-29：1つの係で続けて回すとメモリがたまって落ちるので、6個ずつ。落ちた係（code null）も NG に数える
  const jobs = []; for (let i = 0; i < pick.length; i += 6) jobs.push(pick.slice(i, i + 6).map((o) => o.id)); let bad = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift()); ) await new Promise((d) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...j], { env: { ...process.env, SHARD: "all" }, stdio: "inherit" }); p.on("exit", (c) => { if (c !== 0) { bad++; console.log(`NG の組 ${j.join(" ")} code ${c}`); } d(); }); }); }));
  console.log(bad ? `NG ${bad}組` : `OK ${pick.length}個`); process.exit(bad ? 1 : 0);
}
let ng = 0; for (const [i, o] of pick.entries()) if (sh == null || sh === "all" || i % 4 === +sh) if (!(await runOne(o))) ng++;
process.exit(ng ? 1 : 0);
