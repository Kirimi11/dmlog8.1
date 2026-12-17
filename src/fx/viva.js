// 担当 viva：「自分が負けるか中止するまで、相手とガチンコ・ジャッジする。その後、こうして自分が勝った数、〜を1体（1つ）選ぶ…」
// 《真実の名 ビバ・ラ・レヴォリューション》（相手のクリーチャーを1体選び、そのターン -4000）・《R.S.F.K.》（相手のシールドを1つブレイク）
// 公式Q&A：選ぶのはガチンコ・ジャッジを終えた後（勝った数がわかってから）。選ぶクリーチャーは毎回同じでも違ってもよい
// （https://dm.takaratomy.co.jp/rule/qa/ ・ qa.json の 36785・36786）
// → 読み取り：相手への1回分の手順に vivaRep:{ b5:"gwins" }（勝った数）をつける（pre_viva。effects.js の parseSentence から）
// → 処理：SoloPlay.jsx の手順の進め方で、勝った数だけ同じ手順に分ける（vivaRepSteps）。1回ずつ選ぶので、同じクリーチャーをまた選べる
import { parseBody } from "../effects.js";

const body = (t) => parseBody(t.endsWith("。") ? t : t + "。") || [];

// ---------- 読み取り（parseSentenceCore より先） ----------
// 「ガチンコ・ジャッジに勝った数だけ、〜」（b5.js の normB5 で直した文）。直前にくり返すガチンコ・ジャッジがあるときだけ
export function pre_viva(s0, ctx) {
  const s = String(s0 || "").trim();
  const m = s.match(/^ガチンコ・ジャッジに勝った数だけ、(.+)$/);
  if (!m || !ctx || !Array.isArray(ctx.steps) || !ctx.steps.some((y) => y.k === "gachi" && y.b5loop)) return null;
  const rest = m[1].replace(/^このクリーチャーは(相手のシールドを)/, "$1");
  const st = body(rest);
  if (!Array.isArray(st) || st.length !== 1) return null;
  const y = st[0];
  // 相手のクリーチャーを1体選んでパワーを変える（ビバ）・相手のシールドを1つブレイクする（R.S.F.K.）だけ
  const okPow = y.k === "oact" && y.who === "me" && y.zone === "battle" && y.n === 1 && !y.upTo && y.to === "tmp" && y.power < 0;
  const okBrk = y.k === "oact" && y.who === "me" && y.zone === "shield" && y.n === 1 && !y.upTo && y.brk;
  if (!okPow && !okBrk) return null;
  return [{ ...y, vivaRep: { b5: "gwins" }, text: `ガチンコ・ジャッジで勝った数だけ、${String(y.text || "").replace(/。$/, "")}${okPow ? "（1回ずつ選ぶ。同じものをまた選んでもよい）" : "（1回ずつ）"}` }];
}

// ---------- CPUの選び方 ----------
// 相手のクリーチャー（{ n, p }）に -d を k 回：倒せる数がいちばん多くなるように（同じならパワーの合計が大きいほう）必要な回数ずつ当てる。
// 余った回数は、倒せなかったうちのいちばんパワーが大きいものに当てる。戻り値は1回ごとの名前の並び
export function vivaPlan(list, k, d) {
  const out = [];
  if (!(k > 0) || !(d > 0)) return out;
  const cre = (Array.isArray(list) ? list : [])
    .map((o, i) => ({ i, n: o && typeof o === "object" ? o.n : null, p: o && typeof o === "object" ? (o.p == null ? Infinity : +o.p) : NaN, nc: !!(o && o.nc) }))
    .filter((o) => o.n && !o.nc && !isNaN(o.p))
    .sort((a, b) => b.p - a.p);
  // 倒す組み合わせ：倒せる数がいちばん多いもの、同じならパワーの合計が大きいもの（相手のクリーチャーは多くないので全部ためす）
  const fin = cre.filter((o) => o.p !== Infinity).slice(0, 12).map((o) => ({ ...o, need: Math.max(1, Math.ceil(o.p / d)) }));
  let best = { v: -1, set: [] };
  const walk = (j, left, set, v) => {
    if (v > best.v) best = { v, set: set.slice() };
    for (let q = j; q < fin.length; q++) if (fin[q].need <= left) (set.push(fin[q]), walk(q + 1, left - fin[q].need, set, v + 1e6 + fin[q].p), set.pop());
  };
  walk(0, k, [], 0);
  let left = k;
  const dead = new Set();
  for (const o of best.set) {
    for (let j = 0; j < o.need; j++) out.push(o.n);
    left -= o.need;
    dead.add(o.i);
  }
  const rest = cre.find((o) => !dead.has(o.i));
  while (left > 0 && (rest || cre[0])) out.push((rest || cre[0]).n), left--;
  return out;
}

// ---------- 処理：勝った数だけ同じ手順に分ける ----------
// x：vivaRep のついた手順、k：勝った数、ctx：{ vs, opp（相手の盤面） }
// 戻り値：{ steps（差しかえる手順。[] なら飛ばす）, msg（ログ）, flash }
export function vivaRepSteps(x, k, ctx = {}) {
  const { vivaRep, ...base } = x;
  const t = String(x.text || "").replace(/（1回ずつ(?:選ぶ。同じものをまた選んでもよい)?）$/, "");
  if (!(k > 0)) return { steps: [], flash: `${t}：ガチンコ・ジャッジで1回も勝っていないので、選びません` };
  if (!ctx.vs || !ctx.opp) {
    // 一人回し：相手がいないので省略（ログに残す）
    const msg = `${t}（${k}回）：一人回しでは相手がいないので省略`;
    return { steps: [], msg, flash: msg };
  }
  const plan = base.zone === "battle" && base.power < 0 ? vivaPlan(ctx.opp.battle, k, -base.power) : [];
  const steps = Array.from({ length: k }, (_, j) => ({ ...base, text: `${t}（${j + 1}/${k}回目）`, ...(plan[j] ? { cpuPick: plan[j] } : {}) }));
  return { steps, msg: `ガチンコ・ジャッジで${k}回勝ったので、${k}回選ぶ` };
}

// CPUが選ぶ候補：計画の名前（cpuPick）のカードがあればそれだけ、なければ null（ふだんの選び方）
export function vivaCpuCand(ax, cand, list) {
  if (!ax || !ax.cpuPick) return null;
  const hit = cand.filter((d) => {
    const o = list[+d.dataset.ocand];
    return o && typeof o === "object" && o.n === ax.cpuPick;
  });
  return hit.length ? hit : null;
}
