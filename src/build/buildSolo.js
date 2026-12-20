// CPUと構築する（試作）：一人回し（相手なし）で安定感を測る。
// 初動のターン・事故率・切り札がバトルゾーンに出るターンの分布を、手札から・侵略/革命チェンジ・メクレイド・
// 踏み倒し・墓地から・軽減などの出し方まで入れて数える。墓地肥やし・軽減・起点のカードを1枚増減したときの
// 変化から「何枚あればよいか」も見る（enablerNeeds）。対戦の盤面（SoloPlay.jsx）は使わない、ざっくりの計算。
import { cardInfo, condFits, short, ENTRY_LABEL } from "./buildCards.js";

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (a, rng) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const MAXT = 10;

// rows：[{ n, q }]、lookup(n)：カード。fins：切り札とみなす名前（なければ役わり fin）
export function deckInfos(rows, lookup) {
  const out = [];
  (rows || []).forEach((r) => {
    const c = lookup(r.n);
    const i = c && cardInfo(c);
    if (!i || !i.main) return;
    for (let k = 0; k < (+r.q || 1); k++) out.push(i);
  });
  return out;
}

function oneGame(cards, fins, rng) {
  const deck = shuffle(cards.slice(), rng);
  const hand = deck.splice(0, 5);
  deck.splice(0, 5); // シールド
  const mana = [];
  const board = [];
  const grave = [];
  const first = rng() < 0.5;
  let firstPlay = null;
  let fin = null;
  let played23 = false;
  const civOk = (i) => !i.civ.length || i.civ.every((v) => mana.some((m) => m.civ.includes(v)));
  const reduceFor = (i) => board.reduce((a, b) => a + b.i.enablers.filter((e) => e.k === "reduce" && (e.cond.any || condFits(e.cond, i) || (e.cond.race.length && i.races.some((r) => e.cond.race.some((x) => r.includes(x)))))).reduce((s, e) => s + e.n, 0), 0);
  const costNow = (i) => {
    let c = i.cost;
    i.entries.forEach((en) => {
      if (en.k === "joe" || en.k === "altpay") c = Math.min(c, en.pay);
      if (en.k === "sympathy") c = Math.min(c, Math.max(1, i.cost - board.filter((b) => b.i.creature).length));
    });
    const r = reduceFor(i);
    return r ? Math.max(1, c - r) : c;
  };
  const land = (i, t, how) => {
    board.push({ i, sick: !i.roles.has("speed"), t });
    if (!fin && fins.has(i.n)) fin = { t, how };
  };
  // 出した時の効果（おおまかに）
  const resolve = (i, t) => {
    if (i.roles.has("boost") && deck.length) mana.push(deck.shift());
    if (i.roles.has("draw")) for (let k = 0; k < 1 && deck.length; k++) hand.push(deck.shift());
    i.enablers.forEach((en) => {
      if (en.k === "mill") grave.push(...deck.splice(0, Math.min(en.n, 4)));
      if (en.k === "meclaid" || en.k === "cheatDeck") {
        const top = deck.splice(0, 3);
        const pick = top
          .filter((x) => x.creature && x.cost <= en.n && (!en.race || x.races.some((r) => r.includes(en.race))))
          .sort((a, b) => (fins.has(b.n) ? 1 : 0) - (fins.has(a.n) ? 1 : 0) || b.cost - a.cost)[0];
        if (pick) {
          top.splice(top.indexOf(pick), 1);
          land(pick, t, en.k === "meclaid" ? `メクレイド（${short(i.n)}）` : `山札から（${short(i.n)}）`);
        }
        deck.push(...top);
      }
      if (en.k === "cheatHand") {
        const pick = hand.filter((x) => x.cost <= en.n && (en.cond.any || condFits(en.cond, x) || (en.kind === "呪文" && x.spell))).sort((a, b) => (fins.has(b.n) ? 1 : 0) - (fins.has(a.n) ? 1 : 0) || b.cost - a.cost)[0];
        if (pick) {
          hand.splice(hand.indexOf(pick), 1);
          if (pick.creature) land(pick, t, `踏み倒し（${short(i.n)}）`);
        }
      }
      if (en.k === "reanim") {
        const pick = grave.filter((x) => x.creature && x.cost <= en.n && (en.cond.any || condFits(en.cond, x))).sort((a, b) => (fins.has(b.n) ? 1 : 0) - (fins.has(a.n) ? 1 : 0) || b.cost - a.cost)[0];
        if (pick) {
          grave.splice(grave.indexOf(pick), 1);
          land(pick, t, `墓地から（${short(i.n)}）`);
        }
      }
    });
  };
  for (let t = 1; t <= MAXT; t++) {
    if (!(first && t === 1) && deck.length) hand.push(deck.shift());
    board.forEach((b) => (b.sick = false));
    // マナに置く：残したいもの（切り札・序盤の初動・すぐ使える）ほど置かない
    if (hand.length) {
      const keep = (i) => (fins.has(i.n) ? 6 : 0) + (i.roles.has("early") && t <= 3 ? 4 : 0) + (i.cost <= mana.length + 1 ? 2 : 0) - (i.civ.some((v) => !mana.some((m) => m.civ.includes(v))) ? 1.5 : 0) + (i.roles.has("cheat") || i.roles.has("reduce") ? 2 : 0);
      const pick = hand.slice().sort((a, b) => keep(a) - keep(b))[0];
      hand.splice(hand.indexOf(pick), 1);
      mana.push(pick);
    }
    let avail = mana.length;
    let acted = false;
    for (let step = 0; step < 8; step++) {
      // 切り札を手札以外の出し方で
      let done = false;
      for (const i of hand.filter((x) => fins.has(x.n) || x.roles.has("speed"))) {
        const ready = board.filter((b) => !b.sick && b.i.creature);
        const en = i.entries.find(
          (e) =>
            ((e.k === "invade" || e.k === "revchange") && ready.some((b) => condFits(e.cond, b.i))) ||
            ((e.k === "ddd" || e.k === "kirifu") && ready.length && avail >= e.pay && civOk(i)) ||
            (e.k === "gzero" && board.filter((b) => b.i.creature).length >= e.need) ||
            (e.k === "evo" && board.some((b) => condFits(e.cond, b.i)) && avail >= costNow(i) && civOk(i))
        );
        if (!en) continue;
        hand.splice(hand.indexOf(i), 1);
        if (en.k === "ddd" || en.k === "kirifu" || en.k === "evo") avail -= en.k === "evo" ? costNow(i) : en.pay;
        if (en.k === "revchange") hand.push(ready.find((b) => condFits(en.cond, b.i)).i), board.splice(board.indexOf(ready.find((b) => condFits(en.cond, b.i))), 1);
        if (en.k === "evo" || en.k === "invade") {
          const base = board.find((b) => condFits(en.cond, b.i));
          if (base) board.splice(board.indexOf(base), 1);
        }
        land(i, t, ENTRY_LABEL[en.k]);
        board[board.length - 1].sick = false;
        resolve(i, t);
        done = acted = true;
        break;
      }
      if (done) continue;
      // 墓地から自分で出る切り札
      const gfin = grave.find((x) => fins.has(x.n) && x.entries.some((e) => e.k === "fromGrave" && avail >= e.pay));
      if (gfin) {
        grave.splice(grave.indexOf(gfin), 1);
        avail -= gfin.entries.find((e) => e.k === "fromGrave").pay;
        land(gfin, t, "墓地から召喚");
        acted = true;
        continue;
      }
      // ふつうに使う：起点（軽減・踏み倒し・墓地）→ 初動・加速・ドロー → 重いものから
      const can = hand.filter((i) => costNow(i) <= avail && civOk(i));
      if (!can.length) break;
      const pri = (i) => (i.roles.has("cheat") || i.roles.has("reanim") ? 30 : 0) + (i.roles.has("reduce") ? 25 : 0) + (fins.has(i.n) ? 22 : 0) + (i.roles.has("boost") ? 15 : 0) + (i.roles.has("mill") ? 12 : 0) + (i.roles.has("draw") ? 10 : 0) + costNow(i);
      const i = can.sort((a, b) => pri(b) - pri(a))[0];
      hand.splice(hand.indexOf(i), 1);
      avail -= costNow(i);
      if (i.creature) land(i, t, "手札から");
      else grave.push(i);
      resolve(i, t);
      acted = true;
    }
    if (acted && firstPlay == null) firstPlay = t;
    if (acted && (t === 2 || t === 3)) played23 = true;
  }
  return { firstPlay, fin, accident: !played23 };
}

// rows → { firstPlay（平均）, accident（事故率）, finAvg, finBy:{4,5,6,7}（そのターンまでに出た割合）, dist, how:{出し方: 割合}, never }
export function soloStats(rows, lookup, opt = {}) {
  const cards = deckInfos(rows, lookup);
  if (cards.length < 20) return null;
  const finSet = new Set(opt.fins && opt.fins.length ? opt.fins : cards.filter((i) => i.roles.has("fin")).map((i) => i.n));
  if (!finSet.size) [...cards].sort((a, b) => b.cost - a.cost).slice(0, 4).forEach((i) => finSet.add(i.n));
  const runs = opt.runs || 400;
  const rng = seeded(opt.seed || 12345);
  let fp = 0;
  let fpN = 0;
  let acc = 0;
  let fs = 0;
  let fN = 0;
  const dist = {};
  const how = {};
  for (let r = 0; r < runs; r++) {
    const g = oneGame(cards, finSet, rng);
    if (g.firstPlay != null) {
      fp += g.firstPlay;
      fpN++;
    }
    if (g.accident) acc++;
    if (g.fin) {
      fs += g.fin.t;
      fN++;
      dist[g.fin.t] = (dist[g.fin.t] || 0) + 1;
      how[g.fin.how] = (how[g.fin.how] || 0) + 1;
    }
  }
  const by = (T) => Math.round((Object.entries(dist).reduce((a, [t, v]) => a + (+t <= T ? v : 0), 0) / runs) * 1000) / 1000;
  const pct = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round((v / runs) * 1000) / 1000]));
  return {
    runs,
    fins: [...finSet],
    firstPlay: fpN ? Math.round((fp / fpN) * 10) / 10 : null,
    accident: Math.round((acc / runs) * 1000) / 1000,
    finAvg: fN ? Math.round((fs / fN) * 10) / 10 : null,
    finBy: { 4: by(4), 5: by(5), 6: by(6), 7: by(7) },
    dist: pct(dist),
    how: pct(how),
    never: Math.round(((runs - fN) / runs) * 1000) / 1000,
  };
}

// 起点のカード（墓地肥やし・軽減・踏み倒し・墓地から・マナ加速）を1枚増やす/減らしたときの、切り札が T ターン目までに出る割合の変化
// → [{ n, role, q, minus, plus, base, need }]（need：これより減らすと目に見えて遅くなる枚数の目安）
export function enablerNeeds(rows, lookup, opt = {}) {
  const T = opt.T || 5;
  const base = soloStats(rows, lookup, { runs: opt.runs || 300, seed: 777, fins: opt.fins });
  if (!base) return [];
  const key = (rs) => soloStats(rs, lookup, { runs: opt.runs || 300, seed: 777, fins: base.fins }).finBy[T];
  const ens = rows.filter((r) => {
    const c = lookup(r.n);
    const i = c && cardInfo(c);
    return i && !base.fins.includes(r.n) && ["mill", "reduce", "cheat", "reanim", "boost"].some((k) => i.roles.has(k));
  });
  return ens.slice(0, opt.max || 5).map((r) => {
    const i = cardInfo(lookup(r.n));
    const role = ["cheat", "reanim", "reduce", "mill", "boost"].find((k) => i.roles.has(k));
    const minus = r.q > 1 ? key(rows.map((x) => (x === r ? { ...x, q: x.q - 1 } : x))) : null;
    const plus = r.q < 4 ? key(rows.map((x) => (x === r ? { ...x, q: x.q + 1 } : x))) : null;
    const b = base.finBy[T];
    // 1枚減らすと 3% 以上落ちるなら今の枚数が必要、増やして 3% 以上上がるなら1枚多いほうがよい
    const need = plus != null && plus - b >= 0.03 ? r.q + 1 : minus != null && b - minus < 0.015 ? r.q - 1 : r.q;
    return { n: r.n, role, q: r.q, base: b, minus, plus, need };
  });
}
