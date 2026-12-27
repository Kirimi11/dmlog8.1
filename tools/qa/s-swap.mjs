// 12-27：何体もいっしょに破壊する時の「かわりに自分の他の〜を破壊してもよい」（いっしょに破壊される1体を選べる：46825・46824）。選んだ順番や並びで変わらないこと
import { F } from "./lib.mjs";
const V = "雷炎翔鎧バルピアレスク", Q = "龍后凰翔クイーン・ルピア", C = "コッコ・ルピア", M = "凰翔竜機マーチ・ルピア", A = "アリス・ルピア", H = "ハンプティ・ルピア", IN = "アシステスト・インコッピ";
const GG = "アーテル・ゴルギーニ", JS = "アビスベル＝ジャシン帝", SI = "星姫械 シリエス", AP = "アポカリプス・デイ", ZE = "世紀末ゼンアク";
const has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k, W = (n) => "かわりに、いっしょに離れる《" + n;
const ext = (a) => /ターンを追加/.test(a.L.join("\n")); // 置き換えても「そうしたら」は満たす（37046）
const five = (l, bt, a, end) => ({ t: `バルピアレスク：${bt.length}体・選ぶ順 ${l.join("+")}`, A: { battle: bt }, B: {}, go: ["atk " + V], a: [l.join("+"), ...a], end: (x, y, z) => ext(x) && end(x, y, z) });
const keep = (a) => has(a.b, Q) && a.b.length === 1 && a.g.length === 4;
// 相手の呪文で全部破壊（アポカリプス・デイ）。並びを入れかえても同じ
const day = (t, bt, b, end) => [bt, [...bt].reverse()].map((l, i) => ({ t: `${t}（並び${i + 1}）`, A: { hand: [AP], battle: [F, F, F, F] }, B: { battle: l }, go: ["spell " + AP], b, end: (a, x) => end(x) }));
export default [
  five([V, Q, C, C, H], [V, Q, C, C, H], [W("コッコ")], keep),
  five([V, C, C, H, Q], [V, C, C, H, Q], [W("コッコ")], keep),
  five([C, C, H, V, Q], [Q, V, C, C, H], [W("雷炎")], keep),
  five([V, C, C, H, Q], [V, C, C, H, Q, A], [W("コッコ")], (a) => has(a.b, Q) && has(a.b, A) && a.b.length === 2),
  five([V, C, C, H, Q], [V, C, C, H, Q], ["/使わない/"], (a) => !a.b.length && a.g.length === 5),
  five([V, C, H, Q, Q], [V, Q, Q, C, H], [W("コッコ"), W("ハンプティ")], (a) => has(a.b, Q, 2) && a.g.length === 3),
  five([V, M, C, H, Q], [V, M, C, H, Q], [W("コッコ")], keep),
  five([V, IN, C, C, Q], [V, IN, C, C, Q], [W("アシステスト"), W("コッコ")], (a) => has(a.b, Q) && has(a.b, V) && a.b.length === 2),
  ...day("クイーン", [Q, C, H], [W("コッコ")], (b) => has(b.b, Q) && b.b.length === 1),
  ...day("ゴルギーニ", [GG, C, H], [W("コッコ")], (b) => has(b.b, GG) && b.b.length === 1),
  ...day("ゴルギーニ：選べるのは1体だけ", [GG, F], [W(F)], (b) => has(b.b, GG) && has(b.g, F)),
  ...day("クイーン：いっしょに離れるのがファイアー・バードでなければ聞かない", [Q, F], [], (b) => !b.b.length),
  ...day("シリエス", [SI, "瞬現の聖沌 n41kun4", F], [W("瞬現")], (b) => has(b.b, SI) && b.b.length === 1),
  ...day("セイバー：インコッピでバルピアレスクを残す", [IN, V, F], [W("アシステスト")], (b) => has(b.b, V) && b.b.length === 1),
  ...day("ジンナイ：いっしょに破壊されても、ほかのシノビの身代わりを選べる", ["威牙忍ジンナイ", "威牙の幻ハンゾウ", C], [W("コッコ")], (b) => has(b.b, "ハンゾウ") && b.b.length === 1),
  { ...five([V, C, C, H, Q], [V, Q, C, C, H], [W("コッコ")], keep), t: "相手がCPUの時", cpu: true },
  { ...day("", [C, H, Q], [], (b) => has(b.b, Q) && b.b.length === 1)[0], t: "CPUのクイーンも、いっしょに破壊される1体で残る", cpu: true },
  ...day("ゼンアク：いっしょに破壊されるゼンアクの「手札に戻してもよい」", [ZE, C], [], () => true).map((o) => ({ ...o, v: 1 })),
].map((o, i) => ({ q: 1 + i, ...o }));
