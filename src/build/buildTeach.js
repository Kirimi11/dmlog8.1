// CPUと構築する：組み方の教え（2026-12-26〜。ユーザー「構築の基本とか組み方などをチャットで教えられるようにしたい」）。
// 対戦の教え（cpuThink.js・cpuTalk.js）とは置き場も中身も別。ここは形・保存・文の読み取り・Gemini への頼み方。
// 使う所（候補選び・入れ替え・どの教えを使ったか）は buildTeachUse.js、会話は buildTalk.js。
//
// 教え ＝ { id, at, src（教えた文）, say（覚えたことを一言で）, goal, why, when, except,
//   cond:[場面], not:[例外の場面], eff:[組み方], hard（「絶対」「必ず」）, sure（false＝まだ自信がない）, off（一時的に切っている）, upd }
//   場面   { k:"civ|type|deck|card|race|reg|env", v }   同じ k はどれか1つ、ちがう k は全部合う時。なければ「基本」（どのデッキにも効く）
//   組み方 { a:"n", f, op:">="|"<=", v }       その種類のカードを何枚（4枚ちょうどは 2つに分ける）
//          { a:"lean", f, v:-2..2 }            増やす・減らす（入賞リストの枚数から 1＝3枚、2＝5枚を目安に寄せる）
//          { a:"pair", if:f, f, v }            「これを入れるなら、これも v 枚」
//          { a:"avg", op, v } 平均コスト ／ { a:"colors", op:"<=", v } 色の数 ／ { a:"civmin", v } 使う文明ごとの枚数
//          { a:"kinds", op, v } カードの種類の数 ／ { a:"four", v:1 } なるべく4枚ずつ
//   f      { names, role, cmin, cmax, civ, multi, race, type:"creature|spell", vs（刺さる相手のデッキ。"env"＝環境全体） }
// 置き場：localStorage dmlog_build_teach（書き出し・引き継ぎコードに入る。まとめ方は mergeBuildTeach）
import { termText } from "../termBook.js"; // プレイの用語の意味
import { jsonOf } from "../cpuThink.js"; // くずれた JSON も読む
import { ROLE_LABEL } from "./buildCards.js";

export const TEACH_KEY = "dmlog_build_teach";
export const TEACH_EV = "dmlog-build-teach";
export const HARD = /絶対|必ず|何があっても|どんな時も|禁止/;
const CIVS = ["火", "水", "自然", "光", "闇"];
const MAX = 120;

const ls = () => (typeof localStorage !== "undefined" ? localStorage : null);
export function loadTeach() {
  try {
    const v = JSON.parse((ls() && ls().getItem(TEACH_KEY)) || "null");
    return v && v.v === 1 && Array.isArray(v.items) ? { v: 1, items: v.items.filter((x) => x && x.id), del: v.del || {} } : { v: 1, items: [], del: {} };
  } catch {
    return { v: 1, items: [], del: {} };
  }
}
export function saveTeach(t) {
  const del = Object.fromEntries(Object.entries(t.del || {}).sort((a, b) => b[1] - a[1]).slice(0, 200));
  const out = { v: 1, items: (t.items || []).slice(-MAX), del };
  try {
    if (ls()) ls().setItem(TEACH_KEY, JSON.stringify(out));
    if (typeof window !== "undefined" && window.dispatchEvent) window.dispatchEvent(new Event(TEACH_EV));
  } catch {
    /* 容量いっぱい：今回は覚えられない（画面には出す） */
  }
  return out;
}
export const newTeachId = () => `bt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
// 足す（replace：やめる id）
export function addTeach(list, replace = []) {
  const t = loadTeach();
  const now = Date.now();
  const gone = new Set(replace);
  const add = list.map((x, i) => ({ ...x, id: x.id || newTeachId(), at: x.at || now + i, upd: now }));
  const ids = new Set(add.map((x) => x.id));
  gone.forEach((id) => !ids.has(id) && (t.del[id] = now));
  saveTeach({ ...t, items: [...t.items.filter((x) => !gone.has(x.id) && !ids.has(x.id)), ...add] });
  return add;
}
export function dropTeach(id) {
  const t = loadTeach();
  t.del[id] = Date.now();
  return saveTeach({ ...t, items: t.items.filter((x) => x.id !== id) });
}
export function setTeachOff(id, off) {
  const t = loadTeach();
  return saveTeach({ ...t, items: t.items.map((x) => (x.id === id ? { ...x, off: !!off, upd: Date.now() } : x)) });
}
// 書き出し・引き継ぎの「まとめる」：両方を残す。同じ id は新しいほう、片方で消した物は戻さない
export function mergeBuildTeach(a, b) {
  if (!a || a.v !== 1) return b;
  if (!b || b.v !== 1) return a;
  const del = { ...(a.del || {}) };
  Object.entries(b.del || {}).forEach(([k, v]) => (del[k] = Math.max(del[k] || 0, v)));
  const m = new Map();
  [...(a.items || []), ...(b.items || [])].forEach((x) => {
    const o = m.get(x.id);
    if (!o || (x.upd || x.at || 0) > (o.upd || o.at || 0)) m.set(x.id, x);
  });
  return { v: 1, items: [...m.values()].filter((x) => !(del[x.id] >= (x.upd || x.at || 0))).sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-MAX), del };
}

// ---- 言葉にする ----
const sn = (n) => `《${String(n || "").split("／")[0]}》`;
export function fLabel(f) {
  if (!f) return "カード";
  if (f.names && f.names.length) return f.names.map(sn).join("・");
  const p = [];
  if (f.vs) p.push(f.vs === "env" ? "環境に刺さる" : `${f.vs}に刺さる`);
  if (f.cmin != null && f.cmax != null) p.push(f.cmin === f.cmax ? `${f.cmin}コストの` : `${f.cmin}〜${f.cmax}コストの`);
  else if (f.cmax != null) p.push(`${f.cmax}コスト以下の`);
  else if (f.cmin != null) p.push(`${f.cmin}コスト以上の`);
  if (f.civ) p.push(`${f.civ}の`);
  if (f.multi) p.push(f.multi === "mono" ? "単色の" : "多色の");
  if (f.race) p.push(`${f.race}の`);
  const end = f.role ? (f.role === "def" ? "受け（S・トリガーとブロッカー）" : ROLE_LABEL[f.role]) : f.type === "spell" ? "呪文" : f.type === "creature" ? "クリーチャー" : "カード";
  return (p.join("") + end).replace(/の以下の動き/, "");
}
export function effLabel(e) {
  if (e.a === "n") return e.op === "<=" && e.v === 0 ? `${fLabel(e.f)}は入れない` : `${fLabel(e.f)}を${e.v}枚${e.op === ">=" ? "以上" : "まで"}`;
  if (e.a === "lean") return `${fLabel(e.f)}を${Math.abs(e.v) >= 2 ? "しっかり" : ""}${e.v > 0 ? "多めに" : "少なめに"}`;
  if (e.a === "pair") return `${fLabel(e.if)}を入れるなら、${fLabel(e.f)}も${e.v}枚以上`;
  if (e.a === "avg") return `平均コストは${e.v}${e.op === "<=" ? "以下" : "以上"}`;
  if (e.a === "colors") return `${e.v}色まで`;
  if (e.a === "civmin") return `使う文明はそれぞれ${e.v}枚以上`;
  if (e.a === "kinds") return `カードの種類は${e.v}${e.op === "<=" ? "まで" : "以上"}`;
  if (e.a === "four") return "なるべく4枚ずつ入れる";
  return "";
}
export const effsLabel = (l) => {
  const es = l.eff || [];
  // 「4枚以上」と「4枚まで」は「ちょうど4枚」
  const used = new Set();
  const out = [];
  es.forEach((e, i) => {
    if (used.has(i)) return;
    const j = e.a === "n" ? es.findIndex((x, k) => k > i && x.a === "n" && x.op !== e.op && JSON.stringify(x.f) === JSON.stringify(e.f)) : -1;
    if (j >= 0) {
      used.add(j);
      const lo = Math.min(e.v, es[j].v);
      const hi = Math.max(e.v, es[j].v);
      out.push(`${fLabel(e.f)}を${lo === hi ? lo : `${lo}〜${hi}`}枚`);
    } else out.push(effLabel(e));
  });
  return out.join("、");
};
const condWord = (c) => (c.k === "env" ? `${c.v}が多い環境` : c.k === "civ" ? `${c.v}のデッキ` : c.k === "card" ? `${sn(c.v)}を入れたデッキ` : c.k === "race" ? `${c.v}のデッキ` : c.k === "reg" ? { original: "オリジナル", advance: "アドバンス", zero: "殿堂ゼロ" }[c.v] || c.v : c.v);
export function scopeLabel(l) {
  const c = (l.cond || []).map(condWord);
  const n = (l.not || []).map(condWord);
  return `${c.length ? `${[...new Set(c)].join("・")}の時` : "どのデッキでも"}${n.length ? `（${[...new Set(n)].join("・")}の時は別）` : ""}`;
}
export const teachLabel = (l) => l.say || effsLabel(l) || l.src;
// 一覧の分け方
export const teachGroup = (l) => (!(l.eff || []).length ? "memo" : (l.eff || []).every((e) => (e.f && e.f.names) || (e.if && e.if.names)) && (l.cond || []).every((c) => c.k === "card") ? "card" : (l.cond || []).length ? "part" : "base");
// 組み方の話らしい言葉があるか（あいさつなどを覚えないため）
export const aboutBuild = (t) => /枚|入れ|抜|積|構築|デッキ|カード|コスト|色|文明|マナ|トリガー|受け|攻|守|除去|ドロー|切り札|フィニッシャー|初動|安定|事故|基本|大事|バランス|相性|対策|環境|組/.test(String(t || ""));

// ---- 文を型だけで読む ----
// 使う所：聞き取りの答えの好み・組み方の話かの見分け・数字の下書き。会話の返事と、覚える中身には使わない（12-28。考えるのは Gemini だけ）
const TYPES = [
  ["速攻", /速攻|アグロ|ビート(?:ダウン)?(?:デッキ)?/],
  ["コントロール", /コントロール/],
  ["ランプ", /ランプ|ビッグマナ/],
  ["踏み倒し", /踏み倒し(?:デッキ|型|系)/],
  ["メタビート", /メタビ(?:ート)?/],
  ["中速", /中速|ミッドレンジ/],
  ["ループ", /ループ/],
];
const COLOR = { 赤: "火", 青: "水", 緑: "自然", 白: "光", 黒: "闇" };
const cv = (x) => COLOR[x] || x;
// 種類の言葉（長い物を先に）。値は f
const KINDS = [
  [/(?:S|Ｓ)[・.]?トリガー|トリガー|受け札/g, { role: "trigger" }],
  [/受け(?!取|て|る)|守り|防御/g, { role: "def" }],
  [/初動/g, { role: "early" }],
  [/マナ加速|ブースト|マナを伸ばすカード/g, { role: "boost" }],
  [/ドロー|手札補充|手札を増やすカード|手札交換|サーチ|リソース/g, { role: "draw" }],
  [/除去/g, { role: "removal" }],
  [/ハンデス/g, { role: "handes" }],
  [/ブロッカー/g, { role: "blocker" }],
  [/コスト軽減|軽減/g, { role: "reduce" }],
  [/墓地肥やし/g, { role: "mill" }],
  [/蘇生|リアニメイト/g, { role: "reanim" }],
  [/踏み倒し(?!デッキ|型|系)/g, { role: "cheat" }],
  [/メタ(?:カード|クリーチャー|札|枠)|妨害/g, { role: "lock" }],
  [/切り札|フィニッシャー|フィニッシュ(?:札|カード)?|決め手|勝ち筋/g, { role: "fin" }],
  [/スピードアタッカー|SA(?![A-Z])/g, { role: "speed" }],
  [/多色(?:カード)?|虹/g, { multi: 1 }],
  [/単色(?:カード)?/g, { multi: "mono" }],
  [/軽い(?:カード|クリーチャー|動き|札)?|低コスト/g, { cmax: 3 }],
  [/重い(?:カード|クリーチャー|札)?|高コスト|大型/g, { cmin: 7 }],
  [/クリーチャー/g, { type: "creature" }],
  [/呪文/g, { type: "spell" }],
];
const NUMK = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const toNum = (s) => String(s).normalize("NFKC").replace(/([一二三四五六七八九])(?=色|枚|コスト|種|積)/g, (m) => NUMK[m]).replace(/十(?=枚|種)/g, "10");
const UP = /多め|多く|増や|厚め|厚く|しっかり|たくさん|優先|大事|重視|寄せ|ほしい|欲しい|必要|入れて|入れたほうが|入れた方が|入れるべき|積(?:む|ん|み)|採用|強い|必須|意識|固め/;
const DOWN = /少なめ|少なく|減ら|抑え|絞|いらない|要らない|入れすぎない|入れ過ぎない|控え|弱い|多すぎ|ほどほど|最低限|薄め/;
const ZERO = /入れない|使わない|採用しない|抜(?:く|い|け)|なしで|禁止|入れちゃ(?:だめ|ダメ)|入れるな/;

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MARK = "(?:デッキ|型|系|構築|軸)?(?:を(?:組む|作る|使う)(?:時|とき|なら|場合)|(?:の|な)(?:時|とき|場合)|なら|だったら|では|には|相手(?:に|なら))";

// 場面（〜なら・〜の時・〜が多い環境・〜以外）を抜き出す
function readConds(s0, H) {
  let s = s0;
  const cond = [];
  const not = [];
  const take = (re, make) => {
    s = s.replace(re, (...m) => {
      const c = make(...m);
      if (!c) return m[0];
      const neg = /以外|別|除/.test(m[0]);
      (Array.isArray(c) ? c : [c]).forEach((x) => (neg ? not : cond).push(x));
      return "、";
    });
  };
  // 環境：「速攻が多い環境なら」「環境に速攻が多い時は」
  TYPES.forEach(([v, re]) => take(new RegExp(`(?:環境(?:に|で|が))?(?:${re.source})(?:デッキ)?(?:が|の)(?:多い|流行って(?:い)?る|はやって(?:い)?る|増えて(?:い)?る)(?:環境|時|とき|場合|週)?(?:では|なら|は|の時|に)?`, "g"), () => ({ k: "env", v })));
  // デッキ名
  (H.decks || [])
    .filter((n) => n && n.length >= 3)
    .sort((a, b) => b.length - a.length)
    .forEach((n) => take(new RegExp(`${esc(n)}(?:以外(?:は|なら|では|の時)?|${MARK}(?:は)?|(?:デッキ|型)?は)`, "g"), () => ({ k: "deck", v: n })));
  // 型
  TYPES.forEach(([v, re]) => take(new RegExp(`(?:${re.source})(?:以外(?:は|なら|では|の時)?|${MARK}(?:は)?|(?:デッキ|型)?は)`, "g"), () => ({ k: "type", v })));
  // 文明：「赤緑なら」「火と水のデッキでは」「自然入りなら」
  take(new RegExp(`((?:(?:火|水|自然|光|闇|赤|青|緑|白|黒)(?:単|と|・)?){1,3})(?:文明)?(?:入り|が入る|を使う|を含む|の)?(?:以外(?:は|なら|では)?|${MARK}(?:は)?)`, "g"), (m, a) => [...a.matchAll(/火|水|自然|光|闇|赤|青|緑|白|黒/g)].map((x) => ({ k: "civ", v: cv(x[0]) })));
  // 種族
  (H.races || [])
    .filter((r) => r && r.length >= 3)
    .forEach((r) => s.includes(r) && take(new RegExp(`${esc(r)}(?:以外(?:は|なら|では)?|${MARK}(?:は)?)`, "g"), () => ({ k: "race", v: r })));
  take(/(オリジナル|アドバンス|殿堂ゼロ)(?:なら|では|の時は?|だったら)/g, (m, a) => ({ k: "reg", v: { オリジナル: "original", アドバンス: "advance", 殿堂ゼロ: "zero" }[a] }));
  return { s, cond, not };
}
// 種類の言葉の場所 [{ i, j, f }]
function readSubjects(s, H) {
  const out = [];
  const put = (i, j, f) => {
    if (out.some((x) => i < x.j && j > x.i)) return;
    out.push({ i, j, f });
  };
  for (const m of s.matchAll(/《([^》]+)》/g)) {
    const n = H.name ? H.name(m[1]) : m[1];
    if (n) put(m.index, m.index + m[0].length, { names: [n] });
  }
  for (const m of s.matchAll(/環境(?:のデッキ)?(?:に|で)(?:刺さる|強い|効く)(?:カード|札)?/g)) put(m.index, m.index + m[0].length, { vs: "env" });
  (H.decks || []).forEach((n) => {
    if (!n || n.length < 3) return;
    for (const m of s.matchAll(new RegExp(`${esc(n)}(?:に|への)(?:刺さる|強い|効く|対策(?:の|になる)?)(?:カード|札)?`, "g"))) put(m.index, m.index + m[0].length, { vs: n });
  });
  for (const m of s.matchAll(/(\d+)\s*[〜~～-]\s*(\d+)\s*コスト(?:の?(クリーチャー|呪文|カード))?/g)) put(m.index, m.index + m[0].length, { cmin: +m[1], cmax: +m[2], ...(m[3] === "クリーチャー" ? { type: "creature" } : m[3] === "呪文" ? { type: "spell" } : {}) });
  for (const m of s.matchAll(/(?:コスト\s*(\d+)|(\d+)\s*コスト)\s*(以下|以上|域|帯)?(?:の?(クリーチャー|呪文|カード|初動|ドロー|除去))?/g)) {
    if (/平均$|平均は$/.test(s.slice(0, m.index).trim())) continue;
    const k = +(m[1] || m[2]);
    const f = m[3] === "以下" ? { cmax: k } : m[3] === "以上" ? { cmin: k } : { cmin: k, cmax: k };
    if (m[4] === "クリーチャー") f.type = "creature";
    if (m[4] === "呪文") f.type = "spell";
    if (m[4] === "初動") f.role = "early";
    if (m[4] === "ドロー") f.role = "draw";
    if (m[4] === "除去") f.role = "removal";
    put(m.index, m.index + m[0].length, f);
  }
  for (const m of s.matchAll(/(火|水|自然|光|闇|赤|青|緑|白|黒)(?:文明)?の?(?:カード|マナ|クリーチャー)|(火|水|自然|光|闇)文明/g)) put(m.index, m.index + m[0].length, { civ: cv(m[1] || m[2]) });
  for (const m of s.matchAll(/(赤|青|緑|白|黒)(?=(?:を|は|が)?\d+枚)/g)) put(m.index, m.index + m[0].length, { civ: cv(m[1]) });
  KINDS.forEach(([re, f]) => {
    for (const m of s.matchAll(re)) put(m.index, m.index + m[0].length, { ...f });
  });
  (H.races || []).forEach((r) => {
    if (!r || r.length < 3) return;
    const i = s.indexOf(r);
    if (i >= 0) put(i, i + r.length, { race: r });
  });
  return out.sort((a, b) => a.i - b.i);
}
// 1つの文 → { eff, cond, not }
function readClause(raw, H, prev) {
  const c = readConds(toNum(raw), H);
  let s = c.s;
  const eff = [];
  // 「〜を入れるなら〜も」
  const pm = s.match(/^(.*?)(?:を|が)?(?:\d枚)?(?:入れる|使う|積む|採用する|入る|ある|入って(?:い)?る)(?:なら|時は?|とき(?:は)?|場合は?|デッキ(?:なら|では|には))[、,]?(.*)$/);
  if (pm) {
    const a = readSubjects(pm[1], H).slice(-1)[0];
    const bs = readSubjects(pm[2], H);
    if (a && bs.length) {
      const zero = ZERO.test(pm[2]);
      bs.slice(0, 3).forEach((b) => {
        const q = (pm[2].slice(b.j).match(/^[^《]{0,8}?(\d+)\s*枚/) || [])[1];
        if (zero || DOWN.test(pm[2])) c.cond.push(...(a.f.names ? a.f.names.map((n) => ({ k: "card", v: n })) : [])), eff.push(zero ? { a: "n", f: b.f, op: "<=", v: 0 } : { a: "lean", f: b.f, v: -1 });
        else eff.push({ a: "pair", if: a.f, f: b.f, v: q ? +q : b.f.names ? 2 : 4 });
      });
      return { eff, cond: c.cond, not: c.not };
    }
  }
  // デッキ全体の形
  let m;
  if ((m = s.match(/平均コストは?\s*(\d+(?:\.\d+)?)/))) {
    eff.push({ a: "avg", op: /以上/.test(s) ? ">=" : "<=", v: +m[1] });
    s = s.replace(m[0], " ");
  }
  if ((m = s.match(/(?:各|それぞれの|どの|使う)(?:色|文明)(?:は|を|が|も)?[^\d]{0,8}?(\d+)\s*枚/))) {
    eff.push({ a: "civmin", v: +m[1] });
    s = s.replace(m[0], " ");
  }
  if ((m = s.match(/(?:色|文明)(?:の数)?は(\d)(?:色|つ|文明)(?!以上)|(\d)(?:色|文明)(?:まで|以内|以下|にする|に絞|で組|くらい|が(?:いい|基本))/))) {
    eff.push({ a: "colors", op: "<=", v: +(m[1] || m[2]) });
    s = s.replace(m[0], " ");
  }
  if ((m = s.match(/(\d+)\s*種類?/))) {
    eff.push({ a: "kinds", op: /以上/.test(s) ? ">=" : "<=", v: +m[1] });
    s = s.replace(m[0], " ");
  } else if (/種類(?:を|は)?(?:絞|減ら|少な)/.test(s)) eff.push({ a: "kinds", op: "<=", v: 13 });
  let subs = readSubjects(s, H);
  if (!subs.length && !eff.length && prev && prev.length) subs = prev.map((f) => ({ i: -1, j: 0, f })); // 「でも速攻なら減らす」：前の文の話の続き
  if (!subs.length && /4枚(?:ずつ|積|で入れ|入れる)|4積み/.test(s)) eff.push({ a: "four", v: 1 });
  // ふんわりした言い方（数も種類もない時だけ）
  if (!subs.length && !eff.length) {
    if (/安定|事故(?!っ?た)|回りやす|ブレ/.test(s)) eff.push({ a: "lean", f: { role: "low" }, v: 1 }, { a: "four", v: 1 });
    else if (/息切れ|手札が(?:切れ|なくな|足り)/.test(s)) eff.push({ a: "lean", f: { role: "draw" }, v: 1 });
    else if (/押し切られ|耐え|守(?:り|る)|速攻に(?:負け|弱)/.test(s)) eff.push({ a: "lean", f: { role: "def" }, v: 1 });
    else if (/早く動|先に動|テンポ|出遅れ|最初の動き/.test(s)) eff.push({ a: "lean", f: { role: "early" }, v: 1 });
    else if (/決めきれ|決定力|打点/.test(s)) eff.push({ a: "lean", f: { role: "fin" }, v: 1 });
  }
  // 「AよりB」
  const vm = s.match(/^(.*?)より(?:も)?(.*)$/);
  if (vm && subs.length >= 2 && !/\d+枚より/.test(s)) {
    const k = vm[1].length;
    const a = subs.filter((x) => x.j <= k).slice(-1)[0];
    const b = subs.find((x) => x.i >= k);
    if (a && b) {
      const flip = DOWN.test(vm[2]);
      eff.push({ a: "lean", f: b.f, v: flip ? -1 : 1 }, { a: "lean", f: a.f, v: flip ? 1 : -1 });
      return { eff, cond: c.cond, not: c.not, subs: [b.f] };
    }
  }
  subs.forEach((x, i) => {
    const end = i + 1 < subs.length ? subs[i + 1].i : s.length;
    const seg = s.slice(Math.max(0, x.j), end);
    const all = s.slice(Math.max(0, x.j));
    const n = seg.match(/(\d+)\s*(?:[〜~～-]\s*(\d+))?\s*枚\s*(以上|以下|まで|以内|未満|くらい|ぐらい|ほど|前後|は|から|積|入|必|ある|あれば|欲|ほ)?/) || seg.match(/(\d+)()(積)み/);
    const dn = seg.match(/(?:あと|もう)?(\d+)枚(?:増|減)/);
    if (dn) eff.push({ a: "lean", f: x.f, v: /減/.test(dn[0]) ? (+dn[1] >= 4 ? -2 : -1) : +dn[1] >= 4 ? 2 : 1 });
    else if (n && n[2]) eff.push({ a: "n", f: x.f, op: ">=", v: Math.min(+n[1], +n[2]) }, { a: "n", f: x.f, op: "<=", v: Math.max(+n[1], +n[2]) });
    else if (n) {
      const v = +n[1];
      const w = n[3] || "";
      if (/以下|まで|以内|未満/.test(w) || (/で(?:十分|いい|足りる)|に抑え|だけ/.test(seg.slice(n.index + n[0].length - 1)) && !/以上/.test(seg))) eff.push({ a: "n", f: x.f, op: "<=", v: w === "未満" ? v - 1 : v });
      else if (/くらい|ぐらい|ほど|前後/.test(w)) eff.push({ a: "n", f: x.f, op: ">=", v: Math.max(0, v - 1) }, { a: "n", f: x.f, op: "<=", v: v + 1 });
      else eff.push({ a: "n", f: x.f, op: ">=", v });
    } else {
      // 数がない：向きの言葉（自分のすぐあと。なければ文の最後）
      const w = [seg, all].find((y) => ZERO.test(y) || DOWN.test(y) || UP.test(y));
      if (!w) return;
      if (ZERO.test(w)) eff.push(x.f.names || HARD.test(raw) ? { a: "n", f: x.f, op: "<=", v: 0 } : { a: "lean", f: x.f, v: -2 });
      else {
        const big = /しっかり|たくさん|かなり|とにかく|一番|いちばん|最優先|必須/.test(w);
        eff.push({ a: "lean", f: x.f, v: (DOWN.test(w) ? -1 : 1) * (big ? 2 : 1) });
      }
    }
  });
  return { eff, cond: c.cond, not: c.not, subs: subs.map((x) => x.f) };
}
// 「《X》は4枚積んで」は、《X》を使うデッキの話。どのデッキにも入れる決まりには広げない（そう言われた時は別）
export function nameScope(l, src) {
  if ((l.cond || []).length || /どのデッキ|全部のデッキ|すべてのデッキ|どんなデッキ/.test(src || "")) return l;
  const ns = (l.eff || []).filter((e) => e.f && e.f.names && ((e.a === "n" && e.op === ">=") || (e.a === "lean" && e.v > 0))).flatMap((e) => e.f.names);
  return ns.length ? { ...l, cond: [...new Set(ns)].slice(0, 5).map((v) => ({ k: "card", v })) } : l;
}
// 教えた文 → [教え]（意味が取れなければ eff が空の1つ）。H：{ decks（デッキ名）, races, name(s)（カード名→正式名） }
export function readTeach(text, H = {}) {
  const src = String(text || "").trim().slice(0, 400);
  const hard = HARD.test(src);
  // 理由：「〜から」「〜ので」「〜ため」
  let why = "";
  const wm = src.match(/(?:^|[。、]|なぜなら)([^。、]{3,60}?)(?:から|ので|ため)(?:$|[。、])/);
  if (wm) why = wm[1].trim();
  const body = wm ? src.replace(wm[0], (m) => (/^[。、]/.test(m) ? "。" : "")) : src;
  const parts = (body.trim() ? body : src).split(/。|\n|(?:、|^)?(?:ただし|でも|けど|けれど|ただ)、?/).map((x) => x.trim()).filter((x) => x.length >= 2);
  const out = [];
  let prev = [];
  parts.forEach((p) => {
    const r = readClause(p, H, prev);
    if (r.subs && r.subs.length) prev = r.subs;
    // 「コントロールは別」「速攻の時は例外」：前の教えの例外にする
    if (!r.eff.length && out.length && ((r.cond.length && /別|例外|関係ない|当てはまらない|気にしな/.test(p)) || r.not.length)) {
      const o = out[out.length - 1];
      o.not = [...o.not, ...r.cond, ...r.not];
      o.except = p;
      return;
    }
    if (r.eff.length) out.push({ src, say: "", goal: "", why, when: "", except: "", cond: r.cond, not: r.not, eff: r.eff, hard, sure: true });
  });
  // 同じ場面の物は1つにまとめる（「2コスト8枚、3コスト6枚。」など）
  const m = new Map();
  out.forEach((x) => {
    const k = JSON.stringify([x.cond, x.not]);
    if (m.has(k)) m.get(k).eff.push(...x.eff);
    else m.set(k, x);
  });
  const res = [...m.values()].map((x) => nameScope({ ...x, eff: x.eff.filter((e, i, a) => a.findIndex((y) => JSON.stringify(y) === JSON.stringify(e)) === i).slice(0, 8), say: "" }, src));
  return res.length ? res : [{ src, say: src.slice(0, 60), goal: "", why, when: "", except: "", cond: [], not: [], eff: [], hard, sure: false }];
}

// 教える言い方か（聞き取りの答え・質問と見分ける）
export function looksTeach(t, H = {}) {
  const s = String(t || "").trim();
  if (s.length < 6) return false;
  if (/[?？]$|どう思う|何枚|なぜ|どうして|教えて(?:$|[。?？])/.test(s) && !/てね$/.test(s)) return false;
  if (/基本|いつも|これから|次から|必ず|絶対|大事|セオリー|覚えて|構築(?:の|は|では)|組む(?:時|とき|なら)|べき|ほうがいい|方がいい|目安|鉄則/.test(s)) return true;
  if (/(?:なら|時は|場合は|では|以外は)/.test(s) && /枚|多め|少なめ|増や|減ら|入れ/.test(s)) return true;
  const r = readTeach(s, H)[0];
  return r.eff.some((e) => e.a === "n" && !(e.f && e.f.names)) || r.eff.some((e) => ["avg", "civmin", "kinds", "four", "pair"].includes(e.a));
}
export const looksUndo = (t) => /^(?:やっぱり?|さっきの|今の|いまの|それ)?(?:は|を|の教えは)?(?:取り消し|取消|なし(?:で|に)|忘れて|消して|間違い|まちがい)/.test(String(t || "").trim());
export const looksAsk = (t) => /[?？]$|どう思う|何枚(?:くらい|が|に)?|なぜ|どうして|(?:何|なに)を?(?:覚え|教わ|知って)/.test(String(t || "").trim());

// ---- Gemini ----
export const FORM = [
  "教えの中身（lessons）の書き方：",
  '{"say":"覚えたことを自分の言葉で一言（40字まで）","goal":"何のためか","why":"理由","when":"当てはまる場面（言葉で）","except":"例外（なければ空）","cond":[場面],"not":[例外の場面],"eff":[組み方],"hard":true か false,"sure":true か false,"idea":false}',
  "場面：どのデッキにも言える基本なら cond は空にする。{\"k\":\"civ\",\"v\":\"火|水|自然|光|闇\"}・{\"k\":\"type\",\"v\":\"速攻|中速|コントロール|ランプ|踏み倒し|メタビート|ループ\"}・{\"k\":\"deck\",\"v\":\"デッキ名\"}・{\"k\":\"card\",\"v\":\"カード名\"}（そのカードを入れたデッキ）・{\"k\":\"race\",\"v\":\"種族\"}・{\"k\":\"reg\",\"v\":\"original|advance|zero\"}・{\"k\":\"env\",\"v\":\"速攻\"}（その型が多い環境の時）。",
  '組み方：{"a":"n","f":種類,"op":">="か"<=","v":枚数}、{"a":"lean","f":種類,"v":-2〜2}（数が決まっていない「多め・少なめ・大事」）、{"a":"pair","if":種類,"f":種類,"v":枚数}（これを入れるなら、これも）、{"a":"avg","op":"<=","v":平均コスト}、{"a":"colors","op":"<=","v":色の数}、{"a":"civmin","v":使う文明ごとの最低枚数}、{"a":"kinds","op":"<=","v":種類の数}、{"a":"four","v":1}（なるべく4枚ずつ）。',
  `種類：{"names":[カード名],"role":"${Object.keys(ROLE_LABEL).join("|")}|def","cmin":数,"cmax":数,"civ":"火|水|自然|光|闇","multi":1（多色）か"mono"（単色）,"race":"種族","type":"creature|spell","vs":"刺さってほしい相手のデッキ名か env"}。要る物だけ書く。role は early＝初動、boost＝マナ加速、draw＝ドロー・サーチ、removal＝除去、trigger＝S・トリガー、def＝S・トリガーとブロッカー、lock＝相手の動きを止めるメタカード、cheat＝踏み倒し、fin＝切り札、speed＝出たターンに攻撃、low＝3コスト以下の動き。`,
].join("\n");
const cut = (s, n) => String(s || "").replace(/\s+/g, " ").slice(0, n);
// S：{ deck（いま話しているデッキの説明）, stats（入賞リストの枚数）, chat, rules:[{id,label}], cards:[カードの文], asked（CPUの聞き返し）, slot（CPUが聞いている項目）, names（デッキ名） }
const deckText = (x) => (x.deck ? `いま話しているデッキ：\n${cut(x.deck, 900)}` : "いま話しているデッキはない（一般の話として考える）。");
const draftText = (x) => (x.draft ? `数字の下書き（的外れなら使わない）：${cut(x.draft, 400)}` : "");
// S.items：[{ text, deck, draft }]（たまった言葉をまとめて聞く時。なければ text と S.deck の1つ）
export function teachPrompt(text, S = {}) {
  const items = S.items && S.items.length ? S.items : [{ text, deck: S.deck }];
  const many = items.length > 1;
  return [
    "あなたはデュエル・マスターズのデッキを、プレイヤーと一緒に組む相棒です。プレイヤーが、デッキの組み方の考えを教えたり、相談したりしています。自分の頭で考えて、返事をしてください。",
    many ? `プレイヤーの言葉が${items.length}個たまっています（番号は送った順）。1つずつ別に考え、それぞれに返事をします。` : deckText(items[0]),
    S.stats ? `今週のCS入賞リストの数字（事実。自分の記憶よりこちらを優先する）：\n${cut(S.stats, 1200)}` : "",
    (S.cards || []).length ? `関係するカードの文（書いていない効果を作らない）：\n${S.cards.join("\n")}` : "",
    (S.chat || []).length ? `これまでの会話：\n${S.chat.slice(-8).map((x) => `${x.who === "user" ? "プレイヤー" : "あなた"}：${cut(x.t, 200)}`).join("\n")}` : "",
    (S.rules || []).length ? `今までに教わって覚えていること（id：内容）：\n${S.rules.slice(-30).map((r) => `${r.id}：${cut(r.label, 140)}`).join("\n")}` : "",
    (S.words || []).length ? `プレイヤーの言葉づかい：${S.words.slice(-20).map((x) => `${x.w}＝${x.to}`).join("、")}` : "",
    termText(text, S.words),
    ...(many ? items.map((x, i) => [`【${i + 1}】プレイヤーの言葉：「${cut(x.text, 500)}」`, deckText(x), draftText(x)].filter(Boolean).join("\n")) : [draftText(items[0]), `プレイヤーの言葉：「${cut(items[0].text, 500)}」`]),
    [
      "考え方：",
      "・まず、教え・質問・不満や念押し・ただの話のどれかを決める。質問には理由や数字で答え、lessons には入れない。不満・念押しは、これまでの会話の続きとして読み、もう言われた事を聞き返さない。大きな考え方を、本人が言っていない枚数の決まりに変えない（eff を空にして say に残し、まだ組み方につなげられないと正直に言う）。",
      "・まず、何のためにそう言っているのかを考え、目的・理由・当てはまる場面・例外に分けて受け取る。",
      "・どのデッキにも言える基本か、文明・型・デッキ・カードだけの話かを分ける。1つのデッキの話を全部のデッキの決まりに広げない。",
      "・入賞リストの数字と比べて、自分はどう思うかを言う。賛成ならどこがよいか、気になる所があれば反対の理由を数字かカードの文で具体的に言う。気をつかって何でも賛成しない。反対でも、教わったことは覚える。",
      "・「絶対」「必ず」「禁止」と言われた時だけ hard を true にする。",
      "・前に覚えたことと食いちがう時は、場面で使い分けられないか考える。言い直し・取り消しの時だけ、合わなくなった id を replace に入れる。",
      "・意味が2通り以上に読めて、組むデッキが変わる時だけ、最後に短く1つ聞く（ask）。わかる分は先に答える。",
      "・返事（reply）は、友だちと話すような自然な日本語で2〜4文。決まり文句で始めない。箇条書きや記号の飾りは使わない。カード名は《》で書く。",
    ].join("\n"),
    FORM,
    `答えは JSON だけ：${many ? '{"items":[{"no":番号,' : "{"}` + '"reply":"返事","kind":"teach|question|complaint|talk（教えがまざっていれば teach）","view":"agree|partly|disagree|ask","lessons":[教えの中身（0〜4個）],"replace":["やめる id"],"ask":"聞き返し（なければ空）"' + `${many ? "}]}。全部の番号に1つずつ答える" : "}"}。` + 'プレイヤーが聞いただけのことや、あなたの思いつきを lessons に入れる時は idea を true にする。',
  ].filter(Boolean).join("\n\n");
}
const clean = (x, n) => String(x == null ? "" : x).replace(/[<>\\]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const numOf = (x) => (x !== "" && x != null && Number.isFinite(+x) ? +x : null);
const ROLES = [...Object.keys(ROLE_LABEL), "def"];
export function cleanF(g, H = {}) {
  if (!g || typeof g !== "object") return null;
  const f = {};
  if (Array.isArray(g.names) && g.names.length) {
    f.names = [...new Set(g.names.map((n) => (H.name ? H.name(clean(n, 60).replace(/[《》]/g, "")) : n)).filter(Boolean))].slice(0, 6);
    return f.names.length ? f : null; // 知らないカードの話を、全部のカードの話に広げない
  }
  if (ROLES.includes(g.role)) f.role = g.role;
  if (numOf(g.cmin) != null) f.cmin = numOf(g.cmin);
  if (numOf(g.cmax) != null) f.cmax = numOf(g.cmax);
  if (CIVS.includes(g.civ)) f.civ = g.civ;
  if (g.multi) f.multi = g.multi === "mono" ? "mono" : 1;
  if (g.race && clean(g.race, 20)) f.race = clean(g.race, 20);
  if (g.type === "creature" || g.type === "spell") f.type = g.type;
  if (g.vs && clean(g.vs, 30)) f.vs = clean(g.vs, 30);
  return Object.keys(f).length ? f : null;
}
export function cleanEff(e, H = {}) {
  if (!e || typeof e !== "object") return null;
  const v = numOf(e.v);
  const op = e.op === "<=" ? "<=" : ">=";
  if (e.a === "four") return { a: "four", v: 1 };
  if (v == null) return null;
  const r = (lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  if (e.a === "avg") return { a: "avg", op, v: Math.max(1, Math.min(10, v)) };
  if (e.a === "colors") return { a: "colors", op: "<=", v: r(1, 5) };
  if (e.a === "civmin") return { a: "civmin", v: r(1, 30) };
  if (e.a === "kinds") return { a: "kinds", op, v: r(10, 40) };
  const f = cleanF(e.f, H);
  if (!f) return null;
  if (e.a === "n") return { a: "n", f, op, v: r(0, 40) };
  if (e.a === "lean") return v ? { a: "lean", f, v: Math.max(-2, Math.min(2, v)) } : null;
  if (e.a === "pair") {
    const g = cleanF(e.if, H);
    return g ? { a: "pair", if: g, f, v: r(1, 12) } : null;
  }
  return null;
}
export function cleanConds(list, H = {}) {
  return (Array.isArray(list) ? list : [])
    .map((c) => {
      const v = clean(c && c.v, 60);
      if (!v || !["civ", "type", "deck", "card", "race", "reg", "env"].includes(c.k)) return null;
      if (c.k === "civ" && !CIVS.includes(v)) return null;
      if (c.k === "card") {
        const n = H.name ? H.name(v.replace(/[《》]/g, "")) : v;
        return n ? { k: "card", v: n } : null;
      }
      return { k: c.k, v };
    })
    .filter(Boolean)
    .slice(0, 5);
}
export function parseTeach(raw, H = {}) {
  const j = raw && jsonOf(raw); // くずれた JSON も、読める所まで読む
  const reply = String((j && j.reply) || "").replace(/[<>\\]/g, "").trim().slice(0, 700);
  if (!reply) return null;
  const lessons = (Array.isArray(j.lessons) ? j.lessons : [])
    .slice(0, 4)
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const eff = (Array.isArray(x.eff) ? x.eff : []).map((e) => cleanEff(e, H)).filter(Boolean).slice(0, 8);
      const say = clean(x.say, 80);
      if (!say && !eff.length) return null;
      return { say, goal: clean(x.goal, 80), why: clean(x.why, 100), when: clean(x.when, 80), except: clean(x.except, 80), cond: cleanConds(x.cond, H), not: cleanConds(x.not, H), eff, hard: x.hard === true, sure: x.sure !== false, idea: x.idea === true };
    })
    .filter(Boolean);
  return { reply, kind: String((j && j.kind) || ""), view: ["agree", "partly", "disagree", "ask"].includes(j.view) ? j.view : "", lessons, replace: (Array.isArray(j.replace) ? j.replace : []).map(String).slice(0, 6), ask: clean(j.ask, 120) };
}
