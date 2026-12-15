// CPUに聞く（覚えていることを答える）・「あとで答える」のテスト：node tools/cpu-recall-test.mjs [CPUの書き出しファイル]
import { readFileSync, existsSync } from "node:fs";
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const M = await import(new URL("../src/importMerge.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const K = "相手：テスト";

// ---- 質問か、教える文か ----
["《A》はどう使う？", "マナに置くカードはどう考えてる？", "攻撃しない理由は？", "前に何て答えた？", "序盤の時どうする?", "覚えていることを教えて", "なぜ攻撃しなかったの"].forEach((t) => ok(C.isCpuQuestion(t), `質問：${t}`));
["序盤はマナを伸ばす", "《A》は早めに使って", "もっと攻めて", "相手のシールドが2枚以下なら全員で攻撃", "切り札は温存"].forEach((t) => ok(!C.isCpuQuestion(t), `教える文：${t}`));

// ---- 何も覚えていない ----
let r = C.askAboutCpu("《ドローくん》はどう使う？", { keys: [K], cards: ["ドローくん"] });
ok(/まだ何も教えてもらっていない/.test(r), "覚えていないことは正直に言う");
ok(C.loadChat().some((x) => x.kind === "query" && x.reply === r && x.a), "聞いたことはチャットに残る（答え済み）");

// ---- 答えた質問を覚えて、聞かれたら前の答えを引用する ----
C.askCpu({ kind: "role", qk: "role:ドローくん", q: "《ドローくん》はどんな時に使うカード？", card: "ドローくん", keys: [K] });
const q1 = C.loadChat().find((x) => x.qk === "role:ドローくん");
C.answerCpu(q1.id, "", "手札が少ない時に引くカード。序盤は使わずに残す", { cards: ["ドローくん"] });
r = C.askAboutCpu("《ドローくん》はどう使う？", { keys: [K], cards: ["ドローくん"] });
console.log("   返事:", r.replace(/\n/g, " / "));
ok(/前にこう教えてもらったよ/.test(r) && r.includes("手札が少ない時に引くカード") && /（\d+\/\d+）/.test(r), "カードの質問：前の答えを日付つきで引用");
r = C.askAboutCpu("前に何て答えた？", { keys: [K] });
ok(r.includes("手札が少ない時に引くカード"), "前の答えの一覧");
C.teachCpu("相手のシールドが2枚以下なら全員で攻撃", { keys: [K] });
r = C.askAboutCpu("攻撃はどう考えてる？", { keys: [K] });
console.log("   返事:", r.replace(/\n/g, " / "));
ok(/シールドが2枚以下なら、全員で攻撃/.test(r), "攻撃の質問：教えた考え方を答える");
r = C.askAboutCpu("相手のシールドが2枚以下の時どうする？", { keys: [K] });
ok(/全員で攻撃/.test(r), "「〜の時どうする？」：条件の合う考え方を答える");
r = C.askAboutCpu("《知らないカード》はどう使う？", { keys: [K], cards: ["ドローくん"] });
ok(/《知らないカード》のことは、まだ何も/.test(r) && !r.includes("ドローくん"), "知らないカードは知らないと言う（別のカードにしない）");

// ---- あとで答える ----
C.askCpu({ kind: "noatk", qk: "noatk:t3", q: "3ターン目、攻撃しなかったね。どうして？", keys: [K] });
const q2 = C.loadChat().find((x) => x.qk === "noatk:t3");
C.skipChat(q2.id);
ok(C.listLater().some((x) => x.id === q2.id), "飛ばした質問は「あとで答える」に入る");
ok(!C.askCpu({ kind: "noatk", qk: "noatk:t3", q: "同じ質問", keys: [K] }), "同じ質問は一度だけ");
C.askCpu({ kind: "cpucharge", qk: "cc:1", q: "1ターン目に《A》をマナに置いたけど、それでよかった？", card: "A", cands: [{ n: "A", a: { cost: 2 } }, { n: "B", a: { cost: 5 } }], keys: [K] });
const q3 = C.loadChat().find((x) => x.qk === "cc:1");
C.askCpu({ kind: "cpuuse", qk: "cu:1", q: "《B》を使ったタイミングは？", card: "B", turn: 3, keys: [K] });
ok(C.listLater().some((x) => x.id === q3.id), "新しい質問が来たら、前の答えていない質問もためる");
C.stockOpenChat();
const q4 = C.loadChat().find((x) => x.qk === "cu:1");
ok(C.listLater().some((x) => x.id === q4.id), "チャットを閉じたら、答えていない質問をためる");
// 書き出し → 消す → 読み込みで戻る
const ex = JSON.parse(JSON.stringify(C.exportCpuData()));
ok((ex.prof[K].notes.later || []).length >= 3, "書き出しに入る");
localStorage.setItem("dmlog_cpu_prof", "{}");
localStorage.setItem("dmlog_cpu_chat", "[]");
ok(C.listLater().length === 0, "消した");
C.importCpuData(ex);
ok(C.listLater().length === 3, "読み込みで戻る");
// チャットの履歴がなくても答えられる（候補のボタンも同じ）
const it3 = C.listLater().find((x) => x.id === q3.id);
ok(C.optsOf(it3.q).some((o) => o[0] === "pick:B"), "マナの質問は候補のボタンで答えられる");
r = C.answerLater(q3.id, "pick:B", "", { cards: ["A", "B"] });
ok(/《B》をマナに置く/.test(r), "あとで答えた答えを覚える");
ok(!C.listLater().some((x) => x.id === q3.id), "答えたら一覧から消える");
C.dropLater(q4.id);
ok(C.listLater().length === 1, "消すで消える");
// 答えた・消したことは、まとめても戻らない（質問の id ごとに1つ）
C.importCpuData(ex);
ok(C.listLater().length === 1 && C.listLater()[0].id === q2.id, "読み込み（まとめる）：答えた・消した質問は戻らない");
const cur = { [K]: { notes: { later: [{ id: "x1", qk: "a", st: 1, at: 1, q: { q: "Q1" } }] } } };
M.mergeCpuAll(cur, { [K]: { uid: "zz", notes: { later: [{ id: "x1", qk: "a", st: 1, at: 1, q: { q: "Q1" }, done: 5 }, { id: "x2", qk: "b", st: 2, at: 2, q: { q: "Q2" } }] } } });
ok(cur[K].notes.later.length === 2 && cur[K].notes.later.find((x) => x.id === "x1").done === 5, "mergeCpuAll：質問の id でまとめ、答えた方を残す");
// しばらく聞かない種類には印
const q2b = C.loadChat().find((x) => x.qk === "noatk:t3") || { id: q2.id };
C.askCpu({ kind: "noatk", qk: "noatk:t5", q: "5ターン目、攻撃しなかったね。どうして？", keys: [K] });
const q5 = C.loadChat().find((x) => x.qk === "noatk:t5");
C.muteSimilar(q5.id);
const L = C.listLater();
ok(L.some((x) => x.id === q5.id && x.muted) && L.some((x) => x.id === q2b.id && x.muted), "しばらく聞かない種類は印をつけて残す");

// ---- 本物の書き出し（あれば）：前の答えを引用して答える ----
const file = process.argv[2] || "/tmp/claude-0/-home-user/cb843331-5fd4-5be4-bad3-51657dfc4275/scratchpad/user_cpu.json";
if (existsSync(file)) {
  localStorage.setItem("dmlog_cpu_prof", "{}");
  C.importCpuData(JSON.parse(readFileSync(file, "utf8")));
  const free = Object.values(C.loadProfiles()).flatMap((p) => (p.notes && p.notes.free) || []);
  const f = free.find((x) => x.card && x.a && x.a.length > 6);
  if (f) {
    r = C.askAboutCpu(`《${f.card}》はどう使う？`, {});
    ok(r.includes(f.a.slice(0, 20)), `本物のデータ：《${f.card}》の前の答えを引用`);
  }
  r = C.askAboutCpu("攻撃しない理由は？", {});
  ok(/前にこう教えてもらったよ/.test(r), "本物のデータ：攻撃しない理由の前の答え");
} else console.log("（本物の書き出しファイルがないので、そのテストは飛ばしました）");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
