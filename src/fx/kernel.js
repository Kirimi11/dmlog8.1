// 担当 kernel：ツインパクトの片面と同じ名前の「ふつうのカード」（ツインパクトではない別のカード）
// 例：《青寂の精霊龍 カーネル》（クリーチャーだけ）と《青寂の精霊龍 カーネル／サイレント・ジェラシー》（ツインパクト）は別のカード。
// 絵柄がほぼ同じで、検索ではふつうのカードが先に出るため、ふつうのカードをデッキに入れてしまうと
// 一人回し・対戦で呪文側が使えない（ツインパクトとして動かない）。
// ふつうのカードに、同じ名前のツインパクト版の名前を _tw で持たせ、検索ではすぐ後ろに並べ、デッキ編集で入れ替えられるようにする。

// list：cards.json のカード、byName：正規化した名前 → カード、norm：名前の正規化
export function markTwinVersions(list, byName, norm) {
  let n = 0;
  list.forEach((c) => {
    if (!String(c.n || "").includes("／") || !(c.b || []).length) return;
    c.n.split("／").forEach((part) => {
      const o = byName.get(norm(part));
      if (!o || o === c || String(o.n).includes("／")) return;
      if (!(o._tw || (o._tw = [])).includes(c.n)) {
        o._tw.push(c.n);
        n++;
      }
    });
  });
  return n;
}

// 同じ名前のツインパクト版の名前（なければ []）
export const twinVersionsOf = (c) => (c && c._tw) || [];

// 検索結果：ツインパクト版を、同じ名前のふつうのカードのすぐ後ろに移す（両方が結果にあるときだけ）
export function placeTwinsAfter(out) {
  const names = new Set(out.map((c) => c.n));
  const move = new Set();
  out.forEach((c) => twinVersionsOf(c).forEach((t) => names.has(t) && move.add(t)));
  if (!move.size) return out;
  const byN = new Map(out.map((c) => [c.n, c]));
  const res = [];
  const done = new Set();
  out.forEach((c) => {
    if (move.has(c.n) && !done.has(c.n)) {
      // 元のふつうのカードがまだ後ろにある：そこで入れる
      return;
    }
    if (done.has(c.n)) return;
    res.push(c);
    done.add(c.n);
    twinVersionsOf(c).forEach((t) => {
      if (move.has(t) && !done.has(t)) {
        res.push(byN.get(t));
        done.add(t);
      }
    });
  });
  // 念のため：入れそびれたもの
  out.forEach((c) => !done.has(c.n) && res.push(c));
  return res;
}

// デッキの中の、ツインパクト版があるふつうのカード：[{ n, tw: [ツインパクト版の名前] }]
export function twinHints(cards, find) {
  return (cards || []).flatMap((x) => {
    const c = find(x.n);
    const tw = twinVersionsOf(c).filter((t) => !(cards || []).some((y) => y.n === t));
    return tw.length ? [{ n: x.n, tw }] : [];
  });
}

// デッキの x.n を ツインパクト版 tw に入れ替える（すでにあれば枚数を足す）
export function swapToTwin(cards, n, tw) {
  const from = cards.find((x) => x.n === n);
  if (!from) return cards;
  const has = cards.some((x) => x.n === tw);
  return cards.flatMap((x) => (x.n === n ? (has ? [] : [{ ...x, n: tw }]) : x.n === tw ? [{ ...x, q: x.q + from.q }] : [x]));
}
