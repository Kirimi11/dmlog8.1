// 12-28：相手の場のカードが、こちらの盤面の何を見ているか（src/fx/stepgate.js）
import { watchOf, foeWatch, watchState, watchDiff } from "../src/fx/stepgate.js";
let ng = 0; const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + JSON.stringify(x)}`); };
let k = 0; const w = (e) => watchOf({ n: "c" + k++, e });
for (const [e, r] of [
  ["相手のマナゾーンのカードの枚数よりコストが大きい相手のクリーチャーが出た時、そのクリーチャーを破壊する。", "e"],
  ["相手が呪文を唱えた時、カードを1枚引く。", "u"], ["相手が「S・トリガー」を持つカードを使った時、このクリーチャーを破壊する。", "eu"],
  ["相手のクリーチャーが破壊された時、カードを1枚引く。", "l"], ["相手がカードを引いた時、", "hk"], ["各ターンはじめて、相手のクリーチャーが出て、そのクリーチャーの能力がトリガーした時、", "e"],
  ["このクリーチャーが出た時、相手のクリーチャーを1体破壊する。", ""], ["このクリーチャーが攻撃する時、相手は自身の手札を1枚選んで捨てる。", ""], ["自分のクリーチャーが出た時、カードを1枚引く。", ""], ["W・ブレイカー", ""],
]) { const g = w(e); ok(`${e.slice(0, 34)} → 「${r}」`, g === r, g); }
const S = (b, o = {}) => ({ cards: Object.fromEntries(b.map((n, i) => [n + i, { n, c: { n, e: "" }, up: true, under: [] }])), z: { battle: b.map((n, i) => n + i), hand: [], grave: [], deck: [], mana: [], shield: [], ...o } });
const db = { 見: { n: "見る人", e: "相手のクリーチャーが出た時、" }, 無: { n: "無関係", e: "" } }, a = watchState(S(["甲"])), b = watchState(S(["甲", "乙"]));
ok("見ている能力がなければ空", foeWatch({ battle: [{ n: "無" }] }, (n) => db[n], S(["甲"])) === "");
ok("封印されたカードは見ない", foeWatch({ battle: [{ n: "見", sl: 1 }] }, (n) => db[n], S(["甲"])) === "");
ok("出た時を見ている", foeWatch({ battle: [{ n: "見" }] }, (n) => db[n], S(["甲"])) === "e");
ok("出た → 変わった", watchDiff("e", a, b)); ok("離れただけ → 変わっていない", !watchDiff("e", b, a)); ok("離れた時を見ているなら変わった", watchDiff("l", b, a)); ok("手札だけ動いても、出た時には関係ない", !watchDiff("e", a, watchState(S(["甲"], { hand: [1] }))));
process.exit(ng ? 1 : 0);
