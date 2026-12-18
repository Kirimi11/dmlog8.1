// 担当 leftover-c：CPUが「どちらのクリーチャーでもよい」効果（either）で、誰のカードを選ぶか決める
// 例：《アクア・サーファー》「クリーチャーを1体選び、持ち主の手札に戻してもよい」で、自分のクリーチャーを意味なく戻していた。
// to：効果の行き先（hand・mana・grave・deck・shield・hyper・tap・untap）
// opp：相手のクリーチャー [{ tap, ok }]（ok＝条件に合う。省くと合う）
// own：自分のクリーチャー [{ id, tap, cip, cost, src, bad }]（cip＝出た時の能力がある、src＝効果のもとのカード、bad＝戻すと損〔GR・サイキック・進化など〕）
// free：いま使えるマナ（アンタップのマナ）、myTurn：CPUの番か
// 返り値：{ who: "opp" }（相手のクリーチャーから選ぶ）・{ who: "self", id }（自分のこのクリーチャーを選ぶ）・{ who: "skip" }（選ばない）・{ who: "any" }（決まりがない：ふつうの選び方）
export function eitherPlanC({ to, may = true, opp = [], own = [], free = 0, myTurn = false } = {}) {
  const ok = opp.filter((o) => o && o.ok !== false);
  // アンタップ：自分のタップしているクリーチャーを起こす（相手のを起こすのは損）
  if (to === "untap") {
    const mine = own.filter((o) => o && o.tap && !o.bad).sort((a, b) => (b.cost || 0) - (a.cost || 0));
    if (mine.length) return { who: "self", id: mine[0].id };
    return may ? { who: "skip" } : ok.some((o) => o.tap) ? { who: "opp" } : { who: "any" };
  }
  // タップ：相手のアンタップしているクリーチャー（ブロック・攻撃を止める）。もうタップしているものは意味がない
  if (to === "tap") {
    if (ok.some((o) => !o.tap)) return { who: "opp" };
    return may ? { who: "skip" } : ok.length ? { who: "opp" } : { who: "any" };
  }
  // 除去（手札・マナ・墓地・山札・シールド化・超次元）：相手のクリーチャーを選ぶ
  if (ok.length) return { who: "opp" };
  // 相手に選べるものがないとき：手札に戻すなら、自分の「出た時」のあるクリーチャー（効果のもと以外）を、このターンにもう一度出せるなら戻す（出た時の能力を使い直す）
  if (to === "hand" && myTurn) {
    const re = own.filter((o) => o && o.cip && !o.src && !o.bad && (o.cost || 0) > 0 && (o.cost || 0) <= free).sort((a, b) => (b.cost || 0) - (a.cost || 0));
    if (re.length) return { who: "self", id: re[0].id };
  }
  return may ? { who: "skip" } : { who: "any" };
}

// 自分のクリーチャーの情報（戻すと損か・出た時の能力があるか）を、カードから読む
export function ownInfoC(c) {
  const t = (c && c.t) || "";
  const e = (c && c.e) || "";
  return {
    cip: /出た時|出した時/.test(e),
    bad: /GR|サイキック|ドラグハート|進化/.test(t),
  };
}
