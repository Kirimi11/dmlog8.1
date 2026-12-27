// メモの文（iPhone のメモなど）→ 大会ごとの対戦記録（2026-12-27）
// 決まりだけで分ける（AI も通信も使わない）。画面は MemoImport.jsx、保存は BattleRecord.jsx。
// 基本の形： 1行目「月/日＋大会の短い名前」、2行目から1行1試合「相手のデッキ＋相手の名前（ない時もある）＋先か後＋⭕か❌」（間に区切りがなくてよい）
// 「本戦」などの見出しの行は読み飛ばす（予選と本戦は分けない。ユーザー 12-27）。大会と関係ない文が混ざってもよい（lost にまとめる）
// 読めない行は捨てずに { kind: "raw" } で残す。推測した値は g に印を付ける
import { foldMap } from "./cardNick.js";
import { canonDeck, deckSim } from "./predict.js";

let seq = 0;
export const nid = () => `x${Date.now().toString(36)}${(++seq).toString(36)}`;

// ---- 文字 ----
const CIRCLED = /[①-⑳]/g;
export function clean(line) {
  return String(line || "")
    .replace(CIRCLED, (c) => `${c.charCodeAt(0) - 0x245f}回戦 `)
    .replace(/[\ufe0e\ufe0f\u200b-\u200d\u2060]/g, "")
    .replace(/[\u00a0\u3000\t]/g, " ")
    .normalize("NFKC")
    .replace(/^\s*(?:[-*•・◦▪■□◆◇▶︎►]|- ?\[[ xX]?\]|[☐☑✓])\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}
// 名前をくらべる形（記号・長音・小さい字・かなの違いを無視。5色と5cは同じ）
const fm = (x) => {
  const r = foldMap(x);
  return { s: r.s.replace(/(\d)色/g, "$1c"), at: r.at };
};
const FK = new Map();
export const fk = (x) => {
  const k = String(x || "");
  let v = FK.get(k);
  if (v === undefined) { v = fm(k).s; if (FK.size > 5000) FK.clear(); FK.set(k, v); }
  return v;
};
// 色の呼び名（デッキ名の頭に付く）。ここだけが合っても、同じデッキとは見ない
const COLOR = new RegExp(`^(?:${["トリーヴァ", "リース", "ドロマー", "クローシス", "デアリガズ", "デアリ", "デイガ", "ネクラ", "アナカラー", "シータ", "ラッカ", "無色", "多色"].map((w) => foldMap(w).s).join("|")}|\\dc|[白青黒赤緑零]+単?)`);
const coreOf = (f) => { const c = f.replace(COLOR, ""); return c.length >= 2 ? c : f; };

// ---- 勝ち負け・先後 ----
const WIN = "⭕〇○◯◎🙆✅", LOSE = "❌✖✕×✗✘●🙅❎", DRAW = "△▲🔺";
const MARK = new RegExp(`[${WIN}${LOSE}${DRAW}](?:\\s*[${WIN}${LOSE}${DRAW}])*`, "gu");
const markOf = (c) => (WIN.includes(c) ? "win" : LOSE.includes(c) ? "lose" : "draw");
const WORDS = [["win", "不戦勝|勝ち|勝利|かち|win|勝"], ["lose", "不戦敗|負け|敗北|まけ|lose|両負け|両敗|負|敗"], ["draw", "引き?分け?|分け|draw"]];
const EDGE = "(?=$|[\\s、,。/()「」:;!！])";
function takeResult(t) {
  let m, last = null;
  MARK.lastIndex = 0;
  while ((m = MARK.exec(t))) last = m;
  if (last) {
    const cs = [...last[0].replace(/\s/g, "")].map(markOf);
    const n = (r) => cs.filter((x) => x === r).length;
    const result = cs.length === 1 ? cs[0] : n("win") > n("lose") ? "win" : n("win") < n("lose") ? "lose" : "draw";
    return { result, at: last.index, end: last.index + last[0].length, note: cs.length > 1 ? last[0].replace(/\s/g, "") : "" };
  }
  for (const [result, w] of WORDS) {
    m = new RegExp(`(?:${w})${EDGE}`, "i").exec(t);
    if (m && !/[常必全連\d]$/.test(t.slice(0, m.index))) return { result, at: m.index, end: m.index + m[0].length, note: /^不戦/.test(m[0]) ? m[0] : "" };
  }
  // 英字1つ（o x w l）は、前後が切れている時か、先・後のすぐ後だけ
  m = /(^|[\s先後攻手])([oxwl])$/i.exec(t) || /^([oxwl])(?=\s)/i.exec(t);
  if (m) {
    const c = (m[2] || m[1]).toLowerCase(), at = m.index + (m[2] ? m[1].length : 0);
    return { result: c === "o" || c === "w" ? "win" : "lose", at, end: at + 1, note: "" };
  }
  // 2本先取の数（2-1）
  m = /(^|[^\d/])([0-3]) ?[-ー–] ?([0-3])(?=$|[^\d/])/.exec(t);
  if (m && m[2] !== m[3]) {
    const at = m.index + m[1].length;
    return { result: +m[2] > +m[3] ? "win" : "lose", at, end: m.index + m[0].length, note: `${m[2]}-${m[3]}`, score: true };
  }
  return null;
}
function takeTurn(t) {
  let m = /[(]?(先攻|先手|後攻|後手)[)]?/.exec(t);
  if (!m) {
    // 1文字の「先」「後」：行の最後 → 空白の前 → 行の最初・空白の後 の順に見る
    m = /[(]?([先後])[)]?\s*$/.exec(t) || /([先後])[)]?(?=[\s(])/.exec(t) || /(?:^|[\s(])([先後])/.exec(t);
    if (m && /(?:最後|午後|前後|以後|今後|優先)$/.test(t.slice(0, m.index + m[0].trimEnd().length))) m = null;
  }
  if (!m) return null;
  return { turn: m[1][0] === "先" ? "first" : "second", at: m.index, end: m.index + m[0].length };
}
const cut = (t, x) => `${t.slice(0, x.at)} ${t.slice(x.end)}`.replace(/\s+/g, " ").trim();

const NUM = /^(?:第? ?(\d{1,2}) ?(?:回戦|戦目|試合目|本目|回|戦)|(?:R|Round|ラウンド) ?(\d{1,2})|(\d{1,2}) ?R(?![a-z])|(\d{1,2}) ?[.):、,](?!\d+(?:$|[^c\d]))) ?[:.)、-]? ?/i;
const PHASE = /^(予選|本戦|決勝トーナメント|決勝トナメ|決勝T|トーナメント|トナメ|準々決勝|準決勝|3位決定戦|決勝戦?|スイスドロー|サイドイベント|サイド)(?:ラウンド)?(?=$|[\s:(\d])[ :]?/i;

// 1行を1試合として読む。試合らしくなければ null
export function readMatch(line) {
  let t = clean(line), no = null;
  if (!t) return null;
  let m = PHASE.exec(t);
  if (m) t = t.slice(m[0].length).trim();
  m = NUM.exec(t);
  if (m) { no = +(m[1] || m[2] || m[3] || m[4]); t = t.slice(m[0].length).trim(); }
  const r = takeResult(t);
  let note = "", tail = "";
  if (r) {
    note = r.note;
    // 勝ち負けの後ろに続く文は、メモ（先・後だけなら手番）
    const after = t.slice(r.end).trim(), before = t.slice(0, r.at).trim();
    if (before && after && !/^[(]?(?:先|後)[攻手]?[)]?$/.test(after) && !/^(?:先|後)[攻手]?$/.test(before)) { tail = after; t = before; }
    else t = cut(t, r);
  }
  const u = takeTurn(t);
  if (u) t = cut(t, u);
  else if (tail) {
    const v = takeTurn(tail);
    if (v && v.at === 0) { tail = cut(tail, v); return done(v.turn); }
  }
  return done(u ? u.turn : null);
  function done(turn) {
    if (no === null && (r || turn)) {
      const q = /^(\d{1,2}) (?=\S)/.exec(t);
      if (q) { no = +q[1]; t = t.slice(q[0].length); }
    }
    t = t.replace(/^(?:vs\.?|対|相手)[ :]*/i, "").replace(/^[\s:、,/-]+|[\s:、,/-]+$/g, "");
    return { no, name: t, turn, result: r ? r.result : null, score: !!(r && r.score), note: [note, tail.replace(/^[\s(、,。:→-]+|[)\s]+$/g, "")].filter(Boolean).join(" ") };
  }
}

// ---- 日付 ----
const pad = (n) => String(n).padStart(2, "0");
const YOBI = "日月火水木金土";
const valid = (y, mo, d) => { const x = new Date(Date.UTC(y, mo - 1, d)); return mo >= 1 && mo <= 12 && d >= 1 && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d; };
export function takeDate(line, today) {
  const t = clean(line);
  let y = null, mo, d, m, len;
  if ((m = /^\(?(20\d\d|\d\d)(?:[/.-]|年 ?)(\d{1,2})(?:[/.-]|月 ?)(\d{1,2})日?/.exec(t))) { y = +m[1] < 100 ? 2000 + +m[1] : +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^\(?(\d{1,2})(?:\/|月 ?)(\d{1,2})日?/.exec(t))) { mo = +m[1]; d = +m[2]; }
  else if ((m = /^(\d{1,2})\.(\d{1,2})(?![\dc色.])/i.exec(t)) || (m = /^(\d\d)(\d\d)(?=$|[^\d])/.exec(t))) {
    const r = readMatch(t);
    if (r && (r.result || r.turn) && !r.score) return null;
    mo = +m[1]; d = +m[2];
  }
  if (!m) return null;
  len = m[0].length;
  let rest = t.slice(len);
  const w = /^\s*[(]?([日月火水木金土])(?:曜日?)?(?:・?祝)?(?:[)]|(?=\s|$))/.exec(rest) || /^\s*[(]([日月火水木金土])[^)]*[)]/.exec(rest);
  if (w) rest = rest.slice(w[0].length);
  rest = rest.replace(/^[\s)~,、:-]+/, "").replace(/^\d{1,2}:\d\d(?:開始|〜|~)? ?/, "");
  let g = false;
  if (y === null) {
    // 年がない時は、今日より前でいちばん近い年。曜日が書いてあれば、曜日の合う年
    g = true;
    y = +today.slice(0, 4);
    if (`${y}-${pad(mo)}-${pad(d)}` > today) y--;
    if (w) for (let k = 0; k < 4; k++) if (valid(y - k, mo, d) && YOBI[new Date(Date.UTC(y - k, mo - 1, d)).getUTCDay()] === w[1]) { y -= k; g = k > 0; break; }
    if (!valid(y, mo, d) && mo === 2 && d === 29) while (!valid(y, 2, 29)) y--;
  }
  if (!valid(y, mo, d)) return null;
  return { date: `${y}-${pad(mo)}-${pad(d)}`, guess: g, rest };
}

// ---- 名前合わせ ----
// ctx：{ decks:[{n, keys:[], dates:[], c}], opps:[], tours:[{n,c}], learn:{書いた形:デッキ名}, today }
export function makeCtx({ matches = [], profiles = [], carried = {}, learn = {}, today }) {
  const canon = new Map();
  for (const p of profiles) {
    const n = (p.deckType || "").trim();
    if (!n) continue;
    for (const a of [n, ...(p.aliases || [])]) if (canonDeck(a)) canon.set(canonDeck(a), n);
  }
  const name = (x) => { const t = (x || "").trim(); return t ? canon.get(canonDeck(t)) || t : ""; };
  const decks = new Map(), opps = new Map(), tours = new Map();
  const add = (x, date, k = 1) => {
    const n = name(x);
    if (!n) return;
    let e = decks.get(n);
    if (!e) decks.set(n, (e = { n, keys: new Set([fk(n)]), dates: [], c: 0 }));
    e.c += k;
    if (date) e.dates.push(date);
  };
  const inc = (mp, x, k = 1) => { const n = (x || "").trim(); if (n) mp.set(n, (mp.get(n) || 0) + k); };
  const mine = [];
  for (const m of matches) {
    const d = dayOf(m.date);
    add(m.opponentDeck, d);
    add(m.myDeck, d, 0.5);
    inc(opps, m.opponent);
    inc(tours, m.tournament);
    if ((m.myDeck || "").trim()) mine.push([d, name(m.myDeck)]);
  }
  for (const p of profiles) {
    add(p.deckType, null, 0.1);
    const e = decks.get((p.deckType || "").trim());
    if (e) (p.aliases || []).forEach((a) => fk(a).length >= 2 && e.keys.add(fk(a)));
  }
  for (const k of ["opponentDeck", "myDeck"]) Object.entries((carried && carried[k]) || {}).forEach(([n, c]) => add(n, null, Math.min(5, Number(c) || 0) / 10));
  Object.keys((carried && carried.opponent) || {}).forEach((n) => inc(opps, n, 0.1));
  Object.keys((carried && carried.tournament) || {}).forEach((n) => inc(tours, n, 0.1));
  return {
    decks: [...decks.values()].map((e) => ({ ...e, keys: [...e.keys].filter(Boolean) })),
    opps: [...opps.keys()].filter((n) => fk(n).length >= 2).sort((a, b) => fk(b).length - fk(a).length),
    tours: [...tours].map(([n, c]) => ({ n, c })).sort((a, b) => b.c - a.c),
    mine, learn: { ...learn }, today, name,
  };
}
export function dayOf(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const gap = (a, b) => Math.abs(new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 864e5;
// その日の近くでよく当たったデッキほど大きい
const near = (e, date) => (date ? e.dates.reduce((s, d) => s + Math.exp(-gap(d, date) / 30), 0) : 0) + e.c * 0.01;

const HON = /(?:さん|くん|君|ちゃん|氏|選手|プロ)$/;
// 「相手のデッキ＋相手の名前」を分ける
export function splitName(text, ctx, date) {
  let t = clean(text), note = "";
  const out = { w: "", deck: "", opp: "", note: "", gDeck: false, gOpp: false, unk: false, amb: false };
  if (!t) return out;
  let paren = "";
  t = t.replace(/[(「【]([^)」】]*)[)」】]?/g, (_, a) => { if (!paren) paren = a.trim(); else note += ` ${a.trim()}`; return " "; }).replace(/\s+/g, " ").trim();
  if (!t) { t = paren; paren = ""; }
  const starts = [0];
  for (let i = 1; i < t.length; i++) if (/[\s/、,]/.test(t[i - 1]) && !/[\s/、,]/.test(t[i])) starts.push(i);
  let hit = null;
  for (const st of starts) {
    hit = matchDeck(t.slice(st), ctx, date);
    if (hit) {
      const before = t.slice(0, st), after = t.slice(st + hit.len);
      out.deck = hit.n;
      out.gDeck = hit.guess;
      out.unk = hit.unk;
      out.amb = !!hit.amb;
      out.w = t.slice(st, st + hit.len).trim();
      // 「〇〇リペア」のように、知っているデッキの後ろに型の名前が続く時は、相手の名前にしない
      const ext = /^(?:リペア|型|単(?![^\s])|ループ|ワンショット)\s*/.exec(after);
      if (ext && !hit.learned) { out.deck = out.w = `${hit.guess ? out.w : hit.n}${ext[0].trim()}`; out.opp = tidy(after.slice(ext[0].length)) || tidy(before); out.gDeck = out.amb = false; out.unk = true; }
      out.opp = tidy(after) || tidy(before);
      if (tidy(after) && tidy(before)) note += ` ${tidy(before)}`;
      break;
    }
  }
  if (!hit) {
    // 知らないデッキ：知っている相手の名前が後ろにあれば、そこで分ける。空白があれば、その前がデッキ
    const f = fm(t);
    const o = ctx.opps.find((n) => f.s.length > fk(n).length + 1 && f.s.endsWith(fk(n)));
    if (o) {
      const i = f.at[f.s.length - fk(o).length];
      out.deck = tidy(t.slice(0, i));
      out.opp = o;
      out.gOpp = true;
    } else if (starts.length > 1) {
      const ps = t.split(/[\s/、,]+/).filter(Boolean);
      const k = ps.length > 1 && fk(ps[0]).replace(COLOR, "") === "" ? 2 : 1; // 「白緑 〇〇」は2つで1つの名前
      out.deck = ps.slice(0, k).join("");
      out.opp = ps.slice(k).join(" ");
      out.gOpp = !!out.opp;
    } else out.deck = t;
    out.unk = true;
    out.w = out.deck;
  }
  if (paren) { if (!out.opp && paren.length <= 12) { out.opp = paren; out.gOpp = true; } else note += ` ${paren}`; }
  if (out.opp) {
    const o = ctx.opps.find((n) => fk(n) === fk(out.opp));
    if (o) out.opp = o;
    else if (out.opp.length > 14 || /[。、!?]/.test(out.opp)) { note += ` ${out.opp}`; out.opp = ""; }
    else if (!HON.test(out.opp)) out.gOpp = true;
  }
  out.note = note.trim();
  return out;
}
const tidy = (x) => String(x || "").replace(/^[\s:、,/・vV]*(?:vs\.? ?)?/, (a) => (/[a-z]/i.test(a) && !/^vs/i.test(a.trim()) ? a : "")).replace(/^[\s:、,/・-]+|[\s:、,/・-]+$/g, "").trim();

// 文の頭にあるデッキ名：覚えた書き方 → 記録・図鑑・別名と同じ（一番長い物）→ 名前の一部（略した形）
function matchDeck(t, ctx, date) {
  const f = fm(t);
  const s = f.s;
  if (s.length < 2) return null;
  const upto = (n) => (n >= s.length ? t.length : f.at[n]);
  let best = null;
  for (const [raw, n] of Object.entries(ctx.learn || {})) {
    const k = fk(raw);
    if (k.length >= 2 && s.startsWith(k) && (!best || k.length > best.k)) best = { n, k: k.length, len: upto(k.length), guess: k !== fk(n), unk: false };
  }
  if (best) return { ...best, learned: true };
  let full = null;
  for (const e of ctx.decks) for (const k of e.keys) if (k.length >= 2 && s.startsWith(k) && (!full || k.length > full.k)) full = { n: e.n, k: k.length };
  let part = null;
  const rc = s.replace(COLOR, ""), col = s.length - rc.length;
  for (const e of ctx.decks) {
    for (const k of e.keys) {
      let n = 0;
      while (n < s.length && k.includes(s.slice(0, n + 1))) n++;
      const own = n - (n >= col ? col : n); // 色を除いて合った長さ
      const core = coreOf(k), eq = s.slice(0, n) === core;
      if (!(own >= 3 || (eq && own >= 2))) continue;
      const w = near(e, date) + (eq ? 100 : 0);
      if (!part || n > part.k) part = { n: e.n, k: n, w, w2: -1 };
      else if (n === part.k && e.n !== part.n) part = w > part.w ? { n: e.n, k: n, w, w2: part.w } : { ...part, w2: Math.max(part.w2, w) };
    }
  }
  if (full && !(part && part.k > full.k + 1)) return { n: full.n, k: full.k, len: upto(full.k), guess: false, unk: false };
  if (part) return { n: part.n, k: part.k, len: upto(part.k), guess: true, unk: false, amb: part.w2 >= 0 && part.w2 * 3 > part.w }; // amb：ほかにも同じくらい合うデッキがある
  // 色だけ違う（例：記録は「A色の〇〇」、メモは「B色の〇〇」）：書いた名前のまま、分ける所だけ使う
  if (col && rc.length >= 2) {
    let n = 0;
    for (const e of ctx.decks) for (const k of e.keys) { const c = coreOf(k); if (c.length >= 2 && rc.startsWith(c) && c.length > n) n = c.length; }
    if (n) return { n: t.slice(0, upto(col + n)).trim(), k: col + n, len: upto(col + n), guess: false, unk: true };
  }
  return null;
}

// 直す時の候補（書いた字に近い順。空なら、その日の近くでよく当たった順）
export function deckChoices(text, ctx, date, limit = 6) {
  const s = fk(text), c = coreOf(s);
  return ctx.decks
    .map((e) => {
      let sim = 0;
      if (s) for (const k of e.keys) {
        const head = s.slice(0, Math.max(3, k.length));
        sim = Math.max(sim, deckSim(k, head), deckSim(coreOf(k), c.slice(0, Math.max(3, coreOf(k).length))) * 0.9, c.length >= 2 && k.includes(c) ? 0.85 : 0);
      }
      return { n: e.n, v: s ? sim : near(e, date), w: near(e, date) };
    })
    .filter((x) => (s ? x.v >= 0.3 : x.v > 0))
    .sort((a, b) => b.v - a.v || b.w - a.w)
    .slice(0, limit)
    .map((x) => x.n);
}
// 自分のデッキの候補：近い日に使った順
export function mineChoices(ctx, date, limit = 5) {
  const w = new Map();
  for (const [d, n] of ctx.mine) w.set(n, (w.get(n) || 0) + (date ? Math.exp(-gap(d, date) / 7) + 0.0001 : 0.0001) + 0.00001);
  return [...w].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([n]) => n);
}
// 大会名：短く書いた名前（〇〇）を、記録にある名前（〇〇cs）に合わせる
export const tcore = (x) => fk(x).replace(/(?:チャンピオンシップ|championship|cs|杯|かっぷ)$/, "");
export function matchTour(text, ctx) {
  const t = tidy(clean(text)), k = fk(t);
  if (!k) return { n: "", guess: false, known: false, choices: [] };
  const same = ctx.tours.find((x) => fk(x.n) === k);
  const core = ctx.tours.filter((x) => tcore(x.n) === tcore(t));
  const head = tcore(t).length >= 2 ? ctx.tours.filter((x) => fk(x.n).startsWith(tcore(t)) || (fk(x.n).length >= 3 && k.startsWith(fk(x.n)))) : [];
  const choices = [...new Set([...(same ? [same.n] : []), ...core.map((x) => x.n), ...head.map((x) => x.n), t])].slice(0, 6);
  if (same) return { n: same.n, guess: false, known: true, choices };
  const h = core[0] || (head.length === 1 && fk(head[0].n).startsWith(tcore(t)) ? head[0] : null);
  if (h) return { n: h.n, guess: true, known: true, choices };
  return { n: t, guess: false, known: false, choices };
}

// ---- 大会のほかの情報（成績・順位・人数）----
function takeInfo(line) {
  let t = clean(line);
  const o = {};
  const eat = (re, fn) => { t = t.replace(re, (...a) => { fn(...a); return " "; }); };
  eat(/(\d{1,2}) ?勝 ?(\d{1,2}) ?敗(?: ?(\d{1,2}) ?分)?/, (_, w, l) => { o.w = +w; o.l = +l; });
  if (o.w === undefined) eat(/(^|[^\d/])(\d{1,2}) ?[-–] ?(\d{1,2})(?: ?[-–] ?\d{1,2})?(?=$|[^\d/])/, (_, _a, w, l) => { o.w = +w; o.l = +l; });
  eat(/準優勝/, () => { o.rank = 2; });
  if (!o.rank) eat(/優勝/, () => { o.rank = 1; });
  eat(/(?:ベスト|best|top) ?(\d{1,3})/i, (_, n) => { o.rank = o.rank || +n; });
  eat(/(\d{1,3}) ?位(?!決定)/, (_, n) => { o.rank = o.rank || +n; });
  eat(/(?:参加(?:者|人数)?[ :]*)?(\d{1,4}) ?(?:人|名)(?:参加|規模)?/, (_, n) => { o.people = +n; });
  t = t.replace(/予選|本戦|全体|合計|結果|成績|順位|最終|通過|抜け|落ち|敗退|オポ(?:落ち)?|[()\s、,:→。!]/g, "");
  const any = Object.keys(o).length > 0 || /^(?:予選|本戦)?(?:通過|抜け|落ち|敗退)/.test(clean(line));
  return any && !t ? o : null;
}
const MINE = /^(?:使用(?:デッキ|構築)?|自分(?:の?デッキ)?|マイデッキ|デッキ|握り|my ?deck)[ :=→は]+(.+)$|^(.+?)(?:を? ?使用|を?握った|握り)$/i;
const TOUR = /cs(?:$|[^a-z])|杯|カップ|championship|チャンピオンシップ|グランプリ|フェス|大会|公認|gp(?:$|[^a-z])/i;

// ---- 全体 ----
export function parseMemo(text, ctx) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const secs = [];
  let cur = null, blank = false;
  const lost = []; // 使わなかった文
  const open = (raw, date, guess) => {
    cur = { id: nid(), raw, date: date || "", gDate: !!guess, tournament: "", gTour: false, tourRaw: "", myDeck: "", gMine: false, noDeck: false, rank: "", people: "", sum: null, items: [] };
    secs.push(cur);
    return cur;
  };
  const has = () => cur && cur.items.some((x) => x.kind === "m");
  const setTour = (s, x) => { const r = matchTour(x, ctx); s.tournament = r.n; s.gTour = r.guess; s.tourRaw = tidy(clean(x)); };
  const setMine = (s, x, g) => { const h = matchDeck(tidy(x), ctx, s.date); s.myDeck = h && h.len >= tidy(x).length ? h.n : tidy(x); s.gMine = g || !!(h && h.guess); };
  const info = (s, o) => {
    if (o.w !== undefined) s.sum = { w: o.w, l: o.l };
    if (o.rank) s.rank = String(o.rank);
    if (o.people) s.people = String(o.people);
  };
  const raw = (s, line) => s.items.push({ id: nid(), kind: "raw", raw: line.trim() });
  const push = (s, r, line) => {
    s.items.push(toItem(r, line.trim(), ctx, s.date));
  };
  const known = (x) => { const h = matchDeck(tidy(clean(x)), ctx, cur && cur.date); return !!(h && !h.unk && h.len >= tidy(clean(x)).length); };
  // 大会の1行目の残り（大会名・自分のデッキ・成績が続くことがある）
  const head = (s, rest) => {
    let t = rest.trim();
    if (!t) return;
    const i = takeInfo(t);
    if (i) return info(s, i);
    const ps = t.split(/[\s/、]+/).filter(Boolean);
    for (let k = ps.length - 1; k > 0; k--) { const o = takeInfo(ps[k]); if (o) { info(s, o); ps.splice(k, 1); } else break; }
    if (ps.length > 1 && !ctx.tours.some((x) => fk(x.n) === fk(ps.join("")))) {
      const k = ps.findIndex((x, j) => j > 0 && known(x));
      if (k > 0) { setMine(s, ps.slice(k).join(""), false); ps.length = k; }
    }
    setTour(s, ps.join(" "));
  };
  const next = (i) => { for (let j = i + 1; j < lines.length; j++) if (clean(lines[j])) return lines[j]; return ""; };
  const playing = (r) => r && (r.name || r.no !== null) && (r.result && !r.score || r.turn);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], t = clean(line);
    if (!t) { blank = true; continue; }
    const wasBlank = blank;
    blank = false;
    if (/^[-=_―─━~*＊〜]{2,}$/.test(t)) { blank = true; continue; }
    // 日付で始まる行＝次の大会
    const d = takeDate(line, ctx.today);
    if (d) {
      const r = readMatch(d.rest);
      if (playing(r) && /\s/.test(d.rest)) {
        // 「日付 大会 相手のデッキ先⭕」と1行に全部ある形：同じ日・同じ大会なら1つにまとめる
        const [a, ...b] = d.rest.split(" ");
        const n = matchTour(a, ctx).n;
        if (!cur || cur.date !== d.date || cur.tournament !== n) { open(line.trim(), d.date, d.guess); setTour(cur, a); }
        push(cur, readMatch(b.join(" ")), line);
      } else if (playing(r)) { if (!cur || cur.date !== d.date) open(line.trim(), d.date, d.guess); push(cur, r, d.rest); }
      else if (cur && !has() && cur.date === d.date && fk(cur.raw) === fk(line)) continue; // 同じ1行目が2回（メモの題名と本文）
      else { open(line.trim(), d.date, d.guess); head(cur, d.rest); }
      continue;
    }
    let r = readMatch(line);
    const inf = takeInfo(t);
    if (inf && !(r.result && !r.score && r.name)) { if (!cur) open("", "", false); info(cur, inf); continue; }
    const ph = PHASE.exec(t);
    if (ph && !r.name && !r.result && !r.turn && r.no === null) continue; // 見出しだけの行
    // 「1回戦」だけの行や、名前と結果が別の行の形：次の行をつなぐ
    if (r.no !== null && (!r.result || !r.name)) {
      let j = i, s = t, q = r;
      while (j + 1 < lines.length && j - i < 4 && !(q.result && q.name)) {
        const n = clean(lines[j + 1]);
        if (!n || NUM.test(n) || takeDate(lines[j + 1], ctx.today)) break;
        const one = readMatch(lines[j + 1]);
        if (r.name && one.name) break;
        s += ` ${n}`; j++; q = readMatch(s);
      }
      if (q.result && q.name) { if (!cur) open("", "", false); push(cur, q, lines.slice(i, j + 1).map((x) => x.trim()).join(" / ")); i = j; continue; }
    }
    if (r.score && !known(r.name) && r.no === null && !r.turn) r = { ...r, result: null };
    if (playing(r) || (r.result && r.name)) {
      if (!r.name && r.no === null) { // 結果だけの行は、前の試合の続き
        const p = cur && cur.items[cur.items.length - 1];
        if (p && p.kind === "m" && !p.result) { p.result = r.result; p.turn = p.turn || r.turn; p.raw += ` / ${line.trim()}`; continue; }
      }
      if (!cur) open("", "", false);
      push(cur, r, line);
      continue;
    }
    // ここから下は、試合ではない行
    const mine = MINE.exec(t);
    if (mine && (!cur || !cur.myDeck || cur.gMine)) { if (!cur || (wasBlank && has())) open("", "", false); setMine(cur, mine[1] || mine[2], false); continue; }
    const tour = matchTour(t, ctx);
    const nx = next(i), nr = nx ? readMatch(nx) : null, nextPlays = playing(nr) && !!nr.name;
    if (!cur || (wasBlank && !has() && !cur.date && nextPlays) || (has() && (TOUR.test(t) || (tour.known && !known(t)) || (wasBlank && nextPlays && !known(t) && r.no === null)))) {
      open(line.trim(), "", false);
      if (known(t)) setMine(cur, t, true); else head(cur, t);
      continue;
    }
    if (!has()) {
      if (known(t) && !cur.myDeck) { setMine(cur, t, true); continue; }
      if (!cur.tournament) { head(cur, t); continue; }
      if (r.no === null && !cur.myDeck && t.length <= 14 && nextPlays) { setMine(cur, t, true); continue; }
    } else {
      const p = cur.items[cur.items.length - 1];
      if (p && p.kind === "m" && /^[→※*(]|^(?:メモ|反省)[ :]/.test(t)) { p.note = [p.note, t.replace(/^[→※*(]+ ?|[)]$/g, "")].filter(Boolean).join(" "); p.raw += ` / ${line.trim()}`; continue; }
    }
    if (r.no !== null && r.name || (has() && known(r.name))) { push(cur, r, line); continue; } // 勝ち負けの書き忘れ
    raw(cur, line);
  }
  // 試合が1つもないかたまりと、最後の試合の後に続く関係ない文は「使わなかった文」へ（1〜2行なら大会に残して見せる）
  const out = [];
  for (const s of secs) {
    let k = s.items.length;
    while (k > 0 && s.items[k - 1].kind === "raw") k--;
    const tail = s.items.slice(k);
    if (!k) { lost.push([s.raw, ...tail.map((x) => x.raw)].filter(Boolean).join("\n")); continue; }
    if (tail.length > 2) { lost.push(tail.map((x) => x.raw).join("\n")); s.items = s.items.slice(0, k); }
    out.push(s);
  }
  // 同じメモかどうかを見る印（直した後も変わらない）
  for (const s of out) s.key = [s.date, tcore(s.tournament), ...s.items.map((x) => (x.kind === "m" ? `${fk(x.name)}${x.turn}${x.result}` : fk(x.raw)))].join("|");
  return { ...addSecs([], out, ctx), lost };
}
// 前に貼った分に足す。同じメモを2回貼っても1回と数える → { secs, same：足さなかった数 }
export function addSecs(old, add, ctx) {
  const seen = new Set(old.map((s) => s.key)), fresh = [];
  for (const s of add) if (!seen.has(s.key)) { seen.add(s.key); fresh.push(s); }
  const v = [...old, ...fresh].sort((a, b) => ((a.date || "9") < (b.date || "9") ? -1 : (a.date || "9") > (b.date || "9") ? 1 : 0));
  return { secs: old.length ? relearn(v, ctx) : discover(v, ctx), same: add.length - fresh.length, fresh };
}
// 記録にない新しいデッキ：同じ書き出しが2試合以上あれば、そこまでをデッキ名と見る（後ろは相手の名前）
function discover(secs, ctx) {
  const un = secs.flatMap((s) => s.items).filter((x) => x.kind === "m" && x.unk && !x.touched && !x.opp && x.deck);
  const fs = un.map((x) => fm(x.deck));
  un.forEach((x, i) => {
    const a = fs[i].s;
    let best = 0;
    const cnt = new Map();
    fs.forEach((b, j) => {
      if (i === j) return;
      let n = 0;
      while (n < a.length && a[n] === b.s[n]) n++;
      if (n >= 4 && a.slice(0, n).replace(COLOR, "").length >= 2) cnt.set(n, (cnt.get(n) || 0) + 1);
    });
    for (const [n, c] of cnt) if (!best || c > cnt.get(best) || (c === cnt.get(best) && n > best)) best = n;
    if (!best || best >= a.length) return;
    const at = fs[i].at[best];
    x.opp = tidy(x.deck.slice(at));
    x.deck = x.w = tidy(x.deck.slice(0, at));
    x.g = { ...x.g, opp: true };
  });
  return secs;
}
// 読んだ行 → 試合1つ
export function toItem(r, raw, ctx, date) {
  const s = splitName(r.name, ctx, date);
  return {
    id: nid(), kind: "m", raw, name: r.name, w: s.w, deck: s.deck, opp: s.opp, turn: r.turn, result: r.result,
    note: [r.note, s.note].filter(Boolean).join(" "),
    g: { deck: s.gDeck, opp: s.gOpp, result: r.score }, unk: s.unk, amb: s.amb, touched: false,
  };
}
// 名前を1つ直したら、同じ書き方のほかの行（まだ触っていない物）も分け直す
export function relearn(secs, ctx) {
  return discover(secs.map((s) => ({
    ...s,
    items: s.items.map((x) => {
      if (x.kind !== "m" || x.touched || !x.name) return x;
      const n = splitName(x.name, ctx, s.date);
      return n.deck === x.deck && n.opp === x.opp && n.unk === x.unk ? x : { ...x, w: n.w, deck: n.deck, opp: n.opp, unk: n.unk, amb: n.amb, g: { ...x.g, deck: n.gDeck, opp: n.gOpp } };
    }),
  })), ctx);
}

// ---- 入力済みかどうか ----
const sameDeck = (a, b, ctx) => { const x = canonDeck(ctx.name(a)), y = canonDeck(ctx.name(b)); return !x || !y || x === y || deckSim(x, y) >= 0.8; };
const sameTour = (a, b) => { const x = tcore(a || ""), y = tcore(b || ""); return !x || !y || x === y || x.startsWith(y) || y.startsWith(x); };
// → { rows: { 試合の id: 理由 }, secs: { 大会の id: { n: 同じ大会の記録の数, date } } }
export function findDups(secs, matches, ctx) {
  const rows = {}, info = {};
  const by = new Map();
  const put = (day, m) => { if (!by.has(day)) by.set(day, []); by.get(day).push(m); };
  (matches || []).forEach((m) => put(dayOf(m.date), { id: m.id, t: m.tournament, d: m.opponentDeck, r: m.result, u: m.turnOrder, at: m.date, o: m.opponent }));
  for (const s of secs) {
    const mine = s.items.filter((x) => x.kind === "m");
    if (!mine.length || !s.date) continue;
    // その日の同じ大会 → なければ、前後1日で並びがほとんど同じ大会（日付の書き違い）
    const pools = [];
    for (const off of [0, -1, 1]) {
      const day = off ? new Date(new Date(`${s.date}T00:00:00Z`).getTime() + off * 864e5).toISOString().slice(0, 10) : s.date;
      const list = (by.get(day) || []).filter((m) => sameTour(m.t, s.tournament)).sort((a, b) => (a.at < b.at ? -1 : 1));
      if (list.length) pools.push({ off, day, list });
    }
    for (const p of pools) {
      const used = new Set(), hit = {};
      const order = p.list.map((m) => m.r).join() === mine.map((x) => x.result).join() && mine.length >= 3;
      // きっちり合う物から順に、記録1つにつき1試合だけ結び付ける
      for (const lv of [2, 1, 0]) mine.forEach((x, i) => {
        if (hit[x.id]) return;
        const k = p.list.findIndex((m, j) => {
          if (used.has(j) || m.r !== x.result) return false;
          const turn = !m.u || !x.turn || m.u === x.turn;
          if (lv === 2) return turn && canonDeck(ctx.name(m.d)) === canonDeck(ctx.name(x.deck));
          if (lv === 1) return turn && sameDeck(m.d, x.deck, ctx);
          return order && j === i && turn; // 勝ち負けの並びが全部同じ
        });
        if (k >= 0) { used.add(k); hit[x.id] = "in"; }
      });
      const n = Object.keys(hit).length;
      if (p.off && (n < 3 || n < mine.length * 0.8)) continue;
      Object.assign(rows, hit);
      info[s.id] = { n: p.list.length, date: p.off ? p.day : "" };
      if (n) break;
    }
  }
  return { rows, secs: info };
}
export const isOn = (x, dups) => x.kind === "m" && !!x.result && (x.on === undefined ? !dups.rows[x.id] : x.on);
export const secReady = (s) => !!s.date && (!!s.myDeck.trim() || s.noDeck);

// ---- 保存の形 ----
// → { entries（新しい順）, points（変わった時だけ）, rest（まだ入れられない大会）, tours }
export function buildImport(secs, dups, { matches = [], points = [], name = (x) => x, calcPoints } = {}) {
  const perDay = new Map();
  matches.forEach((m) => { const d = dayOf(m.date); perDay.set(d, (perDay.get(d) || 0) + 1); });
  const stamp = Date.now(), rnd = () => Math.random().toString(36).slice(2, 7);
  const entries = [], rest = [];
  let pts = points, tours = 0;
  for (const s of secs) {
    const all = s.items.filter((x) => x.kind === "m");
    const on = all.filter((x) => isOn(x, dups));
    if (!secReady(s)) { if (all.some((x) => !x.result || isOn(x, dups))) rest.push(s); continue; }
    const wait = all.filter((x) => !x.result && x.on !== false);
    if (wait.length) rest.push({ ...s, items: s.items.filter((x) => wait.includes(x)) });
    if (!on.length) continue;
    tours++;
    const base = new Date(`${s.date}T12:00:00`).getTime(), k0 = perDay.get(s.date) || 0;
    const t = s.tournament.trim(), my = name(s.myDeck.trim());
    on.forEach((x, i) => entries.push({
      id: `m_${stamp}_${entries.length}_${rnd()}`,
      opponent: (x.opp || "").trim(), opponentDeck: name((x.deck || "").trim()), myDeck: my, tournament: t,
      turnOrder: x.turn || null, result: x.result, note: (x.note || "").trim(),
      date: new Date(base + (k0 + i) * 1000).toISOString(),
    }));
    perDay.set(s.date, k0 + on.length);
    // 順位・人数（メモにある時だけ）。すでに記録があれば、空いている所だけ埋める
    const rank = parseInt(s.rank, 10), people = parseInt(s.people, 10);
    if (t && rank > 0) {
      const i = pts.findIndex((p) => p.tournament === t && p.date === s.date);
      const old = i >= 0 ? pts[i] : null;
      const c = s.pts > 0 ? { ok: true, points: +s.pts } : calcPoints && people > 0 ? calcPoints(people, rank, true) : null;
      const e = old
        ? { ...old, points: old.points || (c && c.ok ? c.points : 0), rank: old.rank || rank, participants: old.participants || (people > 0 ? people : undefined) }
        : { id: `pt_${stamp}_${rnd()}`, tournament: t, date: s.date, points: c && c.ok ? c.points : 0, rank, deck: my, alwaysReflect: false, participants: people > 0 ? people : undefined, judgeBonus: c && c.ok ? true : undefined };
      pts = old ? pts.map((p, j) => (j === i ? e : p)) : [...pts, e];
    }
  }
  return { entries: entries.sort((a, b) => (a.date < b.date ? 1 : -1)), points: pts === points ? null : pts, rest, tours };
}

// 確かめてほしい所：勝ち負けがない・デッキ名がない・候補がいくつもある・記録にないデッキ
export const needLook = (x) => x.kind === "raw" || !x.result || !x.deck || (!x.touched && (x.unk || x.amb));
