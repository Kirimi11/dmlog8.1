// 合体・裏返しと進化の場面で使う小道具（12-26、枝 claude/qa-fuse-evo）
export { F } from "./lib.mjs";
export const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^(する|使う)$/";
export const idOf = (P, n, z = "battle") => { const s = P.st(), nn = (t) => t.normalize("NFKC").replace(/\s/g, ""); return s.z[z].find((i) => nn(s.cards[i].n).includes(nn(n))); };
// ウエポンを付ける・リンクさせる（2枚はおたがい、3枚目は真ん中を指す）
export const eq = (x, k, w, c) => { const P = x[k], a = idOf(P, w), b = idOf(P, c); P.S().change("点検：装備", (s) => { s.cards[a] = { ...s.cards[a], cross: b }; }); };
export const lk = (x, k, ...ns) => { const P = x[k], l = ns.map((n) => idOf(P, n)); P.S().change("点検：リンク", (s) => { const set = (i, j) => (s.cards[i] = { ...s.cards[i], link: j }); if (l.length === 2) set(l[0], l[1]), set(l[1], l[0]); else set(l[0], l[1]), set(l[1], l[0]), set(l[2], l[1]); }); };
export const linked = (P, n) => { const s = P.st(), i = idOf(P, n), l = s.cards[i] && s.cards[i].link; return (l != null && s.z.battle.includes(l)) || s.z.battle.some((b) => s.cards[b].link === i); };
export const fxp = (from, to, n, o = {}) => (x) => { const P = x[o.p || "A"]; x.fx(P, [{ k: "pick", from, n: 1, may: false, to, f: {}, only: [idOf(P, n, from)], ...(o.s || {}) }]); };
export const hyput = (n, o) => fxp("hyper", "battle", n, o); // 超次元ゾーンから出す
export const flip = (n, p = "A") => (x) => { const P = x[p]; x.fx(P, [{ k: "flipself", src: idOf(P, n) }]); };
export const face = (P, n) => idOf(P, n) != null;
export const hz = (P) => P.z().hyper.map((i) => P.st().cards[i].n);
export const PM = { payMana: true };
export const canAtk = (P, n) => { const i = idOf(P, n); return i != null && !!P.S().canAttack(i); };
export const pw = (P, n) => P.S().powOf ? P.S().powOf(idOf(P, n)) : null;
