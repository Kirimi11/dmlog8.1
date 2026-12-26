// 「ループしそうな場面」の見分け（12-26 ユーザー「ループしそうな場面の間はボタンを表示して遠のいたら消える」）
// 出すのは画面の端の小さいボタンだけ（窓は出さない・何も始めない）。見るのは自分の盤面と、自分の操作のログだけ
import { isUse, OPP_LABEL } from "./loopFind.js";

const NAME = /《([^》]+)》/g;
const TURN = /[0-9]+ターン目へ|^ループを宣言/;
export const needN = (p) => (p ? ["hand", "grave", "hyper", "mana", "battle"].reduce((a, z) => a + (p[z] || []).reduce((t, x) => t + 1 + ((x && x.u) || []).length, 0), 0) : 0); // 下に重ねたカードも数える
// 保存したループに近いか：足りない物がないか、4枚以上使うループで足りない物が1つだけで、場のカードが1枚は来ている
export const closeTo = (p, miss, bz) => miss.length === 0 || (miss.length === 1 && needN(p) >= 4 && (!(p.battle || []).length || p.battle.some((b) => bz.includes(b.n))));

// 操作のログ（{ q, label }）の終わりで、同じカードの同じ操作が同じ順に2回（長い並びは1回半）続いているか → { names, len } か null
// 同じ名前のクリーチャーが続けて攻撃しただけ・手でタップしただけでは出さない（カード2種類以上・使う操作2つ以上。攻撃が入る並びは3回から）
export function repTail(labs, from = 0) {
  const L = [];
  for (let i = labs.length - 1; i >= 0 && L.length < 240; i--) { const x = labs[i]; if (x.q <= from || TURN.test(x.label)) break; L.push(x.label); }
  for (let p = 2; p * 1.5 <= L.length && p <= 80; p++) {
    const one = L.slice(0, p);
    let m = 0;
    while (p + m < L.length && L[m] === L[p + m]) m++;
    if (m < p && m * 2 >= p) { // 2周目の半分まで来た：重なった所に使う操作が4つ以上・カードが2種類以上
      const x = L.slice(0, m), k = new Set(x.flatMap((y) => [...y.matchAll(NAME)].map((z) => z[1])));
      if (k.size > 1 && x.filter(isUse).length > 3 && !one.some((y) => OPP_LABEL.test(y))) return { names: [...new Set(one.flatMap((y) => [...y.matchAll(NAME)].map((z) => z[1])))], len: p };
    }
    if (m < p) continue;
    if (one.some((x) => OPP_LABEL.test(x)) || one.filter(isUse).length < 2) continue;
    const names = [...new Set(one.flatMap((x) => [...x.matchAll(NAME)].map((m) => m[1])))];
    if (names.length < 2) continue;
    if (one.some((x) => /攻撃/.test(x)) && !(p * 3 <= L.length && one.every((x, i) => x === L[p * 2 + i]))) continue;
    return { names, len: p };
  }
  return null;
}

// 1回の操作ごとに呼ぶ。w：前の返り値。i：{ turn, mine 自分の番, busy ループを区切っている・回している, q 操作の番号, saved:[{ id, p, miss }], cyc:{ q, names, len }（盤面が前と同じ形に戻った1周）, labs, bz 場の名前, all 自分の見えている置き場の名前 }
// 返り値 { on, why:"saved"|"rep", … }。出たり消えたりしないよう、消すのは少し待つ（番が終わった時・ループを始めた時はすぐ）
const HOLD = 3, GONE = 6;
export function nearStep(w, i) {
  const o = w && w.turn === i.turn ? { ...w } : { turn: i.turn, from: i.q, on: false };
  if (!i.mine || i.busy) return { turn: i.turn, from: i.q, on: false };
  const hit = i.saved.find((x) => closeTo(x.p, x.miss, i.bz));
  if (hit) return { ...o, on: true, why: "saved", id: hit.id, bad: 0 };
  if (o.on && o.why === "saved") {
    const x = i.saved.find((y) => y.id === o.id);
    if (x && x.miss.length <= 2 && o.bad + 1 < HOLD) return { ...o, bad: o.bad + 1 };
    o.on = false;
  }
  const r = i.cyc && i.cyc.q > o.from && i.q - i.cyc.q <= 1 ? i.cyc : repTail(i.labs, o.from);
  if (r) return { ...o, on: true, why: "rep", at: i.q, len: r.len, names: r.names.filter((n) => i.all.includes(n)), bzn: r.names.filter((n) => i.bz.includes(n)), bad: 0 };
  if (o.on) {
    const lost = o.names.some((n) => !i.all.includes(n)), off = o.bzn.some((n) => !i.bz.includes(n));
    o.bad = lost ? o.bad + GONE / HOLD : off ? o.bad + 1 : 0;
    if (o.bad >= GONE || i.q - o.at > Math.max(12, o.len * 2)) o.on = false, o.from = i.q;
  }
  return o;
}
