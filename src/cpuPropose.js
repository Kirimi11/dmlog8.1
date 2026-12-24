// CPUの改善の提案（担当 cpurl。持ち主だけ。2026-12-22〜）：CPUが自分で直せそうな所を見つけても、勝手に入れずに提案する。
// あなたが「入れる」を押した時だけ CPU に入る。「入れない」にしたものは同じ提案を二度と出さない（key で見分ける）。
// 提案のもと：①自己対戦で鍛えた形勢の判断が今のCPUに勝ち越した（cpuSelfBg.js） ②対戦の記録（振り返り cpuReview.js）に出た負け方のくせ（analyzeReviews）
// 形：{ id, key, kind（value / policy）, title（何が変わるか）, why（なぜ）, ev（証拠）, at, st（new / adopted / rejected）, data }
import { loadReviews } from "./cpuReview.js";

export const PROP_KEY = "dmlog_cpu_proposals";
export const PROP_EV = "dmlog-cpu-proposals";
const read = () => {
  try {
    const a = JSON.parse(localStorage.getItem(PROP_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
const write = (a) => {
  try {
    localStorage.setItem(PROP_KEY, JSON.stringify(a.slice(-200)));
    window.dispatchEvent(new Event(PROP_EV));
  } catch {
    // ignore
  }
};
export const listProposals = () => read();
export const openProposals = () => read().filter((p) => p.st === "new");
// 提案する：同じ key が「入れない」「入れた」なら出さない。まだ答えていないものは証拠を新しくする
export function propose(p) {
  if (!p || !p.key) return null;
  const all = read();
  const old = all.find((x) => x.key === p.key);
  if (old && old.st !== "new") return null;
  if (old) {
    Object.assign(old, { title: p.title, why: p.why, ev: p.ev, data: p.data, at: Date.now() });
    write(all);
    return old;
  }
  const x = { id: "pr" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), st: "new", at: Date.now(), ...p };
  all.push(x);
  write(all);
  return x;
}
// 入れる・入れない（apply は入れる時の中身。呼ぶ側が kind ごとに渡す）
export function decide(id, yes, apply = null) {
  const all = read();
  const x = all.find((p) => p.id === id);
  if (!x || x.st !== "new") return null;
  if (yes && apply) apply(x);
  x.st = yes ? "adopted" : "rejected";
  x.done = Date.now();
  write(all);
  return x;
}

// 対戦の記録（振り返り）から、負け方のくせを見つける。いまは1つ：序盤（3ターン目まで）に1体だけで遠いシールドを割りに行って負けている
// ms：{ taughtJudge（「その場で比べる」をもう教えてある） }
export function analyzeReviews(ms = {}) {
  const done = loadReviews().filter((g) => g.end).slice(-8);
  if (done.length < 5) return [];
  const lost = done.filter((g) => g.cpuWin === false);
  const early = lost.filter((g) =>
    (g.turns || []).some((t) => t.t <= 3 && (t.acts || []).some((a) => a.a === "atk" && !a.tgt) && t.snap && (t.snap.bz || []).length <= 1 && (t.snap.osh || 5) >= 4),
  );
  const out = [];
  if (!ms.taughtJudge && lost.length >= Math.ceil(done.length / 2) && early.length >= 2)
    out.push({
      key: "policy:atk-judge-early",
      kind: "policy",
      title: "序盤の攻撃を、その場で殴るリスクとメリットを比べて決める",
      why: "1体だけで遠いシールドを割ると、相手の手札とS・トリガーの機会が増えるだけのことがあるため",
      ev: `直近${done.length}戦でCPUは${lost.length}敗。負けた${lost.length}戦のうち${early.length}戦で、3ターン目までに1体だけでシールドを割りに行っていた`,
      data: { text: "序盤は状況見て殴るリスクとメリットを比べて攻撃するか決めて" },
    });
  return out;
}
