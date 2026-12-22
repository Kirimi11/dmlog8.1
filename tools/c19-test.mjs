// 続き19：常在の読めない条件（src/fx/c19.js）・バトル中だけ効く文の言いかえ・シールドで得る「S・トリガー」
import { staticBuffs, ifVariant } from "../src/effects.js";
import { s3BattleBuffs } from "../src/fx/s3.js";
import { strigCond19, strigAllFromShield19 } from "../src/fx/c19.js";
import { centralUnlink, unlinkOne, linkGrp } from "../src/fx/glink.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const sb = (n) => staticBuffs(findCard(n));
const known = (n) => sb(n).length > 0 && sb(n).every((b) => !b.unknown);
const J = (x) => JSON.stringify(x);
for (const n of ["コブシ童子", "邪鬼 コオニ-4", "ダイヤモンド・フォール", "フロウ“GIG”ロール", "閃光の精霊龍 ヴァルハラ・マスター", "芸術機甲サン・オブ・サンダー", "空域の守護者ブインビー", "霊騎シーリンズ", "鎧亜の冷鉄アガート", "幻獣のイザナイ リンリン", "爆竜デュアルベルフォース", "追憶のパラレル・リュウセイ", "閃火の両腕", "桜花剣乱トモエ", "紅蓮の流派 テスタ・ロッサ", "終剣連結 アビスハリケーン", "封魔左神リバティーンズ", "竜装 ザンゲキ・マッハアーマー", "剣撃士ザック・ランバー", "威嚇するスマッシュ・ホーンα", "守護すぎる守護 鋼鉄", "裁キノ聖堂 レ・リョーカク", "呼ぶ者 サリックス", "進軍する巨砲 クロムウェル", "驚愕の存在 カニス", "「修練の偶像」", "雪花の妖精", "“魔神轟怒”ブランド", "動脈の超人", "貪欲バリバリ・パックンガー"]) ok(known(n), `${n}：常在の条件が読める`);
ok(J(ifVariant("自分と相手のシールドが6つ以下").cond) === J({ zone: "shield", who: "both", n: 6, op: "以下" }), "鬼タイム：合計なし");
ok(ifVariant("バトルゾーンに相手の多色カードが1枚もない").flip === true, "1枚もない：向きを変える");
ok(sb("芸術機甲サン・オブ・サンダー")[0].neg === true, "サン・オブ・サンダー：相手の多色カードがない時");
ok(sb("閃光の精霊龍 ヴァルハラ・マスター").some((b) => b.cond && b.cond.tapf === "untapped" && b.neg), "ヴァルハラ・マスター：アンタップのクリーチャーがなければ");
const am = sb("雪花の妖精").find((b) => b.cond && b.cond.am);
ok(am && am.cond.am.all[0].oppTurn && am.cond.am.all[1].zone === "battle" && !am.neg, "雪花の妖精：相手のターン中かつシビルカウント");
// バトル中だけ効く文
const bb = (n) => s3BattleBuffs(findCard(n));
ok(bb("宣凶師ゼルビア").some((b) => b.role === "block" && b.power === 2000), "ゼルビア：ブロック中+2000");
ok(bb("ワダツミ・フィッシュ").some((b) => b.role === "block" && b.foe && b.power === 2000), "ワダツミ：進化ではないクリーチャーをブロック");
ok(bb("K・ラーゲ").some((b) => b.role === "block" && b.cond && b.cond.zone === "shield" && b.power === 4000), "K・ラーゲ：革命2でブロック中");
ok(bb("ど・真ん中太郎").some((b) => b.role === "attack" && b.cond && b.cond.zone === "hand"), "ど・真ん中太郎：攻撃中で手札1枚以下");
ok(bb("バブバブ・チュリス").some((b) => b.role === "battle" && b.cond && b.cond.zone === "hand"), "バブバブ：バトル中");
ok(bb("爆勝 グレンモルト「魂」").some((b) => b.role === "battle" && b.power === 13000), "グレンモルト「魂」：バトル中+13000");
ok(!sb("宣凶師ゼルビア").some((b) => b.unknown) && !sb("ど・真ん中太郎").some((b) => b.unknown), "バトル中の文を常在に入れない");
ok(sb("邪嵐 ワニュウ＝インワン").length >= 1 && bb("V頂神話 カツムゲン").some((b) => b.inf && !b.unknown), "ワニュウ（の、）・カツムゲン（バトル中は∞）");
// S・トリガー
ok(J(strigCond19(findCard("「星騎士」 ＜コロン.Star＞"))) === J({ zone: "battle", w: "タマシード", n: 1, op: "以上" }), "星騎士：自分のタマシード");
ok(strigCond19(findCard("ピュアザル")) && strigCond19(findCard("ピュアザル")).w === "クロスギア", "ピュアザル：クロスギア");
ok(J(strigCond19(findCard("幽玄武士オラシオン"))) === J({ castleIn: true }), "オラシオン：城");
ok(J(strigCond19(findCard("悪魔聖霊フンボルト"))) === J({ oppSameName: 2 }), "フンボルト：相手の同じ名前2体");
ok(J(strigAllFromShield19(findCard("「正義帝」"))) === J({ oppTurn: true }), "正義帝：相手のターン中");
ok(!sb("「星騎士」 ＜コロン.Star＞").length, "星騎士：バトルゾーンの強化に入れない");
// 中央G・リンク：リンクを外す
{
  const mk = (ns) => { const s = { z: { battle: [] }, cards: {} }; ns.forEach((n, i) => { const c = findCard(n); s.cards[i] = { n: c.n, c, up: true }; s.z.battle.push(i); }); return s; };
  const s = mk(["龍神ヘヴィ", "龍神メタル", "機械神類 イズモ", "神人類 ヨミ"]);
  s.cards[0].link = 1; s.cards[1].link = 0;
  ok(JSON.stringify(centralUnlink(s, 3)) === "[[0,1]]", "中央G・リンクのゴッドが出る時、リンクしているまとまりから外せる");
  ok(centralUnlink(mk(["龍神ヘヴィ", "龍神メタル"]), 1).length === 0, "中央G・リンクがいなければ外せない");
  const t = mk(["神人類 ヨミ", "機械神類 イズモ", "神人類 イズモ"]); t.cards[0].link = 1; t.cards[1].link = 0; t.cards[2].link = 1;
  unlinkOne(t, 0); ok(linkGrp(t, 1).size === 2 && linkGrp(t, 0).size === 1, "端を外すと残りの2体はリンクしたまま");
  const u = mk(["神人類 ヨミ", "機械神類 イズモ", "神人類 イズモ"]); u.cards[0].link = 1; u.cards[1].link = 0; u.cards[2].link = 1;
  unlinkOne(u, 1); ok(linkGrp(u, 0).size === 1 && linkGrp(u, 2).size === 1, "中央を外すと3体とも別々");
}
console.log(ng ? `NG ${ng}` : "OK c19");
process.exit(ng ? 1 : 0);
