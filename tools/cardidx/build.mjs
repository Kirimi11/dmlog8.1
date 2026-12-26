// カードの仕分け表（table.json）を作り直す：node tools/cardidx/build.mjs [--read]
//   --read … 先に全カードの読み取りも作り直す（src の読み取りが変わった時・カードが増えた時。約45秒）。付けなければ札の決まりだけ当て直す（数秒）
//   札の決まりを直して前からある札が変わる時は、確かめてから --ok を付ける（付けなければ書かずに止まる）
//   変わった札だけを、枚数と例で短く出す
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import path from "node:path";
import { lines, tagAll, pack, unpack, loadRead, loadTable, TABLE, srcHash } from "./lib.mjs"; import { RULES } from "./rules.mjs";
if (process.argv.includes("--read")) execFileSync(process.execPath, [path.join(import.meta.dirname, "read.mjs"), ...(process.argv.includes("--full") ? ["--full"] : [])], { stdio: "inherit" });
const D = loadRead(), L = lines(D), M = tagAll(L, RULES);
let old = null; try { old = loadTable(); } catch {}
const names = (a, l) => new Set(a.map((i) => l[i]));
const nl = []; for (const x of L) { if (!nl.length || nl[nl.length - 1][0] !== x.n) nl.push([x.n, 0]); nl[nl.length - 1][1]++; }
const put = () => fs.writeFileSync(TABLE, `{"src":${JSON.stringify(D.src)},\n"cards":${JSON.stringify(nl)},\n"tags":{\n${RULES.map((q) => [q.n, M.get(q.n)]).map(([k, a]) => JSON.stringify(k) + ":" + JSON.stringify(pack(a))).join(",\n")}\n}}\n`);
const LN = L.map((x) => x.n), show = (s) => [...s].slice(0, 3).map((n) => `《${n}》`).join("");
if (old) {
  let moved = 0; const ol = old.cards.flatMap(([n, k]) => Array(k).fill(n)), chg = [];
  for (const { n: k } of RULES) { const a = M.get(k), now = names(a, LN); if (!(k in old.tags)) { chg.push(`新 ${k} ${now.size}枚 ${show(now)}`); continue; } const was = names(unpack(old.tags[k]), ol), p = [...now].filter((n) => !was.has(n)), q = [...was].filter((n) => !now.has(n)); if (p.length || q.length) moved++, chg.push(`変 ${k} ${was.size}→${now.size}枚${p.length ? ` ＋${p.length}${show(p)}` : ""}${q.length ? ` −${q.length}${show(q)}` : ""}`); }
  for (const k in old.tags) if (!M.has(k)) moved++, chg.push(`消 ${k}`);
  console.log(chg.length ? chg.slice(0, 40).join("\n") + (chg.length > 40 ? `\n…ほか${chg.length - 40}` : "") : "変わった札なし");
  // 読み取りもカードも同じなのに前からある札が変わった＝札を足すつもりで前の札をこわした疑い。書かずに止める
  if (moved && old.src === D.src && !process.argv.includes("--ok")) { console.log(`止めた：前からある札が${moved}個変わった。わざと直したのなら --ok を付ける（表はまだ書いていない）`); process.exit(1); }
}
put();
const real = RULES.filter((q) => q.g !== "カード").map((q) => q.n), hit = new Set(real.flatMap((k) => M.get(k))), left = L.filter((x) => !x.kw && !hit.has(x.i));
console.log(`カード${nl.length}枚・${L.length}行・札${RULES.length}（＋自動${M.size - RULES.length}）・どの札にも入らない行 ${left.length}・表 ${(fs.statSync(TABLE).size / 1e6).toFixed(2)}MB${D.src === srcHash() ? "" : "（注意：読み取りが今の src より古い。--read で作り直す）"}`);
