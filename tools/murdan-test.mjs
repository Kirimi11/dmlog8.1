// 担当 murdan：《深淵の壊炉 マーダン＝ロウ》ほかのテスト（node tools/murdan-test.mjs）
// ①「相手の手札を見てクリーチャーを1体選び、捨てさせる」は手札から選ぶ（前はバトルゾーンを選ぶ手順になっていた）
// ②シビルカウント3：相手の墓地のカードを選ぶ → その「出た時」の能力を自分が1つ使う → 相手の山札の下へ
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { pre_murdan, murdanRemember, murdanStep } from "../src/fx/murdan.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o && o[k]]));
// 1. 出た時のハンデス
const md = card("深淵の壊炉 マーダン＝ロウ");
const cip = effectsOf(md, "creature").steps;
eq("マーダン：出た時は相手の手札を見て選ぶ", pick(cip[0], ["k", "who", "zone", "look", "n", "to"]), { k: "oact", who: "me", zone: "hand", look: true, n: 1, to: "grave" });
eq("マーダン：選べるのはクリーチャー", cip[0].f, { type: "クリーチャー" });
const th = effectsOf(card("テレスコープ・ホルン"), "creature").steps[0];
eq("テレスコープ・ホルン：手札から自然または光のクリーチャー", pick(th, ["zone", "look", "to"]).zone + "/" + th.f.type + "/" + th.f.civ.join(""), "hand/クリーチャー/自然光");
const jn = effectsOf(card("解体人形ジェニー"), "creature").steps[0];
eq("ジェニー（1枚）はそのまま", pick(jn, ["zone", "look", "n"]), { zone: "hand", look: true, n: 1 });
// 2. 攻撃する時
const at = effectsOf(md, "attack").steps;
eq("マーダン：攻撃時の手順", at.map((y) => y.k), ["if", "oact", "useetb", "movedto"]);
eq("条件：闇のクリーチャーまたはタマシード3つ以上", pick(at[0].c, ["n", "op"]), { n: 3, op: "以上" });
eq("相手の墓地から1枚まで選ぶだけ", pick(at[1], ["who", "zone", "n", "upTo", "may", "to", "murdan", "ig"]), { who: "me", zone: "grave", n: 1, upTo: true, may: true, to: "none", murdan: true, ig: 1 });
eq("出た時の能力を使う（相手のカード）", pick(at[2], ["k", "may", "opp"]), { k: "useetb", may: true, opp: true });
eq("その後、相手の山札の下へ", pick(at[3], ["k", "to", "bottom", "opp"]), { k: "movedto", to: "deck", bottom: true, opp: true });
// アイングダン：相手のクリーチャーをマナに置いたら、その「出た時」を使う
const ag = effectsOf(card("鉄禍逆夢 アイングダン・オウマ武斗ン"), "creature").steps;
eq("アイングダン：マナに置く → 出た時を使う（そうしたら）", ag.map((y) => `${y.k}${y.opp ? "+opp" : ""}${y.ifPrev ? "+ifPrev" : ""}`), ["oact", "useetb+opp+ifPrev"]);
eq("ほかの文は読まない", pre_murdan("相手の墓地にあるカードを2枚選び、山札の下に置く。"), null);
// 3. 手順の進め方（SoloPlay の advance から使う）
const oppCard = (n) => (n === "解体人形ジェニー" ? card(n) : n === "ボルシャック・ドラゴン" ? card(n) : null);
const usableCip = (c) => (c && /出た時/.test(c.e || "") ? [{ text: "x", steps: [] }] : []);
const cur0 = { key: 7 };
eq("選んでいなければ飛ばす（一人回し・選ばなかった）", murdanStep(at[2], cur0, { oppCard, usableCip }).kind, "skip");
eq("選んでいなければ山札の下にも置かない", murdanStep(at[3], cur0, { oppCard, usableCip }).kind, "skip");
const cur = murdanRemember(cur0, at[1], [2], ["解体人形ジェニー"]);
const r1 = murdanStep(at[2], cur, { oppCard, usableCip });
eq("選んだ相手のカードの出た時を選ぶ画面", [r1.kind, r1.step && r1.step.k, r1.step && r1.step.ref, r1.step && r1.step.names], ["borrow", "borrow", "oppn", ["解体人形ジェニー"]]);
const r2 = murdanStep(at[3], cur, { oppCard, usableCip, by: "深淵の壊炉 マーダン＝ロウ" });
eq("相手の墓地の2番目を相手の山札の下へ送る", [r2.kind, r2.idx, pick(r2.msg, ["k", "who", "zone", "to", "bottom"])], ["send", [2], { k: "oact", who: "me", zone: "grave", to: "deck", bottom: true }]);
eq("ほかの効果で覚えたものは使わない", murdanStep(at[2], { ...cur, key: 8 }, { oppCard, usableCip }).kind, "skip");
const cur2 = murdanRemember(cur0, at[1], [0], ["ボルシャック・ドラゴン"]);
const r3 = murdanStep(at[2], cur2, { oppCard, usableCip });
eq("出た時の能力がないカードは使えない（山札の下には置く）", [r3.kind, /能力がありません/.test(r3.why), murdanStep(at[3], cur2, { oppCard, usableCip }).kind], ["skip", true, "send"]);
console.log(ng ? `NG ${ng}` : "ALL OK");
if (ng) process.exit(1);
