// デッキ構築のルール（ゾーン・フォーマット）と、初動チェックの確率計算
// カードの種類から、メイン／超次元／超GR／特殊（ゲーム開始時に置くカード）のどこに入るかを決める。

export const FORMATS = [
  { id: "advance", label: "アドバンス", main: 40, extra: true, reg: true, note: "殿堂レギュレーションどおり（超次元・超GRも使える）" },
  { id: "original", label: "オリジナル", main: 40, extra: false, reg: true, note: "超次元・超GR・ゲーム開始時に置くカードは使えない。殿堂はアドバンスと同じリストで確認" },
  { id: "zero", label: "殿堂ゼロ", main: 40, extra: true, reg: false, note: "殿堂入り・プレミアム殿堂の制限なし" },
  { id: "duepa", label: "デュエパーティー", main: 60, extra: false, reg: false, highlander: true, note: "パートナーを含めて60枚・同名1枚まで・パートナーの文明のカードだけ" },
];

// デッキの中身からフォーマットを自動で決める（保存の時・既存デッキの分類し直し。docs/features/app-data.md）
// 決まり（上から順に見る）：
// 1. 殿堂レギュレーションに違反している（プレミアム殿堂を入れた・殿堂入りを2枚以上・プレミアム殿堂コンビ）→ 殿堂ゼロ
// 2. 超次元ゾーン・超GRゾーン・ゲーム開始時に置くカード（禁断・零龍など）がある → アドバンス（オリジナルではこれらは使えない）
// 3. どれもない → オリジナル
// デュエパーティーは作り方がちがうので、自動では変えない（呼ぶ側で除く）。
// opt：zoneOf(name) → "main"/"hyper"/"gr"/"special"、regOf(name) → "premium"/"hall"/null、combos：プレミアム殿堂コンビ（名前の組）、norm：名前をそろえる関数
export function autoFormat(cards, { zoneOf, regOf, combos = [], norm = (x) => x } = {}) {
  const cs = (cards || []).filter((x) => x && x.n && x.q > 0);
  const over = cs.some((x) => {
    const r = regOf ? regOf(x.n) : null;
    return (r === "premium" && x.q > 0) || (r === "hall" && x.q > 1);
  });
  const names = new Set(cs.map((x) => norm(x.n)));
  const clash = (combos || []).some((p) => Array.isArray(p) && p.length > 1 && p.every((m) => names.has(norm(m))));
  if (over || clash) return "zero";
  if (zoneOf && cs.some((x) => zoneOf(x.n) !== "main")) return "advance";
  return "original";
}
// 理由（エディタに出す一言）
export function autoFormatReason(cards, opt = {}) {
  const { zoneOf, regOf, combos = [], norm = (x) => x } = opt;
  const cs = (cards || []).filter((x) => x && x.n && x.q > 0);
  const p = cs.find((x) => regOf && regOf(x.n) === "premium");
  if (p) return `《${p.n}》はプレミアム殿堂`;
  const h = cs.find((x) => regOf && regOf(x.n) === "hall" && x.q > 1);
  if (h) return `《${h.n}》は殿堂入りで${h.q}枚`;
  const names = new Set(cs.map((x) => norm(x.n)));
  const c = (combos || []).find((q) => Array.isArray(q) && q.length > 1 && q.every((m) => names.has(norm(m))));
  if (c) return `${c.join(" ＋ ")} はプレミアム殿堂コンビ`;
  const e = zoneOf && cs.find((x) => zoneOf(x.n) !== "main");
  if (e) return `《${e.n}》は${{ hyper: "超次元ゾーン", gr: "超GRゾーン", special: "ゲーム開始時に置くカード" }[zoneOf(e.n)] || "メインデッキの外"}`;
  return "超次元・超GRなどの外のゾーンがない";
}

export function formatOf(id) {
  return FORMATS.find((f) => f.id === id) || FORMATS[0];
}

export const ZONES = [
  { id: "main", label: "メインデッキ" },
  { id: "hyper", label: "超次元ゾーン", max: 8, per: 4 },
  { id: "gr", label: "超GRゾーン", max: 12, per: 2 },
  { id: "special", label: "特殊（ゲーム開始時に置くカード）", per: 1 },
  { id: "merged", label: "合体後のカード（枚数に数えない・入れなくても出せる）", per: 4 },
];

function typesOf(c) {
  return c ? [c, ...(c.b || [])].map((f) => f.t || "") : [];
}

// 合体後のカード（キング・クリーチャー、ディメンジョン・スーパー・クリーチャー、《新世界秩序》）：現実ではセルの裏面で、独立したカードではない（総合ルール 812・Q&A 49932）。
// 超次元ゾーンの枚数に数えず、対戦では専用の置き場（s.z.mg）に入れる。セルがデッキにそろっていれば自動で用意する（SoloPlay の setup）
export const isMerged = (c) => !!c && (typesOf(c).some((t) => /^(?:キング・クリーチャー|ディメンジョン・スーパー・クリーチャー)$/.test(t)) || (c.n === "新世界秩序" && !c._cell));

// デッキの画面での置き場（合体後のカードは、どのゾーンの枚数にも数えない）
export const deckZone = (c) => (isMerged(c) ? "merged" : cardZone(c));

export function cardZone(c) {
  if (isMerged(c)) return "hyper";
  const ts = typesOf(c);
  if (ts.some((t) => /GRクリーチャー/.test(t))) return "gr";
  if (ts.some((t) => /サイキック|ドラグハート|デュエルメイト|^キング・クリーチャー$|^ディメンジョン・スーパー・クリーチャー$/.test(t))) return "hyper"; // 並列 H：キング・クリーチャーはゲーム開始時に超次元ゾーン（キング・セルを合体させて召喚する）
  // 禁断機関 VV-8・ドキンダム・アポカリプス・FORBIDDEN SUNRISE などのマナコストのあるカードはふつうにメインデッキに入れる
  // （禁断の鼓動の裏の面〔fr のあるもの〕・コスト99以上・マナコストなしだけがゲーム開始時に置く特殊なカード）
  if (c && !c.fr && /^\d+$/.test(String(c.k || "")) && +c.k < 99 && ts.some((t) => /^(?:禁断クリーチャー|禁断フィールド)$/.test(t))) return "main";
  if (ts.some((t) => /禁断クリーチャー|禁断フィールド|零龍星雲|零龍クリーチャー/.test(t))) return "special";
  // ゲーム開始時にバトルゾーンに置く禁断の鼓動（禁断 ～封印されしX～）・零龍の儀（滅亡の起源 零無）：コストのないもの
  if (c && c.k === "マナコストなし" && ts.some((t) => /禁断の鼓動|零龍の儀/.test(t))) return "special";
  return "main";
}

// 文明：無色・ゼロは文明なし
// 担当 qa5・qa6：希望のジョー星がバトルゾーンにある間は、盤面のすべてのカードが文明を失う（一人回し・対戦の画面が setNoCiv で切りかえる）。
// 盤面の計算（boardCivs・fx/twin.js）だけが見る。デッキ分析・デッキ作成・カード図鑑の civsOf はいつも元の文明（照合6で直した）
let NOCIV = false;
export function setNoCiv(v) {
  NOCIV = !!v;
}
export const noCiv = () => NOCIV;
// 盤面のカードの文明（ジョー星がいる間は文明なし）
export function boardCivs(c) {
  return NOCIV ? [] : civsOf(c);
}
export function civsOf(c) {
  // データの「自然[ジョーカーズ]」「VR  水」「闇？」などは文明の言葉だけを見る
  const civ = (v) => (String(v).match(/光|水|闇|火|自然|無色|ゼロ/) || [String(v).trim()])[0];
  return c ? [...new Set([c, ...(c.b || [])].flatMap((f) => (f.c || []).map(civ)))].filter((v) => v && v !== "無色" && v !== "ゼロ") : [];
}

// デュエパーティーのパートナーにできるか（コスト5以上のクリーチャー）
export function canBePartner(c) {
  return !!c && /クリーチャー/.test(c.t || "") && parseInt(c.k, 10) >= 5;
}

// 山札 N 枚に当たりが K 枚あるとき、n 枚引いて当たりを引く平均枚数と、1枚以上引く確率（%）
export function firstMoveOdds(N, K, n) {
  if (!(N > 0) || !(K > 0) || !(n > 0)) return { avg: 0, p: 0, p2: 0 };
  n = Math.min(n, N);
  K = Math.min(K, N);
  let miss = 1; // 1枚も引かない確率 = C(N-K, n) / C(N, n)
  for (let i = 0; i < n; i++) miss *= Math.max(0, N - K - i) / (N - i);
  // ちょうど1枚引く確率 = K × C(N-K, n-1) / C(N, n)（超幾何分布）
  const one = (K * combo(N - K, n - 1)) / combo(N, n);
  return { avg: (K * n) / N, p: (1 - miss) * 100, p2: K < 2 || n < 2 ? 0 : Math.max(0, 1 - miss - one) * 100 };
}

// カードごとの確率：1〜turns ターン目までに1枚以上引けている確率（%）。先攻は手札が 4+ターン、後攻は 5+ターン（シールドは見えないので数えない）
export function turnOdds(N, K, turns = 5) {
  const out = [];
  for (let t = 1; t <= turns; t++) out.push({ t, first: firstMoveOdds(N, K, 4 + t).p, second: firstMoveOdds(N, K, 5 + t).p });
  return out;
}

// 組み合わせの数 C(a, b)（40枚程度なら小数の誤差は気にならない）
function combo(a, b) {
  if (b < 0 || b > a) return 0;
  b = Math.min(b, a - b);
  let r = 1;
  for (let i = 1; i <= b; i++) r = (r * (a - b + i)) / i;
  return r;
}

export const SHUF = { n: 0 }; // 切り直した回数（山札の中身を本人が知っているかを数える。src/loopProve.js の deckSee）
export function shuffle(a) {
  SHUF.n++;
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 並べ替え
export const DECK_SORTS = [
  ["cost", "コスト順"],
  ["civ", "文明順"],
  ["count", "枚数順"],
  ["type", "タイプ順"],
  ["new", "新カード順"],
  ["added", "入れた順"],
  ["mine", "自分で並べた順"],
];
// カード検索：名前か条件があれば探す。何も入れていなくても「一致度順」以外の並べ替えを選んだら、すべてのカードを並べる（browse）
export function searchMode(q, condCount, sort) {
  const typed = !!String(q || "").trim() || condCount > 0;
  const browse = !typed && !!sort && sort !== "match";
  return { browse, active: typed || browse };
}
// 自分で並べた順（デッキの order：カード名の並び）。デッキにないカード・同じ名前の2つ目は消す
export function cleanOrder(order, cards) {
  const have = new Set((cards || []).map((x) => x.n));
  const seen = new Set();
  return (Array.isArray(order) ? order : []).filter((n) => typeof n === "string" && have.has(n) && !seen.has(n) && seen.add(n));
}
// 並んでいる名前 names（いまの見た目の順）の n を前（dir=-1）・後ろ（dir=1）へ1つ動かした並び。
// same(a, b) が false の相手（別のゾーンなど）とは入れかえない。動かせないときは null
export function moveInOrder(names, n, dir, same = () => true) {
  const i = names.indexOf(n);
  if (i < 0) return null;
  for (let j = i + dir; j >= 0 && j < names.length; j += dir) {
    if (!same(names[j], n)) continue;
    const r = names.slice();
    r[i] = names[j];
    r[j] = n;
    return r;
  }
  return null;
}
// 並んでいる名前 names の n を、to のいる場所へ動かした並び（前から後ろへなら to のうしろ、後ろから前へなら to のまえ）。
// 並べ替えで「カードをタップ → 置きたい場所のカードをタップ」に使う。same(to, n) が false（別のゾーン）や動かせないときは null
export function moveToInOrder(names, n, to, same = () => true) {
  const i = names.indexOf(n);
  const j = names.indexOf(to);
  if (i < 0 || j < 0 || i === j || !same(to, n)) return null;
  const r = names.slice();
  r.splice(i, 1);
  r.splice(j, 0, n);
  return r;
}
const CIV_ORDER = ["光", "水", "闇", "火", "自然"];
function typeRank(c) {
  const t = (c && c.t) || "";
  if (/進化/.test(t)) return 1;
  if (/クリーチャー/.test(t)) return 0;
  if (/呪文/.test(t)) return 2;
  if (/タマシード/.test(t)) return 3;
  return 4;
}
export const newRank = (c) => (c && typeof c.o === "number" ? c.o : 1e6);
export function sortDeckRows(rows, mode, order) {
  const cost = (x) => {
    const k = parseInt(x.c && x.c.k, 10);
    return isNaN(k) ? 99 : k;
  };
  const byCost = (a, b) => cost(a) - cost(b) || a.n.localeCompare(b.n, "ja");
  const civKey = (x) => {
    const cs = civsOf(x.c);
    if (!cs.length) return 9;
    if (cs.length > 1) return 6 + cs.length / 10;
    return CIV_ORDER.indexOf(cs[0]);
  };
  const r = rows.map((x, i) => ({ ...x, _i: i }));
  if (mode === "added") return r;
  // 自分で並べた順：order にあるカードはその順、ないカード（あとで入れたなど）はうしろに入れた順
  if (mode === "mine") {
    const at = new Map((Array.isArray(order) ? order : []).map((n, i) => [n, i]));
    const pos = (x) => (at.has(x.n) ? at.get(x.n) : 1e6 + x._i);
    return r.sort((a, b) => pos(a) - pos(b));
  }
  if (mode === "civ") return r.sort((a, b) => civKey(a) - civKey(b) || byCost(a, b));
  if (mode === "count") return r.sort((a, b) => b.q - a.q || byCost(a, b));
  if (mode === "type") return r.sort((a, b) => typeRank(a.c) - typeRank(b.c) || byCost(a, b));
  // 新カード順：はじめて発売された日が新しいものから（c.o が小さいほど新しい。わからないものは後ろ。tools/carddata/release_order.py）
  if (mode === "new") return r.sort((a, b) => newRank(a.c) - newRank(b.c) || byCost(a, b));
  return r.sort(byCost);
}
