// 墓地が空だと何も起きない効果（12-28 ユーザーの依頼：《パーリ騎士の心絵》など）
//   「プレイヤーを1人選ぶ。そのプレイヤーは自身の墓地をシャッフルし、山札の下に置く」は、どちらの墓地も空なら何も起きない。
//   待機中がこういう物だけになったら、聞かずに片づける（SoloPlay の graveAll・graveDrop）。ほかの効果が残っている間は、先に墓地へカードが落ちることがあるので残す
//   「山札に加えてシャッフルする」（《ポクチンちん》など）は、墓地が空でも山札のシャッフルをする（公式Q&A 40247・42956・37038・36771）ので、ここには入らない
// 知らない手順・続きのある手順が1つでもあれば「何も起きない」とは言わない（迷ったら残す）

const toBottom = (x) => x.from === "grave" && x.to === "deck" && !!x.bottom;
const isShuffle = (x) => !!x && x.k === "shuffle" && !x.skipped;
// 相手が自分の画面で行う手順（h3）が、墓地を山札の下に置くだけか
const h3Reset = (x) => x.special === "h3" && (x.steps || []).length > 0 && x.steps.every((y) => (y.k === "all" || y.k === "plall") && toBottom(y) && !y.both);

// steps の from 番目から後ろが、いまの墓地の枚数（me・opp）では何も起きないか
//   opp が null（相手の盤面がまだ届いていない）なら、相手の墓地を見る手順は「分からない」＝残す。fin：呪文の終わりの手順（墓地へ置くなど）があってもよい
export function graveDead(steps, from, { me, opp }, fin = false) {
  const l = (steps || []).slice(from).filter((x) => x && !x.skipped && x.k !== "note");
  let any = false, hit = false;
  for (let i = 0; i < l.length; i++) {
    const x = l[i], noOpp = opp === 0;
    if (fin && (x.k === "finish" || x.k === "castend")) continue;
    if (x.k === "plsel") { any = true; continue; }
    if (x.k === "plall" && toBottom(x) && !isShuffle(l[i + 1])) { if (me || (any && !noOpp)) return false; }
    else if (x.k === "all" && x.from === "grave" && !x.both && (x.to !== "deck" || x.bottom) && !isShuffle(l[i + 1])) { if (me) return false; }
    else if (x.k === "pick" && x.from === "grave" && !x.from2 && !x.froms && !x.zones && !x.either && !isShuffle(l[i + 1])) { if (me) return false; }
    else if (x.k === "oact" && x.who === "opp" && h3Reset(x)) { if (!noOpp) return false; }
    else return false;
    hit = true;
  }
  return hit;
}

// 待機中の効果1つぶん。途中まで進んだ物・置き換え・相手に頼まれた物・宣言した物は、ここでは扱わない（いつもどおり処理する）
export const graveDeadE = (e, n) => !!e && !e.cont && !(e.i > 0) && !e.sq && !e.svO && !e.sba && !e.decl && !e.cut && !/^(?:s4repl|oppfx|smax|onien)$/.test(e.kind || "") && graveDead(e.steps, 0, n);
export const hasPlsel = (e) => ((e && e.steps) || []).some((x) => x.k === "plsel" && !x.skipped);

export const GRAVE_SAY = "墓地がないので";
export const graveSay = (l, rest) => `${GRAVE_SAY}${l.map(([n, c]) => `《${n}》${c > 1 ? `×${c}` : ""}`).join("")}の${rest ? "残りの" : ""}効果は何もしなかった`;
