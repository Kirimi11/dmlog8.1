// 担当 leftover-b：刃鬼のむだな「次へ」・鬼丸「V」の自動中止・相手の手札の数の常在効果・能力を無視された零龍のテスト（node tools/leftover-b-test.mjs）
import fs from "fs";
import { effectsOf, matchFilter, parseIf } from "../src/effects.js";
import { oniExpand, oniHuntLeft, oniHuntRun, oniLoopCap, gachiWinBenefit } from "../src/fx/onikiri.js";
import { zeronStay, abilIgn, noStayLine, noStayOn, desKey } from "../src/fx/zeron.js";
import { ohNoteSent, oppHandN, oppZoneN, ohReset } from "../src/fx/opphand0.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0], ...(c.b ? { b: c.b.map((f, i) => ({ ...f, e: tx[n][i + 1] })) } : {}) }; };

// 1. 刃鬼：出せるハンターがなければ、残りの回数をまとめて飛ばす
const B = card("「必勝」の頂 カイザー「刃鬼」");
const bs = effectsOf(B, "creature").steps;
const h3 = oniExpand(bs[1], 3, { vs: true }).steps;
eq("刃鬼：3回勝ち → ハンターを出す手順3つ（印つき）", h3.map((y) => !!y.oniHunt), [true, true, true]);
const mk = (zs) => { const s = { z: { grave: [], mana: [], hand: [], battle: [] }, cards: {} }; let n = 0; for (const [z, c] of zs) { const id = `c${n++}`; s.z[z].push(id); s.cards[id] = { c }; } return s; };
const hunter = { t: "クリーチャー", r: ["ハンター", "ヒューマノイド"], k: "5" };
const alien = { t: "クリーチャー", r: ["エイリアン"], k: "5" };
eq("刃鬼：ハンターがない → 0", oniHuntLeft(h3[0], mk([["grave", alien], ["hand", { t: "呪文", r: [] }]]), matchFilter), 0);
eq("刃鬼：マナにハンター1体 → 1", oniHuntLeft(h3[0], mk([["mana", hunter], ["grave", alien]]), matchFilter), 1);
eq("刃鬼：手札のハンターも数える", oniHuntLeft(h3[0], mk([["hand", hunter], ["grave", hunter]]), matchFilter), 2);
eq("刃鬼：バトルゾーンのハンターは数えない", oniHuntLeft(h3[0], mk([["battle", hunter]]), matchFilter), 0);
eq("刃鬼：続く手順の数（2つ目から）", oniHuntRun([{ k: "x" }, ...h3, { k: "y" }], 2), 2);

// 2. 鬼丸「V」：勝った数が相手のクリーチャーとシールドの合計に届いたら中止
const V = card("勝利宣言 鬼丸「V」");
const vs = effectsOf(V, "atkend").steps;
eq("鬼丸V：対戦・クリーチャー1体（タマシードは数えない）とシールド2つ → 3", oniLoopCap(vs, 0, { vs: true, oppSnap: { battle: [{ n: "a" }, { n: "b", nc: true }], shield: ["x", "y"] } }), { cap: 3, what: "相手のクリーチャーとシールド" });
eq("鬼丸V：一人回し → 相手のシールドの数", oniLoopCap(vs, 0, { vs: false, oppSh: 4 }).cap, 4);
eq("鬼丸V：相手の盤面がまだない → 上限なし", oniLoopCap(vs, 0, { vs: true, oppSnap: null }), null);
const loopOf = (n, w) => effectsOf({ ...card(n), e: tx[n][0] }, w).steps;
const RS = loopOf("R.S.F.K.", "attack"), PTA = loopOf("アクア・PTA", "attack"), KR = loopOf("華麗の超人", "attack"), VIVA = loopOf("真実の名 ビバ・ラ・レヴォリューション", "creature"), SHO = loopOf("鬼無双 カイザー「勝」", "attack");
eq("R.S.F.K.：相手のシールドの数（対戦）", oniLoopCap(RS, 0, { vs: true, oppSnap: { battle: [], shield: [1, 2, 3] } }).cap, 3);
eq("R.S.F.K.：一人回しは相手のシールドの数", oniLoopCap(RS, 0, { vs: false, oppSh: 2 }).cap, 2);
eq("アクア・PTA：自分の山札の枚数", oniLoopCap(PTA, 0, { deckN: 7 }).cap, 7);
eq("華麗の超人：自分の山札の枚数", oniLoopCap(KR, 0, { deckN: 0 }).cap, 0);
eq("ビバ・ラ：相手のクリーチャーがいない → 0、いれば上限なし", [oniLoopCap(VIVA, 0, { vs: true, oppSnap: { battle: [], shield: [] } }).cap, oniLoopCap(VIVA, 0, { vs: true, oppSnap: { battle: [{ n: "a" }], shield: [] } }), oniLoopCap(VIVA, 0, { vs: false })], [0, null, null]);
eq("鬼無双 カイザー「勝」：勝つたびに得 → 上限なし", oniLoopCap(SHO, 0, { vs: true, oppSnap: { battle: [], shield: [] }, deckN: 0 }), null);
const bd = (e) => ({ z: { battle: ["x"] }, cards: { x: { up: true, c: { e } } } });
eq("「ガチンコ・ジャッジに勝った時」の能力があれば自動で中止しない", [gachiWinBenefit(bd("自分がガチンコ・ジャッジに勝った時、カードを1枚引く。")), gachiWinBenefit(bd("W・ブレイカー")), gachiWinBenefit({ z: { battle: ["x"] }, cards: { x: { up: true, seal: [1], c: { e: "自分がガチンコ・ジャッジに勝った時、カードを1枚引く。" } } } })], [true, false, false]);

// 3. 相手の手札の数の常在効果（龍装者 “OGU”ヴァル）：送った捨てる分が届く前は、捨てた後の枚数
ohReset();
const snap = { hand: 5, turn: 3 };
eq("OGU：条件は「相手の手札が4枚以上」", parseIf("相手の手札が4枚以上"), { who: "opp", zone: "hand", n: 4, op: "以上" });
eq("相手の手札：送る前は5枚", [oppHandN(snap), oppZoneN(snap, "hand")], [5, 5]);
ohNoteSent(snap, { k: "oact", who: "opp", zone: "hand", n: 2, to: "grave" }, null);
eq("相手の手札：2枚捨てさせた → 届く前は3枚（OGUの+4000は消える）", [oppHandN(snap), oppZoneN(snap, "hand") >= 4], [3, false]);
eq("相手の手札：届いた（3枚）→ 3枚", oppHandN({ hand: 3, turn: 3 }), 3);
eq("相手の手札：届いた後は届いた枚数", oppHandN({ hand: 6, turn: 3 }), 6);
ohReset();

// 4. 零龍：能力を無視されたら「パワーが0以下の間離れず」も無視（公式Q&A 41143）。零無があれば離れない（42654）
const Z = card("零龍");
eq("零龍：パワー0は離れない", !!zeronStay(Z, 0, false, false), true);
eq("零龍：能力を無視されたらパワー0でも離れる（41143）", zeronStay(Z, 0, false, true), "");
eq("零龍：能力を無視されても零無があれば離れない（42654）", !!zeronStay(Z, 0, true, true), true);
const tmp = [{ id: "z", text: "相手のクリーチャーを1体選び、このターン、そのクリーチャーの能力をすべて無視する" }, { id: "q", text: "このターン、パワーを-2000する" }];
eq("能力の無視の印（tmp の文）", [abilIgn(tmp, "z"), abilIgn(tmp, "q"), abilIgn(tmp, "x")], [true, false, false]);
eq("能力を失う効果も", abilIgn([{ id: "z", text: "そのクリーチャーはすべての能力を失う" }], "z"), true);
// 鬼槍の一撃の鬼タイム（公式Q&A 34211）
const O = card("鬼槍の一撃");
const os = effectsOf(O, "spell").steps;
eq("鬼槍の一撃：鬼タイムの文を読める", os.some((y) => y.k === "note" && y.memo && noStayLine(y.text)), true);
eq("鬼槍の一撃：ほかの文は当たらない", noStayLine("このターン、相手のクリーチャーは攻撃できない"), false);
const key = desKey(4, true, "me");
eq("鬼槍の一撃：同じターンだけ", [noStayOn({ noStay: key }, key), noStayOn({ noStay: key }, desKey(5, true, "me")), noStayOn({}, key)], [true, false, false]);

// 5. 相手のクリーチャーの能力を無視する効果を、相手への一時効果（能力をすべて無視する）として読む（前は手で処理）
const ign = (n, w, face) => { let c = card(n); if (face != null) c = { ...c.b[face], n }; return effectsOf(c, w).steps.filter((y) => y.k === "oact" && y.to === "tmp" && /能力をすべて無視/.test(y.note || "")).map((y) => [y.who, y.n, y.until, !!y.may]); };
eq("ドキンダムX GS：このターン、相手のクリーチャーすべて", ign("伝説の禁断 ドキンダムX GS", "creature"), [["all", 99, "turn", false]]);
eq("ドキンダンテXXII：次の自分のターンのはじめまで", ign("禁時混成王 ドキンダンテXXII", "creature"), [["all", 99, "mystart", false]]);
eq("ケッシング・ゼロ：このターン、すべて", ign("めっちゃ！デンヂャラスG3／ケッシング・ゼロ", "spell", 0), [["all", 99, "turn", false]]);
eq("グランド・アルカディアス：1体選んでもよい", ign("闇鎧亜グランド・アルカディアス", "attack"), [["me", 1, "turn", true]]);
eq("付いた一時効果の文で零龍の能力の無視とわかる", abilIgn([{ id: "z", text: "このターン、相手のクリーチャーすべての能力をすべて無視する" }], "z"), true);

// 6. 真実の名 タイガー・レジェンド：勝った数だけ、「ブロッカー」を持つ光の進化ではないクリーチャーを手札から出す（前は1体だけ・「光の」が読めていなかった）
const TL = effectsOf(card("真実の名 タイガー・レジェンド"), "creature").steps;
eq("タイガー・レジェンド：くり返すガチンコ・ジャッジ → 勝った数まで出す", [TL[0].b5loop, TL[1].k, TL[1].from, TL[1].to, TL[1].upTo, TL[1].dynN], [true, "pick", "hand", "battle", true, { b5: "gwins" }]);
eq("タイガー・レジェンド：光のブロッカーで進化でないクリーチャーだけ", [matchFilter(TL[1].f, { t: "クリーチャー", c: ["光"], a: ["ブロッカー"], e: "ブロッカー" }), matchFilter(TL[1].f, { t: "クリーチャー", c: ["水"], a: ["ブロッカー"], e: "ブロッカー" }), matchFilter(TL[1].f, { t: "進化クリーチャー", c: ["光"], a: ["ブロッカー"], e: "ブロッカー" }), matchFilter(TL[1].f, { t: "クリーチャー", c: ["光"], a: [], e: "" })], [true, false, false, false]);

const lightB = { t: "クリーチャー", c: ["光"], a: ["ブロッカー"], e: "ブロッカー" };
eq("タイガー・レジェンド：手札の出せるカードの数で中止", oniLoopCap(TL, 0, { hand: [lightB, lightB, { t: "クリーチャー", c: ["水"], a: ["ブロッカー"], e: "ブロッカー" }, { t: "呪文", c: ["光"] }], match: matchFilter }), { cap: 2, what: "手札の出せるカード" });
eq("タイガー・レジェンド：手札がないと上限0", oniLoopCap(TL, 0, { hand: [], match: matchFilter }).cap, 0);

console.log(ng ? `NG ${ng}` : "ALL OK");
