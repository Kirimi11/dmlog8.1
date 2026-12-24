// 全カード点検：係の直しを合わせた後のそろえ（src/fx/fd.js・合わせた後の戻り）のテスト（node tools/fd-test.mjs）
import { dedupRedFD } from "../src/fx/fd.js";
import { effectsOf } from "../src/effects.js";
import { s5Watchers } from "../src/fx/s5.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const st = (n, m) => ((effectsOf(findCard(n), m) || {}).steps || []);
const hand = (v) => /"k":"(?:manual|opp|ask)"/.test(JSON.stringify(v));
ok(dedupRedFD([{ key: "s0" }, { key: "fbs0" }, { key: "fa1" }], 1, () => false).length === 1, "自分の軽減は1回だけ");
ok(dedupRedFD([{ key: "fb12_0" }, { key: "fcr12_3" }, { key: "fcr13_3" }], 0, () => false).map((r) => r.key).join() === "fb12_0,fcr13_3", "場のカードの軽減は1回だけ");
ok(dedupRedFD([{ key: "fb12_0" }, { key: "x" }], 0, (b) => b === 12).length === 1, "もともと読めている場のカードは足さない");
for (const [n, m] of [["スピア・ルピア", "destroy"], ["巡霊者カルチア", "creature"], ["狩人秘伝ハンター・ファイア", "spell"], ["ナルト・スパイラル", "spell"], ["マインド・キャプチャー", "spell"], ["轟怒プレスユー", "spell"]]) ok(st(n, m).length && !hand(st(n, m)), `合わせた後の戻り：${n}`);
ok(!hand(s5Watchers(findCard("多目的タッチ短冊 iZaq"))), "iZaq：呪文・ほかのタマシードを使った時");
console.log(ng ? `NG ${ng}件` : "fd OK");
process.exit(ng ? 1 : 0);
