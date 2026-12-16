// こみいった理由の文（cpuReason.js の readReason・cpu.js の learnReason）のテスト：node tools/cpu-reason-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const { readReason, splitClauses } = await import(new URL("../src/cpuReason.js", import.meta.url).href);
const D = await import(new URL("../src/cpuDeck.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
const cards = ["アクア・ハルカス", "ボルシャック・ドラゴン", "デーモン・ハンド", "エナジー・ライト", "フェアリー・ライフ", "ジャスミン", "ホーリー・スパーク", "ヘブンズ・ゲート"];
const deck = { names: cards };
const K = "相手：理由テスト";
const kinds = (t, o = {}) => readReason(t, { cards, ...o }).items.map((x) => x.k);
const say = (t, o = {}) => {
  const r = C.learnReason(t, { keys: [K], cards, deck, ...o });
  console.log(`   「${t}」\n   → ${r.replace(/\n/g, "\n     ")}`);
  return r;
};
// 節に分ける
ok(splitClauses("次のターンに《A》を出したいから、今は水が必要で、《B》は2枚目だからマナに置いた").length === 4, "節に分ける（から・、）");
ok(splitClauses("相手が速攻なら《A》を早めに使う").length === 2, "「なら」で分ける");

// 1. いくつもの節
let r = say("次のターンに《アクア・ハルカス》を出したいから、今は水が必要で、《エナジー・ライト》は2枚目だからマナに置いた", { sit: { turn: 3 } });
ok(/4ターン目に《アクア・ハルカス》を使う予定/.test(r) && /水が足りないときは、水のカードをマナに置く/.test(r) && /《エナジー・ライト》は2枚目/.test(r), "予定・色・2枚目を全部読む");
ok(!/よくわからなかった/.test(r), "「マナに置いた」はくり返しなので、わからないと言わない");
ok(D.understandDeck(cards.map((n) => ({ n, q: 2 }))).want["アクア・ハルカス"] === 4, "予定はデッキの理解（使う予定のターン）に入る");
const ex = C.loadExamples(K);
ok(ex.some((e) => e.gen === "civNeed" && (e.card.civ || []).includes("水")), "「水が必要」→ 水のカード（マナにない文明）をマナへ");
// 2. 条件と反対の条件
r = say("相手がブロッカーを持っていなければ攻撃、いるなら《デーモン・ハンド》で除去してから");
ok(/相手にブロッカーがいないなら、強気に攻める/.test(r) && /相手にブロッカーがいるなら、《デーモン・ハンド》を使う/.test(r), "「いなければ〜、いるなら〜」を反対の条件として読む");
const pol = C.loadPolicies(K);
ok(C.pickUse([{ id: 1, n: "デーモン・ハンド", cost: 6, tags: { spell: 1, removal: 1 } }, { id: 2, n: "ボルシャック・ドラゴン", cost: 6, tags: { creature: 1 } }], null, 6, [], { pol, oblk: 1 }).n === "デーモン・ハンド", "ブロッカーがいるときは除去を使う（判断が変わる）");
r = say("相手がブロッカーを持っていなければ攻撃、いるなら《デーモン・ハンド》で除去してから攻撃して");
ok(!/いつも：強気に攻める/.test(r) && /相手にブロッカーがいるなら、強気に攻める/.test(r), "「〜なら除去してから攻撃」の攻撃にも同じ条件をつける（いつもにしない）");
// 3. 先の予定（いくつものターン）
ok(kinds("3ターン目に《アクア・ハルカス》、4ターン目に《ボルシャック・ドラゴン》で攻める").filter((k) => k === "plan").length === 2, "3ターン目・4ターン目の予定");
// 4. コンボ（矢印・役わり）
r = say("《フェアリー・ライフ》→《アクア・ハルカス》→《ボルシャック・ドラゴン》の順で、《フェアリー・ライフ》でマナを増やしてから《アクア・ハルカス》を出して《ボルシャック・ドラゴン》でとどめ");
ok(/コンボ：マナ加速（《フェアリー・ライフ》など）→《アクア・ハルカス》→《ボルシャック・ドラゴン》/.test(r), "コンボの順番と役わり（マナ加速は代わりのカードでも）");
ok(kinds("コストを下げるカードを出してから大型を出す").includes("combo"), "役わりだけの文もコンボ");
ok(kinds("《ジャスミン》のあとに《ボルシャック・ドラゴン》を出すコンボ").includes("combo"), "「〜のあとに〜」");
// 5. 切り札・守る
ok(kinds("《ボルシャック・ドラゴン》でとどめを刺すから残しておく").includes("fin"), "切り札");
ok(kinds("《ボルシャック・ドラゴン》を守るために《ホーリー・スパーク》は残す").includes("protect"), "大事なカードを守る");
// 6. 相手のデッキのタイプ
r = say("相手が速攻なら《ホーリー・スパーク》は早めに使う");
ok(/相手が「速攻」なら、《ホーリー・スパーク》を使う/.test(r), "相手のデッキのタイプの条件");
// 7. わからない所：どこがわからないかを言う
r = say("相手が速攻なら《ヘブンズ・ゲート》は早めに使う。今日はいい天気");
ok(/ここはよくわからなかった：「今日はいい天気」/.test(r), "わからない所をそのまま言う");
// 8. あいまいな所は「こういう意味かな？」
const before = JSON.parse(mem.dmlog_cpu_chat || "[]").filter((x) => x.kind === "guess").length;
r = say("《デーモン・ハンド》は大きいのに使う。あとは雰囲気でいい感じに");
const after = JSON.parse(mem.dmlog_cpu_chat || "[]").filter((x) => x.kind === "guess").length;
ok(after > before || /よくわからなかった/.test(r), "あいまいな所は「こういう意味かな？」かメモ");
// 9. 考え方（ゲームの組み立て）
r = say("序盤はマナを伸ばすのが大事。コントロール相手にはむやみにシールドを割らない");
ok(/考え方：序盤/.test(r) && /考え方：コントロール相手/.test(r), "ゲームの考え方として覚える");
ok(!/シールド（プレイヤー）を狙う/.test(r), "「シールドを割らない」を「シールドを狙う」とまちがえない");
// 10. マナを使い切る
ok(readReason("マナを使い切るため", { cards }).items.some((x) => x.k === "pol" && x.item.act.k === "plan"), "マナを使い切る");
// 11. 「なぜ？」の答え（お手本のカード）：カード名のない理由は、そのカードの話として
r = say("使わないから", { card: "ジャスミン" });
ok(/ジャスミン/.test(r) && /マナに置/.test(r), "カード名のない理由は、お手本のカードの話として読む");
// 12. 予定の文で、判断が変わる（予定のターンに使う）
const du = D.understandDeck(cards.map((n) => ({ n, q: 2 })));
const dctx = D.deckCtx(du);
ok(C.pickUse([{ id: 1, n: "アクア・ハルカス", cost: 4, tags: {} }, { id: 2, n: "ボルシャック・ドラゴン", cost: 6, tags: {} }], null, 4, [], { deck: dctx, free: 6 }).n === "アクア・ハルカス", "予定のターン（4ターン目）には予定のカードを使う");

{
  const r2 = C.learnReason("《エナジー・ライト》は同じカードが多いからマナに置いた", { keys: ["相手：dup"], cards: ["エナジー・ライト"] });
  ok(/《エナジー・ライト》は2枚目/.test(r2) && !/よくわからなかった/.test(r2), "「同じカードが多いから」も2枚目として読む");
}
{
  // 質問への答えでも、こみいった文は区切って読む
  localStorage.setItem("dmlog_cpu_chat", JSON.stringify([{ id: "q1", kind: "charge", q: "《エナジー・ライト》をマナに置いたのはどうして？", card: "エナジー・ライト", keys: ["相手：ans"], at: 1 }]));
  const r3 = C.answerCpu("q1", "", "次のターンに《アクア・ハルカス》を出したいから、今は水が必要で、《エナジー・ライト》は2枚目だから", { cards: ["アクア・ハルカス", "エナジー・ライト"] });
  ok(/水のカードをマナに置く/.test(r3) && /2枚目/.test(r3) && C.loadChat()[0].a === "text", "質問への答えのこみいった文も読む");
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
