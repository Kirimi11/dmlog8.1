// 自己対戦で鍛えるCPU（担当 cpurl→cpureal。持ち主だけ。2026-12-22〜）の画面側。12-24 から本物のカード処理で戦わせる（前は cpuSim.js の簡単な対戦で、
// そこで勝ち越した考え方が本物の対戦では差にならなかった）。勝ち越した考え方は「改善の提案」に結果をつけて見せる。自動では入れない。
import { deviceDecks } from "./cpuLearnBg.js";
import { VALUE_KEY, cleanValue } from "./cpuValue.js";
import { cpuFlags } from "./cpuFlags.js";
import { loadRev, saveRev, pickScene, noteSeen, tryKey, judgeTry, addTry, afterGame, addLog, logLine, pruneRev, revProposal, cardNames } from "./cpuSelfReview.js";
import { savedFixes, fixText, sitText, actText } from "./cpuFix.js";
import { envDecks, selfPair } from "./cpuSelfDecks.js";
import { propose } from "./cpuPropose.js";
import { selfHeld, watchTouch } from "./cpuQuiet.js";
import { selfNowSet, selfNowReset } from "./selfNow.js"; // 「自己対戦中」の表示

export const SELF_EV = "dmlog-cpu-self";
const st = { run: false, stop: false, why: "", ac: null };
export const selfState = () => ({ run: st.run, why: st.why });
const emit = () => {
  try {
    window.dispatchEvent(new Event(SELF_EV));
  } catch {
    // ignore
  }
};
export function savedValue() {
  try {
    const j = JSON.parse(localStorage.getItem(VALUE_KEY) || "null");
    return j && cleanValue(j.m) ? { ...j, m: cleanValue(j.m) } : null;
  } catch {
    return null;
  }
}
// この端末のCPUが使う形勢の判断（勝ち越した時だけ）
export function activeValue() {
  const s = savedValue();
  return s && s.on ? s.m : null;
}
export function setValueOn(on) {
  const s = savedValue();
  if (!s) return false;
  localStorage.setItem(VALUE_KEY, JSON.stringify({ ...s, on: !!on }));
  emit();
  return !!on;
}
// 自己対戦（2026-12-27 ユーザー「一戦ごとに対戦を振り返って…改善した手で試合をするというのを繰り返す」「環境デッキを中心に」）：
// 本物のカード処理（build/buildReal.js の realGame）で、「直しをためるCPU」と「直す前（今）のCPU」を戦わせ、1戦ごとに負けた側の迷った場面を打ち直して、
// 良くなる手を次の試合から使う（しくみ・決め方は cpuSelfReview.js）。デッキは cpuSelfDecks.js（8割は環境デッキどうし、2割は本人のデッキ 対 環境デッキ）。
// 画面が隠れている間・デッキや対戦の画面を開いている間は休む。Gemini は使わない
const busyWhy = () => (document.hidden ? "hidden" : window.__dmlogScreen === "deck" || window.__dmlogCsBusy || window.__dmlogRealBusy ? "match" : "");
// 12-27（電池）：スマホ・タブレットでは、1試合ごとに同じ長さだけ休み（長くて REST_MAX）、始めて RUN_MAX たったら自動で止まる。パソコンは前のまま
export const REST_MAX = 60 * 1000, RUN_MAX = 30 * 60 * 1000;
export const onPhone = () => { try { return matchMedia("(pointer: coarse)").matches; } catch { return false; } };
export const restFor = (ms) => Math.max(5000, Math.min(REST_MAX, ms || 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const TRY_APP = 8; // 端末では、1つの比べは同じ配りで8組まで（多くは4組で終わる。その場面から後だけなので、1組は1試合分くらい）
const myDecks = () => deviceDecks().map((d) => ({ name: d.name, cards: d.cards.map(([n, q]) => ({ n, q })) })).filter((d) => d.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 40);
export async function startSelf() {
  if (st.run) return "";
  if (!envDecks().length && !myDecks().length) return selfNowReset({ why: "nodeck" }), "nodeck";
  selfNowReset({ on: true, phase: "準備しています" });
  Object.assign(st, { run: true, stop: false, why: "" });
  emit();
  let why = "stop";
  const unwatch = watchTouch(); // 触っている間は休む
  const phone = onPhone(), t0 = Date.now();
  let restTo = 0;
  try {
    const { realGame } = await import("./build/buildReal.js");
    // 1試合。休む所になったらやめて、空いたら打ち直す。止めたら null
    const play = async (a, b, o) => {
      for (;;) {
        while (busyWhy() && !st.stop) {
          selfNowSet({ why: busyWhy() });
          await wait(3000);
        }
        while (phone && !st.stop && Date.now() < restTo) { // 電池のための休み
          selfNowSet({ rest: 1 });
          await wait(Math.min(1000, Math.max(1, restTo - Date.now())));
        }
        if (phone && !st.stop && Date.now() - t0 > RUN_MAX) st.stop = true, why = "time";
        if (st.stop) return null;
        if (busyWhy()) continue; // 休んでいる間に、対戦などを始めた
        selfNowSet({ rest: 0 });
        const ac = new AbortController();
        st.ac = ac;
        window.__dmlogSelfBusy = 1;
        let k = 0;
        const g0 = Date.now();
        const t = setInterval(() => (busyWhy() ? ac.abort() : ++k % 4 === 0 && selfNowSet({})), 1000); // 進んでいる印。対戦を始めた・画面を隠した時はその試合をやめる
        try {
          const r = await realGame(a, b, { ...o, signal: ac.signal, quiet: true, held: selfHeld, timeout: 20 * 60 * 1000 });
          if (!ac.signal.aborted) return r;
        } catch {
          if (!ac.signal.aborted) return { win: null, why: "エラー" };
        } finally {
          clearInterval(t);
          window.__dmlogSelfBusy = 0;
          st.ac = null;
          restTo = Date.now() + restFor(Date.now() - g0);
        }
      }
    };
    const say = (x) => (selfNowSet({ ...x, ...(st.stop ? { why: "stopping" } : {}) }), emit());
    while (!st.stop) {
      const [A, B] = selfPair(envDecks(), myDecks()); // 1組ごとに読むので、新しい週の一覧にも自動で切りかわる
      for (const me of ["a", "b"]) if (!st.stop) await reviewGame({ A, B, me, play, say, stop: () => st.stop });
    }
  } catch {
    why = "error";
  }
  unwatch();
  Object.assign(st, { run: false, why });
  selfNowSet({ on: false, why });
  emit();
  return "";
}
const count = (s) => { const c = s.chk || s.run; return { w: c.w, l: c.l, wl: s.chk ? "確かめの勝ち負け（直しを止めて、直したCPU 対 直す前）" : "直したCPUの勝ち負け（対 直す前）" }; };
// 1戦打つ → 振り返る → 直す。play・say・stop は上から（試験では作り物を渡す）
export async function reviewGame({ A, B, me, play, say, stop, flags = cpuFlags(), rnd = Math.random, max = TRY_APP }) {
  let s = loadRev();
  if (pruneRev(s, [...envDecks(), ...myDecks()])) saveRev(s);
  const old = flags.fix ? savedFixes() : [], D = { a: A, b: B }, side = me === "a" ? "A" : "B";
  if (old.length && !s.chk) s.fixes = s.fixes.filter((f) => !old.some((o) => o.id === f.id)); // もう普段のCPUに入れた直しは、両方が使う
  let hits = [], pick = null;
  const tag = (d, x) => `${x ? "直すCPU" : "直す前のCPU"}（${d.name}）`;
  say({ phase: s.fixes.length ? `これまでの直し${s.fixes.length}件を使って対戦中` : "対戦中（まだ直しはありません）", game: s.n + 1, a: tag(A, me === "a"), b: tag(B, me === "b"), ...count(s) });
  const r = await play(A, B, {
    flagsA: flags, flagsB: flags, [`fixes${side}`]: [...old, ...s.fixes], rec: true,
    onEnd(wa, wb, out) { // 画面を片づける前に、負けた側の迷った場面を1つ取っておく
      hits = [...((me === "a" ? wa : wb).__dmlogFixHit || [])];
      noteSeen(s, wa.__dmlogRv, A.name), noteSeen(s, wb.__dmlogRv, B.name);
      const x = pickScene((out.win === "a" ? wb : wa).__dmlogRv || [], D[out.win === "a" ? "b" : "a"].name, s.done, rnd, s.seen);
      if (x) pick = JSON.parse(JSON.stringify({ x: x.x, j: x.j }));
    },
  });
  if (stop() || !r) return null; // 途中で止めた試合は数えない
  const won = r.win ? r.win === me : null, g = afterGame(s, won, hits);
  g.drop.forEach((f) => addLog(s, `外した：${fixText(f)}（使った試合で${f.w}勝${f.l}敗）`));
  if (g.ev === "good") propose(revProposal(s.won)), addLog(s, `直したCPUが${s.won.w}勝${s.won.l}敗で勝ち越したので、改善の提案に出した`);
  else if (g.ev === "check") addLog(s, "直したCPUが勝ち越した。直しを止めて、もう一度はじめから数えて確かめる");
  else if (g.ev === "reset") addLog(s, "勝ち越せなかったので、役に立っていない直しを外して続ける");
  saveRev(s);
  say({ ...count(s), last: r.win ? `${D[r.win].name}の勝ち` : "決着しませんでした", ended: true });
  if (!pick || !r.win) return { won, h: null };
  // 振り返り：同じ場面・同じ配りで、元の手と別の手を打ち比べる
  const lose = r.win === "a" ? "b" : "a", d = D[lose], foe = D[r.win], x = pick.x, toks = [x.pick, pick.j];
  const h = { key: tryKey(d.name, x, x.toks[pick.j]), deck: d.name, d: cardNames(d.cards), k: x.k, who: x.who, over: x.toks[x.pick], to: x.toks[pick.j], s: x.s, ds: [], max };
  const [{ stageBoth }, { rng }, { findCard, cardsNow, loadCards }] = await Promise.all([import("./headless/stage.js"), import("./headless/rng.js"), import("./cards.jsx")]);
  await loadCards();
  const seed = Math.floor(rnd() * 1e9);
  for (let miss = 0; miss < 3 && !judgeTry(h.ds, max); ) {
    const w = [];
    for (const j of toks) {
      say({ phase: `振り返り：${sitText(x.s)}の場面で、${actText(x.k, x.toks[j], x.who)}とどうなるか（${h.ds.length + 1}組目）` });
      const n = seed + h.ds.length * 7919 + miss * 104729;
      const v = await play(d, foe, { flagsA: flags, flagsB: flags, stage: (wa, wb) => (stageBoth(wa, wb, { ...x, who: x.wid, ids: toks.map((i) => x.ids[i]) }, toks.indexOf(j), rng(n), (nm) => findCard(cardsNow(), nm)), true) });
      if (stop() || !v) return { won, h: null };
      w.push(v.win ? (v.win === "a" ? 1 : 0) : null);
      if (w[w.length - 1] == null) break;
    }
    if (w.length < 2 || w.includes(null)) miss++;
    else h.ds.push(w[1] - w[0]);
  }
  s = loadRev();
  if (h.ds.length) {
    if (!judgeTry(h.ds, max)) h.max = h.ds.length; // 並べられない場面：ここまでで決める
    const t = addTry(s, h);
    addLog(s, logLine(h, t));
    say({ found: logLine(h, t) }); // いちばん新しい「見つけた事・直した事」は、上のカードにも出す
  } else s.done[h.key] = 2;
  saveRev(s);
  emit();
  return { won, h };
}
export function stopSelf() {
  st.stop = true;
  st.why = "stopping";
  selfNowSet({ why: "stopping" });
  if (st.ac) st.ac.abort();
  emit();
}
// 提案を入れる：その重みをこの端末のCPUで使う
export function adoptValue(data) {
  if (!data || !cleanValue(data.m)) return false;
  localStorage.setItem(VALUE_KEY, JSON.stringify({ m: data.m, on: true, win: data.win, n: data.n, at: Date.now() }));
  emit();
  return true;
}
