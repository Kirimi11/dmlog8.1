// 印の一覧（src/markDefs.js）と、カードに出す印・マーク解説がずれていないかの点検（12-24）
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname, rd = (f) => fs.readFileSync(R + f, "utf8");
const ok = (c, m) => { console.log(`${c ? "OK " : "NG "} ${m}`); if (!c) process.exitCode = 1; };
const { MARKS, mark, KW_ABBR } = await import("../src/markDefs.js");
const keys = Object.keys(MARKS), src = ["src/SoloPlay.jsx", "src/BattleMarks.jsx", "src/PlayMarks.jsx", "src/DuelBoard.jsx"].map(rd).join("\n");
ok(keys.every((k) => MARKS[k].l && MARKS[k].t && MARKS[k].g && MARKS[k].bg), "どの印にも、名前・意味・見出し・色がある");
const used = new Set([...src.matchAll(/\bmark(?:Bg|Def)?\(([^)]*)\)/g)].flatMap((m) => [...m[1].split(", {")[0].matchAll(/"([a-z]+)"/g)].map((x) => x[1])));
ok(used.size > 15 && [...used].every((k) => MARKS[k]), `カードに出している印（${used.size}種類）が全部、一覧にある${[...used].filter((k) => !MARKS[k]).join()}`);
const other = { can: /can: \{ boxShadow: "inset 0 0 0 2px #35d07f/, power: /stat\.power > stat\.base/, powerup: /↑/, cand: /cand: \{ boxShadow: "0 0 0 2px #ffd34d/, on: /on: \{ boxShadow: "0 0 0 3px #ff6a3d/, zone: /zone: \{ boxShadow: "0 0 0 2px #2fd3a0/, num: /mark > 0 && \(/, give: /2\.5px solid #2fbf62/, shex: /EXライフ` : undefined\}/ };
const lost = keys.filter((k) => !used.has(k) && !(other[k] && other[k].test(src)));
ok(!lost.length, `解説だけにあって、画面に出ない印がない${lost.length ? "：" + lost.join() : ""}`);
ok(!/L\.push\(\{\s*k:(?! "dynamo")/.test(src), "印の中身を、一覧を通さずに直に書いていない");
// バトルゾーン・シールドのカードの上に重ねる小さな字（position:absolute・白字・太字）で、色を直に書いた物がないか。12-24 時点で残してよい物の数より増えたら NG
const inline = src.split("\n").filter((l) => /<span[^>]*position: "absolute"/.test(l) && /fontWeight: 800/.test(l) && /background: "(#|linear)/.test(l) && !/markBg/.test(l));
const free = /ここで離すと攻撃|b\.(b|hy|nk|u|ex|sl)\b|TapTag|アンタップ|sbn > 0/;
const stray = inline.filter((l) => !free.test(l));
ok(!stray.length, `一覧にない色の印を足していない${stray.length ? "：" + stray.map((l) => l.trim().slice(0, 90)).join(" / ") : ""}`);
let threw = false; try { mark("ない印"); } catch { threw = true; }
ok(threw, "一覧にない印を出そうとすると止まる");
ok(/MARKS/.test(rd("src/MarkGuide.jsx")) && !/攻✕|封2/.test(rd("src/MarkGuide.jsx")), "マーク解説は一覧をそのまま並べる");
ok(Object.values(KW_ABBR).every((v) => v) && /KW_ABBR/.test(rd("src/markDefs.js")), "能力の略し方も同じ所にある");
