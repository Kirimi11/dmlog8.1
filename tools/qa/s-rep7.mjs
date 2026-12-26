// 複雑な処理：置き換え（7）寄成ギョウ・キクチ師範代など
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", SURF = "アクア・サーファー", GG = "The邪悪 寄成ギョウ", BAI = "斬隠蒼頭龍バイケン", KD = "白騎士の聖霊王アルカディアス／完全決闘", DEC = "/宣言する/", BC = "凶戦士ブレイズ・クロー", KI = "デュエマの鬼！キクチ師範代", FIRE = "ボルシャック・ドラゴン";
const kill = (P, n = 9) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: true, may: false, to: "grave", f: {} }]);
export default [
  { q: 40783, t: "アルカディアスP'Sとモモキング：1体目は墓地、2体目はタップで出る", A: { hand: ["アクア・コテガエシ", "風来の股旅ビワノシン"] }, B: { battle: ["聖鎧亜キング・アルカディアスP'S", "アルカディアス・モモキング"] }, go: ["put コテガエシ", "put ビワノシン"], end: (a) => has(a.g, "コテガエシ") && a.b.some((s) => s.startsWith("↷") && s.includes("ビワノシン")), v: 1 },
  { q: 40665, t: "ザハ・エルハ：EXライフのシールドを墓地に置けなくても、相手は呪文を唱えられない", A: { battle: ["覚醒連結 XXDDZ", { n: "極幻空 ザハ・エルハ", on: 0 }], shield: 5 }, B: { shield: [DH, F, F] }, go: ["atk XXDDZ"], a: ["/^する$/"], end: (a, b) => has(a.b, "XXDDZ"), v: 1 },
  { q: 40621, t: "ロココとスター進化：NEXだけを手札に戻せる", A: { battle: [{ n: "ボルシャック・モモキングNEX", under: ["未来王龍 モモキングJO"] }, "アクア鳥人 ロココ"] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: {} }])], a: ["NEX", "ロココ"], end: (a) => has(a.b, "未来王龍") && has(a.h, "NEX"), v: 1 },
  { q: 40242, t: "セガーレ：革命チェンジは失敗し、セガーレは場に残る", A: { battle: ["時の革命 ミラダンテ"], hand: ["時の法皇 ミラダンテXII"], mana: 7 }, B: { battle: ["ベイB セガーレ"] }, go: ["atk 時の革命"], a: ["/革命チェンジ|使う|^する$/"], end: (a, b) => has(a.b, "時の革命") && has(a.h, "ミラダンテXII") && has(b.b, "セガーレ"), v: 1 },
  { q: 39982, t: "旅丸：ガイアール・カイザーで出すサイキックは、かわりにマナへ", A: { battle: ["ガイアール・カイザー", "The ジョギラゴン・アバレガン"], shield: ["解体人形ジェニー", F], hyper: ["ガイアール・カイザー"] }, B: { battle: ["モモキング -旅丸-"] }, go: ["atk ジョギラゴン"], a: [], end: (a) => a.b.length === 2, v: 1 },
  { q: 39943, t: "キクチ師範代：デドダムの1枚目は手札に加えられる", A: { hand: ["天災 デドダム"], deck: X(6, F) }, B: { battle: [KI] }, go: ["put デドダム"], end: (a, b, x) => a.h.length === 1 && a.m.length === 0 && a.g.length === 0 && x.A.z().deck.length === 5, v: 1 },
  { q: 39859, t: "ラカン：チャージャーでマナに行った呪文は、もう一度唱えられない", A: { battle: ["かっ飛ばす者 ラカン"], hand: ["ブレイン・Re：チャージャー"], deck: X(6, F) }, B: {}, go: ["spell ブレイン"], a: ["/^する$|ラカン/"], end: (a) => a.h.length === 1 && has(a.m, "ブレイン"), v: 1 },
  { q: 39851, t: "キクチ師範代：ルマウスの1枚目をマナに置けず、2枚とも山札へ戻る", A: { battle: [KI, "腐頼 ルマウス-2"], deck: X(6, F) }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: {} }])], a: ["ルマウス"], end: (a, b, x) => a.m.length === 0 && a.h.length === 0 && x.A.z().deck.length === 6, v: 1 },
  { q: 39782, t: "完全決闘中は、ジョギラスタの「ブレイクされる時、かわりに」を使えない", A: { hand: [KD], battle: ["ジョギラスタ・ザ・ジョニー"] }, B: { battle: [DR] }, go: ["spell 完全決闘", "end", "b:atk ボルシャック"], end: (a, b) => a.s.length === 5 && b.s.length === 5, v: 1 },
  { q: 39778, t: "寄成ギョウ：出たクリーチャー以外の能力は使えない", A: { battle: ["雷鳴の守護者ミスト・リエス"], hand: [F], deck: 6 }, B: { battle: [GG], deck: 6 }, go: ["put 予言者"], a: ["/^する$|引く/"], b: ["/^する$|引く/"], end: (a, b) => b.h.length === 0 && a.h.length === 1, v: 1 },
  { q: 39776, t: "寄成ギョウ：ベラドンナの能力で破壊されるのはベラドンナ", A: { battle: ["悪魔妖精ベラドンナ"], hand: ["悪魔妖精ベラドンナ", F] }, B: { battle: [GG], deck: 6 }, go: ["put ベラドンナ"], b: ["ベラドンナ", "ベラドンナ", "効果 1"], end: (a, b) => has(a.g, "ベラドンナ") && has(b.b, GG), v: 1 },
  { q: 39774, t: "寄成ギョウ：ガイムソウのマナ武装は、寄成ギョウ側のマナを数える", A: { hand: ["怒英雄 ガイムソウ"], mana: X(7, FIRE) }, B: { battle: [GG], hand: [BC], mana: X(6, FIRE) }, go: ["put ガイムソウ"], b: ["ガイムソウ", "ブレイズ"], end: (a, b) => no(b.b, BC), v: 1 },
  { q: 39774, t: "寄成ギョウ：マナが7枚あれば、手札から出せる", A: { hand: ["怒英雄 ガイムソウ"], mana: 0 }, B: { battle: [GG], hand: [BC], mana: X(7, FIRE) }, go: ["put ガイムソウ"], b: ["ガイムソウ", "ブレイズ"], end: (a, b) => has(b.b, BC), v: 1 },
  { q: 39770, t: "寄成ギョウ：バイケンの「手札に戻す」は持ち主が使う", A: { battle: [DR, GG], hand: [J] }, B: { hand: [BAI] }, go: ["put ジェニー"], a: [BAI], b: ["/^する$|出す/", "相:ボルシャック"], end: (a, b) => has(b.b, "バイケン") && has(a.h, DR), v: 1 },
  { q: 39768, t: "ゲンムエンペラー：無視された青銅の鎧の能力は、寄成ギョウでも使えない", A: { hand: ["青銅の鎧"], deck: 6 }, B: { battle: [GG, "∞龍 ゲンムエンペラー"], deck: 6 }, go: ["put 青銅"], b: ["青銅", "/^する$/"], end: (a, b) => a.m.length === 0 && b.m.length === 0, v: 1 },
  { q: 39765, t: "寄成ギョウ：ギャスカで自分の手札を捨てる時、バイケンは出せない", A: { battle: [GG] }, B: { hand: ["怨念怪人ギャスカ"] }, go: ["b:put ギャスカ"], a: ["ギャスカ"], end: () => true, v: 1 },
  { q: 39763, t: "寄成ギョウ：究極生命体Zは単色なので、勝熱英雄モモキングを選べない", A: { battle: ["勝熱英雄 モモキング"], hand: ["究極生命体 Z"] }, B: { battle: [GG] }, go: ["put 究極"], b: ["究極", "モモキング"], end: (a) => has(a.b, "モモキング"), v: 1 },
  { q: 39687, t: "バイケンで手札に戻される時も、EXライフで残れる", A: { hand: ["悪剣連結 ダブルソード・レッド・アウゼス"], deck: X(6, F) }, B: { hand: [BAI] }, go: ["put ダブルソード"], a: [BAI], b: ["/^する$|出す/", "相:ダブルソード"], end: (a, b) => has(a.b, "ダブルソード") && has(b.b, "バイケン"), v: 1 },
];
