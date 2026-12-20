// サンプルリストのデッキの回し方を、公開されている解説記事から1回だけ学ぶ（担当 cpurl）。
// ・Gemini の「Google 検索で調べる」（grounding）で、そのデッキタイプの回し方の記事を探して読ませ、決まった形（JSON）に要約させる。
//   記事を読むのは Google（Gemini）で、このアプリは記事を取りに行かない。記事の文はそのまま保存・表示しない（要約と、出どころの題名・リンクだけ）。
// ・要約は「CPUへの動き方」（cpuDeck.js の teach。デッキ一覧で見られる・消せる）の1つとして入れる：役わり・使う予定のターン・デッキのタイプ・
//   ループやコンボの手順（コンボのルート）。マリガンで残すカード・除去の優先・勝ち方は文で残す。
// ・費用：デッキ1つにつき1回（dmlog_cpu_guide にデッキの印で覚える。見つからなかった・失敗したときも、同じ週は聞き直さない）。
//   端末の Gemini キーがあるとき・実験機能の端末だけ。無料枠の残りが GUIDE_KEEP 回以下なら聞かない。
// ・Google の決まりにより、検索で調べた答えを見せるときは「Google 検索の候補」（searchEntryPoint）も見せる（CpuDeckTeach.jsx）。
import { readGeminiKey, readGeminiUsage, bumpGeminiUsage, GEMINI_MODELS, GEMINI_DAILY_LIMIT } from "./gemini.js";
import { deckKeyOf, editDeckTeach, DROLE, DTYPES } from "./cpuDeck.js";

export const GUIDE_KEY = "dmlog_cpu_guide";
export const GUIDE_EV = "dmlog-cpu-guide";
export const GUIDE_KEEP = 6; // 無料枠をこれだけ残す（デッキの読み取り・CPUの相談のため）
const WEEK = 7 * 24 * 3600 * 1000;
const ROLES = new Set(Object.keys(DROLE).filter(Boolean));

export function loadGuides() {
  try {
    const v = JSON.parse(localStorage.getItem(GUIDE_KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function saveGuides(all) {
  try {
    const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0));
    const keep = Object.fromEntries(keys.slice(0, 60).map((k) => [k, all[k]]));
    localStorage.setItem(GUIDE_KEY, JSON.stringify(keep));
    window.dispatchEvent(new Event(GUIDE_EV));
  } catch {
    // ignore
  }
}
export const guideOf = (names) => loadGuides()[deckKeyOf(names)] || null;

const uniq = (a) => [...new Set((a || []).filter(Boolean))];
// 聞く文。arch：デッキタイプの名前（サンプルの archetype）、names：デッキのカード名（1種類1つ）
export function guidePrompt(arch, names) {
  return [
    `デュエル・マスターズの「${arch || "このデッキ"}」デッキの回し方を、ウェブで公開されている解説記事（デッキ紹介・回し方・プレイングの記事）をGoogle検索で探して読み、要点を次のJSONだけで答えてください。`,
    "記事の文をそのまま写さず、自分の言葉で短く要約してください。カード名は下のリストの名前をそのまま使い、リストにないカード名は書かないでください。",
    "デッキのカード：" + names.map((n) => `《${n}》`).join(""),
    "形：",
    '{"type":"速攻|ビートダウン|コントロール|コンボ|ランプ","mulligan":["初手に残したいカード"],"turns":[{"turn":2,"cards":["そのターンに使うカード"],"note":"短い説明"}],"roles":{"カード名":"early|boost|draw|removal|def|fin|combo|key|mana"},"removal":["優先してどかす相手のカードの特徴"],"win":"勝ち方の要約（1〜2文）","loop":["ループやコンボの手順を、使うカード名の順に（なければ空）"]}',
    '解説記事が見つからなかったときは {"none":true} とだけ答えてください。',
  ].join("\n");
}
const pickJson = (text) => {
  const s = String(text || "");
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(s.slice(a, b + 1));
  } catch {
    return null;
  }
};
// 答えを読む（デッキにないカード名・知らない役わりは捨てる）
export function parseGuide(text, names) {
  const j = pickJson(text);
  if (!j || typeof j !== "object") return null;
  if (j.none) return { none: true };
  const N = new Set(names);
  const fix = (n) => {
    const s = String(n || "").replace(/[《》]/g, "").trim();
    if (N.has(s)) return s;
    return names.find((x) => x.split("／")[0] === s || s.split("／")[0] === x.split("／")[0]) || "";
  };
  const roles = {};
  Object.entries(j.roles || {}).forEach(([n, r]) => {
    const c = fix(n);
    if (c && ROLES.has(String(r))) roles[c] = String(r);
  });
  const want = {};
  (Array.isArray(j.turns) ? j.turns : []).forEach((t) => {
    const tn = Math.round(+(t && t.turn));
    if (!(tn >= 1 && tn <= 10)) return;
    (Array.isArray(t.cards) ? t.cards : []).forEach((n) => {
      const c = fix(n);
      if (c && !(c in want)) want[c] = tn;
    });
  });
  const loop = uniq((Array.isArray(j.loop) ? j.loop : []).flatMap((s) => {
    const ms = [...String(s || "").matchAll(/《([^》]+)》/g)].map((m) => fix(m[1]));
    return ms.length ? ms : [fix(s)];
  }));
  const short = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
  return {
    type: DTYPES.includes(j.type) ? j.type : "",
    mulligan: uniq((j.mulligan || []).map(fix)).slice(0, 6),
    turns: (Array.isArray(j.turns) ? j.turns : []).slice(0, 8).map((t) => ({ turn: Math.round(+t.turn) || 0, cards: uniq((t.cards || []).map(fix)).slice(0, 4), note: short(t.note, 60) })).filter((t) => t.turn >= 1 && t.turn <= 10),
    roles,
    want,
    removal: (Array.isArray(j.removal) ? j.removal : []).slice(0, 4).map((s) => short(s, 40)).filter(Boolean),
    win: short(j.win, 120),
    loop: loop.length >= 2 ? loop.slice(0, 8) : [],
  };
}
// 要約 → 「CPUへの動き方」の1つ
export function guideTeach(g, arch = "", now = Date.now()) {
  const nm = (n) => `《${String(n).split("／")[0]}》`;
  const lines = [];
  if (g.turns.length) lines.push("動き：" + g.turns.map((t) => `${t.turn}ターン目${t.cards.length ? " " + t.cards.map(nm).join("") : ""}${t.note ? "（" + t.note + "）" : ""}`).join("、"));
  if (g.mulligan.length) lines.push("初手に残す：" + g.mulligan.map(nm).join(""));
  if (g.removal.length) lines.push("先にどかす相手：" + g.removal.join("・"));
  if (g.win) lines.push("勝ち方：" + g.win);
  if (g.loop.length) lines.push("ループ・コンボ：" + g.loop.map(nm).join("→"));
  const combos = g.loop.length >= 2 ? [{ id: "guide:" + g.loop.join(">"), goal: g.loop[g.loop.length - 1], src: "taught", routes: [{ key: "guide:" + g.loop.join(">"), steps: g.loop.map((n) => "card:" + n), src: "taught", c: 0, win: 0, at: now }] }] : [];
  return {
    id: "guide" + now.toString(36),
    src: "guide",
    text: `解説記事の要約${arch ? `（${arch}）` : ""}：${lines.join(" ／ ") || "役わりだけ"}`,
    reply: `記事から読んだ役わり ${Object.keys(g.roles).length}枚・使う予定のターン ${Object.keys(g.want).length}枚${combos.length ? "・ループの手順" : ""}を覚えました`,
    roles: g.roles,
    want: g.want,
    combos,
    ...(g.type ? { type: g.type } : {}),
    at: now,
  };
}

// Gemini に Google 検索つきで聞く（返り値 { text, src: [{ t, u }], sugg（検索の候補の HTML）, q（検索した言葉） }）
async function askSearch(key, text, fetchFn = fetch) {
  let last = null;
  for (const model of GEMINI_MODELS) {
    const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 2000, temperature: 0.2 } }),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (res.status !== 404) await bumpGeminiUsage(res.status === 429);
    if (res.ok) {
      const c = (data && data.candidates && data.candidates[0]) || {};
      const gm = c.groundingMetadata || {};
      return {
        text: ((c.content && c.content.parts) || []).map((p) => p.text || "").join(""),
        src: (gm.groundingChunks || []).map((x) => x && x.web).filter((w) => w && /^https:\/\//.test(w.uri || "")).slice(0, 5).map((w) => ({ t: String(w.title || "").slice(0, 80), u: String(w.uri) })),
        sugg: (gm.searchEntryPoint && gm.searchEntryPoint.renderedContent) || "",
        q: (gm.webSearchQueries || []).slice(0, 4),
      };
    }
    last = new Error((data && data.error && data.error.message) || "Gemini API error");
    last.status = res.status;
    if (res.status !== 404 && res.status !== 400) break;
  }
  throw last || new Error("Gemini API error");
}

const busy = new Set();
// このデッキの回し方を学ぶ（まだなら1回だけ）。deck：{ name, archetype, cards: [{ n, q }] か [[n, q]] }。
// opt.force：前に失敗・見つからなかったデッキも聞き直す（デッキの欄のボタン）。返り値：保存した記録か null（聞かなかった）
export async function learnGuide(deck, opt = {}) {
  const names = uniq(((deck && deck.cards) || []).map((r) => (Array.isArray(r) ? r[0] : r && r.n)));
  if (names.length < 5) return null;
  const k = deckKeyOf(names);
  const all = loadGuides();
  const old = all[k];
  if (old && !opt.force && (old.ok || Date.now() - (old.at || 0) < WEEK)) return null; // 学べた・この1週間に聞いたデッキは聞き直さない（ボタンの「学び直す」だけ）
  if (busy.has(k)) return null;
  const key = await (opt.readKey || readGeminiKey)();
  if (!key) return null;
  const u = await (opt.readUsage || readGeminiUsage)();
  if (u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= GUIDE_KEEP) return null;
  busy.add(k);
  const arch = String((deck && (deck.archetype || deck.name)) || "").slice(0, 40);
  try {
    const r = await askSearch(key, guidePrompt(arch, names), opt.fetch);
    const g = parseGuide(r.text, names);
    const rec = { at: Date.now(), arch, names: names.slice(0, 60), ok: !!(g && !g.none), none: !!(g && g.none), sum: g && !g.none ? g : null, src: r.src, sugg: String(r.sugg || "").slice(0, 20000), q: r.q };
    if (rec.ok) {
      const t = guideTeach(g, arch);
      rec.tid = t.id;
      editDeckTeach(names, (l) => [...l.filter((x) => x.src !== "guide"), t]);
    }
    const a2 = loadGuides();
    a2[k] = rec;
    saveGuides(a2);
    return rec;
  } catch (e) {
    const a2 = loadGuides();
    a2[k] = { at: Date.now(), arch, ok: false, err: String((e && e.status) || "error") };
    saveGuides(a2);
    return a2[k];
  } finally {
    busy.delete(k);
  }
}
