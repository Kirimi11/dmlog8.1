// 担当 matakanarazu：対戦で、相手のクリーチャーをバトルゾーンから動かす効果（手札に戻す・破壊する・マナに置くなど）を送ったあと、
// 相手の盤面（スナップショット）が届くまでは、そのクリーチャーはもういないものとして扱う。
// 例：S・トリガーの《♪マタカナラズ アエルハズガ ユメノアトカ》で相手の《PP-「P」》を手札に戻してから「このカードを出す」。
//     相手の盤面が届く前だと、もう手札に戻った《PP-「P」》の「かわりにマナゾーンに置く」が働いて、ツワモノ＝モンドがマナに行っていた。
//     呪文の効果は書いてある順に処理する（手札に戻すのが先。公式Q&A 49659・49660 も「このカードを出す」は呪文の中の順に処理）。
// qa4.js の qa4NoteTap と同じく、スナップショット（オブジェクト）ごとに覚える。
// 新しい盤面が届いても、相手がまだ処理していない（その名前のカードが減っていない）古い盤面なら、少しの間（PEND_MS）は同じ名前のカードを隠し続ける。
const GONE = new WeakMap();
const PEND_MS = 6000;
let PEND = []; // { n：名前, k：離れる数, c0：送った時の盤面にあった数, snap：送った時の盤面, at }
const countName = (list, n) => list.filter((o) => nameOf(o) === n).length;
// バトルゾーンから離れる行き先（タップ・パワーの変更・攻撃できないなどは離れない）
const LEAVE = new Set(["hand", "mana", "grave", "deck", "shield", "hyper", "abyss"]);
const nameOf = (o) => (o && typeof o === "object" ? o.n : o) || "";

// 送った効果 x（vsOact の k:"oact"）で、相手のバトルゾーンのどれが離れるかを覚える。
// idx：選んだ相手のクリーチャーの番号（なければ「すべて」の効果として条件に合うものを数える）
// lib：{ matchFilter, oppCard }（SoloPlay.jsx から渡す）
export function mkNoteGone(snap, x, idx, lib) {
  if (!snap || !x || x.zone !== "battle" || x.look || !LEAVE.has(x.to) || !Array.isArray(snap.battle)) return [];
  let add = [];
  if (Array.isArray(idx) && idx.length) add = idx.filter((i) => Number.isInteger(i) && i >= 0 && i < snap.battle.length);
  else if (x.who === "all") {
    const f = x.f || {};
    // 盤面しだいで変わる条件（一番パワーが小さい・数で決まるなど）は、相手の画面の結果を待つ
    if (f.dyn || f.pext || f.cext || x.special) return [];
    add = snap.battle
      .map((o, i) => {
        const c = lib && lib.oppCard ? lib.oppCard(nameOf(o)) : null;
        if (!c || !lib.matchFilter(f, c, "battle")) return -1;
        if (x.tapf && (x.tapf === "untapped" ? !!(o && o.tap) : !(o && o.tap))) return -1;
        return i;
      })
      .filter((i) => i >= 0);
  }
  if (!add.length) return [];
  GONE.set(snap, new Set([...(GONE.get(snap) || []), ...add]));
  const now = Date.now();
  PEND = PEND.filter((p) => now - p.at < PEND_MS);
  const byName = {};
  add.forEach((i) => { const n = nameOf(snap.battle[i]); if (n) byName[n] = (byName[n] || 0) + 1; });
  for (const n of Object.keys(byName)) PEND.push({ n, k: byName[n], c0: countName(snap.battle, n), snap, at: now });
  return add;
}

// まだいる相手のバトルゾーン（離れたと覚えたものを除く）。番号はずれるので、番号を使う所では使わない（出る時の置換・能力の制限を見る所だけ）
export function mkLiveBattle(snap, now = Date.now()) {
  if (!snap || !Array.isArray(snap.battle)) return [];
  const set = GONE.get(snap);
  let list = set && set.size ? snap.battle.filter((_, i) => !set.has(i)) : snap.battle;
  // 送った後に届いた盤面：その名前のカードがまだ減っていなければ（相手が処理する前の古い盤面）、減るはずの数だけ隠す
  PEND = PEND.filter((p) => now - p.at < PEND_MS);
  for (const p of PEND) {
    if (p.snap === snap) continue;
    const c = countName(list, p.n);
    const hide = Math.min(p.k, c - (p.c0 - p.k));
    if (hide <= 0) { p.done = true; continue; } // 相手が処理した盤面が届いた
    let left = hide;
    list = list.filter((o) => (left > 0 && nameOf(o) === p.n ? (left--, false) : true));
  }
  PEND = PEND.filter((p) => !p.done);
  return list;
}
// テスト用：覚えている「まだ処理されていない」分を消す
export function mkResetPend() {
  PEND = [];
}
