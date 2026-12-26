// 決めた盤面から始める対戦（src/startScene.js・2026-12-26）：リプレイの途中の盤面・自分で並べた盤面が、そのとおりに並び、決着まで進むか
// 使い方：node tools/start-scene-test.mjs　／ N=6 対戦の数を増やす　／ ONLY=番号 その対戦だけ　／ ALL=12 途中から始める手の数
import { newPair } from "./headless/match.mjs";
import { DECKS } from "./headless/resume.mjs";
import { ROOT } from "./headless/hooks.mjs";
import { Side, openReplay } from "../src/cpuReplay.js";
import { sceneFromReplay, splitScene, sceneFromBoard, blankBoard, calmAt, turnsOf, turnsPoints } from "../src/startScene.js";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const keep = (P, k) => P.S[k].w.__dmlogKeep;
const dk = (d) => d.cards.map((x) => [x.n, x.q]);
let tn = 0;
const copy = (st) => ({ ...JSON.parse(JSON.stringify({ ...st, cards: undefined })), cards: Object.fromEntries(Object.entries(st.cards).map(([k, c]) => [k, { ...c }])) }); // 始めた時の形（後で中身が書きかわるので写す）
// 1つの対戦。scene：{ a, b }（job に入れる場面）。返り値に操作の記録
async function match(seed, a, b, scene = null, first = "a") {
  const P = await newPair(`s${++tn}`, { look: false });
  for (const k of ["a", "b"]) (P.S[k].w.__dmlogKeepTest = 1), (P.S[k].w.__histMax = 5000);
  let start = null;
  const snap = () => { if (scene && !start && ["a", "b"].every((k) => keep(P, k) && keep(P, k).hist && /この盤面から/.test(keep(P, k).hist.entries[0].label))) start = Object.fromEntries(["a", "b"].map((k) => [k, copy(keep(P, k).hist.entries[0].st)])); return false; };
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
const card = (st, id) => { const c = st.cards[id], o = {}; Object.keys(c).sort().forEach((k) => { if (!NOC.has(k) && c[k] != null && c[k] !== false && c[k] !== 0 && !(Array.isArray(c[k]) && !c[k].length)) o[k] = c[k]; }); return JSON.stringify(o); };
const NOS = new Set(["cards", "z", "rv", "rva", "reveal", "lookFrom", "lookUp", "opp", "win", "atkHold", "atk", "oppAtk", "evoMn", "swOut", "noRepl", "desGo", "stolen"]);
const dif = (t, s, full) => { // 本当の盤面と、作った盤面の違い
  const out = [];
  for (const z of ["hand", "battle", "mana", "shield", "grave", "abyss", "hyper", "gr"]) if (JSON.stringify(t.z[z] || []) !== JSON.stringify(s.z[z] || [])) out.push(`${z} ${JSON.stringify(t.z[z])}→${JSON.stringify(s.z[z])}`);
  if (t.z.deck.length !== s.z.deck.length) out.push(`山札 ${t.z.deck.length}→${s.z.deck.length}`);
  if ([...t.z.deck].sort().join() !== [...s.z.deck].sort().join()) out.push("山札の中身");
  for (const z of ["hand", "battle", "mana", "shield", "grave"]) t.z[z].forEach((id) => { if (!s.cards[id]) return; if (t.cards[id].n !== s.cards[id].n || !!t.cards[id].tap !== !!s.cards[id].tap || (full && card(t, id) !== card(s, id))) out.push(`${z}:${t.cards[id].n} ${card(t, id)}→${card(s, id)}`); });
  if (t.turn !== s.turn) out.push(`番 ${t.turn}→${s.turn}`);
  if (full) for (const k in t) if (!NOS.has(k) && t[k] != null && t[k] !== false && !(Array.isArray(t[k]) && !t[k].length) && JSON.stringify(t[k]) !== JSON.stringify(s[k])) out.push(`${k} ${JSON.stringify(t[k]).slice(0, 80)}→${JSON.stringify(s[k] === undefined ? null : s[k]).slice(0, 80)}`);
  return out;
};
const m0 = { id: "t", first: 1, me: "A", cpu: "B" };
const jobs = (sc) => { const s = splitScene(sc); return { a: { side: s.side, first: s.first, mine: s.mine, ...(s.begin ? { begin: 1 } : {}) }, b: s.job }; };
const pairs = [[3, 0, 1], [8, 4, 5], [5, 3, 6], [7, 2, 7], [11, 8, 0], [13, 1, 4]].filter((_, i) => (process.env.ONLY ? +process.env.ONLY === i : i < +(process.env.N || 3)));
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
console.log(ng ? `NG ${ng}` : "全部 OK");
process.exit(ng ? 1 : 0);
