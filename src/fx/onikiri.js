// 担当 onikiri：《勝利宣言 鬼丸「V」》と《「必勝」の頂 カイザー「刃鬼」》を自動で動かす
// ・鬼丸「V」：攻撃の終わりに、負けるか中止するまでパワー・ガチンコ・ジャッジ（b5.js のくり返し b5loop・hunt6.js のCPUのやめ方を使う）。
//   勝った回数、「相手は自身の、クリーチャーまたはシールドを1つ選び、持ち主のマナゾーンに置く」
//   → 対戦：相手の画面に「自分のクリーチャーまたはシールドを1つ選んでマナへ」を勝った回数ぶん送る（h3.js と同じ special:"h3"。CPUも同じ）
//   → 一人回し：相手のクリーチャーはいないので、相手のシールドを勝った回数ぶん減らす（相手のマナは数えていない）
// ・刃鬼：召喚によって出た時（sumOnly）、相手のシールドを数え、その回数ガチンコ・ジャッジ（やめない）。勝った数、ハンターを1体ずつ墓地・マナ・手札から出す
// 公式Q&A（public/qa.json。https://dm.takaratomy.co.jp/rule/qa/）
// ・48930（2026.6.12）：パワー・ガチンコ・ジャッジはパワーを比べる。呪文・城などパワーのないカード・オーラ・合体後のパワーが書かれたセルはパワー0
// ・48920（2026.6.12）：《V頂神話 カツムゲン》は山札で表向きにしている間パワー∞（パワー・ガチンコ・ジャッジでも∞）
// ・48761（2026.5.15）：バトルゾーン以外ではハイパーモードのパワーは見ない
// ・39889（2021.6.24）：ツインパクトを見せたら、見せたプレイヤーがどちらのコストを見るか決める（アプリは大きいほう＝見せた側に有利なほう）
// ・40502（2021.10.22）：刃鬼は「召喚によって出た時」だけ（刃鬼の効果で出た2体目は使えない）
// ・40471（2021.10.22）・36759：刃鬼で出すハンターは1体ずつ出るので、出したハンターの上に進化ハンターを重ねられる
import { parseBody } from "../effects.js";

let gidOni = 9900000; // ガチンコ・ジャッジの手順のグループの番号（ほかと重ならないように大きい数から）
const body = (t) => parseBody(t.endsWith("。") ? t : t + "。") || [];

// ---------- 言い回しのそろえ（cleanText の normB5 より前） ----------
// 鬼丸「V」：「その後、こうして自分が勝った回数、次の効果を使う。\n▶〜」→「ガチンコ・ジャッジに勝った数だけ、〜」（1行にする）
export function normOni(t) {
  return String(t || "").replace(
    /(自分が負けるか中止するまで、相手とパワー・ガチンコ・ジャッジする。)その後、こうして自分が(?:ガチンコ・ジャッジに)?勝った(?:数|回数)、次の効果を使う。\s*\n\s*[▶►]\s*([^\n]+)/g,
    "$1ガチンコ・ジャッジに勝った数だけ、$2"
  );
}

// 相手が自分のクリーチャーまたはシールドを1つ選んでマナへ（相手の画面で処理する1回分の手順）
export function oniCsPick(j, k) {
  return { k: "pick", from: "battle", from2: "shield", n: 1, upTo: false, may: false, to: "mana", bottom: false, tap: false, f: { zCre: true }, oniCS: true, cond: `マナゾーンに置く、自分のクリーチャーまたはシールド${k > 1 ? `（${j}/${k}回目）` : ""}` };
}

// ---------- 読み取り（parseSentence。pre_viva より前） ----------
export function pre_onikiri(s0, ctx) {
  const s = String(s0 || "").trim().replace(/^その後、/, "");
  const steps = ctx && Array.isArray(ctx.steps) ? ctx.steps : [];
  // 鬼丸「V」：負けるか中止するまでパワー・ガチンコ・ジャッジ（勝つたびにもう一度。やめてもよい）
  if (/^自分が負けるか中止するまで、相手とパワー・ガチンコ・ジャッジする。?$/.test(s)) {
    const g = ++gidOni;
    const gl = ++gidOni;
    return [{ k: "gachi", g, gl, power: true, may: true, b5loop: true, text: "相手とパワー・ガチンコ・ジャッジする（負けるか、やめるまでくり返す。勝った数を数える）" }];
  }
  // 鬼丸「V」：勝った数だけ、相手は自身のクリーチャーまたはシールドを1つ選び、マナゾーンに置く
  if (/^ガチンコ・ジャッジに勝った数だけ、相手は自身の、?クリーチャーまたはシールドを1つ選び、持ち主のマナゾーンに置く。?$/.test(s) && steps.some((y) => y.k === "gachi" && y.b5loop)) {
    return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [oniCsPick(1, 1)], f: {}, tapf: null, cond: "", oniRep: { b5: "gwins" }, oniKind: "cs", text: "ガチンコ・ジャッジで勝った数だけ、相手は自身のクリーチャーまたはシールドを1つ選び、マナゾーンに置く（1回ずつ）" }];
  }
  // 刃鬼：相手のシールドを数え、その回数ガチンコ・ジャッジする（やめない）
  if (/^相手のシールドを数え、その(?:回数|数)、?相手とガチンコ・ジャッジする。?$/.test(s)) {
    const g = ++gidOni;
    const gl = ++gidOni;
    return [{ k: "gachi", g, gl, power: false, may: false, oniN: { b5: "oppShield" }, text: "相手のシールドの数だけ、相手とガチンコ・ジャッジする（勝った数を数える）" }];
  }
  // 刃鬼：勝った数、ハンターを1体、自分の墓地・マナゾーン・手札から出す（1体ずつ）
  let m;
  if ((m = s.match(/^こうして自分が(?:ガチンコ・ジャッジに)?勝った(?:数|回数)、(ハンターを1体、自分の墓地、マナゾーン、または手札から出す)。?$/)) && steps.some((y) => y.k === "gachi" && y.oniN)) {
    const st = body(m[1]);
    if (st.length !== 1 || st[0].k !== "pick" || st[0].to !== "battle") return null;
    return [{ ...st[0], f: { ...(st[0].f || {}), type: "クリーチャー" }, oniRep: { b5: "gwins" }, oniKind: "hunter", cond: "ハンター", text: "ガチンコ・ジャッジで勝った数だけ、ハンターを1体、自分の墓地・マナゾーン・手札から出す（1体ずつ）" }];
  }
  return null;
}

// ---------- ガチンコ・ジャッジで比べる値 ----------
// power：パワー・ガチンコ・ジャッジ。costOf：カードのコスト（数）
// ・パワー：「9000+」「5000-」は書かれた数。∞は∞。クリーチャーでないカード・オーラの「+2000」などはパワー0（公式Q&A 48930）
//   《V頂神話 カツムゲン》（山札で表向きの間パワー∞）は∞（公式Q&A 48920）
// ・コスト：ツインパクトは大きいほうのコスト（見せたプレイヤーが選ぶ。公式Q&A 39889）
const INF_ON_DECK = /山札で表向きにしている間、これのパワーを∞にする/;
export function gachiValOni(c, power, costOf) {
  if (!c) return 0;
  if (power) {
    if (INF_ON_DECK.test(String(c.e || "")) || c.n === "V頂神話 カツムゲン") return Infinity;
    if (!/クリーチャー/.test(String(c.t || ""))) return 0;
    const p = String(c.p || "").trim();
    if (!p || /^\+/.test(p)) return 0;
    if (/∞/.test(p)) return Infinity;
    const v = parseInt(p, 10);
    return isNaN(v) ? 0 : v;
  }
  const ks = [c, ...(c.b || [])].map((f) => parseInt(f && f.k, 10)).filter((v) => !isNaN(v));
  if (!ks.length) return (costOf && costOf(c)) || 0;
  return Math.max(...ks);
}
export const gachiValText = (v) => (v === Infinity ? "∞" : String(v));

// ---------- 処理：数で手順を分ける（SoloPlay.jsx の手順の進め方から） ----------
// x：oniN（ガチンコ・ジャッジの回数）か oniRep（勝った数）のついた手順、k：その数
// ctx：{ vs（対戦中か）, oppSh（一人回しの相手のシールドの数） }
// 戻り値：{ steps（差しかえる手順）, msg（ログ）, flash, soloOppDec（一人回しで減らす相手のシールドの数） }
export function oniExpand(x, k, ctx = {}) {
  const { oniN, oniRep, ...base } = x;
  k = Math.max(0, k | 0);
  if (oniN) {
    if (!k) return { steps: [], flash: "相手のシールドが0なので、ガチンコ・ジャッジはしません" };
    const steps = Array.from({ length: k }, (_, j) => ({ ...base, oniW: true, text: `相手とガチンコ・ジャッジする（${j + 1}/${k}回目。勝った数を数える）` }));
    return { steps, msg: `相手のシールドは${k}つなので、ガチンコ・ジャッジを${k}回する` };
  }
  const t = String(base.text || "").replace(/（1回ずつ）$|（1体ずつ）$/, "");
  if (!k) return { steps: [], flash: `${t}：ガチンコ・ジャッジで1回も勝っていないので、使いません` };
  if (x.oniKind === "rep") return { steps: Array.from({ length: k }, (_, j) => ({ ...base, text: `${t}（${j + 1}/${k}回目）` })), msg: `ガチンコ・ジャッジで${k}回勝ったので、${k}回使う` }; // 516：国士無双カイザー「勝×喝」（勝つたびに）
  if (x.oniKind === "cs") {
    if (!ctx.vs) {
      // 一人回し：相手のクリーチャーはいないので、相手は自分のシールドを選ぶことになる（相手のシールドを減らす）
      const d = Math.min(k, Math.max(0, ctx.oppSh | 0));
      const msg = d ? `${t}（${k}回）：一人回しなので、相手のシールドを${d}つ減らす（マナゾーンへ）` : `${t}（${k}回）：一人回しで相手のシールドもないので、何もしません`;
      return { steps: [], msg, flash: msg, soloOppDec: d };
    }
    // 対戦：相手の画面で、1回ずつ選んでマナゾーンに置く（まとめて1つの効果として送る）
    const picks = Array.from({ length: k }, (_, j) => oniCsPick(j + 1, k));
    return { steps: [{ ...base, steps: picks, text: `${t}（${k}回）` }], msg: `ガチンコ・ジャッジで${k}回勝ったので、相手は${k}回選んでマナゾーンに置く` };
  }
  // 刃鬼：ハンターを1体ずつ出す（出せるものがなければ出さない）
  const steps = Array.from({ length: k }, (_, j) => ({ ...base, oniHunt: true /* 担当 leftover-b：出せるハンターがなくなったら残りを飛ばす */, cond: `ハンター（${j + 1}/${k}体目）`, text: `ハンターを1体、自分の墓地・マナゾーン・手札から出す（${j + 1}/${k}体目）` }));
  return { steps, msg: `ガチンコ・ジャッジで${k}回勝ったので、ハンターを${k}体出す（1体ずつ）` };
}

// ---------- CPU：相手の鬼丸「V」で、自分のクリーチャーかシールドをマナへ ----------
// 手放してもいちばん困らないもの（値が小さいもの）を選ぶ。
// ・シールド：残りが多いうちは安い（マナも1つ増える）。残り2つ以下になると高くする（とどめが近い）
// ・クリーチャー：コスト＋パワー/2000（進化は下のカードのぶん高く）
export function oniCpuVal({ zone, cost = 0, power = 0, under = 0, shields = 5 } = {}) {
  if (zone === "shield") return shields >= 4 ? 2.5 : shields === 3 ? 4 : shields === 2 ? 7 : 10;
  const p = power === Infinity ? 20 : (+power || 0) / 2000;
  return (+cost || 0) + p + under * 2;
}

// ---------- 担当 leftover-b：出せるものがないときに、むだな「次へ」をなくす ----------
// 刃鬼：ハンターを出す手順（oniHunt）で、墓地・マナゾーン・手札に条件に合うカードが1枚もなければ、残りの回数も出せない
// （出すのは墓地・マナ・手札からだけで、出してもこれらのゾーンにハンターは増えないので、この後の回も同じ）。
// 進化ハンターは先に出したハンターに重ねられる（公式Q&A 40471）ので、カードが残っているうちは飛ばさない。
// match：effects.js の matchFilter（f, card, zone）
export function oniHuntLeft(x, s0, match) {
  if (!x || !s0 || !s0.z) return 0;
  const zs = [x.from, x.from2, x.from3].filter(Boolean);
  let n = 0;
  for (const z of zs) for (const id of s0.z[z] || []) if (s0.cards[id] && s0.cards[id].c && (!x.f || match(x.f, s0.cards[id].c, z))) n++;
  return n;
}
// 手順の一覧 steps の i 番目から続く、刃鬼のハンターを出す手順の数（まとめて飛ばす）
export function oniHuntRun(steps, i) {
  let j = i;
  while (j < steps.length && steps[j] && steps[j].oniHunt && !steps[j].skipped) j++;
  return j - i;
}
// くり返すガチンコ・ジャッジ（「自分が負けるか中止するまで」）のあとの手順を見て、これ以上勝っても何もできなくなる勝ち数（上限）を出す。
// 勝った数が上限に届いたら、くり返しを自動で中止する（「中止するまで」なので、やめてよい）。上限がわからない・いくら勝っても得なら null。
// ・鬼丸「V」（oniKind cs）：相手のクリーチャー（タマシードなどは数えない）とシールドの合計（一人回しは相手のシールドの数）
// ・R.S.F.K.（勝った数だけ相手のシールドをブレイク）：相手のシールドの数
// ・ビバ・ラ・レヴォリューション（勝った数だけ相手のクリーチャーを選んで-4000）：対戦で相手のクリーチャーがいなければ 0（同じものを何度も選べるので、いれば上限なし）
// ・アクア・PTA（引く）・華麗の超人（山札の上からマナ）：自分の山札の枚数
// ・鬼無双 カイザー「勝」（勝つたびにパワー+6000など）・タイガー・レジェンドなどは上限なし
// ctx：{ vs, oppSnap（対戦の相手の盤面）, oppSh（一人回しの相手のシールドの数）, deckN（自分の山札の枚数）, hand・match（タイガー・レジェンド） }
// 戻り値：{ cap, what（メッセージ用） } か null
export function oniLoopCap(steps, i, ctx = {}) {
  const y = (steps || []).slice(i + 1).find((z) => z && !z.skipped);
  if (!y) return null;
  const os = ctx.oppSnap;
  const oppCre = os ? (Array.isArray(os.battle) ? os.battle : []).filter((o) => o && !o.nc).length : null;
  const oppSh = ctx.vs ? (os ? (Array.isArray(os.shield) ? os.shield.length : typeof os.shield === "number" ? os.shield : 0) : null) : Math.max(0, ctx.oppSh | 0);
  const deckN = ctx.deckN == null ? null : Math.max(0, ctx.deckN | 0);
  if (y.oniKind === "cs" && y.oniRep) {
    if (!ctx.vs) return { cap: oppSh, what: "相手のシールド" }; // 一人回し：相手のクリーチャーはいない
    return oppCre == null || oppSh == null ? null : { cap: oppCre + oppSh, what: "相手のクリーチャーとシールド" };
  }
  if (y.vivaRep && y.k === "oact" && y.zone === "shield" && y.brk) return oppSh == null ? null : { cap: oppSh, what: "相手のシールド" };
  if (y.vivaRep && y.k === "oact" && y.zone === "battle") return ctx.vs && oppCre === 0 ? { cap: 0, what: "相手のクリーチャー" } : null;
  if (y.per && y.per.b5 === "gwins" && (y.k === "draw" || y.k === "top") && deckN != null) return { cap: deckN, what: "自分の山札" };
  // 真実の名 タイガー・レジェンド（勝った数まで、手札から条件に合うクリーチャーを出す）：手札の条件に合うカードの数
  // ctx.hand：自分の手札のカード（card）の一覧、ctx.match：effects.js の matchFilter
  if (y.k === "pick" && y.from === "hand" && !y.from2 && y.dynN && y.dynN.b5 === "gwins" && Array.isArray(ctx.hand) && typeof ctx.match === "function")
    return { cap: ctx.hand.filter((c) => c && (!y.f || ctx.match(y.f, c, "hand"))).length, what: "手札の出せるカード" };
  return null;
}
// 自分のバトルゾーンに「ガチンコ・ジャッジに勝った時」「勝つたび」など、勝つだけで得をする能力があるか（あれば自動で中止しない）
// s0：盤面。封印されたカード・裏向きのカードは見ない
export function gachiWinBenefit(s0) {
  if (!s0 || !s0.z || !s0.cards) return false;
  return (s0.z.battle || []).some((b) => {
    const c = s0.cards[b];
    return !!c && c.up !== false && !!c.c && !(c.seal || []).length && /ガチンコ・ジャッジに勝(?:った時|つたび|った場合)/.test(String(c.c.e || "").normalize("NFKC") + (c.c.b || []).map((f) => String(f.e || "")).join("\n"));
  });
}
