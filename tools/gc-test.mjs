// 全カード点検 gc（12-24・2回目）のテスト（node tools/gc-test.mjs）：きっかけの「だれの・どのゾーンの・何回目の・どちらのターンの」
import { effectsOf, trigZone, enterWatchers, leaveWatchers, bwinWatchers, allyAtkWatchers, parseIf, leaveRedirect, matchFilter } from "../src/effects.js";
import { s4Repl } from "../src/fx/s4.js";
import { eqAtkWatchers } from "../src/fx/a2.js";
import { s1Watchers, s1Hits } from "../src/fx/s1.js";
import { s5Watchers } from "../src/fx/s5.js";
import { outZoneGC, outWsGC, outNgGC, ordNgGC, entNthGC, condGC, entGameGC, mdTurnGC, oppAtkCostGC, castHandGC, anyDesGC, selThatGC, batRoleNgGC } from "../src/fx/gc.js";
import { oppEnterC4 } from "../src/fx/c4.js";
import { magnumHits } from "../src/fx/magnum.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
const st = (n, k) => { const r = effectsOf(C(n), k); return (r && r.steps) || []; };
const by = (a, k) => a.filter((x) => x.k === k);
// 盤面を作る：{ zone: [カード名…] }（id は 1 から順）
const S = (z) => { const s = { turn: 3, z: { battle: [], hand: [], grave: [], mana: [], hyper: [], shield: [], deck: [] }, cards: {} }; let id = 0; for (const k in z) for (const n of z[k]) { id++; s.cards[id] = { n, c: C(n), up: true }; s.z[k].push(id); } return s; };
// ---- C2-01・02 ----
// そのゾーンにある時に働く能力
for (const [n, k, z] of [["RYOMA-死合乱闘103", "start", "mana"], ["ZEROの急襲 フォールアウト", "end", "hand"], ["ビックリーノ", "end", "grave"], ["衒影鎧 ロストメモリ", "oppend", "grave"], ["バサラ", "oppend", "hand"], ["ビワ入道", "start", "grave"], ["急襲魚", "end", "hand"], ["貝獣 ジミーシ", "end", "grave"], ["ジーク・ナハトファルター", "start", "mana"], ["瞬現の聖沌 n41kun4", "oppatk", "hand"], ["堕魔 ヴァイプシュ", "castme", "grave"], ["終斗の親衛隊ペッパー", "castme", "hand"], ["ブリザド＝ザルド", "start", "battle"], ["幽忍 ハンゾウ", "start", "hand"]]) ok(trigZone(C(n), k) === z, `${n}：${k} は ${z}（${trigZone(C(n), k)}）`);
{ const s = S({ battle: ["ボルシャック・ドラゴン"], grave: ["凶鬼37号 グルル", "コオニ鬼麗"], hand: ["切札連結 バロXGXディアス", "爆竜勝利 バトライオウ"] });
  ok(outWsGC(s, s, enterWatchers).map((w) => s.cards[w].n).sort().join() === ["凶鬼37号 グルル", "コオニ鬼麗", "切札連結 バロXGXディアス"].sort().join(), "出た時：手札・墓地のもの");
  ok(outWsGC(null, s, bwinWatchers).length === 1, "バトライオウ：手札で");
  const d = enterWatchers(C("コオニ鬼麗"))[0]; const s2 = S({ battle: ["コオニ鬼麗"] }); ok(outNgGC(d, s2, s2, 1) && !outNgGC(d, s, s, 3), "コオニ：バトルゾーンでは働かない"); }
ok(outZoneGC("カードを1枚引く。") === null && !outNgGC(enterWatchers(C("ツイン・シックス"))[0], S({ battle: ["ツイン・シックス"] }), S({ battle: ["ツイン・シックス"] }), 1), "ふつうの見はりはバトルゾーンで");
ok(s5Watchers(C("黒神龍グールジェネレイド")).some((d) => d.ev === "destroyed" && d.zone === "grave") && s5Watchers(C("復活の悪魔龍 グルグール")).some((d) => d.ev === "turn" && d.zone === "grave"), "グールジェネレイド・グルグール：墓地");
ok(s1Watchers(C("超時空ストームG・XX")).some((d) => d.ev === "flip" && d.zone === "hyper"), "ストームG・XX：覚醒した時も");
ok(!leaveWatchers(C("闇影 ヘモグロ-2")).length && by(st("闇影 ヘモグロ-2", "destroy"), "fxa").length === 1, "ヘモグロ-2：ほかのクリーチャーでは働かない");
ok(allyAtkWatchers(C("シザー＝ゾー"))[0].f.hyperMode === true, "シザー＝ゾー：ハイパーモード");
{ const s = allyAtkWatchers(C("「無上」の頂天 シャングリラ・ファンタジア"))[0].steps; ok(s.some((x) => x.k === "pick" && x.from === "look" && x.to === "battle") && !s.some((x) => x.k === "self" && x.to === "battle"), "シャングリラ・ファンタジア：めくったクリーチャーを出す"); }
// 「N体目」「最初の」
{ const d = enterWatchers(C("U・S・A・HOOD"))[0]; ok(d.steps[0].c.gc.k === "entN" && d.steps[0].c.gc.n === 2 && ordNgGC(d, "entN", 1) && !ordNgGC(d, "entN", 2), "HOOD：2体目だけ"); const s = S({ battle: ["ボルシャック・ドラゴン", "ツイン・シックス"] }); s.entCnt = { n: 3 }; ok(entNthGC(s, [1, 2], 1, () => true) === 2 && entNthGC(s, [1, 2], 2, () => true) === 3, "何体目か"); }
ok(["ひゃくよウグイス", "鮮鮮-グラフィ", "POYOYON・ヘイヨー", "アクア・クラウンルーペ"].every((n) => enterWatchers(C(n)).some((d) => d.steps[0].c.gc)), "1体目・2体目");
ok(parseIf("それがそのターン中、自分のクリーチャーがバトルに勝った2度目").gc.k === "bwinN" && parseIf("それがこのターンの2回目の攻撃").atkNth, "2度目の勝ち・2回目の攻撃");
{ const s = S({ battle: ["次元の嵐 スコーラー", "次元の嵐 スコーラー"] }); const g = st("次元の嵐 スコーラー", "creature")[0].c.gc; entGameGC(s, 1); const a = condGC(g, s, 1); entGameGC(s, 2); ok(a && !condGC(g, s, 2) && condGC(g, s, 1), "スコーラー：最初の1体だけ"); }
ok(s1Watchers(C("時空の化身エボテム")).some((d) => d.ev === "mana" && d.nthMin === 2), "エボテム：2枚目から");
{ const s = st("富轟皇 ゴルギーニ・エン・ゲルス", "start"); ok(s[1].k === "modes" && s[1].options.length === 2 && s[1].options[0].steps[0].c.gameOnce === "終極宣言" && condGC(s[0].c.gc, {}, 1) && !condGC(s[0].c.gc, { gOnce: { 終極宣言: 1 } }, 1), "終極宣言：ゲーム中に一度"); }
{ const p = st("シス＝魔＝シャル", "start")[1].options[0].steps.filter((x) => x.k === "pick"); ok(p.length === 1 && p[0].n === 3 && p[0].from2 === "mana", "シス＝魔＝シャル：合計3体まで"); }
ok(enterWatchers(C("XENOGEAR-速4号"))[0].steps[1].tgtThat && enterWatchers(C("「疾風」の鬼 フウジン天"))[0].steps[1].tgtThat && !by(enterWatchers(C("聖霊王イカズチ"))[0].steps, "grant")[0].tgtThat, "出たクリーチャーに与える");
{ const g = enterWatchers(C("ブルーアイズ・ドラゴンフライ"))[0].steps[0]; ok(g.target === "self" && g.dynPow.tgt === "that", "ドラゴンフライ：パワーを加える"); }
{ const p = enterWatchers(C("覇王の前線基地 ブラック・エクスプロード"))[0].steps[0]; ok(p.other && p.brk, "ブラック・エクスプロード：他のシールド"); }
ok(st("ライラ・理・アイニー", "destroy")[0].c.gc.k === "blD" && !condGC({ k: "blD" }, { turn: 1 }, 1, null, true) && condGC({ k: "blD" }, { turn: 1, blD: [{ t: 1, id: 1 }] }, 1, null, true), "ライラ・理・アイニー：バトル中だけ");
ok(s1Watchers(C("ARC REALITY COMPLEX")).some((d) => d.ev === "disc"), "ARC：手札を捨てた時も");
{ const x = leaveWatchers(C("死を超えた森 ベランド"))[0].steps[0]; ok(mdTurnGC(x, 1, null, "3:me").length === 2 && mdTurnGC(x, 1, { k: "3:me", l: [0] }, "3:me").length === 1 && mdTurnGC(x, 1, { k: "2:me", l: [0] }, "3:me").length === 2, "ベランド：このターンに選んでいないもの"); }
ok(st("千羽忍革 ボジソワカ", "end")[1].addMoved, "ボジソワカ：2体ともに");
ok(st("超光喜 エルボロム", "oppend")[0].c.oppTurnDid === "shield", "エルボロム：相手のターンの分");
{ const d = s5Watchers(C("魔誕の覇者ガジラビュート"))[0]; ok(oppAtkCostGC(d.steps, { k: "5" })[0].f.max === 5, "ガジラビュート：相手のクリーチャーのコスト"); }
// ---- C2-03 ----
ok(["スカイフレーム・リザード", "アラーム・ラディッシュ", "爆輪男"].every((n) => st(n)[0].c.wsOthers === 2) && st("アラーム・ラディッシュ").every((x) => x.g || x.ig), "WS−の出た時：ほかに2体");
ok(s4Repl(C("リバイバル・ソルジャー"))[0].cond && !leaveRedirect(C("リバイバル・ソルジャー"), "grave") && !leaveRedirect(C("超宮城 コーラリアン"), "grave"), "リバイバル・ソルジャー・コーラリアン：条件つきの置換");
ok(st("凶鬼24号 ババンク", "attack")[0].c.ref === "self" && st("極限究極神アク", "attack")[0].c.linked, "攻撃する時の「それ」＝自分");
ok(st("勇騎 バクアイラ-1")[1].ifPrev && st("爆衆 ボルカ-1", "destroy")[1].ifPrev, "そうしたら（、なし）");
ok(["竪琴魚", "コバヤシ・ジアマリン", "ティアシャキ・ハーミィ"].every((n) => s5Watchers(C(n)).some((d) => d.ev === "use" && d.tama && d.spell) && !enterWatchers(C(n)).length), "タマシードを使った時");
ok(["恐帝接続 ネロ・グウルピオ", "堕天ノ黒帝 絶十"].every((n) => st(n, "oppatk").length && s5Watchers(C(n)).some((d) => d.ev === "blocked" && d.any)), "攻撃またはブロックした時");
ok(st("キャンベロ ＜レッゾ.Star＞", "leave").some((x) => x.wasU), "キャンベロ：下にあったクリーチャーだけ");
ok(eqAtkWatchers(C("超銀河槍 THE END"))[0].steps[0].f.dyn.srcPower, "THE END：それ＝攻撃クリーチャー");
// ---- C2-04・05 ----
ok(castHandGC(C("無限杖 フェニクジャーラ"), "grave") && castHandGC(C("龍装艦 ゴクガ・ロイザー"), "mana") && !castHandGC(C("無限杖 フェニクジャーラ"), "hand") && !castHandGC(C("歩く賄賂 コバンザ"), "grave"), "手札から唱えた時");
ok(anyDesGC(C("永遠の悪魔龍 デッド・リュウセイ"), leaveWatchers(C("永遠の悪魔龍 デッド・リュウセイ")), 3000)[0][0].k === "draw" && anyDesGC(C("聖煌ノ天帝 絶兆"), leaveWatchers(C("聖煌ノ天帝 絶兆")), null).length === 1 && anyDesGC(C("メガ・デューバー・ドラゴン"), leaveWatchers(C("メガ・デューバー・ドラゴン")), 5000)[0][0].f.pmax === 4999 && !anyDesGC(C("禁断C ステーロ"), leaveWatchers(C("禁断C ステーロ")), 1).length, "相手のクリーチャーの破壊も");
ok(magnumHits([{ c: C("キャタピラ親方"), mine: true }], [{ id: 1, k: "cre" }]).length === 1 && !magnumHits([{ c: C("マグナム・チュリス"), mine: false }], [{ id: 1, k: "cre" }]).length, "自分がコストを支払わずに出した分");
ok(bwinWatchers(C("トテントンタン"))[0].steps[1].alt === "mana", "トテントンタン：手札かマナ");
{ const a = st("トゥリナーツァッチ ＜エンパペ.Star＞", "attack"); ok(a[0].c.zone === "hand" && a[0].c.op === "以下" && a[1].ig === a[0].g && a[3].ig === a[2].g, "トゥリナーツァッチ"); }
ok(/OCH/.test(s1Watchers(C("求答士の参謀 マルヴァーツ"))[0].steps[0].text), "マルヴァーツ：相手が選ぶ");
// ---- C2-06 ----
ok(bwinWatchers(C("爆連撃 マッケンナ"))[0].steps[1].fighter === "moved" && selThatGC(bwinWatchers(C("爆連撃 マッケンナ"))[0].steps, 7)[0].id === 7, "マッケンナ：勝ったクリーチャーがバトル");
ok(s1Watchers(C("龍波動空母 エビデゴラス")).find((d) => d.ev === "draw").nth === 5, "エビデゴラス：5枚目");
ok(s1Watchers(C("紅き血の テスタ・ロッサ"))[0].ev === "grave" && !leaveWatchers(C("紅き血の テスタ・ロッサ")).length && s1Watchers(C("偽りの星夜 ブーケトス"))[0].ev === "shleave", "墓地に置かれた時");
ok(["無敵王剣 ギガハート", "銀河大剣 ガイハート", "熱血剣 レジェンドホーン"].every((n) => allyAtkWatchers(C(n))[0].steps[1].k === "afteratk"), "攻撃の後に龍解");
{ const f = s1Watchers(C("光器左神サマソニア"))[0].f; ok(!matchFilter(f, C("神人類 ヨミ")) && matchFilter(f, C("極大左神 マックス")) && matchFilter(f, C("光器左神サマソニア")), "ゴッド・ノヴァ OMG"); }
ok(allyAtkWatchers(C("ルルーク・紫玄・ルピア"))[0].steps[0].f.dyn.srcPower, "ルルーク：攻撃クリーチャーより小さい");
// ---- C2-07 ----
ok(["雷鳴の守護者ミスト・リエス", "聖霊王ナルカミ", "聖霊王イカズチ", "ファニー・クロウラー", "リアクティブ・クロウラー", "ルナ・リボルバーホイール", "ロンリーのホッチキス", "独神兵ローンスピナー", "怒髪の豪腕"].every((n) => st(n, "oppenter").length && st(n, "oppenter").length <= 2 && enterWatchers(C(n)).length === 1), "クリーチャーが出た時：相手のクリーチャーでも");
ok(oppEnterC4(C("不知火の超人"))[0].turn === "me" && oppEnterC4(C("霊樹海嶺ガウルザガンタ"))[0].evoO, "不知火・ガウルザガンタ：相手のクリーチャーでも");
ok(st("死皇帝ベルセバ", "oppenter").length === 1, "ベルセバ：1回だけ");
{ const o = st("ガラティア・ドラグーン", "block")[0].options[1].steps[0]; ok(o.k === "oact" && o.f.oppAtkr && o.power === -2000, "ガラティア：ブロックされたクリーチャー"); }
ok(st("時空の嵐ストームXX", "start").find((x) => x.k === "pick").exact, "ストームXX：ちょうど5枚");
ok(s1Watchers(C("時空の脅威スヴァ"))[0].steps[0].c.gc.k === "linkN", "スヴァ：リンク");
// ---- C2-08 ----
{ const ev = s1Watchers(C("海王龍聖ラスト・アヴァタール")).map((d) => d.ev).sort().join(); ok(ev === "oshput,shput", "ラスト・アヴァタール：両方のシールド " + ev); }
ok(st("轟撃兵フレンディオス", "oppenter").length === 1 && enterWatchers(C("轟撃兵フレンディオス")).length === 1 && oppEnterC4(C("鎧亜の剣邪ミストジアス"))[0].multi, "他のクリーチャーが出た時：相手も");
ok(!s5Watchers(C("鬼面超人エル・アンドレ"))[0].steps[0].f.word, "エル・アンドレ：自分のクリーチャー");
ok(st("火之鳥ペリュトン", "destroy")[0].wasU, "ペリュトン：下にあったカード");
ok(batRoleNgGC(C("パナオン"), "atk") && !batRoleNgGC(C("パナオン"), "blk") && batRoleNgGC(C("バイバイ・アメーバ"), "blk") && !batRoleNgGC(C("バイバイ・アメーバ"), "atkd"), "ブロックする時・攻撃された時のバトルの後");
{ const f = leaveWatchers(C("魔光大帝ネロ・グリフィス"))[0].steps[0].f; ok(f.anyF && !matchFilter(f, C("歓喜の歌")) && !f.loose, "ネロ・グリフィス"); }
// ---- C2-09 ----
{ const s = s1Watchers(C("ベイB クッジャ"))[0].steps; ok(s[0].c.am.all[1].gc.n === 3 && s[2].n === 2, "クッジャ：3マナ"); ok(condGC({ k: "manaUp", n: 2 }, S({ mana: ["アクア・ガード", "アクア・ガード"] })) && !condGC({ k: "manaUp", n: 3 }, S({ mana: ["アクア・ガード", "アクア・ガード"] })), "アンタップしているマナ"); }
ok(st("キング・アクエリアス", "tt")[0].kws[0] === "ブロックされない", "キング・アクエリアス");
ok(!s1Watchers(C("ナーガの海黒環")).some((d) => d.ev === "gleave") && s1Watchers(C("黒神龍ヘル・オベル")).some((d) => d.ev === "gleave"), "ナーガの海黒環：1回だけ");
void s1Hits;
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
