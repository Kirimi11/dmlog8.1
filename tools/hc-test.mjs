// 全カード点検 hc（12-24・3回目）のテスト（node tools/hc-test.mjs）
import { effectsOf, parseFilter, matchFilter } from "../src/effects.js";
import { condHC, noTrigAllHC } from "../src/fx/hc.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
const st = (n, k) => { const r = effectsOf(C(n), k); return (r && r.steps) || []; };
const by = (a, k) => a.filter((x) => x.k === k);
const S = (z) => { const s = { turn: 3, z: { battle: [], hand: [], grave: [], mana: [], hyper: [], shield: [], deck: [] }, cards: {} }; let id = 0; for (const k in z) for (const n of z[k]) { id++; s.cards[id] = { n, c: C(n), up: true }; s.z[k].push(id); } return s; };
// ---- A2-19〜22 ----
ok(st("ソウル・アドバンテージ", "spell")[0].dynN.zone === "shield", "ソウル・アドバンテージ：自分のシールドの数");
ok(st("逆転のオーロラ", "spell")[0].from === "shield" && st("双月怪鳥 パルプ・フィクション", "creature")[0].from === "hand", "オーロラ・パルプ・フィクション：置くゾーン");
{ const x = st("聖帝カシオペア・ストーリー", "creature")[1]; ok(x.difCiv && x.n === 5 && x.f.type === "クリーチャー" && !x.f.word, "カシオペア：各文明1体まで"); }
for (const [n, k] of [["ブレイカブル・ドラゴン", "attack"], ["鎧亜の深淵パラドックス", "creature"], ["ギガベロス", "creature"]]) ok(st(n, k)[0].exact && st(n, k)[1].elsePrev, n + "：2枚（体）そろわなければ「そうしなければ」へ");
ok(st("機動要塞ピラミリオン", "creature")[1].onlyMoved, "ピラミリオン：見たシールドから");
{ const m = st("ボンバ・ドール", "spell")[0]; ok(m.k === "modes" && !m.options[0].steps[0].tapf && m.options[0].steps[0].f.pmax === 2000 && m.options[1].steps[0].tapf === "tapped" && m.options[1].steps[0].f.pmax === 5000, "ボンバ・ドール：2000以下はタップしていなくても"); }
ok(st("レイン・アロー", "spell")[0].upTo === false && st("レインボー・アロー", "spell")[0].upTo === false, "アロー：すべて");
{ const x = st("放出のゲッチェル", "attack")[0]; ok(x.to === "mana" && x.alt === "shield" && x.from === "hand" && x.may, "ゲッチェル：マナかシールド"); }
ok(st("天動の化身", "creature")[0].k === "swapmh" && st("天動の化身", "creature")[0].tap, "天動の化身：入れ替え");
{ const x = st("腐敗勇騎ドルマークス", "creature")[3]; ok(x.k === "oact" && x.who === "opp" && x.zone === "mana", "ドルマークス：相手のマナ"); }
ok(st("超神星ペテルギウス・ファイナルキャノン", "attack").slice(1).every((x) => x.ifPrev), "ペテルギウス：6枚置いた時だけ");
{ const x = st("床弾坊", "spell")[0]; ok(!x.f.word && x.f.dynMax.d7 === "oppGrave", "床弾坊：相手の墓地の枚数以下"); }
{ const f = parseFilter("レクスターズまたは、火のクリーチャー"); ok(matchFilter(f, C("ボルシャック・ドラゴン")) && !matchFilter(f, C("アクア・ガード")), "モモキングNEX：火のクリーチャー"); }
{ const c = st("究極銀河ユニバース", "attack")[1].c.hc; const s = S({ battle: ["究極銀河ユニバース"], grave: ["暗黒王デス・フェニックス", "アクア・ガード"] });
  ok(condHC(c, s, 1, { moved: [2] }) && !condHC(c, s, 1, { moved: [3] }) && !condHC(c, { ...s, cards: { ...s.cards, 1: { ...s.cards[1], under: [3] } } }, 1, { moved: [2] }), "ユニバース：最後の1枚のフェニックス"); }
// 「AまたはB」の片方の文明・名前・進化ではない
{ const f = st("真実の名 ラゴン・NEX", "creature")[0].f; ok(matchFilter(f, C("アチョッピ・チョーナン")) && !matchFilter(f, C("ボルシャック・ドラゴン")), "ラゴン・NEX：3枚のどれかだけ");
  const g = { any: [{ word: "アンノウン" }, { word: "ゼニス" }, { civ: ["無色"] }] }; ok(!matchFilter(g, C("アクア・ガード")) && matchFilter(g, C("「戦慄」の頂 ベートーベン")), "水晶の決断：無色");
  const h = { any: [{ noEvo: true, word: "ドラゴン" }, { noEvo: true, word: "ヒューマノイド" }] }; ok(matchFilter(h, C("ボルシャック・ドラゴン")) && !matchFilter(h, C("超竜バジュラ")), "バトライ武神：進化ではない"); }
{ const m = st("地震と火事の雷親父", "spell"); const o = m[0].options[0].steps; ok(o[2].n === 2 && !o[2].upTo && o[1].c.hc.k === "odPaid" && condHC(o[1].c.hc, {}, 1, {}, { od: ["闇"] }) && !condHC(o[1].c.hc, {}, 1, {}, {}) && m[1].k === "note", "雷親父：OD は2枚"); }
{ const s = S({ battle: ["無双恐皇ガラムタ"] }); s.tmp = [{ id: 1, kws: st("無双恐皇ガラムタ", "attack")[0].kws }]; ok(noTrigAllHC(s) && !noTrigAllHC(S({ battle: ["無双恐皇ガラムタ"] })), "ガラムタ：自分のS・トリガーも"); }
console.log(ng ? `NG ${ng}件` : "OK hc-test");
process.exit(ng ? 1 : 0);
