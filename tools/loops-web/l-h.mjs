// デッキの解説ページを読み直して組み立てたループ（12-28 夜。手順がわからないと残していた物）
import { LS, LE, LS1, LE1 } from "./lib.mjs";
const F = "予言者クルト", D = "天災 デドダム", X = (n, k) => Array(k).fill(n), M = (n) => X(D, n), RD = "凶戦士ブレイズ・クロー";
const RX = "連鎖類超連鎖目 チェインレックス", KK = "獣軍隊 キンコング", WB = "超幻影 ワラシベイベー", MQ = "幻影 ミスキュー", NG = "ノーダンディ・ネギオ", SK = "スペリオル・シルキード", DJ = "ドンジャングルS7", GG = "グレート・グラスパー", IZ = "蒼狼の王妃 イザナミテラス";
const st = (...a) => a.map((x) => (typeof x === "string" ? "=" + x : x)); // 書いた順のとおりに答える
const ON = "激沸騰！オンセン・ガロウズ";
const SK1 = [SK, RX, DJ, RX, MQ, MQ, SK, SK, SK, "出してもよい", "no"], GG1 = st(GG, GG, IZ, RX, "効果 2", "マナ", GG), KK1 = st(RX, MQ, RX, NG, KK, WB + "+" + WB, MQ, NG, MQ, KK, "出してもよい", "no", WB, WB, NG, KK, WB, WB, KK);
const JP = "超神星ジュピター・キングエンパイア", RG = "霊騎ラグマール", KB = "カブラ・カターブラ", UL = "霊騎幻獣ウルコス", BK = "漢の2号 ボスカツ逆";
const HG5 = ["死神術士デスマーチ", "神羅ヘルゲート・ムーン", "神羅ヘルゲート・ムーン", "黒神龍ザルバ", "貴星虫ヤタイズナ"].join("+"), HG = "神羅ヘルゲート・ムーン", DM = "死神術士デスマーチ", YT = "貴星虫ヤタイズナ", MG = "百発人形マグナム", ZB = "黒神龍ザルバ";
const CI = "サイバー・I・チョイス", AT = "深海の伝道師 アトランティス";
const BU = "鬼人形ブソウ", VE = "腐敗麗姫ベラ", HL = "救済の精霊龍 ゴシック・ヘレン";
const BB = "不死鳥縫合 ブラック・ビッグバン", ZM = "邪眼の祈祷師ザビ・ミラIV世", CC = "深淵の怖豪 キャッシュ＝キャラッシュ";
const FR = "封魔フォラス", HY = "凶星王ダーク・ヒドラ", EM = "音感の精霊龍 エメラルーダ", DB = "魔光王機デ・バウラ伯", HV = "ヘブンズ・ゲート";
const BB1 = [CC + "+" + VE, "＋1", "＋1", CC, VE, CC, ZM, BB, ZM], HV1 = [HV, EM + "+" + DB, HV];
const RA = "アクア忍者 ライヤ", ZD = "Dの花道 ズンドコ晴れ舞台";
const AN = "マイト・アンティリティ", KT = "夜のコッツナ", AK = "ラッシュ“ATK”ワイルド", TJ = "夜のジャッジ・チュリス";
const GR = "龍装艦 ゴクガ・ロイザー", RW = "ラルド・ワースピーダ／H.D.2.", MM = "虹出づる繭 ミノガミ／帝の目覚め", CN = "セイレーン・コンチェルト";
const OB1 = ["学校男+時の玉 ミラク", "かわりにシールド", "月明かりに沈むニンギョ", "学校男", "三日月を謡うオラトリオ", F, "三日月を謡うオラトリオ", "奇石 コントロ", F, "三日月を謡うオラトリオ", "学校男", "学校男", "学校男+奇石 コントロ", "奇石 コントロ", "月明かりに沈むニンギョ", "学校男"];
const OT = "三日月を謡うオラトリオ", NY = "月明かりに沈むニンギョ", GM = "学校男", MK = "時の玉 ミラク", KO = "奇石 コントロ", HB = "黙示賢者ソルハバキ";
const BM = "真邪連結 バウ・M・ロマイオン", SI = "真気楼と誠偽感の決断", JO = "ブルー・インパルス／「真実を見極めよ、ジョニー！」";
const TB1 = ["＋2", "＋2", JO, BM, HV, BM + "+" + EM, EM, HV, BM + "+" + EM, EM, JO, EM + "+" + EM + "+" + BM, "no", "/墓地から「呪文/", SI, "/墓地から「呪文/", "no"];
const RU = "魔光神官ルドルフ・アルカディア", FT = "深淵の怒貫 ファウン＝テイン";
const SO = "創世竜 Drache der'Zen", SC2 = "轟廻！グランドスラム・スコーピオン", AH = "アトランティスの海幻", JT = "邪爪の魔法陣";
const JN = "～神帝、完成せり～", KM = "邪心タル悪魔神ノ禍魂", SK2 = "聖霊王の聖典";
const PC = "プロト・コア／暗黒の不法侵入", KI = "危識：この先、レッドゾーンあり", AA = "K・アトラン＆キング海賊団／アイアイサー・チャージャー", MY = "ミスティック・クリエーション";
const JV = "凶鬼07号 ジャバランガ", ZQ = "復活の祈祷師ザビ・ミラ", JJ = "新空のプラズマ ジョンジョ・ジョン";


const jr = "=/ジョンジョ・ジョン》が破壊/", vr = "=/ジャバランガ》が破壊/", Jo = ["=" + JJ, "=重ねずに出す"];
const JX = (z) => [...(z ? [] : Jo), "=" + JJ, ...(z ? ["=/ザビ・ミラ》が破壊/"] : []), jr, "=" + JV, vr, "=no", "=" + ZQ, "=" + JV + "+" + JJ + "+" + ZQ, ...Jo];
const SH = "堕悪の覇王 シャークウガ／闇の魔改造", MN = "始全虹帝 ミノガミ／自然の肯定", SC = "SC龍飛→SC風流", OZ = "凶鬼90号 ゾレーゴ／「大当たり!もう一本!!」", KD = "コンダマ／魂フエミドロ";
const GO = "学校男／ゾンビ・カーニバル", HD = "ラルド・ワースピーダ／H.D.2.";
export default [
  { id: "onsen", t: "オンセン・ガロウズ・鯛焼の超人・アクア忍者 ライヤ：マナが起きる", A: { battle: ["激沸騰！オンセン・ガロウズ"], hand: ["鯛焼の超人", "アクア忍者 ライヤ"], mana: [RD, ...M(5), ...X({ n: D, tap: 1 }, 6)], deck: 12 }, B: { deck: 12 }, sec: 600,
    go: [LS, "sum 鯛焼の超人", "sum アクア忍者 ライヤ", LE], a: ["鯛焼の超人", ON, "アクア忍者 ライヤ", "鯛焼の超人", ON, "アクア忍者 ライヤ"] },
  { id: "silkid", t: "チェインレックス・シルキード・ドンジャングル・ミスキュー：ドンジャングルの出た時がたまる", A: { battle: [RX], hand: [SK], mana: [DJ, MQ, ...M(3)], deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["put " + SK], a: [SK, ...SK1, LS, ...SK1, LE] },
  { id: "grasper", t: "チェインレックス・グラスパー・イザナミテラス：1枚ずつマナが増える", A: { battle: [RX], hand: [GG], mana: [IZ, ...M(8)], deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["put " + GG], a: [GG, "=重ねずに出す", ...GG1, LS, ...GG1, LE] },
  { id: "kingkong", t: "チェインレックス・キンコング・ワラシベイベー2・ミスキュー・ネギオ：ミスキューを何度でも", A: { battle: [RX], hand: [KK], mana: [WB, WB, MQ, NG, ...M(3)], deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["put " + KK], a: [...KK1, LS, ...KK1, LE] },
  { id: "ryuhi", t: "SC龍飛・シャークウガ2・始全虹帝 ミノガミ：マナが起きる", A: { battle: [SH, SC], hand: [SH, MN], mana: [...X(OZ, 3), ...X(KD, 6), ...X(KD, 3), { n: KD, tap: 1 }], deck: 12 }, B: { deck: 12 }, sec: 600,
    go: [LS, "spell " + SH, "spell " + MN, LE], a: [SH, MN, SH + "+" + MN] },
  // 12-29：《霊騎幻獣ウルコス》は2文明なので、コスト1でもマナが2枚要る（多色のマナ1枚は1つの文明だけ：総合ルール112.2a）。1周でマナが1枚ずつへるので、起きているマナの分だけ回せる
  { stops: 1, id: "ragmaru", mine: 1, t: "ジュピター・ラグマール・サンダール・カブラ2・ウルコス：相手のクリーチャーを1体ずつマナへ", A: { battle: ["霊騎サンダール", BK, BK, { n: JP, under: [RG, KB, UL] }], hand: [RG], mana: [KB, ...X(F, 6), ...X("青銅の鎧", 3)], deck: X("青銅の鎧", 14) }, B: { battle: X(F, 4), deck: 12 }, sec: 600,
    go: [LS, "sum " + RG, "sum " + KB, "sum " + UL, "sum " + JP, LE], pays: [[KB], [JP], [F, RG], ["青銅の鎧"]], a: st(RG, JP, "寝:" + KB, KB, "寝:" + JP, UL, UL, "寝:" + RG, RG + "+" + KB + "+" + UL, "no"), b: X(F, 9) },
  { id: "hellgate", t: "ヘルゲート・ムーン2・デスマーチ・ヤタイズナ・マグナム・ザルバ：相手の山札切れ", A: { battle: [{ n: DM, under: [YT] }], hand: [HG], mana: X("凶鬼02号 ドゴンギヨス", 10), grave: [HG, ZB, MG], deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["sum " + HG], a: st(HG + "+" + ZB + "+" + MG, MG, HG, MG, HG, MG, ZB, HG, DM, HG, HG, DM, LS, MG, HG, MG, ZB, MG, YT, HG, DM, HG, HG, DM, LE) },
  { id: "libel-choice", t: "オンセン・ガロウズ・サイバー・I・チョイス・アトランティス：アトランティスの出た時がたまる", A: { battle: [ON], hand: [CI, AT], mana: X(D, 7), deck: 14 }, B: { battle: X(F, 3), deck: 12 }, sec: 600,
    go: ["sum " + CI], a: st(ON, AT, ON, AT, ON, LS, CI, CI, ON, CI, AT, ON, AT, ON, LE), b: X(F, 9) },
  { id: "helen", mine: 1, t: "ゴシック・ヘレン・マグナム・ブソウ・ベラ（山札1枚）：相手の山札−1", A: { battle: ["救済の精霊龍 ゴシック・ヘレン", MG], hand: [BU], mana: X(F, 3), grave: [VE], deck: [F] }, B: { deck: 12 }, sec: 600,
    go: ["put " + BU], a: st(LS, MG, BU, BU, VE + "+" + BU, VE, VE, VE, BU, LE), b: ["=1"] },
  { id: "abyss-bigbang", mine: 1, t: "ブラック・ビッグバン・ザビ・ミラIV世・キャッシュ・ベラ（山札0枚）：相手の手札−2と山札−1", A: { battle: [BB, CC, VE], hand: [ZM], mana: X("凶鬼02号 ドゴンギヨス", 7), deck: 0 }, B: { deck: 12, hand: 4 }, sec: 600,
    go: ["put " + ZM], a: st(...BB1, LS, VE, ...BB1, LE), b: X("=1", 9) },
  { id: "tenmon-forus", mine: 1, t: "フォラス・ダーク・ヒドラ・エメラルーダ・デ・バウラ伯・天門2：出た時を何度でも", A: { battle: [FR, HY], hand: [HV, EM, DB], shield: [HV], mana: X(D, 5), deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["put " + EM], a: st(FR, EM, HY, EM, ...HV1, LS, FR, EM, FR, DB, HY, EM, HY, DB, DB, HV, ...HV1, LE) },
  { id: "zundoko", mine: 1, t: "ズンドコ晴れ舞台・アクア忍者 ライヤ：1枚ずつマナが増える", A: { battle: [ZD], hand: [RA], mana: ["アクア・ガード"], deck: X("アクア・ガード", 14) }, B: { deck: 12 }, sec: 600,
    go: [LS, "sum " + RA, LE], a: ["=1"] },
  { id: "antility", mine: 1, t: "アンティリティ・コッツナ・ラッシュATKワイルド2・チュリス2：攻撃を何度でも", A: { battle: [AN, KT, { n: AK, under: [TJ] }, { n: AK, under: [TJ], tap: 1 }], hand: [], mana: M(3), deck: 14 }, B: { deck: 12 }, sec: 600,
    go: [LS, "atk " + AK, LE], a: st(KT + "+" + AN, "末:" + AK, TJ, AN, AK, TJ) },
  { id: "gokuga", mine: 1, t: "ゴクガ・ロイザー・コンダマ4・帝の目覚め2・H.D.2.：相手の山札−4", A: { battle: [GR, ...X(KD, 4)], hand: [RW, MM], grave: [MM], mana: X("フェアリー・ライフ", 9), deck: 14 }, B: { deck: 12 }, sec: 600,
    go: [LS, "spell " + RW, "spell " + MM, LE], a: st("効果 2", "/^する$/", "効果 2", MM, MM, GR, "/^する$/", RW, RW, ...X("寝:フェアリー・ライフ", 9)) },
  { id: "oratorio-bera", t: "オラトリオ3・ニンギョ3・学校男・ミラク・コントロ・ベラ：相手の山札−1", A: { battle: [OT, OT, OT, NY, NY, NY, MK], hand: [GM, VE], shield: [{ n: KO, under: [F] }], mana: M(5), deck: 14 }, B: { battle: X(F, 2), deck: 12 }, sec: 600,
    go: ["put " + GM], a: st(...OB1, LS, OT, GM, GM, ...OB1, OT, VE, OT, GM, GM, GM + "+" + VE, VE, NY, VE, NY, GM, LE), b: X("=1", 20) },
  { id: "rudolf", mine: 1, t: "ルドルフ・アルカディア・ファウン＝テイン・マグナム：出た時と破壊を何度でも", A: { battle: [MG], hand: [RU], grave: [FT], mana: X(D, 3), deck: 14 }, B: { deck: 12 }, sec: 600,
    go: ["put " + RU], a: st(RU, FT, LS1, FT, FT, RU, RU, FT, LE1) },
  { id: "tenmon-bau", t: "バウM2・エメラルーダ2・真気楼・ジョニー・天門2：バウMの盾が離れた時がたまる", A: { battle: [BM], hand: [SI, BM, EM, EM], grave: [JO, HV], shield: 0, mana: X("天災 デドダム", 3).concat(X("真気楼と誠偽感の決断", 3)), deck: [HV] }, B: { deck: 12 }, sec: 600,
    go: ["spell " + SI], a: st(...TB1, LS, "/手札から「コスト8以下の呪文/", SI, ...TB1, LE) },
  { id: "horishi", mine: 1, t: "掘師の超人・奇石 イシガネ：攻撃を何度でも", A: { battle: ["掘師の超人／スコップ・トラップ", "奇石 イシガネ／センキン・ウォール"], hand: [], mana: M(3), deck: 14 }, B: { deck: 12 }, sec: 600,
    go: [LS, "atk 掘師の超人", LE], a: st("奇石 イシガネ") },
  // 12-29：《邪爪の魔法陣》は3文明なので、軽減してもマナが3枚要る。1周で起きるマナより1枚多く使うので、ループとは認めない
  { id: "sousei-apple", want: { ok: false }, mine: 1, t: "創世竜2・スコーピオン・アトランティス・邪爪・アプル：相手の山札−1", A: { battle: [SO, SO, "若き大長老 アプル"], hand: [SC2, AH, JT], mana: X("五元のロードライト", 6), deck: 12 }, B: { deck: 12, hand: 2, mana: X(F, 3) }, sec: 600,
    go: [LS, "use " + JT, "use " + SC2, "use " + AH, LE], a: ["創世竜", "創世竜", "=＋6", "=" + F, "=スコーピオン", "=" + X("五元", 4).join("+"), "=創世竜", "=創世竜", "=創世竜", "=創世竜", "=アトランティス", "=創世竜"] },
  { id: "sousei-4c", mine: 1, t: "神帝、完成せり・禍魂・グレートブルー・聖霊王の聖典：攻撃を何度でも", A: { battle: [{ n: JN, under: [KM, "グレートブルーの海幻", SO] }], hand: [], grave: [SK2], mana: M(5), deck: 14 }, B: { deck: 12, hand: 2 }, sec: 600,
    go: [LS, "atk " + JN, LE], a: st(SK2, SK2, "効果 2", JN) },
  { id: "protocore", mine: 1, t: "プロト・コア2・危識・アイアイサー2・ミスティック：呪文を何度でも", A: { battle: [PC, PC], hand: [KI, MY], mana: [{ n: AA, tap: 1 }, { n: AA, tap: 1 }, ...M(2), ...X({ n: D, tap: 1 }, 5)], deck: 14 }, B: { deck: 12, hand: 2 }, sec: 600,
    go: [LS, "spell " + KI, "spell " + MY, "spell " + AA, "spell " + AA, LE], a: st(X("デドダム", 5).join("+"), AA + "+" + AA, "危識", MY) },
  { id: "javaranga", mine: 1, t: "ジャバランガ2・ザビ・ミラ2・ジョンジョ・ジョン：相手のクリーチャーを全部破壊", A: { battle: [JV, JV, JJ], hand: [ZQ], grave: [ZQ], mana: M(3), deck: 14 }, B: { battle: ["予言者クルト", "予言者クルト", "アクア・ガード", "青銅の鎧"], deck: 12, hand: 2 }, sec: 600,
    go: ["put " + ZQ], a: [JV + "+" + JJ, ...JX(0), ...JX(1), LS, ...JX(1), LE] },
  // 12-30：タダの呪文（アカシック3）で、墓地と手札を行き来する形
  { id: "gakko-hd2", mine: 1, t: "アカシック3・学校男3・H.D.2.：相手の山札−2", A: { battle: ["完全水中要塞 アカシック3"], hand: [GO, GO, HD], grave: [GO], mana: M(2), deck: 14 }, B: { deck: 13, hand: 2 }, sec: 600,
    go: [LS, "spell " + HD, "spell " + GO, "spell " + GO, LE], a: ["相手", "/グランセクト/", HD, "/ヘドリアン/", GO + "+" + GO] },
];
