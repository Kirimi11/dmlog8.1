// 12-28：対戦画面の直し（枝 claude/match-ui）
// 1. 公開したカードを相手が確認している間に「見ているカード」を手で戻す画面へ落ちない  2. タップ中は横向き・先に並ぶ  3. ループの帯が上の列にかからない
import fs from "node:fs";
import { two } from "./pvp/two.mjs";
import { qa7LookLeft } from "../src/fx/qa7.js";
let ng = 0; const ok = (c, m, x = "") => { if (!c) ng++; if (!c || process.env.V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + JSON.stringify(x).slice(0, 400)}`); };
const T = await two("mui"); await T.start(); const { A, B } = T, q = (s) => A.w.document.querySelectorAll(s), manual = () => q('[data-zone="look"]').length > 0 || /から見ているカード \d+枚/.test(A.txt());
{ // グレートブルーの海幻：3枚から1枚を手札へ。相手が見せたカードを確認している間
  A.set({ battle: ["グレートブルーの海幻"], mana: 3, hand: 2, deck: ["天災 デドダム", "予言者クルト", "お宝猫ニャンジロー", "予言者クルト", "予言者クルト"] }); await T.run(1);
  const L = { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "hand" };
  A.S().queue([A.S().mkEff(A.z().battle[0], "グレートブルーの海幻", [{ k: "look", n: 3, open: true }, { ...L, f: { type: "クリーチャー" }, cond: "クリーチャー" }, { ...L, f: { notType: "クリーチャー" }, cond: "クリーチャーではないカード" }, { k: "rest", to: "deck", bottom: true, ordered: true }], "creature")]); await T.run(1);
  q('[data-tcard="1"]')[0].click(); await T.run(0.2); ok(A.click(/^決定$/), "海幻：1枚選んで決める"); let w = 0, bad = 0;
  for (let i = 0; i < 40; i++) { await T.run(0.1); if (A.step() && A.step().k === "oppwait") w++; if (manual()) bad++; }
  ok(w > 0, "海幻：相手の確認を待つ間がある"); ok(!bad, "海幻：待つ間に、手で並べる窓が出ない", bad); B.click(/^(確認した|OK|閉じる)/); await T.run(3);
  ok(A.step() && A.step().k === "rest" && q('[data-tcard="1"]').length === 2, "海幻：残り2枚を戻す順番の画面へ進む", A.step()); A.click(/^今の並びで戻す/); await T.run(1.5); ok(!A.fx() && !A.z().look.length, "海幻：最後まで進む");
}
{ // 残りを戻す手順がない読み取り：効果の終わりに山札の上へ戻る（超GRから見た物は超GRへ）
  A.set({ battle: ["予言者クルト"], hand: 1 }); await T.run(0.6); const n = A.z().deck.length;
  A.S().queue([A.S().mkEff(A.z().battle[0], "見本", [{ k: "look", n: 2 }, { k: "draw", n: 1, may: true, text: "カードを1枚引いてもよい" }], "creature")]); await T.run(1);
  ok(q("[data-lookstrip]").length > 0, "ほかの事を選ぶ間も、見たカードが並ぶ"); A.click(/^しない$/); await T.run(1.5); ok(!A.z().look.length && A.z().deck.length === n && !manual(), "見た2枚は山札の上へ戻る", A.z().look);
  ok(!qa7LookLeft([{ k: "pick", from: "deck", to: "look" }, { k: "pick", from: "look", to: "cast" }], { z: { look: ["a"] } }), "山札から選んで唱えない時は、混ぜて戻す方へ（Q&A 35964）"); ok(qa7LookLeft([{ k: "until" }], { z: { look: ["a"] }, lookFrom: "gr" }), "超GRの残りも戻す");
}
{ // マナのアンタップ：タップ中が先・横向き
  A.set({ battle: ["予言者クルト"], mana: 6, hand: 1 }); A.S().change("点検", (s) => s.z.mana.forEach((id, i) => (s.cards[id] = { ...s.cards[id], tap: i % 2 === 1 }))); await T.run(0.6);
  A.S().queue([A.S().mkEff(A.z().battle[0], "見本", [{ k: "pick", from: "mana", n: 2, to: "untap", f: {}, cond: "カード" }], "creature")]); await T.run(1);
  const t = q("[data-tcard]").map((e) => e.querySelectorAll("[data-tapped]").length); ok(t.join("") === "111000", "アンタップする効果：タップ中が先に、横向きで並ぶ", t); ok(/アンタップするカードを2枚/.test(A.txt()), "題名に「アンタップする」");
  A.S().fxStop(); await T.run(0.5); A.S().queue([A.S().mkEff(A.z().battle[0], "見本", [{ k: "pick", from: "mana", n: 1, to: "hand", f: {}, cond: "カード" }], "creature")]); await T.run(1);
  ok(q("[data-tcard]").map((e) => e.querySelectorAll("[data-tapped]").length).reduce((a, b) => a + b, 0) === 3, "ほかの効果：タップ中の3枚が横向き", [A.step(), A.bs().slice(0, 200)]); A.S().fxStop(); await T.run(0.5);
}
{ const t = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8"), m = fs.readFileSync(new URL("../src/LoopMacroUI.jsx", import.meta.url), "utf8"), p = fs.readFileSync(new URL("../src/LoopPill.jsx", import.meta.url), "utf8");
  ok(!/top: SAFE_T/.test(t) && /data-macbar[^>]*top: BAR,/.test(m), "ループの帯は、上の列（--dmTopB）の下に出す"); ok(/data-loopdo/.test(p) && /行う<\/button>/.test(p), "ループの帯に「行う」"); }
ok(!T.P.errs.length, "例外なし", T.P.errs.slice(0, 1)); console.log(ng ? `${ng} NG` : "match-ui ALL OK"); process.exit(ng ? 1 : 0);
