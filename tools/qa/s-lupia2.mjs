// 12-27：手札がなくて捨てられない時、「捨てたカード」を見る効果は働かない（マジシャン・ルピアと同じ形のカード）
import { F } from "./lib.mjs";
const has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const KT = F, W = "ウェーブ・ランス", BD = "ボルシャック・ドラゴン", BC = "暴淵 ボウチ＝トートロット", GG = "アーテル・ゴルギーニ", BG = "グ：ボガメン", JS = "アビスベル＝ジャシン帝";
const first = (a, p, q) => { const t = a.L.join("\n"), i = t.indexOf(p), j = t.indexOf(q); return i >= 0 && j > i; };
const cr = (n, t, end, x = {}) => ({ t: `${n}：手札がない時（${t}）`, A: { hand: [n], ...x }, B: { battle: [KT, KT] }, go: ["sum " + n], a: [], end });
const sp = (n, t, end, x = {}) => ({ ...cr(n, t, end, x), go: ["spell " + n] });
export default [
  cr("U・S・A・SHOGI", "1枚だけ引く", (a) => a.h.length === 1),
  cr("ガヨウ神 ＜シューマッハ.Star＞", "2枚引いて、破壊はしない", (a, b) => a.h.length === 2 && b.b.length === 2, { battle: [BD] }),
  cr("魔誕妖蟲エキサイト・ワーム", "何も起きない", () => true, { v: 1 }),
  cr("炎怒 コアゲ", "引かない", (a) => a.h.length === 0),
  sp("「みんな一緒に応援してね！」", "破壊は1体だけ", (a, b) => b.b.length === 1),
  sp("ゲット・ザ・フューチャー", "1枚引くだけ", (a, b) => a.h.length === 1 && b.b.length === 2),
  sp("グレート・流星弾", "2枚引くだけ", (a, b) => a.h.length === 2 && b.b.length === 2),
  sp("孤高の決闘", "何も起きない", (a, b) => b.b.length === 2),
  sp("ゴゴゴ・Cho絶・ラッシュ", "何も起きない", (a, b) => b.b.length === 2),
  sp("アリスの突撃インタビュー", "何も起きない", (a, b) => b.b.length === 2 && a.h.length === 0),
  sp("ドドンガ轟キャイエス", "何も起きない", (a, b) => b.b.length === 2),
  sp("最期の竜炎", "何も起きない", (a, b) => b.b.length === 2),
  sp("運命の選択", "クリーチャーもない時", () => true),
  // 前からできていた形が変わっていないか：「それが〜なら」
  { t: "ウェーブ・ランス：相手のドラゴンを戻したら1枚引く", A: { hand: [W] }, B: { battle: [BD] }, go: ["spell " + W], a: ["相:" + BD, "/^する/"], end: (a, b) => b.h.length === 1 && a.h.length === 1 },
  { t: "ウェーブ・ランス：自分のドラゴンを戻したら1枚引く", A: { hand: [W], battle: [BD] }, B: {}, go: ["spell " + W], a: [BD, "/^する/"], end: (a) => a.h.length === 2 },
  { t: "ウェーブ・ランス：ドラゴンでなければ引かない", A: { hand: [W], battle: [KT] }, B: {}, go: ["spell " + W], a: [KT], end: (a) => a.h.length === 1 },
  { t: "U・S・A・SHOGI：進化クリーチャーを捨てたら2枚引く", A: { hand: ["U・S・A・SHOGI", "超竜バジュラ"] }, B: {}, go: ["sum U・S・A・SHOGI"], a: ["バジュラ"], end: (a) => a.h.length === 2 },
  // 捨てる時に「かわりに出す」で出たカードは、捨てたカードではない
  { t: "マジシャン・ルピア：相手のターンに捨てたら出るカードでは、2枚目を引かない", A: {}, B: { hand: ["マジシャン・ルピア", "メテオキャノン・ドラゴン"] }, go: [(x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: { type: "クリーチャー" }, cond: "点検" }])], b: ["マジシャン", "メテオ"], end: (a, b) => b.h.length === 1 && has(b.b, "メテオ") },
  { t: "魔誕妖蟲エキサイト・ワーム：出すかわりの効果を断って闇のカードを捨てたら、2枚引く", A: {}, B: { hand: ["魔誕妖蟲エキサイト・ワーム", "悪魔提督アルゴ・バルディオル"] }, go: [(x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: { type: "クリーチャー" }, cond: "点検" }])], b: ["エキサイト", "アルゴ", "/^《悪魔提督アルゴ/"], end: (a, b) => b.h.length === 2 && has(b.g, "アルゴ") },
  // 自分の効果で自分のクリーチャーを破壊した時の「かわりに〜してもよい」
  { t: "ボウチとゴルギーニ：ボウチ自身も身代わりにできるので、聞く。引く前に決める（45451）", A: { battle: [BC, GG, KT] }, B: {}, go: ["atk " + BC], a: ["ゴルギーニ", "かわりに", "ボウチ"], end: (a, b, x) => has(a.b, "ゴルギーニ") && has(a.g, "ボウチ") && a.h.length === 2 && first(a, "墓地へ", "引く") },
  { t: "ボウチとゴルギーニ：残さない", A: { battle: [BC, GG, KT] }, B: {}, go: ["atk " + BC], a: ["ゴルギーニ", "/使わない/"], end: (a) => has(a.g, "ゴルギーニ") && a.h.length === 2 && first(a, "使わずに", "引く") },
  { t: "ボガメンとジャシン帝：手札を捨てて残すかは、メクレイドの前に決める（43246）", A: { battle: [BG, JS], hand: [KT, KT], deck: ["ア：エヌマクア", KT, KT, KT, KT, KT] }, B: {}, go: ["atk " + BG], a: ["ジャシン帝", "かわりに", KT + "+" + KT], end: (a) => has(a.b, "ジャシン帝") && a.h.length === 0 && first(a, "手札から墓地へ", "山札の上から3枚") },
  { t: "ルドルフとゴルギーニ：はじめから選べた物しか身代わりにできないので、聞かない", A: { hand: ["ルドルフ・カルナック"], battle: [GG, KT] }, B: {}, go: ["sum ルドルフ"], a: ["ゴルギーニ"], end: (a) => has(a.g, "ゴルギーニ") && a.b.length === 2 && a.h.length === 2, noask: 1 },
  { t: "バベル・アゲインとゴルギーニ：続きが破壊した物を見るので、聞く", A: { hand: ["バベル・アゲイン"], battle: [GG, KT] }, B: {}, go: ["spell バベル"], a: ["ゴルギーニ", "かわりに", KT], end: (a) => has(a.b, "ゴルギーニ") && has(a.g, KT) && a.h.length === 3 },
  { t: "クイーン・ルピア：相手に破壊された時は、今までどおり聞く", A: {}, B: { battle: ["龍后凰翔クイーン・ルピア", "コッコ・ルピア"] }, go: ["kill クイーン"], b: ["かわりに", "コッコ"], end: (a, b) => has(b.b, "クイーン") && has(b.g, "コッコ") },
  { t: "クイーン・ルピア：自分の呪文で2体同時に破壊した時は、聞く", A: { battle: ["龍后凰翔クイーン・ルピア", "コッコ・ルピア", KT] }, B: {}, go: ["killall x"], a: ["かわりに"], end: () => true, v: 1 },
].map((o, i) => ({ q: 100 + i, ...o }));
