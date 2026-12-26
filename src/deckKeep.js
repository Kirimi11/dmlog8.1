// 最近消したデッキ・デッキの固定（2026-12-26 ユーザー「1245」の4と5）。画面のない所だけ。テストは node tools/deck-keep-test.mjs
// どちらも deck_lists とは別の置き場（端末の localStorage）。書き出し・引き継ぎコードに入り、2つの端末をまとめる時は id ごとに新しいほう。
//
// 最近消したデッキ dmlog_deck_trash ＝ { v:1, items:{ デッキのid: { at（いつ・ミリ秒）, s:"del"（消した。30日は戻せる）|"back"（戻した）|"gone"（完全に消した）, d（デッキの中身。del だけ） } } }
//  ・30日たつと中身だけ消えて "gone" になる。「消した」という印は残すので、古い書き出しやほかの端末とまとめても、消したデッキは戻らない（dropDead）
//  ・消したあとに直されたデッキ（updatedAt が消した時より新しい）は、消さない。戻す時も updatedAt を今にする
// 固定 dmlog_deck_pins ＝ { v:1, items:{ デッキのid: { at, on } } }。固定した順に、一覧の一番上へ（pinSort）
import { deckCount } from "./deckTools.js";

export const TRASH_KEY = "dmlog_deck_trash";
export const PIN_KEY = "dmlog_deck_pins";
export const KEEP_EV = "dmlog-deck-keep";
export const TRASH_DAYS = 30;
const DAY = 86400000;
const MAX = 400; // 印の数（新しい順）

const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const parse = (s) => {
  try {
    const v = typeof s === "string" ? JSON.parse(s) : s;
    return { v: 1, items: isObj(v) && isObj(v.items) ? Object.fromEntries(Object.entries(v.items).filter(([, x]) => isObj(x) && +x.at > 0)) : {} };
  } catch {
    return { v: 1, items: {} };
  }
};
const read = (k) => {
  try {
    return parse(localStorage.getItem(k));
  } catch {
    return parse(null);
  }
};
const write = (k, v) => {
  const e = Object.entries(v.items).sort((a, b) => b[1].at - a[1].at).slice(0, MAX);
  try {
    localStorage.setItem(k, JSON.stringify({ v: 1, items: Object.fromEntries(e) }));
  } catch {
    return false;
  }
  if (typeof window !== "undefined" && window.dispatchEvent && typeof Event !== "undefined") window.dispatchEvent(new Event(KEEP_EV));
  return true;
};

// 30日たった物は、中身を消して印だけにする
export function tidyTrash(v, now = Date.now()) {
  const items = {};
  Object.entries(parse(v).items).forEach(([id, x]) => (items[id] = x.s === "del" && x.d && now - x.at < TRASH_DAYS * DAY ? x : { at: x.at, s: x.s === "back" ? "back" : "gone" }));
  return { v: 1, items };
}
export const loadTrash = (now = Date.now()) => tidyTrash(read(TRASH_KEY), now);
export const saveTrash = (v) => write(TRASH_KEY, v);

// 消した印のあるデッキか（消したあとに直した物は、生きている）
const dead = (d, tr) => {
  const x = d && tr.items[d.id];
  return !!x && x.s !== "back" && (Date.parse(d.updatedAt) || 0) <= x.at;
};
export const dropDead = (list, tr = loadTrash()) => (list || []).filter((d) => !dead(d, tr));

// 画面で消した：前の一覧にあって、次の一覧にないデッキを「最近消したデッキ」へ（空のデッキは、戻す物がないので印だけ）
export function trashRemoved(prev, next, now = Date.now()) {
  const ids = new Set((next || []).map((d) => d && d.id));
  const gone = (prev || []).filter((d) => d && d.id && !ids.has(d.id));
  if (!gone.length) return 0;
  const tr = loadTrash(now);
  gone.forEach((d) => (tr.items[d.id] = deckCount(d) ? { at: now, s: "del", d } : { at: now, s: "gone" }));
  saveTrash(tr);
  return gone.length;
}
// 戻す・ファイルで置きかえる時：一覧に入れるデッキの「消した」印を外す。印のあった物は updatedAt を今にして、ほかの端末でも消えないようにする
export function revive(list, now = Date.now()) {
  const tr = loadTrash(now);
  let n = 0;
  const out = (list || []).map((d) => {
    if (!dead(d, tr)) return d;
    tr.items[d.id] = { at: now, s: "back" };
    n++;
    return { ...d, updatedAt: new Date(now + 1).toISOString() };
  });
  if (n) saveTrash(tr);
  return out;
}
// 完全に消す
export function purgeDeck(id, now = Date.now()) {
  const tr = loadTrash(now);
  tr.items[id] = { at: now, s: "gone" };
  return saveTrash(tr);
}
// 一覧の下に出す物：新しく消した順。left は、あと何日残るか
export function trashList(lists, now = Date.now()) {
  const live = new Set((lists || []).map((d) => d && d.id));
  return Object.entries(loadTrash(now).items)
    .filter(([id, x]) => x.s === "del" && !live.has(id))
    .map(([id, x]) => ({ id, at: x.at, d: x.d, left: Math.max(1, Math.ceil((x.at + TRASH_DAYS * DAY - now) / DAY)) }))
    .sort((a, b) => b.at - a.at);
}
const RANK = { gone: 3, back: 2, del: 1 };
export function mergeTrash(a, b, now = Date.now()) {
  const out = tidyTrash(a, now);
  Object.entries(tidyTrash(b, now).items).forEach(([id, y]) => {
    const x = out.items[id];
    if (!x || y.at > x.at || (y.at === x.at && (RANK[y.s] || 0) > (RANK[x.s] || 0))) out.items[id] = y;
  });
  return out;
}

// ---- 固定 ----
export const loadPins = () => read(PIN_KEY);
export const isPinned = (id, pins = loadPins()) => !!(pins.items[id] && pins.items[id].on);
export function setPinned(id, on, now = Date.now()) {
  const p = loadPins();
  p.items[id] = { at: now, on: !!on };
  return write(PIN_KEY, p);
}
// 固定したデッキを、固定した順に先頭へ。ほかの順はそのまま（保存する一覧の順は変えない：見せる時だけ使う）
export function pinSort(list, pins = loadPins()) {
  const p = (list || []).filter((d) => d && isPinned(d.id, pins)).sort((a, b) => pins.items[a.id].at - pins.items[b.id].at);
  return p.length ? [...p, ...(list || []).filter((d) => !(d && isPinned(d.id, pins)))] : list || [];
}
export function mergePins(a, b) {
  const out = parse(a);
  Object.entries(parse(b).items).forEach(([id, y]) => (!out.items[id] || y.at > out.items[id].at) && (out.items[id] = { at: y.at, on: !!y.on }));
  return out;
}
