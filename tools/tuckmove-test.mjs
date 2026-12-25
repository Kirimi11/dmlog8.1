// 担当 sousei4：創世竜2体の「下に置いてもよい」の2つ目（src/fx/tuckMove.js）
import { tuckMove } from "../src/fx/tuckMove.js";
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
// 出たばかり（バトルゾーンにある）：そのカードだけ動く
let z = { battle: ["A", "B", "T"], mana: [] };
let cards = { A: { under: [] }, B: { under: [] }, T: {} };
let r = tuckMove(z, cards, "T");
ok(r.move === "T" && r.parent === null, "出たばかりのタマシードは、そのカードを下に置く");
// Q&A 48038：Aの効果でAの下に置いたあと、Bの効果：対象がなくなったので何もしない
z = { battle: ["A", "B"], mana: [] };
cards = { A: { under: ["S", "T"], entK: 1 }, B: { under: [], entK: 2 }, S: { entK: 3 }, T: { entK: 4 } };
r = tuckMove(z, cards, "T");
ok(r.move === null && r.parent === null, "もうAの下に置かれたタマシードの分では、何も動かない（Q&A 48038）");
// タマシードの上に進化した：重なったカードごと
cards = { E: { under: ["T"], entK: 5 }, B: { under: [], entK: 2 }, T: { entK: 4 } };
r = tuckMove({ battle: ["E", "B"], mana: [] }, cards, "T");
ok(r.move === "E" && r.parent === "E", "タマシードの上に進化した時は、そのクリーチャーごと");
r = tuckMove({ battle: ["B"], mana: ["T"] }, { B: {}, T: {} }, "T");
ok(r.move === null, "バトルゾーンを離れていたら動かない");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
