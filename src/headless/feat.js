// 画面なしの対戦：本当の盤面 → 形勢の判断（src/cpuValue.js）に渡す形。練習の対戦（cpuSim.js）の盤面 G と同じ名前にそろえる
import { simCard } from "../cpuSim.js";
const sc = new Map();
const card = (c) => { let x = sc.get(c.n); if (!x) sc.set(c.n, (x = simCard(c))); return x; };
// Q：makePair の物、me："a" か "b"。返り値 G の P[0] が me
export function gameView(Q, me) {
  const P = [me, me === "a" ? "b" : "a"].map((k) => {
    const x = Q.S[k].w.__dmlogCpuNow(), s = x.st, bs = x.bs();
    const el = (id) => ({ c: card(s.cards[id].c || { n: s.cards[id].n }) });
    return {
      hand: s.z.hand.map(el), mana: s.z.mana.map((id) => ({ ...el(id), tap: s.cards[id].tap })), grave: s.z.grave.map(el), shield: s.z.shield, deck: s.z.deck, turn: s.turn, my: x.me,
      board: s.z.battle.filter((id) => s.cards[id].up !== false && s.cards[id].c && !(s.cards[id].seal || []).length).map((id) => { const c = card(s.cards[id].c); return { c: { ...c, power: (bs[id] || {}).power || c.power || 0, brk: c.creature ? x.brk(id) : 0 }, n: s.cards[id].n, tap: !!s.cards[id].tap, sick: s.cards[id].bt === s.turn }; }),
    };
  });
  return { P, first: 0, T: P[0].my ? 0 : 1 }; // valueFeat の「番の人」：(first+T)%2 が 0 なら me の番
}
