// CPUの強化のスイッチ（担当 cpurl。持ち主だけ。2026-12-23〜）：「改善の提案」で「入れる」を押したものだけがオンになる（既定は全部オフ）。
// 先読み（src/cpuLook.js の lookDecide）が q.flags で受け取る。キー：traps（手札から相手のターンに使われるカードを読みに入れる）・
// halving（打ってみる回数の配り方）・lethal（とどめが見える攻撃は多めに読む）・danger（次のターンにとどめを刺されそうな時は多めに読む）
// cost（コストの軽減を計算に入れる）・swap（侵略・革命チェンジ・アタック・チャンス）・first（攻撃できなくなる相手には先に攻撃）・fxsel（「次の中から選ぶ」「条件つきで捨てる」）＝提案 flag:rules1（12-24）
// 測るだけの物：tune（cpuTune.js）・xcombo・xplan・xnone・xlook（その考え方を外す）
export const FLAGS_KEY = "dmlog_cpu_flags";
export function cpuFlags() {
  try {
    const j = JSON.parse(localStorage.getItem(FLAGS_KEY) || "{}");
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}
export function setCpuFlag(k, on = true) {
  const f = cpuFlags();
  if (on) f[k] = 1;
  else delete f[k];
  try {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(f));
  } catch {
    // ignore
  }
  return f;
}
