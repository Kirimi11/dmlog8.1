// 12-25：コストの増減を見せるための整理（計算は SoloPlay の payInfo・redsFor のまま）。
// 行 { label, note, red（負なら増える）, type, key } のうち、効いている分を「何で・いくつ」にまとめる
export const nameOf = (r) => { const s = String(r.label || ""), m = s.match(/^(《[^》]+》)/); return m ? m[1] : s.split("：")[0].replace(/コストを\d+(少なく|多く)$/, "").trim() || "このカードの能力"; };
export const forced = (r) => /^強制/.test(r.note || "");
export const whyOf = (reds, on) => {
  const m = new Map();
  for (const r of reds || []) {
    if (r.type !== "toggle" || !(on || {})[r.key] || !r.red) continue;
    const n = nameOf(r), x = m.get(n) || { n, d: 0, k: 0 };
    x.d -= r.red; x.k++; m.set(n, x);
  }
  return [...m.values()];
};
export const whyText = (l) => l.map((x) => `${x.n}${x.k > 1 ? `×${x.k}` : ""} ${x.d > 0 ? "＋" : "−"}${Math.abs(x.d)}`);
