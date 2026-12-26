// マナチャージは、増やす効果がない限り1ターンに1回（12-26 ユーザー「マナチャージは追加する効果などが実装されない限りターン1回で」。総合ルール 503.1・503.2）
// 数は盤面の st.chg = { t: ターン, n: 回数 } に持つ（「戻る」で盤面ごと戻る・「続きから」にも残る）。効果でマナに置いた物は数えない
export const chargeCount = (st) => (st && st.chg && st.chg.t === st.turn ? st.chg.n : 0);
export const addCharge = (s, n = 1) => { s.chg = { t: s.turn, n: chargeCount(s) + n }; };
// 回数を増やす物：①場のカードの「もう1枚マナチャージしてもよい」の文 ②効果が s.chgMore = { t: ターン, n: 増える回数 } を入れる（addChargeMax）
const num = (x) => (x ? parseInt(x, 10) : 1);
const MORE = [/(?:もう|さらに|追加で)(\d+)?[枚回][^。\n]{0,12}マナチャージ/, /マナチャージ[^。\n]{0,12}(?:もう|さらに|追加で)(\d+)?[枚回]/];
export const moreOf = (text) => { const t = String(text || "").normalize("NFKC"); for (const r of MORE) { const m = t.match(r); if (m) return num(m[1]); } return 0; };
export const addChargeMax = (s, n = 1) => { s.chgMore = { t: s.turn, n: (s.chgMore && s.chgMore.t === s.turn ? s.chgMore.n : 0) + n }; };
export const chargeMax = (st, off = () => false) => 1 + (st.chgMore && st.chgMore.t === st.turn ? st.chgMore.n : 0) + st.z.battle.reduce((a, id) => { const c = st.cards[id]; return a + (c && c.up !== false && c.c && !off(c) ? moreOf(c.c.e) : 0); }, 0);
// n枚を手札などからマナチャージしてよいか → 止める時の文（よければ ""）。manual：効果を手で処理している間（数えないので、いつでもよい）
export function chargeStop(st, n, { opp = false, off } = {}) {
  if (opp) return "相手のターンです。マナチャージは自分のターンだけです";
  if (st.ended) return "ターンが終わっています。マナチャージは次の自分のターンにできます";
  const max = chargeMax(st, off);
  return chargeCount(st) + n > max ? `マナチャージは1ターンに${max}回です` : "";
}
