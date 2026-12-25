// 担当 strig：宣言したS・トリガーは、呪文もクリーチャーなども同じ組で使う順を選ぶ（src/strigOrder.js）のテスト（node tools/strig-test.mjs）
import { waitPri, cpuDeclRank, nextDg, cutNow, cutIn } from "../src/strigOrder.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
// SoloPlay.jsx の nextWait と同じ選び方：いちばん優先度の高い組（その中で順を選ぶ）
const group = (wait) => { const top = Math.max(...wait.map(waitPri)); return top > 0 ? wait.filter((w) => waitPri(w) === top).map((w) => w.name) : wait.map((w) => w.name); };
const decl = (name, sp) => ({ name, kind: "strig", decl: true, declSpell: sp });
const SPIRAL = decl("スパイラル・ゲート", true), AQUA = decl("アクア・サーファー", false), GS = { name: "G・ストライク", kind: "gstrike", decl: true };
const CIP = { name: "アクア・サーファーの出た時", kind: "creature" }, STOCK = { name: "バウMの踏み倒し", kind: "exlleave" };

eq("呪文とクリーチャーのS・トリガーは同じ組（どちらからでも使える）", group([SPIRAL, AQUA]), ["スパイラル・ゲート", "アクア・サーファー"]);
eq("G・ストライクも同じ組（Q&A 47076）", group([AQUA, GS, SPIRAL]), ["アクア・サーファー", "G・ストライク", "スパイラル・ゲート"]);
eq("出た時・すでにあったストックは、宣言したものを使い終えてから", group([CIP, STOCK, SPIRAL, AQUA]), ["スパイラル・ゲート", "アクア・サーファー"]);
eq("宣言したものを使い終えたら、出た時とストックの順を選ぶ", group([CIP, STOCK]), ["アクア・サーファーの出た時", "バウMの踏み倒し"]);
eq("唱えている呪文の効果は宣言したものより先（唱えた呪文は最後まで処理する）", group([AQUA, { name: "スパイラル・ゲートの効果", kind: "spell" }]), ["スパイラル・ゲートの効果"]);
eq("封印を外す（状況起因処理）がいちばん先", group([AQUA, { name: "封印", kind: "unseal", sba: true }]), ["封印"]);

// 12-25：途中で新しく宣言した分が先（Q&A 49146）・効果の続きはそのあと、前の宣言の残りより先（Q&A 49147）・「出た時」はいちばん後（Q&A 40962）
const old1 = { ...decl("前の残り", true), dg: 2 }, old2 = { ...decl("前の残り2", false), dg: 2 };
eq("新しい宣言の番号", nextDg([old1, CIP]), 4);
const neu = { ...decl("新しい分", false), dg: 4, cut: true }, cur = { name: "止めた効果", kind: "spell", steps: [{ k: "all" }, { k: "draw", n: 1 }], i: 1, wait: [], sel: [1] };
eq("続きがあれば割り込む", [cutNow(cur.steps[1], [old1, neu]), cutNow(cur.steps[1], [old1]), cutNow({ k: "castend" }, [neu]), cutNow({ k: "draw", skipped: true }, [neu])], [true, false, false, false]);
{ let w = cutIn(cur, false, [old1, old2, CIP, neu]); const o = []; while (w.length) { const g = group(w); o.push(g.join("・")); w = w.filter((x) => !g.includes(x.name)); } eq("新しい分 → 止めた効果の続き → 前の残り → 出た時", o, ["新しい分", "止めた効果", "前の残り・前の残り2", "アクア・サーファーの出た時"]); }
eq("続きは、止めた所から", (({ i, cont, sel }) => [i, cont, sel])(cutIn(cur, true, [neu]).pop()), [1, true, []]);

// CPU の使う順
const R = (e, t) => cpuDeclRank(e, t);
eq("CPU：自分もまきこむ全体除去の呪文を先", R(decl("全体除去", true), "パワー3000以下のクリーチャーをすべて破壊する。"), 0);
eq("CPU：相手だけの「すべて」は、ふつうの呪文", R(decl("x", true), "相手のクリーチャーをすべてタップする。"), 2);
eq("CPU：クリーチャーは呪文より先", R(AQUA) < R(SPIRAL, "クリーチャーを1体選び、持ち主の手札に戻す。"), true);
eq("CPU：G・ストライクはクリーチャーと同じ", R(GS), 1);
eq("CPU：宣言したものでない効果はあと", R(CIP), 3);
const order = [decl("呪文A", true), decl("全体除去", true), AQUA].sort((a, b) => R(a, a.name === "全体除去" ? "バトルゾーンにあるクリーチャーをすべて破壊する。" : "相手のクリーチャーを1体選び、破壊する。") - R(b, b.name === "全体除去" ? "バトルゾーンにあるクリーチャーをすべて破壊する。" : "相手のクリーチャーを1体選び、破壊する。")).map((e) => e.name);
eq("CPU：全体除去 → クリーチャー → ほかの呪文", order, ["全体除去", "アクア・サーファー", "呪文A"]);

console.log(ng ? `NG ${ng}件` : "ALL OK");
process.exit(ng ? 1 : 0);
