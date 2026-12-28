// CPUのループの手順書（src/cpuBook.js・public/cpu-loops.json）：形・デッキとの照合・始まりの条件・値打ち・回数。最後に本物の処理で3つだけ回す（全部は node tools/loops-web/cpu-run.mjs）
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { booksOf, bookMiss, bookWorth, bookTimes, bindOps } from "../src/cpuBook.js";
import { findRef } from "../src/loopMacro.js";
let ng = 0; const ok = (t, v) => { console.log(`${v ? "OK" : "NG"} ${t}`); if (!v) ng++; };
const B = JSON.parse(fs.readFileSync(new URL("../public/cpu-loops.json", import.meta.url), "utf8")), by = (id) => B.find((b) => b.id === id);
ok("80個以上ある", B.length >= 80);
ok("どれも手順・部品・得る物・止められ方がある", B.every((b) => b.ops.length > b.n0 && b.need && b.deck.length && b.res.tag.length && Array.isArray(b.by)));
ok("数合わせのカードの名前が残っていない", !/予言者クルト|天災 デドダム/.test(JSON.stringify(B.map((b) => [b.ops.map((o) => [o.ref, o.refs, o.src, o.oi]), b.deck, b.need.hand, b.need.grave, b.need.mana]))));
const W = by("sousei-wokanna"), X4 = (n) => Array(4).fill(n);
ok("デッキにそろっていれば使える", booksOf(W.deck.flatMap(X4), B).some((b) => b.id === W.id));
ok("1枚でも欠けると使えない", !booksOf(W.deck.slice(1).flatMap(X4), B).some((b) => b.id === W.id));
// 盤面との照合
const mk = (o) => { const cards = {}, z = { hand: [], battle: [], grave: [], mana: [], shield: [], deck: [], hyper: [] }; let k = 0; for (const q in o) o[q].forEach((x) => { const id = "k" + k++, c = typeof x === "string" ? { n: x } : x; cards[id] = { up: true, tap: false, under: [], ...c }; z[q].push(id); }); return { cards, z }; };
const need = W.need, full = { battle: [...need.battle.map((b) => b.n), ...need.aux], hand: need.hand, mana: Array(need.free + 2).fill("マナ"), deck: Array(20).fill("山") }, civs = () => ["光", "水", "闇", "火", "自然"];
ok("そろった盤面：足りない物はない", bookMiss(W, mk(full), { civs }).length === 0);
ok("手札が1枚ない", bookMiss(W, mk({ ...full, hand: need.hand.slice(1) }), { civs }).length > 0);
ok("マナの色が出ない", bookMiss(W, mk(full), { civs: () => ["光"] }).some((t) => /マナに/.test(t)));
// 値打ち：勝てる時がいちばん上。ふつうに殴って勝てる番は回さない
const sit = { oDeck: 20, oShield: 5, oHand: 3, oCre: 2, oMana: 4, deck: 20, hand: 2, free: 4, mana: 8, want: true };
ok("山札切れは3", bookWorth(W, sit) === 3);
ok("ふつうに勝てる番は回さない", bookWorth(W, { ...sit, lethal: true }) === 0);
ok("回数だけ増えるループは回さない", bookWorth(by("never"), sit) === 0);
ok("相手の山札がなくなるまでの回数", bookTimes(by("zorge"), sit) >= 20);
// 番号の結びつけ：同じ名前が2枚でも、同じ番号はいつも同じカード
const s = mk({ battle: ["A", "A", "B"] }), [o1, o2] = bindOps([{ k: "do", refs: [{ id: "#1", n: "A", z: "battle", u: [] }] }, { k: "do", refs: [{ id: "#2", n: "A", z: "battle", u: [] }, { id: "#1", n: "A", z: "battle", u: [] }, { id: "#3", n: "*", z: "battle", u: [] }] }], ["A"]);
const a = findRef(s, o1.refs[0]), b = findRef(s, o2.refs[0], [], null, true);
ok("番号が違えば別のカード", a !== b && findRef(s, o2.refs[1]) === a);
ok("どれでもよい所は、部品ではないカード", s.cards[findRef(s, o2.refs[2])].n === "B");
const r = spawnSync(process.execPath, [new URL("./loops-web/cpu-run.mjs", import.meta.url).pathname, "sousei-wokanna", "kerodi", "cyber-hand"], { encoding: "utf8", env: { ...process.env, EXTRA: "1", FREE: "1" } });
ok("本物の処理で3つ回し切る（関係ないカードをまぜた盤面・自分で決めて始める）", /^3\/3$/m.test(r.stdout)); if (!/^3\/3$/m.test(r.stdout)) console.log(r.stdout.slice(0, 900));
process.exit(ng ? 1 : 0);
