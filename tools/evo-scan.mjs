// 担当 evozone：進化の書き方の一覧（どの「〜進化」がどう読まれたか）。使い方: node tools/evo-scan.mjs [--name <進化名>] [--bad]
import { readFileSync } from "node:fs";
import { evoInfo } from "../src/effects.js";
import { deckEvoA14 } from "../src/fx/a14.js";
import { evoZones } from "../src/fx/evozone.js";
const root = new URL("../public/", import.meta.url);
const list = JSON.parse(readFileSync(new URL("cards.json", root), "utf8"));
const text = JSON.parse(readFileSync(new URL("cards-text.json", root), "utf8"));
list.forEach((c) => { const t = text[c.n]; if (t) [c, ...(c.b || [])].forEach((f, i) => t[i] && (f.e = t[i])); });
const args = process.argv.slice(2);
const want = args.includes("--name") ? args[args.indexOf("--name") + 1] : null;
const groups = {};
for (const c of list) {
  for (const f of [c, ...(c.b || [])]) {
    if (!/進化/.test(f.t || "")) continue;
    const lines = String(f.e || "").normalize("NFKC").split("\n").map((x) => x.trim());
    const kl = lines.find((l) => /^[^:：−\-―()（）、。]{0,16}?進化[^:：−\-―()（）、。]{0,8}?\s*(?:[(（][^)）]*[)）])?\s*[:：−\-―]/.test(l));
    const key = kl ? kl.match(/^([^:：−\-―]*?進化[^:：−\-―]*?)\s*[:：−\-―]/)[1].replace(/\s+/g, "") : "(キーワードなし:" + (f.t || "") + ")";
    let info = null, err = null;
    try { info = evoInfo(f === c ? c : { ...f, n: f.n }); } catch (e) { err = e.message; }
    const de = deckEvoA14(f);
    (groups[key] ||= []).push({ n: f.n, line: kl || "", info, de, err });
  }
}
const sum = (i) => (i ? `${evoZones(i).join("|")} n${i.n}${i.many ? "+" : ""}${i.upTo ? "まで" : ""}${i.opt ? " opt" : ""} [${i.cond}] alts${i.alts.length}${i.alts.some((a) => a.loose) ? "(loose)" : ""}${i.each ? " each" : ""}${i.costSum ? " cost≥" + i.costSum : ""}${i.civSet ? " civ=" + i.civSet.join("") : ""}${i.underMin ? " under≥" + i.underMin : ""}` : "null");
for (const [k, rows] of Object.entries(groups).sort((a, b) => b[1].length - a[1].length)) {
  if (want && !k.includes(want)) continue;
  console.log(`== ${k} (${rows.length})`);
  const show = want ? rows : rows.slice(0, 3);
  for (const r of show) console.log(`  ${r.n}: ${sum(r.info)}${r.de ? " deck:" + r.de.kind : ""}${r.err ? " ERR " + r.err : ""}\n     ${r.line.slice(0, 120)}`);
}
