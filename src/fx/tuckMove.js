// 「出たカードを下に置いてもよい」（創世竜 Drache der'Zen・マニフェスト ＜ファイナル.Star＞）で、解決する時に「それ」がどこにいるか。
// 公式Q&A 48038（2026-12-26 ユーザーが「公式に合わせる」。12-24 の「Aごと入る」決まりは、これで置き換わった）：
// 先にほかの効果でどれかの下に置かれていたら、対象のタマシードがなくなったので、何もせずに終わる（A・Bの2体でも、Aごと B の下には入らない）。
// ただし、その上に進化クリーチャーなどが重なって「1つのエレメント」になっている時は、その重なったカードごと（上のカードの方が後から出ている：entK）。
// z：ゾーン（{ battle: [id] … }）、cards：{ id: { under: [id], entK } }、tid：置くカード
// → { move（動かすカードの id。なければ null）, parent（上に重なっているカード。なければ null） }
export function tuckMove(z, cards, tid) {
  const battle = (z && z.battle) || [];
  if (Object.values(z || {}).some((ids) => (ids || []).includes(tid))) return { move: battle.includes(tid) || !z.battle ? tid : null, parent: null };
  const p = battle.find((h) => ((cards[h] && cards[h].under) || []).includes(tid));
  if (p == null || !(((cards[p] || {}).entK || 0) > ((cards[tid] || {}).entK || 0))) return { move: null, parent: null };
  return { move: p, parent: p };
}
