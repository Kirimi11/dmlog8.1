// CPU が使っていなかった動きの使いどころ（12-28。「改善の提案」の「使える動きを全部使う」＝強化のスイッチ moves）。
// 使えるかどうか（条件・コスト・公式の決まり）は SoloPlay.jsx の、人の画面と同じ関数で調べる。ここは「使うと得か」だけを決める。カードの名前は見ない。
// 1つずつ測る時のスイッチ：mvN（相手の攻撃の時：ニンジャ・ストライク・逆転撃）・mvD（自分の攻撃の時：D・D・D・キリフダッシュ）・mvK（そのためにマナを残して先に攻撃する）
//   mvR（「少なくしてもよい」軽減）・mvZ（マナゾーン・墓地から出す）・mvH（ハイパー化）
import { cpuFlags } from "./cpuFlags.js";
import { costOf } from "./build/buildCards.js";
import { powOf } from "./cpuSwap.js";

export const mvOn = (k) => { const f = cpuFlags(); return !!(f.moves ? f[k] !== 0 : f[k]); };
const txt = (c) => [c, ...((c && c.b) || [])].map((f) => (f && f.e) || "").join("\n").normalize("NFKC");
const ETB = /このクリーチャーが出た時[^\n]*相手の[^\n]*(?:破壊|手札に戻|マナゾーンに|山札の|墓地に|封印|タップ|パワーを-|深淵送り|攻撃を中止|攻撃できない)/;

// 相手の攻撃の時に使う物を1つ選ぶ。l＝[{ kind: "ninja" | "gyaku", c, pick }]、oa＝相手の攻撃、q＝{ shields, block:場にブロックできるクリーチャーがいる, atkCost }
export function defPick(l, oa, q) {
  const pl = !oa || oa.target === "player" || oa.target == null;
  const dead = pl && (!!oa.direct || q.shields <= 0); // このまま受けると負ける
  const br = Math.max(1, +oa.breaks || 1);
  const v = l.map((x) => {
    const t = txt(x.c);
    let s = 0;
    if (x.kind === "ninja") {
      const blk = /(?:^|\n)\s*(?:[^\n]*・)?ブロッカー/.test(t), hit = ETB.test(t), stay = /(?:^|\n)\s*EXライフ/.test(t);
      // コストを支払わずに出て、EXライフがあれば場に残る：いつでも得。ほかはターンの終わりに山札の下へ行くので、攻撃を止められる時だけ
      if (stay) s = 6;
      else if (blk || hit) s = dead ? 9 : pl && (br >= 2 || q.shields <= 3) ? 3 : 0;
      if (dead && (blk || hit)) s += 5;
      else if (dead) s = 0.5;
    } else if (x.kind === "gyaku") {
      // 次の自分のターンのはじめにマナを払う（払えることは呼ぶ側で見ている）：とどめ・大きいクリーチャー・残りのシールドが少ない時
      if (dead) s = q.block ? 2 : 8;
      else if (q.atkCost >= 5 || br >= 2 || (pl && q.shields <= 2)) s = 2.5;
    }
    return { x, s };
  }).filter((y) => y.s > 0).sort((a, b) => b.s - a.s);
  return v[0] ? v[0].x : null;
}

// 攻撃の時に使うカードのために、先に攻撃するか。sp＝[{ c, cost（攻撃の時のコスト）}]（払える物だけ）、can＝いま使えるカード（info の形）、free＝使えるマナの数
//   先に使いたいカードと両方は使えない時だけ、カードに書いてあるコストの大きいほうを選ぶ（ふつうに出せる物より得な時だけ待つ）
export function keepFor(sp, can, free) {
  const s = sp.slice().sort((a, b) => (costOf(b.c) || 0) - (costOf(a.c) || 0))[0];
  if (!s) return null;
  const big = can.filter((x) => x.id !== s.id).sort((a, b) => (b.print || b.cost) - (a.print || a.cost))[0];
  if (big && (big.print || big.cost) > (costOf(s.c) || 0)) return null;
  return s;
}

// マナゾーン・墓地から出すカード：手札のカードで足りる時は手札から（マナを1枚へらす・墓地の部品を使うため）。
// temp＝ターンの終わりに山札の下へ行く（アビスラッシュ・ナイトラッシュなど）：場に残るカードのほうを先に使う（同じ重さで比べると、デアリアトムが 62→57 に弱くなった）。出た時に相手のカードをどかす物（《アビスガルド＝ジャシン帝》など）は、場を離れても得なので下げない
// hand＝手札から選んだカード（なければ null）
export function zonePick(l, hand, free) {
  const s = l.map((x) => ({ x, v: (x.print || x.cost) + Math.min(3, (x.power || 0) / 4000) - (x.z === "mana" ? 1 : 0) - (x.temp && !ETB.test(txt(x.c)) ? 4 : 0) })).sort((a, b) => b.v - a.v)[0];
  if (!s) return null;
  if (!hand) return s.x;
  const hv = (hand.print || hand.cost) + Math.min(3, (hand.power || 0) / 4000);
  return hand.cost + s.x.cost > free && s.v > hv + 1 ? s.x : null;
}

// ハイパー化：タップしても損をしないクリーチャー（いま攻撃できない）だけをコストにする。l＝[{ id, c, busy：攻撃できる, blk }]
export function hyperCost(l, n) {
  const f = l.filter((x) => !x.busy).sort((a, b) => (a.blk ? 1 : 0) - (b.blk ? 1 : 0) || powOf(a.c) - powOf(b.c));
  return f.length >= n ? f.slice(0, n).map((x) => x.id) : null;
}
