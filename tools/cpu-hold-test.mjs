// CPUとの会話：Gemini が答えられない時は、返事を作らず何も覚えず「返事待ち」にし、あとで送った順にまとめて返事をする（12-28）：node tools/cpu-hold-test.mjs
// ①答えられない時 ②あとでまとめて返事 ③モデルの切り替え・待ち・形のくずれ（gemini.js と合わせて） ④くずれた答えの読み取り ⑤大きな考え方・質問・不満 ⑥前の控えで覚えた物の見直し
await import("./cpu-rl/common.mjs");
const C = await import("../src/cpu.js");
const T = await import("../src/cpuTalk.js");
const K = await import("../src/cpuThink.js");
const G = await import("../src/gemini.js");
const H = await import("../src/cpuRecheck.js");
const I = await import("../src/cpuIdeas.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const reset = () => (["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_recheck", "dmlog_cpu_reach", "dmlog_cpu_proposals", "dmlog_gemini_usage"].forEach((k) => localStorage.removeItem(k)), G.resetGeminiState());
const les = () => C.loadLes(C.ALL_ME, null, true);
const cards = ["カンゴク入道", "PP-「P」"];
const err = (kind) => async () => { throw Object.assign(new Error("secret key AIza"), { kind }); };
const base = { scene: null, cards, card: () => null };
const mk = (call) => ({ readKey: async () => "k", readUsage: async () => ({ count: 0 }), call });
const row = (i = -1) => C.loadChat().slice(i)[0];

// ---- ① ----
reset();
let r = await T.talkCpu("除去は温存して", { ...base, ai: mk(err("quota")) });
ok(r === "" && !les().length && !Object.values(C.loadProfiles()).some((p) => p.notes && ((p.notes.policy || []).length || (p.notes.memo || []).length)), "答えられない時は、返事を作らず、教え・決まり・メモのどれにも残さない");
ok(row().user === "除去は温存して" && row().hold.why === "quota" && !row().reply && !row().wait, "送った文は、理由つきの返事待ちで残る");
ok(["nokey", "key", "location", "quota", "minute", "busy", "timeout", "net", "model", "shape", "empty", "?"].every((k) => T.holdWhy(k).length === 2 && !/AIza|error|kind/i.test(T.holdWhy(k).join())), "どの失敗でも、日本語の短い理由とくわしい理由がある");
await T.talkCpu("鍵のない時", { ...base, ai: { readKey: async () => "" } });
ok(row().hold.why === "nokey", "キーがない時は、そう言う");
C.clearChat();
ok(C.loadChat().length === 2, "会話の履歴を消しても、返事待ちは残る");
T.dropHeld(row().id);
ok(C.loadChat().length === 1, "取り消せる");

// ---- ② ----
await T.talkCpu("手札は大事に", { ...base, ai: mk(err("net")) });
await T.talkCpu("《PP-「P」》は早めに出して", { ...base, ai: mk(err("busy")) });
const log = [];
const many = mk(async (k, p) => (log.push(p[0].text), JSON.stringify({ items: [{ no: 2, reply: "手札、大事にするね。", lessons: [] }, { no: 1, reply: "除去は残しておく。", lessons: [{ say: "除去は温存", lean: [{ a: "use", v: -1.5, f: { tags: ["removal"] } }] }] }, { no: 3, reply: "先に出すよ。", lessons: [{ say: "", lean: [{ a: "use", v: 2, f: { names: ["PP-「P」"] } }] }] }] })));
await T.pumpTalk({ ...base, ai: many }, "all");
ok(log.length === 1 && log[0].indexOf("【1】プレイヤーの言葉：「除去は温存して」") < log[0].indexOf("【3】プレイヤーの言葉：「《PP-「P」》は早めに出して」"), "たまった分は、送った順に、1回のお願いにまとめる");
ok(C.loadChat().map((x) => x.reply).join() === "除去は残しておく。\n（覚えたこと：除去は温存）,手札、大事にするね。,先に出すよ。\n（覚えたこと：《PP-「P」》は先に使う）" && C.loadChat().every((x) => !x.hold && !x.wait), "番号で、それぞれの言葉に返事が入る");
ok(les().length === 2 && les().every((l) => l.by === "ai"), "その時に覚え、Gemini が読んだ物の印を付ける");
reset();
await T.talkCpu("一つ目", { ...base, ai: mk(err("quota")) });
r = await T.talkCpu("二つ目", { ...base, ai: mk(async () => JSON.stringify({ items: [{ no: 1, reply: "いち", lessons: [] }, { no: 2, reply: "に", lessons: [] }] })) });
ok(r === "に" && C.loadChat().map((x) => x.reply).join() === "いち,に", "次の言葉を送った時も、前の返事待ちから順に答える");
reset();
await T.talkCpu("一つ目", { ...base, ai: mk(err("busy")) });
let calls = 0;
const cnt = mk(async () => (calls++, JSON.stringify({ reply: "はい", lessons: [] })));
await T.pumpTalk({ ...base, ai: cnt });
ok(calls === 0, "混雑で断られた直後は、自動では聞かない");
C.saveChat(C.loadChat().map((x) => ({ ...x, hold: { ...x.hold, at: Date.now() - 60000 } })));
await T.pumpTalk({ ...base, ai: cnt });
ok(calls === 1 && row().reply === "はい", "少し時間がたったら、自動で聞いて返事が入る");
// CPUの質問への答え・デッキの欄
reset();
C.saveChat([{ id: "q1", at: Date.now(), kind: "role", card: "カンゴク入道", q: "《カンゴク入道》はどんな時に使う？" }]);
await T.talkAnswer(C.loadChat()[0], "手札がない時", { ...base, ai: mk(err("quota")) });
ok(row().text === "手札がない時" && row().hold && !les().length, "CPUの質問への答えも、返事待ちになる");
await T.pumpTalk({ ...base, ai: mk(async (k, p) => (log.push(p[0].text), JSON.stringify({ reply: "なるほど。", lessons: [] }))) }, "all");
ok(row().reply === "なるほど。" && log.slice(-1)[0].includes("質問「《カンゴク入道》は"), "あとで、質問と合わせて考える");
reset();
const d = await T.talkDeck(cards, "3ターン目にカンゴクを出す", { ...base, ai: mk(err("quota")) });
ok(d.hold && row().deck.join() === cards.join(), "デッキの欄の言葉も、そのデッキの返事待ちになる");
await T.pumpTalk({ ...base, ai: mk(async () => JSON.stringify({ reply: "出すね。", lessons: [{ say: "3ターン目に出す", lean: [{ a: "use", v: 2, f: { names: ["カンゴク入道"] } }] }] })) }, "all");
ok(T.deckLes(cards).length === 1, "あとで返事が来た時も、そのデッキだけの教えになる");

// ---- ③ 本物の呼び方（つなぐ所だけ、にせ） ----
const fetchOf = (f, log2 = []) => async (u, o) => { const m = u.match(/models\/([^:]+):/)[1]; log2.push(m); const x = f(m, JSON.parse(o.body), log2); return x.s ? { ok: false, status: x.s, json: async () => ({ error: { message: x.m || "", details: x.d || [] } }) } : { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: x.t }] }, finishReason: x.f || "STOP" }] }) }; };
const real = (f, l) => mk((k, p, max, cfg, o) => G.callGemini(k, p, max, cfg, { ...o, sleep: async () => {}, fetch: fetchOf(f, l) }));
const GOOD = JSON.stringify({ reply: "うん。", lessons: [] });
const DAY = { s: 429, m: "quota", d: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] };
reset();
let l2 = [];
r = await T.talkCpu("a", { ...base, ai: real((m) => (/helium|hydrogen|3\.8|3\.6/.test(m) ? DAY : { t: GOOD }), l2) });
ok(r === "うん。" && l2.join() === "gemini-helium,gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite", "前の3つのモデルが全部だめでも、回数の多いモデルが答える");
l2 = [];
const G2 = await import("../src/gemini.js?reload"); // 画面を開き直した時と同じ（中の記憶は空）
await G2.callGemini("k", [{ text: "b" }], 100, {}, { models: G.GEMINI_THINK_MODELS, think: "medium", sleep: async () => {}, fetch: fetchOf(() => ({ t: GOOD }), l2) });
ok(l2.join() === "gemini-3.5-flash-lite" && JSON.parse(localStorage.getItem(G.GEMINI_SPENT_KEY))["gemini-helium"], "使い切ったモデルには、その日はもう聞かない（端末に残す）");
reset();
l2 = [];
r = await T.talkCpu("c", { ...base, ai: real((m) => (m === "gemini-helium" ? { t: "ごめん、JSONじゃない返事" } : m === "gemini-4-hydrogen" ? { t: '{"reply":"と', f: "MAX_TOKENS" } : { t: GOOD }), l2) });
ok(r === "うん。" && l2.length === 3, "形のくずれた答え・途中で切れた答えなら、次のモデルに聞く");
reset();
l2 = [];
r = await T.talkCpu("d", { ...base, ai: real((m, b, l) => (l.length < 3 ? { s: 503 } : { t: GOOD }), l2) });
ok(r === "うん。" && l2.join() === "gemini-helium,gemini-helium,gemini-helium", "混雑は、間をおいて同じモデルにもう一度");
reset();
l2 = [];
r = await T.talkCpu("e", { ...base, ai: real((m, b) => (b.generationConfig.responseMimeType || b.generationConfig.thinkingConfig ? { s: 400, m: "not supported" } : { t: GOOD }), l2) });
ok(r === "うん。" && l2.length === 3, "モデルが受け付けない設定は、外して聞き直す");
reset();
await T.talkCpu("f", { ...base, ai: real(() => DAY) });
ok(row().hold.why === "quota" && !G.geminiOpen(), "全部のモデルで回数を使い切ったら、回数が理由の返事待ち");
C.saveChat(C.loadChat().map((x) => ({ ...x, hold: { ...x.hold, at: Date.now() - 9e6 } })));
calls = 0;
await T.pumpTalk({ ...base, ai: cnt });
ok(calls === 0, "回数が戻るまでは、自動で聞かない");
localStorage.setItem(G.GEMINI_USAGE_KEY, JSON.stringify({ day: G.geminiDayKey(), count: 0 }));
reset();
await T.talkCpu("g", { ...base, ai: real((m) => (m === "gemini-helium" ? DAY : m === "gemini-4-hydrogen" ? DAY : m === "gemini-3.8-flash" ? DAY : { t: GOOD })) });
ok((await G.readGeminiUsage()).count === 0, "会話で使ったほかのモデルの分は、画像の読み取りの回数に数えない");

// ---- ④ ----
const J = (t) => K.parseTalk(t);
ok(J('```json\n{"reply":"あ","lessons":[],}\n```').reply === "あ" && J('はい、どうぞ。{"reply":"い","lessons":[]} 以上です').reply === "い", "囲み・前後の文・余分なカンマがあっても読む");
const cutJ = J('{"reply":"う、え。","view":"agree","lessons":[{"say":"残す","lean":[{"a":"use","v":-1.5,"f":{"tags":["removal"]}}]},{"say":"途');
ok(cutJ.reply === "う、え。" && cutJ.lessons.length === 1 && cutJ.lessons[0].lean.length === 1, "途中で切れた答えは、切れる前までを読む");
ok(J("ただの文") === null && J('{"reply":"途中') === null, "返事のない答えは使わない");

// ---- ⑤ ----
const flexT = "決めつけで動くんじゃなくて、場面に応じて一番いい行動を選んでほしい";
ok(["flex"].includes((I.readIdea(flexT) || {}).id) && (I.readIdea("パターン化しないで、その時の盤面に合わせて最善の手を選んで") || {}).id === "flex", "「その場で一番いい手」を、考え方として読む");
const fixed = { say: "3ターン目までは必ず置く", cond: [{ k: "turn", op: "<=", v: 3 }], lean: [{ a: "charge", v: 2, f: { role: "early" } }] };
reset();
let props = [];
const oldId = (C.addLes([C.ALL_ME], [{ id: "old1", src: "前の話", ...fixed, not: [] }]), "old1");
r = await T.talkCpu(flexT, { ...base, propose: (p) => props.push(p), ai: mk(async (k, p) => (log.push(p[0].text), JSON.stringify({ reply: "前に決まりにしすぎていたね。", kind: "complaint", lessons: [fixed, { say: "", think: ["flex"], lean: [] }], doubt: [oldId, "zz"] }))) });
ok(les().length === 2 && les()[1].ideas.join() === "flex" && !les()[1].lean.length, "大きな考え方を、本人が言っていない固定の決まりに変えて覚えない");
ok(/型だけで受け取った/.test(log.slice(-1)[0]) && /id：flex/.test(log.slice(-1)[0]), "前に型だけで受け取った決まりと、近い考え方の手がかりを渡す");
ok(props.length === 1 && props[0].data.drop.join() === "old1" && les().some((l) => l.id === "old1") && /やめる案/.test(r), "食いちがう前の決まりは、勝手に消さず、やめる案を出す");
const all = [{ id: "x", cond: [], not: [], lean: [{ a: "atk", v: 1.6 }] }], fl = { id: "y", ideas: ["flex"], cond: [], not: [], lean: [] };
const cx = { turn: 3, hand: 3, board: 1, ready: 1, shield: 5, oshield: 5 };
ok(K.leanOf([...all, fl], "atk", null, cx).v === K.leanOf(all, "atk", null, cx).v / 2 && K.leanOf([{ ...all[0], hard: true }, fl], "atk", null, cx).v === 1.6, "教わると「いつも」の教えは半分の重さになり、その場の勝率を優先する（「絶対」はそのまま）");
reset();
r = await T.talkCpu("途中の文で、なんで先に使わなかったの？", { ...base, ai: mk(async () => JSON.stringify({ reply: "次のターンに残したかったから。", kind: "question", lessons: [fixed] })) });
ok(!les().length && /残したかった/.test(r), "質問には理由を答え、決まりとして覚えない");
reset();
r = await T.talkCpu("場面を見てサーチするか決めて", { ...base, ai: mk(async () => JSON.stringify({ reply: "聞かせて。", lessons: [], unknown: "むにゃ" })) });
ok(!/どういう意味/.test(r), "文に出ていない言葉の意味は聞かない");
await T.talkCpu("h", { ...base, ai: mk(async () => JSON.stringify({ reply: "そうか。", ask: "相手の話？ 自分の話？", lessons: [] })) });
r = await T.talkCpu("i", { ...base, ai: mk(async () => JSON.stringify({ reply: "ふむ。", ask: "相手の話？ 自分の話？", lessons: [] })) });
ok(r === "ふむ。", "前と同じ質問を、もう一度しない");

// ---- ⑥ ----
reset();
localStorage.setItem(H.RECHECK_KEY, JSON.stringify({ v: 1, items: [{ id: "k1", st: "ok", text: "手札は大事に使って", now: [], rm: [], keys: [C.ALL_ME] }], done: true }));
C.addLes([C.ALL_ME], [{ id: "s1", src: "また同じ置き方をしているのが気になる", ...fixed, not: [] }, { id: "s2", src: "手札は大事に使って", ...fixed, not: [] }, { id: "s3", src: "これは新しい会話で覚えた物です", by: "ai", ...fixed, not: [] }]);
C.addWords([{ w: "サーチ", to: "サーチ、するか" }]);
props = [];
await H.runRecheck({ cards, propose: (p) => props.push(p), ai: mk(async () => JSON.stringify({ items: [{ id: "k2", st: "none", mean: "不満で、教えではない" }] })) });
ok(H.loadRecheck().items.length === 2 && props.length === 1 && props[0].data.drop.join() === "s1" && les().length === 3, "控えで覚えた決まりだけを読み直し、やめる案を出す（勝手に消さない）");
props = [];
await H.runReach({ cards, propose: (p) => (props.push(p), true), ai: { readKey: async () => "" } });
ok(props.length === 1 && props[0].data.drop.join() === "w:サーチ", "聞きちがえて覚えた言葉も、やめる案を出す");
C.forgetTaught("w:サーチ");
ok(!C.loadWords().length, "入れると、その言葉を忘れる");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
