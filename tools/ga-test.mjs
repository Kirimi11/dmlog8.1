// 全カード点検（2回目）ga（12-24）のテスト（node tools/ga-test.mjs）
import fs from "node:fs";
import { effectsOf, matchFilter } from "../src/effects.js";
import { gaRun } from "../src/fx/ga.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c || c.n !== n) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (n, m) => ((effectsOf(typeof n === "string" ? F(n) : n, m) || {}).steps || []);
const J = (x) => JSON.stringify(x);
const t = (m, f) => { try { ok(f(), m); } catch (e) { ok(false, `例外：${m} ${e.message}`); } };

// ---- A2-01 ----
t("どちらかの墓地から：アンヤク・ゴキーン・ダイスーシドラ・鬼流院 刃・レオジンロ・グリモア", () => [["黒神龍アンヤク・アンヤト", "attack"], ["悪臭怪人ゴキーン", "creature"], ["亜空艦 ダイスーシドラ", "attack"], ["流離の頭目 鬼流院 刃", "attack"], ["芸魔獅子 レオジンロ／♪限りなく 透明に近い このワタシ", "creature"], ["裏魔導書グリモア-I章", "spell"]].every(([n, m]) => st(n, m).some((x) => x.k === "modes" && /"zone":"grave"|"ocastg"/.test(J(x)) && /"from":"grave"/.test(J(x)))));
t("パーフェクト・スターズ：置いたクリーチャーになる", () => { const s = st("桜龍パーフェクト・スターズ", "attack"); return s[3].k === "become" && s[3].mv && s[3].until === "mystart" && s[3].ig === s[2].g && /x\.mv \? mvG && mvG\.c/.test(src); });
t("ACE-Agony：相手が出す分も出た時を使わない", () => { const s = st("鮫鰐竜 ACE-Agony／覚醒の杯", "creature"); return s[0].noEtb && s[1].steps[0].noEtb; });

// ---- A2-02 ----
t("大横綱：マナゾーンのカードを墓地へ", () => st("大感動！ディス・イズ・大横綱", "creature")[1].from === "mana");
t("オブリビオン：呪文は「ブロッカー」がなくてよい", () => { const f = st("偽りの聖霊王 オブリビオン", "creature")[1].f; return !f.kw && matchFilter(f, { n: "x", t: "呪文", e: "", c: ["水"] }) && !matchFilter(f, { n: "x", t: "クリーチャー", e: "", c: ["水"] }) && matchFilter(f, { n: "x", t: "クリーチャー", e: "ブロッカー", c: ["光"] }); });
t("名前が異なる：再興・アセビ", () => st("最高にして彩光なる再興", "spell")[0].difName && st("星宿の巫女 アセビ＝アンドロメダ＝クシナダ", "creature")[1].difName);
t("野生への回帰：3枚まで", () => st("野生への回帰", "spell").some((x) => x.k === "top" && x.upTo));
t("バザガベルグ・閃光：クロスギアを1枚ずつ別のクリーチャーに", () => { const s = st("バザガベルグ・閃光・ドラゴン", "creature"); let got = null; gaRun({ op: "gaCrossEach" }, { s0: { z: { battle: [1, 2, 3] }, cards: { 1: { n: "a" }, 2: { n: "b" }, 3: { n: "c" } } }, cur: { moved: [1, 2] }, insert: (y) => ((got = y), []) }); return s.some((x) => x.op === "gaCrossEach") && got.length === 2 && got[1].gear === 2 && /x\.gear != null/.test(src); });

console.log(ng ? `NG ${ng}件` : "ga OK");
process.exit(ng ? 1 : 0);
