// カードの仕分け表の共通部分（読み取り read.br ＋ 決まり rules.mjs → 表 table.json）
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { createHash } from "node:crypto";
const R = path.join(import.meta.dirname, "../..");
export const READ = path.join(import.meta.dirname, "read.br"), TABLE = path.join(import.meta.dirname, "table.json");
export const srcHash = () => { const h = createHash("sha1"); for (const f of ["src/effects.js", ...fs.readdirSync(path.join(R, "src/fx")).filter((x) => x.endsWith(".js")).sort().map((x) => "src/fx/" + x), "public/cards-text.json"]) h.update(f).update(fs.readFileSync(path.join(R, f))); return h.digest("hex").slice(0, 12); };

const J = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
const arr = (o) => (Array.isArray(o) ? o : Object.values(o));
export const noPar = (s) => { let p; do { p = s; s = s.replace(/[（(][^（）()]*[）)]/g, ""); } while (p !== s); return s; };
export const textOf = (l) => noPar(l.normalize("NFKC")).trim();
export const loadRead = () => JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(READ)));
const KW = /^(?:[WTQ]・ブレイカー|ワールド・ブレイカー|パワード・ブレイカー|スーパー・S・トリガー|S・トリガー(?:・プラス)?|G・ストライク|ブロッカー|スピードアタッカー|マッハファイター|スレイヤー|ガードマン|EXライフ|ジャストダイバー|パワーアタッカー\+\d+|多色|マナゾーンに置く時、?このカードはタップして置く。?|※.*|プレミアム殿堂.*|殿堂.*|(?:覚醒|龍解|禁断解放).{0,2}[前後]⇒.*|)$/;
// 1行ずつの材料。i＝行の通し番号、n＝カード名
export function lines(D = loadRead()) {
  const by = new Map(arr(J("public/cards.json")).map((x) => [x.n, x])), env = new Set();
  for (const d of [...J("public/tier-lists.json").decks, ...J("tools/headless/bench-decks.json").decks]) for (const c of d.cards) { env.add(c.n); for (const n of c.n.split("／")) env.add(n); }
  const o = [];
  for (const [n, v] of D.v) {
    const c = by.get(n) || { n };
    for (const [f, l, r, p] of v) {
      const S = [], w = (x, e) => { if (Array.isArray(x)) for (const y of x) w(y, e); else if (x && typeof x === "object") { if (typeof x.k === "string") S.push(e ? { ...x, _e: e } : x); for (const k in x) if (k !== "f") w(x[k], e); } };
      for (const k in r) w(r[k], k.startsWith("E:") ? k.slice(2) : "");
      const T = textOf(l), t = f ? ((c.b || [])[f - 1] || {}).t || c.t || "" : c.t || "";
      const a = (f ? ((c.b || [])[f - 1] || {}).a : c.a) || c.a || [], known = [].concat(a).some((k) => T === String(k).normalize("NFKC") || T.split(/[:\s]/)[0].replace(/[<>]/g, "") === String(k).normalize("NFKC"));
      o.push({ i: o.length, n, f, l, L: l.normalize("NFKC"), T, r, S, p, c, t, known, j: JSON.stringify(r), kw: KW.test(T) || (known && !/\n/.test(T)) || /^[^。、:]{1,12}$/.test(T) ? 1 : 0, env: env.has(n) || n.split("／").some((q) => env.has(q)) });
    }
  }
  return o;
}
// 「見た」印（seen.json）：疑いの札（読み取りなし・文は任意・読みは強制 など）のうち、調べて正しかった行。同じ行は次からその札に出ない
// 印は「カード名・文・読み取り」から作るので、文か読み取りが変わった行は、また疑いの札に出る。付け方：find-card.mjs <条件> --seen <札>
export const SEEN = path.join(import.meta.dirname, "seen.json");
export const seenKey = (x) => createHash("sha1").update(`${x.n}\n${x.T}\n${x.j}`).digest("base64").slice(0, 8);
export const loadSeen = () => { try { return JSON.parse(fs.readFileSync(SEEN, "utf8")); } catch { return {}; } };
// 札を付ける：Map(札 → 行番号の並び)
export function tagAll(L, RULES) {
  const seen = Object.fromEntries(Object.entries(loadSeen()).map(([k, v]) => [k, new Set(v.split(" "))])), m = new Map(RULES.map((q) => [q.n, []])), auto = new Map(), add = (k, i) => { const a = auto.get(k) || auto.set(k, []).get(k); if (a[a.length - 1] !== i) a.push(i); };
  for (const x of L) {
    for (const q of RULES) if (q.w(x) && !(seen[q.n] && seen[q.n].has(seenKey(x)))) m.get(q.n).push(x.i);
    for (const s of x.S) if (/^[A-Za-z]/.test(s.k)) add("k:" + s.k, x.i);
    for (const k in x.r) add(k.startsWith("E:") ? "e:" + k.slice(2) : "fn:" + k, x.i);
  }
  for (const [k, a] of [...auto].sort()) m.set(k, a);
  return m;
}
export const pack = (a) => { let p = -1; return a.map((i) => { const d = (i - p).toString(36); p = i; return d.length > 1 ? d.length > 2 ? "(" + d + ")" : "_" + d.toUpperCase() : d; }).join(""); };
export const unpack = (s) => { const o = []; let p = -1; for (const m of s.matchAll(/\(([0-9a-z]+)\)|_([0-9A-Z]{2})|([0-9a-z])/g)) o.push((p += parseInt((m[1] || m[2] || m[3]).toLowerCase(), 36))); return o; };
export const loadTable = () => JSON.parse(fs.readFileSync(TABLE, "utf8"));
