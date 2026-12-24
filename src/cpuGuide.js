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
import { LOOP_RECIPES } from "./data/loopRecipes.js"; // 担当 looprec：環境のループデッキの手順
import TT_GUIDES from "./data/toptierGuides.js"; // 担当 cpurl：TopTier（YouTube）のデッキ解説から自分の言葉でまとめた回し方（docs/features/cpu-toptier.md）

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

// 担当 cpurl：TopTier の動画のまとめ（src/data/toptier-guides.json）から、このデッキに合う回し方を探す（Gemini を使わない・無料）。
// 合う：見分けのカード（key）の半分以上（2枚以上）と、まとめに出てくるカードの4割以上がデッキにある。いちばん多く重なるもの
export function builtinGuide(names, guides = TT_GUIDES) {
  const N = new Set((names || []).map((n) => String(n).split("／")[0]));
  const has = (n) => N.has(String(n).split("／")[0]);
  let best = null;
  (guides || []).forEach((g) => {
    const key = (g.key || []).filter(Boolean);
    const kHit = key.filter(has).length;
    if (kHit < Math.min(2, key.length) || kHit * 2 < key.length) return;
    const all = uniq([...Object.keys(g.roles || {}), ...(g.mulligan || []), ...(g.turns || []).flatMap((t) => t.cards || []), ...(g.loop || [])]);
    if (!all.length) return;
    const r = all.filter(has).length / all.length;
    if (r < 0.4) return;
    const sc = r + kHit * 0.1;
    if (!best || sc > best.sc) best = { g, sc };
  });
  return best ? best.g : null;
}
// 動画のまとめは、そのターンに使えるカードを広く挙げている。そのまま「使う予定のターン」「役わり」にすると、
// 予定のカードをマナに置けない・ほかの手より先に使うなどで、CPUどうしの対戦（tools/cpu-rl/tt-guide-eval.mjs）で勝率が 44.5%→37.5% に下がった。
// 役わりごとに測って、効いた分だけ入れる：役わりは序盤（early）とマナ加速（boost）、予定のターンは切り札（fin）だけ（12000戦で +0.5±0.4）。
// 除去・守り・ドローの役わりは -1.4、キーカード・コンボは手に残しすぎる。手順の文（動き・初手・どかす相手・勝ち方）はそのまま見せる
const SLIM_ROLES = new Set(["early", "boost"]);
export function slimGuide(g, mode = "slim") {
  if (!g || mode === "full") return g;
  if (String(mode).startsWith("roles=")) {
    // 確かめる用（tools/cpu-rl/tt-guide-eval.mjs）："roles=early,boost;want=fin"
    const [a, b = ""] = String(mode).split(";");
    const rs = new Set(a.slice(6).split(",").filter(Boolean));
    const ws = new Set(b.replace("want=", "").split(",").filter(Boolean));
    return { ...g, roles: Object.fromEntries(Object.entries(g.roles || {}).filter(([, r]) => rs.has(r))), want: Object.fromEntries(Object.entries(g.want || {}).filter(([n]) => ws.has((g.roles || {})[n]))), loop: [] };
  }
  const roles = Object.fromEntries(Object.entries(g.roles || {}).filter(([, r]) => SLIM_ROLES.has(r)));
  const fin = new Set(Object.entries(g.roles || {}).filter(([, r]) => r === "fin").map(([n]) => n));
  const want = mode === "slim" ? Object.fromEntries(Object.entries(g.want || {}).filter(([n]) => fin.has(n))) : {};
  return { ...g, roles: mode === "text" ? {} : roles, want, loop: mode === "text" ? [] : g.loop };
}
// ---- ループ（2026-12-23 ユーザー指示「環境デッキにループがある場合はそれを学習してサンプルリストとして保存するようにして、
// リストが一致しなくてもループできる場合はループも目指せるように改善して」）----
const front = (n) => String(n || "").split("／")[0].trim();
// 知っているループ：TopTier のまとめ（カード名の手順だけ。文の手順は使わない）と、学んだ解説記事の要約、今週のサンプルに付けたループ
// → [{ arch, loop: [カード名], src }]
export function knownLoops(guides = TT_GUIDES, learned = null, samples = null, recipes = LOOP_RECIPES) {
  // 担当 looprec：手順の確かなループ（loopRecipes.js の cpu:true）を先に入れる（同じ長さなら先のものを使う）
  const out = (recipes || []).filter((r) => r.cpu).map((r) => ({ arch: r.arch, loop: r.pieces, src: "手順のわかった", rid: r.id }));
  (guides || []).forEach((g) => {
    const known = new Set([...Object.keys(g.roles || {}), ...(g.key || []), ...(g.mulligan || []), ...(g.turns || []).flatMap((t) => t.cards || [])].map(front));
    const pieces = uniq((g.loop || []).filter((x) => known.has(front(x))));
    if (pieces.length >= 2) out.push({ arch: g.arch, loop: pieces, src: "TopTier の動画" });
  });
  let L = learned;
  if (!L) {
    try {
      L = loadGuides();
    } catch {
      L = {};
    }
  }
  Object.values(L || {}).forEach((r) => {
    const lp = r && r.ok && r.sum && Array.isArray(r.sum.loop) ? r.sum.loop : [];
    if (lp.length >= 2 && !/（ループ）$/.test(r.arch || "")) out.push({ arch: String(r.arch || "").replace(/（TopTier）$/, ""), loop: lp, src: "解説記事" });
  });
  let S = samples;
  if (!S) {
    try {
      S = (JSON.parse(localStorage.getItem("dmlog_tier_samples") || "null") || {}).decks || [];
    } catch {
      S = [];
    }
  }
  // 見せるだけのループ（大きいターン・部品だけ。loopCpu:false）は CPU に入れない
  (S || []).forEach((d) => d && Array.isArray(d.loop) && d.loop.length >= 2 && d.loopCpu !== false && out.push({ arch: d.archetype || d.name, loop: d.loop, src: d.loopSrc || "サンプル" }));
  return out;
}
// このデッキでできるループ：部品がすべてデッキにあるループのうち、いちばん長いもの。名前はデッキの表記にそろえる。→ { arch, loop, src } か null
export function loopFor(names, loops = knownLoops()) {
  const byFront = new Map((names || []).map((n) => [front(n), n]));
  let best = null;
  (loops || []).forEach((l) => {
    const pieces = l.loop.map((x) => byFront.get(front(x)));
    if (pieces.length < 2 || pieces.some((x) => !x)) return;
    if (!best || pieces.length > best.loop.length) best = { arch: l.arch, loop: uniq(pieces), src: l.src };
  });
  return best;
}
// 担当 looprec：このデッキに部品がそろうループの手順（loopRecipes.js）。部品がすべてある中でいちばん部品の多いもの。
// opt.cpu：CPU に入れてよいもの（cpu:true）だけ。opt.match：そのデッキのリスト（部品のほかの core の半分以上がある）だけ。
// → { id, arch, loop（デッキの表記の部品）, steps, fin, kind, sure, cpu, src, match } か null
export function recipeFor(names, opt = {}, recipes = LOOP_RECIPES) {
  const byFront = new Map((names || []).map((n) => [front(n), n]));
  let best = null;
  (recipes || []).forEach((r) => {
    if (opt.cpu && !r.cpu) return;
    const pieces = r.pieces.map((x) => byFront.get(front(x)));
    if (pieces.length < 2 || pieces.some((x) => !x)) return;
    const pset = new Set(r.pieces.map(front));
    const core = (r.core || []).filter((x) => !pset.has(front(x))); // 部品のほかの、そのデッキらしいカード
    const match = core.length ? core.filter((x) => byFront.has(front(x))).length * 2 >= core.length : true;
    if (opt.match && !match) return;
    if (!best || pieces.length > best.loop.length) best = { id: r.id, arch: r.arch, loop: uniq(pieces), steps: r.steps || [], fin: r.fin || "", kind: r.kind, sure: r.sure, cpu: !!r.cpu, src: r.src || [], match };
  });
  return best;
}
// 「リストが違ってもループを狙う」は、改善の提案で「入れる」にした時だけ（cpuPropose.js の kind "looproute"）
export function loopRouteOn() {
  try {
    return (JSON.parse(localStorage.getItem("dmlog_cpu_proposals") || "[]") || []).some((p) => p && p.kind === "looproute" && p.st === "adopted");
  } catch {
    return false;
  }
}
export const LOOP_PROPOSAL = {
  key: "looproute:v1",
  kind: "looproute",
  title: "リストがちがっても、ループの部品がそろったデッキではループを狙う",
  why: "いまは、TopTier の動画のまとめとほぼ同じリストのデッキにしかループの手順が入りません。部品（例：創世竜 Drache der'Zen 2体・轟廻！グランドスラム・スコーピオン・アトランティスの海幻・パーリ騎士の心絵・グレートブルーの海幻・アルカディア・スパーク）がそろっていれば、ほかのカードがちがってもループを目指すようにします。",
  ev: "",
};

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
  // 担当 cpurl：TopTier の動画のまとめに合うデッキは、それを使う（Gemini に聞かない）。学び直すボタン（force）でも同じ
  const bg = builtinGuide(names);
  // 担当 looprec：そのデッキのリストで、手順の確かなループの部品がそろう時は、そのループをいつも入れる（TopTier のまとめのループより優先）
  const rc = recipeFor(names, { cpu: true, match: true });
  if (bg) {
    const g = slimGuide(parseGuide(JSON.stringify(rc ? { ...bg, loop: rc.loop } : bg), names), (globalThis.__ttGuideMode) || "slim");
    if (g && !g.none) {
      const arch = `${bg.arch}（TopTier）`; // g は slimGuide 済み（none は parseGuide の段階で落ちる）
      const rec = { at: Date.now(), arch, names: names.slice(0, 60), ok: true, sum: g, src: [{ t: `TopTier の動画（${bg.date || ""}）`, u: `https://www.youtube.com/watch?v=${bg.video}` }], sugg: "", q: [], tt: bg.video };
      const t = guideTeach(g, arch);
      t.text = t.text.replace(/^解説記事の要約/, "TopTier の動画のまとめ");
      rec.tid = t.id;
      editDeckTeach(names, (l) => [...l.filter((x) => x.src !== "guide"), t]);
      const a2 = loadGuides();
      a2[k] = rec;
      saveGuides(a2);
      return rec;
    }
  }
  // リストは合わないが、知っているループの部品がそろっている：ループの手順だけ入れる（改善の提案で入れた時だけ）。
  // 担当 looprec：そのデッキのリスト（rc）なら、提案がなくても手順の確かなループを入れる
  {
    const lp = rc ? { arch: rc.arch, loop: rc.loop, src: "手順のわかった" } : loopRouteOn() ? loopFor(names) : null;
    if (lp) {
      const g = parseGuide(JSON.stringify({ loop: lp.loop }), names);
      const arch = `${lp.arch}（ループ）`;
      const t = guideTeach(g, arch);
      t.text = t.text.replace(/^解説記事の要約/, /のわかった$/.test(lp.src) ? `${lp.src}ループ` : `${lp.src}のループ`);
      const rec = { at: Date.now(), arch, names: names.slice(0, 60), ok: true, sum: g, src: [], sugg: "", q: [], tid: t.id };
      editDeckTeach(names, (l) => [...l.filter((x) => x.src !== "guide"), t]);
      const a2 = loadGuides();
      a2[k] = rec;
      saveGuides(a2);
      return rec;
    }
  }
  if (opt.builtinOnly) return null;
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
