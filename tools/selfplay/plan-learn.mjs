// 1デッキ分の練習を手で回す：node tools/selfplay/plan-learn.mjs デッキの頭 出力.json [--look 160] [--n 1200] [--check 320] [--seed 2000000] [--jobs 4] [--min 分] [--deck デッキ.json]
import fs from "node:fs";
import { envOf } from "./joseki-lib.mjs";
import { strong } from "./run.mjs";
import { learnPlan, blankPlan, pairStat } from "./plan-lib.mjs";
import { partText } from "../../src/cpuJoseki.js";
const [head, out, ...a] = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : isNaN(+a[i + 1]) ? a[i + 1] : +a[i + 1]; };
const env = envOf(), file = opt("deck", ""), me = file ? JSON.parse(fs.readFileSync(file, "utf8")) : env.find((d) => d.name.startsWith(head));
const st = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : blankPlan(me.name, opt("seed", 2000000)), pct = (x) => (x * 100).toFixed(1);
await learnPlan({ st, me, decks: env, end: opt("min", 0) ? Date.now() + opt("min", 0) * 60000 : Infinity, jobs: opt("jobs", 4), flags: { ...strong(), moves: 1 }, o: { look: opt("look"), n: opt("n"), check: opt("check"), foe: opt("foe"), sure: opt("sure"), ...(opt("race", 0) ? { race: JSON.parse(opt("race")) } : {}) }, say: (x) => console.log(x), save: () => fs.writeFileSync(out, JSON.stringify(st)) });
if (st.res) { st.res.all.slice(0, 12).forEach((x) => console.log(`${st.res.on.some((y) => y.i === x.i) ? "○" : "　"} ${pct(x.gain)}% ${x.w || "いつも"} ${x.id} ${JSON.stringify(x.by)}`)); console.log(`狙い：${st.aim ? st.aim.id : "なし"}`); console.log("決めた形：\n" + st.c.map(partText).join("\n")); }
if (st.pairs.length) { const x = pairStat(st.pairs); console.log(`確かめ ${x.n}組：${x.b} → ${x.a}（${pct(x.m)}%±${pct(x.se * 1.96)}）`); [...new Set(st.pairs.map((p) => p.f))].forEach((f) => { const y = pairStat(st.pairs.filter((p) => p.f === f)); console.log(` ${f} ${y.n}：${y.b}→${y.a}`); }); }
