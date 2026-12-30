// カードの仕分け表のテスト：札を足しても前の札が変わらない・説明がある・似た札がない・前に人手で探したカードが引ける・出力が短い
import { execFileSync } from "node:child_process"; import path from "node:path";
import { lines, tagAll, loadRead, loadTable, pack, unpack, srcHash } from "./cardidx/lib.mjs"; import { RULES } from "./cardidx/rules.mjs";
let ng = 0; const ok = (b, m) => { if (!b) ng++; console.log(b ? "OK" : "NG", m); };
const D = loadRead(), L = lines(D), M = tagAll(L, RULES), T = loadTable();
{ const a = [0, 1, 36, 37, 71, 72, 1400, 3000, 99999]; ok(unpack(pack(a)).join() === a.join(), "番号の詰め方がもどる"); }
const names = new Set(), bad = [];
for (const q of RULES) { if (names.has(q.n)) bad.push("同じ名前 " + q.n); names.add(q.n); if (/[\s,]|^-|^(?:文|読|k|e|fn):/.test(q.n)) bad.push("使えない字 " + q.n); if (!q.d || q.d.length < 6) bad.push("説明なし " + q.n); if (!M.get(q.n).length && !/疑い|どの読み取りの関数も/.test(q.d)) bad.push("0枚 " + q.n); }
ok(!bad.length, "札の名前・説明・枚数" + (bad.length ? "：" + bad.join("／") : ""));
if (T.src === D.src) {
  const d = RULES.filter((q) => q.n !== "環境" /* サンプルが毎日変わるので、くらべない */ && T.tags[q.n] !== pack(M.get(q.n))).map((q) => (q.n in T.tags ? "変わった " : "表にない ") + q.n), gone = Object.keys(T.tags).filter((k) => !names.has(k));
  ok(!d.length && !gone.length, "札の決まりと表が同じ" + (d.length || gone.length ? `：${[...d, ...gone.map((k) => "消えた " + k)].slice(0, 8).join("／")} → node tools/cardidx/build.mjs` : ""));
} else ok(false, "読み取りと表がそろっていない → node tools/cardidx/build.mjs");
{ // 中身がほとんど同じ札（9割以上かさなる）は作らない
  const S = RULES.map((q) => [q.n, new Set(M.get(q.n))]), dup = [];
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const [a, A] = S[i], [b, B] = S[j]; if (Math.min(A.size, B.size) < 0.9 * Math.max(A.size, B.size)) continue; let c = 0; for (const x of A) if (B.has(x)) c++; if (c / (A.size + B.size - c) >= 0.9) dup.push(a + "＝" + b); }
  ok(!dup.length, "似すぎた札がない" + (dup.length ? "：" + dup.join("／") : ""));
}
const by = new Map(); for (const [k, a] of M) by.set(k, new Set(a.map((i) => L[i].n)));
const EX = { // 前に人手で探したカード（報告 entry-replacement・mandatory-effects・quick-decline・combo-sweep・7777777-order から）
  出るかわりに: ["キャディ・ビートル", "親愛なる友 アリス", "ルピア炎鬼", "単騎連射 マグナム", "とこしえの超人", "地封龍 ギャイア", "ア：ニーオ：マクア", "赤い稲妻 テスタ・ロッサ"],
  ほかが離れた時: ["凰翔竜機マーチ・ルピア", "黒神龍ヘヴィ・ケルベロス", "煉獄宮殿 ヘルクライム", "絶望の魔黒ジャックバイパー"],
  "離れるかわりに：してもよい": ["アシステスト・インコッピ"], バトルのかわりに: ["KENJI-番練羅999", "安土の超人"],
  強制で選ぶ: ["カンゴク入道", "アクア・エリート", "ギガメンテ"], 任意で選ぶ: ["ウェーブ・クロウラー", "Dr.富士山ッピング"], シールドを手札に: ["カンゴク入道", "終末の覇王アザファウスト"],
  捨てたカードで決まる: ["マジシャン・ルピア", "“↑↑”ブランド", "アリスの突撃インタビュー"], 順番を選んで山札へ: ["キング・ザ・スロットン7／7777777"],
};
const lost = Object.entries(EX).flatMap(([k, v]) => v.filter((n) => !by.get(k).has(n)).map((n) => k + "《" + n + "》")); ok(!lost.length, "前に探したカードが引ける" + (lost.length ? "：もれ " + lost.join("／") : ""));
const NOT = { ほかが離れた時: ["単騎連射 マグナム"], 任意で選ぶ: ["カンゴク入道"], 強制で自身を動かす: ["凰翔竜機マーチ・ルピア"] };
const ex = Object.entries(NOT).flatMap(([k, v]) => v.filter((n) => by.get(k).has(n)).map((n) => k + "《" + n + "》")); ok(!ex.length, "関係ないカードが入らない" + (ex.length ? "：" + ex.join("／") : ""));
const run = (...a) => execFileSync(process.execPath, [path.join(import.meta.dirname, "find-card.mjs"), ...a], { encoding: "utf8" });
{ const a = run("ほかが離れた時,自分が離れた時", "してもよい", "-呪文"), b = run("--of", "カンゴク入道"), c = run("強制で選ぶ", "--names"); ok(a.length < 1500 && b.length < 1500 && /枚・/.test(a) && c.length < 2500 && /ほか\d+枚/.test(c), `出力が短い（${a.length}・${b.length}・${c.length}字）`); }
if (D.src !== srcHash()) console.log("（読み取りは今の src より古い。次の公開の時に node tools/cardidx/build.mjs --read）");
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
