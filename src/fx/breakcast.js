// 担当 breakcast：「このクリーチャーの各ブレイクの前に、〜」（芸魔王将 カクメイジンの呪文を唱える・覇炎竜 ボルシャック・ライダーのメクレイド・
// MAX・ザ・ジョニーのシールド化・ドラゴン・ブレイカー・マスター・ブレイカーなど）の処理の順番（総合ルール 509.3・509.4、公式Q&A 43805・43086・43864・43802・47357）
// ①ブロックされなかったら、ブレイクするシールドを決める（数もここで決まる。あとでブレイクできる数が増えても足さない）
// ②ブレイクの前の能力をブレイクする数だけすべて解決し、それで待機した効果も解決する
// ③①で決めたシールドのうち、まだシールドゾーンにあるものをブレイクする。すべてなくなっていたら、ダイレクトアタックにはならず攻撃は中止
// 対戦では守る側が①を決めて brkq を送り、攻撃側が②を終えたら brkgo を返す（src/SoloPlay.jsx の vsTake・brkPreStart）。

// 対戦（守る側）：決めていたシールド locked のうち、いまシールドゾーン shield にあるもの。{ ids, cancel }
export function brkRemain(locked, shield) {
  const have = new Set(shield || []);
  const ids = (locked || []).filter((x) => have.has(x));
  return { ids, cancel: (locked || []).length > 0 && ids.length === 0 };
}

// 一人回し（相手のシールドは枚数だけ）：決めていた数 lockN と、いまの相手のシールドの数 opp。{ n, cancel }
export function brkSolo(lockN, opp) {
  if (lockN == null) return { n: null, cancel: false };
  return { n: lockN, cancel: lockN > 0 && opp <= 0 };
}
