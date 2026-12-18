// 担当 matakanarazu：S・トリガーの《♪マタカナラズ アエルハズガ ユメノアトカ》で相手の《PP-「P」》を手札に戻してから「このカードを出す」のテスト（node tools/matakanarazu-test.mjs）
import fs from "fs";
import { parseFace, matchFilter, entryMetas, entryMetaHit } from "../src/effects.js";
import { mkNoteGone, mkLiveBattle, mkResetPend } from "../src/fx/matakanarazu.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const oppCard = (n) => (n ? card(n) : null);
const MK = "邪楽 ツワモノ＝モンド／♪マタカナラズ アエルハズガ ユメノアトカ";

// 1. 呪文側の手順：手札に戻す → このカードを出す（強制）
const sp = parseFace(tx[MK][1], "spell").steps;
eq("マタカナラズ：はじめに相手のコスト3以下のクリーチャーをすべて手札へ", [sp[0].k, sp[0].who, sp[0].zone, sp[0].to, sp[0].f.max], ["oact", "all", "battle", "hand", 3]);
eq("マタカナラズ：そのあと、このカードを出す（してもよいではない・聞かずに自動）", [sp[1].k, sp[1].to, !!sp[1].may, !!sp[1].auto, !!sp[1].noEtb], ["self", "battle", false, true, false]);
eq("マタカナラズ：S・トリガー", parseFace(tx[MK][1], "spell").strig, true);

// 2. 「このカードを出す」の呪文はすべて「自分を出す」の手順になる
const outs = Object.keys(tx).filter((n) => tx[n].some((e) => /(?:^|\n)このカードを出す。/.test(e)));
eq("「このカードを出す」のカードの数", outs.length >= 7, true);
for (const n of outs) {
  const e = tx[n].find((x) => /(?:^|\n)このカードを出す。/.test(x));
  const st = parseFace(e, "spell").steps;
  eq(`${n}：このカードを出す（自動・出た時あり）`, st.some((x) => x.k === "self" && x.to === "battle" && !x.may && x.auto && !x.noEtb), true);
}

// 2b. 暴発秘宝ベンゾ（a11.js）：「このターンが自分のターンなら、クリーチャー側を出す」も自動で、出た時を使う（noEtb ではない）
{
  const bz = "暴発秘宝ベンゾ／星龍の暴発";
  const st = bz ? parseFace(tx[bz][1], "spell").steps : [];
  eq("ベンゾ：自分のターンなら自動でクリーチャー側を出す", st.filter((x) => x.k === "self").map((x) => [x.to, !!x.auto, !!x.noEtb]), [["battle", true, false]]);
}
// 「してもよい」の「このクリーチャーを出してもよい」は聞く（自動にしない）
eq("「出してもよい」は自動にしない", parseFace("このクリーチャーを出してもよい。", "spell").steps.map((x) => !!x.auto), [false]);

// 3. PP-「P」：相手のマナより大きいクリーチャーが出る時、かわりにマナへ（これ自体は正しい）
const pp = card("PP-「P」");
const pm = entryMetas(pp);
eq("PP-「P」の置換が読める", pm.map((m) => [m.owner, m.to, !!m.costGtMana]), [["opp", "mana", true]]);
eq("PP-「P」がいれば、ツワモノ＝モンド（コスト5）はマナ0枚ならマナへ", entryMetaHit(pm[0], card(MK), 0, true), true);

// 4. 対戦：手札に戻す効果を送ったら、相手の盤面が届くまで PP-「P」 はいないものとして見る
const lib = { matchFilter, oppCard };
mkResetPend();
const snap = { v: 1, battle: [{ n: "PP-「P」" }, { n: "ボルシャック・ドラゴン" }] };
eq("送る前は2体", mkLiveBattle(snap).map((b) => b.n), ["PP-「P」", "ボルシャック・ドラゴン"]);
mkNoteGone(snap, sp[0], null, lib);
eq("コスト3以下をすべて手札へ → PP-「P」 だけいなくなる", mkLiveBattle(snap).map((b) => b.n), ["ボルシャック・ドラゴン"]);
const snap2 = { v: 2, battle: [{ n: "ボルシャック・ドラゴン" }] };
eq("新しい盤面が届いたら、その盤面をそのまま使う", mkLiveBattle(snap2).map((b) => b.n), ["ボルシャック・ドラゴン"]);
mkResetPend();
const s3 = { v: 3, battle: [{ n: "PP-「P」" }, { n: "ボルシャック・ドラゴン" }] };
mkNoteGone(s3, { k: "oact", who: "me", zone: "battle", to: "grave", f: {} }, [1], lib);
eq("選んで破壊した1体だけいなくなる", mkLiveBattle(s3).map((b) => b.n), ["PP-「P」"]);
const s4 = { v: 4, battle: [{ n: "PP-「P」" }] };
mkNoteGone(s4, { k: "oact", who: "all", zone: "battle", to: "tap", f: {} }, null, lib);
eq("タップするだけなら残る", mkLiveBattle(s4).map((b) => b.n), ["PP-「P」"]);
mkNoteGone(s4, { k: "oact", who: "opp", zone: "battle", to: "hand", n: 1, f: {} }, null, lib);
eq("相手が選ぶ効果は、相手の結果を待つ（残す）", mkLiveBattle(s4).map((b) => b.n), ["PP-「P」"]);
mkNoteGone(s4, { k: "oact", who: "all", zone: "battle", to: "hand", f: { pext: "min" } }, null, lib);
eq("「一番パワーが小さい」などは相手の結果を待つ", mkLiveBattle(s4).map((b) => b.n), ["PP-「P」"]);
const s5 = { v: 5, battle: [{ n: "PP-「P」", tap: true }, { n: "PP-「P」" }] };
mkNoteGone(s5, { k: "oact", who: "all", zone: "battle", to: "grave", f: {}, tapf: "tapped" }, null, lib);
eq("タップしているものだけ", mkLiveBattle(s5).map((b) => !!b.tap), [false]);
// 5. 相手がまだ処理する前の古い盤面が届いても、少しの間は隠し続ける（一瞬もとに戻らない）
mkResetPend();
const a1 = { v: 10, battle: [{ n: "PP-「P」" }, { n: "PP-「P」" }, { n: "ボルシャック・ドラゴン" }] };
mkNoteGone(a1, { k: "oact", who: "me", zone: "battle", to: "hand", f: {} }, [0], lib);
const a2 = { v: 11, battle: [{ n: "PP-「P」" }, { n: "PP-「P」" }, { n: "ボルシャック・ドラゴン" }, { n: "ボルシャック・ドラゴン" }] };
eq("古い盤面（PP-「P」がまだ2体）→ 1体だけ隠す", mkLiveBattle(a2).map((b) => b.n), ["PP-「P」", "ボルシャック・ドラゴン", "ボルシャック・ドラゴン"]);
const a3 = { v: 12, battle: [{ n: "PP-「P」" }, { n: "ボルシャック・ドラゴン" }] };
eq("処理した盤面（1体に減った）→ そのまま", mkLiveBattle(a3).map((b) => b.n), ["PP-「P」", "ボルシャック・ドラゴン"]);
eq("処理した盤面が届いたら、そのあとの盤面も隠さない", mkLiveBattle(a2).map((b) => b.n).length, 4);
mkResetPend();
const b1 = { v: 20, battle: [{ n: "PP-「P」" }] };
mkNoteGone(b1, sp[0], null, lib);
const b2 = { v: 21, battle: [{ n: "PP-「P」" }] };
eq("6秒たっても残っていたら（離れない効果など）、相手の盤面のとおりに戻す", mkLiveBattle(b2, Date.now() + 7000).map((b) => b.n), ["PP-「P」"]);
mkResetPend();
eq("盤面がなくても落ちない", [mkNoteGone(null, sp[0], null, lib), mkLiveBattle(null)], [[], []]);

console.log(ng ? `NG ${ng}件` : "ALL OK");
process.exit(ng ? 1 : 0);
