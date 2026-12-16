// 公式Q&Aとの照合（5回目）で足したしくみ（担当 qa5）
// - バトルする時、バトルしている相手クリーチャーのパワーを-N（死神術士デスマーチ・カンテ＝ランタン・ジャリ・我竜塔最高層 ローズ・キャッスル）
// - 相手は自身のパワーが一番小さいクリーチャーすべてに封印を付ける（禁断の轟速 ブラックゾーン）
// - バトルゾーンにある「カード」を選ぶ効果は、クリーチャーの下にあるカードも選べる（堕呪 エアヴォ。公式Q&A 2021.7.16・2019.9.30）
// - 希望のジョー星：バトルゾーンにある間、すべてのカードが文明を失う（deckrules.js の setNoCiv）
// - 各文明1枚ずつ実行（輪廻虹災）：ツインパクトの面を、文明が重ならないように割り当てる

const linesOf = (c) => (c ? [c, ...(c.b || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")) : []).map((l) => l.replace(/^\s*[■●▶]\s*/, "").trim());

// ---------- バトルする時、相手クリーチャーのパワーを-N ----------
// 「…バトルする時、」の後ろの文（s1.js の body）がこの形なら true（バトルの計算に入れるので、あとで手で処理と出さない）
const FOE_BODY = /^(?:そのバトルの終わりまで|このターン)、バトルしている相手(?:の)?クリーチャーのパワーを[-−‐－](\d+)する。?(?:\(パワー0以下のクリーチャーは破壊される\))?$/;
export function qa5FoeMinusBody(body) {
  return FOE_BODY.test(String(body || "").normalize("NFKC").trim());
}
const FOE_LINE = /^(このクリーチャー|自分のクリーチャー)がバトルする時、((?:そのバトルの終わりまで|このターン)、バトルしている相手(?:の)?クリーチャーのパワーを[-−‐－](\d+)する。?)/;
const minusCache = new WeakMap();
// カードの文から [{ self（このクリーチャーだけ）, n }]
export function qa5FoeMinus(c) {
  if (!c || typeof c !== "object") return [];
  if (minusCache.has(c)) return minusCache.get(c);
  const out = [];
  linesOf(c).forEach((l) => {
    const m = l.match(FOE_LINE);
    if (m) out.push({ self: m[1] === "このクリーチャー", n: +m[3], turn: /^このターン/.test(m[2]) }); // 担当 qa6：turn＝「このターン」（バトルのあとも残る）
  });
  minusCache.set(c, out);
  return out;
}
// 自分のクリーチャー id がバトルする時、バトルの相手のパワーから引く数（このクリーチャー自身と、自分のバトルゾーンのカードが与えるもの）
// 担当 qa6：表向きのG城（我竜塔最高層 ローズ・キャッスル）はシールドゾーンから働く。onlyTurn なら「このターン」の分だけ
export function qa5BattleMinus(s0, id, onlyTurn = false) {
  if (!s0 || !s0.cards || !s0.cards[id] || !s0.z || !s0.z.battle) return 0;
  let n = 0;
  const castles = (s0.z.shield || []).filter((g) => s0.cards[g] && s0.cards[g].up && s0.cards[g].c && /G城/.test(s0.cards[g].c.t || ""));
  [...s0.z.battle, ...castles].forEach((src) => {
    const sc = s0.cards[src];
    if (!sc || sc.up === false || !sc.c || (sc.seal || []).length) return;
    qa5FoeMinus(sc.c).forEach((d) => {
      if (onlyTurn && !d.turn) return;
      if (d.self ? src === id : true) n += d.n;
    });
  });
  return n;
}
// 相手のカード（名前から引いたカード）自身の「このクリーチャーがバトルする時、相手のパワーを-N」（相手の場のほかのカードは qa6.js の qa6OppTeamMinus）
export function qa5CardMinus(c, onlyTurn = false) {
  return qa5FoeMinus(c).filter((d) => d.self && (!onlyTurn || d.turn)).reduce((t, d) => t + d.n, 0);
}

// ---------- 文の読み取り（effects.js の parseSentence から） ----------
export function extra_qa5(t0) {
  const t = String(t0 || "").trim().replace(/^[▶■►]/, "");
  let m;
  // 「相手は自身のパワーが一番小さいクリーチャーすべてに封印を1つずつ付ける」（禁断の轟速 ブラックゾーン）
  if ((m = t.match(/^(?:その後、)?相手は自身の(?:クリーチャーのうち)?パワーが一番小さいクリーチャーすべてに封印を(\d+|1|ひとつ|一つ)つ(?:ずつ)?付ける。?$/)))
    return [{ k: "oseal", n: /^\d+$/.test(m[1]) ? +m[1] : 1, low: true, text: t }];
  return null;
}
// 封印を付ける相手の効果を受けたとき：low なら、パワーが一番小さいクリーチャーだけ（封印されているクリーチャーは無視されるので数えない）
export function qa5SealTargets(s0, power, isCreature) {
  const ids = s0.z.battle.filter((id) => {
    const c = s0.cards[id];
    return c && c.up && c.c && isCreature(c.c) && !(c.seal || []).length;
  });
  if (!ids.length) return [];
  const p = (id) => (power(id) == null ? 0 : power(id));
  const lo = Math.min(...ids.map(p));
  return ids.filter((id) => p(id) === lo);
}

// ---------- クリーチャーの下にあるカードも選べる ----------
// 「バトルゾーンにある（コストN以下の）カードを1枚選び」（either で、クリーチャーに限らないもの）
export function qa5UnderOk(x) {
  return !!x && x.k === "pick" && x.from === "battle" && !!x.either && !(x.f && x.f.type) && !/クリーチャー|エレメント/.test(`${x.cond || ""}`);
}
export function qa5UnderIds(x, st) {
  if (!qa5UnderOk(x) || !st || !st.z || !st.z.battle) return [];
  return st.z.battle.flatMap((id) => ((st.cards[id] && st.cards[id].under) || []).filter((u) => st.cards[u] && st.cards[u].c && !(st.cards[id].seal || []).includes(u)));
}

// ---------- 希望のジョー星 ----------
export function qa5JoeOn(st, oppSnap) {
  const mine = !!st && !!st.z && (st.z.battle || []).some((id) => st.cards[id] && st.cards[id].up && st.cards[id].n === "希望のジョー星" && !(st.cards[id].seal || []).length);
  const theirs = !!oppSnap && Array.isArray(oppSnap.battle) && oppSnap.battle.some((o) => o && typeof o === "object" && o.n === "希望のジョー星");
  return mine || theirs;
}

// ---------- 各文明1枚ずつ（輪廻虹災）：面の割り当て ----------
// lists：カードごとの [{ i: 面, civs }]。それぞれの面の選び方を自由にしても重ならないなら null、
// 重なる選び方があるなら、重ならない割り当て（カードごとの面の番号）を1つ返す
export function qa5DifCivAssign(lists) {
  const multi = lists.some((l) => l.length > 1);
  if (!multi) return null;
  // すべての組み合わせが重ならないか（面の候補の積が小さいときだけ調べる）
  const combos = lists.reduce((n, l) => n * Math.max(1, l.length), 1);
  const ok = (pick) => {
    const used = new Set();
    const go = (k) => {
      if (k >= pick.length) return true;
      for (const v of pick[k].civs) {
        if (v === "無色" || used.has(v)) continue;
        used.add(v);
        if (go(k + 1)) return true;
        used.delete(v);
      }
      return false;
    };
    return go(0);
  };
  let first = null;
  let allOk = true;
  if (combos <= 256) {
    const rec = (k, acc) => {
      if (k >= lists.length) {
        if (ok(acc)) first = first || acc.map((f) => f.i);
        else allOk = false;
        return;
      }
      lists[k].forEach((f) => rec(k + 1, [...acc, f]));
    };
    rec(0, []);
  } else allOk = false;
  if (allOk || !first) return null;
  return first;
}

// ---------- ゾロ・ア・スタート：出す順番（相手が決めた名前の並び） ----------
// ids を names の順に並べる（同じ名前は前から順に。並びにないものは元の順で後ろへ）
export function qa5ZoroSort(ids, names, nameOf) {
  if (!Array.isArray(names) || !names.length || ids.length < 2) return ids;
  const rest = ids.slice();
  const out = [];
  names.forEach((n) => {
    const j = rest.findIndex((id) => nameOf(id) === n);
    if (j >= 0) out.push(...rest.splice(j, 1));
  });
  return [...out, ...rest];
}

// ---------- EXライフの引きつぎ ----------
// 「EXライフ」を持つクリーチャーが「EXライフ」を持つクリーチャーに進化した時、進化元の「EXライフ」シールドは
// 進化クリーチャーの「EXライフ」シールドとしても扱う（公式Q&A 2023.2.17・2026.11.6）。
// id の「EXライフ」シールド：自分の分と、下にあるカード（進化元）の分（シールドゾーンにあるものだけ）
export function qa5ExlOf(s, id) {
  const c = s && s.cards && s.cards[id];
  if (!c) return [];
  // 無月の門などで上に置いたとき（進化ではない）は引きつがない（Q&A 2026.10.16）
  const t = (c.c && c.c.t) || "";
  const evo = /進化/.test(t) || (/NEO/.test(t) && (c.under || []).length > 0); // 担当 qa6：下にカードがある NEOクリーチャーは NEO進化クリーチャー（進化クリーチャー）
  const all = [...(c.exl || []), ...(evo ? (c.under || []).flatMap((u) => (s.cards[u] && s.cards[u].exl) || []) : [])];
  return [...new Set(all)].filter((x) => s.z.shield.includes(x));
}
// x のシールドを id とその下のカードの「EXライフ」の一覧から外す（s を書きかえる）
export function qa5ExlDrop(s, id, x) {
  [id, ...((s.cards[id] && s.cards[id].under) || [])].forEach((k) => {
    if (s.cards[k] && (s.cards[k].exl || []).includes(x)) s.cards[k] = { ...s.cards[k], exl: s.cards[k].exl.filter((y) => y !== x) };
  });
}
