// 担当 twin：ツインパクトの文明（多色かどうか）
// バトルゾーン以外（手札・マナ・墓地・山札など）のツインパクトは、両方の面の文明をすべて持つ（総合ルール：ツインパクトの特性）。
// どちらかの面が多色、または両方の面の文明を合わせて2つ以上なら多色カード（マナゾーンにはタップして置く）。
// cards.json の上の c は上の面（クリーチャー側）の文明だけなので、下の面（b）も合わせて見る。
// バトルゾーンのツインパクトはクリーチャーの面の特性（文明・名前・種族・コスト・パワー・能力）だけを持つ
// （公式Q&A 2021.2.19「レインボーナス」・2021.9.24 ジャック・アルカディアス・2024.2.16 シューゲイザー・2026.12.10 ホーリーエンドの封印）。
import { boardCivs as civsOf, noCiv } from "../deckrules.js"; // 担当 qa5：noCiv／担当 qa6：盤面の文明

// カードの文明（両方の面を合わせる。「自然[ジョーカーズ]」などは文明の言葉だけ。無色は数えない）
export const twinCivs = (c) => civsOf(c);
export const isMultiCard = (c) => civsOf(c).length > 1;

// バトルゾーンにあるときの特性：ツインパクトはクリーチャーの面だけ（下の面 b を持たないカードにする）
export const battleFace = (c) => {
  if (!c) return c;
  const base = c._sw || c;
  if (!(base.b || []).length) return c;
  const { b, _sw, ...top } = base;
  const nm = String(top.n || "").split("／");
  // 名前はクリーチャーの面の名前だけ（もとの「A／B」は _full に残す：同じ名前を比べるとき用）
  if (/クリーチャー|進化/.test(top.t || "")) return { ...top, n: nm[0] || top.n, _full: top.n };
  const cf = b.find((x) => /クリーチャー|進化/.test(x.t || ""));
  return cf ? { ...top, a: undefined, p: undefined, r: undefined, ...cf, _full: top.n } : { ...top, n: nm[0] || top.n, _full: top.n };
};
// バトルゾーンのカードの文明（ツインパクトはクリーチャーの面だけ）
export const bzCivs = (c) => civsOf(battleFace(c));

// 条件（f）で文明を調べるときの文明の一覧。zone はカードのあるゾーン（分かるとき）。
// バトルゾーン：クリーチャーの面だけ（matchFilter が先に battleFace にする）。
// それ以外のゾーン（zone を渡したとき）：両方の面を合わせた文明。
// ゾーンが分からないとき：クリーチャーを探す条件（「多色クリーチャー」「光のクリーチャー」など：おもにバトルゾーン）は
// 上の面の文明（c.c）で見る（仮）。それ以外（「多色カード」「光の呪文」など）は両方の面を合わせた文明で見る。
export const civsForFilter = (f, c, zone) => {
  if (!c || noCiv()) return []; // 担当 qa5：希望のジョー星
  const raw = c.c || [];
  if (!(c.b || []).length) return raw;
  if (zone === "battle") return civsOf(battleFace(c));
  const cre = !zone && ((f && (f.type === "クリーチャー" || f.type === "進化")) || (f && (f.words || []).some((w) => /クリーチャー$/.test(w))));
  if (cre) return raw;
  return [...new Set([...raw, ...civsOf(c)])];
};

// バトルゾーン以外のツインパクトのコスト：両方の面のコストを持つ（どちらかで条件に合えばよい。公式Q&A 2019.7.2 ナンバーナイン・2022.9.16 デカベッタ）。
// 種類（クリーチャー・呪文）も指定されていれば、その種類の面のコストで見る（2024.12.20 邪脳の魔法陣・2025.3.14 レインボー・ドラゴン）。
export const faceCosts = (c, type, word) => {
  const top = c._sw || c;
  const tyOk = (x) => !type || (type === "クリーチャー" ? /クリーチャー/.test(x.t || "") : type === "呪文" ? /呪文/.test(x.t || "") : type === "進化" ? /進化/.test(x.t || "") : true);
  // 種族などの言葉：その面の種族・名前・種類で見る（下の面に種族がなければ種族なし）
  const wOk = (x) => !word || word === "ツインパクト" || (x.r || []).some((r) => r.includes(word)) || (x.n || "").includes(word) || (x.t || "").includes(word);
  return [top, ...(top.b || [])].filter((x) => tyOk(x) && wOk(x)).map((x) => { const k = x.k != null ? x.k : top.k; return String(k).includes("∞") ? Infinity : parseInt(k, 10); });
};
