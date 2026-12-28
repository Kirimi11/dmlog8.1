// 今週の Tier1〜2 のサンプル：名前そろえ（tools/tierlists/update.py --selftest）・取り込みと置きかえ（src/tierSamples.js）・public/tier-lists.json の形
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { buildTier, sampleToDeck, sampleName, syncTierProfiles, tierHidden } from "../src/tierSamples.js";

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

// どの週のリストか（使用率のグラフと同じ週）
{
  const inW = { ...deck("a", 1, 20, A), from: { place: "優勝", date: "12/26(土)", inWeek: true } };
  const outW = { ...deck("b", 2, 5, B), from: { place: "優勝", date: "12/20(日)", inWeek: false } };
  const v = buildTier({ week: "2026-12-29", statsWeek: "2026-12-21", statsPeriod: "12/21〜12/27", decks: [inW, outW] }, { week: "", decks: [] }).value;
  ok(v.statsWeek === "2026-12-21" && v.statsPeriod === "12/21〜12/27" && !/その前後/.test(v.decks[0].memo) && /この週に合うリストがない/.test(v.decks[1].memo), "サンプルに週を残し、週の外のリストには一言付ける");
  ok(r1.value.statsPeriod === "", "週の印がない前のファイルもそのまま読める");
}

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

// 4) 相手デッキ図鑑へ入れる（syncTierProfiles）
{
  let n = 0;
  const id = () => `dp_t${++n}`;
  const mine = { id: "dp_me", deckType: "DEMONIO", finish: "メモ", cards: [] }; // 自分で作った同じ名前のデッキ（カードなし）
  const own = { id: "dp_own", deckType: "REDZONE", cards: [{ n: "自分のカード", q: 40 }] }; // 自分でリストを付けたもの
  const s1 = syncTierProfiles([mine, own], r1.value, id);
  const j = s1.next.find((p) => p.tierKey === "tier_jokers");
  ok(s1.changed && s1.added === 1 && j && j.tierAuto && j.deckType === "JOKERS" && j.cards.length === 2, "図鑑に無いデッキタイプは新しく作る（自動の印）");
  const m = s1.next.find((p) => p.id === "dp_me");
  ok(m.tierKey === "tier_demonio" && m.cards.length === 1 && m.finish === "メモ" && !m.tierAuto, "同じ名前でカードの無い自分の図鑑のデッキにはリストを入れる（メモは残す）");
  ok(syncTierProfiles(s1.next, r1.value, id).changed === false, "同じ週をもう一度入れても変わらない");
  const s2 = syncTierProfiles(s1.next, r2.value, id);
  const j2b = s2.next.find((p) => p.tierKey === "tier_jokers");
  ok(j2b.id === j.id && j2b.cards.length === 3, "中身が変わったら同じ図鑑のデッキを新しいリストに置きかえる");
  ok(s2.next.find((p) => p.id === "dp_own").cards[0].n === "自分のカード" && s2.next.some((p) => p.tierKey === "tier_redzone" && p.tierAuto), "自分でリストを付けた図鑑のデッキは変えない（別に作る）");
  const m2 = s2.next.find((p) => p.id === "dp_me");
  ok(m2.tierOut && !tierHidden(m2), "Tier外に落ちたら印を付けるが、自分で作った図鑑のデッキは出したまま");
  const s3 = syncTierProfiles(s2.next.map((p) => (p.tierKey === "tier_jokers" ? { ...p, finish: "書いたメモ" } : p)), { week: "2027-01-04", decks: r1.value.decks.filter((d) => d.id === "tier_demonio") }, id);
  const j3 = s3.next.find((p) => p.tierKey === "tier_jokers");
  ok(tierHidden(j3) && j3.finish === "書いたメモ" && s3.next.length === s2.next.length, "自動で作ったものはTier外で隠す（消さない・メモは残る）");
  ok(!s3.next.find((p) => p.id === "dp_me").tierOut, "また Tier に入れば印を外す");
  ok(syncTierProfiles([mine], { week: "", decks: [] }).changed === false, "サンプルが空の時は何もしない");
}

// 3) 今の public/tier-lists.json の形
const real = JSON.parse(fs.readFileSync("public/tier-lists.json", "utf8"));
ok(/^\d{4}-\d{2}-\d{2}$/.test(real.week) && real.source && real.source.url && real.format === "original", "tier-lists.json の週・取り込み元・フォーマット");
ok(Array.isArray(real.decks) && real.decks.length > 0 && real.decks.every((d) => d.key && (d.tier === 1 || d.tier === 2) && d.main === 40), "どのデッキも Tier1〜2・メイン40枚");
const names = new Set(JSON.parse(fs.readFileSync("public/cards.json", "utf8")).map((c) => c.n));
const un = real.decks.flatMap((d) => d.cards.map((x) => x.n)).filter((n) => !names.has(n));
ok(un.length === (real.unresolved || []).length || un.every((n) => (real.unresolved || []).includes(n)), `カード名がアプリのカード名にそろう（そろわない ${un.length}）`);

console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
