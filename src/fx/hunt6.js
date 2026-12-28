// 担当 hunt6：hunt5 の残り（パワー-∞・0000+ のパワー0・CPUのくり返すガチンコ・ジャッジ）の直し

// 「パワーを-∞する」は効果文の読みで -99999 にしている（effects.js の cleanText0）
export const NEG_INF_H6 = -99999;
export function isNegInfH6(v) {
  return typeof v === "number" && v <= NEG_INF_H6;
}
// ログの「パワーを+N／-N」の表示（-∞ は「-∞」）
export function powDeltaTextH6(v) {
  return isNegInfH6(v) ? "-∞" : `${v > 0 ? "+" : ""}${v}`;
}

// 総合ルール 108.1c：∞は有限の数を足し引きしても∞のまま。ただし -∞ されたときはパワー0以下になり破壊される
// （公式Q&A 2023.6.23：邪闘 シスで -∞ された ∞龍 ゲンムエンペラーはパワー0になり破壊される。∞に有限の+があっても同じ）
export function powerAfterNegInfH6(power, negInf) {
  if (!negInf) return power;
  return power === Infinity || power > 0 ? 0 : power;
}

// 状況起因処理（パワー0以下で破壊）で見るカードか
// ・カードのパワーが1以上（∞も含む）
// ・「0000+」で、自分のパワーを決める能力（+N）をアプリが読めているもの（命運の守護者ティオス・勇気の爪 コルナゴなど）
//   読めない能力（超神龍バリアント・バデス「下のカードの合計」・紅神龍オグリストヴァル「手札1枚につき」など）でパワーが決まるカードは、これまでどおり見ない
export function powerCheckedH6(c, base, buffs) {
  if (base > 0 || base < 0) return true;
  if (!/^0+\+$/.test(String((c && c.p) || "").trim())) return false;
  return (buffs || []).some((b) => b && b.target === "self" && !b.unknown && b.power > 0);
}

// CPU：「負けるか中止するまでガチンコ・ジャッジする」をもう一度するか
// ・勝って意味のある回数（targets：gachiTargetsH6）にもう届いた時はやめる
// ・何回でもできるが、くり返しすぎない（上限 cap 回。山札が少ない時もやめる）
export function cpuGachiMoreH6({ wins = 0, targets = 99, deck = 40, cap = 5 } = {}) {
  if (wins >= targets) return false;
  if (wins >= cap) return false;
  if (deck <= 5) return false;
  return true;
}

// 勝った数で何をするかから、勝って意味のある回数の目安（カードの効果文から）
// ・相手のクリーチャーを選ぶ（ビバ・ラ・レヴォリューション：-4000）→ 相手のクリーチャーの数（1体に2回まで）
// ・相手のクリーチャーまたはシールド（勝利宣言 鬼丸「V」）→ クリーチャー＋シールド
// ・シールドをブレイク（R.S.F.K.・鬼無双 カイザー「勝」）→ 相手のシールドの数（＋1 でとどめのぶん）
// ・手札から出す（真実の名 タイガー・レジェンド）→ 手札の数
// ・引く・マナに置く（アクア・PTA・華麗の超人）→ 上限まで
export function gachiTargetsH6(text, { oppCre = 0, oppSh = 5, hand = 0, vs = false } = {}) {
  const t = String(text || "").normalize("NFKC").replace(/次の効果を使う。(?:\([^)]*\))?\s*\n\s*[▶►]\s*/g, ""); // 担当 onikiri：鬼丸「V」の「次の効果を使う。▶〜」を1行で見る
  const m = t.match(/勝った(?:数|回数)、([^\n]*)|勝つたび、([^\n]*)/);
  const after = m ? m[1] || m[2] || "" : t;
  if (/クリーチャーまたはシールド/.test(after)) return vs ? oppCre + oppSh : 99;
  if (/相手の(?:[^。]*)?クリーチャー/.test(after) && !/ブレイク/.test(after)) return vs ? oppCre * 2 : 0;
  if (/ブレイク/.test(after)) return vs ? oppSh + 1 : 99;
  if (/手札から/.test(after)) return hand;
  return 99;
}
