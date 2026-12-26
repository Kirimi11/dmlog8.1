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
console.log(`ideas：OK ${ok} / NG ${ng}`);
process.exit(ng ? 1 : 0);
