// 教えた言葉を、その場面の動きに正しくつなげる（2026-12-27）：node tools/cpu-reach-test.mjs
// ①読み方（言葉の説明・短い返事・「なんで〜しなかったの？」・損得の比べ） ②会話の流れ（Gemini なし） ③Gemini に渡すもの ④前の教えの読み直し→「改善の提案」 ⑤手選びに効く
const { lookup } = await import("./cpu-rl/common.mjs");
const C = await import("../src/cpu.js");
const T = await import("../src/cpuTalk.js");
const LT = await import("./local-talk.mjs"); // 前の控えの読み方（アプリからは外した。型の読み取りの部品のテスト用）
const K = await import("../src/cpuThink.js");
const R = await import("../src/cpuReach.js");
const H = await import("../src/cpuRecheck.js");
const V = await import("../src/cpuReview.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const reset = () => ["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_recheck", "dmlog_cpu_reach", "dmlog_cpu_proposals", "dmlog_cpu_review"].forEach((k) => localStorage.removeItem(k));
const les = () => C.loadLes(C.ALL_ME, null, true);
const lean1 = (l) => l.lean.map((x) => `${x.a}${x.v > 0 ? "+" : "-"}${((x.f && x.f.names) || []).join("|")}`).join(",");
const A = "PP-「P」", B = "単騎連射 マグナム", D = "カンゴク入道", cards = [A, B, D, "キャディ・ビートル"];
const noAi = { readKey: async () => "" };

// ---- ① 読み方 ----
ok(JSON.stringify(R.wordSay("走るってのは攻撃するって意味だよ")) === '{"w":"走る","to":"攻撃する"}', "言葉の説明を見分ける");
ok(["この場合は攻撃するって意味ね", "大事なのは攻撃すること", "相手が殴ってきた時は攻撃すること", "《カンゴク入道》は切り札の意味"].every((x) => !R.wordSay(x)), "ふつうの教えを、言葉の説明と取りちがえない");
const W = [{ w: "走る", to: "攻撃する" }];
ok(["走って:攻撃して", "走らなかったの:攻撃しなかったの", "走らせて:攻撃させて", "走ろう:攻撃しよう", "走れば:攻撃すれば"].every((x) => R.useWords(x.split(":")[0], W) === x.split(":")[1]), "覚えた言葉を、活用も合わせて読む");
ok(R.shortSay("4ターン目の話だよ").v === 4 && R.shortSay("そうじゃない").k === "no" && !R.shortSay("4ターン目に出して") && !R.shortSay("ちがうカードを出して"), "短い返事を見分ける");
const rd = (t, o) => R.readReach(t, { cards, turn: 4, ...o });
let r = rd(`なんで《${A}》で攻撃しなかったの？`);
ok(r.idea && lean1(r.lessons[0]) === `atk+${A}` && r.lessons[0].cond.map((c) => c.op + c.v).join() === ">=3,<=5", "「なんで〜しなかったの？」＝その場面では〜する");
ok(lean1(rd(`なんで《${B}》を使ったの？`).lessons[0]) === `use-${B}` && lean1(rd("なんで走らなかったの？", { words: W }).lessons[0]) === "atk+", "「なんで〜したの？」は反対向き・覚えた言葉も読む");
ok(!rd("なんで負けたの？"), "動きの話でなければ、無理に決まりにしない");
r = rd("相手の手札が増える損より、数を減らせる得の方が大きいからやった方がいい", { prev: [{ text: `なんで《${A}》で攻撃しなかったの？`, turn: 4 }] });
ok(lean1(r.lessons[0]) === `atk+${A}` && /得の方が大きい/.test(r.lessons[0].why) && !r.idea, "損得の比べ：直前に話していた動きの理由になる");
ok(!rd("相手の手札が増える損より、数を減らせる得の方が大きいからやった方がいい") && !rd("損より得が大きいからやった方がいい", { prev: [{ text: `なんで《${A}》で攻撃しなかったの？`, turn: 7 }] }), "何の動きかわからない・ちがう場面の話なら、決まりにしない");
ok(lean1(rd(`このターンは《${D}》をマナに置いた方が、《${B}》を残せるからよくない？`).lessons[0]) === `charge+${D}`, "理由に出てきたカードを、動きのカードに混ぜない");

// ---- ② 会話の流れ（Gemini なし） ----
const snap = (t) => ({ t, hand: cards.map((n) => ({ n })), mana: t, free: t, bz: [{ n: A, p: 3000 }], ob: [], sh: 5, osh: 4 });
const Ts = [2, 3, 4].map((t) => ({ t, snap: snap(t), acts: [{ a: "use", n: B }] }));
const G = { id: "g1", at: Date.now(), end: Date.now(), upd: Date.now(), turns: Ts, cpuWin: false };
const say = (x, t = 4, o = {}) => (o.ai && o.ai !== noAi ? T.talkTurn : LT.turnLocal)(G, Ts.find((y) => y.t === t), [], x, { keys: [], cards, card: lookup, ai: noAi, ...o });
const wait = () => new Promise((f) => setTimeout(f, 4));
reset();
r = await say("走るってのは攻撃するって意味だよ");
ok(!les().length && C.loadWords().length === 1 && /言葉として覚えた/.test(r), "言葉の説明は「いつも攻撃する」の決まりにならない");
let props = [];
await wait();
r = await say(`なんで《${A}》で走らなかったの？`, 4, { propose: (p) => props.push(p) });
ok(!les().length && props.length === 1 && lean1(props[0].data.lessons[0]) === `atk+${A}` && /改善の提案/.test(r), "たずねる形は、勝手に覚えず「改善の提案」へ");
ok(props[0].data.lessons[0].pos.t === 4 && props[0].data.lessons[0].pos.hand.length === 4 && /手札《PP-「P」》/.test(K.lessonSub(props[0].data.lessons[0])), "教えた時の盤面を、教えといっしょに残す");
await wait();
r = await say("相手の手札が増える損より、数を減らせる得の方が大きいからやった方がいい");
ok(les().length === 1 && lean1(les()[0]) === `atk+${A}` && /続きだね/.test(r), "損得の比べが、直前の話の動きとして残る");
reset();
await say(`《${D}》は温存して`, 2);
await wait();
ok(les().length === 1, "（準備）2ターン目の話として覚える");
r = await say("4ターン目の話ね", 2);
ok(les().length === 1 && les()[0].pos.t === 4 && /4ターン目の話だね/.test(r), "場面の言い直し：前の受け取り方を、その場面で読み直した物に替える");
await wait();
r = await say("ちがう", 2);
ok(les().length === 1 && les()[0].unread && /やめたよ/.test(r) && /どう動けば/.test(r), "「ちがう」：直前の受け取り方をやめて、1つだけ聞く");
reset();
V.saveReviews ? V.saveReviews([G]) : localStorage.setItem(V.REVIEW_KEY || "dmlog_cpu_reviews", JSON.stringify([G]));
C.saveChat([{ id: "w1", at: 1, kind: "teach", user: `ここは《${A}》で攻撃してほしかった`, a: "teach", reply: "考えているよ…", wait: Date.now() - 200000, pos: { g: "g1", t: 4 } }]);
await T.pumpTalk({ cards, card: lookup, ai: { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async () => JSON.stringify({ reply: "うん。", lessons: [{ say: "", when: "", lean: [{ a: "atk", v: 2 }] }] }) } }, true);
ok(les().length === 1 && les()[0].cond.length === 2 && les()[0].by === "ai" && C.loadChat()[0].reply.startsWith("うん。"), "画面を閉じて止まった話も、あとでその場面の話として返事をする");

// ---- ③ Gemini に渡すもの ----
reset();
C.addWords(W);
const log = [];
const ai = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, p) => (log.push(p[0].text), JSON.stringify({ reply: "なるほどね。", lessons: [{ say: "", when: "", lean: [{ a: "atk", v: 2 }] }], words: [{ w: "寝かす", to: "タップする" }] })) };
await say("そこは走ってほしかった", 4, { ai });
ok(/走る＝攻撃する/.test(log[0]) && /直前の話の続き/.test(log[0]) && C.loadWords().length === 2, "覚えた言葉と、短い返事の読み方を渡す・新しい言葉も覚える");
ok(les()[0].cond.length === 2 && les()[0].pos.t === 4, "場面のない「攻撃する」は、そのターンの前後だけにする");

// ---- 知らない用語：1つだけ聞いて、答えを覚える ----
reset();
let r1 = await say("相手がモグモグしたら攻撃して", 4, { ai: noAi });
ok(les().every((l) => l.unread), "聞いている間は、弱い決まりにもしない");
ok(/^「モグモグ」ってどういう意味？$/.test(r1) && !C.loadWords().length, "知らない言葉は、1つだけ短く聞く（Gemini なし）");
r1 = await say("手札を全部使うってこと", 4, { ai: noAi });
ok(C.loadWords().map((x) => x.w + "=" + x.to).join() === "モグモグ=手札を全部使う" && /覚えたよ/.test(r1) && !/どういう意味/.test(r1), "答えを意味として覚え、元の話を読み直す（また聞かない）");
reset();
const log2 = [];
const ai2 = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, p) => (log2.push(p[0].text), JSON.stringify(log2.length === 1 ? { reply: "教えて。", lessons: [], unknown: "むにむに" } : { reply: "それなら攻撃するね。", words: [{ w: "むにむに", to: "手札を整える" }], lessons: [{ say: "", when: "", lean: [{ a: "atk", v: 2 }] }] })) };
r1 = await say("ここはむにむにしてから殴る", 4, { ai: ai2 });
ok(r1 === "「むにむに」ってどういう意味？" && log2.length === 1, "Gemini が知らない言葉も、同じ1回のお願いの中で聞く");
r1 = await say("手札を整えるって意味だよ", 4, { ai: ai2 });
ok(log2.length === 2 && /「むにむに」の意味を聞いた/.test(log2[1]) && C.loadWords().some((x) => x.w === "むにむに") && /ここはむにむにしてから殴る/.test(log2[1]) && les().filter((l) => !l.unread).length === 1 && !les().some((l) => l.unread), "答えのあと、意味をつけて元の話を読み直す（お願いは1回だけ）");
reset();
r1 = await say("ここは「ケア」が大事", 4, { ai: noAi });
ok(!/どういう意味/.test(r1), "用語集にある言葉は聞かない");
reset();
C.saveChat([{ id: "q1", at: Date.now(), ans: Date.now(), kind: "teach", user: "x", a: "teach", reply: "「モグモグ」ってどういう意味？", askw: "モグモグ" }]);
r1 = await say("やっぱりいいや", 4, { ai: noAi });
ok(!C.loadWords().length && /ここまで/.test(r1), "答えたくない時は、覚えずに終わる");
C.addWords([{ w: "走る", to: "攻撃する" }]); C.addWords([{ w: "走る", to: "ブロックする" }]);
ok(C.loadWords().length === 1 && C.loadWords()[0].to === "ブロックする", "意味を直せる");
C.dropWord("走る");
ok(!C.loadWords().length, "消せる");
C.addWords([{ w: "走る", to: "攻撃する" }]);
const ex = C.exportCpuData(null); reset(); C.importCpuData(JSON.parse(JSON.stringify(ex)));
ok(C.loadWords().length === 1, "書き出し・読み込みで残る");

// ---- ④ 前の教えの読み直し ----
reset();
const P0 = await import("../src/cpuPropose.js");
C.addLes([C.ALL_ME], [
  { id: "a1", at: 1000, src: `なんで《${A}》で走らなかったの？`, lean: [], cond: [], not: [], unread: true },
  { id: "a2", at: 2000, src: "走るってのは攻撃するって意味だよ", lean: [{ a: "atk", v: 1.6 }], cond: [], not: [] },
  { id: "a3", at: 3000, src: "損より得が大きいからやった方がいい", lean: [], cond: [], not: [], unread: true },
  { id: "a4", at: 4000, src: "除去は温存して", lean: [{ a: "use", v: -1, f: { tags: ["removal"] } }], cond: [], not: [] },
]);
const info = (at) => ({ id: "i" + at, at, kind: "info", qk: "info:review:" + at, q: `（振り返り）5ターン目、手札《${A}》、マナ4。`, a: "info" });
C.saveChat([info(999), ...les().slice(0, 1).map((l) => ({ id: "c1", at: 1000, ans: 1000, kind: "teach", user: l.src, a: "teach", reply: "?" })), info(1999), { id: "c2", at: 2000, ans: 2000, kind: "teach", user: les()[1].src, a: "teach", reply: "?" }, info(2999), { id: "c3", at: 3000, ans: 3000, kind: "teach", user: les()[2].src, a: "teach", reply: "?" }]);
const before = JSON.stringify(les());
ok((await H.runReach({ cards, propose: P0.propose, ai: noAi })) === 0 && !P0.openProposals().length, "Gemini が使えない時は、言葉の型だけの読み直しを提案しない");
const aiR = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, p) => ((aiR.t = p[0].text), JSON.stringify({ items: [{ id: "a1", st: "fix", mean: "攻撃してほしかった", lesson: { why: "得の方が大きいから", cond: [{ k: "turn", op: ">=", v: 4 }, { k: "turn", op: "<=", v: 6 }], lean: [{ a: "atk", v: 1.6, f: { names: [A] } }] } }, { id: "a2", st: "none", mean: "言葉の説明" }] })) };
const n = await H.runReach({ cards, propose: P0.propose, ai: aiR });
ok(/言葉の型だけで読むと/.test(aiR.t), "言葉の型だけで読んだ結果は、手がかりとして渡す");
const ps = P0.openProposals();
ok(n === 2 && ps.length === 2 && JSON.stringify(les()) === before, "読みちがえた教えは、勝手に変えずに提案する（同じ動きに行き着く物は1つに）");
const pa = ps.find((p) => p.data.lessons.length), pw = ps.find((p) => !p.data.lessons.length);
ok(pa.data.drop.join() === "a1,a3" && lean1(pa.data.lessons[0]) === `atk+${A}` && pa.data.lessons[0].cond.map((c) => c.v).join() === "4,6" && /前の受け取り方/.test(pa.ev), "直した読み方・前の受け取り方・場面を書く");
ok(pw.data.drop.join() === "a2" && pw.data.words[0].w === "走る", "言葉の説明は、決まりをやめて言葉にする提案");
P0.decide(pw.id, false);
ok((await H.runReach({ cards, propose: P0.propose, ai: aiR })) <= 1 && P0.openProposals().length === 1, "「入れない」にした物は、もう出さない");

// ---- ⑤ 手選びに効く ----
const ctx = (l) => ({ turn: 4, board: 1, oboard: 0, oblk: 0, shield: 5, oshield: 4, hand: 3, ohand: 3, les: l });
const lk = [{ id: "x", cond: [], not: [], lean: [{ a: "atk", v: -1.6, f: { names: [A] } }] }];
ok(C.attackEdge(null, ctx(lk), { n: A, p: 3000 }) < C.attackEdge(null, ctx([]), { n: A, p: 3000 }) && C.attackEdge(null, ctx(lk), { n: B, p: 3000 }) === C.attackEdge(null, ctx([]), { n: B, p: 3000 }), "「《A》で攻撃する／しない」は、そのカードの攻撃だけに効く");
ok(/ハイパー化する/.test(K.lessonLabel({ cond: [], lean: [{ a: "hyper", v: 1.6, f: { names: [A] } }] })) && K.cleanLean({ a: "hyper", v: 1, f: { names: [A] } }, [A]) && !K.cleanLean({ a: "hyper", v: 1 }, [A]), "ハイパー化の教えを受け取れる");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
