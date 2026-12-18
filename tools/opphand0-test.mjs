// 担当 opphand0：相手の手札・マナ・墓地・山札・バトルゾーンの数の条件のテスト（node tools/opphand0-test.mjs）
// ①読み取り：「相手の手札が1枚もなければ」「相手の手札がN枚以上」は手札（zone "hand"）の条件で、シールドの条件にならない
//   「相手の墓地にクリーチャーが20体以上」「相手の山札が13枚以下」「相手の手札がなければ」も手順の条件（if）になる
// ②数え方：対戦で届く相手の盤面（手札・山札は数、バトルゾーンは nc を数えない）。一人回し（相手の盤面なし）は null
import fs from "fs";
import { parseIf, parseBody, effectsOf } from "../src/effects.js";
import { condOppH0, oppZoneN, oppZoneList, cmpN, ohDiscardN, ohNoteSent, ohPending, oppHandN, ohReset } from "../src/fx/opphand0.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = structuredClone(db.find((x) => x.n === n)); const t = tx[n]; [c, ...(c.b || [])].forEach((f, i) => t[i] && (f.e = t[i])); return c; };

// ① 読み取り
eq("相手の手札が0枚以下", parseIf("相手の手札が0枚以下"), { who: "opp", zone: "hand", n: 0, op: "以下" });
eq("相手の手札が1枚も（なければ）", parseIf("相手の手札が1枚も"), { who: "opp", zone: "hand", n: 1, op: "以上" });
eq("相手の手札が2枚以下", parseIf("相手の手札が2枚以下"), { who: "opp", zone: "hand", n: 2, op: "以下" });
eq("相手の手札が（なければ）", parseIf("相手の手札が"), { who: "opp", zone: "hand", n: 1, op: "以上" });
eq("相手のシールドはシールドのまま", parseIf("相手のシールドが2つ以下"), { zone: "shield", who: "opp", n: 2, op: "以下" });
eq("相手の墓地にクリーチャーが20体以上", parseIf("相手の墓地にクリーチャーが20体以上"), { oppZ: "grave", w: "クリーチャー", n: 20, op: "以上" });
eq("相手の山札が13枚以下", parseIf("相手の山札が13枚以下"), { oppZ: "deck", n: 13, op: "以下" });
eq("相手のマナゾーンのカードが5枚以上", parseIf("相手のマナゾーンのカードが5枚以上"), { oppZ: "mana", n: 5, op: "以上" });
eq("相手のバトルゾーンにクリーチャーが3体以上", condOppH0("相手のバトルゾーンにクリーチャーが3体以上"), { oppZ: "battle", tapf: null, n: 3, op: "以上" });
eq("自分の手札は読まない", condOppH0("自分の手札が"), null);
eq("相手の墓地にカードが3枚以上（前から）", parseIf("相手の墓地にカードが3枚以上"), { oppZ: "grave", n: 3, op: "以上" });
eq("相手の手札が自分より多い（前から）", parseIf("相手の手札が自分より多い"), { cmpZ: "hand", mine: false, op: "more" });

const ifOf = (steps) => steps.filter((x) => x.k === "if").map((x) => x.c);
eq("《テレス＝テレジア》破壊された時", ifOf(effectsOf(card("テレス＝テレジア"), "destroy").steps), [{ who: "opp", zone: "hand", n: 1, op: "以上", neg: true }]);
eq("《最終神聖牙 PIG パンク》攻撃する時", ifOf(effectsOf(card("最終神聖牙 PIG パンク"), "attack").steps), [{ who: "opp", zone: "hand", n: 1, op: "以上", neg: true }]);
eq("《地獄葬槍 ブリティッシュ》覚醒", ifOf(effectsOf(card("地獄葬槍 ブリティッシュ"), "end").steps), [{ who: "opp", zone: "hand", n: 1, op: "以上", neg: true }]);
eq("「相手の手札がなければ」", ifOf(parseBody("相手の手札がなければ、カードを1枚引く。")), [{ who: "opp", zone: "hand", n: 1, op: "以上", neg: true }]);
eq("《暗黒の騎士ザガーン》", ifOf(parseBody("その後、相手の墓地にクリーチャーが20体以上あれば、自分はゲームに勝つ。")), [{ oppZ: "grave", w: "クリーチャー", n: 20, op: "以上", neg: false }]);
eq("相手の手札が3枚以上あれば", ifOf(parseBody("相手の手札が3枚以上あれば、相手はその中から1枚選んで捨てる。")), [{ who: "opp", zone: "hand", n: 3, op: "以上", neg: false }]);

// ② 数え方（シールド5つ・手札0枚の相手：手札の条件は手札で見る）
const os = { hand: 0, deck: 12, shield: [null, null, null, null, null], mana: [{ n: "a" }, { n: "b" }], grave: ["x", "y", "z"], battle: [{ n: "c" }, { n: "f", nc: 1 }, { n: "d", tap: true }] };
eq("相手の手札の数", oppZoneN(os, "hand"), 0);
eq("相手のシールドの数", oppZoneN(os, "shield"), 5);
eq("相手の山札の数", oppZoneN(os, "deck"), 12);
eq("相手のマナ・墓地の数", [oppZoneN(os, "mana"), oppZoneN(os, "grave")], [2, 3]);
eq("相手のクリーチャーの数（nc は数えない）", oppZoneN(os, "battle"), 2);
eq("手札は数で届く", oppZoneList(os, "hand"), { n: 0 });
eq("一人回し（相手の盤面なし）", oppZoneN(null, "hand"), null);
// 「相手の手札が1枚もなければ」＝ neg(手札>=1)：手札0・シールド5 → 満たす。手札3・シールド0 → 満たさない
const handCond = (o) => !cmpN(oppZoneN(o, "hand"), "以上", 1);
eq("手札0・シールド5 → 満たす", handCond(os), true);
eq("手札3・シールド0 → 満たさない", handCond({ ...os, hand: 3, shield: [] }), false);
eq("「相手の手札が2枚以下」手札2", cmpN(oppZoneN({ hand: 2 }, "hand"), "以下", 2), true);
eq("「相手の山札が13枚以下」山札14", cmpN(oppZoneN({ deck: 14 }, "deck"), "以下", 13), false);

// ③ SoloPlay の条件の判定が、相手の手札をシールドで見ていない（手札の条件の分岐が oppZoneN(os, "hand") を使う）
{
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  const i = src.indexOf('if (c.who && c.zone === "hand") {');
  const j = src.indexOf("if (c.who) {");
  eq("手札の条件はシールドの条件より先に見る", i > 0 && j > i, true);
  eq("手札の条件は相手の手札の数で見る", /oppZoneN\(os, "hand"\)/.test(src.slice(i, i + 400)), true);
}

// ④ 捨てさせた直後（相手の盤面が届く前）：送った時に「捨てた後の枚数」を覚えて数える（どのカードでも。CPU の画面でも同じ）
{
  const one = (t) => parseBody(t).find((x) => x.k === "oact");
  eq("捨てる枚数：相手は自身の手札を2枚選び、捨てる", ohDiscardN(one("相手は自身の手札を2枚選び、捨てる。"), null, 5), 2);
  eq("捨てる枚数：見ないで2枚", ohDiscardN(one("相手の手札を2枚見ないで選び、捨てさせる。"), null, 5), 2);
  eq("捨てる枚数：すべて", ohDiscardN(one("相手は自身の手札をすべて捨てる。"), null, 4), 4);
  eq("捨てる枚数：見て選んだ（idx）", ohDiscardN(one("相手の手札を見て1枚選び、捨てさせる。"), [3], 5), 1);
  eq("捨てる枚数：相手は手札を2枚捨てる（h3）", ohDiscardN(one("相手は手札を2枚捨てる。"), null, 5), 2);
  eq("してもよい・条件つきは数えない", [ohDiscardN({ k: "oact", zone: "hand", n: 1, may: true, to: "grave", f: {} }, null, 5), ohDiscardN({ k: "oact", zone: "hand", n: 1, to: "grave", f: { type: "呪文" } }, null, 5)], [null, null]);
  eq("手札以外（シールド）は数えない", ohDiscardN(one("相手は自身のシールドを1つ選び、墓地に置く。"), null, 5), null);
  ohReset();
  const snap = { hand: 2, turn: 3, shield: [1, 2, 3, 4, 5] };
  ohNoteSent(snap, one("相手の手札を2枚見ないで選び、捨てさせる。"), null);
  eq("送った直後：相手の手札は0枚として数える", [oppHandN(snap), oppZoneN(snap, "hand"), ohPending(snap)], [0, 0, true]);
  eq("送った直後：「相手の手札が1枚もなければ」を満たす", !cmpN(oppZoneN(snap, "hand"), "以上", 1), true);
  const stale = { ...snap, hand: 2 }; // まだ捨てる前の盤面がもう一度届いた
  eq("捨てる前の盤面がまた届いても、捨てた後の枚数", oppHandN(stale), 0);
  const got = { ...snap, hand: 0 }; // 届いた
  eq("届いたら届いた数", [oppHandN(got), ohPending(got)], [0, false]);
  eq("届いたあとは元の数（相手が引いた）", oppHandN({ ...snap, hand: 1 }), 1);
  ohNoteSent({ hand: 3, turn: 3 }, one("相手は自身の手札を1枚選んで捨てる。"), null);
  eq("ターンが進んだら消す", oppHandN({ hand: 3, turn: 4 }), 3);
  ohNoteSent({ hand: 1, turn: 3 }, one("相手は自身の手札を2枚選び、捨てる。"), null);
  eq("手札より多く捨てさせても0枚", oppHandN({ hand: 1, turn: 3 }), 0);
  ohReset();
  eq("一人回し（盤面なし）では覚えない", (ohNoteSent(null, one("相手は自身の手札を2枚選び、捨てる。"), null), ohPending(null)), false);
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  eq("相手への効果を送る時に覚える（vsOact）", /ohNoteSent\(oppSnapRef\.current, x, idx\)/.test(src), true);
  eq("ボジャガイストは二重に引かない", /ohPending\(os\) \? 0 : c\.ohandSent/.test(src), true);
}

console.log(ng ? `NG ${ng}件` : "ALL OK");
process.exit(ng ? 1 : 0);
