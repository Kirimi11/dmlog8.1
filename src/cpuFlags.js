// CPUの強化のスイッチ（担当 cpurl。持ち主だけ。2026-12-23〜）：「改善の提案」で「入れる」を押したものだけがオンになる（既定は全部オフ）。
// 先読み（src/cpuLook.js の lookDecide）が q.flags で受け取る。キー：traps（手札から相手のターンに使われるカードを読みに入れる）・
// halving（打ってみる回数の配り方）・lethal（とどめが見える攻撃は多めに読む）・danger（次のターンにとどめを刺されそうな時は多めに読む）
// cost（コストの軽減を計算に入れる）・swap（侵略・革命チェンジ・アタック・チャンス）・first（攻撃できなくなる相手には先に攻撃）・fxsel（「次の中から選ぶ」「条件つきで捨てる」）＝提案 flag:rules1（12-24）
// moves（12-28。使えるのに使っていなかった動き＝src/cpuMoves.js。1つだけ試す時は mvN・mvD・mvK・mvR・mvZ・mvH）＝提案 flag:moves
// ohand（12-28。見えて手札に戻った・加えたカードを覚えて、相手の次のターンを読む＝src/pubHand.js・src/cpuKnown.js）＝提案 flag:ohand。「相手の手札を覚えて」と教わった時も同じ（cpuIdeas.js）
// choice（12-28。効果の中の選択＝src/cpuChoice.js。1つだけ試す時は chD 行き先・chM マナに置く物・chB 場に出す物と、まとめた分に入っていない chH 手札に加える物・chG 捨てる物。chW・chT は測る時の重み）＝提案 flag:choice
// timing（12-28。いま出す・次の番に出す・出さないを、相手の見えている手札・マナから毎回比べる。先読みの相手も安く出す・踏み倒す・メタで止まる＝src/cpuTiming.js。ohand も入る）＝提案 flag:timing
// lp（12-28。ループの部品が手札とマナに1枚しかない時は、ループに入るまで普通のカードとして使わない）＝提案 flag:lp。方針の seek にある部品は、いつも守る
// bookin（12-28。ループの手順書の部品があと少しでそろう時、足りない部品を残す・取る・立てる＝src/cpuBookPlan.js。{ ids:{ 手順書: 集め方 } }）＝練習で勝ち越した物だけ、提案 book:…。book:0 で手順書を使わない
// curve（12-28。マナの置き順＝src/cpuCurve.js。3つ先の番まで並べて、多色を使わない番に置く）＝提案 flag:curve
// empty（12-28。いま唱えても何も起きない呪文を使わない＝src/cpuEmpty.js）＝提案 flag:empty
// sure（12-29。先読みの差がわずかな時は、手を替えない＝src/cpu.js の sureLook）。1,164組で583→596勝（+1.1%±1.8）で、増えたと言えないので提案には出さない
// fturn（12-30。呪文がタダになるカードが場にある番に、続けて唱えてループの部品をそろえる。cpuFree.js）
// fturn2（12-30。その場に出すまでの集め方と、そろわない番に相手の場を片づける。fturn と一緒に使う）
// 測るだけの物：tune（cpuTune.js）・xcombo・xplan・xnone・xlook・xsh・xpk・xcv（その考え方を外す）
export const FLAGS_KEY = "dmlog_cpu_flags";
export function cpuFlags() {
  try {
    if (typeof window !== "undefined" && window.__dmlogFlags) return window.__dmlogFlags; // 自己対戦：この画面のCPUだけのスイッチ（CpuHost.jsx）
    const j = JSON.parse(localStorage.getItem(FLAGS_KEY) || "{}");
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}
export function setCpuFlag(k, on = true) {
  const f = cpuFlags();
  if (on) f[k] = on === true ? 1 : on;
  else delete f[k];
  try {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(f));
  } catch {
    // ignore
  }
  return f;
}
// CPUどうしで測った相性（CPUと構築する・CSシミュレーター・環境デッキどうし）は、CPUの手が変わる強化を入れたら測り直す。
// 前のCPUで測った分は「キー_old」に残し、新しいCPUの分だけを数える（混ぜると、弱かった頃の結果で相性がゆがむ）
export const PLAY_FLAGS = ["cost", "swap", "first", "fxsel", "decl", "guide", "bdisc", "intro", "gy", "cz", "moves", "ohand", "choice", "timing", "civ", "field", "dig", "lp", "curve", "empty", "sure", "tune", "fix", "joseki", "bookin", "fturn", "fturn2"];
// 裏の試合のCPUのしくみの版：変えたら、前に測った相性を「_old」に残して数え直す。p1（12-27）＝普段のCPU対戦と同じCPU（動きのくせも入る）
export const BENCH_VER = "p1";
// 自己対戦の振り返りの直し（cpuFix.js の FIX_KEY）を足した時刻：足すたびに相性を数え直す
const joAt = () => { try { return (JSON.parse(localStorage.getItem("dmlog_cpu_joseki") || "null") || {}).at || ""; } catch { return ""; } };
const fixAt = () => { try { return (JSON.parse(localStorage.getItem("dmlog_cpu_fix") || "null") || {}).at || ""; } catch { return ""; } };
export const cpuSig = (f = cpuFlags()) => PLAY_FLAGS.filter((k) => f[k]).map((k) => (k === "fix" ? `fix${fixAt()}` : k === "joseki" ? `joseki${joAt()}` : k)).join("+");
export function benchFresh(key) {
  try {
    const k = `${key}_cpu`, sig = `${BENCH_VER}:${cpuSig()}`;
    if ((localStorage.getItem(k) || "") === sig) return false;
    const old = localStorage.getItem(key);
    if (old) {
      localStorage.setItem(`${key}_old`, old);
      localStorage.removeItem(key);
    }
    localStorage.setItem(k, sig);
    return !!old;
  } catch {
    return false; // 残せない（容量いっぱい）時は消さない
  }
}
