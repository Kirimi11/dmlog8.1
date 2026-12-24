// 全カード点検 fa（12-24）のテスト（node tools/fa-test.mjs）
import fs from "node:fs";
import { condOkFa, civMatchFa } from "../src/fx/fa.js";
import { s1Watchers } from "../src/fx/s1.js";
import { altCostE, selfStrigCond } from "../src/fx/e.js";
import { effectsOf, selfShieldWatchers, parseIf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c || c.n !== n) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (n, m) => ((effectsOf(typeof n === "string" ? F(n) : n, m) || {}).steps || []);
const J = (x) => JSON.stringify(x);

// ---- A1-01 ----
{ const s = st("翔竜提督アークピッチ", "creature").filter((x) => x.k === "pick"); ok(s.length === 2 && s[0].f.word === "ドラゴン" && s[1].f.word === "フェニックス" && s[1].may, "アークピッチ：ドラゴン1枚とフェニックス1枚"); }
{ const s = st("蒼狼設計図", "spell").filter((x) => x.k === "pick"); ok(s.length === 2 && s[1].f.notType === "クリーチャー", "蒼狼設計図：クリーチャーではないカードも1枚"); }
ok(civMatchFa([["光", "水"], ["光"], ["水"]]) === 2 && civMatchFa([["光", "水"], ["光"], ["闇", "水"]]) === 3 && civMatchFa([[], ["無色"]]) === 0, "各文明1枚ずつ：重ならない割り当て");
ok(/pcL\(\[\.\.\.fx\.sel, i\]\)/.test(src) && /x\.perCiv \? fx\.sel\.length === lim/.test(src), "メガ・マナロック：選ぶ画面で文明が重ならない");
ok(st("邪竜 ロースト＝フォース", "attack")[0].f.type === undefined, "ロースト＝フォース：エレメント（クリーチャーに限らない）");
{ const s = st("ガルド・ライフ", "spell"); ok(s[0].k === "modes" && s[0].options[1].steps[0].k === "oact" && s[1].k === "top", "ガルド・ライフ：相手のクリーチャーも選べる"); }
ok(st("次元戴冠プリンプリン", "creature")[1].f.anyF.length === 3, "プリンプリン：クリーチャー・デュエリスト・《ホール》のどれか");
ok(s1Watchers(F("土神 クサビラガミ")).some((d) => d.ev === "untap" && d.atStart), "クサビラガミ：自分のターンのはじめにアンタップした時");
ok(["～飛び立て！提督よ～", "アクア・スティール", "破城の槌"].every((n) => s1Watchers(F(n)).some((d) => d.ev === "untap") && st(n, "creature").length), "出た時またはアンタップした時");
ok(s1Watchers(F("魔誕妖クズトレイン")).some((d) => d.ev === "gleave" && d.once), "クズトレイン：各ターンはじめて墓地からカードが離れた時");
{ const s = st("超暴淵 ボウダン＝ロウ", "attack"); ok(s.length === 3 && s[0].c.atkTgt === "player" && s[1].ig === s[0].g && s[2].ig === s[0].g, "ボウダン＝ロウ：相手プレイヤーを攻撃する時だけ（後半も）"); }
{ const s = st("五輪の従者 呼勇気／「名誉ある勝利を！」", "spell"); ok(s.length === 4 && s[0].c.neg && s[1].f.pmax === 3000 && s[3].f.pmax === 5000, "「名誉ある勝利を！」：かわりに"); }
{ const m = st("弐闘路と轟点火の決断", "spell")[0]; ok(m.alt && m.alt.n === 3 && !m.alt.rep, "弐闘路：D・D・Dならすべてを1回ずつ"); ok(st("グランメゾン・ドゥ・メイ様の日常", "spell")[0].alt.n === 2, "メイ様の日常：両方を選んでもよい"); }
{ const c = parseIf("自分のエレメントにすべての文明が揃って"); const env = (cv) => ({ s0: { z: { battle: ["a"] }, cards: { a: { up: true, c: { c: cv } } } }, civsOf: (x) => x.c }); ok(c.fa === "allCiv" && condOkFa(c, env(["光", "水", "闇", "火", "自然"])) && !condOkFa(c, env(["光"])), "5文明の決断：すべての文明が揃っていれば"); }
{ const c = parseIf(selfStrigCond(F("百威と族絆の決断"))); ok(c.fa === "oppOverMana" && condOkFa(c, { os: { mana: [1, 2], battle: [{ n: "x" }] }, oppCard: () => ({ k: "3" }), costOf: (x) => +x.k }), "百威と族絆：シールドのS・トリガーの条件"); }
{ const s = st("鬼人形ブソウ＆ボーグ／ヒーハー・ブースト", "spell")[0]; ok(s.k === "oact" && s.dynPow.per.opp === "hz" && s.dynPow.n === -1000, "ヒーハー・ブースト：相手の超次元ゾーンの枚数"); }
{ const s = st("ボルシャック・セブンス／インビンシブル・サンバースト", "spell")[2]; ok(s.k === "oact" && s.who === "all" && s.f.dyn.cnt.a11 === "movedPow" && s.f.dyn.add === -1, "インビンシブル・サンバースト：パワーが小さい相手をすべて破壊"); }
{ const s = st("地封院ギャイ", "creature"); ok(s[1].f.word === "ドラゴン" && s[2].tap, "ギャイ：ドラゴン・クリーチャーだけ・残りはタップして"); }
ok(st("シダン教皇 バラモン／「我が言葉のみを信じるのだ！」", "spell")[1].down, "バラモンの呪文側：裏向きのまま");
ok(st("「戦鬼」の頂天 ベートーベン", "creature")[2].down, "ベートーベン：残りを裏向きに");
ok(st("火神 アポフィス", "start").some((x) => x.k === "eot" && x.to === "grave"), "アポフィス：ターンの終わりに破壊");
ok(st("完全熱血革命", "spell").some((x) => x.op === "luT"), "完全熱血革命：攻撃誘導");
ok(altCostE(F("鬼火と魍魎の決断")).kind === "shpay", "鬼火と魍魎：シールドを墓地に置いて唱える");
ok(st("ミノガミ＆オウ禍武斗／T.2.D.", "creature").some((x) => x.op === "omanacast") && st("ミノガミ＆オウ禍武斗／T.2.D.", "spell").filter((x) => x.k === "pick").length === 2, "ミノガミ：相手のマナゾーンの呪文・T.2.D.は1枚につき");
ok(st("天罪堕将 アルカクラウン", "creature")[1].difCiv && st("天罪堕将 アルカクラウン", "creature")[1].n === 5, "アルカクラウン：各文明1体ずつ");
ok(selfShieldWatchers(F("輝晶 エヴァ-3")).length === 1 && st("輝晶 エヴァ-3", "creature").length === 1, "エヴァ-3：表向きでシールドゾーンに置かれた時も");
ok(st("光器アメリア", "creature")[1].steps.length === 2, "アメリア：後で加えるシールドのS・トリガーは使えない");
ok(/mDDD/.test(src), "心転地と透幻郷：マナゾーンからのD・D・D");

console.log(ng ? `NG ${ng}件` : "OK fa-test");
if (ng) process.exit(1);
