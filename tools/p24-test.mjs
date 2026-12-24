// 12-24 の残り（node tools/p24-test.mjs）：ミッチーの時刻・サイバー・S・マリンの引いた数・手札/山札の上を表向きにしてプレイ
import { nightOf, nightText, nightNow, soulSplit, soulSync } from "../src/fx/daytext.js";
import fs from "node:fs";
import { entryMetas } from "../src/effects.js";
import { s4Repl } from "../src/fx/s4.js";
import { s6Buffs, s6Count } from "../src/fx/s6.js";
import { openInfo } from "../src/fx/openinfo.js";
import { effectsOf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
{
  const e = findCard("開発部の守護者 ミッチー").e;
  const w = nightOf(e);
  ok(w && w[0] === 18 && w[1] === 8, "ミッチー：午後6時から午前8時");
  ok(nightNow(w, new Date(2026, 0, 1, 23)) && nightNow(w, new Date(2026, 0, 1, 7)) && !nightNow(w, new Date(2026, 0, 1, 8)) && !nightNow(w, new Date(2026, 0, 1, 12)), "ミッチー：時刻の判定");
  const r = effectsOf({ n: "開発部の守護者 ミッチー", t: "クリーチャー", e: nightText(e) }, "oppenter");
  ok(r.steps.length === 1 && r.steps[0].k === "oact" && !r.steps[0].may, "ミッチー：相手のクリーチャーが出た時にバトルする（自動）");
}
{
  const b = s6Buffs(findCard("サイバー・S・マリン"));
  const per = b && b[0] && b[0].per && b[0].per.s6;
  ok(per && s6Count(per, { me: {}, opp: null, drawT: 2, oppDrawT: 3 }) === 5, "サイバー・S・マリン：両方の引いた数");
}
{
  const sd = findCard("光神龍スペル・デル・フィン"), lg = findCard("ラグーン・マーメイド"), bo = findCard("ボルシャック・ドラゴン");
  ok(openInfo([bo], [sd]).hand && !openInfo([sd], [bo]).hand, "スペル・デル・フィン：相手のカードなら自分の手札を見せる");
  ok(openInfo([lg], []).top && openInfo([], [lg]).top && !openInfo([bo], [bo]).top, "ラグーン・マーメイド：どちらの場にあっても山札の上を見せる");
}

// 12-24 ユーザーの答え（決めてほしいこと 1〜5）
{
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  ok(/\["joe", "bads", "bad", "sympathy"\]\.includes\(a\.k\) && \(s3CostInfo\(id/.test(src), "1 ダイヤモン星：J・O・E・B・A・D・シンパシーの使い方も止める");
  ok(/const redStop = /.test(src) && /tz && !redStop/.test(src) && /!redStop && \/\(\?:\^\|\\n\)\\s\*マスターB・A・D/.test(src), "1 ダイヤモン星：無月の大罪・マスターB・A・D などの軽減も止める");
  ok((src.match(/!\([A-Za-z0-9_.()\[\]]+\.seal \|\| \[\]\)\.length/g) || []).length <= 2 /* sIg 自身と送る盤面の印だけ */ && /const sIg = /.test(src), "2 能力が働いているかの確かめは、すべて封印と名前を選んだ無視（sIg）を見る");
  ok(/if \(zoneOf\(s0, id\) === "battle"\) for \(const w of ws\) if \(w\.dn/.test(src), "2 使う時の無視もバトルゾーンのクリーチャーだけ");
  const cb = entryMetas(findCard("キャディ・ビートル"));
  ok(cb.length === 1 && cb[0].owner === "opp" && cb[0].turn === "opp", "3 キャディ・ビートル：相手のクリーチャーが出る時だけ");
  const dk = s4Repl(findCard("空神のD ドッコイ")).find((e) => e.cost === "手札に戻すかマナゾーンに置く");
  ok(dk && /orMana/.test(src) && /op === "dokkoiMana"/.test(src), "4 ドッコイ：手札に戻すかマナゾーンに置くかを選ぶ");
  const sp = soulSplit(findCard("メルテオ＝メッテオ").e);
  ok(sp && !/超魂X/.test(sp.e) && /バトル中、このクリーチャーのパワーを\+3000する/.test(sp.e) && /バトル中/.test(sp.sx), "5 超魂X：下の能力は自分の能力としても読む");
  const n = { z: { battle: [1] }, cards: { 1: { n: "A", up: true, c: { n: "A", e: "W・ブレイカー" }, under: [2] }, 2: { n: "B", c: { n: "B", e: "x", sx: "このクリーチャーは攻撃されない。" } } } };
  soulSync(n);
  ok(/攻撃されない/.test(n.cards[1].c.e) && n.cards[1].c._sxB && n.cards[1].bz && !n.cards[2].bz, "5 超魂X：下にあると上のクリーチャーの文に入る");
  n.z.battle = []; n.cards[1].under = []; soulSync(n);
  ok(n.cards[1].c.e === "W・ブレイカー" && !n.cards[1].c._sxB && !n.cards[1].bz, "5 超魂X：離れたら元に戻る");
  ok(/soulSync\(n\);/.test(src) && /return \[\]; \/\/ 12-24：超魂X/.test(src), "5 超魂X：前の別々の読み方は二重にならないよう外した");
}
{
  const zd = effectsOf({ n: "x", t: "クリーチャー", e: "自分のターンの終わりに、そのターン自分が呪文を唱えていれば、相手のパワー5500以下のクリーチャーを1体選んで破壊し、カードを1枚引いてもよい。" }, "end").steps;
  const dr = zd.find((x) => x.k === "draw");
  ok(dr && dr.may && !dr.ifPrev, "6 ザーディクリカ：破壊しなくても1枚引ける（引くのも選べる）");
}
{
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  ok(/lastCastAtRef\.current === at \? s0\.cards\[lastCastRef\.current\] : null/.test(src) && /if \(!lc \|\| !lc\.c\) \{[\s\S]{0,400}return neg\(false\);/.test(src), "7 唱えた呪文の記録がない・ほかのターンの記録なら「唱えたのが〜なら」を満たさない");
}
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
