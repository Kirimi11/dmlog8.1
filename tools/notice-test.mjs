// 12-28（move-behind）：動き・知らせ・選ぶ画面の重なりの順番と、知らせの長さ（node tools/notice-test.mjs）。見た目は tools/pvp/behind.mjs（本物のブラウザ）
import fs from "node:fs"; import * as N from "../src/noticeTime.js";
let ng = 0; const ok = (c, m, x = "") => { if (!c) ng++; if (!c || process.env.V) console.log(`${c ? "OK" : "NG"} ${m} ${c ? "" : JSON.stringify(x)}`); };
const rd = (f) => fs.readFileSync(new URL("../src/" + f, import.meta.url), "utf8"), t = rd("SoloPlay.jsx"), d = rd("DuelBoard.jsx");
ok(N.Z_MOVE < N.Z_CAND && N.Z_CAND < N.Z_NOTE && N.Z_NOTE < 9, "順番：動き＜選べるカード＜知らせ＜選ぶ画面（9から）");
ok(/data-flylayer="1" style=\{\{[^}]*\.\.\.moveSt/.test(t), "飛ぶカードは moveSt の順番");
for (const c of ["Shards", "DiscShow", "BreakShow", "BigPlay"]) ok(!new RegExp(`(?<!behind\\()<${c} `).test(t), `${c} は選ぶ画面の後ろ`);
for (const k of ["choosetop", "choosebar", "tray", "opttray"]) { const z = +(d.match(new RegExp(`data-${k}="1" style=\\{\\{[^}]*zIndex: (\\d+)`)) || [])[1]; ok(z >= 9, `${k} は 9 以上`, z); }
ok(N.moveMs(1) === 1700 && N.moveMs(3) === 2300 && N.moveMs(9) === 3000, "相手のカードの移動：1枚1.7秒・3枚2.3秒・長くて3秒", [N.moveMs(1), N.moveMs(3), N.moveMs(9)]);
ok(N.textMs(["あ".repeat(40)]) === 3000 && N.textMs(["あ".repeat(300)]) === 4500, "文の知らせ：40文字3秒・長くて4.5秒");
console.log(ng ? `NG ${ng}` : "OK notice"); process.exit(ng ? 1 : 0);
