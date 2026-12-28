// CPUのAIの練習用の「簡単な対戦」（担当 cpurl）。本物の盤面（SoloPlay.jsx）は画面なしでは動かせないので、
// 学習はこの簡単なルールで速く回す：マナ・召喚・呪文・攻撃・ブロック・ブレイク・S・トリガー・W/T・ブレイカー・
// スピードアタッカー・ブロッカー・除去／ドロー／マナ加速／ハンデス（効果文のおおまかな種類 cardTags）だけ。
// こまかい効果は読まない（おおまかな練習）。手の選び方は本物と同じ cpu.js の関数（rankCharge・pickUse・attackEdge・blockEdge）を使い、
// AI は ctx.rl のモデルの点を足すだけ（cpuRL.js）。Node（tools/cpu-rl/train.mjs）と端末（「学習する」）の両方で動く。
import { rankCharge, pickUse, attackEdge, blockEdge, aggression, worthHit, suicideAtk, creatureRate, targetVal, rlAtk, rlBlk, rlAim, rlRank, featTgt, featOrd, oppLethalNext } from "./cpu.js";
import { cardTags } from "./cpuPolicy.js";
import { makePlan } from "./cpuPlan.js";
import { ttTags } from "./cpuTopTier.js";
import { swapOf, swapOk } from "./cpuKnown.js";

const num = (x) => {
  const m = String(x == null ? "" : x).match(/\d+/);
  return m ? +m[0] : null;
};
const NOT_MAIN = /GR|サイキック|ドラグハート|デュエルメイト|ゼニス・セレス|超次元/;
const HOLD = /ニンジャ・ストライク|革命0トリガー|侵略|革命チェンジ|逆転撃|相手のターンの終わりに[^。]*コストを支払わずに/;
// 手札から相手のターンに使われるカード（2026-12-23・担当 cpurl。G.opt.traps の時だけ動く）：
// ニンジャ・ストライク N（攻撃された時、マナ N 枚以上・文明があればただで召喚。ターンの終わりに山札の下）／逆転撃[文明(N)]（攻撃された時ただで唱え、次の自分のターンのはじめに N 払う。払えなければ負け）／
// 革命0トリガー（シールド0で攻撃された時）／相手のターンの終わりに出る（パーフェクト・ペテンシー：そのターンにクリーチャーが3体以上出た・ガイアッシュ・カイザー：相手がマナを使わずに出した）
const CIVJ = { 光: "光", 水: "水", 闇: "闇", 火: "火", 自然: "自然" };
function trapOf(ab) {
  const nj = ab.match(/ニンジャ・ストライク\s*(\d+)(?:（([^）]*)）)?/);
  if (nj) return { k: "ninja", n: +nj[1], civ: (nj[2] || "").split("/").map((x) => CIVJ[x.trim()]).filter(Boolean) };
  const gy = ab.match(/逆転撃\[(光|水|闇|火|自然)\((\d+)\)\]/);
  if (gy) return { k: "gyak", n: +gy[2], civ: [gy[1]] };
  if (/革命0トリガー/.test(ab)) return { k: "rev0" };
  const et = ab.match(/相手のターンの終わりに([^。]*)コストを支払わずに/);
  if (et) return { k: "end", cond: /3体以上/.test(et[1]) ? "3" : /タップせずに/.test(et[1]) ? "free" : "any" };
  return null;
}
// カード（cards.json の形）→ 練習用のカード
export function simCard(c) {
  if (!c) return null;
  const t = c.t || "";
  const txt = [(c.a || []).join("\n"), c.e || ""].join("\n");
  const ab = (c.a || []).join("\n");
  const cost = num(c.k);
  const creature = /クリーチャー/.test(t);
  const ps = String(c.p || "");
  const tags = cardTags(c);
  const brk = /ワールド・ブレイカー/.test(ab) ? 99 : /Q・ブレイカー/.test(ab) ? 4 : /T・ブレイカー/.test(ab) ? 3 : /W・ブレイカー|パワード・ブレイカー/.test(ab) ? 2 : 1;
  const dn = [...txt.matchAll(/カードを(\d+)枚引/g)].map((m) => +m[1]);
  return {
    n: c.n,
    cost: cost == null ? 99 : cost,
    civ: c.c || [],
    creature,
    spell: !creature && /呪文/.test(t),
    evo: creature && /進化/.test(t),
    power: /∞/.test(ps) ? 999999 : num(ps) || 0,
    brk,
    blocker: /(^|\n)ブロッカー/.test(ab) || /ブロッカー/.test(ab.replace(/相手の[^。]*ブロッカー/g, "")),
    speed: /スピードアタッカー|マッハファイター/.test(ab),
    noAtk: /このクリーチャーは攻撃できない/.test(txt),
    noPl: /プレイヤーを攻撃できない/.test(txt),
    unbl: /ブロックされない/.test(ab),
    trig: /S・トリガー/.test(ab),
    tags: { ...tags, ...(creature ? { creature: 1 } : {}) },
    tt: ttTags(c),
    drawN: dn.length ? Math.max(...dn) : 1,
    notMain: NOT_MAIN.test(t),
    trap: trapOf(ab),
    ...((s) => (s ? { swap: s } : {}))(creature && swapOf(txt)),
    race: (c.r || []).join("/"),
    hold: HOLD.test(ab), // 手読み（cpuLook.js の readWeight）：相手のターン・攻撃の時に手札から使うので、わざと持っておくカード
  };
}
// デッキ（[{ n, q }] か [[n, q]]）→ 40枚の名前の配列（メインデッキだけ。足りなければくり返す）
export function deckNames(rows, lookup) {
  const out = [];
  (rows || []).forEach((r) => {
    const n = Array.isArray(r) ? r[0] : r.n;
    const q = Array.isArray(r) ? r[1] : r.q;
    const c = lookup(n);
    if (!c || simCard(c).notMain) return;
    for (let i = 0; i < (q || 1); i++) out.push(c.n);
  });
  if (!out.length) return out;
  const base = out.slice();
  while (out.length < 40) out.push(base[out.length % base.length]);
  return out.slice(0, 40);
}

const shuffle = (a, rng) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---- 対戦 ----
// 先読み（src/cpuLook.js）が途中から続けられるように、対戦は G（盤面）と「ターンのどこから」に分けてある。
// newGame → runGame（最後まで）。G：{ P, rng, sc, opt, agents, first, T（何番目のターンか）, maxTurn, winner }
export function newGame(decks, agents, opt = {}) {
  const rng = opt.rng || Math.random;
  const cache = opt.cardCache || new Map();
  const sc = (n) => {
    if (!cache.has(n)) cache.set(n, simCard(opt.lookup(n)));
    return cache.get(n);
  };
  let uid = 0;
  const P = decks.map((names) => {
    const deck = shuffle(names.map((n) => ({ id: ++uid, c: sc(n) })), rng);
    return { deck, hand: deck.splice(0, 5), shield: deck.splice(0, 5), mana: [], board: [], grave: [], turn: 0 };
  });
  // ふつうは手札5枚・シールド5枚から（手札を先に配っても同じ）
  const first = rng() < 0.5 ? 0 : 1;
  return { P, rng, sc, opt, agents, first, T: 0, maxTurn: opt.maxTurn || 30, winner: null };
}
const draw = (G, p, n = 1) => {
  const P = G.P;
  for (let i = 0; i < n; i++) {
    if (!P[p].deck.length) return false;
    P[p].hand.push(P[p].deck.shift());
  }
  return true;
};
const destroy = (G, p, x) => {
  const b = G.P[p].board;
  const i = b.indexOf(x);
  if (i >= 0) b.splice(i, 1);
  G.P[p].grave.push(x);
};
// 効果（おおまかな種類から）：除去＝相手のいちばん価値の高いクリーチャーを1体、ドロー＝N枚、マナ加速＝山札の上を1枚マナへ、ハンデス＝相手の手札を1枚
const effect = (G, p, card) => {
  const P = G.P;
  const o = 1 - p;
  const tg = card.c.tags;
  if (tg.removal && P[o].board.length) destroy(G, o, G.agents[p].target(G, p, P[o].board));
  if (tg.draw) draw(G, p, Math.min(3, card.c.drawN || 1));
  if (tg.boost && P[p].deck.length) P[p].mana.push({ ...P[p].deck.shift(), tap: true });
  if (tg.handes && P[o].hand.length) P[o].grave.push(P[o].hand.splice(Math.floor(G.rng() * P[o].hand.length), 1)[0]);
};
export const enter = (G, p, card, sick = true) => {
  const P = G.P;
  if (card.c.creature) {
    if (card.c.evo && P[p].board.length) {
      // 進化：いちばん小さいクリーチャーの上に重ねる（召喚酔いしない）
      const base = P[p].board.slice().sort((a, b) => a.c.power - b.c.power)[0];
      P[p].board.splice(P[p].board.indexOf(base), 1);
      P[p].grave.push(base);
      sick = false;
    }
    P[p].board.push({ ...card, tap: false, sick: sick && !card.c.speed });
    G.entered = (G.entered || 0) + 1;
    effect(G, p, card);
  } else {
    effect(G, p, card);
    if (card.c.spell) P[p].grave.push(card);
    else P[p].board.push({ ...card, tap: false, sick: true, perm: true }); // クロスギア・タマシードなど：置くだけ
  }
};
const freeMana = (G, p) => G.P[p].mana.filter((m) => !m.tap);
export const pay = (G, p, card) => {
  const pool = freeMana(G, p);
  const need = [...(card.c.civ || [])];
  const used = new Set();
  need.forEach((v) => {
    const m = pool.find((x) => !used.has(x) && (x.c.civ || []).includes(v));
    if (m) used.add(m);
  });
  pool.forEach((m) => used.size < card.c.cost && !used.has(m) && used.add(m));
  used.forEach((m) => (m.tap = true));
};
export const blockers = (G, p) => G.P[p].board.filter((x) => x.c.creature && x.c.blocker && !x.tap);
// シールドをブレイク：手札に。S・トリガーはただで使う（ふつうのCPUと同じく使える時は使う）
const breakSh = (G, o, n) => {
  const P = G.P;
  for (let i = 0; i < n && P[o].shield.length; i++) {
    const s = P[o].shield.shift();
    if (s.c.trig && (s.c.creature || s.c.spell)) enter(G, o, s, true);
    else P[o].hand.push(s);
  }
};
const battle = (G, p, a, o, b) => {
  if (a.c.power > b.c.power) destroy(G, o, b);
  else if (a.c.power < b.c.power) destroy(G, p, a);
  else {
    destroy(G, o, b);
    destroy(G, p, a);
  }
};
// 攻撃できるクリーチャー（このターンにまだ攻撃していない・やめていない）
export const readyOf = (G, p) => G.P[p].board.filter((x) => x.c.creature && !x.tap && !x.sick && !x.c.noAtk && x.skip !== G.P[p].turn);
// 攻撃を1回処理する（d：{ t: "pl" } か { t: "cr", x }）。bk：先読みが決めたブロック（undefined なら相手に聞く）
export function resolveAttack(G, p, a, d, bk, more) {
  const o = 1 - p;
  a.tap = true;
  // 見えている手札（pub。cpuKnown.js）の革命チェンジ・侵略：入れ替わったほうが打点が増える時に使う
  if (G.opt && G.opt.pub && G.agents && !a.sw) {
    const S = G.P[p], h = S.hand.filter((x) => x.pub && x.c.swap && x.c.brk >= a.c.brk && x.c.cost > a.c.cost && swapOk(x.c.swap, a.c)).sort((x, y) => y.c.brk - x.c.brk)[0];
    if (h && S.board.includes(a)) {
      const x = { ...h, tap: true, sick: false, sw: 1 };
      S.hand.splice(S.hand.indexOf(h), 1);
      S.board.splice(S.board.indexOf(a), 1, x);
      if (h.c.swap.k === "rev") S.hand.push({ id: a.id, c: a.c, pub: 1 });
      else S.grave.push(a);
      effect(G, p, x);
      a = x;
    }
  }
  if (G.opt && G.opt.traps) {
    trapsOnAttack(G, o, a);
    if (G.winner != null || !G.P[p].board.includes(a)) return; // 逆転撃などで攻撃したクリーチャーがいなくなった
  }
  const tgt = d.t === "cr" ? d.x : null;
  const bl = blockers(G, o).filter((x) => x !== tgt);
  if (bk === undefined) bk = !a.c.unbl && bl.length ? G.agents[o].block(G, o, a, bl, d.t === "cr" ? "cr" : "player", d.t === "cr" ? 0 : more != null ? more : readyOf(G, p).filter((x) => x !== a).length) : null;
  finishAttack(G, p, a, d, bk);
}
// ブロックを決めたあとの攻撃の処理（先読みのブロックの候補もここから続ける）
export function finishAttack(G, p, a, d, bk) {
  const P = G.P;
  const o = 1 - p;
  if (bk) {
    bk.tap = true;
    battle(G, p, a, o, bk);
  } else if (d.t === "cr") {
    if (P[o].board.includes(d.x)) battle(G, p, a, o, d.x);
  } else if (!P[o].shield.length) G.winner = p;
  else breakSh(G, o, a.c.brk);
}
// 攻撃された側 o が、手札からただで使う（ふつうのCPUと同じく、使える時は使う。逆転撃は払えるマナがある時だけ）
function trapsOnAttack(G, o, a) {
  const P = G.P[o];
  const civOk = (civ) => (civ || []).every((v) => P.mana.some((m) => (m.c.civ || []).includes(v)));
  const gy = P.hand.find((h) => h.c.trap && h.c.trap.k === "gyak" && !P.owe && P.mana.length >= h.c.trap.n && civOk(h.c.trap.civ));
  if (gy) {
    P.hand.splice(P.hand.indexOf(gy), 1);
    P.owe = { n: gy.c.trap.n, civ: gy.c.trap.civ };
    // 攻撃しているクリーチャーを選ぶ（逆転撃の多くは攻撃を止める除去・バトル）
    if (gy.c.tags.removal || gy.c.tags.creature) destroy(G, 1 - o, a);
    P.grave.push(gy);
    G.free = (G.free || 0) + 1;
    if (!G.P[1 - o].board.includes(a)) return;
  }
  const nj = P.hand.find((h) => h.c.trap && h.c.trap.k === "ninja" && P.mana.length >= h.c.trap.n && civOk(h.c.trap.civ));
  if (nj) {
    P.hand.splice(P.hand.indexOf(nj), 1);
    enter(G, o, nj, true);
    const x = P.board.find((y) => y.id === nj.id);
    if (x) (x.nj = 1), (x.c = nj.c.blocker ? x.c : { ...x.c, blocker: true }); // シノビの多くは自分か味方をブロッカーにする（だいたい）
    G.free = (G.free || 0) + 1;
  }
  if (!P.shield.length) {
    const r0 = P.hand.find((h) => h.c.trap && h.c.trap.k === "rev0" && h.c.creature);
    if (r0) P.hand.splice(P.hand.indexOf(r0), 1), enter(G, o, r0, true), (G.free = (G.free || 0) + 1);
  }
}
// ターンの終わり：シノビを山札の下へ・相手のターンの終わりに出るカード
function trapsAtEnd(G, p) {
  const o = 1 - p;
  G.P.forEach((S) => {
    S.board.filter((x) => x.nj).forEach((x) => (S.board.splice(S.board.indexOf(x), 1), S.deck.push({ id: x.id, c: G.sc(x.c.n) || x.c })));
  });
  const P = G.P[o];
  const e = P.hand.find((h) => h.c.trap && h.c.trap.k === "end" && (h.c.trap.cond === "3" ? (G.entered || 0) >= 3 : h.c.trap.cond === "free" ? (G.free || 0) > 0 : true));
  if (e) P.hand.splice(P.hand.indexOf(e), 1), enter(G, o, e, false);
}
// 1ターン（from：0 はじめ・1 マナ・2 使う・3 攻撃。先読みは途中から続ける）
export function playTurn(G, from = 0) {
  const P = G.P;
  const p = (G.first + G.T) % 2;
  const o = 1 - p;
  const me = P[p];
  const A = G.agents[p];
  if (from <= 0) {
    me.turn++;
    me.board.forEach((x) => ((x.tap = false), (x.sick = false)));
    me.mana.forEach((m) => (m.tap = false));
    G.entered = 0;
    G.free = 0;
    // 逆転撃の支払い（払えなければ負け）
    if (me.owe) {
      const ow = me.owe;
      delete me.owe;
      if (me.mana.length < ow.n || !ow.civ.every((v) => me.mana.some((m) => (m.c.civ || []).includes(v)))) {
        G.winner = o;
        return;
      }
      pay(G, p, { c: { civ: ow.civ, cost: ow.n } });
    }
    if (!(G.T === 0)) {
      if (!draw(G, p)) {
        G.winner = o;
        return;
      }
    }
    A.begin(G, p);
  }
  // マナ
  if (from <= 1) {
    if (me.hand.length) {
      const c = A.charge(G, p);
      if (c) {
        me.hand.splice(me.hand.indexOf(c), 1);
        me.mana.push({ ...c, tap: (c.c.civ || []).length > 1 });
      }
    }
    A.charged = true;
  }
  // 使う
  if (from <= 2) {
    for (let k = 0; k < 10; k++) {
      const c = A.use(G, p);
      if (!c) break;
      pay(G, p, c);
      me.hand.splice(me.hand.indexOf(c), 1);
      enter(G, p, c, true);
      if (G.winner != null) return;
    }
  }
  // 攻撃
  for (let k = 0; k < 12 && G.winner == null; k++) {
    const ready = readyOf(G, p);
    if (!ready.length) break;
    let acted = false;
    for (const a of A.order(G, p, ready)) {
      if (!me.board.includes(a) || a.tap) continue;
      const d = A.attack(G, p, a);
      if (!d) {
        a.skip = me.turn;
        continue;
      }
      acted = true;
      resolveAttack(G, p, a, d, undefined, ready.filter((x) => !x.tap && x !== a).length);
      break; // 盤面が変わったので、攻撃できるクリーチャーを数え直す
    }
    if (!acted) break;
  }
  me.board.forEach((x) => delete x.skip);
  if (G.opt && G.opt.traps && G.winner == null) trapsAtEnd(G, p);
}
// 最後まで（from：今のターンをどこから続けるか）
export function runGame(G, from = 0) {
  for (; G.T < G.maxTurn * 2 && G.winner == null; G.T++) {
    playTurn(G, from);
    from = 0;
    if (G.winner != null) break;
  }
  return G;
}
// agents[i]：makeAgent の結果。opt：{ rng, maxTurn, lookup }。返り値：{ win: 0|1|-1(引き分け), turns, first }
export function playGame(decks, agents, opt = {}) {
  const G = newGame(decks, agents, opt);
  runGame(G);
  const winner = G.winner;
  agents.forEach((A, i) => A.end && A.end(G, i, winner == null ? 0.5 : winner === i ? 1 : 0));
  return { win: winner == null ? -1 : winner, turns: Math.max(G.P[0].turn, G.P[1].turn), first: G.first };
}

// 計画の覚え（デッキの理解ごと。roles も同じものを使う）
const PLANS = new WeakMap();
const NOCTX = {};
function planCache(dc, roles) {
  const k = dc || (roles && Object.keys(roles).length ? roles : NOCTX);
  let m = PLANS.get(k);
  if (!m) PLANS.set(k, (m = new Map()));
  return m;
}
// ---- CPU（本物と同じ cpu.js の判断）。model があれば AI の点を足す（rec に判断を記録） ----
export function makeAgent(model = null, opt = {}) {
  const A = { model, recs: [], deckCtx: opt.deckCtx || null, roles: opt.roles || {}, plan: null, planUsed: 0, used: [], prof: opt.prof || null }; // prof：まねるプレーの記録（cpu.js の記録の形。あなたの対戦から学ぶ・相手の動きの予測）
  const ctxOf = (G, p) => {
    const me = G.P[p];
    const op = G.P[1 - p];
    const ob = op.board.filter((x) => x.c.creature);
    const blkUp = ob.filter((x) => !x.tap && x.c.blocker);
    const readyC = me.board.filter((x) => x.c.creature && !x.tap && (!x.sick || x.c.speed) && !x.c.noAtk && !x.c.noPl);
    const brks = readyC.map((x) => Math.max(1, Math.min(5, x.c.brk))).sort((a, b) => b - a);
    const brkLeft = brks.slice(blkUp.length);
    const brkSum = brkLeft.slice(0, Math.max(0, brkLeft.length - 1)).reduce((a, b) => a + b, 0);
    const ctx = {
      deck: A.deckCtx,
      turn: me.turn,
      hand: me.hand.length,
      mana: me.mana.length,
      shield: me.shield.length,
      oshield: op.shield.length,
      deckN: me.deck.length,
      ohand: op.hand.length,
      board: me.board.filter((x) => x.c.creature).length,
      oboard: ob.length,
      oblk: blkUp.length,
      oblkP: blkUp.reduce((m, x) => Math.max(m, x.c.power), 0),
      omax: ob.reduce((m, x) => Math.max(m, x.c.power), 0),
      ready: readyC.length,
      obig: ob.some((x) => x.c.power >= 6000 || x.c.cost >= 6),
      lethal: brkLeft.length > 0 && brkSum >= op.shield.length,
      free: me.mana.filter((m) => !m.tap).length,
      charged: !!A.charged,
      olethal: oppLethalNext(ob.map((x) => Math.min(5, x.c.brk)), me.shield.length, me.board.filter((x) => x.c.creature && x.c.blocker && !x.tap).length),
      // 担当 cpurl：TopTier の考え方（cpuTopTier.js）：1ターンのブレイク数・先攻か・ターンを渡すと負けるか
      myBrk: me.board.filter((x) => x.c.creature && !x.c.noAtk && !x.c.noPl).reduce((a, x) => a + Math.max(1, Math.min(5, x.c.brk)), 0),
      oBrk: ob.filter((x) => !x.c.noAtk && !x.c.noPl).reduce((a, x) => a + Math.max(1, Math.min(5, x.c.brk)), 0),
      first: G.first === p,
    };
    ctx.oLeth = ctx.olethal;
    if (opt.princ) ctx.princ = opt.princ;
    if (opt.les) ctx.les = opt.les; // 教え（cpuThink.js）・方針（測る用。tools/cpu-rl/look-eval.mjs の LES・POL）
    if (opt.pol) ctx.pol = opt.pol;
    if (opt.useJudge) ctx.useJudge = 1; // 使えるからといって使わない（cpu.js の useMerit）
    if (A.model) {
      ctx.rl = A.model;
      ctx.rlRec = A.recs;
      if (opt.explore) ctx.rlExplore = opt.explore;
      if (opt.ids) ctx.rlIds = 1;
    }
    return ctx;
  };
  const infoOf = (G, p, x) => {
    const me = G.P[p];
    const c = x.c;
    const newCiv = c.civ.length > 0 && c.civ.some((v) => !me.mana.some((m) => (m.c.civ || []).includes(v)));
    const free = me.mana.filter((m) => !m.tap);
    const playable = c.cost > 0 && c.cost < 99 && free.length >= c.cost && c.civ.every((v) => free.some((m) => (m.c.civ || []).includes(v))) && !(c.evo && !me.board.some((y) => y.c.creature));
    const sameCiv = me.hand.filter((h) => h !== x && (h.c.civ || []).some((v) => c.civ.includes(v))).length;
    return { id: x.id, n: c.n, x, sameCiv, tags: c.tags, tt: c.tt, dr: 0, civ: c.civ, races: [], newCiv, multi: c.civ.length > 1, cost: c.cost < 99 ? c.cost : 0, dup: me.hand.filter((h) => h.c.n === c.n).length - 1, playable, power: c.power, brk: c.creature ? c.brk : 0, speed: c.speed };
  };
  A.begin = (G, p) => {
    A.charged = false;
    A.used = [];
    A.plan = null;
    A.planKey = "";
  };
  const planCtx = (G, p, ctx) => {
    const me = G.P[p];
    const key = me.turn + "|" + me.hand.map((h) => h.id).join(",") + "|" + A.charged;
    if (A.planKey !== key && !A.plan) {
      A.planKey = key;
      try {
        // 同じ手札・マナ・状況の計画は覚えておいて使い回す（先読みの試し打ちで同じ局面がよく出る。速さ。2026-12-23。結果は同じ）
        const pk = me.turn + "|" + A.charged + "|" + ctx.free + "|" + ctx.oboard + "|" + me.hand.map((h) => h.id + ":" + h.c.n).join(",") + "|" + me.mana.map((m) => (m.c.civ || []).join("")).join(",");
        const pc = planCache(A.deckCtx, A.roles);
        const hit = pc.get(pk);
        if (hit !== undefined) A.plan = hit;
        else {
          A.plan = makePlan(me.hand.map((h) => infoOf(G, p, h)), me.mana.map((m) => m.c.civ || []), A.charged, { turn: me.turn, role: (n) => A.roles[n] || "", combo: (A.deckCtx && A.deckCtx.combo) || {}, prev: null, free: ctx.free, want: (A.deckCtx && A.deckCtx.want) || null, dq: (A.deckCtx && A.deckCtx.dq) || null, ocr: ctx.oboard });
          if (pc.size > 20000) pc.clear();
          pc.set(pk, A.plan);
        }
      } catch {
        A.plan = null;
      }
      A.planUsed = A.used.length;
    }
    ctx.plan = A.plan ? { ...A.plan, w: 1, done: A.used.slice(A.planUsed) } : null;
  };
  A.charge = (G, p) => {
    const me = G.P[p];
    if (me.mana.length >= 7 && me.hand.length <= 2) return null;
    const ctx = ctxOf(G, p);
    planCtx(G, p, ctx);
    const rk = rankCharge(me.hand.map((h) => infoOf(G, p, h)), A.prof, me.turn, ctx);
    A.plan = null; // マナに置いたら計画を立て直す（本物と同じ）
    return rk.length ? rk[0].c.x : null;
  };
  A.use = (G, p) => {
    const me = G.P[p];
    const ctx = ctxOf(G, p);
    planCtx(G, p, ctx);
    const can = me.hand.map((h) => infoOf(G, p, h)).filter((x) => x.playable && x.cost > 0);
    const u = pickUse(can, A.prof, me.turn, A.used, ctx);
    if (!u) return null;
    A.used.push(u.n);
    return u.x;
  };
  A.attack = (G, p, a) => {
    const ctx = ctxOf(G, p);
    const o = G.P[1 - p];
    const myP = a.c.power;
    if (ctx.lethal && !a.c.noPl) return { t: "pl" };
    // クリーチャーを攻撃（タップしている相手のクリーチャーで、こちらが勝てて、倒す価値があるもの）
    const tgt = o.board.filter((x) => x.c.creature && x.tap && x.c.power < myP && worthHit(ctx, { p: x.c.power, blk: x.c.blocker, cost: x.c.cost })).sort((x, y) => (y.c.blocker ? 1 : 0) - (x.c.blocker ? 1 : 0) || y.c.power - x.c.power);
    if (tgt.length && a.c.noPl) return { t: "cr", x: tgt[0] };
    if (tgt.length) {
      // 本物と同じ：とどめでなければ max(0.5, クリーチャーを攻撃する割合) で倒しにいく（AI は確率に足す）
      const t0 = tgt[0];
      const r = rlAim(A.prof, ctx, { p: t0.c.power, blk: t0.c.blocker, cost: t0.c.cost }, { p: myP }, Math.max(0.5, creatureRate(A.prof, ctx)));
      const pa = r.f && opt.explore ? Math.max(0.04, Math.min(0.96, r.pr)) : r.pr;
      const act = G.rng() < pa;
      if (A.model && r.f && pa > 0 && pa < 1) A.recs.push({ k: "aim", f: r.f, p: pa, act, t: ctx.turn });
      if (act) return { t: "cr", x: t0 };
    }
    if (a.c.noPl) return null;
    if (suicideAtk(ctx, myP)) return null;
    const aa = { p: myP, blocker: a.c.blocker, brk: a.c.brk };
    const edge = attackEdge(A.prof, ctx, aa);
    const habit = aggression(A.prof, ctx);
    const r = rlAtk(A.prof, ctx, aa, edge, edge >= 0.7 ? 1 : Math.max(edge, habit));
    const pr = r.f && opt.explore ? Math.max(0.04, Math.min(0.96, r.pr)) : r.pr; // 練習ではときどき逆も試す
    const act = pr >= 1 || G.rng() < pr;
    if (A.model && r.f && pr > 0 && pr < 1) A.recs.push({ k: "atk", f: r.f, p: pr, act, t: ctx.turn });
    return act ? { t: "pl" } : null;
  };
  // 効果で相手のクリーチャーを選ぶ：本物と同じ「危なさ」（targetVal）に AI の点を足す
  A.target = (G, p, list) => {
    const ctx = ctxOf(G, p);
    const x = { oppTurn: false, near: ctx.lethal || ctx.ready > ctx.oshield };
    const items = list.map((b) => {
      const o = { p: b.c.power, cost: b.c.cost, b: b.c.brk, blk: b.c.blocker, tap: b.tap, u: 0 };
      return { c: b, s: targetVal(o, x), f: featTgt(o, ctx, x) };
    });
    return list[rlRank("tgt", items, ctx)];
  };
  // 攻撃するクリーチャーの順番：本物と同じくバトルゾーンの順。AI は先に攻撃する1体を選ぶ
  A.order = (G, p, ready) => {
    if (ready.length < 2 || !A.model) return ready;
    const ctx = ctxOf(G, p);
    const items = ready.map((a) => ({ c: a, s: 0, f: featOrd({ p: a.c.power, brk: a.c.brk, blocker: a.c.blocker, unbl: a.c.unbl }, ctx) }));
    const i = rlRank("ord", items, ctx);
    return [ready[i], ...ready.filter((_, j) => j !== i)];
  };
  A.block = (G, p, a, bl, target, more) => {
    const ctx = ctxOf(G, p);
    const live = bl.filter((x) => x.c.power > a.c.power).sort((x, y) => x.c.power - y.c.power);
    const tie = bl.filter((x) => x.c.power === a.c.power);
    const pick = live[0] || tie[0] || bl.slice().sort((x, y) => x.c.power - y.c.power)[0];
    const ba = { ap: a.c.power, bp: pick.c.power, target, breaks: a.c.brk, direct: target === "player" && ctx.shield === 0, more };
    const e = blockEdge(A.prof, ctx, ba);
    const r = rlBlk(null, ctx, ba, e, e >= 0.8 ? 1 : e > 0.2 ? e : 0);
    const pr = r.f && opt.explore ? Math.max(0.04, Math.min(0.96, r.pr)) : r.pr;
    const act = pr >= 1 || G.rng() < pr;
    if (A.model && r.f && pr > 0 && pr < 1) A.recs.push({ k: "blk", f: r.f, p: pr, act, t: ctx.turn });
    return act ? pick : null;
  };
  A.ctxOf = ctxOf; // 先読みの学び直し（tools/cpu-rl/distill.mjs）が、同じ盤面の数字・候補の形を使う
  A.infoOf = infoOf;
  return A;
}
