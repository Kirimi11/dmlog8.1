// 12-24 の残り（node tools/p24-test.mjs）：ミッチーの時刻・サイバー・S・マリンの引いた数・手札/山札の上を表向きにしてプレイ
import { nightOf, nightText, nightNow } from "../src/fx/daytext.js";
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
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
