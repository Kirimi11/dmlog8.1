// CPU対戦（実験）：CPUのデッキの理解。デッキリストと効果文から、カードごとの役わり（初動・マナ加速・ドロー・除去・守り・切り札・
// 組み合わせ・大事なクリーチャー・進化元・マナに置いてよい）・マナカーブ・文明の必要なターン・同じカードの枚数（マナに置いても困らないか）と、
// デッキの動き方（速攻・ビートダウン・コントロール・コンボ・ランプ、切り札を出すターン、探すカード）を考える。
// 人が直した所（役わり・動き方・使う予定のターン・組み合わせ）は localStorage の dmlog_cpu_deckinfo にデッキの中身ごとに覚える（自動の分析より先に効く）。
// 使う所：rankCharge・pickUse・aggression（ctx.deck）と makePlan（role・want・combo）。CPUの質問の答え・お手本の理由からも直す（cpu.js の learnReason）
import { cardTags } from "./cpuPolicy.js";
import { cardZone, civsOf } from "./deckrules.js";
import { lsSet } from "./lsSafe.js"; // 担当 a21

export const DECK_KEY = "dmlog_cpu_deckinfo";
// 役わり（コード → 表示）。マナに置くか・いつ使うかに効く
export const DROLE = {
  early: "初動（早めに出す）",
  boost: "マナ加速",
  draw: "ドロー（手札を増やす）",
  removal: "除去",
  def: "守り（S・トリガー・ブロッカー）",
  fin: "切り札（とどめ）",
  combo: "組み合わせのパーツ",
  key: "大事なクリーチャー",
  evo: "進化元",
  mana: "マナに置いてよい",
  "": "ふつう",
};
export const DROLE_ORDER = ["early", "boost", "draw", "removal", "def", "fin", "combo", "key", "evo", "mana", ""];
export const DTYPES = ["速攻", "ビートダウン", "コントロール", "コンボ", "ランプ"];
// 役わり → これまでの役わりのコード（roleOf と同じ：early・draw・def・fin・mana）。ないものは自分のコードのまま
export const ROLE_MAP = { early: "early", boost: "draw", draw: "draw", def: "def", fin: "fin", mana: "mana", combo: "combo", key: "key", removal: "removal", evo: "evo" };

const short = (n) => `《${String(n).split("／")[0]}》`;
const num = (v) => {
  const k = parseInt(String(v == null ? "" : v), 10);
  return Number.isNaN(k) ? null : k;
};
const textOf = (c) => [c, ...((c && c.b) || [])].map((f) => [(f.a || []).join(" "), f.e || ""].join("\n")).join("\n");

// デッキの中身から見分ける名前（同じカードの組み合わせなら同じ）
export function deckKeyOf(names) {
  const s = [...new Set((names || []).filter(Boolean))].sort().join("|");
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return "deck:" + (h >>> 0).toString(36) + ":" + (names || []).length;
}
const jac = (a, b) => {
  const A = new Set(a || []);
  const B = new Set(b || []);
  if (!A.size || !B.size) return 0;
  let i = 0;
  A.forEach((x) => B.has(x) && i++);
  return i / (A.size + B.size - i);
};

// ---- 自動の分析 ----
// rows：[{ n, q, c（カードのデータ。なければ名前だけ） }]
export function analyzeDeck(rows) {
  const main = (rows || []).filter((x) => x && x.n && (!x.c || cardZone(x.c) === "main"));
  const info = main.map((x) => {
    const c = x.c || {};
    const tg = x.c ? cardTags(c) : {};
    const e = x.c ? textOf(c) : "";
    const t = [c, ...(c.b || [])].map((f) => f.t || "").join(" ");
    return { n: x.n, q: +x.q || 1, cost: num(c.k), pw: num(c.p), civ: x.c ? civsOf(c) : [], races: [...new Set([c, ...(c.b || [])].flatMap((f) => f.r || []))], tg, e, cre: !!tg.creature, evo: /進化/.test(t) && !/進化元/.test(t), brk: /(?:W|T|Q|ワールド)・ブレイカー|ワールド・ブレイカー/.test(e), win: /ゲームに勝つ|勝利する/.test(e) };
  });
  const total = info.reduce((a, x) => a + x.q, 0) || 1;
  const roles = {};
  // 切り札：コストの大きいブレイカー・勝てるカード（多くても3種類。コストの大きい順）
  const finC = info.filter((x) => x.win || (x.cre && x.cost != null && x.cost >= 6 && (x.brk || (x.pw || 0) >= 9000 || x.cost >= 8))).sort((a, b) => (b.win ? 1 : 0) - (a.win ? 1 : 0) || (b.cost || 0) - (a.cost || 0));
  finC.slice(0, 3).forEach((x) => (roles[x.n] = "fin"));
  // 進化クリーチャーの進化元（同じ種族で、コストが小さいクリーチャー）
  const evos = info.filter((x) => x.evo);
  info.forEach((x) => {
    if (roles[x.n]) return;
    if (x.evo) return void (roles[x.n] = "key");
    if (x.tg.boost && (x.cost || 0) <= 4) return void (roles[x.n] = "boost");
    if (x.cre && x.cost != null && x.cost <= 2 && !x.tg.trigger) return void (roles[x.n] = evos.some((v) => v.races.some((r) => x.races.includes(r))) ? "evo" : "early");
    if (x.tg.removal) return void (roles[x.n] = "removal");
    if (x.tg.draw) return void (roles[x.n] = "draw");
    if (x.tg.trigger || x.tg.blocker) return void (roles[x.n] = "def");
    if (x.cre && evos.some((v) => v.races.some((r) => x.races.includes(r)) && (x.cost || 0) < (v.cost || 99))) return void (roles[x.n] = "evo");
    if (x.cre && x.cost != null && x.cost >= 3 && x.cost <= 6 && ((x.pw || 0) >= 6000 || x.brk)) return void (roles[x.n] = "key");
    roles[x.n] = "";
  });
  // マナカーブ・文明・枚数
  const curve = {};
  info.forEach((x) => x.cost != null && (curve[Math.min(8, x.cost)] = (curve[Math.min(8, x.cost)] || 0) + x.q));
  const civNeed = {}; // 文明 → { n: 枚数, turn: その文明のカードをはじめて使いたいターン（いちばん小さいコスト） }
  info.forEach((x) =>
    x.civ.forEach((v) => {
      const o = civNeed[v] || (civNeed[v] = { n: 0, turn: 99 });
      o.n += x.q;
      if (x.cost != null) o.turn = Math.min(o.turn, Math.max(1, x.cost));
    })
  );
  const dq = Object.fromEntries(info.map((x) => [x.n, x.q]));
  // 枚数が多くて、切り札・大事なカードでないものはマナに置いても困らない
  const safe = info.filter((x) => x.q >= 3 && !["fin", "key", "combo"].includes(roles[x.n])).map((x) => x.n);
  // デッキの動き方
  const avg = info.reduce((a, x) => a + (x.cost || 0) * x.q, 0) / total;
  const cre = info.filter((x) => x.cre).reduce((a, x) => a + x.q, 0) / total;
  const boostN = info.filter((x) => x.tg.boost && (x.cost || 0) <= 4 && /山札の上から[^。]{0,20}マナゾーンに置|マナ加速/.test(x.e)).reduce((a, x) => a + x.q, 0);
  const defN = info.filter((x) => x.tg.trigger || x.tg.blocker || x.tg.removal).reduce((a, x) => a + x.q, 0);
  const finCost = finC.length ? Math.min(...finC.slice(0, 3).map((x) => x.cost || 7)) : null;
  let type = "ビートダウン";
  if (boostN >= 6 && finCost != null && finCost >= 7) type = "ランプ";
  else if (avg <= 3.3 && cre >= 0.6) type = "速攻";
  else if (defN >= 14 && cre < 0.6) type = "コントロール";
  const finTurn = finCost == null ? null : Math.max(3, finCost - (boostN >= 6 ? 2 : boostN >= 3 ? 1 : 0));
  // コンボの手順の役わり（cpuCombo.js）：カードごとに、どの手順になれるか
  const steps = {};
  const meta = {};
  info.forEach((x) => {
    steps[x.n] = stepRolesOf(x, roles[x.n]);
    meta[x.n] = { cost: x.cost, civ: x.civ, tags: Object.keys(x.tg), races: x.races, q: x.q, e: x.e.slice(0, 400) };
  });
  return { roles, curve, civNeed, dq, safe, type, finTurn, avg: Math.round(avg * 10) / 10, boostN, defN, cards: info.map((x) => x.n), steps, meta };
}

// コンボの手順の役わり：reduce（コスト軽減）・search（サーチ・ドロー）・mill（墓地肥やし）・reanim（踏み倒し・墓地から出す）・
// boost（マナ加速）・untap（アンタップ・追加ターン）・evo（進化元）・big（大型）・fin（切り札）
export const STEP = { reduce: "コスト軽減", search: "サーチ・ドロー", mill: "墓地肥やし", reanim: "踏み倒し", boost: "マナ加速", untap: "アンタップ・追加ターン", evo: "進化元", big: "大型", fin: "フィニッシャー" };
export function stepRolesOf(x, role) {
  const e = x.e || "";
  const out = [];
  if (/コストを[^。]{0,14}少なく|コスト軽減|支払うコストを[^。]{0,10}減ら/.test(e)) out.push("reduce");
  if ((x.tg && x.tg.draw) || /山札(?:の中)?から[^。]{0,40}(?:手札に加え|探)|サーチ/.test(e)) out.push("search");
  if (/山札の上から[^。]{0,20}墓地に置|墓地に置いてもよい|自分の手札を[^。]{0,10}捨て/.test(e)) out.push("mill");
  if (/墓地から[^。]{0,40}バトルゾーンに出|コストを支払わずに[^。]{0,30}(?:召喚|バトルゾーンに出|唱え)/.test(e)) out.push("reanim");
  if (x.tg && x.tg.boost) out.push("boost");
  if (/アンタップする|追加ターン|もう一度自分のターン/.test(e)) out.push("untap");
  if (role === "evo") out.push("evo");
  if (role === "fin" || x.win) out.push("fin");
  if (x.cre && x.cost != null && x.cost >= 6) out.push("big");
  return [...new Set(out)];
}

// ---- 人が直した所（デッキの中身ごと） ----
export function loadDeckInfo() {
  try {
    const o = JSON.parse(localStorage.getItem(DECK_KEY) || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}
function saveDeckInfo(o) {
  try {
    lsSet(DECK_KEY, JSON.stringify(o), "CPUのデッキの理解"); // 担当 a21
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event("dmlog-cpu-chat"));
  } catch {
    // ignore
  }
}
// このデッキの記録の名前（同じ中身・よく似た中身の記録があればそれ）
export function findDeckKey(names, all = loadDeckInfo()) {
  const k = deckKeyOf(names);
  if (all[k]) return k;
  let best = null;
  let bs = 0.6;
  Object.entries(all).forEach(([kk, v]) => {
    const s = jac(names, (v && v.names) || []);
    if (s >= bs) (bs = s), (best = kk);
  });
  return best || k;
}
// 直す：fix は { roles: { n: 役わり }, type, finTurn, want: { n: ターン }, combos: [コンボ（cpuCombo.js）], dropCombo: id, hide: ルートのキー, unhide } の一部
export function editDeckInfo(names, fix) {
  const all = loadDeckInfo();
  const k = findDeckKey(names, all);
  const cur = all[k] || { names: [...new Set(names || [])], roles: {}, want: {}, combos: [], hide: [] };
  if (fix.roles) {
    cur.roles = { ...(cur.roles || {}), ...fix.roles };
  }
  if (fix.want) {
    cur.want = { ...(cur.want || {}), ...fix.want };
    Object.keys(cur.want).forEach((n) => cur.want[n] == null && delete cur.want[n]);
  }
  if (fix.combos) {
    const cs = (cur.combos || []).filter((x) => x && typeof x === "object");
    fix.combos.forEach((c) => {
      const i = cs.findIndex((x) => x.id === c.id);
      if (i >= 0) cs[i] = c;
      else cs.push(c);
    });
    cur.combos = cs.slice(-20);
  }
  if (fix.dropCombo) cur.combos = (cur.combos || []).filter((x) => x && x.id !== fix.dropCombo);
  if (fix.hide) cur.hide = [...new Set([...(cur.hide || []), fix.hide])].slice(-60);
  if (fix.unhide) cur.hide = (cur.hide || []).filter((x) => x !== fix.unhide);
  if ("type" in fix) cur.type = fix.type || "";
  if ("finTurn" in fix) cur.finTurn = fix.finTurn;
  cur.at = Date.now();
  all[k] = cur;
  saveDeckInfo(all);
  return k;
}
export function resetDeckInfo(names) {
  const all = loadDeckInfo();
  const k = findDeckKey(names, all);
  // デッキ一覧で教えた「CPUへの動き方」（teach）は残す（チャットで直した所だけ元にもどす）
  const keep = all[k] && (all[k].teach || []).length ? { names: all[k].names, teach: all[k].teach, teachDel: all[k].teachDel || [], at: Date.now() } : null;
  if (keep) all[k] = keep;
  else delete all[k];
  saveDeckInfo(all);
}

// ---- デッキごとに教えた動き方（デッキ一覧の「CPUへの動き方」。cpuDeckTeach.js） ----
// teach：[{ id, text, reply, at, pol（方針）, ex（覚えた例）, roles, want, combos, type, unk（読めなかった所）, guess（こういう意味かな？） }]
// teachDel：消した id（読み込みでもどらないように）
// このデッキに効く分：中身がよく似たデッキ（6割以上同じカード）に教えた分もすべて（CPU用に直したデッキでも元のデッキの文が効く）
export function deckTeachOf(names, all = loadDeckInfo()) {
  const k = deckKeyOf(names);
  const seen = new Set();
  const out = [];
  Object.entries(all)
    .map(([kk, v]) => [kk, v, kk === k ? 2 : jac(names, (v && v.names) || [])])
    .filter(([, v, s]) => v && (v.teach || []).length && s >= 0.6)
    .sort((a, b) => b[2] - a[2])
    .forEach(([kk, v]) => (v.teach || []).forEach((x) => x && x.id && !seen.has(x.id) && (seen.add(x.id), out.push({ ...x, dk: kk }))));
  return out.sort((a, b) => (a.at || 0) - (b.at || 0));
}
// 書き直す：fn(teach の配列) が新しい配列を返す。消した id は teachDel に
export function editDeckTeach(names, fn, dk = "") {
  const all = loadDeckInfo();
  const k = dk && all[dk] ? dk : findDeckKey(names, all);
  const cur = all[k] || { names: [...new Set(names || [])], roles: {}, want: {}, combos: [], hide: [] };
  const before = cur.teach || [];
  const next = fn(before.slice()) || [];
  const ids = new Set(next.map((x) => x.id));
  const del = before.filter((x) => !ids.has(x.id)).map((x) => x.id);
  cur.teach = next.slice(-40);
  if (del.length) cur.teachDel = [...new Set([...(cur.teachDel || []), ...del])].slice(-200);
  cur.at = Date.now();
  all[k] = cur;
  saveDeckInfo(all);
  return k;
}
const mergeTeach = (a, b) => {
  const del = new Set([...(a.teachDel || []), ...(b.teachDel || [])]);
  const m = new Map();
  [...(a.teach || []), ...(b.teach || [])].forEach((x) => x && x.id && !del.has(x.id) && (!m.has(x.id) || (x.at2 || x.at || 0) >= (m.get(x.id).at2 || m.get(x.id).at || 0)) && m.set(x.id, x));
  return { teach: [...m.values()].sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-40), teachDel: [...del].slice(-200) };
};
// 読み込み：同じデッキは新しいほうを先に、役わり・予定はまぜる
export function mergeDeckInfo(cur, inc) {
  const out = { ...(cur || {}) };
  Object.entries(inc || {}).forEach(([k, v]) => {
    if (!v || typeof v !== "object") return;
    const a = out[k];
    if (!a) return void (out[k] = v);
    const [nw, od] = (v.at || 0) > (a.at || 0) ? [v, a] : [a, v];
    const cs = new Map();
    [...(od.combos || []), ...(nw.combos || [])].forEach((c) => c && typeof c === "object" && c.id && cs.set(c.id, c));
    out[k] = { ...od, ...nw, roles: { ...(od.roles || {}), ...(nw.roles || {}) }, want: { ...(od.want || {}), ...(nw.want || {}) }, combos: [...cs.values()], hide: [...new Set([...(od.hide || []), ...(nw.hide || [])])], ...mergeTeach(od, nw) };
  });
  return out;
}

// 自動の分析＋人が直した所
export function understandDeck(rows) {
  const an = analyzeDeck(rows);
  const names = (rows || []).map((x) => x && x.n).filter(Boolean);
  const all = loadDeckInfo();
  const k = findDeckKey(names, all);
  const ed = all[k] || {};
  // デッキ一覧で教えた動き方（自動の分析より先、チャットで直した所よりあと）
  const tch = deckTeachOf(names, all);
  const tRoles = {};
  const tWant = {};
  const tCombos = new Map();
  let tType = "";
  tch.forEach((x) => {
    Object.assign(tRoles, x.roles || {});
    Object.assign(tWant, x.want || {});
    (x.combos || []).forEach((c) => c && c.id && tCombos.set(c.id, c));
    if (x.type) tType = x.type;
  });
  const roles = { ...an.roles, ...tRoles, ...(ed.roles || {}) };
  const fin = Object.keys(roles).filter((n) => roles[n] === "fin");
  const key = Object.keys(roles).filter((n) => roles[n] === "key");
  const finTurn = ed.finTurn != null ? ed.finTurn : an.finTurn;
  const want = { ...tWant, ...(ed.want || {}) };
  return {
    key: k,
    names,
    roles,
    auto: an.roles,
    edited: !!(all[k] && (Object.keys(all[k].roles || {}).length || Object.keys(all[k].want || {}).length || (all[k].combos || []).length || (all[k].hide || []).length || all[k].type || all[k].finTurn != null)),
    type: ed.type || tType || an.type,
    autoType: an.type,
    finTurn,
    want,
    combos: [...(ed.combos || []), ...[...tCombos.values()].filter((c) => !(ed.combos || []).some((e) => e && e.id === c.id))].filter((x) => x && typeof x === "object" && x.routes),
    teach: tch,
    pol: tch.flatMap((x) => x.pol || []),
    // 考え方（cpuPrinciples.js）の強め・弱め：このデッキに教えた分を足す（新しい「消す・戻す」が先）
    princ: tch.reduce((o, x) => {
      Object.entries(x.princ || {}).forEach(([k, v]) => (o[k] = { d: Math.max(-1, Math.min(1, ((o[k] && o[k].d) || 0) + (v.d || 0))), off: v.off != null ? v.off : !!(o[k] && o[k].off) }));
      return o;
    }, {}),
    ex: tch.flatMap((x) => x.ex || []),
    hide: ed.hide || [],
    steps: an.steps,
    meta: an.meta,
    curve: an.curve,
    civNeed: an.civNeed,
    dq: an.dq,
    safe: an.safe.filter((n) => !["fin", "key", "combo"].includes(roles[n]) && !want[n]), // 使う予定のターンがあるカードは「マナに置いてもよい」に入れない
    fin,
    key2: key,
    dig: [...fin, ...key].slice(0, 4),
    avg: an.avg,
  };
}

// 判断に渡す形（ctx.deck）
export function deckCtx(du) {
  if (!du) return null;
  const roles = {};
  Object.entries(du.roles || {}).forEach(([n, r]) => r && (roles[n] = ROLE_MAP[r] || r));
  const combo = {};
  (du.combos || []).forEach((c) => (c.routes || []).forEach((r) => (r.steps || []).forEach((s, i) => i && s.startsWith("card:") && r.steps[i - 1].startsWith("card:") && (combo[r.steps[i - 1].slice(5) + "→" + s.slice(5)] = 3))));
  const civTurn = {};
  Object.entries(du.civNeed || {}).forEach(([v, o]) => (civTurn[v] = o.turn));
  return { roles, want: du.want || {}, type: du.type, finTurn: du.finTurn, dq: du.dq || {}, combo, civTurn, safe: du.safe || [], pol: du.pol || [], ex: du.ex || [], princ: du.princ || {} };
}

// 短い説明（チャットの「CPUのデッキの理解」）
export function deckPlanText(du) {
  if (!du) return "";
  const out = [`このデッキは「${du.type}」`];
  if (du.fin.length) out.push(`切り札は${du.fin.slice(0, 3).map(short).join("")}${du.finTurn ? `（${du.finTurn}ターン目ごろに出したい）` : ""}`);
  const w = Object.entries(du.want || {}).sort((a, b) => a[1] - b[1]);
  if (w.length) out.push(w.map(([n, t]) => `${t}ターン目に${short(n)}`).join("、"));
  const civ = Object.entries(du.civNeed || {}).filter(([, o]) => o.n >= 4).sort((a, b) => a[1].turn - b[1].turn);
  if (civ.length) out.push(`マナの色：${civ.map(([v, o]) => `${v}は${Math.max(1, o.turn)}ターン目まで`).join("、")}にほしい`);
  if (du.safe.length) out.push(`マナに置いてもよいカード：${du.safe.slice(0, 4).map(short).join("")}`);
  if (du.dig.length && du.type !== "速攻") out.push(`探したいカード：${du.dig.slice(0, 3).map(short).join("")}`);
  return out.join("\n");
}
