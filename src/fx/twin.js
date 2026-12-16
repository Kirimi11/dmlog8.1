// 担当 twin：ツインパクトの文明（多色かどうか）
// バトルゾーン以外（手札・マナ・墓地・山札など）のツインパクトは、両方の面の文明をすべて持つ（総合ルール：ツインパクトの特性）。
// どちらかの面が多色、または両方の面の文明を合わせて2つ以上なら多色カード（マナゾーンにはタップして置く）。
// cards.json の上の c は上の面（クリーチャー側）の文明だけなので、下の面（b）も合わせて見る。
import { civsOf } from "../deckrules.js";

// カードの文明（両方の面を合わせる。「自然[ジョーカーズ]」などは文明の言葉だけ。無色は数えない）
export const twinCivs = (c) => civsOf(c);
export const isMultiCard = (c) => civsOf(c).length > 1;

// 条件（f）で文明を調べるときの文明の一覧。
// クリーチャーを探す条件（「多色クリーチャー」「光のクリーチャー」など：おもにバトルゾーン）は、
// ふつうバトルゾーンのクリーチャーの面の文明で見るので、これまでどおり上の面の文明（c.c）で見る（仮）。
// それ以外（「多色カード」「光のカード」「光の呪文」など）は両方の面を合わせた文明で見る。
export const civsForFilter = (f, c) => {
  if (!c) return [];
  const raw = c.c || [];
  if (!(c.b || []).length) return raw;
  const cre = (f && (f.type === "クリーチャー" || f.type === "進化")) || (f && (f.words || []).some((w) => /クリーチャー$/.test(w)));
  if (cre) return raw;
  return [...new Set([...raw, ...civsOf(c)])];
};
