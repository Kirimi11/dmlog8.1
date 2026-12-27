// 前に教わったことの見直し（担当 cpurl。2026-12-24。ユーザー「反映する時過去に送った指示で理解できてないものがあれば重複を除き聞き直して理解できるようにして」）
// ・端末に残っている過去の教え・答え・メモ・振り返りのアドバイス・決まりを1回だけ集め、新しいAIが何件かずつまとめて読み直す（途中で止まっても続きから）
// ・自分でわかったものは聞かない（強さが変わるので「改善の提案」に出す）。同じ意味のものは1つに。残ったものだけ、1件ずつ聞く
// ・答えたもの・「もういらない」は二度と聞かない。元の教えは、答えが出る（提案を入れる）まで消さない
import { loadChat, loadProfiles, saveProfilesOf, loadLes, forgetTaught, loadWords, ALL_ME } from "./cpu.js";
import { policyLabel } from "./cpuPolicy.js";
import { fixWords } from "./cpuVague.js";
import { recheckPrompt, parseRecheck, lessonLabel } from "./cpuThink.js";
import { askThink, talkCpu, nickGate } from "./cpuTalk.js";
import { wordSay, shortSay, readReach, isHere } from "./cpuReach.js";
import { findCardsIn } from "./cpuAnswer.js";

export const RECHECK_KEY = "dmlog_cpu_recheck";
export const RECHECK_EV = "dmlog-cpu-recheck";
export const BATCH = 20; // 1回の Gemini で読み直す数
export function loadRecheck() {
  try {
    const j = JSON.parse(localStorage.getItem(RECHECK_KEY) || "null");
    return j && Array.isArray(j.items) ? j : null;
  } catch {
    return null;
  }
}
const save = (j) => {
  try {
    localStorage.setItem(RECHECK_KEY, JSON.stringify(j));
    window.dispatchEvent(new Event(RECHECK_EV));
  } catch {
    // 入らなければ、次に開いた時にもう一度
  }
  return j;
};
const nk = (t) => fixWords(String(t || "")).normalize("NFKC").toLowerCase().replace(/[\s、。，．,.!！?？「」『』・ー-]/g, "");
const TRIVIAL = /^(?:いいんじゃない|いいよ|うん|はい|いいえ|おk|ok|それでいい|よかった|さっきと(?:一緒|同じ)|同じ|特にない|なし|わからない)$/;

// 端末に残っている教えを集める（同じ文は1つに。その文からできた決まりを now に）
export function collectTaught() {
  const all = loadProfiles();
  const m = new Map();
  const add = (text, x) => {
    const t = String(text || "").replace(/（絶対）$/, "").trim();
    const k = nk(t);
    if (k.length < 5 || TRIVIAL.test(k)) return;
    // カードについての答えは、同じ文でもカードごとに別の話
    const id = k + "|" + (x.card && !t.includes(String(x.card).split("／")[0]) ? x.card : "");
    const o = m.get(id) || { text: t.slice(0, 300), q: "", card: "", at: x.at || 0, keys: [], now: [], rm: [], n: 0 };
    o.n++;
    if (x.q && !/^教えてくれたこと/.test(x.q)) o.q = o.q || x.q;
    if (x.card) o.card = o.card || x.card;
    if (x.key && !o.keys.includes(x.key)) o.keys.push(x.key);
    if (x.now && !o.now.includes(x.now)) o.now.push(x.now);
    if (x.rm && !o.rm.includes(x.rm)) o.rm.push(x.rm);
    m.set(id, o);
  };
  Object.entries(all).forEach(([key, p]) => {
    const n = (p && p.notes) || {};
    if (!String(key).startsWith("自分：") && !(n.policy || []).length && !(n.les || []).length) return; // 相手の記録のメモ（くせ）は教えではない
    (n.free || []).forEach((x) => x && x.a && add(x.a, { q: x.q, card: x.card, at: x.at, key }));
    (n.memo || []).forEach((x) => x && add(x.text, { at: x.at, key, rm: x.id }));
    (n.policy || []).forEach((x) => x && x.act && add(x.text, { at: x.at, key, now: policyLabel(x), rm: x.id }));
    (n.ex || []).forEach((x) => x && x.text && x.act && add(x.text, { at: x.at, key }));
    (n.les || []).forEach((x) => x && x.unread && add(x.src, { at: x.at, key, rm: x.id }));
  });
  loadChat().forEach((x) => {
    if (x.kind === "teach" || x.kind === "query" || x.kind === "order") {
      if (x.wait || (x.kind === "query" && !String(x.qk || "").startsWith("query:rv"))) return; // CPUへの質問は教えではない（振り返りの話し合いは入れる）
      if (x.kind === "order" && /質問/.test(x.user || "")) return;
      add(x.user, { at: x.at, key: ALL_ME });
    }
  });
  return [...m.values()].sort((a, b) => a.at - b.at).map((x, i) => ({ id: "k" + (i + 1), st: "todo", ...x, keys: x.keys.includes(ALL_ME) || !x.keys.length ? [ALL_ME] : x.keys }));
}
// 1回だけ始める（もう始めていれば、その続き）
export function startRecheck() {
  const j = loadRecheck();
  if (j) return j;
  const items = collectTaught();
  return save({ v: 1, at: Date.now(), total: items.reduce((a, x) => a + x.n, 0), items, done: !items.length });
}
export const recheckAsks = (j = loadRecheck()) => ((j && j.items) || []).filter((x) => x.st === "ask");
export const recheckLater = (j = loadRecheck()) => ((j && j.items) || []).filter((x) => x.st === "later");
export const recheckLeft = (j = loadRecheck()) => ((j && j.items) || []).filter((x) => x.st === "todo").length;

let running = false;
// 残りを読み直す。o：{ cards, card(n), propose, ai }。→ { read（読めた数）, left }。Gemini が使えなければ、そこで止まる（次に開いた時に続き）
export async function runRecheck(o = {}) {
  if (running) return { read: 0, left: recheckLeft() };
  running = true;
  let read = 0;
  try {
    for (;;) {
      const j = startRecheck();
      const todo = j.items.filter((x) => x.st === "todo" && (x.try || 0) < 2).slice(0, BATCH);
      if (!todo.length) break;
      const names = [...new Set(todo.flatMap((x) => [x.card, ...findCardsIn(x.text, o.cards || [])]).filter(Boolean))].slice(0, 30);
      const known = j.items.filter((x) => x.st === "fixed" || x.st === "ok").map((x) => ({ id: x.id, label: x.mean || x.text }));
      const raw = await askThink(recheckPrompt(todo, { cards: Object.fromEntries(names.map((n) => [n, o.card ? o.card(n) : null])), known }), o.ai, 12000);
      if (!raw) break;
      const r = parseRecheck(raw, { ids: todo.map((x) => x.id), knownIds: known.map((x) => x.id), known: [...new Set([...names, ...(o.cards || [])])] }) || {};
      const cur = loadRecheck() || j;
      const byId = Object.fromEntries(cur.items.map((x) => [x.id, x]));
      todo.forEach(({ id }) => {
        const x = byId[id];
        const a = r[id];
        if (!x || x.st !== "todo") return;
        if (!a) return void (x.try = (x.try || 0) + 1);
        read++;
        x.mean = a.mean;
        if (a.st === "ask") Object.assign(x, { st: "ask", ask: a.ask });
        else if (a.st === "same") Object.assign(x, { st: "same", same: a.same });
        else if (a.st === "fix") Object.assign(x, { st: "fixed", lesson: a.lesson });
        else x.st = a.st;
      });
      // 2回読んでも答えがなかったものは、こちらから聞く
      cur.items.forEach((x) => x.st === "todo" && (x.try || 0) >= 2 && Object.assign(x, { st: "ask", ask: "これは、どんな場面で、どう動いてほしいという話だった？" }));
      save(cur);
      // わかったもの：強さが変わるので「改善の提案」に出す（まとめた分の元の決まりも、入れた時に置きかえる）
      const same = (id) => cur.items.filter((y) => y.st === "same" && y.same === id);
      todo.map(({ id }) => byId[id]).filter((x) => x && x.st === "fixed" && !x.sent).forEach((x) => {
        const ys = [x, ...same(x.id)];
        if (o.propose) {
          o.propose({ key: "recheck:" + nk(x.text).slice(0, 60), kind: "think", title: lessonLabel(x.lesson), why: x.lesson.why || x.lesson.goal || x.mean, ev: `前に教えてくれた「${x.text.slice(0, 60)}」を読み直した${ys.length > 1 ? `（同じ意味の${ys.length}件をまとめた）` : ""}。前の受け取り方：${x.now.join("／") || "メモだけ"}`, data: { keys: x.keys, lessons: [{ ...x.lesson, src: x.text }], drop: [...new Set(ys.flatMap((y) => y.rm))] } });
          x.sent = 1;
        }
      });
      save(cur);
    }
    const j = loadRecheck();
    if (j && !j.items.some((x) => x.st === "todo")) save({ ...j, done: true });
  } catch {
    // 途中で止まっても、読めた分は残っている
  } finally {
    running = false;
  }
  return { read, left: recheckLeft() };
}
const patch = (id, p) => {
  const j = loadRecheck();
  const x = j && j.items.find((y) => y.id === id);
  if (!x) return null;
  Object.assign(x, p);
  save(j);
  return x;
};
export const recheckSetLater = (id) => patch(id, { st: "later" });
// もういらない：この教えを忘れる（まとめた分も）
export function recheckDrop(id) {
  const j = loadRecheck();
  const x = j && j.items.find((y) => y.id === id);
  if (!x) return;
  const ys = [x, ...j.items.filter((y) => y.same === id)];
  ys.flatMap((y) => y.rm || []).forEach((r) => forgetTaught(r));
  const ks = new Set(ys.map((y) => nk(y.text)));
  const all = loadProfiles();
  Object.values(all).forEach((p) => p && p.notes && p.notes.free && (p.notes.free = p.notes.free.filter((f) => !(f && ks.has(nk(f.a))))));
  saveProfilesOf(all);
  patch(id, { st: "drop" });
}
// 答える：前の言葉と合わせて、いつもの会話（cpuTalk.js）で考える。→ 返事
export async function recheckAnswer(id, text, o = {}) {
  const x = ((loadRecheck() || {}).items || []).find((y) => y.id === id);
  const t = String(text || "").trim();
  if (!x || !t) return "";
  patch(id, { st: "done", ans: t.slice(0, 300) });
  const had = new Set(loadLes(x.keys[0], null).map((l) => l.id));
  const reply = await talkCpu(`前に「${x.text.slice(0, 160)}」と教えたのは、${t}`, { ...o, keys: x.keys, scene: null, noAsk: true });
  // 答えから新しい教えができた時だけ、元のメモ・決まりを片づける
  if (loadLes(x.keys[0], null).some((l) => !had.has(l.id))) (x.rm || []).forEach((r) => forgetTaught(r));
  return reply;
}

// ---- 動きに届いていない教え・読みちがえた教え（2026-12-27。ユーザー「教えた言葉が動きに正しくつながるように」） ----
// 前の受け取り方は勝手に変えない：直した読み方を「改善の提案」に出し、入れた時だけ置きかえる。
// 対象：①まだ動きに結びついていない教え ②言葉の説明が「いつも」の決まりになった物 ③「このターンは〜」の話が「いつも」の決まりになった物
export const REACH_KEY = "dmlog_cpu_reach"; // Gemini に読み直してもらった回数 { 教えの id: 回数 }
const names = (t) => [...String(t || "").matchAll(/《([^《》]{2,60})》/g)].map((m) => m[1]);
// チャットの言葉に、どの場面の話だったか（振り返りの記録の文）をつける。古い順
function saidList() {
  let info = "";
  return loadChat().flatMap((x) => {
    if (x.kind === "info") return (info = /^info:review/.test(x.qk || "") ? String(x.q || "") : info), [];
    if (x.kind !== "teach" || !x.user) return [];
    const r = { text: x.ft || x.user, raw: x.user, at: x.at || 0, ans: x.ans || x.at || 0, info, turn: (x.pos && x.pos.t) || +(/(\d+)ターン目/.exec(info) || [])[1] || 0 };
    info = "";
    return [r];
  });
}
// o：{ cards, db } → { fixes:[{ ids, keys, lessons, words, title, why, was, src }], left:[Gemini に回す教え] }
export function findReach(o = {}) {
  const all = loadProfiles();
  const said = saidList();
  const les = [...new Map(Object.entries(all).flatMap(([key, p]) => ((p && p.notes && p.notes.les) || []).filter((l) => l && l.id && l.src && !l.from).map((l) => [l.id, { ...l, key }]))).values()].sort((a, b) => (a.at || 0) - (b.at || 0));
  const near = (l) => said.filter((s) => s.text === l.src || s.raw === l.src).sort((a, b) => Math.abs(a.ans - (l.at || 0)) - Math.abs(b.ans - (l.at || 0)))[0] || null;
  const full = (t, info) => { try { return nickGate(t, { cards: o.cards || [], db: o.db, noAsk: true, extra: names(info) }).text || t; } catch { return t; } };
  const found = les.map((l) => ({ l, w: wordSay(l.src) })).filter((x) => x.w);
  const words = [...loadWords(), ...found.map((x) => x.w)];
  const fixes = [];
  const left = [];
  const keysOf = (l) => [l.key === ALL_ME || !l.key ? ALL_ME : l.key];
  les.forEach((l) => {
    const lean = (l.lean || []).length > 0;
    const w = found.find((x) => x.l.id === l.id);
    const was = lean ? lessonLabel({ ...l, say: "" }) : "動きに結びついていない";
    if (w) return void fixes.push({ ids: [l.id], keys: keysOf(l), lessons: [], words: [w.w], title: `「${w.w.w}」は「${w.w.to}」の意味の言葉として覚える${lean ? `（「${was}」の決まりはやめる）` : ""}`, why: "言葉の説明で、どう動くかの教えではないから", was, src: l.src });
    if (!l.unread && !(lean && !(l.cond || []).length && !(l.not || []).length && !l.say && isHere(l.src))) return;
    const s = near(l);
    const turn = (l.pos && l.pos.t) || (s && s.turn) || 0;
    const info = (s && s.info) || "";
    const before = s ? said.filter((x) => x.at < s.at && s.at - x.at < 3600000).reverse().slice(0, 6) : [];
    const sh = shortSay(l.src);
    if (sh && sh.k === "turn" && before[0]) {
      // 場面の言い直し：同じ事をその場面で言い直してくれていれば、前の場面の受け取り方だけやめる
      const p = before[0];
      const again = said.some((x) => x.at > s.at && x.text === p.text && x.turn === sh.v);
      const old = les.filter((x) => x.src === p.text && (x.at || 0) <= p.ans + 5000 && (x.at || 0) >= p.at - 1000 && (x.lean || []).length);
      const r = again ? { lessons: [] } : readReach(full(p.text, p.info), { cards: [...(o.cards || []), ...names(p.info)], turn: sh.v, words, prev: [] });
      if (r && (old.length || r.lessons.length)) return void fixes.push({ ids: [l.id, ...old.map((x) => x.id)], keys: keysOf(l), lessons: r.lessons, words: [], title: r.lessons.length ? r.lessons.map(lessonLabel).join("／") : `「${old.map(lessonLabel).join("／")}」をやめて、${sh.v}ターン目に言い直してくれた教えだけを使う`, why: `「${p.text.slice(0, 40)}」は${p.turn || "ほかの"}ターン目ではなく${sh.v}ターン目の話、と言い直してくれたから`, was: `${p.turn || "?"}ターン目の話として受け取っていた`, src: l.src });
    } else if (turn) {
      const cards = [...new Set([...(o.cards || []), ...names(info)])];
      const r = readReach(full(l.src, info), { cards, turn, words, prev: before.map((x) => ({ text: full(x.text, x.info), turn: x.turn })) });
      if (r && r.lessons.length) return void fixes.push({ ids: [l.id], keys: keysOf(l), lessons: r.lessons.map((x) => ({ ...x, src: l.src, ...(l.pos ? { pos: l.pos } : {}) })), words: words.filter((x) => l.src.includes(x.w.slice(0, -1) || x.w) && found.some((y) => y.w === x)), title: r.lessons.map(lessonLabel).join("／"), why: r.lessons[0].why || "その場面の話として読み直したから", was, src: l.src });
    }
    if (l.unread) left.push({ ...l, ctx: [info, ...before.slice(0, 2).map((x) => `その前の言葉「${x.text.slice(0, 80)}」`)].filter(Boolean).join("／"), text: full(l.src, info) });
  });
  // 同じ動きに行き着いた物は1つにまとめる（理由はくわしいほう）
  const out = [];
  fixes.forEach((f) => {
    const k = f.lessons.length ? JSON.stringify(f.lessons.map((x) => [x.lean, x.cond])) : "";
    const y = k && out.find((x) => x.k === k);
    if (!y) return void out.push({ ...f, k });
    y.ids.push(...f.ids);
    y.src += `」「${f.src}`;
    y.words = [...y.words, ...f.words.filter((x) => !y.words.includes(x))];
    if (f.lessons[0].why) (y.lessons = f.lessons), (y.why = f.why);
  });
  return { fixes: out, left };
}
// 見つけた物を「改善の提案」に出す。控えの読み方で読めない物だけ、Gemini に1回でまとめて読んでもらう（1件2回まで）。→ 出した数
let reaching = false;
export async function runReach(o = {}) {
  if (reaching || !o.propose) return 0;
  reaching = true;
  let n = 0;
  const put = (f) => o.propose({ key: "reach:" + f.ids.slice().sort().join(), kind: "think", title: f.title, why: f.why, ev: `前に教えてくれた「${f.src.slice(0, 120)}」を読み直した。前の受け取り方：${f.was}`, data: { keys: f.keys, lessons: f.lessons, words: f.words, drop: f.ids } }) && n++;
  try {
    const { fixes, left } = findReach(o);
    fixes.forEach(put);
    let tries = {};
    try { tries = JSON.parse(localStorage.getItem(REACH_KEY) || "{}") || {}; } catch { /* はじめから */ }
    const todo = left.filter((l) => (tries[l.id] || 0) < 2).slice(0, BATCH);
    if (todo.length) {
      const ns = [...new Set(todo.flatMap((l) => [...findCardsIn(l.text, o.cards || []), ...names(l.ctx)]))].slice(0, 30);
      const raw = await askThink(recheckPrompt(todo.map((l) => ({ id: l.id, text: l.text, ctx: l.ctx, now: [] })), { cards: Object.fromEntries(ns.map((x) => [x, o.card ? o.card(x) : null])) }), o.ai, 8000);
      if (raw) {
        const r = parseRecheck(raw, { ids: todo.map((l) => l.id), known: [...new Set([...ns, ...(o.cards || [])])] }) || {};
        todo.forEach((l) => {
          tries[l.id] = (tries[l.id] || 0) + 1;
          const a = r[l.id];
          if (a && a.st === "fix") put({ ids: [l.id], keys: [l.key || ALL_ME], lessons: [{ ...a.lesson, src: l.src, ...(l.pos ? { pos: l.pos } : {}) }], words: [], title: lessonLabel(a.lesson), why: a.lesson.why || a.lesson.goal || a.mean || "読み直したから", was: "動きに結びついていない", src: l.src });
        });
        localStorage.setItem(REACH_KEY, JSON.stringify(tries));
      }
    }
  } catch {
    // 読めなければ、次に開いた時にもう一度
  } finally {
    reaching = false;
  }
  return n;
}
