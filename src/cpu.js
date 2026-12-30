// CPU対戦（実験・自分だけ用）：プレーを数えて覚え、CPUがその人に近い手を選ぶ
// 覚える相手：対戦相手（相手のデッキ名ごと）と、自分（自分のデッキ名ごと：一人回し・対戦の自分のプレーをすべて）
// 覚えるもの：マナに置くカード・使うカードとターン・1ターンの中の順番（チャージ→召喚→攻撃など）・ターンごとの攻撃の回数と攻撃先・
//             ブロック・S・トリガー・待機中の効果を処理する順番・効果で選ぶカード
// データはこの端末の localStorage（dmlog_cpu_prof）だけに置く

import { tuneAdd, tk } from "./cpuTune.js"; // 担当 cpureal：デッキごとの調整
import { metaUseFx, metaChargeFx, metaTaught, metaAnswer } from "./cpuMeta.js"; // 担当 cpumeta
import { ideaLinked } from "./cpuIdeas.js"; // 12-28：考え方の教え
import { altLine, altAnswer, loadLessons } from "./cpuLesson.js"; // 担当 cpurl：振り返りの「このターンは〜のほうがよくない？」
import { TEACH_W, leanOf, fromOld, deckFits, HARD, lessonLabel, lessonSub } from "./cpuThink.js"; // 担当 cpurl：教えを目的・理由・場面・例外で持つ
import { parsePolicy, policyFx, policyKey, policyLabel, actLabel, condsIn, condLabel, attrMatch, TAG_LABEL } from "./cpuPolicy.js";
import { mergeCpuAll, cpuUid, mergeDemo, mergeGames, mergePrinc } from "./importMerge.js";
import { askKnown, askKnownNote } from "./cpuAskKnown.js";
import { askCat, askGate, askGameTick, askMute, askUnmute, askMuted, askNoteAnswer, askLabel, isDismissive, askSetCap, askCap, askIsOff, askSetOff } from "./cpuAskLimit.js";
import { parseAskOrder } from "./cpuOrder.js";
import { readAnswer, findCardsIn, aliasOf, REASON_LABEL, POS, exFx, exLabel, spreadLabel } from "./cpuAnswer.js";
import { laterAdd, laterDone, laterHasQk, laterList } from "./cpuLater.js";
import { turnText, actText, markReview } from "./cpuReview.js"; // 担当 cpurl：対戦後の振り返り
import { isCpuQuestion, recallAnswer, recallPresets } from "./cpuRecall.js";
import { demoExOf, demoLabel, reasonEffects, REASON_OPTS } from "./cpuDemo.js";
import { comboChargeFx, comboUseFx, routeKey } from "./cpuCombo.js";
import { civFit } from "./cpuPlan.js";
import { princFx, teachPrinciple, loadGames, loadPrincEdits } from "./cpuPrinciples.js";
import { readReason, isFiller } from "./cpuReason.js";
import { editDeckInfo, loadDeckInfo, mergeDeckInfo } from "./cpuDeck.js";
import { lsSet } from "./lsSafe.js"; // 担当 a21
import { featCharge, featUse, featAtk, featBlk, featAim, rlScore, confOf } from "./cpuRL.js";
export { featTgt, featOrd } from "./cpuRL.js"; // 担当 cpurl（featAtk・featBlk は rlAtk・rlBlk で使う）
export { isCpuQuestion } from "./cpuRecall.js";
export { findCardsIn, cardAttrs, sitOf } from "./cpuAnswer.js";
export { cardTags } from "./cpuPolicy.js";
const KEY = "dmlog_cpu_prof";
// 実験機能・デッキ機能のロックは cpuLock.js（起動時に読む小さなファイル。ここは前と同じ名前で使えるように出し直す）
export { labOn, hashCode, unlockLab, deckOn, markDeckOn, unlockDeck, lockLab } from "./cpuLock.js";
import { mergePlans, plansRaw, PLAN_KEY } from "./cpuDeckPlan.js"; // デッキの方針（書き出し・読み込み）
import { labOn } from "./cpuLock.js"; // 今週のサンプルを読みの候補にするかどうか（knownDecks）

// 自分のすべての対戦（一人回し・対戦・どのデッキでも）のプレーをまとめた記録
export const ALL_ME = "自分：すべての対戦";
const NUMK = ["charge", "atkT", "turnT", "fxFirst", "fxSeen", "pickPref", "combo"];
// a に b を足す（数え）
function addInto(a, b, w = 1) {
  NUMK.forEach((k) => Object.entries(b[k] || {}).forEach(([n, v]) => (a[k][n] = (a[k][n] || 0) + v * w)));
  Object.entries(b.use || {}).forEach(([n, v]) => {
    const u = a.use[n] || (a.use[n] = { c: 0, t: 0 });
    u.c += v.c * w;
    u.t += v.t * w;
  });
  Object.keys(a.order).forEach((k) => (a.order[k] += ((b.order || {})[k] || 0) * w));
  a.atk.pl += ((b.atk || {}).pl || 0) * w;
  a.atk.cr += ((b.atk || {}).cr || 0) * w;
  ["blk", "trig", "myAtk", "decisions", "lines", "games"].forEach((k) => (a[k] += (b[k] || 0) * w));
  Object.entries(b.vs || {}).forEach(([t, v]) => {
    const V = a.vs[t] || (a.vs[t] = { atkT: {}, turnT: {}, blk: 0, games: 0 });
    ["atkT", "turnT"].forEach((k) => Object.entries(v[k] || {}).forEach(([n, x]) => (V[k][n] = (V[k][n] || 0) + x * w)));
    V.blk += (v.blk || 0) * w;
  });
}
export function loadProfiles() {
  let all;
  try {
    all = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
  // 前からある自分の記録を、すべての対戦の記録にまとめる（はじめの1回だけ）
  if (!all[ALL_ME] && Object.values(all).some((p) => p && p.me)) {
    const A = blank(ALL_ME, true);
    Object.values(all).forEach((p) => p && p.me && addInto(A, p));
    all[ALL_ME] = A;
    saveProfiles(all);
  }
  // 記録の見分け（uid）がない古い記録に付ける（ほかの端末とまとめる時に、同じ分を二重に足さないため。importMerge.js）
  const noUid = Object.entries(all).filter(([, p]) => p && typeof p === "object" && !p.uid);
  if (noUid.length) {
    noUid.forEach(([n, p]) => (p.uid = cpuUid(n, p)));
    saveProfiles(all);
  }
  return all;
}
function saveProfiles(p) {
  try {
    lsSet(KEY, JSON.stringify(p), "CPUの学習"); // 担当 a21：いっぱいなら知らせる
  } catch {
    /* 何もしない */
  }
}
export const saveProfilesOf = (p) => saveProfiles(p);
export function deleteProfile(k) {
  const p = loadProfiles();
  delete p[k];
  saveProfiles(p);
}
const blank = (name, me) => ({
  name,
  uid: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), // 記録の見分け（まとめる時用）
  me: !!me,
  games: 0,
  lines: 0,
  charge: {},
  use: {},
  atk: { pl: 0, cr: 0 },
  atkT: {}, // ターンの数字ごとの攻撃の回数
  turnT: {}, // ターンの数字ごとの、そのターンを見た回数
  order: { atkFirst: 0, useFirst: 0, chargeFirst: 0, chargeLater: 0 }, // 1ターンの中の順番
  myAtk: 0,
  blk: 0,
  trig: 0,
  fxFirst: {}, // 待機中の効果で、先に処理した回数（カード名）
  fxSeen: {}, // 待機中の効果に並んだ回数
  pickPref: {}, // 効果で選んだ回数（カード名）
  combo: {}, // 同じターンに「A のあとで B」を使った回数（"A→B"）
  seq: {}, // コンボの並び：1ターンに続けて使ったカード（"A→B→C"：{ c 回数, t ターンの合計, win そのあと2ターン以内に勝った, fin 切り札につながった }。cpuCombo.js）
  vs: {}, // 相手のデッキタイプごとの自分の動き { [タイプ]: { atkT, turnT, blk, games } }
  seenCards: {}, // 相手のデッキで見えたカード（デッキを見分ける用）
  dn: "", // 最後に見たデッキ名（参考）
  decisions: 0,
  dl: null,
  cur: null, // 数えている途中のターン
  notes: { roles: {}, why: {}, free: [], caution: 0, burst: 0, arch: "", policy: [], memo: [], ex: [], later: [], order: [], demo: [] }, // CPUの質問への答え（カードの役わり・理由・メモ）・教えてもらった考え方（policy：条件と行動、memo：読めなかった文）・覚えた例（ex：場面とカードの特徴と判断。似たカード・似た場面にも効く。cpuAnswer.js）
  at: Date.now(),
});
const prof = (all, name, me) => {
  const p = all[name] || (all[name] = blank(name, me));
  // 古い形の記録にも、新しい項目を足す
  const b = blank(name, me);
  Object.keys(b).forEach((k) => p[k] === undefined && (p[k] = b[k]));
  if (me) p.me = true;
  return p;
};
export const meKey = (deck) => `自分：${deck || "デッキ"}`;

// ---- デッキ名ではなく、採用されているカードでデッキを見分ける ----
// デッキの呼び名：枚数の多いカード2種（同じ枚数なら先に書いてあるもの）で「《A》《B》型」
export function deckLabel(cards) {
  const list = (cards || [])
    .map((x, i) => (Array.isArray(x) ? { n: x[0], q: +x[1] || 1, i } : x && typeof x === "object" ? { n: x.n, q: +x.q || 1, i } : { n: x, q: 1, i }))
    .filter((x) => x.n);
  const top = list.sort((a, b) => b.q - a.q || a.i - b.i).slice(0, 2);
  return top.length ? top.map((x) => `《${String(x.n).split("／")[0]}》`).join("") + "型" : "デッキ";
}
// 記録が見ているカード（デッキリスト＋見えたカード）
const cardSet = (p) => new Set([...(p.dl || []).map((x) => (Array.isArray(x) ? x[0] : x && x.n)), ...Object.keys(p.seenCards || {})].filter(Boolean));
// 自分のデッキ（カードの一覧）に合う記録の名前。似ている記録（同じカードが6割以上）があればそれ、なければ新しい名前
export function resolveMeKey(dl) {
  const all = loadProfiles();
  let best = null;
  Object.values(all).forEach((p) => {
    if (!p.me || !p.dl) return;
    const w = similarity(dl, p.dl);
    if (w >= 0.6 && (!best || w > best.w)) best = { k: p.name, w };
  });
  if (best) return best.k;
  let k = `自分：${deckLabel(dl)}`;
  for (let i = 2; all[k] && all[k].dl && similarity(dl, all[k].dl) < 0.6; i++) k = `自分：${deckLabel(dl)}${i}`;
  return k;
}
// 相手のデッキ：見えたカード（とデッキリスト）に合う記録の名前。見えたカードの6割以上が入っている記録があればそれ
export function resolveOppKey(seen, dl) {
  const all = loadProfiles();
  const S = [...new Set([...(seen || []), ...((dl || []).map((x) => (Array.isArray(x) ? x[0] : x)) || [])].filter(Boolean))];
  if (!S.length) return "";
  let best = null;
  Object.values(all).forEach((p) => {
    if (p.me) return;
    const C = cardSet(p);
    if (!C.size) return;
    const hit = S.filter((n) => C.has(n)).length;
    const w = hit / S.length;
    if (w >= 0.6 && (!best || w > best.w)) best = { k: p.name, w };
  });
  if (best) return best.k;
  const base = `相手：${deckLabel(dl && dl.length ? dl : S)}`;
  let k = base;
  for (let i = 2; all[k]; i++) k = base + i;
  return k;
}
// 相手の見えたカードを覚える（デッキを見分ける手がかり）
export function recordSeen(name, names) {
  if (!name || !names || !names.length) return;
  const all = loadProfiles();
  const p = prof(all, name);
  let ch = false;
  names.forEach((n) => {
    if (!p.seenCards[n]) ch = true;
    p.seenCards[n] = Math.max(p.seenCards[n] || 0, 1);
  });
  if (ch) saveProfiles(all);
}

// ログ（{ i, l, t }）を数える。同じ行は二度数えない（seen に覚える）
export function recordLog(name, entries, seen, me = false, oppType = "") {
  if (!name || !entries || !entries.length) return;
  const all = loadProfiles();
  // 自分のプレーは、デッキごとの記録と「すべての対戦」の記録の両方に覚える
  const ok = countLog(all, name, entries, seen, me, oppType);
  const ok2 = me && name !== ALL_ME ? countLog(all, ALL_ME, entries, seen.__all || (seen.__all = new Set()), true, oppType) : false;
  if (ok || ok2) saveProfiles(all);
}
function countLog(all, name, entries, seen, me, oppType) {
  const p = prof(all, name, me);
  const V = oppType ? p.vs[oppType] || (p.vs[oppType] = { atkT: {}, turnT: {}, blk: 0, games: 0 }) : null;
  let n = 0;
  entries.forEach((x) => {
    const k = (x.k || x.i) + "\u0001" + x.l;
    if (seen.has(k)) return;
    seen.add(k);
    const l = String(x.l || "");
    const t = +x.t || 0;
    let m;
    n++;
    const cur = p.cur && p.cur.t === t ? p.cur : (p.cur = { t, ch: -1, use: -1, atk: -1, j: 0, used: [] });
    if (!cur.used) cur.used = [];
    cur.j++;
    if ((m = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) {
      p.charge[m[1]] = (p.charge[m[1]] || 0) + 1;
      if (cur.ch < 0) cur.ch = cur.j;
    } else if ((m = l.match(/^(アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:(?:[^《》]|《[^》]*》)*?で)?(?:使う|唱える|コストを支払わずに召喚)/))) {
      const u = p.use[m[2]] || (p.use[m[2]] = { c: 0, t: 0 });
      u.c++;
      u.t += t;
      if (m[1] === "S・トリガー：") p.trig++;
      else {
        if (cur.use < 0) cur.use = cur.j;
        // カードの組み合わせ：このターンに先に使ったカード → このカード
        cur.used.slice(-4).forEach((a) => a !== m[2] && (p.combo[a + "→" + m[2]] = (p.combo[a + "→" + m[2]] || 0) + 1));
        cur.used.push(m[2]);
      }
    } else if (/》で相手プレイヤー(?:を攻撃|にとどめ)/.test(l) || /》で相手のクリーチャーを攻撃/.test(l)) {
      // とどめ：2ターン以内に使ったコンボの並びは「勝ちにつながった」
      if (/にとどめ/.test(l)) (p.recentSeq || []).forEach((x) => t - x.t <= 2 && p.seq && p.seq[x.k] && (p.seq[x.k].win = (p.seq[x.k].win || 0) + 1));
      if (/クリーチャーを攻撃/.test(l)) p.atk.cr++;
      else p.atk.pl++;
      p.atkT[t] = (p.atkT[t] || 0) + 1;
      if (V) V.atkT[t] = (V.atkT[t] || 0) + 1;
      if (cur.atk < 0) cur.atk = cur.j;
    } else if (/》でブロック/.test(l)) {
      p.blk++;
      if (V) V.blk++;
    }
    else if ((m = l.match(/^(\d+)ターン目を終了/))) {
      const tt = +m[1];
      p.turnT[tt] = (p.turnT[tt] || 0) + 1;
      if (V) V.turnT[tt] = (V.turnT[tt] || 0) + 1;
      // このターンの順番：攻撃と召喚のどちらが先か、チャージは召喚の前か
      if (cur.atk > 0 && cur.use > 0) cur.atk < cur.use ? p.order.atkFirst++ : p.order.useFirst++;
      if (cur.ch > 0 && cur.use > 0) cur.ch < cur.use ? p.order.chargeFirst++ : p.order.chargeLater++;
      addSeqs(p, cur.used, tt);
      p.cur = null;
    }
  });
  if (!n) return false;
  p.lines += n;
  p.at = Date.now();
  return true;
}
// コンボの並び：このターンに続けて使ったカード（2〜4枚の並び）を数える。切り札（役わり fin）を使ったら、2ターン以内の並びに「切り札につながった」
export function addSeqs(p, used, t, w = 1) {
  if (!p.seq) p.seq = {};
  const u = (used || []).filter(Boolean);
  const roles = (p.notes && p.notes.roles) || {};
  if (u.some((n) => roles[n] === "fin")) (p.recentSeq || []).forEach((x) => t - x.t <= 2 && p.seq[x.k] && (p.seq[x.k].fin = (p.seq[x.k].fin || 0) + 1));
  const ks = new Set();
  for (let len = 2; len <= 4; len++) for (let i = 0; i + len <= u.length; i++) ks.add(u.slice(i, i + len).join("→"));
  ks.forEach((k) => {
    const o = p.seq[k] || (p.seq[k] = { c: 0, t: 0, win: 0, fin: 0 });
    o.c += w;
    o.t += t * w;
  });
  p.recentSeq = [...(p.recentSeq || []).filter((x) => t - x.t <= 2), ...[...ks].map((k) => ({ k, t }))].slice(-30);
  // 多すぎるときは、回数の少ないものから消す
  const ents = Object.entries(p.seq);
  if (ents.length > 240) ents.sort((a, b) => a[1].c - b[1].c).slice(0, ents.length - 200).forEach(([k]) => delete p.seq[k]);
}
export const recordOppLog = (name, entries, seen) => recordLog(name, entries, seen, false);
// 待機中の効果を、どれから処理したか
export function recordFxOrder(name, chosen, others) {
  if (!name || !chosen) return;
  const all = loadProfiles();
  [...new Set([name, ALL_ME])].forEach((k) => {
    const p = prof(all, k, true);
    p.fxFirst[chosen] = (p.fxFirst[chosen] || 0) + 1;
    [chosen, ...others].forEach((n) => (p.fxSeen[n] = (p.fxSeen[n] || 0) + 1));
    p.decisions++;
  });
  saveProfiles(all);
}
// 効果で選んだカード
export function recordPick(name, names) {
  if (!name || !names || !names.length) return;
  const all = loadProfiles();
  [...new Set([name, ALL_ME])].forEach((k) => {
    const p = prof(all, k, true);
    names.forEach((n) => (p.pickPref[n] = (p.pickPref[n] || 0) + 1));
    p.decisions++;
  });
  saveProfiles(all);
}
// 自分が攻撃した回数（相手のブロックの割合を出す用）
export function recordMyAttack(name) {
  if (!name) return;
  const all = loadProfiles();
  prof(all, name).myAtk++;
  saveProfiles(all);
}
export function recordOppDeck(name, dl, me = false, dn = "") {
  if (!name || !Array.isArray(dl) || !dl.length) return;
  const all = loadProfiles();
  const p = prof(all, name, me);
  if (JSON.stringify(p.dl) === JSON.stringify(dl) && (!dn || p.dn === dn)) return;
  p.dl = dl;
  if (dn) p.dn = String(dn).slice(0, 60);
  saveProfiles(all);
}
export function recordGame(name, me = false, dl = null) {
  if (!name) return;
  const all = loadProfiles();
  const p = prof(all, name, me);
  p.games++;
  if (dl) p.dl = dl;
  if (me && name !== ALL_ME) prof(all, ALL_ME, true).games++;
  saveProfiles(all);
}

// ---- 成長度（レベル） ----
const total = (o) => Object.values(o || {}).reduce((a, b) => a + (typeof b === "number" ? b : b.c || 0), 0);
// 項目ごとの覚えた量（0〜100）
export function skills(p) {
  if (!p) return [];
  const sat = (x, k) => Math.round(100 * (1 - Math.exp(-(+x || 0) / k))) || 0;
  const turns = total(p.turnT);
  const o = p.order || {};
  const ord = (+o.atkFirst || 0) + (+o.useFirst || 0) + (+o.chargeFirst || 0) + (+o.chargeLater || 0);
  return [
    { k: "mana", label: "マナの置き方", v: sat(total(p.charge), 25) },
    { k: "use", label: "カードを使う順・ターン", v: sat(total(p.use), 40) },
    { k: "order", label: "1ターンの動きの順番", v: sat(ord, 15) },
    { k: "atk", label: "攻撃のタイミング・攻撃先", v: sat(((p.atk && p.atk.pl) || 0) + ((p.atk && p.atk.cr) || 0) + turns * 0.5, 30) },
    { k: "fx", label: "効果の処理順・選び方", v: sat(total(p.fxFirst) + total(p.pickPref), 20) },
    { k: "combo", label: "カードの組み合わせ", v: sat(total(p.combo), 20) },
    { k: "vs", label: "相手のデッキへの対応", v: sat(Object.values(p.vs || {}).reduce((a, v) => a + total(v.turnT), 0), 20) },
  ];
}
// 経験値とレベル（1〜99）。レベルが上がるほど次まで多く必要
export function levelOf(p) {
  if (!p) return { lv: 1, xp: 0, cur: 0, next: 10, title: "見習い" };
  const xp = Math.round(p.lines + (p.decisions || 0) * 3 + p.games * 25);
  const need = (lv) => Math.round(10 * (lv - 1) ** 1.7);
  let lv = 1;
  while (lv < 99 && xp >= need(lv + 1)) lv++;
  const titles = [
    [1, "見習い"],
    [5, "かけだし"],
    [10, "まねっこ"],
    [20, "そっくりさん"],
    [35, "うりふたつ"],
    [50, "分身"],
    [75, "もう一人の自分"],
  ];
  const title = titles.filter(([l]) => lv >= l).pop()[1];
  return { lv, xp, cur: xp - need(lv), next: need(lv + 1) - need(lv), title };
}

// ---- 手の選び方（プロフィールがなければ、ふつうの考え方だけで選ぶ） ----
// マナに置くカード：その人がよくマナに置くカードほど選びやすく、よく早く使うカードは置きにくい
// ctx：今の盤面（turn・hand・mana・shield・oshield・ohand・board・oboard・oblk・lethal・obig、pol＝最新の方針）。教えてもらった方針は条件を満たすときだけ効く
// デッキごとに教えた動き方（デッキ一覧の「CPUへの動き方」。cpuDeck.js の understandDeck → deckCtx の pol・ex）は、そのデッキを使う時だけ足す（同じ条件・同じ種類なら、デッキのほうを使う）
const polOf = (p, ctx) => {
  const base = (ctx && ctx.pol) || (p && p.notes && p.notes.policy) || [];
  const dp = (ctx && ctx.deck && ctx.deck.pol) || [];
  if (!dp.length) return base;
  const m = new Map();
  [...base, ...dp].forEach((x) => x && x.act && m.set(policyKey(x), x));
  return [...m.values()];
};
export const policyNow = (p, ctx) => policyFx(polOf(p, ctx), ctx || null);
const exOf = (p, ctx) => {
  const base = (ctx && ctx.ex) || (p && p.notes && p.notes.ex) || [];
  const de = (ctx && ctx.deck && ctx.deck.ex) || [];
  return de.length ? [...base, ...de] : base;
};
// マナに置くカードの候補を、点の高い順に { c, s } で返す（CPUが「この中から選んだ」と質問するのにも使う）
export function rankCharge(cands, p, turn, ctx = null) {
  if (!cands.length) return [];
  const pf = policyNow(p, ctx);
  const ch = (p && p.charge) || {};
  const us = (p && p.use) || {};
  const taught = {}; // 教えで足した点（先読みの候補を選ぶ時に、教えで下がったカードも比べられるように）
  const score = (c) => {
    let s = 0;
    s += 3 * (ch[c.n] || 0);
    const u = us[c.n];
    if (u && u.c) s -= 2 * u.c * (u.t / u.c <= turn + 2 ? 1.5 : 0.5);
    s += baseCharge(c, cands, turn, ctx, rl);
    s += (ROLE_CH[rl(c.n)] || 0) * tk(ctx, "cRole", 1); // 答えてもらった役わり（なければデッキの理解の役わり）
    if (rl(c.n) === "boost" && ((ctx && ctx.mana) != null ? ctx.mana : turn) < 7) s -= 1.5; // マナ加速は使うと得（マナが少ないうち）。マナに置かない
    s += comboChargeFx(ctx && ctx.combo, c) * tk(ctx, "cCombo", 1); // コンボのパーツは置かない（cpuCombo.js）
    // 使う予定のターン（デッキに教えた「3ターン目に《A》」など）がまだ来ていないカードは置かない（同じカードが2枚あれば少しだけ）
    {
      const wt = ctx && ctx.deck && ctx.deck.want && ctx.deck.want[c.n];
      if (wt && wt >= ((ctx && ctx.turn) || turn)) s -= c.dup > 0 ? 2 : 8;
    }
    // 教えてもらった方針：多色・大きいカード・同じカードが多いもの・呪文/クリーチャーをマナに。切り札・優先して使う種類は置きにくく
    const tg = c.tags || {};
    const sT = s;
    const K = pf.chargeKind;
    if (K.multi && c.multi) s += 4 * K.multi;
    if (K.big) s += 0.8 * (c.cost || 0) * K.big;
    if (K.dup && c.dup > 0) s += 3 * K.dup;
    if (K.spell && tg.spell) s += 3 * K.spell;
    if (K.creature && tg.creature) s += 3 * K.creature;
    Object.entries(pf.pre).forEach(([t, w]) => tg[t] && (s -= 2 * w));
    if (pf.fin === "keep" && roleOf(p, c.n) === "fin") s -= 4;
    if (pf.card[c.n] === "use") s -= 4;
    if (pf.card[c.n] === "mana") s += 6;
    if (pf.card[c.n] === "nomana") s -= 5;
    // 担当 cpurl：カード名のない教え（「火文明のカードはマナに置かない」「4コスト以下のクリーチャーを先に出す」など。方針 attr）
    (pf.attr || []).forEach((a) => attrMatch(a.f, c) && (s += a.v === "mana" ? 6 * a.w : a.v === "nomana" ? -5 * a.w : a.v === "pre" ? -3 * a.w : 0));
    s += 2.5 * leanOf(ctx && ctx.les, "charge", c, ctx, rl).v; // 担当 cpurl：場面で効き目が変わる教え（cpuThink.js）
    taught[c.id != null ? c.id : c.n] = s - sT;
    // 先読みの計画（cpuPlan.js）：計画でマナに置くカードを選び、計画で使うカード・切り札は置かない
    const pl = ctx && ctx.plan;
    if (pl) {
      const pw = pl.w || 1;
      if (pl.charge === c.n) s += tk(ctx, "cPlan", 6) * pw;
      else if (pl.keep && pl.keep[c.n]) s -= tk(ctx, "cKeep", 3) * pw;
      // 多色はタップしてマナに置く：このターンに使う予定のマナが足りなくなるなら置きにくく
      const st0 = pl.steps && pl.steps[0];
      if (c.multi && st0 && st0.turn === ((ctx && ctx.turn) || turn) && ctx.free != null && (st0.used || 0) > ctx.free) s -= 5 * pw;
    }
    // 覚えた例：同じカード・似たカード（役わり・コスト・文明）・似た場面ほど強く
    s += 4 * exFx(ex, "charge", c, { ...(ctx || {}), turn: (ctx && ctx.turn) || turn }, rf);
    s += metaChargeFx(ctx && ctx.meta, c, rl(c.n), metaTaught(pf, ex, c.n), cands, ctx) * tk(ctx, "cMeta", 1); // 担当 cpumeta：今の相手に刺さるメタカードはマナに置かない
    return s + Math.random() * 0.8;
  };
  const ex = exOf(p, ctx);
  const rf = (n) => roleOf(p, n);
  const rl = (n) => roleOf(p, n) || deckRole(ctx, n);
  const res = cands.map((c) => ({ c, s: Math.round(score(c) * 10) / 10 }));
  res.forEach((x) => (x.tl = taught[x.c.id != null ? x.c.id : x.c.n] || 0));
  // 担当 cpurl：AI（学習したモデル）の点を足す。教えたことが関係する判断では足さない（rlGate）
  // 先読みの計画は自動なので AI の点も足す（計画の点のほうが大きい）。「先を考えて」などと教えて計画を強めたときは足さない
  if (ctx && ctx.rl && cands.length > 1 && !(ctx.plan && ctx.plan.charge && pf.plan > 0) && !rlGate("charge", cands, p, ctx, pf, ex)) rlAdd("charge", res, ctx, (c) => featCharge(c, ctx));
  if (ctx && ctx.tune) res.forEach((x) => !x.tl && (x.s += tuneAdd(ctx, "c", x.c.n))); // 担当 cpureal：デッキごとの調整（教えのあるカードには足さない）
  return res.sort((a, b) => b.s - a.s);
}
// 担当 cpurl：攻撃する確率に AI の点を足す（pr：ふつうの考え方の確率、edge：attackEdge）。
// とどめ・全員で攻撃・負けるだけの攻撃・教えた方針や覚えた例があるときは足さない。返り値 { pr, f, d }（f・d は AI を使ったときだけ）
export function rlAtk(p, ctx, a, edge, pr) {
  if (!ctx || !ctx.rl || ctx.lethal || pr <= 0 || suicideAtk(ctx, a.p || 0) || rlGate("atk", [], p, ctx)) return { pr };
  const f = featAtk(a, ctx, edge);
  const d = rlScore(ctx.rl, "atk", f) + tuneAdd(ctx, "g", "atk") + tk(ctx, "gAtk", 0);
  return { pr: Math.max(0, Math.min(1, pr + d)), f, d };
}
// ブロックする確率に AI の点を足す（e：blockEdge）。かならず止める時（とどめ・次がとどめ）・勝てるブロック・教えた方針があるときは足さない
export function rlBlk(p, ctx, a, e, pr) {
  if (!ctx || !ctx.rl || e >= 1 || (a.bp || 0) > (a.ap || 0) || rlGate("blk", [], p, ctx)) return { pr };
  const f = featBlk(a, ctx);
  const d = rlScore(ctx.rl, "blk", f) + tuneAdd(ctx, "g", "blk") + tk(ctx, "gBlk", 0);
  return { pr: Math.max(0, Math.min(1, pr + d)), f, d };
}
// クリーチャーを攻撃する確率（プレイヤーのかわりに）に AI の点を足す（t：倒せる相手のクリーチャー、a：攻撃するクリーチャー）
export function rlAim(p, ctx, t, a, pr) {
  if (!ctx || !ctx.rl || ctx.lethal || rlGate("atk", [], p, ctx)) return { pr };
  const f = featAim(t, a, ctx);
  const d = rlScore(ctx.rl, "aim", f) + tuneAdd(ctx, "g", "aim") + tk(ctx, "gAim", 0);
  return { pr: Math.max(0, Math.min(1, pr + d)), f, d };
}
// 担当 cpurl：教えたこと（チャットの方針・カードの指示・覚えた例・お手本・答えた役わり・デッキごとの教え・使う予定のターン）が
// この判断の候補に関係するか。関係するなら AI の点は足さない（教えたことを優先する）
export function rlGate(kind, cands, p, ctx, pf, ex) {
  pf = pf || policyNow(p, ctx);
  ex = ex || exOf(p, ctx);
  if (kind === "atk") return !!(pf.no || pf.all || pf.atk || pf.aim || exFx(ex, "atk", null, ctx) || exFx(ex, "aim", null, ctx));
  if (kind === "blk") return !!(pf.blk || exFx(ex, "blk", null, ctx));
  if (Object.keys(pf.pre || {}).length || pf.fin) return true;
  if (kind === "charge") {
    const K = pf.chargeKind || {};
    if (Object.values(K).some((x) => x)) return true;
  } else if (Object.keys(pf.avoid || {}).length || pf.removal) return true;
  const dk = ctx && ctx.deck;
  return cands.some((c) => pf.card[c.n] || (pf.attr || []).some((a) => attrMatch(a.f, c)) || roleOf(p, c.n) || (dk && dk.want && dk.want[c.n]) || exFx(ex, kind, c, { ...(ctx || {}), turn: ctx && ctx.turn }, (n) => roleOf(p, n)) || metaTaught(pf, ex, c.n));
}
// 担当 cpurl（2026-12-24）：前は教えたことが関係する判断では先読みを止めていて、教えが絶対の決まりになっていた。
// いまは「絶対・必ず」と言われた教え・このターンに使うと決めたカードの時だけ止め、ほかは寄せる点（teachPrior）にして先読みの勝率と比べる
// noPlan：デッキの回し方（使う予定のターン）は「絶対」に数えない（自己対戦の振り返り）
export function teachHard(kind, cands, p, ctx, noPlan = false) {
  const pol = polOf(p, ctx).filter((x) => HARD.test(x.text || ""));
  const dk = (ctx && ctx.deck) || {};
  const turn = (ctx && ctx.turn) || 0;
  const want = kind === "atk" || noPlan ? {} : Object.fromEntries(Object.entries(dk.want || {}).filter(([, t]) => t === turn));
  if (rlGate(kind, cands, null, { ...(ctx || {}), pol, ex: [], deck: { want } })) return true;
  const a = kind === "atk" ? ["atk", "cr"] : [kind];
  const les = ((ctx && ctx.les) || []).filter((l) => l.hard);
  return les.length > 0 && (kind === "atk" ? a.some((k) => leanOf(les, k, null, ctx).v) : cands.some((c) => leanOf(les, kind, c, ctx, (n) => roleOf(p, n)).v));
}
// 候補ひとつへの、教えの寄せ方（-2〜2）と、もとになった教え。
// kind：charge・use（c＝カード。null は「今は使わない」）・atk（c＝{ to: "pl"|"cr"|"", p, blocker }）
export function teachPrior(kind, c, p, ctx, pf) {
  pf = pf || policyNow(p, ctx);
  const ex = exOf(p, ctx);
  const rf = (n) => roleOf(p, n);
  let v = 0;
  let why = "";
  const say = (x, t) => {
    if (Math.abs(x) > Math.abs(v) || !why) why = t || why;
    v += x;
  };
  const les = ctx && ctx.les;
  if (kind === "atk") {
    if (!c || !c.to) return { v: 0, why: "" };
    if (pf.no) say(-1.5, "攻撃しない");
    else if (pf.atk) say(Math.max(-1.5, Math.min(1.5, pf.atk * 3)), pf.atk > 0 ? "強気に攻める" : "攻撃は慎重にする");
    if (pf.aim) say(pf.aim === c.to ? 0.8 : -0.5, pf.aim === "cr" ? "クリーチャーを狙う" : "シールドを狙う");
    const e = exFx(ex, "atk", null, ctx) * 0.6 + (c.to === "cr" ? 1 : -1) * exFx(ex, "aim", null, ctx) * 0.4;
    if (e) say(Math.max(-1, Math.min(1, e)), "似た場面で教えてもらったこと");
    const l = leanOf(les, c.to === "cr" ? "cr" : "atk", c, ctx);
    if (l.v) say(l.v, l.by[0] ? lessonLabel(l.by[0].l) : "");
    return { v: Math.max(-2, Math.min(2, v)), why };
  }
  if (!c) return { v: 0, why: "" };
  const tg = c.tags || {};
  const has = (t) => (t === "big" ? c.cost >= 6 : t === "small" ? c.cost <= 3 : !!tg[t]);
  const nm = shortN(c.n);
  const cd = pf.card[c.n];
  const role = roleOf(p, c.n);
  if (kind === "charge") {
    const K = pf.chargeKind || {};
    if ((K.multi && c.multi) || (K.dup && c.dup > 0) || (K.spell && tg.spell) || (K.creature && tg.creature) || (K.big && c.cost >= 6)) say(0.8, "マナに置くカードの選び方");
    if (Object.keys(pf.pre).some(has)) say(-0.6, "先に使いたいカード");
    if (cd) say(cd === "mana" ? 1.2 : -1, `${nm}の使い方`);
    if (role) say(role === "mana" ? 1 : role === "fin" || role === "key" ? -0.8 : -0.3, `${nm}の役わり`);
    const pl = pf.plan > 0 && ctx && ctx.plan;
    if (pl && pl.charge) say(pl.charge === c.n ? 1 : (pl.keep && pl.keep[c.n]) ? -1 : 0, "先を読んで計画どおりに動く");
    const w = ctx && ctx.deck && ctx.deck.want && ctx.deck.want[c.n];
    if (w && w >= (ctx.turn || 0)) say(-1.2, `${w}ターン目に${nm}を使う予定`);
  } else {
    const pl = pf.plan > 0 && ctx && ctx.plan;
    if (pl && (pl.now || []).length) say((pl.now || []).includes(c.n) ? 1 : (pl.later || []).includes(c.n) ? -0.8 : -0.3, "先を読んで計画どおりに動く");
    if (pf.hand && pf.hand.keep && ctx && ctx.hand != null && ctx.hand - 1 < pf.hand.keep) say(-1, `手札を${pf.hand.keep}枚は残す`);
    if (Object.keys(pf.pre).some(has)) say(1, `${TAG_L(Object.keys(pf.pre).find(has))}を先に使う`);
    if (Object.keys(pf.avoid).some(has)) say(-1.5, `${TAG_L(Object.keys(pf.avoid).find(has))}は使わない`);
    if (tg.removal && !tg.creature && (pf.removal === "hold" || (pf.removal === "big" && ctx && !ctx.obig))) say(-1.2, "除去は使いどころを選ぶ");
    if ((pf.useJudge || (ctx && ctx.useJudge)) && !(ctx && ctx.handPay) && !useMerit(c, ctx)) say(-1.2, "使えるからといって使わない");
    if (cd) say(cd === "use" ? 1.3 : -1.3, `${nm}の使い方`);
    if (role === "fin" || pf.fin) (role === "fin" || has("big")) && say(pf.fin === "rush" ? 1 : (ctx && ctx.turn) <= 3 || pf.fin === "keep" ? -1 : 0.3, "切り札の使い方");
    else if (role === "early" || role === "draw") say((ctx && ctx.turn) <= 3 ? 0.6 : 0.1, `${nm}の役わり`);
  }
  (pf.attr || []).forEach((a) => {
    if (!attrMatch(a.f, c)) return;
    const x = kind === "charge" ? { mana: 1.2, nomana: -1, pre: -0.5 }[a.v] : { pre: 1, avoid: -1.5 }[a.v];
    if (x) say(x, "カードの種類ごとに教えてもらったこと");
  });
  const e = exFx(ex, kind, c, { ...(ctx || {}) }, rf);
  if (e) say(Math.max(-1, Math.min(1, e * 0.7)), "似た場面で教えてもらったこと");
  const l = leanOf(les, kind, c, ctx, rf);
  if (l.v) say(l.v, l.by[0] ? lessonLabel(l.by[0].l) : "");
  return { v: Math.max(-2, Math.min(2, v)), why };
}
const TAG_L = (t) => (TAG_LABEL[t] || t || "").replace(/（.*）/, "");
// 先読みの答え lp（rate・prog・n・best）に、候補ごとの寄せる点 pri（[{ v, why }]）を足して選びなおす。
// → { best, used（教えで手が変わった）, over（教えより先読みを取った）, why }。教えが関係しなければ先読みのまま
export const SURE_N = 24; // 試し打ちの差を半分だけ信じる回数
export function weighTaught(lp, pri, w = TEACH_W, lam = 0) {
  const base = { best: lp.best, used: false, over: false, why: "" };
  if (!pri || !pri.length || pri.length !== (lp.rate || []).length || pri.every((x) => !x || !x.v)) return base;
  const raw = lp.rate.map((r, i) => r + lam * ((lp.prog || [])[i] || 0) + (i === 0 ? 0.5 / Math.max(1, lp.n || 1) : 0));
  // j：デッキの方針・マナの色の逆算の寄せ方。試し打ちの回数が少ないほど差はたまたまなので、その分だけ強く寄せる（16回なら2.5倍＝差が25%をこえた時だけ、ほかの手にする）
  const J = SURE_N / Math.max(1, lp.n || 1);
  const best = raw.map((r, i) => r + w * (pri[i].v + ((pri[i] && pri[i].j) || 0) * J)).reduce((b, x, i, a) => (x > a[b] ? i : b), 0);
  const fav = pri.reduce((b, x, i) => (x.v > pri[b].v ? i : b), 0);
  const low = pri.reduce((b, x, i) => (x.v < pri[b].v ? i : b), 0);
  // 教えのいちばんの手より、はっきり勝率の高い手を選んだ・避けたい手を選んだ
  const over = pri[best].v < pri[fav].v - 0.7;
  const src = over ? (pri[fav].v > 0 ? pri[fav] : pri[low]) : pri[best].v > 0 ? pri[best] : pri[low];
  return { best, used: best !== lp.best, over, why: src.why || "" };
}
// わずかな差では手を替えない（cpuFlags().sure。12-29）：試し打ちの勝率の差が、回数から見てたまたまの範囲なら、ふつうの手（0番）のまま（16回なら15%より小さい差）
export const NOUSE_GAP = 0.3; // 「今はカードを使わない」を先読みで選ぶのに要る差（12-30）
export const SURE_GAP = 0.6;
export const sureLook = (a, g = SURE_GAP) => !a.best || !a.rate || a.rate[a.best] - a.rate[0] >= g / Math.sqrt(Math.max(1, a.n || 1)) - 1e-9;
// 点に AI の点を足し、判断を記録する（ctx.rlRec：自分との対戦から学ぶ用。ctx.rlLast：ログ用）
function rlAdd(kind, res, ctx, featOf) {
  const before = res.reduce((b, x, i) => (x.s > res[b].s ? i : b), 0);
  const fs = res.map((x) => featOf(x.c));
  res.forEach((x, i) => (x.s += rlScore(ctx.rl, kind, fs[i])));
  const sc = res.map((x) => x.s);
  let ch = sc.reduce((b, x, i) => (x > sc[b] ? i : b), 0);
  // 練習の対戦（cpuSim.js）では、点の softmax（温度 rlExplore）から引いて選ぶ（ガンベルのゆらぎを足していちばん高いもの）
  if (ctx.rlExplore > 0) {
    const g = sc.map((x) => x - Math.log(-Math.log(Math.random() * 0.999998 + 0.000001)) * ctx.rlExplore);
    ch = g.reduce((b, x, i) => (x > g[b] ? i : b), 0);
    res[ch].s = Math.max(...sc) + 0.01;
  }
  const conf = confOf(sc, ch, kind);
  if (Array.isArray(ctx.rlRec)) ctx.rlRec.push({ k: kind, f: fs, s: sc, ch, t: ctx.turn, ...(ctx.rlExplore > 0 ? { tau: ctx.rlExplore } : {}), ...(ctx.rlIds ? { ids: res.map((x) => x.c && x.c.id) } : {}) }); // ids：先読みの学び直し（練習の対戦だけ）
  ctx.rlLast = { k: kind, n: res[ch].c && res[ch].c.n, conf, changed: ch !== before, from: res[before].c && res[before].c.n, ch };
}
// 担当 cpurl：ほかの「候補から1つ選ぶ」判断（効果で選ぶ相手のクリーチャー tgt・先に攻撃するクリーチャー ord）に AI の点を足す。
// items：[{ c, s（ふつうの点）, f（特徴） }]。点を書きかえ、いちばん点の高いものの番号を返す（AI を使わないときは、ふつうの点のまま）
export function rlRank(kind, items, ctx) {
  if (!ctx || !ctx.rl || !items || items.length < 2) return items && items.length ? items.reduce((b, x, i) => (x.s > items[b].s ? i : b), 0) : -1;
  rlAdd(kind, items, ctx, (c) => items.find((x) => x.c === c).f);
  return ctx.rlLast.ch;
}
// デッキの理解（cpuDeck.js の deckCtx）の役わり
const deckRole = (ctx, n) => (ctx && ctx.deck && ctx.deck.roles && ctx.deck.roles[n]) || "";
// マナに置くカードの、ふつうの考え方（記録や教えがなくても効く）：
// ・手札で重なっているカードは置きやすく（1枚は残る）・マナにない文明のカードは序盤に置きやすく・今使えるカードは置きにくく
// ・この先3ターン使えない重いカードは置きやすく。ただし手札で1枚だけの切り札・大事なカード・組み合わせのパーツは、
//   ほかに置けるカード（重なっている・しばらく使えない・マナに置いてよい）があれば置かない
// ・デッキに3枚以上入っていて大事でないカードは置きやすく・デッキで早く要る文明のカードは置きやすく
export const KEEP_W = 3; // 構築意図の温存カードをマナに置きにくくする強さ
export function baseCharge(c, cands, turn, ctx, rl = () => "") {
  const mana = ctx && ctx.mana != null ? ctx.mana : turn;
  const dup = c.dup > 0;
  let s = (c.cost || 0) * tk(ctx, "cCost", 0.3) + (dup ? tk(ctx, "cDup", 1.5) + 0.5 * c.dup : 0) - (c.playable ? tk(ctx, "cPlay", 2) : 0);
  if ((c.cost || 0) > mana + 3) s += tk(ctx, "cOver", 1.5) + (rl(c.n) === "fin" ? tk(ctx, "cOverFin", 0) : 0); // 当分使えない切り札は、温存しすぎない（cOverFin）
  if (c.newCiv && turn <= 4) s += tk(ctx, "cCiv", 2);
  if (c.multi) s += tk(ctx, "cMult", 0);
  if (c.dead) s += 3; // 今は出せないカード（同じ名前のドリーム・クリーチャーがもういる）
  const imp = ["fin", "key", "combo"].includes(rl(c.n));
  if (imp && !dup && (cands || []).some((x) => x !== c && x.n !== c.n && (x.dup > 0 || (x.cost || 0) > mana + 3 || rl(x.n) === "mana"))) s -= tk(ctx, "cImp", 4);
  const dk = ctx && ctx.deck;
  if (dk) {
    if ((dk.dq || {})[c.n] >= 3 && !imp) s += 0.8;
    if (c.newCiv && (c.civ || []).some((v) => ((dk.civTurn || {})[v] || 99) <= turn + 2)) s += 1.5;
    // 構築意図（src/build/buildIntent.js）の温存するカード（切り札の出し方の元・踏み倒し・軽減など）：ほかに置けるカードがあれば置かない
    const kp = dk.intent && dk.intent.keep;
    if (kp && !imp && !dup && kp.includes(c.n) && (cands || []).some((x) => x !== c && x.n !== c.n && !kp.includes(x.n) && (x.dup > 0 || (x.cost || 0) > mana + 3 || rl(x.n) === "mana"))) s -= dk.intent.keepW != null ? dk.intent.keepW : KEEP_W;
  }
  return s;
}
export function pickCharge(cands, p, turn, ctx = null) {
  const r = rankCharge(cands, p, turn, ctx);
  return r.length ? r[0].c : null;
}
// 使うカード：その人がそのターンあたりによく使ったカードほど先に、なければコストが大きいものから
// 山札から必ず減る枚数（引くかどうか選べないドロー・山札の上からマナ／墓地／シールド／手札へ）。「〜てもよい」「〜まで」「相手の」は数えない。
// when："use"（使った時・出た時）／"atk"（攻撃する時）。ツインパクトは面ごとの多いほう
const DRAIN_RE = [/カードを(\d+)枚引/g, /カードを引く/g, /自分の山札の上から(\d+)枚目?を(?:タップして)?(?:マナゾーン|墓地|シールド化|手札)/g];
// 使うと自分のシールドが全部なくなる（《ペテンズ・ゲート》など。新しく置き直す・ゲームに負けない、が付く物は別）。相手のクリーチャーを止めきれない番に、自分から使わない（2026-12-30）
export function shieldAll(c, half = false) {
  if (!c) return false;
  return (half ? (c.b || []) : [c]).some((f) => { const e = [f.e || "", f.xe || ""].join("\n").replace(/（[^（）]*）/g, ""); return /自分のシールドをすべて(?:ブレイクする|手札に加える|墓地に置く)/.test(e) && !/シールド化|シールドとして|シールドに置|負けない|ブレイカー/.test(e); });
}
export function deckDrain(c, when = "use") {
  if (!c) return 0;
  return Math.max(0, ...[c, ...(c.b || [])].map((f) => {
    const e = [(f.a || []).join(" "), f.e || "", f.xe || ""].join("\n").replace(/（[^（）]*）|\([^()]*\)/g, "");
    let n = 0;
    // 「山札の上からN枚を見る。その中から1枚を手札に、残りを…」：山札に戻さない分だけ減る（12-24 に「その中から」「残りを山札の下に」「1枚ずつ、手札、墓地、山札の下に」も数えるようにした）
    if (when === "use") [...e.matchAll(/([^。\n]*)自分の山札の上から(\d+)枚を(?:見る|表向きにする)。([^\n]*)/g)].forEach((m) => {
      if (/てもよい/.test(m[1]) || (/時/.test(m[1]) && !/出た時|唱えた時/.test(m[1]))) return;
      const N = +m[2], t = m[3].split("。").filter((x) => /その中|そのうち|それら|残り|表向きに|出す|置く|加える/.test(x)).join("。");
      const num = (re) => [...t.matchAll(re)].reduce((a, y) => a + +y[1], 0);
      if (!t) return;
      if (!/山札/.test(t)) n += /まで|てもよい/.test(t) && !/残り/.test(t) ? 0 : N;
      else if (/1枚ずつ[^。]*山札/.test(t)) n += Math.max(0, N - (t.match(/1枚ずつ[^。]*/)[0].match(/山札/g) || []).length);
      else if (/残り[^。]*山札/.test(t)) n += Math.min(N, t.split(/[。、](?=残り)/).filter((x) => !/^残り|まで|てもよい/.test(x)).reduce((a, x) => a + [...x.matchAll(/(\d+)[枚体]/g)].reduce((c, y) => c + +y[1], 0), 0));
      else n += Math.max(0, N - num(/(\d+)枚を?[^。、]*山札/g));
    });
    if (when === "use" && /(^|[ \n])EXライフ/.test(e)) n += 1; // 出た時に山札の上から1枚をシールドに置く（必ず）
    e.split(/[。\n]/).flatMap((x) => { const l = x.split(/、?その後、/), t = (x.match(/^[^、]*時、/) || [""])[0]; return l.map((y, i) => (i ? t : "") + y); }).forEach((x) => { // 「Aし、その後、Bしてもよい」の A は必ず（12-30）
      if (/てもよい|まで|相手の山札|かわりに|ターンのはじめ|ターンの終わり|破壊された時|離れた時|ブレイクされた時/.test(x)) return;
      const atk = /攻撃する時/.test(x);
      if ((when === "atk") !== atk && !(when === "use" && atk && /出た時または/.test(x))) return; // 「出た時または攻撃する時」は両方に数える
      if (when === "use" && /時/.test(x) && !/出た時|唱えた時|シールドゾーンに置かれた時/.test(x)) return;
      DRAIN_RE.forEach((re) => [...x.matchAll(re)].forEach((m) => (n += +(m[1] || 1))));
    });
    return n;
  }));
}
// 山札切れの用心（2026-12-24）：減らしたあとに DECK_KEEP 枚は残す（なくなると負け。相手のターンの効果や、次のターンのドローの分）
export const DECK_KEEP = 3;
export const deckRisk = (deckN, loss) => loss > 0 && deckN != null && deckN - loss < DECK_KEEP;
// そのカードを今使う得があるか（2026-12-23）。クリーチャー・ドロー・マナ加速・ハンデスは、それだけで得。
// 除去だけの呪文は、倒す価値のある相手がいる時だけ（大きい・ブロッカー・パワー3000以上・次のターンにとどめを刺されそう・手札に余裕がある）
export function useMerit(c, ctx) {
  const tg = (c && c.tags) || {};
  if (tg.creature || tg.draw || tg.boost || tg.handes) return true;
  if (!tg.removal) return true; // 効果がよく読めない呪文は止めない
  if (!ctx) return true;
  if (!ctx.oboard) return false;
  return !!(ctx.obig || ctx.oblk > 0 || (ctx.omax || 0) >= 3000 || ctx.oLeth || ctx.olethal || (ctx.hand || 0) >= 5);
}
// 手札が少ないほど得なカードがデッキにある（手札を減らす得がある）か
export const HAND_PAY = /手札(?:が|の枚数が)[^。]{0,10}(?:\d枚以下|0枚|1枚もなければ|なければ|ない時|少な)/;
export function pickUse(cands, p, turn, usedThisTurn = [], ctx = null) {
  if (!cands.length) return null;
  const pf = policyNow(p, ctx);
  // 方針：手札を残す（使うと残りが少なくなりすぎるときは使わない）
  if (pf.hand && pf.hand.keep && ctx && ctx.hand != null && ctx.hand - 1 < pf.hand.keep) return null;
  const lethalish = ctx && (ctx.lethal || (ctx.oshield != null && ctx.oshield <= 1));
  const held = [];
  cands = cands.filter((c) => {
    const tg = c.tags || {};
    if (pf.card[c.n] === "hold") return false;
    if (!lethalish && pf.card[c.n] !== "use" && (pf.attr || []).some((a) => a.v === "avoid" && attrMatch(a.f, c))) return false; // 担当 cpurl：カード名のない「使わない」
    // コンボのゴールのカードは、ほかの手順がそろうまで出さない（cpuCombo.js）
    if (ctx && ctx.combo && comboUseFx(ctx.combo, c, ctx) === null && !lethalish && !(c.half && c.dup > 0) /* 12-30：ツインパクトの呪文側だけ使う時は、同じ札がもう1枚手札にあれば待たない */) return held.push(c), false;
    if (Object.keys(pf.avoid).some((t) => (t === "big" ? c.cost >= 6 : t === "small" ? c.cost <= 3 : tg[t]))) return pf.card[c.n] === "use";
    // 除去は大きいクリーチャーがいるときだけ・温存
    if (tg.removal && !tg.creature && (pf.removal === "hold" || (pf.removal === "big" && ctx && !ctx.obig))) return false;
    // 山札が少ないときは、ドローだけの呪文は使わない（山札切れで負ける）
    if ((tg.draw || tg.boost) && !tg.creature && !tg.removal && ctx && ctx.deckN != null && ctx.deckN <= 5 && !lethalish) return false;
    // 使うと山札が必ず減る（引くかどうか選べない）：残りがわずかになる（引けずに負ける）なら、とどめのとき以外は使わない（c.dr：deckDrain）
    if (ctx && deckRisk(ctx.deckN, c.dr) && !lethalish) return false;
    // 相手にクリーチャーがいないのに、除去だけの呪文は使わない（空振り。ドロー・マナ加速などほかの効果があれば使う）
    if (tg.removal && !tg.creature && ctx && ctx.oboard === 0 && !tg.draw && !tg.boost && !tg.handes && pf.card[c.n] !== "use") return false;
    // 切り札は温存（とどめのときは出す）
    if (pf.fin === "keep" && roleOf(p, c.n) === "fin" && !lethalish) return false;
    // 使えるからといって使わない（教えた方針 useJudge か、「改善の提案」で入れたスイッチ）：使う得がある時だけ（手札が減るほど得なデッキ・とどめは別）
    // 教え（cpuThink.js）：この場面では「まだ使わず持っておく」がはっきりしているカード
    if (!lethalish && ctx && ctx.les && pf.card[c.n] !== "use" && leanOf(ctx.les, "use", c, ctx, (n) => roleOf(p, n)).v <= -1) return false;
    if ((pf.useJudge || (ctx && ctx.useJudge)) && !lethalish && pf.card[c.n] !== "use" && !(ctx && ctx.handPay) && !useMerit(c, ctx)) return false;
    return true;
  });
  // コンボがそろうのがまだ先（2ターン以上）で、ほかに使うカードがない：ゴールのカードでも、それだけで役に立つ（ドロー・マナ加速・クリーチャー）なら使う
  // （前は《裏魔導書グリモア》を「コンボのゴール」として待ち、マナを全部余らせていた）
  if (!cands.length && held.length && !(ctx.combo.turns != null && ctx.combo.turns < 2)) cands = held.filter((c) => (c.tags || {}).draw || (c.tags || {}).boost || (c.tags || {}).creature);
  if (!cands.length && held.length && ctx.mana != null && ctx.mana <= 4) cands = held.filter((c) => c.half && (c.tags || {}).boost); // 12-30：早い番にほかに使う札がなければ、ゴールのツインパクトでも、マナを増やす呪文側は使う
  if (!cands.length && held.length && (ctx.combo.miss || []).length) cands = held.filter((c) => c.cost <= 3 && !(c.tags || {}).creature && ((c.tags || {}).boost || (c.tags || {}).draw)); // コンボの部品がまだ足りない時は、軽いマナ加速・ドローの呪文を「ゴール」として持ったままにしない
  if (!cands.length) return null;
  const us = (p && p.use) || {};
  const cb = (p && p.combo) || {};
  // 先読みの計画：このターンに使う予定のカード（もう使った分は引く）。払えるなら、くせより計画を優先する
  const pl = ctx && ctx.plan;
  const nowLeft = pl ? [...(pl.now || [])] : [];
  ((pl && pl.done) || []).forEach((n) => nowLeft.includes(n) && nowLeft.splice(nowLeft.indexOf(n), 1));
  const planHit = cands.filter((c) => nowLeft.includes(c.n));
  // 計画のカードがまだ払えない：マナに置く前なら、ほかのカードでマナを減らさずに待つ（置いたあとで使う）
  if (pl && nowLeft.length && !planHit.length && ctx.charged === false && pl.charge) return null;
  // 計画がないとき：今のマナをいちばん多く使い切れる組み合わせのカードを先に（3コストを使って1マナ余らせるより、4コスト）
  // waste[id]：そのカードを使ったときに、このターン使い切れずに余るマナ（いちばん使い切れる組み合わせとの差）
  const waste = {};
  if (!planHit.length && ctx && ctx.free != null) {
    const list = cands.slice(0, 12);
    const withC = {};
    let best = 0;
    const walk = (i, sum, ids) => {
      if (sum > ctx.free) return;
      best = Math.max(best, sum);
      ids.forEach((x) => (withC[x] = Math.max(withC[x] || 0, sum)));
      for (let j = i; j < list.length; j++) walk(j + 1, sum + (list[j].cost || 0), [...ids, list[j].id]);
    };
    walk(0, 0, []);
    list.forEach((c) => (waste[c.id] = best - (withC[c.id] || 0)));
  }
  const score = (c) => {
    const u = us[c.n];
    let s = (c.cost || 0) * tk(ctx, "uCost", 1);
    { const t0 = c.tags || {}; s += (t0.creature ? tk(ctx, "uCre", 0) : 0) + (t0.removal ? tk(ctx, "uRem", 0) : 0) + (t0.boost ? tk(ctx, "uBst", 0) : 0) + (t0.handes ? tk(ctx, "uHnd", 0) : 0) + (t0.draw ? tk(ctx, "uDrw", 0) : 0); }
    if (planHit.includes(c)) s += tk(ctx, "uPlan", 15) * Math.max(1, pl.w || 1);
    else if (waste[c.id] && !(ctx && ctx.deck && ctx.deck.want && ctx.deck.want[c.n] === turn)) s -= 4 + tk(ctx, "uWaste", 6) * waste[c.id]; // 余らせるマナ1つにつき大きく下げる（くせより強い）
    // ドロー・サーチの呪文は、ほかのカードも使えるなら先に（引いたカードを見てから残りを決める）
    if ((c.tags || {}).draw && !(c.tags || {}).creature && !waste[c.id] && ctx && ctx.free != null && cands.some((x) => x !== c && (x.cost || 0) + (c.cost || 0) <= ctx.free)) s += tk(ctx, "uDraw", 6);
    // 山札が少ない：山札を減らすカード（ドロー・マナ加速）は後回し（山札切れで負けないように）
    if (((c.tags || {}).draw || (c.tags || {}).boost) && ctx && ctx.deckN != null && ctx.deckN <= 8 && !lethalish) s -= 8;
    if (u && u.c) s += 2 + u.c * 0.7 - Math.abs(u.t / u.c - turn) * 0.8;
    // 組み合わせ：このターンに使ったカードのあとでよく使うカード
    usedThisTurn.forEach((a) => (s += 1.5 * Math.min(4, cb[a + "→" + c.n] || 0)));
    const r = roleOf(p, c.n);
    if (r === "early" || r === "draw") s += (turn <= 3 ? 2.5 : 0.5) * tk(ctx, "uRole", 1);
    if (r === "fin") s += (turn <= 3 ? -2.5 : 1.5) * tk(ctx, "uRole", 1);
    // 教えてもらった方針：優先する種類（ドロー・除去・クリーチャー・呪文…）
    const tg = c.tags || {};
    Object.entries(pf.pre).forEach(([t, w]) => (t === "big" ? c.cost >= 6 : t === "small" ? c.cost <= 3 : tg[t]) && (s += 5 * w));
    if (pf.charge === "more" && tg.boost) s += 3;
    if (pf.fin === "rush" && r === "fin") s += 5;
    if (pf.card[c.n] === "use") s += 8;
    (pf.attr || []).forEach((a) => a.v === "pre" && attrMatch(a.f, c) && (s += 5 * a.w)); // 担当 cpurl：カード名のない「優先して使う」
    if (pf.card[c.n] === "mana") s -= 4;
    // 先読みの計画：このターンに使う予定のカードを先に、あとのターンの予定のカードはあとで
    if (pl && !planHit.includes(c) && (pl.later || []).includes(c.n)) s -= 2 * (pl.w || 1);
    s += 4 * exFx(ex, "use", c, { ...(ctx || {}), turn, used: usedThisTurn }, rf);
    // デッキの理解：使う予定のターン・組み合わせ
    const dk = ctx && ctx.deck;
    if (dk) {
      const wt = (dk.want || {})[c.n];
      if (wt) s += turn === wt ? 12 : turn > wt ? 5 : -3; // 予定のターンなら、マナが少し余っても使う
      usedThisTurn.forEach((a) => (dk.combo || {})[a + "→" + c.n] && (s += 4));
      if (!r && deckRole(ctx, c.n) === "early") s += turn <= 3 ? 2 : 0;
    }
    if (ctx && ctx.combo) s += (comboUseFx(ctx.combo, c, ctx) || 0) * tk(ctx, "uCombo", 1);
    s += princFx(ctx && ctx.princ, "use", c, { ...(ctx || {}), turn });
    s += metaUseFx(ctx && ctx.meta, c, turn, metaTaught(pf, ex, c.n)) * tk(ctx, "uMeta", 1); // 担当 cpumeta：今の相手に刺さるメタカードは早めに
    s += 2.5 * leanOf(ctx && ctx.les, "use", c, ctx, rf).v; // 担当 cpurl：場面で効き目が変わる教え（cpuThink.js）
    return s + Math.random() * 0.6;
  };
  const ex = exOf(p, ctx);
  const rf = (n) => roleOf(p, n);
  const res = cands.map((c) => ({ c, s: score(c) }));
  // 担当 cpurl：AI の点。計画で今使うカードがあるとき（計画どおり）・教えたことが関係するときは足さない
  if (ctx && ctx.rl && cands.length > 1 && !(planHit.length && pf.plan > 0) && !rlGate("use", cands, p, ctx, pf, ex)) rlAdd("use", res, ctx, (c) => featUse(c, ctx));
  if (ctx && ctx.tune) res.forEach((x) => !(pf.card || {})[x.c.n] && (x.s += tuneAdd(ctx, "u", x.c.n))); // 担当 cpureal
  return res.reduce((b, x) => (x.s > b.s ? x : b), res[0]).c;
}
// このターンに攻撃する回数の目安（覚えていなければ null＝できるだけ攻撃）。相手のデッキタイプ別の記録があればそれを使う
export function attacksAt(p, turn, oppType = "") {
  const v = p && oppType && p.vs && p.vs[oppType];
  if (v && v.turnT[turn] >= 2) return (v.atkT[turn] || 0) / v.turnT[turn];
  if (!p || !p.turnT || !(p.turnT[turn] >= 2)) return null;
  return (p.atkT[turn] || 0) / p.turnT[turn];
}

// ---- デッキの似ている度合い・合成・相手のデッキタイプの予測 ----
const namesOf = (dl) => new Set((dl || []).map((x) => (Array.isArray(x) ? x[0] : x && x.n)).filter(Boolean));
// 2つのデッキの似ている度合い（0〜1、同じカードの種類の割合）
export function similarity(a, b) {
  const A = a instanceof Set ? a : namesOf(a);
  const B = b instanceof Set ? b : namesOf(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  A.forEach((x) => B.has(x) && n++);
  return n / (A.size + B.size - n);
}
// 知っているデッキ：記録（デッキリストつき）と、この端末に保存したデッキリスト
export function knownDecks() {
  const out = [];
  const profs = loadProfiles();
  Object.values(profs).forEach((p) => {
    const names = cardSet(p);
    if (names.size >= 3) out.push({ type: p.name.replace(/^(自分|相手)：/, ""), names, prof: p.name });
  });
  try {
    (JSON.parse(localStorage.getItem("deck_lists") || "[]") || []).forEach((d) => {
      if (d && Array.isArray(d.cards) && d.cards.length && !out.some((o) => similarity(o.names, d.cards) > 0.9)) out.push({ type: deckLabel(d.cards), names: namesOf(d.cards), prof: null });
    });
    // CSシミュレーター（src/csSim.js）で集めた大会のデッキ：改善の提案で「入れる」にしたものだけ
    (JSON.parse(localStorage.getItem("dmlog_cpu_proposals") || "[]") || [])
      .filter((p) => p && p.kind === "csdecks" && p.st === "adopted" && p.data && Array.isArray(p.data.decks))
      .forEach((p) =>
        p.data.decks.forEach((d) => {
          if (d && d.type && Array.isArray(d.names) && d.names.length >= 3 && !out.some((o) => similarity(o.names, new Set(d.names)) > 0.9)) out.push({ type: d.type, names: new Set(d.names), prof: null });
        })
      );
    // 今週の Tier1〜2 のサンプル（src/tierSamples.js の dmlog_tier_samples）も、デッキタイプの名前つきで読みの候補にする
    if (labOn()) {
      const t = JSON.parse(localStorage.getItem("dmlog_tier_samples") || "null");
      ((t && t.decks) || []).forEach((d) => {
        if (d && Array.isArray(d.cards) && d.cards.length && !out.some((o) => similarity(o.names, d.cards) > 0.9)) out.push({ type: d.archetype || deckLabel(d.cards), names: namesOf(d.cards), prof: null });
      });
    }
  } catch {
    /* 何もしない */
  }
  return out;
}
// 見えているカード名（マナ・墓地・バトルゾーンなど）から、相手のデッキタイプを予測する → { type, conf, hits } か null
export function predictType(seen, decks = knownDecks()) {
  const S = [...new Set((seen || []).filter(Boolean))];
  if (!S.length || !decks.length) return null;
  const ranked = decks
    .map((d) => {
      const hits = S.filter((n) => d.names.has(n)).length;
      return { type: d.type, prof: d.prof, hits, score: hits / S.length + hits * 0.05 };
    })
    .sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (!top || !top.hits) return null;
  const second = ranked[1] ? ranked[1].score : 0;
  const conf = Math.max(0, Math.min(1, (top.hits / S.length) * (1 - second / (top.score + 0.001) / 2)));
  return { type: top.type, prof: top.prof, conf: Math.round(conf * 100) / 100, hits: top.hits };
}
// 相手のデッキタイプに応じた構え：攻撃が速いデッキなら守りぎみ（ブロックを増やす・攻撃を減らす）、遅いデッキなら攻めぎみ
export function stanceVs(oppProf) {
  if (!oppProf) return { atk: 1, blk: 1 };
  const g = aggression(oppProf);
  return g >= 0.7 ? { atk: 0.8, blk: 1.4 } : g <= 0.45 ? { atk: 1.3, blk: 0.7 } : { atk: 1, blk: 1 };
}
// 対戦するCPUは1つだけ（2026-12-24 ユーザー「統合したものだけでいいよ」）。「自分：すべての対戦」に、ほかの記録で教えたこと・覚えた例・お手本・役わりを
// 読む時だけまとめる（保存している記録・教えの形は変えない）。相手の記録（2026-12-24 より前は選べば使えた）は、自分の記録にないカードの使い方だけ足す
const oneOrder = (all) => Object.values(all).filter((p) => p && p.name !== ALL_ME).sort((a, b) => !!b.me - !!a.me || (b.at || 0) - (a.at || 0));
// CPUが使う記録：選んだ記録に、似ているデッキの記録を似ている度合いの重みで足す（カードの数え・順番・タイミング・組み合わせ）
export function buildCpuProfile(key, deckNames) {
  const all = loadProfiles();
  const base = all[key] || (key === ALL_ME && Object.keys(all).length ? blank(ALL_ME, true) : null);
  if (!base) return null;
  const mine = namesOf(deckNames);
  const out = JSON.parse(JSON.stringify(base));
  ["charge", "use", "atkT", "turnT", "fxFirst", "fxSeen", "pickPref", "combo"].forEach((k) => (out[k] = out[k] || {}));
  out.mixed = [];
  // 質問への答え：カードの役わりは、すべての対戦・似ているデッキの答えも使う（このデッキの答えが先）
  const roles = {};
  Object.values(all).forEach((p) => {
    if (p === base || !p.notes || !p.notes.roles) return;
    if (p.name !== ALL_ME && (!p.dl || similarity(mine, p.dl) < 0.15)) return;
    Object.assign(roles, p.notes.roles);
  });
  out.notes = { ...blank("", false).notes, ...(base.notes || {}), roles: { ...roles, ...((base.notes && base.notes.roles) || {}) }, policy: mergePolicies(all, key), ex: mergeEx(all, key) };
  if (key === ALL_ME) {
    // すべての対戦の記録に、自分のプレーはもう全部入っている。教えたことの残り（警戒の強さ・理由・メモなど）と、自分の記録にないカードの使い方を足す
    const had = { policy: out.notes.policy, ex: out.notes.ex };
    oneOrder(all).forEach((p) => {
      mergeTaught(out, JSON.parse(JSON.stringify(p)));
      out.mixed.push({ name: p.name, w: 100 });
      if (p.me) return; // 自分のプレーは二重に足さない
      const fresh = (n) => !base.use?.[n] && !base.charge?.[n];
      const ww = p.dl ? similarity(mine, p.dl) : 0;
      if (ww < 0.15) return;
      ["use", "charge"].forEach((k) =>
        Object.entries(p[k] || {}).forEach(([n, v]) => {
          if (!fresh(n)) return;
          if (typeof v === "number") out[k][n] = (out[k][n] || 0) + v * ww;
          else if (v) out[k][n] = { c: ((out[k][n] && out[k][n].c) || 0) + (v.c || 0) * ww, t: ((out[k][n] && out[k][n].t) || 0) + (v.t || 0) * ww };
        }),
      );
    });
    Object.assign(out.notes, had); // 方針・例は mergePolicies・mergeEx でまとめたもの
    return out;
  }
  // 自分のまね：動きのくせ（攻撃のタイミング・順番・ブロック・効果の処理順・相手別の動き）は、すべての対戦の自分のプレーから
  const A = base.me && all[ALL_ME];
  if (A) {
    ["atkT", "turnT", "fxFirst", "fxSeen", "pickPref", "order", "atk", "vs"].forEach((k) => (out[k] = JSON.parse(JSON.stringify(A[k] || out[k]))));
    ["blk", "trig", "myAtk"].forEach((k) => (out[k] = A[k] || 0));
    out.mixed.push({ name: ALL_ME, w: 100 });
  }
  Object.values(all).forEach((p) => {
    if (p === base || !p.dl || p.name === ALL_ME) return;
    const w = similarity(mine, p.dl);
    if (w < 0.15) return;
    const ww = w * (p.me === base.me ? 1 : 0.5); // 自分のまねなら自分の記録を、相手のまねなら相手の記録を重く
    const addNum = (k) =>
      Object.entries(p[k] || {}).forEach(([n, v]) => {
        if (typeof v === "number") out[k][n] = (out[k][n] || 0) + v * ww;
        else out[k][n] = { c: ((out[k][n] && out[k][n].c) || 0) + v.c * ww, t: ((out[k][n] && out[k][n].t) || 0) + v.t * ww };
      });
    // 自分の動きのくせは「すべての対戦」に入っているので、似ているデッキからはカードの選び方だけ足す
    if (A && p.me) ["charge", "use", "combo"].forEach(addNum);
    else {
      ["charge", "use", "atkT", "turnT", "fxFirst", "fxSeen", "pickPref", "combo"].forEach(addNum);
      if (p.order) Object.keys(out.order).forEach((k) => (out.order[k] += (p.order[k] || 0) * ww));
      out.atk.pl += p.atk.pl * ww;
      out.atk.cr += p.atk.cr * ww;
    }
    out.mixed.push({ name: p.name, w: Math.round(w * 100) });
  });
  return out;
}
// 教えてもらった方針：この記録のものと「自分：すべての対戦」のもの（同じ条件・同じ種類なら、この記録のほうを使う）
// すべての対戦（統合したCPU）なら全部の記録から。同じ条件・同じ種類は1つにまとめ、あとから教えたほうを使う
function mergePolicies(all, key) {
  const out = new Map();
  if (key === ALL_ME) {
    [...oneOrder(all).reverse(), all[ALL_ME]].forEach((p) =>
      ((p && p.notes && p.notes.policy) || []).forEach((x) => {
        if (!x || !x.act) return;
        const o = out.get(policyKey(x));
        if (!o || (x.at || 0) >= (o.at || 0)) out.set(policyKey(x), x);
      }),
    );
    return [...out.values()];
  }
  [ALL_ME, key].forEach((k) => ((all[k] && all[k].notes && all[k].notes.policy) || []).forEach((x) => x && x.act && out.set(policyKey(x), x)));
  return [...out.values()];
}
// 覚えた例：この記録のものと「自分：すべての対戦」のもの（同じ id は1つ）
function mergeEx(all, key) {
  const out = new Map();
  const ks = key === ALL_ME ? [...oneOrder(all).map((p) => p.name), ALL_ME] : [ALL_ME, key];
  ks.forEach((k) => ((all[k] && all[k].notes && all[k].notes.ex) || []).forEach((x) => x && x.act && out.set(x.id, x)));
  // お手本（notes.demo）から作った例も（cpuDemo.js）
  ks.forEach((k) => ((all[k] && all[k].notes && all[k].notes.demo) || []).forEach((d) => demoExOf(d).forEach((x) => x && x.act && out.set(x.id, x))));
  return [...out.values()];
}
export function loadExamples(key) {
  return mergeEx(loadProfiles(), key || ALL_ME);
}
// 教え（目的・理由・場面・例外。cpuThink.js）：この記録と「すべての対戦」のもの＋前に「改善の提案」で入れた教え。names：いま使うデッキのカード（作戦はそのデッキの時だけ）
export function loadLes(key, names = null, withUnread = false) {
  const all = loadProfiles();
  const out = new Map();
  [ALL_ME, key].forEach((k) => ((all[k] && all[k].notes && all[k].notes.les) || []).forEach((x) => x && x.id && out.set(x.id, x)));
  const les = [...out.values(), ...loadLessons().map(fromOld)];
  return les.filter((l) => (withUnread || (l.lean || []).length || (l.ideas || []).some(ideaLinked)) && (!names || deckFits(l, names)));
}
// 言葉の意味（「走る」＝「攻撃する」）。どのCPUにも効くので「自分：すべての対戦」に1つだけ持つ
export const loadWords = () => { const p = loadProfiles()[ALL_ME]; return ((p && p.notes && p.notes.words) || []).filter((x) => x && x.w && x.to); };
export function dropWord(w) {
  forgetTaught("w:" + w);
}
export function addWords(list) {
  const w = (list || []).filter((x) => x && x.w && x.to);
  if (!w.length) return;
  const all = loadProfiles();
  const p = prof(all, ALL_ME, true);
  p.notes = { ...blank("", false).notes, ...(p.notes || {}) };
  p.notes.words = [...(p.notes.words || []).filter((x) => x && !w.some((y) => y.w === x.w)), ...w.map((x) => ({ w: x.w, to: x.to, at: Date.now() }))].slice(-40);
  saveProfiles(all);
}
// 教えを足す（keys の記録に）。同じ作戦（from: "plan" で同じデッキ）は新しいほうに置きかえる
export function addLes(keys, list) {
  const all = loadProfiles();
  const now = Date.now();
  const items = (list || []).map((x, i) => ({ id: newId(), at: now + i, ...x }));
  (keys && keys.length ? keys : [ALL_ME]).forEach((k) => {
    const p = prof(all, k, String(k).startsWith("自分："));
    p.notes = { ...blank("", false).notes, ...(p.notes || {}) };
    const plan = items.find((x) => x.from === "plan");
    const old = (p.notes.les || []).filter((x) => x && !(plan && x.from === "plan" && deckFits(x, plan.deck)));
    p.notes.les = [...old, ...items].slice(-60);
  });
  saveProfiles(all);
  return items;
}
// CPUが対戦中に読み直す（対戦中に教えてもらった方針もすぐ効くように）
export function loadPolicies(key) {
  return mergePolicies(loadProfiles(), key || ALL_ME);
}
// 攻撃する気の強さ（0〜1）
export function aggression(p, ctx = null) {
  const pf = policyNow(p, ctx);
  if (pf.no) return 0;
  if (pf.all) return 1;
  if (pf.judge) return 0.1; // 「リスクとメリットを比べて」：くせでは攻撃せず、場面の良し悪し（attackEdge の atkMerit）で決める
  let g = 0.75;
  if (p && p.atk) {
    const turns = total(p.turnT) || 1;
    const a = (p.atk.pl + p.atk.cr) / turns;
    const cz = (p.notes && p.notes.caution) || 0; // 「攻撃しすぎ」「トリガーが怖い」などの答え
    g = 0.35 + a * 0.4 - Math.max(-4, Math.min(6, cz)) * 0.05;
  }
  // 覚えた例（「この場面は攻撃しないほうがよかった」など）：似た場面ほど強く効く
  g += 0.12 * Math.max(-3, Math.min(3, exFx(exOf(p, ctx), "atk", null, ctx)));
  // ゲームの考え方（cpuPrinciples.js）とデッキの動き方（速攻は強気・コントロールは慎重）
  g += princFx(ctx && ctx.princ, "atk", null, ctx || {});
  g += 0.15 * leanOf(ctx && ctx.les, "atk", null, ctx).v;
  const dt = ctx && ctx.deck && ctx.deck.type;
  if (dt === "速攻") g += 0.1;
  else if (dt === "コントロール" || (dt === "ランプ" && ctx.turn != null && ctx.deck.finTurn && ctx.turn < ctx.deck.finTurn)) g -= 0.08;
  return Math.max(0.1, Math.min(1, g + pf.atk));
}
// 攻撃したほうがよい場面か（記録のくせに関係なく）：0〜1。くせは強さを変えるだけで、止めない
// ctx：lethal・oshield・oblk（タップしていない相手のブロッカー）・oblkP（その中でいちばん大きいパワー）・board・oboard・omax（相手のクリーチャーのいちばん大きいパワー）・shield
// a：攻撃するクリーチャー { p: パワー, blocker: ブロッカーか }
export function attackEdge(p, ctx = null, a = {}) {
  if (!ctx) return 0;
  if (ctx.lethal) return 1;
  const pf = policyNow(p, ctx);
  if (pf.no) return 0;
  const oblk = ctx.oblk || 0;
  const oboard = ctx.oboard || 0;
  const myP = a.p || 0;
  // 攻撃してタップしても、相手のクリーチャーに倒されない（相手にクリーチャーがいない・こちらのほうが強い）
  const safe = !oboard || myP > (ctx.omax || 0);
  // ブロッカーがいても、こちらのほうが強ければブロックされても負けない
  const blkOk = !oblk || (myP > (ctx.oblkP || 0) && safe);
  let e = 0;
  if (!oboard && !oblk) e = 0.9; // 相手の盤面が空
  else if (!blkOk && swarmOk(ctx)) e = ctx.oshield != null && ctx.oshield <= 2 ? 0.85 : safe ? 0.7 : 0.55; // 数で押す：ブロッカーでは全部止められない
  else if (blkOk) {
    if (ctx.oshield != null && ctx.oshield <= 2) e = 0.85; // シールドが少ない：押し切る
    else if ((ctx.board || 0) >= oboard + 2) e = 0.8; // こちらの盤面がはっきり強い
    else if (safe) e = 0.7; // 失うものがない
    if (oblk) e -= 0.15;
  }
  // 自分のシールドが少ないのに、相手にクリーチャーがいる：ブロッカーは守りに残す
  if (a.blocker && ctx.shield != null && ctx.shield <= 2 && oboard) e *= 0.3;
  // お手本・覚えた例（似た場面で攻撃した／しなかった）とゲームの考え方
  e += 0.12 * Math.max(-3, Math.min(3, exFx(exOf(p, ctx), "atk", null, ctx)));
  e += princFx(ctx.princ, "edge", null, ctx);
  // 自分より大きいタップしていないブロッカーがいる：ブロックされて負けるだけ（とどめ以外はしない）
  if (suicideAtk(ctx, myP)) e = Math.min(e, 0);
  // 教えてもらった方針（「守り」「慎重に」など）は守る：その分だけ弱める
  if (pf.atk < 0) e += pf.atk * 2;
  if (pf.all) e = Math.max(e, 0.9);
  e += tk(ctx, "gEdge", 0);
  // 教えてもらった「その場でリスクとメリットを比べる」：決まった強さのかわりに、殴る得と損で決める（0.5 が五分）
  if (pf.judge && !pf.all && !suicideAtk(ctx, myP)) e = Math.min(e + 0.1, 0.5 + 0.5 * atkMerit(ctx, a));
  if (ctx.les && !suicideAtk(ctx, myP)) e += 0.25 * leanOf(ctx.les, "atk", a, ctx).v;
  return Math.max(0, Math.min(1, Math.round(e * 100) / 100));
}
// シールドを殴る得（＋）と損（−）：-1〜1（決まった罰ではなく、その場の材料を足し引きする）。
// 得＝相手のシールドが少ない・数でとどめが見える・速攻で殴り合いに勝てる・相手の盤面が空で返されない・相手の手札が少なく1枚増えても困らない・遅い相手に早く圧をかける・盤面が有利
// 損＝1体だけでとどめが遠いのに割る（相手に手札とS・トリガーの機会を渡すだけ）・タップして相手の同じか大きいクリーチャーに倒される・守りに要るブロッカーを使う・自分のシールドが少ない
export function atkMerit(ctx, a = {}) {
  if (!ctx) return 0;
  if (ctx.lethal) return 1;
  const os = ctx.oshield != null ? ctx.oshield : 5;
  const ready = Math.max(1, ctx.ready || ctx.board || 1);
  const dt = (ctx.deck && ctx.deck.type) || "";
  const fast = /速攻/.test(dt);
  const ot = String(ctx.otype || "");
  const oEmpty = !ctx.oboard && !ctx.oblk;
  let m = 0;
  if (os <= 2) m += 0.6;
  else if (ready >= 2 && ready >= os - 1) m += 0.35;
  if (fast) m += 0.4;
  if ((ctx.board || 0) >= (ctx.oboard || 0) + 2) m += 0.2;
  if (oEmpty) m += 0.15;
  if (ctx.ohand != null && ctx.ohand <= 2) m += 0.15;
  if (/コントロール|ランプ/.test(ot)) m += 0.15;
  if (ready <= 1 && os >= 4 && !fast) m -= 0.3;
  if (ctx.oboard && (a.p || 0) <= (ctx.omax || 0)) m -= 0.3;
  if (a.blocker && ctx.oboard) m -= 0.25;
  if (ctx.shield != null && ctx.shield <= 2 && ctx.oboard && !fast) m -= 0.2;
  if ((ctx.turn || 9) <= 3 && !fast) m -= 0.1;
  return Math.max(-1, Math.min(1, Math.round(m * 100) / 100));
}
// クリーチャーを攻撃して倒す価値があるか（t：{ p パワー, blk ブロッカー, cost }）。
// ブロッカー（これからの攻撃を止める）・大きいクリーチャー（脅威）は倒す。小さいクリーチャーより、シールドを割って押すほうがよい。
// 相手のシールドが0枚なら、プレイヤーを攻撃する（ブロックするしかない）。自分のシールドが少ないときは、攻めてくるクリーチャーを減らす
export function worthHit(ctx, t = {}) {
  if (ctx && ctx.oshield === 0) return false;
  if (t.blk) return true;
  if ((t.p || 0) >= 5000 || (t.cost || 0) >= 5) return true;
  if (ctx && ctx.shield != null && ctx.shield <= 2) return true;
  return false;
}
// 攻撃しても、相手のタップしていないブロッカー（こちらより大きいか同じパワー）に止められて負けるだけか
// ただし、攻撃できるクリーチャーがブロッカーより多く、止められずに通る攻撃がブロッカーの数以上あるなら、数で押す（1体のブロッカーは1回しかブロックできない）
// 前に攻撃をやめた（くせ・負けるだけ）クリーチャーを、もう一度考えるか：場面がはっきり良くなった（相手のブロッカーがタップした・いなくなった・とどめをさせる）とき
// prev：やめたときの強さ（負けるだけでやめたときは 0）
// 今の強さが「必ず攻撃する」強さ（0.7 以上）になって、やめたときより上がったときも（くせでやめたあと、相手のブロッカーがいなくなった など）
// 1ターンに攻撃を考える回数の上限：ふつうは8回。クリーチャーが多い（Zラッシュなどでアンタップする）ときは、その2倍まで（20回まで）
export const atkCap = (bzN) => Math.max(8, Math.min(20, (bzN || 0) * 2));
export function retryAtk(p, ctx, a, prev) {
  const e = attackEdge(p, ctx, a);
  return e >= (prev || 0) + 0.2 || (e >= 0.7 && e > (prev || 0));
}
export function suicideAtk(ctx, myP) {
  if (!ctx || ctx.lethal || !(ctx.oblk > 0)) return false;
  if (swarmOk(ctx)) return false;
  return (myP || 0) <= (ctx.oblkP || 0);
}
// 数で押せるか：ctx.ready（攻撃できるクリーチャーの数）と ctx.oblk（タップしていない相手のブロッカーの数）
export function swarmOk(ctx) {
  if (!ctx || ctx.ready == null || !(ctx.oblk > 0)) return false;
  return ctx.ready - ctx.oblk >= Math.max(1, ctx.oblk);
}
// 相手の攻撃をブロックするか（0〜1）。a：{ ap 攻撃してくるクリーチャーのパワー, bp こちらのブロッカーのパワー, target "player"|クリーチャー, breaks, direct }
// ・とどめの攻撃（シールド0）はかならずブロック ・シールドが1枚以下ならブロックしやすく
// ・ブロッカーが生き残る（パワーが大きい）ならブロック、相打ちはふつう、負けるだけなら基本しない
// ・くせ（blockRate）・方針・お手本（blk の例）・ゲームの考え方で強さを変える
export function blockEdge(p, ctx = null, a = {}) {
  const sh = ctx && ctx.shield != null ? ctx.shield : 5;
  if (a.direct || (a.target === "player" && sh === 0)) return 1;
  const ap = a.ap || 0;
  const bp = a.bp || 0;
  let e = bp > ap ? 0.85 : bp === ap ? 0.5 : 0.12;
  if (a.target === "player" && sh <= 1) e = Math.max(e, 0.75);
  if (a.target === "player" && sh - (a.breaks || 1) <= 0 && ctx && (ctx.oboard || 0) >= 2) e = Math.max(e, 0.7); // 次のとどめにつながる
  // シールドが全部なくなり、まだ攻撃できる相手のクリーチャー（a.more）がいる：次の攻撃でとどめになるので、かならず止める
  if (a.target === "player" && sh - (a.breaks || 1) <= 0 && (a.more || 0) >= 1) return 1;
  e += (blockRate(p, ctx) - 0.5) * 0.4;
  e += princFx(ctx && ctx.princ, "blk", null, { ...(ctx || {}), ap, bp });
  e += 0.2 * leanOf(ctx && ctx.les, "blk", null, ctx).v;
  // 生き残って攻撃してきたクリーチャーを倒せるブロックは、ただで得をする：くせ・考え方で迷わずブロック（「ブロックしない」と教えたときは別）
  if (bp > ap && policyNow(p, ctx).blk >= 0) e = Math.max(e, 0.85);
  return Math.max(0, Math.min(1, Math.round(e * 100) / 100));
}
// 召喚より先に攻撃するか
export function attackFirst(p, ctx = null) {
  const pf = policyNow(p, ctx);
  if (pf.order.atk) return pf.order.atk === "atkFirst";
  if (pf.lethal && ctx && ctx.lethal) return true; // とどめ優先：打点が足りるなら先に攻撃
  if (!p || !p.order) return false;
  const n = p.order.atkFirst + p.order.useFirst;
  return n >= 3 && p.order.atkFirst / n > 0.5;
}
// 召喚のあとでマナに置くか
export function chargeLater(p, ctx = null) {
  if (policyNow(p, ctx).order.charge) return true;
  if (!p || !p.order) return false;
  const n = p.order.chargeFirst + p.order.chargeLater;
  return n >= 3 && p.order.chargeLater / n > 0.5;
}
// クリーチャーを攻撃する割合
export function creatureRate(p, ctx = null) {
  const pf = policyNow(p, ctx);
  if (pf.aim) return pf.aim === "cr" ? 0.9 : 0.05;
  const exA = 0.15 * Math.max(-3, Math.min(3, exFx(exOf(p, ctx), "aim", null, ctx))); // お手本（クリーチャーを攻撃した／シールドを攻撃した）
  const pr = princFx(ctx && ctx.princ, "aim", null, ctx || {}) + 0.2 * leanOf(ctx && ctx.les, "cr", null, ctx).v;
  if (!p || !p.atk) return Math.max(0.02, Math.min(0.95, 0.3 + exA + pr));
  const n = p.atk.pl + p.atk.cr;
  return Math.max(0.02, Math.min(0.95, (n ? p.atk.cr / n : 0.3) + exA + pr));
}
// ブロックする割合
export function blockRate(p, ctx = null) {
  const b = policyNow(p, ctx).blk;
  const base = !p || !(p.myAtk >= 3) ? 0.5 : p.blk / p.myAtk;
  const exB = 0.15 * Math.max(-3, Math.min(3, exFx(exOf(p, ctx), "blk", null, ctx))); // お手本（ブロックした／しなかった）
  return Math.max(0.05, Math.min(0.95, base + b + exB));
}
// 待機中の効果：先に処理したい度合い（カード名）
export function fxScore(p, name) {
  if (!p || !p.fxSeen || !p.fxSeen[name]) return 0.5;
  return (p.fxFirst[name] || 0) / p.fxSeen[name];
}
// 効果で選ぶカード：よく選んだカードほど高い
export function pickScore(p, name) {
  return (p && p.pickPref && p.pickPref[name]) || 0;
}
// プロフィールの要約（画面に出す）
export function summary(p) {
  if (!p) return "";
  const top = (o, k = 3) =>
    Object.entries(o || {})
      .sort((a, b) => (typeof b[1] === "number" ? b[1] : b[1].c) - (typeof a[1] === "number" ? a[1] : a[1].c))
      .slice(0, k)
      .map(([n]) => `《${n}》`)
      .join("");
  return [
    `記録${p.lines}行・${p.games}戦・判断${p.decisions || 0}回`,
    total(p.use) ? `よく使う：${top(p.use)}` : "",
    total(p.charge) ? `よくマナに置く：${top(p.charge)}` : "",
    attackFirst(p) ? "召喚より先に攻撃しがち" : "",
    `攻撃の強さ ${Math.round(aggression(p) * 100)}%`,
  ]
    .filter(Boolean)
    .join("　");
}

// ---- CPUの質問（対戦中・対戦後に、CPUがわからなかった所を聞いて、答えを覚える） ----
const CHAT = "dmlog_cpu_chat";
const ROLE_CH = { mana: 3, fin: -3, early: -1, def: 0.5, draw: -0.5, key: -2.5, combo: -2, removal: -0.5 };
export const roleOf = (p, n) => (p && p.notes && p.notes.roles && p.notes.roles[n]) || "";
export const ROLES = { early: "序盤に出す", draw: "手札やマナを増やす", def: "守り（受け）", fin: "とどめ・切り札", mana: "マナに置いてよい" };
// 質問の種類ごとの選択肢 [値, 表示]
export const QOPTS = {
  role: Object.entries(ROLES),
  charge: [["nouse", "使う予定がない"], ["civ", "色（文明）が必要"], ["extra", "同じカードが多い"], ["miss", "まちがえた"]],
  noatk: [["fear", "S・トリガーやブロッカーが怖い"], ["burst", "次のターンに一気に攻める"], ["keep", "守りに残した"], ["miss", "攻撃し忘れ"]],
  cpufb: [["ok", "特になし"], ["much", "攻撃しすぎ"], ["little", "攻撃しなさすぎ"], ["mana", "マナの置き方が変"]],
  deck: [["速攻", "速攻"], ["ビートダウン", "ビートダウン"], ["コントロール", "コントロール"], ["コンボ・ループ", "コンボ・ループ"]],
  manual: [["ok", "気にしなくていい"], ["fix", "あとで直してほしい"]],
  // CPU自身のプレーについて
  cpucharge: [["ok", "それでいい"], ["use", "使ったほうがいい"], ["other", "ほかのカードを置くべき"]],
  cpuuse: [["ok", "よかった"], ["early", "早すぎ"], ["late", "遅すぎ"], ["no", "使わないほうがよかった"]],
  cpuatk: [["ok", "よかった"], ["wait", "攻撃しないほうがよかった"], ["cr", "クリーチャーを攻撃すべき"], ["pl", "プレイヤーを攻撃すべき"]],
  cpupred: [["yes", "合ってる"], ["no", "違う"]],
};
export function loadChat() {
  try {
    const a = JSON.parse(localStorage.getItem(CHAT) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function saveChat(a) {
  try {
    // 返事待ち（hold）は、古くても残す
    const cut = a.length - 200;
    lsSet(CHAT, JSON.stringify(cut > 0 ? a.filter((x, i) => i >= cut || x.hold) : a), "CPUのチャット"); // 担当 a21
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event("dmlog-cpu-chat"));
  } catch {
    // ignore
  }
}
// 質問を足す（同じ質問 qk は一度だけ。似た質問を続けて聞きすぎたら・しばらく聞かない種類なら聞かない：cpuAskLimit.js）。足したら true
export function askCpu(q) {
  // 質問モードがオフなら聞かない（「あとで答える」にもためない・「聞かずに動いたよ」も言わない）
  if (isAskOff()) return false;
  const a = loadChat();
  if (a.some((x) => x.qk === q.qk)) return false;
  // 「あとで答える」にためた質問（答えたものも）と同じなら聞かない
  if (laterHasQk(Object.values(loadProfiles()), q.qk)) return false;
  const keys = (q.keys || []).filter(Boolean);
  if (keys.length) {
    const all = loadProfiles();
    // 覚えたこと（覚えた例・役わり・方針・前の答え）で答えられる質問は聞かない（cpuAskKnown.js）
    const kn = askKnown([...new Set([...keys, ALL_ME])].map((k) => all[k]).filter(Boolean), q);
    if (kn.known) {
      knownSay(all, keys, kn);
      return false;
    }
    q = { ...q, novel: kn.novel };
    // 「CPUへの指示」の質問の設定（もう聞かない・1回の対戦でいくつまで）は「すべての対戦」の記録にも置くので、それも見る
    const ps = [...new Set([...keys, ALL_ME])].map((k) => all[k]).filter(Boolean);
    if (ps.length) {
      const r = askGate(ps, q);
      saveProfiles(all);
      if (!r.ok) return false;
    }
  }
  const { fam, cat } = askCat(q);
  // 新しい質問が来たら、まだ答えていない前の質問は「あとで答える」にもためる（チャットにも残る）
  stockLater(a.filter((x) => !x.a && x.kind !== "teach" && x.kind !== "query"));
  a.push({ id: newId(), at: Date.now(), ...q, fam, cat });
  saveChat(a);
  return true;
}
// ---- 質問モード（オン・オフ）：オフのとき、CPUから質問しない（教える・覚えていることを聞く・CPUへの指示・「あとで答える」は使える）
// 設定はすべての記録の notes.ask.off に置く（いちばん新しいもの。書き出し・読み込みは mergeAsk）
export const ASK_MODE_EV = "dmlog-cpu-askmode";
export function isAskOff() {
  try {
    return askIsOff(Object.values(loadProfiles()));
  } catch {
    return false;
  }
}
export function setAskOff(off) {
  const all = loadProfiles();
  prof(all, ALL_ME, true);
  askSetOff(Object.values(all).filter(Boolean), !!off);
  saveProfiles(all);
  try {
    window.dispatchEvent(new Event(ASK_MODE_EV));
  } catch {
    // ignore
  }
  return !!off;
}
// 覚えていたので聞かなかったとき、1回の対戦に1回だけチャットで言う（kind "info"。答えはいらない）
function knownSay(all, keys, kn) {
  const ps = [...new Set([...keys, ALL_ME])].map((k) => all[k]).filter((p) => p && p.notes && p.notes.ask);
  if (!ps.length) return;
  const G = Math.max(0, ...ps.map((p) => +p.notes.ask.g || 0));
  if (ps.some((p) => (+p.notes.ask.said || 0) >= G)) return;
  ps.forEach((p) => (p.notes.ask.said = G));
  saveProfiles(all);
  const a = loadChat();
  const now = Date.now();
  a.push({ id: newId(), at: now, kind: "info", qk: "info:" + now, q: `前に教えてもらったから、今回は聞かずに動いたよ（${kn.say || "覚えたこと"}）。`, a: "info", ans: now });
  saveChat(a);
}
// ---- あとで答える（答えなかった質問をためる：cpuLater.js。記録の notes.later） ----
const laterKeys = (x) => {
  const ks = [...new Set((x.keys || (x.q && x.q.keys) || []).filter(Boolean))];
  return ks.length ? ks : [ALL_ME];
};
// 質問をためる（飛ばした・しばらく聞かない・チャットを閉じた・新しい質問が来た）
export function stockLater(items) {
  const list = (items || []).filter((x) => x && x.id && !x.a && x.kind !== "teach" && x.kind !== "query");
  if (!list.length) return 0;
  const all = loadProfiles();
  let n = 0;
  list.forEach((x) => laterAdd(laterKeys(x).map((k) => prof(all, k, String(k).startsWith("自分："))), x) && n++);
  if (n) saveProfiles(all);
  return n;
}
// リプレイの「これは変」（cpuOdd.js）：「あとで答える」に直接ためる（質問モードがオフでも。答えるまで何も覚えない）。返り値：質問の id
export function askLater(q) {
  const x = { id: newId(), at: Date.now(), ...q, ...askCat(q) };
  const n = stockLater([x]);
  chatNotify();
  return n ? x.id : "";
}
// チャットを閉じた：まだ答えていない質問をためる
export const stockOpenChat = () => stockLater(loadChat().filter((x) => !x.a));
// まだ答えていない「あとで答える」の一覧（しばらく聞かない種類には muted）
export function listLater() {
  return laterList(Object.values(loadProfiles()), listMuted().map((x) => x.key));
}
// 「あとで答える」から答える（チャットの履歴を消していても、質問を戻して答える）
// 「あとで答える」の質問をチャットにもどす（答えるため）。→ チャットの項目
export function bringLater(id) {
  const a = loadChat();
  if (!a.some((x) => x.id === id)) {
    const it = listLater().find((x) => x.id === id);
    if (!it) return null;
    saveChat([...a, { ...it.q, id, at: it.at || Date.now(), skip: false }]);
  }
  return loadChat().find((x) => x.id === id) || null;
}
export function answerLater(id, v, text = "", opts = {}) {
  return bringLater(id) ? answerCpu(id, v, text, opts) : "";
}
// 「あとで答える」を全部消す・選んだものにまとめて同じ答えを送る（2026-12-22 ユーザー指示）
export function dropAllLater() {
  const all = loadProfiles();
  const ids = listLater().map((x) => x.id);
  ids.forEach((id) => laterDone(Object.values(all), id));
  saveProfiles(all);
  chatNotify();
  return ids.length;
}
export function answerManyLater(ids, text, opts = {}) {
  const t = String(text || "").trim();
  if (!t) return 0;
  let n = 0;
  (ids || []).forEach((id) => {
    const it = listLater().find((x) => x.id === id);
    if (!it) return;
    answerLater(id, "", t, opts);
    n++;
  });
  return n;
}
export function dropManyLater(ids) {
  const all = loadProfiles();
  (ids || []).forEach((id) => laterDone(Object.values(all), id));
  saveProfiles(all);
  chatNotify();
}
// 対戦後の振り返り（cpuReview.js）：「あとで答える」にためる・ターンごとに話し合う
export function stockReview(G) {
  if (!G) return false;
  return !!markReview(G.id, { stock: Date.now() });
}
// 振り返りでまとめて答える：1つの言葉を教えとして覚え、選んだ振り返りは話し終えたにする
export function answerReviews(ids, text, opts = {}) {
  const t = String(text || "").trim();
  if (!t || !(ids || []).length) return "";
  const reply = teachCpu(t, opts);
  ids.forEach((id) => markReview(id, { done: Date.now(), stock: 0 }));
  return reply;
}
// 振り返りでのあなたの言葉：「なぜ？」「どう考えた？」はそのターンの考えを答え、ほかはアドバイスとして教える（チャットと同じ読み方。わからなければ聞き返す）
export function discussTurn(G, T, th, text, opts = {}) {
  const t = String(text || "").trim();
  if (!t || !G || !T) return "";
  const a = loadChat();
  const now = Date.now();
  // 話し合いの流れ（チャットと Gemini の読み直しが、どのターンの話か分かるように）
  a.push({ id: newId(), at: now, kind: "info", qk: "info:review:" + now, q: `（振り返り）${turnText(G, T, th)}`, a: "info", ans: now });
  saveChat(a);
  if (isCpuQuestion(t) && /なぜ|なんで|どうして|理由|どう考え|何を考え|狙い/.test(t)) {
    const reply = explainTurn(T, th);
    const c = loadChat();
    c.push({ id: newId(), at: now + 1, kind: "query", qk: "query:rv" + now, user: t, a: "query", reply, ans: now + 1 });
    saveChat(c);
    chatNotify();
    return reply;
  }
  // 「このターンは《A》をマナに置いて《B》を出すほうがよくない？」：別の手として、CPUがした事と効果・相手の動きから比べて答える（カードのメモにはしない）
  const alt = opts.card && T.snap ? altLine(t, T.snap.hand || []) : null;
  if (alt) {
    let r = null;
    try {
      r = altAnswer(T, alt, opts.card);
    } catch {
      r = null;
    }
    if (r && r.text) {
      if (r.better && r.lesson && opts.onLesson) opts.onLesson(r.lesson);
      const reply = r.text + (r.better && r.lesson && opts.onLesson ? "\nこの場面での教えとして「改善の提案」に出しておくね。" : "");
      const c = loadChat();
      c.push({ id: newId(), at: now + 1, kind: "query", qk: "query:rv" + now, user: t, a: "query", reply, ans: now + 1 });
      saveChat(c);
      chatNotify();
      return reply;
    }
  }
  return teachCpu(t, opts);
}
// そのターンの考えを、CPU の言葉で（狙い・候補と試し打ちの勝率・した事）
export function explainTurn(T, th = []) {
  const out = [];
  const aim = (th || []).filter((e) => e.aim).slice(-1)[0];
  if (aim) out.push(`このターンは「${aim.aim.text}」を狙っていたよ${aim.aim.why ? `（${aim.aim.why}）` : ""}。${(aim.aim.plan || []).length ? `計画は${aim.aim.plan.join("→")}。` : ""}`);
  (th || [])
    .filter((e) => e.cands && e.cands.length > 1)
    .slice(0, 3)
    .forEach((e) => out.push(`${{ charge: "マナ", use: "使うカード", atk: "攻撃" }[e.kind] || e.kind}は、試しに打った勝率が${e.cands.map((c) => `${c.label} ${c.rate}%`).join("・")}で、${e.pick}にしたよ。${e.teach ? `${e.teach}。` : ""}`));
  const acts = (T.acts || []).map(actText);
  if (acts.length) out.push(`した事：${acts.join("、")}。`);
  return out.length ? out.join("\n") + "\nちがうと思ったら、どうしてほしいか教えてね。" : "このターンは、くわしい考えの記録が残っていなかった。どうしてほしかったか教えてね。";
}
// 「あとで答える」から消す（答えずに）
export function dropLater(id) {
  const all = loadProfiles();
  laterDone(Object.values(all), id);
  saveProfiles(all);
  chatNotify();
}
// ---- CPUに聞く（覚えていることを答える：cpuRecall.js） ----
const recallProfs = (keys) => {
  const all = loadProfiles();
  return [...new Set([...(keys || []).filter(Boolean), ALL_ME])].map((k) => all[k]).filter(Boolean);
};
// 記録から引いた答えの下書き（チャットに書かれた質問を Gemini に考えてもらう時に渡す）。質問でなければ ""
export function recallDraft(text, opts = {}) {
  const t = String(text || "").trim();
  if (!isCpuQuestion(t)) return "";
  try {
    const r = metaAnswer(t, opts.cards || []) || planAnswer(t) || recallAnswer(t, recallProfs(opts.keys), opts.cards || []);
    return /まだ何も覚えていない|まだ何も教えてもらっていない/.test(r) ? "" : r;
  } catch {
    return "";
  }
}
// 聞いた文と返事をチャットに残して、返事を返す（「覚えていることを聞く」のボタン用。書いた質問は cpuTalk.js の talkCpu へ）
export function askAboutCpu(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 200);
  if (!t) return "";
  let reply = metaAnswer(t, opts.cards || []) || planAnswer(t) || recallAnswer(t, recallProfs(opts.keys), opts.cards || []); // 担当 cpumeta：メタカードの質問
  // 目的・理由・場面で覚えた教え（cpuThink.js）：聞かれたカード・ことがらに関係するものを足す
  const les = lesAbout(t, opts);
  if (les.length) reply = `${/まだ何も覚えていない|まだ何も教えてもらっていない/.test(reply) ? "" : reply + "\n"}${les.map((l) => `${lessonLabel(l)}${l.why ? `（${l.why}から）` : ""}。`).join("\n")}`;
  if (opts.nick) reply = opts.nick.note(reply); // どのカードと受け取ったか（cpuTalk.js の nickGate）
  const a = loadChat();
  const now = Date.now();
  a.push({ id: newId(), at: now, kind: "query", qk: "query:" + now + Math.random().toString(36).slice(2, 5), user: opts.nick ? opts.nick.said : t, a: "query", reply, ans: now });
  saveChat(a);
  // 決まった答え方で見つからなかった：覚えている決まりとメモから Gemini に答えてもらう（キーがあるときだけ。作り話はしない）
  if (/まだ何も覚えていない|まだ何も教えてもらっていない/.test(reply) && !opts.noAi) aiRecallChat(t, opts.keys || []);
  return reply;
}
export async function aiRecallChat(t, keys) {
  try {
    const { aiRecall } = await import("./cpuTeachAi.js");
    const ps = recallProfs(keys);
    const memo = ps.flatMap((p) => [...((p.notes && p.notes.memo) || []).map((m) => m.text), ...((p.notes && p.notes.free) || []).map((f) => f.a)]).filter(Boolean);
    const ans = await aiRecall(t, { rules: rulesOf(ps), memo, words: loadWords() });
    if (!ans) return;
    const c = loadChat();
    const now = Date.now();
    c.push({ id: newId(), at: now, kind: "info", qk: "info:ai:" + now, q: ans, a: "info", ans: now });
    saveChat(c);
    chatNotify();
  } catch {
    // 答えられなくても、決まった答えは出ている
  }
}
// 「どう動く予定？」：CPUの画面が残した先読みの計画（SoloPlay.jsx の cpuTick → dmlog_cpu_plan）
export const PLAN_Q = "どう動く予定？";
export function planAnswer(text) {
  if (!/予定|計画|作戦|どう動く|道筋|プラン|先読み|次(?:の)?ターン(?:は|に)?(?:何|なに|どう)/.test(String(text || ""))) return "";
  let p = null;
  try {
    p = JSON.parse(localStorage.getItem("dmlog_cpu_plan") || "null");
  } catch {
    p = null;
  }
  if (!p || !p.text) return "まだ計画を立てていないよ。対戦が始まったら、手札とマナを見て2〜3ターン先まで考えるね。";
  const steps = (p.steps || []).map((s) => `・${s.turn}ターン目（マナ${s.mana}）：${s.cards.length ? s.cards.map((n) => `《${String(n).split("／")[0]}》`).join("") + "を使う" : "使えるカードなし"}${s.charge ? `／マナに《${String(s.charge).split("／")[0]}》` : ""}`);
  return `${p.turn}ターン目に立てた計画だよ${p.w > 1 ? "（先を読むように教えてもらったから、計画を強めに守るね）" : ""}：\n${steps.join("\n")}\n引いたカードで良くなったら、計画を変えるね。`;
}
// 「覚えていることを聞く」のボタン（話題と、覚えていることが多いカード）
export const recallButtons = (keys, cards = []) => {
  const b = recallPresets(recallProfs(keys), cards);
  return { ...b, topics: [PLAN_Q, ...b.topics] };
};
// CPU対戦をはじめた（似た質問を「しばらく聞かない」の数え：何回の対戦のあいだ）
export function askNewGame(keys) {
  const all = loadProfiles();
  const ps = [...new Set((keys || []).filter(Boolean))].map((k) => all[k]).filter(Boolean);
  if (!ps.length) return;
  askGameTick(ps);
  saveProfiles(all);
}
const famOfItem = (x) => (x && (x.fam || askCat(x).fam)) || "";
const chatNotify = () => {
  try {
    window.dispatchEvent(new Event("dmlog-cpu-chat"));
  } catch {
    // ignore
  }
};
// 「似た質問はしばらく聞かない」：この質問と同じ種類を止める（まだ答えていない同じ種類の質問も飛ばす）
export function muteSimilar(id) {
  const a = loadChat();
  const q = a.find((x) => x.id === id);
  if (!q) return "";
  const fam = famOfItem(q);
  const all = loadProfiles();
  const ps = (q.keys || []).map((k) => prof(all, k, String(k).startsWith("自分：")));
  askMute(ps, fam, "user");
  saveProfiles(all);
  const hit = (x) => !x.a && !x.skip && famOfItem(x) === fam && x.kind !== "teach" && x.kind !== "query";
  stockLater(a.filter(hit)); // 飛ばした質問は「あとで答える」に残す
  saveChat(a.map((x) => (hit(x) ? { ...x, skip: true, muted: true } : x)));
  return askLabel(fam);
}
// しばらく聞かない種類の一覧（どの記録にあっても出す）
export function listMuted() {
  return askMuted(Object.values(loadProfiles()));
}
// また聞く
export function unmuteAsk(key) {
  const all = loadProfiles();
  askUnmute(Object.values(all).filter((p) => p && p.notes && p.notes.ask), key);
  saveProfiles(all);
  chatNotify();
}
export const unansweredCount = () => loadChat().filter((x) => !x.a && !x.skip).length;
export function skipChat(id) {
  const a = loadChat();
  stockLater(a.filter((x) => x.id === id));
  saveChat(a.map((x) => (x.id === id ? { ...x, skip: true } : x)));
}
// 「すべてあとで答える」：チャットでまだ答えていない質問をまとめて「あとで答える」に移す。移した数を返す
export function skipAllChat() {
  const a = loadChat();
  const open = a.filter((x) => x && x.id && !x.a && !x.skip);
  if (!open.length) return 0;
  stockLater(open);
  const ids = new Set(open.map((x) => x.id));
  saveChat(a.map((x) => (ids.has(x.id) ? { ...x, skip: true } : x)));
  return open.length;
}
export function clearChat() {
  saveChat(loadChat().filter((x) => x.hold || x.wait)); // 返事待ちは残す
}
// 質問の選択肢 [値, 表示]（マナに置いたカードの候補があれば、候補のカードを選ぶ）
export function optsOf(q) {
  if (!q) return [];
  if (q.kind === "guess") return [...(q.gopts || []).map((o, i) => ["g" + i, o.label]), ["none", "どれでもない"]];
  const cands = Array.isArray(q.cands) ? q.cands : [];
  if (q.kind === "cpucharge" && cands.length >= 2) return [...cands.map((x) => ["pick:" + x.n, `《${String(x.n).split("／")[0]}》${x.n === q.card ? "（置いた）" : ""}`]), ["any", "どれでもいい"]];
  if (q.kind === "charge" && cands.length) return [...(QOPTS.charge || []), ...cands.filter((x) => x.n !== q.card).slice(0, 3).map((x) => ["pick:" + x.n, `本当は《${String(x.n).split("／")[0]}》を置くべきだった`])];
  return QOPTS[q.kind] || [];
}
// 方針を足す（同じ条件で同じ種類の行動は、新しいほうに置きかえる。まったく同じなら強さを上げる）
function lesAbout(t, opts) {
  const all = (opts.keys && opts.keys.length ? opts.keys : [ALL_ME]).flatMap((k) => loadLes(k, null, true));
  const les = [...new Map(all.map((l) => [l.id, l])).values()];
  const cs = findCardsIn(t, opts.cards || []);
  const W = ["攻撃", "殴", "マナ", "除去", "ドロー", "手札", "ブロック", "切り札", "守", "シールド", "序盤", "終盤"].filter((w) => t.includes(w));
  const hit = les.filter((l) => {
    const body = [l.say, l.src, l.goal, l.when].join(" ");
    return cs.length ? cs.some((n) => body.includes(String(n).split("／")[0]) || (l.lean || []).some((x) => x.f && (x.f.names || []).includes(n))) : W.some((w) => body.includes(w));
  });
  return hit.sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
}
function addPolicyTo(ps, it) {
  ps.forEach((p) => {
    const k = policyKey(it);
    const old = (p.notes.policy || []).find((x) => x && x.act && policyKey(x) === k);
    const same = old && JSON.stringify(old.act) === JSON.stringify(it.act);
    p.notes.policy = [...(p.notes.policy || []).filter((x) => x !== old), { ...it, ...(same ? { id: old.id, w: Math.min(3, (old.w || 1) + 1) } : {}) }].slice(-60);
  });
}
// カードの種類の言葉（「除去だから残す」→ 除去カード全部に）
const TAG_WORD = [["removal", /除去/], ["draw", /ドロー/], ["boost", /ブースト|マナ加速/], ["handes", /ハンデス/], ["blocker", /ブロッカー/], ["trigger", /トリガー/]];
const shortN = (n) => `《${String(n).split("／")[0]}》`;
// カードについての読み取り（part：{ n, rs, w, deg, cond, text }）を記録に入れる → { label, spread, ex: [足す例] }
// ctx：{ ps（記録）, attrOf, sit（質問の場面）, kind, card }
function applyCardPart(x, ctx) {
  const { ps, attrOf, sit } = ctx;
  const nm = shortN(x.n);
  const rs = x.rs;
  const exs = [];
  if (rs.includes("miss")) {
    if (x.n === ctx.card && /charge/.test(ctx.kind)) ps.forEach((p) => p.charge[x.n] > 0 && p.charge[x.n]--);
    return { label: `${nm}は、うっかりだったんだね（今のは覚えないでおく）`, ex: [] };
  }
  const roleR = ["fin", "def", "draw", "early"].find((r) => rs.includes(r)) || (rs.includes("nouse") || rs.includes("mana") ? "mana" : "");
  // 「序盤に使う」の序盤は、役わり（早めに使う）として読む
  const cond = (x.cond || []).filter((c) => !(rs.includes("early") && c.k === "turn" && c.op === "<=" && c.v <= 3));
  if (roleR && !cond.length && (roleR !== "mana" || !rs.some((r) => ["keep", "nomana", "fin", "combo"].includes(r)))) ps.forEach((p) => (p.notes.roles = { ...p.notes.roles, [x.n]: roleR }));
  const A = attrOf(x.n);
  const tg = (TAG_WORD.find(([t, re]) => re.test(x.text || "") && (A.tags || []).includes(t)) || [])[0];
  const w = x.w || 1;
  const base = { card: { ...A, ...(roleR ? { role: roleR } : {}) }, w, deg: x.deg || "", why: rs, ...(cond.length ? { cond } : sit ? { sit } : {}) };
  const add = (e) => exs.push({ ...base, ...e, w: (e.w || 1) * w });
  const cnt = (d) => ps.forEach((p) => (p.charge[x.n] = Math.max(0, (p.charge[x.n] || 0) + d * w)));
  if (rs.includes("civ")) add({ act: "charge", v: 1, gen: "civNeed" });
  if (rs.includes("dup")) add({ act: "charge", v: 1, gen: "dup" });
  if (["nouse", "mana", "right"].some((r) => rs.includes(r)) && !rs.includes("civ") && !rs.includes("dup")) {
    add({ act: "charge", v: 1, ...(tg ? { gen: "tag:" + tg } : {}) });
    cnt(2);
  }
  if (["nomana", "keep", "combo", "fin"].some((r) => rs.includes(r))) {
    add({ act: "charge", v: -1, ...(rs.includes("combo") && !rs.includes("keep") ? { w: 0.7 } : {}), ...(tg ? { gen: "tag:" + tg } : {}) });
    cnt(-2);
  }
  if (rs.includes("def") && !rs.includes("keep")) add({ act: "charge", v: -1, w: 0.5 });
  if (rs.includes("use")) {
    add({ act: "use", v: 1, ...(tg ? { gen: "tag:" + tg } : {}) });
    if (!rs.some((r) => POS.includes(r))) add({ act: "charge", v: -1, w: 0.7 });
  }
  if (rs.includes("early")) add({ act: "use", v: 1, ...(cond.length ? {} : { sit: { turn: 2 } }) });
  if (rs.includes("late") || (rs.includes("fin") && !rs.includes("early"))) add({ act: "use", v: -1, ...(cond.length ? {} : { sit: { turn: 2 } }), ...(tg ? { gen: "tag:" + tg } : {}) });
  // 同じことを2回言わない（「使わないからマナに置いていい」があれば「マナに置いていい」は出さない）
  const frags = [...new Set(rs.filter((r) => !((r === "mana" || r === "right") && rs.some((y) => ["nouse", "civ", "dup"].includes(y))) && !(r === "use" && rs.some((y) => ["early", "keep", "nomana"].includes(y))) && !(r === "nomana" && rs.includes("keep"))).map((r) => REASON_LABEL[r]).filter(Boolean))];
  if (!frags.length) return { label: "", ex: [] };
  const when = cond.length ? cond.map(condLabel).join("・") + "なら、" : "";
  const main = exs.find((e) => e.gen) || exs[0];
  return { label: `${when}${nm}は${frags.join("、")}${x.deg ? `（${x.deg}）` : ""}`, spread: main ? spreadLabel(main) : "", ex: exs };
}

const ASK_SAY = { noatk: "攻撃しなかった理由は", charge: "マナに置いた理由は", cpucharge: "マナに置くカードのことは", cpuuse: "カードを使うタイミングは", cpuatk: "攻撃のことは", cpufb: "CPUの動きの感想は", role: "カードの役わりは" };
// 選択肢（v）か自由な文（text）で答える。答えを記録に入れて、CPUの返事を返す
// opts.cards：文の中のカードを見つける候補の名前、opts.attr(n)：カードの特徴（cardAttrs。似たカードに広げるのに使う）
export function answerCpu(id, v, text = "", opts = {}) {
  const a = loadChat();
  const q = a.find((x) => x.id === id);
  if (!q) return "";
  if (q.kind === "guess") return answerGuess(a, q, v, text, opts);
  const t = String(text || "").trim().slice(0, 300);
  const cands = Array.isArray(q.cands) ? q.cands : [];
  const candN = cands.map((x) => x.n);
  const cardQ = ["role", "charge", "cpucharge"].includes(q.kind); // カードについての質問（カード名のない文も、このカードの話として読む）
  // 担当 お手本：「から」「なら」「てから」などがある、こみいった答えは区切って読む（cpuReason.js の readReason → learnReason）
  if (!v && t && !["cpupred", "deck", "manual", "cpufb"].includes(q.kind) && isComplexReason(t, [...new Set([q.card, ...candN, ...(opts.cards || [])].filter(Boolean))])) {
    const now = Date.now();
    const reply = learnReason(t, { keys: (q.keys || []).filter(Boolean), cards: [...new Set([q.card, ...candN, ...(opts.cards || [])].filter(Boolean))], attr: opts.attr, card: cardQ ? q.card : "", deck: opts.deck, noChat: true });
    const all = loadProfiles();
    laterDone(Object.values(all), id, now);
    saveProfiles(all);
    saveChat(loadChat().map((x) => (x.id === id ? { ...x, a: "text", text: t, reply, ans: now } : x)));
    return reply;
  }
  const R = t && !["cpupred", "deck", "manual"].includes(q.kind) ? readAnswer(t, { cards: [...new Set([q.card, ...candN, ...(opts.cards || [])].filter(Boolean))], card: cardQ ? q.card : "" }) : null;
  // 文で答えたときは、言葉から選択肢を読み取る（カードについての質問は、読み取りで何もわからなかったときだけ）
  if (!v && t && (!cardQ || !R || (!R.parts.length && !R.policies.length && !R.any))) {
    const W = {
      role: [[/受け|守|トリガー|ブロッカー/, "def"], [/序盤|早|最初|初動/, "early"], [/とどめ|フィニッシ|切り札|決め/, "fin"], [/マナ/, "mana"], [/ドロー|引|ブースト|加速/, "draw"]],
      charge: [[/使わ|いらな|不要/, "nouse"], [/色|文明/, "civ"], [/2枚|２枚|かぶ|ダブ|重/, "extra"], [/ミス|間違/, "miss"]],
      noatk: [[/トリガー|ブロッカー|怖|こわ/, "fear"], [/一気|まとめ|次の|ためて/, "burst"], [/守|残/, "keep"], [/ミス|忘|間違/, "miss"]],
      cpufb: [[/しすぎ|多すぎ/, "much"], [/しなさ|少な|消極/, "little"], [/マナ/, "mana"], [/ない|なし|大丈夫|良/, "ok"]],
      cpucharge: [[/使/, "use"], [/他|別|ほか/, "other"], [/いい|良|OK|オーケー/i, "ok"]],
      cpuuse: [[/早/, "early"], [/遅/, "late"], [/使わ|出さ|いらな/, "no"], [/いい|良|ナイス/, "ok"]],
      cpuatk: [[/しない|待|我慢|がまん/, "wait"], [/クリーチャー/, "cr"], [/プレイヤー|本体|顔/, "pl"], [/いい|良|ナイス/, "ok"]],
      cpupred: [[/違|ちが/, "no"], [/合|そう|正解/, "yes"]],
    }[q.kind] || [];
    const hit = W.find(([re]) => re.test(t));
    if (hit) v = hit[1];
  }
  const all = loadProfiles();
  const keys = (q.keys || []).filter(Boolean);
  const ps = keys.map((k) => prof(all, k, k.startsWith("自分：")));
  const each = (f) => ps.forEach(f);
  const N = (p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) });
  ps.forEach(N);
  const attrOf = (n) => {
    const c = cands.find((x) => x.n === n);
    const at = (c && c.a) || (n === q.card && (q.a || q.ca)) || (opts.attr && opts.attr(n)) || null;
    return { ...(at || {}), n };
  };
  const sit = q.sit || (q.turn ? { turn: +q.turn } : null);
  const got = []; // わかったこと
  const spreads = []; // 似たカード・似た場面への広げ方
  const exs = []; // 足す例
  const now = Date.now();
  const addEx = (e) => exs.push({ id: newId(), at: now, text: t || "", ...e });
  const cctx = { ps, attrOf, sit, kind: q.kind, card: q.card };
  let reply = "";
  const card = q.card ? shortN(q.card) : "";
  let parts = R ? R.parts.slice() : [];
  // ボタンの答えは、文の読み取りと同じ形にする
  const BTN = { role: { early: ["early"], draw: ["draw"], def: ["def"], fin: ["fin"], mana: ["mana"] }, charge: { nouse: ["nouse"], civ: ["civ"], extra: ["dup"], miss: ["miss"] }, cpucharge: { use: ["use"], other: ["nomana"] } };
  if (v && BTN[q.kind] && BTN[q.kind][v]) parts.unshift({ n: q.card, rs: BTN[q.kind][v], w: 1, deg: "", cond: [], text: "" });
  if (q.kind === "charge" && v && BTN.charge[v]) each((p) => (p.notes.why = { ...p.notes.why, [q.card]: v }));
  // マナに置いたカード：候補の中からどれが正しかったか
  if (q.kind === "cpucharge" || q.kind === "charge") {
    let pick = v && v.startsWith("pick:") ? v.slice(5) : "";
    let any = v === "any" || (!v && R && R.any);
    if (!pick && !any && R) {
      const pp = R.parts.find((x) => candN.includes(x.n) && x.n !== q.card && (x.rs.some((r) => POS.includes(r)) || !x.rs.length));
      if (pp) pick = pp.n;
      else if (q.kind === "cpucharge" && R.parts.some((x) => x.n === q.card && x.rs.some((r) => POS.includes(r)) && !x.rs.some((r) => ["nomana", "keep", "combo", "fin", "use"].includes(r)))) pick = q.card;
    }
    if (v === "ok") pick = q.card;
    if (pick) parts = parts.filter((x) => !(x.n === pick && x.rs.every((r) => r === "right" || r === "mana")));
    const phase = sit && sit.turn ? (sit.turn <= 3 ? "序盤" : sit.turn <= 6 ? "中盤" : "終盤") : "";
    if (pick && pick !== q.card) {
      each((p) => {
        p.charge[pick] = (p.charge[pick] || 0) + 2;
        p.charge[q.card] = Math.max(0, (p.charge[q.card] || 0) - 1.5);
      });
      const e1 = { act: "charge", v: 1, w: 1.2, card: attrOf(pick), why: ["right"], ...(sit ? { sit } : {}) };
      addEx(e1);
      addEx({ act: "charge", v: -1, w: 0.6, card: attrOf(q.card), why: ["wrong"], ...(sit ? { sit } : {}) });
      got.push(`${phase ? phase + "の" : ""}この場面では、${card}より${shortN(pick)}をマナに置く`);
      const sp = spreadLabel(e1);
      if (sp) spreads.push(sp);
    } else if (pick === q.card) {
      each((p) => (p.charge[q.card] = (p.charge[q.card] || 0) + 1.5));
      addEx({ act: "charge", v: 1, w: 0.7, card: attrOf(q.card), why: ["right"], ...(sit ? { sit } : {}) });
      got.push(`${card}をマナに置いたのは正解${cands.length > 1 ? `（${cands.filter((x) => x.n !== q.card).map((x) => shortN(x.n)).join("")}は残してよかった）` : ""}`);
    } else if (any) {
      each((p) => (p.charge[q.card] = (p.charge[q.card] || 0) + 0.5));
      got.push("この場面は、どれをマナに置いてもよかった");
    }
  }
  // カードについての読み取り（理由・条件・強さ）
  const unkCards = [];
  parts.forEach((x) => {
    const r = applyCardPart(x, cctx);
    if (r.label) {
      got.push(r.label);
      if (r.spread && !spreads.includes(r.spread)) spreads.push(r.spread);
      r.ex.forEach(addEx);
    } else if (x.n !== q.card || !got.length) unkCards.push(x.text ? `「${x.text.slice(0, 24)}」（${shortN(x.n)}のこと）` : shortN(x.n));
  });
  // カードの話ではない考え方（方針）。選択肢で答えた質問（攻撃など）は、条件のないものは足さない（「攻撃しない」がいつもになるのを防ぐ）
  const pols = R ? R.policies.filter((x) => cardQ || !v || (x.cond || []).length) : [];
  pols.forEach((x) => {
    const it = { id: newId(), ...x, w: 1, at: now };
    addPolicyTo(ps, it);
    got.push(it.loose ? `${actLabel(it.act)}（いつも少しだけ）` : policyLabel(it));
  });
  // 質問ごとの答え
  if (q.kind === "noatk" && v) {
    each((p) => {
      if (v === "fear" || v === "keep") p.notes.caution = (p.notes.caution || 0) + 1;
      if (v === "burst") p.notes.burst = (p.notes.burst || 0) + 1;
    });
    if (v === "fear" || v === "keep") addEx({ act: "atk", v: -1, w: 0.7, ...(sit ? { sit } : {}) });
    reply = { fear: "S・トリガーやブロッカーを警戒したんだね。CPUも似た場面では少し慎重にするよ。", burst: "次のターンに一気に攻めるためだったんだね。覚えたよ。", keep: "守りに残したんだね。CPUも似た場面では少し守りを考えるよ。", miss: "攻撃し忘れだったんだね。今のは気にしないでおくよ。" }[v] || "";
  } else if (q.kind === "cpufb" && v) {
    each((p) => {
      if (v === "much") p.notes.caution = (p.notes.caution || 0) + 2;
      if (v === "little") p.notes.caution = (p.notes.caution || 0) - 2;
    });
    reply = { much: "攻撃しすぎだったんだね。次はもう少しがまんするよ。", little: "もっと攻めたほうがよかったんだね。次は強気でいくよ！", mana: "マナの置き方だね。メモしておくよ。", ok: "よかった！ありがとう。" }[v] || "";
  } else if (q.kind === "manual" && v) {
    each((p) => (p.notes.free = [...(p.notes.free || []), { q: q.q, a: v === "fix" ? "直してほしい" : "気にしない", card: q.card || "", at: now }].slice(-50)));
    reply = v === "fix" ? `${card}の効果、直してほしいってメモしたよ。` : "了解！気にしないでおくね。";
  } else if (q.kind === "cpuuse" && v) {
    const tn = Math.max(1, +q.turn || 1);
    each((p) => {
      const u = p.use[q.card] || (p.use[q.card] = { c: 0, t: 0 });
      if (v === "no") {
        if (u.c > 0) (u.t -= u.t / u.c), u.c--;
        p.charge[q.card] = (p.charge[q.card] || 0) + 1;
      } else {
        u.c++;
        u.t += v === "early" ? tn + 2 : v === "late" ? Math.max(1, tn - 1) : tn;
      }
    });
    const A = attrOf(q.card);
    const e = { card: A, sit: { ...(sit || {}), turn: tn } };
    if (v === "early" || v === "no") addEx({ ...e, act: "use", v: -1, w: v === "no" ? 1 : 0.8 });
    if (v === "late") addEx({ ...e, act: "use", v: 1, w: 0.8, sit: { ...e.sit, turn: Math.max(1, tn - 1) } });
    if (v === "ok") addEx({ ...e, act: "use", v: 1, w: 0.5 });
    if (v === "no") addEx({ ...e, act: "charge", v: 1, w: 0.7 });
    const sp = v !== "ok" ? spreadLabel({ card: A }) : "";
    if (sp) spreads.push(sp);
    reply = { ok: `よかった！${card}はこのくらいで使うね。`, early: `早すぎたんだね。${card}はもう少しあとで使うようにするよ。`, late: `遅かったんだね。${card}はもっと早く使うようにするよ。`, no: `${card}は使わないほうがよかったんだね。マナに置くことも考えるよ。` }[v];
  } else if (q.kind === "cpuatk" && v) {
    each((p) => {
      if (v === "wait") p.notes.caution = (p.notes.caution || 0) + 1;
      if (v === "ok") p.notes.caution = Math.max(-4, (p.notes.caution || 0) - 0.5);
      if (v === "cr") p.atk.cr += 2;
      if (v === "pl") p.atk.pl += 2;
    });
    if (v === "wait") addEx({ act: "atk", v: -1, w: 1, ...(sit ? { sit } : {}) });
    if (v === "ok") addEx({ act: "atk", v: 1, w: 0.5, ...(sit ? { sit } : {}) });
    reply = { ok: "よかった！似た場面ではこの調子で攻めるね。", wait: "攻撃しないほうがよかったんだね。似た場面（シールドの枚数・ブロッカー）では少しがまんするよ。", cr: "クリーチャーを狙ったほうがよかったんだね。覚えたよ。", pl: "プレイヤーを狙ったほうがよかったんだね。覚えたよ。" }[v];
  } else if (q.kind === "cpupred" && v) {
    reply = v === "yes" ? "やった、合ってた！" : t ? `違ったんだね。本当は「${t.slice(0, 30)}」なんだね、メモしたよ。` : "違ったんだね。よかったら、本当のデッキを書いて教えてね。";
  } else if (q.kind === "deck" && (v || t)) {
    const arch = (t || v).slice(0, 30);
    each((p) => (p.notes.arch = arch));
    reply = `あなたのデッキは「${arch}」なんだね。次から相手のデッキを読むときに使うよ。`;
  }
  if (exs.length) each((p) => (p.notes.ex = [...(p.notes.ex || []), ...exs].slice(-150)));
  // 読めなかった所は、自由メモに（正直に伝える）
  // 「さっきと一緒」のような短い答えは、読めない文としてメモしない
  const sameAsBefore = (u) => isDismissive(u) && String(u).replace(/[\s、。！？!?]/g, "").length <= 12;
  const unk = R ? R.unknown.filter((u) => !pols.some((x) => x.text === u) && !sameAsBefore(u)) : [];
  if (!reply && t && sameAsBefore(t)) reply = "前と同じ考えだね。わかった！";
  unkCards.forEach((u) => unk.push(u.replace(/^「|」（.*$/g, "")));
  if (unk.length && !reply) each((p) => (p.notes.memo = [...(p.notes.memo || []), ...unk.map((u) => ({ id: newId(), text: u, at: now }))].slice(-50)));
  // 文の答えは、メモとしても残す
  if (t) each((p) => (p.notes.free = [...(p.notes.free || []), { q: q.q, a: t, card: q.card || "", at: now }].slice(-50)));
  const out = [];
  if (reply) out.push(reply);
  if (got.length) out.push(`わかった：${got.join("。")}。`);
  if (spreads.length) out.push(`似たカードにも広げるね：${spreads.join("。")}。`);
  if (R && R.loose.length) out.push(`「${R.loose.join("」「")}」は、まだ見分けられないから、いつも少しだけそうするね。`);
  if (unkCards.length) out.push(`${unkCards.join("、")}は、どう動けばいいかまだ読み取れなかった。メモしておくね。`);
  if (unk.length > unkCards.length && !reply) out.push(`「${unk.slice(0, unk.length - unkCards.length).map((u) => u.slice(0, 20)).join("」「")}」は、まだよく読み取れなかったからメモしておくね。`);
  if (!out.length) out.push(t ? "ごめん、どう動けばいいか読み取れなかった。メモしておくね。（「《カード》は色が必要なときだけマナへ」「序盤は軽いカードを使う」のように、理由やいつかを書いてくれると使えるよ）" : "ありがとう！");
  // 似た質問に同じような答え（「さっきと一緒」など）が続いたら、もうわかったので、しばらく聞かない
  const fam = famOfItem(q);
  if (ps.length) askKnownNote(ps, q, v === "text" || !v ? (R && R.any ? "any" : "") : v, now);
  const enough = ps.length && askNoteAnswer(ps, q, v, t, now);
  if (enough) out.push(`${ASK_SAY[fam] || askLabel(fam) + "は"}、もうわかったからしばらく聞かないね。`);
  reply = out.join("\n");
  // 答えたので「あとで答える」から外す（どの記録にあっても）。しばらく聞かないことにした質問はためる
  laterDone(Object.values(all), id, now);
  saveProfiles(all);
  if (enough) stockLater(a.filter((x) => x.id !== id && !x.a && !x.skip && famOfItem(x) === fam && x.kind !== "teach" && x.kind !== "query"));
  saveChat(a.map((x) => (x.id === id ? { ...x, a: v || "text", text: t, reply, ans: now } : enough && !x.a && !x.skip && famOfItem(x) === fam ? { ...x, skip: true, muted: true } : x)));
  return reply;
}
// 質問への自由な答えを、考える会話（cpuTalk.js の talkAnswer）で受け取った時の片づけ（似た質問の数え方・「あとで答える」から外す）
export function closeAsk(id, text) {
  const q = loadChat().find((x) => x.id === id);
  if (!q) return;
  const all = loadProfiles();
  const ps = laterKeys(q).map((k) => all[k]).filter(Boolean);
  if (ps.length) askKnownNote(ps, q, "", Date.now()), askNoteAnswer(ps, q, "", text, Date.now());
  ps.forEach((p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}), free: [...((p.notes || {}).free || []), { q: q.q, a: text, card: q.card || "", at: Date.now() }].slice(-50) }));
  laterDone(Object.values(all), id, Date.now());
  saveProfiles(all);
}
let idN = 0;
export const newId = () => Date.now().toString(36) + (idN++ % 1296).toString(36) + Math.random().toString(36).slice(2, 6);
// ---- CPUに教える（質問がなくても、こちらから文で教える） ----
// text：教える文。opts.keys：覚えさせる記録（CPUがまねする記録など）、opts.meKeys：自分のデッキの記録（デッキのタイプ用）、opts.cards：カード名の候補（文の中のカードを見つける）
// ---- 「こういう意味かな？」（あいまいな文の読み方を選んでもらう） ----
// 選んでもらった読み方は「すべての対戦」の notes.vlearn に覚えて、同じ文は次から聞かずにその読み方にする
function vagueLearned(all) {
  const out = {};
  const n = (all[ALL_ME] && all[ALL_ME].notes) || {};
  (n.vlearn || []).forEach((x) => x && x.k && (out[x.k] = x.items || null));
  return out;
}
// 「こういう意味かな？」で選んだ読み方を覚える（チャットの外：デッキ一覧の「CPUへの動き方」でも使う）。items が null なら「どれでもない」
export function rememberVague(vk, items) {
  if (!vk) return;
  const all = loadProfiles();
  const me = prof(all, ALL_ME, true);
  me.notes = { ...blank("", false).notes, ...(me.notes || {}) };
  me.notes.vlearn = [...(me.notes.vlearn || []).filter((x) => x && x.k !== vk), { id: newId(), k: vk, items: items ? items.map(({ cond, act, loose }) => ({ cond, act, ...(loose ? { loose } : {}) })) : null, at: Date.now() }].slice(-80);
  saveProfiles(all);
}
function answerGuess(a, q, v, text, opts) {
  const all = loadProfiles();
  const keys = [...new Set([...(q.keys || []), ALL_ME].filter(Boolean))];
  const ps = keys.map((k) => prof(all, k, String(k).startsWith("自分：")));
  ps.forEach((p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) }));
  const now = Date.now();
  const learn = (items) => {
    const me = prof(all, ALL_ME, true);
    me.notes.vlearn = [...(me.notes.vlearn || []).filter((x) => x && x.k !== q.vk), { id: newId(), k: q.vk, items, at: now }].slice(-80);
  };
  let reply = "";
  const t = String(text || "").trim();
  const i = /^g\d+$/.test(v || "") ? +v.slice(1) : -1;
  const o = i >= 0 && (q.gopts || [])[i];
  if (o) {
    const items = o.items.map((x) => ({ ...x, text: q.src }));
    // 「覚えたこと」に出す（keys の記録に入れる。ALL_ME は「すべての対戦」に）
    const tps = (q.keys || []).length ? (q.keys || []).map((k) => prof(all, k, String(k).startsWith("自分："))) : [prof(all, ALL_ME, true)];
    items.forEach((x) => addPolicyTo(tps, { id: newId(), ...x, w: 1, at: now }));
    learn(items.map(({ cond, act, loose }) => ({ cond, act, ...(loose ? { loose } : {}) })));
    reply = `わかった！こうするね：\n・${items.map(policyLabel).join("\n・")}\n（同じ言い方は、次からこの意味で読むね）`;
  } else if (v === "none" && !t) {
    learn(null);
    ps.slice(0, 1).forEach((p) => (p.notes.memo = [...(p.notes.memo || []), { id: newId(), text: q.src, at: now }].slice(-50)));
    reply = "そっか、ちがったね。メモしておくね。";
  } else if (t) {
    saveProfiles(all);
    reply = teachCpu(t, { keys: q.keys || [], cards: opts.cards || [], attr: opts.attr, noChat: true }) || "ありがとう！";
    const b = loadChat();
    saveChat(b.map((x) => (x.id === q.id ? { ...x, a: "text", text: t, reply, ans: now } : x)));
    chatNotify();
    return reply;
  }
  saveProfiles(all);
  saveChat(a.map((x) => (x.id === q.id ? { ...x, a: v || "text", reply, ans: now } : x)));
  chatNotify();
  return reply;
}

// 担当 cpurl：Gemini に言いかえてもらった方針を記録に足し、チャットに「こう読んだよ」を出す（cpuTeachAi.js）
const policyGroup = (a) => (a.k === "atk" ? "stance" : a.k + ":" + (a.tag || a.n || (a.f ? JSON.stringify(a.f) : "")));
// 直近の会話（Gemini に渡す）・いま覚えている決まり
export const chatCtx = (skip = null) =>
  loadChat()
    .filter((x) => !x.hold && !(skip && (x.wait || skip.has(x.id)))) // 返事待ち・いま考えている行は、会話の記録に入れない
    .slice(-10)
    .flatMap((x) => [x.user ? { who: "user", t: x.ft || x.user } : null, x.reply ? { who: "cpu", t: x.reply } : x.q ? { who: "cpu", t: x.q } : null, x.a && typeof x.a === "string" && !["teach", "query", "order", "info"].includes(x.a) ? { who: "user", t: x.text || x.a } : null])
    .filter(Boolean);
export const rulesOf = (ps) => ps.flatMap((p) => (p.notes && p.notes.policy) || []).filter((x) => x && x.act && x.id).map((x) => ({ id: String(x.id), label: policyLabel(x) }));
// 教えを Gemini で読み直す：①本当の意味 ②その意味の方針 ③言い直しで消す前の決まり。決まった読み方とちがえば置きかえて知らせる
export async function aiUnderstandChat(t, keys, at, newIds = [], guessIds = [], unk = []) {
  try {
    const { aiUnderstand } = await import("./cpuTeachAi.js");
    const all0 = loadProfiles();
    const ps0 = keys.map((k) => all0[k]).filter(Boolean);
    const r = await aiUnderstand(t, { chat: chatCtx().slice(0, -1), rules: rulesOf(ps0).filter((x) => !newIds.includes(x.id)) });
    if (!r) {
      if (unk.length) aiFillChat(unk.slice(0, 2), keys);
      return;
    }
    const all = loadProfiles();
    const ps = keys.map((k) => prof(all, k, k.startsWith("自分："))).filter(Boolean);
    ps.forEach((p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) }));
    // 意図に自信がない：推測で決まりを作らず聞き返す（さっき決まった読み方で入れた決まりも、答えを聞くまで外す）
    if (!r.sure && r.ask) {
      ps.forEach((p) => (p.notes.policy = (p.notes.policy || []).filter((x) => !(x && newIds.includes(x.id)))));
      saveProfiles(all);
      const c = loadChat().map((x) => (guessIds.includes(x.id) && !x.a ? { ...x, a: "ai", ans: Date.now(), skip: true } : x));
      const now = Date.now();
      c.push({ id: newId(), at: now, kind: "info", qk: "info:ask:" + now, q: `ごめん、「${t.slice(0, 24)}${t.length > 24 ? "…" : ""}」の意味がはっきりわからなかったから、まだ決まりにしないで聞くね。\n${r.ask}\n（教えるで答えてね）`, a: "info", ans: now });
      saveChat(c);
      chatNotify();
      return;
    }
    const before = new Set(ps.flatMap((p) => p.notes.policy || []).filter((x) => newIds.includes(x.id)).map((x) => policyLabel(x)));
    const after = r.items.map((x) => policyLabel({ ...x }));
    const same = after.length === before.size && after.every((l) => before.has(l));
    const gone = [];
    if (!same || r.replace.length) {
      ps.forEach((p) => {
        p.notes.policy = (p.notes.policy || []).filter((x) => {
          const del = x && (newIds.includes(x.id) || r.replace.includes(String(x.id)));
          if (del && r.replace.includes(String(x.id)) && !gone.includes(policyLabel(x))) gone.push(policyLabel(x));
          return !del;
        });
      });
      r.items.map((x) => ({ id: newId(), ...x, w: 1, at, src: "ai", text: t })).forEach((it) => addPolicyTo(ps, it));
      saveProfiles(all);
    }
    // こちらで読んだ意味で答えたので、「こういう意味かな？」の聞き返しは閉じる
    const c = loadChat().map((x) => (guessIds.includes(x.id) && !x.a ? { ...x, a: "ai", ans: Date.now(), skip: true } : x));
    const now = Date.now();
    const lines = [];
    if (r.intent) lines.push(`「${t.slice(0, 24)}${t.length > 24 ? "…" : ""}」は、${r.intent.replace(/。$/, "")}、ということだね。`);
    if (!same && after.length) lines.push(`こう直したよ：\n・${after.join("\n・")}`);
    else if (same && after.length) lines.push("さっきの読み方で合っていたよ。");
    if (gone.length) lines.push(`前の「${gone.join("」「")}」はやめるね。`);
    if (!after.length && r.ask) lines.push(r.ask);
    else if (!after.length) lines.push("動きの決まりにはしにくいから、メモとして覚えておくね。");
    if (lines.length) c.push({ id: newId(), at: now, kind: "info", qk: "info:ai:" + now, q: lines.join("\n"), a: "info", ans: now });
    saveChat(c);
    chatNotify();
  } catch {
    // 読み直せなくても、決まった読み方の結果は残っている
  }
}
export async function aiFillChat(sents, keys) {
  try {
    const { aiTeach } = await import("./cpuTeachAi.js");
    for (const u of sents) {
      const r = await aiTeach(u, { words: loadWords() });
      if (!r) continue;
      const all = loadProfiles();
      const ps = keys.map((k) => prof(all, k, k.startsWith("自分："))).filter(Boolean);
      ps.forEach((p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) }));
      const now = Date.now();
      const its = r.items.map((x) => ({ id: newId(), ...x, w: 1, at: now, src: "ai", text: u }));
      its.forEach((it) => addPolicyTo(ps, it));
      saveProfiles(all);
      const c = loadChat();
      c.push({ id: newId(), at: now, kind: "teach", qk: "teach:ai:" + now, user: u, a: "teach", reply: `「${u.slice(0, 30)}」を Gemini でこう読んだよ${r.note ? `（${r.note}）` : ""}：\n・${its.map(policyLabel).join("\n・")}\n（ちがっていたら、方針の一覧から消してね）`, ans: now });
      saveChat(c);
      chatNotify();
    }
  } catch {
    // 読めなくても、教えた文はメモに残っている
  }
}

export function teachCpu(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 300);
  if (!t) return "";
  const all = loadProfiles();
  const keys = [...new Set((opts.keys || []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  const each = (f) => keys.forEach((k) => f(prof(all, k, k.startsWith("自分："))));
  const N = (p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) });
  const got = [];
  const cards = findCardsIn(t, opts.cards || []);
  const short = (n) => `《${String(n).split("／")[0]}》`;
  // 文をカードごとの部分に分けて読む（「Aは早く、Bはマナに」など）
  const parts = t.split(/[。、,，\n！!]/).filter(Boolean);
  const roleFor = (s) =>
    /使わな|出さな|いらな|使うな|不要/.test(s) ? "nouse"
      : /マナ(?:に|へ)?(?:置|おい|チャージ)|マナでいい|マナ要員/.test(s) ? "mana"
      : /置かな|温存|残して|大事|大切/.test(s) ? "keep"
      : /切り札|とどめ|フィニッシ|決め|最後に/.test(s) ? "fin"
      : /守|受け|トリガー|ブロッカー|防御/.test(s) ? "def"
      : /ドロー|引い|引く|ブースト|加速|増や/.test(s) ? "draw"
      : /早|序盤|最初|初動|すぐ|1ターン目|2ターン目|２ターン目/.test(s) ? "early"
      : "";
  // 方針を足す（同じ条件で同じ種類の行動は、新しいほうに置きかえる。まったく同じなら強さを上げる）
  const addPolicy = (it) =>
    each((p) => {
      N(p);
      const k = policyKey(it);
      const old = (p.notes.policy || []).find((x) => x && x.act && policyKey(x) === k);
      const same = old && JSON.stringify(old.act) === JSON.stringify(it.act);
      p.notes.policy = [...(p.notes.policy || []).filter((x) => x !== old), { ...it, ...(same ? { id: old.id, w: Math.min(3, (old.w || 1) + 1) } : {}) }].slice(-60);
    });
  const sents = t.split(/[。！!？?\n]/).filter(Boolean);
  const usedSent = new Set();
  const tex = []; // 覚えた例
  const tspread = []; // 似たカードへの広げ方
  cards.forEach((n) => {
    const al = aliasOf(n);
    const seg = parts.filter((s) => al.some((a) => s.includes(a))).join("。") || t;
    // 条件つき（「相手のシールドが2枚以下なら《A》を使う」）は、そのカードの方針として覚える
    const sent = sents.find((s) => al.some((a) => s.includes(a))) || seg;
    const cs = condsIn(sent);
    const r = roleFor(seg) || (cs.length && /使|出|唱え|召喚|撃/.test(seg) ? "use" : "");
    if (!r) return;
    if (cs.length && !(r === "early" && cs.every((c) => c.k === "turn" && c.op === "<=" && c.v <= 3))) {
      const it = { id: newId(), cond: cs, act: { k: "card", n, v: /nouse|mana|keep/.test(r) ? "hold" : "use" }, text: sent, w: 1, at: Date.now() };
      addPolicy(it);
      usedSent.add(sent);
      got.push(policyLabel(it));
      return;
    }
    each((p) => {
      N(p);
      if (r === "nouse" || r === "mana") {
        p.notes.roles = { ...p.notes.roles, [n]: "mana" };
        p.charge[n] = (p.charge[n] || 0) + 2;
      } else if (r === "keep") {
        p.charge[n] = 0;
        if (p.notes.roles[n] === "mana" || /切り札|とどめ|フィニッシ/.test(seg)) p.notes.roles = { ...p.notes.roles, [n]: "fin" };
      } else p.notes.roles = { ...p.notes.roles, [n]: r };
    });
    // 覚えた例（カードの特徴つき）：似たカード・似た場面にも少し効く
    {
      const A = { ...((opts.attr && opts.attr(n)) || {}), n, ...(r === "keep" ? {} : { role: r === "nouse" ? "mana" : r }) };
      const tg = (TAG_WORD.find(([k, re]) => re.test(seg) && (A.tags || []).includes(k)) || [])[0];
      const g = tg ? { gen: "tag:" + tg } : {};
      const E = (e) => tex.push({ id: newId(), at: Date.now(), text: t, card: A, w: 1, why: [r], ...g, ...e });
      if (r === "nouse" || r === "mana") E({ act: "charge", v: 1 });
      if (r === "keep" || r === "fin") E({ act: "charge", v: -1 });
      if (r === "fin") E({ act: "use", v: -1, sit: { turn: 2 } });
      if (r === "early") E({ act: "use", v: 1, sit: { turn: 2 } });
      if (r === "def") E({ act: "charge", v: -1, w: 0.5 });
      if (r === "draw") E({ act: "use", v: 1, w: 0.5, sit: { turn: 2 } });
      const sp = tex.length ? spreadLabel(tex.find((e) => e.card.n === n && e.gen) || tex[tex.length - 1]) : "";
      if (sp && !tspread.includes(sp)) tspread.push(sp);
    }
    got.push({ nouse: `${short(n)}は使わずにマナに置く`, mana: `${short(n)}はマナに置いていい`, keep: `${short(n)}はマナに置かずに残す`, fin: `${short(n)}は切り札（あとで使う）`, def: `${short(n)}は守り（受け）のカード`, draw: `${short(n)}は手札やマナを増やすカード`, early: `${short(n)}は早めに使う` }[r]);
  });
  // 私のデッキは〜
  let archSent = "";
  {
    const m = t.match(/(?:私|僕|俺|自分|わたし|ぼく|おれ|こっち|こちら)の?デッキは、?「?([^」。、！!]{1,20}?)」?(?:デッキ)?(?:です|だよ|だ|なの|$)/);
    if (m && (opts.meKeys || []).length) {
      opts.meKeys.forEach((k) => (N(prof(all, k, true)).arch = m[1]));
      got.push(`あなたのデッキは『${m[1]}』`);
      archSent = m[0];
    }
  }
  // カードに関係ない、プレーの基本的な考え方（条件と行動）→ 方針として覚える
  const gen = t
    .replace(archSent || "\u0000", "")
    .split(/([。！!？?\n])/)
    .filter((sn) => !usedSent.has(sn))
    .map((sn) => sn.split(/([、,，])/).filter((cl) => !cards.some((n) => aliasOf(n).some((a) => cl.includes(a)))).join(""))
    .join("")
    .replace(/^[、,，。]+/, "");
  // 自分のデッキのタイプ（「私のデッキはビートダウン」）も、デッキに合った動き方として読む
  const archW = archSent && /ビート|速攻|アグロ|コントロール|ランプ|ブースト|コンボ/.test(archSent) ? `${archSent.replace(/^.*デッキは、?「?/, "").replace(/」?(?:デッキ)?(?:です|だよ|だ|なの)?$/, "")}だから。` : "";
  const learned = vagueLearned(all);
  const P = (gen + archW).replace(/[。！!？?\n、,，\s]/g, "") ? parsePolicy(archW + gen, { learned }) : { items: [], unknown: [], loose: [], guesses: [] };
  // 言い直し（「〜じゃなくて」「〜ってこと」）や「その場で比べて」の教えは、直前の教えで作った同じ種類の決まりを置きかえる（足していかない）
  const dropped = [];
  if (P.items.length && (P.correct || P.items.some((x) => x.act.k === "atk" && x.act.v === "judge"))) {
    const prev = [...loadChat()].reverse().find((x) => x.kind === "teach" && x.user && !String(x.qk || "").startsWith("teach:ai"));
    const grp = new Set(P.items.map((x) => policyGroup(x.act)));
    const judgeFix = P.correct && P.items.some((x) => x.act.k === "atk" && x.act.v === "judge");
    if (prev || judgeFix)
      each((p) => {
        N(p);
        p.notes.policy = (p.notes.policy || []).filter((x) => {
          // 直前の教えの同じ種類の決まり。「その場で比べて」への言い直しなら、ターンだけの条件・条件なしの決まった攻め方（いつも攻撃しない など）も置きかえる
          const fixedAtk = judgeFix && x && x.act && x.act.k === "atk" && x.act.v !== "judge" && (x.cond || []).every((c) => c.k === "turn");
          const hit = x && x.act && ((prev && Math.abs((x.at || 0) - prev.at) < 15000 && grp.has(policyGroup(x.act))) || fixedAtk);
          if (hit && !dropped.includes(policyLabel(x))) dropped.push(policyLabel(x));
          return !hit;
        });
      });
  }
  const newIds = [];
  P.items.forEach((x) => {
    const it = { id: newId(), ...x, w: 1, at: Date.now() };
    addPolicy(it);
    newIds.push(it.id);
    got.push(it.loose ? `${actLabel(it.act)}（いつも少しだけ）` : policyLabel(it));
  });
  // 読めなかった文は自由メモに
  const unk = P.items.length || cards.length ? P.unknown : P.unknown.length ? P.unknown : [];
  if (unk.length) each((p) => (N(p).memo = [...(p.notes.memo || []), ...unk.map((u) => ({ id: newId(), text: u, at: Date.now() }))].slice(-50)));
  // 文はメモとしても残す
  each((p) => (N(p).free = [...(p.notes.free || []), { q: "教えてくれたこと", a: t, card: cards[0] || "", at: Date.now() }].slice(-50)));
  if (tex.length) each((p) => (N(p).ex = [...(p.notes.ex || []), ...tex].slice(-150)));
  saveProfiles(all);
  const notes = [];
  if (P.loose.length) notes.push(`「${P.loose.join("」「")}」は、まだ見分けられないから、いつも少しだけそうするね`);
  if (unk.length && (got.length || P.guesses.length)) notes.push(`「${unk.map((u) => u.slice(0, 20)).join("」「")}」は、まだうまく使えないかも（メモしておくね）`);
  // あいまいな文：「こういう意味かな？」で読み方を選んでもらう（1回に2つまで）
  const gs = (P.guesses || []).slice(0, 2);
  if (dropped.length) notes.unshift(`前に覚えた「${dropped.join("」「")}」はやめるね`);
  const reply = got.length
    ? `わかった！こうするね：\n・${got.join("\n・")}${tspread.length ? `\n似たカードにも広げるね：${tspread.join("。")}。` : ""}${notes.length ? "\nただし、" + notes.join("。") + "。" : ""}${gs.length ? "\nあと、わからない所があったから聞くね。" : ""}`
    : gs.length
      ? notes.length ? `${notes.join("。")}。` : ""
      : cards.length
        ? `${cards.map(short).join("")}のことだね。メモしておくよ。（「マナに置いていい」「早めに使う」「切り札」などがあると、動きに使えるよ）`
        : `「${t.slice(0, 16)}${t.length > 16 ? "…" : ""}」は、どんな場面でどう動いてほしいってこと？`;
  const now = Date.now();
  const guessItems = gs.map((g, i) => ({ id: newId(), at: now + 1 + i, kind: "guess", qk: "guess:" + now + ":" + i, q: `「${g.text.slice(0, 40)}」は、こういう意味かな？`, t: "近いものを選んでね。ちがえば「どれでもない」か、自由に書いてね", src: g.text, vk: g.key, gopts: g.opts.map((o) => ({ key: o.key, items: o.items, label: o.items.map(policyLabel).join("。") })), keys }));
  if (opts.out) Object.assign(opts.out, { got, unk, guess: guessItems, spread: tspread, notes });
  if (opts.noChat) return reply;
  const a = loadChat();
  a.push({ id: newId(), at: now, kind: "teach", qk: "teach:" + now, user: t, a: "teach", reply, ans: now }, ...guessItems);
  saveChat(a);
  // 担当 cpurl：読めなかった文（抽象的な言い方など）は、Gemini に方針へ言いかえてもらう（キーがあるときだけ。あとから返事を足す）
  // 会話の流れと今の決まりを見て、教えの本当の意味を Gemini に読み直してもらう（キーがあるときだけ。ちがう読み方なら直して知らせる）
  if (!opts.noAi) aiUnderstandChat(t, keys, now, newIds, guessItems.map((g) => g.id), unk);
  return reply || guessItems.map((g) => g.q + "\n" + g.gopts.map((o) => "・" + o.label).join("\n")).join("\n");
}

// ---- CPUへの指示（チャット）：質問の設定（cpuOrder.js の parseAskOrder）と、動き方・カードのこと（teachCpu） ----
// 指示の文か（質問の設定が1つでもある）
export const isAskOrder = (text) => String(text || "").split(/[。！!\n]/).some((x) => parseAskOrder(x));
const ORDER_FAM_L = (fams) => [...new Set(fams.map((f) => askLabel(f)))].join("・");
// opts：teachCpu と同じ（keys・meKeys・cards・attr）＋ curId（「この質問」＝いまの質問）
export function orderCpu(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 300);
  if (!t) return "";
  const sents = t.split(/[。！!\n]/).map((x) => x.trim()).filter(Boolean);
  const got = [];
  const ng = [];
  const rest = [];
  const now = Date.now();
  let chat = loadChat();
  const all = loadProfiles();
  prof(all, ALL_ME, true);
  const ps = Object.values(all).filter(Boolean);
  const orders = [];
  sents.forEach((sn) => {
    const o = parseAskOrder(sn);
    if (!o) return rest.push(sn);
    let fams = o.fams || [];
    if (fams.includes("this")) {
      const q = (opts.curId && chat.find((x) => x.id === opts.curId)) || [...chat].reverse().find((x) => x.kind !== "teach" && x.kind !== "query" && x.kind !== "order" && x.kind !== "info" && x.q);
      if (!q) return ng.push(`「${sn}」は、どの質問のことかわからなかった（まだ質問していないみたい）`);
      fams = [famOfItem(q)];
    }
    if (o.k === "mute") {
      fams.forEach((f) => askMute(ps, f, o.off ? "off" : "user", now));
      // まだ答えていない同じ種類の質問は飛ばして「あとで答える」にためる
      const hit = (x) => !x.a && !x.skip && fams.includes(famOfItem(x)) && !["teach", "query", "order"].includes(x.kind);
      stockLaterIn(all, chat.filter(hit), now);
      chat = chat.map((x) => (hit(x) ? { ...x, skip: true, muted: true } : x));
      const label = `${ORDER_FAM_L(fams)}の質問は${o.off ? "もう聞かない（「質問をまた聞いて」で戻せるよ）" : "しばらく聞かない"}`;
      got.push(label);
      orders.push({ act: { k: "mute", fams, off: !!o.off }, label, text: sn });
    } else if (o.k === "off" || o.k === "on") {
      askSetOff(ps, o.k === "off", now);
      const label = o.k === "off" ? "質問モードをオフにする（こちらからは質問しないよ。「質問モードオン」か「質問をまた聞いて」で戻せるよ）" : "質問モードをオンにする";
      got.push(label);
      orders.push({ act: { k: o.k }, label, text: sn });
    } else if (o.k === "unmute") {
      const keys = fams.length ? fams : [...new Set(askMuted(ps).map((x) => x.key))];
      keys.forEach((k) => askUnmute(ps, k, now));
      if (!fams.length && askCap(ps) === 0) askSetCap(ps, null, now);
      // 「質問をまた聞いて」（種類なし）は質問モードもオンにもどす
      const wasOff = !fams.length && askIsOff(ps);
      if (wasOff) askSetOff(ps, false, now);
      const label = fams.length ? `${ORDER_FAM_L(fams)}の質問をまた聞く` : wasOff ? "質問モードをオンにして、止めていた質問もまた聞く" : "止めていた質問をまた聞く";
      got.push(label);
      orders.push({ act: { k: "unmute", fams }, label, text: sn });
    } else if (o.k === "cap") {
      askSetCap(ps, o.n, now);
      const label = o.n > 0 ? `質問は1回の対戦で${o.n <= 9 ? `${o.n}つ` : `${o.n}個`}までにする` : "質問はしないようにする（「質問をまた聞いて」で戻せるよ）";
      got.push(label);
      orders.push({ act: { k: "cap", n: o.n }, label, text: sn });
    } else if (o.k === "uncap") {
      askSetCap(ps, null, now);
      got.push("質問の数の上限をなくす");
      orders.push({ act: { k: "uncap" }, label: "質問の数の上限をなくす", text: sn });
    }
  });
  if (orders.length) {
    const n = all[ALL_ME].notes;
    n.order = [...(n.order || []), ...orders.map((x) => ({ id: newId(), at: now, ...x }))].slice(-40);
  }
  saveProfiles(all);
  const out = [];
  if (got.length) out.push(`わかった：${got.join("。")}。`);
  if (ng.length) out.push(`${ng.join("。")}。`);
  // 動き方・カードのこと（読めない所は teachCpu が正直に言う）
  if (rest.length) out.push(teachCpu(rest.join("。"), { ...opts, noChat: true }));
  const reply = opts.nick ? opts.nick.note(out.join("\n")) : out.join("\n");
  chat.push({ id: newId(), at: now, kind: "order", qk: "order:" + now + Math.random().toString(36).slice(2, 5), user: opts.nick ? opts.nick.said : t, a: "order", reply, ans: now });
  saveChat(chat);
  return reply;
}
// all（読みこんだ記録）にためる（保存は呼んだ側）
function stockLaterIn(all, items, now) {
  items.forEach((x) => laterAdd(laterKeys(x).map((k) => prof(all, k, String(k).startsWith("自分："))), x, now));
}

// ---- 覚えたこと（教えてもらった方針・カードの役わり・メモ）を見る・消す ----
// keys：見る記録。方針は「自分：すべての対戦」のものも出す（すべてのCPUに効く）
export function listTaught(keys) {
  const all = loadProfiles();
  const ks = [...new Set([...(keys || []).filter(Boolean), ALL_ME])];
  const policies = [];
  const roles = [];
  const memos = [];
  const examples = [];
  const orders = [];
  const lessons = [];
  const seen = new Set();
  ks.forEach((k) => {
    const n = (all[k] && all[k].notes) || {};
    (n.les || []).forEach((x) => x && x.id && !seen.has(x.id) && (seen.add(x.id), lessons.push({ id: x.id, label: lessonLabel(x), sub: lessonSub(x), at: x.at || 0, unread: !(x.lean || []).length && !(x.ideas || []).some(ideaLinked) })));
    (n.words || []).forEach((x) => x && x.w && !seen.has("w:" + x.w) && (seen.add("w:" + x.w), lessons.push({ id: "w:" + x.w, label: `言葉：「${x.w}」は「${x.to}」の意味`, sub: "", at: x.at || 0 })));
    (n.policy || []).forEach((x) => x && x.act && !seen.has(x.id) && (seen.add(x.id), policies.push({ id: x.id, label: policyLabel(x), text: x.text || "", act: actLabel(x.act), loose: !!x.loose, src: k, at: x.at || 0 })));
    if ((keys || []).includes(k) || k === ALL_ME)
      Object.entries(n.roles || {}).forEach(([c, r]) => !roles.some((y) => y.n === c) && roles.push({ id: "r:" + c, n: c, r, label: `《${String(c).split("／")[0]}》：${ROLES[r] || r}` }));
    (n.memo || []).forEach((x) => x && !seen.has(x.id) && (seen.add(x.id), memos.push({ id: x.id, text: x.text, at: x.at || 0 })));
    (n.order || []).forEach((x) => x && x.act && !seen.has(x.id) && (seen.add(x.id), orders.push({ id: x.id, label: x.label, text: x.text || "", at: x.at || 0 })));
    (n.ex || []).forEach((x) => x && x.act && !seen.has(x.id) && (seen.add(x.id), examples.push({ id: x.id, label: exLabel(x), sub: [spreadLabel(x), x.text ? `元の文：${x.text}` : ""].filter(Boolean).join("　"), at: x.at || 0 })));
  });
  examples.sort((a, b) => b.at - a.at);
  policies.sort((a, b) => b.at - a.at);
  memos.sort((a, b) => b.at - a.at);
  orders.sort((a, b) => b.at - a.at);
  lessons.sort((a, b) => b.at - a.at);
  return { policies, roles, memos, examples, orders, lessons };
}
// 1つ消す（id：方針・メモの id、カードの役わりは "r:カード名"）。どの記録にあっても消す
export function forgetTaught(id) {
  const all = loadProfiles();
  // CPUへの指示（質問の設定）を消す：その設定も元にもどす
  const od = Object.values(all).flatMap((p) => (p && p.notes && p.notes.order) || []).find((x) => x && x.id === id);
  if (od && od.act) {
    const ps = Object.values(all).filter(Boolean);
    if (od.act.k === "mute") od.act.fams.forEach((f) => askUnmute(ps, f));
    if (od.act.k === "cap") askSetCap(ps, null);
    if (od.act.k === "off") askSetOff(ps, false);
  }
  Object.values(all).forEach((p) => {
    const n = p && p.notes;
    if (!n) return;
    if (id.startsWith("r:")) {
      const c = id.slice(2);
      if (n.roles && n.roles[c]) {
        const { [c]: _x, ...rest } = n.roles;
        n.roles = rest;
      }
    } else {
      if (n.policy) n.policy = n.policy.filter((x) => x && x.id !== id);
      if (n.memo) n.memo = n.memo.filter((x) => x && x.id !== id);
      if (n.les) n.les = n.les.filter((x) => x && x.id !== id);
      if (n.words) n.words = n.words.filter((x) => x && "w:" + x.w !== id);
      if (n.ex) n.ex = n.ex.filter((x) => x && x.id !== id);
      // お手本を消す：その理由から足した方針も消す
      if (n.demo && n.demo.some((x) => x && x.id === id)) {
        n.demo = n.demo.filter((x) => x && x.id !== id);
        if (n.policy) n.policy = n.policy.filter((x) => x && x.demo !== id);
      }
      if (n.order) n.order = n.order.filter((x) => x && x.id !== id);
    }
  });
  saveProfiles(all);
  try {
    window.dispatchEvent(new Event("dmlog-cpu-chat"));
  } catch {
    // ignore
  }
}

// ---- お手本モード（cpuDemo.js）：人がCPUのかわりに操作した判断を覚える ----
// チャットに1つ足す（返事だけのもの。kind "teach" なら答えはいらない）
export function pushChat(item) {
  const a = loadChat();
  a.push({ id: newId(), at: Date.now(), ...item });
  saveChat(a);
}
// d：お手本1つ（cpuDemo.js の形）。keys：覚えさせる記録（CPUがまねする記録）。id を返す
export function recordDemo(keys, d) {
  const all = loadProfiles();
  const ks = [...new Set((keys || []).filter(Boolean))];
  if (!ks.length) ks.push(ALL_ME);
  const id = d.id || "dm" + newId();
  ks.forEach((k) => {
    const p = prof(all, k, k.startsWith("自分："));
    p.notes = { ...blank("", false).notes, ...(p.notes || {}) };
    p.notes.demo = [...(p.notes.demo || []).filter((x) => x && x.id !== id), { ...d, id, at: d.at || Date.now() }].slice(-200);
  });
  saveProfiles(all);
  return id;
}
// お手本のターンの使った順番を、コンボの並びとして強めに数える（cpu.js の addSeqs。お手本は2回分）
export function recordDemoSeq(keys, used, turn) {
  if (!used || used.length < 2) return;
  const all = loadProfiles();
  [...new Set((keys || []).filter(Boolean))].forEach((k) => addSeqs(prof(all, k, k.startsWith("自分：")), used, turn, 2));
  saveProfiles(all);
}
export function findDemo(id) {
  const all = loadProfiles();
  for (const p of Object.values(all)) {
    const d = ((p && p.notes && p.notes.demo) || []).find((x) => x && x.id === id);
    if (d) return d;
  }
  return null;
}
// お手本の理由に答える：k は理由のボタン（cpuDemo.js の REASON_OPTS）か "text"（文。複雑な文も読む：learnReason）。
// 覚えた例・方針・役わりを足し、チャットに「わかった：〜」を出して返事を返す
export function answerDemo(id, k, text = "", opts = {}) {
  const all = loadProfiles();
  const ps = Object.values(all).filter((p) => p && p.notes && (p.notes.demo || []).some((x) => x && x.id === id));
  const d = ps.length ? ps[0].notes.demo.find((x) => x.id === id) : null;
  if (!d) return "";
  const lines = [];
  let user = "";
  if (k && k !== "text") {
    const r = reasonEffects(d, k);
    const opt = (REASON_OPTS[d.act] || []).find((x) => x[0] === k);
    user = `お手本「${demoLabel(d)}」の理由：${opt ? opt[1] : k}`;
    ps.forEach((p) => {
      const dd = p.notes.demo.find((x) => x.id === id);
      dd.why = [...new Set([...(dd.why || []), k])];
      dd.rex = [...(dd.rex || []).filter((x) => !String(x.id).startsWith(id + ":r" + k)), ...r.rex];
      if (r.any) dd.any = true;
      r.pol.forEach((it) => addPolicyTo([p], it));
      if (Object.keys(r.roles).length) p.notes.roles = { ...(p.notes.roles || {}), ...r.roles };
    });
    saveProfiles(all);
    if (r.label) lines.push(r.label);
  }
  let rep2 = "";
  if (text && String(text).trim()) {
    user = user ? `${user}／${text}` : `お手本「${demoLabel(d)}」の理由：${text}`;
    ps.forEach((p) => {
      const dd = p.notes.demo.find((x) => x.id === id);
      dd.text = String(text).slice(0, 200);
    });
    saveProfiles(all);
    rep2 = learnReason(text, { ...opts, keys: opts.keys || ps.map((p) => p.name).filter(Boolean), card: d.n, sit: d.sit, noChat: true });
  }
  const reply = lines.length ? `わかった：\n・${lines.join("\n・")}${rep2 ? "\n" + rep2.replace(/^わかった[：！!]\s*/, "") : ""}` : rep2 || "ありがとう！お手本として覚えておくね。";
  pushChat({ kind: "teach", qk: "demo:" + id + ":" + Date.now(), user, a: "teach", reply, ans: Date.now(), demo: id });
  return reply;
}
// お手本の一覧（覚えたこと）
export function listDemos(keys) {
  const all = loadProfiles();
  const ks = [...new Set([...(keys || []).filter(Boolean), ALL_ME])];
  const seen = new Set();
  const out = [];
  ks.forEach((k) =>
    ((all[k] && all[k].notes && all[k].notes.demo) || []).forEach((d) => {
      if (!d || seen.has(d.id)) return;
      seen.add(d.id);
      const why = (d.why || []).map((w) => ((REASON_OPTS[d.act] || []).find((x) => x[0] === w) || [])[1]).filter(Boolean);
      out.push({ id: d.id, label: demoLabel(d), sub: [why.length ? `理由：${why.join("・")}` : "", d.text ? `理由の文：${d.text}` : ""].filter(Boolean).join("　") || "理由はまだ聞いていない", at: d.at || 0, act: d.act });
    })
  );
  return out.sort((a, b) => b.at - a.at);
}

// ---- こみいった文を読んで覚える（cpuReason.js の readReason → 覚えた例・方針・デッキの理解・コンボ。残りは teachCpu） ----
// opts：{ keys, cards, attr(n), card（話のカード）, sit（場面）, deck: { names }（CPUのデッキ。予定・コンボ・役わりを直す）, meKeys, noChat }
// 返事：「わかった：・〜 ・〜」と、読めなかった所（「ここはよくわからなかった：『…』」）。あいまいな所は「こういう意味かな？」（kind "guess"）
export function learnReason(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 400);
  if (!t) return "";
  const R = readReason(t, opts);
  const all = loadProfiles();
  const keys = [...new Set((opts.keys || []).filter(Boolean))];
  if (!keys.length) keys.push(ALL_ME);
  const ps = keys.map((k) => prof(all, k, k.startsWith("自分：")));
  ps.forEach((p) => (p.notes = { ...blank("", false).notes, ...(p.notes || {}) }));
  const attr = (n) => ({ ...((opts.attr && opts.attr(n)) || {}), n });
  const deck = opts.deck && (opts.deck.names || []).length ? opts.deck.names : null;
  const now = Date.now();
  const exs = [];
  const got = [];
  const E = (e) => exs.push({ id: newId(), at: now, text: t, w: 1.5, why: ["reason"], ...e });
  R.items.forEach((it) => {
    if (it.k === "plan") {
      if (deck && it.turn) editDeckInfo(deck, { want: { [it.n]: it.turn } });
      E({ act: "use", v: 1, card: attr(it.n), ...(it.turn ? { sit: { turn: it.turn } } : {}) });
      E({ act: "charge", v: -1, card: { n: it.n } });
    } else if (it.k === "civ") E({ act: "charge", v: 1, gen: "civNeed", card: { civ: [it.civ] } });
    else if (it.k === "dup") E({ act: "charge", v: 1, gen: "dup", card: attr(it.n) });
    else if (it.k === "combo") {
      const key = routeKey(it.steps);
      if (deck) editDeckInfo(deck, { combos: [{ id: "taught:" + key, goal: it.goal, src: "taught", routes: [{ key, steps: it.steps, src: "taught", strict: !!it.strict, ex: it.ex, c: 0, win: 0, at: now }] }], roles: Object.fromEntries(Object.entries(it.roles).map(([n, r]) => [n, r])) });
      ps.forEach((p) => Object.entries(it.roles).forEach(([n, r]) => (p.notes.roles = { ...p.notes.roles, [n]: r })));
    } else if (it.k === "fin") {
      ps.forEach((p) => (p.notes.roles = { ...p.notes.roles, [it.n]: "fin" }));
      if (deck) editDeckInfo(deck, { roles: { [it.n]: "fin" } });
    } else if (it.k === "protect") {
      ps.forEach((p) => (p.notes.roles = { ...p.notes.roles, [it.n]: "key" }));
      if (deck) editDeckInfo(deck, { roles: { [it.n]: "key" } });
    } else if (it.k === "cardpol") addPolicyTo(ps, { id: newId(), cond: it.cond, act: { k: "card", n: it.n, v: it.v }, text: t, w: 1, at: now });
    else if (it.k === "pol") addPolicyTo(ps, { id: newId(), ...it.item, text: t, w: 1, at: now });
    if (it.label) got.push(it.label);
  });
  if (exs.length) ps.forEach((p) => (p.notes.ex = [...(p.notes.ex || []), ...exs].slice(-150)));
  if (R.items.length) ps.forEach((p) => (p.notes.free = [...(p.notes.free || []), { q: "教えてくれたこと", a: t, card: opts.card || "", at: now }].slice(-50)));
  saveProfiles(all);
  // ゲームの考え方（「序盤はマナを伸ばすのが大事」など。cpuPrinciples.js）
  const pr = R.items.filter((x) => x.k === "princ").flatMap((x) => teachPrinciple(x.text));
  pr.forEach((x) => got.push(`考え方：${x.label}${x.neg ? "（弱める）" : "（強める）"}`));
  // 読めなかった節は、これまでの読み方へ（話のカードがあれば、そのカードの話として）
  const rest = R.rest.filter((x) => !isFiller(x) && !(pr.length && R.items.length === 0 && false));
  let unk = [];
  let guess = [];
  let restReply = "";
  if (rest.length) {
    let rt = rest.join("。");
    if (opts.card && !findCardsIn(rt, opts.cards || []).length) rt = `《${opts.card}》は${rt}`;
    const out = {};
    restReply = teachCpu(rt, { keys, cards: [...new Set([...(opts.cards || []), ...(opts.card ? [opts.card] : [])])], attr: opts.attr, meKeys: opts.meKeys, noChat: true, out });
    (out.got || []).forEach((g) => got.push(g));
    (out.spread || []).length && got.push(`似たカードにも広げるね：${out.spread.join("。")}`);
    unk = (out.unk || []).filter((u) => !isFiller(u));
    guess = out.guess || [];
    // 何も読めなかった所
    if (!(out.got || []).length && !guess.length) unk = [...new Set([...rest.filter((x) => x.replace(/[《》]/g, "").length >= 3), ...unk])];
  }
  const lines = [];
  if (got.length) lines.push(`わかった：\n・${[...new Set(got)].join("\n・")}`);
  if (unk.length) lines.push(`ここはよくわからなかった：「${unk.map((u) => u.slice(0, 24)).join("」「")}」${guess.length ? "" : "（メモしておくね）"}`);
  if (guess.length) lines.push("わからない所は、こういう意味かな？を下に出したよ。近いものを選んでね");
  const reply = lines.join("\n") || restReply || "ありがとう！まだ動きには結びつけられなかったから、メモしておくね。";
  if (opts.out) Object.assign(opts.out, { got: [...new Set(got)], unk, guess });
  if (!opts.noChat) {
    const a = loadChat();
    a.push({ id: newId(), at: now, kind: "teach", qk: "teach:" + now, user: t, a: "teach", reply, ans: now }, ...guess);
    saveChat(a);
  } else if (guess.length && !opts.out) {
    const a = loadChat();
    a.push(...guess);
    saveChat(a);
  }
  return reply;
}
// 文が「こみいった文」か（予定・コンボ・色・2枚目・反対の条件などがある）。チャットで教えるとき、こちらで読む
export function isComplexReason(text, cards = []) {
  return readReason(text, { cards }).items.some((x) => ["plan", "combo", "civ", "dup", "cardpol", "protect"].includes(x.k));
}

// ---- 育てているCPUだけを書き出す・読み込む ----
// names：書き出す記録の名前（なければすべて）。CPU用に直したデッキ・チャットも入れる
export function exportCpuData(names) {
  const all = loadProfiles();
  const pick = names && names.length ? Object.fromEntries(Object.entries(all).filter(([k]) => names.includes(k))) : all;
  let deck = null;
  try {
    deck = JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null");
  } catch {
    deck = null;
  }
  return { type: "dmlog-cpu", v: 1, at: Date.now(), prof: pick, deck, chat: names && names.length ? [] : loadChat(), deckinfo: loadDeckInfo(), games: loadGames(), princ: loadPrincEdits(), ...(names && names.length ? {} : { plan: plansRaw() }) };
}
// 教えてもらったこと（方針・メモ・カードの役わり・理由・感想・覚えた例）は、もう一方の記録からも足す（同じ id・同じ条件と種類なら keep 側のまま）
export function mergeTaught(keep, other) {
  const a = (keep.notes = { ...blank("", false).notes, ...(keep.notes || {}) });
  const b = (other && other.notes) || {};
  const ks = new Set((a.policy || []).filter((x) => x && x.act).flatMap((x) => [x.id, policyKey(x)]));
  a.policy = [...(a.policy || []), ...(b.policy || []).filter((x) => x && x.act && !ks.has(x.id) && !ks.has(policyKey(x)))];
  const ms = new Set((a.memo || []).map((x) => x && x.id));
  a.memo = [...(a.memo || []), ...(b.memo || []).filter((x) => x && !ms.has(x.id))].slice(-50);
  a.roles = { ...(b.roles || {}), ...(a.roles || {}) };
  a.why = { ...(b.why || {}), ...(a.why || {}) };
  const fk = (x) => JSON.stringify([x && x.q, x && x.a, x && x.card]);
  const fs = new Set((a.free || []).map(fk));
  a.free = [...(a.free || []), ...(b.free || []).filter((x) => x && !fs.has(fk(x)))].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-50);
  if (!a.caution && b.caution) a.caution = b.caution;
  if (!a.burst && b.burst) a.burst = b.burst;
  if (!a.arch && b.arch) a.arch = b.arch;
  const os = new Set((a.order || []).map((x) => x && x.id));
  a.order = [...(a.order || []), ...(b.order || []).filter((x) => x && x.act && !os.has(x.id))].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-40);
  const vs = new Set((a.vlearn || []).map((x) => x && x.k));
  a.vlearn = [...(a.vlearn || []), ...(b.vlearn || []).filter((x) => x && x.k && !vs.has(x.k))].slice(-80);
  const es = new Set((a.ex || []).map((x) => x && x.id));
  a.ex = [...(a.ex || []), ...(b.ex || []).filter((x) => x && x.act && !es.has(x.id))].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-150);
  const ls = new Set((a.les || []).map((x) => x && x.id));
  if ((a.les || []).length || (b.les || []).length) a.les = [...(a.les || []), ...(b.les || []).filter((x) => x && x.id && !ls.has(x.id))].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-60);
  const ws = new Set((a.words || []).map((x) => x && x.w));
  if ((b.words || []).length) a.words = [...(a.words || []), ...b.words.filter((x) => x && x.w && !ws.has(x.w))].slice(-40);
  mergeDemo(a, b);
  return keep;
}
// CPUの記録を、この端末の記録に足す（同じ名前の記録はプレーの数を足し、教えたことをまぜる。同じ分は二重に足さない：importMerge.js の mergeCpuAll）
// 戻り値 { added, merged, same, lines, games }
export function mergeCpuProfiles(prof) {
  const all = loadProfiles();
  const r = mergeCpuAll(all, prof, mergeTaught);
  saveProfiles(all);
  return r;
}
// 読み込み：この端末の記録に足す（mergeCpuProfiles）。CPU用のデッキは、この端末にないときだけ入れる
// 戻り値 { added, merged, same, lines, games, deck, deckKept, chat } か、読めなければ null
export function importCpuData(obj) {
  let o = obj;
  // 全体の書き出しファイル（localExtras）も読めるようにする
  if (o && !o.prof && o.localExtras && typeof o.localExtras.dmlog_cpu_prof === "string") {
    try {
      const L = o.localExtras;
      const j = (k, d) => (L[k] ? JSON.parse(L[k]) : d);
      // 担当 ui7：デッキの理解・試合のまとめ・考え方の直しも（前は記録・デッキ・チャットだけだった）
      o = { prof: JSON.parse(L.dmlog_cpu_prof), deck: j("dmlog_cpu_deck", null), chat: j("dmlog_cpu_chat", []), deckinfo: j("dmlog_cpu_deckinfo", null), games: j("dmlog_cpu_games", null), princ: j("dmlog_cpu_princ", null), plan: j(PLAN_KEY, null) };
    } catch {
      return null;
    }
  }
  if (!o || typeof o.prof !== "object" || !o.prof) return null;
  const r = { ...mergeCpuProfiles(o.prof), deck: false, deckKept: false, chat: 0 };
  if (o.deck && Array.isArray(o.deck.cards) && o.deck.cards.length) {
    try {
      const now = localStorage.getItem("dmlog_cpu_deck");
      if (now && now !== "null" && now !== JSON.stringify(o.deck)) r.deckKept = true;
      else {
        localStorage.setItem("dmlog_cpu_deck", JSON.stringify(o.deck));
        r.deck = true;
      }
    } catch {
      // ignore
    }
  }
  // デッキの理解（直した所・教えたコンボ）・試合のまとめ・ゲームの考え方の直し
  try {
    if (o.deckinfo && typeof o.deckinfo === "object") localStorage.setItem("dmlog_cpu_deckinfo", JSON.stringify(mergeDeckInfo(loadDeckInfo(), o.deckinfo)));
    if (Array.isArray(o.games) && o.games.length) localStorage.setItem("dmlog_cpu_games", JSON.stringify(mergeGames(loadGames(), o.games)));
    // 考え方の直しは、考え方ごとに直した日時が新しいほう（前はいつもこの端末のほうで、新しく直した分が入らなかった）。担当 ui7
    if (o.plan && Array.isArray(o.plan.list) && o.plan.list.length) localStorage.setItem(PLAN_KEY, JSON.stringify(mergePlans(plansRaw(), o.plan)));
    if (o.princ && typeof o.princ === "object") localStorage.setItem("dmlog_cpu_princ", JSON.stringify(mergePrinc(loadPrincEdits(), o.princ)));
  } catch {
    // ignore
  }
  if (Array.isArray(o.chat) && o.chat.length) {
    const cur = loadChat();
    const ids = new Set(cur.map((x) => x && x.id));
    const add = o.chat.filter((x) => x && x.id && !ids.has(x.id));
    r.chat = add.length;
    if (add.length) saveChat([...cur, ...add].sort((a, b) => (a.at || 0) - (b.at || 0)));
  }
  return r;
}

// 支払うマナを選ぶ：free [{ id, civ: [文明] }]、need：要る文明、cost：枚数、later：このあと使えそうな手札のカードの文明 [[文明]]。
// 文明ごとに別のマナを1枚ずつ（112.2a）。文明の少ないマナ・あとで要らない文明のマナから使う
// （前は残りを文明を見ずに払っていて、水の呪文に火のマナを使い、そのあと火の1コストが使えなかった）
export function payPick(free, need, cost, later = []) {
  const want = {};
  later.forEach((cv) => (cv || []).forEach((v) => (want[v] = (want[v] || 0) + 1)));
  const have = {};
  free.forEach((m) => m.civ.forEach((v) => (have[v] = (have[v] || 0) + 1)));
  const keepV = (m) => m.civ.reduce((a, v) => a + (want[v] || 0) / (have[v] || 1), 0);
  const chosen = [];
  const byFew = free.slice().sort((a, b) => a.civ.length - b.civ.length || keepV(a) - keepV(b));
  (need || []).forEach((v) => {
    const m = byFew.find((x) => !chosen.includes(x) && x.civ.includes(v));
    if (m) chosen.push(m);
  });
  // 残りは1枚ずつ、払ったあとのマナでこのあとのカードがなるべく多く払える（文明が残る）ものから。
  // （前は文明の「要る度」だけで選び、同じ文明のマナを続けて使い切って、次のカードの文明がなくなることがあった）
  const fitN = (pool) => later.filter((cv) => civFit([{ civ: cv || [] }], pool.map((m) => m.civ))).length;
  while (chosen.length < cost) {
    const rest = free.filter((x) => !chosen.includes(x));
    if (!rest.length) break;
    const sc = (x) => fitN(rest.filter((y) => y !== x));
    rest.sort((a, b) => sc(b) - sc(a) || keepV(a) - keepV(b) || a.civ.length - b.civ.length);
    chosen.push(rest[0]);
  }
  return chosen.map((x) => x.id);
}

// 相手のクリーチャーを選ぶ効果（除去・バウンス・タップなど）で、どれを選ぶか：大きいほど先に選ぶ。
// o：{ p パワー, cost, b ブレイク数, u 下のカードの数（進化）, blk ブロッカー, tap }、x：{ to 行き先（"tap" など）, oppTurn 相手のターン（S・トリガー）, near こちらのとどめが近い }
// ・とどめが近いときは、止めているブロッカー（タップしていない）をいちばん先に ・進化クリーチャーは下のカードもまとめて消せる
// ・相手のターンは、まだ攻撃していない（タップしていない）クリーチャーを先に ・タップする効果で、もうタップしているものは選ばない
export function targetVal(o, x = {}) {
  if (!o) return 0;
  if (x.to === "tap" && o.tap) return -1;
  let v = (o.p || 0) / 1000 + (o.cost || 0) * 0.5 + Math.max(0, (o.b || 1) - 1) * 1.5 + (o.u > 0 ? 1.5 + o.u * 0.5 : 0);
  if (o.blk) v += x.near && !o.tap ? 12 : 2;
  if (!o.tap) v += x.oppTurn ? 1.5 : 0.3;
  return Math.round(v * 10) / 10;
}

// 相手の次のターンにとどめを受けるか：obB 相手のクリーチャーのブレイク数（全部が攻撃してくる）、sh 自分のシールド、k 止められるブロッカーの数（ブレイクの多いものから止める）
export function oppLethalNext(obB, sh, k) {
  const bb = (obB || []).map((x) => Math.max(1, x || 1)).sort((a, b) => b - a).slice(Math.max(0, k));
  return bb.length > 0 && bb.reduce((a, x) => a + x, 0) >= (sh || 0) + 1;
}
// ブロッカーで攻撃すると、相手の次のターンにとどめを受けるようになるか（残しておけば止められる）
export function holdBlocker(obB, sh, myBlk) {
  return !oppLethalNext(obB, sh, myBlk) && oppLethalNext(obB, sh, myBlk - 1);
}
