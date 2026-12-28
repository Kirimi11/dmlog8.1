// ループの手順書（public/cpu-loops.json）の部品を軸に、練習用のデッキを作る → public/cpu-loop-decks.json（手で書かない。手順書を足したら打ち直す）
// node tools/selfplay/book-decks.mjs　部品は、2枚以上要る物は4枚・ほかも4枚を目安に、部品の種類が多い時は減らす。残りは「CPUと構築する」と同じ作り方（buildGen.js）
import fs from "node:fs";
const { ctx, G, env, findCard } = await import("../teach-build-lib.mjs").then(async (m) => ({ ...m, G: await import("../../src/build/buildGen.js"), ...(m.env ? {} : { env: m.ctx.env }), findCard: m.ctx.find }));
const FILL = /^(予言者クルト|天災 デドダム|アクア・ガード|凶戦士ブレイズ・クロー)$/, ROOT = new URL("../../", import.meta.url);
const book = JSON.parse(fs.readFileSync(new URL("public/cpu-loops.json", ROOT), "utf8"));
const maxOf = (n) => ctx.maxCopies(n, "original"), out = [], bad = [];
for (const b of book) {
  if (b.ng || b.side) continue;
  const w = {}, add = (n) => !FILL.test(n) && (w[n] = (w[n] || 0) + 1), d = b.need;
  d.battle.forEach((x) => [x.n, ...x.u].forEach(add)); [...d.aux, ...d.hand, ...d.grave, ...d.mana].forEach(add);
  b.deck.forEach((n) => !FILL.test(n) && !w[n] && (w[n] = 1));
  const names = Object.keys(w).filter((n) => !d.hyper.includes(n)), miss = names.filter((n) => !findCard(n) || findCard(n).n !== n);
  if (miss.length) { bad.push(`${b.id}：カードが引けない ${miss}`); continue; }
  const over = names.filter((n) => w[n] > maxOf(n));
  if (over.length) { bad.push(`${b.id}：枚数の決まりをこえる ${over}`); continue; }
  if (names.length > 9 || !names.length) { bad.push(`${b.id}：部品が${names.length}種類`); continue; }
  const each = names.length <= 6 ? 4 : 3, q = Object.fromEntries(names.map((n) => [n, Math.min(maxOf(n), Math.max(w[n], each))]));
  let c = null;
  try { const g = G.generate({ axis: { cards: names }, reg: "original" }, ctx, env, { kinds: ["core", "ramp", "control"], soloRuns: 20 }); c = g.cands[0]; } catch (e) { bad.push(`${b.id}：作れない ${String(e).slice(0, 80)}`); continue; }
  const cards = names.map((n) => ({ n, q: q[n] })); let left = 40 - cards.reduce((a, x) => a + x.q, 0);
  // 残りは作ったデッキの多い順。足りなければ同じ文明の環境のカード
  for (const x of [...((c && c.cards) || [])].filter((x) => !names.includes(x.n)).sort((a, z) => z.q - a.q)) { const k = Math.min(left, x.q); if (k > 0) cards.push({ n: x.n, q: k }), (left -= k); }
  for (const x of cards.slice(names.length)) { const k = Math.min(left, maxOf(x.n) - x.q); if (k > 0) (x.q += k), (left -= k); }
  if (left) { bad.push(`${b.id}：40枚にならない（あと${left}）`); continue; }
  out.push({ id: b.id, name: `ループ：${b.t}`, cards });
}
fs.writeFileSync(new URL("public/cpu-loop-decks.json", ROOT), `[\n${out.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log(`${out.length}デッキ・作らなかった${bad.length}`); bad.forEach((x) => console.log("  " + x));
