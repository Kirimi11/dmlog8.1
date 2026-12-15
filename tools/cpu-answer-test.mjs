// CPUの質問への答えの読み取り・覚えた例の広がり（似たカード・似た場面）のテスト：node tools/cpu-answer-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const A = await import(new URL("../src/cpuAnswer.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
// 質問をチャットに置く（このテストは答えの読み取りを見るので、聞くかどうかの判断（覚えたことで答えられる質問は聞かない：cpuAskKnown.js）はとばす）
let qn = 0;
const askF = (q) => {
  const a = C.loadChat();
  a.push({ id: "tq" + qn++, at: Date.now(), ...q });
  localStorage.setItem("dmlog_cpu_chat", JSON.stringify(a));
  return true;
};
const K = "相手：答えテスト";
const NAMES = ["ボルシャック・ドラゴン", "デスゲート", "ホーリー・スパーク", "切り札くん", "除去A", "除去B", "ジャングルC", "竜A2", "竜B2"];

// ---- 読み取り ----
let R = A.readAnswer("《ボルシャック・ドラゴン》は色が必要なときだけマナへ。序盤は《デスゲート》を先にマナに置いて", { cards: NAMES });
const pB = R.parts.find((x) => x.n === "ボルシャック・ドラゴン");
const pD = R.parts.find((x) => x.n === "デスゲート");
ok(pB && pB.rs.includes("civ"), "カード1：色が必要（civ）");
ok(pD && pD.rs.includes("mana") && pD.cond.some((c) => c.k === "turn" && c.op === "<=" && c.v === 3), "カード2：序盤（3ターン目まで）にマナへ");
R = A.readAnswer("相手が速攻なら、《ホーリー・スパーク》は早めに出して", { cards: NAMES });
ok(R.parts[0] && R.parts[0].rs.includes("early") && R.parts[0].cond.some((c) => c.k === "otype" && c.v === "速攻"), "相手のデッキのタイプの条件＋早めに使う");
R = A.readAnswer("切り札だから絶対マナに置かないで", { cards: NAMES, card: "切り札くん" });
ok(R.parts[0] && R.parts[0].n === "切り札くん" && R.parts[0].rs.includes("fin") && R.parts[0].rs.includes("nomana") && R.parts[0].w === 1.5, "カード名なし→質問のカード・切り札・マナに置かない・いつも");
R = A.readAnswer("序盤は軽いカードを使う", { cards: NAMES, card: "デスゲート" });
ok(R.policies.length === 1 && R.policies[0].act.tag === "small" && R.policies[0].cond[0].k === "turn", "カードの種類の考え方は方針（コストで効く）");
ok(A.readAnswer("どれでもいいよ", { cards: NAMES }).any, "どれでもいい");
R = A.readAnswer("《除去A》はこの対戦では使わないから。今日は眠い", { cards: NAMES });
ok(R.parts[0].rs.includes("nouse") && R.unknown.length === 1, "使わない＋読めない文は unknown");

// ---- 似たカードへの広がり ----
const at = {
  除去A: { civ: ["水"], cost: 4, tags: ["spell", "removal"], races: [] },
  除去B: { civ: ["水"], cost: 5, tags: ["spell", "removal"], races: [] },
  ジャングルC: { civ: ["自然"], cost: 3, tags: ["creature"], races: ["ビーストフォーク"] },
  竜A2: { civ: ["火"], cost: 6, tags: ["creature"], races: ["アーマード・ドラゴン"] },
  竜B2: { civ: ["火"], cost: 7, tags: ["creature"], races: ["アーマード・ドラゴン"] },
  光D: { civ: ["光"], cost: 2, tags: ["creature"], races: [] },
};
const attr = (n) => at[n] || null;
const card = (n, extra = {}) => ({ id: n, n, ...at[n], tags: Object.fromEntries((at[n].tags || []).map((t) => [t, 1])), ...extra });
askF({ kind: "role", qk: "role:除去A", card: "除去A", keys: [K], q: "《除去A》はどんな時に使うカード？" });
let q = C.loadChat().pop();
let r = C.answerCpu(q.id, "", "除去だから後に取っておいて", { cards: NAMES, attr });
console.log("   返事:", r);
ok(/わかった/.test(r) && /除去/.test(r) && /広げる/.test(r), "返事に、わかったことと広げ方");
let p = C.loadProfiles()[K];
const exB = A.exFx(p.notes.ex, "charge", card("除去B"), { turn: 3 });
const exC = A.exFx(p.notes.ex, "charge", card("ジャングルC"), { turn: 3 });
ok(exB < -0.5, `似たカード（除去B）もマナに置きにくくなる（${exB.toFixed(2)}）`);
ok(exC === 0, "関係ないカード（ジャングルC）には効かない");
ok(C.pickCharge([card("除去B"), card("ジャングルC")], null, 3).n === "除去B" && C.pickCharge([card("除去B"), card("ジャングルC")], p, 3).n === "ジャングルC", "マナに置くカードが変わる");

// 特徴が似ているカード（同じ文明・種族・近いコスト）にも少し
askF({ kind: "role", qk: "role:竜A2", card: "竜A2", keys: [K], q: "《竜A2》はどんな時に使うカード？" });
q = C.loadChat().pop();
r = C.answerCpu(q.id, "", "このデッキだと使わないからマナに置いていい", { cards: NAMES, attr });
console.log("   返事:", r);
p = C.loadProfiles()[K];
const sA = A.exFx(p.notes.ex, "charge", card("竜A2"), { turn: 3 });
const sB = A.exFx(p.notes.ex, "charge", card("竜B2"), { turn: 3 });
ok(sA > sB && sB > 0, `同じカードがいちばん強く、似たカード（竜B2）にも弱く効く（${sA.toFixed(2)} > ${sB.toFixed(2)}）`);
ok(A.exFx(p.notes.ex, "charge", card("ジャングルC"), { turn: 3 }) === 0, "似ていないカードには効かない");

// 色が必要 → マナにない文明のカード全部
askF({ kind: "charge", qk: "charge:x:ジャングルC", card: "ジャングルC", keys: [K], q: "《ジャングルC》をマナに置いたね。どうして？", turn: 2 });
q = C.loadChat().pop();
r = C.answerCpu(q.id, "", "自然の色が必要だったから", { cards: NAMES, attr });
console.log("   返事:", r);
p = C.loadProfiles()[K];
ok(A.exFx(p.notes.ex, "charge", card("光D", { newCiv: true }), { turn: 2 }) > 0 && A.exFx(p.notes.ex, "charge", card("光D", { newCiv: false }), { turn: 2 }) === 0, "色が必要：マナにない文明のカードだけ置きやすく（ほかのカードにも）");

// ---- マナに置くカードの候補から選ぶ質問 ----
const cands = ["除去B", "竜B2", "ジャングルC"].map((n, i) => ({ n, s: 5 - i, a: at[n] }));
askF({ kind: "cpucharge", qk: "cpucharge:t:除去B>竜B2", card: "除去B", cands, sit: { turn: 2, mana: 1, hand: 6 }, keys: [K], q: "マナに置くカードをこの中から選んだよ。どれが正しかった？" });
q = C.loadChat().pop();
ok(C.optsOf(q).length === 4 && C.optsOf(q)[0][1].includes("置いた") && C.optsOf(q)[3][0] === "any", "選択肢：候補のカード＋どれでもいい");
const before = C.rankCharge([card("除去B"), card("竜B2")], C.loadProfiles()[K], 2, { turn: 2 });
r = C.answerCpu(q.id, "pick:竜B2");
console.log("   返事:", r);
const after2 = C.rankCharge([card("除去B"), card("竜B2")], C.loadProfiles()[K], 2, { turn: 2 });
ok(after2[0].c.n === "竜B2" && after2.find((x) => x.c.n === "竜B2").s > before.find((x) => x.c.n === "竜B2").s, "選んだカードが同じ場面でマナに置かれやすくなる");
ok(/竜B2/.test(r) && /わかった/.test(r), "返事に選んだカード");
// 似た場面（3ターン目）にも効き、離れた場面（9ターン目）では弱い
const pp = C.loadProfiles()[K];
const near = A.exFx(pp.notes.ex, "charge", card("竜B2"), { turn: 3 });
const far = A.exFx(pp.notes.ex, "charge", card("竜B2"), { turn: 9 });
ok(near > far && far > 0, `似た場面ほど強く（${near.toFixed(2)} > ${far.toFixed(2)}）`);
// 文で答える
askF({ kind: "cpucharge", qk: "cpucharge:t2", card: "竜B2", cands: cands.slice(1).concat([{ n: "除去A", s: 1, a: at["除去A"] }]), sit: { turn: 4 }, keys: [K], q: "どれが正しかった？" });
q = C.loadChat().pop();
r = C.answerCpu(q.id, "", "《ジャングルC》のほうがよかった。《竜B2》は切り札だから残して", { cards: NAMES, attr });
console.log("   返事:", r);
ok(/ジャングルC/.test(r) && /切り札/.test(r), "文の答え：選んだカードと、ほかのカードの理由の両方");
ok(C.loadProfiles()[K].notes.roles["竜B2"] === "fin", "《竜B2》は切り札に");
// 読めない答えは正直に
askF({ kind: "cpucharge", qk: "cpucharge:t3", card: "竜A2", cands, sit: { turn: 5 }, keys: [K], q: "どれが正しかった？" });
q = C.loadChat().pop();
r = C.answerCpu(q.id, "", "うーん、なんか微妙", { cards: NAMES, attr });
console.log("   返事:", r);
ok(/読み取れなかった/.test(r), "読めない答えは正直に伝える");

// ---- 攻撃の場面 ----
askF({ kind: "cpuatk", qk: "cpuatk:x", card: "竜A2", sit: { turn: 5, oshield: 2, oblk: 1 }, keys: [K], q: "攻撃したけど、どうだった？" });
q = C.loadChat().pop();
C.answerCpu(q.id, "wait");
p = C.loadProfiles()[K];
const gNear = C.aggression(p, { turn: 5, oshield: 2, oblk: 1 });
const gFar = C.aggression(p, { turn: 2, oshield: 5, oblk: 0 });
ok(gNear < gFar, `似た場面ほど攻撃をがまんする（${gNear.toFixed(2)} < ${gFar.toFixed(2)}）`);

// ---- 覚えたことの一覧・消す・書き出し ----
const L = C.listTaught([K]);
ok(L.examples.length >= 5 && L.examples.every((x) => x.label), "覚えたことに例が出る");
const n0 = C.loadProfiles()[K].notes.ex.length;
C.forgetTaught(L.examples[0].id);
ok(C.loadProfiles()[K].notes.ex.length === n0 - 1, "例を消せる");
const ex = JSON.parse(JSON.stringify(C.exportCpuData()));
const cur = C.loadProfiles();
cur[K].lines = 999;
cur[K].notes.ex = [];
localStorage.setItem("dmlog_cpu_prof", JSON.stringify(cur));
C.importCpuData(ex);
ok(C.loadProfiles()[K].notes.ex.length === n0 - 1, "読み込みで例が戻る（行数の多い記録を残しても）");
ok(C.buildCpuProfile(K, []).notes.ex.length === n0 - 1, "buildCpuProfile に例が入る");
// teachCpu でも例を覚える
C.teachCpu("《除去A》は大事だから残して", { keys: [K], cards: NAMES, attr });
ok(A.exFx(C.loadExamples(K), "charge", card("除去B"), { turn: 3 }) < 0, "teachCpu の教えも似たカードに広がる");
// カード名の見つけ方：名前の前の部分だけ（「ハンプティ」）でも見つける・長い名前の中の短い呼び名では別のカードを拾わない
{
  const L = ["ハンプティ・ルピア", "マジシャン・ルピア", "アリス・ルピア", "アリスの突撃インタビュー"];
  ok(A.findCardsIn("ハンプティはマナに置いていいよ", L).join() === "ハンプティ・ルピア", "名前の前の部分だけでもカードがわかる");
  ok(A.findCardsIn("アリスの突撃インタビューは早めに", L).join() === "アリスの突撃インタビュー", "長い名前の中の「アリス」で《アリス・ルピア》を拾わない");
  ok(A.findCardsIn("《アリス・ルピア》は切り札", L).join() === "アリス・ルピア", "《アリス・ルピア》の中の「ルピア」でほかのルピアを拾わない");
  ok(A.findCardsIn("ルピアは早めに", L).length === 3, "「ルピア」だけなら、ルピアのカードを全部");
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
