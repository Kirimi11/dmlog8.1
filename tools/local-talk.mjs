// 前の「控えの読み方」（Gemini を使わず、言葉の型だけで教えを受け取る）。2026-12-28 にアプリからは外した
// （ユーザー「この返答を出すぐらいだったら、返答できないままでいい」）。型の読み取りの部品（cpuThink・cpuReach・cpuIdeas）のテストと、読み方の比べにだけ使う
import { loadChat, saveChat, newId, chatCtx, loadProfiles, saveProfilesOf, loadLes, addLes, teachCpu, learnReason, isComplexReason, discussTurn, forgetTaught, loadWords, addWords, explainTurn, ALL_ME } from "../src/cpu.js";
import { sceneNow, nickGate, sayInChat, prevSaid, madeFrom, hasIdea, feat } from "../src/cpuTalk.js";
import { lessonLabel, dissect, readLocal, weigh, CAUTION, topicOf } from "../src/cpuThink.js";
import { condsIn, policyLabel, parsePolicy } from "../src/cpuPolicy.js";
import { findCardsIn } from "../src/cpuAnswer.js";
import { altLine, altAnswer } from "../src/cpuLesson.js";
import { meaningOf, strangeWord, wordSay, useWords, shortSay, readReach, isHere, nearTurn, posOf } from "../src/cpuReach.js";
import { readIdea, scoreIdeas, MAYBE, ideaOf, ideaLinked, ideaLesson, ideasFor, whoIs, READS } from "../src/cpuIdeas.js";
import { turnText, thinkOf, loadReviews } from "../src/cpuReview.js";

const WAIT = "考えているよ…";
const NOAI = "";
const labelOf = (x) => (x.act ? policyLabel(x).replace(/^いつも：/, "") : lessonLabel(x));
// 知らない用語：1つだけ短く聞き、次の言葉を答えとして覚える（聞いた事は、チャットのその行の askw に残す）
let ASKW = ""; // いま聞いた言葉（talkCpu が、チャットの行に書く）
const askWord = (w) => ((ASKW = w), `「${w}」ってどういう意味？`);
const wordAsked = () => {
  const x = loadChat().filter((y) => y.kind === "teach").slice(-1)[0];
  return x && x.askw && Date.now() - (x.ans || x.at || 0) < 3600000 ? { w: x.askw, id: x.id, text: x.ft || x.user } : null;
};

// 覚えて、何を覚えたか・どの動きが変わるかを言う。前に読めなかった同じ話は片づける
function takeIdea(x, src, pos) {
  const had = hasIdea(x.id);
  loadLes(ALL_ME, null, true).filter((l) => l.unread && !(l.ideas || []).length && l.src && (l.src === src || (readIdea(l.src) || {}).id === x.id)).forEach((l) => forgetTaught(l.id));
  if (!had) addLes([ALL_ME], [{ ...ideaLesson(x), src, ...(pos ? { pos } : {}) }]); // どのデッキ・どのCPUでも使う
  if (x.st === "teach" && !had) teachCpu(x.text, { keys: [ALL_ME], noChat: true, noAi: true });
  if (x.st === "on") return `「${x.got}」だね。これは今もしているよ。\n${x.act}。\n足りないと思うターンがあれば、そのターンを教えてね。`;
  if (x.st === "none") return `「${x.got}」と受け取ったよ。でも、まだ動きにはできない。${x.act}。言ってくれたことは残しておくね。`;
  return `${had ? "それはもう覚えているよ" : "覚えたよ"}：${x.got}。\n変わる動き：${x.act}。どのデッキでも使うね。`;
}
// 受け取れなかった時に、大きく聞き直す：①相手の話か自分の話か → ②近い考え方はどれか → それでもだめなら、聞くのをやめて言葉だけ残す。聞いた事はチャットのその行の askb に残す
let ASKB = null;
const cut30 = (s) => `「${String(s).slice(0, 30)}${String(s).length > 30 ? "…" : ""}」`;
const teachRows = (at) => loadChat().filter((x) => x.kind === "teach" && !x.wait && x.reply && (x.at || 0) < (at || Infinity) && Date.now() - (x.at || 0) < 3600000);
function askBroad(src, who, head = "") {
  const near = (scoreIdeas(src)[0] || { s: 0 }).s >= MAYBE; // 近い考え方の見当がついている時は、先に候補を出す
  if (!who && !near) return (ASKB = { s: 1, src }), `${head}${cut30(src)}は、相手の話（相手の手札・次の動き・場）？ それとも自分の話（自分の手札・マナ・攻め方）？`;
  const l = ideasFor(near ? "" : who, src).filter((x) => x.st !== "none").slice(0, 4);
  ASKB = { s: 2, src, opts: l.map((x) => x.id) };
  return `${head}${near || !who ? "" : who === "opp" ? "相手の話だね。" : "自分の話だね。"}${cut30(src)}に近いのはどれ？ 番号でいいよ。\n${l.map((x, i) => `${i + 1}. ${x.name}`).join("\n")}\n${l.length + 1}. どれでもない`;
}
const giveUp = (src) => `わかった、聞き直すのはここまでにするね。${cut30(src)}は、まだ動きにはつなげられていない。言葉はそのまま残してあるよ。`;
// 大きく聞き直した事への答え → 返事の文か ""（答えではない）
function answerBroad(t, q, pos) {
  const s = String(t).normalize("NFKC").trim(), no = /^(?:ない|なし|どれも?(?:ない|ちがう|違う))/.test(s) || !!(shortSay(t) && shortSay(t).k !== "turn");
  if (q.s === 1) {
    if (no) return giveUp(q.src);
    const w = s.length <= 16 && !readIdea(t) ? whoIs(t) : "";
    return w ? askBroad(q.src, w) : "";
  }
  const m = /^(\d)(?:番(?:目)?)?(?:だよ|です|かな|の話|ね)*[。.]?$/.exec(s);
  if (no || (m && +m[1] === q.opts.length + 1)) return giveUp(q.src);
  const x = m ? ideaOf(q.opts[+m[1] - 1]) : s.length <= 24 ? q.opts.map(ideaOf).find((y) => y && (y.name.includes(s.replace(/(?:の話|のこと|かな|だよ|です)+$/, "")) || (readIdea(t) || {}).id === y.id)) : null;
  return x ? takeIdea(x, q.src, pos) : "";
}
export async function talkLocal(text, o = {}) {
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
  ASKB = null;
  try {
    if (redo) redo.old.forEach((x) => forgetTaught(x.id)); // 場面のちがう受け取り方は、読み直した物に置きかえる
    reply = localTalk(t, keys, sc, { ...o, at: now, noWord: !!learned });
    if (learned && reply) reply = `「${learned.w}」は「${learned.to}」の意味だね。覚えたよ。\n${reply}`;
    else if (redo && reply) reply = `${redo.v}ターン目の話だね。${redo.old.some((x) => !x.unread) ? "前の受け取り方はやめて、読み直したよ。" : ""}\n${reply}`;
  } catch {
    reply = "";
  }
  if (!reply) reply = teachCpu(t, { ...o, keys, noChat: true }) || "ごめん、うまく考えられなかった。メモはしておくね。";
  reply = g.note(reply);
  saveChat(loadChat().map((x) => (x.id === id ? { ...x, reply, wait: 0, ans: Date.now(), ...(ASKW ? { askw: ASKW } : {}), ...(ASKB ? { askb: ASKB } : {}) } : x)));
  return reply;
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
  const rows = teachRows(o.at);
  const lastRow = rows[rows.length - 1];
  // 大きく聞き直した事への答え
  if (lastRow && lastRow.askb) {
    const r = answerBroad(t, lastRow.askb, pos);
    if (r) return r;
  }
  // 「どっちでもない」：前の質問への返事。教えとして覚えず、大きく聞き直す
  const ns = shortSay(t) || {};
  const src0 = (prev.find((x) => !shortSay(x.text)) || {}).text;
  if (ns.k === "neither" || (ns.k === "no" && lastRow && /どう動けばよかった？|受け取り方があって迷って/.test(lastRow.reply))) return src0 ? (rows.slice(-4).some((x) => x.askb) ? giveUp(src0) : askBroad(src0, whoIs(src0), "どっちでもないんだね。".slice(0, ns.k === "neither" ? 99 : 0))) : "ごめん、どの話のことか分からなくなった。もう一度、教えたいことを言ってくれる？";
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
  // 考え方の教え（何を見て、どう考えるか）：はっきりした場面とカードの決まりが読めた時は、そちらを使う
  const idea = readIdea(t);
  if (idea) {
    const main = D.when ? t.slice(t.indexOf(D.when) + D.when.length) : t;
    const think = /(?:考え|計算し|確認し|比べ|想定し|想像し|判断し|読ん|見極め|意識し)[てで]から/.test(t); // 「〜を考えてから攻める」は、盤面がそろうまで待つ話ではない
    const firm = les.length > 0 && !les[0].gist && !think && ((les[0].cond || []).length > 0 || (les[0].lean[0].f && !(idea.lean || []).length) || (les[0].blind && !READS.test(main) && !["allin", "race"].includes(idea.id)));
    const rule = !les.length && old.some((x) => (x.cond || []).length);
    if (!firm && !rule) {
      if (/[?？]\s*$/.test(t)) return idea.st === "on" ? `うん、しているよ。${idea.act}。` : idea.st === "none" ? `まだできていない。${idea.act}。` : hasIdea(idea.id) ? `うん、覚えているよ。${idea.act}。` : `まだしていないよ。「${idea.name}」ようにしてほしければ、そう言ってくれたら覚えるね。`;
      return takeIdea(idea, t0, pos);
    }
    if (firm && ideaLinked(idea.id) && !(les[0].lean[0].f || {}).names) les[0].ideas = [idea.id]; // 場面つきの決まりとして読めた時も、考え方の教えだったことは残す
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
    const cardsIn = findCardsIn(t, o.cards || []).length > 0;
    const foe = /相手|向こう|対面/.test(t), said = rows.slice(-6).map((x) => x.reply).join("\n");
    const g2 = guess && guess.gopts.length > 1 ? guess.gopts.slice(0, 2).map((x) => x.label.replace(/いつも：/g, "")) : null;
    const eg = S ? "どの動きを変えればよかった？" : "どのターンのどんな動きを見て思った？";
    const left = NOAI === "fail" ? "いまは Gemini から答えが来なかったので、端末の中だけで読んだよ。言ってくれたことは残してあって、Gemini が使える時にもう一度考える。" : "まだ動きには結びつけられていないけど、言ってくれたことは残してあって、次に話す時にもう一度考えるよ。";
    // 相手の話に、自分の手札やマナの選択肢を出さない。前と同じ事を2回聞かない
    const near = (scoreIdeas(t0)[0] || { s: 0 }).s;
    if ((near >= MAYBE && !cardsIn && (!g2 || foe || near >= 1.3)) || (g2 && foe && !g2.some((x) => x.includes("相手"))) || (g2 && g2.every((x) => said.includes(x))) || (!g2 && said.includes(eg))) return `${rows.slice(-4).some((x) => x.askb) ? giveUp(t0) : askBroad(t0, whoIs(t0))}${NOAI === "fail" ? "\n（いまは Gemini から答えが来なかったので、端末の中だけで読んだよ）" : ""}`;
    if (g2) lines.push(`いくつか受け取り方があって迷っているよ。「${guess.gopts[0].label.replace(/いつも：/g, "")}」みたいなこと？ それとも「${guess.gopts[1].label.replace(/いつも：/g, "")}」？`);
    else {
      const about = D.goal ? `「${D.goal}」` : `「${t.slice(0, 24)}${t.length > 24 ? "…" : ""}」`;
      lines.push(S ? `${about}を、この${S.t}ターン目（手札${S.hand}枚・相手のシールド${S.osh}枚）で言うと、どの動きを変えればよかった？` : `${about}は、どのターンのどんな動きを見て思った？ 1つ例をくれたら、似た場面にも広げて考えるね。`);
    }
    lines.push(left);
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

export async function turnLocal(G, T, th, text, o = {}) {
  const t = String(text || "").trim();
  if (/^(?:なぜ|なんで|どうして|理由は?|どう考えた|何を狙った)(?:の|した|こうした|そうした)?[?？]?$/.test(t)) return discussTurn(G, T, th, t, o);
  return talkLocal(t, { ...o, scene: { G, T, th, about: true } });
}
