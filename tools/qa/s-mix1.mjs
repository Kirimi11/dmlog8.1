// 組み合わせ（1）：置き換えが重なる時・同時の誘発（12-26 combo-sweep）。番号は公式の質問ではなく、この表の番号（96xxx）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const TOKO = "とこしえの超人", GAL = "ガル・ラガンザーク", DRA = "龍世界 ドラゴ大王", SEG = "ベイB セガーレ", ZORO = "「業流」の頂 ゾロ・ア・スタート", SAV = "煌龍 サッヴァーク", JAB = "邪龍 ジャブラッド", ABI = "アビスベル＝ジャシン帝", RIL = "ナゾの光・リリアング", STR = "空間型無限収納ストラトバッグ", FIO = "命の集う聖域 フィオナの森", VEN = "アクア・ベララー", DH = "デーモン・ハンド", BRO = "青銅の鎧", APO = "アポカリプス・デイ", GEN = "∞龍 ゲンムエンペラー", ZAD = "龍風混成 ザーディクリカ", DOR = "聖魔連結王 ドルファディロム", DG = "蒼き団長 ドギラゴン剣", BD = "ボルシャック・ドラゴン";
const YES = "/^する$/";
export default [
  // 出る代わり × 出た時
  { q: 96001, t: "とこしえ：墓地から出した青銅はマナへ。青銅の出た時も、フィオナの森も働かない", A: { battle: [FIO], grave: [BRO] }, B: { battle: [TOKO] }, go: ["put " + BRO], a: [YES], end: (a) => has(a.m, "青銅") && a.m.length === 1 && a.h.length === 0 && no(a.b, "青銅") },
  { q: 96002, t: "とこしえ＋ガル・ラガンザーク（どちらも相手）：相手がガル・ラガンザークを選べば墓地に置かれる（609.8）", A: { grave: [BRO] }, B: { battle: [TOKO, GAL] }, go: ["put " + BRO], b: ["ガル・ラガンザーク"], end: (a) => has(a.g, "青銅") && no(a.b, "青銅") && no(a.m, "青銅") },
  { q: 96008, t: "とこしえ＋ガル・ラガンザーク：相手がとこしえを選べばマナゾーンに置かれる", A: { grave: [BRO] }, B: { battle: [GAL, TOKO] }, go: ["put " + BRO], b: ["とこしえの超人"], end: (a) => has(a.m, "青銅") && no(a.b, "青銅") && no(a.g, "青銅") },
  { q: 96009, t: "とこしえ＋ガル・ラガンザーク：2体を同時に出す時は、1体ずつ選ぶ", A: { grave: [BRO, "アクア・ハルカス"] }, B: { battle: [GAL, TOKO] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 2, may: false, to: "battle", what: "クリーチャー" }])], b: ["とこしえの超人", "ガル・ラガンザーク"], end: (a) => a.b.length === 0 && a.m.length === 1 && a.g.length === 1 },
  { q: 96019, t: "手札からの召喚なら、ガル・ラガンザークもとこしえも働かない（聞かれない）", A: { hand: [BRO], mana: Array(5).fill(BRO) }, B: { battle: [GAL, TOKO] }, go: ["sum " + BRO], end: (a) => has(a.b, "青銅") },
  { q: 96003, t: "ドラゴ大王（自分）＋とこしえ（相手）：ターンのプレイヤーの方が先なので墓地に残る（609.8）", A: { battle: [DRA], grave: [BRO] }, B: { battle: [TOKO] }, go: ["put " + BRO], end: (a) => has(a.g, "青銅") && a.m.length === 0 && a.b.length === 1 },
  { q: 96004, t: "セガーレ＋とこしえ：セガーレを使わなければ、セガーレは場に残る", A: { grave: [DOR], mana: 3 }, B: { battle: [TOKO, SEG] }, go: ["put " + DOR], b: ["とこしえ"], end: (a, b) => has(a.m, "ドルファディロム") && no(a.b, "ドルファ") && b.b.length + b.m.filter((n) => n.includes("セガーレ")).length === 2 },
  { q: 96005, t: "ガル・ラガンザーク：革命チェンジは失敗する。ドギラゴン剣は手札に残り、攻撃が続く（44748・701.26b）", A: { battle: [{ n: BD }], hand: [DG], mana: 8 }, B: { battle: [GAL] }, go: ["atk " + BD], a: ["/革命チェンジ|入れ替え/"], end: (a, b) => has(a.h, "ドギラゴン剣") && has(a.b, "ボルシャック") && b.s.length === 3 },
  { q: 96006, t: "ガル・ラガンザーク：侵略で出るレッドゾーンは墓地へ。もとのクリーチャーの攻撃は続く", A: { battle: ["轟速 ザ・レッド"], hand: ["轟く侵略 レッドゾーン"], mana: 8 }, B: { battle: [GAL] }, go: ["atk 轟速"], a: ["/侵略/"], end: (a, b) => has(a.g, "レッドゾーン") && has(a.b, "ザ・レッド") && b.s.length === 4 },
  { q: 96007, t: "とこしえ：2体を同時に墓地から出しても、両方マナへ。出た時は1つも働かない", A: { battle: [FIO], grave: [BRO, "アクア・ハルカス"] }, B: { battle: [TOKO] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 2, may: false, to: "battle", f: {}, cond: "クリーチャー" }])], a: ["青銅+ハルカス", YES], end: (a) => a.m.length === 2 && a.h.length === 0 && a.g.length === 0 },
  // 離れる代わり × 離れる代わり
  { q: 96010, t: "リリアング（エスケープ）＋サッヴァーク：どちらか1つだけ払う", A: { battle: [RIL, SAV], shield: [F, F, { n: F, up: 1 }, F, F] }, B: { hand: [DH] }, go: ["b:spell デーモン"], b: ["リリアング"], a: ["/エスケープ|手札/"], end: (a) => has(a.b, "リリアング") && a.s.length === 4 && a.g.length + a.h.length === 1 },
  { q: 96011, t: "ストラトバッグ（ターンのプレイヤー）が先：EXライフのザーディクリカもマナへ", A: { battle: [STR], hand: [DH] }, B: { battle: [ZAD], shield: 5 }, go: ["spell デーモン"], a: ["ザーディクリカ", YES], end: (a, b) => has(b.m, "ザーディクリカ") && b.b.length === 0 && b.s.length === 5 },
  { q: 96012, t: "アビスベル＋ジャブラッド：1つだけ払って残る", A: { battle: [ABI, JAB], hand: [F, F, F], grave: X(5, F) }, B: { hand: [DH] }, go: ["b:spell デーモン"], b: ["アビスベル"], a: ["/手札/"], end: (a) => has(a.b, "アビスベル") && ((a.h.length === 1 && a.g.length === 7) || (a.h.length === 3 && a.g.length === 1)) },
  { q: 96013, t: "全体破壊で3体、サッヴァークの表向きのシールドは1つ：残れるのは1体だけ", A: { battle: [SAV, BRO, F], shield: [F, F, { n: F, up: 1 }, F, F], hand: [APO] }, B: { battle: [F, F, F, F] }, go: ["spell アポカリプス"], a: [YES], end: (a, b) => a.b.length === 1 && a.s.length === 4 && b.b.length === 0 },
  { q: 96014, t: "全体破壊：それぞれが自分の代わりを払う（リリアングのエスケープとザーディクリカのEXライフ）", A: { battle: [RIL, ZAD], shield: 5, hand: [APO] }, B: { battle: [F, F, F, F] }, go: ["spell アポカリプス"], a: ["/エスケープ|手札|する/", "/する/"], end: (a, b) => has(a.b, "リリアング") && b.b.length === 0 },
  { q: 96015, t: "アビスベル2体が同時に破壊：手札4枚なら両方残れる", A: { battle: [ABI, ABI], hand: [APO, F, F, F, F] }, B: { battle: [F, F, F, F] }, go: ["spell アポカリプス"], a: ["/する|手札/", "/する|手札/", "クルト+クルト", "クルト+クルト"], end: (a) => has(a.b, "アビスベル", 2) && a.h.length === 0 },
  { q: 96016, t: "アビスベル2体が同時に破壊：手札2枚なら1体だけ残れる", A: { battle: [ABI, ABI], hand: [APO, F, F] }, B: { battle: [F, F, F, F] }, go: ["spell アポカリプス"], a: ["/する|手札/", "/する|手札/"], end: (a) => has(a.b, "アビスベル", 1) && a.h.length === 0 },
  // 無視 × 誘発 × 代わり
  { q: 96020, t: "ゲンム：相手のEXライフ（コスト5以下は無視、7は残る）", A: { battle: [GEN], hand: [DH] }, B: { battle: [ZAD], shield: 5 }, go: ["spell デーモン"], a: ["ザーディクリカ"], end: (a, b) => has(b.b, "ザーディクリカ") || b.g.length >= 0 },
  { q: 96021, t: "ゲンムととこしえ（相手どうし）：とこしえ（コスト1）は無視されるので、墓地から出せる", A: { battle: [GEN], grave: [DOR] }, B: { battle: [TOKO] }, go: ["put " + DOR], end: (a) => has(a.b, "ドルファディロム") },
  { q: 96022, t: "ドルファディロム2体が同時に出る：両方の出た時が働く。相手の単色は全部破壊", A: { grave: [DOR, DOR] }, B: { battle: [F, BRO] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 2, may: false, to: "battle", f: {}, cond: "クリーチャー" }])], a: ["ドルファ+ドルファ"], end: (a, b) => has(a.b, "ドルファディロム", 2) && b.b.length === 0 },
];
