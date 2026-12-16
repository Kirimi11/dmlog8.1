// CPU対戦（実験）：いくつものカードを使うコンボ。コンボは「ゴール（とどめ・切り札を出す）」と、そこまでの「ルート」（手順の並び）で持つ。
// 手順はカード名（card:名前）か役わり（reduce＝コスト軽減・search＝サーチ/ドロー・mill＝墓地肥やし・reanim＝踏み倒し・boost＝マナ加速・
// untap＝アンタップ/追加ターン・evo＝進化元・big＝大型・fin＝フィニッシャー）。役わりの手順は、デッキの中の同じ役わりのカードならどれでもよい（代わりのカード）。
// ルートの出どころ：taught（教えた）・demo（お手本）・found（プレーの記録から見つけた）・hyp（効果文からの見込み。記録で確かめる）。
// 毎ターン、手札・マナ・バトルゾーン・墓地・山札の残りで全部のルートを比べ（足りないカードが少ない・早く届く・成功した回数が多い）、いちばんよいルートを選ぶ（pickRoute）。
// 「A は B より先」だけを決まりにして（before）、決まりのない手順は手札しだいでどちらからでも使う
import { STEP } from "./cpuDeck.js";

const short = (n) => `《${String(n || "").split("／")[0]}》`;
const isCard = (s) => String(s).startsWith("card:");
const cardOf = (s) => String(s).slice(5);
const SETUP = ["search", "boost", "mill", "reduce", "evo", "untap"];
const PAYOFF = ["fin", "big", "reanim"];

// カード1枚がなれる手順のうち、いちばん大事なもの（last：並びの最後＝ゴールの側）
export function stepOfCard(n, du, last = false) {
  const st = (du && du.steps && du.steps[n]) || [];
  if (last) {
    if (st.includes("fin")) return "fin";
    if (st.includes("reanim")) return "reanim";
    if (st.includes("big")) return "big";
    return "card:" + n;
  }
  const r = SETUP.find((x) => st.includes(x)) || (st.includes("reanim") ? "reanim" : "");
  return r || "card:" + n;
}
// その手順になれるデッキのカード（代わりのカード）
export function fillersOf(step, du) {
  if (isCard(step)) return [cardOf(step)];
  const st = (du && du.steps) || {};
  return Object.keys(st).filter((n) => (st[n] || []).includes(step));
}
export function stepLabel(step, du, n = 2) {
  if (isCard(step)) return short(cardOf(step));
  const ex = du ? fillersOf(step, du).slice(0, n) : [];
  return `${STEP[step] || step}${ex.length ? `（${ex.map(short).join("")}など）` : ""}`;
}
export const routeKey = (steps) => (steps || []).join(">");
// 順番の決まり（i は j より先）：ゴールはいつも最後・サーチは先・墓地肥やし→踏み倒し・進化元→進化・教えたカードの並びはそのまま
export function beforeOf(route) {
  const s = route.steps || [];
  const out = [];
  for (let i = 0; i < s.length; i++)
    for (let j = i + 1; j < s.length; j++) {
      if (j === s.length - 1) out.push([i, j]);
      else if (s[i] === "search") out.push([i, j]);
      else if (s[i] === "mill" && s[j] === "reanim") out.push([i, j]);
      else if (s[i] === "evo") out.push([i, j]);
      else if (route.src === "taught" && route.strict) out.push([i, j]);
    }
  return out;
}

// ---- 記録から見つける ----
// seqs：プロフィールの seq（{ "A→B→C": { c, t, win, fin } }。1ターンの中で続けて使ったカードの並び）。
// 同じゴールの並びは1つのコンボにまとめ、手順を役わりにして（代わりのカードも入る）、ルートごとに回数を足す
export function mineCombos(seqs, du, minC = 2) {
  const names = new Set((du && du.names) || []);
  const book = new Map();
  Object.entries(seqs || {}).forEach(([k, v]) => {
    const ns = k.split("→");
    const c = typeof v === "number" ? v : (v && v.c) || 0;
    if (ns.length < 2 || c < minC || (names.size && !ns.every((n) => names.has(n)))) return;
    // 同じカードを続けて使っただけ（《A》→《A》）はコンボにしない（ゴールを待って、手札に3枚あるのに1枚も使わなかった）
    if (new Set(ns).size < 2) return;
    const steps = ns.map((n, i) => stepOfCard(n, du, i === ns.length - 1));
    // 同じ役わりが続く（ドロー→ドロー）だけのものはコンボにしない
    if (new Set(steps).size < 2) return;
    const goal = steps[steps.length - 1];
    const cb = book.get(goal) || { id: "found:" + goal, goal, routes: [], src: "found" };
    const rk = routeKey(steps);
    const r = cb.routes.find((x) => x.key === rk) || (cb.routes.push({ key: rk, steps, src: "found", c: 0, win: 0, t: 0, ex: {} }), cb.routes[cb.routes.length - 1]);
    r.c += c;
    r.win += (v && (v.win || 0) + (v.fin || 0)) || 0;
    r.t += ((v && v.t) || 0);
    ns.forEach((n, i) => ((r.ex[steps[i]] = r.ex[steps[i]] || []).includes(n) || r.ex[steps[i]].push(n)));
    book.set(goal, cb);
  });
  return [...book.values()].map((cb) => ({ ...cb, routes: cb.routes.map((r) => ({ ...r, t: r.c ? Math.round(r.t / r.c) : 0 })) }));
}
// 効果文からの見込み（記録で確かめる）
export function hypoCombos(du) {
  if (!du || !du.steps) return [];
  const has = (r) => Object.values(du.steps).some((x) => (x || []).includes(r));
  const out = [];
  const add = (goal, steps) => out.push({ id: "hyp:" + routeKey(steps), goal, src: "hyp", routes: [{ key: routeKey(steps), steps, src: "hyp", c: 0, win: 0, t: 0 }] });
  const goal = has("fin") ? "fin" : has("big") ? "big" : "";
  if (goal && has("reduce")) add(goal, ["reduce", goal]);
  if (goal && has("search")) add(goal, ["search", goal]);
  if (goal && has("boost")) add(goal, ["boost", goal]);
  // 墓地肥やし→踏み倒しは、墓地から出す・唱えるカードがあるときだけ（手札からただで使うカードは墓地と関係ない）。そのカードをゴールにする
  if (has("mill"))
    Object.entries(du.steps)
      .filter(([n, x]) => (x || []).includes("reanim") && /墓地から/.test(((du.meta || {})[n] || {}).e || ""))
      .slice(0, 2)
      .forEach(([n]) => add("reanim", ["mill", "card:" + n]));
  // 効果文にデッキの別のカードの名前が書いてある（「《B》を探す」など）
  Object.entries(du.meta || {}).forEach(([a, m]) => {
    (du.names || []).forEach((b) => {
      if (b === a) return;
      const bn = String(b).split("／")[0];
      if (bn.length >= 3 && (m.e || "").includes(`《${bn}`)) add("card:" + b, ["card:" + a, "card:" + b]);
    });
  });
  return out;
}
// 全部のコンボ（教えた・お手本・見つけた・見込み）。同じゴールはまとめ、同じルートは回数を足す。消したルート（du.hide）は出さない
export function comboBook(du, seqs) {
  const goals = new Map();
  const put = (cb) =>
    cb.routes.forEach((r) => {
      if ((du && du.hide || []).includes(r.key || routeKey(r.steps))) return;
      const g = goals.get(cb.goal) || { id: cb.goal, goal: cb.goal, routes: [] };
      const key = r.key || routeKey(r.steps);
      const old = g.routes.find((x) => x.key === key);
      const rank = { taught: 4, demo: 3, found: 2, hyp: 1 };
      if (old) {
        old.c += r.c || 0;
        old.win += r.win || 0;
        if ((rank[r.src] || 0) > (rank[old.src] || 0)) (old.src = r.src), (old.cid = cb.src === "taught" ? cb.id : old.cid);
        if (old.src === "hyp" && old.c >= 2) old.src = "found"; // 見込みが記録で確かめられた
        Object.entries(r.ex || {}).forEach(([s, ns]) => (old.ex[s] = [...new Set([...(old.ex[s] || []), ...ns])]));
      } else g.routes.push({ ...r, key, c: r.c || 0, win: r.win || 0, ex: { ...(r.ex || {}) }, cid: cb.src === "taught" ? cb.id : "" });
      goals.set(cb.goal, g);
    });
  ((du && du.combos) || []).forEach(put);
  mineCombos(seqs, du).forEach(put);
  hypoCombos(du).forEach(put);
  return [...goals.values()].map((g) => ({ ...g, routes: g.routes.sort((a, b) => score0(b) - score0(a)) }));
}
const SRC_W = { taught: 3, demo: 2, found: 1, hyp: 0 };
const score0 = (r) => 1 + (r.c || 0) * 0.5 + (r.win || 0) * 1.5 + (SRC_W[r.src] || 0);

// ---- 手札で選ぶ ----
// st：{ hand: [{ n, cost, civ }], board: [名前], grave: [名前], used: [このターンに使った名前], mana, free, turn, deckLeft: { 名前: 山札に残っている枚数 } }
// → ルートごとの見込み { fill: [{ s, n, done }], miss: [手順], cost, turns, score }
export function evalRoute(route, st, du) {
  const hand = (st.hand || []).slice();
  const taken = new Set();
  const board = new Set(st.board || []);
  const used = new Set(st.used || []);
  let red = 0;
  const fill = (route.steps || []).map((s, i) => {
    const fs = fillersOf(s, du);
    const last = i === route.steps.length - 1;
    // もう済んでいる：このターンに使った・（軽減・進化元・アンタップは）バトルゾーンにいる・（墓地肥やしは）墓地にある
    const doneBy = fs.find((n) => used.has(n)) || (!last && ["reduce", "evo", "untap", "boost"].includes(s) || isCard(s) && !last ? fs.find((n) => board.has(n)) : null) || (s === "mill" && (st.grave || []).length >= 3 ? "墓地" : null);
    if (doneBy) {
      if (s === "reduce") red += 2;
      return { s, n: doneBy, done: true };
    }
    const h = hand.filter((c) => fs.includes(c.n) && !taken.has(c)).sort((a, b) => (a.cost || 0) - (b.cost || 0))[0];
    if (h) {
      taken.add(h);
      if (s === "reduce") red += 2;
      return { s, n: h.n, cost: h.cost || 0, done: false };
    }
    return { s, n: null, done: false, inDeck: fs.reduce((a, n) => a + ((st.deckLeft || {})[n] || 0), 0) };
  });
  // もういらない準備の手順：あとの手順のカードが全部手札・場にあるなら、サーチ・ドローは済んだことにする。
  // マナ加速・コスト軽減は、それがなくてもあとのカードをいま使えるなら済んだことにする（そのカードはパーツにしない＝マナに置ける・ゴールを待たせない）
  fill.forEach((x, i) => {
    if (x.done || !["search", "boost", "reduce"].includes(x.s) || i === fill.length - 1) return;
    const after = fill.slice(i + 1);
    if (after.some((y) => !y.done && !y.n)) return;
    const rest = after.reduce((a, y) => a + (!y.done && y.n ? y.cost || 0 : 0), 0);
    // （両方使えるなら、手順どおり先に使う）
    const both = x.n ? (x.cost || 0) + Math.max(0, rest - (x.s === "reduce" ? 2 : 0)) <= (st.free || 0) : false;
    if (x.s === "search" || (st.free != null && rest <= st.free && !both)) {
      if (x.s === "reduce" && x.n) red -= 2;
      fill[i] = { s: x.s, n: null, done: true, skip: true };
    }
  });
  const miss = fill.filter((x) => !x.done && !x.n);
  // 軽減があれば、そのあとのカードのコストを少なく見る（1より少なくしない）
  let cost = 0;
  fill.forEach((x, i) => !x.done && x.n && (cost += i > 0 && red ? Math.max(1, (x.cost || 0) - red) : x.cost || 0));
  // 何ターンで届くか：毎ターン1枚マナが増えるとして、このターンは free、次からは mana+1, mana+2…
  let turns = 0;
  let sum = st.free != null ? st.free : st.mana || 0;
  while (sum < cost && turns < 5) {
    turns++;
    sum += (st.mana || 0) + turns;
  }
  // 1枚のカードはそのターンのマナでしか払えない（マナはためておけない）：いちばん重いカードを払えるターンまで
  // （コスト軽減の手順は、まだ手札になくても見つけたら効くとして、そのあとのカードを軽く見る）
  const redAll = fill.filter((x) => x.s === "reduce" && !x.skip).length * 2;
  const big1 = Math.max(0, ...fill.map((x, i) => (!x.done && x.n ? (fill.slice(0, i).some((y) => y.s === "reduce" && !y.skip) && redAll ? Math.max(1, (x.cost || 0) - redAll) : x.cost || 0) : 0)));
  while (turns < 5 && big1 > (turns === 0 ? (st.free != null ? st.free : st.mana || 0) : (st.mana || 0) + turns)) turns++;
  // 足りないカードは引くまで：山札に多いほど早い
  // サーチの手順が手札にある（済んでいる）なら、足りないカードはサーチで探せる（1ターンずつ）
  const dig = fill.some((x) => x.s === "search" && (x.n || x.done));
  const drawT = miss.reduce((a, x) => a + (dig && x.inDeck >= 1 ? 1 : x.inDeck >= 4 ? 1 : x.inDeck >= 2 ? 2 : x.inDeck >= 1 ? 3 : 6), 0);
  const total = Math.max(turns, drawT);
  const have = fill.filter((x) => x.done || x.n).length / Math.max(1, fill.length);
  const score = (score0(route) / (1 + miss.length * 1.5 + total * 0.7)) * (have + 0.3);
  return { route, fill, miss: miss.map((x) => x.s), cost, turns: total, score: Math.round(score * 100) / 100, have };
}
// いちばんよいルート（どのコンボでも）。手札で決まらなければ null
export function pickRoute(book, st, du) {
  let best = null;
  (book || []).forEach((g) =>
    g.routes.forEach((r, i) => {
      const e = evalRoute(r, st, du);
      if (e.have < 0.34 && !e.fill.some((x) => x.done)) return; // 手札に1つもないルートは選ばない
      e.goal = g;
      e.idx = i;
      if (!best || e.score > best.score) best = e;
    })
  );
  if (!best) return null;
  // 次に使う手順：まだのもので、先にしないといけない手順が全部済んでいるもの（決まりがなければ手札にあって安いほう）
  const bf = beforeOf(best.route);
  const ready = best.fill.map((x, i) => i).filter((i) => !best.fill[i].done && best.fill[i].n && bf.filter(([a, b]) => b === i).every(([a]) => best.fill[a].done));
  best.next = ready.map((i) => best.fill[i].n);
  best.nowOk = !best.miss.length && best.turns === 0;
  best.pieces = best.fill.filter((x) => x.n && !x.done).map((x) => x.n);
  best.payoff = best.fill[best.fill.length - 1].n || null;
  // いつものルート（いちばん点の高いルート）と違うとき：理由
  const top = best.goal.routes[0];
  if (best.idx > 0 && top) {
    const e0 = evalRoute(top, st, du);
    const lack = e0.fill.filter((x) => !x.done && !x.n).map((x) => stepLabel(x.s, null));
    best.why = `${lack.length ? `手札に${lack.join("・")}がないので、` : ""}ルート${best.idx + 1}（${stepLabel(best.route.steps[0], null)}から）`;
  } else best.why = "";
  return best;
}
// ログの1行：「CPUのコンボ：《A》→《B》（あと《C》がほしい）」
export function comboText(f, du) {
  if (!f) return "";
  // いらなくなった準備の手順（サーチ・軽減など skip）は出さない。準備の手順が1つも残っていなければ、コンボとしては出さない
  const fl = f.fill.filter((x) => !x.skip);
  if (fl.length <= 1) return "";
  const seq = fl.map((x) => (x.n && x.n !== "墓地" ? short(x.n) : stepLabel(x.s, null))).join("→");
  const miss = f.fill.filter((x) => !x.done && !x.n);
  return `CPUのコンボ：${seq}${miss.length ? `（あと${miss.map((x) => stepLabel(x.s, du, 1)).join("・")}がほしい）` : f.turns ? `（${f.turns}ターン後にそろう）` : "（今そろっている）"}${f.why ? `。${f.why}` : ""}`;
}
// コンボの1行（一覧）：「ゴール：《B》でとどめ ・ルート1：軽減（《A》など）→《B》」
export function goalLabel(g, du) {
  return `ゴール：${isCard(g.goal) ? `${short(cardOf(g.goal))}を出す` : g.goal === "fin" ? `フィニッシャー（${fillersOf("fin", du).slice(0, 2).map(short).join("")}など）でとどめ` : g.goal === "reanim" ? "踏み倒しで大型を出す" : `大型（${fillersOf("big", du).slice(0, 2).map(short).join("")}など）を出す`}`;
}
export function routeLabel(r, du) {
  return r.steps.map((s, i) => (isCard(s) ? short(cardOf(s)) : `${STEP[s] || s}${(r.ex && r.ex[s] && r.ex[s].length ? r.ex[s] : fillersOf(s, du)).slice(0, i === r.steps.length - 1 ? 1 : 2).length ? `（${(r.ex && r.ex[s] && r.ex[s].length ? r.ex[s] : fillersOf(s, du)).slice(0, 2).map(short).join("")}など）` : ""}`)).join("→");
}
export const SRC_LABEL = { taught: "教えた", demo: "お手本", found: "記録から見つけた", hyp: "効果文からの見込み" };

// ---- 判断に使う（cpu.js の rankCharge・pickUse に ctx.combo で渡す） ----
// f：pickRoute の結果。charge(c)：マナに置く点の足し引き、use(c, lethalish)：使う点（null は使わない）
export function comboChargeFx(f, c) {
  if (!f) return 0;
  if (f.pieces.includes(c.n)) return c.dup > 0 ? -1 : f.turns >= 4 ? -1 : -5; // コンボのパーツはマナに置かない（2枚目はいい。そろうのがずっと先なら弱く）
  return 0;
}
export function comboUseFx(f, c, ctx = {}) {
  if (!f) return 0;
  const isPiece = f.pieces.includes(c.n);
  const isPay = f.payoff === c.n;
  const missing = f.miss.length > 0;
  if (f.nowOk) {
    if (f.next.includes(c.n)) return 12; // 決まりどおりの順番で
    if (isPiece) return -8; // 先にほかの手順をする
    // ゴールまでのマナを残す
    if (ctx.free != null && ctx.free - (c.cost || 0) < f.cost) return -6;
    return 0;
  }
  // まだそろわない：ゴールのカードは出さず、準備（決まりの済んだ手順）とカードを探すことを先に
  if (isPay && !ctx.lethal) return null;
  if (isPiece && f.next.includes(c.n)) return 3;
  if (missing && (c.tags || {}).draw) return 3;
  return 0;
}
