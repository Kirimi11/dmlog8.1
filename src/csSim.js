// CSシミュレーター（持ち主だけ。2026-12-23 ユーザー指示「使用デッキ分布の画像を読み込んで、それぞれのサンプルリストを使用（なければ検索し仮で作成）し、
// 記載されてる人数の規模でAIを使ってCSを複数回行い、優勝回数が多い順でデッキを提示し、AIも強化できるシステム」）。
// ここは純粋な関数と保存だけ（テスト：tools/cssim-test.mjs）。画面は CsSim.jsx。
// しくみ：
//  1. 分布（デッキ名・使用人数）を画像から読む（Gemini。CsSim.jsx）か手で入れる
//  2. デッキ名にリストを当てる：今週の Tier1〜2 のサンプル・自分のデッキ → DUEL HUB を探す（api/dhub.js） → AI の仮のリスト
//  3. 相性：デッキの組ごとに本物の CPU 対戦（buildReal.js の realGame）を何試合か。人数の多い組から。結果は端末に残す（dmlog_cs_bench）。
//     今週のサンプルどうしの組は、環境デッキどうしのCPU対戦（envLeague.js）の結果も足す
//  4. その相性で、人数どおりのスイス式＋決勝トーナメントを何百回も回し（ここは計算だけで速い）、優勝回数の多い順に出す
//     測っていない組は五分（50%）で計算する

export const CS_KEY = "dmlog_cs_sim"; // 今の分布とリスト
import { benchFresh } from "./cpuFlags.js"; // CPUの強化を入れたら相性を測り直す
export const CS_BENCH_KEY = "dmlog_cs_bench"; // 相性（本物の CPU 対戦の結果）
export const CS_EV = "dmlog-cs-sim";

// ---- デッキ名をそろえる ----
import { splitColor, KIN } from "./deckNames.js";
const COLOR_RE = /^(?:[2-5]c|[2-5]色|単|火|水|光|闇|自然|ゼロ|無色|赤|青|白|黒|緑|黄|紫)+/;
// 色の頭も残した形
export function normFull(s) {
  return String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･()（）\[\]【】「」『』"'’”“!！?？、。,.:：/／\-‐－―ー〜~＆&]/g, "")
    .replace(/(組|系|型)$/, "");
}
// 色の頭（火水闇・4c など）を外した形
export function normArch(s) {
  const t = normFull(splitColor(s).civ ? splitColor(s).rest : s).replace(/ル.?プ$/, ""); // 「クローシス」などの3色の名前と、後ろの「ループ」も外す（12-29）
  const cut = t.replace(COLOR_RE, "");
  return cut.length >= 2 ? cut : t;
}
const colorOf = (s) => splitColor(s).civ || (normFull(s).match(COLOR_RE) || [""])[0];

// いちばん長い共通の部分（文字の並び）
export function lcs(a, b) {
  let best = 0;
  const prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const t = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (prev[j] > best) best = prev[j];
      diag = t;
    }
  }
  return best;
}
const ALIAS = { ...Object.fromEntries(KIN.map(([a, b]) => [a, [b]])), ウィリデ: ["白緑ドギラゴン逆", "viride"], アトムジャオウガ: ["デアリアトム", "deariatom"] };
// デッキ名 name に合う候補を選ぶ。cands：[{ name, cards:[{n,q}], slug?, pri? }]。→ { cand, score, by } か null
// 色の頭まで同じ：1。色の頭を外して同じ：0.95（どちらにも色が書いてあって違えば 0.9）。共通部分 ÷ 長いほう が 0.75 以上：その値。
// 名前がカード名に入っている（4文字以上・3枚以上入れたカード）：0.85
export function matchArch(name, cands) {
  const full = normFull(name);
  const core = normArch(name);
  const col = colorOf(name);
  if (!core) return null;
  const al = Object.entries(ALIAS)
    .filter(([k]) => core.includes(normArch(k)))
    .flatMap(([, v]) => v.map(normFull));
  let best = null;
  (cands || []).forEach((c) => {
    if (!c || !Array.isArray(c.cards) || !c.cards.length) return;
    const cf = normFull(c.name);
    const cn = normArch(c.name);
    const cc = colorOf(c.name);
    let score = 0;
    let by = "名前";
    if (cf === full || al.includes(cf) || (c.slug && al.includes(normFull(c.slug)))) score = 1;
    else if (cn === core) score = !col || !cc || col === cc ? 0.95 : /^[2-5]c/.test(col) && /^[2-5]c/.test(cc) ? 0.93 : 0.9; // 4c と 5c は近い
    else {
      const s = lcs(core, cn) / Math.max(core.length, cn.length);
      if (s >= 0.75) score = Math.min(0.85, s);
    }
    if (score < 0.85 && core.length >= 4 && c.cards.some((x) => (+x.q || 0) >= 3 && normFull(x.n).includes(core))) (score = 0.85), (by = "カード");
    if (score > 0 && (!best || score > best.score || (score === best.score && (c.pri || 0) > (best.cand.pri || 0)))) best = { cand: c, score, by };
  });
  return best;
}

// ---- 分布の読み取り（Gemini の答え）----
// 読むのはデッキ名と使用人数だけ（2026-12-24 ユーザー指示「人数は左側が使用した人数…本線に上がった人数読まなくていい」）
export const READ_PROMPT = `これはデュエル・マスターズのCS（大会）の「使用デッキ分布」の画像です。書かれているデッキ名と、そのデッキを使用した人数だけを読み取り、JSONだけを返してください（説明やコードブロック記号は不要）。
{"event":"大会名","date":"YYYY-MM-DD","players":参加人数,"decks":[{"name":"デッキ名（画像の表記のまま）","count":使用人数}]}
読み方：
- players は見出しの「参加43名」の人数。「決勝進出14名」の人数ではない。
- count は使用した人数だけ。決勝（本戦）に進んだ人数は読まない。
- 上位のデッキの大きな枠に人数が2つ並ぶ時は、左の「使用 N名」が count。右の色のちがう「決勝 N名」は使わない。
- 「その他」の一覧（2列のことが多い。左の列も右の列もすべて読む）は、行の右端の「N名」が count。デッキ名の横にある色のついた小さな「決勝1」の印は人数ではないので、count にもデッキ名にも入れない。
- 「決勝 決勝進出（数字は人数）」のような凡例や、「上位5デッキ」「その他」の見出しはデッキではない。
- 円グラフや表など別の形でも、デッキ名と使用人数が読めればすべて入れる。数字が読めないものは推測しないで 0。
- 最後に count の合計が players と同じか確かめ、違えば読み落としや決勝の数字との取り違えを直してから答える。`;
// Gemini に JSON の形を守らせる（responseSchema）
export const READ_SCHEMA = {
  type: "OBJECT",
  properties: {
    event: { type: "STRING" },
    date: { type: "STRING" },
    players: { type: "INTEGER" },
    decks: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, count: { type: "INTEGER" } }, required: ["name", "count"] } },
  },
  required: ["decks"],
};
// デッキ名に「決勝1」の印がくっついて読まれた時は外す
const cleanName = (s) => String(s || "").trim().replace(/[\s　]*[（(\[【]?決勝[\s　]*[\d０-９]+[\s　]*[名人]?[）)\]】]?$/, "").trim();
const NOT_DECK = /^(その他|決勝|決勝進出|本戦|凡例|参加|参加人数|合計|使用|上位\d*デッキ)$/;
const num = (v) => {
  const m = String(v == null ? "" : v).normalize("NFKC").match(/\d+/);
  return m ? +m[0] : 0;
};
// Gemini の答えを読む。JSON が途中で切れていても、読めたデッキだけ拾う
export function parseDist(text) {
  const s = String(text || "").replace(/```(?:json)?/g, "");
  let o = null;
  const i = s.indexOf("{");
  const j = s.lastIndexOf("}");
  if (i >= 0 && j > i) {
    try {
      o = JSON.parse(s.slice(i, j + 1));
    } catch {
      o = null;
    }
  }
  if (!o) {
    // 切れた答え：{"name":"…","count":N} を1つずつ拾う
    const decks = [...s.matchAll(/\{\s*"name"\s*:\s*"([^"]+)"\s*,\s*"count"\s*:\s*"?(\d+)/g)].map((m) => ({ name: m[1], count: m[2] }));
    const g = (k) => (s.match(new RegExp(`"${k}"\\s*:\\s*"?([^",}]*)`)) || [])[1] || "";
    o = { event: g("event"), date: g("date"), players: g("players"), decks };
  }
  const decks = (Array.isArray(o.decks) ? o.decks : [])
    .map((d) => ({ name: cleanName(d && d.name), count: num(d && d.count) }))
    .filter((d) => d.name && d.count > 0 && !NOT_DECK.test(d.name));
  if (!decks.length) return null;
  const sum = decks.reduce((n, d) => n + d.count, 0);
  const players = num(o.players);
  return {
    event: String(o.event || "").slice(0, 60),
    date: String(o.date || "").replace(/\./g, "-").slice(0, 10),
    players: Math.max(sum, players),
    decks,
    // 画像の参加人数とデッキの人数の合計の差（＋は読み落とし、−は決勝の人数などとの取り違え）
    gap: players && players !== sum ? players - sum : 0,
  };
}
// 手で入れた文（1行に「デッキ名 人数」。前の形のように後ろに決勝の人数があっても、使用人数だけ使う）
export function parseDistText(text) {
  const decks = String(text || "")
    .split(/\n/)
    .map((l) => l.normalize("NFKC").trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^(.+?)[\s:：,、]+(?:使用\s*)?(\d+)\s*[名人]?(?:[\s:：,、/]+(?:決勝|本戦)?\s*\d+\s*[名人]?)?$/);
      return m ? { name: cleanName(m[1]), count: +m[2] } : null;
    })
    .filter((d) => d && d.name && d.count > 0 && !NOT_DECK.test(d.name));
  if (!decks.length) return null;
  const players = decks.reduce((n, d) => n + d.count, 0);
  return { event: "", date: "", players, decks };
}

// ---- 相性（本物の CPU 対戦の結果）----
// 中身の署名を短くする（localStorage の鍵に使う）
export function hashSig(sig) {
  let h = 2166136261;
  const s = String(sig || "");
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
const pk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export function loadCsBench() {
  try {
    benchFresh(CS_BENCH_KEY);
    const j = JSON.parse(localStorage.getItem(CS_BENCH_KEY) || "{}");
    return j && j.pairs ? j : { pairs: {} };
  } catch {
    return { pairs: {} };
  }
}
export function saveCsBench(b) {
  try {
    localStorage.setItem(CS_BENCH_KEY, JSON.stringify(b));
  } catch {
    /* 容量いっぱい */
  }
  return b;
}
// 1試合を足す。ha・hb：デッキの署名（hashSig）。win：a が勝ち "a"・b が勝ち "b"・止まり null
export function addCsGame(bench, ha, hb, win) {
  const k = pk(ha, hb);
  const o = { ...(bench.pairs[k] || { w: 0, l: 0, n: 0 }) };
  const aFirst = ha < hb;
  if (win === "a") aFirst ? o.w++ : o.l++;
  else if (win === "b") aFirst ? o.l++ : o.w++;
  else o.n++;
  return { ...bench, pairs: { ...bench.pairs, [k]: o } };
}
// a から見た勝ち・負け。extra(ha, hb)：ほかの記録（環境デッキどうしの対戦）から a から見た { w, l }
export function recOf(bench, ha, hb, extra = null) {
  const r = (bench && bench.pairs[pk(ha, hb)]) || { w: 0, l: 0, n: 0 };
  const a = ha < hb ? { w: r.w || 0, l: r.l || 0, n: r.n || 0 } : { w: r.l || 0, l: r.w || 0, n: r.n || 0 };
  const x = extra ? extra(ha, hb) : null;
  if (x) (a.w += x.w || 0), (a.l += x.l || 0);
  return a;
}
// 勝つ見込み（試合が少ないうちは五分に寄せる）
export const winProb = (r) => (r.w + 1) / (r.w + r.l + 2);

// 次に測る組：人数の積が大きく、試合が少ない組から。types：[{ h（署名）, count, cards, me（自分の1人） }]、per：1組の目標試合数。
// 自分の1人が入る組は、ほかの組より先に、mePer 試合まで（1人の結果はこの組だけで決まるため）
export function nextCsJob(types, bench, per = 2, extra = null, mePer = per) {
  const ts = (types || []).filter((t) => t && t.h && t.cards && t.cards.length && t.count > 0);
  let best = null;
  for (let i = 0; i < ts.length; i++)
    for (let j = i + 1; j < ts.length; j++) {
      if (ts[i].h === ts[j].h) continue;
      const r = recOf(bench, ts[i].h, ts[j].h, extra);
      if (r.n >= 3) continue; // 3回止まった組は回さない
      const g = r.w + r.l;
      const me = ts[i].me || ts[j].me;
      if (g >= (me ? mePer : per)) continue;
      const pri = ((ts[i].count * ts[j].count) / (g + 1)) * (me ? 1e6 : 1);
      if (!best || pri > best.pri) best = { a: ts[i], b: ts[j], g, pri };
    }
  if (!best) return null;
  return best.g % 2 === 0 ? { a: best.a, b: best.b } : { a: best.b, b: best.a }; // 先後のかたよりを消す
}
// 測った組の数・全体（人数の重みつき）。自分の1人が入る組は数えない（meCoverage で別に出す）
export function coverage(types, bench, per = 2, extra = null) {
  const ts = (types || []).filter((t) => t && t.h && t.count > 0 && !t.me);
  let done = 0;
  let all = 0;
  let games = 0;
  let left = 0;
  for (let i = 0; i < ts.length; i++)
    for (let j = i + 1; j < ts.length; j++) {
      if (ts[i].h === ts[j].h) continue;
      const w = ts[i].count * ts[j].count;
      const r = recOf(bench, ts[i].h, ts[j].h, extra);
      const g = r.w + r.l;
      all += w;
      if (g > 0) done += w;
      games += g;
      if (ts[i].cards && ts[j].cards && r.n < 3) left += Math.max(0, per - g);
    }
  return { pct: all ? Math.round((done / all) * 100) : 100, games, left };
}

// ---- 自分のリストを持った1人（12-27 ユーザー指示「1個だけ自分のリストを混ぜて」）----
// cs.me：{ id, name, cards }。分布（cs.decks）は書きかえず、計算のたびに入れ替えるので、外せばそのまま元に戻る
const qOf = (cards) => (cards || []).reduce((n, x) => n + (+x.q || 0), 0);
// 2つのリストで重なる枚数の割合（0〜1）
export function overlap(a, b) {
  const m = new Map((a || []).map((x) => [x.n, +x.q || 0]));
  const n = Math.max(qOf(a), qOf(b));
  return n ? (b || []).reduce((s, x) => s + Math.min(m.get(x.n) || 0, +x.q || 0), 0) / n : 0;
}
// 分布の中で自分と同じ種類のデッキの番号（なければ -1）。名前か、リストが6割以上重なるもの
export function meRow(decks, me) {
  let best = -1;
  let top = 0;
  (decks || []).forEach((d, i) => {
    if (!me || !(d.count > 0)) return;
    const m = matchArch(d.name, [me]);
    const o = d.list ? overlap(d.list.cards, me.cards) : 0;
    if (!m && o < 0.6) return;
    const s = Math.max(m ? m.score : 0, o >= 0.6 ? o : 0) + o * 0.1 + d.count * 1e-6;
    if (s > top) (top = s), (best = i);
  });
  return best;
}
// 参加人数を total 人にそろえる（割合のまま。端数の大きい順に1人ずつ足す）
export function scaleTo(rows, total) {
  const sum = rows.reduce((n, d) => n + (+d.count || 0), 0);
  if (!sum || total < 1) return rows;
  const v = rows.map((d) => ((+d.count || 0) / sum) * total);
  const c = v.map(Math.floor);
  let left = total - c.reduce((a, b) => a + b, 0);
  v.map((x, i) => [x - c[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => left > 0 && (c[i]++, left--));
  return rows.map((d, i) => ({ ...d, count: c[i] }));
}
// 大会のルールで参加人数を決めた時（people）は、自分の1人をのぞいて割合のまま増減する。
// 自分を1人入れた参加者。同じ種類のデッキがあればその1人と入れ替え、なければ1人足す。→ { rows, at（入れ替えた番号・-1）, players, before }
export function withMe(cs, me, people = 0) {
  const decks = (cs && cs.decks) || [];
  const before = (cs && cs.players) || 0;
  if (!me) return people ? { rows: scaleTo(decks, people), at: -1, players: people, before } : { rows: decks, at: -1, players: before, before };
  const at = meRow(decks, me);
  let rows = decks.map((d, i) => (i === at ? { ...d, count: d.count - 1 } : d));
  if (people) rows = scaleTo(rows, people - 1);
  const sum = rows.reduce((n, d) => n + (+d.count || 0), 1);
  return { rows: [...rows, { name: `自分：${me.name}`, count: 1, list: { cards: me.cards }, me: true }], at, players: people || Math.max(before, sum), before, ...(people ? { scaled: true } : {}) };
}
// リストの候補から選ぶ。cands の h は署名。自分の1人と同じリストは、ほかの人に当てない。自分と同じ種類の行（same）は、自分のデッキをどれも使わず公開リストから
export const pickList = (name, cands, meH, same) => matchArch(name, (cands || []).filter((c) => !meH || (c.h !== meH && !(same && c.src === "mine"))));
// 公開リストが見つからなかった時だけ、自分のデッキから（自分の1人と同じリストは最後）
export const pickOwn = (name, cands, meH) => {
  const own = (cands || []).filter((c) => c.src === "mine");
  return matchArch(name, own.filter((c) => c.h !== meH)) || matchArch(name, own);
};
// 自分の相性：相手のデッキごとの勝ち負けと、どこまで測ったか。people：測る必要のある相手の人数、done：1試合でも測った人数
export function meCoverage(types, bench, mePer = 6, extra = null) {
  const me = (types || []).find((t) => t && t.me);
  if (!me) return null;
  const out = { rows: [], people: 0, done: 0, games: 0, left: 0, none: 0 };
  types.forEach((t) => {
    if (t === me || !(t.count > 0) || (t.h && t.h === me.h)) return; // 同じリストどうしは五分が正しいので、測る物に数えない
    out.people += t.count;
    if (!t.h) return void (out.none += t.count);
    const r = recOf(bench, me.h, t.h, extra);
    const g = r.w + r.l;
    if (g) (out.done += t.count), out.rows.push({ name: t.name, count: t.count, w: r.w, l: r.l });
    out.games += g;
    if (t.cards && r.n < 3) out.left += Math.max(0, mePer - g);
  });
  return out;
}
// 結果の「自分」の欄。rows：simulate の答え。→ { champ・top（%）, wins（予選の平均の勝ち数）, even：全員が五分だった時の同じ数, good・bad（相性）, few（目安）… }
export function meSummary(rows, cov, { runs, players, rounds }) {
  const r = (rows || []).find((x) => x.me);
  if (!r || !cov) return null;
  const pc = (v) => Math.round(v * 1000) / 10;
  const by = cov.rows.map((x) => ({ ...x, p: winProb(x) })).sort((a, b) => b.p - a.p || b.count - a.count);
  const rest = cov.people - cov.done;
  const cut = rows.reduce((n, x) => n + x.top, 0) / runs; // 決勝に進んだ人数の平均（敗数で決める時は毎回変わる）
  return {
    champ: pc(r.champ / runs), top: pc(r.top / runs), wins: Math.round(r.wins * 10) / 10, rounds, cut, players,
    even: { champ: pc(1 / players), top: pc(Math.min(1, cut / players)) },
    good: by.filter((x) => x.p > 0.5).slice(0, 3),
    bad: by.filter((x) => x.p < 0.5).reverse().slice(0, 3),
    games: cov.games, people: cov.people, rest, none: cov.none,
    few: rest > 0 || cov.rows.some((x) => x.w + x.l < 4),
  };
}

// ---- CS を回す（計算だけ）----
// 決勝トーナメントの人数がなければ、参加人数から（〜8人：なし（予選1位が優勝）・〜16：4・〜32：8・〜64：16・それ以上 32）
export function defaultCut(n) {
  return n <= 8 ? 1 : n <= 16 ? 4 : n <= 32 ? 8 : n <= 64 ? 16 : 32;
}
export const swissRounds = (n) => Math.max(1, Math.ceil(Math.log2(Math.max(2, n))));

// 1試合の見込みから、2本先取で勝つ見込み
export const matchP = (p, bo) => (bo === 3 ? p * p * (3 - 2 * p) : p);
// 予選の1回戦の組み合わせ：同じ勝ち数どうし（並びは毎回まぜる）。すでに当たった相手はなるべく避ける。奇数なら、勝ち数のいちばん少ない1人が不戦勝。
// S：{ wins, losses, opps }（番号ごと）、drop：この敗数になった人は抜ける。→ { pairs: [[i, j]], bye }
export function swissPairs(S, rnd, drop = 0) {
  const { wins, losses, opps } = S;
  const left = [...wins.keys()].map((i) => [i, rnd()]).sort((a, b) => wins[b[0]] - wins[a[0]] || a[1] - b[1]).map((x) => x[0]).filter((i) => !drop || losses[i] < drop);
  if (left.length < 2) return { pairs: [], bye: -1 };
  const bye = left.length % 2 ? left.pop() : -1;
  const pairs = [];
  while (left.length) {
    const i = left.shift();
    let k = left.findIndex((j) => !opps[i].includes(j));
    if (k < 0) k = 0;
    pairs.push([i, left.splice(k, 1)[0]]);
  }
  return { pairs, bye };
}
// 予選の順位：勝ち数 → 当たった相手の勝ち数の合計（tie が "random" なら見ない） → 乱数
export function swissRank({ wins, opps }, rnd, tie = "opp") {
  const tb = opps.map((os) => (tie === "random" ? 0 : os.reduce((s, j) => s + wins[j], 0)));
  return [...wins.keys()].map((i) => [i, rnd()]).sort((a, b) => wins[b[0]] - wins[a[0]] || tb[b[0]] - tb[a[0]] || a[1] - b[1]).map((x) => x[0]);
}
// 決勝に進む人：上位 cut 人か、maxLoss 敗以下の全員（だれもいなければ1位だけ）
export function advance(rank, losses, { cut, maxLoss = null }) {
  if (maxLoss == null) return rank.slice(0, Math.max(1, cut));
  const l = rank.filter((i) => losses[i] <= maxLoss);
  return l.length ? l : rank.slice(0, 1);
}
// 決勝トーナメントの並び（-1＝不戦勝の席）：上の順位ほど不戦勝（2の累乗にそろえる）。1位と最下位、2位と下から2番目…。pair が "random" なら席をくじで決める
export function seedBracket(top, rnd, pair = "rank") {
  let size = 1;
  while (size < top.length) size *= 2;
  const t = pair === "random" ? top.map((i) => [i, rnd()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]) : top;
  const seeds = [...t, ...new Array(size - t.length).fill(-1)];
  const bracket = (m) => {
    if (m === 1) return [0];
    const prev = bracket(m / 2);
    return prev.flatMap((s) => [s, m - 1 - s]);
  };
  return bracket(size).map((s) => seeds[s]);
}

// 1回の CS。players：[タイプの番号]、p(a, b)：a が b に1試合で勝つ見込み、rnd：0〜1 の乱数。
// opt：大会のルール（csRules.js の ruleOf）。書いていない物は、予選は全部・1本勝負・時間制限なし。→ { champ, top: [番号の並び（決勝進出）], wins, losses, rank }
export function runCs(players, p, opt = {}) {
  const rnd = opt.rnd || Math.random;
  const n = players.length;
  const rounds = opt.rounds || swissRounds(n);
  const cut = Math.min(n, opt.cut || defaultCut(n));
  const S = { wins: new Array(n).fill(0), losses: new Array(n).fill(0), opps: players.map(() => []) };
  const { wins, losses, opps } = S;
  const play = (i, j, bo) => (rnd() < matchP(p(players[i], players[j]), bo) ? i : j);
  for (let r = 0; r < rounds; r++) {
    const { pairs, bye } = swissPairs(S, rnd, opt.drop);
    if (!pairs.length) break;
    if (bye >= 0) wins[bye]++;
    for (const [i, j] of pairs) {
      opps[i].push(j);
      opps[j].push(i);
      if (opt.dl && rnd() * 100 < opt.dl) { losses[i]++, losses[j]++; continue; } // 時間切れ：両者負け
      const w = play(i, j, opt.boQ);
      wins[w]++;
      losses[w === i ? j : i]++;
    }
  }
  const rank = swissRank(S, rnd, opt.tie);
  const top = advance(rank, losses, { cut, maxLoss: opt.maxLoss });
  let alive = seedBracket(top, rnd, opt.pair);
  while (alive.length > 1) {
    const nx = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i];
      const b = alive[i + 1];
      nx.push(a < 0 ? b : b < 0 ? a : play(a, b, alive.length === 2 ? opt.boL : opt.boF));
    }
    alive = nx;
  }
  return { champ: alive[0], top, wins, losses, rank };
}

// 何回も回してまとめる。types：[{ name, count }]、pm(a, b)：タイプ a が b に勝つ見込み
// → [{ i, name, count, champ（優勝回数）, top（決勝進出の回数）, wins（1人あたりの予選の勝ち数）, rate（1人あたりの優勝率 %） }]（優勝回数の多い順）
export function simulate(types, pm, opt = {}) {
  const runs = opt.runs || 1000;
  const players = [];
  types.forEach((t, i) => {
    for (let k = 0; k < t.count; k++) players.push(i);
  });
  if (players.length < 2) return [];
  const champ = types.map(() => 0);
  const top = types.map(() => 0);
  const win = types.map(() => 0);
  const memo = {};
  const p = (a, b) => {
    if (a === b) return 0.5;
    const k = `${a},${b}`;
    if (!(k in memo)) memo[k] = pm(a, b);
    return memo[k];
  };
  for (let r = 0; r < runs; r++) {
    const o = runCs(players, p, opt);
    champ[players[o.champ]]++;
    o.top.forEach((i) => top[players[i]]++);
    o.wins.forEach((w, i) => (win[players[i]] += w));
  }
  return types
    .map((t, i) => ({ i, name: t.name, count: t.count, champ: champ[i], top: top[i], wins: win[i] / runs / Math.max(1, t.count), ...(t.me ? { me: true } : {}), rate: Math.round((champ[i] / runs / Math.max(1, t.count)) * 1000) / 10 }))
    .sort((a, b) => b.champ - a.champ || b.top - a.top);
}

// ---- 保存 ----
export function loadCs() {
  try {
    const j = JSON.parse(localStorage.getItem(CS_KEY) || "null");
    return j && Array.isArray(j.decks) ? j : null;
  } catch {
    return null;
  }
}
export function saveCs(v) {
  try {
    localStorage.setItem(CS_KEY, JSON.stringify(v));
    window.dispatchEvent(new Event(CS_EV));
  } catch {
    /* 容量いっぱい */
  }
  return v;
}

// 人数の画像がない時：取りこんだ週間使用率のいちばん新しい週から、参加人数 players の分布を作る（端数の大きい順に1人ずつ足す）。→ 分布か null
export function distFromShares(meta, players) {
  const wk = (meta || []).reduce((a, e) => (e && e.weekKey > a ? e.weekKey : a), "");
  const rows = (meta || []).filter((e) => e && e.weekKey === wk && +e.percentage > 0);
  const sum = rows.reduce((n, e) => n + +e.percentage, 0);
  if (!sum || !(players > 0)) return null;
  const xs = rows.map((e) => {
    const v = (+e.percentage / sum) * players;
    return { name: e.deckType, count: Math.floor(v), rest: v - Math.floor(v) };
  });
  let left = players - xs.reduce((n, x) => n + x.count, 0);
  [...xs].sort((a, b) => b.rest - a.rest).forEach((x) => left > 0 && (x.count++, left--));
  const decks = xs.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).map(({ name, count }) => ({ name, count }));
  return { event: "週間使用率", date: wk, players, finalists: 0, decks, gap: 0 };
}

// CPU の相手デッキ読みに足す候補（改善の提案で「入れる」にしたとき、cpu.js の knownDecks が読む）
export function csDecksProposal(decks) {
  const ds = (decks || []).filter((d) => d.list && d.list.cards && d.list.cards.length);
  if (ds.length < 2) return null;
  const types = ds.map((d) => ({ type: d.name, names: [...new Set(d.list.cards.map((x) => x.n))] }));
  const key = "csdecks:" + hashSig(types.map((t) => t.type).sort().join("|"));
  return {
    key,
    kind: "csdecks",
    title: `CSで使われていた${types.length}種類のデッキを、CPUの「相手のデッキを読む」の候補に入れる`,
    why: "相手のデッキを読むとき、いまは今週の Tier1〜2 のサンプルと保存したデッキしか知りません。大会で実際に使われていたデッキも知っていると、見えたカードから型を当てやすくなります。",
    ev: `${types.slice(0, 6).map((t) => t.type).join("・")}${types.length > 6 ? " ほか" : ""}（CSシミュレーターで集めたリスト）`,
    data: { decks: types },
  };
}
