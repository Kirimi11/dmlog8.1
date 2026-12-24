// 並列 H のテスト（node tools/pH-test.mjs）
import { manaTapSrcH, hyperAllCivH } from "../src/fx/p1.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const isCr = (c) => /クリーチャー/.test(c.t || "");
const cd = (n, x = {}) => ({ n, c: findCard(n), up: true, ...x });
{
  const cards = { a: cd("ベイB ジャック", { tap: true }), b: cd("ボルシャック・ドラゴン"), c: cd("ボルシャック・ドラゴン", { tap: true }) };
  const r = manaTapSrcH(["a", "b", "c"], cards, isCr);
  ok(r.length === 1 && r[0].id === "b" && !r[0].all, "ベイB ジャック：アンタップしている自分のクリーチャーをマナのように");
  ok(!manaTapSrcH(["b"], cards, isCr).length, "ベイB ジャックがいなければなし");
  const k = { g: cd("極楽鳥"), b: cd("ボルシャック・ドラゴン") };
  const r2 = manaTapSrcH(["g", "b"], k, isCr);
  ok(r2.length === 1 && r2[0].id === "g" && r2[0].all, "極楽鳥：自分だけ・すべての文明");
  ok(hyperAllCivH(["p"], { p: cd("切り離された森 旧パンドラ") }) && !hyperAllCivH(["g"], k), "旧パンドラ");
}
console.log(ng ? `pH NG ${ng}` : "pH OK");
process.exit(ng ? 1 : 0);
