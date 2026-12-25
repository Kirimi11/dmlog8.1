// 担当 seikimatsu：《～世紀末の善悪～》ほかのテスト（node tools/seikimatsu-test.mjs）
// ①「こうして捨てたカード1枚につき、相手の手札を1枚見ないで選び、捨てさせる」は、捨てた数だけ相手の手札をランダムに捨てさせる手順（前は「相手への効果（省略）」で文を送るだけ）
// ②「相手が手札から呪文を捨てた時、自分はその呪文を相手の墓地からコストを支払わず唱えてもよい」：相手が捨てたカードの名前の取り出しと、唱える手順
import fs from "fs";
import { effectsOf, stepLabel } from "../src/effects.js";
import { oppSpellDiscWatch, isSpellCard, oppDiscardedNames, ocastStep, ocastSteps } from "../src/fx/seikimatsu.js";
import { A15_LIST } from "../src/fx/a15list.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o && o[k]]));
// 1. 出た時：3枚引く → 2枚まで捨てる → 捨てた数だけ相手の手札をランダムに捨てさせる
const sk = card("～世紀末の善悪～");
const st = effectsOf(sk, "creature").steps;
eq("世紀末の善悪：手順", st.map((y) => y.k), ["draw", "pick", "oact"]);
eq("3枚引く", st[0].n, 3);
eq("自分の手札を2枚まで捨てる（0〜2枚）", pick(st[1], ["from", "n", "upTo", "to"]), { from: "hand", n: 2, upTo: true, to: "grave" });
eq("捨てた数だけ相手の手札を見ないで選んで捨てさせる", pick(st[2], ["who", "zone", "n", "to", "dynN"]), { who: "rand", zone: "hand", n: 1, to: "grave", dynN: { moved: true, w: "カード" } });
const fu = effectsOf(card("絶望の悪魔龍 フューチャレス"), "creature").steps;
eq("フューチャレス：闇のカードを好きな数捨てる → 同じ数ランダムに捨てさせる", [fu[0].k, fu[0].from, pick(fu[1], ["k", "who", "zone"]), !!fu[1].dynN], ["pick", "hand", { k: "oact", who: "rand", zone: "hand" }, true]);
const mg = effectsOf(card("マガン金剛 ＜Nワル.鬼＞"), "creature").steps;
eq("マガン金剛：墓地に置いたタマシード1枚につき、ランダムに捨てさせる", [mg[0].k, pick(mg[1], ["k", "who", "zone"]), mg[1].dynN], ["top", { k: "oact", who: "rand", zone: "hand" }, { moved: true, w: "タマシード" }]);
eq("ほかの「1枚につき」（ブランド：破壊）はそのまま", pick(effectsOf(card("“↑↑”ブランド"), "creature").steps.find((y) => y.k === "oact"), ["who", "zone", "to"]), { who: "me", zone: "battle", to: "grave" });
// 2. 相手が手札から呪文を捨てた時
eq("世紀末の善悪は「呪文を捨てた時」を持つ", oppSpellDiscWatch(sk), true);
eq("ほかのカードは持たない", oppSpellDiscWatch(card("絶望の悪魔龍 フューチャレス")), false);
eq("手で処理の一覧から消した", !!A15_LIST["～世紀末の善悪～"], false);
eq("呪文・ツインパクトの呪文側は呪文", [isSpellCard(card("ゴースト・タッチ")), isSpellCard(card("南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー")), isSpellCard(card("ボルシャック・ドラゴン"))], [true, true, false]);
const mv = [{ n: "ゴースト・タッチ", from: "hand", to: "grave" }, { n: "ボルシャック・ドラゴン", from: "hand", to: "grave" }, { n: "デーモン・ハンド", from: "hand", to: "grave" }, { n: "青銅の鎧", from: "battle", to: "grave" }];
eq("手札→墓地のうち、唱えたもの（デーモン・ハンド）は捨てたのではない", oppDiscardedNames(mv, ["デーモン・ハンド"], 5), ["ゴースト・タッチ", "ボルシャック・ドラゴン"]);
eq("捨てた数（dc の増え）まで", oppDiscardedNames(mv, [], 1), ["ゴースト・タッチ"]);
const s0 = ocastStep("ゴースト・タッチ", "～世紀末の善悪～");
eq("唱える手順は任意", pick(s0, ["k", "names", "may", "by"]), { k: "ocast", names: ["ゴースト・タッチ"], may: true, by: "～世紀末の善悪～" });
eq("手順の見出し", /ゴースト・タッチ/.test(stepLabel(s0)), true);
eq("唱えると呪文の効果を自分が使う", ocastSteps(card("ゴースト・タッチ"), "ゴースト・タッチ", effectsOf, stepLabel).map((y) => `${y.k}:${y.who}`), ["oact:rand"]);
const bm = ocastSteps(card("南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー"), "南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー", effectsOf, stepLabel);
eq("ボルメテウス・スクラッパー：破壊は自分、クリーチャー側は相手のクリーチャーとして（相手に知らせる。公式Q&A）", [bm[0].k, bm[1].k, bm[1].who === "opp" && bm[1].steps[0].to === "battle"], ["oact", "oact", true]);
console.log(ng ? `NG ${ng}` : "ALL OK");
if (ng) process.exit(1);
