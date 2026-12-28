// 12-28（ユーザー「メクレイドを好きなだけできる状況で山札の枚数が3の倍数でない時、山札の配列を好きに変えられる」）
// 「上から k 枚を見て、何も取らず、好きな順序で山札の下に置く」を何回でもできる時に、山札 n 枚をどこまで並べられるか
//   k が n を割り切らない：1回ごとに組の切れ目がずれて、となり合う札の入れかえが全部できる → どんな並びでも
//   k が n を割り切る：上から k 枚ずつの組が変わらない → 組の中の並びと、どの組が上に来るか（組どうしの前後は回るだけ）
//   n が k 以下：全部見えているので、どんな並びでも。k が1枚：回すだけ
// tools/deckarr-test.mjs で、小さい枚数の全部の並びと突き合わせて確かめている
export function arrKind(n, k) {
  if (!(n > 1) || !(k > 0)) return "none";
  if (k === 1) return "turn";
  return n <= k || n % k ? "all" : "group";
}
// いまの山札 deck（上から）で、上に pick の順に置けるか・次に選べる札は何か
export function arrNext(deck, k, pick) {
  const kind = arrKind(deck.length, k), used = new Set(pick), free = deck.filter((x) => !used.has(x));
  if (kind === "all") return free;
  if (kind === "none" || kind === "turn") return pick.length ? [] : kind === "turn" ? deck : [];
  const at = Math.floor(pick.length / k), G = (i) => deck.slice(i * k, i * k + k), m = deck.length / k;
  if (!pick.length) return deck;
  const g0 = Math.floor(deck.indexOf(pick[0]) / k); // はじめに選んだ札の組が上に来て、そのあとは今の順に回る
  return G((g0 + at) % m).filter((x) => !used.has(x));
}
// pick を上に置いた後の山札（残りは、今の並びのまま）。できない並びなら null
export function arrange(deck, k, pick) {
  if (!pick.length) return deck.slice();
  for (let i = 0; i < pick.length; i++) if (!arrNext(deck, k, pick.slice(0, i)).includes(pick[i])) return null;
  const kind = arrKind(deck.length, k), rest = deck.filter((x) => !pick.includes(x));
  if (kind === "all") return [...pick, ...rest];
  if (kind === "turn") { const i = deck.indexOf(pick[0]); return [...deck.slice(i), ...deck.slice(0, i)]; }
  const m = deck.length / k, g0 = Math.floor(deck.indexOf(pick[0]) / k), out = pick.slice();
  for (let j = 0; j < m; j++) deck.slice(((g0 + j) % m) * k, ((g0 + j) % m) * k + k).forEach((x) => !out.includes(x) && out.push(x));
  return out;
}
export const arrHead = (n, k) => ({ all: "山札を好きな順に並べられる", group: `山札を、上から${k}枚ずつの組の中だけ並べかえられる`, turn: "山札の上のカードを、好きな所まで下に送れる" })[arrKind(n, k)] || "";
