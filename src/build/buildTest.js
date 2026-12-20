// CPUと構築する（試作）：選んだ案を、環境のデッキ相手に CPU どうしで試合させる。
// 試合は CPU の練習用の「簡単な対戦」（src/cpuSim.js。読むだけで使う）。簡単な対戦は侵略・メクレイドなどの出し方を
// 読まないので、出し方で早く出せるカードは「実際に出せるターン」のコストにしたカードを渡す（cardCache を先に埋める）。
// 結果：重みをかけた勝率・相手ごとの勝率（得意/苦手）・勝ったターン（ゲームレンジ）・一人回しの安定感。
import { simCard, deckNames, playGame, makeAgent } from "../cpuSim.js";
import { cardInfo, landTurn } from "./buildCards.js";
import { soloStats, seeded } from "./buildSolo.js";

// デッキの中で、出し方で早く出せるカードのコストを直したカード（簡単な対戦用）
function adjustedCache(lists, lookup) {
  const cache = new Map();
  lists.forEach((rows) => {
    const infos = rows.map((r) => lookup(r.n)).filter(Boolean).map((c) => cardInfo(c));
    const boost = rows.reduce((a, r) => {
      const c = lookup(r.n);
      return a + (c && cardInfo(c).roles.has("boost") ? +r.q || 1 : 0);
    }, 0);
    rows.forEach((r) => {
      const c = lookup(r.n);
      if (!c) return;
      const sc = simCard(c);
      const i = cardInfo(c);
      const lt = landTurn(i, infos, 0);
      const eff = Math.max(1, Math.min(sc.cost, lt.how === "手札から" ? sc.cost : lt.t));
      const prev = cache.get(c.n);
      const v = eff < sc.cost ? { ...sc, cost: eff, speed: sc.speed || /侵略|革命チェンジ|D・D・D|進化/.test(lt.how) } : sc;
      if (!prev || v.cost < prev.cost) cache.set(c.n, v);
    });
  });
  return cache;
}

const rowsOf = (cards) => (cards || []).map((c) => ({ n: c.n, q: +c.q || 1 }));

// cand：{ cards }、env：buildEnv の結果、opt：{ model, lookup, games（1対面あたり）, seed, onProgress(done,total), signal }
export async function testCandidate(cand, env, opt = {}) {
  const lookup = opt.lookup;
  const games = opt.games || 40;
  const opps = env.decks.filter((d) => !d.dropped && d.weight > 0);
  const mine = deckNames(cand.cards, lookup);
  if (mine.length < 30) return { error: "デッキの枚数が足りません" };
  const total = opps.length * games;
  let done = 0;
  const per = [];
  const winTurns = [];
  const turnsAll = [];
  const oldRandom = Math.random;
  try {
    for (const d of opps) {
      const theirs = deckNames(d.cards, lookup);
      if (theirs.length < 30) continue;
      const cache = adjustedCache([rowsOf(cand.cards), rowsOf(d.cards)], lookup);
      let w = 0;
      let l = 0;
      let dr = 0;
      for (let g = 0; g < games; g++) {
        const rng = seeded((opt.seed || 4242) + g * 131 + per.length * 7919);
        Math.random = rng;
        const r = playGame([mine, theirs], [makeAgent(opt.model || null), makeAgent(opt.model || null)], { lookup, cardCache: cache, rng });
        turnsAll.push(r.turns);
        if (r.win === 0) {
          w++;
          winTurns.push(r.turns);
        } else if (r.win === 1) l++;
        else dr++;
        done++;
        if (done % 20 === 0) {
          Math.random = oldRandom;
          if (opt.onProgress) opt.onProgress(done, total);
          if (opt.signal && opt.signal.aborted) return { error: "止めました" };
          await new Promise((res) => setTimeout(res, 0));
        }
      }
      per.push({ key: d.key, name: d.name, weight: d.weight, w, l, d: dr, wr: (w + dr * 0.5) / Math.max(1, w + l + dr) });
    }
  } finally {
    Math.random = oldRandom;
  }
  const wsum = per.reduce((a, p) => a + p.weight, 0) || 1;
  const wwr = per.reduce((a, p) => a + p.wr * p.weight, 0) / wsum;
  const flat = per.reduce((a, p) => a + p.wr, 0) / (per.length || 1);
  const avgWin = winTurns.length ? winTurns.reduce((a, b) => a + b, 0) / winTurns.length : null;
  const solo = soloStats(cand.cards, lookup, { runs: 400, fins: (cand.solo && cand.solo.fins) || undefined });
  const range = avgWin == null ? "" : avgWin <= 5 ? "速攻" : avgWin <= 7 ? "中速" : "コントロール";
  return {
    at: Date.now(),
    games: done,
    wwr: Math.round(wwr * 1000) / 1000,
    flat: Math.round(flat * 1000) / 1000,
    per: per.map((p) => ({ ...p, wr: Math.round(p.wr * 1000) / 1000 })).sort((a, b) => b.weight - a.weight),
    good: per.filter((p) => p.wr >= 0.6).map((p) => p.name),
    bad: per.filter((p) => p.wr <= 0.4).map((p) => p.name),
    avgWin: avgWin == null ? null : Math.round(avgWin * 10) / 10,
    range,
    solo,
  };
}

// 新案のふるい：少ない試合数で、くらべる案（王道型など）より目に見えて弱くなければ残す
export async function screenNovel(novel, base, env, opt = {}) {
  const top = { ...env, decks: env.decks.filter((d) => !d.dropped && d.weight > 0).slice(0, 4) };
  const a = await testCandidate(novel, top, { ...opt, games: opt.games || 16, onProgress: null });
  const b = base ? await testCandidate(base, top, { ...opt, games: opt.games || 16, onProgress: null }) : null;
  if (a.error) return { keep: false, a, b };
  return { keep: !b || b.error || a.wwr >= b.wwr - 0.04, a, b };
}
