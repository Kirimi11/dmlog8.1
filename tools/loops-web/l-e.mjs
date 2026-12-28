import { LS, LE, LS1, LE1 } from "./lib.mjs";
import { exlLeaveSteps, leaveWatchers } from "../../src/effects.js";
const F = "予言者クルト", D = "天災 デドダム", M = (n, t = 0) => [...Array(n).fill(D), ...Array(t).fill({ n: D, tap: 1 })], X = (n, k) => Array(k).fill(n);
const KS = "～そして覚醒へ…～", MC = "マーシャル・クロウラー", BR = "爆藍月 Drache der'Zen", SK = "真気楼と誠偽感の決断", BS = "ブレイン・スラッシュ", ET = "エマージェンシー・タイフーン", JN = "ブルー・インパルス／「真実を見極めよ、ジョニー！」";
const IM = "龍覇 イメン＝ブーゴ", BP = "邪帝遺跡 ボアロパゴス", RY = "アクア忍者 ライヤ", RK = "聖霊王リケ", ON = "陰陽の舞", IK = "ライマー・イモックル", HM = "Dの花道 ズンドコ晴れ舞台", MG = "百発人形マグナム";
const ZE = "闇王ゼーロ", BB = "不死鳥縫合 ブラック・ビッグバン", SC = "戦国接続 ギャラクテスト・シデンシーザー", DMC = "DARK MEMORY CONTAINER", AR = "アーテル・ゴルギーニ", WK = "冥土人形ウォカンナ・ピエール", BG = "天地命動 バラギアラ／輪廻暴冥", MN = "始虹帝 ミノガミ", MD = "マッド・デーモン閣下／デーモン・ハンド", KO = "コンダマ／魂フエミドロ";
const BM = "真邪連結 バウ・M・ロマイオン", HG = "ヘブンズ・ゲート", DB = "魔光王機デ・バウラ伯", TC = "トラップ・コミューン", SP = "アルカディア・スパーク", bmx = "/バウ.*コスト8以下/", bmc = "/バウ.*バトルゾーンに出た/", ngd = "/ネロ.*ナイト呪文/";
const TY = "超救命主 タイヨー", HM2 = "早撃人形マグナム", OR = "音奏 ハイオリーダ／音奏曲第3番「幻惑」", FE = "捕縛の意志 フェルメル";
const MX = "終斗の閃き マトリクス", TU = "「我が名はツラトゥストラ！」", ZB = "邪眼の祈祷師ザビ・ミラIV世";
const JG = "～邪眼帝～", WY = "フィーアカノン・ワイバーン", VB = "飛ぶ革命 ヴァル・ボルシャック", DC = "龍装者 デュオ・コマンドー", NS = "謎帥の艦隊", DC2 = "龍風混成 ザーディクリカ";
const RG = "霊騎ラグマール", DR = "大卍罪 ド・ラガンザーク 卍", DG = "ダンゴ武者", SZ = "斬罪 シ蔑ザンド", NT = "リンネ 丙-三式", NG = "魔光大帝ネロ・グリフィスII世", GE = "悪魔聖霊ジェミニアス", GK = "学校男", GG = "煉獄魔弾グレイテスト・ゲート";
const IN = "水晶の祈り／クリスタル・ドゥーム";
const stk = "「S・トリガー」を持つカード", rev = "コスト8以下";
const rin = (x) => x.A.S().rinneCast(x.find(x.A, "バラギアラ", ["battle"]));
const INORI = ["爆藍月", "水晶", "=効果 2", "真気楼+ブレイン+エマージェンシー+ブルー+覚醒", "真気楼+ブレイン+エマージェンシー+ブルー+覚醒", "覚醒", "/重ねずに出す/", "ブルー", "マーシャル+爆藍月+覚醒", "エマージェンシー", "/^1枚/", "/ここでやめる/", "爆藍月", "ブレイン", rev, "爆藍月", stk, stk, "ブレイン", rev, "ブルー", "爆藍月", "爆藍月", "末:真気楼", stk, stk, "エマージェンシー", "/^1枚/", "/ここでやめる/", "マーシャル", "ブレイン", rev, "マーシャル", "覚醒", "ブレイン", "/^宣言する/", "カードを3枚+コスト8以下", "爆藍月", "爆藍月"]; // 水晶の祈りをはさむ1周
export default [
  { id: "caesar-stock", t: "そして覚醒へ・マーシャル・爆藍月・真気楼・ブレスラ・エマタイ・ジョニー：爆藍月の出た時がたまる", A: { battle: [KS, MC, BR], hand: [SK, BS, ET, JN, KS], grave: [BS], deck: [SK], shield: 3 }, B: { deck: 15 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, MC, ["battle"]), "creature"), S.effFor(x.find(x.A, BR, ["battle"]), "creature")]); }, go: ["wait 1"],
    a: [LS, "マーシャル", "真気楼+ブレイン+エマージェンシー+ブルー+覚醒", "真気楼+ブレイン+エマージェンシー+ブルー+覚醒", "覚醒", "/重ねずに出す/", "ブルー", "マーシャル+爆藍月+覚醒", "エマージェンシー", "/^(0枚|引かない)/", "爆藍月", "ブレイン", rev, "爆藍月", "真気楼", stk, stk, "ブレイン", rev, "ブルー", "爆藍月", "爆藍月", "真気楼", stk, stk, "エマージェンシー", "/^1枚/", "/ここでやめる/", "マーシャル", "ブレイン", rev, "マーシャル", "覚醒", "ブレイン", "/^宣言する/", "カードを3枚+コスト8以下", "爆藍月", "爆藍月", LE] },
  { id: "caesar-fin", t: "そして覚醒へ・マーシャル・爆藍月・真気楼・ブレスラ・エマタイ・ジョニー・水晶の祈り：相手の山札−3", A: { battle: [KS, MC, BR], hand: [SK, BS, ET, JN, KS, IN], grave: [BS], deck: [SK], shield: 3 }, B: { deck: 15 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, MC, ["battle"]), "creature"), S.effFor(x.find(x.A, BR, ["battle"]), "creature")]); }, go: ["wait 1"],
    sec: 600, a: [...INORI, LS, ...INORI, LE] },
  { id: "boaro-rike", t: "ボアロパゴス・ライヤ・リケ：1枚ずつ引く", A: { battle: [IM, BP], hand: [RY], mana: [RK], deck: 14 }, B: { deck: 12 },
    go: [LS, `sum ${RY}`, LE], a: ["ボアロ", "リケ", "ライヤ", "/進化して出す/", "ライヤ", "リケ", "リケ"] },
  { id: "hanamichi", t: "花道・マグナム・イモックル・陰陽の舞：マナが増える", A: { battle: [HM, MG, IK], mana: [ON, ...M(4)], deck: X("青銅の鎧", 14) }, B: { deck: 12 },
    go: [LS, `zuse ${ON}`, `zuse ${IK}`, LE], a: ["マグナム", "イモックル", "陰陽", "デドダム", "陰陽"] },
  { id: "boaro-tate", t: "ボアロパゴス・ライヤ・ラグマール：相手の場が1体ずつマナへ", A: { battle: [IM, BP], hand: [RY], mana: [RG], deck: 14 }, B: { battle: X(D, 6), deck: 12 },
    go: [LS, `sum ${RY}`, LE], a: ["ボアロ", RG, RG, "/^相手/", RG, "ライヤ", "ライヤ"], b: X("デドダム", 20) },
  { id: "doragan", t: "ド・ラガンザーク・ダンゴ武者・シ蔑ザンド：GRの出た時と離れた時", A: { hand: [DR], grave: [DG, SZ], gr: X(NT, 6), mana: M(3), deck: 1 }, B: { deck: 14, hand: 0 },
    go: [`put ${DR}`], a: ["/GR召喚/", LS, "ド・ラガン", "ダンゴ+シ蔑", "シ蔑", "リンネ", "ダンゴ武者", "ド・ラガン", "=/オーラを付ける/", "=/^《リンネ 丙-三式》に付ける/", LE] },
  { id: "neo-gemi", t: "ネロ・グリフィス2・ジェミニアス・学校男・グレイテスト・ゲート2：ネロの出た時がたまる", A: { battle: [NG, NG, GE, { n: GK, sick: 1 }], hand: [GG], grave: [GG], deck: 14 }, B: { deck: 12 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, NG, ["battle"]), "creature"), S.effFor(x.find(x.A, GK, ["battle"]), "creature")]); }, go: ["wait 1"],
    a: [LS, "=学校男", "ネロ+学校男", "=/ネロ.*破壊/", "ゲート", "=ネロ", "=学校男", "=学校男", "=ジェミ+学校男", "=ジェミ", "=ゲート+ゲート", "=/ネロ.*破壊/", "=ゲート", "=ジェミ", "=学校男", LE] },
  { id: "zeero4", t: "闇王ゼーロ・ブラック・ビッグバン：2回唱えて1周、ウォカンナが1回出る", A: { battle: [BB, SC, SC, DMC, AR, WK], hand: [ZE, ...X(GK, 4)], deck: 0 }, B: { deck: 14 },
    go: [LS, `use ${ZE}`, `use ${ZE}`, LE],
    a: ["代わりのコスト", "=アーテル+DARK+シデン", "=他のクリーチャーを1体破壊", "=ウォカンナ", "=学校男+学校男+学校男", "=DARK", "=シデン", "=ウォカンナ", "シデン", "ゼーロ+学校男+学校男",
      "代わりのコスト", "=DARK+シデン+シデン", "=学校男+学校男+学校男", "=DARK", "=シデン", "=シデン", "シデン", "ゼーロ+学校男+学校男", "シデン", "学校男+学校男"] },
  { id: "baragi", t: "バラギアラ4・ミノガミ・デーモン閣下3・コンダマ2：好きな呪文を何度でも", A: { battle: [...X(BG, 4), MN, ...X(MD, 3), KO, KO], hand: [MD], mana: X(KO, 17), deck: X(KO, 8) }, B: { deck: 14, battle: X(D, 20) }, sec: 300,
    go: [LS, `spell ${MD}`, rin, rin, LE], a: [MD, "=" + MD, MD] },
  { id: "neo-romaion", t: "バウM2・真気楼2・ジョニー・ヘブンズ・ゲート：バウMの出た時がたまる", A: { battle: [BM, BM], hand: [SK, SK], grave: [JN, HG], deck: [JN, HG] }, B: { deck: 12 },
    ready: (x) => { const S = x.A.S(), id = x.find(x.A, BM, ["battle"]), c = S.effFor(id, "creature"), e = () => { const q = S.effFor(id, "creature"); return { ...q, kind: "exlleave", opt: true, steps: exlLeaveSteps(x.card(BM)).map((y) => ({ ...y, src: id })) }; }; S.queue([c, e(), e()]); }, go: ["wait 1"],
    a: [LS, "=" + bmx, "=真気楼", "=" + stk, "=" + stk, "=ブルー", "=バウ+バウ", "=ヘブンズ", "=バウ+バウ", "=" + bmx, "=真気楼", "=シールド化する", "=シールド化する", "=バウ", "=末:バウ", "=" + bmc, "=真気楼+真気楼", LE] },
  { id: "neo-commune", t: "ネロ・デ・バウラ4・ゲート・コミューン・スパーク：相手が1枚引く", A: { battle: [NG], hand: [GG, SP], grave: [...X(DB, 4), TC], deck: 14 }, B: { deck: 12 },
    ready: (x) => { const S = x.A.S(), id = x.find(x.A, NG, ["battle"]), c = S.effFor(id, "creature"), e = () => ({ ...S.effFor(id, "creature"), kind: "destroyo", opt: true, steps: leaveWatchers(x.card(NG)).find((d) => d.destroy).steps.map((y) => ({ ...y, src: id })) }); S.queue([c, e(), e(), e(), e()]); }, go: ["wait 1"],
    a: [LS, "=" + ngd, "=ゲート", "=デ・バウラ", "=デ・バウラ", "=デ・バウラ", "=ゲート", "=デ・バウラ", "=コミューン", "=" + ngd, "=スパーク", "=" + ngd, "=ゲート", "=デ・バウラ", "=デ・バウラ", "=デ・バウラ", "=ゲート", "=デ・バウラ", "=スパーク", "=" + ngd, "=コミューン", "=/^ナイト$/", "=デ・バウラ+デ・バウラ+デ・バウラ+デ・バウラ", LE] },
  { id: "taiyo", t: "タイヨー・マグナム・ハイオリーダ：GRの出た時を好きなだけ", A: { battle: [TY, HM2], hand: [OR], gr: X(FE, 6), mana: X(OR, 5), deck: 14 }, B: { deck: 12, battle: [F, F] },
    go: ["sum 音奏"], a: [LS, "=マグナム", "=ハイオリーダ", LE] },
  { id: "matrix-zara", t: "マトリクス・ツラトゥストラ・ザビ・ミラ・ゴルギーニ：出た時を何度でも", A: { battle: [AR, { n: MX, sick: 1 }], grave: [TU, ZB], mana: X({ n: D, up: 0 }, 4), deck: 14 }, B: { deck: 12, hand: 3 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, AR, ["battle"]), "creature"), S.effFor(x.find(x.A, MX, ["battle"]), "creature")]); }, go: ["wait 1"],
    a: [LS, "=マトリクス", "=ツラトゥストラ", "=ザビ", "=ザビ", "=マトリクス+アーテル", "=他のクリーチャーを1体破壊", "=ザビ", "=＋2", "=マトリクス", LE] },
  { id: "neo-jagan", t: "ネロ・邪眼帝・学校男・ジェミニアス・ゲート2：墓地が増えて好きなクリーチャーが出る", A: { battle: [NG, { n: JG, sick: 1 }], hand: [GG], grave: [GK, GE, GG], deck: 20 }, B: { deck: 12 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, NG, ["battle"]), "creature"), S.effFor(x.find(x.A, JG, ["battle"]), "creature")]); }, go: ["wait 1"],
    a: [LS, "=邪眼帝", "=学校男", "=学校男", "=学校男+邪眼帝", "=" + ngd, "=ゲート", "=ジェミ", "=学校男", "=学校男", "=ジェミ+学校男", "=/^《悪魔聖霊.*墓地から/", "=ゲート+ゲート", "=" + ngd, "=ゲート", "=邪眼帝", "/重ねずに/", LE] },
  { id: "wyvern", t: "タイヨー・アッシュ・レイダー・カツキングGS・ワイバーン：1枚ずつ引く", A: { battle: [TY, "疾駆竜 ボルシャック・アッシュ・レイダー", "武闘将軍 カツキング GS", NG, { n: WY, sick: 1 }], deck: 14 }, B: { deck: 12 },
    ready: (x) => { const S = x.A.S(); S.queue([S.effFor(x.find(x.A, NG, ["battle"]), "creature"), S.effFor(x.find(x.A, WY, ["battle"]), "creature")]); }, go: ["wait 1"],
    a: [LS, "=フィーア", "=自分のクリーチャー2体", "=フィーア+カツキング", "=自分のシールドを1つブレイクする", "ワイバーン", "アッシュ", "/^する/", LE] },
  { id: "valbol", t: "ヴァル・ボルシャック2・デュオ・コマンドー2・マトリクス・謎帥の艦隊：2枚ずつ引く", A: { battle: [VB, DC, DC], hand: [MX, VB], grave: [NS], mana: X(DC2, 4), deck: 14 }, B: { deck: 12 },
    go: [LS, `atk ${VB}`, LE], a: ["/革命チェンジ/", "タップする", "デュオ", "タップする", "末:デュオ", "=マトリクス", "=マトリクス", "=謎帥", "=マトリクス", "=ヴァル", "=ヴァル", "=アンタップする", "=寝:デュオ", "=アンタップする", "=寝:デュオ"] },
  { id: "tenshukaku", t: "桃天守閣・ドラマチック息子・ホッタレマン2：Jチェンジで何回でも攻撃する", A: { battle: ["弩闘！桃天守閣", "ドラマチック息子", "ホッタレマン"], mana: ["ホッタレマン", ...X("王道ダチ モンキッド", 4)], deck: 14 }, B: { deck: 12 },
    go: [LS, "atk ホッタレマン", LE], a: ["/Jチェンジ/", "ホッタレマン", "/^入れ替える/"], run: "mac" },
];
