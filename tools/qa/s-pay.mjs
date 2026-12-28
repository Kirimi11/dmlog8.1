// 12-29：マナを払えないカードは使えない（ユーザー 12-29）。メインフェーズの召喚・呪文は宣言の時に止める。D・D・D・キリフダッシュなど誘発して宣言する物は、宣言して待機に残り、処理する時に見る（Q&A 33420・41804・41650）
import { X, N } from "./n.mjs"; import { nm } from "./s-sumflag.mjs";
const P = { payMana: true }, OP = { opt: P }, F1 = "凶戦士ブレイズ・クロー", W = "アクア・ハルカス", L = "予言者クルト", G = "青銅の鎧", D = "解体人形ジェニー";
const used = (a, n) => !a.h.some((x) => x.includes(n)), all = (x, t) => x.all.includes(t);
let q = 0;
const use = (c, mana, ok, t, more = {}, a = []) => ({ q: ++q, t: t || `${c}：${ok ? "使える" : "使えない"}`, ...OP, A: { hand: [c, ...(more.hand || [])], mana, ...(more.battle ? { battle: more.battle } : {}) }, ...(more.B ? { B: more.B } : {}), go: ["use " + c], a, end: (x) => used(x, c) === ok });
export default [
  // 普通の召喚・呪文
  use("アクア・ファルカス", X(6, F1), false, "水のマナがなければ、アクア・ファルカスは宣言できない"),
  use(N("ファルカス"), [...X(2, F1), W], true, "水が1枚あればよい"),
  use(W, [W, F1], false, "枚数が足りなければ使えない"),
  use("デーモン・ハンド", X(7, W), false, "呪文も、文明を払えなければ使えない"),
  use("デーモン・ハンド", [...X(5, W), D], true, "", { B: { battle: [F1] } }, [F1]),
  // 多色：文明ごとに別のマナ
  use("無双竜機ボルバルザーク", [...X(6, F1), F1], false, "多色：自然のマナがなければ使えない"),
];
