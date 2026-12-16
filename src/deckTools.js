// デッキの道具（デッキを比べる・前の保存・検索のかんたん条件）。画面のない計算だけ。テストは node tools/deck-tools-test.mjs

// 2つのデッキを比べる：a にだけ多いカード（moreA）、b にだけ多いカード（moreB）、同じ枚数のカードの数（same）
// 枚数の差が大きい順、同じなら名前順
export function deckDiff(a = [], b = []) {
  const sum = (cs) => {
    const m = new Map();
    (cs || []).forEach((x) => x && x.n && m.set(x.n, (m.get(x.n) || 0) + (Number(x.q) || 0)));
    return m;
  };
  const A = sum(a);
  const B = sum(b);
  const moreA = [];
  const moreB = [];
  let same = 0;
  new Set([...A.keys(), ...B.keys()]).forEach((n) => {
    const qa = A.get(n) || 0;
    const qb = B.get(n) || 0;
    if (qa > qb) moreA.push({ n, a: qa, b: qb });
    else if (qb > qa) moreB.push({ n, a: qa, b: qb });
    else if (qa > 0) same++;
  });
  const by = (x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b) || (x.n < y.n ? -1 : x.n > y.n ? 1 : 0);
  moreA.sort(by);
  moreB.sort(by);
  const total = (m) => [...m.values()].reduce((s, v) => s + v, 0);
  return { moreA, moreB, same, totalA: total(A), totalB: total(B) };
}

// 前の保存：デッキを保存するとき、カードが変わっていたら、保存する前の中身を prev に残す（比べるシートの「前の保存」）
// カードが変わっていなければ（名前・メモだけ直したなど）、前からある prev をそのまま引きつぐ。残すのは1つ前だけ
export function withPrev(old, entry) {
  if (!old) return entry;
  const d = deckDiff(old.cards, entry.cards);
  if (d.moreA.length || d.moreB.length) return { ...entry, prev: { name: old.name || "", cards: (old.cards || []).map((x) => ({ n: x.n, q: x.q })), savedAt: old.updatedAt || "" } };
  return old.prev ? { ...entry, prev: old.prev } : entry;
}

// 検索のかんたん条件：コストのボタン（"1"〜"6" はそのコストだけ、"7+" は7以上）。同じボタンをもう一度押すと外す
export const QUICK_COSTS = ["1", "2", "3", "4", "5", "6", "7+"];
export function quickCostRange(v) {
  return v === "7+" ? ["7", ""] : [v, v];
}
export function quickCostOn(costMin, costMax, v) {
  const [lo, hi] = quickCostRange(v);
  return String(costMin) === lo && String(costMax) === hi;
}
export function toggleQuickCost(costMin, costMax, v) {
  return quickCostOn(costMin, costMax, v) ? ["", ""] : quickCostRange(v);
}

