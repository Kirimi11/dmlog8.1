// 12-24 対戦中の不具合（node tools/p1224c-test.mjs）：堕魔 ヴァイプシュ・サケビ・ポエムシャウターの呪文側
import fs from "node:fs";
import { effectsOf } from "../src/effects.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
{
  const st = effectsOf({ n: "堕魔 ヴァイプシュ", t: "クリーチャー", e: "自分が呪文を唱えた時、このクリーチャーを自分の墓地から手札に戻してもよい。" }, "castme").steps;
  ok(st[0] && st[0].k === "if" && st[0].c.selfIn === "grave" && st[1].k === "self" && st[1].to === "hand" && st[1].may, "ヴァイプシュ：墓地にある時に手札へ戻してもよい");
  ok(/const castWatch = \(sid, graveAt = null\)/.test(src) && /\(graveAt \|\| s0\.z\.grave\)\.filter/.test(src), "唱えた時に墓地にあったカードだけ見る（呪文の処理中に墓地に置かれたカードは見ない）");
  ok(/const g0 = \[\.\.\.live\.current\.z\.grave\]; setTimeout\(\(\) => castWatch\(id, g0\), 0\); \} \/\/ 12-24：ステイ・バースト/.test(src), "ステイ・バーストで捨てたカードは唱える前の墓地に入る");
  ok(/const g0 = \[\.\.\.live\.current\.z\.grave\];[^\n]*\n[^\n]*queue\(\[\.\.\.extra, \.\.\.mainEffs/.test(src), "ふつうに唱えた時も、効果の前の墓地を覚える");
}
{
  const st = effectsOf({ n: "x", t: "呪文", e: "自分のクリーチャーを1体アンタップする。\nシールドを1つブレイクする。" }, "spell").steps;
  const md = st.find((x) => x.k === "modes");
  ok(md && md.options.length === 2, "サケビ・ポエムシャウター：自分か相手のシールドを選ぶ");
  const mine = md && md.options[0].steps[0];
  ok(mine && mine.from === "shield" && mine.to === "hand" && mine.brk, "自分のシールドを選んだ時はブレイク（手札に加え、S・トリガーを使える）");
  const th = md && md.options[1].steps[0];
  ok(th && th.k === "oact" && th.zone === "shield" && th.brk, "相手のシールドを選んだ時もブレイク");
}
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
