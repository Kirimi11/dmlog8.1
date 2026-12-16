// 公式Q&Aとの照合（4回目）で足した小さな処理
// 対戦：相手のクリーチャーをタップする効果を送ったあと、相手の盤面（スナップショット）が届くまでは、
// そのクリーチャーをタップしているものとして数える（「その後、相手のタップしているクリーチャー1体につき、カードを1枚引く」用）
const TAP = new WeakMap();
export function qa4NoteTap(snap, x, idx) {
  if (!snap || !x || x.to !== "tap" || x.zone !== "battle" || !Array.isArray(snap.battle)) return;
  const plain = !x.f || Object.keys(x.f).every((k) => k === "type");
  const add = idx && idx.length ? idx : x.who === "all" && plain && !x.tapf ? snap.battle.map((_, i) => i) : [];
  if (!add.length) return;
  TAP.set(snap, new Set([...(TAP.get(snap) || []), ...add]));
}
export function qa4TapView(snap) {
  const set = snap && TAP.get(snap);
  if (!set || !set.size || !Array.isArray(snap.battle)) return snap;
  return { ...snap, battle: snap.battle.map((o, i) => (o && typeof o === "object" && set.has(i) ? { ...o, tap: true } : o)) };
}
