// 全カード点検 fb（12-24：B1・B2 の束）のテスト（node tools/fb-test.mjs）
import fs from "node:fs";
import { condPreFB, condOkFB, condEvalFB, selfRedFB, teamRedFB, teamHitFB, costRowsFB, untapLogFB, s7CondFB, cardTypeN, vividRedFB } from "../src/fx/fb.js";
import { effectsOf, parseIf, staticBuffs, evoPowers, kzOf, scAbilities, ssAbility, attackAbilities } from "../src/effects.js";
import { s7CondAll, s7Rules } from "../src/fx/s7.js";
import { s3BattleBuffs } from "../src/fx/s3.js";
import { shieldLeaveWatchers } from "../src/fx/e.js";
import { sealGoneA18 } from "../src/fx/a18.js";
import { s4PreBreak, s4Repl } from "../src/fx/s4.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (c, m) => ((effectsOf(c, m) || {}).steps || []);
// 小さい盤面
const mk = (zs, o = {}) => { const cards = {}, z = { battle: [], mana: [], grave: [], hand: [], shield: [], hyper: [], deck: [] }; let i = 0; for (const k in zs) zs[k].forEach((n) => { const c = typeof n === "string" ? F(n) : n; cards[++i] = { n: c.n, c, up: true }; z[k].push(i); }); return { cards, z, turn: 3, ...o }; };
const V = (s0, o = {}) => { const v = { s0, src: null, vs: false, os: null, opp: F, civs: (s, id) => s.cards[id].c.c || [], isCr: (c) => /クリーチャー/.test(c.t || ""), linked: () => false, linkN: () => 1, evo: (x) => /進化/.test(x.c.t || ""), pow: (id) => parseInt(s0.cards[id].c.p, 10) || 0, costOf: (c) => parseInt(c.k, 10) || 0, useIds: [], turnKey: "3:me", ...o }; v.sub = o.sub || ((t) => { const r = condEvalFB(t, v); if (r !== undefined) return r; const c = parseIf(t.replace(/(?:あれば|なければ|なら)$/, "")); return c && c.fb ? condOkFB(c.fb, v) : null; }); return v; };
// 条件
{
  ok((condPreFB("自分のマナゾーンに火文明が") || {}).fb.civs.join() === "火", "火文明があれば");
  ok(condPreFB("自分のマナゾーンに光、水、自然の各文明が").fb.civs.length === 3, "各文明");
  ok(condPreFB("自分のマナゾーンに闇と火文明があれば").fb.civs.join() === "闇,火", "闇と火文明");
  ok(!condPreFB("自分のマナゾーンに闇のカードが5枚以上") && !condPreFB("バトルゾーンに自分のドラゴンが"), "ほかの条件は読まない");
  const s = mk({ mana: ["フェアリー・ライフ"] });
  ok(condOkFB({ k: "manaCivs", civs: ["自然"] }, V(s)) && !condOkFB({ k: "manaCivs", civs: ["火"] }, V(s)), "マナの文明");
  const h = parseIf("自分の超次元ゾーンに呪文が");
  ok(h.zone === "hyper" && h.w === "呪文" && parseIf("自分の超次元ゾーンにカードが30枚以上").n === 30, "超次元ゾーン");
  ok(parseIf("自分の墓地に5枚以上カードが").n === 5, "5枚以上カード");
  const p = parseIf("自分のクリーチャーが4体以上あり、自分の《弾丸超邪 クロスファイア》が");
  ok(p.fbPre && p.fbPre[0].n === 4 && p.w === "《弾丸超邪 クロスファイア》", "弾丸超邪：2つの条件");
  ok(parseIf("カードがこれの下に").underN === 1 && parseIf("このカードの下にカードが").underN === 1, "下にカードがあれば（シンナグニル・バジュラ）");
  ok(st(F("“轟轟轟”ブランド"), "creature")[0].c.fb.k === "manaCivs", "轟轟轟ブランド");
  const s2 = mk({ battle: ["ボルシャック・ドラゴン"] });
  ok(condEvalFB("そのパワーが0より大きければ", V(s2, { src: 1 })) === true && condEvalFB("バトルゾーンに自分のクリーチャーが他に1体もなければ", V(s2, { src: 1 })) === true, "ヨミノ晴明・デストロキール");
  ok(condEvalFB("バトルゾーンにドラゴンがあれば", V(s2)) === true && condEvalFB("バトルゾーンにサイバーロードがあれば", V(s2)) === null && condEvalFB("バトルゾーンにサイバーロードがあれば", V(s2, { vs: true, os: { battle: [] } })) === false, "バトルゾーンに〜があれば（両方の場）");
  ok(condEvalFB("自分のドラゴンがあれば", V(s2)) === undefined, "自分の〜は本体が読む");
  ok(s7CondAll("自分のシールドゾーンに表向きのカードが3枚以上あれば", { upSh: 3 }) === true && s7CondAll("自分のシールドゾーンに表向きのカードがあれば", { upSh: 0 }) === false, "サッヴァーク：離れない・破壊されない");
  ok(s7CondFB("自分のマナゾーンに裏向きのカードが4枚以上あれば", { downM: 4 }) === true, "スカラベオ");
}
// 軽減
{
  const r = (n) => selfRedFB(F(n))[0] || {};
  ok(r("芸魔桂馬 バセヌテレジ").per === "disc" && r("アクア・ツヴァイソード").red === 2 && r("ルナ・ゲリラライブ").red === 3 && r("仙界の麒麟児 ミロク").min === 5 && r("超神類 イズモ").min === 2 && r("ボール“BOMB”ボマー").opt, "カード自身の軽減");
  ok(!selfRedFB(F("フェアリー・ライフ")).length, "軽減のないカード");
  const s = mk({ hand: ["仙界の麒麟児 ミロク"], mana: ["フェアリー・ライフ", "ボルシャック・ドラゴン"] });
  const rows = costRowsFB({ id: 1, card: s.cards[1].c, mode: "creature", s0: s, v: V(s), base: 30, mine: [], myTurn: true, turnN: 3 });
  ok(rows[0].red === 14 && cardTypeN([F("ボルシャック・ドラゴン")]) === 1, "ミロク：カードタイプ2つで14少なく");
  const g = teamRedFB(F("覇音獣 五朗丸"))[0];
  ok(g.once && g.red === 1 && teamHitFB(g, F("ボルシャック・ドラゴン"), "creature") && !teamHitFB(g, F("フェアリー・ライフ"), "spell"), "五朗丸");
  ok(teamRedFB(F("時空の絆マスター・ルピア"))[0].red === 2 && teamRedFB(F("偽りの名 リベルラ"))[0].anyColorless && teamRedFB(F("剛勇妖精ピーチ・プリンセス"))[0].nthN === 2 && teamRedFB(F("ガチャンコ ガチマリン"))[0].red === 2, "バトルゾーンのカードの軽減");
  const u = untapLogFB({ cards: { 1: { tap: true, c: F("ボルシャック・ドラゴン") } }, z: { battle: [1] } }, { cards: { 1: { tap: false, c: F("ボルシャック・ドラゴン") } }, z: { battle: [1] } }, "3:me", () => true);
  ok(u.ids.length === 1, "アンタップの記録");
  ok(/out\.push\(\.\.\.costRowsFB\(/.test(src) && /n\.utT = untapLogFB\(prev, n/.test(src), "SoloPlay で使う");
}
// 常在・置換
{
  const b = staticBuffs(F("楽識の夜 フミビロム"));
  ok(b.length === 2 && b[0].kws.includes("パワード・ブレイカー") && b[1].per, "フミビロム：手札1枚につき+1000とパワード・ブレイカー");
  ok(/シールド化してもよい/.test(s4PreBreak(F("アルジェン・ゴルギーニ"))), "アルジェン：見た後にマナかシールド化");
  ok(s4Repl(F("真実の精霊ヴァルペキュラ"))[0].once && s4Repl(F("霊魂と怨念のドライバー"))[0].once, "この能力は各ターン1度しか使えない");
  ok(/邪帝斧 デッドアックス/.test(src) && /オウ禍武斗/.test(src) && /月を継ぐもの/.test(src) && /atkdT: s\.turn/.test(src), "2倍・選ばれない・灼");
}
// B1-02：シンカパワー・KZ・SC・ほか
{
  const ev = (n) => evoPowers(F(n))[0] || { steps: [] };
  ok(ev("未来王龍 モモキングJO").steps.length === 1 && ev("未来王龍 モモキングJO").steps[0].k === "afteratk" && ev("未来王龍 モモキングJO").steps[0].steps.length === 3, "モモキングJO：攻撃の終わりに（すぐアンタップしない）");
  ok(/バトルに勝った時/.test(ev("王来英雄 モモキングRX").steps[0].kws[0]) && ev("紫電の炎霊").steps[0].tOnly && /各ターン1度/.test(ev("ドラヴィ圧鬼の巻").steps[0].kws[0]) && ev("ジョバートの心絵").steps.length === 2 && /^バトル中/.test(ev("U・S・A・BOX").steps[0].text), "RX・炎霊・ドラヴィ・ジョバート・BOX");
  ok(ev("魂の絆 すて～る＆タイザイ").steps[0].options[1].steps[0].k === "modes" && ev("魂の絆 シェイク＆“S-駆”").steps[0].options.every((o) => !o.steps.some((y) => y.k === "opp")), "魂の絆の選択肢");
  const bad = (l) => JSON.stringify(l).match(/"k":"(?:manual|opp)"/);
  for (const n of ["バング“BNG”ドンゴ", "ラッシュ“ATK”ワイルド", "偉大なる魔術師 コギリーザ", "奇石 ブルーナ", "コッツナ", "ぶろっこりー", "超越の使い 蒼転", "遺跡採掘員 ゼーハー", "音石 フォスフィ"]) ok(kzOf(F(n)) && !bad(kzOf(F(n)).steps), `KZ：${n}`);
  for (const n of ["ケロディス・三郎", "スペル・セブ・パーロック", "悟りの精霊ガガ・シャウラ", "極みの香！イタダキマツタケ", "火銃秘宝ザビ・グリーゼ", "鎧亜寄生パラス・マジシャン", "飛翔の守護者ディス・アル・マーズ"]) ok(scAbilities(F(n)).length && !bad(scAbilities(F(n))) && !/覚えておく/.test(JSON.stringify(scAbilities(F(n)))), `SC：${n}`);
  ok(!bad(ssAbility(F("ルナ・ウイング"))) && !bad(shieldLeaveWatchers(F("月を象るデスサイズ"))), "ルナ・ウイング・デスサイズ");
  ok(s7Rules(F("ニンジャ・パンプキン／グローリー・マッスル"))[0].k === "noblk" && s7CondAll("ウェーブストライカーが他に2体以上あれば", { battle: [{ c: { e: "ウェーブストライカー" } }, { c: { e: "ウェーブストライカー" } }], oppBattle: [] }) === true, "WS：ブロックされない");
  ok(s7Rules(F("蒼き熱剣 デカベッタ"))[0].k === "sel" && s3BattleBuffs(F("“DLB” メガヒット"))[0].foe && !staticBuffs(F("“DLB” メガヒット")).length && staticBuffs(F("審絆の勇み 陽彩"))[0].kws.includes("ブロッカー"), "デカベッタ・メガヒット・陽彩");
  ok(staticBuffs(F("そのウサギ、クセ者につき")).length === 2 && staticBuffs(F("そのウサギ、クセ者につき"))[1].per.s3.civN && !staticBuffs(F("赤翼の精霊エルラ・ルージュ"))[0].f.loose, "そのウサギ・エルラ・ルージュ");
  ok(attackAbilities(F("蒼き覚醒 ドギラゴンX")).find((a) => a.k === "change").f.notPsy && teamRedFB(F("芸達者 ネタナラク")).length === 2 && selfRedFB(F("切札勝舞＆ボルメテウス -決闘の物語-")).length === 2, "ドギラゴンX・ネタナラク・切札勝舞");
  ok(sealGoneA18(F("Black Lotus")).length === 1 && st(F("Black Lotus"), "start")[0].k === "fxd8" && vividRedFB([F("結晶龍 プロタゴニスト")]) === 2, "Black Lotus・プロタゴニスト");
}
// B1-03：種族の追加・クロスギアのコスト・ほか
{
  const X = await import("../src/fx/fb.js"), { matchFilter } = await import("../src/effects.js");
  const env = { isCr: (c) => /クリーチャー/.test(c.t || ""), ig: () => false, sfOn: () => false, cond: (t, id, s) => V(s, { src: id }).sub(t) };
  const s1 = mk({ battle: ["竜装 ムシャ・レジェンド", "音速 ニトロエアー", "無双龍聖ジオ・マスターチャ"] }, { tmp: [{ id: 3, text: "このターン、このクリーチャーのパワーを+2000し、種族にソニック・コマンドを追加する" }] });
  s1.cards[1].cross = 2;
  X.raceApplyFB(s1, env);
  ok(s1.cards[2].c.r.includes("サムライ") && matchFilter({ name: "ボルメテウス・武者・ドラゴン" }, s1.cards[2].c, "battle") && s1.cards[3].c.r.includes("ソニック・コマンド") && s1.cards[3].c.r.includes("アポロニア・ドラゴン"), "種族・名前の追加");
  const g = (n) => ({ id: 9, c: F(n) }), t = (n) => ({ id: 5, c: F(n) });
  const cc = (a, b, team = [], l) => X.crossCostFB(g(a), t(b), team, l);
  ok(cc("竜牙 リュウジン・ドスファング", "ボルシャック・大和・ドラゴン").free && !cc("竜牙 リュウジン・ドスファング", "音速 ニトロエアー").free, "ドスファング：サムライにはコストなし");
  ok(cc("風刃 カミカゼ・スピリット", "ボルシャック・大和・ドラゴン").cost === Math.max(1, +F("風刃 カミカゼ・スピリット").k - 2) && cc("クイック・ディフェンス", "ボルベルグ・クロス・ドラゴン").free && cc("次元の超銀河弓 ANOTHER", "音速 ニトロエアー").cost === 1, "クロスのコスト");
  ok(cc("クイック・ディフェンス", "音速 ニトロエアー", [{ id: 7, c: F("西風の狩人シャリオン") }]).cost === Math.max(1, +F("クイック・ディフェンス").k - 1), "シャリオン");
  ok(X.payPickFB([{ id: 1, civs: ["光", "水"] }, { id: 2, civs: ["光"] }, { id: 3, civs: ["火"] }], 2, ["光", "水"]).sort().join() === "1,2" && X.payPickFB([{ id: 1, civs: ["光"] }], 1, ["水"]) === null, "支払うマナ");
  ok(X.untapAtkFB(F("轟剣 レイジング・ザックス").e, { t: "クリーチャー", r: ["ゴッド"] }, "equip") && !X.untapAtkFB(F("轟剣 レイジング・ザックス").e, F("音速 ニトロエアー"), "equip") && X.untapAtkFB(F("エクスプロード・カタストロフィー").e, F("音速 ニトロエアー"), "equip"), "タップされていない〜を攻撃できる");
  ok(X.atkAbleFB(F("死神戦鬼ベル・ヘル・デ・バラン")) && st({ ...F("死神戦鬼ベル・ヘル・デ・バラン"), e: X.atkAbleFB(F("死神戦鬼ベル・ヘル・デ・バラン")).text }, "attack").length === 2, "ベル・ヘル・デ・バラン");
  ok(staticBuffs(F("頼むぜ！カツドン"))[0].pmin === 6000 && s3BattleBuffs(F("超竜キング・ボルシャック"))[0].per && staticBuffs(F("司令官の覚醒者 コンボイ"))[0].power === 0 && s7Rules(F("霊騎ペンデラモン"))[0].x.f.soul[0] === "H", "カツドン・キング・ボルシャック・コンボイ・ペンデラモン");
  ok(st(F("レジェンド・アタッカー"), "spell")[0].power === 4000 && st(F("装刃 レオ・インパクト"), "creature")[0].k === "crossto" && teamRedFB(F("ラブ・ドラッチ"))[0].per && teamRedFB(F("邪帝縫合王 ザ＝デッドルナ"))[0].perCiv && X.showBrkStepsFB(F("ガイアール・ベイビー"), [5, 0])[0][0].f.max === 4, "ほか");
}
// B1-04・B2-01・B2-02：バラバラエティ・進化元・攻撃できない条件・置換の払い方
{
  const X = await import("../src/fx/fb.js"), { matchCond, evoMatch, evoInfo, reducersOf } = await import("../src/effects.js"), { strigGiveP1 } = await import("../src/fx/p1.js"), { s1Watchers } = await import("../src/fx/s1.js"), { s5Watchers } = await import("../src/fx/s5.js");
  for (const n of ["五輪の従者 呼勇気／「名誉ある勝利を！」", "コンダクト＝ダークン", "魔誕哀樹シンバーロ", "スーパーロマンシングファイナルフロンティアファンタジー・フィッシュ"]) ok(staticBuffs(F(n))[0].cond.fb.k === "dist", `バラバラエティの条件：${n}`);
  ok(reducersOf(F("剛勇幻風ナッツムーン"))[0].cond && st(F("韻率音愛 ハーフツイン"), "creature").some((x) => x.k === "if") && s5Watchers(F("魔誕の邪将クエイクス")).length === 1, "バラバラエティ：軽減・出た時・攻撃する時");
  ok(!evoMatch(evoInfo(F("切札混成 インビンシブル・ドラゴン")), F("アクア・ハルカス")) && evoMatch(evoInfo(F("切札混成 インビンシブル・ドラゴン")), F("音速 ニトロエアー")) && !evoMatch(evoInfo(F("大集合！アカネ＆アサギ＆コハク")), F("音速 ニトロエアー")), "「〜または火の、クリーチャー」の進化元");
  ok(matchCond({ words: ["進化コマンド"] }, { t: "進化クリーチャー", r: ["ソニック・コマンド"] }) && !matchCond({ words: ["進化コマンド"] }, { t: "クリーチャー", r: ["ソニック・コマンド"] }), "進化コマンド");
  ok(st(F("桜龍スプリング・アース"), "creature")[0].f.word === "ドラゴン" && s5Watchers(F("桜龍スプリング・アース"))[0].yobi === "ドラゴン" && st(F("魔誕の獅子デスライガー"), "creature")[0].n === 2, "ドラゴン・ヨビニオン・W・ヨビニオン");
  ok(strigGiveP1("自分のシールドゾーンにある呪文すべてに「S・トリガー」を与える。", { fits: (w) => w === "呪文" }), "サファイア・ペンダット");
  ok(s7Rules(F("ソルジャーの海幻"))[0].by.kmax === 1 && s7Rules(F("六番龍 シックスフォール Par滝"))[0].by.kmax === +F("六番龍 シックスフォール Par滝").k - 1 && s7Rules(F("クラウド・メイフライ"))[0].k === "noblk", "コストで選ばれない・メイフライ");
  ok(staticBuffs(F("緑神龍アンリストヴァル")).some((b) => b.pmin === 6000) && staticBuffs(F("ファイナル・ドラグアーマー"))[0].bplus === 1 && staticBuffs(F("「秘福」の極 ライオネル・グロリア")).length === 2, "とき・もう1枚ブレイク・グロリア");
  const r0 = (n) => s4Repl(F(n)).find((e) => /離れる時|破壊される時/.test(e.text));
  ok(r0("ボルメテウス・竜装・ドラゴン").after && r0("魔導竜バジュラ").after && r0("豊穣のシダン マグノリア").dest.down && r0("聖沌大忍者 ムクジュメッド").cost === "とどまらせる", "置換の払い方");
  const s0 = mk({ battle: ["怒留流-GUN33", "音速 ニトロエアー"], mana: [], shield: [] });
  const v = (o) => ({ ...V(s0), id: 1, atkL: [], rec: {}, ...o });
  ok(X.atkCondFB("カードが3枚以上含まれてい", true, v()) === true && X.atkCondFB("他に自分のクリーチャーが", true, v()) === false && X.atkCondFB("このターンに自分がカードを2枚以上引いてい", true, v()) === true && X.atkCondFB("自分の墓地にあるカードが13枚より少", true, v()) === true && X.atkCondFB("バトルゾーンにタップされていない自分のクリーチャーが他に1体でも", false, v()) === true && X.atkCondFB("なぞの条件", true, v()) === undefined, "攻撃できない条件");
  const run = (x, s) => X.fxfbRun(x, { change: (_, f) => f(s) });
  const s2 = mk({ battle: ["黒哀剣 シンナグニル"], mana: ["音速 ニトロエアー", "音速 ニトロエアー"] });
  s2.cards[1].under = [2]; s2.z.mana = [3]; s2.cards[3].up = false;
  run({ op: "underGrave", src: 1, text: "" }, s2); run({ op: "manaUp", n: 1, src: 1, text: "" }, s2); run({ op: "tapThis", src: 1, text: "" }, s2);
  ok(s2.z.grave.join() === "2" && !s2.cards[1].under.length && s2.cards[3].up && s2.cards[1].tap, "fxfb の手順");
  ok(!s1Watchers(F("鎧亜戦隊ディス・ミュージック")).length && scAbilities(F("鎧亜戦隊ディス・ミュージック"))[1].steps[0].op === "entGrant" && s1Watchers(F("音愛楽団 ブリーチ"))[0].steps[0].k === "nextred", "ディス・ミュージック・ブリーチ");
  ok(X.brkSpellFB(F("陽炎の守護者ブルー・メルキス")) === "strig" && X.brkSpellFB(F("無限王ハカイ・デストロイヤー")) === "all" && !X.brkSpellFB(F("ガイアール・ゼロ")), "シールドの中の呪文を唱える");
  ok(X.nightGrantFB([F("ハネ＝バーシー")], { t: "クリーチャー", r: ["アビスロイヤル"] }).n === 4 && X.brkLessFB([F("邪嵐 ワニュウ＝インワン")]) === 0 && X.brkLessFB(Array(3).fill(F("邪嵐 ワニュウ＝インワン"))) === 3, "ナイトラッシュ・ブレイク数");
}
console.log(ng ? `NG ${ng}件` : "OK 全カード点検 fb");
