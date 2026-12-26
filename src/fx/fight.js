// バトルの結果（12-25。総合ルール 115・701.13、公式Q&A）。攻撃によるバトル（SoloPlay の vsBattle）と、効果によるバトル（effBattle・ownBattle）の両方で使う。
// 決まり：
//  ・勝ち負けはパワーの大小で決まる（同じなら両方負け）。破壊されなくても、勝った・負けたことに変わりはない（39134・32420・総合ルール 115.3b）
//  ・「すべてのバトルに勝つ」どうしは、両方勝って残る（33421）
//  ・「スレイヤー」は「バトルの後」：勝った時・負けた時・破壊された時の能力がすべて終わってから破壊する（40380・43948・46821・44319）。
//    すべてのバトルに勝つクリーチャー・バトル中だけ破壊されないクリーチャーも、スレイヤーでは破壊される（36203・36220・45573・46822・39107・36460・36291）。
//    「攻撃中」「ブロック中」の破壊されない・いつも破壊されないものは残る（42369・42392・36428）→ keep
// A・B：{ p: パワー, m: battleMods の結果, slay: 相手を破壊するスレイヤーを持つか }
//  戻り値 { a, b }：win・lost（勝ち・負け）、dies（バトルの結果で破壊）、sl（そのあとスレイヤーなどで破壊）、end（勝ってもバトルの後に自分を破壊）
export function fightCalc(A, B, o = {}) {
  const ma = A.m || {}, mb = B.m || {}, pa = ma.inf ? Infinity : A.p, pb = mb.inf ? Infinity : B.p;
  let wa = pa > pb, wb = pb > pa;
  if (ma.win && mb.win) wa = wb = true;
  else if (ma.win) (wa = true), (wb = false);
  else if (mb.win) (wb = true), (wa = false);
  const side = (win, me, foe, foeS) => {
    const lost = !win, dies = lost && !(me.immune || foe.foeSafe || foe.foeLossSafe);
    return { win, lost, dies, sl: !dies && !!foeS && !me.keep, end: !dies && !!me.selfDie };
  };
  const a = side(wa, ma, mb, B.slay), b = side(wb, mb, ma, A.slay);
  // パワーが0以下になったクリーチャーは、バトルの前に破壊される（公式Q&A 2021.12.17 デスマーチ）
  // 「バトル中、破壊されない」なら残ってバトルする（40644）。スレイヤーは「バトルする時」に誘発しているので、パワー0で先に破壊されても、バトルの後に相手を破壊する（35818・46132）
  const za = pa <= 0 && !ma.immune && !ma.keep, zb = pb <= 0 && !mb.immune && !mb.keep;
  if (o.zero && (za || zb)) return { a: { win: false, lost: za, dies: za, sl: !za && !!B.slay && !ma.keep, end: false }, b: { win: false, lost: zb, dies: zb, sl: !zb && !!A.slay && !mb.keep, end: false } };
  return { a, b };
}
const CIV = /^((?:[光水闇火]|自然)(?:・(?:[光水闇火]|自然))*)スレイヤー$/;
// スレイヤー・文明スレイヤー（自然・光スレイヤーなど）・ゴッドスレイヤー：バトルした相手 c を破壊するか
export function slaysBy(kws, c, civs, isGod) {
  return [...(kws || [])].some((k) => { if (k === "スレイヤー") return true; const q = CIV.exec(k); return (!!q && !!c && civs(c).some((v) => q[1].split("・").includes(v))) || (k === "ゴッドスレイヤー" && !!c && isGod(c)); });
}
// バトルに関わる字があるか（なければ相手に送る分を計算しない）
export const batWord = (t) => /バトル(?!ゾーン)|破壊されない|ハンティング|ブロック中/.test(String(t || ""));
// 相手の画面に送る、バトル中だけの決まり（盤面の bm）。何もなければ null
export const bmPack = (m) => { const o = {}; if (m.bonus) o.b = m.bonus; if (m.win) o.w = 1; if (m.immune) o.i = 1; if (m.keep) o.k = 1; if (m.inf) o.n = 1; if (m.foeSafe) o.fs = 1; if (m.foeLossSafe) o.fl = 1; if (m.selfDie) o.sd = 1; if (m.mul > 1) o.mu = m.mul; return Object.keys(o).length ? o : null; };
export const bmOpen = (o) => ({ bonus: (o && o.b) || 0, win: !!(o && o.w), immune: !!(o && o.i), keep: !!(o && o.k), inf: !!(o && o.n), foeSafe: !!(o && o.fs), foeLossSafe: !!(o && o.fl), selfDie: !!(o && o.sd), mul: (o && o.mu) || 1 });
// 効果によるバトル（701.13e）：待機していたほかの効果は、バトルの結果の誘発・「バトルの後」が終わるまで止める（49150・49151）。pb：止めた深さ、ab：バトルの後
export const fightHold = (wait) => (wait || []).map((w) => (w.sba ? w : { ...w, pb: (w.pb || 0) + 1 }));
export const fightPri = (w, base) => (w.sba ? base : (w.kind === "atkend" ? -6 : w.abw ? -4.5 : w.ab ? -5 : base) - 20 * (w.pb || 0));
export const fightFree = (wait) => (wait.length && wait.every((w) => w.pb) ? wait.map((w) => { const { pb, ...o } = w; return pb > 1 ? { ...o, pb: pb - 1 } : o; }) : wait);
