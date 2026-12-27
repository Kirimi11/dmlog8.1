// 教えてもらった時だけ、CPUがハイパー化する（SoloPlay の hyperStep。本物の処理で1ターン打つ）：node tools/cpu-hyper-test.mjs
import { roll } from "./selfplay/hunt-lib.mjs";
import { envOf } from "./selfplay/joseki-lib.mjs";
const X = process.argv[2] || "ボルシャック・ハイパー・アークゼオス", M = "凶戦士ブレイズ・クロー", D = envOf()[0];
const les = (cond) => ({ dmlog_cpu_prof: { "自分：すべての対戦": { name: "自分：すべての対戦", notes: { les: [{ id: "t1", at: 1, src: "t", cond, not: [], lean: [{ a: "hyper", v: 1.6, f: { names: [X] } }, { a: "atk", v: 1.6, f: { names: [X] } }] }] } } } });
const pos = { rows: [{ n: X, q: 20 }, { n: M, q: 20 }], odeck: D.cards, me: { turn: 4, battle: [X, M], hand: [], mana: [M, M], shield: 5, deckN: 20 }, opp: { turn: 3, mana: [], battle: [], hand: 3, shield: 5, grave: [], deck: 25 } };
let ng = 0;
const near = [{ k: "turn", op: ">=", v: 3 }, { k: "turn", op: "<=", v: 5 }], far = [{ k: "turn", op: ">=", v: 9 }];
for (const [name, storage, want] of [["教えなし", {}, false], ["教えあり", les(near), true], ["ほかの場面の教え", les(far), false]]) {
  const r = await roll(pos, { storage, wall: 40 });
  const hy = JSON.stringify(r.lab).includes(`《${X}》をハイパー化`), at = JSON.stringify(r.lab).match(new RegExp(`《${X}》[^"]{0,12}(?:攻撃|で)`));
  if (hy !== want || (r.errs || []).length) ng++;
  console.log(`${hy === want ? "OK " : "NG "} ${name}：ハイパー化${hy ? "した" : "しない"}${at ? "・攻撃した" : ""}`, r.why || "", (r.errs || []).slice(0, 1).join().slice(0, 200));
}
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
