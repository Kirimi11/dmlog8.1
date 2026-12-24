// 全カード点検 gb（12-24：B2 の束・2回目）のテスト（node tools/gb-test.mjs）
import fs from "node:fs";
import * as G from "../src/fx/gb.js";
import { parseFilter, parseBody, reducersOf, cleanText, evoInfo, evoMatch, altAbilities, staticBuffs, effectsOf, attackAbilities, playerRestrictions, restrictRules } from "../src/effects.js";
import { strigGiveP1, teamAtkBanP1 } from "../src/fx/p1.js";
import { s3OppBuffs, s3Filter } from "../src/fx/s3.js";
import { s7CondAll, s7Repl, s7Rules } from "../src/fx/s7.js";
import { s4Repl, s4CostText } from "../src/fx/s4.js";
import { evoEnough, evoCanAdd, evoCanMeet } from "../src/fx/evozone.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };
const isCr = (c) => /クリーチャー/.test((c && c.t) || "");
const mk = (zs, o = {}) => { const cards = {}, z = { battle: [], mana: [], grave: [], hand: [], shield: [], hyper: [], deck: [] }; let i = 0; for (const k in zs) zs[k].forEach((n) => { const c = typeof n === "string" ? F(n) : n; cards[++i] = { n: c.n, c, up: true }; z[k].push(i); }); return { cards, z, turn: 3, ...o }; };
// B2-01
{
  ok(parseFilter("ドラゴンまたは自分のコスト7以上のクリーチャー").anyF.length === 2, "オニコブシ・ヤバスギル・スキル");
  const s = mk({ battle: ["一撃奪取 アクロアイト"], hand: ["ホーリー・スパーク"] });
  const r = reducersOf(F("一撃奪取 アクロアイト"))[0];
  ok(!G.onceUsedGB(r, "b1_0", s, 2, isCr) && G.onceUsedGB(r, "b1_0", { ...s, redOnce: { b1_0: 3 } }, 2, isCr), "各ターン1度の軽減");
  ok(G.onceUsedGB(r, "b1_0", { ...s, useLog: { t: 3, ids: [1] } }, 2, isCr), "1体目がもう出た");
  const para = s3OppBuffs(F("凄惨なる牙 パラノーマル"))[0], blade = s3OppBuffs(F("イモータル・ブレード"))[0], wany = s3OppBuffs(F("邪嵐 ワニュウ＝インワン"))[0];
  ok(G.oppBuffOnGB(para, {}, true, null, s7CondAll) && !G.oppBuffOnGB(para, {}, false, null, s7CondAll), "パラノーマル：相手の表向きのシールドから");
  ok(G.oppBuffOnGB(blade, {}, false, null, s7CondAll) && !G.oppBuffOnGB(blade, { xc: 1 }, false, null, s7CondAll), "イモータル・ブレード：クロスされていない時");
  const dk = { c: { t: "クリーチャー", c: ["闇"], r: [] } };
  ok(G.oppBuffOnGB(wany, {}, false, { battle: [dk, dk, dk] }, s7CondAll) === true && G.oppBuffOnGB(wany, {}, false, { battle: [dk] }, s7CondAll) === false, "ワニュウ＝インワン：シビルカウント3");
  ok(G.brkLessGB([F("終納 カボード＝ロウ")]) === 1, "カボード＝ロウ：1つ少なくブレイク");
  const b = mk({ battle: ["流星魚α", "蒼神龍ステルス・ビアス", "イリュージョン・フィッシュ", "ボルシャック・ドラゴン", "密林の総督ハックル・キリンソーヤ"], shield: ["ホーリー・スパーク"] });
  ok(G.lblNoBlkGB(b, 1) === "all" && G.lblNoBlkGB(b, 2) === null && G.lblNoBlkGB(b, 3) === null && G.lblNoBlkGB(b, 4) === null, "SV・SF・TR：条件の前");
  b.cards[2].sf = 6; b.brk = [4];
  ok(G.lblNoBlkGB(b, 2) === "all" && G.lblNoBlkGB(b, 3) === "all", "SF・TR：条件を満たす");
  b.cards[5].sf = 6;
  ok(G.lblNoBlkGB(b, 4) === "small", "ハックル・キリンソーヤ");
  const cx = (n) => ({ fits: (w) => { const f = parseFilter(w); return n(w, f); } });
  const sosh = cleanText(F("～そして覚醒へ…～").e).split("\n").find((l) => /S・トリガー/.test(l)).trim(), ws = [];
  strigGiveP1(sosh, cx((w) => { ws.push(w); return false; }));
  ok(ws.join() === "コスト9以下の呪文,コスト9以下のナイト・カード", "そして覚醒へ");
  ok(G.atkPayGB(F("憤怒の猛将ダイダロス")) && G.atkPayGB(F("金剛の超人")) && parseBody(G.atkPayGB(F("三身の歩み 復器／フッキード・リカバリー")))[0].to === "tap", "攻撃するたびに払う");
  ok(G.atkPayOkGB("攻撃のたびに手札を1枚捨て", true, mk({ hand: [] }), 1, isCr) === true && G.atkPayOkGB("攻撃のたびに手札を1枚捨て", true, s, 1, isCr) === false, "払えなければ攻撃できない");
  ok(/onceUsedGB\(r, /.test(src) && /oppBuffOnGB\(b, ob/.test(src) && /atkPayGB\(c\.c\)/.test(src) && /brkLessGB\(/.test(src), "SoloPlay に組みこみ");
}
// B2-02（同じ見つけ方の、ほかの束の分も）
{
  ok(reducersOf(F("DB“ファンク”C-軍"))[0].f.word === "ビートジョッキー" && reducersOf(F("ケットウ・チューリップ"))[0].f.civ[0] === "自然" && reducersOf(F("超煌ノ裁キ ダイヤモン将"))[0].f.word === "裁きの紋章", "軽減の対象");
  ok(evoInfo(F("マキシマムザ亮君(暴天覚醒MAXIMUM神羅曼象)")).alts[0].notNameHas === "・" && parseFilter("スーパーレアのクリーチャー").rar === "SR", "亮君・スパイク・スピーゲル");
  ok(altAbilities(F("不筋男"))[0].civs.join() === "闇" && staticBuffs(F("王子")).some((b) => b.per === "under"), "不筋男・王子");
  ok(G.oppRedRowsGB([F("フィーバー・ナッツ")], "creature").length === 1, "フィーバー・ナッツ");
  ok(["とまとん", "ナッコー・チュリス", "緑知銀 サムニダ", "貝獣 リガイト", "骨滴医 ホルモン", "時空男"].every((n) => effectsOf(F(n), "destroy").steps.some((x) => x.k === "tuck") && !s4Repl(F(n)).length), "破壊される時に下へ");
  ok(!s4Repl(F("守護聖天タース・ケルケルヨ")).length && s7Repl(F("守護聖天タース・ケルケルヨ"))[0].dest.to === "under", "タース・ケルケルヨ");
  ok(s4Repl(F("悠久を統べる者 フォーエバー・プリンセス"))[0].dest.graveToo, "フォーエバー・プリンセス");
  ok(["Dの禁断 ドキンダムエリア", "ザーク卍ウィンガー", "オンセン・無敵タイム", "ワイルド・シールド・クライマックス", "獅子頂龍 ライオネル"].every((n) => { const e = s4Repl(F(n)).find((x) => x.cost); return e && parseBody(s4CostText(e.cost)).every((y) => y.k !== "manual"); }), "かわりに払うもの");
  // 盤面
  const s = mk({ battle: ["ザーク卍ウィンガー", "無修羅デジルムカデ", "無修羅デジルムカデ"], deck: ["ホーリー・スパーク"], grave: ["奇石 コントロ", "アクア・ハルカス"] });
  s.cards[2].aura = s.cards[3].aura = 1;
  const place = (q, id, to, o = {}) => { for (const z in q.z) q.z[z] = q.z[z].filter((x) => x !== id); o.bottom ? q.z[to].push(id) : q.z[to].unshift(id); };
  const api = { change: (t, f) => f(s), place, stackOnShield: (q, u, t) => { for (const z in q.z) q.z[z] = q.z[z].filter((x) => x !== u); q.cards[t].under = [...(q.cards[t].under || []), u]; } };
  ok(G.fxgbCan({ op: "gbAura", src: 1, n: 2 }, s), "オーラ2枚");
  G.fxgbRun({ op: "gbAura", src: 1, n: 2 }, api); ok(s.z.deck.length === 3 && s.z.battle.length === 1, "ザーク卍ウィンガー");
  G.fxgbRun({ op: "gbSeal", src: 9, vid: 1 }, api); ok(s.z.deck.length === 3, "場にないカードの封印はしない");
  s.cards[9] = { n: "x", c: {} }; G.fxgbRun({ op: "gbSeal", src: 9, vid: 1 }, api); ok(s.cards[1].seal.length === 1 && s.z.deck.length === 2, "ドキンダムエリア");
  s.cards[5].wasU = [6]; G.fxgbRun({ op: "gbContro", src: 5 }, api); ok(s.z.shield.join() === "5" && s.cards[5].under.join() === "6", "コントロ");
}
// B2-03（同じ見つけ方の、ほかの束の分も）
{
  const U = (n, cx) => G.untapLineGB(F(n).e, cx);
  ok(!U("勝利のガイアール・カイザー") && !U("偽りの名 バザガジー・ラゴン") && !U("育ち盛りのホーンα") && !U("武闘将軍 カツキング"), "アンタップしているクリーチャーへの攻撃：いつでもではない");
  ok(U("スパルタ・ルピア") && U("轟音 ザ・ジェットV"), "アンタップしているクリーチャーを攻撃できる");
  ok(!U("プロペ・ポルカ", { cond: () => false }) && U("プロペ・ポルカ", { cond: () => true }) && U("肉弾兵ウルティモ", { tr: true }) && !U("肉弾兵ウルティモ") && U("炎舞闘士サピエント・アークGR", { ws: true }) && !U("炎舞闘士サピエント・アーク"), "条件つき");
  ok(G.condNoBlkGB(F("キューティー・ハート"), () => true) && G.condNoBlkGB(F("奇天烈X グランドダイス"), (t) => /10枚/.test(t)) && !G.condNoBlkGB(F("キューティー・ハート"), () => false), "条件つきのブロックされない");
  const wat = F("アクア・ハルカス"), gd = { n: "x", t: "クリーチャー", c: ["闇"], r: ["グランド・デビル"], p: "1000", k: "3", e: "" };
  ok(G.teamNoBlkGB(F("レジェンダリー・バイロン"), wat, false, true) && !G.teamNoBlkGB(F("レジェンダリー・バイロン"), wat, false, false) && G.teamNoBlkGB(F("キング・ノーチラス"), wat, false, false) && G.teamNoBlkGB(F("デモメイト・エリダヌス"), gd, false, true), "まわりに与えるブロックされない");
  ok(G.untouchGB(F("S級宇宙 νアダムスキー／スペース・ウィズイン"), wat, true) || G.untouchGB(F("S級宇宙 νアダムスキー／スペース・ウィズイン"), F("S級宇宙 νアダムスキー／スペース・ウィズイン"), true), "νアダムスキー");
}
{
  const e = s4Repl(F("身代わり人形トレント"))[0];
  ok(!e.dest && parseBody(s4CostText(e.cost))[0].k === "self" && !s7Repl(F("身代わり人形トレント")).length && s4Repl(F("ゲイルマッチ・ビートル"))[0].cost && s4Repl(F("優雪妖精バケット・バケコ"))[0].cost, "身代わり：書いてあるカードが動く");
  ok(s4Repl(F("散華の用心棒"))[0].dest.to === "mana", "自分自身の行き先はそのまま");
  const r = reducersOf(F("ノワー・ルピア"))[0];
  ok(G.redExtraGB(r, 7, 2).red === 2 && G.redExtraGB(r, 5, 1).red === 1 && G.redExtraGB(r, 6, 5).red === 1 && G.redExtraGB({ n: 3, text: "x" }, 5, 1).red === 3, "ノワー・ルピア");
  ok(G.auraRedGB(F("接続 CS-20")) && staticBuffs(F("“E-闘”ララッタ"))[0].kws.includes("パワーアタッカー+5000"), "CS-20・E-闘");
}
// B2-04・05
ok(JSON.stringify(s7Repl(F("大神砕オーガ"))[1].f.soul) === '["K","W"]', "オーガ：KかW");
ok(s4Repl(F("獅子舞妖精ミエゾウ")).every((r) => r.f.soul) && s7Rules(F("蒼月の守護者グーゼ・ノース")).some((r) => r.k === "stay" && r.x.f.soul), "ソウルを見る");
ok(attackAbilities(F("トンギヌスの槍"))[0].f.words.join().includes("エグザイル"), "トンギヌス：エグザイル");
{ const x = teamAtkBanP1(F("ボルシャック・ドラゴン"), [F("スベンガリィ・クロウラー")]); ok(x && x.creature && !x.player && !restrictRules(playerRestrictions(F("スベンガリィ・クロウラー"))[0].text).length, "クロウラー：クリーチャーだけ攻撃できない"); }
// B2-06
{ const i = evoInfo(F("闘流星ナイトスクリーマー")), k = (n) => ({ z: "battle", c: F(n) }), f = k("凶戦士ブレイズ・クロー"), y = k("ブラッディ・イヤリング");
  ok(i.n === 2 && evoEnough(i, 2, [f, y]) && !evoEnough(i, 2, [f, f]) && !evoEnough(i, 1, [f]) && !evoCanAdd(i, [y], y) && evoCanAdd(i, [y], f) && evoCanMeet(i, [y, y, f]) && !evoCanMeet(i, [y, y]), "進化V：1体ずつ"); }
ok(evoMatch(evoInfo(F("無限の聖霊王アルカイザム")), F("閃光の守護者ホーリー")), "アルカイザム：ブロッカー");
{ const r = { kws: new Set() }; G.addKwsGB(r, ["パワーアタッカー+1000"], 3, true); G.addKwsGB(r, ["パワーアタッカー+3000", "スレイヤー"]); G.addKwsGB(r, ["W・ブレイカー"], 0, true); ok(r.paGB === 6000 && r.kws.has("スレイヤー") && !r.kws.has("W・ブレイカー"), "パワーアタッカーの足し算"); }
// B2-07・08
{ const o = F("サイバトロン司令官 オプティマスプライム"); ok(staticBuffs(o).every((b) => !b.power), "オプティマス：バトル中だけ+8000"); }
{ const q = s3Filter("自然の、ドラグナーまたはコマンド・ドラゴン"); ok(!q.test(F("青銅の鎧")), "サエポヨ：自然のドラグナーかコマンド・ドラゴンだけ"); }
{ const s = F("烈風の求道者サンゾン"), b = F("閃光の守護者ホーリー"), x = (k) => [{ c: s }, ...Array.from({ length: k }, () => ({ c: b }))]; ok(G.plIgGB(x(3), b) && !G.plIgGB(x(2), b), "サンゾン"); }
ok(attackAbilities(F("S級不死 デッドエンドゾーン／デッド・スクリーム"))[0].zones.includes("grave") && attackAbilities(F("S級宇宙 νアダムスキー／スペース・ウィズイン"))[0].zones.includes("battle"), "S級侵略の場所");
ok(effectsOf({ n: "x", t: "クリーチャー", e: "連鎖" }, "creature").steps.length === 3, "連鎖を与える");
//ADD
console.log(ng ? `NG ${ng}件` : "OK gb-test");
process.exit(ng ? 1 : 0);
