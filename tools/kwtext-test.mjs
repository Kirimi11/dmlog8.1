// 12-25：能力の文の「言葉の説明」（KwText.jsx の splitLine）を、全カードの文で確かめる：説明に分けた後も、元の文が消えない
import fs from "node:fs"; import path from "node:path"; import { build } from "esbuild"; import { pathToFileURL } from "node:url"; import os from "node:os";
const R = new URL("..", import.meta.url).pathname;
const stub = { name: "s", setup(b) { b.onResolve({ filter: /cards\.jsx$/ }, () => ({ path: "c", namespace: "s" })); b.onLoad({ filter: /.*/, namespace: "s" }, () => ({ contents: 'export const keywordBase=(a)=>(a||"").replace(/\\[.*?\\]|（.*?）|\\(.*?\\)/g,"").replace(/[+＋]?[0-9０-９]+$/,"").trim();export const keywordReminder=(k)=>({"W・ブレイカー":"2つ","ブロッカー":"x"})[k]||"";', loader: "js" })); } };
const out = path.join(os.tmpdir(), `kw${process.pid}.mjs`);
await build({ entryPoints: [path.join(R, "src/KwText.jsx")], bundle: true, format: "esm", platform: "node", jsx: "automatic", outfile: out, plugins: [stub], nodePaths: [path.join(R, "node_modules")], banner: { js: 'import { createRequire as _c } from "node:module"; const require=_c(import.meta.url);' } });
const { splitLine } = await import(pathToFileURL(out).href); fs.unlinkSync(out);
let ng = 0; const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + JSON.stringify(x)}`); };
const T = JSON.parse(fs.readFileSync(path.join(R, "public/cards-text.json"), "utf8")); let n = 0, k = 0; const bad = [];
for (const [c, v] of Object.entries(T)) for (const e of v) if (typeof e === "string") for (const l of e.split("\n")) { n++; const p = splitLine(l), j = p.map((x) => x.t).join(""); if (p.some((x) => x.k)) k++; const own = p.find((x) => x.k && l.includes(x.k)); if (j.replace(/\s/g, "") !== (own && !j.includes(own.k) ? l.replace(`（${own.k}）`, "") : l).replace(/\s/g, "")) bad.push([c, l.slice(0, 60), j.slice(0, 60)]); }
ok(!bad.length, `${n}行で、文が欠けない（説明つき ${k}行）`, bad.slice(0, 3));
ok(JSON.stringify(splitLine("ラスト・バースト（このクリーチャーが破壊された時、このカードの呪文側をコストを支払わずに唱えてもよい）").filter((x) => x.k).map((x) => x.t)) === '["ラスト・バースト"]', "注釈は、言葉を押した時だけ");
ok(splitLine("革命チェンジ：アーマード").some((x) => x.k && /入れ替えて/.test(x.k)), "注釈のないカードでも説明が出る");
ok(splitLine("自分の他のクリーチャーすべてに「ブロッカー」を与える。").some((x) => x.t === "ブロッカー" && x.k), "文の中の「」の言葉も押せる");
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
