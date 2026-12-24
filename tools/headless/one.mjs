// 1試合（bench.mjs から呼ぶ）。環境変数 JOB。最後の行に RESULT {…}
import fs from "node:fs";
const J = JSON.parse(process.env.JOB);
if (J.hook) { const m = await import(J.hook); Object.assign(J, m.default ? m.default(J) : {}); }
const { playMatch } = await import("./match.mjs");
const { S, C, lab, ...r } = await playMatch(J);
if (r.why !== "決着" || r.errs.length || J.full) r.lab = { a: lab.a.slice(J.full ? -400 : -25), b: lab.b.slice(J.full ? -400 : -25) };
fs.writeSync(1, "\nRESULT " + JSON.stringify(r) + "\n");
process.exit(0);
