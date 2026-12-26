// 担当 breakcast：「各ブレイクの前に」呪文を唱える（芸魔王将 カクメイジンなど）の読み取りと、ブレイクするシールドを決めてからの処理のテスト
import { brkRemain, brkSolo } from "../src/fx/breakcast.js";
import { s4PreBreak } from "../src/fx/s4.js";
import { parseBody } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
import { readFileSync } from "node:fs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const body = (n) => { const pb = s4PreBreak(findCard(n)); return pb ? parseBody(/。$/.test(pb) ? pb : pb + "。") : null; };

// カクメイジン：手札か墓地から呪文を唱え、唱えた後は山札の下（前は「山札の下」が抜けて墓地に置いていた）
{ const b = body("芸魔王将 カクメイジン");
  ok(b && b[0].k === "pick" && b[0].to === "cast" && b[0].from === "hand" && b[0].from2 === "grave" && b[0].may && b[0].f.dynMax === "mana", "カクメイジン：マナの枚数以下の呪文を手札・墓地から唱えてもよい");
  ok(b && b[1] && b[1].k === "spellto" && b[1].to === "deck" && b[1].bottom, "カクメイジン：唱えた後、山札の下"); }
// チャトランプ：条件つき（前は読めていなかった）
{ const b = body("芸魔虎車 チャトランプ");
  ok(b && b[0].k === "if" && /サイキック・クリーチャーまたはデュエルメイト・クリーチャー/.test(b[0].c.w) && !/^、/.test(b[0].c.w), "チャトランプ：条件（自分のサイキック・デュエルメイトがあれば）");
  ok(b && b[1].k === "pick" && b[1].to === "cast" && b[1].f.max === 3 && b[2].k === "spellto", "チャトランプ：コスト3以下の呪文を唱え、山札の下"); }
// ボルシャック・ライダー・MAX・ザ・ジョニーは変わらない
ok(body("覇炎竜 ボルシャック・ライダー")[0].k === "look", "ボルシャック・ライダー：メクレイド");
ok(body("MAX・ザ・ジョニー")[0].k === "top", "MAX・ザ・ジョニー：シールド化");
ok(s4PreBreak(findCard("ボルシャック・カクメイジン")) == null, "ボルシャック・カクメイジン（各ブレイクの前にの能力はない）");

// 対戦：決めたシールドのうち残っているものだけブレイク。すべてなくなったら攻撃は中止（公式Q&A 43864）
ok(JSON.stringify(brkRemain(["a", "b"], ["x", "a", "b"])) === JSON.stringify({ ids: ["a", "b"], cancel: false }), "決めた2つをブレイク");
ok(JSON.stringify(brkRemain(["a", "b"], ["x", "b"])) === JSON.stringify({ ids: ["b"], cancel: false }), "1つがなくなったら残りの1つだけ（増えたシールドはブレイクしない）");
ok(brkRemain(["a"], ["x"]).cancel && brkRemain(["a"], []).cancel, "すべてなくなったら中止（ダイレクトアタックにしない）");
ok(!brkRemain([], []).cancel, "決めたシールドがなければ中止にしない");
// 一人回し：数はブレイクの前に決まる（増えても足さない：公式Q&A 47357・43803）。0枚になったら中止
ok(brkSolo(2, 5).n === 2 && !brkSolo(2, 5).cancel, "数は決めたまま");
ok(brkSolo(1, 0).cancel, "相手のシールドが0枚になったら中止");
ok(brkSolo(null, 0).n == null && !brkSolo(null, 0).cancel, "決めていなければそのまま");

// SoloPlay の流れ（文字列で確認）
const src = readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/t: "brkq", n: ids.length(?: \+ \(a\.saved \|\| 0\))?, idx/.test(src) && /m\.t === "brkq"/.test(src) && /t: "brkgo"/.test(src) && /m\.t === "brkgo"/.test(src), "対戦：brkq（シールドを決めた）→ brkgo（ブレイクの前の能力が終わった）");
ok(/pre: 1/.test(src) && /breakerExtras\(s0, s0\.atk, opS, true\)/.test(src), "攻撃にブレイクの前の能力があるかを送る");
ok(/const vsDefer = vs && s0\.atk\.target === "player"/.test(src), "対戦ではブロックの後まで待つ");
ok(/live\.current\.atk \|\| brkPreRef\.current/.test(src), "ブレイクの前の能力で相手に送った効果も待つ");

console.log(ng ? `${ng} NG` : "breakcast ALL OK");
process.exit(ng ? 1 : 0);
