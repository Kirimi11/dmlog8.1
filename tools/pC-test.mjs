// 中途半端の点検 C（常在の能力・リンク・クロスギア・マナ武装）のテスト（node tools/pC-test.mjs）
import * as P from "../src/fx/p1.js";
import { findCard } from "./cpu-cards.mjs";
import { leaveWatchers } from "../src/effects.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
{ const dp = C("ダイナマイト・ピーク"), x = { n: "x", t: "クリーチャー", e: "" };
  ok(P.teamStaticP1(dp, x, { srcTapped: true, manaN: 7 }).kws.join() === "パワーアタッカー+3000,W・ブレイカー", "ダイナマイト・ピーク：タップ中・マナ7枚で与える");
  ok(!P.teamStaticP1(dp, x, { srcTapped: true, manaN: 6 }).kws.length && !P.teamStaticP1(dp, x, { srcTapped: false, manaN: 7 }).kws.length, "ダイナマイト・ピーク：マナ6枚・アンタップでは与えない");
  const hb = C("緑神龍ハルクーンベルガ");
  ok(P.teamStaticP1(hb, x, { srcTapped: true }).kws.includes("パワーアタッカー+4000") && !P.teamStaticP1(hb, hb, { srcTapped: true, self: true }).kws.length, "ハルクーンベルガ：他のクリーチャーだけ");
  const aj = C("あじさいさい");
  ok(P.teamStaticP1(aj, aj, { self: true, under: 1 }).kws.join() === "パワーアタッカー+7000,T・ブレイカー" && !P.teamStaticP1(aj, aj, { self: true, under: 0 }).kws.length, "あじさいさい：NEO進化の時だけ");
}
ok(P.nobleCapP1([{ c: C("ノーブル・エンフォーサー"), crossed: false }]) === 2000 && P.nobleCapP1([{ c: C("ノーブル・エンフォーサー"), crossed: true }]) == null, "ノーブル・エンフォーサー：クロスされていない時だけ");
{ const w = leaveWatchers(C("夢幻大帝ネロ・ソムニス")); ok(w.length === 1 && w[0].mArm && w[0].mArm.civ === "闇" && w[0].mArm.n === 5 && w[0].other && w[0].destroy && w[0].steps.some((y) => y.k === "draw"), "ネロ・ソムニス：マナ武装5の、他の闇のクリーチャーが破壊された時に引く"); }
{ const ms = C("熱血龍 マスター・セブン"); const a = P.mArmSelfP1(ms, (cv) => (cv === "火" ? 7 : 0)), b = P.mArmSelfP1(ms, () => 6);
  ok(a && a.on && a.kws.includes("ガードマン") && a.kws.includes("パワーアタッカー+777") && a.battle === 70000 && a.noAtk && /ブロッカー/.test(a.atk) && b && !b.on, "マスター・セブン：マナ武装7で全部、6枚では何もしない"); }
console.log(ng ? `pC NG ${ng}` : "pC OK");
process.exit(ng ? 1 : 0);
