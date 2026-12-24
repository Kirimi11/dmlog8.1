// 本物の処理の先読みを使う場面（2026-12-24）。kind：c（マナ）・u（使うカード）・a（攻撃）
export function realLookWhen(kind, x) {
  const W = (typeof window !== "undefined" && window.__dmlogRealKinds) || "ua";
  return W.includes(kind);
}
// 効果の選び方の候補：0番はふつうの判断（clicks なし）。ほかは押し方の並び。相手・自分のカードを1枚選ぶ、または「してもよい」の時だけ
// D：{ btns:[{t}], oc:[要素], pc:[要素], sel, on(i), mn(id) }。相手の手札を見て捨てさせる枚数は、いつも最大（ユーザーの決まり）なので比べない
const SKIP = "^(選ばない|しない|使わない|いいえ|ここでやめる)$";
export function fxLookOpts(ax, D) {
  if (!ax || D.sel || ax.look || ax.view || ax.randPick || ax.forOpp) return null;
  const out = [{ clicks: null, label: "ふつうの判断" }], may = !!(ax.may || ax.upTo), skip = D.btns.some((b) => new RegExp(SKIP).test(b.t));
  if ((ax.k === "oact" || ax.k === "pick") && (ax.n || 1) === 1) {
    const l = ax.k === "oact" ? D.oc.map((d) => ({ a: "data-ocand", v: d.dataset.ocand, n: D.on(+d.dataset.ocand), s: +d.dataset.opick || 0 })) : D.pc.map((d) => ({ a: "data-pcand", v: d.dataset.pcand, n: D.mn(d.dataset.pcand), s: 0 }));
    const seen = new Set();
    for (const x of l.sort((p, q) => q.s - p.s)) { if (!x.n || seen.has(x.n) || out.length > 4) continue; seen.add(x.n); out.push({ clicks: [{ a: x.a, v: x.v }, { t: "^決定" }], label: `《${x.n.replace(/t$/, "").split("／")[0]}》を選ぶ` }); }
    if (seen.size < 2 && !may) return null;
  } else if (ax.k !== "ask" && !may) return null;
  if (skip && (may || ax.k === "ask")) out.push({ clicks: [{ t: SKIP }], label: "使わない" });
  return out.length > 2 || (out.length === 2 && (may || ax.k === "ask")) ? out : null;
}
// ふつうの先読みの答え b と、本物の処理の答え a を合わせる：b の手より、はっきりよい手が a にある時だけ a を選ぶ（少しの差はまぐれなので b のまま）
export const REAL_MARGIN = 0.04;
export function better(a, i, base, margin) {
  const v = (a.vals || []).map((x) => x[i] - x[base]), n = v.length, d = a.rate[i] - a.rate[base];
  const sd = n > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - d) ** 2, 0) / (n - 1) / n) : 0;
  return d > margin && d > sd;
}
export function mergeReal(a, b) {
  const m = (typeof window !== "undefined" && window.__dmlogRealMargin) || REAL_MARGIN;
  if (!a || !a.n) return b;
  const base = b && b.n ? b.best : 0;
  return a.best !== base && better(a, a.best, base, m) ? { ...a, over: 1 } : b && b.n ? b : { ...a, best: base };
}
