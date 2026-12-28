// 山札をどこまで並べられるか（src/deckArr.js）を、小さい枚数の全部の並びと突き合わせる
import { arrKind, arrNext, arrange } from "../src/deckArr.js";
let ng = 0;
const ok = (n, c, x) => (c ? console.log(`OK  ${n}`) : (ng++, console.log(`NG  ${n}`, JSON.stringify(x))));
const perms = (l) => (l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));
// 本物の手順で行ける並び：上から k 枚を見て、好きな順で下へ
const reach = (n, k) => { const s0 = "abcdefgh".slice(0, n), seen = new Set([s0]), q = [s0]; while (q.length) { const d = q.pop(), t = d.slice(0, k).split(""), r = d.slice(k); for (const p of perms(t)) { const e = r + p.join(""); if (!seen.has(e)) seen.add(e), q.push(e); } } return seen; };
for (const k of [1, 2, 3, 4, 5]) for (let n = 2; n <= 7; n++) {
  const R = reach(n, k), deck = "abcdefgh".slice(0, n).split(""), got = new Set(), walk = (p) => { if (p.length === n) return void got.add(p.join("")); const l = arrNext(deck, k, p); if (arrKind(n, k) === "turn" && p.length === 1) return void got.add(arrange(deck, k, p).join("")); l.forEach((x) => walk([...p, x])); };
  walk([]);
  ok(`山札${n}枚・${k}枚ずつ：選べる並び ${got.size} 通りが、本物の手順で行ける並びとぴったり同じ`, got.size === R.size && [...got].every((x) => R.has(x)), [got.size, R.size]);
  let bad = 0; for (const p of perms(deck).slice(0, 400)) { const a = arrange(deck, k, p.slice(0, 2)); if (a && !R.has(a.join(""))) bad++; }
  if (bad) ok(`山札${n}枚・${k}枚ずつ：途中まで選んだ時の並びもできる物だけ`, false, bad);
}
ok("40枚・3枚ずつ → どんな並びでも。39枚 → 組の中だけ", arrKind(40, 3) === "all" && arrKind(39, 3) === "group");
ok("★39枚の時は、ちがう組の札を続けて上に置けない", arrange(Array.from({ length: 39 }, (_, i) => i), 3, [0, 3]) === null && !!arrange(Array.from({ length: 39 }, (_, i) => i), 3, [2, 0, 1, 3]));
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
