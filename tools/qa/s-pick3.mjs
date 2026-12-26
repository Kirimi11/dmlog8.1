// 残り：選び方（3）：日付のない古い質問
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DD = "天災 デドダム", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]);
const tapd = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return id != null && !!s.cards[id].tap; };
const MR = "深淵の壊炉 マーダン＝ロウ", DC = "アクア特攻兵 デコイ", AQ = N("アクア少年"), stack = (P, z, k = 1) => (x) => x[P].S().change("点検：盾を重ねる", (s) => { const [a, ...r] = s.z[z]; const u = r.slice(0, k); s.z[z] = s.z[z].filter((i) => !u.includes(i)); s.cards[a] = { ...s.cards[a], under: u }; });
export default [
  { q: 45058, t: "マーダン＝ロウ：ユスティーツァの「自分のドラゴンが出た時」も使える", A: { battle: [MR, J, J] }, B: { battle: [F], grave: [N("断影龍")] }, go: ["atk 深淵の"], a: ["ユスティーツァ", "ユスティーツァ", "クルト"], end: (a, b) => !has(b.b, F), v: 1 },
  { q: 38039, t: "ウォズレック：自分の墓地から2枚", A: { hand: [N("サイバー・K・ウォズレック")], grave: [LF, LF] }, go: ["put サイバー"], a: ["ライフ+ライフ"], end: (a) => a.m.length === 2 && a.g.length === 0, v: 1 },
  { q: 37409, t: "オルトロス：3文明がそろえば、ほかの文明も含められる", A: { hand: [N("豪獣王")], battle: [F, "否男", BS, AQ] }, go: ["put 豪獣王"], a: ["クルト+否男+ボルシャック+アクア少年"], end: (a) => a.b.length === 1, v: 1 },
  { q: 37312, t: "カツ∞キング：選ばれないブロッカーも破壊（選ばない）", A: { hand: [N("カツ∞ キング").includes("カツ") ? "激流剣砲 カツ∞キング" : ""] }, B: { battle: [N("ティグヌス"), N("オレオレ")] }, go: ["put 激流"], a: ["no"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 37293, t: "ダーク・ヒドラ：自身が出た時も使える", A: { hand: ["凶星王ダーク・ヒドラ"], grave: ["凶星王ダーク・ヒドラ"] }, go: ["put 凶星王"], a: ["ヒドラ"], end: (a) => has(a.h, "ヒドラ"), v: 1 },
  { q: 37288, t: "デコイ2体：どちらも選べる・ほかは選べない", A: { hand: [N("破壊者 シュトルム")] }, B: { battle: [DC, DC, J], mana: X(3, AQ) }, go: ["put 破壊者"], a: ["デコイ+デコイ"], end: (a, b) => b.b.length === 1 && has(b.b, J), v: 1 },
  { q: 37278, t: "ラスト：重なったシールドは全部山札へ・城は墓地へ", A: { hand: [N("アクア警備員")] }, B: { shield: 3 }, go: [stack("B", "shield"), "put アクア"], a: ["効果 2"], end: (a, b) => (console.log(a.h, a.s.length, b.s, b.d.length), b.s.length === 1 && b.d.length === 22), v: 1 },
  { q: 37218, t: "グルデムボウ：選んだ名前を含むカードも手札へ", A: { hand: [N("原罪の悪魔龍")], deck: [N("王・龍覇 グレンモルト"), F, F, F, F, F] }, go: ["put 原罪"], a: ["龍覇 グレンモルト"], end: (a) => (console.log(a.h, a.g), true), v: 1 },
  { q: 37192, t: "二刀流トレーニング：タップしていたら何も起こらない", A: { hand: [N("二刀流トレーニング")], battle: [{ n: BS, tap: 1 }] }, go: ["spell 二刀流"], a: ["ボルシャック"], end: (a, b, x) => tapd(x, "A", BS), v: 1 },
  { q: 37148, t: "タイガニトロ2体：1枚残し、もう一度1枚残し", A: { battle: ["爆霊魔 タイガニトロ", "爆霊魔 タイガニトロ"], mana: X(5, "否男") }, B: { hand: [F, F, F] }, go: ["end", "wait 2"], end: (a, b) => b.g.length === 2, v: 1 },
  { q: 37133, t: "ドミティウス：出したくない文明は選ばなくてよい", A: { hand: [N("ドミティウス")], deck: [N("終末の時計"), BS, F, "否男", LF, F] }, go: ["put 邪帝類"], a: ["no", "no", "否男", "ボルシャック"], end: (a) => a.b.length === 3 && !has(a.b, "クロック"), v: 1 },
  { q: 37047, t: "パルプ・フィクション：手札0枚の側は何もしない", A: { hand: [N("パルプ・フィ")] }, B: { hand: [F] }, go: ["put 双月"], end: (a, b) => a.m.length === 0 && b.m.length === 1, v: 1 },
  { q: 37038, t: "オリーブオイル：墓地が0枚でもシャッフル", A: { hand: [N("オリーブオイル")] , deck: [BS, ...X(29, F)] }, go: ["put 埋没"], a: ["/自分/"], end: (a) => a.d[0] !== BS && a.d.length === 30, v: 1 },
  { q: 37007, t: "不屈！テスタ・ロッサ：手札0枚なら1枚引くだけ", A: { hand: [N("不屈！熱血")] }, go: ["put 不屈"], a: ["効果 1", "効果 1"], end: (a) => (console.log(a.h, a.b), true), v: 1 },
  { q: 36951, t: "ターミネーター：山札5枚以下なら墓地に置かれない", A: { hand: [N("世界の果て ターミ")], deck: 4 }, go: ["put 世界"], end: (a) => a.d.length === 4 && a.g.length === 0, v: 1 },
  { q: 36884, t: "ハリケーン：タップ済みも選べて、次のターンにアンタップしない", A: { hand: [N("暴剣王邪")] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["put 暴剣王邪", "end", "wait 1"], a: ["ジェニー"], end: (a, b, x) => tapd(x, "B", J), v: 1 },
  { q: 36706, t: "ヴィルヘルム：破壊とマナで2回増やせる", A: { hand: [N("偽りの王 ヴィル")] }, B: { battle: [J], mana: 1 }, go: ["put 偽りの王"], a: ["ジェニー", YES, YES, YES, YES], end: (a, b) => a.m.length === 2 && b.g.length === 2, v: 1 },
  { q: 36679, t: "イガラーズ：対象がなくても選べて何も起きない", A: { hand: [N("イガラーズ")] }, go: ["put クリクリ"], a: ["効果 1"], end: (a) => a.b.length === 1 && a.m.length === 0, v: 1 },
  { q: 36646, t: "エンター・ザ・ショベル：墓地が0枚ならシャッフルできない", A: { hand: [N("エンター・ザ")], deck: [BS, F, F, F, F] }, go: ["put 掘削"], end: (a) => a.d[0] === BS, v: 1 },
  { q: 36554, t: "オルゼキア＋パーフェクト・マドンナ：残っても、相手は2体破壊", A: { hand: ["魔刻の斬将オルゼキア"], battle: ["光器パーフェクト・マドンナ"] }, B: { battle: [J, F] }, go: ["put 魔刻"], a: ["マドンナ"], end: (a, b) => a.b.length === 2 && b.b.length === 0, v: 1 },
  { q: 36481, t: "ガイアール・アバレ：相手のシールドがなくてもアンタップする", A: { battle: [N("ガイアール・アバレ")] }, B: { shield: 0, battle: [{ n: J, tap: 1 }] }, go: ["atk ガイアール・アバレ > ジェニー"], a: [YES, YES], end: (a, b, x) => (console.log(tapd(x, "A", "アバレ")), true), v: 1 },
  { q: 36468, t: "ハチ公：同時に捨てた2枚から、山札の別のハチ公", A: { hand: [N("ゴースト・タッチ")] }, B: { hand: [N("若頭の忠剣")], deck: [N("若頭の忠剣"), F, F, F, F] }, go: ["spell ゴースト"], b: ["効果 1", "ハチ公"], end: (a, b) => b.b.length === 1 && b.h.length === 1 && b.g.length === 0, v: 1 },
  { q: 36448, t: "無敵ング：爆音のジャックが2体でも3つまで", A: { hand: [N("無敵ング")], battle: [N("爆音の ジャック").includes("ジャック") ? "GF隊中佐 爆音のジャック" : "", "GF隊中佐 爆音のジャック"] }, go: ["put GF隊総大将"], a: ["/3つ/"], end: (a, b) => b.s.length >= 2, v: 1 },
  { q: 36427, t: "不死身のブーストグレンオー：自分で選んでもよい", A: { hand: ["キラー・クサリガマ"] }, B: { battle: ["不死身のブーストグレンオー", J] }, go: ["spell キラー"], b: ["ブースト"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 36426, t: "不死身のブーストグレンオー：選べるが破壊されない", A: {}, B: { battle: ["不死身のブーストグレンオー", J] }, go: ["kill ブースト"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 36424, t: "掘師の銀：自分だけなら自分をマナへ", A: { hand: ["掘師の銀"] }, B: { battle: [J] }, go: ["put 掘師"], end: (a, b) => a.b.length === 0 && a.m.length === 1 && b.b.length === 0, v: 1 },
  { q: 36412, t: "ABYTHEN：自分で選んだ時は、相手のマナは墓地に行かない", A: { hand: ["キラー・クサリガマ"], mana: 3 }, B: { battle: ["レッド・ABYTHEN・カイザー", J] }, go: ["spell キラー"], b: ["ABYTHEN"], end: (a, b) => a.m.length === 3 && b.b.length === 1, v: 1 },
  { q: 36412.1, t: "ABYTHEN：相手が選んだら、選んだ側のマナはすべて墓地", A: { mana: 3 }, B: { battle: ["レッド・ABYTHEN・カイザー", J] }, go: ["kill ABYTHEN"], end: (a, b) => a.m.length === 0, v: 1 },
  { q: 36336, t: "サルガス・ボウズ：闇2枚で2回、同じ獣でもよい", A: { battle: ["セブ・サルガス・ボウズ"], hand: ["否男", "否男"] }, go: [fx("A", [P("hand", "mana", {}, { n: 2 })])], a: ["否男+否男", "サルガス", "サルガス"], end: (a) => a.m.length === 2, v: 1 },
  { q: 36312, t: "ハピネス・ベル：次の自分のターンのはじめに、どのシールドでも2枚", A: { hand: ["ハピネス・ベル"] }, go: ["spell ハピネス", "end", "wait 1", "b:end", "wait 2"], end: (a) => a.s.length === 5 && a.h.length === 3, v: 1 },
  { q: 37431, t: "逆転のオーロラ：重なったシールドは、ばらばらにマナへ", A: { hand: ["逆転のオーロラ"], shield: 3 }, go: [stack("A", "shield"), "spell 逆転"], a: ["クルト+クルト"], end: (a) => a.m.length === 3 && a.s.length === 0, v: 1 },
];
