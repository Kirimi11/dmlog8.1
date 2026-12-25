// サンプルリスト：デッキ機能を開いた端末ぜんぶに届く（src/tierSamples.js・cards.jsx・BattleRecord.jsx）
import fs from "node:fs";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = globalThis;
globalThis.dispatchEvent = () => {};
let gemini = 0; // Gemini など、サンプルのファイル以外への通信の回数
const file = JSON.parse(fs.readFileSync("public/tier-lists.json", "utf8"));
let data = file;
let reads = 0;
globalThis.fetch = async (u) => {
  if (String(u) === "/tier-lists.json") return reads++, { ok: true, json: async () => JSON.parse(JSON.stringify(data)) };
  gemini++;
  throw new Error("no net");
};
const { importTier, loadTier, syncTierProfiles, TIER_KEY } = await import("../src/tierSamples.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 20)); return f(); };

// 1) デッキ機能だけの端末
mem.set("dmlog_deck_on", "1");
mem.set("deck_lists", '[{"id":"dl_1","name":"自分のデッキ","cards":[]}]');
mem.set("dmlog_gemini_key", "dummy");
const r1 = await importTier();
ok(r1.ok && r1.changed && r1.count === file.decks.length, `何もしなくても今週の${file.decks.length}件が入る`);
await until(() => loadTier().loopAt);
const t1 = loadTier();
ok(t1.noLearn && t1.decks.length === file.decks.length, "学ばない印つきで保存");
ok(gemini === 0 && reads === 1, "Gemini は呼ばない（同じファイルを1回読むだけ）");
ok(!mem.has("dmlog_cpu_proposals"), "改善の提案は出さない");
ok(!t1.decks.some((d) => /ユーザー/.test(d.loopSrc || "")), "ループの出どころに持ち主のことを書かない");
ok(mem.get("deck_lists") === '[{"id":"dl_1","name":"自分のデッキ","cards":[]}]', "自分のデッキは変わらない");
const at = t1.loopAt;
await importTier();
await new Promise((r) => setTimeout(r, 60));
ok(loadTier().loopAt === at, "同じ週は取り込み直さない");
// 次の週
data = { ...file, week: "2099-01-05", decks: file.decks.slice(1) };
const r2 = await importTier();
ok(r2.changed && r2.week === "2099-01-05" && loadTier().decks.length === file.decks.length - 1, "次の週は新しいリストに置きかわる");
await until(() => loadTier().loopAt);
// 2) あとで実験機能を開いた：印が消えて今までどおり学ぶ
mem.set("dmlog_lab", "1");
await importTier();
ok(await until(() => loadTier().loopAt && !loadTier().noLearn), "実験機能を開いたら、同じ週でも学ぶ");
// 3) 画面の条件
const br = fs.readFileSync("src/BattleRecord.jsx", "utf8");
const cj = fs.readFileSync("src/cards.jsx", "utf8");
ok(/if \(!deckOk\) return undefined;\s+let alive = true;\s+let timer = null;\s+importTier\(\)/.test(br), "起動時の取り込みはデッキ機能の端末だけ（開いていない端末は読まない）");
ok(cj.includes("sampleTabOn = deckOn() &&") && !/labOn\(\) \? loadTier/.test(cj), "サンプルリストのタブはデッキ機能の端末ぜんぶ");
ok(/if \(!labOk \|\| !globalDataReady\) return undefined;\s+const run = \(\) => \{\s+const r = syncTierProfiles/.test(br), "相手デッキ図鑑へ入れるのは今までどおり実験機能だけ");
// 4) 自分のデッキリストを付けた図鑑のデッキは、毎週の取り込みで上書きしない
const d0 = loadTier().decks[0];
const own = { id: "p", deckType: d0.archetype, tierKey: d0.id, deckListId: "dl_1", cards: [{ n: "自分のカード", q: 40 }] };
ok(syncTierProfiles([own], loadTier()).next[0].cards[0].n === "自分のカード", "自分のリストを付けた図鑑のデッキは上書きしない");
ok(TIER_KEY === "dmlog_tier_samples", "置き場所は前と同じ（今あるサンプルはそのまま）");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
