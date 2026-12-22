// CPUの質問：似た質問を聞きすぎない（しばらく聞かない・また聞く・答えから「もうわかった」）のテスト：node tools/cpu-ask-limit-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const L = await import(new URL("../src/cpuAskLimit.js", import.meta.url).href);
const M = await import(new URL("../src/importMerge.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const MK = "自分：テスト型";
const CP = "相手：CPUテスト";
// 記録を作る（recordGame は記録がなければ作る）
C.recordGame(MK, true);
C.recordGame(C.ALL_ME, true);
C.recordGame(CP, false);
const keys = [MK, C.ALL_ME];
let gid = 0;
const noatk = (t) => ({ kind: "noatk", qk: `noatk:g${gid}:${t}`, keys, q: `${t}ターン目、《A》で攻撃できたのに攻撃しなかったね。どうして？` });
const newGame = () => { gid++; C.askNewGame([MK, C.ALL_ME, CP]); };
const open = () => C.loadChat().filter((x) => !x.a && !x.skip);

// ---- 続けて聞きすぎたら休む ----
newGame();
const r1 = [2, 3, 4, 5, 6].map((t) => C.askCpu(noatk(t)));
ok(JSON.stringify(r1) === "[true,true,true,false,false]", "攻撃しなかった理由：3つ聞いたら、4つ目からは聞かない");
ok(C.listMuted().some((x) => x.key === "noatk" && x.by === "many"), "続けて聞きすぎた種類は「しばらく聞かない」一覧に出る");
ok(C.askCpu({ kind: "cpuatk", qk: "cpuatk:x1", keys: [CP], card: "B", q: "攻撃したけど、どうだった？" }), "違う種類（CPUの攻撃）は聞く");
ok(C.askCpu({ kind: "role", qk: "role:R1", keys, card: "R1", q: "《R1》はどんな時に使うカード？" }), "違う種類（役わり）は聞く");
ok(!C.askCpu(noatk(3)) && C.loadChat().filter((x) => x.kind === "noatk").length === 3, "同じ質問は一度だけ（前からのきまり）");
newGame();
ok(!C.askCpu(noatk(2)), "次の対戦でも、まだ聞かない");
newGame();
ok(C.askCpu(noatk(2)), "2回の対戦のあとは、また聞く");
ok(!C.askCpu(noatk(3)), "休みのあとしばらくは、1回の対戦に1つだけ");
newGame();
ok(C.askCpu(noatk(4)), "次の対戦では、また1つ聞く");

// ---- マナの質問：似たカード（特徴）ごとに数える ----
newGame();
const ch = (n, tags, cost) => ({ kind: "cpucharge", qk: `cpucharge:${CP}:${n}`, keys: [CP], card: n, ca: { tags, cost }, q: `《${n}》をマナに置いたけど、それでよかった？` });
ok(["除1", "除2", "除3"].every((n) => C.askCpu(ch(n, ["removal"], 4))), "除去カードのマナの質問を3つ聞く");
ok(!C.askCpu(ch("除4", ["removal"], 5)), "4つ目の除去カードは聞かない");
ok(C.askCpu(ch("重1", ["creature"], 8)), "似ていないカード（重いクリーチャー）のマナの質問は聞く");
ok(C.listMuted().some((x) => x.key === "cpucharge:removal" && /除去カード/.test(x.label)), "止めたのは「CPUがマナに置いたカード（除去カード）」だけ");

// ---- 自分で止める・また聞く ----
newGame();
C.askCpu({ kind: "cpuuse", qk: "cpuuse:1", keys: [CP], card: "U1", q: "使ったけど、タイミングはどうだった？" });
C.askCpu({ kind: "cpuuse", qk: "cpuuse:2", keys: [CP], card: "U2", q: "使ったけど、タイミングはどうだった？" });
const q1 = open().find((x) => x.qk === "cpuuse:1");
ok(q1 && q1.fam === "cpuuse", "質問に種類（fam）が入る");
const lab = C.muteSimilar(q1.id);
ok(lab === "CPUがカードを使ったタイミング" && !open().some((x) => x.kind === "cpuuse") && C.loadChat().filter((x) => x.muted).length === 2, "「似た質問はしばらく聞かない」：今の質問と、まだ答えていない同じ種類の質問を飛ばす");
ok(!C.askCpu({ kind: "cpuuse", qk: "cpuuse:3", keys: [CP], card: "U3", q: "?" }), "止めた種類は聞かない");
ok(C.askCpu({ kind: "cpupred", qk: "cpupred:1", keys: [CP], q: "?" }), "止めていない種類は聞く");
for (let i = 0; i < 4; i++) newGame();
ok(!C.askCpu({ kind: "cpuuse", qk: "cpuuse:4", keys: [CP], card: "U4", q: "?" }), "自分で止めたら、4回の対戦のあとでも聞かない（5回のあいだ）");
C.unmuteAsk("cpuuse");
ok(!C.listMuted().some((x) => x.key === "cpuuse"), "「また聞く」で一覧から消える");
ok(C.askCpu({ kind: "cpuuse", qk: "cpuuse:5", keys: [CP], card: "U5", q: "?" }) && C.askCpu({ kind: "cpuuse", qk: "cpuuse:6", keys: [CP], card: "U6", q: "?" }), "「また聞く」のあとは、すぐにまた聞く（1つだけに減らさない）");

// ---- 答えから「もうわかった」 ----
mem.dmlog_cpu_chat = "[]";
C.unmuteAsk("noatk");
newGame();
// 実際の答え（攻撃しなかった理由）：長い説明・「さっきと一緒」・別の説明・「前も言った」
const ans = [
  "手札がとても弱い時以外は攻撃しちゃうと相手の手札が増えてしまい次の相手の選択肢を増やしてしまうのでそのリスクを減らすために殴らなかった",
  "さっきの選択肢を与えたくないってのと一緒",
  "速攻デッキ以外は自分の理想的な盤面になってから殴ったりする方が返しの相手のターンにされることの幅を狭められる",
  "前も言ったけど相手に余分な手札を与える行動は強い行動ではないから",
];
let last = "";
ans.forEach((t, i) => {
  newGame(); // 続けて聞きすぎで止まらないように、1回の対戦に1つ
  C.askCpu(noatk(10 + i));
  const q = open().find((x) => x.kind === "noatk");
  last = q ? C.answerCpu(q.id, "", t) : "(質問なし)";
  if (i === 2) ok(!/しばらく聞かない/.test(last), "答え3つ目（さっきと一緒は1つだけ）では、まだ止めない");
});
ok(/攻撃しなかった理由は、もうわかったからしばらく聞かないね/.test(last), "「さっきと一緒」「前も言った」が続いたら、CPUが「もうわかったからしばらく聞かないね」と言う");
ok(C.listMuted().some((x) => x.key === "noatk" && x.by === "ans"), "答えから止めた種類も一覧に出る");
newGame();
ok(!C.askCpu(noatk(20)), "わかった種類は、次の対戦でも聞かない");
// 選んだ答えが同じ（それでいい）が3回
newGame();
C.unmuteAsk("cpucharge");
mem.dmlog_cpu_chat = "[]";
let say = "";
["軽1", "中1", "重2"].forEach((n, i) => {
  if (i === 2) newGame();
  C.askCpu(ch(n, ["creature"], [2, 5, 9][i]));
  const q = open().find((x) => x.card === n);
  say = C.answerCpu(q.id, "ok", "");
});
ok(/マナに置くカードのことは、もうわかった/.test(say), "同じ答え（それでいい）が3回続いても止める");
ok(L.sameAnswer({ s: "余分な手札を与えるのはよくない" }, { s: "余剰に手札を与えないため" }) && !L.sameAnswer({ s: "除去が必要だから" }, { s: "相手が速攻だから" }), "似た答え・違う答えを見分ける");
ok(L.isDismissive("他の手札次第") && L.isDismissive("いいんじゃない") && !L.isDismissive("色が必要だから"), "「他の手札次第」「いいんじゃない」は、くり返しの答え");
// 役わりの質問は、カードごとの答えが違って当たり前なので止めない
mem.dmlog_cpu_chat = "[]";
newGame();
["序盤に出す", "とどめに使う", "受けのカード"].forEach((t, i) => {
  C.askCpu({ kind: "role", qk: "role:RR" + i, keys, card: "RR" + i, q: "?" });
  const q = open().find((x) => x.card === "RR" + i);
  say = C.answerCpu(q.id, "", t);
});
ok(!/しばらく聞かない/.test(say) && !C.listMuted().some((x) => x.key === "role"), "役わりの質問は、ちがう答えなら止めない");

// ---- 書き出し・読み込み：聞かない種類は両方、終わりが遅いほう ----
const now = Date.now();
const cur = { notes: { ask: { g: 3, m: { noatk: { g: 5, t: now + 1e9, by: "many", at: 1 } }, h: { noatk: [{ g: 3, t: 1, c: "noatk" }] } } } };
const inc = { notes: { ask: { g: 4, m: { noatk: { g: 9, t: now + 2e9, by: "user", at: 2 }, cpuatk: { g: 6, t: now + 1e9, by: "user", at: 2 } }, h: { noatk: [{ g: 4, t: 2, c: "noatk" }, { g: 3, t: 1, c: "noatk" }] } } } };
L.mergeAsk(cur.notes, inc.notes);
const A = cur.notes.ask;
ok(A.g === 4 && A.m.noatk.g === 9 && A.m.noatk.t === now + 2e9 && A.m.noatk.by === "user" && A.m.cpuatk, "まとめる：両方の種類・終わりが遅いほう");
ok(A.h.noatk.length === 2, "まとめる：聞いた記録は同じものを1つに");
const ex = C.exportCpuData();
ok(ex.prof[CP].notes.ask && ex.prof[CP].notes.ask.m, "CPUの書き出しに入る");
const P0 = C.loadProfiles();
const curP = { [MK]: { ...P0[MK], notes: { ...P0[MK].notes, ask: { g: 1, m: {} } } } };
M.mergeCpuAll(curP, { [MK]: { ...P0[MK], uid: "other", notes: { ask: { g: 2, m: { deck: { g: 50, t: now + 1e9, by: "user", at: 5 } } } } } });
ok(curP[MK].notes.ask.m.deck && curP[MK].notes.ask.g === 2, "importMerge の mergeCpuAll でも、聞かない種類をまとめる");

// ---- CPUへの指示（チャット）：質問の設定 ----
{
  const O = await import(new URL("../src/cpuOrder.js", import.meta.url).href);
  const P = (t) => O.parseAskOrder(t);
  ok(P("この質問はもう聞かないで").k === "mute" && P("この質問はもう聞かないで").fams[0] === "this" && P("この質問はもう聞かないで").off, "読む：この質問はもう聞かないで");
  ok(P("マナの質問はしばらくいい").k === "mute" && P("マナの質問はしばらくいい").fams.includes("cpucharge") && !P("マナの質問はしばらくいい").off, "読む：マナの質問はしばらくいい");
  ok(P("質問は1回の対戦で3つまで").k === "cap" && P("質問は1回の対戦で3つまで").n === 3, "読む：質問は1回の対戦で3つまで");
  ok(P("質問をまた聞いて").k === "unmute", "読む：質問をまた聞いて");
  ok(P("質問の数の制限はなし").k === "uncap", "読む：質問の数の制限はなし");
  ok(!P("もっと攻めて") && !P("序盤はマナを伸ばして"), "動き方の文は質問の設定ではない");
}
newGame();
let r = C.orderCpu("質問は1回の対戦で2つまで", {});
console.log("   返事:", r);
ok(/わかった：質問は1回の対戦で2つまで/.test(r), "上限の返事");
newGame();
const capQ = (i) => ({ kind: ["role", "cpuatk", "deck", "manual"][i], qk: `cap:g${gid}:${i}`, keys: [CP], card: "C" + i, q: "質問" + i });
const capR = [0, 1, 2, 3].map((i) => C.askCpu(capQ(i)));
ok(capR.join() === "true,true,false,false", "1回の対戦で2つまで：3つめから聞かない " + capR.join());
newGame();
ok(C.askCpu({ ...capQ(0), qk: "cap2:" + gid }), "次の対戦ではまた聞く");
const ordId = C.listTaught([CP]).orders.find((x) => /2つまで/.test(x.label)).id;
ok(!!ordId, "指示は「覚えたこと」に出る");
C.forgetTaught(ordId);
ok(L.askCap(Object.values(C.loadProfiles())) == null, "消すと上限がなくなる");
// この質問はもう聞かないで（いまの質問の種類をずっと止める）
newGame();
C.askCpu({ kind: "cpufb", qk: "fb:" + gid, keys: [CP], q: "CPUの動きはどうだった？" });
const fb = open().find((x) => x.kind === "cpufb");
r = C.orderCpu("この質問はもう聞かないで。もっと攻めて", { curId: fb.id, keys: [CP] });
console.log("   返事:", r);
ok(/CPUの動きの感想の質問はもう聞かない/.test(r) && /強気に攻める|攻め/.test(r), "質問の設定と動き方を一緒に読む");
ok(C.loadChat().find((x) => x.id === fb.id).skip && C.listLater().some((x) => x.id === fb.id), "いまの質問は飛ばして「あとで答える」に");
for (let i = 0; i < 6; i++) newGame();
ok(!C.askCpu({ kind: "cpufb", qk: "fb2:" + gid, keys: [CP], q: "CPUの動きはどうだった？" }), "もう聞かない：何回対戦しても聞かない");
ok(C.listMuted().some((x) => x.key === "cpufb" && x.by === "off"), "しばらく聞かない一覧に「ずっと」で出る");
r = C.orderCpu("質問をまた聞いて", {});
ok(/また聞く/.test(r) && C.askCpu({ kind: "cpufb", qk: "fb3:" + gid, keys: [CP], q: "CPUの動きはどうだった？" }), "また聞いて：戻る");
// マナの質問はしばらくいい・読めない所は正直に
r = C.orderCpu("マナの質問はしばらくいい。ふわっといい感じで", {});
console.log("   返事:", r);
ok(/マナに置いた理由・CPUがマナに置いたカードの質問はしばらく聞かない/.test(r) && /まだうまく動きに使えない|メモ|どう動いてほしい/.test(r), "読めない所は正直に言う（2026-12-22〜 聞き返す）");
ok(!C.askCpu({ kind: "cpucharge", qk: "cc:" + gid, keys: [CP], card: "A", q: "マナ" }), "マナの質問は聞かない");
// 書き出し・読み込みで指示が残る
const ex2 = JSON.parse(JSON.stringify(C.exportCpuData()));
const nOrd = C.listTaught([CP]).orders.length;
localStorage.setItem("dmlog_cpu_prof", "{}");
C.importCpuData(ex2);
ok(C.listTaught([CP]).orders.length === nOrd && nOrd >= 3, "書き出し・読み込みで指示が残る");
ok(!C.askCpu({ kind: "cpucharge", qk: "cc2:" + gid, keys: [CP], card: "A", q: "マナ" }), "読み込んだあとも、マナの質問は聞かない");

// ---- 覚えたことで答えられる質問は聞かない（cpuAskKnown.js） ----
{
  const CP2 = "相手：CPU覚えテスト";
  const MK2 = "自分：覚えテスト型";
  C.orderCpu("質問をまた聞いて", {});
  C.orderCpu("質問の数の制限はなし", {});
  C.recordGame(CP2, false);
  C.recordGame(MK2, true);
  const ng = () => C.askNewGame([CP2, MK2, C.ALL_ME]);
  const at = {
    火竜X: { civ: ["火"], cost: 7, tags: ["creature"], races: ["アーマード・ドラゴン"] },
    火竜X2: { civ: ["火"], cost: 7, tags: ["creature"], races: ["アーマード・ドラゴン"] },
    水除Y: { civ: ["水"], cost: 4, tags: ["spell", "removal"], races: [] },
    自然Z: { civ: ["自然"], cost: 3, tags: ["creature"], races: ["ビーストフォーク"] },
    光N1: { civ: ["光"], cost: 2, tags: ["creature", "blocker"], races: ["エンジェル"] },
    闇N2: { civ: ["闇"], cost: 6, tags: ["spell", "draw"], races: [] },
  };
  const cd = (n) => ({ n, s: 1, a: at[n] });
  let qi = 0;
  const cc = (card, names, turn = 2) => ({ kind: "cpucharge", qk: `cpucharge:k${qi++}:${card}`, card, cands: names.map(cd), sit: { turn, mana: turn - 1, hand: 5 }, turn, keys: [CP2], q: "マナに置くカードをこの中から選んだよ。どれが正しかった？" });
  const lastQ = () => C.loadChat().filter((x) => !x.a && !x.skip).pop();
  ng();
  ok(C.askCpu(cc("水除Y", ["水除Y", "火竜X", "自然Z"])), "はじめての場面のマナの質問は聞く");
  C.answerCpu(lastQ().id, "pick:火竜X");
  ng();
  const nInfo = () => C.loadChat().filter((x) => x.kind === "info").length;
  ok(!C.askCpu(cc("水除Y", ["水除Y", "火竜X", "自然Z"], 3)), "同じ場面（同じ候補・近いターン）は、答えを覚えたので聞かない");
  ok(nInfo() === 1 && /前に教えてもらった/.test(C.loadChat().filter((x) => x.kind === "info").pop().q), "聞かなかったときは「前に教えてもらったから…」と1回だけ言う");
  ok(!C.askCpu(cc("水除Y", ["水除Y", "火竜X2"], 2)), "似たカード（火竜X2）の場面も聞かない");
  ok(nInfo() === 1, "1回の対戦で言うのは1回だけ");
  ok(C.askCpu(cc("光N1", ["光N1", "闇N2"], 2)), "新しいカードの場面は聞く");
  ok(C.askCpu(cc("闇N2", ["闇N2", "光N1"], 4)), "新しいカードの場面なら、同じ対戦でも聞く");
  ng();
  ok(C.askCpu(cc("自然Z", ["自然Z", "水除Y"], 5)), "知っているカードでも、決まらない場面は1つ聞く");
  ok(!C.askCpu(cc("水除Y", ["自然Z", "水除Y"], 6)), "新しい場面でなければ、マナの質問は1回の対戦に1つだけ");
  // 「どれでもいい」と答えた候補は聞かない
  C.answerCpu(lastQ().id, "any");
  ng();
  ok(!C.askCpu(cc("水除Y", ["水除Y", "自然Z"], 5)), "「どれでもいい」と答えた候補は、次から聞かない");
  // 役わり：同じ特徴のカードは聞かない
  const rq = (n) => ({ kind: "role", qk: `role:${n}`, card: n, ca: at[n] || null, keys: [MK2, C.ALL_ME], q: `《${n}》はどんな時に使うカード？` });
  at.水除R1 = { civ: ["水"], cost: 4, tags: ["spell", "removal"], races: [] };
  at.水除R2 = { civ: ["水"], cost: 5, tags: ["spell", "removal"], races: [] };
  at.自然R3 = { civ: ["自然"], cost: 3, tags: ["creature"], races: [] };
  ng();
  ok(C.askCpu(rq("水除R1")), "役わりの質問を聞く");
  C.answerCpu(lastQ().id, "", "除去だから後に取っておいて", { cards: ["水除R1"], attr: (n) => at[n] || null });
  ok(!C.askCpu({ ...rq("水除R1"), qk: "role:水除R1:2" }), "答えたカードの役わりは聞かない");
  ok(!C.askCpu(rq("水除R2")), "同じ特徴のカード（除去呪文）の役わりも聞かない");
  ok(C.askCpu(rq("自然R3")), "似ていないカードの役わりは聞く");
  // デッキの読み：「合ってる」と言われた読みは聞かない
  const pq = (g, pred) => ({ kind: "cpupred", qk: `cpupred:${g}:${pred}`, pred, keys: [CP2], q: `あなたのデッキを「${pred}」だと読んだけど、合ってる？` });
  ok(C.askCpu(pq("p1", "速攻型")), "デッキの読みを聞く");
  C.answerCpu(lastQ().id, "yes");
  ng();
  ok(!C.askCpu(pq("p2", "速攻型")) && C.askCpu(pq("p2", "コントロール型")), "「合ってる」と言われた読みは聞かない・違う読みは聞く");
  // 決めた設定（もう聞かない）は、新しい場面でも先に効く
  C.orderCpu("マナの質問はしばらくいい", {});
  ok(!C.askCpu(cc("光N9", ["光N9", "闇N8"], 2)), "「しばらくいい」は新しい場面でも聞かない");
}

// ---- 質問モード（オン・オフ） ----
{
  const O = await import(new URL("../src/cpuOrder.js", import.meta.url).href);
  ok(O.parseAskOrder("質問モードオフ").k === "off" && O.parseAskOrder("質問しないで").k === "off" && O.parseAskOrder("質問モードをオンにして").k === "on", "読む：質問モードオフ・質問しないで・質問モードオン");
  const CP3 = "相手：CPUモードテスト";
  C.recordGame(CP3, false);
  C.orderCpu("質問をまた聞いて", {});
  C.orderCpu("質問の数の制限はなし", {});
  const mq = (i) => ({ kind: ["role", "cpuatk", "deck", "manual", "cpufb"][i % 5], qk: `mode:${i}:${Math.random()}`, keys: [CP3], card: "M" + i, q: "質問" + i });
  C.askNewGame([CP3, C.ALL_ME]);
  ok(!C.isAskOff() && C.askCpu(mq(0)), "はじめはオン：質問する");
  C.setAskOff(true);
  const lat0 = C.listLater().length;
  const ch0 = C.loadChat().length;
  ok(C.isAskOff() && [1, 2, 3, 4].every((i) => !C.askCpu(mq(i))), "オフ：質問しない");
  ok(C.loadChat().length === ch0 && C.listLater().length === lat0, "オフ：チャットにも「あとで答える」にもためない・「聞かずに動いたよ」も出さない");
  const q0 = C.loadChat().find((x) => x.kind === "role" && /質問0/.test(x.q));
  C.answerCpu(q0.id, "", "早めに使う");
  ok(!!C.loadChat().find((x) => x.id === q0.id).a, "オフでも、前の質問に答えられる");
  ok(/攻/.test(C.teachCpu("もっと攻めて", { keys: [CP3] })), "オフでも教えられる");
  ok(!!C.askAboutCpu("どう動く？", { keys: [CP3] }), "オフでも覚えていることを聞ける");
  // 書き出し・読み込みで残る
  const ex3 = JSON.parse(JSON.stringify(C.exportCpuData()));
  localStorage.setItem("dmlog_cpu_prof", "{}");
  ok(!C.isAskOff(), "記録を消すとオン");
  C.importCpuData(ex3);
  ok(C.isAskOff(), "書き出し・読み込みでオフが残る");
  // まとめる：新しいほう
  const a1 = { ask: { off: { v: true, at: 100 } } };
  L.mergeAsk(a1, { ask: { off: { v: false, at: 200 } } });
  const a2 = { ask: { off: { v: true, at: 300 } } };
  L.mergeAsk(a2, { ask: { off: { v: false, at: 200 } } });
  ok(a1.ask.off.v === false && a2.ask.off.v === true, "まとめるときは新しく決めたほう");
  // チャットの指示で切りかえ
  let rr = C.orderCpu("質問をまた聞いて", {});
  ok(!C.isAskOff() && /質問モードをオン/.test(rr), "「質問をまた聞いて」でオンにもどる " + rr);
  rr = C.orderCpu("質問しないで", {});
  ok(C.isAskOff() && /質問モードをオフ/.test(rr) && !C.askCpu(mq(5)), "「質問しないで」でオフ");
  rr = C.orderCpu("質問モードオン", {});
  ok(!C.isAskOff() && C.askCpu(mq(6)), "「質問モードオン」で質問する");
  C.orderCpu("質問モードオフ", {});
  const oid = C.listTaught([CP3]).orders.find((x) => /質問モードをオフ/.test(x.label)).id;
  C.forgetTaught(oid);
  ok(!C.isAskOff(), "「覚えたこと」でオフの指示を消すとオンにもどる");
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
