// CPUと構築する：組み方の会話（2026-12-26〜）。対戦の教え（cpuTalk.js）と同じ決まり：考えるのは Gemini だけ。
// ・12-28 から：答えられない時は返事を作らず、何も覚えない。送った言葉は返事待ち（dmlog_build_wait）に残し、答えられる時に、送った順にまとめて1回で聞く
// ・カードの略称は、対戦のチャットと同じ呼び名の表（cardNick.js）で正式名に直す
// ・教えは buildTeach.js に残す（対戦の教えとは別）。CPUの思いつきは、本人が「覚えて」を押した時だけ残す
import { askThink, nickGate, holdDue, HOLD_WHY } from "../cpuTalk.js";
import { jsonOf } from "../cpuThink.js";
import { loadWords } from "../cpu.js"; // 本人が教えた言葉の意味
import { looksUndo, looksAsk, loadTeach, addTeach, dropTeach, readTeach, teachPrompt, parseTeach, teachLabel, scopeLabel, fLabel, HARD, nameScope } from "./buildTeach.js";
import { sceneOf, seenIn, deckLine, statText } from "./buildTeachUse.js";
import { resolveName } from "./buildGen.js";
import { short, textOf } from "./buildCards.js";

export const hintsOf = (o) => ({ decks: o.deckNames || [], races: o.ctx.races || [], name: (s) => resolveName(o.ctx, s) });
export const csDecks = (o) => o.ctx.decks.filter((d) => d.src === "tier");
export const sceneFor = (d, o) => sceneOf({ cards: d.cards, names: [], deckNames: [d.name], kind: "", reg: o.reg, env: o.env, lookup: o.ctx.find, infoOf: o.ctx.infoOf });
// 質問への答え（端末の中でわかる分）。「何を覚えてる？」はそのまま答え、ほかは下書きとして Gemini に渡す
const LIST = /(?:何|なに)を?(?:覚え|教わ|知って)|覚えてる(?:こと|事)/;
export function localAnswer(t, o) {
  const U = { infoOf: o.ctx.infoOf };
  const items = loadTeach().items.filter((x) => !x.off);
  if (LIST.test(t)) return items.length ? `組み方は${items.length}個教わっている。\n${items.slice(-5).map((x) => `・${teachLabel(x)}`).join("\n")}\n全部は「覚えたこと」で見られるよ。` : "組み方は、まだ何も教わっていない。気をつけている事を、ふだんの言葉で話してくれたら覚えるよ。";
  const d = o.deck;
  const nm = (t.match(/《([^》]+)》/) || [])[1];
  if (d && nm && /なぜ|なんで|どうして|理由/.test(t)) {
    const c = d.cards.find((x) => x.n === nm || x.n.includes(nm));
    if (c) return `「${d.label}」の${short(c.n)}は${c.q}枚。${((d.why || {})[c.n] || ["入賞リストに入っているカードだから"]).join("。")}。`;
    return `${short(nm)}は「${d.label}」には入っていない。`;
  }
  const l = readTeach(t.replace(/[?？]/g, "").replace(/何枚(?:くらい|が|に)?/, "8枚"), hintsOf(o))[0];
  const e = /何枚/.test(t) && l.eff.find((x) => x.a === "n");
  if (e) {
    const s = seenIn(e.f, csDecks(o), U);
    if (s) return `今週の入賞リスト${s.n}個だと、${fLabel(e.f)}は平均${s.avg}枚（${s.min}〜${s.max}枚）。${csDecks(o).slice(0, 4).map((x) => `${x.name}${seenIn(e.f, [x], U).avg}枚`).join("、")}だよ。`;
  }
  return "";
}

// ---- 返事待ち ----
export const WAIT_KEY = "dmlog_build_wait";
const MANY = 5;
export function loadWait() {
  try {
    const a = JSON.parse(localStorage.getItem(WAIT_KEY) || "[]");
    return Array.isArray(a) ? a.filter((x) => x && x.id && x.t && x.hold) : [];
  } catch {
    return [];
  }
}
const saveWait = (a) => {
  try {
    localStorage.setItem(WAIT_KEY, JSON.stringify(a.slice(-30)));
  } catch {
    // 残せなくても、画面には出ている
  }
};
export const dropWait = (id) => saveWait(loadWait().filter((x) => x.id !== id));

let line = Promise.resolve(); // 1つずつ順番に
const inLine = (f) => (line = line.then(f, f));

// job：{ id, at, said（書いたまま）, t（読む文）, ask, edit, deck, chat, hold }。まとめて1回で聞く → { why, got:{ id: 返事 } }
async function askJobs(jobs, o) {
  const H = hintsOf(o);
  const U = { infoOf: o.ctx.infoOf };
  const old = loadTeach().items;
  const deckOf = (d) => (d ? `${deckLine(d.label, d.cards, U)}\n${d.cards.map((c) => `${short(c.n)}×${c.q}`).join(" ")}` : "");
  const names = [...new Set(jobs.flatMap((j) => [...j.t.matchAll(/《([^》]+)》/g)].map((m) => resolveName(o.ctx, m[1])).filter(Boolean)))];
  const last = jobs[jobs.length - 1];
  const S = {
    stats: statText(csDecks(o), U),
    chat: last.chat || [],
    words: loadWords(),
    rules: old.filter((x) => !x.off && !jobs.some((j) => j.edit === x.id)).map((x) => ({ id: x.id, label: `${scopeLabel(x)}：${teachLabel(x)}` })),
    cards: names.slice(0, jobs.length > 1 ? 12 : 6).map((n) => {
      const c = o.ctx.find(n);
      return `${short(n)} コスト${c && c.k}・${((c && c.c) || []).join("/")}：${textOf(c).replace(/\s+/g, " ").slice(0, 240)}`;
    }),
    items: jobs.map((j) => ({ text: j.t, deck: deckOf(j.deck), draft: looksAsk(j.t) ? localAnswer(j.t, { ...o, deck: j.deck }) : "" })),
  };
  const read = (raw) => {
    if (jobs.length === 1) return [parseTeach(raw, H)];
    const j = jsonOf(raw);
    const l = (j && Array.isArray(j.items) && j.items) || [];
    return jobs.map((_, i) => parseTeach(l.find((x) => x && +x.no === i + 1) || null, H));
  };
  const out = {};
  const raw = await askThink(teachPrompt(jobs.map((j) => j.t).join("\n"), S), { ...(o.ai || {}), accept: (x) => read(x).some(Boolean) }, 3000 + 2500 * jobs.length, out);
  const l = raw ? read(raw) : [];
  if (!l.some(Boolean)) return { why: raw ? "shape" : out.why || "empty", got: {} };
  return { why: "", got: Object.fromEntries(jobs.map((j, i) => [j.id, l[i] && settle(j, l[i])])) };
}
// 答えを受け取る（覚える・やめる）
function settle(j, r) {
  const ls = r.kind === "question" ? r.lessons.filter((x) => x.idea) : r.lessons; // 質問は覚えない
  const mine = ls.filter((x) => !x.idea).map((x) => nameScope({ ...x, hard: x.hard && HARD.test(j.t) }, j.t));
  if (mine.length && j.ask && j.ask.id && j.t !== j.said) dropTeach(j.ask.id); // 聞き返した文は、答えといっしょに覚え直す
  const now = Date.now();
  const ids = new Set(loadTeach().items.filter((x) => x.id !== j.edit).map((x) => x.id));
  const kept = mine.length ? addTeach(mine.map((l, i) => ({ ...l, by: "ai", src: j.t, at: now + i, ...(j.edit && i === 0 ? { id: j.edit } : {}) }))) : [];
  r.replace.filter((id) => ids.has(id)).forEach((id) => dropTeach(id));
  const again = r.ask && (j.chat || []).some((x) => x.who !== "user" && String(x.t).includes(r.ask.slice(0, 16))); // 前と同じ質問をしない
  return { reply: [r.reply, r.ask && !again && !r.reply.includes(r.ask) ? r.ask : ""].filter(Boolean).join("\n"), lessons: kept, ideas: ls.filter((x) => x.idea && x.eff.length), ask: r.ask && !again ? { text: j.t, id: (kept[0] || {}).id } : null, ai: true };
}
// 返事待ち（と、いま送った job）を、送った順に進める。→ いま送った分の返事か { hold }
async function drain(o, job = null, force = false) {
  let mine = null;
  for (let i = 0; i < 10; i++) {
    const l = [...loadWait().filter((x) => force || (x.hold.bad || 0) < 3), ...(job && !mine ? [job] : [])];
    if (!l.length) break;
    // 前に答えの形がくずれた物は、まとめずに1つだけで聞き直す
    const fresh = l.filter((x) => !(x.hold && x.hold.bad));
    const batch = fresh.length ? fresh.slice(0, MANY) : [l[0]];
    const { why, got } = await askJobs(batch, o);
    const miss = batch.filter((x) => !got[x.id]);
    const hold = (x) => ({ ...x, hold: { at: Date.now(), why: why || "shape", n: ((x.hold || {}).n || 0) + 1, bad: ((x.hold || {}).bad || 0) + (HOLD_WHY[why] ? 0 : 1) } });
    const ids = new Set(batch.map((x) => x.id));
    const rest = loadWait().filter((x) => !ids.has(x.id));
    saveWait([...rest, ...miss.map(hold), ...(why && job && !mine && !ids.has(job.id) ? [hold(job)] : [])].sort((a, b) => a.at - b.at));
    batch.forEach((x) => {
      if (!got[x.id]) return;
      if (job && x.id === job.id) mine = got[x.id];
      else if (o.onDone) o.onDone(x, got[x.id]);
    });
    if (why || (miss.length && !fresh.length)) break;
    if (job && ids.has(job.id) && !mine) break;
  }
  return mine || { reply: "", lessons: [], hold: (loadWait().find((x) => job && x.id === job.id) || {}).hold || null };
}
// 返事待ちを進める。o：talkBuild と同じ＋ onDone(job, 返事)（画面に入れる）。now：「いま試す」
export const pumpBuild = (o, now = false) => inLine(async () => ((now || (await holdDue(loadWait(), o))) && loadWait().length ? drain(o, null, now) : null));

// o：{ ctx, env, db, reg, deckNames, deck（いま見ている案 { label, cards, why }）, chat:[{who,t}], ask（前の聞き返し { text, id }）, edit（直す教えの id）, onDone（前の返事待ちに返事が来た時）, ai（テスト用 { readKey, call }） }
// → { reply, lessons:[覚えた教え], ideas:[CPUの思いつき], ask（次に続きを待つ文） }。Gemini が答えられなければ { reply: "", hold, id }（返事待ち）
export async function talkBuild(raw, o) {
  // デッキ名（「レッドゾーンなら」）は、同じ名前のカードと取りちがえないように、いったん隠す
  const hid = [];
  const masked = (o.deckNames || []).filter((n) => n && n.length >= 3).sort((a, b) => b.length - a.length).reduce((s, n) => s.split(n).join(s.includes(n) && !s.includes(`《${n}`) ? String.fromCharCode(0xe000 + hid.push(n) - 1) : n), String(raw || ""));
  const back = (s) => String(s || "").replace(/[\ue000-\ue0ff]/g, (c) => hid[c.charCodeAt(0) - 0xe000] || "");
  const g0 = nickGate(masked, { db: o.db, place: "build", cards: [...new Set([...(o.deck ? o.deck.cards : []), ...csDecks(o).flatMap((d) => d.cards)].map((c) => c.n))] });
  if (g0.say) return { reply: back(g0.say), lessons: [], nick: true };
  const g = { ...g0, text: back(g0.text), note: (r) => back(g0.note(r)) };
  const t = g.text;
  const old = loadTeach().items.filter((x) => x.id !== o.edit);
  if (looksUndo(t) && t.length <= 24 && old.length) {
    const last = [...old].sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    dropTeach(last.id);
    return { reply: `「${teachLabel(last)}」を忘れたよ。`, lessons: [], undo: last };
  }
  if (LIST.test(t)) return { reply: g.note(localAnswer(t, o)), lessons: [] }; // 覚えた事の一覧は、記録をそのまま見せる
  const now = Date.now();
  const id = `w${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const d = o.deck;
  const job = { id, at: now, said: t, t: o.ask && t.length <= 40 ? `${o.ask.text.replace(/[。]$/, "")}。${t}` : t, ask: o.ask || null, edit: o.edit || "", deck: d ? { label: d.label, cards: d.cards.map((c) => ({ n: c.n, q: c.q })), why: d.why || {} } : null, chat: (o.chat || []).slice(-8) };
  const r = await inLine(() => drain(o, job));
  return r.hold ? { ...r, id } : { ...r, reply: g.note(r.reply) };
}
export const rememberIdea = (l) => addTeach([{ ...l, idea: undefined, src: "CPUの提案", at: Date.now() }]);
