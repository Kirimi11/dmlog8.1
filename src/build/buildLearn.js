// CPUと構築する（試作）：ゆうたさんの直し（抜く・入れる）と一言の理由を覚え、次の構築の点に反映する。
// 出した案の数・選ばれた数（採用率）・試した勝率を記録して、精度の変化を見えるようにする。
// 判断の理由はあとで「CPUとの対戦相談」につなげるため、構造化して残す（sessions[].cands[].codes）。
// 置き場：localStorage dmlog_build_learn（書き出し・引き継ぎコードに入る。まとめ方は importMerge.js の mergeBuildLearn）
export const LEARN_KEY = "dmlog_build_learn";
export const OWNED_KEY = "dmlog_build_owned";
const MAX_SESSIONS = 40;

const ls = () => (typeof localStorage !== "undefined" ? localStorage : null);
const jp = (s, d) => {
  try {
    return s ? JSON.parse(s) : d;
  } catch {
    return d;
  }
};
export function emptyLearn() {
  return { v: 1, sessions: [], cardAdj: {}, roleAdj: {}, costAdj: 0, rules: [] };
}
export function loadLearn() {
  const s = ls();
  const v = jp(s && s.getItem(LEARN_KEY), null);
  return v && v.v === 1 ? { ...emptyLearn(), ...v } : emptyLearn();
}
export function saveLearn(v) {
  const s = ls();
  if (!s) return v;
  const out = { ...v, sessions: (v.sessions || []).slice(-MAX_SESSIONS) };
  try {
    s.setItem(LEARN_KEY, JSON.stringify(out));
  } catch {
    // 容量いっぱい：古いセッションを減らしてもう一度
    out.sessions = out.sessions.slice(-10).map((x) => ({ ...x, cands: (x.cands || []).map((c) => ({ ...c, codes: (c.codes || []).slice(0, 20) })) }));
    try {
      s.setItem(LEARN_KEY, JSON.stringify(out));
    } catch {
      /* 何もしない */
    }
  }
  return out;
}
export function loadOwned() {
  const s = ls();
  return jp(s && s.getItem(OWNED_KEY), {}) || {};
}
export function saveOwned(o) {
  const s = ls();
  try {
    if (s) s.setItem(OWNED_KEY, JSON.stringify(o || {}));
  } catch {
    /* 何もしない */
  }
  return o;
}

// 理由の一言から、構築のルールを読む（抽象的な言い方も、よくある言葉だけ拾う）
// → [{ k:"role"|"cost"|"card", role?, d（+ 増やす / - 減らす）, t（説明） }]
export function readReason(text, outInfo = null, inInfo = null) {
  const s = String(text || "");
  const out = [];
  const role = (r, d, t) => out.push({ k: "role", role: r, d, t });
  if (/重い|遅い|間に合わない|もっさり/.test(s)) out.push({ k: "cost", d: +1, t: "重いカードを減らす" });
  if (/軽い|早い|速い|初動/.test(s) && /足りな|ほしい|欲しい|増や/.test(s)) role("low", +1, "軽い動きを増やす");
  if (/受け|トリガー|守り|防御|耐え/.test(s)) role("trigger", /多すぎ|いらな|減ら/.test(s) ? -1 : +1, /多すぎ|いらな|減ら/.test(s) ? "受けを減らす" : "受けを増やす");
  if (/除去|焼き|処理/.test(s)) role("removal", /多すぎ|いらな/.test(s) ? -1 : +1, "除去の量");
  if (/ドロー|手札|息切れ|リソース/.test(s)) role("draw", +1, "手札を増やすカードを増やす");
  if (/メタ|刺さ/.test(s)) role("lock", /刺さらない|いらない/.test(s) ? -1 : +1, "メタカードの量");
  if (/加速|ブースト|マナ/.test(s)) role("boost", /いらない|多すぎ/.test(s) ? -1 : +1, "マナ加速の量");
  if (/事故|安定|ブレ/.test(s)) role("low", +1, "安定のため軽い動きを増やす");
  if (/弱い|使えない|微妙|いらない|強くない/.test(s) && outInfo) out.push({ k: "card", n: outInfo.n, d: -1, t: "このカードは弱い" });
  if (/強い|必須|入れたい|好き/.test(s) && inInfo) out.push({ k: "card", n: inInfo.n, d: +1, t: "このカードは強い" });
  return out;
}

// 直しを記録して、学習（点の調整）を更新する
// edit：{ sid（セッション）, cid（案）, out:[名前], in:[名前], why, outInfo, inInfo }
export function recordEdit(learn, edit) {
  const L = { ...emptyLearn(), ...learn, cardAdj: { ...(learn.cardAdj || {}) }, roleAdj: { ...(learn.roleAdj || {}) }, sessions: [...(learn.sessions || [])] };
  (edit.out || []).forEach((n) => (L.cardAdj[n] = Math.max(-3, (L.cardAdj[n] || 0) - 0.6)));
  (edit.in || []).forEach((n) => (L.cardAdj[n] = Math.min(3, (L.cardAdj[n] || 0) + 0.6)));
  const rules = readReason(edit.why, edit.outInfo, edit.inInfo);
  rules.forEach((r) => {
    if (r.k === "role") L.roleAdj[r.role] = Math.max(-3, Math.min(3, (L.roleAdj[r.role] || 0) + r.d * 0.5));
    if (r.k === "cost") L.costAdj = Math.max(-2, Math.min(3, (L.costAdj || 0) + r.d * 0.4));
    if (r.k === "card") L.cardAdj[r.n] = Math.max(-3, Math.min(3, (L.cardAdj[r.n] || 0) + r.d * 0.6));
  });
  const ss = L.sessions.find((x) => x.id === edit.sid);
  const rec = { at: Date.now(), cid: edit.cid, out: edit.out || [], in: edit.in || [], why: String(edit.why || "").slice(0, 200), rules: rules.map((r) => r.t) };
  if (ss) ss.edits = [...(ss.edits || []), rec];
  L.rules = [...(L.rules || []), ...rules.map((r) => ({ at: rec.at, t: r.t, why: rec.why }))].slice(-60);
  return L;
}
// 新しい聞き取り→案を出したとき
export function startSession(learn, prefs, cands) {
  const id = `s${Date.now().toString(36)}`;
  const s = {
    id,
    at: Date.now(),
    prefs,
    cands: cands.map((c) => ({ id: c.id, kind: c.kind, label: c.label, novel: !!c.novel, cards: c.cards, codes: (c.codes || []).slice(0, 40), aim: c.aim })),
    picked: [],
    tests: [],
    edits: [],
  };
  return { learn: { ...learn, sessions: [...(learn.sessions || []), s] }, sid: id };
}
const patchSession = (learn, sid, fn) => ({ ...learn, sessions: (learn.sessions || []).map((s) => (s.id === sid ? fn({ ...s }) : s)) });
export const recordPick = (learn, sid, ids) => patchSession(learn, sid, (s) => ({ ...s, picked: [...new Set([...(s.picked || []), ...ids])] }));
export const recordTest = (learn, sid, cid, res, cards) =>
  patchSession(learn, sid, (s) => ({ ...s, tests: [...(s.tests || []), { at: Date.now(), cid, wwr: res.wwr, flat: res.flat, range: res.range, good: res.good, bad: res.bad, cards }] }));
// 選んだ型は少し好きになる（同じ型の点を上げる）
export function pickBias(learn) {
  const cnt = {};
  const seen = {};
  (learn.sessions || []).forEach((s) =>
    (s.cands || []).forEach((c) => {
      seen[c.kind] = (seen[c.kind] || 0) + 1;
      if ((s.picked || []).includes(c.id)) cnt[c.kind] = (cnt[c.kind] || 0) + 1;
    })
  );
  return Object.fromEntries(Object.keys(seen).map((k) => [k, (cnt[k] || 0) / seen[k]]));
}

// 精度の見える化：採用率（選ばれた案 ÷ 出した案）・試した案の平均勝率・直した枚数（少ないほど最初から合っている）
export function accuracy(learn) {
  const ss = learn.sessions || [];
  const shown = ss.reduce((a, s) => a + (s.cands || []).length, 0);
  const picked = ss.reduce((a, s) => a + (s.picked || []).length, 0);
  const tests = ss.flatMap((s) => s.tests || []);
  const edits = ss.flatMap((s) => s.edits || []);
  const recent = ss.slice(-5);
  const wrOf = (list) => {
    const t = list.flatMap((s) => s.tests || []);
    return t.length ? Math.round((t.reduce((a, x) => a + (x.wwr || 0), 0) / t.length) * 1000) / 1000 : null;
  };
  const editPer = (list) => {
    const p = list.reduce((a, s) => a + (s.picked || []).length, 0);
    const e = list.reduce((a, s) => a + (s.edits || []).reduce((b, x) => b + (x.out || []).length + (x.in || []).length, 0), 0);
    return p ? Math.round((e / p) * 10) / 10 : null;
  };
  return {
    sessions: ss.length,
    shown,
    picked,
    pickRate: shown ? Math.round((picked / shown) * 1000) / 1000 : null,
    tests: tests.length,
    avgWr: wrOf(ss),
    recentWr: wrOf(recent),
    edits: edits.length,
    editPer: editPer(ss),
    recentEditPer: editPer(recent),
    rules: (learn.rules || []).slice(-5).map((r) => r.t),
    kinds: pickBias(learn),
  };
}

// 書き出しの「まとめる」：セッションは id ごとに新しいほう（直し・試合の多いほう）、点の調整は大きいほう
export function mergeBuildLearn(a, b) {
  if (!a || a.v !== 1) return b;
  if (!b || b.v !== 1) return a;
  const m = new Map();
  [...(a.sessions || []), ...(b.sessions || [])].forEach((s) => {
    const o = m.get(s.id);
    const size = (x) => (x.edits || []).length + (x.tests || []).length + (x.picked || []).length;
    if (!o || size(s) > size(o)) m.set(s.id, s);
  });
  const adj = (x, y) => {
    const out = { ...(x || {}) };
    Object.entries(y || {}).forEach(([k, v]) => (out[k] = Math.abs(v) > Math.abs(out[k] || 0) ? v : out[k]));
    return out;
  };
  return {
    v: 1,
    sessions: [...m.values()].sort((x, y) => x.at - y.at).slice(-MAX_SESSIONS),
    cardAdj: adj(a.cardAdj, b.cardAdj),
    roleAdj: adj(a.roleAdj, b.roleAdj),
    costAdj: Math.abs(b.costAdj || 0) > Math.abs(a.costAdj || 0) ? b.costAdj : a.costAdj || 0,
    rules: [...(a.rules || []), ...(b.rules || [])].sort((x, y) => x.at - y.at).filter((r, i, arr) => i === 0 || r.at !== arr[i - 1].at || r.t !== arr[i - 1].t).slice(-60),
  };
}
