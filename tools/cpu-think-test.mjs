// 教えを柔軟に考える（担当 cpurl。2026-12-24）：node tools/cpu-think-test.mjs
// ①Gemini が主役（にせの返事）：渡すもの・1つの言葉に1回・無料のモデルの順・覚え方・広げすぎない・改善の提案 ②使えない時の控え：言い方のちがう教え18個
// ③手選び：教えを絶対にせず先読みと比べる・場面と例外・食いちがい・「絶対」 ④前の形のデータの引き継ぎ ⑤前に教わったことの見直し ⑥作戦
const { lookup } = await import("./cpu-rl/common.mjs");
const C = await import("../src/cpu.js");
const T = await import("../src/cpuTalk.js");
const LT = await import("./local-talk.mjs"); // 前の控えの読み方（アプリからは外した。型の読み取りの部品のテスト用）
const K = await import("../src/cpuThink.js");
const R = await import("../src/cpuRecheck.js");
const G = await import("../src/gemini.js");
const F = await import("../src/cpuFlags.js");
const L = await import("../src/cpuLesson.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const KEYS = ["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_recheck", "dmlog_cpu_deckinfo", "dmlog_cpu_flags"];
const reset = () => KEYS.forEach((k) => localStorage.removeItem(k));
const les = () => C.loadLes(C.ALL_ME, null, true);
const cards = ["PP-「P」", "単騎連射 マグナム", "キャディ・ビートル", "カンゴク入道", "メンデルスゾーン"];
const fake = (ans, log = []) => ({ readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, parts, max, cfg, opts) => (log.push({ text: parts[0].text, max, cfg, opts }), typeof ans === "function" ? ans(parts[0].text) : typeof ans === "string" ? ans : JSON.stringify(ans)) });

// ---- ① Gemini が主役 ----
reset();
const snap = { t: 3, hand: cards.map((n) => ({ n })), mana: 3, free: 3, bz: [{ n: "カンゴク入道", p: 3000 }], ob: [{ n: "Dr.富士山ッピング", p: 6000 }], sh: 5, osh: 5, om: 2 };
const TT = { t: 3, snap, acts: [{ a: "use", n: "単騎連射 マグナム" }] };
const GG = { id: "g", at: Date.now(), end: Date.now(), upd: Date.now(), turns: [TT], cpuWin: false };
const th = { 3: [{ t: 3, kind: "use", cands: [{ label: "《単騎連射 マグナム》を使う", rate: 41 }, { label: "《PP-「P」》を使う", rate: 52 }], pick: "《単騎連射 マグナム》を使う" }] };
const A1 = { reply: "ここは少し意見がちがうかも。《PP-「P」》で止めたいのは富士山の踏み倒しで、それは賛成。でも2ターン後に殴り合う手札なら、マグナムを残す理由もあると思う。", view: "partly", lessons: [{ say: "踏み倒してくる相手には、止めるカードを先に出す", goal: "相手の踏み倒しを止める", why: "先に大きいのを出されると追いつけない", when: "相手が踏み倒してくる時", except: "とどめが見えている時", cond: [{ k: "cheat", op: "==", v: 1 }], not: [{ k: "lethal", op: "==", v: 1 }], lean: [{ a: "use", v: 2, f: { names: ["PP-P", "PP-「P」"], like: true, tags: ["meta"] } }, { a: "charge", v: 1.5, f: { names: ["知らないカード"] } }] }], replace: [], ask: "" };
let log = [];
let props = [];
let r = await T.talkTurn(GG, TT, th[3], "踏み倒しを止めたいから、マグナムよりPP-「P」を先に出して", { keys: [], cards, card: lookup, propose: (p) => props.push(p), ai: fake(A1, log) });
ok(log.length === 1, "1つの言葉に Gemini へのお願いは1回");
const pt = log[0].text;
ok(/手札《PP-「P」》/.test(pt) && /富士山ッピング/.test(pt) && /41%/.test(pt) && /52%/.test(pt), "その場面の盤面・候補・勝率を渡す");
ok(/《PP-「P」》コスト/.test(pt) && /ルールはこの文のとおり/.test(pt), "カードの文を渡す");
ok(log[0].opts.models.join() === G.GEMINI_THINK_MODELS.join() && log[0].opts.models.length >= 6 && log[0].opts.think === "medium", "よく考える無料のモデルを順に使う");
ok(r.startsWith("ここは少し意見がちがうかも") && !/わかった！こうするね/.test(r), "返事は Gemini の言葉のまま（反対の理由も言う）");
ok(les().length === 1 && les()[0].lean.length === 1 && les()[0].not[0].k === "lethal", "目的・場面・例外つきで覚える・知らないカード名は捨てる");
r = await T.talkTurn(GG, TT, th[3], "ここはキャディをマナに置いて、PP-「P」を出すほうがよくない？", { keys: [], cards, card: lookup, propose: (p) => props.push(p), ai: fake({ reply: "その手もありだと思う。", lessons: [{ say: "キャディはマナに置く", lean: [{ a: "charge", v: 2, f: { names: ["キャディ・ビートル"] } }] }] }) });
ok(les().length === 1 && props.length === 1 && /改善の提案/.test(r), "「〜のほうがよくない？」の話は自動で覚えず「改善の提案」へ");
ok(props[0].data.lessons[0].cond.length === 2 && props[0].data.lessons[0].cond.every((c) => c.k === "turn"), "1つの場面の話を「いつもマナに置いていい」に広げない（そのターンの前後だけ）");
log = [];
const id0 = les()[0].id;
r = await T.talkCpu("やっぱり、さっきの踏み倒しの話はなしで", { keys: [], cards, scene: null, ai: fake((x) => JSON.stringify({ reply: "了解、忘れておくね。", lessons: [], replace: [id0, "zz"] }), log) });
ok(!les().length && /やめたこと/.test(r), "取り消しで、前の教えをやめる");
ok(/これまでの会話/.test(log[0].text) && /踏み倒しを止めたいから/.test(log[0].text) && log[0].text.includes(id0 + "："), "これまでの会話と、今までの教えを渡す");
ok(K.HOUSE.every((x) => log[0].text.includes(x)) && K.RULINGS.every((x) => log[0].text.includes(x)) && /カードの文とこの裁定を優先/.test(log[0].text), "前から頼まれている考え方と裁定を、毎回渡す");
reset();
r = await T.talkCpu("相手の嫌がることをして", { keys: [], cards, scene: null, ai: fake("こわれた答え") });
ok(r === "" && !les().length && C.loadChat()[0].hold.why === "shape", "答えの形がこわれていたら、返事も覚えもせず返事待ち");
reset();
r = await T.talkCpu("ドローを優先して", { keys: [], cards, scene: null, ai: { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async () => { throw Object.assign(new Error("x"), { kind: "quota" }); } } });
ok(r === "" && !les().length && C.loadChat().every((x) => !x.wait && x.hold && x.hold.why === "quota" && !x.reply), "回数の上限で断られたら、返事を作らず返事待ち");
C.saveChat([{ id: "w1", at: 1, kind: "teach", user: "除去は温存して", a: "teach", reply: "考えているよ…", wait: Date.now() - 200000 }]);
await T.pumpTalk({ ai: fake({ reply: "温存するね。", lessons: [] }) }, true);
ok(C.loadChat()[0].reply === "温存するね。" && !C.loadChat()[0].hold, "途中で画面が閉じた教えも、次に開いた時に返事をする");
// 質問への自由な答え
reset();
C.saveChat([{ id: "q1", at: 1, kind: "role", card: "カンゴク入道", q: "《カンゴク入道》はどんな時に使うカード？" }]);
log = [];
r = await T.talkAnswer(C.loadChat()[0], "ゲームが伸びた時にリソースを稼いでくれるカード", { cards, card: lookup, ai: fake({ reply: "長引いた時の息切れ防止だね。", lessons: [{ say: "カンゴク入道は長引いた時に", cond: [{ k: "turn", op: ">=", v: 5, ex: 1 }], lean: [{ a: "use", v: 1.5, f: { names: ["カンゴク入道"] } }] }] }, log) });
ok(/質問「《カンゴク入道》はどんな時/.test(log[0].text) && les().length === 1 && C.loadChat()[0].text.startsWith("ゲームが") && /息切れ/.test(C.loadChat()[0].reply), "CPUの質問への自由な答えも、役わりの言葉に当てはめず考える");
// モデルの切り替え（gemini.js）
G.resetGeminiState();
const seen = [];
const gx = await G.callGemini("k", [{ text: "x" }], 100, {}, { models: G.GEMINI_THINK_MODELS, think: "medium", sleep: async () => {}, fetch: async (u, o) => { const m = u.match(/models\/([^:]+):/)[1]; seen.push([m, JSON.parse(o.body).generationConfig.thinkingConfig.thinkingLevel]); return m === "gemini-helium" ? { ok: false, status: 429, json: async () => ({ error: { message: "quota", details: [{ quotaId: "PerDay" }] } }) } : { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "はい" }] }, finishReason: "STOP" }] }) }; } });
ok(gx === "はい" && seen.map((x) => x[0]).join() === "gemini-helium,gemini-4-hydrogen" && seen[0][1] === "medium" && (await G.readGeminiUsage()).count === 0, "上限なら次の無料モデルへ・画像の読み取りの回数には数えない");

// ---- ② 控え（Gemini なし）：言い方のちがう教え ----
const say = async (...ts) => {
  reset();
  let x = "";
  for (const t of ts) x = await LT.talkLocal(t, { keys: [], cards, card: lookup, scene: null });
  return x;
};
const pol = () => ((C.loadProfiles()[C.ALL_ME] || { notes: {} }).notes || {}).policy || [];
const V = (a, ctx, c = null) => K.leanOf(C.loadLes(C.ALL_ME), a, c, ctx).v;
const base = { turn: 3, hand: 4, ohand: 4, mana: 3, shield: 5, oshield: 5, board: 1, oboard: 1, oblk: 0, ready: 1, omax: 3000, otype: "" };
const rem = { n: "除去", tags: { removal: 1, spell: 1 }, cost: 3 };
const all = [];
const keep = async (...a) => { const x = await say(...a); all.push(x); return x; };
await keep("3ターン目とかにクリーチャー1体だけで殴るのはやめて");
ok(V("atk", base) < -1 && V("atk", { ...base, turn: 4 }) < -0.9 && V("atk", { ...base, turn: 7, ready: 4 }) > -0.2, "「殴るのはやめて」を逆に読まない・3ターン目は例・数がそろえば止めない");
await keep("S・トリガーを踏んでも負けない盤面を作ってから殴って");
ok(V("atk", base) < -0.5 && V("atk", { ...base, ready: 4, board: 4 }) > 1, "「〜を作ってから殴って」：そろうまで待ち、そろったら攻める");
await keep("基本は攻撃を慎重に。ただし相手の手札が1枚以下の時は別");
ok(V("atk", base) < -1 && V("atk", { ...base, ohand: 1 }) === 0, "「ただし〜の時は別」を例外にする");
await keep("除去は温存して。でも次のターンに負けそうな時は使っていい");
ok(V("use", base, rem) < -1 && V("use", { ...base, oLeth: true }, rem) === 0, "「でも負けそうな時は使っていい」を例外にする");
await keep("コントロール相手以外は序盤から攻めて");
ok(V("atk", { ...base, otype: "速攻" }) > 1 && V("atk", { ...base, otype: "コントロール" }) === 0, "「〜以外は」を例外にする");
await keep("相手が速攻の時はブロッカーを早めに出して");
ok(V("use", { ...base, otype: "速攻" }, { n: "b", tags: { blocker: 1, creature: 1 }, cost: 3 }) > 1 && V("use", { ...base, otype: "コントロール" }, { n: "b", tags: { blocker: 1 }, cost: 3 }) < 0.3, "相手のデッキで効き目が変わる");
r = await keep("切り札は絶対にマナに置かないで");
ok(les()[0].hard && les()[0].lean[0].a === "charge" && les()[0].lean[0].v < 0 && !pol().length, "「絶対」は守る・「マナを置かない」と取りちがえない");
r = await keep("序盤は攻撃しないで", "序盤から強気に攻めて");
ok(les().length === 2 && /逆向き/.test(r) && V("atk", { ...base, turn: 2 }) > 0, "食いちがう教え：前のも消さず、同じ場面なら新しいほうを主に・そう言う");
r = await keep("序盤は攻撃しないで", "相手の手札が1枚以下なら攻めて");
ok(V("atk", { ...base, turn: 2 }) < 0 && V("atk", { ...base, turn: 6, ohand: 1 }) > 0, "場面のちがう反対の教えは、場面で使い分ける");
r = await keep("マグナムは相手がトリガーで出してくるデッキの時だけ使って");
ok(/見分けられない/.test(r) && les()[0].sure === false, "盤面から見分けられない場面は、そう言って弱めに");
r = await keep("相手の手札が増えるから、むやみに殴らないで");
ok(pol().length === 1 && pol()[0].act.v === "judge" && !pol()[0].cond.length && /手札が増える/.test(pol()[0].why), "理由は理由として覚え、条件にしない");
r = await keep("相手が何もしなかったターンは、大きい動きが来るサインだと思って");
ok(les().length === 1 && les()[0].unread && /[?？]/.test(r), "型に無い教えも捨てずに残し、短く聞く");
for (const t of ["なんか毎回同じ動きでつまらないから、もっと相手を見て動いて", "もうちょい粘ってほしい", "デュエル・マスターズは勝ち急ぐプレイよりいかに自分が負けないかを考えてプレイした方が勝率が伸びるから意識して", "手札が切れると次のターン動けなくなるから、ドローを優先して", "相手のシールドが2枚以下なら全員で攻撃して一気に決めて", "相手の嫌がることをして", "PP-「P」は先行3ターン目に出すと相手の動きの牽制になる"]) await keep(t);
ok(all.length >= 18 && all.every((x) => x && !/undefined|わかった！こうするね/.test(x)), `控えの返事${all.length}個：型の言葉で始めない`);
ok(new Set(all.map((x) => x.slice(0, 9))).size >= 10, `言い出しが毎回同じにならない（${new Set(all.map((x) => x.slice(0, 9))).size}通り）`);

// ---- ③ 手選び：先読みと比べる ----
const P = (v, why = "教え") => ({ v, why });
let w = C.weighTaught({ best: 1, rate: [0.5, 0.56], n: 16 }, [P(1.5), P(0, "")]);
ok(w.best === 0 && !w.over, "差が小さければ教えのとおり");
w = C.weighTaught({ best: 1, rate: [0.35, 0.7], n: 16 }, [P(1.5), P(0, "")]);
ok(w.best === 1 && w.over && w.why === "教え", "先読みがはっきり反対なら、教えより先読み（理由も残る）");
ok(C.weighTaught({ best: 1, rate: [0.5, 0.51], n: 16 }, [P(0, ""), P(0, "")]).best === 1, "教えが関係しなければ先読みのまま");
const prof = { notes: { policy: [{ id: "a", cond: [], act: { k: "use", v: "pre", tag: "draw" }, text: "ドローを優先して" }] } };
ok(C.rlGate("use", [rem], prof, base) && !C.teachHard("use", [rem], prof, base), "前は教えがあるだけで先読みを止めていた → 止めない");
ok(C.teachHard("use", [rem], { notes: { policy: [{ ...prof.notes.policy[0], text: "ドローを必ず優先して" }] } }, base), "「必ず・絶対」の時は今までどおり守る");
ok(C.teachPrior("use", { n: "d", tags: { draw: 1 }, cost: 2 }, prof, base).v === 1 && C.teachPrior("use", rem, null, { ...base, oboard: 0, useJudge: 1 }).v < -1, "使えるからといって使わない決まりも、比べる点に入る（前より弱くならない）");
const L1 = [{ id: "x", say: "", cond: [{ k: "cheat", op: "==", v: 1 }], not: [], lean: [{ a: "use", v: 2, f: { names: ["PP-「P」"], like: true, tags: ["meta"] } }] }];
const cx = { ...base, free: 3, les: L1, meta: { usage: { free: 1 }, cards: { 別のメタ: { hit: 0.9 } } } };
ok(K.leanOf(L1, "use", { n: "別のメタ", tags: {}, cost: 3 }, cx).v === 1 && K.leanOf(L1, "use", { n: "ふつう", tags: {}, cost: 3 }, cx).v === 0, "名前がちがっても、同じ働きのカードに応用する");
const two = [{ id: 1, n: "ふつう", tags: { creature: 1 }, cost: 3, playable: true }, { id: 2, n: "PP-「P」", tags: { creature: 1 }, cost: 3, playable: true }];
ok(C.pickUse(two, null, 3, [], cx).n === "PP-「P」", "場面が合う時は教えの手を選ぶ");

// ---- ④ 前の形のデータの引き継ぎ ----
reset();
localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [C.ALL_ME]: { me: true, name: C.ALL_ME, notes: { roles: { メンデルスゾーン: "early" }, policy: [{ id: "p1", cond: [], act: { k: "useJudge", v: 1 }, text: "使えるからって使わないで", w: 1, at: 5 }], ex: [{ id: "e1", act: "charge", v: -1, w: 1, card: { n: "カンゴク入道" }, why: ["keep"], text: "残して", at: 5 }], memo: [{ id: "m1", text: "テンポを大事に", at: 5 }], free: [{ q: "教えてくれたこと", a: "テンポを大事に", card: "", at: 5 }] } } }));
localStorage.setItem("dmlog_cpu_lessons", JSON.stringify([{ prefer: "PP-「P」", over: "単騎連射 マグナム", when: "cheat" }]));
F.setCpuFlag("usejudge", true);
const tl = C.listTaught([]);
ok(tl.policies.length === 1 && tl.roles.length === 1 && tl.examples.length === 1 && tl.memos.length === 1, "前の決まり・役わり・例・メモが、そのまま読める");
ok(C.loadLes(C.ALL_ME).length === 1 && K.leanOf(C.loadLes(C.ALL_ME), "use", { n: "PP-「P」", tags: {}, cost: 3 }, cx).v === 1.5 && L.loadLessons().length === 1, "「改善の提案」で入れた教えが、新しい形でも効く");
ok(F.cpuFlags().usejudge === 1, "「改善の提案」で入れた強化のスイッチも残る");
await LT.talkLocal("除去は温存して", { keys: [], cards, scene: null });
ok(C.listTaught([]).policies.length === 1 && C.listTaught([]).lessons.length === 1, "新しい教えを足しても、前の決まりは消えない");
const dump = C.exportCpuData([C.ALL_ME]);
reset();
C.importCpuData(dump);
ok(C.listTaught([]).lessons.length === 1, "書き出し・読み込みでも新しい教えが移る");

// ---- ⑤ 前に教わったことの見直し ----
reset();
localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [C.ALL_ME]: { me: true, name: C.ALL_ME, notes: { policy: [{ id: "p1", cond: [], act: { k: "atk", v: "more" }, text: "3ターン目とかに1体で殴るのはやめて", w: 1, at: 1 }], memo: [{ id: "m1", text: "マナじゃなくて手札にキープした方がいい", at: 2 }], free: [{ q: "《カンゴク入道》はどんな時に使うカード？", a: "ゲームが伸びた時に使う", card: "カンゴク入道", at: 3 }, { q: "教えてくれたこと", a: "余分な手札を相手にあげないで", card: "", at: 4 }, { q: "攻撃しなかったね", a: "相手に余分な手札を与えるのは強くないから", card: "", at: 5 }, { q: "攻撃しなかったね", a: "相手に余分な手札を与えるのは強くないから", card: "", at: 6 }, { q: "それでよかった？", a: "いいんじゃない", card: "", at: 7 }] } } }));
const j0 = R.startRecheck();
ok(j0.items.length === 5 && j0.total === 6, `同じ文は1つに・「いいんじゃない」は入れない（${j0.total}→${j0.items.length}）`);
props = [];
log = [];
const RA = { items: [
  { id: "k1", st: "fix", mean: "1体で遠いシールドを割らない", lesson: { say: "1体だけの時は遠いシールドを割りに行かない", cond: [{ k: "ready", op: "<=", v: 1 }], lean: [{ a: "atk", v: -1.5 }] } },
  { id: "k2", st: "ask", mean: "何かを手札に残す", ask: "どのカードのこと？" },
  { id: "k3", st: "fix", mean: "長引いた時に使う", lesson: { say: "カンゴク入道は長引いた時", cond: [{ k: "turn", op: ">=", v: 5, ex: 1 }], lean: [{ a: "use", v: 1, f: { names: ["カンゴク入道"] } }] } },
  { id: "k4", st: "ok", mean: "相手に手札をあげない" },
  { id: "k5", st: "same", same: "k4" }, { id: "zz", st: "ok" }] };
let rr = await R.runRecheck({ cards, card: lookup, propose: (p) => props.push(p), ai: { ...fake(null), call: async () => { throw new Error("busy"); } } });
ok(rr.read === 0 && rr.left === 5, "Gemini が使えない時は止まり、次に続きから");
rr = await R.runRecheck({ cards, card: lookup, propose: (p) => props.push(p), ai: fake(RA, log) });
ok(log.length === 1 && rr.left === 0 && R.loadRecheck().done, "まとめて1回で読み直す");
ok(props.length === 2 && props[0].data.drop.includes("p1") && /前の受け取り方：いつも：強気に攻める/.test(props[0].ev), "わかったものは聞かずに「改善の提案」へ（入れた時に、取りちがえた決まりと入れかえる）");
ok(pol().length === 1, "元の教えは、答えが出るまで消さない");
ok(R.recheckAsks().length === 1 && R.recheckAsks()[0].ask === "どのカードのこと？", "残ったものだけ聞く");
await R.runRecheck({ cards, ai: fake(RA, log) });
ok(log.length === 1, "見直しは1回だけ");
R.recheckSetLater("k2");
ok(!R.recheckAsks().length && R.recheckLater().length === 1, "「あとで」");
r = await R.recheckAnswer("k2", "カンゴク入道のこと。手札が減った時のために残して", { cards, card: lookup, ai: fake({ reply: "手札が減った時のために残すね。", lessons: [{ say: "カンゴク入道は残す", lean: [{ a: "charge", v: -1.5, f: { names: ["カンゴク入道"] } }] }] }) });
ok(r && !R.recheckLater().length && !C.listTaught([]).memos.length, "答えたら教えになり、元のメモを片づけ、二度と聞かない");
C.pushChat({ kind: "teach", user: "てすと", a: "teach" });
R.recheckDrop("k1");
ok(!pol().length && R.loadRecheck().items[0].st === "drop", "「もういらない」で忘れる");

// ---- ⑥ 作戦 ----
props = [];
const deck = cards.map((n) => ({ n, q: 4, c: lookup(n) }));
r = await T.thinkPlan({ deck, keys: [], G: GG, propose: (p) => props.push(p), ai: fake({ reply: "序盤はメンデルスゾーンでのばして、5マナから攻める。", lessons: [{ say: "メンデルスゾーンを2ターン目に", cond: [{ k: "turn", op: "<=", v: 3 }], lean: [{ a: "use", v: 2, f: { names: ["メンデルスゾーン"] } }] }, { say: "寄せ方なし" }] }) });
ok(r.n === 1 && props.length === 1 && props[0].data.lessons[0].deck.length === 5, "作戦は「改善の提案」に出す（自動では入れない）");
C.addLes(props[0].data.keys, props[0].data.lessons);
C.addLes(props[0].data.keys, props[0].data.lessons);
ok(C.loadLes(C.ALL_ME, cards).filter((l) => l.from === "plan").length === 1 && !C.loadLes(C.ALL_ME, ["別", "デッキ"]).some((l) => l.from === "plan"), "作戦はそのデッキの時だけ・新しい作戦に置きかわる");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
