// 全カード点検のまとめ（2026-12-24）：line-view の結果を、文の型ごとにまとめ、怪しい行に印をつける
// 使い方：node tools/audit-pack.mjs <line-view の出力をまとめたファイル…> --out <packs.json>
//   型＝数字・文明・種族・カード名を伏せた文。同じ型で読み取りの形が違うもの（incon）、文の数字・文明・種族・能力名が読み取りに出てこないもの（miss）に印。
import fs from "node:fs";
const args = process.argv.slice(2);
const outP = args[args.indexOf("--out") + 1];
const R = new URL("..", import.meta.url).pathname;
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const by = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
const nk = (s) => String(s || "").normalize("NFKC");
const races = new Set(); for (const c of by.values()) for (const r of c.r || []) if (r.length > 1 && !/^[ぁ-ん]$/.test(r)) races.add(nk(r));
const raceRe = new RegExp([...races].sort((a, b) => b.length - a.length).map((r) => r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
const KW = "W・ブレイカー|T・ブレイカー|Q・ブレイカー|ワールド・ブレイカー|パワード・ブレイカー|スピードアタッカー|マッハファイター|ブロッカー|スレイヤー|S・トリガー|G・ストライク|EXライフ|ジャストダイバー|ガードマン|パワーアタッカー|シールド・フォース|アンタップ";
const noPar = (s) => { let p; do { p = s; s = s.replace(/[（(][^（）()]*[）)]/g, ""); } while (p !== s); return s; };
const tplT = (l) => nk(noPar(l)).replace(/《[^》]*》/g, "《N》").replace(raceRe, "R").replace(/[+\-−]?\d+/g, "#").replace(/光|水|闇|火(?!器)|自然/g, "C").replace(/C(?:[、,\/]C)+/g, "C").trim();
const tplR = (o) => Object.entries(o).filter(([k]) => k !== "evoInfo").map(([k, v]) => k + "=" + nk(v).replace(/《[^》]*》/g, "《N》").replace(raceRe, "R").replace(/\/[^/\n]*\//g, "/re/").replace(/[+\-−]?\d+/g, "#").replace(/光|水|闇|火|自然/g, "C").replace(/C(?: C)+/g, "C")).sort().join("\n");
const miss = (l, o, c) => {
  const t = nk(noPar(l)), r = nk(Object.values(o).join("\n")), m = [];
  if (!r) return ["読み取りなし"];
  for (const x of new Set(t.match(/\d+/g) || [])) { if (x === "1" || x === "0") continue; if (!new RegExp("(?<!\\d)" + x + "(?!\\d)").test(r)) m.push("数" + x); }
  for (const x of ["光", "水", "闇", "火", "自然"]) if (new RegExp(x + "(?:の|、|または|と|\\/|文明|か|を)").test(t.replace(raceRe, "R")) && !r.includes(x)) m.push("文明" + x);
  const nt = t.replace(/《[^》]*》/g, "");
  for (const x of new Set(nt.match(raceRe) || [])) if (!r.includes(x)) m.push("種族" + x);
  for (const x of new Set(nt.match(new RegExp(KW, "g")) || [])) if (!r.includes(x) && !(x === "アンタップ" && /untap|"?free/i.test(r)) && !(x === "ブロッカー" && /blocker/i.test(r))) m.push(x);
  for (const x of new Set(t.match(/《([^》]*)》/g) || [])) if (!r.includes(x.slice(1, -1))) m.push(x);
  if (/てもよい/.test(t) && !/may|upTo|opt|free|min:0/.test(r)) m.push("てもよい");
  if (/各ターン|ターンに1度|ターンに一度|はじめて|1ターンに/.test(t) && !/once|first|perTurn|tt|lim/i.test(r)) m.push("ターン1回");
  if (/なら、|であれば|ていれば|あれば/.test(t) && !/if|cond|need|min|max|Cond|ge|atLeast|when/.test(r)) m.push("条件");
  if (/相手/.test(t) && !/opp|oact|相手|foe|enemy/i.test(r)) m.push("相手");
  if (/バトルさせ|バトルする/.test(t) && !/fight|battle|bwin/i.test(r)) m.push("バトル");
  if (/多色|単色|無色/.test(t) && !/multi|mono|colorless|nociv|多色|単色|無色|rainbow|civN/i.test(r)) m.push("色");
  if (/ランダム|見ないで/.test(t) && !/rand|random|blind/i.test(r)) m.push("ランダム");
  if (/すべて|全て/.test(t) && !/all|99|すべて|every/i.test(r)) m.push("すべて");
  if (/好きな順|ランダムな順|シャッフル/.test(t) && !/shuf|bottom|order|search/i.test(r)) m.push("順");
  if (/アンタップし(?:て|た)|アンタップしない/.test(t) && !/untap|アンタップ/i.test(r)) m.push("アンタップ");
  return m;
};
const g = new Map(); let lines = 0;
for (const f of files) for (const row of fs.readFileSync(f, "utf8").split("\n")) {
  if (!row) continue; const { n, v } = JSON.parse(row); const c = by.get(n) || {};
  for (const x of v) {
    const k = tplT(x.l); if (!k || /^※|^(覚醒|龍解|禁断解放).?[前後]⇒/.test(k)) continue; lines++;
    const kk = k + "\u0001" + (/呪文/.test(c.t || "") ? "呪" : "");
    if (!g.has(kk)) g.set(kk, []);
    g.get(kk).push({ n, o: c.o || 9e9, l: x.l, r: x.r, s: x.s, f: x.f, m: miss(x.l, x.r, c), sh: tplR(x.r) });
  }
}
const packs = [];
for (const [k, a] of g) {
  const sh = new Map(); for (const x of a) { const q = x.sh + "|" + x.m.map((y) => y.replace(/\d+|《.*》/g, "")).join(","); if (!sh.has(q)) sh.set(q, []); sh.get(q).push(x); }
  const main = [...sh.values()].sort((x, y) => y.length - x.length);
  main.forEach((ar, i) => { ar.sort((x, y) => x.o - y.o); packs.push({ k: k.split("\u0001")[0], n: ar[0].n, names: ar.map((x) => x.n), l: ar[0].l, r: ar[0].r, s: ar[0].s, f: ar[0].f, m: ar[0].m, inc: main.length > 1 ? i + 1 + "/" + main.length : "" }); });
}
fs.writeFileSync(outP, JSON.stringify(packs));
const tot = packs.reduce((s, p) => s + p.l.length + JSON.stringify(p.r).length, 0);
console.log("行", lines, "型", g.size, "点検単位", packs.length, "印あり", packs.filter((p) => p.m.length).length, "読みなし", packs.filter((p) => p.m[0] === "読み取りなし").length, "形違い", packs.filter((p) => p.inc).length, "文字", tot);
const cnt = {}; packs.forEach((p) => p.m.forEach((x) => { const y = x.replace(/\d+|《.*》/g, "").slice(0, 4); cnt[y] = (cnt[y] || 0) + 1; })); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 40).map((x) => x.join(" ")).join("・"));
