// 今週の Tier1〜2 のサンプル：名前そろえ（tools/tierlists/update.py --selftest）・取り込みと置きかえ（src/tierSamples.js）・public/tier-lists.json の形
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { buildTier, sampleToDeck, sampleName } from "../src/tierSamples.js";

let ng = 0;
const ok = (c, t) => {
  console.log((c ? "OK " : "NG ") + t);
  if (!c) ng++;
};

// 1) 名前そろえ（Python。python3 がない端末では飛ばす）
const py = spawnSync("python3", ["tools/tierlists/update.py", "--selftest"], { encoding: "utf8" });
if (py.error) console.log("（python3 がないので名前そろえのテストは飛ばす）");
else {
  process.stdout.write(py.stdout.split("\n").filter(Boolean).map((l) => l + "\n").join(""));
  ok(py.status === 0, "名前そろえのテストがすべて通る");
}

// 2) 取り込み
const deck = (key, tier, rate, cards) => ({ key, tier, archetype: key.toUpperCase(), rate, cards, from: { place: "優勝", tournament: "テストCS", date: "12/13(日)", url: "https://example.com/t" } });
const A = [{ n: "カードA", q: 4 }, { n: "カードB", q: 36 }];
const B = [{ n: "カードC", q: 40 }];
const w1 = { week: "2026-12-14", format: "original", source: { url: "https://example.com" }, decks: [deck("jokers", 1, 20, A), deck("demonio", 2, 5, B)] };
const r1 = buildTier(w1, { week: "", decks: [] }, "T1");
ok(r1.value.decks.length === 2 && r1.added.length === 2 && !r1.updated.length, "はじめての取り込みで2つ足す");
const j1 = r1.value.decks.find((d) => d.id === "tier_jokers");
ok(j1 && j1.sample === true && j1.name === "【サンプル】Tier1 JOKERS" && j1.format === "original" && j1.week === "2026-12-14" && j1.src === "https://example.com/t", "サンプルの印・名前・フォーマット・元のURL");
ok(r1.value.decks[0].tier === 1, "Tier1 が先");

// 自分で並べた順は、中身が同じなら残す
r1.value.decks[0].order = ["カードB", "カードA"];
const A2 = [{ n: "カードA", q: 3 }, { n: "カードB", q: 36 }, { n: "カードD", q: 1 }];
const w2 = { ...w1, week: "2026-12-21", decks: [deck("jokers", 1, 18, A2), deck("redzone", 1, 15, B)] };
const r2 = buildTier(w2, r1.value, "T2");
const j2 = r2.value.decks.find((d) => d.id === "tier_jokers");
ok(j2 && j2.cards.length === 3 && j2.updatedAt === "T2" && !j2.order, "同じタイプは同じ id のまま中身を新しくする（並びは中身が変わったら捨てる）");
ok(r2.updated.includes("tier_jokers") && r2.added.includes("tier_redzone") && r2.removed.includes("tier_demonio"), "外れたタイプは消し、新しいタイプは足す");
ok(r2.value.decks.length === 2 && !r2.value.decks.some((d) => d.id === "tier_demonio"), "外れたタイプはサンプルに残らない");
const r3 = buildTier({ ...w2, week: "2026-12-28" }, { ...r2.value, decks: r2.value.decks.map((d) => (d.id === "tier_redzone" ? { ...d, order: ["カードC"] } : d)) }, "T3");
const rz = r3.value.decks.find((d) => d.id === "tier_redzone");
ok(rz.order && rz.order[0] === "カードC" && rz.updatedAt === "T2" && !r3.updated.length, "中身が同じ週は並びも更新日もそのまま");

// 自分のデッキとして保存（コピー）
const mine = sampleToDeck(j2, { name: "ぼくのジョーカーズ" }, () => "dl_x");
ok(mine.id === "dl_x" && !mine.sample && !mine.tier && mine.name === "ぼくのジョーカーズ" && mine.cards !== j2.cards && mine.cards.length === 3, "サンプルを保存すると印のない自分のデッキになる（別の id・カードはコピー）");
ok(/元のリスト：https:\/\/example.com\/t/.test(mine.memo), "メモに元のリストのURL");
ok(sampleToDeck(j2, {}, () => "dl_y").name === "JOKERS（サンプルから）", "名前を変えないときは「（サンプルから）」");
ok(sampleName({ tier: 2, archetype: "生徒会" }) === "【サンプル】Tier2 生徒会", "名前の形");

// 3) 今の public/tier-lists.json の形
const real = JSON.parse(fs.readFileSync("public/tier-lists.json", "utf8"));
ok(/^\d{4}-\d{2}-\d{2}$/.test(real.week) && real.source && real.source.url && real.format === "original", "tier-lists.json の週・取り込み元・フォーマット");
ok(Array.isArray(real.decks) && real.decks.length > 0 && real.decks.every((d) => d.key && (d.tier === 1 || d.tier === 2) && d.main === 40), "どのデッキも Tier1〜2・メイン40枚");
const names = new Set(JSON.parse(fs.readFileSync("public/cards.json", "utf8")).map((c) => c.n));
const un = real.decks.flatMap((d) => d.cards.map((x) => x.n)).filter((n) => !names.has(n));
ok(un.length === (real.unresolved || []).length || un.every((n) => (real.unresolved || []).includes(n)), `カード名がアプリのカード名にそろう（そろわない ${un.length}）`);

console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
