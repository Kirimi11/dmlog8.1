// 逆転撃などで、タップするマナを選ぶ決まり（src/manaPay.js）を、総当たりと比べる（node tools/manapay-test.mjs）
import { civLack, canPayMana, payFits, onlyWay, gyakuSum } from "../src/manaPay.js";
let ng = 0; const ok = (c, m) => { if (!c) ng++, console.log("NG " + m); };
let s = 7; const r = (n) => (s = (s * 16807) % 2147483647) % n;
const C = ["水", "闇", "火"], KINDS = [["水"], ["闇"], ["火"], ["水", "闇"], ["闇", "火"], []];
const combos = (l, n) => (n === 0 ? [[]] : l.flatMap((x, i) => combos(l.slice(i + 1), n - 1).map((y) => [x, ...y])));
for (let t = 0; t < 3000; t++) {
  const mana = Array.from({ length: 1 + r(6) }, (_, i) => { const k = r(KINDS.length); return { id: i, civs: KINDS[k], key: `${k}${r(3) ? "" : "b"}` }; });
  const civs = Array.from({ length: r(4) }, () => C[r(3)]), n = Math.max(1, civs.length + r(3));
  const good = combos(mana, n).filter((l) => !civLack(civs, l.map((m) => m.civs)).length);
  const kinds = new Set(good.map((l) => l.map((m) => m.key).sort().join()));
  ok(canPayMana(mana, n, civs) === good.length > 0, `払えるか ${JSON.stringify([mana, n, civs])}`);
  const one = onlyWay(mana, n, civs);
  ok(!!one === (kinds.size === 1), `1通りか ${JSON.stringify([mana, n, civs, one, [...kinds]])}`);
  if (one) ok(good.some((l) => l.every((m) => one.includes(m.id))) && one.length === n, "1通りの時の中身");
  if (good.length) { const sel = []; for (const m of mana.slice().sort(() => r(3) - 1)) if (sel.length < n && payFits(sel.map((x) => x.civs), m.civs, n, civs)) sel.push(m); ok(sel.length === n && !civLack(civs, sel.map((x) => x.civs)).length, "どの順に選んでも、選べる物だけで払い終わる"); }
}
const g = gyakuSum([{ name: "あ", n: 3, civs: ["闇"] }, { name: "い", n: 2, civs: ["水"] }]);
ok(g.n === 5 && g.civs.join() === "闇,水" && g.label === "闇(3)＋水(2)", "2つ使った時の合計");
console.log(ng ? `${ng} NG` : "manapay ALL OK"); process.exit(ng ? 1 : 0);
