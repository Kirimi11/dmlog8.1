// CSシミュレーターの「大会のルール」（12-27 ユーザー指示「細かいルール設定をつけれるように」）。純粋な関数と保存だけ。画面は CsRules.jsx。
// cs.rule に、初めの設定とちがう所だけを入れる（なければ今までどおり）。何回も回す計算（csSim.js の runCs）と、自分で参加するCS（csPlay.js）の両方が使う。
// 公式の競技ルール（2019年版）の目安：予選の回戦数は 8人3・16人4・32人5・64人6・128人7、ふつうは1本勝負、予選の時間切れは両者負け、決勝の時間切れはシールドの多い方→予選の上位、決勝の先攻は予選の上位
import { defaultCut, swissRounds } from "./csSim.js";

export const RULE0 = {
  people: 0, // 参加人数（0＝分布のまま）
  rounds: 0, // 予選の回戦数（0＝人数に合わせる）
  drop: 0, // 何敗したら予選をやめるか（0＝全部やる）
  cut: null, // 決勝に進む人数（null＝人数に合わせる・1＝決勝なし）
  maxLoss: null, // この敗数以下の全員が決勝へ（null＝人数で決める）
  boQ: 1, boF: 1, boL: 1, // 予選・決勝トーナメント・最後の決勝戦：1＝1本勝負、3＝2本先取
  next: "loser", // 2本先取の2本目からの先攻：loser＝前の試合で負けた方、random（自分で参加する時だけ）
  pair: "rank", // 決勝の組み合わせ：rank＝予選の順位、random＝くじ引き
  firstF: "random", // 決勝の先攻：random・rank＝予選の上位
  tie: "opp", // 勝ち数が同じ時：opp＝当たった相手の勝ち数、random
  third: false, // 3位決定戦（自分で参加する時だけ）
  limit: 0, // 1試合の制限時間（分。0＝なし）
  dl: 5, // 制限時間がある時に、予選の試合が時間切れで両者負けになる見込み（%）
};
export const PRESETS = [
  { name: "おまかせ", rule: {} },
  { name: "5回戦・上位16人", rule: { rounds: 5, cut: 16, limit: 25 } },
  { name: "2敗でやめる", rule: { drop: 2, maxLoss: 1 } },
  { name: "決勝戦だけ2本先取", rule: { boL: 3, firstF: "rank" } },
];
const N = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v || 0)));
// こわれた値・知らない値は初めの設定に。初めの設定と同じ物は書かない
export function cleanRule(r) {
  const o = {};
  const x = { ...RULE0, ...(r && typeof r === "object" ? r : {}) };
  const v = {
    people: x.people ? N(x.people, 2, 512) : 0, rounds: N(x.rounds, 0, 15), drop: N(x.drop, 0, 9),
    cut: x.cut == null || !Number.isFinite(+x.cut) ? null : N(x.cut, 1, 512), maxLoss: x.maxLoss == null || !Number.isFinite(+x.maxLoss) ? null : N(x.maxLoss, 0, 9),
    boQ: +x.boQ === 3 ? 3 : 1, boF: +x.boF === 3 ? 3 : 1, boL: +x.boL === 3 ? 3 : 1,
    next: x.next === "random" ? "random" : "loser", pair: x.pair === "random" ? "random" : "rank", firstF: x.firstF === "rank" ? "rank" : "random", tie: x.tie === "random" ? "random" : "opp",
    third: !!x.third, limit: N(x.limit, 0, 180), dl: N(x.dl, 0, 50),
  };
  Object.keys(RULE0).forEach((k) => v[k] !== RULE0[k] && (o[k] = v[k]));
  return o;
}
// 実際に使う数。players：参加人数（withMe の答え）
export function ruleOf(cs, players) {
  const r = { ...RULE0, ...cleanRule(cs && cs.rule) };
  const auto = r.people ? defaultCut(players) : (cs && cs.finalists) || defaultCut((cs && cs.players) || players);
  return {
    ...r, players,
    rounds: r.rounds || (cs && cs.rounds) || swissRounds(r.people ? players : (cs && cs.players) || players),
    cut: r.cut == null ? Math.min(auto, players) : r.cut,
    dl: r.limit ? r.dl : 0,
  };
}
// 組み合わせがおかしい所（空なら回せる）。R：ruleOf の答え
export function ruleErr(R) {
  const e = [];
  if (R.players < 2) e.push("参加人数は2人からです。");
  if (R.maxLoss == null && R.cut > R.players) e.push(`決勝に進む人数（${R.cut}人）が、参加人数（${R.players}人）より多くなっています。`);
  if (R.maxLoss != null && R.drop && R.maxLoss >= R.drop) e.push(`${R.drop}敗で予選をやめるので、決勝は「${R.drop - 1}敗以下」までにしてください。`);
  if (R.maxLoss != null && R.maxLoss >= R.rounds) e.push(`予選が${R.rounds}回戦なので、「${R.maxLoss}敗以下」だと全員が決勝に進みます。`);
  if (R.rounds > R.players - 1 && R.players >= 2) e.push(`${R.players}人で予選${R.rounds}回戦だと、同じ相手と何度も当たります。${R.players - 1}回戦までにしてください。`);
  return e;
}
const BO = { 1: "1本勝負", 3: "2本先取" };
// いまのルールを1行で
export function ruleLine(R) {
  const fin = R.maxLoss != null || R.cut > 1;
  const same = R.boQ === R.boF && R.boF === R.boL;
  return [
    `参加${R.players}人`,
    `予選${R.rounds}回戦${R.drop ? `（${R.drop}敗でやめる）` : ""}`,
    R.maxLoss != null ? `${R.maxLoss ? `${R.maxLoss}敗以下` : "全勝"}の全員が決勝へ` : R.cut > 1 ? `上位${R.cut}人が決勝へ` : "決勝なし（予選1位が優勝）",
    !fin ? BO[R.boQ] : same ? BO[R.boQ] : `予選${BO[R.boQ]}・決勝${BO[R.boF]}${R.boL !== R.boF ? `・決勝戦${BO[R.boL]}` : ""}`,
    fin && R.pair === "random" ? "決勝はくじ引き" : "",
    R.limit ? `1試合${R.limit}分` : "時間制限なし",
  ].filter(Boolean).join("・");
}

// ---- 名前をつけて残した設定（この端末だけ） ----
const KEY = "dmlog_cs_rules";
export function loadRules() {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) || "[]");
    return (Array.isArray(l) ? l : []).filter((x) => x && x.name).map((x) => ({ name: String(x.name), rule: cleanRule(x.rule) }));
  } catch {
    return [];
  }
}
export function saveRules(l) {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* 容量いっぱい */ }
  return l;
}
// 同じ名前なら入れ替える
export const putRule = (l, name, rule) => { const n = String(name || "").trim().slice(0, 30); return n ? [...l.filter((x) => x.name !== n), { name: n, rule: cleanRule(rule) }] : l; };
