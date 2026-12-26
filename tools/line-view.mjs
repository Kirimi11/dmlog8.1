// 効果文1行ごとに「アプリがどう読んだか」を短く並べる（担当 全カード点検・2026-12-24）
// 使い方：node tools/line-view.mjs <カード名…>   … 画面に出す
//         node tools/line-view.mjs --all --part i/N --out <file.jsonl> [--names <名前のJSON>]
//   しくみ：その行だけを持つカードを作り、効果文が空のカードと比べて結果が変わった読み取り関数とその中身を集める。
//   r＝関数の結果、s＝SoloPlay.jsx が文を直接見ている正規表現（行に当たった部分）。
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const EF = await import(R + "src/effects.js");
const { dayFix } = await import(R + "src/fx/daytext.js");
const ECHO = /^(?:fxaDyn|markNoAtk|jagaistExact|jagaistMekRest|jagaistWhat|qa4TapView|postQa\d|cardTextOf|evoRelaxS1|ocastStep|battleFace|sents\w*|ownInfoC|trigZone|cleanText\w*|norm\w*|dayFix|sIg|hyperPair|s3AllBuffs)$/;
const fns = [];
for (const m of [R + "src/effects.js", ...fs.readdirSync(R + "src/fx").filter((f) => f.endsWith(".js")).map((f) => R + "src/fx/" + f)]) {
  const M = await import(m);
  for (const [k, v] of Object.entries(M)) if (typeof v === "function" && v.length >= 1 && v.length <= 2 && !ECHO.test(k)) fns.push([k, v]);
}
const ser = (r) => { try { return JSON.stringify(r, (k, v) => (k === "g" || k === "gl" || k === "gid" || k === "uid" || k === "ig" || k === "rg" || k === "gg" || k === "og" || typeof v === "function" ? undefined : v instanceof Set ? [...v] : v instanceof RegExp ? "/" + v.source + "/" : v)) ?? ""; } catch { return "ERR"; } };
{
  const probe = { n: "見本", t: "クリーチャー", k: "3", c: ["火"], e: "このクリーチャーが出た時、カードを1枚引く。\nスピードアタッカー" };
  for (let i = fns.length - 1; i >= 0; i--) { let r = ""; try { r = ser(fns[i][1]({ ...probe })); } catch {} if (r.includes("カードを1枚引く。\\nスピードアタッカー")) fns.splice(i, 1); }
}
const MODES = [...new Set([...(EF.trigKindsS1 ? EF.trigKindsS1() : []), "creature", "attack", "leave", "destroy", "start", "end", "spell", "strig", "tapped", "oppenter"])];
const DROP = new Set(["text", "mz", "why", "label", "sent", "s6", "side0"]);
// 短い書き方：false・null・空を省き、f（読めた条件）がある時は cond（文のまま）を省く
const clean = (s) => { let v; try { v = JSON.parse(s); } catch { return s; } const w = (x) => { if (Array.isArray(x)) return x.map(w); if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).filter(([k, y]) => !DROP.has(k) && y !== false && y !== null && y !== "" && !(Array.isArray(y) && !y.length) && !(k === "cond" && x.f && Object.keys(x.f).length)).map(([k, y]) => [k, w(y)])); return x; }; return w(v); };
const strip = (s) => { let v; try { v = JSON.parse(s); } catch { return s; } const w = (x) => { if (Array.isArray(x)) return "[" + x.map(w).join(" ") + "]"; if (x && typeof x === "object") return "{" + Object.entries(x).filter(([k, y]) => !DROP.has(k) && y !== false && y !== null && y !== "" && !(Array.isArray(y) && !y.length) && !(k === "cond" && x.f && Object.keys(x.f).length) && !(k === "who" && y === "me")).map(([k, y]) => k + (y === true ? "" : ":" + w(y))).join(",") + "}"; return String(x); }; return w(v); };
export const used = new Set(); // 1回でも結果が変わった関数（カードの仕分け表 tools/cardidx が、いつも空の関数を飛ばすのに使う）
export const allFns = () => fns.map(([k]) => k);
export const skipFns = (names) => { const q = new Set(names); for (let i = fns.length - 1; i >= 0; i--) if (q.has(fns[i][0])) fns.splice(i, 1); };
const outOf = (card) => {
  const o = {};
  for (const [k, f] of fns) {
    if (k === "effectsOf") { for (const m of MODES) { let r = ""; try { const x = f({ ...card }, m); r = x && x.steps && x.steps.length ? ser(x.steps) : ""; } catch { r = "ERR"; } if (r) o["E:" + m] = r; } continue; }
    let r = ""; try { r = ser(f({ ...card })); } catch { r = "ERR"; }
    o[k] = r;
  }
  return o;
};

// SoloPlay の正規表現（日本語4文字以上）
const src = fs.readFileSync(R + "src/SoloPlay.jsx", "utf8").replace(/^\s*\/\/.*$/gm, "");
const res = new Map();
src.split("\n").forEach((ln, i) => { for (const m of ln.matchAll(/(?<![\w)\]])\/((?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+)\/([gimsuy]*)(?=[.,);\s\]])/g)) { if ((m[1].match(/[\u3041-\u9fff]/g) || []).length < 4) continue; try { const k = m[1]; if (!res.has(k)) res.set(k, [new RegExp(m[1], m[2].replace("g", "")), i + 1]); } catch {} } });
{
  const samp = Object.values(texts).filter((_, i) => i % 25 === 0).flatMap((v) => String(v[0]).split("\n"));
  for (const [k, [re]] of res) { let c = 0; for (const l of samp) if (re.test(l)) c++; if (c > samp.length * 0.02) res.delete(k); }
}
const srcHits = (l) => { const h = []; for (const [k, [re, ln]] of res) { const m = l.match(re); if (m && m[0].length >= 5) h.push([m[0].length, ln, m[0].slice(0, 40)]); } return h.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1] + ":" + x[2]); };
// 「次の中から」の下の ▶ 行などは1つにまとめる
export const splitLines = (e) => { const o = []; for (const l of String(e || "").split("\n").map((s) => s.trim()).filter(Boolean)) { if (o.length && /^[▶►・→■●◆①-⑩]/.test(l)) o[o.length - 1] += "\n" + l; else o.push(l); } return o; };
// 「スペース・チャージ：闇」の次の「SC―〜」のように、前の行の能力の中身を書いた行は、前の行といっしょに読む（別々だと読めない）
const joinAb = (a) => a.reduce((o, l) => { if (o.length && /^(?:[A-ZＡ-Ｚ]{1,4})\s*[-－−–—―ー](?=[^\s0-9A-Z])/.test(l)) o[o.length - 1] += "\n" + l; else o.push(l); return o; }, []);
// raw＝true：読み取りを文字でなく、そのままの形（オブジェクト）で返す
export const viewCard = (n, raw) => {
  const b = byName.get(n) || {};
  const faces = texts[n] || [""];
  return faces.flatMap((face, fi) => { const fb = fi ? { ...((b.b || [])[fi - 1] || {}) } : b; const c0 = { ...b, ...fb, n, b: undefined, t: fb.t || b.t || "クリーチャー" }; const z = outOf({ ...c0, e: "" }); return (raw ? joinAb : (z) => z)(splitLines(dayFix(n, face))).map((l) => {
    const card = { ...c0, e: l };
    const o = outOf(card), r = {};
    for (const k in o) if (o[k] !== (z[k] || "")) { used.add(k.startsWith("E:") ? "effectsOf" : k); r[k] = raw ? o[k] : strip(o[k]); }
    if (r["E:creature"]) { delete r.cipAbilities; if (r["E:strig"] === r["E:creature"]) delete r["E:strig"]; }
    if (r.s3Buffs && r.s3Buffs === r.staticBuffs) delete r.s3Buffs;
    if (r.s6Buffs && r.s6Buffs === r.staticBuffs) delete r.s6Buffs;
    if (raw) for (const k in r) r[k] = clean(r[k]);
    return { f: fi, l, r, s: srcHits(l) };
  }); });
};
const fmt = (v) => { const seen = new Map(); for (const k in v.r) { const x = v.r[k]; if (!seen.has(x)) seen.set(x, []); seen.get(x).push(k); } return [...seen].map(([x, k]) => `   ${k.slice(0, 5).join(",")}${k.length > 5 ? "+" + (k.length - 5) : ""}=${x.slice(0, 700)}`).join("\n"); };
if (args.includes("--all")) {
  const [i, N] = (opt("--part") || "0/1").split("/").map(Number);
  const names = (opt("--names") ? JSON.parse(fs.readFileSync(opt("--names"), "utf8")) : Object.keys(texts)).filter((_, j) => j % N === i);
  const fd = fs.openSync(opt("--out"), "w");
  for (const n of names) fs.writeSync(fd, JSON.stringify({ n, v: viewCard(n) }) + "\n");
} else if (!args.includes("--lib")) for (const n of args) { console.log("■" + n, (byName.get(n) || {}).t); for (const v of viewCard(n)) console.log(` ${v.f ? "【裏】" : ""}${v.l}\n${fmt(v)}\n   SRC ${v.s.join(" ｜ ")}`); }
