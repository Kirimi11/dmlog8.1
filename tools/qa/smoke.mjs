// カードの効果を、にぎやかな盤面で1枚ずつ本当に動かして、起きたことを書き出す（違いを探す道具。正しいかは人が見る）
//   node tools/qa/smoke.mjs 一覧.txt [始め] [件数]  … 一覧は1行に1枚のカード名。結果は標準出力（1枚1行：名前 ｜ 起きたこと ｜ 知らせ）
process.env.QA_FLASH = "1";
import fs from "node:fs";
const { scene } = await import("./lib.mjs"); const { N } = await import("./n.mjs");
const L = fs.readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean).slice(+process.argv[3] || 0, (+process.argv[3] || 0) + (+process.argv[4] || 9999));
const db = new Map(JSON.parse(fs.readFileSync(new URL("../../public/cards.json", import.meta.url))).map((c) => [c.n, c]));
const V = ["アクア・ハルカス", "解体人形ジェニー", "ボルシャック・ドラゴン", "青銅の鎧", N("光輪の精霊 ピカリエ"), "天災 デドダム", "フェアリー・ライフ", "デーモン・ハンド", "暗黒の騎士ザガーン", "スパイラル・ゲート"];
const D = [...V, ...V, ...V];
for (const n of L) {
  const c = db.get(n); if (!c) { console.log(n + "｜?"); continue; }
  const sp = /呪文/.test(c.t) || (!/クリーチャー/.test(c.t) && (c.b || []).some((f) => /呪文/.test(f.t || "")));
  globalThis.__fl = [];
  let r; try {
    r = await scene({ greedy: 1, sec: 25, A: { battle: [V[1], { n: V[0], tap: 1 }, V[2], V[4]], hand: [n, V[6], V[2], V[3]], mana: [...V.slice(0, 9)], grave: [...V.slice(0, 8)], deck: D, shield: 5 }, B: { battle: [V[0], V[1], { n: V[2], tap: 1 }, V[4]], hand: [V[6], V[1], V[2]], mana: V.slice(0, 8), grave: V.slice(0, 8), deck: D, shield: 5 }, go: [(sp ? "spell " : "sum ") + n], end: () => true }, 0);
  } catch (e) { r = { ng: String(e && e.message).slice(0, 120) }; }
  if (r.ng) { console.log(`${n}｜NG ${r.ng}`); continue; }
  const fl = [...new Set(globalThis.__fl)].filter((m) => /飛ば|できません|いない|ません|手で|0枚|なし|わから/.test(m));
  console.log(`${n}｜${r.a.L.slice(1).join(" / ").slice(0, 500)}${r.stuck ? "　止まり:" + r.stuck : ""}${r.errs.length ? "　誤り:" + r.errs.join(",").slice(0, 200) : ""}｜相手側：${r.b.L.slice(1).join(" / ").replace(/相手の《[^》]*》の効果：/g, "").slice(0, 300)}｜${fl.join("；").slice(0, 300)}`);
}
process.exit(0);
