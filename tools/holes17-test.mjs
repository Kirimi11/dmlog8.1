// 続き17：数に出ない穴の残り（ゴルファウンデーション・エンデザーク・復活の儀・真悠・アモン・ベルス・デストラーデ）と未自動の残り
import { effectsOf, parseFace } from "../src/effects.js";
import { s1Watchers } from "../src/fx/s1.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const hasK = (v, f) => JSON.stringify(v).includes(f);
const s1 = (n) => s1Watchers(findCard(n));
ok(s1("創世竜 ゴルファウンデーション").some((d) => d.zone === "hand" && hasK(d.steps, '"entElm":4')), "ゴルファウンデーション");
ok(hasK(parseFace(findCard("卍∞ ジ・エンデザーク ∞卍").e, "start"), '"selfZone":"grave"'), "エンデザーク");
ok(s1("復活の儀").some((d) => (d.steps || [])[0].k === "zlink"), "復活の儀");
{ const fs = await import("node:fs"); const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8")); ok(hasK(parseFace(tx["静謐の啓き 真悠"][0], "end"), '"k":"seqmode"'), "真悠"); }
ok(s1("魔流星アモン・ベルス").some((d) => hasK(d.steps, '"special":"h3"')), "アモン・ベルス");
ok(s1("龍聖大河・L・デストラーデ").some((d) => hasK(d.steps, '"entMineEq":1') && !hasK(d.steps, '"k":"manual"')), "デストラーデ");
ok(hasK(effectsOf(findCard("「呪」の頂 サスペンス"), "creature"), '"all":true'), "サスペンス");
ok(hasK(effectsOf(findCard("Law儿-怪Hawk"), "attack"), '"op":"tamaCre"'), "Law儿-怪Hawk");
ok(hasK(effectsOf(findCard("暗雲タル漆黒ノ魔剣"), "attack"), '"soulN":3'), "暗雲タル漆黒ノ魔剣");
{ const { s7Auto } = await import("../src/fx/s7.js"); for (const [n, t] of [["The邪悪 寄成ギョウ", "相手のクリーチャーが出て、その能力がトリガーする時、かわりに自分がその能力を使う"], ["偽りの名 リベルラ", "各ターン、はじめて相手が使ったカードの効果で、相手はこのクリーチャーを選べない"]]) ok(s7Auto(findCard(n), t), `常在メモに出ない：${n}`); }
{ const { s7Rules } = await import("../src/fx/s7.js"); ok(s7Rules(findCard("超奇天烈 マスターG")).some((r) => r.k === "stay" && r.coin), "マスターG"); }
{ const { battleLoseTo } = await import("../src/fx/handprot.js"); ok(battleLoseTo(findCard("振舞の超人")) === "mek8", "振舞の超人"); }
ok(hasK(effectsOf(findCard("守護聖天フォルス・リュード"), "creature"), '"op":"forsuRace"'), "フォルス・リュード");
ok(hasK(effectsOf(findCard("ミノガミ＆オウ禍武斗／T.2.D."), "creature"), '"k":"spellto"'), "ミノガミ");
ok(hasK(effectsOf(findCard("十四番龍 アクロスラピュタズ Par青天井"), "attack"), '"maxSel":true'), "アクロスラピュタズ");
{ const { cleanText } = await import("../src/effects.js"); ok(!/その呪文は効果を失う/.test(cleanText(findCard("オラマッハ・ザ・ジョニー").e)), "オラマッハ・ザ・ジョニー"); }
{ const { s7Auto } = await import("../src/fx/s7.js"); for (const [n, t] of [["ジギー“TND”ボルト／雷雲ドワン", "このクリーチャーがシールドをブレイクする時、かわりに数字を1つ選んで言う"], ["封魔ダンリモス", "自分のグランド・デビルがシールドをブレイクする時、シールドをブレイクするかわりにカード名をひとつ選んで言う"], ["オラマッハ・ザ・ジョニー", "相手が呪文を唱えた時、その呪文とコストが同じジョーカーズ・カードを1枚、自分の手札から捨ててもよい。そうしたら、その呪文は効果を失う"]]) ok(s7Auto(findCard(n), t), `常在メモに出ない：${n}`); }
ok(hasK(effectsOf(findCard("水神 ミヅハノメノカミ"), "creature"), '"op":"backBorrow"'), "水神 ミヅハノメノカミ");
ok(hasK(effectsOf(findCard("メガ・スクラッパー大暴走"), "spell"), '"op":"outsideName"'), "メガ・スクラッパー大暴走");
ok(hasK(effectsOf(findCard("チェレンコ"), "creature"), '"op":"cherenko"'), "チェレンコ");
console.log(ng ? `holes17: NG ${ng}` : "holes17: OK");
process.exit(ng ? 1 : 0);
