// 読んだだけだった質問を動かす（19）：昔のカードの使い方
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, CB = "神羅カリビアン・ムーン", JU = "聖霊左神ジャスティス", AJ = "アクア・ジャック", BZ = "凶戦士ブレイズ・クロー", TV = "光牙忍ライデン";
export default [
  { q: 36804, t: "ピクシー・ライフ：マナに置いた無色カードをそのまま手札に戻せる", A: { hand: ["ピクシー・ライフ"], deck: ["ジョット・ガン・ジョラゴン", F] }, go: ["spell ピクシー"], a: ["ジョラゴン"], end: (a) => (console.log(a.h, a.m), has(a.h, "ジョラゴン") && a.m.length === 0), v: 1 },
  { q: 36920, t: "ロビー・スパイラル：アンタップが1体だけなら、その1体を戻す", A: { hand: ["月面ロビー・スパイラル"] }, B: { battle: [J, { n: BS, tap: true }] }, go: ["spell 月面"], b: [J], end: (a, b) => (console.log(b.b, b.h), b.h.length === 1 && b.b.length === 1), v: 1 },
  { q: 36224, t: "アクア・ジャック：シンパシーで3マナで出しても、連鎖はコスト5で見る", A: { battle: ["アクア・ジャック", "アクア・ジャック"], hand: [AJ], mana: X(3, AH), deck: ["アクア・ツバメガエシ", F] }, ...PM, go: ["use " + AJ], a: ["シンパシー", "ツバメガエシ"], end: (a) => (console.log(a.b, a.L), a.b.length === 4), v: 1 },
  { q: 36083, t: "ゴエモンキー：マナ爆誕を持つカードは、どちらのコストでも召喚できる", A: { hand: ["蛇手の親分ゴエモンキー！"], mana: ["馬番の騎手 アリマ＆キッカ", LF, LF, LF] }, ...PM, go: ["put 蛇手", "zuse 馬番 > マナ爆誕"], end: (a) => (console.log(a.b, a.m, a.L), a.b.length === 2), v: 1 },
  { q: 36084, t: "ゴエモンキー：マナのG・ゼロ持ちを、条件を満たしていればコストなしで召喚できる", A: { battle: X(3, BS), hand: ["蛇手の親分ゴエモンキー！"], mana: ["弾丸超邪 クロスファイア"] }, ...PM, go: ["put 蛇手", "zuse 弾丸 > G・ゼロ"], end: (a) => (console.log(a.b, a.m, a.L), has(a.b, "クロスファイア")), v: 1 },
  { q: 35874, t: "カリビアン・ムーン：相手のアルカディアスがいれば、光以外の呪文は唱えられない", A: { battle: [CB] }, B: { battle: ["聖霊王アルカディアス"], grave: [LF] }, go: ["atk " + CB], a: [LF], end: (a, b) => (console.log(a.m, b.m, b.g), b.m.length === 0 && a.m.length === 0), v: 1 },
  { q: 35873, t: "カリビアン・ムーン：呪文の「相手」は、呪文の持ち主", A: { battle: [CB] }, B: { grave: ["ゴースト・タッチ"], hand: [F, F] }, go: ["atk " + CB], a: ["ゴースト"], end: (a, b) => (console.log(a.h, b.h, b.g, b.d.slice(-1), a.L), true), v: 1 },
  { q: 35142, t: "ソーラー・チャージャー：選んだクリーチャーを、終わりにアンタップ", A: { battle: [BS, { n: J, tap: true }], hand: ["ソーラー・チャージャー"] }, go: ["spell ソーラー", "end"], a: [J, YES], end: (a) => (console.log(a.b, a.m), a.b.every((n) => !n.startsWith("↷")) && a.m.length === 1), v: 1 },
  { q: 36905, t: "ジャッキー：相手はコストを支払って呪文を唱えられない（コストなしなら唱えられる）", A: { hand: [LF], mana: X(9, LF) }, B: { battle: ["無限皇 ジャッキー"] }, ...PM, go: ["use " + LF], end: (a) => (console.log(a.m.length, a.h, a.L), a.h.length === 1 && a.m.length === 9), v: 1 },
  { q: 36698, t: "アイネスガゼル：コスト7以上を見せれば2少ない（1枚だけ）", A: { hand: ["風迅の精霊アイネスガゼル", "偽りの王 ナンバーナイン／歓喜の歌", "偽りの王 ナンバーナイン／歓喜の歌"], mana: X(5, F) }, ...PM, go: ["use 風迅"], a: ["ナンバーナイン"], end: (a) => (console.log(a.b, a.h, a.L), a.b.length === 1), v: 1 },
  { q: 36559, t: "大喰の超人：タップしたマナは墓地へ。必要な枚数しかタップできない", A: { battle: ["大喰の超人"], hand: [LF], mana: X(4, LF) }, ...PM, go: ["use " + LF], a: [], end: (a) => (console.log(a.m, a.g, a.L), true), v: 1 },
  { q: 36539, t: "火の子祭：山札1枚なら、それをマナに置いて負ける", A: { hand: ["フェアリーの火の子祭"], deck: [LF] }, go: ["spell フェアリーの火"], a: [LF], end: (a) => (console.log(a.m, a.d, a.L), a.d.length === 0), v: 1 },
  { q: 36529, t: "ポンズ：パワーが6000以上になれば、どんな理由でもW・ブレイカー", A: { battle: ["ポンズ・DE・オイシイタケ"] }, go: [fx("A", [{ k: "grant", target: "all", f: {}, until: "turn", power: 4000, kws: [], text: "+4000" }]), "atk ポンズ"], end: (a, b) => (console.log(b.s.length, a.b), b.s.length === 3), v: 1 },
  { q: 36425, t: "お清めトラップ：1枚も選ばなければ、相手の山札はそのまま", A: { hand: ["お清めトラップ"] }, B: { grave: [], deck: [J, F, BS] }, go: ["spell お清め"], end: (a, b) => (console.log(b.d), b.d.join() === [J, F, BS].join()), v: 1 },
  { q: 36274, t: "陰陽の舞：マナ爆誕0で、コストなしで召喚し、自然のカードを墓地へ", A: { mana: ["陰陽の舞", LF] }, ...PM, go: ["zuse 陰陽"], a: [LF], end: (a) => (console.log(a.b, a.m, a.g, a.L), a.b.length === 1 && a.g.length === 1), v: 1 },
  { q: 362742, t: "陰陽の舞：手札から出した時は、マナのカードを墓地に置かない", A: { hand: ["陰陽の舞"], mana: [LF] }, go: ["put 陰陽"], end: (a) => (console.log(a.b, a.m, a.g), a.b.length === 1 && a.m.length === 1), v: 1 },
  { q: 36282, t: "ガガマル：マナ爆誕のコストを2少なく", A: { battle: ["大地幻獣ガガマル"], mana: ["馬番の騎手 アリマ＆キッカ", LF] }, ...PM, go: ["zuse 馬番"], end: (a) => (console.log(a.b, a.m, a.L), a.b.length === 2), v: 1 },
  { q: 36223, t: "アマテラス・セラフィナ：コスト合計4以下で好きな数。唱えなければならない", A: { hand: ["光器アマテラス・セラフィナ"], deck: ["ゴースト・タッチ", "ゴースト・タッチ", F, F] }, B: { hand: [F, F, F] }, go: ["put 光器アマ"], a: ["ゴースト・タッチ+ゴースト・タッチ"], end: (a, b) => (console.log(a.g, b.h, b.g, a.L), b.h.length === 1), v: 1 },
  { q: 36207, t: "イロハス：自分の火の呪文で「お互いのクリーチャーを選ぶ」時は自分のイロハスを選べる", A: { hand: ["クライシス・ボーラー"], battle: ["滅炎の精霊イロハス"] }, B: { battle: ["滅炎の精霊イロハス"] }, go: ["spell クライシス"], end: (a, b) => (console.log(a.b, b.b, a.L), true), v: 1 },
  { q: 36970, t: "カツキングMAX：マナから召喚する時、そのクリーチャー自身もタップして払える", A: { battle: ["無敵剣 カツキングMAX"], mana: [BZ] }, ...PM, go: ["zuse " + BZ], end: (a) => (console.log(a.b, a.m, a.L), has(a.b, BZ) && !a.b.some((n) => n.startsWith("↷"))), v: 1 },
  { q: 368832, t: "ミステリー・キューブ：クリーチャーでなければ、必ずマナに置く", A: { hand: ["ミステリー・キューブ"], deck: X(5, LF) }, go: ["spell ミステリー"], end: (a) => (console.log(a.m, a.g, a.d.length), a.m.length === 1 && a.d.length === 4), v: 1 },
  { q: 360842, t: "ゴエモンキー：マナからもJ・O・Eで召喚でき、ターンの終わりに破壊", A: { hand: ["蛇手の親分ゴエモンキー！"], mana: ["どうだいジンセー"] }, ...PM, go: ["put 蛇手", "zuse どうだい > J・O・E", "end"], end: (a) => (console.log(a.b, a.g, a.L), a.L.some((l) => /J・O・E.*コスト1/.test(l)) && no(a.b, "どうだい")), v: 1 },
];
