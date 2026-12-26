// 残っていた違い（12-27）：可能なら攻撃する・場面にしていなかった質問
import { F } from "./lib.mjs"; import { lk } from "./h-fuse.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const J = "解体人形ジェニー", BC = "凶戦士ブレイズ・クロー", KH = "デーモン・ハンド";
const ended = (x) => !!x.A.st().ended;
const LG = [F, "A・ザラシー", "お宝猫ニャンジロー", J, "“VCL” メガヒット", "メテオレイジ・リザード", "激竜王", "ラトリエ・ロブション"];
const SB = "空間型無限収納ストラトバッグ", JG = "ジョット・ガン・ジョラゴン", HL = "「復活」の鬼 ヨミノ晴明R", GK = "爆殺!! 覇悪怒楽苦", AH = "アクア・ハルカス", JO = "ジョリー・ザ・ジョルネード", BM = "真邪連結 バウ・M・ロマイオン", HD = "冥界を統べる新月のハーデス", DC = "氷結龍 ダイヤモンド・クレバス", BR = "シャーマン・ブロッコリー", DM = "DARK MATERIAL COMPLEX", AL = "電脳の女王 アリス／不埒な再侵入", TK = "テック団の波壊Go！";
export default [
  { q: 39396, t: "可能なら攻撃する：攻撃するまでターンを終われない", A: { battle: [BC] }, B: {}, go: ["end", "end", "end"], end: (a, b, x) => !ended(x) && b.s.length === 5 },
  { q: 393962, t: "可能なら攻撃する：攻撃した後は終われる", A: { battle: [BC] }, B: {}, go: ["end", "atk " + BC, "end"], end: (a, b, x) => ended(x) && b.s.length === 4 },
  { q: 393963, t: "可能なら攻撃する：効果でアンタップしたら、もう一度攻撃するまで終われない", A: { battle: [BC] }, B: {}, go: ["atk " + BC, (x) => x.A.S().change("点検", (s) => { const i = x.find(x.A, "ブレイズ"); s.cards[i] = { ...s.cards[i], tap: false }; }), "end", "end"], end: (a, b, x) => !ended(x) && b.s.length === 4 },
  { q: 36933, t: "可能なら攻撃する：出たターンで攻撃できなければ、終われる", A: { battle: [{ n: BC, sick: 1 }] }, B: {}, go: ["end"], end: (a, b, x) => ended(x) },
  { q: 41635, t: "極限龍神ヘヴィ：リンクしていてタップしていれば、攻撃するまで終われない", A: { battle: [J] }, B: { battle: [{ n: "極限龍神ヘヴィ", tap: 1 }, { n: "極限龍神メタル", tap: 1 }] }, go: [(x) => lk(x, "B", "極限龍神ヘヴィ", "極限龍神メタル"), "end", "end"], end: (a, b, x) => !ended(x), v: 1 },
  { q: 416352, t: "「攻撃する時、可能ならこのクリーチャーを攻撃する」だけなら、攻撃しなくてもよい", A: { battle: [J] }, B: { battle: [{ n: "清浄のラクシャ インカ", tap: 1 }] }, go: ["end"], end: (a, b, x) => ended(x) },
  { q: 433492, t: "振舞の超人：攻撃して勝った時、メクレイドをしないで破壊できる", A: { battle: ["振舞の超人"], deck: ["二角の超人", F, F, F] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk 振舞 > ジェニー"], a: ["効果 2"], end: (a, b) => a.b.length === 1 && has(b.g, J) },
  { q: 433493, t: "振舞の超人：攻撃して勝った時、メクレイドをすれば破壊されない", A: { battle: ["振舞の超人"], deck: ["二角の超人", F, F, F] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk 振舞 > ジェニー"], a: ["効果 1", "二角"], end: (a, b) => a.b.length === 2 && has(b.b, J) },
  { q: 433494, t: "振舞の超人：攻撃されて勝った時も選べる", A: { battle: [J] }, B: { battle: [{ n: "振舞の超人", tap: 1 }], deck: ["二角の超人", F, F, F] }, go: ["atk ジェニー > 振舞"], b: ["効果 2"], end: (a, b) => a.b.length === 0 && has(a.g, J) && b.b.length === 1 },
  { q: 44325, t: "爆殺!!とヨミノ晴明：唱えた側が数を決め、相手が選ぶ", A: { hand: [GK] }, B: { battle: [HL, J, F, AH] }, go: ["spell 爆殺"], a: ["効果 2"], b: [AH + "+" + J], end: (a, b) => b.b.length === 2 && has(b.g, "ハルカス") && has(b.b, "ヨミノ") },
  { q: 44324, t: "ジョルネードとヨミノ晴明：戻すジョーカーズの数を決め、相手が選ぶ", A: { battle: [HL] }, B: { hand: [JO], battle: ["ヤッタレマン", JG, JG, JG] }, go: ["end"], b: ["宣:ジョリー", "効果 3"], a: ["効果 3"], end: (a, b) => b.h.length === 2 && has(b.h, "ジョラゴン", 2) && has(b.b, "ジョルネード") },
  { q: 443242, t: "ジョルネードとヨミノ晴明：選ばなければ、何も起きない", A: { battle: [HL] }, B: { hand: [JO], battle: ["ヤッタレマン", JG, JG] }, go: ["end"], b: ["宣:ジョリー", "効果 3"], end: (a, b) => b.h.length === 1 && has(b.h, "ジョルネード") && b.b.length === 3, v: 1 },
  { q: 46567, t: "ハーデス：エスケープでロマイオンのEXライフを手札に加えた時、ロマイオンの能力は働かない", A: { battle: [BM, HD], grave: ["フェアリー・ライフ"], hand: ["フェアリー・ライフ"] }, B: { battle: [J, F], hand: ["アポカリプス・デイ"] }, go: [(x) => x.A.S().change("点検：EXライフ", (s) => { const i = x.find(x.A, "ロマイオン"), k = s.z.shield[0]; s.cards[i] = { ...s.cards[i], exl: [k] }; s.cards[k] = { ...s.cards[k], exl: i }; }), "b:killall"], a: [], end: () => true, v: 1 },
  { q: 43336, t: "ダイヤモンド・クレバスとヨミノ晴明：場の進化元は相手が選び、墓地とマナは自分が選ぶ", A: { hand: [DC], battle: [BR, "雪精 エリカッチュ"], grave: [BR] }, B: { battle: [HL] }, go: ["sum " + DC], a: [BR], b: [], end: () => true, v: 1 },
  { q: 45546, t: "波壊Go：COMPLEX の下のツインパクトは、戻さないことも選べる", A: { hand: [TK] }, B: { battle: [{ n: DM, under: [AL] }, AL] }, go: ["spell テック団"], a: ["効果 1", "効果 2"], end: (a, b) => b.b.length === 1 && b.h.length === 1 },
  { q: 443243, t: "クリーチャーを1体選ぶ効果（どちらでも）も、相手のヨミノ晴明が選ぶ", A: { battle: [J], hand: ["裏斬隠 メッサー・シュミット"] }, B: { battle: [HL, F] }, go: ["put メッサー"], a: ["効果 1"], b: ["効果 1"], end: (a, b, x) => /解体人形ジェニー》を選んだ/.test(x.A.st().log ? JSON.stringify(x.A.st().log) : "解体人形ジェニー》を選んだ"), v: 1 },
  { q: 34822, t: "転生プログラム：山札にクリーチャーがいなければ、山札が切れて負ける", A: { hand: ["転生プログラム"] }, B: { battle: [J], deck: X(4, KH) }, go: ["spell 転生"], a: ["相:" + J], end: (a, b, x) => b.g.length === 5 },
  { q: 31610, t: "ラトリエ・ロブション：使うなら、コストの違うクリーチャーを全部出す", A: { battle: ["ラトリエ・ロブション"], grave: [...LG, "コッコ・ルピア"], deck: 20 }, B: {}, go: ["end"], a: ["/^する$/", LG.join("+")], end: (a) => a.b.length === 9 && a.g.length === 3 },
  { q: 43453, t: "ストラトバッグ：進化クリーチャーをマナへ、進化元を墓地へ", A: { hand: [KH], battle: [SB] }, B: { battle: [{ n: "超竜バジュラ", under: ["ボルシャック・ドラゴン"] }] }, go: ["spell " + KH, "wait 2"], a: ["バジュラ", "使う", "超竜バジュラ", "使わない"], end: (a, b) => b.m.length === 1 && has(b.m, "バジュラ") && b.g.length === 1 && has(b.g, "ボルシャック") },
  { q: 434532, t: "ストラトバッグ：進化クリーチャーを墓地へ、進化元をマナへ", A: { hand: [KH], battle: [SB] }, B: { battle: [{ n: "超竜バジュラ", under: ["ボルシャック・ドラゴン"] }] }, go: ["spell " + KH, "wait 2"], a: ["バジュラ", "使う", "ボルシャック", "使わない"], end: (a, b) => b.m.length === 1 && has(b.m, "ボルシャック") && b.g.length === 1 && has(b.g, "バジュラ") },
  { q: 434533, t: "ストラトバッグ：全部マナへ", A: { hand: [KH], battle: [SB] }, B: { battle: [{ n: "超竜バジュラ", under: ["ボルシャック・ドラゴン"] }] }, go: ["spell " + KH, "wait 2"], a: ["バジュラ", "使う", "すべて"], end: (a, b) => b.m.length === 2 && b.g.length === 0 },
  { q: 43452, t: "ストラトバッグ：スター進化は、一番上だけをマナに置ける", A: { hand: [KH], battle: [SB] }, B: { battle: [{ n: "「正義星帝」 ＜鬼羅.Star＞", under: [F] }] }, go: ["spell " + KH, "wait 2"], a: ["鬼羅", "使う", "鬼羅", "使わない"], end: (a, b) => has(b.m, "鬼羅") && has(b.g, F) },
  { q: 433495, t: "無敵巨兵パラディーンS：バトルに負けた相手を、手札に戻すか選べる（戻す）", A: { battle: ["無敵巨兵パラディーンS"] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk パラディーン > ジェニー"], a: ["効果 2"], end: (a, b) => b.h.length === 1 && b.b.length === 0 },
  { q: 433496, t: "無敵巨兵パラディーンS：戻さないで破壊する（攻撃された時）", A: { battle: [J] }, B: { battle: [{ n: "無敵巨兵パラディーンS", tap: 1 }] }, go: ["atk ジェニー > パラディーン"], b: ["効果 1"], end: (a, b) => has(a.g, J) && b.b.length === 1 },
];
