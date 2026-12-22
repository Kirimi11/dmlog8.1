// 続き16：召喚する時の軽減（1つずつ・山札に加えてシャッフル・軽減の後の手順）とバトルする時のパワー・勝ち（src/fx/btime.js）
import { selfReductions } from "../src/effects.js";
import { btimeMods, btimeLine } from "../src/fx/btime.js";
import { s1Watchers } from "../src/fx/s1.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const sr = (n) => selfReductions(findCard(n));
ok(sr("「双斬」の鬼 ウコン大丸＆サコン大丸").some((r) => r.k === "act" && r.groups && r.groups.length === 2 && r.max === 2), "ウコン大丸");
ok(sr("テラ・スザーク ＜ロマノフ.Star＞").some((r) => r.k === "act" && r.groups && r.groups.length === 4), "テラ・スザーク");
ok(sr("龍素記号Mj リンシャンカイホ").some((r) => r.k === "act" && r.act === "deckShuf" && r.from === "grave"), "リンシャンカイホ");
ok(sr("聖霊龍騎サンブレード・NEX").some((r) => r.k === "after" && r.red === 2 && r.after[0].k === "oact"), "サンブレード");
const mk = (names, deck = [], hand = []) => {
  const cards = {};
  const z = { battle: [], deck: [], hand: [], shield: [1000], mana: [], grave: [] };
  let i = 0;
  const add = (n, zone) => { const c = findCard(n); cards[i] = { n: c.n, c, up: true }; z[zone].push(i); return i++; };
  names.forEach((n) => add(n, "battle"));
  deck.forEach((n) => add(n, "deck"));
  hand.forEach((n) => add(n, "hand"));
  cards[1000] = { n: "s", c: {}, up: false };
  return { cards, z, turn: 3, tmp: [] };
};
{ const s = mk(["JK野郎チョッキー"]); ok(btimeMods(s, 0, { rnd: () => 0.1 }).bonus === 5000 && btimeMods(s, 0, { rnd: () => 0.9 }).bonus === 0, "ジャンケン"); }
{ const s = mk(["遊びだよ！切札一家なう！"]); ok(btimeMods(s, 0).bonus === 2000, "切札一家なう"); }
{ const s = mk(["猛菌霊樹レインバレル"], ["猛菌霊樹レインバレル", "JK野郎チョッキー"]); ok(btimeMods(s, 0).bonus === 4000, "レインバレル"); }
{ const s = mk(["爆獣の式神ブラッキー"], [], ["JK野郎チョッキー"]); ok(btimeMods(s, 0).bonus === 2000, "ブラッキー"); }
{ const s = mk(["JK野郎チョッキー", "輝く革命 ボルシャック・フレア"]); ok(btimeMods(s, 0, { firstBattle: true, rnd: () => 0.9 }).win && !btimeMods(s, 0, { firstBattle: false, rnd: () => 0.9 }).win, "ボルシャック・フレア"); }
{ const s = mk(["凶導の堕天ケーキ・カット"]); ok(btimeMods(s, 0).cake, "ケーキ・カット"); }
for (const n of ["JK野郎チョッキー", "炎舌実況 DJ・ショー", "凶導の堕天ケーキ・カット", "輝く革命 ボルシャック・フレア", "猛菌霊樹レインバレル"]) ok(!s1Watchers(findCard(n)).some((d) => d.ev === "battle" && (d.steps || []).some((y) => y.k === "manual")), `手で処理に出ない：${n}`);
ok(btimeLine("このクリーチャーがバトルする時、相手とジャンケンして勝敗を決める。自分が勝った場合、そのターン、このクリーチャーのパワーは+5000される。"), "btimeLine");
{ const { bswapRule } = await import("../src/fx/bswap.js"); const r = bswapRule(findCard("ベジタバッタ・パンツァー")); ok(r && r.neo && r.foe === "mana" && r.self === "mana", "ベジタバッタ"); }
{ const { cleanText } = await import("../src/effects.js"); ok(/シールド化してもよい/.test(cleanText(findCard("超神類 イズモ").e)), "イズモ"); ok(/【COIN】/.test(cleanText(findCard("爛漫妖精フリップル").e)), "フリップル"); ok(/S・トリガー付きなら/.test(cleanText(findCard("パラボラ・ボラッピ").e)), "ボラッピ"); ok(/相手に選ばれない/.test(cleanText(findCard("大長老 ウェイヨウ").e)), "ウェイヨウ"); }
{ const { s5Watchers } = await import("../src/fx/s5.js"); const st = (n) => s5Watchers(findCard(n)).flatMap((d) => d.steps || []);
  ok(st("怪魔城 ポチョムキン").some((y) => y.op === "afterKill"), "ポチョムキン"); ok(st("神曲の法皇 ミラダンテ").some((y) => y.op === "skipturn" && y.afterAtk), "ミラダンテ");
  ok(st("起源神クォーク").some((y) => y.k === "draw" && y.per === "shHandT"), "クォーク");
  for (const n of ["肝っ玉メリー", "護法の精霊アムシオン", "真実の名 サイバー・O・ホーリー"]) ok(!st(n).some((y) => y.k === "manual"), `手で処理に出ない：${n}`); }
{ const st = (n) => s1Watchers(findCard(n)).flatMap((d) => d.steps || []);
  ok(st("真なる邪悪 ザ＝デッドマン").some((y) => y.k === "dhflipall"), "ザ＝デッドマン");
  ok(st("双龍覇王 バーサス＝ザ＝デッドマン").some((y) => y.k === "pick" && y.from === "hyper"), "バーサス＝ザ＝デッドマン");
  ok(st("大獄の封殺ディアス Z").some((y) => y.k === "flipself" && y.name === "破獄の殲滅者ディアボロス Z"), "ディアス Z"); }
{ const st = (n) => s1Watchers(findCard(n)).flatMap((d) => d.steps || []);
  ok(st("極真龍魂 オール・オーバー・ザ・ワールド").some((y) => y.k === "oact" && y.special === "h3"), "オール・オーバー・ザ・ワールド");
  ok(st("猛菌封魔マガツカゼ").some((y) => y.k === "modes" && y.options[0].steps[0].op === "magatsu"), "マガツカゼ"); }
for (const n of ["ワンダーチューン・MOTORS", "電磁無頼アカシック・サード"]) ok(!s1Watchers(findCard(n)).some((d) => (d.steps || []).some((y) => y.k === "manual")), `手で処理に出ない：${n}`);
{ const { cleanText } = await import("../src/effects.js"); for (const n of ["時空の禁断 レッドゾーンX", "超時空ストームG・XX", "最強虫 ナゾまる"]) ok(!/メテオバーン覚醒：|ミノまじかる：/.test(cleanText(findCard(n).e)), `ラベルを外す：${n}`);
  const { s5Watchers } = await import("../src/fx/s5.js"); ok(s5Watchers(findCard("超電星クリスタル・ファランクス")).some((d) => (d.steps || []).some((y) => y.op === "oppAtkStop")), "クリスタル・ファランクス"); }
{ const { cleanText } = await import("../src/effects.js"); const { effectsOf } = await import("../src/effects.js"); const aw = (n) => ((effectsOf(findCard(n), "start") || {}).steps || []).some((y) => y.k === "awlink"); ok(aw("ドラゴニック・ピッピーP'S") && aw("荒ぶる龍跡 B=G=R"), "P'S覚醒リンク・合体龍解"); ok(/【FDORON5】/.test(cleanText(findCard("最終哲駆 ランスロッド").e)), "ランスロッド"); }
for (const n of ["アカシック・ゼット", "復活の竜炎 ボルメテウス・サイクル"]) ok(s1Watchers(findCard(n)).some((d) => (d.steps || []).some((y) => y.k === "ocast" && y.thatName)), `相手の呪文を唱える：${n}`);
console.log(ng ? `holes16: NG ${ng}` : "holes16: OK");
process.exit(ng ? 1 : 0);
