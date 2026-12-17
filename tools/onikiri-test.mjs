// 担当 onikiri：《勝利宣言 鬼丸「V」》《「必勝」の頂 カイザー「刃鬼」》のテスト（node tools/onikiri-test.mjs）
import fs from "fs";
import { effectsOf, matchFilter } from "../src/effects.js";
import { oniExpand, gachiValOni, oniCpuVal } from "../src/fx/onikiri.js";
import { cpuGachiMoreH6, gachiTargetsH6 } from "../src/fx/hunt6.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0], ...(c.b ? { b: c.b.map((f, i) => ({ ...f, e: tx[n][i + 1] })) } : {}) }; };
const costOf = (c) => parseInt(c && c.k, 10) || 0;

// 1. 鬼丸「V」の読み取り：攻撃の終わりに、くり返すパワー・ガチンコ・ジャッジ → 勝った数だけ相手がクリーチャーかシールドをマナへ
const V = card("勝利宣言 鬼丸「V」");
const vs = effectsOf(V, "atkend").steps;
eq("鬼丸V：攻撃の終わりの手順は2つ", vs.length, 2);
eq("鬼丸V：パワー・ガチンコ・ジャッジをくり返す（やめてもよい）", [vs[0].k, vs[0].power, vs[0].b5loop, vs[0].may], ["gachi", true, true, true]);
eq("鬼丸V：相手が自分で選ぶ（h3）・勝った数", [vs[1].k, vs[1].who, vs[1].special, vs[1].oniRep, vs[1].oniKind], ["oact", "opp", "h3", { b5: "gwins" }, "cs"]);
const p1 = vs[1].steps[0];
eq("鬼丸V：相手の手順はバトルゾーンかシールドから1つをマナへ", [p1.k, p1.from, p1.from2, p1.n, p1.to, p1.may, p1.upTo], ["pick", "battle", "shield", 1, "mana", false, false]);
eq("鬼丸V：出た時・攻撃する時には何もない", [effectsOf(V, "creature").steps.length, effectsOf(V, "attack").steps.length], [0, 0]);
// バトルゾーンではクリーチャーだけ・シールドは何でも
eq("鬼丸V：バトルゾーンのクリーチャーは選べる", matchFilter(p1.f, { t: "クリーチャー" }, "battle"), true);
eq("鬼丸V：バトルゾーンのタマシード・城などは選べない", matchFilter(p1.f, { t: "タマシード" }, "battle"), false);
eq("鬼丸V：シールドの呪文も選べる", matchFilter(p1.f, { t: "呪文" }, "shield"), true);

// 2. 勝った数だけに分ける
eq("0回勝ち：何もしない", oniExpand(vs[1], 0, { vs: true }).steps.length, 0);
const r3 = oniExpand(vs[1], 3, { vs: true });
eq("対戦3回勝ち：相手への効果1つに3回選ぶ", [r3.steps.length, r3.steps[0].special, r3.steps[0].steps.length, r3.steps[0].steps.every((y) => y.to === "mana" && y.n === 1)], [1, "h3", 3, true]);
eq("対戦3回勝ち：回数の表示", r3.steps[0].steps.map((y) => /（\d\/3回目）$/.test(y.cond)), [true, true, true]);
eq("対戦：数の印は消える", r3.steps[0].oniRep, undefined);
const rs = oniExpand(vs[1], 3, { vs: false, oppSh: 2 });
eq("一人回し：相手のシールドを減らす（シールドの数まで）", [rs.steps.length, rs.soloOppDec], [0, 2]);
eq("一人回し：相手のシールドがない", oniExpand(vs[1], 2, { vs: false, oppSh: 0 }).soloOppDec, 0);

// 3. CPUのやめ方（hunt6）：相手のクリーチャー＋シールドの数・上限5回
const tg = gachiTargetsH6(V.e, { oppCre: 1, oppSh: 2, vs: true });
eq("CPU：勝って意味のある回数＝クリーチャー＋シールド", tg, 3);
eq("CPU：2回勝ちならまだ続ける", cpuGachiMoreH6({ wins: 2, targets: tg, deck: 30 }), true);
eq("CPU：3回勝ったらやめる", cpuGachiMoreH6({ wins: 3, targets: tg, deck: 30 }), false);
// CPU（相手）が選ぶもの：シールドが多ければシールド、少なければ弱いクリーチャー
eq("CPU：シールド5つならシールドを選ぶ（コスト3の3000より安い）", oniCpuVal({ zone: "shield", shields: 5 }) < oniCpuVal({ zone: "battle", cost: 3, power: 3000 }), true);
eq("CPU：シールド2つならコスト3のクリーチャーを選ぶ", oniCpuVal({ zone: "shield", shields: 2 }) > oniCpuVal({ zone: "battle", cost: 3, power: 3000 }), true);
eq("CPU：コスト2のクリーチャーはシールド5つより安い", oniCpuVal({ zone: "battle", cost: 1, power: 1000 }) < oniCpuVal({ zone: "shield", shields: 5 }), true);

// 4. パワー・ガチンコ・ジャッジの値（公式Q&A 48930・48920）
eq("パワー：9000+ は9000", gachiValOni({ t: "クリーチャー", p: "9000+" }, true, costOf), 9000);
eq("パワー：5000- は5000", gachiValOni({ t: "クリーチャー", p: "5000-" }, true, costOf), 5000);
eq("パワー：∞", gachiValOni({ t: "クリーチャー", p: "∞" }, true, costOf), Infinity);
eq("パワー：呪文は0", gachiValOni({ t: "呪文", k: "8" }, true, costOf), 0);
eq("パワー：オーラの+2000は0", gachiValOni({ t: "オレガ・オーラ", p: "+2000" }, true, costOf), 0);
eq("パワー：カツムゲンは山札で∞", gachiValOni(card("V頂神話 カツムゲン"), true, costOf), Infinity);
eq("パワー：ツインパクトはクリーチャーのパワー", gachiValOni(card("AQreplay／伝説チャンス"), true, costOf), 2000);
eq("∞同士は以上なので勝ち", Infinity >= Infinity, true);
eq("コスト：ツインパクトは大きいほう（公式Q&A 39889）", gachiValOni(card("AQreplay／伝説チャンス"), false, costOf), 3);
eq("コスト：ふつうのカード", gachiValOni({ k: "7", t: "クリーチャー" }, false, costOf), 7);

// 5. 刃鬼：召喚で出た時だけ・相手のシールドの数だけガチンコ・ジャッジ・勝った数だけハンターを1体ずつ
const B = card("「必勝」の頂 カイザー「刃鬼」");
const bs = effectsOf(B, "creature").steps;
eq("刃鬼：手順は2つ（召喚の時だけ）", [bs.length, bs.every((y) => y.sumOnly)], [2, true]);
eq("刃鬼：相手のシールドの数だけ（やめない）", [bs[0].k, bs[0].power, bs[0].may, bs[0].b5loop, bs[0].oniN], ["gachi", false, false, undefined, { b5: "oppShield" }]);
eq("刃鬼：ハンターを墓地・マナ・手札から", [bs[1].k, bs[1].from, bs[1].from2, bs[1].from3, bs[1].to, bs[1].n, bs[1].upTo, bs[1].oniRep], ["pick", "grave", "mana", "hand", "battle", 1, false, { b5: "gwins" }]);
eq("刃鬼：ハンターだけ", [matchFilter(bs[1].f, { t: "クリーチャー", r: ["ハンター", "ヒューマノイド"] }), matchFilter(bs[1].f, { t: "クリーチャー", r: ["エイリアン"] }), matchFilter(bs[1].f, { t: "呪文", r: [] })], [true, false, false]);
const g4 = oniExpand(bs[0], 4, {});
eq("刃鬼：シールド4つ → 4回", [g4.steps.length, g4.steps.every((y) => y.k === "gachi" && y.oniW && !y.oniN)], [4, true]);
eq("刃鬼：シールド0 → しない", oniExpand(bs[0], 0, {}).steps.length, 0);
const h2 = oniExpand(bs[1], 2, { vs: true });
eq("刃鬼：2回勝ち → 1体ずつ2回（進化ハンターを重ねられる。公式Q&A 40471）", h2.steps.map((y) => [y.n, y.to, !!y.oniRep]), [[1, "battle", false], [1, "battle", false]]);
eq("刃鬼：一人回しでも出す", oniExpand(bs[1], 1, { vs: false }).steps.length, 1);
eq("刃鬼：0回勝ち → 出さない", oniExpand(bs[1], 0, {}).steps.length, 0);

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
