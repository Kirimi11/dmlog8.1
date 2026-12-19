// CPUのAIが「あなたのプレー」をまねして学ぶ（担当 cpurl。行動のまね＝教師あり学習）。
// 一人回し・対戦・CPU対戦で、あなたがマナに置いた・使った・攻撃した（しなかった）・クリーチャーを狙った・ブロックした（しなかった）
// 判断を、CPUのAIと同じ特徴（cpuRL.js）で記録し、ターンの終わりにモデルを少しだけ「あなたの選んだほう」へ動かす。
// 強化学習（勝ち負け）より弱く（BC_LR）、教えたこと（方針・お手本など）はこれまでどおり先（cpu.js の rlGate）。
import { featCharge, featUse, featAtk, featAim, featBlk, rlScore, rlGrad, rlApply, loadRL, saveRL, cleanModel, RL_CAP } from "./cpuRL.js";

export const BC_LR = 0.01;
let buf = [];
export const bcBuffer = () => buf;
// 候補から選んだ（マナ・使う）：cands はカードの情報（cpu.js の info と同じ形）、ch は選んだ番号
export function bcPick(kind, cands, ch, ctx, model = loadRL()) {
  if (!model || !(cands.length > 1) || ch < 0) return null;
  const fo = kind === "charge" ? featCharge : featUse;
  const f = cands.map((c) => fo(c, ctx));
  const r = { k: kind, f, s: f.map((x) => rlScore(model, kind, x)), ch, bc: 1 };
  buf.push(r);
  return r;
}
// する／しない（攻撃・狙い・ブロック）：p はモデルだけの確率（0.5＋AIの点）
export function bcAct(kind, f, act, model = loadRL()) {
  if (!model || !f) return null;
  const r = { k: kind, f, p: Math.max(0.1, Math.min(0.9, 0.5 + rlScore(model, kind, f))), act: !!act, bc: 1 };
  buf.push(r);
  return r;
}
export const bcAtk = (a, ctx, act, model) => bcAct("atk", featAtk(a, ctx, 0.5), act, model);
export const bcAim = (t, a, ctx, act, model) => bcAct("aim", featAim(t, a, ctx), act, model);
export const bcBlk = (a, ctx, act, model) => bcAct("blk", featBlk(a, ctx), act, model);
// ためた判断で学ぶ（ターンの終わり・対戦の終わり）：「あなたの選んだほう」が勝ちと同じ向き（R=1、基準0）に、小さな学習率で
export function bcFlush(model = loadRL(), opt = {}) {
  if (!buf.length || !model) return null;
  const recs = buf;
  buf = [];
  const m = rlApply(cleanModel(model), rlGrad(recs, 1, 0, model), opt.lr || BC_LR);
  m.bc = (m.bc || 0) + recs.length;
  if (opt.save !== false) saveRL(m);
  return m;
}
export const bcClear = () => (buf = []);
export { RL_CAP };
