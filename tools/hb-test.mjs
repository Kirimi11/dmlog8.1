// 全カード点検 hb（12-24）のテスト（node tools/hb-test.mjs）
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { unsealAnyHB, tmpBmaxHB } from "../src/fx/hb.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
const st = (n, k) => { const r = effectsOf(C(n), k); return (r && r.steps) || []; };
const S = (z) => { const s = { turn: 3, z: { battle: [], hand: [], grave: [], mana: [], hyper: [], shield: [], deck: [] }, cards: {} }; let id = 0; for (const k in z) for (const n of z[k]) { id++; s.cards[id] = { n, c: C(n), up: true }; s.z[k].push(id); } return s; };
// ---- A2-14 ----
{ const s = st("超奇天烈 ガチダイオー", "creature"); ok(s.length === 4 && s[0].c.under === 3 && s[0].c.neg && s[1].n === 1 && s[2].c.under === 3 && !s[2].c.neg && s[3].n === 3 && s[3].upTo, "ガチダイオー：3枚以上なら1体のかわりに3体まで"); }
ok(["リベレーション・オブ・ジ・エンド", "ジ・エンド・オブ・エックス"].every((n) => st(n, "spell").some((x) => x.op === "unsealAnyHB" && x.n === 1)) && st("禁断V デカルパ", "attack")[0].n === 2, "自分の封印を墓地に置く");
{ const s = S({ battle: ["禁断V デカルパ", "ボルシャック・ドラゴン"] }); let ins = null; const api = { s0: s, insert: (x) => ((ins = x), []) }; unsealAnyHB({ n: 2, op: "unsealAnyHB" }, api); ok(ins === null, "封印がない"); s.cards[1].seal = [9]; unsealAnyHB({ n: 2, op: "unsealAnyHB" }, api); ok(ins[0].k === "unseal" && ins[0].id === 1 && ins[1].n === 1, "1枚なら聞かない"); s.cards[2].seal = [8]; unsealAnyHB({ n: 1, op: "unsealAnyHB" }, api); ok(ins[0].k === "modes" && ins[0].options.length === 2 && ins.length === 1, "2枚なら選ぶ"); }
// ---- A2-15 ----
{ const s = st("双月怪鳥 パルプ・フィクション", "creature"); ok(s.length === 2 && s[0].from === "hand" && s[0].to === "mana" && s[1].who === "opp" && s[1].zone === "hand", "パルプ・フィクション：自分も手札から"); }
{ const s = st("覚星龍界 剣聖ジゲン", "attack"); ok(s.length === 3 && s[0].to === "flipface" && s[1].k === "oact" && s[2].op === "oppsteps" && s[2].nSel, "剣聖ジゲン：相手のドラグハートも裏返せる"); }
ok(/よりパワー\[がの\]小さいクリーチャーにブロックされない/.test(fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8")), "自己暗示の儀式：パワーの小さいクリーチャーにブロックされない");
// ---- A2-16 ----
ok([["オニオン・リング", "mana", 1], ["深海の伝道師 アトランティス", "hand", 1], ["未知なる弾丸 リュウセイ", "grave", 6], ["弾丸のリュウセイ・リボルバー", "grave", 6]].every(([n, r, k]) => { const x = st(n, "creature")[0]; return x.to === "keep" && x.rest === r && x.n === k; }), "選んだカードを残し、残りを動かす");
ok(!st("砂場男", "creature")[0].f.word && st("砂場男", "creature")[0].f.vanilla, "砂場男：能力のないクリーチャー");
ok(st("超竜ファイバード", "creature")[1].f.evo && st("超竜ファイバード", "creature")[1].f.word === "ファイアー・バード", "ファイバード：進化ファイアー・バードだけ");
ok(st("憂鬱の青 タイム・パラドックス", "attack")[0].c.sgUp === true, "タイム・パラドックス：シールド・ゴーが表向きの時だけ");
{ const s = st("暴剣坊 アラシ", "creature"); ok(s[0].to === "grave" && s[1].from === "grave" && s[1].onlyMoved && s[2].c.ref === "it" && s.length === 4, "アラシ：戻したカードがエグザイルなら"); }
ok(st("「祝」の頂 ウェディング", "creature")[0].steps[0].n === 4 && st("「祝」の頂 ウェディング", "creature")[0].steps[0].from2 === "hand", "ウェディング：合わせて4つ");
ok([["守護大帝 ストーンゴルド", "attack"], ["驚異的陣形 アレキサンドライト", "creature"], ["煌風逆夢 サヴェスヴァーク", "attack"], ["「絶対の楯騎士」", "creature"], ["マントラ・ルピア", "creature"], ["暴座の羊駱駝", "creature"]].every(([n, k]) => st(n, k).some((x) => x.k === "pick" && x.to === "shield" && x.up)), "表向きでシールドへ");
ok(tmpBmaxHB([{ id: 1, text: st("護蓮妖精ミスティーナ", "attack")[1].text }], 1)[0] === 5000 && !tmpBmaxHB([{ id: 1, text: "ブロックされない" }], 1).length, "ミスティーナ：5000以下にブロックされない");
ok(st("連弾スパーク", "spell")[1].sameOpp, "連弾スパーク：自分の同じ名前も");
// ---- A2-17 ----
{ const o = st("「呪」の頂 サスペンス", "creature")[0].options; ok(o.length === 3 && o[2].steps[0].zone === "shield" && o[2].steps[0].h2Sh && o[1].steps.length === 4, "サスペンス：シールドからも選べる"); }
{ const x = st("「命」の頂 グレイテスト・グレート", "creature")[0]; ok(x.sumExact && x.sumMax === 7, "グレイテスト・グレート：ちょうど7"); }
// ---- ここまで ----
console.log(ng ? `NG ${ng}件` : "OK hb-test");
