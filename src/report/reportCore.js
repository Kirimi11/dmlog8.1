// 不具合の報告（利用者 → 持ち主と Claude）：送る中身を作る・読む（画面にもサーバーにも手元の道具にも使う。React は使わない）
// 送るのは盤面・直前の操作・処理の途中・デッキのカード名・版・端末の種類・エラーの記録だけ。
// 名前・デッキの名前・合言葉・部屋・引き継ぎコード・戦績・APIキーは入れない（入れる項目を1つずつ書き出す形にして、まるごとは送らない）。
export const REPORT_V = 1;
export const KINDS = [
  ["stuck", "固まった・進まない"],
  ["effect", "効果がちがう・処理されない"],
  ["error", "画面が消えた・エラー"],
  ["view", "表示がおかしい"],
  ["other", "そのほか"],
];
export const kindName = (k) => (KINDS.find((x) => x[0] === k) || ["", "そのほか"])[1];
export const STATES = [
  ["new", "未対応"],
  ["fixed", "直した（反映待ち）"],
  ["live", "反映済み"],
  ["skip", "対応しない"],
];
export const stateName = (k) => (STATES.find((x) => x[0] === k) || ["", k])[1];
export const TEXT_MAX = 300;
export const BOARD_MAX = 300000; // 盤面（字数）の上限
const LOG_MAX = 60;
const STEPS = [8, 4, 2, 1]; // 何手前までの盤面を入れるか（大きすぎたら減らす）

// ---- 人がわかる情報を消す（ひとこと・エラーの文） ----
export function mask(s, max = TEXT_MAX) {
  return String(s == null ? "" : s)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\bhttps?:\/\/\S+/gi, "［リンク］")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "［メール］")
    .replace(/AIza[\w-]{20,}/g, "［鍵］")
    .replace(/(?<![A-Za-z0-9])(?:[2-9A-HJ-NP-Z]{4}[-\s]?){3}[2-9A-HJ-NP-Z]{4}(?![A-Za-z0-9])/gi, (m) => (/\d/.test(m) || /-/.test(m) ? "［コード］" : m)) // 引き継ぎコード（16文字）
    .replace(/(?<!\d)(?:\+81[-\s]?|0)\d{1,4}[-\s]?\d{1,4}[-\s]?\d{3,4}(?!\d)/g, (m) => (m.replace(/\D/g, "").length >= 10 ? "［電話］" : m))
    .trim()
    .slice(0, max);
}
// エラーの記録：住所（URL）は最後のファイル名と行だけにする
export function cleanStack(s) {
  return String(s || "")
    .split("\n")
    .slice(0, 8)
    .map((l) => l.replace(/\b(?:https?|blob|file):\/\/[^\s)]*?([^/\s)?]*)(?:\?[^\s):]*)?((?::\d+){1,2})/g, "$1$2").trim())
    .map((l) => mask(l, 160))
    .filter(Boolean)
    .join("\n");
}
// 端末の種類（くわしい型番や版は送らない）
export function deviceOf(ua = "") {
  const os = /iPhone|iPod/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : "そのほか";
  const br = /Line\//.test(ua) ? "LINE" : /Edg/.test(ua) ? "Edge" : /CriOS|Chrome/.test(ua) ? "Chrome" : /FxiOS|Firefox/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join("・");
}

// ---- 盤面を小さく：同じカードの文（1枚で約1KB）は1回だけ書き、番号で指す ----
const isCard = (v) => typeof v.n === "string" && typeof v.t === "string";
export function pack(value) {
  const table = [];
  const byJson = new Map();
  const byRef = new WeakMap();
  const on = new WeakSet(); // たどっている途中（ぐるぐる回るのを防ぐ）
  const walk = (v, d) => {
    if (v == null || typeof v === "string" || typeof v === "boolean") return v;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "object" || d > 40) return undefined;
    if (v.$$typeof || typeof v.nodeType === "number" || on.has(v)) return undefined; // 画面の部品は入れない
    if (byRef.has(v)) return { $c: byRef.get(v) };
    on.add(v);
    let out;
    if (Array.isArray(v)) out = v.map((x) => { const y = walk(x, d + 1); return y === undefined ? null : y; });
    else if (v instanceof Set) out = { $s: [...v].map((x) => walk(x, d + 1)) };
    else if (v instanceof Map) out = { $m: [...v].map(([a, b]) => [walk(a, d + 1), walk(b, d + 1)]) };
    else {
      out = {};
      for (const k of Object.keys(v)) {
        const y = walk(v[k], d + 1);
        if (y !== undefined) out[k] = y;
      }
      if (isCard(v)) {
        const j = JSON.stringify(out);
        if (!byJson.has(j)) byJson.set(j, table.push(out) - 1);
        byRef.set(v, byJson.get(j));
        out = { $c: byJson.get(j) };
      }
    }
    on.delete(v);
    return out;
  };
  const v = walk(value, 0);
  return { cards: table, v };
}
export function unpack(p) {
  const done = [];
  const walk = (v, d = 0) => {
    if (v == null || typeof v !== "object" || d > 60) return v;
    if (Array.isArray(v)) return v.map((x) => walk(x, d + 1));
    if (Number.isInteger(v.$c)) return card(v.$c, d + 1);
    if (Array.isArray(v.$s)) return new Set(v.$s.map((x) => walk(x, d + 1)));
    if (Array.isArray(v.$m)) return new Map(v.$m.map(([a, b]) => [walk(a, d + 1), walk(b, d + 1)]));
    const o = {};
    for (const k of Object.keys(v)) if (k !== "__proto__") o[k] = walk(v[k], d + 1);
    return o;
  };
  const card = (i, d) => (i in done ? done[i] : (done[i] = walk((p.cards || [])[i], d)));
  return walk(p && p.v);
}

// ---- 報告を作る ----
const lines = (a) => (a || []).slice(-LOG_MAX).map((e) => ({ t: e.turn != null ? e.turn : e.t, l: mask(e.label || e.l || "", 160) }));
const oppOf = (o) => {
  if (!o || typeof o !== "object") return null;
  const { dn, name, room, pid, chat, ...rest } = o; // デッキの名前・部屋などは送らない
  return rest;
};
// src：対戦画面が渡すもの { mode, rows, hist, fx, pend, trig, wait, opp, oppLog, turnOf, phase, reqs, why }
function sceneOf(src, n) {
  const h = src.hist;
  const from = Math.max(0, h.idx - n + 1);
  return {
    mode: src.mode,
    first: h.entries[h.idx].st.first,
    turnOf: src.turnOf || null,
    phase: src.phase || null,
    deck: (src.rows || []).map((r) => ({ n: r.n, q: r.q })),
    // 盤面：古い順。b は、その操作の前に処理の途中だったもの（選ぶ画面・待機中の効果・S・トリガーの宣言）
    steps: h.entries.slice(from, h.idx + 1).map((e) => ({ label: mask(e.label, 160), turn: e.turn, st: e.st, ...("fxB" in e ? { b: { fx: e.fxB || null, pend: e.pdB || [], trig: e.taB || null } } : {}) })),
    now: { fx: src.fx || null, pend: src.pend || [], trig: src.trig || null, wait: src.wait || null, reqs: src.reqs || [], why: (src.why || []).slice(-30).map((y) => ({ t: y.t, q: mask(y.q, 60), by: y.by, ms: y.ms })) /* 12-28：選択を何が決めたか（押した・自動の種類・時間） */ },
    log: lines([...(h.old || []), ...h.entries.slice(0, h.idx + 1)]),
    opp: oppOf(src.opp),
    oppLog: lines(src.oppLog),
  };
}
export function boardString(src, cpuSrc) {
  if (!src || !src.hist) return "";
  for (const n of STEPS) {
    try {
      const s = JSON.stringify(pack({ v: REPORT_V, me: sceneOf(src, n), ...(cpuSrc && cpuSrc.hist ? { cpu: sceneOf(cpuSrc, Math.min(n, 4)) } : {}) }));
      if (s.length <= BOARD_MAX) return s;
    } catch {
      return "";
    }
  }
  // それでも大きければ、CPU側をはずす
  return cpuSrc ? boardString(src, null) : "";
}
export function buildReport({ kind, text, card, src, cpuSrc, withBoard = true, errors = [], ver = "", ua = "", w = 0, h = 0 }) {
  return {
    v: REPORT_V,
    kind: KINDS.some((k) => k[0] === kind) ? kind : "other",
    text: mask(text),
    card: mask(card, 60),
    mode: (src && src.mode) || "app",
    ver: String(ver || "").slice(0, 12),
    dev: deviceOf(ua),
    size: w && h ? `${Math.round(w)}×${Math.round(h)}` : "",
    errors: errors.slice(-3).map((e) => ({ m: mask(e.m, 200), s: cleanStack(e.s), at: e.at || 0 })),
    last: src && src.hist ? lines(src.hist.entries.slice(0, src.hist.idx + 1)).slice(-3).map((x) => x.l) : [],
    board: withBoard ? boardString(src, cpuSrc) : "",
  };
}
// 最近の操作に出てきたカードの名前（新しい順。報告の画面で選べるように）
export function recentCards(src, max = 8) {
  const out = [];
  if (!src || !src.hist) return out;
  const add = (n) => n && !out.includes(n) && out.push(n);
  for (const e of src.hist.entries.slice(0, src.hist.idx + 1).reverse().slice(0, 20)) for (const m of String(e.label).matchAll(/《([^》]{1,60})》/g)) add(m[1]);
  const st = src.hist.entries[src.hist.idx].st;
  for (const id of [...((st.z && st.z.battle) || [])].reverse()) add(st.cards[id] && st.cards[id].up !== false && st.cards[id].n);
  return out.slice(0, max);
}

// ---- 読む：盤面を文字で（持ち主の画面と、Claude が使う tools/report-view.mjs の両方） ----
const ZN = [["hand", "手札"], ["battle", "バトルゾーン"], ["mana", "マナ"], ["shield", "シールド"], ["grave", "墓地"], ["use", "使っている"], ["look", "見ている"], ["hyper", "超次元"], ["gr", "超GR"], ["deck", "山札"]];
export function zoneLines(st) {
  if (!st || !st.z || !st.cards) return [];
  return ZN.filter(([k]) => ((st.z[k] || []).length)).map(([k, l]) => {
    const ids = st.z[k];
    const nm = (id) => { const c = st.cards[id] || {}; return `${c.n || "？"}${c.tap ? "（タップ）" : ""}${k === "battle" && (c.under || []).length ? `（下に${c.under.length}枚）` : ""}${(c.seal || []).length ? "（封印）" : ""}`; };
    return `${l}${ids.length}：${ids.slice(0, k === "deck" ? 5 : 20).map(nm).join("、")}${ids.length > (k === "deck" ? 5 : 20) ? "…" : ""}`;
  });
}
const oppLines = (o) => (!o ? [] : ZN.filter(([k]) => Array.isArray(o[k]) && o[k].length).map(([k, l]) => `${l}${o[k].length}：${o[k].slice(0, 20).map((c) => (c && typeof c === "object" ? `${c.n || "裏向き"}${c.tap ? "（タップ）" : ""}` : typeof c === "string" ? c : "？")).join("、")}`));
export function sceneText(sc) {
  if (!sc || !Array.isArray(sc.steps) || !sc.steps.length) return [];
  const last = sc.steps[sc.steps.length - 1];
  const st = last.st || {};
  const fx = sc.now && sc.now.fx;
  const wait = [...((fx && fx.wait) || []), ...((sc.now && sc.now.pend) || [])].map((e) => e && e.name).filter(Boolean);
  const out = [];
  out.push(["場面", [`${st.turn || 0}ターン目・${sc.first ? "先攻" : "後攻"}${sc.turnOf ? `・${sc.turnOf === "me" ? "自分の番" : "相手の番"}` : ""}`, ...(fx ? [`処理の途中：${fx.name || fx.title || "あり"}`] : []), ...(sc.now && sc.now.trig ? ["S・トリガーなどの宣言を待っている"] : []), ...(sc.now && sc.now.wait ? ["相手の返事を待っている"] : []), ...(wait.length ? [`待機中：${wait.slice(0, 10).join("、")}`] : [])]]);
  out.push(["自分の盤面", zoneLines(st)]);
  const o = oppLines(sc.opp);
  if (o.length) out.push(["相手の盤面（見えている分）", o]);
  out.push(["直前の操作（下が新しい）", (sc.log || []).slice(-12).map((x) => `${x.t || 0}T ${x.l}`)]);
  const why = (sc.now && sc.now.why) || [];
  if (why.length) out.push(["選択を決めた物（下が新しい）", why.slice(-10).map((y) => `${y.q}：${y.by}（出てから${(y.ms / 1000).toFixed(1)}秒）`)]);
  if ((sc.oppLog || []).length) out.push(["相手の操作（下が新しい）", sc.oppLog.slice(-8).map((x) => `${x.t || 0}T ${x.l}`)]);
  return out.map(([h, l]) => [h, l.map((s) => String(s).slice(0, 600))]).filter(([, l]) => l.length);
}
// 報告の場面から対戦画面を始めるための中身（SoloPlay の boot）。back：何手前から
export function bootOf(sc, back = 0) {
  const n = Math.max(0, Math.min(back, sc.steps.length - 1));
  const entries = sc.steps.slice(0, sc.steps.length - n).map((x) => ({ label: x.label, turn: x.turn, st: x.st, at: 0, ...(x.b ? { fxB: x.b.fx, pdB: x.b.pend, taB: x.b.trig } : {}) }));
  // n手前の盤面の「処理の途中」は、その次の操作が覚えている「操作の前」の状態
  const f = n ? sc.steps[sc.steps.length - n].b || {} : sc.now || {};
  const cards = {};
  for (const c of Object.values(entries[entries.length - 1].st.cards || {})) if (c && c.n && c.c && !cards[c.n]) cards[c.n] = c.hp ? c.hp.off || c.c : c.c;
  const rows = (sc.deck || []).map((d) => ({ ...d, c: cards[d.n] || Object.values(cards).find((c) => c.n === d.n) })).filter((d) => d.c);
  return { boot: { entries, fx: f.fx || null, pend: f.pend || [], trig: f.trig || null, opp: sc.opp || null }, rows };
}
