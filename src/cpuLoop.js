// CPUのループ（担当 cpurl）：
// ①ループの部品をそろえる：あなたが保存したループ（dmlog_loops。一人回し・対戦で宣言したもの）と、解説記事の要約のループの手順は、
//   CPUのデッキに部品があれば「コンボのルート」にする（cpuCombo.js。部品をマナに置かず、決まりの順番で使う）。
// ②ループで決める：CPUが自分の効果で同じ1周を2回くり返した（SoloPlay.jsx の loopTrack が見つけた loopHit）とき、
//   1周の結果が相手にだけ効く（相手のシールドが減る・相手への効果）なら、人と同じく回数を決めてループを宣言する（loopDeclare）。
//   1周で自分の待機中の効果（ストック）が増えるループは宣言しない（引きすぎて山札がなくなる、などがあるため。いままでどおり効果をやめる）。
// 回数：相手のシールドを0にする周の数／相手への効果は ACT_CAP 回（相手のカードは有限なので、それ以上は同じ結果）。
import { ACT_CAP, LOOP_MAX } from "./loopFind.js";

const names = (s) => [...String(s || "").matchAll(/《([^》]+)》/g)].map((m) => m[1]);
// ループの1周のログから、使ったカード（デッキにあるもの）を出てきた順に（6枚まで）
export function loopPieces(labels, deck) {
  const D = new Set(deck || []);
  const out = [];
  (labels || []).forEach((l) => names(l).forEach((n) => D.has(n) && !out.includes(n) && out.push(n)));
  return out.slice(0, 6);
}
// 保存したループ → コンボ（cpuCombo.js の comboBook に足す形）。部品の6割以上がデッキにあるループだけ
export function loopCombos(saved, deck) {
  const out = [];
  (saved || []).forEach((sv) => {
    if (!sv || !Array.isArray(sv.labels)) return;
    const all = [...new Set((sv.labels || []).flatMap(names))];
    const steps = loopPieces(sv.labels, deck);
    if (steps.length < 2 || steps.length < all.length * 0.6) return;
    out.push({ id: "loop:" + sv.id, goal: steps[steps.length - 1], src: "demo", routes: [{ key: "loop:" + sv.id, steps: steps.map((n) => "card:" + n), src: "demo", c: 0, win: 0 }] });
  });
  return out;
}
// 見つけたループを宣言する回数（0＝宣言しない）。h：loopHit、opt：{ oshield（相手のシールドの枚数） }
export function cpuLoopTimes(h, opt = {}) {
  if (!h || (h.gain || []).length || h.manual) return 0;
  const done = h.done || 2;
  if ((h.oppD || 0) < 0) return Math.min(LOOP_MAX, Math.max(done, Math.ceil((opt.oshield == null ? 5 : opt.oshield) / -h.oppD)));
  if ((h.acts || []).length || (h.oppE || 0) > 0) return Math.max(done, ACT_CAP);
  return 0;
}
