// 決めた盤面から始める対戦（src/startScene.js・2026-12-26）：リプレイの途中の盤面・自分で並べた盤面が、そのとおりに並び、決着まで進むか
// 使い方：node tools/start-scene-test.mjs　／ N=6 もとにする対戦の数（ふだんは1）　／ ONLY=番号 その対戦だけ　／ ALL=12 途中から始める手の数
import { newPair } from "./headless/match.mjs";
import { DECKS } from "./headless/resume.mjs";
import { ROOT } from "./headless/hooks.mjs";
import { Side, SnapSide, openReplay } from "../src/cpuReplay.js";
import { sceneFromReplay, splitScene, sceneFromBoard, blankBoard, calmAt, calmBefore, seenNames, deckFit, turnsOf, turnsPoints } from "../src/startScene.js";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const keep = (P, k) => P.S[k].w.__dmlogKeep;
const dk = (d) => d.cards.map((x) => [x.n, x.q]);
let tn = 0;
const copy = (st) => ({ ...JSON.parse(JSON.stringify({ ...st, cards: undefined })), cards: Object.fromEntries(Object.entries(st.cards).map(([k, c]) => [k, { ...c }])) }); // 始めた時の形（後で中身が書きかわるので写す）
// 1つの対戦。scene：{ a, b }（job に入れる場面）。返り値に操作の記録
async function match(seed, a, b, scene = null, first = "a", foe = null) {
  const P = await newPair(`s${++tn}`, { look: false });
  for (const k of ["a", "b"]) (P.S[k].w.__dmlogKeepTest = 1), (P.S[k].w.__histMax = 5000);
  let start = null;
  const snap = () => { const rm = foe && P.room(); if (rm && rm.snap) foe.read(typeof rm.snap.p2 === "string" ? JSON.parse(rm.snap.p2) : rm.snap.p2, P.C.now + 1); if (scene && !start && ["a", "b"].every((k) => keep(P, k) && keep(P, k).hist && /この盤面から/.test(keep(P, k).hist.entries[0].label))) start = Object.fromEntries(["a", "b"].map((k) => [k, copy(keep(P, k).hist.entries[0].st)])); return false; };
  const r = await P.play({ seed, first, guide: false, a: { ...a, ...(scene ? { scene: scene.a } : {}) }, b: { ...b, ...(scene ? { scene: scene.b } : {}) }, onStep: snap, maxTurn: 60, maxWall: 200 });
  if (process.env.DBG) for (const k of ["a", "b"]) keep(P, k).hist.entries.forEach((e, i) => console.log(k, i, e.turn, ["fxB", "pdB", "taB"].map((q) => (e[q] && !(Array.isArray(e[q]) && !e[q].length) ? q + ":" + JSON.stringify(q === "pdB" ? e[q].map((z) => [z.name, z.kind, z.key, z.st, (z.steps || []).length, Object.keys(z).join()]) : q === "fxB" ? { n: e[q].name, s: (e[q].steps || []).length, w: (e[q].wait || []).length, i: e[q].i, st: e[q].settle } : 1) : "")).join(" "), e.st.atk ? "atk" : "", e.st.oppAtk ? "oa" : "", e.label.slice(0, 70)));
  return { r, start, hist: Object.fromEntries(["a", "b"].map((k) => [k, keep(P, k).hist])), P };
}
const replayOf = (x, a, b, old = false) => {
  const names = [], no = (n) => { let k = names.indexOf(n); if (k < 0) k = names.push(n) - 1; return k; };
  const S = ["a", "b"].map((k) => { const s = new Side(no); s.read(x.hist[k]); return s.lines.map((l) => JSON.parse(l)); });
  if (process.env.SIZE && !old) console.log("大きさ", JSON.stringify(S).length, "前の版", JSON.stringify(S, (k, v) => (k === "q" || k === "x" || k === "b" ? undefined : v)).length);
  if (old) S.flat().forEach((l) => { delete l.b; delete l.q; delete l.x; }); // 前の版で残したリプレイ
  return openReplay(JSON.stringify({ v: 1, names, th: [], dk: { me: dk(a), cpu: dk(b) }, a: S[0], b: S[1] }));
};
const NOC = new Set(["c", "hp", "btAt", "art", "xGids", "wasU", "shPick"]);
const thinJ = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && typeof x.n === "string" && typeof x.t === "string" && "k" in x ? { $c: x.n } : x)); // カードの中身は、リプレイには名前だけ残る（atkLC：攻撃し始めた時の姿）
const card = (st, id) => { const c = st.cards[id], o = {}; Object.keys(c).sort().forEach((k) => { if (!NOC.has(k) && c[k] != null && c[k] !== false && c[k] !== 0 && !(Array.isArray(c[k]) && !c[k].length)) o[k] = c[k]; }); return JSON.stringify(o); };
const NOS = new Set(["kh", "kd", "khIn", /* 見えた手札の覚え：リプレイには残さない（cpuReplay.js の XNO） */ "cards", "z", "rv", "rva", "reveal", "lookFrom", "lookUp", "opp", "win", "atkHold", "atk", "oppAtk", "evoMn", "swOut", "noRepl", "desGo", "stolen"]);
const dif = (t, s, full) => { // 本当の盤面と、作った盤面の違い
  const out = [];
  for (const z of ["hand", "battle", "mana", "shield", "grave", "abyss", "hyper", "gr"]) if (JSON.stringify(t.z[z] || []) !== JSON.stringify(s.z[z] || [])) out.push(`${z} ${JSON.stringify(t.z[z])}→${JSON.stringify(s.z[z])}`);
  if (t.z.deck.length !== s.z.deck.length) out.push(`山札 ${t.z.deck.length}→${s.z.deck.length}`);
  if ([...t.z.deck].sort().join() !== [...s.z.deck].sort().join()) out.push("山札の中身");
  for (const z of ["hand", "battle", "mana", "shield", "grave"]) t.z[z].forEach((id) => { if (!s.cards[id]) return; if (t.cards[id].n !== s.cards[id].n || !!t.cards[id].tap !== !!s.cards[id].tap || (full && card(t, id) !== card(s, id))) out.push(`${z}:${t.cards[id].n} ${card(t, id)}→${card(s, id)}`); });
  if (t.turn !== s.turn) out.push(`番 ${t.turn}→${s.turn}`);
  if (full) for (const k in t) if (!NOS.has(k) && t[k] != null && t[k] !== false && !(Array.isArray(t[k]) && !t[k].length) && thinJ(t[k]) !== thinJ(s[k])) out.push(`${k} ${JSON.stringify(t[k]).slice(0, 80)}→${JSON.stringify(s[k] === undefined ? null : s[k]).slice(0, 80)}`);
  return out;
};
const m0 = { id: "t", first: 1, me: "A", cpu: "B" };
const jobs = (sc) => { const s = splitScene(sc); return { a: { side: s.side, first: s.first, mine: s.mine, ...(s.begin ? { begin: 1 } : {}) }, b: s.job }; };
const pairs = [[3, 0, 1], [8, 4, 5], [5, 3, 6], [7, 2, 7], [11, 8, 0], [13, 1, 4]].filter((_, i) => (process.env.ONLY ? +process.env.ONLY === i : i < +(process.env.N ?? 1)));
for (const [seed, i, j] of pairs) {
  const a = DECKS[i], b = DECKS[j], x = await match(seed, a, b), nm = `${a.name}×${b.name}`;
  if (x.r.why !== "決着") { ok(`${nm} もとの対戦`, false, x.r.why); continue; }
  for (const old of process.env.ALL ? [false] : [false, true]) {
    const R = replayOf(x, a, b, old), m = { ...m0, end: { win: x.r.win === "a" } };
    const calm = R.steps.map((_, k) => k).filter((k) => calmAt(R, m, k));
    if (!old) ok(`${nm} 始められる手がある（${calm.length}/${R.steps.length}）`, calm.length > R.steps.length / 4);
    const pick = process.env.ALL ? Array.from({ length: Math.min(calm.length, +process.env.ALL) }, (_, q) => calm[Math.floor((q * calm.length) / +process.env.ALL)]) : [0.3, 0.6, 0.9].map((q) => calm[Math.floor(calm.length * q)]);
    let bad = [], n = 0;
    for (const k of pick) {
      const g = sceneFromReplay(R, m, k), s = R.steps[k], t = { a: x.hist.a.entries[s.ia].st, b: x.hist.b.entries[s.ib].st };
      if (!g || !g.sc || g.k !== k) { bad.push(`手${k} 作れない`); continue; }
      const y = await match(seed + 100 + k, a, b, jobs(g.sc), "a");
      n++;
      if (!y.start) { bad.push(`手${k} 始まらない ${y.r.why} ${JSON.stringify(y.r.errs.slice(0, 1))}`); continue; }
      const d = [...dif(t.a, y.start.a, !old).map((q) => "自分 " + q), ...dif(t.b, y.start.b, !old).map((q) => "CPU " + q)];
      if (d.length) bad.push(`手${k}（${s.l.slice(0, 30)}）${d.slice(0, 4).join(" ／ ")}`);
      if (y.r.why !== "決着" || y.r.errs.length) bad.push(`手${k} ${y.r.why} T${y.r.turn} ${JSON.stringify(y.r.errs.slice(0, 1)).slice(0, 300)}`);
      const l = y.hist.a.entries.concat(y.hist.b.entries).slice(0, 0); void l;
      // 始めたとたんに、効果が勝手に働かない（最初の操作の前に、効果の行が入らない）
      for (const q of ["a", "b"]) { const e = y.hist[q].entries.slice(1, 3).map((z) => z.label); if (/^盤面がそろった/.test(e[0]) && /^(?:効果|《[^》]+》の効果|状況起因|相手の処理)/.test(e[1] || "")) bad.push(`手${k} ${q} 始めに効果：${e[1]}`); }
    }
    ok(`${nm}${old ? "（前の版のリプレイ）" : ""} 途中から ${n}回：盤面が同じ・決着`, !bad.length, "\n   " + bad.slice(0, 12).join("\n   "));
  }
}
// ---- 自分で並べた盤面 ----
{
  let u = 0;
  const C = (n, o = {}) => ({ id: `b${++u}`, n, ...o }), dd = (d, more = []) => ({ id: d.name, name: d.name, cards: [...dk(d), ...more] });
  const board = (a, b, who, first, n, f) => { const x = blankBoard(a, b), t = turnsOf(who, first, n); Object.assign(x, { id: "x", who, first }); x.me.turn = t.me; x.cpu.turn = t.cpu; f(x); return x; };
  const KD = "禁断 ～封印されしX～", Z = "創世竜 Drache der'Zen";
  const L = [
    ["進化：赤い進化獣を重ねて、引いたあとから", DECKS[1], DECKS[0], board(dd(DECKS[1]), dd(DECKS[0]), "me", "me", 5, (x) => {
      x.me.battle = [C("轟く邪道 レッドゾーン", { un: [C("キャディ・ビートル"), C("ハンプティ・ルピア")] }), C("世界のY チャクラ・デル・フィン", { sick: 1, tap: true })]; x.me.chg = 1;
      x.cpu.battle = [C("メラベンチャー・ザ・ジョニー")]; x.cpu.shield = [C("にやにYAH", { up: true })]; x.cpu.fill.shield = 2;
    }), (s, t) => { const r = s.z.battle.map((i) => s.cards[i]); return r[0].under.length === 2 && s.cards[r[0].under[0]].n === "キャディ・ビートル" && r[1].bt === 5 && r[1].tap && s.turn === 5 && !s.ended && s.chg.n === 1 && t.turn === 4 && t.ended && t.z.shield.length === 3 && t.cards[t.z.shield[0]].up; }, (e) => { const l = e.slice(0, e.findIndex((x) => /^5ターン目を終了/.test(x)) + 1 || undefined); return !l.some((x) => /を手札からマナゾーンへ/.test(x)); }],
    ["封印：禁断を封印つきで、相手の番の始めから", { ...DECKS[1], cards: [...DECKS[1].cards, { n: KD, q: 1 }] }, DECKS[4], board(dd(DECKS[1], [[KD, 1]]), dd(DECKS[4]), "cpu", "me", 4, (x) => {
      x.begin = 1; x.me.battle = [C(KD, { seal: 3 }), C("キャディ・ビートル", { seal: 1 })]; x.cpu.top = [C(dk(DECKS[4])[0][0])];
    }), (s, t) => { const r = s.z.battle.map((i) => s.cards[i]); return r[0].kndn && r[0].seal.length === 3 && r[1].seal.length === 1 && r[0].seal.every((i) => !s.z.deck.includes(i) && !s.cards[i].up) && t.turn === 3 && t.ended && s.turn === 4 && s.ended && t.cards[t.z.deck[0]].n === dk(DECKS[4])[0][0]; }],
    ["禁断はデッキにあれば、置かなくても封印6つで置く", { ...DECKS[1], cards: [...DECKS[1].cards, { n: KD, q: 1 }] }, DECKS[0], board(dd(DECKS[1], [[KD, 1]]), dd(DECKS[0]), "me", "cpu", 2, () => {}), (s) => { const k = s.z.battle.map((i) => s.cards[i]).find((c) => c.n.normalize("NFKC") === KD.normalize("NFKC")); return !!k && k.kndn && k.seal.length === 6; }],
    ["ループの準備：創世竜と部品を並べる（相手は何もしない）", DECKS[2], DECKS[0], board(dd(DECKS[2]), dd(DECKS[0]), "me", "me", 6, (x) => {
      x.idle = 1; x.me.battle = [C(Z, { un: [C("トラップの地版")] }), C(Z)]; x.me.hand = [C("アルカディア・スパーク")]; x.me.fill.hand = 1; x.me.fill.mana = 2;
      x.me.mana = ["轟廻！グランドスラム・スコーピオン", "轟廻！グランドスラム・スコーピオン", "アトランティスの海幻", "トラップの地版"].map((n) => C(n)); x.me.grave = [C("地龍神の魔陣")];
    }), (s) => s.z.mana.length === 6 && s.z.battle.length === 2 && s.z.hand.length === 2 && s.z.grave.length === 1, (e, f) => !f.some((l) => /で(?:相手プレイヤーを攻撃|とどめ)|を手札からマナ|を使う（/.test(l))],
  ];
  for (const [t, a, b, bd, chk, log] of L) {
    const y = await match(31, a, b, jobs(sceneFromBoard(bd)), bd.first === "me" ? "a" : "b"), lab = (k) => y.hist[k].entries.map((e) => e.label);
    const idle = bd.idle && y.r.why === "終わらない"; // 相手が何もしないなら、いつかは山札切れ
    ok(`${t}：並ぶ`, y.start && chk(y.start.a, y.start.b), y.start && JSON.stringify([y.start.a.z, y.start.a.turn, y.start.b.turn, y.start.b.ended]).slice(0, 600));
    ok(`${t}：始めに効果が働かない`, !["a", "b"].some((k) => /^(?:効果|《[^》]+》の効果|状況起因|相手の処理)/.test(lab(k)[2] || "")), JSON.stringify([lab("a").slice(0, 4), lab("b").slice(0, 4)]));
    ok(`${t}：決着まで進む（${y.r.why} ${y.r.reason || ""} ${y.r.turn}番）`, (y.r.why === "決着" || idle) && !y.r.errs.length, JSON.stringify(y.r.errs.slice(0, 1)).slice(0, 400));
    if (log) ok(`${t}：動き`, log(lab("a"), lab("b")), JSON.stringify(lab("b").slice(0, 12)));
  }
}
// ---- 人との対戦のリプレイから（相手の見えないカードは、選んだデッキから入れる） ----
if (!process.env.ALL) {
  const a = DECKS[1], b = DECKS[4], names = [], no = (n) => { let k = names.indexOf(n); if (k < 0) k = names.push(n) - 1; return k; };
  const foe = new SnapSide(no), x = await match(8, a, b, null, "a", foe), A = new Side(no, [], true);
  A.read(x.hist.a);
  const a0 = x.hist.a.entries[0].at || 0, shift = (l, f) => l.map((t) => { const o = JSON.parse(t); if (o.a) o.a = f(o.a); return o; });
  const t0 = Math.min(...A.lines.map((t) => JSON.parse(t).a || Infinity)), f0 = Math.min(...foe.lines.map((t) => JSON.parse(t).a || Infinity)); void a0;
  const R = openReplay(JSON.stringify({ v: 1, names, dk: { me: [...dk(a)].sort((p, q) => (p[0] < q[0] ? -1 : 1)) }, a: shift(A.lines, (v) => v - t0 + f0), b: shift(foe.lines, (v) => v) }));
  const m = { ...m0, vs: 1, end: { win: true } }, calm = R.steps.map((_, k) => k).filter((k) => calmAt(R, m, k));
  ok(`人との対戦：始められる手がある（${calm.length}/${R.steps.length}）`, calm.length > 10);
  const bad = [];
  for (const q of [0.35, 0.6, 0.85]) {
    const k = calm[Math.floor(calm.length * q)], no2 = sceneFromReplay(R, m, k);
    if (!no2.need || no2.need.me || !no2.need.cpu) bad.push(`手${k} 相手のデッキだけ聞く ${JSON.stringify(no2.need)}`);
    const seen = seenNames(R, m, k), fit = DECKS.map((d) => deckFit(d.cards, seen));
    if (Math.max(...fit) !== fit[4]) bad.push(`手${k} 似ているデッキ ${fit}`);
    const g = sceneFromReplay(R, m, k, { cpu: { name: b.name, cards: dk(b) } }), y = await match(50 + k, a, b, jobs(g.sc)), s = R.steps[k];
    if (!y.start) { bad.push(`手${k} 始まらない`); continue; }
    const S = y.start.b, T = y.start.a;
    if (S.z.hand.length !== s.b.z.hand.length || S.z.deck.length !== s.b.d || S.z.shield.length !== s.b.z.shield.length || S.z.battle.length !== s.b.z.battle.length || T.z.shield.length !== s.a.z.shield.length || T.z.deck.length !== s.a.d) bad.push(`手${k} 枚数が違う ${[S.z.hand.length, s.b.z.hand.length, S.z.deck.length, s.b.d, T.z.deck.length, s.a.d]}`);
    const cnt = {}; Object.values(S.cards).forEach((c) => (cnt[c.n] = (cnt[c.n] || 0) + 1));
    b.cards.forEach((c) => { if ((cnt[c.n] || 0) > c.q) bad.push(`手${k} ${c.n} が${cnt[c.n]}枚`); });
    if (y.r.why !== "決着" || y.r.errs.length) bad.push(`手${k} ${y.r.why} ${JSON.stringify(y.r.errs.slice(0, 1)).slice(0, 300)}`);
    if (!g.sc.guess) bad.push("予想の印がない");
  }
  ok("人との対戦：途中から3回、枚数が合って決着まで", !bad.length, bad.slice(0, 6).join(" ／ "));
  void calmBefore;
}
// ---- 分かれ目 ----
{
  const th = (i, r, k = "use") => ({ l: "手" + i, t: i, th: [[i, i, k, "", [["A", r], ["B", 10]], "A", 0]] }), R = { steps: [th(1, 50), { l: "", t: 1, th: [] }, th(2, 52), th(3, 30), th(4, 71), th(5, 70, "aim")] };
  const p = turnsPoints(R);
  ok("分かれ目：大きく動いた手だけ、前後の数字つき", JSON.stringify(p.map((x) => [x.i, x.from, x.to])) === "[[3,52,30],[4,30,71]]", JSON.stringify(p));
  ok("分かれ目：見込みがない対戦では出ない", turnsPoints({ steps: [{ th: [] }, { th: [] }] }).length === 0);
}
console.log(ng ? `NG ${ng}` : "全部 OK");
process.exit(ng ? 1 : 0);
