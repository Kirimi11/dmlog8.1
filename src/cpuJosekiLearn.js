// 定石の見つけ方（形と使い方は cpuJoseki.js）。1手ずつの直しは差が出なかった（cpuSelfReview.js）ので、何ターンもの進め方をまとめて替えて、試合の勝ち負けで比べる。
// デッキごと（st.dk[名前]）に、段（ph）を順に進む：
//   ①look：ふつうに打った試合の判断の記録（SoloPlay の __dmlogRv）から、勝った試合に多い動きを候補の部品にする（mine）。引きの良さと混ざらないように、
//     「そのカードが手札にあって選べた時」だけを、同じ相手・同じ先攻後攻の勝率からのずれで比べる
//   ②try：候補の部品をいくつか組み合わせた定石を、くじ（当たりそうな物ほど多く選ぶ）で毎試合入れて打ち、部品ごとの効き目を、相手・先攻後攻の分といっしょに見積もる（blr）。ここは「組み合わせて使った時に勝つか」なので、①の見かけの差は消える
//   ③check：いちばん良い組み合わせを決めて、中身を変えずに、新しい試合で「あり」と「なし」を交互に打つ。はっきり勝ち越したら④へ
//   ④sure：数え直して、決めた数だけ新しい試合を打つ（途中の勝ち負けでは止めない）。ここでも勝ち越した物だけ「改善の提案」へ
//     （③だけだと、たくさん試すうちにまぐれで通る物が出る。12-27：③を +7.1% で通ったジョーカーズ→創世竜の対処は、新しい397組で +3.0%±3.7 だった）
// ベースの答えが出てから、よく当たる相手ごとの対処を同じ②③で学ぶ（st.vs["デッキ＞相手"]。くらべる相手は「ベースだけ」。ベースで勝ち越せなかったデッキは、普段のCPUがベース）
import { tidy, partKey, joText } from "./cpuJoseki.js";
import { pickW } from "./cpuSelfDecks.js";

export const JOL_KEY = "dmlog_cpu_joslearn";
export const blankJol = () => ({ v: 1, n: 0, dk: {}, vs: {}, log: [] });
export const LOOK_N = 80, TRY_N = 500, CHECK_N = 600, SURE_N = 800, PARTS = 16, MAX_ON = 5;

// ---- ① 記録を短くする：1試合の判断 → [{ k, t, l:[候補の名前], p:選んだ番号 }]
export const digest = (recs) => (recs || []).filter((x) => x && x.pick >= 0 && !x.fix).map((x) => ({ k: x.k, t: x.turn, l: x.toks, p: x.pick, ...(x.who ? { w: x.who } : {}) }));
// 端末に残す形：カード名をデッキの中の番号に（"-"＝-1・"pl"＝-2・"cr"＝-3・その他＝-4）
const MARK = ["-", "pl", "cr"];
export const pack = (dg, names) => (dg || []).map((x) => [x.k, x.t, x.p, ...x.l.map((n) => { const i = names.indexOf(n); return i >= 0 ? i : -1 - (MARK.includes(n) ? MARK.indexOf(n) : 3); })]);
export const unpack = (l, names) => (l || []).map(([k, t, p, ...i]) => ({ k, t, p, l: i.map((v) => (v >= 0 ? names[v] : MARK[-1 - v] || "?")) }));
// g：{ foe, first, won, dg }。→ 候補 [{ p:部品, z, n }]（z：勝ちとの結びつき）
export function mine(games, names, max = PARTS) {
  const base = {}, all = games.reduce((a, g) => a + g.won, 0) / Math.max(1, games.length);
  games.forEach((g) => { const b = (base[g.foe + g.first] = base[g.foe + g.first] || [0, 0]); b[0] += g.won; b[1]++; });
  const res = (g) => { const b = base[g.foe + g.first]; return g.won - (b[0] + all * 3) / (b[1] + 3); };
  const S = {}; // 部品 → [した時の数, 合計, しなかった時の数, 合計]
  const put = (p, did, r) => { const s = (S[partKey(p)] = S[partKey(p)] || { p, a: [0, 0], b: [0, 0] }); const x = did ? s.a : s.b; x[0]++; x[1] += r; };
  for (const g of games) {
    const r = res(g), dg = g.dg || [];
    // 使ったターン・置いたかどうか
    const useT = {}, canT = {}, chg = {}, inC = {};
    for (const x of dg) {
      const nm = x.l[x.p];
      if (x.k === "u") { x.l.forEach((n) => n !== "-" && canT[n] == null && (canT[n] = x.t)); if (nm !== "-" && useT[nm] == null) useT[nm] = x.t; }
      if (x.k === "c" && x.t <= 5) x.l.forEach((n, i) => { inC[n] = (inC[n] || 0) + 1; if (i === x.p) chg[n] = (chg[n] || 0) + 1; });
    }
    for (const n of names) {
      if (inC[n]) put({ k: "mana", n }, !!chg[n], r), put({ k: "keep", n }, !chg[n], r);
      if (canT[n] != null && canT[n] <= 5) put({ k: "go", n }, useT[n] === canT[n], r);
      for (const t of [3, 5]) if (canT[n] != null && canT[n] <= t) put({ k: "wait", n, t }, !(useT[n] <= t), r);
      // 順番：n も m も5ターン目までに使えた試合で、m が先か
      if (useT[n] != null && useT[n] <= 7) for (const m of names) if (m !== n && useT[m] != null && useT[m] <= 7 && useT[m] !== useT[n]) put({ k: "after", n, m }, useT[m] < useT[n], r);
    }
    for (const [t, f] of [[4, 0], [6, 0]]) {
      const a = dg.filter((x) => x.k === "a" && x.t <= t && x.l.includes("pl"));
      if (a.length) { const q = a.filter((x) => x.l[x.p] === "pl").length / a.length; put({ k: "race", t: t === 6 ? 20 : t }, q > 0.5 + f, r); put({ k: "hold", t }, q < 0.5, r); }
    }
  }
  const out = Object.values(S).map(({ p, a, b }) => { const n = Math.min(a[0], b[0]); return { p, n, z: n ? (a[1] / a[0] - b[1] / b[0]) / Math.sqrt(0.2 / a[0] + 0.2 / b[0]) : 0 }; })
    // よくある場面だけ（全体の1割より多い）。いつもしていない事（b だけ）は、比べようがなくても試す価値があるので少し残す
    .filter((x) => x.n >= Math.max(5, games.length * 0.08)).sort((a, b) => b.z - a.z);
  const L = [], kinds = {};
  for (const x of out) { if (L.length >= max || x.z <= 0) break; if ((kinds[x.p.k] = (kinds[x.p.k] || 0) + 1) > 6) continue; L.push(x); }
  return L;
}

// 攻め方とマナの止め方は、記録だけでは良し悪しが分かりにくい（勝っている時ほど攻めているだけ）ので、どのデッキでも候補に入れて、打って確かめる
export const STANCE = [{ k: "race", t: 4 }, { k: "race", t: 20 }, { k: "hold", t: 4 }, { k: "hold", t: 6 }, { k: "stop", t: 5 }, { k: "stop", t: 7 }];
export const withStance = (l) => [...l.filter((p) => !["race", "hold", "stop"].includes(p.k)).slice(0, PARTS - STANCE.length), ...STANCE];

// ---- ② 効き目の見積もり（ベイズの線形回帰）。x：説明の列（先頭＝切片・先攻・相手ごと、後ろ＝部品）
export const blr0 = (nx, np) => { const n = nx + np, A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? (i < nx ? 4 : 200) : 0))); return { nx, np, A, b: Array(n).fill(0).map((_, i) => (i === 0 ? 2 : 0)), k: 0 }; }; // 部品の効き目は、もとは0±3%くらいと見る
export function blrAdd(m, x, y) {
  const i1 = x.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  for (const i of i1) { m.b[i] += x[i] * y; for (const j of i1) m.A[i][j] += x[i] * x[j]; }
  m.k++;
}
const chol = (A) => { const n = A.length, L = A.map(() => new Float64Array(n)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j]; } return L; };
const S2 = 0.2; // 1試合の勝ち負けのばらつき（相手の分を引いた後）
// → { mean:[部品ごと], draw(gauss)→[部品ごと], sdOf(on:[0/1])→ 組み合わせの効き目のばらつき }
export function blrView(m) {
  const n = m.A.length, L = chol(m.A), fw = (b) => { const y = Float64Array.from(b); for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) y[i] -= L[i][k] * y[k]; y[i] /= L[i][i]; } return y; }, bw = (y) => { const x = Float64Array.from(y); for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= L[k][i] * x[k]; x[i] /= L[i][i]; } return x; };
  const mu = bw(fw(m.b));
  return { mean: [...mu.slice(m.nx)], draw: (g) => { const z = bw(Float64Array.from({ length: n }, g)); return [...mu].slice(m.nx).map((v, i) => v + z[m.nx + i] * Math.sqrt(S2)); }, sdOf: (on) => { const v = fw([...Array(m.nx).fill(0), ...on]); return Math.sqrt(S2 * v.reduce((a, q) => a + q * q, 0)); } };
}
export const gauss = (rnd) => () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
// 効き目の見込みから、入れる部品の番号（大きい順に、食いちがわない物を MAX_ON 個まで）
export function choose(parts, eff, min = 0) {
  const o = eff.map((v, i) => [v, i]).filter((x) => x[0] > min).sort((a, b) => b[0] - a[0]), l = tidy(o.map(([, i]) => parts[i])).slice(0, MAX_ON);
  return l.map((p) => parts.indexOf(p));
}

// ---- 段を進める。ここから下は、画面なし（tools/selfplay/joseki.mjs）とアプリ（cpuSelfBg.js）で同じ
export const strat = (first) => (first ? 1 : -1); // 先攻＝1・後攻＝-1
export const isOpen = (T) => ["look", "try", "check", "sure"].includes(T.ph);
export const isCheck = (T) => T.ph === "check" || T.ph === "sure"; // あり・なしを比べる段
// 1つの学び（ベース か 対処）の入れ物
const blankT = () => ({ ph: "look", g: [], n: 0 });
export const trackOf = (st, deck, foe = "") => (foe ? (st.vs[`${deck}＞${foe}`] = st.vs[`${deck}＞${foe}`] || blankT()) : (st.dk[deck] = st.dk[deck] || blankT()));
export const baseOf = (st, deck) => { const T = st.dk[deck]; return T && T.ph === "good" ? T.c : []; };
// 試す席に渡す定石。対処は vs の形で渡す＝本物の対戦と同じで、相手の見えたカードから見分けるまでは使わない（相手のデッキを先に知っている形では測らない）
export const seatJo = (st, d, foe, c) => { const nm = (x) => [...new Set(x.cards.map((y) => y.n))], b = foe ? baseOf(st, d.name) : c; return b.length || c.length ? { id: "t", dn: d.name, d: nm(d), c: b, vs: foe && c.length ? [{ d: nm(foe), dn: foe.name, c }] : [] } : null; };
// 今の段で、次の試合に入れる部品（ベースに足す分）。→ { on:[部品の番号], c:[部品], arm:"a"（あり）|"b"（なし） }
export function nextTry(T, rnd = Math.random) {
  if (T.ph === "try") { const e = blrView(T.m).draw(gauss(rnd)), on = choose(T.parts, e); return { on, c: on.map((i) => T.parts[i]), arm: "a" }; }
  if (isCheck(T)) return T.an <= T.bn ? { on: [], c: T.c, arm: "a" } : { on: [], c: [], arm: "b" };
  return { on: [], c: [], arm: "b" };
}
const row = (T, foe, first, on) => [1, strat(first) / 2, ...T.foes.map((f) => (f === foe ? 1 : 0)), ...T.parts.map((_, i) => (on.includes(i) ? 1 : 0))];
export function startTry(T, names, foes, parts = null) {
  T.parts = parts || withStance(mine(T.g.map((g) => ({ ...g, dg: unpack(g.dg, names) })), names).map((x) => x.p));
  T.foes = foes;
  T.m = blr0(2 + foes.length, T.parts.length);
  T.g.forEach((g) => blrAdd(T.m, row(T, g.foe, g.first, []), g.won)); // ふつうに打った試合は「部品なし」の結果として使う
  T.g = [];
  T.n = 0;
  T.ph = T.parts.length ? "try" : "none";
}
// 確かめ：あり・なしの勝率の差と、そのばらつき。同じ配りで2試合ずつ打った時（画面なし。T.pn 組・差の合計 ps・2乗の合計 p2）は、組ごとの差で見る（配りの運が消えて、少ない試合で分かる）
export const gap = (T) => { const p = T.aw / Math.max(1, T.an), q = T.bw / Math.max(1, T.bn), s = (a, n) => (n ? ((a + 1) / (n + 2)) * (1 - (a + 1) / (n + 2)) / n : 1); return { p, q, ...(T.pn > 1 ? { d: T.ps / T.pn, se: Math.sqrt(Math.max(T.p2 / T.pn - (T.ps / T.pn) ** 2, 0.01) / T.pn) } : { d: p - q, se: Math.sqrt(s(T.aw, T.an) + s(T.bw, T.bn)) }) }; };
// 1試合の結果を足す。x：{ foe, first（このデッキが先攻）, won, dg, on, arm }。→ 起きた事 "try"|"check"|"good"|"none"|""
export function noteJo(T, x, names, foes, o = {}) {
  const { lookN = o.parts ? 10 : LOOK_N, /* 対処は候補が先に決まっているので、すぐ試し始める */ tryN = TRY_N, checkN = CHECK_N, sureN = SURE_N } = o;
  if (T.ph === "look") {
    T.g.push({ foe: x.foe, first: x.first ? 1 : 0, won: x.won ? 1 : 0, dg: pack(x.dg, names) });
    if (T.g.length >= lookN) return startTry(T, names, foes, o.parts || null), T.ph;
  } else if (T.ph === "try" && x.on) {
    blrAdd(T.m, row(T, x.foe, x.first, x.on), x.won ? 1 : 0);
    if (++T.n >= tryN) {
      const v = blrView(T.m);
      T.eff = v.mean.map((x) => Math.round(x * 1000) / 1000);
      const on = choose(T.parts, v.mean, 0.01);
      T.c = on.map((i) => T.parts[i]);
      T.est = Math.round(on.reduce((a, i) => a + v.mean[i], 0) * 1000) / 1000;
      delete T.m; // もう使わない（保存を小さく）
      Object.assign(T, { aw: 0, an: 0, bw: 0, bn: 0, ph: on.length ? "check" : "none" });
      return T.ph;
    }
  } else if (isCheck(T)) {
    if (x.pair != null) (T.pn = (T.pn || 0) + 1), (T.ps = (T.ps || 0) + x.pair), (T.p2 = (T.p2 || 0) + x.pair * x.pair);
    if (x.pair != null) T.an++, T.bn++, (T.aw += x.wa), (T.bw += x.wb);
    else if (x.arm === "a") (T.an++, (T.aw += x.won ? 1 : 0)); else (T.bn++, (T.bw += x.won ? 1 : 0));
    const g = gap(T), n = T.an + T.bn;
    if (T.ph === "sure") return n < sureN ? "" : (T.ph = g.d > 2 * g.se ? "good" : "none");
    if (n >= 200 && g.d > 2.6 * g.se) return Object.assign(T, { ph: "sure", c1: wl(T), aw: 0, an: 0, bw: 0, bn: 0, pn: 0, ps: 0, p2: 0 }), "sure"; // 何度も見るので、2.6倍まで求める
    if (n >= checkN * 2 || /* 3%も良くなりそうにない時は早くやめる */ (n >= 200 && g.d + g.se < 0.03)) return (T.ph = "none");
  }
  return "";
}
// 対処の候補：相手のカード（先にどかす）と攻め方、それと、ベースの候補だった物のうちベースに入らなかった物。D・F：自分と相手のデッキ、B：ベースの学びの入れ物
export function foeParts(D, F, B) {
  const inB = new Set((B.c || []).map(partKey)), four = F.cards.filter((c) => c.q >= 3).slice(0, 5).map((c) => ({ k: "first", n: c.n }));
  const eff = B.eff || [];
  const rest = (B.parts || []).map((p, i) => [p, eff[i] || 0]).filter(([p]) => !inB.has(partKey(p)) && !["race", "hold", "stop"].includes(p.k)).sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0]);
  return [...STANCE, ...four, ...rest].filter((p) => !inB.has(partKey(p)));
}

// ---- 端末の保存・提案・見せ方
export function loadJol() {
  try {
    const j = JSON.parse(localStorage.getItem(JOL_KEY) || "null");
    return j && j.v === 1 ? { ...blankJol(), ...j } : blankJol();
  } catch {
    return blankJol();
  }
}
export function saveJol(st) {
  try {
    localStorage.setItem(JOL_KEY, JSON.stringify(st));
  } catch {
    // 容量いっぱい：この回の分は残らない
  }
  return st;
}
export const joLog = (st, t, now = Date.now()) => (st.log = [...(st.log || []), { at: now, t: String(t).slice(0, 240) }].slice(-40));
const pct = (x) => `${Math.round(x * 1000) / 10}%`;
export const wl = (T) => { const g = gap(T); return `あり${T.aw}勝${T.an - T.aw}敗（${pct(g.p)}）・なし${T.bw}勝${T.bn - T.bw}敗（${pct(g.q)}）`; };
// 通った定石 → 改善の提案。d：{ name, cards }、foe：対処の時の相手 { name, cards }
export function joProposal(T, d, foe = null, where = "") {
  const nm = (x) => (Array.isArray(x.cards) ? [...new Set(x.cards.map((c) => c.n))] : x.d), id = `${d.name}${foe ? "＞" + foe.name : ""}:${T.c.map(partKey).join(",")}`;
  return {
    key: `joseki:${id}`.slice(0, 300), kind: "joseki",
    title: foe ? `${d.name}の、${foe.name}への対処` : `${d.name}の定石`,
    why: joText(T.c),
    ev: `${where || "自己対戦"}で、同じCPUに${foe ? "この対処" : "この定石"}を入れた時と入れない時をくらべた：${wl(T)}。候補を選んだ時・勝ち越した時とは別の、新しい試合だけで数えた${foe ? "。相手の見えたカードからこのデッキと見分けられた時だけ使う" : ""}`,
    data: { id: id.slice(0, 80), d: nm(d), dn: d.name, c: foe ? [] : T.c, ...(foe ? { foe: { d: nm(foe), dn: foe.name, c: T.c } } : {}) },
  };
}
// 閉じている間の自己対戦（tools/selfplay/run.mjs）が置く結果のうち、形の合う物だけ（文はアプリの側で作る）→ [{ dn, foe, c, aw, an, bw, bn }]
const okS = (x) => typeof x === "string" && x.length > 0 && x.length <= 60, okI = (x) => Number.isInteger(x) && x >= 0 && x < 1e6;
const PK = { stand: "nt", spare: "nt", grow: "nt", feed: "n", seek: "nl", pref: "nmt", press: "mt", pull: "l", toss: "l", last: "nl" }; // 自分で気づいた方針の部品（cpuPlanDraft.js）
const okIf = (w) => w == null || (typeof w === "string" && /^!?[a-z]{2,6}$/.test(w)), okL = (l) => Array.isArray(l) && l.length > 0 && l.length <= 8 && l.every(okS);
const okP = (p) => p && okIf(p.if) && (PK[p.k] ? PK[p.k].split("").every((k) => (k === "l" ? okL(p.l) || (p.k === "last" && Array.isArray(p.l) && !p.l.length) /* 先に見るカードがなくてもよい */ : k === "t" ? okI(p.t) : okS(p[k]))) : ["keep", "mana", "go", "wait", "after", "race", "hold", "stop", "first"].includes(p.k) && (["race", "hold", "stop"].includes(p.k) ? p.n == null : okS(p.n)) && (p.k === "after" ? okS(p.m) : p.m == null) && (["wait", "race", "hold", "stop"].includes(p.k) ? okI(p.t) : p.t == null));
export const goods = (st) => [...Object.entries(st.dk).map(([dn, T]) => [dn, "", T]), ...Object.entries(st.vs).map(([k, T]) => [...k.split("＞"), T])].filter(([, , T]) => T.ph === "good").map(([dn, foe, { c, aw, an, bw, bn }]) => ({ dn, foe, c, aw, an, bw, bn }));
export const cleanJo = (l) => (Array.isArray(l) ? l.slice(0, 60) : []).filter((x) => x && okS(x.dn) && (x.foe === "" || okS(x.foe)) && ["aw", "an", "bw", "bn"].every((k) => okI(x[k])) && x.an > 0 && x.bn > 0 && x.aw <= x.an && x.bw <= x.bn && Array.isArray(x.c) && x.c.length > 0 && x.c.length <= 12 && x.c.every(okP)).map(({ dn, foe, c, aw, an, bw, bn }) => ({ dn, foe, aw, an, bw, bn, c: c.map(({ k, n, m, t, l, o, if: w }) => ({ k, ...(o ? { o: 1 } : {}), ...(n ? { n } : {}), ...(m ? { m } : {}), ...(t ? { t } : {}), ...(l ? { l: l.slice() } : {}), ...(w ? { if: w } : {}) })) }));
// decks：この端末の環境デッキ。名前の合うデッキがある物だけ提案にする
export const cloudJo = (l, decks) => l.map((x) => { const f = (n) => decks.find((d) => d.name === n), d = f(x.dn), e = x.foe ? f(x.foe) : null; return d && (!x.foe || e) ? joProposal(x, d, e, "アプリを閉じている間の自己対戦（環境デッキどうし）") : null; }).filter(Boolean);
// 画面に出す形：デッキごとに、ベースと、その下に相手ごとの対処
const PH = { look: "ふつうの試合を見ている", try: "候補を組み合わせて試している", check: "新しい試合で確かめている", sure: "勝ち越したので、もう一度はじめから数えて確かめている", good: "勝ち越した", none: "はっきりした差が出なかった" };
const line = (T) => ({ ph: T.ph, st: PH[T.ph], c: T.c || [], n: T.ph === "look" ? T.g.length : T.ph === "try" ? T.n : T.an + T.bn, wl: T.an ? wl(T) : "" });
export const joView = (st) => Object.entries(st.dk).map(([name, T]) => ({ name, ...line(T), vs: Object.entries(st.vs).filter(([k]) => k.startsWith(name + "＞")).map(([k, V]) => ({ foe: k.slice(name.length + 1), ...line(V) })) })).sort((a, b) => b.n - a.n);
// 環境から消えたデッキの学びを外す（names：今のデッキの名前）
export function pruneJol(st, names) {
  let n = 0;
  for (const k of Object.keys(st.dk)) if (!names.includes(k)) delete st.dk[k], n++;
  for (const k of Object.keys(st.vs)) if (!k.split("＞").every((x) => names.includes(x))) delete st.vs[k], n++;
  return n;
}
// 次の試合：環境デッキは、終わっていない中で使用率の高い FOCUS 個を同時に進める（使用率の高いほうを多めに。全部を同時に進めると、どれも終わらず、端末の記録も大きくなる）。
// ベースの答えが出たデッキは、よく当たる相手 foes 人への対処。own：本人のデッキ（アプリだけ）を渡すと、その中から前の順に1つずつ。相手はいつも環境デッキ
export const FOCUS = 2;
export function nextJo(st, decks, rnd = Math.random, foes = 3, own = null) {
  const by = decks.slice().sort((a, b) => (b.rate || 0) - (a.rate || 0)), rest = (A) => by.filter((d) => d !== A);
  const foeOf = (A) => rest(A).slice(0, foes).find((F) => isOpen(trackOf(st, A.name, F.name)));
  const l = [];
  for (const A of own || by) {
    if (l.length >= (own ? 1 : FOCUS)) break;
    if (rest(A).length && (isOpen(trackOf(st, A.name)) || foeOf(A))) l.push(A);
  }
  if (!l.length) return null;
  const A = l.length > 1 ? pickW(l, rnd) : l[0], T = trackOf(st, A.name);
  if (isOpen(T)) return { A, B: pickW(rest(A), rnd), T, foe: null };
  const F = foeOf(A);
  return { A, B: F, T: trackOf(st, A.name, F.name), foe: F };
}
