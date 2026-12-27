// 手順を探す道具（画面なし）：決めた盤面から自分の1ターンを、判断を外から選んで何度も打つ（SoloPlay.jsx の drv）。
import { newPair } from "../headless/match.mjs";
import { stageBoth, put } from "../../src/headless/stage.js";
import { gameView } from "../../src/headless/feat.js";
import { winOf } from "../../src/cpuValue.js";
import { REAL_VALUE } from "../../src/realValue.js";
import { rng } from "../../src/headless/rng.js";
let P = null;
// 使うカードを選ぶ時の盤面の形（くり返しを見つける）
const feat = (s) => { const nm = (z) => s.z[z].map((i) => s.cards[i].n).sort(); return { hand: nm("hand"), mana: nm("mana"), free: s.z.mana.filter((i) => !s.cards[i].tap).length, bt: s.z.battle.map((i) => [s.cards[i].n, (s.cards[i].under || []).map((u) => (s.cards[u] || {}).n).sort().join("+")].join("|")).sort(), deck: s.z.deck.length, grave: s.z.grave.length }; };
// pos：{ rows, deckName, q（SoloPlay の記録の形 { st, once, r, opp }）か me（場面集の形 stage.js の put）, opp, odeck:[{n,q}] }
// pick(k, toks, st, i)：0＝ふつうの判断。depth：何回番が変わるまで打つか（1＝自分の番の終わり）。→ { v（勝つ見込み）, win, tr:[[k, 選んだ札, 何番目]], end:{…} }
export async function roll(pos, { pick, seed = 1, depth = 1, flags = {}, storage = {}, wall = 20, max = 0 }) {
  P = P || (await newPair("h", { look: false }));
  const tr = [], rnd = rng(seed * 7919 + 3); let on = 0, t0 = 0, v = null, end = null, cut = 0;
  const store = { dmlog_cpu_flags: flags, ...storage };
  const see = (Q) => { const s = Q.S.a.w.__dmlogCpuNow().st, o = Q.S.b.w.__dmlogCpuNow().st, nm = (z) => s.z[z].map((i) => s.cards[i].n); return { mana: nm("mana"), hand: nm("hand"), battle: s.z.battle.map((i) => [s.cards[i].n, (s.cards[i].under || []).length]), deck: s.z.deck.length, sh: s.z.shield.length, osh: o.z.shield.length, odeck: o.z.deck.length, ob: o.z.battle.length, oh: o.z.hand.length }; };
  const r = await P.play({
    seed: seed * 104729, first: "a", guide: false, maxTurn: 200, maxWall: wall, a: { name: "探す側", cards: pos.rows, storage: store }, b: { name: "相手", cards: pos.odeck, storage: store },
    onStep(Q) {
      const wa = Q.S.a.w, wb = Q.S.b.w;
      if (!wa.__dmlogCpuNow || !wb.__dmlogCpuNow) return false;
      if (!on) {
        const x = wa.__dmlogCpuNow();
        if (!(x.me && x.st.turn === 1 && !x.busy && x.st.z.hand.length)) return false;
        const f = (w) => (n) => Q.S[w].e.findCard(Q.S[w].e.cardsNow(), n);
        const q = pos.q ? { ...pos.q, opp: pos.q.opp || pos.opp } : { st: put(JSON.parse(JSON.stringify(x.st)), f("a"), pos.me), opp: pos.opp, once: [], r: { turn: pos.me.turn, charged: false, used: [], tried: [] } };
        stageBoth(wa, wb, { ...q, k: "z", ids: [0] }, 0, rnd, f("b"));
        delete wa.__dmlogSim;
        wa.__dmlogDrive = (k, toks, st) => { if (Q.turnOf() !== t0 && on > 1) return 0; const j = pick && toks.length > 1 && tr.length < 400 ? pick(k, toks, st, tr.length) || 0 : 0; tr.push([k, toks[j], j, toks, k === "u" ? feat(st) : null]); if (max && tr.length >= max) cut = 1; return j; };
        on = 1; t0 = Q.turnOf(); on = 2;
        return false;
      }
      if (cut) { end = see(Q); return true; } // 途中で切る（手順の続きを探す時）
      if (Q.turnOf() - t0 >= depth) { v = winOf(REAL_VALUE, gameView(Q, "a"), 0); end = see(Q); return true; }
      return false;
    },
  });
  if (P.S.a.w) delete P.S.a.w.__dmlogDrive;
  if (v == null && r.why === "決着") { v = r.win === "a" ? 1 : 0; try { end = see(P); } catch { /* なし */ } }
  return { v, win: r.why === "決着" ? r.win === "a" : null, why: r.why, tr, end, errs: r.errs.length, sec: r.sec, lab: r.lab, kit: ((P.S.a.w.__dmlogCpuLoopKit || P.kit || {}).log || []).slice(0, 40) };
}
// 決めた手順（札の並び）をなぞる：次の札が選べる時に選び、選べなければふつうの判断
export const follow = (script) => { let i = 0; return (k, toks) => { while (i < script.length && script[i][0] !== k && 0) i++; const s = script[i]; if (!s || s[0] !== k) return 0; const j = toks.indexOf(s[1]); i++; return Math.max(0, j); }; };

// 同じ対戦の中で盤面を置き直しながら、1枚使うごとに枝を広げる（1枚あたり、対戦を始め直すより何倍も速い）。
// want(node)：次に広げる枝を返す { node, c（使う札の番号）, f:[そのあとの選択の番号…] } か null（終わり）。got(枝, 結果)：結果＝{ toks（次に使える札）, fs:[[種類, 選んだ番号, 札の一覧]…], snap, feat } か { bad:理由 }
const follow1 = (job, toks) => { for (let i = job.at || 0; i < job.ft.length; i++) { const j = toks.indexOf(job.ft[i]); if (j >= 0) return (job.at = i + 1), j; } return 0; }; // 手順の札の並びを、順番を保って当てはめる（使う場所がちがうと、聞かれる選択の数が変わる）
export async function explore(pos, { want, got, seed = 1, flags = {}, wall = 300, root = 0 }) {
  P = P || (await newPair("h", { look: false }));
  const store = { dmlog_cpu_flags: flags }, rnd = rng(seed * 7919 + 3), cl = (x) => JSON.parse(JSON.stringify(x));
  let ph = 0, job = null, fs = [], at = 0, turn0 = 0, res = null, over = false, out = null;
  const r = await P.play({
    seed: seed * 104729, first: "a", guide: false, maxTurn: 200, maxWall: wall, a: { name: "探す側", cards: pos.rows, storage: store }, b: { name: "相手", cards: pos.odeck, storage: store },
    onStep(Q) {
      const wa = Q.S.a.w, wb = Q.S.b.w;
      if (!wa.__dmlogCpuNow || !wb.__dmlogCpuNow) return false;
      if (ph === 0) {
        const x = wa.__dmlogCpuNow();
        if (!(x.me && x.st.turn === 1 && !x.busy && x.st.z.hand.length)) return false;
        const f = (w) => (n) => Q.S[w].e.findCard(Q.S[w].e.cardsNow(), n), q = pos.q ? { ...pos.q, opp: pos.q.opp || pos.opp } : { st: put(cl(x.st), f("a"), pos.me), opp: pos.opp, once: [], r: { turn: pos.me.turn, charged: false, used: [], tried: [] } };
        stageBoth(wa, wb, { ...q, k: "z", ids: [0] }, 0, rnd, f("b"));
        delete wa.__dmlogSim;
        wa.__dmlogDrive = (k, toks, st, C) => {
          if (Q.turnOf() !== turn0) { over = true; return 0; }
          if (k === "c") {
            if (root >= 0) return Math.min(root, toks.length - 1);
            if (job && job.c != null) return job.c;
            if (!res) res = { charge: toks.slice(), fs, feat: feat(st), toks: [], snap: { a: cl(st), b: cl(wb.__dmlogCpuNow().st), once: C.once, r: C.r } }; // マナに置く札も枝にする
            return -1;
          }
          if (k === "u") {
            if (job && !job.used && job.c == null) { job.used = 1; const j = toks.includes(job.t) || !job.ft ? toks.indexOf(job.t) : toks.findIndex((x) => x.slice(2) === job.t.slice(2)); if (j < 0 || job.t === "-") { res = { bad: "使えない" }; return -1; } return j; }
            if (!res) res = { toks: toks.slice(), fs, feat: feat(st), snap: { a: cl(st), b: cl(wb.__dmlogCpuNow().st), once: C.once, r: C.r } };
            return -1;
          }
          if (k === "f" || k === "t") { const j = job && job.ft ? follow1(job, toks) : job && job.f ? job.f[fs.length] || 0 : 0, i = Math.min(j, toks.length - 1); fs.push([k, i, toks.slice()]); return i; }
          return 0;
        };
        ph = 1; turn0 = Q.turnOf(); at = Q.C.now;
        return false;
      }
      if (over) { out = "番が終わった"; return true; }
      if (!res && Q.C.now - at > 25000) res = { bad: "進まない" };
      if (res) {
        got(job, res); res = null; fs = []; Q.kit.act = (Q.kit.act || 0) + 1; // 進んでいる印
        const w = want();
        if (!w) { out = "おわり"; return true; }
        job = { ...w, used: 0 };
        wb.__dmlogCpuLoad(cl(w.node.snap.b)); wa.__dmlogCpuLoad(cl(w.node.snap.a), { once: w.node.snap.once, r: cl(w.node.snap.r), fx: { fx: null } });
        at = Q.C.now;
      }
      return false;
    },
  });
  delete P.S.a.w.__dmlogDrive;
  return out || r.why;
}
