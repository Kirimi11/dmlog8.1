// お手本モード（cpuDemo.js）と、ふつうの考え方の直し（マナ・使う順番・攻撃・ブロック）のテスト：node tools/cpu-demo-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const D = await import(new URL("../src/cpuDemo.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
const K = "相手：お手本テスト";

// ---- ログの読み取り ----
ok(D.classifyDemo("《アクア・ハルカス》を手札からマナゾーンへ").act === "charge", "マナに置いたログ");
ok(D.classifyDemo("《ボルシャック・ドラゴン》を召喚で使う（6マナ）").act === "use" || D.classifyDemo("《ボルシャック・ドラゴン》を使う").act === "use", "使ったログ");
ok(D.classifyDemo("《ボルシャック・ドラゴン》で相手のクリーチャー《X》を攻撃").tgt === "cr", "クリーチャーへの攻撃");
ok(D.classifyDemo("《A》で相手プレイヤーを攻撃").tgt === "pl", "プレイヤーへの攻撃");
ok(D.classifyDemo("3ターン目を終了").act === "end", "ターン終了");
ok(D.classifyDemo("S・トリガー：《A》を使う") === null, "S・トリガーはお手本に数えない");

// ---- 1. マナ：お手本どおりのカードを置く（似た場面で） ----
const hand = [
  { id: 1, n: "大型ドラゴン", cost: 7, civ: ["火"], tags: { creature: 1 } },
  { id: 2, n: "水のドロー", cost: 3, civ: ["水"], tags: { spell: 1, draw: 1 } },
  { id: 3, n: "自然ブースト", cost: 2, civ: ["自然"], tags: { spell: 1, boost: 1 }, playable: true },
];
const sit = { turn: 2, mana: 1, hand: 5, shield: 5, oshield: 5 };
const before = C.pickCharge(hand, null, 2, { ...sit, ex: [] }).n;
const id1 = C.recordDemo([K], { act: "charge", n: "水のドロー", t: 2, card: { n: "水のドロー", civ: ["水"], cost: 3, tags: ["spell", "draw"] }, others: [{ n: "大型ドラゴン" }, { n: "自然ブースト" }], sit });
const ex = C.loadExamples(K);
ok(ex.some((e) => e.demo === id1 && e.act === "charge" && e.v > 0 && e.w >= 2), "お手本は強め（w=2）の例になる");
const after = C.pickCharge(hand, null, 2, { ...sit, ex }).n;
console.log(`   お手本の前：${before} → 後：${after}`);
ok(after === "水のドロー", "似た場面では、お手本と同じカードをマナに置く");
// 理由「色が必要」：似たカード（マナにない文明）にも広げる
const r1 = C.answerDemo(id1, "civ", "", { keys: [K] });
console.log("   返事:", r1);
ok(/わかった/.test(r1) && /文明/.test(r1), "理由のボタンに「わかった：〜」と返す");
const ex2 = C.loadExamples(K);
ok(ex2.some((e) => e.gen === "civNeed" && e.demo === id1), "「色が必要」は、マナにない文明のカード全部に広げる");
const hand2 = [{ id: 4, n: "光のカード", cost: 4, civ: ["光"], newCiv: 1, tags: {} }, { id: 5, n: "火の軽いの", cost: 4, civ: ["火"], tags: {} }];
ok(C.pickCharge(hand2, null, 2, { ...sit, ex: ex2 }).n === "光のカード", "知らないカードでも、マナにない文明ならマナに置く");
ok(JSON.parse(mem.dmlog_cpu_chat || "[]").some((x) => x.kind === "teach" && /わかった/.test(x.reply || "")), "チャットに「わかった」を出す");

// ---- 2. 使う順番：お手本の順番（A のあとに B） ----
const cards = [{ id: 1, n: "準備A", cost: 2, tags: { creature: 1 }, playable: true }, { id: 2, n: "本命B", cost: 3, tags: { creature: 1 }, playable: true }];
C.recordDemo([K], { act: "use", n: "準備A", t: 3, card: { n: "準備A", cost: 2, tags: ["creature"] }, seq: "", sit: { turn: 3, mana: 5 } });
C.recordDemo([K], { act: "use", n: "本命B", t: 3, card: { n: "本命B", cost: 3, tags: ["creature"] }, seq: "準備A", sit: { turn: 3, mana: 5 } });
const ex3 = C.loadExamples(K);
ok(C.pickUse(cards, null, 3, [], { turn: 3, mana: 5, ex: ex3 }).n === "準備A", "はじめは、お手本ではじめに使ったカード（コストが小さくても）");
ok(C.pickUse(cards.slice(1), null, 3, ["準備A"], { turn: 3, mana: 5, ex: ex3 }).n === "本命B", "そのあとに本命");

// ---- 3. 攻撃しない・ブロックしない のお手本が効く ----
const atkCtx = { turn: 4, oshield: 5, oblk: 0, oboard: 1, omax: 3000, board: 1, shield: 5 };
const g0 = C.aggression(null, { ...atkCtx, ex: [] });
const id2 = C.recordDemo([K], { act: "noatk", n: "", t: 4, sit: atkCtx });
C.answerDemo(id2, "fear", "", { keys: [K] });
const g1 = C.aggression(null, { ...atkCtx, ex: C.loadExamples(K), pol: C.loadPolicies(K) });
ok(g1 < g0, `攻撃しなかったお手本で、似た場面では攻撃しにくく（${g0}→${g1}）`);
const bctx = { turn: 5, shield: 4, oboard: 1 };
const b0 = C.blockRate(null, { ...bctx, ex: [] });
C.recordDemo([K], { act: "noblk", n: "", t: 5, sit: bctx });
const b1 = C.blockRate(null, { ...bctx, ex: C.loadExamples(K) });
ok(b1 < b0, `ブロックしなかったお手本で、ブロックしにくく（${b0}→${b1}）`);
// 攻撃先：クリーチャーを攻撃したお手本
const cr0 = C.creatureRate(null, { ...atkCtx, ex: [] });
C.recordDemo([K], { act: "atk", n: "A", t: 4, tgt: "cr", sit: atkCtx });
ok(C.creatureRate(null, { ...atkCtx, ex: C.loadExamples(K) }) > cr0, "クリーチャーを攻撃したお手本で、クリーチャーを狙いやすく");

// ---- 4. 覚えたことの一覧・消す・書き出し/読み込み ----
const ls = C.listDemos([K]);
ok(ls.length >= 5 && ls.some((x) => /理由：色が必要/.test(x.sub)), "覚えたことにお手本が出る（理由つき）");
C.forgetTaught(id2);
ok(!C.listDemos([K]).some((x) => x.id === id2) && !C.loadPolicies(K).some((x) => x.demo === id2), "お手本を消すと、その理由の方針も消える");
const dump = C.exportCpuData([K]);
for (const k of Object.keys(mem)) delete mem[k];
C.importCpuData(dump);
ok(C.listDemos([K]).length === ls.length - 1, "書き出し・読み込みでお手本が残る");
C.importCpuData(dump);
ok(C.listDemos([K]).length === ls.length - 1, "同じものを2回読み込んでも、お手本は増えない");

// ---- 5. ふつうの考え方（教える前から） ----
// 5a. 手札で1枚だけの切り札は、重なっているカードがあれば置かない
const h5 = [{ id: 1, n: "切り札", cost: 8, tags: { creature: 1 } }, { id: 2, n: "ふつう", cost: 3, dup: 1, tags: { creature: 1 } }, { id: 3, n: "ふつう", cost: 3, dup: 1, tags: { creature: 1 } }];
ok(C.pickCharge(h5, null, 2, { turn: 2, mana: 1, deck: { roles: { 切り札: "fin" }, dq: {} } }).n === "ふつう", "1枚だけの切り札より、重なっているカードをマナに置く");
// 5b. 序盤はマナにない文明のカードを置く
const h6 = [{ id: 1, n: "火A", cost: 4, civ: ["火"], tags: {} }, { id: 2, n: "水B", cost: 4, civ: ["水"], newCiv: 1, tags: {} }];
ok(C.pickCharge(h6, null, 2, { turn: 2, mana: 1 }).n === "水B", "序盤は、マナにない文明のカードをマナに置く");
// 5c. マナを使い切る順番（5マナ：3+2 を 4 より先に…いちばん使い切れる組み合わせ）
const h7 = [{ id: 1, n: "4コスト", cost: 4, tags: {}, playable: true }, { id: 2, n: "3コスト", cost: 3, tags: {}, playable: true }, { id: 3, n: "2コスト", cost: 2, tags: {}, playable: true }];
ok(["3コスト", "2コスト"].includes(C.pickUse(h7, null, 5, [], { free: 5 }).n), "5マナなら 3+2 で使い切る");
// 5d. 自分より大きいブロッカーには攻撃しない・とどめはする
ok(C.suicideAtk({ oblk: 1, oblkP: 6000 }, 3000) === true, "大きいブロッカーへの攻撃は負けるだけ");
ok(C.suicideAtk({ oblk: 1, oblkP: 6000, lethal: true }, 3000) === false, "とどめをさせるなら攻撃する");
ok(C.attackEdge(null, { oshield: 4, oblk: 1, oblkP: 6000, oboard: 1, omax: 6000, board: 1, shield: 5 }, { p: 3000 }) === 0, "攻撃しない（くせより先）");
ok(C.attackEdge(null, { lethal: true, oshield: 1, oblk: 1, oblkP: 9000 }, { p: 1000 }) === 1, "とどめは飛ばさない");
// 5e. ブロック：とどめは必ず・生き残るならする・負けるだけならしない
ok(C.blockEdge(null, { shield: 0 }, { ap: 9000, bp: 1000, target: "player" }) === 1, "とどめの攻撃はかならずブロック");
ok(C.blockEdge(null, { shield: 4, oboard: 1 }, { ap: 3000, bp: 5000, target: "player", breaks: 1 }) >= 0.8, "生き残るならブロック");
ok(C.blockEdge(null, { shield: 4, oboard: 1 }, { ap: 6000, bp: 2000, target: "player", breaks: 1 }) <= 0.2, "負けるだけならブロックしない");
ok(C.blockEdge(null, { shield: 1, oboard: 1 }, { ap: 6000, bp: 2000, target: "player", breaks: 1 }) >= 0.7, "シールドが1枚なら負けてもブロック");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
