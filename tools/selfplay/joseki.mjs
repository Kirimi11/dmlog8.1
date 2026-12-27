// 定石を自動で見つける自己対戦（画面なし。しくみは src/cpuJosekiLearn.js）。環境デッキだけ（だれでも見られるリスト）。
//   node tools/selfplay/joseki.mjs --state jo.json --minutes 30 [--jobs 4] [--decks 名前,名前（なければ使用率の高い順に全部）] [--try 500 --check 600 --lookn 80] [--log 試合.jsonl] [--foes 3（対処を学ぶ相手の数）]
import fs from "node:fs";
import { blankJol } from "../../src/cpuJosekiLearn.js";
import { learnJoseki, envOf } from "./joseki-lib.mjs";
import { strong } from "./run.mjs";

const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
const f = opt("state", "/tmp/jo.json"), st = fs.existsSync(f) ? { ...blankJol(), ...JSON.parse(fs.readFileSync(f, "utf8")) } : blankJol(), decks = envOf(), lg = opt("log");
const save = () => { fs.writeFileSync(f + ".tmp", JSON.stringify(st)); fs.renameSync(f + ".tmp", f); };
await learnJoseki({ st, decks, focus: opt("decks") ? opt("decks").split(",").map((n) => decks.find((d) => d.name.includes(n))) : decks, minutes: +opt("minutes", 30), jobs: +opt("jobs", 4), foes: +opt("foes", 3), flags: opt("flags") ? JSON.parse(opt("flags")) : strong(), o: { ...(opt("try") ? { tryN: +opt("try") } : {}), ...(opt("check") ? { checkN: +opt("check") } : {}), ...(opt("lookn") ? { lookN: +opt("lookn") } : {}) }, say: (x, s) => { if (x) console.log(x); if (s) save(); }, raw: (x) => lg && fs.appendFileSync(lg, JSON.stringify(x) + "\n") });
save();
console.log(`終わり：${st.n}戦`);
process.exit(0);
