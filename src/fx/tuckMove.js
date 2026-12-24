// 担当 sousei4：「出たカードを下に置いてもよい」（創世竜 Drache der'Zen など）で、置くカードがもうほかのクリーチャーの下にある時の動き。
// 創世竜A・Bがいてタマシードが出た時、Aの効果でそれをAの下に置き、続けてBの効果も使うと、AとAの下のカードがまとめてBの下に入る
// （2026-12-24 ユーザーに教わった処理）。z：ゾーン（{ battle: [id] … }）、cards：{ id: { under: [id] } }、tid：置くカード
// → { move（動かすカードの id）, parent（いまの親。なければ null） }。親そのものは置く先に選べない
export function tuckMove(z, cards, tid) {
  const inZone = Object.values(z || {}).some((ids) => (ids || []).includes(tid));
  const parent = inZone ? null : ((z && z.battle) || []).find((p) => ((cards[p] && cards[p].under) || []).includes(tid)) ?? null;
  return { move: parent != null ? parent : tid, parent };
}
