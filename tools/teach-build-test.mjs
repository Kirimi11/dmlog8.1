// CPUと構築する：組み方の教え（buildTeach・buildTeachUse・buildTalk）の確かめ。node tools/teach-build-test.mjs
import assert from "node:assert/strict";
const L = await import("./teach-build-lib.mjs");
const { TE, TU, HE } = L;
const K = await import("../src/build/buildTalk.js");
const LK = await import("./local-build-talk.mjs"); // 前の控えの読み方（アプリからは外した。型の読み取りのテスト用）
const IM = await import("../src/importMerge.js");
let n = 0, bad = 0;
const t = async (name, f) => { try { await f(); n++; } catch (e) { bad++; console.log("NG " + name + "：" + e.message); } };
const rd = (s) => TE.readTeach(s, L.hints);
const one = (s) => rd(s)[0];
const lab = (s) => rd(s).map((l) => `${TE.scopeLabel(l)}/${TE.effsLabel(l)}`).join("|");
const deck = (d, s, o) => L.forge(L.prefs(d, o), s ? L.read(s) : []).cands;
const teachOf = (d, s, o) => deck(d, s, o).find((c) => c.kind === "teach");
const cnt = (c, f) => TU.countF(f, c.cards, { infoOf: L.ctx.infoOf });
const sum = (c) => c.cards.reduce((a, x) => a + x.q, 0);
const cs = (d) => ({ cards: L.tier.decks.find((x) => x.archetype === d).cards });
const O = (o = {}) => ({ ctx: L.ctx, env: L.env, db: null, reg: "original", deckNames: L.hints.decks, ...o });

await t("読む：枚数・範囲・向き・絶対", () => {
  assert.equal(lab("S・トリガーは8枚以上入れるのが基本"), "どのデッキでも/S・トリガーを8枚以上");
  assert.equal(lab("2コストは8枚、3コストは6枚くらい"), "どのデッキでも/2コストのカードを8枚以上、3コストのカードを5〜7枚");
  assert.equal(lab("除去よりドローを優先して"), "どのデッキでも/ドロー・サーチを多めに、除去を少なめに");
  assert.equal(lab("平均コストは4以下にして"), "どのデッキでも/平均コストは4以下");
  assert.equal(lab("各色12枚以上は入れて。多色は少なめに"), "どのデッキでも/使う文明はそれぞれ12枚以上、多色のカードを少なめに");
  const h = one("切り札は絶対に6枚まで。重いカードが多いと事故るから");
  assert.ok(h.hard && h.why.includes("重いカード") && h.eff[0].op === "<=" && h.eff[0].v === 6);
});
await t("読む：基本と、文明・型・デッキ・環境・例外を分ける", () => {
  assert.equal(lab("速攻は切り札を減らして、軽いカードを増やす"), "速攻の時/切り札を少なめに、3コスト以下のカードを多めに");
  assert.equal(lab("レッドゾーンなら軽いカードを増やして"), "レッドゾーンの時/3コスト以下のカードを多めに");
  assert.equal(lab("環境に速攻が多い時は受けを増やす"), "速攻が多い環境の時/受け（S・トリガーとブロッカー）を多めに");
  const a = one("受けは厚めに。ただし速攻の時は別");
  assert.ok(!a.cond.length && a.not[0].k === "type" && a.not[0].v === "速攻");
  assert.deepEqual(one("赤緑ならマナ加速を8枚入れる").cond.map((c) => c.v), ["火", "自然"]);
});
await t("読む：カード名だけの教えは、そのカードを使うデッキの話にする", () => {
  const l = one("《流星のガイアッシュ・カイザー》は4枚積んで");
  assert.equal(l.cond[0].k, "card");
  assert.equal(TE.teachGroup(l), "card");
  const p = one("《流星のガイアッシュ・カイザー》を入れるなら《煌ノ裁徒 ダイヤモン星》も3枚入れる");
  assert.ok(p.eff[0].a === "pair" && p.eff[0].v === 3);
});
await t("教える言い方・質問・取り消しを見分ける", () => {
  assert.ok(TE.looksTeach("S・トリガーは8枚以上入れるのが基本", L.hints) && TE.looksTeach("2コストを8枚入れて", L.hints));
  ["レッドゾーン", "おまかせ", "受けを多めに", "特になし", "S・トリガーは何枚？"].forEach((s) => assert.ok(!TE.looksTeach(s, L.hints), s));
  assert.ok(TE.looksUndo("やっぱり取り消して") && TE.looksAsk("何を覚えてる？") && !TE.looksUndo("切り札は6枚まで"));
});
await t("教えなしの時は、これまでと同じ案になる", () => {
  const sig = (c) => c.map((x) => x.label + JSON.stringify(x.cards)).join();
  assert.equal(sig(deck("ジョーカーズ")), sig(L.BB.forge(L.prefs("ジョーカーズ"), L.ctx, L.env, { soloRuns: 30 }).cands));
  assert.ok(!deck("ジョーカーズ").some((c) => c.kind === "teach" || c.taught));
});
await t("案に使う：教えに合わせて枚数が動き、40枚・殿堂・色を守る", () => {
  [["ジョーカーズ", "S・トリガーは10枚以上", { role: "trigger" }, 10, 40], ["創世竜ループ", "除去よりドローを優先して", { role: "removal" }, 0, 2], ["白緑ドギラゴン逆", "多色は少なめに", { multi: 1 }, 0, null], ["ジョーカーズ", "3コストは5枚以上", { cmin: 3, cmax: 3 }, 5, 40]].forEach(([d, s, f, lo, hi]) => {
    const c = teachOf(d, s);
    const q = cnt(c, f);
    assert.ok(q >= lo && (hi == null ? q < cnt(cs(d), f) : q <= hi), // サンプルは毎日変わるので、多色は「元より減る」で見る
      `${d}「${s}」${cnt(cs(d), f)}→${q}`);
    assert.equal(sum(c), 40);
    c.cards.forEach((x) => assert.ok(x.q <= L.ctx.maxCopies(x.n, "original"), x.n));
    const civ = new Set(cs(d).cards.flatMap((x) => L.ctx.infoOf(x.n).civ));
    c.cards.forEach((x) => assert.ok(L.ctx.infoOf(x.n).civ.every((v) => civ.has(v)), "色が増えた：" + x.n));
    assert.ok(c.swaps.every((w) => /教え「/.test(w.why)) && c.taught[0].ok);
  });
});
await t("案に使う：「絶対」は全部の案で守り、ふつうの教えは寄せるだけ", () => {
  deck("白緑ドギラゴン逆", "多色は絶対に4枚まで").filter((c) => c.taught).forEach((c) => assert.ok(cnt(c, { multi: 1 }) <= 4, `${c.label} ${cnt(c, { multi: 1 })}`));
  const soft = teachOf("ジョーカーズ", "S・トリガーは30枚以上");
  assert.ok(!soft.taught[0].ok && soft.swaps.reduce((a, w) => a + w.q, 0) <= 10, "ふつうの教えで作りかえすぎない");
});
await t("案に使う：当てはまらない時・切っている時は使わない。例外も守る", () => {
  assert.ok(!teachOf("ジョーカーズ", "レッドゾーンなら軽いカードを増やして"));
  assert.ok(!teachOf("レッドゾーン", "受けは厚めに。ただし速攻の時は別"));
  assert.ok(teachOf("レッドゾーン", "レッドゾーンなら軽いカードを増やして"));
  const off = L.read("S・トリガーは10枚以上").map((l) => ({ ...l, off: true }));
  assert.ok(!L.forge(L.prefs("ジョーカーズ"), off).cands.some((c) => c.taught));
});
await t("案に使う：反対の教えは、新しいほう・場面のせまいほうを使う", () => {
  const a = { ...L.read("S・トリガーは10枚以上")[0], id: "a", at: 1 };
  const b = { ...L.read("S・トリガーは少なめに")[0], id: "b", at: 2 };
  const c = { ...L.read("ジョーカーズならS・トリガーは10枚以上")[0], id: "c", at: 0 };
  const act = (ls) => TU.activeFor(ls, TU.sceneOf({ cards: cs("ジョーカーズ").cards, names: [], deckNames: ["ジョーカーズ"], reg: "original", env: L.env, lookup: L.findCard, infoOf: L.ctx.infoOf })).map((x) => x.id);
  assert.deepEqual(act([a, b]), ["b"]);
  assert.deepEqual(act([b, c]), ["c"]);
});
await t("入れたいカードと軸は、教えより優先して残す", () => {
  const c = teachOf("ジョーカーズ", "切り札は絶対に0枚", { include: ["ジョギラゴン＆ジョニー 〜Jの旅路〜"] });
  assert.ok(c.cards.some((x) => x.n === "ジョギラゴン＆ジョニー 〜Jの旅路〜"));
});
await t("会話（Geminiなし）：覚える・理由を返す・聞き返して続きを読む・忘れる・質問に答える", async () => {
  localStorage.removeItem(TE.TEACH_KEY);
  let r = await LK.talkBuildLocal("S・トリガーは8枚以上入れるのが基本", O());
  assert.ok(r.lessons.length === 1 && /入賞リスト/.test(r.reply) && TE.loadTeach().items.length === 1);
  r = await LK.talkBuildLocal("バランスが大事", O());
  assert.ok(r.ask && /？/.test(r.reply));
  r = await LK.talkBuildLocal("ドローを増やす感じ", O({ ask: r.ask }));
  assert.ok(!r.ask && r.lessons[0].eff[0].f.role === "draw");
  assert.equal(TE.loadTeach().items.filter((x) => !x.eff.length).length, 0, "聞き返した時のメモは残さない");
  assert.ok(/平均/.test((await LK.talkBuildLocal("S・トリガーは何枚くらい？", O())).reply));
  assert.ok(/2個/.test((await LK.talkBuildLocal("何を覚えてる？", O())).reply));
  r = await LK.talkBuildLocal("さっきのは取り消して", O());
  assert.ok(r.undo && TE.loadTeach().items.length === 1);
  const id = TE.loadTeach().items[0].id;
  await LK.talkBuildLocal("S・トリガーは6枚以上でいい", O({ edit: id }));
  assert.ok(TE.loadTeach().items.length === 1 && TE.loadTeach().items[0].id === id && TE.loadTeach().items[0].eff[0].v === 6, "直す");
  const k = TE.loadTeach().items.length;
  await LK.talkBuildLocal("今日はいい天気だね", O());
  assert.equal(TE.loadTeach().items.length, k, "関係ない話は覚えない");
});
await t("会話（Gemini）：1つの言葉に1回だけ。理由・例外を残し、思いつきは勝手に覚えない。知らないカードは捨てる", async () => {
  localStorage.removeItem(TE.TEACH_KEY);
  let calls = 0, prompt = "";
  const back = { reply: "受けを厚くするのは賛成。ただ、攻めが遅くなるのが気になる。", view: "partly", lessons: [{ say: "受けは10枚を目安に", why: "速攻に負けないため", except: "ループの時", cond: [], not: [{ k: "type", v: "ループ" }], eff: [{ a: "n", f: { role: "def" }, op: ">=", v: 10 }], hard: true }, { say: "ドローも足すとよい", eff: [{ a: "lean", f: { role: "draw" }, v: 1 }], idea: true }, { say: "変な札", eff: [{ a: "n", f: { names: ["そんなカードはない札ZZZ"] }, op: ">=", v: 4 }] }], replace: [], ask: "" };
  const ai = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (key, parts) => (calls++, (prompt = parts[0].text), "```json\n" + JSON.stringify(back) + "\n```") };
  const r = await K.talkBuild("受けは10枚くらいほしいな", O({ ai }));
  assert.equal(calls, 1);
  assert.ok(/入賞リストの数字/.test(prompt) && /ジョーカーズ：/.test(prompt));
  assert.ok(r.ai && r.ideas.length === 1);
  const it = TE.loadTeach().items;
  assert.ok(it[0].why && it[0].not[0].v === "ループ" && it[0].hard === false, "「絶対」と言っていなければ、必ずにはしない");
  assert.ok(!it.some((x) => /ドローも/.test(x.say)) && !it.some((x) => x.eff.some((e) => e.f && e.f.names)));
});
await t("会話：Gemini が答えられない時は、返事も覚えもせず返事待ち。あとで、送った順にまとめて1回で返事をする", async () => {
  localStorage.removeItem(TE.TEACH_KEY);
  localStorage.removeItem(K.WAIT_KEY);
  const mk = (call) => ({ readKey: async () => "k", readUsage: async () => ({ count: 0 }), call });
  const no = (kind) => mk(async () => { throw Object.assign(new Error("x"), { kind }); });
  let r = await K.talkBuild("S・トリガーは8枚以上", O({ ai: mk(async () => "こわれた返事") }));
  assert.ok(r.hold && r.reply === "" && r.hold.why === "shape" && !TE.loadTeach().items.length, "こわれた答え");
  localStorage.removeItem(K.WAIT_KEY);
  r = await K.talkBuild("S・トリガーは8枚以上", O({ ai: no("quota") }));
  r = await K.talkBuild("多色は何枚くらい？", O({ ai: no("net") }));
  assert.ok(r.hold.why === "net" && K.loadWait().length === 2 && !TE.loadTeach().items.length, "覚えない");
  assert.ok(/教わって|教わっていない/.test((await K.talkBuild("何を覚えてる？", O({ ai: no("net") }))).reply), "覚えた事の一覧は、いつでも見られる");
  const log = [], done = [];
  const ok2 = mk(async (k, p) => (log.push(p[0].text), JSON.stringify({ items: [{ no: 1, reply: "8枚からにするね。", lessons: [{ say: "S・トリガーは8枚以上", eff: [{ a: "n", f: { role: "trigger" }, op: ">=", v: 8 }] }] }, { no: 2, reply: "平均より少し少なめだね。", kind: "question", lessons: [{ say: "多色は4枚", eff: [{ a: "n", f: { multi: 1 }, op: "<=", v: 4 }] }] }, { no: 3, reply: "うん。", lessons: [] }] })));
  await K.pumpBuild(O({ ai: ok2 }));
  assert.equal(log.length, 0, "断られた直後は、自動では聞かない");
  r = await K.talkBuild("それでいこう", O({ ai: ok2, onDone: (j, x) => done.push(j.said + "→" + x.reply) }));
  assert.ok(log.length === 1 && /【1】プレイヤーの言葉：「S・トリガーは8枚以上」/.test(log[0]) && /【3】プレイヤーの言葉：「それでいこう」/.test(log[0]) && /数字の下書き/.test(log[0]));
  assert.deepEqual(done, ["S・トリガーは8枚以上→8枚からにするね。", "多色は何枚くらい？→平均より少し少なめだね。"]);
  assert.ok(r.reply === "うん。" && !K.loadWait().length && TE.loadTeach().items.length === 1 && TE.loadTeach().items[0].by === "ai", "質問は覚えない");
  const out = {};
  const HE2 = await import("../src/build/buildHear.js");
  assert.ok((await HE2.parseGemini("なんか強い感じ", "wants", HE2.emptyPrefs(), L.env, L.ctx, out, no("quota"))) === null && out.why === "quota", "聞き取りも、読めなかった理由を返す");
});
await t("対戦の教えとは別の置き場。書き出し・引き継ぎは両方を残し、消した物は戻さない", () => {
  const a = { v: 1, items: [{ id: "x", at: 1, upd: 1, eff: [] }, { id: "y", at: 2, upd: 2, eff: [] }], del: {} };
  const b = { v: 1, items: [{ id: "x", at: 1, upd: 5, off: true, eff: [] }, { id: "z", at: 3, upd: 3, eff: [] }], del: { y: 9 } };
  const m = JSON.parse(IM.mergeLocalExtra("dmlog_build_teach", JSON.stringify(a), JSON.stringify(b)));
  assert.deepEqual(m.items.map((x) => x.id), ["x", "z"]);
  assert.ok(m.items[0].off);
  assert.ok(!localStorage.getItem("dmlog_cpu_prof"), "構築の教えは、対戦の教えに入れない");
});
await t("聞き取り：捨ててよい対面のボタンは重みつき", () => {
  const q = HE.question("discard", L.env);
  assert.ok(q.chips.length === L.env.decks.length + 2 && /\d+%$/.test(q.chips[2]));
});
console.log(bad ? `NG ${bad}件` : `teach-build ALL OK（${n}件）`);
process.exitCode = bad ? 1 : 0;
