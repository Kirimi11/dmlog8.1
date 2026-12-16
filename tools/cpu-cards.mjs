// テスト用：public/cards.json と cards-text.json を読み、名前でカードを探す（cards.jsx の normCard と同じ見分け方）
import { readFileSync } from "node:fs";
const root = new URL("../public/", import.meta.url);
const list = JSON.parse(readFileSync(new URL("cards.json", root), "utf8"));
const text = JSON.parse(readFileSync(new URL("cards-text.json", root), "utf8"));
const norm = (s) => (s || "").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(/[\s《》「」『』〈〉＜＞<>・･·•∙=＝\-‐－ー―〜~、。,.!！?？'‘’"“”〝〟´`()（）\[\]【】{}/／\\:：;；#＃&＆★☆♪…‥*＊+＋_|｜]/g, "");
const by = new Map();
list.forEach((c) => {
  const t = text[c.n];
  if (t) [c, ...(c.b || [])].forEach((f, i) => t[i] && (f.e = t[i]));
  const ks = [c.n, ...(c.b || []).map((b) => c.n.split("／")[0] + "／" + b.n), ...(c.b || []).map((b) => b.n)];
  ks.forEach((k) => { const n = norm(k); if (n && !by.has(n)) by.set(n, c); });
});
export const findCard = (n) => by.get(norm(n)) || by.get(norm(String(n).split("／")[0])) || null;
export const rowsOf = (cards) => cards.map(([n, q]) => ({ n, q, c: findCard(n) }));
