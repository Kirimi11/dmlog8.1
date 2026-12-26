// 進行不能（抜けられない強制のくり返し）に気づく（12-26。ユーザーの答え「無効試合にしないで、進行不能になるからできませんみたいにテロップ出してその挙動をできなくして」）
//   競技イベント運営ルール 4.5・公式Q&A 32486・45929：どちらのプレイヤーも他の行動を選べないくり返しは、続けても終わらない
//   ・同じ盤面（両方の場・マナ・手札・墓地・シールド、山札と超GRは並びも）で、同じ効果がまた始まり、その間に自分にも相手にも「選ぶ」所が1つもなかった、が STUCK_N 回続いたら止める
//   ・少しでも選べる所（使う・使わない、2つ以上からの選択、ブロック など）があれば、数え直す（まちがって止めない方を先に考える）
export const STUCK_N = 4;

export const newStuck = () => ({ turn: null, m: new Map(), log: [] });

// 自分の盤面＋相手の盤面の見分け。並びに意味がある山札と超GRは、並びのまま
export function stuckSig(s, opp) {
  const nm = (id) => { const c = s.cards[id]; return c ? c.n || "?" : "?"; }, z = s.z || {};
  const own = [
    (z.battle || []).map((id) => { const c = s.cards[id] || {}; return [c.n, c.tap ? 1 : 0, c.up === false ? 1 : 0, (c.under || []).map(nm).join("+"), (c.seal || []).length, c.frz ? 1 : 0, c.noAtkT === s.turn ? 1 : 0, c.hy ? 1 : 0].join("|"); }).sort(),
    (z.mana || []).map((id) => nm(id) + (s.cards[id] && s.cards[id].tap ? "|T" : "")).sort(),
    ...["hand", "grave", "shield", "hyper", "abyss"].map((k) => (z[k] || []).map(nm).sort()),
    ...["deck", "gr"].map((k) => (z[k] || []).map(nm)),
    (s.tmp || []).map((t) => `${nm(t.id)}|${t.text || ""}|${t.power || 0}`).sort(),
  ];
  const on = (l) => (Array.isArray(l) ? l.map((b) => (b && typeof b === "object" ? `${b.n || "裏"}|${b.tap ? 1 : 0}|${b.u || 0}|${b.sl || 0}` : String(b || "裏"))).sort() : l == null ? 0 : l);
  const o = opp ? [on(opp.battle), on(opp.mana), on(opp.grave), on(opp.shield), Array.isArray(opp.hand) ? opp.hand.length : opp.hand, Array.isArray(opp.deck) ? opp.deck.length : opp.deck] : 0;
  return JSON.stringify([own, o]);
}
export const effSig = (e) => `${e.name}|${e.kind}|${(e.steps || []).map((y) => y.k + (y.to || "") + (y.text || "").slice(0, 20)).join(",")}`;
// 最後まで済ませないといけない手順（唱えた呪文を墓地に置くなど）
const KEEP = new Set(["finish", "castend"]);
export const keepSteps = (steps) => (steps || []).filter((y) => y && KEEP.has(y.k));
const puts = (e) => (e.steps || []).some((y) => y && (y.to === "battle" || /^(?:gr|grsum|summon)$/.test(y.k) || /GR召喚する|バトルゾーンに出す/.test(y.text || "")));

// 効果が始まる所で呼ぶ。e：効果（攻撃は { name, kind:"attack", steps:[] }）、ch：自分と相手が選んだ数。止めるなら true
export function stuckHit(R, turn, sig, e, ch, need = STUCK_N) {
  if (R.turn !== turn || R.m.size > 4000) (R.turn = turn), (R.m = new Map()), (R.log = []);
  const es = effSig(e), k = `${es}#${sig}`, r = R.m.get(k), at = R.log.push({ es, pri: (puts(e) ? 2 : 0) + (keepSteps(e.steps).length ? 0 : 1) }) - 1;
  if (!r || r.ch !== ch) return R.m.set(k, { ch, n: 1, at }), false;
  const lap = R.log.slice(r.at, at), n = r.n + 1;
  R.m.set(k, { ch, n, at });
  if (n < need) return false;
  // 1周の中で、カードを出す効果（くり返しの元）を先に止める。同じなら、はじめに気づいた物
  const top = Math.max(...lap.map((x) => x.pri));
  return lap[0].pri === top;
}
