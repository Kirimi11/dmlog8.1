// 効果をためるループ（12-25）：1周を証明すると、まだ使っていない効果が1つずつ増えるループの判定
// ユーザー「フォースアゲインの効果を任意の回数ストックした場合、このフォースアゲインをバトルゾーンのクリーチャーに当てることによって、
// バトルゾーンのクリーチャーの出た時の効果を好きな数使える。どのクリーチャーのストックを貯めますかのような確認画面が出るようにしたい」
// 考え方：
//  - 増えた効果の中に「自分のクリーチャーを1体どけて、そのクリーチャーをまた出す」使い方があるか見る（reuseSteps・castReuse・前に1回見せた使い方）
//  - 決めた数だけ、本物の処理で使う。続けて2回、使う前と後で盤面が同じ・増えた効果が同じ・ターンに1度の記録が動かない・相手に何も起きていないなら（sameRun）、
//    残りも同じ結果になるので、かけ算でまとめる（ctrAdd で「このターンに出た数」などの回数も足す）。1つでもちがえば、残りも1回ずつ本物で使う
// SoloPlay.jsx の bulk（まとめて使う）から使う。テストは node tools/loop-stock-test.mjs
import { stockDiff } from "./loopFind.js";

export const PER_MAX = 99999; // 1体に当てる数の上限（入力は5けたまで）
const LIST_CAP = 300; // 「このターンに出たクリーチャー」などの一覧に足す上限（数を条件にするカードは多くても10ほど）

// 手順の見分け（覚えた答えを、次も同じ手順にだけ使う）
export const sgOf = (x) => (x ? [x.k, x.from || "", x.to || "", x.who || "", x.zone || "", x.n || "", x.cond || "", x.text || ""].join("|") : "");

// 「自分のクリーチャーを1体〜する。その後、そのクリーチャーを出す」の手順か（《フォース・アゲイン》）。x：どける手順
// 12-25：「1つ破壊し、墓地から〜を出す」のように、どかしたカード自身を選び直せる形（《アトランティスの海幻》・《聖沌忍法 7r0y》・《深淵なる大地》）も読む。
// 返り値：どかす手順 a に、出し直す手順の条件 back・「こうして破壊したカードが〜なら」backW・ゆるい形か loose を足したもの
const BLINK_TO = ["grave", "hand", "mana", "deck", "shield"];
export function reuseSteps(steps) {
  const l = (steps || []).filter(Boolean);
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    if (a.k !== "pick" || a.from !== "battle" || a.n !== 1 || !a.to || ["battle", "tap", "untap", "sel", "cast", "keep", "mark"].includes(a.to)) continue;
    const rest = l.slice(i + 1), j = rest.findIndex((y) => y.k === "pick" && y.to === "battle" && [y.from, y.from2, y.from3].includes(a.to));
    const b = j < 0 ? null : rest[j];
    if (!b) continue;
    const own = !!(b.onlyMoved || b.only);
    if (!own && (!BLINK_TO.includes(a.to) || (b.f && (b.f.dyn || b.f.loose)) || b.sumOnly)) continue; // 「それよりコストが1多い」などは、同じカードでは出し直せない
    const w = rest.slice(0, j).find((y) => y.k === "if" && y.c && y.c.movedW && !y.c.neg);
    return { ...a, back: b.f || {}, backW: w ? w.c.movedW : null, loose: !own };
  }
  const m = l.find((y) => y.k !== "note"), o = m && m.k === "modes" && !m.rep && (m.n || 1) === 1 ? (m.options || []).findIndex((y) => reuseSteps(y.steps)) : -1; // 「プレイヤーを1人選ぶ」など、先に選ぶ形（《魔龍バベルギヌス》）
  return o < 0 ? null : { ...reuseSteps(m.options[o].steps), mode: o };
}
// x を当てられるか：どかす条件と、出し直す条件の両方に合う。fit(条件, 場所)・word(言葉)・mana（マナの枚数）・cost（x のコスト）・self（効果の持ち主自身）
export function blinkOk(r, { fit, word, mana = 0, cost = 0, self = false }) {
  if (!r) return false;
  const { other, ...f } = r.f || {}, { dynMax, dynMaxAdd, nameThat, other: o2, ...g } = r.back || {};
  if (other && self) return false;
  if (dynMax === "mana" && cost > mana + (r.to === "mana" ? 1 : 0) + (dynMaxAdd || 0)) return false;
  if (dynMax && dynMax !== "mana") return false;
  return fit(f, "battle") && fit(g, r.to) && (!r.backW || word(r.backW));
}
// 「呪文を1枚、コストを支払わずに唱える」で、いま唱えられる呪文に reuseSteps の使い方があるか。
// fits(x, id)：その手順で選べるカードか、spellOf(id)：呪文面の手順 → { x, ids } か null
export function castReuse(steps, z, fits, spellOf) {
  const l = (steps || []).filter(Boolean), x = l.find((y) => y.k !== "finish" && y.k !== "note");
  if (!x || x.k !== "pick" || x.to !== "cast") return null;
  const away = l.some((y) => y.k === "spellto" && y.to && y.to !== "grave"); // 唱えた後、その呪文が墓地に残らない：くり返すには、1周ごとに戻す必要がある
  const pool = [x.from, x.from2, x.from3, x.from4].filter(Boolean).flatMap((k) => (z && z[k]) || []);
  const ids = pool.filter((id) => fits(x, id) && reuseSteps(spellOf(id)));
  return ids.length ? { x, ids, away } : null;
}

// 記録の中の数（「このターンに〜した数」など）を平らにする：{ "castT.n": 3, "b7T.ent#": 2（一覧の長さ） }
const SKIP = new Set(["cards", "z", "turn", "opp"]);
const prim = (l) => l.every((v) => v === null || typeof v !== "object");
export function ctrOf(s) {
  const out = {}, tn = s && s.turn;
  const put = (p, v, d) => {
    if (typeof v === "number") { if (d || /N$|^(?:drawT|discT|brokenMe)$/.test(p)) out[p] = v; } // 一番上の destT: 5 などは「いつ起きたか」（ターンの番号）で、数ではない
    else if (Array.isArray(v)) out[p + (prim(v) || p === "useK.l" ? "#" : "!")] = v.length;
    else if (v && typeof v === "object" && d < 2) {
      if ((typeof v.t === "number" && v.t !== tn) || (typeof v.k === "string" && /^\d+/.test(v.k) && parseInt(v.k, 10) !== tn)) return; // 前のターンの記録
      for (const k of Object.keys(v)) if (k !== "t" && k !== "k") put(`${p}.${k}`, v[k], d + 1);
    }
  };
  for (const k of Object.keys(s || {})) if (!SKIP.has(k)) put(k, s[k], 0);
  return out;
}
export function ctrDiff(a, b) {
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) { const d = ((b || {})[k] || 0) - ((a || {})[k] || 0); if (d) out[k] = d; }
  return out;
}
// 1回分の増え方 d を m 回分足す（s をそのまま書きかえる。中の物は新しく作り直す）
export function ctrAdd(s, d, m) {
  if (!(m > 0)) return s;
  for (const [k, v] of Object.entries(d || {})) {
    const list = k.endsWith("#"), path = k.replace(/[#!]$/, "").split(".");
    if (k.endsWith("!") || v <= 0) continue;
    let o = s;
    for (const p of path.slice(0, -1)) { if (!o[p] || typeof o[p] !== "object") { o = null; break; } o[p] = { ...o[p] }; o = o[p]; }
    if (!o) continue;
    const key = path[path.length - 1];
    if (!list) o[key] = (typeof o[key] === "number" ? o[key] : 0) + v * m;
    else if (Array.isArray(o[key])) { const add = o[key].slice(-v), out = o[key].slice(); for (let i = 0; i < m && out.length < o[key].length + LIST_CAP; i++) out.push(...add); o[key] = out; }
  }
  return s;
}

// 2回続けて使った結果が同じか。snap：{ sig, stk, opp, once:[…], ctr, oth, os, acts }。a→b が1回目、b→c が2回目。key：使った効果、x：当てたクリーチャーの id
// 戻り値：{ ok, gain, ctr, why }
export function sameRun(a, b, c, key, x) {
  const no = (why) => ({ ok: false, why });
  if (!a || !b || !c) return no("まだ1回");
  if (a.sig !== b.sig || b.sig !== c.sig) return no("盤面が変わる");
  if (a.opp !== b.opp || b.opp !== c.opp || a.os !== b.os || b.os !== c.os || a.acts !== b.acts || b.acts !== c.acts) return no("相手に効果がある");
  if (b.oth !== c.oth) return no("ほかのカードの記録が変わる");
  const own = (k) => x != null && String(k).split(/[:=|]/).includes(String(x)); // 出し直したクリーチャー自身の「ターンに1度」は、別のカードになるので新しく使える
  const old = new Set(b.once || []);
  if ((c.once || []).some((k) => !old.has(k) && !own(k))) return no("ターンに使える回数がある");
  const d1 = stockDiff(a.stk, b.stk), d2 = stockDiff(b.stk, c.stk);
  const used = (d) => d.lost.length === 1 && d.lost[0].key === key && d.lost[0].n === 1;
  if (!used(d1) || !used(d2)) return no("待機中の効果の減り方がちがう");
  const srt = (l) => JSON.stringify(l.map((g) => [g.key, g.n]).sort());
  if (srt(d1.gain) !== srt(d2.gain)) return no("増えた効果がちがう");
  const c1 = ctrDiff(a.ctr, b.ctr), c2 = ctrDiff(b.ctr, c.ctr), js = (o) => JSON.stringify(Object.entries(o).sort());
  if (js(c1) !== js(c2)) return no("回数の増え方がちがう");
  if (Object.entries(c2).some(([k, v]) => k.endsWith("!") || v < 0)) return no("このターンの効果が重なる");
  return { ok: true, gain: d2.gain, ctr: c2, why: "" };
}

// 1つ使って盤面が同じに戻り、クリーチャー1体だけが出直した＝「この効果はクリーチャーに当てられる」と1回見せた
// a・b：続いた2つの区切り { sig, stk, ents:{id:出た番号}, names } → { key, x, gain } か null
export function trOf(a, b) {
  if (!a || !b || a.sig !== b.sig || !a.ents || !b.ents || a.busy || b.busy) return null;
  const d = stockDiff(a.stk, b.stk);
  if (d.lost.length !== 1 || d.lost[0].n !== 1) return null;
  const re = Object.keys(b.ents).filter((id) => a.ents[id] !== b.ents[id]);
  return re.length === 1 && a.ents[re[0]] != null ? { key: d.lost[0].key, x: re[0], gain: d.gain } : null;
}
// 1周の中で効果を1体に当てていて、その分（tr.gain）が1周で増えた効果にまるごと残っているなら、「当てる前の効果」が1周ごとに増えるループと同じ。
// → 当てる相手を選び直せる：{ key（当てる効果）, per, rest（ほかに増える効果）} か null
export function convertGain(gain, trs) {
  for (const t of [...(trs || [])].reverse()) {
    if (!t || !t.gain.length || (gain || []).some((g) => g.key === t.key)) continue;
    const have = Object.fromEntries((gain || []).map((g) => [g.key, g.n]));
    if (!t.gain.every((g) => (have[g.key] || 0) >= g.n)) continue;
    const rest = (gain || []).map((g) => { const u = t.gain.find((y) => y.key === g.key); return u ? { ...g, n: g.n - u.n } : g; }).filter((g) => g.n > 0);
    return { key: t.key, per: 1, x: t.x, rest };
  }
  return null;
}

// 1周で「ターンに1回」などを使ったカード（1周の間に出直したカード自身の分は、別のカードとして新しく使えるので除く）→ id の配列
export function onceUsed(a, b) {
  const old = new Set((a && a.once) || []), out = new Set();
  ((b && b.once) || []).forEach((k) => {
    if (old.has(k)) return;
    const id = String(k).split(/[:=|]/).find((p) => b.ents && b.ents[p] != null);
    if (id != null && a.ents && a.ents[id] === b.ents[id]) out.add(id);
  });
  return [...out];
}

// 選んだ数：0〜99999。max があれば合計がそこまで（古いほうを減らさず、いま変えた id を減らす）
export function setCount(cnt, id, n, max = null) {
  const rest = Object.entries(cnt || {}).reduce((t, [k, v]) => t + (k === String(id) ? 0 : v), 0);
  const top = Math.min(PER_MAX, max == null ? PER_MAX : Math.max(0, max - rest));
  const v = Math.max(0, Math.min(top, Math.floor(+n) || 0)), out = { ...(cnt || {}) };
  if (v) out[id] = v; else delete out[id];
  return out;
}
export const sumCount = (cnt) => Object.values(cnt || {}).reduce((t, v) => t + v, 0);
// 決めた数をためるのに要る周の数（1周で per 個ふえる）
export const lapsFor = (total, per) => (per > 0 ? Math.ceil(Math.max(0, total) / per) : 0);

// 待機の一覧から、key の効果を m 個とりのぞく（keyOf：見分け方、cntOf：まとめた数）→ { wait, took }
export function dropStock(wait, key, m, keyOf, cntOf) {
  let left = m;
  const out = [];
  for (const e of wait || []) {
    if (!left || keyOf(e) !== key) { out.push(e); continue; }
    const n = cntOf(e), t = Math.min(n, left);
    left -= t;
    if (n > t) { const { cnt, ...o } = e; out.push(n - t > 1 ? { ...o, cnt: n - t } : o); }
  }
  return { wait: out, took: m - left };
}
// 同じ効果が別々に並んでいるのを「×n」の1つにまとめる（min 個より多い時だけ。順番は、はじめに並んでいた所）
export function packStock(wait, keyOf, cntOf, min = 5) {
  const n = {}, seen = new Set(), key0 = keyOf;
  keyOf = (e) => (e && e.lp ? "lp|" : "") + key0(e); // 12-25：ループの宣言でためた分（lp）と、ふつうに誘発した分は混ぜない（破棄できるのは前者だけ）
  (wait || []).forEach((e) => (n[keyOf(e)] = (n[keyOf(e)] || 0) + cntOf(e)));
  return (wait || []).flatMap((e) => { const k = keyOf(e); if (n[k] < min) return [e]; if (seen.has(k)) return []; seen.add(k); const { cnt, ...o } = e; return [{ ...o, cnt: n[k] }]; });
}
// ループの宣言でためた分（lp）の数と、そこから n 個を捨てた待機。同じ効果でも、印のない分（ふつうに誘発した分・宣言の前からあった分）は減らさない
export const lpCount = (wait, key, keyOf, cntOf) => (wait || []).reduce((t, e) => t + (e && e.lp && keyOf(e) === key ? cntOf(e) : 0), 0);
export function lpDrop(wait, key, n, keyOf, cntOf) {
  let left = Math.max(0, Math.floor(n) || 0);
  const out = [];
  [...(wait || [])].reverse().forEach((e) => {
    const c = e && e.lp && left > 0 && keyOf(e) === key ? cntOf(e) : 0, t = Math.min(c, left);
    if (!t) return void out.unshift(e);
    left -= t;
    if (c > t) { const { cnt, ...o } = e; out.unshift(c - t > 1 ? { ...o, cnt: c - t } : o); }
  });
  return { wait: out, took: Math.max(0, Math.floor(n) || 0) - left };
}
// 相手のバトルゾーンに、自分のカードが出た・離れた・唱えた時に誘発する能力があるか（あれば、まとめずに1回ずつゆっくり使う）
const WATCH = /相手の(?:クリーチャー|エレメント|カード|呪文|タマシード)[^。\n]{0,40}(?:出た|破壊された|離れた|唱えられた|置かれた)時|相手が[^。\n]{0,40}(?:出した|出す|唱えた|召喚した|実行した|使った)時|(?<!この|自分の|自分の他の)(?:クリーチャー|エレメント|カード)が[^。\n]{0,20}(?:出た|破壊された|離れた|置かれた)時/;
export const watches = (text) => WATCH.test(String(text || "").normalize("NFKC"));
