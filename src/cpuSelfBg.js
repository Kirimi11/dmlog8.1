// 自己対戦で鍛えるCPU（担当 cpurl→cpureal。持ち主だけ。2026-12-22〜）の画面側。12-24 から本物のカード処理で戦わせる（前は cpuSim.js の簡単な対戦で、
// そこで勝ち越した考え方が本物の対戦では差にならなかった）。勝ち越した考え方は「改善の提案」に結果をつけて見せる。自動では入れない。
import { bookGame } from "./cpuBookBg.js"; // ループの盤面を作る練習
import { deviceDecks } from "./cpuLearnBg.js";
import { VALUE_KEY, cleanValue, winOf } from "./cpuValue.js";
import { cpuFlags } from "./cpuFlags.js";
import { loadRev, saveRev, pickScenes, noteGame, addPairs, pairText, LOOK, syncFixes, afterGame, addLog, logLine, pruneRev, revProposal, cardNames } from "./cpuSelfReview.js";
import { savedFixes, fixText, fixMini, sitText, actText } from "./cpuFix.js";
import { envDecks, selfPair, freshEnv } from "./cpuSelfDecks.js";
import { propose } from "./cpuPropose.js";
import { selfLeagueGame } from "./envLeague.js"; // 環境デッキどうしの相性を測る対戦（1組に1試合）
import { josekiGame, JO_GAMES } from "./cpuJosekiBg.js"; // 定石
import { selfHeld, watchTouch, inMatch, longTurn } from "./cpuQuiet.js";
import { selfNowSet, selfNowReset } from "./selfNow.js"; // 「自己対戦中」の表示
import { simGame, simOk, dropSim } from "./selfSim.js"; // 待ち時間なしの1試合
import { loadMark, saveMark, clearMark, selfPace, selfWant, setWant, wantOk, TRIES } from "./cpuSelfMark.js"; // 続きから・休まず／休みながら・始めたままか
import { gentleHold, watchGentle, heavy } from "./cpuSelfGentle.js"; // 操作と対戦のじゃまをしない止まり方
import { holdWake } from "./wake.js";
import { rng } from "./headless/rng.js";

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
// 本物のカード処理（build/buildReal.js の realGame）で、「直しをためるCPU」と「直す前（今）のCPU」を戦わせ、1戦ごとにいくつかの場面を打ち直して、
// 結果を何試合分もためて、良くなる手を次の試合から使う（しくみ・決め方は cpuSelfReview.js）。デッキは cpuSelfDecks.js（定石の対戦も合わせて、8割は環境デッキどうし、2割は本人のデッキ 対 環境デッキ）。
// 画面が隠れている間・ほかの測る対戦（CSシミュレーター・CPUと構築する）の間は休む。係が使えない端末（前の形）では、デッキや対戦の画面を開いている間も休む（同じしくみを使うため）。Gemini は使わない
const busyWhy = (sim = simOk()) => (document.hidden ? "hidden" : window.__dmlogCsBusy || window.__dmlogRealBusy ? "measure" : !sim && window.__dmlogScreen === "deck" ? "match" : inMatch() && heavy() ? "heavy" : inMatch() && longTurn() ? "long" : ""); // heavy・long：止めるだけでなく、係を閉じてメモリを空ける（12-28）
// 12-27（電池）：スマホ・タブレットでは、1試合ごとに同じ長さだけ休み（長くて REST_MAX）、始めて RUN_MAX たったら自動で止まる。パソコンは前のまま
// 12-28（ユーザー「開いている最中に試合数をこなしきれない」）：「休みながら」を選んだ時のほかは休まず、30分でも止まらない。
// 12-28（ユーザー「ページ開かなくても DM ログ開いてる最中は自動的に」）：始めてあれば、DmLog のどの画面でも、開き直した時も続ける（autoSelf）。操作と対戦のじゃまをしない止まり方は cpuSelfGentle.js。画面を点けたままにするのは自己対戦の画面（window.__dmlogSelfOpen）だけ。
// 1試合は画面なしの係（selfSim.js）で待ち時間なしに打つ。画面が隠れた時はその場で止まって待ち、ほかの測る対戦を始めた時は係を片付けて、同じ種で打ち直す（同じ試合になる）
export const REST_MAX = 60 * 1000, RUN_MAX = 30 * 60 * 1000;
export const onPhone = () => { try { return matchMedia("(pointer: coarse)").matches; } catch { return false; } };
export const restFor = (ms) => Math.max(5000, Math.min(REST_MAX, ms || 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const TRY_APP = 5; // 端末では、1戦ごとに打ち直す場面の数（1場面1組＝元の手と別の手で、その場面から3ターン先まで。直しにした物は最後まで。結果は何試合分もためて決める）
const myDecks = () => deviceDecks().map((d) => ({ name: d.name, cards: d.cards.map(([n, q]) => ({ n, q })) })).filter((d) => d.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 40);
// 始めたままなら、DmLog を開いた時に続きから（BattleRecord.jsx が、開いて少したってから呼ぶ）。ほかのタブで動いていれば始めない
export async function autoSelf() {
  const w = selfWant();
  if (!w || st.run) return "";
  if (w.tries >= TRIES) return setWant(0), selfNowReset({ why: "crash" }), "crash";
  if (navigator.locks && (await navigator.locks.query()).held.some((l) => l.name === LOCK)) return "other";
  return startSelf(true);
}
const LOCK = "dmlog-self";
const takeLock = () => { let off = () => {}; try { navigator.locks.request(LOCK, { ifAvailable: true }, () => new Promise((ok) => (off = ok))).catch(() => {}); } catch { /* 使えない端末では、タブの重なりは見ない */ } return () => off(); };
export async function startSelf(auto = false) {
  if (st.run) return "";
  if (!envDecks().length) await freshEnv();
  if (st.run) return "";
  if (!envDecks().length && !myDecks().length) return selfNowReset({ why: "nodeck" }), "nodeck";
  selfNowReset({ on: true, phase: "準備しています" });
  Object.assign(st, { run: true, stop: false, why: "" });
  setWant(1, auto ? ((selfWant() || {}).tries || 0) + 1 : 0);
  const unlock = takeLock(), ungentle = watchGentle();
  emit();
  let why = "stop";
  const unwatch = watchTouch(); // 触っている間は休む（前の形の時だけ。画面なしの係は、触っていてもじゃまをしない）
  const phone = onPhone();
  let t0 = Date.now(), restTo = 0, awake = null;
  const full = () => !phone || selfPace() !== "calm";
  const pace = () => { // 自己対戦の画面で、休まず続ける間だけ、画面を点けたままにする（消えると止まるので）
    const f = full();
    if (!phone || f) t0 = Date.now(), restTo = 0;
    const lit = phone && f && !!window.__dmlogSelfOpen;
    if (lit && !awake) awake = holdWake(0);
    else if (!lit && awake) awake(), (awake = null);
    if (!window.__dmlogSelfOn) (window.__dmlogSelfOn = 1), emit(); // 環境デッキどうしの裏の対戦（BattleRecord.jsx）は、動いている間はゆずる（休みの間も。代わりに、下の1組ごとに1試合ずつ進める）
    return f;
  };
  pace();
  const tick = setInterval(pace, 1000);
  let mark = loadMark(1), seed = 0, fresh = false; // seed：次の1試合の種。続きからの時は、前と同じ種で始める
  try {
    // 1試合。休む所になったらやめて、空いたら打ち直す。止めたら null
    const play = async (a, b, o) => {
      const sd = fresh ? seed : Math.floor(Math.random() * 1e9); // 決めた種で打つのは、1戦の始まりの試合だけ
      fresh = false;
      for (;;) {
        const sim = simOk();
        while (busyWhy(sim) && !st.stop) {
          selfNowSet({ why: busyWhy(sim) });
          await wait(sim ? 1000 : 3000);
        }
        while (!pace() && !st.stop && Date.now() < restTo) { // 電池のための休み
          selfNowSet({ rest: 1 });
          await wait(Math.min(1000, Math.max(1, restTo - Date.now())));
        }
        if (!pace() && !st.stop && Date.now() - t0 > RUN_MAX) st.stop = true, why = "time";
        if (st.stop) return null;
        if (busyWhy(sim)) continue; // 休んでいる間に、対戦などを始めた
        selfNowSet({ rest: 0 });
        const ac = new AbortController();
        st.ac = ac;
        window.__dmlogSelfBusy = 1;
        let k = 0;
        const g0 = Date.now();
        const t = setInterval(() => (busyWhy(sim) && (!sim || busyWhy(sim) !== "hidden") ? ac.abort() : ++k % 4 === 0 && selfNowSet({})), 1000); // 進んでいる印。対戦を始めた時はその試合をやめる（隠れた時は、係は待つだけ）
        try {
          const r = sim ? await simGame(a, b, { ...o, seed: o.seed != null ? o.seed : sd, signal: ac.signal, paused: () => document.hidden || !!gentleHold() })
            : await (await import("./build/buildReal.js")).realGame(a, b, { ...o, signal: ac.signal, quiet: true, held: selfHeld, timeout: 20 * 60 * 1000 });
          if (!ac.signal.aborted) return wantOk(), r;
        } catch (e) {
          if (!ac.signal.aborted && !(e && e.simOff)) return { win: null, why: "エラー" }; // 係が使えない端末では、前の形で打ち直す
        } finally {
          clearInterval(t);
          window.__dmlogSelfBusy = 0;
          st.ac = null;
          restTo = Date.now() + restFor(Date.now() - g0);
        }
      }
    };
    const say = (x) => (selfNowSet({ ...x, ...(st.stop ? { why: "stopping" } : {}) }), emit());
    const STEPS = 4 + JO_GAMES; // 後ろの2試合は、ループの盤面を作る練習（cpuBookBg.js。全体の1割まで）と、環境デッキどうしの相性を測る対戦（envLeague.js。残っている組がなければ飛ばす）。 1組：振り返りの2戦（席を入れかえ）→ 定石
    while (!st.stop) {
      if (!mark) await freshEnv(); // 新しい週の一覧（つながらなければ今の一覧のまま）
      if (st.stop) break;
      const [A, B] = mark ? [mark.A, mark.B] : selfPair(envDecks(), myDecks()); // 1組ごとに読むので、新しい週の一覧にも自動で切りかわる
      for (let i = mark ? mark.i : 0; i < STEPS && !st.stop; i++) {
        const m = mark && mark.i === i ? mark : { A, B, i, seed: Math.floor(Math.random() * 1e9) };
        mark = null;
        saveMark({ ...m, run: 1 });
        (seed = m.seed), (fresh = !m.rev);
        const rnd = rng(m.seed + 1);
        if (i < 2) await reviewGame({ A, B, me: i ? "b" : "a", play, say, stop: () => st.stop, rnd, from: m.rev, keep: (rev) => saveMark({ ...m, rev, run: 1, tries: 0 }) });
        else if (i < 2 + JO_GAMES) await josekiGame({ play, say, stop: () => st.stop, mine: myDecks(), rnd });
        else if (i === STEPS - 1) await selfLeagueGame({ play, say, stop: () => st.stop, flags: cpuFlags() });
        else await bookGame({ play, say, stop: () => st.stop, mine: myDecks(), rnd });
      }
      if (!st.stop) clearMark();
      emit(); // 定石（打ち直しがないので、振り返りの2戦と同じくらいの時間で多く打てる）
    }
  } catch (e) {
    why = "error";
    console.error("自己対戦", e);
    clearMark(); // 同じ所でまた止まらないように
  }
  const left = loadMark();
  if (left) saveMark({ ...left, run: 0, tries: 0 }); // 自分で止めた・30分で止まった：次に「始める」を押した時に続きから
  clearInterval(tick);
  if (why === "time" || why === "stop") setWant(0);
  unlock();
  ungentle();
  if (awake) awake();
  window.__dmlogSelfOn = 0;
  dropSim();
  unwatch();
  Object.assign(st, { run: false, why });
  selfNowSet({ on: false, why });
  emit();
  return "";
}
const count = (s) => { const c = s.chk || s.run; return { w: c.w, l: c.l, wl: s.chk ? "確かめの勝ち負け（直しを止めて、直したCPU 対 直す前）" : "直したCPUの勝ち負け（対 直す前）" }; };
// 1戦打つ → 振り返る → 直す。play・say・stop は上から（試験では作り物を渡す）
export async function reviewGame({ A, B, me, play, say, stop, flags = cpuFlags(), rnd = Math.random, max = TRY_APP, from = null, keep = () => {} }) {
  let s = loadRev();
  if (from && from.picks) return replay({ A, B, play, say, stop, flags, rnd: Math.random, keep, ...from }); // 続きから：試合は終わっていて、打ち直しの途中
  if (pruneRev(s, [...envDecks(), ...myDecks()])) saveRev(s);
  const old = flags.fix ? savedFixes() : [], D = { a: A, b: B }, side = me === "a" ? "A" : "B";
  if (old.length && !s.chk) s.fixes = s.fixes.filter((f) => !old.some((o) => o.id === f.id)); // もう普段のCPUに入れた直しは、両方が使う
  let hits = [], picks = [];
  const tag = (d, x) => `${x ? "直すCPU" : "直す前のCPU"}（${d.name}）`;
  say({ phase: s.fixes.length ? `これまでの直し${s.fixes.length}件を使って対戦中` : "対戦中（まだ直しはありません）", game: s.n + 1, a: tag(A, me === "a"), b: tag(B, me === "b"), ...count(s) });
  const r = await play(A, B, {
    flagsA: flags, flagsB: flags, [`fixes${side}`]: [...old, ...s.fixes], rec: true,
    onEnd(wa, wb, out) { // 画面を片づける前に、試す場面を取っておく
      hits = [...((me === "a" ? wa : wb).__dmlogFixHit || [])];
      const sides = [[A, wa], [B, wb]].map(([d, w]) => ({ deck: d.name, recs: w.__dmlogRv || [] }));
      sides.forEach((x, i) => noteGame(s, x.recs, x.deck, cardNames((i ? B : A).cards)));
      picks = JSON.parse(JSON.stringify(pickScenes(s, sides, max, rnd)));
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
  if (!picks.length || !r.win) return { won, tried: 0 };
  return replay({ A, B, play, say, stop, flags, rnd, keep, picks, won });
}
// off：もう終わった場面の数（続きから）
async function replay({ A, B, play, say, stop, flags, rnd, keep, picks, won, off = 0 }) {
  let s = loadRev();
  // 振り返り：選んだ場面から、同じ配りで、元の手と別の手を打ち比べる
  const [{ stageBoth }, { findCard, cardsNow, loadCards }, { gameView }, { REAL_VALUE }] = await Promise.all([import("./headless/stage.js"), import("./cards.jsx"), import("./headless/feat.js"), import("./realValue.js")]);
  if (!simOk()) await loadCards();
  let tried = 0;
  for (const [i, { side, x, o, j, key, h, full }] of picks.entries()) {
    keep({ picks: picks.slice(i), won, off: off + i });
    const d = side ? B : A, foe = side ? A : B, w = [], n = Math.floor(rnd() * 1e9);
    for (const q of [o, j]) {
      say({ phase: `振り返り（${off + i + 1}/${off + picks.length}）：${sitText(h.t)}に、${actText(h.k, x.toks[q], h.who)}とどうなるか` });
      const v = await play(d, foe, { flagsA: flags, flagsB: flags, stage: (wa, wb) => (stageBoth(wa, wb, { ...x, who: x.wid }, q, rng(n), (nm) => findCard(cardsNow(), nm)), true), sc: { q: { ...x, who: x.wid }, j: q, n }, ...(full ? {} : { depth: LOOK, value: (wa, wb) => winOf(REAL_VALUE, gameView({ S: { a: { w: wa }, b: { w: wb } } }, "a"), 0) }) });
      if (stop() || !v) return { won, tried };
      if (!v.win && v.v == null) break; // 並べられない・決着しない場面は数えない
      w.push(v.v != null ? v.v : v.win === "a" ? 1 : 0);
    }
    if (w.length < 2) continue;
    s = loadRev();
    const e = addPairs(s, key, [w[1] - w[0]], full), z = syncFixes(s);
    tried++;
    [[z.add, true], [z.drop, false]].forEach(([l, good]) => l.forEach((f) => (addLog(s, logLine(f, good)), say({ found: logLine(f, good) }))));
    saveRev(s);
    if (e && !z.add.length && !z.drop.length && i === picks.length - 1) say({ found: `試した【${d.name}】${fixMini(h)}（これまで${pairText(e)}）` });
    emit();
  }
  return { won, tried };
}
export function stopSelf() {
  setWant(0);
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
