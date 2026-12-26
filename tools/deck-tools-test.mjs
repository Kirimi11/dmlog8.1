// デッキの道具（デッキを比べる・検索のかんたん条件）のテスト：node tools/deck-tools-test.mjs
const D = await import(new URL("../src/deckTools.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const a = [{ n: "A", q: 4 }, { n: "B", q: 2 }, { n: "C", q: 4 }, { n: "E", q: 1 }, { n: "E", q: 1 }];
const b = [{ n: "A", q: 4 }, { n: "B", q: 4 }, { n: "D", q: 3 }];
const d = D.deckDiff(a, b);
ok(d.same === 1, "同じ枚数のカードは1種類（A）");
ok(JSON.stringify(d.moreA) === JSON.stringify([{ n: "C", a: 4, b: 0 }, { n: "E", a: 2, b: 0 }]), "a のほうが多い：C（差4）→ E（同名2行は足す）");
ok(JSON.stringify(d.moreB) === JSON.stringify([{ n: "D", a: 0, b: 3 }, { n: "B", a: 2, b: 4 }]), "b のほうが多い：D（差3）→ B（差2）");
ok(d.totalA === 12 && d.totalB === 11, "合計枚数");
const e = D.deckDiff([], null);
ok(e.moreA.length === 0 && e.moreB.length === 0 && e.same === 0 && e.totalA === 0, "空のデッキでもこわれない");
ok(D.deckDiff(a, a).moreA.length === 0 && D.deckDiff(a, a).same === 4, "同じデッキは差なし");
ok(JSON.stringify(D.toggleQuickCost("", "", "3")) === '["3","3"]', "コスト3を押すと3〜3");
ok(JSON.stringify(D.toggleQuickCost("3", "3", "3")) === '["",""]', "もう一度押すと外す");
ok(JSON.stringify(D.toggleQuickCost("3", "3", "7+")) === '["7",""]', "7+ は7以上");
ok(D.quickCostOn("7", "", "7+") && !D.quickCostOn("7", "7", "7+") && !D.quickCostOn("2", "5", "2"), "押されているかの判定（範囲の指定は押されていない）");
// 前の保存（prev）
const old = { id: "x", name: "旧", cards: [{ n: "A", q: 4 }], updatedAt: "2026-12-01T00:00:00.000Z" };
const e1 = D.withPrev(old, { id: "x", name: "新", cards: [{ n: "A", q: 3 }, { n: "B", q: 1 }], updatedAt: "2026-12-02T00:00:00.000Z" });
ok(e1.prev && e1.prev.name === "旧" && JSON.stringify(e1.prev.cards) === '[{"n":"A","q":4}]' && e1.prev.savedAt === old.updatedAt, "カードが変わったら直す前の中身を prev に残す");
ok(!e1.prev.prev, "残すのは1つ前だけ（prev の中に prev を入れない）");
const e2 = D.withPrev(e1, { ...e1, prev: undefined, name: "名前だけ変更" });
ok(e2.prev === e1.prev, "カードが同じなら前の prev を引きつぐ");
ok(!D.withPrev(null, { id: "y", cards: [] }).prev, "新しいデッキには prev なし");
ok(!D.withPrev(old, { ...old, name: "x" }).prev, "前の保存がなく中身も同じなら prev なし");
const M = await import(new URL("../src/importMerge.js", import.meta.url).href);
const m = M.mergeBoardData({ deckLists: [old] }, { deckLists: [e1] });
ok(m.data.deckLists && m.data.deckLists[0].prev && m.data.deckLists[0].prev.name === "旧", "書き出し→読み込み（まとめる）でも prev が残る");

// フォーマットの自動分類（deckrules.js の autoFormat）
{
  const R = await import(new URL("../src/deckrules.js", import.meta.url).href);
  const zones = { サイキ: "hyper", GR: "gr", 禁断: "special" };
  const regs = { プレ: "premium", 殿: "hall" };
  const opt = { zoneOf: (n) => zones[n] || "main", regOf: (n) => regs[n] || null, combos: [["コA", "コB"]] };
  const f = (cs) => R.autoFormat(cs.map(([n, q]) => ({ n, q })), opt);
  ok(f([["ふつう", 40]]) === "original", "外のゾーンがなく違反もない → オリジナル");
  ok(f([["ふつう", 40], ["サイキ", 2]]) === "advance" && f([["ふつう", 40], ["GR", 12]]) === "advance" && f([["ふつう", 40], ["禁断", 1]]) === "advance", "超次元・超GR・ゲーム開始時のカード → アドバンス");
  ok(f([["ふつう", 39], ["殿", 1]]) === "original" && f([["ふつう", 38], ["殿", 2]]) === "zero", "殿堂入りは1枚ならそのまま、2枚で殿堂ゼロ");
  ok(f([["ふつう", 39], ["プレ", 1], ["サイキ", 2]]) === "zero", "プレミアム殿堂が入れば外のゾーンがあっても殿堂ゼロ（違反が先）");
  ok(f([["コA", 1], ["コB", 1]]) === "zero" && f([["コA", 1]]) === "original", "プレミアム殿堂コンビがそろうと殿堂ゼロ");
  ok(/プレミアム殿堂/.test(R.autoFormatReason([{ n: "プレ", q: 1 }], opt)), "理由の一言");
}
console.log(fail ? `NG ${fail}件` : "ALL OK");
process.exit(fail ? 1 : 0);

// ---- 空のデッキを残さない（2026-12-26） ----
{
  const { dropNewEmpty, deckCount } = await import("../src/deckTools.js");
  const c = (n) => [{ n: "a", q: n }];
  const prev = [{ id: "x", cards: c(40) }, { id: "old0", cards: [] }];
  const ids = (l) => l.map((d) => d.id).join();
  const chk = (t, v) => { if (!v) process.exitCode = 1; console.log(`${v ? "OK" : "NG"} ${t}`); };
  chk("新しい空のデッキは入れない", ids(dropNewEmpty(prev, [{ id: "n", cards: [] }, ...prev])) === "x,old0" && ids(dropNewEmpty(prev, [{ id: "n" }, { id: "m", cards: [{ n: "a", q: 0 }] }, ...prev])) === "x,old0");
  chk("1枚でも入っていれば入れる", ids(dropNewEmpty(prev, [{ id: "n", cards: c(1) }, ...prev])) === "n,x,old0" && deckCount({ cards: c(1) }) === 1);
  chk("前からあるデッキは、空にしても・もともと空でも残す", ids(dropNewEmpty(prev, [{ id: "x", cards: [] }, prev[1]])) === "x,old0");
}
