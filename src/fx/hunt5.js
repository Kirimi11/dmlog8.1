// 担当 hunt5：ランダムなデッキの総当たりで見つけた不具合の直し（SoloPlay.jsx から使う小さな関数）

// カードに書いてあるパワー（盤面の計算の元）。「∞」は無限大（帝王坂∞・∞龍 ゲンムエンペラーなど。前は0と読んでいた）
// 「0000+」「5000-」などは数字の部分だけ（いままでどおり）
export function basePowerH5(c) {
  const p = String((c && c.p) || "").trim();
  if (p === "∞") return Infinity;
  return parseInt(p.replace(/[^\d]/g, ""), 10) || 0;
}

// 対戦で送るパワー：∞は JSON で null になるので数字にしない（攻撃は inf の印、表示は「∞」）
export function powerTextH5(v) {
  return v === Infinity ? "∞" : v;
}

// Jチェンジ・Jクライム：入れ替えて出たクリーチャー（atk.jsw）は「攻撃する時」をもう一度使えない
export function jSwapOpenH5(atk) {
  return !!atk && !atk.jsw;
}
