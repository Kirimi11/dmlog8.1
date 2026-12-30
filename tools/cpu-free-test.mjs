// 呪文をタダで唱えられる番の組み立て（src/cpuFree.js）のテスト：node tools/cpu-free-test.mjs
import { freeOps, makeFree, freePlan, freeCharge, outOfMana } from "../src/cpuFree.js";
import fs from "node:fs";
let ng = 0; const ok = (c, t) => { console.log((c ? "OK  " : "NG  ") + t); if (!c) ng++; };
const T0 = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url))), ops = (n, f = 0) => freeOps(T0[n][f]), ks = (o) => o && o.map((x) => x.k + (x.n || "")).join();
ok(ks(ops("宿命の決闘")) === "draw2" && ks(ops("ディザスター・チューン")) === "split" && ks(ops("原死殻と宙星始の決断")) === "mill4,mill4", "引く・4枚を分ける・4枚を墓地へ（2回選ぶ）");
ok(ks(ops("学校男／ゾンビ・カーニバル", 1)) === "race3" && ks(ops("青寂の精霊龍 カーネル／サイレント・ジェラシー", 1)) === "shield" && ks(ops("極勝秘伝カイザー・ビクトリー")) === "swap", "種族で拾う・シールドを手札に・マナから戻す");
ok(ops("K・アトラン＆キング海賊団／アイアイサー・チャージャー", 1).charger && freeOps("相手のクリーチャーを1体選び、破壊する。") === null && freeOps("相手はカードを2枚引く。") === null, "チャージャー・関係ない文");
const G = 0, H = 1, D = 2, Z = 3, T = [{ n: "学", ops: ops("学校男／ゾンビ・カーニバル", 1), sp: 1, races: ["ヘドリアン"] }, { n: "H", ops: null, sp: 1, races: ["グランセクト"] }, { n: "決", ops: ops("宿命の決闘"), sp: 1, races: [] }, { n: "他", ops: null, sp: 0, races: ["他"] }];
const F = makeFree(T, { hand: { [G]: 2, [H]: 1 }, grave: { [G]: 1 } }), S = (hand, grave, pool = [Z, Z, Z, Z, Z], x = {}) => ({ hand, grave, mana: [], pool, shield: 0, ...x });
ok(freePlan(F, S([G, G, H], [G])).i === -1, "もうそろっている");
let p = freePlan(F, S([G], [G, G, H])); ok(p && p.i === G && p.r === "ヘドリアン" && p.p === 1, "手札に1枚あれば、墓地の残りを拾ってそろう");
p = freePlan(F, S([G, D], [G, H], [G, G, Z, Z, Z, Z])); ok(p && p.i === D && p.p > 0.3, "足りない部品は引きにいく");
ok(freePlan(F, S([G, D], [H], [Z, Z, Z, Z, Z, Z])) === null, "山札に部品が残っていなければ、組み立てない");
ok(freePlan(F, S([G, D], [G, H], [G, Z, Z])) === null, "山札がなくなる引き方はしない");
ok(makeFree([{ n: "x", ops: ops("原死殻と宙星始の決断"), sp: 1, races: [] }], { hand: {}, grave: {} }).score({ hand: [0], deck: [0, 0, 0, 0, 0, 0], grave: [], mana: [], shield: [] }, 0, 2) < 0, "4枚を2回：合わせて山札がなくなるなら唱えない");
{
  const F1 = "このクリーチャーが出た時、フィールドを1枚、自分のマナゾーンから出してもよい。";
  ok(outOfMana(F1, "ヒストリック・フィールド") && !outOfMana(F1, "クリーチャー") && !outOfMana("クリーチャーを2体まで自分の手札またはマナゾーンから出す。", "クリーチャー"), "マナから出せる物");
  const b = { need: { hand: ["H", "学", "学"], grave: ["学"], aux: ["城"] } }, h = [{ n: "学", cost: 2 }, { n: "他", cost: 5 }, { n: "城", cost: 10 }], o = { mana: ["他"], turn: 2, outs: () => true };
  ok(freeCharge(h, 0, b, o) === 2 && freeCharge(h, 0, b, { ...o, mana: ["城"] }) === 1 && freeCharge(h, 1, b, { ...o, mana: ["城"] }) === -1 && freeCharge(h, 0, b, { ...o, turn: 1 }) === 1, "タダにするカードを1枚だけ先に・部品は置かない");
}
console.log(ng ? `NG ${ng}` : "全部 OK"); process.exit(ng ? 1 : 0);
