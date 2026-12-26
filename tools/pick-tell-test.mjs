// 12-26：選んだモード・宣言した数字などが相手に見えるか。node tools/pick-tell-test.mjs（V=1 で全部出す）
// ① モードを選ぶカード全部で、選んだ文が「選択：」の記録になり、読み戻せる ② 2画面で、相手の画面に出る・数字も・公開されていない名前は伏せる
import fs from "node:fs";
import { effectsOf } from "../src/effects.js"; import { dayFix } from "../src/fx/daytext.js";
import { pickTell, pickOf, pickSel, pickLabel } from "../src/pickTell.js";
import { two } from "./pvp/two.mjs";
let ng = 0; const V = process.env.V, ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 600)}`); };
const R = new URL("..", import.meta.url).pathname, T = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8")), cs = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8")), by = new Map(cs.map((x) => [x.n, x]));
const M = ["creature", "spell", "attack", "block", "start", "end", "oppend", "leave", "destroy", "oppatk", "atkend", "unblk", "bwin", "enter", "oppenter"];
let cards = 0, said = 0; const quiet = new Map(), bad = [];
for (const n of Object.keys(T)) {
  const b = by.get(n) || {}, c = { ...b, n, t: b.t || "クリーチャー", e: dayFix(n, (T[n] || [""])[0]) }, f = [];
  const w = (x) => { if (!x || typeof x !== "object") return; if (Array.isArray(x)) return x.forEach(w); if (x.k === "modes") f.push(x); Object.values(x).forEach(w); };
  for (const m of M) try { const r = effectsOf(c, m); if (r) w(r.steps); } catch { /* 読めないカードは別の試験 */ }
  if (!f.length) continue; cards++;
  for (const x of f) {
    const sel = (x.options || []).map((_, i) => i).slice(0, Math.max(1, x.n || 1)), ins = sel.flatMap((i) => x.options[i].steps.map((y) => ({ ...y, src: "z" }))), t = pickTell(n, x, sel, () => true);
    if (!t) { quiet.set(x.text, n); continue; }
    said++; const p = pickOf(t); if (!p || p.n !== n || (p.kind === "効果" && p.items.length !== sel.length)) bad.push([n, t]);
    const s2 = pickSel(x, null, ins); if (ins.length && !s2.length) bad.push([n, "選んだ番号が読めない", x.options.map((o) => o.text)]);
  }
}
ok(!bad.length, "どのカードでも、選んだ文を読み戻せる", bad.slice(0, 4)); console.log(`モードを選ぶカード ${cards}枚・見せる選択 ${said}・見せない確認 ${quiet.size}`); if (V) for (const [t, n] of quiet) console.log("  見せない：", n, "｜", t);
ok(JSON.stringify(pickOf(pickLabel("甲", "効果", [{ t: "引く。", c: 2 }, { t: "破壊", c: 1 }]))) === JSON.stringify({ n: "甲", kind: "効果", items: [{ t: "引く。", c: 2 }, { t: "破壊", c: 1 }] }), "×2 を読み戻せる");
{ const x = { k: "modes", n: 1, text: "選ぶ", options: [{ text: "《秘密》を出す", steps: [] }, { text: "引く", steps: [] }] }; ok(/カードを出す/.test(pickTell("甲", x, [0], () => false)) && !/秘密/.test(pickTell("甲", x, [0], () => false)), "公開されていない名前は伏せる"); }
if (!process.env.UNIT) {
  const F = "ボルシャック・ドラゴン", BS = "ブレイン・スラッシュ", Q = "奇天烈 シャッフ";
  const kit = async (tag, mine) => { if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear(); const t = await two(tag); if (!(await t.start())) return ok(false, "対戦が始まる"), null; t.B.set({ battle: ["天災 デドダム"], hand: 1, mana: 5, deck: 12, shield: 3 }); t.A.set(mine); await t.run(3); return t; };
  const seen = (P) => P.w.document.querySelectorAll("[data-pickshow]").map((e) => e.textContent.replace(/\s+/g, " "));
  { const t = await kit("pt1", { battle: [F], hand: [BS, F], mana: 6, deck: 15, shield: 2, grave: [F] }), { A, B } = t;
    A.S().queue([A.S().effFor(A.z().hand.find((i) => A.st().cards[i].n === BS), "spell")]); await t.run(1); const x = A.step(); ok(x && x.k === "modes", "モードを選ぶ画面になる", x);
    A.S().setF({ ...A.fx(), sel: [0] }); await t.run(0.3); A.click(/^決定/); await t.run(2.5);
    ok(A.S().hist.entries.some((e) => /^選択：《ブレイン・スラッシュ》【効果】カードを3枚引き/.test(e.label)), "自分の記録に残る", A.S().hist.entries.slice(-3).map((e) => e.label));
    ok(seen(B).length === 1 && /ブレイン・スラッシュ/.test(seen(B)[0]) && /カードを3枚引き/.test(seen(B)[0]) && !/コスト8以下/.test(seen(B)[0]), "相手の画面に、選んだ文だけが出る", seen(B)); ok(!seen(A).length, "自分の画面には出ない");
    await t.run(9); ok(!seen(B).length, "押さなくても消える"); ok(!t.P.errs.length, "例外なし", t.P.errs[0]); }
  { const t = await kit("pt3", { battle: ["ジージョのトンカチ", F], hand: 0, mana: 3, deck: 15, shield: 2 }), { A, B } = t, w = (s) => A.w.document.querySelectorAll(s);
    A.S().setF({ key: 99001, src: A.z().battle[0], name: "ジージョのトンカチ", kind: "creature", steps: [{ k: "choosew", what: "種族" }], i: 0, sel: [], wait: [] }); await t.run(1);
    const k = w('[data-kana="ら"]')[0]; ok(!!k && w("[data-race]").length > 0, "種族：場などの種族と、五十音のボタンが出る"); if (k) k.click(); await t.run(0.6); const r = w("[data-race]").find((e) => e.textContent === "リキッド・ピープル"); ok(!!r, "「ら」の行から種族を探せる", w("[data-race]").map((e) => e.textContent).slice(0, 12)); if (r) r.click(); await t.run(2.5);
    ok(seen(B).some((x) => /選んだ種族/.test(x) && /リキッド・ピープル/.test(x)), "選んだ種族が相手に出る", seen(B)); ok(!t.P.errs.length, "例外なし（種族）", t.P.errs[0]); }
  { const t = await kit("pt2", { battle: [Q], hand: 0, mana: 3, deck: 15, shield: 2 }), { A, B } = t;
    A.S().queue([A.S().effFor(A.z().battle[0], "creature")]); await t.run(1); A.w.document.querySelectorAll('[data-npk="7"]')[0].click(); await t.run(0.3); A.w.document.querySelectorAll('[data-npk="ok"]')[0].click(); await t.run(2.5);
    ok(seen(B).length === 1 && /宣言した数字/.test(seen(B)[0]) && /7/.test(seen(B)[0]), "数字の宣言も、同じ形で相手に出る", seen(B)); ok(!t.P.errs.length, "例外なし（数字）", t.P.errs[0]); }
}
console.log(ng ? `NG ${ng}` : "すべて OK"); process.exit(ng ? 1 : 0);
