// 使える条件の判定（担当 a20：ニンジャ・ストライク・侵略・G・ゼロ・エグザイルの名前の制限）のテスト：node tools/rules-a20-test.mjs
import fs from "node:fs";
const { parseIf } = await import(new URL("../src/effects.js", import.meta.url).href);
const { ninjaWhy, atkWhy, exileBanOf, exileBlocked, gzVariants, gzEval } = await import(new URL("../src/fx/a20.js", import.meta.url).href);
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const T = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const arr = Array.isArray(db) ? db : db.cards || Object.values(db);
const card = (n) => {
  const c = arr.find((x) => x.n === n);
  if (!c) throw new Error("no card " + n);
  const t = T[n] || [];
  return { ...c, e: t[0] || c.e, ...(c.b && t[1] ? { b: [{ ...c.b[0], e: t[1] }] } : {}) };
};
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

// ---- ニンジャ・ストライク（公式Q&A：マナが足りないと召喚できない・1回の攻撃に1回まで） ----
const ns4 = { k: "ninja", n: 4 };
ok(/マナが0枚/.test(ninjaWhy(ns4, { mana: 0, manaCivs: new Set() })), "マナ0枚ではニンジャ・ストライク4を使えない");
ok(/マナが3枚/.test(ninjaWhy(ns4, { mana: 3, manaCivs: new Set() })), "マナ3枚ではニンジャ・ストライク4を使えない（Q&A：解決時にマナ3枚なら召喚できない）");
ok(ninjaWhy(ns4, { mana: 4, manaCivs: new Set() }) === "", "マナ4枚ならニンジャ・ストライク4を使える");
ok(/もうニンジャ・ストライク/.test(ninjaWhy(ns4, { mana: 9, manaCivs: new Set(), used: "ninja" })), "同じ攻撃中に2回目のニンジャ・ストライクは使えない（Q&A マキビシマントラ）");
ok(ninjaWhy(ns4, { mana: 9, manaCivs: new Set(), used: "swap" }) === "", "ニンジャ・チェンジのあとはニンジャ・ストライクを使える（Q&A クノイチマントラ）");
const ura = { k: "ninja", n: 5, civs: ["光", "水"], anyCiv: false };
ok(/水/.test(ninjaWhy(ura, { mana: 6, manaCivs: new Set(["光"]) })), "ウラ・ニンジャ・ストライク：光と水が必要で水がない");
ok(ninjaWhy(ura, { mana: 6, manaCivs: new Set(["光", "水"]) }) === "", "ウラ・ニンジャ・ストライク：光と水があれば使える");
ok(/メカかシノビ/.test(ninjaWhy({ k: "nchange", n: 3 }, { mana: 9, swapN: 0 })), "ニンジャ・チェンジ：入れ替えるシノビがいない");
ok(/もう/.test(ninjaWhy({ k: "ninjaK", n: 3 }, { mana: 9, swapN: 1, used: "swap" })), "ニンジャ・K：先にニンジャ・チェンジを使っていたら使えない（Q&A）");
// ---- 侵略・革命チェンジ ----
ok(/「火のコマンド」ではない/.test(atkWhy({ k: "invade", cond: "火のコマンド", f: { civ: ["火"] } }, false, "X")), "侵略：攻撃中のクリーチャーが条件に合わない理由");
ok(atkWhy({ k: "invade", cond: "?", f: { loose: true } }, false) === "", "侵略：読めない条件は手で確認（止めない）");
// ---- エグザイル ----
ok(JSON.stringify(exileBanOf(card("神聖牙 US パンク"))) === JSON.stringify({ name: "神", exile: true }), "神聖牙 US パンク：名前に《神》とあるエグザイル・クリーチャーは出せない");
const mk = (battle, hand) => {
  const cards = {};
  [...battle, ...hand].forEach(([id, n]) => (cards[id] = { n, c: card(n), up: true }));
  return { z: { battle: battle.map((x) => x[0]), hand: hand.map((x) => x[0]) }, cards };
};
let s = mk([[1, "神聖牙 US パンク"]], [[2, "神豚 ブータンPUNK／ブータン両成敗"], [3, "友情の カツドン"]]);
ok(/神/.test(exileBlocked(s, 2)), "《神聖牙 US パンク》がいると《神豚 ブータンPUNK》は出せない");
ok(exileBlocked(s, 3) === "", "《神》とない《友情の カツドン》は出せる");
s = mk([[1, "友情の カツドン"]], [[2, "友情の カツドン"]]);
ok(/友情のカツドン/.test(exileBlocked(s, 2)), "2体目の《友情の カツドン》は出せない");
s = mk([[1, "神聖牙 US パンク"]], [[2, "神豚 ブータンPUNK／ブータン両成敗"], [4, "チーム・エグザイル 〜カツドンと仲間たち〜"]]);
ok(exileBlocked(s, 2) === "", "手札に《チーム・エグザイル》があれば、出せない能力を無視する");
s = mk([[1, "神聖牙 US パンク"]], [[2, "神豚 ブータンPUNK／ブータン両成敗"]]);
s.cards[1].seal = [9];
ok(exileBlocked(s, 2) === "", "封印されたクリーチャーの能力は働かない");
// ---- G・ゼロ：本体の condEval の分け方をまねて parseIf で読めるか ----
const evalLike = (text) => {
  const m = String(text || "").normalize("NFKC").trim().replace(/[、。]$/, "").match(/^(.*?)(であれば|があれば|あれば|なければ|ならば|なら|いれば|れば)?$/);
  if (!m || !m[1]) return null;
  let c = parseIf(m[1] + (m[2] === "があれば" ? "が" : ""));
  if (!c && m[2]) c = parseIf(m[1]);
  return c ? true : null; // 読めたら true（中身の判定は本体）
};
for (const t of ["このターン、自分が呪文を2枚以上唱えていれば", "このターン中に自分の呪文を5枚以上唱えていれば", "このターンに自分が呪文を唱えていれば", "バトルゾーンに自分のフェニックス1体以上", "バトルゾーンに自分のリキッド・ピープル4体以上"])
  ok(gzEval(evalLike, t) === true, `G・ゼロの条件を読める：${t}`);
const both = (t) => gzVariants(t).some((v) => v.both && evalLike(v.t));
for (const t of ["バトルゾーンにアーマード・ドラゴンが2体以上あれば", "バトルゾーンに《ブラザー・リザード》が1体でもあれば", "クリーチャーが7体以上あれば", "9枚以上手札を持つプレイヤーがいれば", "手札が9枚以上あるプレイヤーがいれば", "ゼニスがあれば"])
  ok(both(t), `相手のぶんも数える条件は、自分のぶんで確かめる：${t}`);
// 相手も数える条件で自分のぶんが足りないときは「手で確認」（null）。隠さない
ok(gzEval((t) => (/^自分の/.test(t) ? false : null), "クリーチャーが7体以上あれば") === null, "自分のぶんが足りないときは手で確認");
ok(gzEval((t) => (/^自分の/.test(t) ? true : null), "クリーチャーが7体以上あれば") === true, "自分のぶんで足りれば満たす");
ok(!gzVariants("相手の墓地にクリーチャーが6体以上あれば").some((v) => v.both), "相手の墓地の条件は自分のぶんに直さない");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
