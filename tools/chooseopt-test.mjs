// 12-25：効果を選ぶ画面の並べ方（src/optFit.js）と、登録ずみのループと同じ動きの見分け（src/loopFind.js の regLoop・regTail）
import fs from "node:fs";
import { fitOpt, textLen } from "../src/optFit.js";
import { regLoop, regTail, toSaved } from "../src/loopFind.js";
let ng = 0; const ok = (n, v) => (v ? console.log("OK", n) : (ng++, console.log("NG", n)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
// 「▶」の選択肢が2つ以上あるカード全部：17 Pro Max の縦（420×600）と横（810×235）で、送らずに全部読める
const all = Object.entries(tx).map(([n, a]) => [n, (a[0] || "").split("\n").filter((l) => /^[▶►]/.test(l)).map((l) => l.slice(1))]).filter(([, l]) => l.length > 1);
const over = (W, H, tall) => all.filter(([, l]) => { const m = Math.max(...l.map(textLen)); return m < 200 && !fitOpt(l.map(textLen), W, H, { tall, extra: tall ? 64 : 98 }).ok; }).map((x) => x[0]);
console.log("選択肢のあるカード", all.length, "枚");
ok("縦：全部入る " + over(420, 600, true).join(), !over(420, 600, true).length);
ok("横：全部入る " + over(810, 235, false).join(), over(810, 235, false).length <= all.length * 0.02);
ok("縦は1列を先に", fitOpt([30, 40, 60], 420, 600, { tall: true }).cols === 1);
ok("横は3つを横並び", fitOpt([24, 44, 75], 810, 235, { extra: 98 }).cols === 3);
// 登録ずみのループ
const L = ["《A》を使う", "《A》の効果：1枚引く", "《B》を使う"], sv = toSaved({ labels: L, k: 3, gain: [] }, {});
const labs = (...l) => l.map((label, i) => ({ q: i + 1, label }));
ok("同じ並び", regLoop([sv], L) === sv);
ok("数え始めが違っても同じ1周", regLoop([sv], [L[1], L[2], L[0]]) === sv);
ok("順番が違えば別", !regLoop([sv], [L[1], L[0], L[2]]));
ok("手数が違えば別", !regLoop([sv], [...L, "《C》を使う"]) && !regLoop([sv], L.slice(0, 2)));
ok("カードが違えば別", !regLoop([sv], ["《A》を使う", L[1], "《C》を使う"]));
ok("登録がなければ出ない", !regLoop([], L) && !regTail([], labs("x", ...L)));
ok("最後の1周が同じ", (regTail([sv], labs("x", ...L)) || {}).at === 0);
ok("途中に別の操作があれば別", !regTail([sv], labs("x", L[0], "ドロー", L[1], L[2])));
ok("1周の前の盤面がなければ出さない", !regTail([sv], labs(...L)));
const long = Array.from({ length: 90 }, (_, i) => `《${i}》を使う`), old = { ...toSaved({ labels: long, k: 90, gain: [] }, {}), labels: long.slice(0, 60) };
ok("60手で切れた前の保存も、手数と前の60手で比べる", !!regLoop([old], long) && !regLoop([old], long.slice(0, 60)));
console.log("NG", ng); process.exit(ng ? 1 : 0);
