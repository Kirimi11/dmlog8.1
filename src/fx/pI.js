import { costNum } from "../numSet.js";
// 手が空いた時の点検 I（12-24 環境）：環境デッキのカードで、読めていたのに効いていなかった能力
// - loseEvoPI：「自分がゲームに負ける時、かわりにこのタマシードから進化できるコスト5以下のデモニオ・クリーチャーを1体、自分の手札からこの上に置いてもよい」（一王二命三眼槍の封）
//   act（「かわりに」の後ろ）→ { max（コストの上限・なければ null）, word（種族など・なければ null） } か null
export function loseEvoPI(act) {
  const m = String(act || "").normalize("NFKC").match(/^このタマシードから進化できる(?:コスト(\d+)以下の)?(.*?)(?:・)?(?:進化)?クリーチャーを1体、自分の手札からこの上に置/);
  if (!m) return null;
  return { max: m[1] ? +m[1] : null, word: m[2] ? m[2].replace(/・$/, "") : null };
}
// 手札のカード c を、そのタマシード tama の上に置けるか（進化クリーチャーで、コスト・種族が合い、tama から進化できる）
//   evoInfo・evoMatch は effects.js のもの（S-MAX進化は null：カードの上には置けない）
export function loseEvoOkPI(spec, c, tama, evoInfo, evoMatch) {
  if (!spec || !c || !/進化/.test(c.t || "") || !/クリーチャー/.test(c.t || "")) return false;
  if (spec.max != null && !(costNum(c.k) <= spec.max)) return false;
  if (spec.word && ![c, ...(c.b || [])].some((f) => ((f && f.r) || []).some((r) => String(r).includes(spec.word)))) return false;
  let info = null;
  try { info = evoInfo(c); } catch { info = null; }
  if (!info) return false; // S-MAX進化は、カードの上に置いて出せない（公式Q&A 41463。前は置けることにしていた）
  try { return !!evoMatch(info, tama); } catch { return false; }
}
