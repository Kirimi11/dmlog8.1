// データの読み込みで「いまのデータにまとめる（どちらも残す）」ときのまぜ方（画面やストレージを使わない関数だけ）
// テスト：node tools/import-merge-test.mjs
//
// きまり：どちらかにしかないものは両方残す。同じもの（同じ id・同じ中身）は1つにする。
// 同じ id で中身が違うときは、新しい方（updatedAt など）。わからなければ、いまの端末の方を残す。
import { mergeAsk } from "./cpuAskLimit.js";
import { mergeLater } from "./cpuLater.js";
import { mergeLoops } from "./loopFind.js"; // 担当 loop2：保存したループ
import { mergeVers } from "./ideas/deckVers.js"; // 案41
import { mergeTrash, mergePins } from "./deckKeep.js"; // 最近消したデッキ・デッキの固定
import { mergeBuildTeach } from "./build/buildTeach.js"; // CPUと構築する：組み方の教え
import { mergeBuildLearn } from "./build/buildLearn.js"; // CPUと構築する：直しの記録

const time = (x, ...ks) => {
  for (const k of ks) {
    const t = x && x[k] ? Date.parse(x[k]) || Number(x[k]) || 0 : 0;
    if (t) return t;
  }
  return 0;
};
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

// 対戦記録の中身が同じかどうか（id がちがうコピーを見つける用。ひかえめに、すべて同じときだけ）
export const matchSig = (m) =>
  JSON.stringify([m.date || "", m.opponent || "", m.opponentDeck || "", m.myDeck || "", m.tournament || "", m.turnOrder || "", m.result || "", m.note || "", (m.myDeckList && m.myDeckList.id) || ""]);

// id で合わせる。sig が同じものも同じとみなす。newer(a, b) が true なら読み込んだ方 b に替える
function unionBy(cur, inc, { sig, newer, fill } = {}) {
  const out = (Array.isArray(cur) ? cur : []).filter(Boolean).slice();
  const byId = new Map(out.map((x, i) => [x.id, i]));
  const bySig = sig ? new Map(out.map((x, i) => [sig(x), i])) : null;
  const r = { added: 0, same: 0, updated: 0 };
  (Array.isArray(inc) ? inc : []).forEach((x) => {
    if (!x || typeof x !== "object") return;
    let i = x.id != null && byId.has(x.id) ? byId.get(x.id) : undefined;
    if (i === undefined && bySig) {
      const s = sig(x);
      if (s != null && bySig.has(s)) i = bySig.get(s);
    }
    if (i === undefined) {
      out.push(x);
      if (x.id != null) byId.set(x.id, out.length - 1);
      if (bySig) bySig.set(sig(x), out.length - 1);
      r.added++;
      return;
    }
    if (newer && newer(out[i], x)) {
      out[i] = fill ? fill(x, out[i]) : x;
      r.updated++;
    } else {
      if (fill) out[i] = fill(out[i], x);
      r.same++;
    }
  });
  return { list: out, ...r };
}

export function mergeMatches(cur, inc) {
  const r = unionBy(cur, inc, {
    sig: matchSig,
    newer: (a, b) => time(b, "updatedAt", "editedAt") > time(a, "updatedAt", "editedAt"),
  });
  // 新しい順（日付）にならべる。同じ日付は元の順のまま
  r.list = r.list
    .map((m, i) => [m, i])
    .sort((a, b) => (Date.parse(b[0].date) || 0) - (Date.parse(a[0].date) || 0) || a[1] - b[1])
    .map((x) => x[0]);
  return r;
}

// 空いている所だけ、もう一方から埋める（写真は両方残す）
function fillProfile(keep, other) {
  const out = { ...keep };
  Object.entries(other || {}).forEach(([k, v]) => {
    if (k === "photos") return;
    const e = out[k];
    if (e == null || e === "" || (Array.isArray(e) && !e.length && Array.isArray(v) && v.length)) out[k] = v;
  });
  if (Array.isArray(keep.photos) || Array.isArray(other && other.photos)) {
    const seen = new Set();
    out.photos = [...(keep.photos || []), ...((other && other.photos) || [])].filter((p) => {
      const k = p && typeof p === "object" ? p.id || p.dataUrl : p;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  return out;
}

// オブジェクトのキーをまぜる（同じキーはいまの方）
export function mergeKeys(cur, inc) {
  const out = { ...(isObj(cur) ? cur : {}) };
  let added = 0;
  Object.entries(isObj(inc) ? inc : {}).forEach(([k, v]) => {
    if (!(k in out)) {
      out[k] = v;
      added++;
    }
  });
  return { obj: out, added };
}

// 大会の写真 { 大会: [写真] }：写真は両方残す（同じ id・同じ画像は1枚）
export function mergePhotos(cur, inc) {
  const out = { ...(isObj(cur) ? cur : {}) };
  let added = 0;
  Object.entries(isObj(inc) ? inc : {}).forEach(([k, arr]) => {
    if (!Array.isArray(arr)) return;
    const have = Array.isArray(out[k]) ? out[k].slice() : [];
    const seen = new Set(have.flatMap((p) => [p && p.id, p && p.dataUrl]).filter(Boolean));
    arr.forEach((p) => {
      if (!p || seen.has(p.id) || seen.has(p.dataUrl)) return;
      have.push(p);
      seen.add(p.id);
      seen.add(p.dataUrl);
      added++;
    });
    out[k] = have;
  });
  return { obj: out, added };
}

// 全体の書き出しファイルを、いまのデータにまとめる。cur・inc は書き出しファイルと同じ形
// 戻り値 { data: まとめた後の値（変わった所だけ）, stats: { matches: {added, same, updated}, ... } }
export function mergeBoardData(cur, inc) {
  const data = {};
  const stats = {};
  const list = (k, opt) => {
    if (!Array.isArray(inc[k])) return;
    const r = unionBy(cur[k], inc[k], opt);
    stats[k] = { added: r.added, same: r.same, updated: r.updated };
    if (r.added || r.updated || !Array.isArray(cur[k])) data[k] = r.list;
    return r;
  };
  if (Array.isArray(inc.matches)) {
    const r = mergeMatches(cur.matches, inc.matches);
    stats.matches = { added: r.added, same: r.same, updated: r.updated };
    if (r.added || r.updated) data.matches = r.list;
  }
  // デッキリスト：同じ id は直した日時が新しい方。名前とカードが同じものは1つ
  list("deckLists", {
    sig: (l) => JSON.stringify([l.name || "", l.cards || []]),
    newer: (a, b) => time(b, "updatedAt") > time(a, "updatedAt"),
  });
  // デッキ図鑑：同じ id・同じデッキ名は1つ（いまの方を残して、空いている所と写真をもう一方から足す）
  list("deckProfiles", { sig: (p) => (p.deckType || "").trim() || null, fill: fillProfile });
  list("links", { sig: (l) => l.url || null });
  // 大会のポイント：同じ大会・同じ日は1つ（いまの方）
  list("tournamentPoints", { sig: (p) => JSON.stringify([p.tournament || "", p.date || ""]) });
  // 環境の割合：週ごと。いまの端末にある週はそのまま（同じ週の割合が二重にならないように）
  if (Array.isArray(inc.externalMetaShares)) {
    const have = new Set((cur.externalMetaShares || []).map((e) => e && e.weekKey));
    list("externalMetaShares", { sig: (e) => JSON.stringify([e.weekKey, e.deckType, e.percentage]) });
    if (data.externalMetaShares) {
      const ids = new Set((cur.externalMetaShares || []).map((e) => e && e.id));
      const before = data.externalMetaShares.length;
      data.externalMetaShares = data.externalMetaShares.filter((e) => ids.has(e.id) || !have.has(e.weekKey));
      stats.externalMetaShares.added -= before - data.externalMetaShares.length;
      stats.externalMetaShares.same += before - data.externalMetaShares.length;
    }
  }
  list("externalMatchups", { sig: (x) => JSON.stringify([x.myDeck, x.opponentDeck, x.win, x.lose, x.draw]) });
  // 予想の履歴：週ごとに1つ（作った日時が新しい方）
  if (Array.isArray(inc.forecastSnapshots)) {
    const m = new Map();
    let added = 0;
    (cur.forecastSnapshots || []).forEach((s) => s && m.set(s.weekKey, s));
    inc.forecastSnapshots.forEach((s) => {
      if (!s) return;
      const e = m.get(s.weekKey);
      if (!e) added++;
      if (!e || time(s, "madeAt") > time(e, "madeAt")) m.set(s.weekKey, s);
    });
    stats.forecastSnapshots = { added };
    data.forecastSnapshots = [...m.values()].sort((a, b) => (a.weekKey < b.weekKey ? -1 : 1)).slice(-30);
  }
  // カードのキーワード（文字の並び）：両方
  if (Array.isArray(inc.cardKeywords)) {
    const a = Array.isArray(cur.cardKeywords) ? cur.cardKeywords : [];
    const add = inc.cardKeywords.filter((x) => typeof x === "string" && !a.includes(x));
    stats.cardKeywords = { added: add.length };
    if (add.length || !Array.isArray(cur.cardKeywords)) data.cardKeywords = [...a, ...add.filter((x, i) => add.indexOf(x) === i)];
  }
  [
    ["cardKeywordDefs", mergeKeys],
    ["periodOverrides", mergeKeys],
    ["tournamentPhotos", mergePhotos],
  ].forEach(([k, fn]) => {
    if (!isObj(inc[k])) return;
    const r = fn(cur[k], inc[k]);
    stats[k] = { added: r.added };
    if (r.added) data[k] = r.obj;
  });
  return { data, stats };
}

// ---- CPUの記録（プロフィール）を足す ----
// 数えているもの（マナに置いた回数・使った回数・攻撃・ターン・効果の順番・組み合わせ・対戦数・行数など）を1つの平たい表にする
const CNT_MAPS = ["charge", "atkT", "turnT", "fxFirst", "fxSeen", "pickPref", "combo"];
const CNT_ONE = ["blk", "trig", "myAtk", "decisions", "lines", "games"];
const T = "\t";
export function cpuCounts(p) {
  const f = {};
  if (!p || typeof p !== "object") return f;
  const put = (k, v) => {
    if (typeof v === "number" && Number.isFinite(v) && v) f[k] = (f[k] || 0) + v;
  };
  CNT_MAPS.forEach((k) => Object.entries(p[k] || {}).forEach(([n, v]) => put(k + T + n, v)));
  Object.entries(p.use || {}).forEach(([n, v]) => {
    if (!v) return;
    put("use" + T + "c" + T + n, v.c);
    put("use" + T + "t" + T + n, v.t);
  });
  Object.entries(p.order || {}).forEach(([k, v]) => put("order" + T + k, v));
  // コンボの並び（1ターンに続けて使ったカード）：回数・ターン・勝ち/切り札につながった回数
  Object.entries(p.seq || {}).forEach(([n, v]) => v && ["c", "t", "win", "fin"].forEach((x) => put("seq" + T + x + T + n, v[x])));
  put("atk" + T + "pl", p.atk && p.atk.pl);
  put("atk" + T + "cr", p.atk && p.atk.cr);
  CNT_ONE.forEach((k) => put("one" + T + k, p[k]));
  Object.entries(p.vs || {}).forEach(([t, v]) => {
    if (!v) return;
    ["atkT", "turnT"].forEach((k) => Object.entries(v[k] || {}).forEach(([n, x]) => put(["vs", t, k, n].join(T), x)));
    put(["vs", t, "blk", ""].join(T), v.blk);
    put(["vs", t, "games", ""].join(T), v.games);
  });
  return f;
}
// 平たい表の数を、記録に足す
function addCounts(p, f) {
  Object.entries(f).forEach(([key, v]) => {
    if (!v) return;
    const s = key.split(T);
    const k = s[0];
    if (CNT_MAPS.includes(k)) {
      const n = s.slice(1).join(T);
      const m = isObj(p[k]) ? p[k] : (p[k] = {});
      m[n] = (m[n] || 0) + v;
    } else if (k === "use") {
      const n = s.slice(2).join(T);
      const m = isObj(p.use) ? p.use : (p.use = {});
      const u = m[n] || (m[n] = { c: 0, t: 0 });
      u[s[1]] = (u[s[1]] || 0) + v;
    } else if (k === "seq") {
      const n = s.slice(2).join(T);
      const m = isObj(p.seq) ? p.seq : (p.seq = {});
      const u = m[n] || (m[n] = { c: 0, t: 0, win: 0, fin: 0 });
      u[s[1]] = (u[s[1]] || 0) + v;
    } else if (k === "order") {
      const m = isObj(p.order) ? p.order : (p.order = {});
      m[s[1]] = (m[s[1]] || 0) + v;
    } else if (k === "atk") {
      const m = isObj(p.atk) ? p.atk : (p.atk = { pl: 0, cr: 0 });
      m[s[1]] = (m[s[1]] || 0) + v;
    } else if (k === "one") {
      p[s[1]] = (p[s[1]] || 0) + v;
    } else if (k === "vs") {
      const vs = isObj(p.vs) ? p.vs : (p.vs = {});
      const V = vs[s[1]] || (vs[s[1]] = { atkT: {}, turnT: {}, blk: 0, games: 0 });
      if (s[2] === "atkT" || s[2] === "turnT") {
        const n = s.slice(3).join(T);
        V[s[2]] = V[s[2]] || {};
        V[s[2]][n] = (V[s[2]][n] || 0) + v;
      } else V[s[2]] = (V[s[2]] || 0) + v;
    }
  });
}
const sub = (a, b) => {
  const o = {};
  Object.entries(a || {}).forEach(([k, v]) => {
    const d = v - ((b && b[k]) || 0);
    if (d > 0) o[k] = d;
  });
  return o;
};
const max = (a, b) => {
  const o = { ...(a || {}) };
  Object.entries(b || {}).forEach(([k, v]) => {
    if (!(o[k] >= v)) o[k] = v;
  });
  return o;
};
const total = (f) => Object.values(f).reduce((s, v) => s + v, 0);
// 文字のハッシュ（同じ中身なら同じ値）
export function hashStr(s) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(36) + h2.toString(36);
}
// 記録の見分け（uid）。uid のない古い記録は、名前と数えた中身から決める（書き出したあとに遊んでいなければ、元の端末と同じ値になる）
export function cpuUid(name, p) {
  if (p && typeof p.uid === "string" && p.uid) return p.uid;
  const f = cpuCounts(p);
  return "h" + hashStr(name + "\n" + JSON.stringify(Object.keys(f).sort().map((k) => [k, f[k]])));
}

// 同じ名前の記録 inc を cur に足す。cur を直して { lines, games, same } を返す
// cur.mrg[元の記録の uid] に「もう足した数」を覚えておき、同じファイルを2回読んでも、
// 前に読んだファイルの新しい版を読んでも、まだ足していない分だけを足す（足した記録をまた元の端末に戻しても二重にならない）
// mergeNotes(keep, other)：教えてもらったこと（方針・メモ・役わり・例）をまぜる関数（cpu.js の mergeTaught）
export function mergeCpuProfile(name, cur, inc, mergeNotes) {
  const cu = (cur.uid = cpuUid(name, cur));
  const iu = cpuUid(name, inc);
  const curM = isObj(cur.mrg) ? cur.mrg : {};
  const incM = isObj(inc.mrg) ? inc.mrg : {};
  let delta = {};
  if (iu === cu) {
    // 同じ記録の別の時点（この端末の書き出しを戻した時など）：足さずに、育っている方の数にそろえる
    if ((inc.lines || 0) > (cur.lines || 0)) delta = sub(cpuCounts(inc), cpuCounts(cur));
  } else {
    // inc の中身 = inc 自身のプレー + inc に前に足された記録（incM）
    let own = cpuCounts(inc);
    Object.values(incM).forEach((m) => (own = sub(own, m)));
    const src = { [iu]: own };
    Object.entries(incM).forEach(([u, m]) => u !== cu && (src[u] = m));
    Object.entries(src).forEach(([u, m]) => {
      const d = sub(m, curM[u]);
      Object.entries(d).forEach(([k, v]) => (delta[k] = (delta[k] || 0) + v));
      curM[u] = max(curM[u], m);
    });
  }
  Object.entries(incM).forEach(([u, m]) => u !== cu && (curM[u] = max(curM[u], m)));
  if (Object.keys(curM).length) cur.mrg = curM;
  addCounts(cur, delta);
  // 見えたカード（デッキを見分ける用）は両方
  if (isObj(inc.seenCards)) cur.seenCards = { ...inc.seenCards, ...(cur.seenCards || {}) };
  if (!cur.dl && inc.dl) cur.dl = inc.dl;
  if (!cur.dn && inc.dn) cur.dn = inc.dn;
  if (inc.me) cur.me = true;
  cur.at = Math.max(cur.at || 0, inc.at || 0);
  if (mergeNotes) mergeNotes(cur, inc);
  // CPUの質問の「しばらく聞かない」（両方残す。終わりが遅いほう）・聞いた/答えた記録は足す（cpuAskLimit.js）
  if (isObj(inc.notes) && isObj(inc.notes.ask)) mergeAsk((cur.notes = isObj(cur.notes) ? cur.notes : {}), inc.notes);
  // 「あとで答える」にためた質問：質問の id ごとに1つ（どちらかで答えていれば答えたことに。cpuLater.js）
  if (isObj(inc.notes) && Array.isArray(inc.notes.later)) mergeLater((cur.notes = isObj(cur.notes) ? cur.notes : {}), inc.notes);
  // お手本（notes.demo）：id ごとに1つ（理由を答えたほうを残す）
  if (isObj(inc.notes) && Array.isArray(inc.notes.demo)) mergeDemo((cur.notes = isObj(cur.notes) ? cur.notes : {}), inc.notes);
  const lines = delta["one" + T + "lines"] || 0;
  const games = delta["one" + T + "games"] || 0;
  return { lines, games, same: !total(delta) };
}

export function mergeDemo(keepNotes, otherNotes) {
  const m = new Map();
  [...(Array.isArray(keepNotes.demo) ? keepNotes.demo : []), ...(otherNotes.demo || [])].forEach((d) => {
    if (!isObj(d) || !d.id) return;
    const o = m.get(d.id);
    if (!o || ((d.why || []).length > (o.why || []).length)) m.set(d.id, d);
  });
  keepNotes.demo = [...m.values()].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-200);
}
// CPUの記録をまとめて足す。cur は直す。戻り値 { added, merged, same }
export function mergeCpuAll(cur, inc, mergeNotes) {
  const r = { added: 0, merged: 0, same: 0, lines: 0, games: 0 };
  Object.entries(isObj(inc) ? inc : {}).forEach(([name, pr]) => {
    if (!isObj(pr)) return;
    if (!isObj(cur[name])) {
      cur[name] = JSON.parse(JSON.stringify(pr));
      cur[name].uid = cpuUid(name, pr);
      r.added++;
      return;
    }
    const x = mergeCpuProfile(name, cur[name], JSON.parse(JSON.stringify(pr)), mergeNotes);
    if (x.same) r.same++;
    else r.merged++;
    r.lines += x.lines;
    r.games += x.games;
  });
  return r;
}

// ---- 端末に置いているほかのデータ（書き出しファイルの localExtras）をまとめる ---- 担当 ui7
// 前は「この端末にあれば読み込まない」だったので、CPUの試合のまとめ・デッキの理解・考え方の直し・よく使う順・絵柄・合言葉が
// 「まとめる」で消えていた。どれも保存の形はそのまま、両方を残す
const jp = (s, d) => {
  try {
    const v = s == null ? d : JSON.parse(s);
    return v == null ? d : v;
  } catch {
    return d;
  }
};
// CPUの試合のまとめ（dmlog_cpu_games）：同じ試合（at とターン）は1つ。古い順で300まで
export function mergeGames(cur, inc) {
  const a = (Array.isArray(cur) ? cur : []).filter(Boolean);
  const ks = new Set(a.map((g) => g.at + ":" + g.turn));
  const add = (Array.isArray(inc) ? inc : []).filter((g) => g && typeof g === "object" && !ks.has(g.at + ":" + g.turn) && ks.add(g.at + ":" + g.turn));
  return [...a, ...add].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-300);
}
// ゲームの考え方の直し（dmlog_cpu_princ）：考え方ごとに、直した日時 at が新しいほう
export function mergePrinc(cur, inc) {
  const out = { ...(isObj(cur) ? cur : {}) };
  Object.entries(isObj(inc) ? inc : {}).forEach(([k, v]) => {
    if (!isObj(v)) return;
    if (!isObj(out[k]) || (v.at || 0) > (out[k].at || 0)) out[k] = v;
  });
  return out;
}
// CPUのチャット（dmlog_cpu_chat）：同じ id は1つ。時間の順にならべて新しい200まで（前は読み込んだ分が後ろに付いて、新しい話が切られることがあった）
export function mergeChat(cur, inc) {
  const a = (Array.isArray(cur) ? cur : []).filter(Boolean);
  const ids = new Set(a.map((x) => x.id));
  const add = (Array.isArray(inc) ? inc : []).filter((x) => x && typeof x === "object" && (x.id == null || !ids.has(x.id)) && (ids.add(x.id), true));
  return [...a, ...add].map((x, i) => [x, i]).sort((x, y) => (x[0].at || 0) - (y[0].at || 0) || x[1] - y[1]).map((x) => x[0]).slice(-200);
}
// カードのよく使う順（dmlog_card_usage）：カードごとに多いほうの回数（同じファイルを2回読んでも増えすぎない）
export function mergeUsage(cur, inc) {
  const out = { ...(isObj(cur) ? cur : {}) };
  Object.entries(isObj(inc) ? inc : {}).forEach(([k, v]) => {
    if (typeof v === "number" && Number.isFinite(v) && !(out[k] >= v)) out[k] = v;
  });
  return out;
}
// 端末に置いているデータ1つをまとめる。cur・inc は localStorage の文字列。戻り値は書く文字列（いまのままなら cur）
// opt.mergeDeckInfo：デッキの理解のまぜ方（cpuDeck.js。なければ、ないデッキだけ足す）
export function mergeLocalExtra(k, cur, inc, opt = {}) {
  if (typeof inc !== "string") return cur;
  if (cur == null || cur === "null" || cur === "") return inc;
  const J = (v) => JSON.stringify(v);
  switch (k) {
    case "dmlog_cpu_games":
      return J(mergeGames(jp(cur, []), jp(inc, [])));
    case "dmlog_cpu_dplan": // デッキの方針（cpuDeckPlan.js）：方針ごとに新しいほう
      return J(mergePlans(jp(cur, null), jp(inc, null)));
    case "dmlog_cpu_nick": // カードの呼び名：呼び名ごとに新しいほう
    case "dmlog_cpu_princ":
      return J(mergePrinc(jp(cur, {}), jp(inc, {})));
    case "dmlog_cpu_chat":
      return J(mergeChat(jp(cur, []), jp(inc, [])));
    case "dmlog_cpu_deckinfo":
      return J(opt.mergeDeckInfo ? opt.mergeDeckInfo(jp(cur, {}), jp(inc, {})) : mergeKeys(jp(cur, {}), jp(inc, {})).obj);
    case "dmlog_card_usage":
      return J(mergeUsage(jp(cur, {}), jp(inc, {})));
    case "dmlog_card_art":
      return J(mergeKeys(jp(cur, {}), jp(inc, {})).obj); // 同じカードはいまの端末の絵柄
    case "dmlog_deck_vers": // 案41：リストの版は両方を残す
      return J(mergeVers(jp(cur, {}), jp(inc, {})));
    case "dmlog_loops": // 担当 loop2：保存したループは両方を残す（同じループは新しいほう）
      return J(mergeLoops(jp(cur, []), jp(inc, [])));
    case "dmlog_cpu_rl": {
      // 担当 cpurl：CPUのAIのモデルは、学習した対戦の多いほう（同じなら新しいほう）
      const a = jp(cur, null);
      const b = jp(inc, null);
      if (!isObj(b) || !isObj(b.w)) return cur;
      if (!isObj(a) || !isObj(a.w)) return inc;
      // リセット・復元の時刻 ep が新しいほうが先（12-27：リセットした学習が、ほかの端末・古いファイルから戻らない／戻した学習が、古いリセットでまた消えない）
      const d = (f) => (+b[f] || 0) - (+a[f] || 0);
      return (d("ep") || d("games") || d("at")) > 0 ? inc : cur;
    }
    case "dmlog_build_learn": // CPUと構築する：直しの記録（セッションは両方、点の調整は大きいほう）
      return J(mergeBuildLearn(jp(cur, null), jp(inc, null)));
    case "dmlog_deck_trash": // 最近消したデッキ（id ごとに新しいほう。消した印は残る）
      return JSON.stringify(mergeTrash(cur, inc));
    case "dmlog_deck_pins": // デッキの固定（id ごとに新しいほう）
      return JSON.stringify(mergePins(cur, inc));
    case "dmlog_build_teach": // CPUと構築する：組み方の教え（両方を残す。消した物は戻さない）
      return J(mergeBuildTeach(jp(cur, null), jp(inc, null)));
    case "dmlog_build_owned": {
      // 持っているカード：多いほう
      const a = jp(cur, {});
      const b = jp(inc, {});
      const out = isObj(a) ? { ...a } : {};
      if (isObj(b)) Object.entries(b).forEach(([n, q]) => (out[n] = Math.max(+out[n] || 0, +q || 0)));
      return J(out);
    }
    case "dmlog_vs_passes": {
      const a = [...jp(cur, []), ...jp(inc, [])].filter((x) => typeof x === "string");
      return J(a.filter((x, i) => a.indexOf(x) === i).slice(0, 5));
    }
    default:
      return cur; // 設定（一人回しの設定・テーマ・CPU用のデッキ・鍵など）はいまの端末のまま
  }
}

// デッキの方針（cpuDeckPlan.js）を、2つの端末・書き出しでまとめる：方針ごとに新しいほう
export function mergePlans(a, b) {
  const m = new Map();
  [...((a && a.list) || []), ...((b && b.list) || [])].forEach((p) => {
    const o = p && m.get(p.id);
    if (p && p.id && (!o || (+p.at || 0) > (+o.at || 0))) m.set(p.id, p);
  });
  return { list: [...m.values()] };
}
