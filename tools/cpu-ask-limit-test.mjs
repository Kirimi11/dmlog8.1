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

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
