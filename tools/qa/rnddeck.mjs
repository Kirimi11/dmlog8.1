// 乱数のデッキ（CPUどうしの試し対戦で、いろいろなカードの重なりを通すため）：node tools/qa/rnddeck.mjs 60 1 > /tmp/rd.json → node tools/cpumatch/run.mjs --decks /tmp/rd.json --a 乱 --b 乱 --games 60
// 文明2つの、質問が多いカードか新しいカードから10種類×4枚。コストは低い物を多めに
import fs from "node:fs"; import path from "node:path";
const R = path.join(import.meta.dirname, "../.."), J = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8")), N = +(process.argv[2] || 40); let a = +(process.argv[3] || 1) * 7919;
const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const qa = J("public/qa.json").by, L = J("public/cards.json").filter((c) => !/サイキック|ドラグハート|GR|禁断|零龍|エグザイル|オレガ|オーラ|ドリーム|セル|ルール|儀|ランド|カード|超次元/.test(c.t || "") && /^\d+$/.test(c.k) && ((qa[c.n] || []).length >= 2 || /^dm(?:2[3-6])/.test(c.i || ""))), V = ["光", "水", "闇", "火", "自然"], out = [];
for (let i = 0; i < N; i++) { const v = [V[Math.floor(r() * 5)], V[Math.floor(r() * 5)]], P = L.filter((c) => (c.c || []).every((x) => v.includes(x) || x === "無色")), ks = [2, 2, 3, 3, 4, 4, 5, 6, 7, 8], used = new Set(), cs = [];
  for (const k of ks) { const q = P.filter((c) => +c.k === k && !used.has(c.n)); const c = (q.length ? q : P)[Math.floor(r() * (q.length || P.length))]; used.add(c.n); cs.push({ n: c.n, q: 4 }); }
  out.push({ name: `乱${i + 1}（${[...new Set(v)].join("")}）`, cards: cs }); }
console.log(JSON.stringify(out));
