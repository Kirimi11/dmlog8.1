// 12-26：「かわりに〜してもよい」の置き換えを、使うかどうか選べる
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s);
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", AG = "アクア・エージェント", SB = "空間型無限収納ストラトバッグ", HK = "世界竜皇 ボルシャック・ヒカリスマ", UK = "うららかもも＆ミノマル -献身のヒロイン-", SC = "サテライトスラム・スコーピオン", EL = "エリー＝ザ＝ダーティ", BS = "ボルシャック・ドラゴン";
const kill1 = (to) => (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to, f: {} }, { k: "draw", n: 1, may: false, ifPrev: true }]);
export default [
  { q: 1, t: "アクア・エージェント：手札に戻す", B: { battle: [AG] }, A: {}, go: ["kill エージェント"], b: ["手札に置く"], end: (a, b) => has(b.h, "エージェント"), v: 1 },
  { q: 2, t: "アクア・エージェント：使わない＝墓地へ", B: { battle: [AG] }, A: {}, go: ["kill エージェント"], b: ["使わない"], end: (a, b) => has(b.g, "エージェント"), v: 1 },
  { q: 3, t: "エリー：自分のクリーチャーをマナへ／使わない", B: { battle: [EL, J] }, A: {}, go: ["kill ジェニー", "kill エリー"], b: ["マナゾーンに置く", "使わない"], end: (a, b) => has(b.m, "ジェニー") && has(b.g, "エリー"), v: 1 },
  { q: 4, t: "自分の効果で破壊した時も選べて、「そうしたら」はできる", A: { battle: [EL, J] }, go: [kill1("grave")], a: ["ジェニー", "マナゾーンに置く"], end: (a) => has(a.m, "ジェニー") && a.h.length === 1, v: 1 },
  { q: 5, t: "自分の効果で破壊：使わなくても「そうしたら」はできる", A: { battle: [EL, J] }, go: [kill1("grave")], a: ["ジェニー", "使わない"], end: (a) => has(a.g, "ジェニー") && a.h.length === 1, v: 1 },
  { q: 6, t: "スコーピオン：山札の下へ送られるかわりに手札へ", B: { battle: [SC, J] }, A: {}, go: ["tomana ジェニー"], b: ["手札に置く"], end: (a, b) => has(b.h, "ジェニー"), v: 1 },
  { q: 7, t: "2体が同時に破壊：1体ずつ選べる", B: { battle: [EL, J, BS] }, A: {}, go: [(x) => x.fx(x.B, [{ k: "pick", from: "battle", n: 3, may: false, to: "grave", f: {} }])], b: ["エリー+ジェニー+ボルシャック", "マナゾーンに置く", "使わない", "マナゾーンに置く"], end: (a, b) => b.m.length === 2 && b.g.length === 1, v: 1 },
  { q: 8, t: "バトルに負けた時も選べる", A: { battle: ["ボルバルザーク・エクス"] }, B: { battle: [{ n: AG, tap: 1 }] }, go: ["atk ボルバルザーク > エージェント"], b: ["使わない"], end: (a, b) => has(b.g, "エージェント"), v: 1 },
  { q: 9, t: "CPUのアクア・エージェントは手札に戻す", cpu: true, B: { battle: [AG] }, A: {}, go: ["kill エージェント", "wait 3"], end: (a, b) => has(b.h, "エージェント"), v: 1 },
  { q: 10, t: "革命チェンジで手札に戻る時は聞かない（ストラトバッグ）", B: { battle: [SB] }, A: { battle: [BS], hand: ["蒼き団長 ドギラゴン剣"] }, go: ["atk ボルシャック"], a: ["/革命チェンジ/"], end: (a) => has(a.h, BS) && has(a.b, "ドギラゴン剣"), v: 1 },
  { q: 31, t: "セイント・キャッスル：1つのブレイクでも使える", A: { battle: ["凶戦士ブレイズ・クロー"] }, B: { shield: [F, F, { n: "我竜塔第一層 セイント・キャッスル", up: 1 }] }, go: ["atk ブレイズ"], b: ["/^使う$/"], end: (a, b) => has(b.h, "セイント") && b.s.length === 2, v: 1 },
  { q: 32, t: "セイント・キャッスル：2つのブレイクで、使わない", A: { battle: [BS] }, B: { shield: [F, F, F, { n: "我竜塔第一層 セイント・キャッスル", up: 1 }] }, go: ["atk ボルシャック"], a: ["シールド0+シールド1"], b: ["/^使わない$/"], end: (a, b) => b.s.length === 2 && no(b.h, "セイント"), v: 1 },
  { q: 33, t: "セイント・キャッスル：2つのブレイクは、選ばなければ使う", A: { battle: [BS] }, B: { shield: [F, F, F, { n: "我竜塔第一層 セイント・キャッスル", up: 1 }] }, go: ["atk ボルシャック"], end: (a, b) => b.s.length === 3 && has(b.h, "セイント"), v: 1 },
  { q: 11, t: "ストラトバッグ：相手のクリーチャーが破壊される時、使う", A: { battle: [SB] }, B: { battle: [J] }, go: ["kill ジェニー"], a: ["ジェニー", "使う"], end: (a, b) => has(b.m, "ジェニー"), v: 1 },
  { q: 12, t: "ストラトバッグ：使わない", A: { battle: [SB] }, B: { battle: [J] }, go: ["kill ジェニー"], a: ["使わない"], end: (a, b) => has(b.g, "ジェニー"), v: 1 },
  { q: 13, t: "ストラトバッグ：3体同時。1体だけに使う", A: { battle: [SB] }, B: { battle: [J, BS, F] }, go: [(x) => x.fx(x.B, [{ k: "pick", from: "battle", n: 3, may: false, to: "grave", f: {} }])], b: ["ジェニー+ボルシャック+予言者"], a: ["ボルシャック", "使わない"], end: (a, b) => b.m.length === 1 && has(b.m, "ボルシャック") && b.g.length === 2, v: 1 },
  { q: 14, t: "ストラトバッグとアクア・エージェント：持ち主が使わなければ、相手に聞く", A: { battle: [SB] }, B: { battle: [AG] }, go: ["kill エージェント"], a: ["エージェント", "使う"], b: ["使わない"], end: (a, b) => has(b.m, "エージェント"), v: 1 },
  { q: 15, t: "ストラトバッグ：相手が自分のターンに自分のクリーチャーを破壊しても使える", B: { battle: [SB] }, A: { battle: [J] }, go: [kill1("grave")], a: ["ジェニー"], b: ["使わない"], end: (a, b) => has(a.g, "ジェニー") && a.h.length === 1, v: 1 },
  { q: 16, t: "ストラトバッグ：CPUも答える（使う）", cpu: true, B: { battle: [SB] }, A: { battle: [J] }, go: [kill1("grave"), "wait 2"], a: ["ジェニー"], end: (a, b) => has(a.m, "ジェニー"), v: 1 },
  { q: 21, t: "ヒカリスマ：相手の呪文を墓地へ（使う）", B: { battle: [HK], shield: [{ n: F, up: 1 }, F] }, A: { hand: [LF] }, go: ["spell フェアリー"], b: ["使う"], end: (a, b) => a.m.length === 0 && has(a.g, LF), v: 1 },
  { q: 22, t: "ヒカリスマ：使わない", B: { battle: [HK], shield: [{ n: F, up: 1 }, F] }, A: { hand: [LF] }, go: ["spell フェアリー"], b: ["使わない"], end: (a, b) => a.m.length === 1 && has(a.g, LF), v: 1 },
  { q: 23, t: "うららかもも：使う・次は聞かない", B: { battle: [UK] }, A: { hand: [LF, LF] }, go: ["spell フェアリー", "spell フェアリー"], b: ["使う"], end: (a, b) => a.m.length === 2 && a.g.length === 1, v: 1 },
  { q: 24, t: "うららかもも：使わない（次の呪文に使える）", B: { battle: [UK] }, A: { hand: [LF, LF] }, go: ["spell フェアリー", "spell フェアリー"], b: ["使わない", "使う"], end: (a, b) => a.m.length === 2 && a.g.length === 1, v: 1 },
  { q: 25, t: "ヒカリスマ：CPUも使う", cpu: true, B: { battle: [HK], shield: [{ n: F, up: 1 }, F] }, A: { hand: [LF] }, go: ["spell フェアリー", "wait 2"], end: (a, b) => a.m.length === 0 && has(a.g, LF), v: 1 },
];
