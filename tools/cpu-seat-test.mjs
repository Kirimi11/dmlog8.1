// マナにあれば他のカードで出せる札（src/cpuSeat.js）のテスト：node tools/cpu-seat-test.mjs
import { shieldAll } from "../src/cpu.js";
import { manaOut, seatCharge } from "../src/cpuSeat.js";
let ng = 0; const ok = (c, t) => { console.log((c ? "OK  " : "NG  ") + t); if (!c) ng++; };
const F = "このクリーチャーが出た時、フィールドを1枚、自分のマナゾーンから出してもよい。", K = "このクリーチャーが出た時、コスト8以下の自然のクリーチャーを1体、自分のマナゾーンから出す。";
ok(manaOut(F).length === 1 && manaOut(K).length === 1, "「自分のマナゾーンから出す」を読む");
ok(!manaOut("コストの合計が7以下になるように、クリーチャーを2体まで自分の手札またはマナゾーンから出す。").length && !manaOut("自然のコスト5以下のクリーチャーを1体、自分の手札またはマナゾーンから出す。").length, "手札からも出せるなら、マナに置かなくてよい");
ok(!manaOut("そのクリーチャーよりコストが小さいクリーチャーを1体、自分のマナゾーンから出す。").length, "その場で決まる条件は読まない");
const field = { n: "城", t: "ヒストリック・フィールド", c: ["水"], k: "10" }, big = { n: "大", t: "クリーチャー", c: ["自然"], k: "8", p: "9000" }, sp = { n: "呪", t: "呪文", c: ["水"], k: "3" };
const h = [{ n: "呪", cost: 3, c: sp }, { n: "城", cost: 10, c: field }], dk = [{ n: "出", cost: 7, t: F }, { n: "呪", cost: 3, t: "" }, { n: "城", cost: 10, t: "" }];
ok(seatCharge(h, dk, [], { mana: 2 }) === 1, "重くて使えないフィールドを先にマナへ");
ok(seatCharge(h, dk, [field], { mana: 2 }) === -1, "もうマナにあれば置かない");
ok(seatCharge(h, dk, [], { mana: 9 }) === -1, "もうすぐ手札から使えるなら置かない");
ok(seatCharge(h, dk.slice(1), [], { mana: 2 }) === -1, "出すカードがデッキになければ置かない");
ok(seatCharge(h, dk, [], { mana: 2, hold: (n) => n === "城" }) === -1, "教わって残す札は置かない");
ok(seatCharge([{ n: "大", cost: 8, c: big }], [{ n: "出2", cost: 5, t: K }], [], { mana: 3 }) === 0 && seatCharge([{ n: "大", cost: 8, c: big }], [{ n: "出3", cost: 9, t: K }], [], { mana: 3 }) === -1, "出すカードのほうが軽い時だけ");
ok(shieldAll({ e: "相手のクリーチャーをすべてタップする。自分はカードを1枚引き、自分のシールドをすべてブレイクする。" }) && !shieldAll({ e: "自分のシールドをすべて手札に加える。その後、自分の山札の上から5枚を、新しいシールドとして自分のシールドゾーンに置く。" }) && !shieldAll({ e: "相手のシールドをすべてブレイクする。" }), "自分のシールドを全部なくす札（置き直す物は別）");
console.log(ng ? `NG ${ng}` : "全部 OK"); process.exit(ng ? 1 : 0);
