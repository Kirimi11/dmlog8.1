// 担当 atkorder：攻撃を通す（ブロック・ブレイク・バトルへ進む）前に、「攻撃する時」の効果がすべて解決したかの判断。
// 自分の画面の効果（処理中・待機中・S・トリガーの宣言待ち）と、相手に送って相手の画面で処理している効果（返事 actack 待ち）の両方を見る。

export const ATK_ACK_MAX = 300000; // 相手から返事が来ない（古い画面・通信切れ）ときは5分で待つのをやめる
export const ATK_FORCE_MS = 15000; // 相手の返事だけを待っている時間がこれを超えたら、「待たずに進める」ボタンを出す（人が自分で押したときだけ進む。CPUは出さない）

// 返事を待っている相手の処理があるか（pend：{ aq: 送った時刻 }）
export function oppAckBusy(pend, now = Date.now(), max = ATK_ACK_MAX) {
  return Object.values(pend || {}).some((at) => now - at < max);
}

// 攻撃を通すか：{ go: true } か { hold: true, canSkip, msg }
// local：自分の画面で処理中の効果がある／opp：相手の返事待ち／cpu：CPUが動かす画面／waited：待ちはじめてからの時間
// 相手が処理中なら、人がボタンを押しても自動では進めない（相手が手札を選ぶのに15秒以上かかることはよくある）。
// canSkip：15秒たったら「待たずに進める」を別のボタンで出してよい
// live：相手がいま画面を開いて選んでいる（通信がつながっている）ことが分かっている。その間は15秒では「待たずに進める」を出さない（5分たったら出す。担当 orderwait 12-25）
export const forceMs = (live) => (live ? ATK_ACK_MAX : ATK_FORCE_MS);
export function atkGate({ local, opp, cpu, waited, live }) {
  if (!local && !opp) return { go: true };
  return { hold: true, canSkip: !local && !!opp && !cpu && waited > forceMs(live), msg: local ? "「攻撃する時」の効果の処理が終わってから、攻撃を通します" : "相手が「攻撃する時」の効果を処理しています。終わったら自動で攻撃を通します" };
}
