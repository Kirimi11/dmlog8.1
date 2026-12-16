// コンボ（cpuCombo.js）：記録から並びを見つける・同じゴールのルートをまとめる・手札でルートを選ぶ・代わりのカード・パーツを残して順番どおりに使う
// node tools/cpu-combo-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const CB = await import(new URL("../src/cpuCombo.js", import.meta.url).href);
const { makePlan } = await import(new URL("../src/cpuPlan.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;

// ---- 1. プレーの記録から並びを数える（countLog → seq） ----
const K = "自分：コンボ型";
const seen = new Set();
const game = (g, t, cards, win) => [...cards.map((n, i) => ({ k: `${g}:${t}:${i}`, l: `《${n}》を使う`, t })), ...(win ? [{ k: `${g}:${t}:w`, l: "《大型B》で相手プレイヤーにとどめ", t }] : []), { k: `${g}:${t}:e`, l: `${t}ターン目を終了`, t }];
C.recordLog(K, [...game(1, 4, ["軽減A", "大型B"], true), ...game(2, 4, ["軽減A", "大型B"], false), ...game(3, 5, ["サーチS", "軽減A", "大型B"], true), ...game(4, 5, ["サーチS", "軽減A2", "大型B"], false)], seen, true);
const p = C.loadProfiles()[K];
ok(p.seq["軽減A→大型B"] && p.seq["軽減A→大型B"].c === 3, `並び「軽減A→大型B」を3回（${JSON.stringify(p.seq["軽減A→大型B"])}）`);
ok(p.seq["軽減A→大型B"].win >= 2, "とどめにつながった回数");
ok(p.seq["サーチS→軽減A→大型B"].c === 1, "3枚の並びも数える");

// デッキの理解（手順の役わり）：軽減A・軽減A2＝コスト軽減、サーチS・ドローD＝サーチ、大型B＝フィニッシャー
const du = { names: ["軽減A", "軽減A2", "サーチS", "ドローD", "大型B", "ふつうX"], steps: { 軽減A: ["reduce"], 軽減A2: ["reduce"], サーチS: ["search"], ドローD: ["search"], 大型B: ["fin", "big"], ふつうX: [] }, meta: {}, combos: [], hide: [] };
// ---- 2. 同じゴールのいくつもの並びを、役わりのルートにまとめる ----
const seqs = { ...p.seq, "サーチS→軽減A→大型B": { c: 2, t: 10, win: 1 } };
const book = CB.comboBook(du, seqs);
const g = book.find((x) => x.goal === "fin");
ok(!!g, "ゴール「フィニッシャー」のコンボができる");
const r1 = g.routes.find((r) => r.key === "reduce>fin");
const r2 = g.routes.find((r) => r.key === "search>reduce>fin");
ok(r1 && r2, `ルートが2つ（${g.routes.map((r) => r.key + ":" + r.src + ":" + r.c).join(" / ")}）`);
ok(r1.c >= 3 && r1.src === "found", "記録から見つけたルート（見込みも記録で確かめられた）");
console.log("   " + CB.goalLabel(g, du) + "\n   " + g.routes.map((r, i) => `ルート${i + 1}：${CB.routeLabel(r, du)}（${CB.SRC_LABEL[r.src]}・${r.c}回）`).join("\n   "));
ok(/軽減A2/.test(CB.routeLabel(r1, du)) || (r1.ex.reduce || []).includes("軽減A2") || CB.fillersOf("reduce", du).includes("軽減A2"), "手順は役わり（代わりのカードも入る）");

// ---- 3. 手札でルートを選ぶ ----
const st = (hand, extra = {}) => ({ hand: hand.map(([n, cost]) => ({ n, cost })), board: [], grave: [], used: [], mana: 5, free: 5, turn: 5, deckLeft: { サーチS: 2, 軽減A: 2, ドローD: 2 }, ...extra });
const fA = CB.pickRoute(book, st([["軽減A", 2], ["大型B", 7], ["ふつうX", 3]]), du);
ok(fA && fA.route.key === "reduce>fin", `軽減があれば「軽減→大型B」（${fA && fA.route.key}）`);
const fS = CB.pickRoute(book, st([["サーチS", 2], ["大型B", 7], ["ふつうX", 3]]), du);
ok(fS && fS.route.key === "search>reduce>fin", `軽減がなくサーチがあれば「サーチから」（${fS && fS.route.key}）`);
console.log("   " + CB.comboText(fS, du));
ok(/ルート2（サーチ/.test(fS.why) && /がないので/.test(fS.why), "ログに、どのルートを選んだかと理由");
// 代わりのカード：教えたのは軽減A でも、手札の 軽減A2 を使う
const fSub = CB.pickRoute(book, st([["軽減A2", 2], ["大型B", 7]]), du);
ok(fSub && fSub.fill[0].n === "軽減A2", "同じ役わりの代わりのカード（軽減A2）を使う");

// ---- 4. 判断：パーツはマナに置かない・順番どおり・そろうまでゴールを出さない ----
const hand = [{ id: 1, n: "軽減A", cost: 2, tags: { creature: 1 }, playable: true }, { id: 2, n: "大型B", cost: 7, tags: { creature: 1 }, playable: false }, { id: 3, n: "ふつうX", cost: 3, tags: { creature: 1 }, playable: true }];
const ctxF = { turn: 4, mana: 3, free: 4, combo: fA };
ok(C.pickCharge(hand, null, 4, ctxF).n === "ふつうX", "コンボのパーツはマナに置かない");
const fReady = CB.pickRoute(book, st([["軽減A", 2], ["大型B", 7]], { mana: 7, free: 7 }), du);
ok(fReady.nowOk, "マナが足りれば、今そろっている");
const hand2 = [{ id: 1, n: "軽減A", cost: 2, tags: {}, playable: true }, { id: 2, n: "大型B", cost: 5, tags: {}, playable: true }, { id: 3, n: "ふつうX", cost: 3, tags: {}, playable: true }];
ok(C.pickUse(hand2, null, 7, [], { turn: 7, free: 7, combo: fReady }).n === "軽減A", "決まりの順番：軽減が先");
// まだそろわない（大型を出すマナが足りない）：ゴールのカードは出さない
const fLate = CB.pickRoute(book, st([["軽減A", 2], ["大型B", 7]], { mana: 3, free: 3 }), du);
ok(!fLate.nowOk && C.pickUse([hand2[1]], null, 3, [], { turn: 3, free: 3, combo: fLate }) === null, "そろうまでゴールのカードは出さない");
// 計画：コンボの並びを同じターンに
const pl = makePlan([{ id: 1, n: "軽減A", cost: 2, civ: [] }, { id: 2, n: "大型B", cost: 5, civ: [] }, { id: 3, n: "ふつうX", cost: 3, civ: [] }], [[], [], [], [], [], []], true, { turn: 6, combo: { "軽減A→大型B": 4 }, role: (n) => (n === "大型B" || n === "軽減A" ? "fin" : "") });
// （同じターンか、軽減を先のターンに出しておく：このターンのマナを使い切るほうを選ぶこともある）
const tOf = (n) => (pl.steps.find((s) => s.cards.includes(n)) || {}).turn;
ok(tOf("軽減A") != null && tOf("大型B") != null && tOf("軽減A") <= tOf("大型B"), `計画でパーツを順番どおりに（${pl.text}）`);
ok(!Object.keys(pl.keep).length || pl.keep["軽減A"] || pl.keep["大型B"], "計画でパーツは残す");

// ---- 5. 教えたコンボ（文）：役わりのルートになる ----
const K2 = "相手：教えたコンボ";
const names = ["軽減A", "軽減A2", "サーチS", "大型B", "ふつうX"];
const rep = C.learnReason("《軽減A》→《大型B》の順で、《軽減A》でコストを下げてから《大型B》でとどめ", { keys: [K2], cards: names, deck: { names } });
console.log("   返事:", rep);
ok(/コンボ：コスト軽減（《軽減A》など）→《大型B》/.test(rep), "教えた文が「軽減（《軽減A》など）→《大型B》」になる");
const D = await import(new URL("../src/cpuDeck.js", import.meta.url).href);
const info = D.loadDeckInfo();
const tc = Object.values(info)[0].combos[0];
ok(tc && tc.routes[0].steps.join(">") === "reduce>card:大型B" && tc.src === "taught", "デッキの理解に「教えた」ルートとして残る");
const rep2 = C.learnReason("コストを下げるカードを出してから大型を出す", { keys: [K2], cards: names, deck: { names } });
ok(/コスト軽減.*→大型/.test(rep2), "カード名のない文も、役わりのルート（どのカードでも）");
// 消す・順番を変える
D.editDeckInfo(names, { hide: "reduce>big" });
const du2 = { ...du, ...D.understandDeck(names.map((n) => ({ n, q: 2 }))), steps: du.steps };
ok(!CB.comboBook(du2, {}).some((g2) => g2.routes.some((r) => r.key === "reduce>big")), "消したルートは出さない");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
