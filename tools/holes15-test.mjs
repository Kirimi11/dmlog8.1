// 続き15：数に出ない穴（s1Watchers・s5Watchers の manual／opp）を手順にしたカードの読み取り
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const S1 = await import(new URL("../src/fx/s1.js", import.meta.url).href);
const S5 = await import(new URL("../src/fx/s5.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, t: x.t || "クリーチャー", e: (texts[n] || [""])[0] }; };
const bad = (ws) => JSON.stringify(ws).match(/"k":"(manual|opp)"/);
const W = (n) => [...S1.s1Watchers(card(n)), ...S5.s5Watchers(card(n))];
const names = ["D2J ジェルヴィス", "闘龍騎アポロヌス・ドラグーン", "「月極の番兵」", "進秘の使徒ラティウス", "Dの寺院 タブラサ・チャンタラム", "偽りの名 ゾルゲ", "珠を放つ者 シャケックラ", "鎧亜の邪聖ギル・ダグラス", "闘魂混成 エンペラー・アクターシャ", "超魔界楼 ヘル・オア・ヘル", "黒神龍オドル・ニードル", "フェイント・クロウラー", "鎧亜の剣邪ミストジアス", "聖霊王ガガ・ラスト・ミステリカ", "海王龍聖ラスト・アヴァタール", "巡霊者スーパー・ウイニング・スター", "犯罪紳士 カンゼンクライム", "聖帝エルサル・バルティス", "ガロウズ・極楽・カイザー", "友情の誓い", "予言者ギャラシβ", "戦空の伝道士バルスβ", "封魔サルバドル", "奇術ロボ・ジェントルマン", "霊騎ゼブルス・シャーマン", "フレア・フュージョン・ドラグーン", "とんがり頭のブレモ", "バンカラ大親分 メンチ斬ルゾウ", "神羅パンゲア・ムーン", "大地竜機シロガシラ・ジュカイ", "超熱血 レッド・ブルマッスル", "龍魂合体 オール・オーバー・ザ・ワールド", "煉獄大帝 キング・ロマノフ", "破壊兵タクヤ", "「祝誓」の頂 ウェディング・グレイス", "アカシック・ゼノン Mk.7／「攻めるか守るか…悩ましいわね」", "邪幽 ジャジーガイスト", "海神ブルー・ポセイドン", "ルナ・フォートレス", "ワルスラ・プリンスS"];
for (const n of names) ok(W(n).length && !bad(W(n)), `${n}：手で処理が残らない`);
ok(!W("レッツ・ハンティング・カイザー").length && E.effectsOf(card("霊騎パドマ・ロマサ"), "oppend").steps[0].c.brokenMe === 2, "レッツ・ハンティング（バトルのパワーで読む）・パドマ・ロマサ（各ターンの終わり）");
const sal = S5.s5Watchers(card("封魔サルバドル"))[0];
ok(sal.zone === "hand" && sal.steps[0].k === "self" && sal.steps[0].to === "grave" && sal.steps[1].k === "selThat" && sal.steps[2].target === "last", "バイオ・K：手札で働き、捨てたら攻撃しているクリーチャーに与える");
const jv = S1.s1Watchers(card("D2J ジェルヴィス"))[0];
ok(jv.steps[0].k === "if" && jv.steps[1].to === "frz" && jv.steps[1].f.oppThatName, "ジェルヴィス：D2フィールドがあれば、タップした相手のクリーチャーをアンタップさせない");
const rt = S1.s1Watchers(card("進秘の使徒ラティウス"))[0];
ok(rt.steps[0].to === "view" && rt.steps[1].options[0].steps[0].swapShTop, "ラティウス：見たシールドと山札の上を入れかえる");
ok(E.effectsOf(card("下町のナポレたん"), "creature").steps[0].op === "uaT", "下町のナポレたん：盤面の印 ua");
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/x\.swapShTop/.test(src) && /x\.leaveDeck != null/.test(src) && /oppSnap\.ua/.test(src), "SoloPlay：swapShTop・leaveDeck・ua");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
