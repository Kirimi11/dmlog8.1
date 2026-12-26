// 複雑な処理・環境：敗北・山札切れ（4）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", AQ = "アクア・サーファー", MU = "無頼勇騎ゴンタ";
const KEN = "ケンゲキオージャ 〜究極火焔〜", HK = "勝利龍装 クラッシュ“覇道”", WIN = "/勝ち|勝つ|勝利し/";
const r1 = (P) => { const r = P.S().vsResultRef.current; return !r ? "-" : r.win ? "win" : "lose"; }, R = (x) => `${r1(x.A)}/${r1(x.B)}`;
const WINA = (a, b, x) => R(x) === "win/lose", LOSE = (a, b, x) => R(x) === "lose/win", NONE = (a, b, x) => R(x) === "-/-";
const kn = (P, n = 1) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
const V3 = ["勝利のガイアール・カイザー", "勝利のプリンプリン", "勝利のリュウセイ・カイザー"], ORE = "唯我独尊ガイアール・オレドラゴン";
const T3 = ["頂上の王龍 ヴィル・ド・テラ", "頂上の精霊 ミラクルスZ", "頂上龍素 サイクリタ"], VOL = "ヴォルグ・イソレイト";
export default [
  { q: 40899, t: "アカシック・パラレル（究極銀河ユニバース）：侵略で下に置かれたら、墓地に置いても勝てない", A: { battle: [{ n: "アカシック・パラレル" }], hand: ["革命類侵略目 パラスキング"] }, B: { battle: ["究極銀河ユニバース"] }, go: ["b:wait 1", "end", "b:end", "wait 3", "atk 究極銀河"], a: ["究極銀河", "/侵略/", "革命類", "究極銀河", OK, "アカシック"], end: (a, b, x) => some(a.b, "パラスキング") && NONE(a, b, x), v: 1 },
  { q: 40895, t: "アカシック・パラレル（オレドラゴン）：コスト3以下のセルとして選べない", A: { hand: ["ボルシャック・スーパーヒーロー／超英雄タイム"] }, B: { battle: [{ n: ORE, cp: 1 }] }, go: ["spell 超英雄タイム"], end: (a, b) => b.b.length === 1 && some(b.b, "オレドラゴン"), v: 1 },
  { q: 34397, t: "蛮触礼亞の覇道とシン・ガイギンガ：お互いの追加ターンが残る", A: { hand: ["“必駆”蛮触礼亞", HK] }, B: { battle: ["シン・ガイギンガ"] }, go: ["spell “必駆”"], a: ["覇道", "ガイギンガ"], end: (a, b, x) => /追加/.test(x.B.st().log || x.all) || !!x.B.st().xturn, v: 1 },
  { q: 32407, t: "ヤドックとリュウセイ：マナに置かれた覇道は、ターンの終わりに破壊されない", A: { hand: ["“必駆”蛮触礼亞", HK], mana: X(4, F) }, B: { battle: ["獣軍隊 ヤドック", V3[2]] }, go: ["spell “必駆”", "end"], a: ["覇道"], end: (a) => a.m.filter((c) => c.includes("覇道")).length === 1 && !some(a.g, "覇道"), v: 1 },
  { q: 35987, t: "ケンゲキオージャ：相手のスレイヤー（自分の効果で得た）で破壊されたら勝つ", A: { battle: [F] }, B: { battle: [{ n: KEN, tap: 1 }] }, go: [(x) => x.A.S().change("点検：スレイヤー", (s) => (s.tmp = [...(s.tmp || []), { id: s.z.battle[0], text: "スレイヤー", until: "turn", power: 0, kws: ["スレイヤー"], bplus: 0 }])), "wait 1", "atk ク > ケンゲキ"], end: (a, b, x) => LOSE(a, b, x), v: 1 },
  { q: 34850, t: "イノスの上のユニバース：ビックリ・イリュージョンで種族を足しても、下のカードはフェニックスにならない", A: { battle: [{ n: "究極銀河ユニバース", under: ["無垢なる大剣士イノス"] }], hand: ["ビックリ・イリュージョン"] }, B: {}, go: ["spell ビックリ", "atk 究極銀河"], a: ["フェニックス", OK, "イノス"], end: (a, b, x) => has(a.g, "イノス") && NONE(a, b, x), v: 1 },
  { q: 37243, t: "火・闇・自然の侵略を続けて：1つ目を重ねて文明が変われば、ほかは手札に残る", A: { battle: [V3[0]], hand: ["轟く侵略 レッドゾーン", "革命類侵略目 パラスキング"] }, B: { battle: [F] }, go: ["atk 勝利のガイアール"], a: ["/侵略/", "轟く侵略"], end: (a) => some(a.b, "レッドゾーン"), v: 1 },
  { q: 46591, t: "ワルドバロム：イソレイト6th（3枚）とバロメアレディ2体の上なら、5枚以上", A: { battle: [T3[1], T3[2], "魔令嬢バロメアレディ", "魔令嬢バロメアレディ"], hyper: [T3[0]], hand: ["悪魔世界ワルドバロム"], mana: X(8, "天災 デドダム") }, opt: { payMana: true }, B: { hand: [F, F] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hyper", n: 1, upTo: false, may: false, to: "battle", f: {} }]), "sum 悪魔世界"], a: ["ヴィル・ド・テラ", "ヴォルグ+バロメア+バロメア"], end: (a, b, x) => b.h.length === 0 && !!(x.A.st().mz0 || x.B.st().mz0), v: 1 },
  { q: 45097, t: "ザビ・ミラ：3体でリンクした後にガロウズ・セブを出せる", A: { battle: X(4, F), hand: ["復活の祈祷師ザビ・ミラ"], hyper: [...T3, "ガロウズ・セブ・カイザー"] }, B: {}, go: ["put 復活の祈祷師"], a: ["ク+ク+ク+ク", "ヴィル・ド+ミラクルスZ+サイクリタ+ガロウズ"], end: (a, b, x) => some(a.b, VOL) && some(a.b, "ガロウズ"), v: 1 },
  { q: 40614, t: "極限龍神メタル：Volzeos-Balamordのセルは選べない", A: { hand: ["極限龍神メタル"] }, B: { battle: ["Volzeos-Balamord"] }, go: ["put 極限龍神"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 36064, t: "トルネードシヴァXX：選んだ2体をバトルさせ、小さい方が破壊される", A: { battle: ["爆竜トルネードシヴァXX"] }, B: { battle: [DR, F] }, go: ["atk 爆竜トルネード"], a: ["相手のクリーチャー2体", "ボルシャック+ク", OK], end: (a, b) => (b.b.length === 1 && some(b.b, DR)), v: 1 },
  { q: 36543, t: "プリンプリンの+2000は、リンクした後も引き継ぐ", A: { battle: [V3[1], V3[2]], hyper: [V3[0]] }, B: {}, go: [(x) => x.A.S().change("点検：+2000", (s) => (s.tmp = [...(s.tmp || []), { id: s.z.battle[0], text: "+2000", until: "turn", power: 2000, kws: [], bplus: 0 }])), (x) => x.fx(x.A, [{ k: "pick", from: "hyper", n: 1, upTo: false, may: false, to: "battle", f: {} }])], a: ["ガイアール"], end: (a, b, x) => a.b.length === 1 && some(a.b, "オレドラゴン") && (x.A.st().tmp || []).some((t) => t.id === x.A.z().battle[0] && t.power === 2000), v: 1 },
  { q: 40676, t: "テクノローバル同士：ターン・プレイヤーが先に使い、相手の方は使えない", A: { battle: ["凶戦士ブレイズ・クロー", "終獣縫合 テクノローバル"] }, B: { battle: [{ n: "凶戦士ブレイズ・クロー", tap: 1 }, "終獣縫合 テクノローバル"] }, go: ["atk 凶戦士 > 凶戦士"], end: (a, b) => a.b.length === 2 && b.b.length === 1 && some(b.b, "テクノローバル"), v: 1 },
  { q: 40676.1, t: "テクノローバル：攻撃した側が使わなければ、守る側が使える", A: { battle: ["凶戦士ブレイズ・クロー", "終獣縫合 テクノローバル"] }, B: { battle: [{ n: "凶戦士ブレイズ・クロー", tap: 1 }, "終獣縫合 テクノローバル"] }, go: [(x) => { x.A.w.__dmAsk = () => false; }, "atk 凶戦士 > 凶戦士"], end: (a, b) => a.b.length === 1 && b.b.length === 2, v: 1 },
  { q: 48918, t: "スーパーガードマン：攻撃がブロックされた時も、タップしてかわりにバトルできる", A: { battle: ["凶戦士ブレイズ・クロー", "爆龍羅王 ゴリナボルト"] }, B: { battle: ["アクア・ガード"], shield: 5 }, go: ["atk 凶戦士"], b: ["アクア・ガード"], end: (a, b) => b.b.length === 0 && a.b.length === 2 && some(a.b, "↷爆龍羅王") && b.s.length === 5, v: 1 },
];
