// 続き14：ルナティック進化（src/fx/lunatic.js と SoloPlay のカードのメニュー・lunatic の手順）
import fs from "node:fs";
const L = await import(new URL("../src/fx/lunatic.js", import.meta.url).href);
const S7 = await import(new URL("../src/fx/s7.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const up = { n: "暗黒神羅凰ゼロ・フェニックス", k: "6", c: ["闇", "火"] };
const low = { n: "羅月デス・フェニックス", e: "進化：闇または火のクリーチャー\nルナティック進化[闇/火(6)]：このクリーチャーを《暗黒神羅凰ゼロ・フェニックス》に究極進化させる。", _sw: up };
const r = L.lunaOf(low);
ok(r && r.cost === 6 && r.civs.join() === "闇,火" && r.up === up, "ゼロ・フェニックス：[闇/火(6)]で上の面へ");
ok(L.lunaOf({ ...low, e: low.e.replace("(6)", "") }).cost === 6, "コストが書かれていなければ上の面のコスト");
ok(!L.lunaOf({ n: "x", e: "W・ブレイカー" }), "ほかのカードは対象外");
const m = (tap, civs) => ({ tap, civs });
ok(L.lunaPayable(r, [m(false, ["闇"]), m(false, ["火"]), ...Array(4).fill(m(false, ["水"]))]), "6枚・闇と火があれば支払える");
ok(!L.lunaPayable(r, Array(6).fill(m(false, ["闇"]))), "火がなければ支払えない");
ok(!L.lunaPayable(r, [m(false, ["闇"]), m(false, ["火"]), m(true, ["水"])]), "アンタップのマナが足りなければ支払えない");
ok(S7.s7Handled({ n: "x" }, "ルナティック進化[光/火/自然]:このクリーチャーを《神羅ボルシャック・ライジング・NEX》に究極進化させる"), "読めない「時」として数えない");
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/case "lunatic": \{[\s\S]{0,900}bt: s\.turn, sumT: s\.turn[\s\S]{0,300}s\.entT = [\s\S]{0,300}enterCheck\([\s\S]{0,200}effFor\(x\.src, "creature"\)/.test(src), "上の面にして、新しく出たクリーチャーとして出た時の能力（他のカードの出た時も）");
ok(/lunaOf\(selCard\.c\) && !st\.oppAtk && !st\.atk && !fx && \(!vs \|\| vsTurn === "me"\)/.test(src), "自分のメインステップ中だけメニューに出す");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
