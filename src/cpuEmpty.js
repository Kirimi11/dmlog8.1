// 空撃ち（2026-12-28。cpuFlags().empty の時だけ）：いま唱えても何も起きない呪文を、使えるカードに数えない。どのデッキにも効く形で、カード名は使わない。
// 何も起きない＝相手のカードを選ぶ・相手のカードに働く文しかなくて、選べるカードが相手のバトルゾーンに1枚もない時。1つでもほかの効果があるか、読めない文があれば「起きる」とする。
import { parseBody } from "./effects.js";
const CUT = /^(?:逆転撃|G・ストライク|S・トリガー|スーパー・S・トリガー|シールド・プラス|アタック・チャンス)/;
// 続きの文（前の文で選んだカードの事）
const FOLLOW = /^(?:そうしたら、?|このターン、|次の[^。]*まで、?)?(?:そのクリーチャー|そのエレメント|そのカード|それ(?:ら)?)(?:は|を|の|と|に)/;
const OPP = /^(?:このターン、)?相手の(?!手札|山札|シールド|マナ|墓地|プレイヤー|ターン)[^。]*?(?:クリーチャー|エレメント|カード)/;
// 空撃ちでも得がある（呪文を唱えた時に働くカードが場にある、墓地や唱えた回数を数えるカードを持っている）
const MERIT_B = /呪文を(?:[^。]*?)唱え(?:た時|る時|るたび|たび)|呪文を唱えた/, MERIT_H = /(?:自分の)?墓地(?:に|の|にある)[^。]*?(?:枚|つ)(?:につき|以上)|このターン[^。]*?呪文を[^。]*?唱えて|手札が(?:1枚も)?な(?:い|けれ)/;
const cache = new Map();
const parts = (text) => {
  if (cache.has(text)) return cache.get(text);
  const b = String(text || "").split("\n").filter((l) => l.trim() && !CUT.test(l.trim())).join("\n").replace(/（[^（）]*）/g, "").trim(), ss = b.split(/(?<=。)|\n/).map((x) => x.replace(/^[■▶►・\s]+/, "").trim()).filter(Boolean);
  let on = false;
  // null：相手のカードに働く文だけではない
  const v = !ss.length || !ss.every((s) => (OPP.test(s) && !/自分|引く|引かせ|ブレイク|プレイヤー/.test(s) ? (on = true) : on && FOLLOW.test(s) && !/自分|引く/.test(s))) ? null : ss.filter((s) => OPP.test(s)).map((s) => { let f = null; try { const st = parseBody(s); f = (st.find((x) => x.k === "oact" && x.zone === "battle") || {}).f || null; } catch { f = null; } return { f, cr: !/エレメント|カード/.test(s) }; });
  if (cache.size > 400) cache.clear();
  cache.set(text, v);
  return v;
};
// ob：相手のバトルゾーン [{ n, p, nc }]、fit(f, o)：その条件に合うか
export function emptyCast(text, ob, fit) {
  const v = parts(text);
  return !!v && v.every(({ f, cr }) => !(ob || []).some((o) => o && !(cr && o.nc) && (!f || fit(f, o))));
}
export const castMerit = (board, hand) => board.some((t) => MERIT_B.test(t) || MERIT_H.test(t)) || hand.some((t) => MERIT_H.test(t));
