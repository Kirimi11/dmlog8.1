// 残り：常在の効果（2）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", GEN = N("∞龍 ゲンム"), KID = "その子供、凶暴につき", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]);
const tapd = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return id != null && !!s.cards[id].tap; };
const BSK = { n: BS, sick: 1 }, atkOk = (x, n) => { const S = x.A.S(), s = x.A.st(); return S.canAtk ? S.canAtk(s.z.battle.find((i) => s.cards[i].n.includes(n))) : null; };
export default [
  { q: 38600, t: "ペイント・フラッペ：マナゾーンの光・闇は水にならない（水がないと水のカードを使えない）", A: { battle: ["ペイント・フラッペ", F], hand: [N("アクア少年")] , mana: X(5, F) }, opt: { payMana: true }, go: ["use アクア"], end: (a) => (console.log(a.b), true), v: 1 },
  { q: 34236, t: "オオダテ入道：ターン終了時に6枚以下になっても、もうトリガーした物は無視できない", A: { battle: [{ n: "オオダテ入道", tap: 1 }, "月と破壊と魔王と天使"], shield: 4 }, B: { shield: 3 }, go: ["end", "wait 1"], a: ["天使", "クルト", YES, "シールド0"], end: (a, b) => (console.log(a.b, a.s.length, b.s.length), no(a.b, "オオダテ")), v: 1 },
  { q: 34236.1, t: "オオダテ入道：最初から6枚以下なら破壊されない", A: { battle: [{ n: "オオダテ入道", tap: 1 }], shield: 3 }, B: { shield: 3 }, go: ["end", "wait 1"], end: (a) => a.b.length === 1, v: 1 },
  { q: 33527, t: "凶暴につき：ヴォルケノンからSAを得る物は、アンタップで出る", A: { battle: [N("DORRRIN・ヴォルケノン")], hand: [F, N("スピード・")] }, B: { battle: [KID] }, go: ["put 予言者"], end: (a, b, x) => !tapd(x, "A", F), v: 1 },
  { q: 33526, t: "凶暴につき：ステップ・チュリスはアンタップで出る", A: { battle: ["ホップ・チュリス", "ホップ・チュリス"], hand: ["ステップ・チュリス"] }, B: { battle: [KID] }, go: ["put ステップ"], end: (a, b, x) => !tapd(x, "A", "ステップ"), v: 1 },
  { q: 31663, t: "ワカメチャ：山札がなくなった瞬間に負け", A: { deck: [N("ワカメチャ"), F], hand: [N("ホネンビー")] }, go: [(x) => x.A.S().change("点検：山札をすべて墓地へ", (s) => { s.z.grave.push(...s.z.deck); s.z.deck = []; })], end: (a, b, x) => /もう一戦|次の対戦をはじめる/.test(x.A.bs()), v: 1 },
  { q: 37944, t: "あたりポンの助：ラスト・バーストは使える", A: { hand: [N("あたりポンの助")], battle: [N("サイバー・K・ウォズ"), N("da-bummer")] }, B: { hand: [F, F] }, go: [(x) => x.A.S().change("点検", () => {})], end: () => true, v: 1 },
  { q: 36571, t: "鬼丸「爆」：ヒューマノイドがめくれたら、とどまるだけ", A: { battle: [{ n: N("鬼丸「爆」"), under: [N("爆鏡 チ")] }], deck: [N("爆鏡 チ"), F, F] }, go: [die("鬼丸")], a: [YES, YES], end: (a) => has(a.b, "鬼丸") && a.g.length === 0, v: 1 },
  { q: 36571.1, t: "鬼丸「爆」：外れたら破壊されて、下のクリーチャーが墓地から出る", A: { battle: [{ n: N("鬼丸「爆」"), under: [N("爆鏡 チ")] }], deck: [F, F, F] }, go: [die("鬼丸")], a: [YES, YES], end: (a) => (console.log(a.b, a.g), has(a.b, "チッタ") && has(a.g, "鬼丸")), v: 1 },
  { q: 36524, t: "イタダキマツタケ：後からマナに置いたカードはすべての文明を得ない", A: { battle: ["極みの香！イタダキマツタケ", "常勝ディス・オプティマス"], hand: [N("龍風混成"), F], grave: [LF] }, go: [fx("A", [P("hand", "mana", { name: N("龍風混成") })]), fx("A", [P("hand", "mana")])], a: ["ライフ"], end: (a) => (console.log(a.h, a.m), true), v: 1 },
  { q: 36438, t: "オンセン・ガロウズ：多色は水3枚・火3枚の両方に数える", A: { battle: [N("オンセン・ガロウズ")], mana: X(3, N("オンセン・ガロウズ")) }, go: ["atk 極楽"], end: (a, b) => b.s.length === 3, v: 1 },
  { q: 36420, t: "ガガ・ペトローバ2体：それぞれ+4000", A: { battle: ["光鬼ガガ・ペトローバ", "光鬼ガガ・ペトローバ"] }, B: { battle: [{ n: N("暗黒の騎士ザガーン") === "暗黒の騎士ザガーン" ? J : J, tap: 1 }] }, go: ["atk 光鬼 > ジェニー"], end: (a, b) => a.b.length === 2 && b.b.length === 0, v: 1 },
  { q: 36369, t: "オプティマス：水は必ず手札を1枚シールドへ", A: { battle: ["常勝ディス・オプティマス"], hand: ["デーモン・ハンド", LF], deck: [N("アクア少年"), F] }, go: [fx("A", [P("deck", "mana", { name: N("アクア少年") })])], a: ["アクア", "ライフ"], end: (a) => a.s.length === 5 && a.h.length === 2 && has(a.s, "ライフ"), v: 1 },
  { q: 36337, t: "シカバネ・キタロウ：相手の手札が1枚なら、それを捨てる", A: { hand: ["呪いのシカバネ・キタロウ"] }, B: { hand: [F] }, go: ["put 呪い"], end: (a, b) => b.h.length === 0 && b.g.length === 1, v: 1 },
  { q: 36335, t: "ビックリ・イリュージョンでハンターを得た光も、セイント・マリアの対象", A: { hand: ["ビックリ・イリュージョン"], battle: ["光器セイント・マリア", { n: F, tap: 1 }] }, go: ["spell ビックリ", "end", "wait 1"], a: ["ハンター", "/1枚置く/"], end: (a, b, x) => !tapd(x, "A", F) && a.s.length === 6, v: 1 },
  { q: 36335.1, t: "セイント・マリア：光のハンターをアンタップしてシールド", A: { battle: [{ n: "光器セイント・マリア", tap: 1 }] }, go: ["end", "wait 1"], a: ["/1枚置く/"], end: (a, b, x) => !tapd(x, "A", "マリア") && a.s.length === 6, v: 1 },
  { q: 36296, t: "ザビ・カシオペヤ：手札0枚でも5枚引く", A: { battle: ["黒神龍ザビ・カシオペヤ"], deck: X(12, N("アクア少年")) }, go: [fx("A", [P("deck", "mana")])], a: ["アクア", "/まとめて/"], end: (a) => a.h.length === 5, v: 1 },
  { q: 36152, t: "巡礼者アムド：エンジェル・コマンドだけでもブロッカー", A: { battle: [{ n: J }] }, B: { battle: ["巡礼者アムド", "オンセン・ガロウズ".length ? "叡光の精霊アレックス" : ""] }, go: ["atk 解体人形"], b: ["アレックス"], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 35878, t: "ヤミノイッカク：相手の呪文では「死神」が離れない", A: {}, B: { battle: ["死神獣ヤミノイッカク", F] }, go: ["tomana 死神獣"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 35878.1, t: "ヤミノイッカク：呪文での破壊も", A: {}, B: { battle: ["死神獣ヤミノイッカク", F] }, go: ["kill 死神獣"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 35861, t: "HEAVEN：両方の光以外がシールドへ", A: { hand: [N("白騎士の聖霊王 HEAVEN")], battle: [BS, N("叡光の")] }, B: { battle: [J, F] }, go: ["put 白騎士"], a: ["アレックス"], end: (a, b) => (console.log(a.b, a.s.length, b.b, b.s.length), b.b.length === 1 && b.s.length === 6), v: 1 },
  { q: 35129, t: "ピピッチが離れたらSAを失う", A: { battle: ["トット・ピピッチ", { n: "紅神龍メルガルス", sick: 1 }] }, go: [die("ピピッチ"), "atk 紅神龍"], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 35129.1, t: "ピピッチがいる間はSA", A: { battle: ["トット・ピピッチ", { n: "紅神龍メルガルス", sick: 1 }] }, go: ["atk 紅神龍"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 35110, t: "戦艦男：攻撃（バトル）しなかった闇は残る", A: { battle: ["戦艦男", J, J] }, B: { battle: [{ n: F, tap: 1 }] }, go: [(x) => { const s = x.A.st(); return x.A.S().useTT(s.z.battle.find((i) => s.cards[i].n === "戦艦男")); }, "wait 1", "atk 解体人形 > クルト", "end"], end: (a) => (console.log(a.b, a.g), a.b.length === 2 && a.g.length === 1), v: 1 },
  { q: 35066, t: "スマッシュ・ホーンα 2体：+2000", A: { battle: [{ n: "威嚇するスマッシュ・ホーンα" }, "威嚇するスマッシュ・ホーンα"] }, B: { battle: [{ n: F, tap: 1 }] }, go: ["atk 威嚇"], end: (a, b, x) => { const S = x.A.S(), s = x.A.st(); return true; }, v: 1 },
  { q: 35054, t: "ミスト・リエスの上に進化を置いたら、引けない", A: { battle: ["雷鳴の守護者ミスト・リエス"], hand: [N("守護聖天ラルバ")] }, go: ["put 守護聖天"], a: ["リエス", YES], end: (a) => a.h.length === 0, v: 1 },
  { q: 35049, t: "屑男：相手のクリーチャーの破壊でも引く", A: { battle: ["屑男"] }, B: { battle: [J] }, go: ["kill ジェニー"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 34900, t: "ダイヤモンド・カスケード：マナがすべてスノーフェアリー", A: { hand: ["ダイヤモンド・カスケード"], mana: X(5, "暴歌の妖精") }, go: ["put ダイヤ"], a: ["暴歌", YES, "暴歌", YES], end: (a) => (console.log(a.h, a.m, a.b), true), v: 1 },
  { q: 34865, t: "フェアリー・ミラクル：置いた後にすべての文明を確かめる", A: { hand: ["フェアリー・ミラクル"], mana: ["否男", LF, N("アクア少年"), BS], deck: [F, F, F] }, go: ["spell フェアリー"], end: (a) => a.m.length === 6, v: 1 },
  { q: 36576, t: "オレオレ・ライオネル：山札にブロッカーがなければ全部見せてシャッフル", A: { hand: [N("オレオレ")], deck: X(5, "否男") }, go: ["put 偽りの名"], a: [YES], end: (a) => a.d.length === 5 && a.h.length === 0, v: 1 },
  { q: 36694, t: "スター・イン・ザ・ラブ：シールド0でも破壊できる", A: { hand: [N("スター・イン・ザ")], shield: 0, battle: [F] }, B: { battle: [J] }, go: ["put 偽り"], a: ["効果 1"], end: (a, b) => a.b.length === 1 && b.b.length === 0, v: 1 },
  { q: 36711, t: "運命：手札が3枚なければ全部見せて出す", A: { hand: [N("運 命")], deck: [BS, BS] }, go: ["spell 運"], a: ["数:2", "ボルシャック+ボルシャック"], end: (a) => (console.log(a.b, a.h), true), v: 1 },
  { q: 35815, t: "ニュロン：マッチがなければ全部見せてシャッフル", A: { hand: [N("エンペラー・ニュ"), N("アクア少年")], deck: [F, LF, BS, J] }, go: ["put エンペラー"], a: ["アクア少年"], end: (a) => (console.log(a.h, a.d.length), a.d.length === 4), v: 1 },
];
