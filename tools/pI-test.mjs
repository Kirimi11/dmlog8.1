// 手が空いた時の点検 I（12-24 環境）のテスト（node tools/pI-test.mjs）
import fs from "node:fs";
import { loseEvoPI, loseEvoOkPI } from "../src/fx/pI.js";
import { effectsOf, evoInfo, evoMatch, parseIf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
// 一王二命三眼槍の封：負けるかわりに、手札の進化デモニオ（コスト5以下）をこの上に置く
{
  const sp = loseEvoPI("このタマシードから進化できるコスト5以下のデモニオ・クリーチャーを1体、自分の手札からこの上に置く");
  ok(sp && sp.max === 5 && sp.word === "デモニオ", "三眼槍：負けるかわりの文を読む");
  const tama = findCard("一王二命三眼槍の封");
  ok(!loseEvoOkPI(sp, findCard("CRY-S-MAX ジャオウガ"), tama, evoInfo, evoMatch), "三眼槍：S-MAX進化（CRY-S-MAX ジャオウガ）は置けない（公式Q&A 41463）");
  ok(loseEvoOkPI(sp, findCard("鬼黒皇グレイテスト・ジャオウガ"), tama, evoInfo, evoMatch), "三眼槍：グレイテスト・ジャオウガは置ける");
  ok(!loseEvoOkPI(sp, findCard("「非道」の鬼 ゴウケン齋"), tama, evoInfo, evoMatch), "三眼槍：進化でないクリーチャーは置けない");
  ok(/loseEvoPI\(act\)/.test(src) && /S-MAX進化の置きかえを使う/.test(src), "三眼槍：SoloPlay の負けるかわりに入っている");
}
// 武将利と威嚇命の決断：パワーを2倍にし、「パワード・ブレイカー」を与える
{
  const c = findCard("武将利と威嚇命の決断");
  const r = effectsOf(c, "spell");
  const md = r.steps.find((x) => x.k === "modes");
  const g = md && md.options[2].steps.find((x) => x.k === "grant");
  ok(g && g.dynPow && g.dynPow.selfPow && g.dynPow.n === 1 && g.kws.includes("パワード・ブレイカー"), "武将利：2倍と パワード・ブレイカー");
}
// ダイヤモン星：qa4・s6 の軽減の行も止める（止めるのは足したあと）
{
  const i6 = src.indexOf("out.push(...s6Rows(id, mode, s0, out, zAs))");
  const iS = src.indexOf("煌ノ裁徒 ダイヤモン星 — qa4・s6");
  ok(i6 > 0 && iS > i6, "ダイヤモン星：s6 の行のあとで止める");
}
// 条件：「マナ武装 3:」の名前を外す・「〜より多ければ」
{
  ok(/replace\(\/\^\[\^:：、。\]\{1,12\}\[:：\]\\s\*\/, ""\)\.match/.test(src), "condEval：先頭の名前を外す");
  ok(/m\[1\]\.slice\(0, -1\) \+ "い"/.test(src), "condEval：〜ければ");
  const q = parseIf("自分のシールドが相手より多い");
  ok(q && q.cmpZ === "shield" && q.op === "more", "ウィリデ：シールドの数をくらべる");
  ok(!!parseIf("自分のマナゾーンに光のカードが3枚以上"), "エバーラスト：マナ武装 3 の条件");
}
// 叡智のW インビンシブル・ギャラクシー：手札を表向きまたは裏向きでシールド化（選べる）
{
  const r = effectsOf(findCard("叡智のW インビンシブル・ギャラクシー"), "attack");
  const md = r.steps.find((x) => x.k === "modes");
  ok(md && md.options.length === 2 && md.options[0].steps[0].up === true && md.options[1].steps[0].up === false, "叡智のW：表向き・裏向きを選ぶ");
}
console.log(ng ? `pI NG ${ng}` : "pI OK");
process.exit(ng ? 1 : 0);
