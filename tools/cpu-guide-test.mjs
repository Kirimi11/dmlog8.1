// サンプルリストのデッキの回し方を解説記事から学ぶ（src/cpuGuide.js。担当 cpurl）のテスト：node tools/cpu-guide-test.mjs
// 答えの読み方（デッキにないカード名・知らない役わりは捨てる）・「CPUへの動き方」への入れ方・1デッキ1回だけ・無料枠を残す・見つからない時
import "./cpu-rl/common.mjs"; // localStorage のかわり
const G = await import(new URL("../src/cpuGuide.js", import.meta.url).href);
const D = await import(new URL("../src/cpuDeck.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const names = ["ジョジョジョ・ジョーカーズ", "Dr.富士山ッピング", "キング・ザ・スロットン7／7777777", "チキン・オドッ太", "にやにYAH", "メラベンチャー・ザ・ジョニー"];
const ans = JSON.stringify({ type: "ビートダウン", mulligan: ["《ジョジョジョ・ジョーカーズ》", "知らないカード"], turns: [{ turn: 2, cards: ["ジョジョジョ・ジョーカーズ"], note: "手札を整える" }, { turn: 5, cards: ["キング・ザ・スロットン7"], note: "" }], roles: { "Dr.富士山ッピング": "boost", "メラベンチャー・ザ・ジョニー": "fin", "知らないカード": "fin", "チキン・オドッ太": "なにか" }, removal: ["ブロッカー"], win: "大型で一気に攻める", loop: ["《チキン・オドッ太》→《にやにYAH》"] });

// 1. 読み方
const g = G.parseGuide("前おき```json\n" + ans + "\n```", names);
ok(g && g.type === "ビートダウン", "デッキのタイプ");
ok(g.mulligan.length === 1 && g.mulligan[0] === "ジョジョジョ・ジョーカーズ", "デッキにないカード名は捨てる");
ok(g.roles["Dr.富士山ッピング"] === "boost" && g.roles["メラベンチャー・ザ・ジョニー"] === "fin" && !("知らないカード" in g.roles) && !("チキン・オドッ太" in g.roles), "知らない役わり・カードは捨てる");
ok(g.want["キング・ザ・スロットン7／7777777"] === 5, "ツインパクトは片方の名前でも分かる（使う予定のターン）");
ok(g.loop.join(",") === "チキン・オドッ太,にやにYAH", "ループの手順");
ok(G.parseGuide('{"none":true}', names).none, "見つからなかった");
ok(G.parseGuide("ことばだけ", names) === null, "JSON でない答えは読まない");

// 2. 「CPUへの動き方」に入れる
const t = G.guideTeach(g, "ジョーカーズ", 1000);
ok(t.src === "guide" && /解説記事の要約/.test(t.text) && t.roles["メラベンチャー・ザ・ジョニー"] === "fin", "動き方の1つになる");
ok(t.combos.length === 1 && t.combos[0].routes[0].steps.join(",") === "card:チキン・オドッ太,card:にやにYAH", "ループの手順はコンボのルートに");

// 3. 学ぶ（Gemini はにせもの）
let calls = 0;
let body = null;
const fakeFetch = async (url, o) => {
  calls++;
  body = JSON.parse(o.body);
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: ans }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://example.com/a", title: "回し方" } }, { web: { uri: "javascript:alert(1)", title: "x" } }], searchEntryPoint: { renderedContent: "<div>候補</div>" }, webSearchQueries: ["ジョーカーズ 回し方"] } }] }) };
};
const opt = { fetch: fakeFetch, readKey: async () => "k", readUsage: async () => ({ count: 0, exhausted: false }) };
const deck = { name: "T1 ジョーカーズ", archetype: "ジョーカーズ", cards: names.map((n) => [n, 4]) };
const r = await G.learnGuide(deck, opt);
ok(r && r.ok && calls === 1, "学んだ");
ok(body.tools && body.tools[0].google_search, "Google 検索つきで聞く");
ok(r.src.length === 1 && r.src[0].u === "https://example.com/a", "出どころは https のリンクだけ");
ok(r.sugg === "<div>候補</div>", "検索の候補（見せる決まりのもの）を残す");
const du = D.understandDeck(names.map((n) => ({ n, q: 4 })));
ok(du.roles["メラベンチャー・ザ・ジョニー"] === "fin" && du.want["ジョジョジョ・ジョーカーズ"] === 2 && du.type === "ビートダウン", "CPUのデッキの理解に効く");
ok((await G.learnGuide(deck, opt)) === null && calls === 1, "同じデッキは聞き直さない（1回だけ）");
const r2 = await G.learnGuide(deck, { ...opt, force: true });
ok(r2 && r2.ok && calls === 2, "「学び直す」なら聞き直す");
ok(D.deckTeachOf(names).filter((x) => x.src === "guide").length === 1, "学び直しても動き方は1つ（前の要約と入れかえ）");
// 4. 無料枠を残す・キーがない
const deck2 = { name: "B", cards: ["a", "b", "c", "d", "e", "f"].map((n) => [n, 4]) };
ok((await G.learnGuide(deck2, { ...opt, readUsage: async () => ({ count: 15, exhausted: false }) })) === null && calls === 2, "無料枠が少なければ聞かない");
ok((await G.learnGuide(deck2, { ...opt, readKey: async () => "" })) === null && calls === 2, "キーがなければ聞かない");
// 5. 見つからない：覚えて、同じ週は聞き直さない
const noneFetch = async () => (calls++, { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"none":true}' }] } }] }) });
const r3 = await G.learnGuide(deck2, { ...opt, fetch: noneFetch });
ok(r3 && r3.none && !r3.ok, "見つからなかったことを覚える");
ok((await G.learnGuide(deck2, { ...opt, fetch: noneFetch })) === null, "同じ週は聞き直さない");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
