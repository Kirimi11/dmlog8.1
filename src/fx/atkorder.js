// 担当 atkorder：攻撃を通す（ブロック・ブレイク・バトルへ進む）前に、「攻撃する時」の効果がすべて解決したかの判断。
// 自分の画面の効果（処理中・待機中・S・トリガーの宣言待ち）と、相手に送って相手の画面で処理している効果（返事 actack 待ち）の両方を見る。

export const ATK_ACK_MAX = 300000; // 相手から返事が来ない（古い画面・通信切れ）ときは5分で待つのをやめる
export const ATK_FORCE_MS = 15000; // 人が「攻撃を通す」を押して、相手の返事だけを待っている時間がこれを超えたら、待たずに進める

// 返事を待っている相手の処理があるか（pend：{ aq: 送った時刻 }）
export function oppAckBusy(pend, now = Date.now(), max = ATK_ACK_MAX) {
  return Object.values(pend || {}).some((at) => now - at < max);
}

// 攻撃を通すか：{ go: true } か { hold: true, force?: true（待たずに進める）, msg }
// local：自分の画面で処理中の効果がある／opp：相手の返事待ち／manual：人がボタンを押した／cpu：CPUが動かす画面／waited：待ちはじめてからの時間
export function atkGate({ local, opp, manual, cpu, waited }) {
  if (!local && !opp) return { go: true };
  if (manual && !cpu && !local && waited > ATK_FORCE_MS) return { go: true, force: true };
  return { hold: true, msg: local ? "「攻撃する時」の効果の処理が終わってから、攻撃を通します" : "相手が「攻撃する時」の効果を処理しています。終わったら自動で攻撃を通します（返事がなければ、少し待ってからもう一度押すと進めます）" };
}
