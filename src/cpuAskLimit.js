// CPUの質問（実験）：似た質問を聞きすぎないようにする（しばらく聞かない・また聞く）
// 記録（プロフィール）の notes.ask に置く（書き出し・読み込みでも残る。まぜ方は mergeAsk）
//   g：数えた対戦の数（CPU対戦をはじめるたびに +1）
//   m：{ [種類]: { g, t, by, at } } しばらく聞かない（g 回目の対戦まで、または時刻 t まで）。by：user（自分で止めた）・ans（同じ答えが続いた）・many（続けて聞きすぎた）
//   low：{ [種類]: { g, t } } 聞かない時が終わったあと、しばらくは1回の対戦に1つだけ
//   h：{ [大きい種類]: [{ g, t, c, i }] } 聞いた記録（c：細かい種類、i：見分け）
//   a：{ [大きい種類]: [{ t, v, s, d }] } 答えの記録（v：選んだ答え、s：文、d：「さっきと一緒」のような答え）
//   from：{ [大きい種類]: 時刻 } 「また聞く」にした時刻（それより前に聞いた数は数えない）
//   k：[{ f, n, c, v, t }] 答えの記録（覚えたことで答えられる質問は聞かない：cpuAskKnown.js）
//   said：「前に教えてもらったから聞かなかった」と言った対戦（g）。1回の対戦に1回だけ
//   cap：{ n, at } 1回の対戦で聞く質問の数の上限（チャットの「CPUへの指示」：「質問は1回の対戦で3つまで」。0なら聞かない）
//   off：{ v, at } 質問モード（v が true ならCPUから質問しない。チャット上部・準備画面のスイッチ、「質問モードオフ」「質問しないで」）

// 大きい種類（質問の kind）ごとの名前
export const ASK_LABEL = {
  noatk: "攻撃しなかった理由",
  charge: "マナに置いた理由",
  role: "カードの役わり",
  cpucharge: "CPUがマナに置いたカード",
  cpuuse: "CPUがカードを使ったタイミング",
  cpuatk: "CPUの攻撃",
  cpupred: "あなたのデッキの読み",
  cpufb: "CPUの動きの感想",
  odd: "リプレイで「これは変」にした手",
  manual: "手で処理した効果",
  deck: "デッキのタイプ",
};
// 細かい種類（マナの質問は、カードの特徴で分ける）
const GRP = { removal: "除去カード", draw: "ドローのカード", boost: "マナを増やすカード", handes: "ハンデスのカード", blocker: "ブロッカー", trigger: "S・トリガーのカード", light: "軽いカード（コスト3以下）", mid: "コスト4〜6のカード", heavy: "重いカード（コスト7以上）" };
const GRP_KINDS = ["charge", "cpucharge"];
// 続けて聞いてよい数（これを超えたら、しばらく休む）。役わりの質問はカードごとなので多め
export const ASK_BURST = { cat: 3, fam: 3, famBy: { role: 6, charge: 5, cpucharge: 5 } };
// マナの質問：新しい場面でなければ、1回の対戦にこの数まで
export const ASK_ONCE = 1;
const SPAN_G = 1; // 「続けて」：今の対戦と1つ前の対戦
const DAY = 864e5;
// しばらく聞かない長さ [対戦の数, 日数]。そのあと、ゆっくり聞く長さ
// off：「もう聞かないで」（ずっと。「また聞いて」で戻す）
const HOLD = { many: [2, 1], ans: [5, 7], user: [5, 7], off: [1e6, 36500] };
const LOW = { many: [3, 3], ans: [5, 7], user: [5, 7], off: [0, 0] };

const grpOf = (a) => {
  if (!a) return "";
  const tags = Array.isArray(a.tags) ? a.tags : Object.keys(a.tags || {});
  const t = ["removal", "draw", "boost", "handes", "blocker", "trigger"].find((x) => tags.includes(x));
  if (t) return t;
  const c = +a.cost;
  if (!a.cost && a.cost !== 0) return "";
  return c <= 3 ? "light" : c <= 6 ? "mid" : "heavy";
};
// 質問 → { fam（大きい種類）, cat（細かい種類） }
export function askCat(q) {
  const fam = String((q && q.kind) || "");
  if (!GRP_KINDS.includes(fam)) return { fam, cat: fam };
  const c = (Array.isArray(q.cands) && q.cands.find((x) => x && x.n === q.card)) || null;
  const g = grpOf(q.ca || (c && c.a) || null);
  return { fam, cat: g ? `${fam}:${g}` : fam };
}
export function askLabel(key) {
  const [f, g] = String(key || "").split(":");
  return `${ASK_LABEL[f] || f}${g && GRP[g] ? `（${GRP[g]}）` : ""}`;
}

const N = (n) => {
  const a = n.ask && typeof n.ask === "object" ? n.ask : (n.ask = {});
  a.g = +a.g || 0;
  ["m", "low", "h", "a", "from"].forEach((k) => (a[k] = a[k] && typeof a[k] === "object" ? a[k] : {}));
  return a;
};
const notesOf = (ps) => ps.filter(Boolean).map((p) => (p.notes = p.notes || {})).map(N);
const gameOf = (as) => Math.max(0, ...as.map((a) => a.g));
const live = (x, G, now) => x && G < (+x.g || 0) && now < (+x.t || 0);
// 終わった「聞かない」は、ゆっくり聞く時に変える
function tidy(a, G, now) {
  Object.entries(a.m).forEach(([k, x]) => {
    if (live(x, G, now)) return;
    delete a.m[k];
    const [lg, ld] = LOW[x.by] || LOW.many;
    a.low[k] = { g: G + lg, t: now + ld * DAY };
  });
  Object.entries(a.low).forEach(([k, x]) => !live(x, G, now) && delete a.low[k]);
}

// 対戦をはじめた（ps：数える記録）
export function askGameTick(ps) {
  notesOf(ps).forEach((a) => a.g++);
}

// この質問を今聞いてよいか。聞くなら記録して { ok: true }、聞かないなら { ok: false, why }
// ps：質問の keys の記録
export function askGate(ps, q, now = Date.now()) {
  const as = notesOf(ps);
  if (!as.length) return { ok: true };
  const G = gameOf(as);
  const { fam, cat } = askCat(q);
  as.forEach((a) => tidy(a, G, now));
  const keys = [...new Set([fam, cat])];
  if (as.some((a) => keys.some((k) => live(a.m[k], G, now)))) return { ok: false, why: "mute" };
  // 1回の対戦で聞く数の上限（どの種類も合わせて数える）
  const cap = askCapOf(as);
  if (cap != null) {
    const n = Math.max(0, ...as.map((a) => Object.values(a.h).reduce((m, l) => m + (Array.isArray(l) ? l.filter((x) => x && x.g >= G).length : 0), 0)));
    if (n >= cap) return { ok: false, why: "cap" };
  }
  // マナの質問は、新しい場面（例にないカードがある：q.novel）でなければ、1回の対戦に1つだけ（cpuAskKnown.js）
  if (GRP_KINDS.includes(fam) && q.novel === false && Math.max(0, ...as.map((a) => GRP_KINDS.reduce((m, f) => m + (a.h[f] || []).filter((x) => x && x.g >= G).length, 0))) >= ASK_ONCE) return { ok: false, why: "once" };
  const from = Math.max(0, ...as.map((a) => +a.from[fam] || 0));
  // 記録ごとに数えて、いちばん多い数（同じ質問は keys の記録すべてに入っている）
  const hs = as.map((a) => (a.h[fam] || []).filter((x) => x && x.t >= from));
  const cnt = (f) => Math.max(0, ...hs.map((h) => h.filter(f).length));
  // ゆっくり聞く時：1回の対戦に1つだけ
  if (as.some((a) => keys.some((k) => live(a.low[k], G, now))) && cnt((x) => x.g >= G) > 0) return { ok: false, why: "low" };
  const recent = (x) => x.g >= G - SPAN_G;
  const famMax = ASK_BURST.famBy[fam] || ASK_BURST.fam;
  let hit = "";
  if (cat !== fam && cnt((x) => recent(x) && x.c === cat) >= ASK_BURST.cat) hit = cat;
  else if (cnt(recent) >= famMax) hit = fam;
  if (hit) {
    const [hg, hd] = HOLD.many;
    as.forEach((a) => (a.m[hit] = { g: G + hg, t: now + hd * DAY, by: "many", at: now }));
    return { ok: false, why: "many", key: hit };
  }
  const i = Math.random().toString(36).slice(2, 8);
  as.forEach((a) => (a.h[fam] = [...(a.h[fam] || []), { g: G, t: now, c: cat, i }].slice(-12)));
  return { ok: true };
}

// 1回の対戦の質問の数の上限（いちばん新しく決めたもの）。なければ null
export function askCapOf(as) {
  const c = as.map((a) => a && a.cap).filter(Boolean).sort((x, y) => (y.at || 0) - (x.at || 0))[0];
  return c && c.n != null && c.n >= 0 ? +c.n : null;
}
// 上限を決める（n が null なら上限なし）
export function askSetCap(ps, n, now = Date.now()) {
  notesOf(ps).forEach((a) => (a.cap = n == null ? { n: null, at: now } : { n: Math.max(0, Math.min(20, +n || 0)), at: now }));
}
export const askCap = (ps) => askCapOf(notesOf(ps));
// 質問モード：オフ（CPUから質問しない）か。いちばん新しく決めたもの
export function askOffOf(as) {
  const o = as.map((a) => a && a.off).filter((x) => x && typeof x === "object").sort((x, y) => (y.at || 0) - (x.at || 0))[0];
  return !!(o && o.v);
}
export const askIsOff = (ps) => askOffOf(ps.filter(Boolean).map((p) => (p.notes && p.notes.ask) || null));
// 質問モードを決める（off が true でオフ）
export function askSetOff(ps, off, now = Date.now()) {
  notesOf(ps).forEach((a) => (a.off = { v: !!off, at: now }));
}

// しばらく聞かない（自分で止めた・同じ答えが続いた）
export function askMute(ps, key, by = "user", now = Date.now()) {
  const as = notesOf(ps);
  const G = gameOf(as);
  const [hg, hd] = HOLD[by] || HOLD.user;
  as.forEach((a) => {
    a.m[key] = { g: G + hg, t: now + hd * DAY, by, at: now };
    delete a.low[key];
  });
}
// また聞く（key の細かい種類も、ゆっくり聞く時も消す。前に聞いた数も数えなおす）
export function askUnmute(ps, key, now = Date.now()) {
  const fam = String(key).split(":")[0];
  notesOf(ps).forEach((a) => {
    [a.m, a.low].forEach((o) => Object.keys(o).forEach((k) => (k === key || (key === fam && k.split(":")[0] === fam)) && delete o[k]));
    a.from[fam] = now;
  });
}
// 今しばらく聞かない種類の一覧 [{ key, label, by, left（あと何回の対戦）, days, at }]
export function askMuted(ps, now = Date.now()) {
  const out = new Map();
  ps.filter(Boolean).forEach((p) => {
    const a = p.notes && p.notes.ask;
    if (!a || !a.m) return;
    const G = +a.g || 0;
    Object.entries(a.m).forEach(([k, x]) => {
      if (!live(x, G, now)) return;
      const left = (+x.g || 0) - G;
      const days = Math.max(1, Math.ceil(((+x.t || 0) - now) / DAY));
      const o = out.get(k);
      if (!o || left > o.left) out.set(k, { key: k, label: askLabel(k), by: x.by || "user", left, days, at: x.at || 0 });
    });
  });
  return [...out.values()].sort((a, b) => b.at - a.at);
}

// ---- 答えから「もうわかった」を見つける ----
// 「さっきと一緒」「前も言った」「他の手札次第」「いいんじゃない」のような答え
const DISMISS = /さっき|前(も|に)(言|い[っう]|話)|(と|に)(一緒|いっしょ|同じ|おなじ)|同上|次第|しだい|いいんじゃ|いいと思|別に|べつに|どっちでも|どれでも|なんでも|何でも|特に(なし|ない)|ケースバイケース|場合による|状況による|わから(ない|ん)|知らない/;
export const isDismissive = (s) => DISMISS.test(String(s || ""));
const DISMISS_V = ["any"];
// 文をくらべる形に（カード名・数字・どの質問にも出る言葉を除く）
const norm = (s) =>
  String(s || "")
    .replace(/《[^》]*》/g, "")
    .replace(/マナ(に|へ)置[いくかけ]?|攻撃(し|する)?|カード|ターン目?|[0-9０-９]+/g, "")
    .replace(/[\s、。，．,.!！?？「」『』（）()ー〜~・]/g, "");
const lcs = (a, b) => {
  let best = 0;
  const prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let d = 0;
    for (let j = 1; j <= b.length; j++) {
      const t = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? d + 1 : 0;
      if (prev[j] > best) best = prev[j];
      d = t;
    }
  }
  return best;
};
const bigr = (s) => new Set([...s].map((c, i) => s.slice(i, i + 2)).filter((x) => x.length === 2));
// 2つの答えが同じ考えか
export function sameAnswer(x, y) {
  if (!x || !y) return false;
  if (x.v && x.v !== "text" && x.v === y.v && !x.s && !y.s) return true;
  const a = norm(x.s);
  const b = norm(y.s);
  if (!a || !b) return false;
  if (a === b || lcs(a, b) >= 5) return true;
  const A = bigr(a);
  const B = bigr(b);
  const i = [...A].filter((z) => B.has(z)).length;
  return A.size + B.size > 0 && (2 * i) / (A.size + B.size) >= 0.5;
}
// 答えを覚えて、似た答えが続いたら「もうわかった」としてしばらく聞かない。新しく止めたら true
export function askNoteAnswer(ps, q, v, text, now = Date.now()) {
  const as = notesOf(ps);
  if (!as.length) return false;
  const { fam } = askCat(q);
  const s = String(text || "").slice(0, 120);
  const d = isDismissive(s) || DISMISS_V.includes(v);
  const it = { t: now, v: v || "", s, d };
  let list = [];
  as.forEach((a) => {
    a.a[fam] = [...(a.a[fam] || []), it].slice(-5);
    if (a.a[fam].length > list.length) list = a.a[fam];
  });
  const w = list.slice(-3);
  if (w.length < 3) return false;
  const dis = w.filter((x) => x.d).length;
  // 役わりの質問はカードごとに答えが違うのが当たり前なので、「さっきと一緒」のような答えだけ数える
  const rep = fam === "role" ? 0 : w.slice(1).filter((x, i) => x.d || w.slice(0, i + 1).some((y) => sameAnswer(x, y))).length;
  if (dis < 2 && rep < 2) return false;
  const G = gameOf(as);
  if (as.some((a) => live(a.m[fam], G, now))) return false;
  askMute(ps, fam, "ans", now);
  as.forEach((a) => (a.a[fam] = []));
  return true;
}

// ---- まとめる（読み込み）：聞かない種類は両方（終わりが遅いほう）、聞いた・答えた記録は足す ----
export function mergeAsk(keepNotes, otherNotes) {
  const b = otherNotes && otherNotes.ask;
  if (!b || typeof b !== "object") return;
  const a = N(keepNotes);
  a.g = Math.max(a.g, +b.g || 0);
  if (b.cap && (!a.cap || (+b.cap.at || 0) > (+a.cap.at || 0))) a.cap = { ...b.cap };
  if (b.off && typeof b.off === "object" && (!a.off || (+b.off.at || 0) > (+a.off.at || 0))) a.off = { ...b.off };
  ["m", "low"].forEach((k) =>
    Object.entries(b[k] || {}).forEach(([key, x]) => {
      if (!x) return;
      const o = a[k][key];
      a[k][key] = o ? { ...o, ...x, g: Math.max(+o.g || 0, +x.g || 0), t: Math.max(+o.t || 0, +x.t || 0), at: Math.max(+o.at || 0, +x.at || 0), by: (+x.at || 0) > (+o.at || 0) ? x.by || o.by : o.by || x.by } : { ...x };
    }),
  );
  Object.entries(b.from || {}).forEach(([f, t]) => (a.from[f] = Math.max(+a.from[f] || 0, +t || 0)));
  // 答えの記録（cpuAskKnown.js の askKnownNote）
  if (Array.isArray(b.k)) {
    const cur = Array.isArray(a.k) ? a.k : [];
    const ks = new Set(cur.map((x) => x && x.t + ":" + x.f + ":" + x.n));
    a.k = [...cur, ...b.k.filter((x) => x && !ks.has(x.t + ":" + x.f + ":" + x.n))].sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-40);
  }
  [["h", 12, (x) => x.t + ":" + x.c + ":" + (x.i || "")], ["a", 5, (x) => x.t + ":" + x.s + ":" + x.v]].forEach(([k, n, key]) =>
    Object.entries(b[k] || {}).forEach(([f, list]) => {
      const cur = a[k][f] || [];
      const ks = new Set(cur.map(key));
      a[k][f] = [...cur, ...(Array.isArray(list) ? list : []).filter((x) => x && !ks.has(key(x)))].sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-n);
    }),
  );
}
