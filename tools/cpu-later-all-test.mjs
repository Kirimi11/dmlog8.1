// 「すべてあとで答える」のテスト：node tools/cpu-later-all-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const K = "相手：テスト";
const openN = () => C.loadChat().filter((x) => !x.a && !x.skip).length;

ok(C.skipAllChat() === 0, "質問がないときは0件");
C.askCpu({ kind: "noatk", qk: "noatk:t3", q: "3ターン目、攻撃しなかったね。どうして？", keys: [K] });
C.askCpu({ kind: "cpucharge", qk: "cc:1", q: "1ターン目に《A》をマナに置いたけど、それでよかった？", card: "A", cands: [{ n: "A", a: { cost: 2 } }, { n: "B", a: { cost: 5 } }], keys: [K] });
C.askCpu({ kind: "cpuuse", qk: "cu:1", q: "《B》を使ったタイミングは？", card: "B", turn: 3, keys: [K] });
// 1つは答えておく（答えた質問は移さない）
const qa = C.loadChat().find((x) => x.qk === "noatk:t3");
C.answerCpu(qa.id, "", "相手のブロッカーがいたから", { cards: ["A", "B"] });
const n0 = openN();
ok(n0 >= 2, `まだ答えていない質問がある（${n0}件）`);
const before = C.listLater().length;
const n = C.skipAllChat();
ok(n === n0, `移した数を返す（${n}件）`);
ok(openN() === 0, "チャットで答えを待つ質問がなくなる");
const L = C.listLater();
ok(["cc:1", "cu:1"].every((k) => L.some((x) => x.qk === k)), "答えていない質問がすべて「あとで答える」に入る");
ok(!L.some((x) => x.qk === "noatk:t3"), "答えた質問は入らない");
ok(L.length === new Set(L.map((x) => x.id)).size && L.length >= before, "同じ質問が二重に入らない");
ok(C.skipAllChat() === 0, "もう一度押しても何もしない");
C.stockOpenChat();
ok(C.listLater().length === L.length, "閉じても二重にためない");
ok(!C.askCpu({ kind: "cpuuse", qk: "cu:1", q: "同じ質問", keys: [K] }), "移した質問は、もう一度は聞かない");
const it = C.listLater().find((x) => x.qk === "cc:1");
C.answerLater(it.id, "any", "");
ok(!C.listLater().some((x) => x.qk === "cc:1"), "あとで答えられる");
console.log(fail ? `NG ${fail}` : "ALL OK");
