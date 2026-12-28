// 知られているループを全部回す：node tools/loops-web/run.mjs [ID…|頭の字*]（くわしくは lib.mjs）
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runOne } from "./lib.mjs";
const here = new URL(".", import.meta.url);
const L = []; for (const f of fs.readdirSync(here).filter((f) => /^l-.*\.mjs$/.test(f)).sort()) L.push(...(await import(new URL(f, here))).default);
const ids = process.argv.slice(2), sh = process.env.SHARD, pick = L.filter((o) => !ids.length || ids.some((i) => (/\*$/.test(i) ? o.id.startsWith(i.slice(0, -1)) : o.id === i)));
if (sh == null && pick.length > 3) { const n = 4, rs = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((d) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...ids], { env: { ...process.env, SHARD: i }, stdio: "inherit" }); p.on("exit", d); }))); console.log(rs.some(Boolean) ? "NG" : `OK ${pick.length}個`); process.exit(rs.some(Boolean) ? 1 : 0); }
let ng = 0; for (const [i, o] of pick.entries()) if (sh == null || i % 4 === +sh) if (!(await runOne(o))) ng++;
process.exit(ng ? 1 : 0);
