// CPU対戦（実験）：いろいろなデッキの対戦から学ぶ「ゲームの考え方」と、デッキのタイプごとの勝ち方。
// 対戦が終わるたび（vsFinish。自分の画面とCPUの画面の両方）に、その人のログから1試合のまとめ（勝ったか・何ターン目・勝ち方・
// 序盤のマナ・クリーチャーを出したターン・ドロー・はじめて攻撃したターン・ブロック・除去・相手のデッキのタイプ）を dmlog_cpu_games に残す。
// 考え方（PRINC）は、デュエマのふつうの考え方を初めの強さにして、「そうした試合」と「しなかった試合」の勝率の差で強さを直す（相手のタイプ別にも）。
// 人が「そう思う」「弱める」「消す」で直した分は dmlog_cpu_princ に残し、データより先に効く。判断には princFx で効かせる（cpu.js）
import { lsSet } from "./lsSafe.js"; // 担当 a21
import { ttFx } from "./cpuTopTier.js"; // 担当 cpurl：TopTier の動画から学んだ考え方

export const GAMES_KEY = "dmlog_cpu_games";
export const PRINC_KEY = "dmlog_cpu_princ";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const has = (o, s) => !!o && String(o).includes(s);

// 考え方：k・説明・初めの強さ・vs（相手のタイプ。そのタイプの試合だけで確かめる）・f（1試合のまとめで「そうしたか」。null は数えない）
export const PRINC = [
  { k: "earlyMana", label: "序盤（3ターン目まで）は毎ターンマナを置いて伸ばす", w0: 0.7, f: (g) => g.ch3 >= 3 },
  { k: "boardEarly", label: "序盤から軽いクリーチャーを出して場を作る", w0: 0.5, f: (g) => g.cr3 },
  { k: "handAdv", label: "手札を切らさない（少ないときはドローを先に）", w0: 0.6, f: (g) => g.draws >= 2 },
  { k: "followUp", label: "シールドは、続けて攻撃できるときに割る", w0: 0.5, f: (g) => (g.firstAtk ? !g.atkGap : null) },
  { k: "noBreakCtrl", label: "コントロール相手には、むやみにシールドを割らない", w0: 0.45, vs: "コントロール", f: (g) => (g.firstAtk ? g.firstAtk >= 5 : null) },
  { k: "pressureCtrl", label: "コントロール相手には、早めにクリーチャーを並べて圧をかける", w0: 0.55, vs: "コントロール", f: (g) => g.cr3 },
  { k: "defVsAggro", label: "速攻相手には、守り（ブロッカー・除去・S・トリガー）を優先して受けきる", w0: 0.6, vs: "速攻", f: (g) => g.blocks + g.removal >= 2 },
  { k: "raceCombo", label: "コンボ相手には、早く攻めて間に合わせない", w0: 0.6, vs: "コンボ", f: (g) => (g.firstAtk ? g.firstAtk <= 4 : false) },
  { k: "keepDef", label: "相手の打点が足りそうなら、ブロッカーを残して守る", w0: 0.7, f: (g) => g.blocks >= 1 },
  { k: "removeKey", label: "相手の大きい・大事なクリーチャーから除去する", w0: 0.7, f: (g) => g.removal >= 1 },
  { k: "finTempo", label: "切り札は予定のターンに出す（そろったらすぐ）", w0: 0.6, f: (g) => (g.fin ? g.fin <= 7 : null) },
  { k: "trigRisk", label: "とどめは S・トリガーの分も考えて、打点を1つ多めにそろえる", w0: 0.5, f: (g) => (g.won && g.route === "beat" ? g.overkill : null) },
  // 担当 cpurl：TopTier の動画から（cpuTopTier.js・docs/features/cpu-toptier.md）。f が null の考え方は試合のデータでは直さない
  { k: "drawFirst", label: "ドロー・山札を見る効果を先に使ってから、ほかに使うカードを決める（先ドロー）", w0: 0.6, f: () => null },
  { k: "tempoRace", label: "自分が先に勝てるなら除去より攻撃、遅れているなら除去・守りを先に", w0: 0.6, f: () => null },
  { k: "passLose", label: "ターンを渡すと負けるなら、守りに残さず攻める", w0: 0.6, f: () => null },
  { k: "shieldCost", label: "後攻では、自分のシールドを減らして出すカードは出さない", w0: 0.5, f: () => null },
];
const BY = Object.fromEntries(PRINC.map((x) => [x.k, x]));
// 人が文で教える言い方 → 考え方（強める）
export const TEACH = [
  ["earlyMana", /序盤[^。]{0,8}マナ|マナを(?:伸ば|ため|増や)/],
  ["boardEarly", /(?:序盤|早め|早く)[^。]{0,10}(?:クリーチャー|場)[^。]{0,6}(?:出|並|作)/],
  ["handAdv", /手札[^。]{0,6}(?:切らさ|大事|増や)|ドロー[^。]{0,6}(?:大事|優先|先)/],
  ["followUp", /(?:続けて|次も)[^。]{0,10}攻撃|むやみに[^。]{0,6}(?:割|攻撃)しな|中途半端に[^。]{0,6}割/],
  ["noBreakCtrl", /コントロール[^。]{0,12}(?:割らな|むやみ|シールドを割|攻撃しすぎ)/],
  ["pressureCtrl", /コントロール[^。]{0,12}(?:早め|圧|並べ|攻め)/],
  ["defVsAggro", /速攻[^。]{0,12}(?:守|受け|ブロッカー|除去)/],
  ["raceCombo", /コンボ[^。]{0,12}(?:早く|間に合|攻め|殴)/],
  ["keepDef", /(?:打点|とどめ)[^。]{0,12}(?:ブロッカー|守)|ブロッカー(?:を|は)?残/],
  ["removeKey", /(?:大き|大事|切り札|強い)[^。]{0,10}(?:クリーチャー)?[^。]{0,4}(?:から|を先に|優先)[^。]{0,6}(?:除去|倒)|除去[^。]{0,8}(?:大き|大事|強い)/],
  ["finTempo", /切り札[^。]{0,10}(?:すぐ|早く|予定|そろったら)/],
  ["trigRisk", /トリガー[^。]{0,10}(?:考え|ケア|多め|1つ多|ひとつ多)|打点[^。]{0,6}(?:多め|1つ多|ひとつ多)/],
  ["drawFirst", /先ドロー|(?:ドロー|引)[^。]{0,8}(?:を見て|してから)[^。]{0,10}(?:決め|使|出)/],
  ["tempoRace", /テンポ|先に勝て[^。]{0,10}(?:攻撃|殴)|除去より[^。]{0,4}(?:攻撃|殴)/],
  ["passLose", /ターンを渡すと負け|返しで負け[^。]{0,10}(?:攻め|殴)/],
  ["shieldCost", /後攻[^。]{0,12}シールド[^。]{0,10}(?:減ら|出さな)|シールドを減らす[^。]{0,10}(?:出さな|使わな)/],
];
const NEG = /しない(?:ほうが|方が)?いい|しなくていい|いらない|やめ|ダメ|だめ|逆/;

// ---- 1試合のまとめ ----
// entries：その人のログ [{ l, t }]（t はターン）。o：{ won, reason, me（自分のデッキのタイプ）, opp（相手のデッキのタイプ）, fin（切り札の名前の配列）, tags(n)：カードの種類 }
export function summarizeGame(entries, o = {}) {
  const g = { at: Date.now(), me: o.me || "", opp: o.opp || "", won: !!o.won, turn: 0, route: "", ch3: 0, cr3: false, draws: 0, firstAtk: 0, atkGap: false, blocks: 0, removal: 0, fin: 0, overkill: null };
  const fin = new Set(o.fin || []);
  const tags = o.tags || (() => ({}));
  const usedBy = {};
  const atkT = new Set();
  (entries || []).forEach((e) => {
    const l = String(e.l || "");
    const t = +e.t || 0;
    g.turn = Math.max(g.turn, t);
    let m;
    if ((m = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) t <= 3 && g.ch3++;
    else if ((m = l.match(/^(?:S・トリガー：)?《([^》]+)》を(?:(?:[^《》]|《[^》]*》)*?で)?(?:使う|唱える|コストを支払わずに召喚)/))) {
      const tg = tags(m[1]) || {};
      (usedBy[t] = usedBy[t] || []).push(m[1]);
      if (tg.creature && t <= 3) g.cr3 = true;
      if (tg.draw) g.draws++;
      if (tg.removal) g.removal++;
      if (fin.has(m[1]) && !g.fin) g.fin = t;
    } else if (/》で相手プレイヤー(?:を攻撃|にとどめ)/.test(l)) {
      atkT.add(t);
      if (!g.firstAtk) g.firstAtk = t;
    } else if (/》でブロック/.test(l)) g.blocks++;
  });
  // はじめて攻撃したあと、攻撃しなかったターンがあったか
  if (g.firstAtk) for (let t = g.firstAtk; t <= g.turn; t++) if (!atkT.has(t) && t < g.turn) g.atkGap = true;
  const last = usedBy[g.turn] || [];
  if (o.reason === "deckout") g.route = "deckout";
  else if (o.special) g.route = "special";
  else if (g.fin && g.turn - g.fin <= 2) g.route = "fin";
  else if (last.length >= 3) g.route = "combo";
  else g.route = "beat";
  if (o.overkill != null) g.overkill = !!o.overkill;
  return g;
}
export function loadGames() {
  try {
    const a = JSON.parse(localStorage.getItem(GAMES_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function recordGameSummary(g) {
  if (!g || !g.turn) return;
  try {
    lsSet(GAMES_KEY, JSON.stringify([...loadGames(), g].slice(-300)), "CPUの試合のまとめ"); // 担当 a21
  } catch {
    // ignore
  }
}
export function loadPrincEdits() {
  try {
    const o = JSON.parse(localStorage.getItem(PRINC_KEY) || "{}");
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}
function savePrincEdits(o) {
  try {
    lsSet(PRINC_KEY, JSON.stringify(o), "CPUの考え方"); // 担当 a21
    window.dispatchEvent(new Event("dmlog-cpu-chat"));
  } catch {
    // ignore
  }
}
// 人が直す：how は "ok"（そう思う：強める）・"weak"（弱める）・"off"（消す）・"on"（戻す）
export function editPrinciple(k, how) {
  const o = loadPrincEdits();
  const x = o[k] || { d: 0 };
  if (how === "ok") (x.d = clamp((x.d || 0) + 0.15, -1, 1)), (x.ok = (x.ok || 0) + 1), (x.off = false);
  if (how === "weak") x.d = clamp((x.d || 0) - 0.2, -1, 1);
  if (how === "off") x.off = true;
  if (how === "on") x.off = false;
  o[k] = { ...x, at: Date.now() };
  savePrincEdits(o);
}
// 文で教える（「序盤はマナを伸ばすのが大事」「コントロール相手にはむやみにシールドを割らない」）→ 強めた考え方の説明の配列
export function teachPrinciple(text) {
  const t = String(text || "");
  const got = [];
  t.split(/[。！!\n]/).forEach((s) => {
    TEACH.forEach(([k, re]) => {
      if (!re.test(s) || got.some((x) => x.k === k)) return;
      editPrinciple(k, NEG.test(s) ? "weak" : "ok");
      got.push({ k, label: BY[k].label, neg: NEG.test(s) });
    });
  });
  return got;
}

// ---- 学ぶ ----
const rate = (a) => (a.length ? a.filter((g) => g.won).length / a.length : 0);
// games から考え方の強さ（w：0〜1）と、相手のタイプ別の強さ（byType）を出す
export function learnPrinciples(games = loadGames(), edits = loadPrincEdits()) {
  const gs = (games || []).filter((g) => g && g.turn);
  const one = (p, list) => {
    const xs = list.filter((g) => (!p.vs || has(g.opp, p.vs)) && p.f(g) != null);
    const y = xs.filter((g) => p.f(g));
    const n = xs.filter((g) => !p.f(g));
    const conf = Math.min(1, xs.length / 20);
    const d = y.length >= 2 && n.length >= 2 ? rate(y) - rate(n) : 0;
    return { n: xs.length, w: clamp(p.w0 + d * conf, 0.05, 1), wr1: y.length ? rate(y) : null, wr0: n.length ? rate(n) : null };
  };
  const types = [...new Set(gs.map((g) => g.opp).filter(Boolean))];
  return PRINC.map((p) => {
    const r = one(p, gs);
    const ed = edits[p.k] || {};
    const byType = {};
    types.forEach((ty) => {
      const sub = gs.filter((g) => g.opp === ty);
      if (sub.length >= 4) byType[ty] = clamp(one(p, sub).w + (ed.d || 0), 0, 1);
    });
    const w = ed.off ? 0 : clamp(r.w + (ed.d || 0), 0, 1);
    const pct = (x) => (x == null ? "-" : Math.round(x * 100) + "%");
    const ev = r.n ? `${r.n}試合から（そうした試合の勝率${pct(r.wr1)}・しなかった試合${pct(r.wr0)}）` : "はじめの考え方（まだ試合が少ない）";
    return { k: p.k, label: p.label, w, w0: p.w0, n: r.n, ev, off: !!ed.off, ok: ed.ok || 0, edited: !!(ed.d || ed.off), byType, vs: p.vs || "" };
  });
}
export const strengthLabel = (w) => (w >= 0.65 ? "高" : w >= 0.4 ? "中" : w > 0 ? "低" : "なし");

// デッキのタイプごとの勝ち方
const ROUTE = { beat: "攻め切り", fin: "切り札", combo: "コンボ", deckout: "山札切れ", special: "特殊勝利" };
export function winPatterns(games = loadGames()) {
  const by = {};
  (games || []).forEach((g) => {
    if (!g || !g.turn) return;
    const k = g.me || "不明";
    const o = by[k] || (by[k] = { type: k, n: 0, won: 0, turns: 0, routes: {} });
    o.n++;
    if (g.won) {
      o.won++;
      o.turns += g.turn;
      o.routes[g.route] = (o.routes[g.route] || 0) + 1;
    }
  });
  return Object.values(by)
    .sort((a, b) => b.n - a.n)
    .map((o) => ({ ...o, rate: o.n ? o.won / o.n : 0, avgTurn: o.won ? Math.round((o.turns / o.won) * 10) / 10 : null, text: `${o.type}：${o.n}試合・勝率${Math.round((o.won / Math.max(1, o.n)) * 100)}%${o.won ? `・勝つのは平均${Math.round((o.turns / o.won) * 10) / 10}ターン目・勝ち方：${Object.entries(o.routes).sort((a, b) => b[1] - a[1]).map(([r, c]) => `${ROUTE[r] || r}${c}`).join("／")}` : ""}` }));
}

// 判断に渡す形（ctx.princ）：{ w: { k: 強さ }, otype }。相手のタイプがわかっていれば、そのタイプの強さを使う
export function princCtx(otype = "", list = learnPrinciples()) {
  const w = {};
  list.forEach((p) => {
    const ty = Object.keys(p.byType || {}).find((t) => otype && has(otype, t));
    w[p.k] = ty != null ? p.byType[ty] : p.w;
  });
  return { w, otype: otype || "" };
}

// 判断への効き方（kind："use" 使うカードの点・"atk" 攻撃する気・"edge" 攻撃したほうがよいか・"blk" ブロック・"aim" クリーチャーを狙う・"extra" とどめの打点を多めに）
export function princFx(pr, kind, c, ctx = {}) {
  if (!pr || !pr.w) return 0;
  // デッキ一覧で教えた考え方（このデッキだけ。cpuDeckTeach.js → deckCtx の princ：{ k: { d, off } }）
  const dp = (ctx.deck && ctx.deck.princ) || {};
  const W = (k) => (dp[k] && dp[k].off ? 0 : clamp((pr.w[k] || 0) + ((dp[k] && dp[k].d) || 0), 0, 1));
  const ot = pr.otype || ctx.otype || "";
  const turn = ctx.turn || 0;
  const tg = (c && c.tags) || {};
  let s = 0;
  if (kind === "use") {
    if (turn && turn <= 3 && tg.boost) s += 1.5 * W("earlyMana");
    if (turn && turn <= 3 && tg.creature && (c.cost || 0) <= 3) s += 1.5 * W("boardEarly") + (has(ot, "コントロール") ? 1 * W("pressureCtrl") : 0);
    if (tg.draw && ctx.hand != null && ctx.hand <= 3) s += 2 * W("handAdv");
    if (tg.removal && ctx.obig) s += 2.5 * W("removeKey");
    if (has(ot, "速攻") && (tg.blocker || tg.removal || tg.trigger)) s += 2 * W("defVsAggro");
    const dk = ctx.deck;
    if (dk && c && dk.roles && dk.roles[c.n] === "fin" && dk.finTurn && turn >= dk.finTurn) s += 2 * W("finTempo");
  } else if (kind === "atk") {
    if (has(ot, "速攻")) s -= 0.1 * W("defVsAggro");
    if (has(ot, "コンボ")) s += 0.15 * W("raceCombo");
    if (has(ot, "コントロール") && !ctx.lethal) s -= 0.1 * W("noBreakCtrl");
  } else if (kind === "edge") {
    if (ctx.lethal) return 0;
    if (has(ot, "コントロール")) s -= 0.2 * W("noBreakCtrl");
    if (has(ot, "コンボ")) s += 0.1 * W("raceCombo");
    if ((ctx.ready || 0) <= 1 && (ctx.oshield || 0) >= 4 && turn && turn <= 4) s -= 0.15 * W("followUp");
  } else if (kind === "blk") {
    if ((ctx.oboard || 0) >= Math.max(1, ctx.shield || 0)) s += 0.2 * W("keepDef");
    if (has(ot, "速攻")) s += 0.15 * W("defVsAggro");
  } else if (kind === "aim") {
    if (ctx.obig) s += 0.15 * W("removeKey");
  } else if (kind === "extra") {
    return W("trigRisk") >= 0.6 && (ctx.oshield || 0) >= 2 ? 1 : 0;
  }
  if (kind === "use" || kind === "atk" || kind === "edge") s += ttFx(kind, c, ctx, W);
  return s;
}
