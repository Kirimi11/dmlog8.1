// 中途半端の点検：直した文（src/fx/p1.js の p1Handled）の行を docs/reports/partial-cards.md から消し、数を数え直す（全部の点検をやり直さずに一覧を最新にする）
// 使い方：node tools/partial-prune.mjs [docs/reports/partial-cards.md]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { p1Handled } = await import(R + "src/fx/p1.js");
const { oppEnterC4, oppAtkC4 } = await import(R + "src/fx/c4.js"); // 相手のクリーチャーが出た時・攻撃する時は c4.js が読む（verb-check はここを見ていない）
const E = await import(R + "src/effects.js");
const WF = Object.entries(E).filter(([k, v]) => typeof v === "function" && /Watchers$/.test(k)).map(([, v]) => v);
// 「文の「〜」が手順にない」の行：専用の読み取り（〜Watchers）が、その動きをふくむ手で処理ではない手順にしていれば、点検の道具の見のがし
const VERB = { 引く: /"k":"draw"/, 手札へ: /"to":"hand"/, 山札の下へ: /"to":"deck"|"bottom":true/, シールドへ: /"to":"shield"/, 出す: /"to":"battle"/, マナへ: /"to":"mana"/ };
const wOk = (l, verb) => { const t = String(l || "").replace(/。?$/, "。"); for (const f of WF) { let r; try { r = f({ e: t, t: "クリーチャー", n: "x" }); } catch { continue; } for (const d of r || []) { const st = (d && d.steps) || []; if (!st.length || st.some((y) => y && y.k === "manual")) continue; const j = JSON.stringify(st); if (!verb || !VERB[verb] || VERB[verb].test(j)) return true; } } return false; };
const c4Ok = (l) => { try { const t = String(l || "").replace(/。?$/, "。"); return oppEnterC4({ e: t, t: "クリーチャー" }).length > 0 || oppAtkC4({ e: t, t: "クリーチャー" }).length > 0; } catch { return false; } };
const P = process.argv[2] || R + "docs/reports/partial-cards.md";
const src = fs.readFileSync(P, "utf8").split("\n");
const rowRe = /^- 《(.+?)》(.*?) → /;
let cut = 0;
const kept = src.filter((l) => { const m = l.match(rowRe); if (m && (p1Handled(m[2]) || c4Ok(m[2]) || ((l.match(/文の「(.+?)」が手順にない/) || [])[1] && wOk(m[2], l.match(/文の「(.+?)」が手順にない/)[1])))) { cut++; return false; } return true; });
// 見出しの行数と全体の数を数え直す
const out = [];
for (let i = 0; i < kept.length; i++) {
  const l = kept[i];
  const h = l.match(/^(#### .+?)（\d+行）$/);
  if (h) { let n = 0; for (let j = i + 1; j < kept.length && !/^#{2,4} /.test(kept[j]); j++) if (rowRe.test(kept[j])) n++; if (n) out.push(`${h[1]}（${n}行）`); else { while (i + 1 < kept.length && !/^#{2,4} /.test(kept[i + 1])) i++; } continue; }
  out.push(l);
}
const count = (lvl) => { let on = false, rows = 0; const names = new Set(); for (const l of out) { if (/^### /.test(l)) on = l === `### ${lvl}`; else if (on) { const m = l.match(rowRe); if (m) rows++, names.add(m[1]); } } return [rows, names.size]; };
const [hr, hn] = count("高"), [mr, mn] = count("中"), [kr, kn] = count("要確認");
const txt = out.join("\n").replace(/^いまの数：.*$/m, `いまの数：高 ${hr}行（${hn}枚）・中 ${mr}行（${mn}枚）・要確認 ${kr}行（${kn}枚）`);
fs.writeFileSync(P, txt);
console.log(`消した行 ${cut}・高 ${hr}・中 ${mr}・要確認 ${kr}`);
