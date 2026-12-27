// 改善の案（src/ideas/）の計算の部分。名前と日付は全部作り物。案を取り消してファイルがなくなった分は飛ばす。実行: node tools/ideas-test.mjs
import fs from "node:fs";
let ok = 0, ng = 0;
const t = (n, c) => (c ? ok++ : (ng++, console.log("NG", n)));
const has = (f) => fs.existsSync(new URL("../src/ideas/" + f, import.meta.url));
const load = (f) => import("../src/ideas/" + f);
const M = (o) => ({ id: "x", opponent: "", opponentDeck: "", myDeck: "", tournament: "", turnOrder: "first", result: "win", note: "", date: "2026-05-05T03:00:00.000Z", ...o });
if (has("matchSearch.js")) {
  const { matchHit } = await load("matchSearch.js");
  const m = M({ opponentDeck: "ミホンデッキ", tournament: "見本大会", note: "惜しい" });
  t("1 ひらがな", matchHit(m, "みほんでっき"));
  t("1 2語", matchHit(m, "見本大会　ミホンデッキ"));
  t("1 合わない", !matchHit(m, "見本大会 青デッキ"));
  t("1 空", matchHit(m, "  "));
}
if (has("recentNames.js")) {
  const { recentFirst } = await load("recentNames.js");
  const old = Array.from({ length: 80 }, () => M({ opponentDeck: "昔", date: "2026-01-01T00:00:00Z" }));
  const now = Array.from({ length: 60 }, (_, i) => M({ opponentDeck: i < 40 ? "今A" : "今B", date: "2026-05-01T00:00:00Z" }));
  t("5 順番", recentFirst([...old, ...now], "opponentDeck", ["昔", "今B", "今A"]).join() === "今A,今B,昔");
}
if (has("resultText.js")) {
  const { resultText } = await load("resultText.js");
  const s = resultText({ name: "見本大会", date: "2026-05-05", win: 1, lose: 1, draw: 0 }, [M({ opponent: "見本の人", opponentDeck: "B", result: "lose", turnOrder: "second", date: "2026-05-05T03:02:00Z", myDeck: "見本A" }), M({ opponentDeck: "A", myDeck: "見本A", date: "2026-05-05T03:01:00Z" })], { rank: 2, participants: 64 });
  t("18 文", s === "5/5 見本大会 2位（64人）\n使用 見本A 1勝1敗\n1. ○ A（先）\n2. ● B（後）");
  t("18 相手の名前を入れない", !s.includes("見本の人"));
}
if (has("deckRecord.js")) {
  const { deckRecord } = await load("deckRecord.js");
  const r = deckRecord({ id: "d1", name: "ミホンデッキ" }, [M({ myDeck: "ミホンデッキ" }), M({ myDeck: "ミホンデッキ", result: "lose" }), M({ myDeck: "ミホンデッキ", myDeckList: { id: "d2" } }), M({ myDeck: "別", myDeckList: { id: "d1" } })]);
  t("21 数", r.n === 3 && r.w === 2 && r.l === 1 && r.r === 67);
}
if (has("handSort.js")) {
  const { sortHand } = await load("handSort.js");
  const st = { cards: { 1: { n: "あ", c: { k: "5" } }, 2: { n: "い", c: { k: "2" } }, 3: { n: "う", c: { k: "∞" } } } };
  const ids = [1, 3, 2];
  t("34 順", sortHand(ids, st, { handSort: true }).join() === "2,1,3" && ids.join() === "1,3,2");
  t("34 切", sortHand(ids, st, {}) === ids);
}
if (has("swipe.js")) {
  const { swipeX } = await load("swipe.js");
  const out = [], s = swipeX((d) => out.push(d));
  const go = (dx, dy) => (s.onTouchStart({ touches: [{ clientX: 200, clientY: 200 }] }), s.onTouchEnd({ changedTouches: [{ clientX: 200 + dx, clientY: 200 + dy }] }));
  go(-90, 5), go(90, 5), go(-90, 90), go(10, 0);
  t("33 向き", out.join() === "1,-1");
}
if (has("cpuPractice.js")) {
  const { practiceList, wantCpu, takeWant, practising } = await load("cpuPractice.js");
  const L = (id, name, q = 40, o = {}) => ({ id, name, cards: [{ n: "A", q }], ...o });
  const o = { lists: [L("a", "見本デッキ"), L("b", "少ない", 10)], profiles: [{ deckType: "図鑑の名前", deckListId: "a" }], tier: [{ ...L("t", ""), archetype: "青黒見本" }] };
  t("40 名前", practiceList("見本デッキ", o)?.id === "a" && practiceList("図鑑の名前", o)?.id === "a" && practiceList("青黒見本", o)?.id === "t");
  t("40 ない", practiceList("少ない", o) === null && practiceList("", o) === null && practiceList("まったく別", o) === null);
  wantCpu("a");
  t("40 1回だけ", takeWant() === "list:a" && practising("list:a") && takeWant() === "" && !practising("list:a"));
}
if (has("deckVers.js")) {
  const { addVers, versionRows, mergeVers, diffCards } = await load("deckVers.js");
  const D = (a, b) => ({ id: "d", name: "見本デッキ", cards: [{ n: "A", q: a }, { n: "B", q: b }] }), H = 3600e3, t0 = Date.parse("2026-05-10T00:00:00Z");
  const old = D(20, 20), mid = D(20, 19), nw = D(21, 19), nx = D(22, 18);
  const m = [M({ myDeck: "見本デッキ", date: "2026-05-01T00:00:00Z" }), M({ myDeck: "見本デッキ", date: "2026-05-02T00:00:00Z", result: "lose" }), M({ myDeck: "見本デッキ", date: "2026-05-20T00:00:00Z" })];
  let v = addVers({}, [old], [mid], m, t0);
  v = addVers(v, [mid], [nw], m, t0 + 1000);
  t("41 1枚ずつ", v.d.length === 2 && v.d[0].at === 0);
  v = addVers(v, [nw], [nx], m.slice(0, 2), t0 + H);
  t("41 続けて直す", v.d.length === 2 && v.d[1].cards[0].q === 22);
  const r = versionRows(nx, m, v);
  t("41 前と後", r.length === 2 && r[0].now && r[0].w === 1 && r[0].l === 0 && r[1].w === 1 && r[1].l === 1 && r[1].r === 50);
  t("41 違い", r[0].diff.map((x) => x.n + x.d).join() === "A2,B-2" && diffCards([], []).length === 0);
  const s = versionRows(nx, [...m, M({ myDeckList: { id: "d", cards: old.cards }, date: "2026-05-21T00:00:00Z", result: "lose" })], v);
  t("41 付けたリスト", s[1].l === 2 && s[0].w === 1);
  t("41 変わらない時", addVers(v, [nx], [{ ...nx, name: "x" }], m) === v && mergeVers(v, v).d.length === 2);
}
if (has("monthSum.js")) {
  const { monthSum } = await load("monthSum.js");
  const at = (d, o) => M({ date: new Date(2026, 4, d, 12).toISOString(), tournament: "見本大会", myDeck: "見本A", opponentDeck: "青", opponent: "見本の人", ...o });
  const s = monthSum([at(5), at(5, { result: "lose", turnOrder: "second" }), at(6, { result: "draw", tournament: "" }), at(6, { opponentDeck: "赤" }), at(5, { date: new Date(2026, 5, 1).toISOString() })], [{ tournament: "見本大会", date: "2026-05-05", rank: 2 }, { tournament: "別", date: "2026-05-09", rank: "8" }, { tournament: "別", date: "2026-06-09", rank: 1 }], 2026, 4);
  t("42 数", s.n === 4 && s.w === 2 && s.l === 1 && s.d === 1 && s.r === 67 && s.events === 3);
  t("42 入賞とデッキ", s.medals.map((m) => m[1]).join() === "0,1,0,1" && s.opp[0].name === "青" && s.opp[0].n === 3 && !JSON.stringify(s).includes("見本の人"));
}
if (has("bulk.js")) {
  const { applyBulk, undoBulk, nameList, groupsOf } = await load("bulk.js");
  const at = (id, d, o) => M({ id, date: new Date(2026, 4, d, 12).toISOString(), tournament: "見本大会", myDeck: "見本デツキ", ...o });
  const matches = [at("a", 5), at("b", 5), at("c", 6), at("d", 6, { myDeck: "" })];
  const points = [{ id: "p", tournament: "見本大会", date: "2026-05-05" }, { id: "q", tournament: "見本大会", date: "2026-05-06" }], photos = { "見本大会__2026-05-05": [{ id: "x" }] }, S = { matches, points, photos };
  t("44 名前", JSON.stringify(nameList(matches, "myDeck")) === '[{"name":"見本デツキ","n":3},{"name":"","n":1}]' && groupsOf(matches, "myDeck", "見本デツキ").map((g) => g.l.length).join() === "1,2");
  const r = applyBulk(S, { field: "myDeck", ids: ["a", "c"], to: " 見本デッキ " });
  t("44 デッキ", r.matches.map((m) => m.myDeck).join() === "見本デッキ,見本デツキ,見本デッキ," && r.points === points && r.photos === photos);
  const u = applyBulk(S, { field: "tournament", ids: ["a", "b", "c"], to: "新大会" });
  t("44 大会", u.points.map((p) => p.tournament).join() === "新大会,見本大会" && u.photos["新大会__2026-05-05"].length === 1 && !u.photos["見本大会__2026-05-05"]);
  const z = undoBulk(u, u.undo);
  t("44 元に戻す", z.n === 3 && JSON.stringify([z.matches, z.points, z.photos]) === JSON.stringify([matches, points, photos]));
  t("44 手で直した分は残す", undoBulk({ ...r, matches: r.matches.map((m) => (m.id === "a" ? { ...m, myDeck: "手" } : m)) }, r.undo).matches[0].myDeck === "手");
  t("44 空は直さない", applyBulk(S, { field: "myDeck", ids: ["a"], to: " " }) === null);
}
if (has("preTour.js")) {
  const { preRows, totalRate, guardCards } = await load("preTour.js");
  const dist = [{ name: "青", share: 0.3 }, { name: "赤", share: 0.1 }], rate = (a, b) => (b === "青" ? 40 : 80);
  const r = preRows({ dist, my: "見本A", rate, matches: [M({ myDeck: "見本A", opponentDeck: "青" }), M({ myDeck: "見本A", opponentDeck: "青", result: "lose", turnOrder: "second", note: "x #色事故", keyCards: ["カ"] }), M({ myDeck: "見本B", opponentDeck: "青", result: "lose", note: "#色事故 #相性" })] });
  t("48 行", r.length === 2 && r[0].w === 1 && r[0].l === 1 && r[0].second.l === 1 && r[0].why[0] === "色事故" && r[0].keys[0] === "カ" && r[1].w === 0);
  t("48 全体", Math.round(totalRate({ dist, my: "見本A", rate })) === 50);
  const e = { あ: "S・トリガー（説明）", い: "このクリーチャーが出た時（S・トリガーではない）、その「S・トリガー」は使えない", う: "G・ストライク" };
  t("48 受け札", guardCards([{ n: "あ", q: 2 }, { n: "い", q: 4 }, { n: "う", q: 3 }], (n) => e[n]).map((x) => x.n).join("") === "うあ");
}
console.log(`ideas：OK ${ok} / NG ${ng}`);
process.exit(ng ? 1 : 0);
