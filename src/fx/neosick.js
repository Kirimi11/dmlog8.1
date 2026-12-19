// 担当 neosick：進化クリーチャーかどうか（いまの状態）と、召喚酔いの元になる「このターンに出た」の判定
// ・進化クリーチャー（タイプに「進化」）は、下のカードがなくなっても進化クリーチャーのまま（召喚酔いしない）
// ・NEO／G-NEOクリーチャーは、バトルゾーンで下にカードがある間だけ進化クリーチャー（総合ルール 802.2・803、公式Q&A 46524・46525）。
//   下のカードがタマシード（シンカライズ）などクリーチャーでなくても進化クリーチャー（公式Q&A 41077）。能力が無視されていても同じ（公式Q&A 39780）
// ・NEO進化で出たあと、同じターンに下のカードがすべて離れたら、ふつうのクリーチャーに戻るので召喚酔いする（公式Q&A 46523）
// ・ふつうに出したNEOクリーチャーに、あとから同じターンに下へカードを置いたら、その間は進化クリーチャーなので攻撃できる（46525 の「下にカードがある間」）
// ・カードの bt は「バトルゾーンに出たターン」。進化して出たときも、このターンに出たクリーチャーとして扱う（公式Q&A 40527・40528・33290）

const typeOf = (card) => (card && card.c && card.c.t) || "";

// いま進化クリーチャーとして扱うか
export const evoNow = (card) => {
  if (!card || !card.c) return false;
  const t = typeOf(card);
  if (/進化/.test(t)) return true;
  return /NEO/.test(t) && (card.under || []).length > 0;
};

// このターンに出て、進化クリーチャーでもない（＝ほかの理由がなければ召喚酔い）
export const newNonEvo = (card, turn) => !!card && card.bt === turn && !evoNow(card);

// 下に置いた・進化元にしたカードの「出たターン」：バトルゾーン（重なりの下を含む）から来たならそのまま、ほかのゾーンからならこのターン
export const btUnder = (card, fromBattle, turn) => (fromBattle && card && card.bt != null ? card.bt : turn);

// 担当 jazzy：条件「これが（NEO）進化クリーチャーなら」「〜進化クリーチャー以外なら」を、バトルゾーンのカードのいまの状態で見る。
// 進化の言葉でなければ null（ほかの読み方にまかせる）
export const evoCondNow = (w, card) => {
  const m = String(w || "").match(/^(NEO)?進化クリーチャー(以外|ではない)?$/);
  if (!m) return null;
  const r = evoNow(card) && (!m[1] || /NEO/.test(typeOf(card)));
  return m[2] ? !r : r;
};
