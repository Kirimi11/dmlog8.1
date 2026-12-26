// 場面を書く時の近道：カード名の一部から、正しい名前を引く（空白・全角半角は気にしない。いちばん短い名前を選ぶ）
import fs from "node:fs";
const L = JSON.parse(fs.readFileSync(new URL("../../public/cards.json", import.meta.url))), nm = (s) => String(s).normalize("NFKC").replace(/\s/g, "");
export const N = (w) => { const k = nm(w), h = L.map((c) => c.n).filter((n) => nm(n).includes(k)).sort((a, b) => (nm(a) === k ? -1 : nm(b) === k ? 1 : a.length - b.length)); if (!h.length) throw new Error("カードがない：" + w); return h[0]; };
export const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/";
