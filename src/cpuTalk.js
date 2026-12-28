// CPUに教える会話（担当 cpurl。2026-12-24〜）：考えるのは Gemini だけ。
// ・12-28 から：Gemini が答えられない時は、返事を作らず、何も覚えない（ユーザー「この返答を出すぐらいだったら、返答できないままでいい。ちゃんと理解できる状態を常に作り続けて」）。
//   送った文はチャットの行に hold（返事待ち）として残し、答えられるようになったら、送った順にまとめて1回のお願いで返事をする（pumpTalk・watchTalk）
// ・1つの言葉に Gemini へのお願いは1回（混雑・回数の上限・形のくずれた答えなら、gemini.js が次の無料モデルへ切り替える）。対戦中に手ごとには呼ばない
// ・渡すもの：場面の盤面・関係するカードの文・CPUが考えた候補と勝率・これまでの会話・今までの教え・本人が前から頼んでいる考え方と裁定（cpuThink.js の HOUSE）
// ・返ってきた「教えの中身」は、本人が教えたことだけすぐ覚える。CPUが思いついた手・「〜のほうがよくない？」の話は「改善の提案」に出し、本人が入れた時だけ使う
// ・作戦（thinkPlan）：デッキと教えとさっきの対戦から1回だけ考えさせ、「改善の提案」に出す
import { closeAsk, loadChat, saveChat, newId, chatCtx, rulesOf, loadProfiles, loadLes, addLes, teachCpu, learnReason, discussTurn, forgetTaught, loadWords, addWords, recallDraft, ALL_ME } from "./cpu.js";
import { readGeminiKey, callGemini, GEMINI_THINK_MODELS, GEMINI_MODELS, readGeminiUsage, GEMINI_DAILY_LIMIT, geminiOpen } from "./gemini.js";
import { talkPrompt, talkManyPrompt, planPrompt, parseTalk, jsonOf, lessonLabel, HARD, deckFits } from "./cpuThink.js";
import { findCardsIn } from "./cpuAnswer.js";
import { cpuFlags } from "./cpuFlags.js";
import { editDeckInfo } from "./cpuDeck.js";
import { termOf } from "./termBook.js"; // プレイの用語集
import { shortSay, posOf } from "./cpuReach.js";
import { readReason } from "./cpuReason.js";
import { readIdea, ideaOf, ideaLinked } from "./cpuIdeas.js"; // 考え方の教え
import { resolveNick, loadNick, learnNick, nickSay, oneCard, nickPend, setNickPend, pendAnswer, askText, fold } from "./cardNick.js"; // カードの呼び名（略称）→ 正式名
import { turnText, latestReview, thinkOf, loadReviews } from "./cpuReview.js";

const KEEP = 4; // 画像の読み取りがいちばん先に使うモデルは、残りがこれだけになったら会話では使わない
const FRESH = 15 * 60 * 1000;
export const WAIT = "考えているよ…";

// Gemini に聞く → 答えの文か null。out.why：だめだった理由（nokey＝キーがない・quota・minute・busy・net・timeout・shape など。gemini.js の種類）
// opt：models（なければ GEMINI_THINK_MODELS）・call・readKey・readUsage（テスト用）・accept（この形の答えでよいか。だめなら次のモデルに聞く）
export async function askThink(prompt, opt = {}, max = 6000, out = {}) {
  out.why = "nokey";
  try {
    const key = await (opt.readKey || readGeminiKey)();
    if (!key) return null;
    out.why = "";
    const u = await (opt.readUsage || readGeminiUsage)();
    const low = u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= KEEP;
    const models = (opt.models || GEMINI_THINK_MODELS).filter((m) => !(low && m === GEMINI_MODELS[0]));
    return await (opt.call || callGemini)(key, [{ text: prompt }], max, { responseMimeType: "application/json" }, { models, think: "medium", timeout: 60000, budgetMs: 170000, ...(opt.accept ? { accept: opt.accept } : {}) });
  } catch (e) {
    out.why = (e && e.kind) || "net";
    return null;
  }
}
// 画面に出す理由（短い文・くわしい文）。鍵や Gemini の元の文は出さない
export const HOLD_WHY = {
  nokey: ["Gemini のキーが入っていない", "設定の「AI」に、無料で作れる Gemini のキーを入れると返事ができます。"],
  key: ["Gemini のキーが使えない", "キーが正しくないか、使えなくなっています。設定の「AI」でキーを確かめてください。"],
  location: ["この場所では Gemini が使えない", "いまいる国や地域では Gemini を使えないようです。"],
  quota: ["今日の無料の回数を使い切った", "使える無料のモデルを全部試しましたが、今日の回数が残っていませんでした。日本時間の夕方（17時ごろ、夏は16時ごろ）に戻ります。"],
  minute: ["短い時間に使いすぎた", "1〜2分おいて、自動でもう一度聞きます。"],
  busy: ["Gemini が混み合っている", "無料のモデルを順に試しましたが、どれも混み合っていました。少しおいて、自動でもう一度聞きます。"],
  timeout: ["返事に時間がかかりすぎた", "モデルを替えて試しましたが、時間内に答えが来ませんでした。少しおいて、自動でもう一度聞きます。"],
  net: ["つながらない", "通信ができませんでした。画面を閉じたり、ほかのアプリに切り替えた時にも起きます。つながったら、自動でもう一度聞きます。"],
  model: ["使えるモデルが見つからない", "アプリの直しが要ります。不具合の報告から知らせてください。"],
};
const OTHER_WHY = ["答えがうまく受け取れなかった", "Gemini の答えの形がくずれていたか、途中で切れていました。もう一度聞きます。"];
export const holdWhy = (k) => HOLD_WHY[k] || OTHER_WHY;
export const HOLD_SAY = "いまは考えられません。答えられるようになったら返事します。";

// ---- 場面 ----
// scene：{ G, T, th, about（この場面についての話か） }。なければ、さっきまでの対戦（15分以内）のいちばん新しいターン
export function sceneNow() {
  const G = latestReview();
  if (!G || Date.now() - (G.end || G.upd || 0) > FRESH || !(G.turns || []).length) return null;
  const T = G.turns[G.turns.length - 1];
  return { G, T, th: thinkOf(G)[T.t] || [], about: false };
}
export const feat = (T) => {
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
export function sayInChat(user, reply, pos = null) {
  const now = Date.now();
  saveChat([...loadChat(), { id: newId(), at: now, kind: "teach", qk: "teach:" + now, user, a: "teach", reply, ans: now, ...(pos ? { pos } : {}) }]);
  return reply;
}

// 直前に言われた事（新しい順。1時間以内）：{ id, at, ans, text, turn }。turn は振り返りのどのターンの話か
export function prevSaid(before = Infinity) {
  const a = loadChat();
  const out = [];
  let turn = 0;
  a.forEach((x) => {
    if (x.kind === "info") turn = /^info:review/.test(x.qk || "") ? +(/(\d+)ターン目/.exec(x.q || "") || [])[1] || 0 : turn;
    else if (x.kind === "teach" && x.user && !x.hold && !x.wait && (x.at || 0) < before) out.push({ id: x.id, at: x.at || 0, ans: x.ans || x.at || 0, text: x.ft || x.user, turn: (x.pos && x.pos.t) || turn }), (turn = 0);
  });
  const t1 = before === Infinity ? Date.now() : before;
  return out.reverse().filter((x) => t1 - x.at < 3600000).slice(0, 6);
}
// その言葉から覚えた教え・方針（前の受け取り方をやめる時に使う）
export const madeFrom = (keys, p) => {
  const all = loadProfiles();
  const ns = [...new Set([...keys, ALL_ME])].map((k) => (all[k] && all[k].notes) || {});
  const hit = (x, t) => x && x.id && String(t || "").replace(/（絶対）$/, "") === p.text && (x.at || 0) >= p.at - 1000 && (x.at || 0) <= p.ans + 5000;
  return [...new Map([...ns.flatMap((n) => (n.les || []).filter((x) => hit(x, x.src))), ...ns.flatMap((n) => (n.policy || []).filter((x) => hit(x, x.text)))].map((x) => [x.id, x])).values()];
};
// チャットの行を1つ直す
const patchRow = (id, f) => saveChat(loadChat().map((x) => (x.id === id ? f(x) : x)));
const knownWord = (w) => loadWords().some((x) => x.w === w) || !!termOf(w);
// さっき「◯◯ってどういう意味？」と聞いていれば、その言葉と元の話
const wordAsked = () => {
  const x = loadChat().filter((y) => y.kind === "teach" && !y.hold && !y.wait).slice(-1)[0];
  return x && x.askw && Date.now() - (x.ans || x.at || 0) < 3600000 ? { w: x.askw, id: x.id, text: x.ft || x.user } : null;
};
export const hasIdea = (id) => (id === "ohand" && !!cpuFlags().ohand) || loadLes(ALL_ME, null, true).some((l) => (l.ideas || []).includes(id));

// ---- 会話 ----
// o：{ keys, meKeys, cards, attr, card(n)（カードのデータ）, scene, deck, propose(p)（改善の提案に出す。持ち主だけ）, ai（テスト用：{ readKey, call }） }
// → 返事の文（チャットにも残る）。Gemini が答えられなければ ""（チャットの行が hold＝返事待ちになる）。考えているあいだは行に「考えているよ…」を出しておく
export async function talkCpu(text, o = {}) {
  if (!String(text || "").trim()) return "";
  const keys = [...new Set((o.keys || []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  const scene = o.scene !== undefined ? o.scene : sceneNow();
  const pos = posOf(scene) || (scene && scene.about && scene.G ? { g: scene.G.id, t: scene.T.t } : null);
  const g = o.nick || nickGate(text, { ...o, scene });
  if (g.say) return sayInChat(g.said, g.say, pos);
  let t = g.text;
  let sc = scene;
  const now = Date.now();
  const id = newId();
  const row = { id, at: now, kind: "teach", qk: "teach:" + now, user: g.said, a: "teach", ans: now };
  // 前に「◯◯ってどういう意味？」と聞いていた：その答えかどうかも、Gemini に読んでもらう
  const aw = wordAsked();
  if (aw) Object.assign(row, { note: `あなたは前に、「${aw.text.slice(0, 160)}」の中の「${aw.w}」の意味を聞いた。今の言葉がその答えなら、words に入れたうえで、前の話と合わせて読んで lessons にする。答えではなさそうなら（言い直し・不満・別の話）、言葉の意味にしない。どちらの時も、同じ言葉の意味をもう一度聞かない。`, noWord: 1, src0: aw.text });
  // 「4ターン目ね」：直前の話の場面の言い直し。その場面で、もう一度考える
  const sh = shortSay(t);
  if (sh && sh.k === "turn") {
    const p = prevSaid()[0];
    if (p) {
      Object.assign(row, { note: `この言葉は${sh.v}ターン目の場面の話、と言い直してくれた（${p.turn && p.turn !== sh.v ? `前は${p.turn}ターン目の話として受け取っていた。` : ""}その言い直しに「${g.said.slice(0, 30)}」と送ってくれた）。`, redo: madeFrom(keys, p).map((x) => x.id) });
      t = p.text;
      const T = scene && scene.G && (scene.G.turns || []).find((x) => x.t === sh.v);
      sc = T ? { ...scene, T, th: thinkOf(scene.G)[T.t] || [], about: true } : null;
    }
  }
  const a = loadChat();
  if (scene && scene.about) a.push({ id: newId(), at: now, kind: "info", qk: "info:review:" + now, q: `（振り返り）${turnText(scene.G, scene.T, scene.th)}`, a: "info", ans: now });
  a.push({ ...row, ...(t !== g.said ? { ft: t } : {}), reply: WAIT, wait: now, ...(sc && sc.about && sc.G ? { pos: { g: sc.G.id, t: sc.T.t } } : pos ? { pos } : {}), ...(keys[0] === ALL_ME ? {} : { keys }), ...(o.rm && o.rm.length ? { rm: o.rm } : {}) });
  saveChat(a);
  return runRow(id, { ...o, cards: g.cards, scene: sc, note: g.note });
}
// CPUの質問（q：チャットの項目）への自由な答え：質問の場面と合わせて考える
export async function talkAnswer(q, text, o = {}) {
  if (!q || !String(text || "").trim()) return "";
  const g = o.nick || nickGate(text, { ...o, noAsk: true, extra: q.card ? [q.card] : [] });
  const now = Date.now();
  patchRow(q.id, (x) => ({ ...x, a: "text", skip: false, text: g.said, ...(g.text !== g.said ? { ft: g.text } : {}), reply: WAIT, wait: now, ans: now, hold: undefined }));
  return runRow(q.id, { ...o, cards: g.cards, scene: null, note: g.note });
}
// ---- デッキ一覧の「CPUへの動き方（このデッキ用）」 ----
// → { reply }（返事待ちなら { reply: "", hold }）。覚えた教えは、このデッキを使う時だけ効く
export async function talkDeck(names, text, o = {}) {
  if (!String(text || "").trim() || !(names || []).length) return null;
  const g = nickGate(text, { ...o, cards: names, scene: null, place: "deck" });
  if (g.say) return { reply: g.say };
  const now = Date.now();
  const id = newId();
  saveChat([...loadChat(), { id, at: now, kind: "teach", qk: "teach:" + now, user: g.said, ...(g.text !== g.said ? { ft: g.text } : {}), a: "teach", reply: WAIT, wait: now, ans: now, deck: names, t: "このデッキの動き方" }]);
  const reply = await runRow(id, { ...o, cards: g.cards, scene: null, note: g.note, deck: { names } });
  return { reply, id, hold: !reply };
}
export const deckLes = (names) => loadLes(ALL_ME, null, true).filter((l) => (l.deck || []).length && deckFits(l, names));
// ---- 振り返り ----
export async function talkTurn(G, T, th, text, o = {}) {
  const t = String(text || "").trim();
  if (!t || !G || !T) return "";
  // 「なぜ？」だけの短い質問は、残っている考えの記録をそのまま答える（Gemini を使わない）
  if (/^(?:なぜ|なんで|どうして|理由は?|どう考えた|何を狙った)(?:の|した|こうした|そうした)?[?？]?$/.test(t)) {
    const r = discussTurn(G, T, th, t, o);
    const last = loadChat().slice(-1)[0];
    if (last) patchRow(last.id, (x) => ({ ...x, pos: { g: G.id, t: T.t } })); // 振り返りの画面に、そのターンの話として出す
    return r;
  }
  return talkCpu(t, { ...o, scene: { G, T, th, about: true } });
}

// ---- 返事待ち：送った順に、まとめて1回のお願いで返事をする ----
const MANY = 5; // 1回にまとめる数
const live = new Map(); // いま画面から送られた行 → その時の o
let line = Promise.resolve(); // 1つずつ順番に
const isOpen = (x) => !!(x && (x.hold || x.wait || live.has(x.id)));
export const heldRows = () => loadChat().filter((x) => x.hold && !x.wait);
const NEXT = [30, 120, 600, 1800]; // 失敗した回数 → 次に自動で聞くまでの秒
async function runRow(id, o) {
  live.set(id, o);
  await pumpTalk(o, true);
  const x = loadChat().find((y) => y.id === id);
  return x && !x.hold && !x.wait ? x.reply || "" : "";
}
// 返事待ちを進める。now：すぐ聞く（送った時・「いま試す」）。そうでなければ、聞いてよい時だけ
export function pumpTalk(o = {}, now = false) {
  return (line = line.then(() => drain(o, now)).catch(() => {}));
}
const due = (o) => holdDue(heldRows(), o);
// 返事待ちの行（hold を持つ物）を、いま自動で聞き直してよいか（「CPUと構築する」と共通）
export async function holdDue(rows, o = {}) {
  const l = rows.filter((x) => (x.hold.bad || 0) < 3);
  if (!l.length) return false;
  const h = l.reduce((a, x) => (x.hold.at > a.at ? x.hold : a), l[0].hold);
  if (h.why === "nokey") return !!(await ((o.ai && o.ai.readKey) || readGeminiKey)());
  if (Date.now() - h.at < NEXT[Math.min(h.n || 1, NEXT.length) - 1] * 1000) return false;
  return !(typeof navigator !== "undefined" && navigator.onLine === false) && (h.why !== "quota" || geminiOpen());
}
async function drain(o, now) {
  // 途中で画面が閉じて止まっていた行も、返事待ちにもどす
  if (loadChat().some((x) => x.wait && !live.has(x.id))) saveChat(loadChat().map((x) => (x.wait && !live.has(x.id) ? { ...x, wait: 0, reply: "", hold: x.hold || { at: 0, why: "net", n: 1 } } : x)));
  if (!now && !live.size && !(await due(o))) return;
  const { scene: _s, note: _n, nick: _k, deck: _d, ...base } = o; // 今の話の場面や呼び名を、前の返事待ちに混ぜない
  const bad = (x) => ((x.hold || {}).bad || 0) > 0;
  for (let i = 0; i < 40; i++) {
    const rows = loadChat().filter((x) => isOpen(x) && (live.has(x.id) || now === "all" || ((x.hold || {}).bad || 0) < 3));
    if (!rows.length) return;
    // 前に答えの形がくずれた物は、まとめずに、あとで1つだけで聞き直す
    const fresh = rows.filter((x) => !bad(x));
    const batch = fresh.length ? fresh.slice(0, MANY) : [rows[0]];
    const t0 = Date.now();
    const ids = new Set(batch.map((x) => x.id));
    saveChat(loadChat().map((x) => (ids.has(x.id) ? { ...x, wait: t0, reply: WAIT } : x)));
    const why = await think(batch.map((x) => prep(x, { ...base, ...(live.get(x.id) || {}) })), base);
    batch.forEach((x) => live.delete(x.id));
    if (!why) continue;
    // 答えが来なかった：返事を作らず、覚えもせず、返事待ちにする（まだ聞いていない行も同じ理由で待つ）
    const odd = !HOLD_WHY[why];
    saveChat(loadChat().map((x) => (x.wait || live.has(x.id) ? { ...x, wait: 0, reply: "", hold: { at: Date.now(), why, n: ((x.hold || {}).n || 0) + 1, bad: ((x.hold || {}).bad || 0) + (odd && ids.has(x.id) ? 1 : 0) } } : x)));
    live.clear();
    return;
  }
}
// 返事待ちをやめる（送った文を取り消す）
export function dropHeld(id) {
  saveChat(loadChat().flatMap((x) => (x.id !== id ? [x] : x.kind === "teach" ? [] : [{ ...x, a: "", text: "", ft: undefined, hold: undefined, wait: 0, reply: "" }])));
}
// 画面を開いている間、返事待ちを見て、聞ける時に聞く。→ やめる関数
export const watchTalk = (getO = () => ({})) => watchHold(() => loadChat().some((x) => x.hold || (x.wait && !live.has(x.id) && Date.now() - x.wait > 200000)) && pumpTalk(getO()));
// 30秒ごと・つながった時・画面にもどった時に f を呼ぶ（「CPUと構築する」と共通）
export function watchHold(f) {
  if (typeof window === "undefined") return () => {};
  const go = () => !document.hidden && f();
  const t = setInterval(go, 30000);
  window.addEventListener("online", go);
  document.addEventListener("visibilitychange", go);
  setTimeout(go, 1500);
  return () => (clearInterval(t), window.removeEventListener("online", go), document.removeEventListener("visibilitychange", go));
}

const isIdeaTalk = (t) => /[?？]\s*$|よくない|良くない|どう思|どうかな|じゃない[?？]|ありかな/.test(t);
const namesIn = (t) => [...String(t || "").matchAll(/《([^《》]{2,60})》/g)].map((m) => m[1]);
// 行 → Gemini に渡す物
function prep(x, o) {
  const isQ = x.kind !== "teach";
  const t = isQ ? x.ft || x.text : x.ft || x.user;
  const keys = [...new Set((x.keys && x.keys.length ? x.keys : isQ ? o.keys || [] : []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  let scene = o.scene || null;
  if (!scene && x.pos) {
    const G = loadReviews().find((g) => g.id === x.pos.g);
    const T = G && (G.turns || []).find((y) => y.t === x.pos.t);
    scene = T ? { G, T, th: thinkOf(G)[T.t] || [], about: true } : null;
  }
  const deck = x.deck || null;
  const all = [...new Set([...(o.cards || []), ...(deck || []), ...namesIn(t)])];
  const names = [...new Set([...(x.card ? [x.card] : []), ...sceneCards(t, scene, { ...o, cards: all })])];
  const sit = isQ && x.sit ? `その時：${[x.sit.turn && `${x.sit.turn}ターン目`, x.sit.hand != null && `手札${x.sit.hand}枚`, x.sit.oshield != null && `相手のシールド${x.sit.oshield}枚`].filter(Boolean).join("・")}` : "";
  const idea = readIdea(t);
  const draft = isQ ? "" : recallDraft(t, { ...o, keys, cards: all });
  return {
    x, t, keys, scene, names, all, deck, o,
    text: isQ ? `（あなたの質問「${String(x.q || "").slice(0, 120)}」${sit}への答え）${t}` : t,
    now: scene ? turnText(scene.G, scene.T, scene.th) : "",
    about: !!(scene && scene.about),
    cands: scene && scene.about ? candLines(scene.th) : [],
    note: [x.note, idea && `手がかり：言葉の並びだけを見ると、考え方の教え「${idea.name}」（id：${idea.id}）に近い。文の意味と合う時だけ使う。`, draft && `記録から引いた答えの下書き（的外れな事もある。合う時だけ使い、自分の言葉で答える）：${draft.slice(0, 500)}`].filter(Boolean).join("\n"),
  };
}
// まとめて考える。→ うまくいけば ""、だめなら理由
async function think(items, o) {
  const keys = [...new Set(items.flatMap((p) => p.keys))];
  const ids = new Set(items.map((p) => p.x.id));
  const les = [...new Map(keys.flatMap((k) => loadLes(k, null, true)).map((l) => [l.id, l])).values()];
  const profs = loadProfiles();
  const pols = rulesOf([...new Set([...keys, ALL_ME])].map((k) => profs[k]).filter(Boolean));
  const old = "【前に言葉の型だけで受け取った物。まちがっているかも】";
  const rules = [...pols.map((x) => ({ ...x, note: old })), ...les.filter((l) => (l.lean || []).length || (l.ideas || []).length).map((l) => ({ id: String(l.id), label: lessonLabel(l) + (l.why ? `（理由：${l.why}）` : "") + (l.except ? `（例外：${l.except}）` : ""), note: l.by === "ai" || l.from ? "" : old }))];
  const unread = les.filter((l) => l.unread && !(l.ideas || []).length);
  const names = [...new Set(items.flatMap((p) => p.names))].slice(0, items.length > 1 ? 24 : 18);
  const card = items.map((p) => p.o.card).find(Boolean);
  const S = { cards: Object.fromEntries(names.map((n) => [n, card ? card(n) : null])), chat: chatCtx(ids), rules: rules.map((r) => ({ id: r.id, label: r.label + r.note })), unread: unread.map((l) => l.src), words: loadWords() };
  const known = [...new Set([...names, ...items.flatMap((p) => p.all)])];
  const read = (p, j) => parseTalk(j, { ids: rules.map((r) => r.id), known, turn: p.about ? p.scene.T.t : 0 });
  const one = items.length === 1;
  const parse = (raw) => {
    if (one) return [read(items[0], raw)];
    const j = jsonOf(raw);
    const l = (j && Array.isArray(j.items) && j.items) || [];
    return items.map((p, i) => read(p, l.find((y) => y && +y.no === i + 1) || null));
  };
  const out = {};
  const prompt = one ? talkPrompt(items[0].text, { ...S, ...items[0], cards: S.cards }) : talkManyPrompt(items, S);
  const raw = await askThink(prompt, { ...((items.find((p) => p.o.ai) || {}).o || {}).ai, ...(o.ai || {}), accept: (r) => parse(r).some(Boolean) }, one ? 6000 : 3000 + 3000 * items.length, out);
  if (!raw) return out.why || "empty";
  const got = parse(raw);
  if (!got.some(Boolean)) return "shape";
  items.forEach((p, i) => {
    const r = got[i];
    if (!r) return patchRow(p.x.id, (x) => ({ ...x, wait: 0, reply: "", hold: { at: Date.now(), why: "shape", n: 1, bad: ((x.hold || {}).bad || 0) + 1 } }));
    let done = {};
    try {
      done = settle(p, r, { rules, unread });
    } catch {
      done = { reply: r.reply };
    }
    const reply = p.o.note ? p.o.note(done.reply) : done.reply;
    if (p.x.kind !== "teach") closeAsk(p.x.id, p.t);
    patchRow(p.x.id, ({ hold: _h, note: _n, redo: _r, noWord: _w, src0: _s, rm: _m, ...x }) => ({ ...x, reply, wait: 0, ans: Date.now(), by: "ai", ...(done.askw ? { askw: done.askw } : {}) }));
  });
  return "";
}
// 答えを受け取る：覚える・やめる・提案に出す。→ { reply, askw }
function settle(p, r, { rules, unread }) {
  const { t, keys, scene, o, x: row, deck: scope } = p;
  const isQ = row.kind !== "teach";
  const sh = shortSay(t);
  const back = !isQ && sh && sh.k !== "turn" ? prevSaid().find((x) => x.id !== row.id && x.text !== t && !shortSay(x.text)) : null; // 「ちがう」「どっちでもない」：前の話への返事。それ自体を教えにしない
  const own = back ? back.text : t;
  const hard = HARD.test(own);
  const pos = posOf(scene);
  if (r.words.length) addWords(r.words);
  if (row.src0 && r.words.length) unread.filter((l) => l.src === row.src0).forEach((l) => forgetTaught(l.id));
  // 知らない用語：1つだけ聞く。教えは、意味がわかってから読む
  if (r.unknown && !row.noWord && !isQ && t.includes(r.unknown) && !knownWord(r.unknown)) {
    addLes(keys, [{ src: t, say: "", goal: "", why: "", when: "", except: "", cond: [], not: [], lean: [], unread: true, by: "ai", ...(pos ? { pos } : {}) }]);
    return { reply: `「${r.unknown}」ってどういう意味？`, askw: r.unknown };
  }
  (row.redo || []).forEach((id) => forgetTaught(id)); // 場面のちがう受け取り方は、読み直した物に置きかえる
  // 大きな考え方を、本人が言っていない固定の決まりに変えて覚えない。質問は覚えない。不満・念押しは、考え方だけ受け取る
  const big = (readIdea(own) || {}).id === "flex";
  const lessons = r.lessons.flatMap((l) => {
    const th = (l.ideas || []).length > 0;
    if (r.kind === "question" && !l.idea) return [];
    if ((big || r.kind === "complaint") && !th && !l.idea && !(l.lean || []).some((x) => x.f && x.f.names)) return [];
    return [big && l.ideas && l.ideas.includes("flex") ? { ...l, lean: [], cond: [], not: [] } : l];
  });
  const all = lessons.map(({ idea, ...l }) => ({ ...l, src: own, by: "ai", ...(pos ? { pos } : {}), ...(scope ? { deck: scope } : {}), ...(hard && !idea ? { hard: true } : {}), idea }));
  const asked = isIdeaTalk(own);
  const real = (l) => (l.lean || []).length > 0 || (l.ideas || []).some(ideaLinked);
  const mine = all.filter((l) => l.idea || asked).map(({ idea, ...l }) => l).filter(real);
  const told = asked ? [] : all.filter((l) => !l.idea && !(back && !real(l)) && !((l.ideas || []).length && !(l.lean || []).length && l.ideas.every(hasIdea))).map(({ idea, ...l }) => (real(l) ? l : { ...l, unread: true }));
  // 前と同じ質問を、もう一度しない
  const before = loadChat().filter((x) => x.id !== row.id && Date.now() - (x.at || 0) < 3600000).slice(-8).map((x) => x.reply || "").join("\n");
  const out = [r.reply + (r.ask && !r.reply.includes(r.ask.slice(0, 12)) && !before.includes(r.ask.slice(0, 16)) ? `\n${r.ask}` : "")];
  // 言い直し・取り消しでやめる教え
  const gone = rules.filter((x) => r.replace.includes(x.id));
  gone.forEach((x) => forgetTaught(x.id));
  if (told.length) {
    (row.rm || []).forEach((id) => forgetTaught(id)); // 読み直しの答えで、置きかわる前の決まり
    // 前に意味を決められなかった文が、今回わかったら片づける
    if (told.some((l) => (l.lean || []).length)) unread.slice(-3).forEach((l) => all.some((x) => (x.lean || []).length && x.say && l.src && x.say.includes(l.src.slice(0, 6))) && forgetTaught(l.id));
    // 考え方の教えは、どのデッキ・どのCPUでも使う（デッキの欄で教わった物は、そのデッキだけ）
    const wide = (l) => (l.ideas || []).length > 0 && !(l.deck || []).length;
    if (told.some(wide)) addLes([ALL_ME], told.filter(wide));
    if (told.some((l) => !wide(l))) addLes(keys, told.filter((l) => !wide(l)));
    [...new Set(told.flatMap((l) => l.ideas || []))].map(ideaOf).forEach((x) => x.st === "teach" && teachCpu(x.text, { keys: [ALL_ME], noChat: true, noAi: true }));
    unread.filter((l) => (readIdea(l.src) || {}).id && told.some((y) => (y.ideas || []).includes(readIdea(l.src).id))).forEach((l) => forgetTaught(l.id));
    // 「3ターン目に《A》を出す」のような予定・コンボの手順は、計画を立てる所（cpuPlan.js・cpuCombo.js）にも前と同じ形で渡す
    const deck = scope || (o.deck && o.deck.names) || null;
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
  const got = told.filter(real).map(lessonLabel);
  const act = [...new Set(told.flatMap((l) => l.ideas || []))].map(ideaOf).filter((x) => x.st !== "none").map((x) => `${x.st === "on" ? "今もしている事" : "変わる動き"}：${x.act}`);
  if (r.words.length) out.push(`（覚えた言葉：${r.words.map((x) => `${x.w}＝${x.to}`).join("、")}）`);
  if (got.length) out.push(`（覚えたこと：${got.join("／")}）`);
  if (act.length) out.push(`（${act.join("／")}）`);
  if (told.some((l) => l.unread)) out.push("（まだ動きにはつなげられていないけど、言ってくれたことは残してあるよ）");
  if (gone.length) out.push(`（やめたこと：${gone.map((x) => x.label.split("（理由")[0]).join("／")}）`);
  // 不満・念押しと食いちがう、前に覚えた固定の決まり：勝手には消さず、やめる案を出す
  const odd = rules.filter((x) => r.doubt.includes(x.id) && !gone.includes(x));
  if (odd.length) {
    const l = odd.map((x) => `「${x.label.split("（理由")[0]}」`).join("");
    if (o.propose) {
      o.propose({ key: "doubt:" + odd.map((x) => x.id).sort().join(), kind: "think", title: `前に覚えた決まり${l}をやめる`, why: `「${own.slice(0, 60)}」と食いちがうから`, ev: "チャットでの話し合いから", data: { keys, lessons: [], drop: odd.map((x) => x.id) } });
      out.push(`（前に覚えた${l}は、これと合わないみたい。やめる案を「改善の提案」に出したよ）`);
    } else out.push(`（前に覚えた${l}は、これと合わないみたい。やめてよければ「やめて」と送ってね）`);
  }
  if (mine.length && o.propose) {
    mine.forEach((l) => o.propose({ key: "think:" + JSON.stringify([l.cond, l.lean]).slice(0, 300), kind: "think", title: lessonLabel(l), why: l.why || l.goal || r.reply.slice(0, 60), ev: scene && scene.about ? `振り返りの${scene.T.t}ターン目の話し合いから` : "チャットでの話し合いから", data: { keys, lessons: [l] } }));
    out.push("（この考えは「改善の提案」に出したよ。入れるかどうかはまかせるね）");
  }
  return { reply: out.join("\n") };
}

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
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
  const raw = await askThink(planPrompt({ deck, rules, last: G ? G.turns.map((T) => turnText(G, T, th[T.t] || [])).join("\n") : "", win: G && G.cpuWin }), { ...(o.ai || {}), accept: (r) => parseTalk(r, { known: names }) });
  const r = raw && parseTalk(raw, { known: names });
  if (!r) return null;
  const les = r.lessons.filter((l) => l.lean.length).map(({ idea: _i, ...l }) => ({ ...l, by: "ai", from: "plan", deck: names, src: "作戦（デッキと教えから考えた）" }));
  if (les.length && o.propose) o.propose({ key: `plan:${hash(names.slice().sort().join())}:${Date.now().toString(36)}`, kind: "think", title: `次の対戦の作戦（${les.length}つ）：${les.map(lessonLabel).join("／")}`, why: r.reply, ev: `デッキ${deck.length}種類のカードの文と、今までの教え${rules.length}個${G ? "、さっきの対戦" : ""}から考えた（勝率は測っていない）`, data: { keys, lessons: les } });
  return { text: r.reply, n: les.length };
}
