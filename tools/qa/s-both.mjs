// 12-27：「1つ選ぶ。条件を満たせば、両方選んでもよい」：満たしていない時は1つだけ（ブレイン・スラッシュなど）
//   「くわしく」を開いた形（一人回しと同じ形）でも、上限どおり
import { F } from "./lib.mjs";
const B = "ブレイン・スラッシュ", J = "解体人形ジェニー", AH = "アクア・ハルカス", KH = "デーモン・ハンド", CR = "コッコ・ルピア", BD = "ボルシャック・ドラゴン", AP = "アポカリプス・デイ";
const X = Array(9).fill(KH), ch = "カードを3枚+コスト8以下", DET = "/^くわしく$/";
const one = (a) => a.h.length === 0 && a.b.some((n) => n.includes(CR)), two = (a) => a.h.length === 2 && a.b.some((n) => n.includes(CR));
const br = (t, battle, end, det) => ({ t: `ブレイン：${t}${det ? "（くわしく）" : ""}`, A: { hand: [B], battle, grave: [CR], deck: X }, B: {}, go: ["spell " + B], a: [...(det ? [DET, "/効果 1/", "/効果 2/"] : [ch]), "=" + CR], end });
const L = [];
for (const d of [0, 1]) L.push(br("場に何もない", [], one, d), br("水だけ", [AH], one, d), br("闇だけ", [J], one, d), br("水と闇", [AH, J], two, d), br("水闇の1体だけでもよい（33605）", ["～邪眼帝～"], two, d));
L.push(
  br("封印された水闇は数えない", [{ n: "～世紀末の善悪～", seal: [KH] }], one),
  br("ツインパクトの下の呪文の文明は数えない", ["セブ・コアクマン／マインド・リセット"], one),
  { t: "ブレイン：先のS・トリガーで水と闇がいなくなったら、1つだけ", A: { battle: [BD] }, B: { battle: [AH, J, F, F, F, F], shield: [AP, B, B, B, B], grave: [CR], deck: X }, go: ["atk " + BD], b: ["/^宣言する/", "アポカリプス", ch, "=" + CR], end: (a, b) => b.h.length === 0 },
  { t: "ブレイン：真気楼から唱えた時も、条件を見る", A: { hand: ["真気楼と誠偽感の決断"], grave: [B, B, CR, CR], deck: X }, B: {}, go: ["spell 真気楼"], a: ["＋2", "＋2", B, ch, "コッコ", B, ch, "コッコ"], end: (a) => a.h.length === 0 && a.b.length === 2 },
);
const DM = "ダンマ＝ダンマダン", RS = "危険深淵 デンジャラス＝ラッセル", sel = (a) => { const l = a.L.join("\n").split("\n").find((x) => x.includes("選択：")) || ""; return l.includes(" ／ ") ? 2 : l ? 1 : 0; };
L.push(
  { t: "ダンマダン：進化していなければ1つ", A: { hand: [DM], deck: X }, B: { battle: [J] }, go: ["sum " + DM], a: ["カードを3枚+相手のクリーチャー"], end: (a) => sel(a) === 1 },
  { t: "ダンマダン：進化して出たら両方", A: { hand: [DM], battle: [AH], deck: X }, B: { battle: [J] }, go: ["sum " + DM], a: ["ハルカス", "カードを3枚+相手のクリーチャー"], end: (a) => a.b.length === 1 && sel(a) === 2 },
  { t: "ラッセル：進化していなければ1つ", A: { battle: [RS] }, B: { mana: 3 }, go: ["atk " + RS], a: ["相手のマナゾーン+相手のシールドを1つ"], end: (a) => sel(a) === 1 },
  { t: "ラッセル：進化していれば両方", A: { battle: [{ n: RS, under: [AH] }] }, B: { mana: 3 }, go: ["atk " + RS], a: ["相手のマナゾーン+相手のシールドを1つ"], end: (a) => sel(a) === 2 },
  ...["弐闘路と轟点火の決断", "魔誕と光喜と楽識と炎怒と哀樹の決断", "心転地と透幻郷の決断"].map((n) => ({ t: n + "：条件なしなら2回まで", A: { hand: [n], battle: [J], deck: X, mana: 4 }, B: {}, go: ["spell " + n], a: ["＋1", "＋1"], end: (a) => { const l = a.L.join("\n").split("\n").find((x) => x.includes("選択：")) || ""; return /×2/.test(l) && !l.includes(" ／ "); } })),
);
export default L.map((o, i) => ({ q: 200 + i, ...o }));
