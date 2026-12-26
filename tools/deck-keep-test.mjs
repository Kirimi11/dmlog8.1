// 最近消したデッキ・デッキの固定（src/deckKeep.js）：node tools/deck-keep-test.mjs
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const K = await import("../src/deckKeep.js");
const { mergeBoardData, mergeLocalExtra } = await import("../src/importMerge.js");
const { isSyncedKey, mergeValue } = await import("../src/cloud/syncCore.js");
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + JSON.stringify(x)}`); };
const DAY = 86400000, now = Date.now(), ids = (l) => l.map((d) => d.id).join();
const D = (id, ago = 10, n = 40) => ({ id, name: id, cards: n ? [{ n: "a", q: n }] : [], updatedAt: new Date(now - ago * DAY).toISOString() });
const A = D("a"), B = D("b"), C = D("c");
// 消す・戻す
K.trashRemoved([A, B, C], [A, C], now - 2 * DAY);
ok("消すと、最近消したデッキに中身ごと入る", ids(K.trashList([A, C])) === "b" && K.trashList([A, C])[0].d.cards[0].q === 40 && K.trashList([A, C])[0].left === 28, K.trashList([A, C]));
const devA = mem.get(K.TRASH_KEY);
// ほかの端末（B がまだある）・古い書き出しとまとめる
ok("一方の一覧に残っていても、まとめた時に戻らない", ids(K.dropDead(mergeBoardData({ deckLists: [A, C] }, { deckLists: [A, B, C] }).data.deckLists)) === "a,c");
ok("消したあとに別の端末で直したデッキは残す", ids(K.dropDead([A, { ...B, updatedAt: new Date(now - DAY).toISOString() }])) === "a,b");
ok("引き継ぎコードの対象に入り、まとめても印が残る", isSyncedKey(K.TRASH_KEY) && isSyncedKey(K.PIN_KEY) && JSON.parse(mergeValue(K.TRASH_KEY, '{"v":1,"items":{}}', devA)).items.b.s === "del" && JSON.parse(mergeLocalExtra(K.TRASH_KEY, null, devA)).items.b.d.name === "b");
const [B2] = K.revive([B]);
ok("元に戻すと一覧に残り、消したデッキから外れる", ids(K.dropDead([A, B2])) === "a,b" && !K.trashList([A, B2]).length);
ok("戻したあと、消したままの端末とまとめても消えない", K.mergeTrash(devA, mem.get(K.TRASH_KEY)).items.b.s === "back" && ids(K.dropDead([B2], K.mergeTrash(null, devA))) === "b");
// 30日・完全に消す
mem.clear();
K.trashRemoved([A, B, D("e", 1, 0)], [], now - 31 * DAY);
ok("30日たつと中身は消え、印だけ残って戻らない", !K.trashList([]).length && !JSON.stringify(K.loadTrash()).includes("cards") && ids(K.dropDead([D("a", 40), C])) === "c");
mem.clear();
K.trashRemoved([A, D("e", 1, 0)], []);
ok("空のデッキは、戻す一覧に出さない", ids(K.trashList([])) === "a");
const before = mem.get(K.TRASH_KEY);
K.purgeDeck("a", now + 5000);
ok("完全に消すと一覧から消え、ほかの端末の控えとまとめても戻らない", !K.trashList([]).length && !Object.values(K.mergeTrash(mem.get(K.TRASH_KEY), before).items).some((x) => x.d) && !K.dropDead([A]).length);
// 固定
mem.clear();
K.setPinned("c", true, 1); K.setPinned("b", true, 2);
ok("固定した順に先頭へ・ほかの順はそのまま", ids(K.pinSort([A, B, D("d"), C])) === "c,b,a,d" && ids(K.pinSort([A, B], { items: {} })) === "a,b");
const p1 = mem.get(K.PIN_KEY);
K.setPinned("c", false, 3);
ok("外すと元の場所へ・まとめる時は新しいほう", ids(K.pinSort([A, B, C])) === "b,a,c" && K.mergePins(p1, mem.get(K.PIN_KEY)).items.c.on === false && JSON.parse(mergeLocalExtra(K.PIN_KEY, mem.get(K.PIN_KEY), p1)).items.c.on === false);
ok("こわれた値でも止まらない", K.pinSort([A], K.mergePins("x{", null)).length === 1 && Object.keys(K.mergeTrash("[]", "{}").items).length === 0);
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
