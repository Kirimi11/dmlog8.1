// CPUに教える会話（担当 cpurl。2026-12-24〜）：Gemini が主役で考える。型の読み取り（teachCpu・learnReason）は、Gemini が使えない時の控え。
// ・1つの言葉に Gemini へのお願いは1回（混雑・回数の上限なら、gemini.js が次の無料モデルへ切り替える）。対戦中に手ごとには呼ばない
// ・渡すもの：場面の盤面・関係するカードの文・CPUが考えた候補と勝率・これまでの会話・今までの教え・本人が前から頼んでいる考え方と裁定（cpuThink.js の HOUSE）
// ・返ってきた「教えの中身」は、本人が教えたことだけすぐ覚える。CPUが思いついた手・「〜のほうがよくない？」の話は「改善の提案」に出し、本人が入れた時だけ使う
// ・作戦（thinkPlan）：デッキと教えとさっきの対戦から1回だけ考えさせ、「改善の提案」に出す
import { closeAsk, answerCpu, loadChat, saveChat, newId, chatCtx, rulesOf, loadProfiles, loadLes, addLes, teachCpu, learnReason, isComplexReason, discussTurn, forgetTaught, saveProfilesOf, loadWords, addWords, explainTurn, ALL_ME } from "./cpu.js";
import { readGeminiKey, callGemini, GEMINI_THINK_MODELS, readGeminiUsage, GEMINI_DAILY_LIMIT } from "./gemini.js";
import { talkPrompt, planPrompt, parseTalk, lessonLabel, dissect, readLocal, weigh, CAUTION, topicOf, HARD, deckFits } from "./cpuThink.js";
import { condsIn, policyLabel, parsePolicy } from "./cpuPolicy.js";
import { findCardsIn } from "./cpuAnswer.js";
import { altLine, altAnswer } from "./cpuLesson.js";
import { editDeckInfo } from "./cpuDeck.js";
import { termOf } from "./termBook.js"; // プレイの用語集
import { meaningOf, strangeWord, wordSay, useWords, shortSay, readReach, posOf, isHere, nearTurn } from "./cpuReach.js"; // 教えた言葉を、その場面の動きに正しくつなげる
import { readReason } from "./cpuReason.js";
import { resolveNick, loadNick, learnNick, nickSay, oneCard, nickPend, setNickPend, pendAnswer, askText, fold } from "./cardNick.js"; // カードの呼び名（略称）→ 正式名
import { turnText, latestReview, thinkOf, loadReviews } from "./cpuReview.js";

const KEEP = 4; // いつものモデル（画像の読み取りと同じ枠）を使う時は、これだけ残す
const WAIT = "考えているよ…";
const FRESH = 15 * 60 * 1000;

// Gemini に聞く（だめなら null）。opt.call はテスト用
export async function askThink(prompt, opt = {}, max = 6000) {
  try {
    const key = await (opt.readKey || readGeminiKey)();
    if (!key) return null;
    const u = await (opt.readUsage || readGeminiUsage)();
    // いつものモデルの残りが少ない日は、よく考えるモデルだけで試す
    const low = u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= KEEP;
    const models = low ? GEMINI_THINK_MODELS.slice(0, 2) : GEMINI_THINK_MODELS;
    return await (opt.call || callGemini)(key, [{ text: prompt }], max, { responseMimeType: "application/json" }, { models, think: "medium", timeout: 45000, budgetMs: 90000 });
  } catch {
    return null;
  }
}

// ---- 場面 ----
// scene：{ G, T, th, about（この場面についての話か） }。なければ、さっきまでの対戦（15分以内）のいちばん新しいターン
export function sceneNow() {
  const G = latestReview();
  if (!G || Date.now() - (G.end || G.upd || 0) > FRESH || !(G.turns || []).length) return null;
  const T = G.turns[G.turns.length - 1];
  return { G, T, th: thinkOf(G)[T.t] || [], about: false };
}
const feat = (T) => {
  const s = T && T.snap;
  if (!s) return null;
  const mx = (a) => (a || []).reduce((m, x) => Math.max(m, +x.p || 0), 0);
  return { t: s.t || T.t, hand: (s.hand || []).length, mana: +s.mana || 0, free: +s.free || 0, bz: (s.bz || []).length, ob: (s.ob || []).length, sh: s.sh != null ? s.sh : 5, osh: s.osh != null ? s.osh : 5, omax: mx(s.ob), pmax: mx(s.bz) };
};
const NAME = { charge: "マナ", use: "使うカード", atk: "攻撃" };
const candLines = (th) => (th || []).filter((e) => e.cands && e.cands.length > 1).slice(0, 6).map((e) => `・${NAME[e.kind] || e.kind}：${e.cands.map((c) => `${c.label} ${c.rate}%`).join("、")} → 選んだのは「${e.pick}」`);
function sceneCards(text, scene, o) {
  const s = (scene && scene.T && scene.T.snap) || {};
  const said = findCardsIn(text, o.cards || []);
  const on = scene && (scene.about || !said.length) ? [...(s.hand || []), ...(s.bz || []), ...(s.ob || [])].map((x) => x.n) : [];
  const acts = scene && scene.about ? (scene.T.acts || []).map((x) => x.n) : [];
  return [...new Set([...said, ...acts, ...on].filter(Boolean))].slice(0, 18);
}

// ---- カードの呼び名（略称） ----
// 送った文の呼び名を正式名に直す（Gemini は使わない）。o：{ db（カードのデータ）, cards, scene, place, noAsk }
// → { say }（どのカードか聞き返す・呼び名を覚えた：考える前にこれだけ返す）か { text（正式名の文）, cards（見つかったカードを足した物）, said（書いたままの文）, note(返事) }
export function nickGate(raw, o = {}) {
  const said = String(raw || "").trim().slice(0, 400);
  const place = o.place || "chat";
  const plain = { text: said, said, cards: o.cards || [], note: (r) => r };
  try {
    const s = (o.scene && o.scene.T && o.scene.T.snap) || {};
    const recent = loadChat().slice(-8).flatMap((x) => [...`${x.ft || x.user || ""}\n${x.reply || ""}`.matchAll(/《([^《》]{2,60})》/g)].map((m) => m[1]));
    const scene = [...(s.hand || []), ...(s.bz || []), ...(s.ob || []), ...((o.scene && o.scene.T && o.scene.T.acts) || [])].map((x) => x && x.n);
    const ctx = { db: o.db, deck: [...(o.cards || []), ...scene, ...(o.extra || [])], recent };
    let t = said;
    let ack = "";
    const p = o.noAsk ? null : nickPend(place);
    const last = loadChat().slice(-1)[0];
    const a = p && pendAnswer(p, said, { ...ctx, old: place === "chat" && !(last && /はどのカードのこと？/.test(last.reply || "")) });
    if (a) {
      setNickPend(place, null);
      learnNick(p.src, a.names);
      ack = a.names.length ? `「${p.src}」は${a.names.map((n) => `《${n}》`).join("と")}だね。覚えたよ。` : `「${p.src}」はカードの話じゃないんだね。覚えたよ。`;
      if (!p.text) return { say: ack, said };
      t = p.text;
    } else if (!o.noAsk) {
      // 「旅路は《…》のこと」：呼び名を教えてもらった
      const d = nickSay(said);
      const c = d ? oneCard(d.name, ctx) : [];
      if (c.length === 1 && fold(d.src) !== fold(c[0].n)) {
        const old = loadNick()[fold(d.src)];
        learnNick(d.src, [c[0].n]);
        return { say: `「${d.src}」は《${c[0].n}》のことだね。${old ? "呼び名を直して" : ""}覚えたよ。`, said };
      }
      if (c.length > 1) {
        const q = { src: d.src, text: "", opts: c };
        setNickPend(place, q);
        return { say: askText(q), said };
      }
    }
    const r = resolveNick(t, ctx);
    if (r.ask && !o.noAsk) {
      const q = { ...r.ask, text: t };
      setNickPend(place, q);
      return { say: [ack, askText(q)].filter(Boolean).join("\n"), said };
    }
    // どのカードと受け取ったか：返事の中に正式名がなければ、最後に1回だけ書く
    const note = (reply) => {
      const m = r.hits.filter((h) => !h.same && !String(reply || "").includes(h.n)).slice(0, 4);
      if (!reply || !m.length) return reply;
      const hint = loadChat().some((x) => /のこと」と送ってね/.test(x.reply || "")) ? "" : `ちがう時は「${m[0].src}は《カード名》のこと」と送ってね。`;
      return `${reply}\n（${m.map((h) => `${h.src}＝《${h.n}》`).join("、")}と受け取ったよ。${hint}）`;
    };
    return { text: r.text, said, cards: [...new Set([...(o.cards || []), ...r.hits.map((h) => h.c)])], note };
  } catch {
    return plain; // 呼び名が読めなくても、これまでどおり会話する
  }
}
// 考える前に返す返事（聞き返しなど）をチャットに残す
export function sayInChat(user, reply) {
  const now = Date.now();
  saveChat([...loadChat(), { id: newId(), at: now, kind: "teach", qk: "teach:" + now, user, a: "teach", reply, ans: now }]);
  return reply;
}

// 直前に言われた事（新しい順。1時間以内）：{ id, at, ans, text, turn }。turn は振り返りのどのターンの話か
export function prevSaid(before = Infinity) {
  const a = loadChat();
  const out = [];
  let turn = 0;
  a.forEach((x) => {
    if (x.kind === "info") turn = /^info:review/.test(x.qk || "") ? +(/(\d+)ターン目/.exec(x.q || "") || [])[1] || 0 : turn;
    else if (x.kind === "teach" && x.user && (x.at || 0) < before) out.push({ id: x.id, at: x.at || 0, ans: x.ans || x.at || 0, text: x.ft || x.user, turn: (x.pos && x.pos.t) || turn }), (turn = 0);
  });
  const t1 = before === Infinity ? Date.now() : before;
  return out.reverse().filter((x) => t1 - x.at < 3600000).slice(0, 6);
}
// その言葉から覚えた教え・方針（前の受け取り方をやめる時に使う）
const madeFrom = (keys, p) => {
  const all = loadProfiles();
  const ns = [...new Set([...keys, ALL_ME])].map((k) => (all[k] && all[k].notes) || {});
  const hit = (x, t) => x && x.id && String(t || "").replace(/（絶対）$/, "") === p.text && (x.at || 0) >= p.at - 1000 && (x.at || 0) <= p.ans + 5000;
  return [...new Map([...ns.flatMap((n) => (n.les || []).filter((x) => hit(x, x.src))), ...ns.flatMap((n) => (n.policy || []).filter((x) => hit(x, x.text)))].map((x) => [x.id, x])).values()];
};
const labelOf = (x) => (x.act ? policyLabel(x).replace(/^いつも：/, "") : lessonLabel(x));

// 知らない用語：1つだけ短く聞き、次の言葉を答えとして覚える（聞いた事は、チャットのその行の askw に残す）
let ASKW = ""; // いま聞いた言葉（talkCpu が、チャットの行に書く）
const askWord = (w) => ((ASKW = w), `「${w}」ってどういう意味？`);
const knownWord = (w) => loadWords().some((x) => x.w === w) || !!termOf(w);
const wordAsked = () => {
  const x = loadChat().filter((y) => y.kind === "teach").slice(-1)[0];
  return x && x.askw && Date.now() - (x.ans || x.at || 0) < 3600000 ? { w: x.askw, id: x.id, text: x.ft || x.user } : null;
};

// ---- 会話 ----
// o：{ keys, meKeys, cards, attr, card(n)（カードのデータ）, scene, deck, propose(p)（改善の提案に出す。持ち主だけ）, onLesson, ai（テスト用：{ readKey, call }） }
// → 返事の文（チャットにも残る）。考えているあいだはチャットに「考えているよ…」を出しておく
export async function talkCpu(text, o = {}) {
  if (!String(text || "").trim()) return "";
  const keys = [...new Set((o.keys || []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  const scene = o.scene !== undefined ? o.scene : sceneNow();
  const g = o.nick || nickGate(text, { ...o, scene });
  if (g.say) return sayInChat(g.said, g.say);
  let t = g.text;
  o = { ...o, cards: g.cards };
  const now = Date.now();
  const id = newId();
  // 前に「◯◯ってどういう意味？」と聞いていたら、その答え。覚えて、元の話をもう一度考える
  let learned = null;
  const aw = wordAsked();
  if (aw) {
    const to = meaningOf(t, aw.w);
    if (to === null) return saveChat(loadChat().map((x) => (x.id === aw.id ? { ...x, askw: "" } : x))), sayInChat(g.said, "わかった、この言葉の話はここまでにするね。");
    if (to) {
      addWords([{ w: aw.w, to }]);
      learned = { w: aw.w, to, p: prevSaid().find((x) => x.id === aw.id) };
    }
  }
  // 「走るは攻撃するって意味ね」：言葉として覚える（動きの決まりにしない）。その言葉でわからなかった話があれば、読み直す
  const w = learned ? null : wordSay(t);
  if (w) {
    addWords([w]);
    const p = prevSaid().find((x) => x.text.includes(w.w.slice(0, -1) || w.w));
    const un = p && madeFrom(keys, p).filter((x) => x.unread);
    const r = un && un.length ? readReach(p.text, { cards: g.cards, turn: p.turn, words: loadWords(), prev: [] }) : null;
    const more = r ? takeReach(r, p.text, keys, { ...o, pos: un[0].pos }) : "";
    if (more) un.forEach((x) => forgetTaught(x.id));
    return sayInChat(g.said, `「${w.w}」は「${w.to}」の意味だね。言葉として覚えたよ。${more ? `\nそれなら、さっきの「${p.text.slice(0, 30)}${p.text.length > 30 ? "…" : ""}」もわかった。${more}` : ""}`);
  }
  // 「4ターン目ね」：直前の話の場面の言い直し。その場面で、もう一度考える
  const sh = shortSay(t);
  let redo = null;
  let sc = scene;
  if (sh && sh.k === "turn") {
    const p = prevSaid()[0];
    if (p) {
      redo = { p, old: madeFrom(keys, p), v: sh.v };
      t = p.text;
      const T = scene && scene.G && (scene.G.turns || []).find((x) => x.t === sh.v);
      sc = T ? { ...scene, T, th: thinkOf(scene.G)[T.t] || [], about: true } : { G: null, T: { t: sh.v }, th: [], about: false, only: sh.v };
    }
  }
  if (learned) {
    if (!learned.p) return sayInChat(g.said, `「${learned.w}」は「${learned.to}」の意味だね。覚えたよ。`);
    redo = { p: learned.p, old: madeFrom(keys, learned.p).filter((x) => x.unread), v: 0 };
    t = learned.p.text;
  }
  const chat0 = chatCtx();
  const a = loadChat();
  if (scene && scene.about) a.push({ id: newId(), at: now, kind: "info", qk: "info:review:" + now, q: `（振り返り）${turnText(scene.G, scene.T, scene.th)}`, a: "info", ans: now });
  a.push({ id, at: now, kind: "teach", qk: "teach:" + now, user: g.said, ...(t !== g.said ? { ft: t } : {}), a: "teach", reply: WAIT, wait: now, ans: now, ...(sc && sc.about && sc.G ? { pos: { g: sc.G.id, t: sc.T.t } } : {}), ...(keys[0] === ALL_ME ? {} : { keys }) });
  saveChat(a);
  let reply = "";
  ASKW = "";
  try {
    if (redo) redo.old.forEach((x) => forgetTaught(x.id)); // 場面のちがう受け取り方は、読み直した物に置きかえる
    reply = (await thinkTalk(t, keys, sc && sc.only ? null : sc, chat0, { ...o, ...(learned ? { note: `「${learned.w}」は「${learned.to}」の意味だと、いま教えてくれた。`, noWord: true } : redo ? { note: `この言葉は${redo.v}ターン目の場面の話、と言い直してくれた。` } : {}) })) || localTalk(t, keys, sc, { ...o, at: now, noWord: !!learned });
    if (learned && reply) reply = `「${learned.w}」は「${learned.to}」の意味だね。覚えたよ。\n${reply}`;
    else if (redo && reply) reply = `${redo.v}ターン目の話だね。${redo.old.some((x) => !x.unread) ? "前の受け取り方はやめて、読み直したよ。" : ""}\n${reply}`;
  } catch {
    reply = "";
  }
  if (!reply) reply = teachCpu(t, { ...o, keys, noChat: true }) || "ごめん、うまく考えられなかった。メモはしておくね。";
  reply = g.note(reply);
  saveChat(loadChat().map((x) => (x.id === id ? { ...x, reply, wait: 0, ans: Date.now(), ...(ASKW ? { askw: ASKW } : {}) } : x)));
  return reply;
}
// CPUの質問（q：チャットの項目）への自由な答え：前は決まった言葉だけを拾って「切り札」「早めに使う」などの役わりにしていた。質問の場面と合わせて考える。
// Gemini が使えなければ、これまでの読み方（answerCpu）のまま
export async function talkAnswer(q, text, o = {}) {
  if (!q || !String(text || "").trim()) return "";
  const g = o.nick || nickGate(text, { ...o, noAsk: true, extra: q.card ? [q.card] : [] });
  const t = g.text;
  o = { ...o, cards: g.cards };
  const keys = [...new Set((q.keys && q.keys.length ? q.keys : o.keys || []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  const chat0 = chatCtx();
  const put = (p) => saveChat(loadChat().map((x) => (x.id === q.id ? { ...x, ...p } : x)));
  put({ a: "text", text: g.said, reply: WAIT, wait: Date.now(), ans: Date.now() });
  let reply = "";
  try {
    const sit = q.sit ? `その時：${[q.sit.turn && `${q.sit.turn}ターン目`, q.sit.hand != null && `手札${q.sit.hand}枚`, q.sit.oshield != null && `相手のシールド${q.sit.oshield}枚`].filter(Boolean).join("・")}` : "";
    reply = await thinkTalk(`（あなたの質問「${String(q.q || "").slice(0, 120)}」${sit}への答え）${t}`, keys, null, chat0, { ...o, extra: q.card ? [q.card] : [], src: t });
  } catch {
    reply = "";
  }
  if (reply) {
    reply = g.note(reply);
    closeAsk(q.id, t);
    put({ reply, wait: 0 });
    return reply;
  }
  put({ a: q.a || "", text: "", reply: "", wait: 0 });
  return answerCpu(q.id, "", t, o);
}
// 画面を閉じて返事が止まったままの教え：控えの読み方で受け取る（教えたことをなくさない）
export function resumeTalk(o = {}) {
  const old = loadChat().filter((x) => x.wait && Date.now() - x.wait > 120000);
  old.forEach((x) => {
    let reply = "";
    // 質問への答えが途中だった：これまでの読み方で受け取る
    if (x.kind !== "teach") {
      const t = x.text;
      saveChat(loadChat().map((y) => (y.id === x.id ? { ...y, a: "", text: "", reply: "", wait: 0 } : y)));
      return void answerCpu(x.id, "", t, o);
    }
    try {
      const G = x.pos && loadReviews().find((g) => g.id === x.pos.g);
      const T = G && (G.turns || []).find((y) => y.t === x.pos.t);
      reply = localTalk(x.ft || x.user, x.keys || [ALL_ME], T ? { G, T, th: thinkOf(G)[T.t] || [], about: true } : null, { ...o, at: x.at });
    } catch {
      reply = "";
    }
    saveChat(loadChat().map((y) => (y.id === x.id ? { ...y, reply: reply || "途中で画面が閉じて考えられなかった。もう一度送ってくれたら考えるね。", wait: 0 } : y)));
  });
  return old.length;
}
const isIdeaTalk = (t) => /[?？]\s*$|よくない|良くない|どう思|どうかな|じゃない[?？]|ありかな/.test(t);

async function thinkTalk(t, keys, scene, chat, o) {
  const names = [...new Set([...(o.extra || []), ...sceneCards(t, scene, o)])];
  const cards = Object.fromEntries(names.map((n) => [n, o.card ? o.card(n) : null]));
  const les = [...new Map(keys.flatMap((k) => loadLes(k, null, true)).map((l) => [l.id, l])).values()];
  const profs = loadProfiles();
  const pols = rulesOf([...new Set([...keys, ALL_ME])].map((k) => profs[k]).filter(Boolean));
  const read = les.filter((l) => (l.lean || []).length);
  const rules = [...pols, ...read.map((l) => ({ id: String(l.id), label: lessonLabel(l) + (l.why ? `（理由：${l.why}）` : "") + (l.except ? `（例外：${l.except}）` : "") }))];
  const unread = les.filter((l) => l.unread);
  const raw = await askThink(talkPrompt(t, { now: scene ? turnText(scene.G, scene.T, scene.th) : "", about: !!(scene && scene.about), cards, cands: scene && scene.about ? candLines(scene.th) : [], chat, rules, unread: unread.map((l) => l.src), words: loadWords() }) + (o.note ? `\n\n${o.note}` : ""), o.ai);
  const known = [...new Set([...names, ...(o.cards || [])])];
  const r = raw && parseTalk(raw, { ids: rules.map((x) => x.id), known, turn: scene && scene.about ? scene.T.t : 0 });
  if (!r) return "";
  const own = o.src || t; // 本人の言葉だけ（質問の文をまぜない）
  const hard = HARD.test(own);
  if (r.words.length) addWords(r.words);
  // 知らない用語：1つだけ聞く。教えは、意味がわかってから読む
  if (r.unknown && !o.noWord && !o.src && t.includes(r.unknown) && !knownWord(r.unknown)) {
    addLes(keys, [{ src: t, say: "", goal: "", why: "", when: "", except: "", cond: [], not: [], lean: [], unread: true, ...(posOf(scene) ? { pos: posOf(scene) } : {}) }]);
    return askWord(r.unknown);
  }
  const pos = posOf(scene);
  const all = r.lessons.map(({ idea, ...l }) => ({ ...l, src: own, ...(pos ? { pos } : {}), ...(o.scope ? { deck: o.scope } : {}), ...(hard && !idea ? { hard: true } : {}), idea }));
  const asked = isIdeaTalk(own);
  const mine = all.filter((l) => l.idea || asked).map(({ idea, ...l }) => l).filter((l) => (l.lean || []).length);
  const told = asked ? [] : all.filter((l) => !l.idea).map(({ idea, ...l }) => ((l.lean || []).length ? l : { ...l, unread: true }));
  const out = [r.reply + (r.ask && !r.reply.includes(r.ask.slice(0, 12)) ? `\n${r.ask}` : "")];
  // 言い直し・取り消しでやめる教え
  const gone = rules.filter((x) => r.replace.includes(x.id));
  gone.forEach((x) => forgetTaught(x.id));
  if (told.length) {
    // 前に意味を決められなかった文が、今回わかったら片づける
    if (told.some((l) => (l.lean || []).length)) unread.slice(-3).forEach((l) => all.some((x) => (x.lean || []).length && x.say && l.src && x.say.includes(l.src.slice(0, 6))) && forgetTaught(l.id));
    addLes(keys, told);
    // 「3ターン目に《A》を出す」のような予定・コンボの手順は、計画を立てる所（cpuPlan.js・cpuCombo.js）にも前と同じ形で渡す
    const deck = o.scope || (o.deck && o.deck.names) || null;
    if (deck && deck.length) {
      const want = {};
      told.forEach((l) => {
        const c = (l.cond || []).find((x) => x.k === "turn" && x.op === "==" && !x.ex);
        if (c) l.lean.forEach((x) => x.a === "use" && x.v >= 1.5 && ((x.f && x.f.names) || []).forEach((n) => deck.includes(n) && (want[n] = c.v)));
      });
      if (Object.keys(want).length) editDeckInfo(deck, { want });
      if (readReason(t, { cards: o.cards || deck }).items.some((x) => x.k === "combo")) learnReason(t, { keys, cards: o.cards || deck, attr: o.attr, deck: { names: deck }, noChat: true });
    }
  }
  const got = told.filter((l) => (l.lean || []).length).map(lessonLabel);
  if (r.words.length) out.push(`（覚えた言葉：${r.words.map((x) => `${x.w}＝${x.to}`).join("、")}）`);
  if (got.length) out.push(`（覚えたこと：${got.join("／")}）`);
  if (gone.length) out.push(`（やめたこと：${gone.map((x) => x.label.split("（理由")[0]).join("／")}）`);
  if (mine.length && o.propose) {
    mine.forEach((l) => o.propose({ key: "think:" + JSON.stringify([l.cond, l.lean]).slice(0, 300), kind: "think", title: lessonLabel(l), why: l.why || l.goal || r.reply.slice(0, 60), ev: scene && scene.about ? `振り返りの${scene.T.t}ターン目の話し合いから` : "チャットでの話し合いから", data: { keys, lessons: [l] } }));
    out.push("（この考えは「改善の提案」に出したよ。入れるかどうかはまかせるね）");
  }
  return out.join("\n");
}

// ---- 控え：Gemini が使えない時も、目的・理由・場面・例外を分けて受け取り、盤面を見て自分の考えを言う ----
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pickOf = (a, seed) => a[seed % a.length];
const polIds = (keys) => {
  const all = loadProfiles();
  return new Set(keys.flatMap((k) => ((all[k] && all[k].notes && all[k].notes.policy) || []).map((x) => x && x.id)));
};
// 読めた教えを受け取る：言い切りは覚える。たずねる形は、持ち主なら「改善の提案」へ（持ち主でなければ、その場面だけの教えとして覚える）。→ 返事の文
function takeReach(r, src, keys, o = {}) {
  const ls = r.lessons.map((l) => ({ ...l, src, ...(o.pos ? { pos: o.pos } : {}) }));
  const text = ls.map(lessonLabel).join("／");
  if (r.idea && o.propose) {
    ls.forEach((l) => o.propose({ key: "reach:" + JSON.stringify([l.cond, l.lean]).slice(0, 300), kind: "think", title: lessonLabel(l), why: l.why || l.goal || `「${src.slice(0, 60)}」と教えてくれたから`, ev: o.pos ? `振り返りの${o.pos.t}ターン目の話から` : "チャットでの話から", data: { keys, lessons: [l] } }));
    return `「${text}」と受け取ったよ。「改善の提案」に出したから、合っていれば入れてね。`;
  }
  addLes(keys, ls);
  return `こう動いてみるね：${text}。`;
}
export function localTalk(t, keys, scene, o = {}) {
  const S = scene && scene.about ? feat(scene.T) : null;
  const pos = posOf(scene);
  const prev = prevSaid(o.at || Infinity).filter((x) => x.text !== t);
  // 「ちがう」：直前の受け取り方をやめて、どう動けばよかったかを1つだけ聞く
  if ((shortSay(t) || {}).k === "no" && prev[0]) {
    const old = madeFrom(keys, prev[0]);
    const bad = old.filter((x) => !x.unread);
    bad.forEach((x) => forgetTaught(x.id));
    if (!old.some((x) => x.unread)) addLes(keys, [{ src: prev[0].text, say: "", goal: "", why: "", when: "", except: "", cond: [], not: [], lean: [], unread: true, ...(pos ? { pos } : {}) }]);
    return `「${prev[0].text.slice(0, 30)}${prev[0].text.length > 30 ? "…" : ""}」の受け取り方がちがったんだね。${bad.length ? `「${bad.map(labelOf).slice(0, 2).join("／")}」はやめたよ。` : ""}\nどう動けばよかった？「《カード》を先に出す」「攻撃しない」のように一言くれたら、そこにつなげるね。`;
  }
  // 振り返りの「なぜ？」と「このターンは《A》より《B》」は、盤面とカードの効果から答える
  if (scene && scene.about && o.card && scene.T.snap) {
    const alt = altLine(t, scene.T.snap.hand || []);
    const r = alt ? altAnswer(scene.T, alt, o.card) : null;
    if (r && r.text) {
      if (r.better && r.lesson && o.onLesson) o.onLesson(r.lesson);
      return r.text + (r.better && r.lesson && o.onLesson ? "\nこの場面での教えとして「改善の提案」に出しておくね。" : "");
    }
  }
  // 「なんで〜しなかったの？」・損得の比べ・「このターンは〜」：その場面の動きにつなげる
  const turn = scene && (scene.about || scene.only) ? scene.T.t : 0;
  const rr = readReach(t, { cards: o.cards, turn, words: loadWords(), prev });
  if (rr) {
    const why = /^(?:なんで|何で|なぜ|どうして)/.test(t) && scene && scene.about && scene.G ? explainTurn(scene.T, scene.th || []) : "";
    // 続きとして読んだ前の言葉が「まだ読めていない」で残っていたら片づける
    if (rr.from) prev.filter((x) => x.text === rr.from).forEach((x) => madeFrom(keys, x).filter((y) => y.unread).forEach((y) => forgetTaught(y.id)));
    return [why, rr.from ? `さっきの「${rr.from.slice(0, 30)}${rr.from.length > 30 ? "…" : ""}」の続きだね。` : "", takeReach(rr, t, keys, { ...o, pos })].filter(Boolean).join("\n");
  }
  const t0 = t;
  t = useWords(t, loadWords());
  const D = dissect(t);
  const exc = D.except ? condsIn(D.except.replace(/(?:の時|時|とき|場合|相手)?$/, "") + "の時").map((c) => (c.k === "otype" ? { ...c, op: "has" } : c)) : [];
  if (/負けそう|やられそう/.test(D.except)) exc.push({ k: "oLeth", op: "==", v: 1 });
  if (!exc.length && /速攻|ビート|コントロール|コンボ|ループ|ランプ/.test(D.except)) exc.push({ k: "otype", op: "has", v: /速攻|ビート|コントロール|コンボ|ループ|ランプ/.exec(D.except)[0] });
  const before = polIds(keys);
  const opt = { keys, meKeys: o.meKeys, cards: o.cards, attr: o.attr, deck: o.deck, noChat: true, noAi: true };
  const complex = isComplexReason(t, o.cards || []);
  const old = parsePolicy(D.core).items;
  // 「その場で比べて」の教え・全員で攻撃・予定やコンボは、専用の読み方のほうがよく効く。ほかは文の作りから読む
  const special = complex || (old.length > 0 && old.every((x) => x.act.v === "judge" || x.act.k === "useJudge" || x.act.v === "all" || ["plan", "order", "keepBlk", "extra", "tgt"].includes(x.act.k)));
  const les = special ? [] : readLocal({ ...D, not: exc }, findCardsIn(D.core, o.cards || []), condsIn);
  // 場面の言葉（「〜したら」）に知らない言葉がある：弱く覚える前に、意味を聞く
  const sw0 = !o.noWord && les.some((l) => l.blind) ? strangeWord(t0, { cards: o.cards, words: loadWords() }) : "";
  if (sw0) {
    addLes(keys, [{ src: t0, say: "", goal: "", why: "", when: "", except: "", cond: [], not: [], lean: [], unread: true, ...(pos ? { pos } : {}) }]);
    return askWord(sw0);
  }
  const made = [];
  let got = [];
  let guess = null;
  if (les.length) {
    addLes(keys, les.map(({ gist: _g, blind: _b, ...l }) => ({ ...l, src: t0, ...(turn && isHere(t) && !l.cond.length ? { cond: nearTurn(turn) } : {}), ...(pos ? { pos } : {}), ...(D.hard ? { hard: true } : {}) })));
    got = les.map((l) => lessonLabel(l));
  } else {
    const run = (x) => {
      const out = {};
      if (isComplexReason(x, o.cards || [])) learnReason(x, { ...opt, out });
      else teachCpu(x, { ...opt, out });
      return out;
    };
    // 理由を条件と取りちがえないよう、理由と例外を外した文から読む。読めなければ全文で
    let r = D.core && D.core !== t && D.core.length >= 4 ? run(D.core) : { got: [] };
    if (!(r.got || []).length && !(r.guess || []).length) r = run(t);
    got = [...new Set(r.got || [])].map((x) => x.replace(/^いつも：/, "").replace(/（とどめが見える.*$/, ""));
    guess = (r.guess || [])[0] || null;
    const all = loadProfiles();
    keys.forEach((k) => {
      ((all[k] && all[k].notes && all[k].notes.policy) || []).forEach((x) => {
        if (!x || before.has(x.id)) return;
        if (D.why) x.why = D.why.slice(0, 90);
        if (exc.length) x.exc = exc;
        if (D.hard) x.text = `${x.text || ""}（絶対）`;
        if (!made.some((y) => y.id === x.id)) made.push(x);
      });
    });
    if (made.length) saveProfilesOf(all);
  }
  const l0 = les[0] && les[0].lean[0];
  const topic = l0 ? (l0.a === "atk" ? (l0.v > 0 ? "atk" : "hold") : l0.a === "use" ? (l0.v > 0 ? "use" : "keep") : l0.a === "charge" && l0.v > 0 ? "mana" : "") : made.map((x) => topicOf(x.act)).find(Boolean) || "";
  const seed = hash(t) + loadChat().length;
  const lines = [];
  if (!got.length) {
    // 型に無い教え：捨てずに、次に Gemini と考え直すために残す
    addLes(keys, [{ src: t0, say: "", goal: D.goal, why: D.why, when: D.when, except: D.except, cond: [], not: [], lean: [], unread: true, ...(pos ? { pos } : {}) }]);
    const sw = o.noWord ? "" : strangeWord(t0, { cards: o.cards, words: loadWords() });
    if (sw) return askWord(sw);
    if (guess && guess.gopts.length > 1) lines.push(`いくつか受け取り方があって迷っているよ。「${guess.gopts[0].label.replace(/いつも：/g, "")}」みたいなこと？ それとも「${guess.gopts[1].label.replace(/いつも：/g, "")}」？`);
    else {
      const about = D.goal ? `「${D.goal}」` : `「${t.slice(0, 24)}${t.length > 24 ? "…" : ""}」`;
      lines.push(S ? `${about}を、この${S.t}ターン目（手札${S.hand}枚・相手のシールド${S.osh}枚）で言うと、どの動きを変えればよかった？` : `${about}は、どのターンのどんな動きを見て思った？ 1つ例をくれたら、似た場面にも広げて考えるね。`);
    }
    lines.push("まだ動きには結びつけられていないけど、言ってくれたことは残してあって、次に話す時にもう一度考えるよ。");
    return lines.join("\n");
  }
  // 受け取った意味（自分の言葉で）
  const gist = les[0] && les[0].gist;
  if (gist) lines.push(pickOf([`大事なのは、${les[0].goal}だと受け取ったよ。`, `${les[0].goal}、がねらいかな。`], seed));
  else if (D.why) lines.push(pickOf([`${D.why}、というのが気になっているんだね。`, `たしかに、${D.why}のは大きいね。`, `理由が「${D.why}」なら、考えどころは少し変わりそう。`], seed));
  else if (D.goal) lines.push(pickOf([`${D.goal}のが目的なんだね。`, `ねらいは「${D.goal}」だね。`], seed));
  const do1 = got.length > 1 ? `\n・${got.join("\n・")}` : `${got[0].replace(/。$/, "")}。`;
  lines.push(D.hard ? `絶対、だね。どの場面でも守るよ：${do1}` : pickOf([`こう考えて動いてみるね：${do1}`, `次の対戦から寄せてみるね：${do1}`, `${got.length > 1 ? "こう使い分けるね：" : ""}${do1}`], seed >>> 3));
  if (les[0] && les[0].blind) lines.push(`「${les[0].when}」かどうかは、まだ盤面から見分けられないから、弱めに寄せておくね。`);
  if (D.except && (exc.length || made.length || les.length)) lines.push(exc.length ? `${D.except}${/な$/.test(D.except) ? "" : "の"}時は、これに当てはめずに考える。` : `「${D.except}」は別、というのもメモしておくね。`);
  // 盤面から見た自分の考え（言われたことに、よい所と気になる所を返す）
  const w = weigh(topic, S);
  if (w.pro.length || w.con.length) {
    const p = w.pro.slice(0, 2).join("。それに、");
    const c = w.con[0];
    lines.push(p && c ? pickOf([`この場面だと、${p}。でも${c}のが気になる。`, `${p}から、わたしもそう思う。ただ、${c}。`], seed >>> 2) : p ? `この場面は、${p}から賛成。` : `ただ、この場面だけを見ると、${c}。だから、わたしは少し迷う。`);
  } else if (CAUTION[topic] && !D.except && !D.hard && !(les[0] && les[0].cond.length) && !made.some((x) => (x.cond || []).length)) lines.push(CAUTION[topic] + "。");
  // 前の教えと反対の向き：どちらも消さず、場面で使い分ける
  const opp = { atk: "hold", hold: "atk", use: "keep", keep: "use" }[topic];
  const all2 = loadProfiles();
  const olds = keys.flatMap((k) => ((all2[k] && all2[k].notes && all2[k].notes.policy) || []).filter((x) => x && before.has(x.id) && topicOf(x.act) === opp).map((x) => ({ label: policyLabel(x), cond: x.cond })));
  const names = (l) => JSON.stringify(((l.lean[0] || {}).f || {}).names || (l.lean[0] || {}).f || null);
  if (l0) keys.forEach((k) => loadLes(k, null).filter((l) => l.src !== t && l.lean.length && l.lean[0].a === l0.a && Math.sign(l.lean[0].v) !== Math.sign(l0.v) && names(l) === names(les[0])).forEach((l) => olds.push({ label: lessonLabel(l), cond: l.cond })));
  if (olds.length) {
    const sameC = JSON.stringify(olds[0].cond || []) === JSON.stringify((les[0] || made[0] || {}).cond || []);
    lines.push(`前に聞いた「${olds[0].label.replace(/^いつも：/, "")}」とは逆向きだね。${sameC ? "同じ場面の話だから、今は新しいほうを主にするよ。どんな時に前のほうがいいか、一言くれたら使い分ける。" : "どちらも覚えておいて、場面に合うほうを使うね。"}`);
  }
  return lines.join("\n").replace(/\n{2,}/g, "\n").trim();
}

// ---- 振り返り ----
export async function talkTurn(G, T, th, text, o = {}) {
  const t = String(text || "").trim();
  if (!t || !G || !T) return "";
  // 「なぜ？」だけの短い質問は、残っている考えの記録をそのまま答える（Gemini を使わない）
  if (/^(?:なぜ|なんで|どうして|理由は?|どう考えた|何を狙った)(?:の|した|こうした|そうした)?[?？]?$/.test(t)) return discussTurn(G, T, th, t, o);
  return talkCpu(t, { ...o, scene: { G, T, th, about: true } });
}

// ---- デッキ一覧の「CPUへの動き方（このデッキ用）」 ----
// → { reply } か null（Gemini が使えない時。呼ぶ側がこれまでの読み方 teachDeck で受け取る）。覚えた教えは、このデッキを使う時だけ効く
export async function talkDeck(names, text, o = {}) {
  if (!String(text || "").trim() || !(names || []).length) return null;
  const g = nickGate(text, { ...o, cards: names, scene: null, place: "deck" });
  if (g.say) return { reply: g.say };
  const t = g.text;
  if (o.onText) o.onText(t); // 控えの読み方にも、正式名の文を渡す
  try {
    const reply = await thinkTalk(t, [ALL_ME], null, [], { ...o, cards: g.cards, scope: names, deck: { names } });
    return reply ? { reply: g.note(reply) } : null;
  } catch {
    return null;
  }
}
export const deckLes = (names) => loadLes(ALL_ME, null, true).filter((l) => (l.deck || []).length && deckFits(l, names));

// ---- 作戦（1回だけ） ----
// deck：[{ n, q, c }]。G：さっきの対戦（なければ省く）。→ { text, n } か null。lessons は「改善の提案」に出す（入れた時だけ使う）
export async function thinkPlan(o = {}) {
  const deck = (o.deck || []).filter((x) => x && x.n);
  if (!deck.length) return null;
  const names = deck.map((x) => x.n);
  const keys = o.keys && o.keys.length ? o.keys : [ALL_ME];
  const profs = loadProfiles();
  const rules = [...rulesOf([...new Set([...keys, ALL_ME])].map((k) => profs[k]).filter(Boolean)), ...keys.flatMap((k) => loadLes(k, names)).map((l) => ({ label: lessonLabel(l) }))];
  const G = o.G || loadReviews().filter((g) => g.end).slice(-1)[0] || null;
  const th = G ? thinkOf(G) : {};
  const raw = await askThink(planPrompt({ deck, rules, last: G ? G.turns.map((T) => turnText(G, T, th[T.t] || [])).join("\n") : "", win: G && G.cpuWin }), o.ai);
  const r = raw && parseTalk(raw, { known: names });
  if (!r) return null;
  const les = r.lessons.filter((l) => l.lean.length).map(({ idea: _i, ...l }) => ({ ...l, from: "plan", deck: names, src: "作戦（デッキと教えから考えた）" }));
  if (les.length && o.propose) o.propose({ key: `plan:${hash(names.slice().sort().join())}:${Date.now().toString(36)}`, kind: "think", title: `次の対戦の作戦（${les.length}つ）：${les.map(lessonLabel).join("／")}`, why: r.reply, ev: `デッキ${deck.length}種類のカードの文と、今までの教え${rules.length}個${G ? "、さっきの対戦" : ""}から考えた（勝率は測っていない）`, data: { keys, lessons: les } });
  return { text: r.reply, n: les.length };
}
