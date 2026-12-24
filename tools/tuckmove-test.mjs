// 担当 sousei4：創世竜2体の「下に置いてもよい」の2つ目（src/fx/tuckMove.js）
import { tuckMove } from "../src/fx/tuckMove.js";
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
// 出たばかり（バトルゾーンにある）：そのカードだけ動く
let z = { battle: ["A", "B", "T"], mana: [] };
let cards = { A: { under: [] }, B: { under: [] }, T: {} };
let r = tuckMove(z, cards, "T");
ok(r.move === "T" && r.parent === null, "出たばかりのタマシードは、そのカードを下に置く");
// Aの効果でAの下に置いたあと、Bの効果：Aごと（下のタマシードも一緒に）Bの下へ
z = { battle: ["A", "B"], mana: [] };
cards = { A: { under: ["S", "T"] }, B: { under: [] }, S: {}, T: {} };
r = tuckMove(z, cards, "T");
ok(r.move === "A" && r.parent === "A", "もうAの下にあるタマシードは、Aごと動かす（Aと下のカードがBの下に入る）");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
