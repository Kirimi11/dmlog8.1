// CSシミュレーターの大会に、自分でプレイして参加する（12-27 ユーザー指示「自分もプレイして1回分csに参加する」）。純粋な関数と保存だけ（テスト：tools/csplay-test.mjs）。
// 画面は CsPlay.jsx、試合は いつものCPU対戦（SoloPlay.jsx の scene.cs。受け渡しは csMatch.jsx）。
// 自分の試合だけ本当に戦い、ほかの卓は測った相性から一度に決める（測っていない組は五分）。組み合わせ・順位・決勝の並びは、何回も回す計算（csSim.js の runCs）と同じ関数。
// 進むたびに端末に残すので、閉じても続きからできる。対戦の記録・ポイント・相性には何も書かない
import { swissPairs, swissRank, advance, seedBracket, matchP, winProb, recOf } from "./csSim.js";

export const PLAY_KEY = "dmlog_cs_play";
export function loadPlay() {
  try {
    const e = JSON.parse(localStorage.getItem(PLAY_KEY) || "null");
    return e && e.v === 1 && Array.isArray(e.pl) && e.S && Array.isArray(e.log) ? e : null;
  } catch {
    return null;
  }
}
export function savePlay(e) {
  try { e ? localStorage.setItem(PLAY_KEY, JSON.stringify(e)) : localStorage.removeItem(PLAY_KEY); } catch { return false; }
  return true;
}
const copy = (x) => JSON.parse(JSON.stringify(x));
const thin = (cards) => (cards || []).map((x) => ({ n: x.n, q: x.q, ...(x.a ? { a: x.a } : {}) }));

// 大会を始める。types：CsSim の types（自分は me:true）、prob(i, j)：タイプ i が j に1試合で勝つ見込み、R：ruleOf の答え。
// リストのないデッキの人とは対戦できないので、リストのあるデッキに（人数の割合で）入れ替える。相手のリストが1つもなければ null
export function newPlay({ name, types, prob, R, rnd = Math.random, id = Date.now().toString(36) }) {
  const mi = types.findIndex((t) => t.me);
  const has = types.map((t, i) => (i !== mi && t.cards && t.cards.length && t.count > 0 ? i : -1)).filter((i) => i >= 0);
  if (mi < 0 || !has.length) return null;
  const all = has.reduce((n, i) => n + types[i].count, 0);
  const any = () => { let r = rnd() * all; for (const i of has) if ((r -= types[i].count) < 0) return i; return has[has.length - 1]; };
  let swap = 0;
  const pl = [mi];
  types.forEach((t, i) => { if (i !== mi) for (let k = 0; k < t.count; k++) pl.push(has.includes(i) ? i : (swap++, any())); });
  const p = types.map((_, i) => types.map((__, j) => (i === j || !has.concat(mi).includes(i) || !has.concat(mi).includes(j) ? 0.5 : Math.round(prob(i, j) * 1000) / 1000)));
  const n = pl.length;
  const e = {
    v: 1, id, name: name || "CS", R: { ...R, rnd: undefined }, swap, types: types.map((t) => ({ name: t.me ? t.name.replace(/^自分：/, "") : t.name, cards: thin(t.cards) })), p, pl, me: 0,
    S: { wins: new Array(n).fill(0), losses: new Array(n).fill(0), opps: pl.map(() => []) },
    phase: "swiss", round: 0, cur: null, log: [], rank: null, top: null, slots: null, champ: -1, place: null,
  };
  return step(e, rnd);
}
export const again = (e, rnd = Math.random, id = Date.now().toString(36)) => {
  const x = copy(e);
  const n = x.pl.length;
  return step({ ...x, id, S: { wins: new Array(n).fill(0), losses: new Array(n).fill(0), opps: x.pl.map(() => []) }, phase: "swiss", round: 0, cur: null, log: [], rank: null, top: null, slots: null, champ: -1, place: null, quit: false }, rnd);
};

const boOf = (e, kind, last) => (kind === "swiss" ? e.R.boQ : last ? e.R.boL : e.R.boF);
const roll = (e, i, j, bo, rnd) => (rnd() < matchP(e.p[e.pl[i]][e.pl[j]], bo) ? i : j);

// 自分の次の試合を組む。kind：swiss・final・third
function seat(e, kind, opp, label, rnd) {
  const bo = kind === "third" ? e.R.boF : boOf(e, kind, label === "決勝戦");
  const hi = e.rank ? e.rank.indexOf(e.me) < e.rank.indexOf(opp) : false;
  const first = kind !== "swiss" && e.R.firstF === "rank" ? hi : rnd() < 0.5;
  e.cur = { kind, label, opp, bo, hi, first, games: [] };
}
const roundName = (left) => (left === 2 ? "決勝戦" : left === 4 ? "準決勝" : left === 8 ? "準々決勝" : `ベスト${left}`);

// 自分の試合ができる所（cur あり）か、大会の終わり（phase "done"）まで進める
function step(e, rnd) {
  for (;;) {
    if (e.phase === "swiss") {
      if (e.round >= e.R.rounds) { toFinals(e, rnd); continue; }
      const { pairs, bye } = swissPairs(e.S, rnd, e.quit ? Math.min(e.R.drop || 99, 99) : e.R.drop);
      if (!pairs.length) { toFinals(e, rnd); continue; }
      e.round++;
      e.tables = pairs.filter((x) => !x.includes(e.me));
      e.bye = bye;
      const mine = pairs.find((x) => x.includes(e.me));
      if (mine) { seat(e, "swiss", mine[0] === e.me ? mine[1] : mine[0], `予選${e.round}回戦`, rnd); return e; }
      endSwiss(e, rnd);
      if (bye === e.me) e.log.push({ label: `予選${e.round}回戦`, res: "bye", rank: e.now });
      continue;
    }
    if (e.phase === "final") {
      if (e.slots.length === 1) { e.champ = e.slots[0]; finish(e); return e; }
      const left = e.slots.length;
      const prs = [];
      for (let i = 0; i < left; i += 2) prs.push([e.slots[i], e.slots[i + 1]]);
      e.tables = prs;
      const mine = prs.find((x) => x.includes(e.me));
      if (mine && !mine.includes(-1) && !e.quit) { seat(e, "final", mine[0] === e.me ? mine[1] : mine[0], roundName(left), rnd); return e; }
      if (mine && mine.includes(-1)) e.log.push({ label: roundName(left), res: "bye" });
      endFinal(e, null, rnd);
      if (e.cur) return e;
      continue;
    }
    return e;
  }
}
// 予選の1回戦を締める（自分の卓は先に入れてある）
function endSwiss(e, rnd) {
  const { wins, losses, opps } = e.S;
  const news = [];
  if (e.bye >= 0) wins[e.bye]++;
  const top = (e.tables || []).map((x) => [x, wins[x[0]] + wins[x[1]]]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  top.forEach(([i, j]) => {
    opps[i].push(j);
    opps[j].push(i);
    if (e.R.dl && rnd() * 100 < e.R.dl) { losses[i]++, losses[j]++; if (news.length < 3) news.push({ a: e.pl[i], b: e.pl[j], draw: 1 }); return; }
    const w = roll(e, i, j, e.R.boQ, rnd);
    const l = w === i ? j : i;
    wins[w]++;
    losses[l]++;
    if (news.length < 3) news.push({ a: e.pl[w], b: e.pl[l] });
  });
  e.news = news;
  e.tables = null;
  e.order = swissRank(e.S, rnd, e.R.tie);
  e.now = e.order.indexOf(e.me) + 1;
}
function toFinals(e, rnd) {
  e.rank = e.order || swissRank(e.S, rnd, e.R.tie); // 最後の回戦のあとに見せた順位のまま
  const r = e.quit ? e.rank.filter((i) => i !== e.me) : e.rank;
  e.top = advance(r, e.S.losses, { cut: Math.min(e.R.cut, r.length), maxLoss: e.R.maxLoss });
  e.slots = seedBracket(e.top, rnd, e.R.pair);
  e.phase = "final";
  if (!e.top.includes(e.me)) e.place = { n: e.rank.indexOf(e.me) + 1, t: "swiss" };
  else if (e.slots.length === 1) e.place = { n: 1, t: "champ" };
}
// 決勝の1回戦を締める。me：自分の卓の勝者（自分の試合がなければ null）
function endFinal(e, me, rnd) {
  const left = e.slots.length;
  const lose = [];
  const nx = e.tables.map(([a, b]) => {
    let w;
    if (a < 0 || b < 0) return a < 0 ? b : a;
    if ((a === e.me || b === e.me) && me != null) w = me;
    else if (e.quit && (a === e.me || b === e.me)) w = a === e.me ? b : a;
    else w = roll(e, a, b, boOf(e, "final", left === 2), rnd);
    lose.push(w === a ? b : a);
    return w;
  });
  e.news = e.tables.map(([a, b], k) => (a < 0 || b < 0 ? null : { a: e.pl[nx[k]], b: e.pl[nx[k] === a ? b : a], me: nx[k] === e.me || a === e.me || b === e.me ? 1 : 0 })).filter((x) => x && !x.me).slice(0, 4);
  e.tables = null;
  e.slots = nx;
  if (lose.includes(e.me)) {
    e.place = left === 2 ? { n: 2, t: "final" } : { n: left / 2 + 1, t: "best", of: left };
    if (left === 4 && e.R.third && !e.quit && lose.length === 2) seat(e, "third", lose.find((i) => i !== e.me), "3位決定戦", rnd);
  }
}
function finish(e) {
  e.phase = "done";
  e.cur = null;
  if (e.champ === e.me) e.place = { n: 1, t: "champ" };
}

// 1試合分（1本）の結果から、この試合全体の勝ち負けを決める。まだなら null。"win"・"lose"・"draw"（両者負け。予選だけ）
export function decide(cur) {
  const w = cur.games.filter((g) => g.win).length;
  const l = cur.games.filter((g) => !g.win && !g.draw).length;
  const need = cur.bo === 3 ? 2 : 1;
  if (w >= need) return "win";
  if (l >= need) return "lose";
  const last = cur.games[cur.games.length - 1];
  if (!last) return null;
  if (last.reason === "time") return w !== l ? (w > l ? "win" : "lose") : cur.kind === "swiss" ? "draw" : cur.hi ? "win" : "lose";
  if (last.draw && cur.kind === "swiss" && cur.bo === 1) return "draw";
  return null; // 2本先取の途中・決勝で両方負けた（もう1本）
}
// 対戦の結果を入れる（同じ結果を2回入れない：n＝何本目の結果か）。r：{ win, draw, reason, turn }
export function putGame(e0, n, r, rnd = Math.random) {
  if (!e0.cur || e0.cur.games.length !== n) return e0;
  const e = copy(e0);
  const c = e.cur;
  c.games.push({ win: !!r.win, draw: !!r.draw, reason: r.reason || "", turn: r.turn || 0, first: c.first });
  const res = decide(c);
  if (!res) {
    if (!r.draw) c.first = e.R.next === "random" ? rnd() < 0.5 : !r.win; // 次の先攻は、負けた方（引き分けなら同じ人）
    return e;
  }
  return close(e, res, rnd);
}
function close(e, res, rnd) {
  const c = e.cur;
  const w = c.games.filter((g) => g.win).length;
  const l = c.games.filter((g) => !g.win && !g.draw).length;
  const row = { label: c.label, opp: e.pl[c.opp], res, ...(c.bo === 3 ? { sc: `${w}-${l}` } : {}), ...(c.games.length ? { why: c.games[c.games.length - 1].reason } : {}) };
  e.cur = null;
  if (c.kind === "swiss") {
    const { wins, losses, opps } = e.S;
    opps[e.me].push(c.opp);
    opps[c.opp].push(e.me);
    if (res === "draw") losses[e.me]++, losses[c.opp]++;
    else if (res === "win") wins[e.me]++, losses[c.opp]++;
    else losses[e.me]++, wins[c.opp]++;
    endSwiss(e, rnd);
    row.rank = e.now;
    e.log.push(row);
  } else if (c.kind === "third") {
    e.place = { n: res === "win" ? 3 : 4, t: "third" };
    e.log.push(row);
  } else {
    e.log.push(row);
    endFinal(e, res === "win" ? e.me : c.opp, rnd);
    if (e.cur) return e;
  }
  return step(e, rnd);
}
// 途中でやめる：いまの試合は負け、その後は出ない。残りは計算で終わらせる
export function quitPlay(e0, rnd = Math.random) {
  if (e0.phase === "done") return e0;
  const e = copy(e0);
  e.quit = true;
  if (e.cur) {
    const c = e.cur;
    if (c.kind === "swiss") {
      e.S.losses[e.me] = 99;
      e.S.wins[c.opp]++;
      e.S.opps[c.opp].push(e.me);
      e.cur = null;
      endSwiss(e, rnd);
    } else return close(e, "lose", rnd);
  }
  return step(e, rnd);
}

// 試合の番号（受け渡しの合図）と、対戦の画面に渡す中身
export const gameId = (e) => (e.cur ? `${e.id}:${e.log.length}:${e.cur.label}#${e.cur.games.length}` : "");
export function sceneOf(e) {
  const c = e.cur;
  const o = e.types[e.pl[c.opp]];
  const cs = { id: gameId(e), kind: c.kind, limit: e.R.limit || 0, hi: c.hi };
  return { cs, first: c.first, name: `${e.name} ${c.label}${c.bo === 3 ? `（${c.games.length + 1}本目）` : ""}`, cpuName: o.name, cpuCards: o.cards.map((x) => ({ n: x.n, q: x.q })), job: { cs, first: !c.first } };
}
export const record = (e) => { const l = e.log; const n = (r) => l.filter((x) => x.res === r).length; return { w: n("win") + n("bye"), l: n("lose") + n("draw"), bye: n("bye") }; };
export function placeText(e) {
  const p = e.place;
  if (e.quit && (!p || p.t === "swiss")) return "途中でやめました";
  if (!p) return "";
  return p.t === "champ" ? "優勝" : p.t === "final" ? "準優勝" : p.t === "third" ? `${p.n}位` : p.t === "best" ? `ベスト${p.of}` : `予選${p.n}位`;
}
// ほかの卓の様子（短く）。[{ t }]
export const newsText = (e) => (e.news || []).map((x) => (x.draw ? `${e.types[x.a].name} と ${e.types[x.b].name} は時間切れ` : x.a === x.b ? `${e.types[x.a].name}どうしの対戦` : `${e.types[x.a].name} が ${e.types[x.b].name} に勝ち`));
export const probOf = (types, bench, extra) => (i, j) => { const A = types[i], B = types[j]; return !A.h || !B.h || A.h === B.h ? 0.5 : winProb(recOf(bench, A.h, B.h, extra)); };
