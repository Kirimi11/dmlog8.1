// 数字の集まり（12-25）：ループで何度も使えると証明できた「数字を1つ選ぶ」効果を、「0〜999と∞」のようにまとめて宣言する。
// 1000回を1つずつ処理せず、"0〜999・∞" という1つの文字で持つ（効果の文の「宣言した数字（0〜999・∞）」にも、そのまま入る）。
// ∞ は、それより大きい数を選べない1つの数字（総合ルール 108.1c）。コスト∞のカードだけに合う（公式Q&A：数字を選ぶ・言う効果で∞も選べる）
export const NUMS = "[\\d〜・∞]+";
export const NUM_ALL = "0〜999・∞";
const LIM = 99999;
const parts = (v) => String(v == null ? "" : v).split("・").map((p) => { const m = p.match(/^(\d+)(?:〜(\d+))?$/); return m ? [+m[1], m[2] == null ? +m[1] : +m[2]] : null; }).filter(Boolean);
// 並べ直して、つながる所をまとめる："3・0〜2・∞・7" → "0〜3・7・∞"
export function numNorm(v) {
  const inf = String(v == null ? "" : v).includes("∞"), out = [];
  parts(v).map(([a, b]) => [Math.min(a, b, LIM), Math.min(Math.max(a, b), LIM)]).sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { const p = out[out.length - 1]; if (p && a <= p[1] + 1) p[1] = Math.max(p[1], b); else out.push([a, b]); });
  return [...out.map(([a, b]) => (a === b ? `${a}` : `${a}〜${b}`)), ...(inf ? ["∞"] : [])].join("・");
}
export const numSize = (v) => parts(numNorm(v)).reduce((t, [a, b]) => t + b - a + 1, 0) + (String(v || "").includes("∞") ? 1 : 0);
export const numAdd = (v, w) => numNorm([v, w].filter(Boolean).join("・"));
export function numDrop(v, w) { // 集まり v から、ひとまとまり w（"3"・"0〜9"・"∞"）を外す
  const k = /^\d+$/.test(w) ? +w : null;
  return numNorm(String(v || "").split("・").filter((p) => p && p !== w).flatMap((p) => { const m = k != null && p.match(/^(\d+)〜(\d+)$/); return m && k >= +m[1] && k <= +m[2] ? [k > +m[1] && `${m[1]}〜${k - 1}`, k < +m[2] && `${k + 1}〜${m[2]}`].filter(Boolean) : p; }).join("・")); // 続いた数の途中の1つだけも外せる
}
// カードのコスト：∞ は Infinity、数字がないもの（マナコストなし）は 0（前からの読み方と同じ）
export const costNum = (k) => (String(k == null ? "" : k).includes("∞") ? Infinity : parseInt(k, 10) || 0);
// k（数か Infinity）が、集まり v に入っているか。v は 5 のような数でもよい
export const numHas = (v, k) => (k === Infinity ? String(v).includes("∞") : parts(v).some(([a, b]) => k >= a && k <= b));
// 宣言した数字で働く手順だけを、効果の残りの手順から取り出す（カードを引くなど、数字に関係ない手順は入れない）。まとめて宣言できない形なら []
export function numSteps(steps) {
  const l = (steps || []).filter((y) => y && ((y.f && y.f.declK) || /(?:その|選んだ)数字/.test(y.text || "") || (y.k === "restrict" && /同じコスト/.test(y.text || ""))));
  return l.every((y) => ["restrict", "opp", "oact", "manual"].includes(y.k)) ? l : []; // 自分の手札を捨てるなど（滅亡ルーレット）が混ざるものは、まとめない
}
// 効果の全部が「数字を選ぶ＋その数字で働く」だけか（待機にたまった効果を、まとめて1回で使えるか。カードを引くなどがあれば、1つずつ使う）
export const numOnly = (steps) => { const l = (steps || []).filter((y) => y && y.k !== "finish" && y.k !== "note" && y.k !== "declare"); return l.length > 0 && numSteps(l).length === l.length; };
