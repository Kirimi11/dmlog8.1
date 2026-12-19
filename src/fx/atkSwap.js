// 攻撃中のクリーチャーの入れ替え（革命チェンジ・侵略・Jチェンジ・Jクライム）を使えるか、と
// ブレイクするシールドを選べるか。SoloPlay.jsx の攻撃の画面・atkwait・useAtk・jSwaps が同じ判定を使う。
//
// ルール（docs/engine-spec/02-rules-model.md §4.9・§4.11）
// - 革命チェンジ・侵略は「攻撃を始めたクリーチャー（そのクリーチャー）」についての誘発。解決する時に
//   そのクリーチャーがバトルゾーンにいなければ失敗する（自分の能力・相手の効果のどちらで離れても同じ）。
//   公式Q&A 49148（スレイヤーで破壊→革命チェンジは失敗）・43067・《凶鬼67号 アゴクイ》のQ&A（自分で破壊→失敗）。
// - 革命チェンジ・Jチェンジで入れ替わって出たクリーチャーは、攻撃を始めたものとは別のクリーチャー（400.5）。
//   そのあと残りの革命チェンジ・侵略は失敗する（Q&A 46235・40284「革命チェンジを2つ以上同時に…」）。
//   入れ替わって出たクリーチャーで新しく宣言もできない（506.3a・Q&A 40194）。
//   侵略・進化は同じクリーチャーのまま（Q&A 42499）なので、そのあとの革命チェンジは使える（Q&A 48937）。
// - 条件は攻撃を始めた時（宣言できるか：Q&A 48946）と、解決する時（Q&A 40836・37815）の両方で満たす。
// - ブレイクするシールドは、攻撃の段階（攻撃する時の誘発・宣言・ブロック）が終わってから選ぶ（509.3）。

const SWAP_K = new Set(["invade", "change", "jchange", "jclimb"]);

// 入れ替え系を使えない理由（null なら使える）
//   atk：s.atk（id＝いま攻撃しているクリーチャー、oid＝攻撃を始めたクリーチャー、gone＝離れた、sw＝別のクリーチャーに入れ替わった）
export function atkSwapBlock(atk) {
  if (!atk) return "none";
  if (atk.gone) return "gone";
  if (atk.sw || atk.jsw) return "swapped";
  if (atk.nodecl) return "passed"; // 「使わない」を選んだ（506.3b：宣言は効果の解決の前にまとめて行う）
  return null;
}

export function atkKindOpen(atk, k) {
  return !SWAP_K.has(k) || !atkSwapBlock(atk);
}

export function atkSwapWhy(atk, name) {
  const b = atkSwapBlock(atk);
  const nm = name ? `《${name}》` : "攻撃を始めたクリーチャー";
  if (b === "gone") return `${nm}がバトルゾーンを離れたので、革命チェンジ・侵略は使えません`;
  if (b === "swapped") return `${nm}はもう入れ替わっている（攻撃しているのは別のクリーチャー）ので、革命チェンジ・侵略は使えません`;
  if (b === "passed") return "侵略・革命チェンジなどは「使わない」を選んだので、この攻撃ではもう使えません";
  if (b === "none") return "攻撃しているクリーチャーがいません";
  return "";
}

// 条件に合うか：攻撃を始めた時のカード（orig）と、いま攻撃しているカード（cur：侵略で進化していればその進化クリーチャー）の両方
//   match(f, card) は matchCond(f, card, "battle") を渡す
export function atkCondOk(f, orig, cur, match) {
  if (!f || f.loose) return false;
  return !!(orig && cur && match(f, orig) && match(f, cur));
}

// 入れ替えた後の s.atk（別のクリーチャーになった印）
export function atkAfterSwap(atk, id, extra) {
  return { ...atk, oid: atk.oid != null ? atk.oid : atk.id, id, sw: 1, ...(extra || {}) };
}

// ブレイクするシールドを選べないときの理由（null なら選べる）
//   busy：自分の効果の処理・待機・誘発の確認がある／opp：相手の画面がまだ処理中／decl：使える侵略・革命チェンジなどが残っていて、使うか決めていない
export function shieldPickLock({ busy, opp, decl, name }) {
  if (busy) return `先に${name ? `《${name}》の` : ""}効果の処理を終えてください（終わるとシールドを選べます）`;
  if (opp) return "相手がまだ効果を処理しています。終わるとシールドを選べます";
  if (decl) return "先に、侵略・革命チェンジなどを使うか決めてください（使わないなら「使わない」）";
  return null;
}
