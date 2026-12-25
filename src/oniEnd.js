// 12-25：鬼エンド（「クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいて、自分のマナゾーンに〜があれば、手札からコストを支払わずに〜」）
// 宣言は攻撃した時（条件を満たしていなくてもできる：公式Q&A 41650・39070）、条件は処理する時に見る（40396・44121）。
// 宣言した分は、条件を満たすまで待機の一覧に出さずに持っておき（聞かない）、満たしたら待機へ、待機中に満たさなくなったら戻す。
// 攻撃を通す時までに満たさなければ消える。その攻撃のブレイクで0になっても使えない（次の攻撃から）
// D：{ side: "me" | "opp"（だれの攻撃か）, key: 攻撃の番号, effs }。ok(e)：いま条件を満たすか
export const oniOk = (s0, civs, { oppNone, have }) => (!s0.z.shield.length || !!oppNone) && (civs || []).every((v) => have.has(v));
export function oniSplit(D, wait, ok) {
  const back = wait.filter((w) => w.kind === "onien" && !ok(w));
  const all = [...((D && D.effs) || []), ...(D ? back : [])];
  const go = all.filter(ok);
  return { wait: [...wait.filter((w) => !back.includes(w)), ...go], D: D ? { ...D, effs: all.filter((e) => !go.includes(e)) } : null, back, go };
}
