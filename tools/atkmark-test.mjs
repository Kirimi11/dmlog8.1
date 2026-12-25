// 進化元などを選ぶ画面の「攻撃できる／攻撃できない」の印（12-25）：盤面の攻撃ボタンと同じ判定を使い、選ぶ画面の全部に出ているか
import fs from "fs";
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
let ng = 0;
const ok = (v, t) => { console.log(v ? "OK" : "NG", t); if (!v) ng++; };
ok(/const canAttack = \(id\) => [^\n]*&& atkAble\(id\);/.test(src), "攻撃ボタンと印が同じ判定（atkAble）を使う");
ok(/const atkInfo = \(id\) => \{[\s\S]{0,900}?if \(atkAble\(id\)\)/.test(src), "印は atkAble で決める");
ok(/key=\{`evo\$\{id\}`\}[\s\S]{0,900}?tap: b && !!st\.cards\[x\]\.tap[\s\S]{0,300}?atkInfo\(x\)/.test(src), "進化元を選ぶ画面：タップの向きと印");
for (const [t, re] of [["手で重ねる先", /\{ownPic\(id, 72\)\}/], ["ハイパー化", /\{ownPic\(x, 64\)\}/], ["2体を重ねる", /\{ownPic\(id, 60\)\}/], ["進化元（前の画面）", /\{ownPic\(x, 60\)\}/]]) ok(re.test(src), `${t}の画面にも出る`);
process.exit(ng ? 1 : 0);
