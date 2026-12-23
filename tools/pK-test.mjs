// 手が空いた時の点検 K（12-24 ユーザーデッキ：持ち主が保存したデッキのカード）のテスト（node tools/pK-test.mjs）
import fs from "node:fs";
import { strigShibilPK, enterOrLeavePK, handCastSplitPK, firstAtkPK, rev0WinPK } from "../src/fx/pK.js";
import { s3BattleBuffs } from "../src/fx/s3.js";
import { effectsOf, leaveWatchers, enterWatchers, parseIf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (c, m) => ((effectsOf(c, m) || {}).steps || []);

// 邪侵入：シビルカウント2のS・トリガー（シールドから手札に加える時に条件を見る）
{
  const w = strigShibilPK(F("邪侵入"));
  const pc = w && parseIf(w);
  ok(pc && pc.zone === "battle" && pc.n === 2, "邪侵入：シビルカウント2の条件を読む");
  ok(!!strigShibilPK(F("地割呪文「ドゴル」")), "ドゴル：同じ形");
  ok(!strigShibilPK(F("フェアリー・ライフ")), "strigShibilPK：ほかのカード");
  ok(/strigShibilPK\(c\.c\)/.test(src), "邪侵入：strigGrant で使う");
}
// 我竜塔第三層 超鯱城：表向きのG城の「相手のクリーチャーが出た時」
{
  ok(/\[\.\.\.s0\.z\.battle, \.\.\.castleUps\(s0\)\]\.forEach\(\(w\) => \{ \/\/ 12-24 ユーザーデッキ：我竜塔第三層 超鯱城/.test(src), "超鯱城：oppEnterFx で表向きのG城も見る");
  ok(/const mine = \[\.\.\.s0\.z\.battle, \.\.\.castleUps\(s0\)\]/.test(src), "超鯱城：c4 の見張りでも表向きのG城を見る");
}
// 死神覇王 ブラックXENARCH：他の自分のクリーチャーが離れた時も
{
  const c = F("死神覇王 ブラックXENARCH");
  const lw = leaveWatchers(c);
  ok(lw.length === 1 && lw[0].other && !lw[0].self && lw[0].steps[0].k === "oact" && lw[0].steps[0].who === "opp", "XENARCH：離れた時の見張り（自分自身は TRIG.leave）");
  ok(st(c, "leave").length === 2, "XENARCH：自分が離れた時はそのまま");
  ok(enterWatchers(c).length === 1, "XENARCH：出た時の見張りはそのまま");
  ok(!enterOrLeavePK("自分のクリーチャーが離れた時、カードを1枚引く。"), "enterOrLeavePK：ほかの文");
}
// マッド・デーモン閣下：《ハンド》の呪文を唱えた時も
{
  const c = F("マッド・デーモン閣下／デーモン・ハンド");
  const cm = st(c, "castme");
  ok(cm.length === 2 && cm[0].k === "if" && cm[0].c.cx && cm[0].c.cx.spf === "名前に《ハンド》とある呪文" && cm[1].from === "grave" && cm[1].to === "hand", "マッド・デーモン閣下：《ハンド》の呪文を唱えた時");
  ok(st(c, "creature").length === 1, "マッド・デーモン閣下：出た時はそのまま");
  ok(handCastSplitPK("A") === "A", "handCastSplitPK：ほかの文はそのまま");
}
// 鬼ヶ覇覇覇 ジャオウガ・切札電融 モモムゲン：「各ターン、はじめてこのクリーチャーが攻撃する時」は1度だけ
{
  for (const n of ["鬼ヶ覇覇覇 ジャオウガ", "切札電融 モモムゲン", "炎怒の夜 アゲブロム", "超聖竜シデン・ギャラクシー"]) {
    const a = st(F(n), "attack");
    ok(a[0] && a[0].k === "if" && a[0].c.cx && a[0].c.cx.once === "atk" && a.slice(1).every((y) => y.og === a[0].g), `${n}：各ターン1度だけ`);
  }
  ok(firstAtkPK("このクリーチャーが攻撃する時、カードを1枚引く。") === "このクリーチャーが攻撃する時、カードを1枚引く。", "firstAtkPK：ほかの文");
}
// 王道の革命 ドギラゴン：革命0（シールドが0のとき、バトル中+10000・バトルに勝った時アンタップ）
{
  const c = F("王道の革命 ドギラゴン");
  const b = s3BattleBuffs(c);
  ok(b.length === 1 && b[0].power === 10000 && b[0].target === "self" && b[0].neg && b[0].cond && b[0].cond.zone === "shield", "王道の革命 ドギラゴン：バトル中+10000（シールドが0のとき）");
  const w = st(c, "bwin");
  ok(w.length === 2 && w[0].k === "if" && w[0].c.neg && w[0].c.zone === "shield" && w[1].k === "tapself" && w[1].tap === false, "王道の革命 ドギラゴン：バトルに勝った時アンタップ（シールドが0のとき）");
  ok(rev0WinPK("A") === "A", "rev0WinPK：ほかの文");
}
console.log(ng ? `NG ${ng}` : "OK pK");
process.exit(ng ? 1 : 0);
