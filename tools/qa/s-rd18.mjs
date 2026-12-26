// 読んだだけだった質問を動かす（18）：昔の能力の使い方（フォートE・ソウルシフト・サイクロン・侍流・リサイクル・シンパシー・ランチャーE・マナ爆誕）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, VA = "ビクトリー・アップル", OP = "アウトロー・ペッパー", KG = N("ケンゴウグレンオー 〜天地鳴動〜"), WK = N("ワンケングレンオー 〜全速前進〜"), TB = "アクア・ツバメガエシ", ZN = "グランドクロス・斬鉄・ドラゴン", IA = "インパクト・アブソーバー", RD = "連唱 フェアリー・ダブルライフ", BC = "ブラッディ・サイクロン", AL = "アーク・リンク・スパーク";
export default [
  { q: 37604, t: "フォートE：何体タップしても1回だけ", A: { hand: [VA], mana: [OP, OP], grave: [J, J] }, ...PM, go: ["use " + VA], a: [J], end: (a) => (console.log(a.b, a.m, a.g, a.L), a.g.length === 1 && a.m.length === 8 && a.g.length === 1), v: 1 },
  { q: 37601, t: "フォートE：指定の種族をタップしていなければ働かない", A: { hand: [VA], mana: [LF, LF], grave: [J] }, ...PM, go: ["use " + VA], end: (a) => (console.log(a.m, a.g), a.g.length === 1 && a.m.length === 2), v: 1 },
  { q: 376012, t: "フォートE：コストを支払わずに出した時は働かない", A: { hand: [VA], mana: [OP, OP], grave: [J] }, go: ["put " + VA], end: (a) => (console.log(a.m, a.g), a.g.length === 1), v: 1 },
  { q: 37554, t: "ソウルシフト：進化元のコスト分少なくなる（10−5＝5）", A: { battle: [WK], hand: [KG], mana: X(5, BS) }, ...PM, go: ["use " + KG], a: ["ワンケン"], end: (a) => (console.log(a.b, a.m, a.L), a.b.length === 1 && a.b[0].startsWith("ケンゴウ") && a.m.filter((n) => n.startsWith("↷")).length === 5), v: 1 },
  { q: 37514, t: "サイクロン：直前に召喚していれば、効果のあと手札に戻る", A: { hand: ["凶戦士ブレイズ・クロー", BC] }, go: ["sum 凶戦士", "spell " + BC], a: ["凶戦士"], end: (a) => (console.log(a.h, a.g, a.L), has(a.h, "サイクロン")), v: 1 },
  { q: 375142, t: "サイクロン：直前に召喚していなければ墓地へ", A: { battle: ["凶戦士ブレイズ・クロー"], hand: [BC] }, go: ["spell " + BC], a: ["凶戦士"], end: (a) => (console.log(a.h, a.g), has(a.g, "サイクロン")), v: 1 },
  { q: 37494, t: "侍流ジェネレート：手札のクロスギアを1枚、支払わずに出す（クロスはされない）", A: { hand: [TB, IA] }, go: ["put " + TB], a: [IA], end: (a) => (console.log(a.b, a.h), a.b.length === 2 && a.b.every((n) => !n.includes("{"))), v: 1 },
  { q: 37495, t: "侍流ジェネレートで出したクロスギアで、斬鉄の「クロスギアを出した時」が働く", A: { battle: [ZN], hand: [TB, IA] }, B: { battle: ["アクア・ガード"] }, go: ["put " + TB], a: [IA, "アクア・ガード"], end: (a, b) => (console.log(a.b, b.b), b.b.length === 0), v: 1 },
  { q: 37481, t: "クロスギア：別のクリーチャーに移す時も、コストをもう一度払う", A: { battle: [BS, { n: J, gear: [IA] }], mana: X(5, BS) }, ...PM, go: ["wait 0.1"], end: (a) => (console.log(a.b), true), v: 1 },
  { q: 37222, t: "リサイクル：指定のコスト（自然の3）で墓地から唱え、唱えた後は山札の下へ", A: { grave: [RD], mana: X(8, LF) }, ...PM, go: ["zuse 連唱"], end: (a) => (console.log(a.m, a.g, a.d.slice(-1), a.L), a.m.length === 10 && a.g.length === 0 && has(a.d.slice(-1), "連唱")), v: 1 },
  { q: 37536, t: "シンパシー：1体につき1（種族2つのうちどちらか）", A: { battle: ["光牙忍ライデン", "定めの月を待つセイジャ"], hand: [AL], mana: X(2, "予言者クルト") }, B: { battle: [J, BS] }, ...PM, go: ["use " + AL], end: (a, b) => (console.log(a.L, b.b), a.L.some((l) => /マナ2枚/.test(l))), v: 1 },
  { q: 37477, t: "マナ爆誕：マナでタップされたカード自身も、アンタップで場に出る", A: { mana: ["馬番の騎手 アリマ＆キッカ", LF, LF, LF] }, ...PM, go: ["zuse 馬番"], end: (a) => (console.log(a.b, a.m, a.L), a.b.length === 1 && !a.b[0].startsWith("↷") && a.m.length === 3), v: 1 },
  { q: 37475, t: "マナ爆誕のコストも、召喚コストの軽減が働く", A: { battle: ["フィーバー・ナッツ"], mana: ["馬番の騎手 アリマ＆キッカ", LF, LF] }, ...PM, go: ["zuse 馬番"], end: (a) => (console.log(a.b, a.m, a.L), a.b.length === 2), v: 1 },
  { q: 37185, t: "ザ＝デッドマン：5色を1枚ずつ、合計5枚タップして使う（多色も1枚は1枚）", A: { battle: ["龍覇 ザ＝デッドマン"], hand: ["偽りの王 ナンバーナイン／歓喜の歌"], mana: ["予言者クルト", "アクア・ハルカス", J, BS, LF] }, ...PM, go: ["use 偽りの王"], a: ["効果 2"], end: (a) => (console.log(a.b, a.m, a.L), true), v: 1 },
  { q: 37556, t: "連鎖：コストが同じなら出せない", A: { hand: ["エイエイオー"], deck: ["偽りの王 ナンバーナイン／歓喜の歌", F, F] }, go: ["put エイエイオー"], end: (a) => (console.log(a.b, a.d), a.b.length === 1 && a.d.length === 3), v: 1 },
  { q: 376013, t: "フォートEが2つ：ドラゴンだけタップしたら、2つ目だけ働く", A: { hand: [VA], mana: ["緑神龍グレガリゴン", "緑神龍グレガリゴン"], grave: [J] }, ...PM, go: ["use " + VA], a: X(3, "緑神龍グレガリゴン"), end: (a) => (console.log(a.b, a.m, a.g, a.h, a.L), a.g.length === 1 && a.h.length === 1), v: 1 },
];
