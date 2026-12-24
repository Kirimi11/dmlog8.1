// 担当 reveal：山札など非公開のゾーンから条件つきで手札に加える時は相手に見せる（node tools/reveal-test.mjs）
import fs from "fs";
import { parseFace } from "../src/effects.js";
import { revealToHand, hasCond, textShows, cardTextOf, manualShows } from "../src/fx/reveal.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const kindOf = (n) => (/呪文/.test((db.find((c) => c.n === n) || {}).t || "") ? "spell" : "creature");
// カードの効果の中の「手札に加える」手順（山札・見ているカード・シールドから）
const handSteps = (n) => {
  const e = tx[n][0];
  const out = [];
  const seen = new WeakSet();
  const walk = (o) => { if (!o || typeof o !== "object" || seen.has(o)) return; seen.add(o); if (Array.isArray(o)) return o.forEach(walk); if (o.to === "hand" && (o.k === "pick" || o.k === "all")) out.push(o); Object.values(o).forEach(walk); };
  walk(parseFace(e, kindOf(n)));
  return out;
};
const shows = (n, opt = {}) => handSteps(n).some((x) => revealToHand(x, { text: cardTextOf({ e: tx[n][0] }), ...opt }));

// 1. 依頼のカード
eq("ジョジョジョ・ジョーカーズ：ジョーカーズを見せて手札へ", shows("ジョジョジョ・ジョーカーズ"), true);
eq("トレジャー・マップ：自然のクリーチャーを見せて手札へ", shows("トレジャー・マップ"), true);
eq("クリスタル・メモリー：条件なしは見せない", shows("クリスタル・メモリー"), false);
eq("ボルシャック・ルピア（山札から名前に《ボルシャック》）：見せる", shows("ボルシャック・ルピア"), true);
eq("封魔デミゴルン（条件なしでも「相手に見せてから」と書いてある）：見せる", shows("封魔デミゴルン"), true);

// 2. 見ているカードが公開ゾーン（墓地・マナ）から来たときは見せない（もう見えている）
const jx = handSteps("ジョジョジョ・ジョーカーズ")[0];
eq("見ているカードが墓地から：見せない", revealToHand(jx, { lookFrom: "grave" }), false);
eq("見ているカードが山札から：見せる", revealToHand(jx, { lookFrom: "deck" }), true);
eq("表向きのシールドから：見せない", revealToHand({ k: "pick", from: "shield", to: "hand", f: { type: "呪文" } }, { faceUp: true }), false);
eq("墓地から手札へ（公開ゾーン）：見せない", revealToHand({ k: "pick", from: "grave", to: "hand", f: { type: "クリーチャー" } }), false);
eq("マナへ置く（手札ではない）：見せない", revealToHand({ k: "pick", from: "deck", to: "mana", f: { civ: ["自然"] } }), false);
eq("シールドを1つ手札へ（条件なし）：見せない", revealToHand({ k: "pick", from: "shield", to: "hand", f: {} }), false);
eq("選び方の印だけ（loose）は条件ではない", hasCond({ loose: true }), false);
eq("コスト・文明・種族は条件", [hasCond({ max: 3 }), hasCond({ civ: ["火"] }), hasCond({ word: "ドラゴン" })], [true, true, true]);
eq("G・ストライク（手札に加える時、表向きにし）は「見せる」の文ではない", textShows("G・ストライク（このクリーチャーを自分のシールドゾーンから手札に加える時、表向きにし、相手のクリーチャーを1体選んでもよい。）"), false);
eq("「相手に見せてから手札に加える」は見せる文", textShows("その中からカードを1枚選び、相手に見せてから手札に加えてもよい。"), true);

// 3. 全カード：見せるカードの数（だいたい）と、条件なしのサーチは入らない
const all = Object.keys(tx).filter((n) => { try { return shows(n); } catch { return false; } });
eq("見せるカードが十分ある（270枚以上）", all.length >= 270, true);
for (const n of ["クリスタル・メモリー", "ウマキン☆プロジェクト", "オリジナル・ブレイン"]) eq(`${n}：見せない`, all.includes(n), false);

// 4. 手で処理の文：条件つき・「見せて」なら「相手に見せて手札へ」を出す
eq("手で処理：ドラゴンまたはファイアー・バードを公開して手札へ", manualShows("その中からドラゴンまたはファイアー・バード1枚を公開してから手札に加える。"), true);
eq("手で処理：火のクリーチャーを1体選び手札へ（条件つき）", manualShows("その中から火のクリーチャーを1体選び、手札に加える。"), true);
eq("手で処理：カードを1枚（条件なし）は出さない", manualShows("その中からカードを1枚選び、手札に加える。"), false);
eq("手で処理：G・ストライクは出さない", manualShows("G・ストライク（このカードを自分のシールドゾーンから手札に加える時、表向きにし、相手のクリーチャーを1体選んでもよい）"), false);

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
