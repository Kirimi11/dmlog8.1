// デッキの方針の案を、CPUが自分で作る（2026-12-28 ユーザー「プレイの方針などはわざわざこちらが伝えなくても、試合をしていく中でその内容に気づいて自己学習できるような AI を作りたい」
// 「自分が通す強い動きを覚えておくのはもちろん、対面ごとにこういうプレイが必要みたいなのは相手のデッキを見てから判断できるように」）。
// 使う物：カードの文・デッキの中の枚数・環境デッキ・ふつうに打った試合の記録だけ。人に教わった方針は使わない。カードの名前は書かない。
// 案＝束 { id, g, ps:[部品] }（部品の形は cpuJoseki.js）。g が同じ束は、どれか1つだけ使う。良し悪しは、束をくじで組み合わせて打って見る（下の model*・pick）
// 前に効かなかった形（1手ずつの直し・カードを使う順だけ・ずっと攻める／待つ）は案に入れない。結果は reports/joseki.md・self-review.md
import { cardTags } from "./cpuPolicy.js";
import { classifyMeta, metaHits, foeTraits, TRAITS } from "./cpuMeta.js";
import { gatesOf, stopSwap } from "./cpuTiming.js";
import { swapOf } from "./cpuKnown.js";
import { blr0, blrAdd, blrView } from "./cpuJosekiLearn.js";

const txt = (c) => [c, ...(c.b || [])].map((f) => [(f.a || []).join(" "), f.e || ""].join("\n")).join("\n").normalize("NFKC").replace(/\([^)]*\)/g, "");
const cost = (c) => +String(c.k ?? "").split(/[／/]/)[0] || 0;
const isSpell = (c) => /呪文/.test(c.t || "") && !/クリーチャー|タマシード|フィールド|城/.test([c, ...(c.b || [])].map((f) => f.t || "").join(" "));
const isCre = (c) => /クリーチャー/.test([c, ...(c.b || [])].map((f) => f.t || "").join(" "));
export const TR = Object.keys(TRAITS);

// 場に残って働くカードらしさ：自分に続けて得がある文・出た時の大きい動き・打点
const engine = (c) => { const e = txt(c); return (e.match(/各ターン|自分のターン中|する時、|した時、|コストを\d+少なく|離れる時/g) || []).length * 1.2 + (e.match(/出た時/g) || []).length + (/[WTQ]・ブレイカー/.test(e) ? 1 : 0) + Math.min(cost(c), 8) / 3; };

// ---- 2〜3枚の組み合わせ（2026-12-28 ユーザー「カード組み合わせて戦うことで勝率が上がったりすることもあるから、その辺も考えてプレイできるようにしたい」）
// 文でつながる物：片方の結果をもう片方が使う（革命チェンジの元・墓地に送る→墓地から出す・「コストN以下の〜を手札などから出す」の出す先・名前で指しているカード）→ [[先, 後]]
export function links(L) {
  const out = [], put = (a, b) => a && b && a.n !== b.n && !out.some(([x, y]) => x === a.n && y === b.n) && out.push([a.n, b.n]), races = [...new Set(L.flatMap((x) => [x.c, ...(x.c.b || [])].flatMap((f) => f.r || [])))];
  const fits = (s, x) => { const lo = +((/コスト(\d+)以上/.exec(s) || [])[1] || 0), hi = +((/コスト(\d+)以下/.exec(s) || [])[1] || 99), rs = races.filter((r) => s.includes(r)), own = [x.c, ...(x.c.b || [])].flatMap((f) => f.r || []), k = cost(x.c); return isCre(x.c) && k >= lo && k <= hi && (!rs.length || rs.some((r) => own.some((o) => o.includes(r)))); };
  for (const x of L) {
    const e = txt(x.c), rc = /(?:革命チェンジ|S?侵略(?:ZERO)?)[::]([^\n]*)/.exec(e);
    if (rc) L.filter((y) => y !== x && fits(rc[1], y)).sort((a, b) => b.q - a.q || cost(a.c) - cost(b.c)).slice(0, 2).forEach((y) => put(y, x));
    L.filter((y) => y !== x && e.includes(`《${y.n}》`)).forEach((y) => put(x, y));
    for (const s of e.split(/[。\n]/)) if (/自分の(手札|マナゾーン|墓地|山札)[^。]*(から|の中から)[^。]*(出し|出す|召喚し)/.test(s) && /コスト\d+以下/.test(s)) L.filter((y) => y !== x && fits(s, y) && cost(y.c) >= 4).sort((a, b) => cost(b.c) - cost(a.c) || b.q - a.q).slice(0, 1).forEach((y) => put(x, y));
  }
  const mill = L.filter((x) => /山札の上から[^。]*墓地に置|自分の手札[^。]{0,16}捨て/.test(txt(x.c))).sort((a, b) => b.q - a.q)[0], back = L.filter((x) => /墓地から[^。]*(出|召喚)/.test(txt(x.c))).sort((a, b) => cost(b.c) - cost(a.c))[0];
  put(mill, back);
  return out;
}
// 記録から：両方使えた試合が、片方だけの試合のどちらよりも勝てている組 → [{ a（先）, b, z, order（先→後の順だった割合） }]。games の o：[[カード名, ターン]]（使った順）
export function pairsOf(names, games) {
  const m = (l) => l.reduce((s, g) => s + g.res, 0) / Math.max(1, l.length), out = [], has = names.map((n) => games.map((g) => g.used.includes(n)));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const both = games.filter((_, k) => has[i][k] && has[j][k]), x = games.filter((_, k) => has[i][k] && !has[j][k]), y = games.filter((_, k) => !has[i][k] && has[j][k]);
    if (both.length < 10 || x.length < 8 || y.length < 8) continue;
    const one = m(x) > m(y) ? x : y, z = (m(both) - m(one)) / Math.sqrt(0.22 / both.length + 0.22 / one.length);
    if (z < 1.3) continue;
    const od = both.map((g) => { const p = (n) => (g.o || []).findIndex((u) => u[0] === n); return p(names[i]) <= p(names[j]) ? 1 : 0; }), f = od.reduce((s, v) => s + v, 0) / od.length;
    out.push(f >= 0.5 ? { a: names[i], b: names[j], z, order: f } : { a: names[j], b: names[i], z, order: 1 - f });
  }
  return out.sort((p, q) => q.z - p.z);
}
// 組を方針に（目標ではなく候補の1つ＝o:1。毎番、先読みでほかの手と比べる）：両方を1枚ずつ残す・先のカードが出ていれば後のカードを探す（3枚目があれば一緒に）。いつも同じ順なら「先→後の順で使う」形も
const combo = (put, a, bs, order = 0) => {
  const ps = [...[a, ...bs].map((n) => ({ k: "spare", n, t: 1, o: 1 })), { k: "seek", n: a, l: bs, o: 1 }], id = [a, ...bs].join("＋");
  put(`組:${id}`, "組:" + id, ps);
  if (order >= 0.75 && bs.length === 1) put(`組の順:${id}`, "組:" + id, [...ps, { k: "after", n: bs[0], m: a, o: 1 }]);
};

// deck：[{ n, q, c }]、foes：[{ name, cards:[{ n, q, c }] }]、games：[{ won, res, used:[カード名] }]（ふつうに打った試合。res＝相手・先攻の分を引いた勝ち）
// 使えた試合でよく勝っているカード（相手・先攻の分を引いた勝ちの差の z）
const winZ = (games, n) => { const a = games.filter((g) => g.used.includes(n)), b = games.filter((g) => !g.used.includes(n)), m = (l) => l.reduce((s, g) => s + g.res, 0) / Math.max(1, l.length); return a.length >= 8 && b.length >= 8 ? (m(a) - m(b)) / Math.sqrt(0.22 / a.length + 0.22 / b.length) : 0; };
const axes = (L, games = []) => L.filter((x) => !isSpell(x.c) && x.q >= 2 && cost(x.c) >= 3).map((x) => ({ x, s: engine(x.c) * Math.min(x.q, 4) + 4 * winZ(games, x.n) })).sort((a, b) => b.s - a.s).slice(0, 5).map((y) => y.x);
// 狙い（自分が通す強い動き）：部品を1つずつでなく、そろって効くまとまりで作る。軸のカードを1体／2体立てる＋手放さない＋立っている間に伸ばす＋足りない決め手を探す。ほかに、墓地から大きく出す・早く詰める・じゃまをして止める
// 1つだけ選ぶ（同じ配りの勝ち抜き。plan-lib.mjs）→ [{ id, ps }]
export function aims(deck, foes, games = []) {
  const L = deck.filter((x) => x.c), out = [], cnt = (f) => L.reduce((a, x) => a + (f(x.c) ? x.q : 0), 0), ramp = cnt((c) => cardTags(c).boost) >= 6, shield = cnt((c) => /シールド化/.test(txt(c))) >= 6;
  const lk = links(L), ax = axes(L, games).slice(0, 4), B = draft(deck, foes, games);
  for (const [i, x] of ax.entries()) {
    // 決め手：記録でよく勝っているカード・軸と文でつながるカード（どちらも、軸でない物）
    const near = L.filter((y) => y !== x && y.q <= 3 && !ax.slice(0, 2).includes(y)).map((y) => ({ n: y.n, s: winZ(games, y.n) + (lk.some((p) => p.includes(x.n) && p.includes(y.n)) ? 1 : 0) })).filter((y) => y.s > 0.8).sort((a, b) => b.s - a.s).slice(0, 2).map((y) => y.n);
    for (const t of x.q >= 3 && i < 2 ? [2, 1] : x.q >= 4 ? [2] : [1]) out.push({ id: `${x.n}を${t}体`, ps: [{ k: "stand", n: x.n, t }, { k: "spare", n: x.n, t }, ...(ramp ? [{ k: "grow", n: x.n, t: 8 }] : []), ...(shield ? [{ k: "feed", n: x.n }] : []), ...(near.length ? [{ k: "seek", n: x.n, l: near }] : [])] });
  }
  const get = (g) => B.filter((b) => b.id.startsWith(g)).flatMap((b) => b.ps), gy = [...get("墓地から"), ...get("捨てる")], mt = get("メタ:");
  if (gy.length) out.push({ id: "墓地から大きく出す", ps: [...gy, ...(ax[0] ? [{ k: "stand", n: ax[0].n, t: 1 }] : [])] });
  if (mt.length > 1) out.push({ id: "相手に刺さるカードで止める", ps: mt });
  out.push({ id: "早く並べて詰める", ps: [...get("早出し:").slice(0, 3), { k: "press", m: "thin", t: 4 }] });
  return out.filter((b) => b.ps.length);
}
// 相手1つだけへの対処の案（plan-lib.mjs の foe）：平均では見えない「この相手にだけ効く動き」を探す。foe：相手のデッキ、games・tps：その相手との試合だけ
export function foeDraft(deck, foe, games = [], tps = []) {
  const L = deck.filter((x) => x.c), out = [], put = (id, ps) => ps.length && !out.some((b) => b.id === id) && out.push({ id, ps }), h = metaHits(L, foe.cards).cards, F = foe.cards.filter((x) => x.c);
  const rev = F.reduce((s, x) => s + ((swapOf(txt(x.c)) || {}).k === "rev" ? x.q : 0), 0), see = L.filter((x) => cost(x.c) <= 2 && /山札の上から\d+枚を(?:見|表向き)/.test(txt(x.c))).sort((a, b) => b.q - a.q).slice(0, 1).map((x) => x.n);
  // 相手の決め手を止めるカード：この番のうちに置いてから返す（先に安く見られるなら見る）
  const stop = L.filter((x) => !isSpell(x.c) && cost(x.c) <= 4).map((x) => ({ x, v: Math.max((h[x.n] || {}).hit || 0, rev >= 2 && stopSwap(txt(x.c)) ? 0.6 : 0, gatesOf(txt(x.c)).length ? (h[x.n] || {}).hit || 0 : 0) })).filter((y) => y.v >= 0.3).sort((a, b) => b.v - a.v).slice(0, 3).map((y) => y.x.n);
  const last = (n) => ({ k: "last", n, l: see.filter((m) => m !== n) });
  stop.forEach((n) => put(`止める:${n}`, [last(n), { k: "spare", n, t: 1 }]));
  if (stop.length > 1) put("止める物を重ねる", stop.slice(0, 2).flatMap((n) => [last(n), { k: "spare", n, t: 1 }]));
  aims(deck, [foe], games).slice(0, 4).forEach((b) => put(b.id, b.ps));
  draft(deck, [foe], games, tps).filter((b) => /^(分かれ目|早出し|構える|探す)/.test(b.id)).slice(0, 6).forEach((b) => put(b.id, b.ps.map(({ if: _, ...p }) => p)));
  put("早く詰める", [{ k: "race", t: 6 }]);
  put("詰めるのを待つ", [{ k: "hold", t: 5 }]);
  return out.slice(0, 12);
}
// tps：負けた試合の分かれ目で別の手を試した結果 [{ k:"u"（使う）|"c"（マナに置く）, over:選んだカード, alt:[{ to, d:勝つ見込みの差 }] }]
export function draft(deck, foes, games = [], tps = []) {
  const out = [], put = (id, g, ps) => ps.length && out.push({ id, g, ps }), L = deck.filter((x) => x.c), names = L.map((x) => x.n);
  const cnt = (f) => L.reduce((a, x) => a + (f(x.c) ? x.q : 0), 0);
  // ① 軸：いつも場に立てておくカード（1体・2体）と、手放さない枚数
  const ax = axes(L, games);
  ax.forEach((x, i) => {
    for (const t of x.q >= 3 && i < 3 ? [1, 2] : [1]) put(`軸${t}:${x.n}`, "軸:" + x.n, [{ k: "stand", n: x.n, t }, { k: "spare", n: x.n, t }]);
  });
  // ② 軸が立っている間に、マナを増やす・シールドを増やす
  if (cnt((c) => cardTags(c).boost) >= 6) ax.slice(0, 3).forEach((x) => put(`伸ばす:${x.n}`, "伸ばす", [{ k: "grow", n: x.n, t: 8 }]));
  if (cnt((c) => /シールド化/.test(txt(c))) >= 6) ax.slice(0, 2).forEach((x) => put(`盾:${x.n}`, "盾", [{ k: "feed", n: x.n }]));
  // ③ 枚数の少ない決め手：ふつうの試合で、使えた時によく勝ったカードを探しに行く
  const win = (n) => winZ(games, n);
  const rare = L.filter((x) => x.q <= 2 && !ax.slice(0, 3).includes(x)).map((x) => ({ n: x.n, z: win(x.n) })).filter((x) => x.z > 1).sort((a, b) => b.z - a.z);
  if (rare.length) ax.slice(0, 2).forEach((x) => put(`探す:${x.n}`, "探す", [{ k: "seek", n: x.n, l: rare.slice(0, 2).map((y) => y.n) }]));
  // ④ メタのカード：環境のどんな性質のデッキに刺さるかを文から計算し、その性質の相手に早く出す
  const F = foes.map((f) => ({ tr: foeTraits(f.cards), h: metaHits(L, f.cards).cards }));
  const mt = L.filter((x) => cost(x.c) <= 4 && classifyMeta(x.c).length).map((x) => {
    const best = TR.map((m) => { const a = F.filter((f) => f.tr[m] >= 0.5), b = F.filter((f) => !(f.tr[m] >= 0.5)), av = (l) => l.reduce((s, f) => s + ((f.h[x.n] || {}).hit || 0), 0) / Math.max(1, l.length); return a.length ? { m, hi: av(a), d: av(a) - (b.length ? av(b) : 0) } : { m, hi: 0, d: 0 }; }).sort((p, q) => q.hi + q.d - p.hi - p.d)[0];
    return { ...x, best };
  }).filter((x) => x.best.hi >= 0.15).sort((a, b) => b.best.hi - a.best.hi);
  mt.slice(0, 4).forEach((x) => put(`メタ:${x.n}`, "メタ:" + x.n, [{ k: "pref", n: x.n, m: x.best.m, t: 4 }]));
  // ⑤ 早い番から置いておくと働き続けるカード
  L.filter((x) => !isSpell(x.c) && x.q >= 3 && cost(x.c) <= 3 && !ax.slice(0, 3).includes(x)).sort((a, b) => engine(b.c) - engine(a.c)).slice(0, 3).forEach((x) => put(`早出し:${x.n}`, "早出し:" + x.n, [{ k: "go", n: x.n }]));
  // ⑥ 相手の番に手札から使うカードを1枚持っておく
  L.filter((x) => /ニンジャ・ストライク|S・バック|革命0トリガー/.test(txt(x.c))).slice(0, 2).forEach((x) => put(`構える:${x.n}`, "構える:" + x.n, [{ k: "spare", n: x.n, t: 1 }]));
  // ⑦ 墓地を使うデッキ：捨てる順・戻す順（大きい物から）
  const rev = cnt((c) => /墓地から/.test(txt(c))), dis = cnt((c) => /自分の手札[^。]{0,16}捨て/.test(txt(c))), big = L.filter((x) => isCre(x.c)).sort((a, b) => cost(b.c) - cost(a.c)).slice(0, 5).map((x) => x.n);
  if (rev >= 6 && big.length > 1) put("墓地から", "墓地から", [{ k: "pull", l: big }]);
  if (rev >= 6 && dis >= 4 && big.length > 1) put("捨てる", "捨てる", [{ k: "toss", l: big }]);
  // ⑧ 負けた試合の分かれ目：別の手のほうが、何度やっても良かったカード（先に使う）・マナに置かないほうが良かったカード（1枚残す）
  const sc = {}, note = (k, d) => { const e = (sc[k] = sc[k] || { n: 0, s: 0, q: 0 }); e.n++; e.s += d; e.q += d * d; };
  tps.forEach((x) => x.alt.forEach((a) => { if (x.k === "u") { if (a.to !== "-") note("u|" + a.to, a.d); } else if (x.over !== "-") note("c|" + x.over, a.d); }));
  Object.entries(sc).map(([k, e]) => ({ k: k[0], n: k.slice(2), z: e.s / Math.sqrt(e.q + 0.02), c: e.n })).filter((x) => x.c >= 4 && x.z > 1.2).sort((a, b) => b.z - a.z).slice(0, 5).forEach((x) => put(`分かれ目${x.k === "u" ? "使う" : "残す"}:${x.n}`, (x.k === "u" ? "早出し:" : "構える:") + x.n, [x.k === "u" ? { k: "go", n: x.n } : { k: "spare", n: x.n, t: 1 }]));
  // ⑨ 2〜3枚の組み合わせ：記録で強い組（3枚目は、2枚のどちらとも強い組になっているカード）と、文でつながる組
  const pr = pairsOf(names, games), top = pr.slice(0, 4), seen = new Set();
  top.forEach(({ a, b, order }) => {
    const third = names.find((n) => n !== a && n !== b && [a, b].every((x) => pr.some((p) => (p.a === x && p.b === n) || (p.a === n && p.b === x)))), key = [a, b, third].sort().join();
    if (seen.has(key)) return;
    seen.add(key), seen.add([a, b].sort().join()), combo(put, a, third ? [b, third] : [b], order);
  });
  const lk = links(L), wt = ([a, b]) => { const p = pr.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)), q = (n) => L.find((x) => x.n === n).q; return (p ? p.z * 3 : 0) + q(a) + q(b); };
  lk.sort((x, y) => wt(y) - wt(x)).filter(([a, b]) => !seen.has([a, b].sort().join())).slice(0, 4).forEach(([a, b]) => combo(put, a, [b], 1));
  // ⑩ 受けの薄い相手には早く詰める（いつから）
  for (const t of [4, 6]) put(`詰める${t}`, "詰める", [{ k: "press", m: "thin", t }]);
  return out.filter((b) => b.ps.every((p) => !p.n || names.includes(p.n)));
}

// ---- 効き目の見積もり：勝ち＝相手＋先攻＋束＋束×相手の性質。性質との掛け算を見るので、ある性質の相手にだけ効く束も分かる
export const newModel = (B, foes) => { const nt = TR.length, m = blr0(2 + foes.length, B.length * (1 + nt)); for (let i = 0; i < B.length * nt; i++) { const k = 2 + foes.length + B.length + i; m.A[k][k] = 260; } for (let i = 0; i < B.length; i++) { const k = 2 + foes.length + i; m.A[k][k] = 90; } return m; };
const mid = (foes) => TR.map((t) => foes.reduce((a, f) => a + f.tr[t], 0) / foes.length);
const row = (B, foes, f, first, on) => { const c = mid(foes); return [1, first ? 0.5 : -0.5, ...foes.map((x) => (x === f ? 1 : 0)), ...B.map((_, i) => (on.includes(i) ? 1 : 0)), ...B.flatMap((_, i) => TR.map((t, j) => (on.includes(i) ? f.tr[t] - c[j] : 0)))]; };
export const addGame = (m, B, foes, f, first, on, won) => blrAdd(m, row(B, foes, f, first, on), won);
const effOf = (v, B, foes, f) => { const c = mid(foes), nt = TR.length; return B.map((_, i) => v[i] + TR.reduce((a, t, j) => a + v[B.length + i * nt + j] * (f.tr[t] - c[j]), 0)); };
// 次の試合に入れる束：見込みからくじを引き、その相手に効きそうな物（同じ g は1つ・4つまで）。はじめの warm 試合は当てずっぽう
export function pick(m, B, foes, f, rnd, gs, warm = 200) {
  const e = m.k < warm ? B.map(() => rnd() - 0.6) : effOf(blrView(m).draw(gs), B, foes, f), used = new Set(), on = [];
  for (const [v, i] of e.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0])) if (v > 0 && on.length < 4 && !used.has(B[i].g)) used.add(B[i].g), on.push(i);
  return on;
}
const uniq = (l) => l.filter((p, i) => !l.some((q, j) => j < i && JSON.stringify(q) === JSON.stringify(p)));
// 狙いに、足す部品をつなぐ（同じ所の部品は狙いを先に。条件つき・候補は別の所として両方残す）
export const join = (aim, add) => { const k = (p) => [p.k, p.n || "", p.m || "", p.if || "", p.o || 0, (p.l || []).join()].join("|"), s = new Set(aim.map(k)); return [...aim, ...uniq(add).filter((p) => !s.has(k(p)))]; };
// 決める：束ごとに「いつも」「性質 m の相手だけ」「m でない相手だけ」のうち、環境の割合で重みをつけた得がいちばん大きい形。得が min に足りない束は入れない
export function decide(m, B, foes, { min = 0.012, max = 5 } = {}) {
  const v = blrView(m).mean, E = foes.map((f) => effOf(v, B, foes, f)), W = foes.map((f) => Math.max(1, f.rate || 1)), all = W.reduce((a, b) => a + b, 0);
  const L = B.map((b, i) => {
    const gain = (ok) => foes.reduce((a, f, j) => a + (ok(f) ? W[j] * E[j][i] : 0), 0) / all, l = [{ w: "", g: gain(() => true) }];
    for (const t of TR) for (const no of [0, 1]) { const ok = (f) => (f.tr[t] >= 0.5) !== !!no; if (foes.some(ok) && !foes.every(ok)) l.push({ w: (no ? "!" : "") + t, g: gain(ok) - 0.006 }); }
    const w = l.sort((a, b2) => b2.g - a.g)[0];
    return { i, id: b.id, g: b.g, gain: w.g, w: w.w, by: Object.fromEntries(foes.map((f, j) => [f.name, Math.round(E[j][i] * 1000) / 10])) };
  }).sort((a, b) => b.gain - a.gain);
  const used = new Set(), on = [];
  for (const x of L) if (x.gain >= min && on.length < max && !used.has(x.g)) used.add(x.g), on.push(x);
  return { on, all: L, c: uniq(on.flatMap((x) => B[x.i].ps.map((p) => ({ ...p, ...(x.w ? { if: x.w } : {}) })))) };
}
