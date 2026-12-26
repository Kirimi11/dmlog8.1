// 【仮の提案2】似た働きのカード（src/similar.js）
import fs from "node:fs"; import { simIndex, similarTo } from "../src/similar.js";
const J = (f) => JSON.parse(fs.readFileSync(new URL("../public/" + f, import.meta.url))), T = J("cards-text.json"), C = Object.values(J("cards.json")).map((c) => ({ ...c, e: (T[c.n] || [])[0], b: (c.b || []).map((b, i) => ({ ...b, e: (T[c.n] || [])[i + 1] })) }));
const ix = simIndex(C); let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
for (const [a, b] of [["アクア・サーファー", "シンクロ・ルピア"], ["青銅の鎧", "トップギジャ"], ["フェアリー・ライフ", "パクパク・ライフ"]]) ok(similarTo(ix, a).some((x) => x.n.includes(b)), `${a} → ${b}`);
ok(!similarTo(ix, "アクア・サーファー").some((x) => x.n === "アクア・サーファー"), "自分は入らない");
{ const t = Date.now(); similarTo(ix, "罪英雄 クロノパギャラ"); ok(Date.now() - t < 1500, "速い"); }
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
