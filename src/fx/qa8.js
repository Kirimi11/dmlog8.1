// 公式Q&Aとの照合（8回目）で足したしくみ（担当 qa8）

// 離れるかわりに払う支払い（s4）が本当に払えたかを数える：選ぶゾーンの枚数
// 表向きのシールドを選ぶ支払い（煌龍 サッヴァークの「表向きのカードを墓地へ」・ボルシャック・カクメイジンの「裏向きにする」）は、
// 束の下のカードがシールドとして残る・裏返すだけで、ゾーンの数が減らない。束の中の枚数と表向きの数を足して数える
export function qa8PayCount(s, from, upOnly) {
  const z = (s && s.z && s.z[from]) || [];
  if (!upOnly) return z.length;
  return z.reduce((t, id) => t + 1 + (((s.cards || {})[id] || {}).under || []).length + (((s.cards || {})[id] || {}).up ? 1 : 0), 0);
}
