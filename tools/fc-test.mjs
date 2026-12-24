// 全カード点検 fc のテスト（node tools/fc-test.mjs）
import { readFileSync } from "node:fs";
import { effectsOf, evoInfo, staticBuffs, parseIf, matchFilter, kzOf, scAbilities, ssAbility } from "../src/effects.js";
import { s3BattleBuffs } from "../src/fx/s3.js";
import { s7Rules } from "../src/fx/s7.js";
import { shieldLeaveWatchers } from "../src/fx/e.js";
import { teamWinP1, manaTapSrcH } from "../src/fx/p1.js";
import { fcText, strigSelfFC, atkSlayFC, looseFC, gearUntapFC, teamSmallFC } from "../src/fx/fc.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const st = (n, k) => { const c = findCard(n); const r = effectsOf(c, k || (/呪文/.test(c.t) ? "spell" : "creature")); return (Array.isArray(r) ? r : (r && r.steps) || []); };
const by = (a, k) => a.filter((x) => x.k === k);
const noMan = (a) => a.length > 0 && !a.some((x) => x.k === "manual" || x.k === "opp");
// 「好きな数のX」：Xの条件
ok(by(st("聖沌大忍者 シキソクゼック", "tapped"), "pick")[0].f.word === "メカ・デル・ステラ", "シキソクゼック：メカ・デル・ステラだけ");
ok(by(st("無法設計図"), "pick")[0].f.word === "エグザイル", "無法設計図：エグザイル・クリーチャーだけ");
ok(by(st("地封院ギャイ"), "pick")[0].f.word === "ドラゴン" && by(st("剛撃古龍テラネスク"), "pick")[0].f.type === "クリーチャー", "ギャイ・テラネスク");
ok(st("運 命").some((x) => x.op === "rhand" && x.w === "ドラゴン"), "運 命：ほかの読み取りを変えない");
// 「X1枚とY1枚」「Xを1体またはYを1枚」
for (const n of ["蒼狼設計図", "超魂設計図", "エンジェル・フェザー", "カーネンの心絵", "光器カタリナ", "海郷楽園 パールパーク", "翔竜提督アークピッチ"]) ok(by(st(n), "pick").length === 2, `${n}：2種類を1枚ずつ`);
for (const n of ["剣参ノ裁キ", "奇石マクーロ", "改速 スパナードW", "終来王鬼 ジャオウガ"]) ok(by(st(n), "pick")[0].f.any && by(st(n), "pick")[0].f.any.length === 2, `${n}：どちらか1枚`);
// 後半の漏れ
ok(by(st("ダブル・リセット・パンチ"), "draw").length === 1 && by(st("血風戦攻リドロ", "destroy"), "draw").length === 1, "手札を捨てた枚数だけ引く");
ok(["コアクアンのおつかい", "エリアス", "アクア・ハルフォート", "時空の忠剣ハチ公"].every((n) => by(st(n), "rest").some((x) => x.to === "grave")), "残りは墓地へ");
ok(by(st("死神の魔龍虫ビャハ", "attack"), "oact").some((x) => x.who === "opp" && x.zone === "hand"), "ビャハ：相手の手札");
ok(by(st("超神星ライラ・ボルストーム", "attack"), "oact").length === 2 && by(st("バロン・ゴーヤマ"), "pick").length === 3 && st("ベイB ポレポレ").some((x) => x.k === "tapself"), "ライラ・ゴーヤマ・ポレポレの後半");
// 進化元の条件
ok(evoInfo(findCard("ボルシャック・モモキングNEX")).alts.every((f) => f.word || f.civ), "モモキングNEX：レクスターズまたは火");
ok(evoInfo(findCard("創世竜 Drache der'Zen")).alts.length === 3, "創世竜：光・水・自然");
// 常在で与える能力
const kw = (n, w, t) => staticBuffs(findCard(n)).some((b) => b.kws.includes(w) && b.f && b.f.s3f && b.f.s3f.test(t));
const cr = (o) => ({ n: "x", t: "クリーチャー", c: ["火"], k: "3", p: "1000", r: [], e: "", ...o });
ok(kw("ゴーオン・ピッピー", "スピードアタッカー", cr({ r: ["アーマード・ドラゴン", "ハンター"] })) && !kw("ゴーオン・ピッピー", "スピードアタッカー", cr({ r: ["アーマード・ドラゴン"] })), "ゴーオン・ピッピー：両方を持つ");
ok(kw("熱湯グレンガル", "スピードアタッカー", cr({ r: ["フレイム・モンスター"] })) && !kw("熱湯グレンガル", "スピードアタッカー", cr({ k: "4", r: ["フレイム・モンスター"] })), "熱湯グレンガル：コスト3以下");
ok(kw("ボルット・紫郎・バルット", "スピードアタッカー", cr({ n: "ボルバルザーク・紫電・ドラゴン" })), "紫郎・バルット");
ok(staticBuffs(findCard("轟炎の竜皇 ボルシャック・カイザー")).length === 1 && s3BattleBuffs(findCard("轟炎の竜皇 ボルシャック・カイザー")).some((b) => b.power === 50000 && b.cond), "ボルシャック・カイザー：シビルカウント3");
ok(s7Rules(findCard("グッド“MSL”バウンサー")).some((r) => r.k === "stay" && r.turn === "me") && s7Rules(findCard("世界樹妖精カルミア・ディダノス")).some((r) => r.k === "sel"), "MSL・カルミア");
const mk = cr({ r: ["メカ・デル・ソル"] }), sk = findCard("聖沌大忍者 シキソクゼック"), fits = (w, c) => matchFilter({ word: w }, c, "battle");
ok(teamWinP1(mk, [{ c: sk }], { fits, shN: 10 }) && !teamWinP1(mk, [{ c: sk }], { fits, shN: 9 }), "シキソクゼック：シールド10以上");
ok(atkSlayFC(findCard("Disカルセ・ドニー"), cr({ k: "5" })) && !atkSlayFC(findCard("Disカルセ・ドニー"), cr({ k: "6" })), "カルセ・ドニー");
// 見はりの能力（KZ−・SC−・SS−・シンカパワー・シールドが離れた時）と装備・チーム
for (const [n, f] of [["バング“BNG”ドンゴ", kzOf], ["奇石 ブルーナ", kzOf], ["音石 フォスフィ", kzOf], ["超越の使い 蒼転", kzOf]]) ok(noMan(f(findCard(n)).steps), `${n}：KZ−を自動で`);
for (const n of ["ケロディス・三郎", "火銃秘宝ザビ・グリーゼ", "飛翔の守護者ディス・アル・マーズ"]) ok(noMan(scAbilities(findCard(n))[0].steps), `${n}：SC−を自動で`);
ok(noMan(ssAbility(findCard("ルナ・ウイング"))) && ["月を象るデスサイズ", "昏き月のシニガミ", "街に届かぬ月のアカリ"].every((n) => noMan(shieldLeaveWatchers(findCard(n))[0].steps)), "ルナ・ウイング・オシオキムーン3枚");
const gs = { z: { battle: ["a", "g", "j"] }, cards: { a: { c: { e: "" }, up: true }, g: { c: findCard("熱血剣 グリージーホーン"), up: true, cross: "a" }, j: { c: findCard("大見得の覚醒者ジャングル・カンクロウ"), up: true } } };
ok(gearUntapFC(gs, "a") && !gearUntapFC(gs, "j") && teamSmallFC(gs, "a") && !teamSmallFC(gs, "j"), "グリージーホーン・ジャングル・カンクロウ");
ok(manaTapSrcH(["f"], { f: { up: true, c: findCard("蛙跳び フロッグ") } }, () => true).length === 1 && fcText("相手は自身のクリーチャー1体または手札1枚を山札の一番下に置く。").includes("FCディアスHR"), "フロッグ・ディアス Z");
// 条件つきS・トリガー
ok(["王龍ショパン", "超次元ギャラクシー・ホール"].every((n) => (strigSelfFC(findCard(n)) || []).some((w) => parseIf(w))) && !strigSelfFC(findCard("ボルシャック・ドラゴン")), "自分にだけ条件つきS・トリガー");
// 手で処理・相手に頼むだけだったもの
for (const n of ["周到な踏襲", "モモンド・コール", "完全決闘"]) ok(noMan(st(n, "spell")), `${n}：自動で処理`);
ok(noMan(st("ボルシャック・セブンス／インビンシブル・サンバースト", "spell")) && noMan(st("キングダム・オウ禍武斗／轟破天九十九語", "spell")), "サンバースト・轟破天九十九語");
// 関係のない文は変えない
for (const t of ["相手のクリーチャーを1体破壊する。", "自分の山札の上から3枚を見る。その中から1枚を手札に加え、残りを好きな順序で山札の下に置く。", "自分の手札から好きな枚数のゴッドを相手に見せる。"]) ok(fcText(t) === t, `そのまま：${t}`);
ok(typeof looseFC === "function", "looseFC");
const src = readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
for (const f of ["raceTgFC(", "strigSelfOkFC(", "looseFC(", "atkSlayFC(", "faceUseFC(", "jankenFC(", "condFcOk(", "manaCivAddFC(", "gearUntapFC(", "teamSmallFC("]) ok(src.includes(f), `SoloPlay が ${f} を呼ぶ`);
console.log(ng ? `fc NG ${ng}` : "fc OK");
process.exit(ng ? 1 : 0);
