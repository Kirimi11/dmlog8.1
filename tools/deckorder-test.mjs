// デッキの「自分で並べた順」とカード検索の並べ替えのテスト：node tools/deckorder-test.mjs
const D = await import(new URL("../src/deckrules.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const c = (k) => ({ k: String(k), c: ["火"], t: "クリーチャー" });
const cards = [{ n: "A", q: 4 }, { n: "B", q: 2 }, { n: "C", q: 3 }, { n: "D", q: 1 }];
const rows = [{ n: "A", q: 4, c: c(5) }, { n: "B", q: 2, c: c(2) }, { n: "C", q: 3, c: c(3) }, { n: "D", q: 1, c: c(1) }];
const names = (r) => r.map((x) => x.n).join("");
ok(D.DECK_SORTS.some(([k]) => k === "mine"), "並べ替えの選択肢に「自分で並べた順」がある");
ok(names(D.sortDeckRows(rows, "mine", ["C", "A", "D", "B"])) === "CADB", "自分で並べた順はその順");
ok(names(D.sortDeckRows(rows, "mine", ["C", "A"])) === "CABD", "順にないカード（あとで入れた）は、うしろに入れた順");
ok(names(D.sortDeckRows(rows, "mine", undefined)) === "ABCD", "順がなければ入れた順");
ok(names(D.sortDeckRows(rows, "cost", ["C", "A", "D", "B"])) === "DBCA", "コスト順を選べば順は使わない");
ok(names(D.sortDeckRows(rows, "added", ["C"])) === "ABCD", "入れた順はそのまま");
ok(JSON.stringify(D.cleanOrder(["C", "X", "A", "C", 3], cards)) === '["C","A"]', "デッキにない名前・2つ目・文字でないものは消す");
ok(JSON.stringify(D.cleanOrder(null, cards)) === "[]", "順がなくてもこわれない");
const cur = names(D.sortDeckRows(rows, "cost")).split("");
ok(D.moveInOrder(cur, "C", -1).join("") === "DCBA", "見た目（コスト順）から C を前へ1つ");
ok(D.moveInOrder(cur, "A", 1) === null && D.moveInOrder(cur, "D", -1) === null, "端より先へは動かない");
ok(D.moveInOrder(cur, "Z", 1) === null, "ない名前は動かない");
const zone = { D: "gr", B: "main", C: "main", A: "main" };
ok(D.moveInOrder(cur, "B", -1, (a, b) => zone[a] === zone[b]) === null, "別のゾーン（超GR）のカードとは入れかえない");
ok(D.moveInOrder(["B", "D", "C"], "B", 1, (a, b) => zone[a] === zone[b]).join("") === "CDB", "別のゾーンを飛ばして同じゾーンのとなりと入れかえる");
// 動かしてから保存 → 開き直す：同じ並び
const moved = D.moveInOrder(cur, "A", -1);
const saved = D.cleanOrder(moved, cards);
ok(names(D.sortDeckRows(rows, "mine", saved)) === "DBAC", "動かした順を保存して開き直しても同じ並び");
// カード検索の並べ替え
ok(D.searchMode("", 0, "match").active === false, "何も入れず一致度順：候補（よく入力・新しいカード）のまま");
ok(D.moveToInOrder(["A", "B", "C", "D"], "A", "C").join("") === "BCAD", "タップで場所を選ぶ：前のカードを後ろのカードの場所へ（そのうしろに入る）");
ok(D.moveToInOrder(["A", "B", "C", "D"], "D", "B").join("") === "ADBC", "タップで場所を選ぶ：後ろのカードを前のカードの場所へ（そのまえに入る）");
ok(D.moveToInOrder(["A", "B"], "A", "A") === null && D.moveToInOrder(["A", "B"], "A", "Z") === null, "同じカード・ない名前へは動かない");
ok(D.moveToInOrder(["A", "B", "C"], "A", "C", (a, b) => a !== "C") === null, "別のゾーンのカードの場所へは動かない");
for (const s of ["cost", "costDesc", "power", "name", "new", "usage"]) {
  const m = D.searchMode("", 0, s);
  ok(m.active && m.browse, `何も入れず「${s}」：すべてのカードをその順に並べる`);
}
ok(D.searchMode("ボル", 0, "cost").active && !D.searchMode("ボル", 0, "cost").browse, "名前を入れたらふつうの検索");
ok(D.searchMode(" ", 1, "match").active && !D.searchMode("", 1, "new").browse, "条件があればふつうの検索");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
