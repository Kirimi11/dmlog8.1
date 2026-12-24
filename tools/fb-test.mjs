// 全カード点検 fb（12-24：B1・B2 の束）のテスト（node tools/fb-test.mjs）
import fs from "node:fs";
import { condPreFB, condOkFB, condEvalFB, selfRedFB, teamRedFB, teamHitFB, costRowsFB, untapLogFB, s7CondFB, cardTypeN } from "../src/fx/fb.js";
import { effectsOf, parseIf, matchFilter, parseFilter, staticBuffs } from "../src/effects.js";
import { s7CondAll } from "../src/fx/s7.js";
import { s4PreBreak, s4Repl } from "../src/fx/s4.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (c, m) => ((effectsOf(c, m) || {}).steps || []);
// 小さい盤面
const mk = (zs, o = {}) => { const cards = {}, z = { battle: [], mana: [], grave: [], hand: [], shield: [], hyper: [], deck: [] }; let i = 0; for (const k in zs) zs[k].forEach((n) => { const c = typeof n === "string" ? F(n) : n; cards[++i] = { n: c.n, c, up: true }; z[k].push(i); }); return { cards, z, turn: 3, ...o }; };
const V = (s0, o = {}) => { const v = { s0, src: null, vs: false, os: null, opp: F, civs: (s, id) => s.cards[id].c.c || [], isCr: (c) => /クリーチャー/.test(c.t || ""), linked: () => false, linkN: () => 1, evo: (x) => /進化/.test(x.c.t || ""), pow: (id) => parseInt(s0.cards[id].c.p, 10) || 0, costOf: (c) => parseInt(c.k, 10) || 0, useIds: [], turnKey: "3:me", ...o }; v.sub = o.sub || ((t) => { const r = condEvalFB(t, v); if (r !== undefined) return r; const c = parseIf(t.replace(/(?:あれば|なければ|なら)$/, "")); return c && c.fb ? condOkFB(c.fb, v) : null; }); return v; };
// 条件
{
  ok((condPreFB("自分のマナゾーンに火文明が") || {}).fb.civs.join() === "火", "火文明があれば");
  ok(condPreFB("自分のマナゾーンに光、水、自然の各文明が").fb.civs.length === 3, "各文明");
  ok(condPreFB("自分のマナゾーンに闇と火文明があれば").fb.civs.join() === "闇,火", "闇と火文明");
  ok(!condPreFB("自分のマナゾーンに闇のカードが5枚以上") && !condPreFB("バトルゾーンに自分のドラゴンが"), "ほかの条件は読まない");
  const s = mk({ mana: ["フェアリー・ライフ"] });
  ok(condOkFB({ k: "manaCivs", civs: ["自然"] }, V(s)) && !condOkFB({ k: "manaCivs", civs: ["火"] }, V(s)), "マナの文明");
  const h = parseIf("自分の超次元ゾーンに呪文が");
  ok(h.zone === "hyper" && h.w === "呪文" && parseIf("自分の超次元ゾーンにカードが30枚以上").n === 30, "超次元ゾーン");
  ok(parseIf("自分の墓地に5枚以上カードが").n === 5, "5枚以上カード");
  const p = parseIf("自分のクリーチャーが4体以上あり、自分の《弾丸超邪 クロスファイア》が");
  ok(p.fbPre && p.fbPre[0].n === 4 && p.w === "《弾丸超邪 クロスファイア》", "弾丸超邪：2つの条件");
  ok(parseIf("カードがこれの下に").underN === 1 && parseIf("このカードの下にカードが").underN === 1, "下にカードがあれば（シンナグニル・バジュラ）");
  ok(st(F("“轟轟轟”ブランド"), "creature")[0].c.fb.k === "manaCivs", "轟轟轟ブランド");
  const s2 = mk({ battle: ["ボルシャック・ドラゴン"] });
  ok(condEvalFB("そのパワーが0より大きければ", V(s2, { src: 1 })) === true && condEvalFB("バトルゾーンに自分のクリーチャーが他に1体もなければ", V(s2, { src: 1 })) === true, "ヨミノ晴明・デストロキール");
  ok(condEvalFB("バトルゾーンにドラゴンがあれば", V(s2)) === true && condEvalFB("バトルゾーンにサイバーロードがあれば", V(s2)) === null && condEvalFB("バトルゾーンにサイバーロードがあれば", V(s2, { vs: true, os: { battle: [] } })) === false, "バトルゾーンに〜があれば（両方の場）");
  ok(condEvalFB("自分のドラゴンがあれば", V(s2)) === undefined, "自分の〜は本体が読む");
  ok(s7CondAll("自分のシールドゾーンに表向きのカードが3枚以上あれば", { upSh: 3 }) === true && s7CondAll("自分のシールドゾーンに表向きのカードがあれば", { upSh: 0 }) === false, "サッヴァーク：離れない・破壊されない");
  ok(s7CondFB("自分のマナゾーンに裏向きのカードが4枚以上あれば", { downM: 4 }) === true, "スカラベオ");
}
// 軽減
{
  const r = (n) => selfRedFB(F(n))[0] || {};
  ok(r("芸魔桂馬 バセヌテレジ").per === "disc" && r("アクア・ツヴァイソード").red === 2 && r("ルナ・ゲリラライブ").red === 3 && r("仙界の麒麟児 ミロク").min === 5 && r("超神類 イズモ").min === 2 && r("ボール“BOMB”ボマー").opt, "カード自身の軽減");
  ok(!selfRedFB(F("フェアリー・ライフ")).length, "軽減のないカード");
  const s = mk({ hand: ["仙界の麒麟児 ミロク"], mana: ["フェアリー・ライフ", "ボルシャック・ドラゴン"] });
  const rows = costRowsFB({ id: 1, card: s.cards[1].c, mode: "creature", s0: s, v: V(s), base: 30, mine: [], myTurn: true, turnN: 3 });
  ok(rows[0].red === 14 && cardTypeN([F("ボルシャック・ドラゴン")]) === 1, "ミロク：カードタイプ2つで14少なく");
  const g = teamRedFB(F("覇音獣 五朗丸"))[0];
  ok(g.once && g.red === 1 && teamHitFB(g, F("ボルシャック・ドラゴン"), "creature") && !teamHitFB(g, F("フェアリー・ライフ"), "spell"), "五朗丸");
  ok(teamRedFB(F("時空の絆マスター・ルピア"))[0].red === 2 && teamRedFB(F("偽りの名 リベルラ"))[0].anyColorless && teamRedFB(F("剛勇妖精ピーチ・プリンセス"))[0].nthN === 2 && teamRedFB(F("ガチャンコ ガチマリン"))[0].red === 2, "バトルゾーンのカードの軽減");
  const u = untapLogFB({ cards: { 1: { tap: true, c: F("ボルシャック・ドラゴン") } }, z: { battle: [1] } }, { cards: { 1: { tap: false, c: F("ボルシャック・ドラゴン") } }, z: { battle: [1] } }, "3:me", () => true);
  ok(u.ids.length === 1, "アンタップの記録");
  ok(/out\.push\(\.\.\.costRowsFB\(/.test(src) && /n\.utT = untapLogFB\(prev, n/.test(src), "SoloPlay で使う");
}
// 常在・置換
{
  const b = staticBuffs(F("楽識の夜 フミビロム"));
  ok(b.length === 2 && b[0].kws.includes("パワード・ブレイカー") && b[1].per, "フミビロム：手札1枚につき+1000とパワード・ブレイカー");
  ok(/シールド化してもよい/.test(s4PreBreak(F("アルジェン・ゴルギーニ"))), "アルジェン：見た後にマナかシールド化");
  ok(s4Repl(F("真実の精霊ヴァルペキュラ"))[0].once && s4Repl(F("霊魂と怨念のドライバー"))[0].once, "この能力は各ターン1度しか使えない");
  ok(/邪帝斧 デッドアックス/.test(src) && /オウ禍武斗/.test(src) && /月を継ぐもの/.test(src) && /atkdT: s\.turn/.test(src), "2倍・選ばれない・灼");
}
console.log(ng ? `NG ${ng}件` : "OK 全カード点検 fb");
