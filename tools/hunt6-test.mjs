// 担当 hunt6：パワー-∞・0000+ のパワー0・CPUのくり返すガチンコ・ジャッジのテスト（node tools/hunt6-test.mjs）
import fs from "fs";
import { powDeltaTextH6, isNegInfH6, powerAfterNegInfH6, powerCheckedH6, cpuGachiMoreH6, gachiTargetsH6 } from "../src/fx/hunt6.js";
import { basePowerH5 } from "../src/fx/hunt5.js";
import { staticBuffs } from "../src/effects.js";
let ng = 0;
const eq = (name, got, want) => { const ok = Object.is(got, want); if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${String(got)}${ok ? "" : ` （ほしいのは ${String(want)}）`}`); };
// 1. パワー∞と-∞（総合ルール 108.1c・公式Q&A 2023.6.23）
eq("-99999 は -∞", isNegInfH6(-99999), true);
eq("-4000 は -∞ ではない", isNegInfH6(-4000), false);
eq("∞に-∞ → 0", powerAfterNegInfH6(Infinity + -99999, true), 0);
eq("∞に+3000して-∞ → 0", powerAfterNegInfH6(Infinity + 3000 - 99999, true), 0);
eq("∞に有限の-5000 → ∞のまま", powerAfterNegInfH6(Infinity - 5000, false), Infinity);
eq("5000に-∞ → 0以下", powerAfterNegInfH6(5000 - 99999, true) <= 0, true);
eq("ログ：-∞", powDeltaTextH6(-99999), "-∞");
eq("ログ：-4000", powDeltaTextH6(-4000), "-4000");
eq("ログ：+2000", powDeltaTextH6(2000), "+2000");
// 2. 0000+ のカード
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0] }; };
const chk = (n) => { const c = card(n); return powerCheckedH6(c, basePowerH5(c), staticBuffs(c)); };
eq("ティオス（シールド1枚につき+1000）は見る", chk("命運の守護者ティオス"), true);
eq("コルナゴ（他のクリーチャー1体につき）は見る", chk("勇気の爪 コルナゴ"), true);
eq("ギガカキン（超化獣があれば+4000）は見る", chk("ギガカキン"), true);
eq("バリアント・バデス（下のカードの合計：読めない）は見ない", chk("超神龍バリアント・バデス"), false);
eq("オグリストヴァル（手札1枚につき：読めるようになった）を見る", chk("紅神龍オグリストヴァル"), true);
eq("ストーム・ハイパーXX（読めるようになった）を見る", chk("ストーム・ハイパーXX"), true);
eq("ふつうのパワー5000は見る", powerCheckedH6({ p: "5000" }, 5000, []), true);
eq("パワー∞は見る", powerCheckedH6({ p: "∞" }, Infinity, []), true);
eq("パワー0（0000+ でない）は見ない", powerCheckedH6({ p: "0" }, 0, [{ target: "self", power: 1000 }]), false);
// 3. CPUのくり返すガチンコ・ジャッジ
const viva = (tx["真実の名 ビバ・ラ・レヴォリューション"] || [])[0];
eq("ビバ：相手のクリーチャー2体なら4回まで", gachiTargetsH6(viva, { oppCre: 2, vs: true }), 4);
eq("ビバ：相手のクリーチャーがいないなら0", gachiTargetsH6(viva, { oppCre: 0, vs: true }), 0);
eq("R.S.F.K.：シールド3枚なら4", gachiTargetsH6((tx["R.S.F.K."] || [])[0], { oppSh: 3, vs: true }), 4);
eq("アクア・PTA：上限まで", gachiTargetsH6((tx["アクア・PTA"] || [])[0], { vs: true }), 99);
eq("相手のクリーチャーがいない時はやめる", cpuGachiMoreH6({ wins: 1, targets: 0 }), false);
eq("まだ意味がある時は続ける", cpuGachiMoreH6({ wins: 1, targets: 4 }), true);
eq("5回勝ったらやめる", cpuGachiMoreH6({ wins: 5, targets: 99 }), false);
eq("山札が5枚以下ならやめる", cpuGachiMoreH6({ wins: 1, targets: 99, deck: 5 }), false);
let n = 0; while (cpuGachiMoreH6({ wins: n, targets: 99, deck: 40 }) && n < 1000) n++;
eq("勝ち続けても止まる", n, 5);
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
