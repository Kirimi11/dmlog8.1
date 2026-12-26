// 手で動かす操作がまだ要るカードを数える（12-27、手で動かすのを止める決まり src/moveRule.js の下調べ）。使い方：node tools/hand-left.mjs [--notes]
//   アプリが読み込んだ後のカード（文の言いかえ済み）で見る。k:"manual"＝読めない文、k:"opp"＝相手に手で頼む文、場の「手で処理」の札（s7Notes・boardNotesA15・restrictNotesS2）
import { newPair } from "./headless/match.mjs";
const P = await newPair("handleft", { look: false }), e = P.S.a.e;
const E = await import("../src/effects.js"), { s7Notes, s7Auto } = await import("../src/fx/s7.js"), { restrictNotesS2 } = await import("../src/fx/s2.js"), { boardNotesA15, trigNotesA15 } = await import("../src/fx/a15.js");
await e.loadCards(); await e.loadCardText();
const now = e.cardsNow(), all = [...new Set([...now.byName.values()].filter((c) => c && c.n))];
const MODES = [...new Set([...(E.trigKindsS1 ? E.trigKindsS1() : ["creature", "attack", "leave", "destroy", "start", "end"]), "creature", "spell"])];
const WATCH = ["enterWatchers", "leaveWatchers", "manaWatchers", "shieldWatchers", "bwinWatchers", "oppUseWatchers", "oppDiscardWatchers", "allyAtkWatchers", "eqAtkWatchers", "eqDestroyWatchers", "eqBwinWatchers"].filter((k) => typeof E[k] === "function");
const out = new Map(), notes = new Map(); let err = 0;
const add = (n, k, t) => { if (!out.has(n)) out.set(n, new Set()); out.get(n).add(`${k}：${t}`); };
for (const c of all) {
  const walk = (v) => { if (!v || typeof v !== "object") return; if (Array.isArray(v)) return v.forEach(walk); if (v.k === "manual") add(c.n, "読めない", v.text); if (v.k === "opp") add(c.n, "相手に頼む", v.text); if (v.k === "note") { const t = `${v.memo ? "[memo]" : ""}${v.text}`; if (!notes.has(t)) notes.set(t, []); notes.get(t).push(c.n); } for (const k in v) if (v[k] && typeof v[k] === "object") walk(v[k]); };
  for (const f of [c, ...(c.b || []).map((b) => ({ ...c, ...b, n: c.n, b: [] }))]) {
    for (const m of MODES) try { const r = E.effectsOf(f, m); if (r && r.steps) walk(r.steps); } catch { err++; }
    for (const w of WATCH) try { walk(E[w](f)); } catch { err++; }
    try { s7Notes(f).forEach((t) => add(c.n, "場の札", t)); restrictNotesS2(f).filter((t) => !s7Auto(f, t)).forEach((t) => add(c.n, "場の札", t)); boardNotesA15(f).forEach((t) => add(c.n, "場の札", t)); } catch { err++; }
  }
}
console.log(`カード ${all.length}枚・手が要る所が残る ${out.size}枚・例外 ${err}`);
for (const [n, s] of [...out].sort()) console.log(`・${n}\n${[...s].map((x) => "   " + x.slice(0, 160)).join("\n")}`);
if (process.argv.includes("--notes")) { console.log(`\nお知らせの手順 ${notes.size}種類`); for (const [t, l] of [...notes].sort((a, b) => b[1].length - a[1].length)) console.log(`${l.length}  ${t.slice(0, 140)}  ← ${l.slice(0, 2).join("、")}`); }
process.exit(0);
