// 公式Q&Aとの照合（4回目）で足した小さな処理
// 対戦：相手のクリーチャーをタップする効果を送ったあと、相手の盤面（スナップショット）が届くまでは、
// そのクリーチャーをタップしているものとして数える（「その後、相手のタップしているクリーチャー1体につき、カードを1枚引く」用）
const TAP = new WeakMap();
export function qa4NoteTap(snap, x, idx) {
  if (!snap || !x || x.to !== "tap" || x.zone !== "battle" || !Array.isArray(snap.battle)) return;
  const plain = !x.f || Object.keys(x.f).every((k) => k === "type");
  const add = idx && idx.length ? idx : x.who === "all" && plain && !x.tapf ? snap.battle.map((_, i) => i) : [];
  if (!add.length) return;
  TAP.set(snap, new Set([...(TAP.get(snap) || []), ...add]));
}
export function qa4TapView(snap) {
  const set = snap && TAP.get(snap);
  if (!set || !set.size || !Array.isArray(snap.battle)) return snap;
  return { ...snap, battle: snap.battle.map((o, i) => (o && typeof o === "object" && set.has(i) ? { ...o, tap: true } : o)) };
}

// ---------- 文の読み取り（effects.js の parseSentence の最初のほうから呼ぶ。lib.parseFilter を受け取る） ----------
export function extra_qa4(t0, lib) {
  const t = String(t0 || "").trim().replace(/^[▶■►]/, "");
  let m;
  // 「その選んだクリーチャーよりもコストが小さいゴッドを1つ、自分の墓地から出してもよい」（野望の決闘・ヴィオラの黒像）：
  // 直前に選んだ相手のクリーチャーのコストより小さいもの（対戦で選んだ名前 oNames のコスト。perCount の { qa4: "oCost" }）
  if ((m = t.match(/^(?:その後、)?その選んだクリーチャーより(?:も)?コストが小さい(.+?)を1(?:体|つ|枚)、自分の墓地から(?:バトルゾーンに)?出(す|してもよい)。?$/))) {
    const w = m[1] === "ゴッド" ? "ゴッド" : m[1];
    const f = lib.parseFilter(w);
    if (f.loose) return null;
    return [{ k: "pick", from: "grave", n: 1, upTo: m[2] !== "す", may: m[2] !== "す", to: "battle", bottom: false, tap: false, f: { ...f, dyn: { key: "max", cnt: { qa4: "oCost" }, add: -1 } }, cond: `選んだクリーチャーよりコストが小さい${m[1]}` }];
  }
  return null;
}
// perCount の { qa4 } を数える（cur：fxRef.current。api.oppCard：相手のカード名からカード）
export function perQa4(p, cur, api) {
  if (p.qa4 === "oCost") {
    const nm = cur && (cur.oNames || [])[0];
    const c = nm && api.oppCard ? api.oppCard(nm) : null;
    return c ? api.costOf(c) : null;
  }
  return null;
}
