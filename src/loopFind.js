// 担当 loop：手順の長いループ（マークロとバウMのループなど）を見つける・手で宣言する
// これまでの見つけ方（SoloPlay.jsx の loopTrack）は「カードの id と並びまで同じ盤面」に「まったく同じ操作の並び」で2周戻ったときだけだった。
// 長いループは、1周ごとに選ぶ順番・同じ名前のどのカードを使うか・手札や墓地の並び・山札の下に置いたカードを引き直すことなどで少しずつ違うので、見つからなかった。
// ここでは：
//  - 盤面を「名前」で比べる（手札・墓地・マナ・シールド・山札は並びを見ずに、何が何枚あるか。バトルゾーンは名前・タップ・表裏・下のカード）
//  - 効果と効果のあいだ（待機中の効果から次を処理する所）で盤面と待機中の効果（ストック）を覚える
//  - 前と同じ盤面に戻り、その間にカードを使っていて、待機中の効果が減っておらず、何か増えた（ストック・相手のシールド・相手に送った効果）なら、1周でループとして知らせる
//  - 自動で見つからないとき（山札の並びが違うなど）は「ループ開始」「1周終わり」で手で宣言できる（manualCycle）
// SoloPlay.jsx から使う（loopSnap・loopEnd）。テストは node tools/loop-test.mjs

// 盤面のゾーンごとの中身（名前で数える）。look（見ているカード）・use（使用中）は除く
export function boardZones(s) {
  const out = {};
  if (!s || !s.z) return out;
  const nm = (id) => {
    const c = s.cards && s.cards[id];
    return c ? String(c.n || "?") : String(id);
  };
  Object.keys(s.z)
    .filter((k) => k !== "look" && k !== "use" && Array.isArray(s.z[k]))
    .sort()
    .forEach((k) => {
      const list = s.z[k].map((id) => {
        const c = s.cards && s.cards[id];
        if (!c) return nm(id);
        if (k === "battle") return [nm(id), c.tap ? "T" : "", c.up === false ? "裏" : "", (c.under || []).map(nm).sort().join("+"), c.frz ? "F" : "", (c.seal || []).length ? "封" + c.seal.length : ""].join("|");
        if (k === "mana") return nm(id) + (c.tap ? "|T" : "");
        if (k === "shield") return nm(id) + (c.up ? "|表" : "") + ((c.under || []).length ? "|" + c.under.map(nm).sort().join("+") : "");
        return nm(id);
      });
      out[k] = list.sort();
    });
  return out;
}

export function boardSigN(s) {
  return JSON.stringify([s && s.turn, boardZones(s)]);
}

// 待機中の効果（ストック）の見分け：同じ名前のカードの同じ能力なら同じもの（id は見ない）
export function stockKeyN(e) {
  return `${e && e.name}|${e && e.kind}|${JSON.stringify(((e && e.steps) || []).map((y) => [y.k, y.text || "", y.n || ""]))}`;
}

// S・トリガーなどの「使うか選ぶ」（ブレイクしたその場で使うもの）は、ためておく効果ではないので数えない
export const TRANSIENT = new Set(["strig", "strigdecl", "sback", "gstrike"]);
// 担当 marshal：相手の行動で誘発した効果（相手が手札を捨てた時に引くテレスコ＝テレスなど。by.opp）も、自分がくり返して増やしたものではないので数えない
export const oppCaused = (e) => !!(e && e.by && e.by.opp);
export function stockMap(list) {
  const m = {};
  (list || []).forEach((e) => {
    if (!e || TRANSIENT.has(e.kind) || oppCaused(e)) return;
    const k = stockKeyN(e);
    m[k] = (m[k] || 0) + 1;
  });
  return m;
}

// 2つのストックの差（b − a）：増えた gain と減った lost
export function stockDiff(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const gain = [], lost = [];
  keys.forEach((k) => {
    const d = ((b || {})[k] || 0) - ((a || {})[k] || 0);
    if (d > 0) gain.push({ key: k, n: d });
    if (d < 0) lost.push({ key: k, n: -d });
  });
  return { gain, lost };
}

// 担当 marshal：S・トリガーなどの宣言・使用が残っている（区切りの途中）。ここは1周の始め・終わりにしない
// （マーシャル・クロウラーで4枚ブレイクして3枚のS・トリガーを順に使っている途中を始めにすると、待機していた《マーシャル》の「出た時」が「増えた」ように見えた）
export function busyList(list) {
  return (list || []).some((e) => e && (TRANSIENT.has(e.kind) || e.decl));
}
// 相手の操作・相手の効果を受けたログ（対戦。あいだに入っていたら自分のループではない）
export const OPP_LABEL = /^相手の(?:処理|《|効果|カード)|^相手が/;

// カードの使用・効果を含む操作か（手でタップをくり返すなどは数えない）
export const USE_RE = /効果|唱え|召喚|出す|使う|S・トリガー|能力|破壊|ブレイク|蘇生|回収/;
export const isUse = (x) => USE_RE.test(x) && !/使わない|しない$|^効果を破棄/.test(x);

// 2つの盤面の違い（手で宣言するときの注意に出す）：「手札：+《A》 −《B》」
export function zoneDiffText(za, zb) {
  const NAME = { deck: "山札", hand: "手札", battle: "バトルゾーン", mana: "マナ", shield: "シールド", grave: "墓地", hyper: "超次元", gr: "超GR", abyss: "深淵" };
  const out = [];
  const keys = new Set([...Object.keys(za || {}), ...Object.keys(zb || {})]);
  [...keys].sort().forEach((k) => {
    const cnt = (l) => (l || []).reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
    const A = cnt((za || {})[k]), B = cnt((zb || {})[k]);
    const plus = [], minus = [];
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach((x) => {
      const d = (B[x] || 0) - (A[x] || 0);
      const n = x.split("|")[0];
      for (let i = 0; i < Math.abs(d) && i < 3; i++) (d > 0 ? plus : minus).push(`《${n}》`);
    });
    if (plus.length || minus.length) out.push(`${NAME[k] || k}：${plus.length ? "+" + plus.join("") : ""}${minus.length ? " −" + minus.join("") : ""}`);
  });
  return out.join("、");
}

// 覚えた区切り（snaps：{ sig, stk, opp, q, z }）の最後が、前のどれかと同じ盤面に戻ったか調べる
// labels：操作のログ（{ q, label }）。acts：相手に送った効果（{ q }）。skip：「ループにしない」と言った盤面（sig の Set）
// 返す値：{ i, j, gain, oppD, nActs, labels } か null
export function findCycle(snaps, labels, acts, opt = {}) {
  const j = snaps.length - 1;
  if (j < 1) return null;
  const b = snaps[j];
  if (opt.skip && opt.skip.has && opt.skip.has(b.sig)) return null;
  if (b.busy) return null; // 担当 marshal
  const minI = Math.max(0, j - (opt.window || 400));
  let best = null;
  for (let i = j - 1; i >= minI; i--) {
    const a = snaps[i];
    if (a.sig !== b.sig || a.busy) continue;
    const between = (labels || []).filter((x) => x.q > a.q && x.q <= b.q).map((x) => x.label);
    if (between.some((x) => /^ループを宣言|^ターン|[0-9]+ターン目へ/.test(x))) break; // 宣言・ターンをまたぐものは数えない
    if (between.filter(isUse).length < 2) continue;
    if (between.some((x) => OPP_LABEL.test(x))) continue; // 担当 marshal：相手の操作・効果が入っている（テレスコ＝テレスで捨てさせて、相手が捨てるたびに引く効果が増えるなど） // カードを使っていない（同じ区切りが続いただけ・宣言しなかっただけ）。ループは使う・効果の2手以上
    const { gain: g0, lost } = stockDiff(a.stk, b.stk);
    if (lost.length) continue; // 待機中の効果が減った：まだ処理の途中（ループではない）
    // 始めに待機中の効果が何もないときは、増えた効果は数えない（ブレイクして同じ盤面に戻り、誘発した効果が待っているだけのことがある）
    const gain = Object.keys(a.stk || {}).length ? g0 : [];
    const oppD = (b.opp || 0) - (a.opp || 0);
    const nActs = (acts || []).filter((x) => x.q > a.q && x.q <= b.q).length;
    const oppE = (b.oe || 0) - (a.oe || 0); // 担当 marshal：一人回しで省いた相手への効果（ゼノミックナウの「各プレイヤーは…破壊」の相手の分など）
    // 何も増えないくり返しは知らせない（ふつうの操作で出ないように。増えないループは前のやり方＝2周で見つける）
    if (!gain.length && !oppD && !nActs && !oppE) continue;
    // いくつも当てはまるときは、増えた数がいちばん少ない（＝本当の1周の）ものにする。同じなら近いほう
    const size = gain.reduce((t, x) => t + x.n, 0) + Math.abs(oppD) + nActs + oppE;
    if (!best || size < best.size) best = { i, j, gain, oppD, nActs, oppE, labels: between, size };
  }
  return best;
}

// 手で宣言：「ループ開始」のときと「1周終わり」のときを比べる
export function manualCycle(a, b, labels, acts) {
  const between = (labels || []).filter((x) => x.q > a.q && x.q <= b.q).map((x) => x.label);
  const { gain, lost } = stockDiff(a.stk, b.stk);
  return {
    same: a.sig === b.sig,
    diff: a.sig === b.sig ? "" : a.turn !== b.turn ? "ターンが変わっています" : zoneDiffText(a.z, b.z),
    gain,
    lost,
    oppD: (b.opp || 0) - (a.opp || 0),
    nActs: (acts || []).filter((x) => x.q > a.q && x.q <= b.q).length,
    oppE: (b.oe || 0) - (a.oe || 0),
    labels: between,
  };
}

// 残りの回数：合計 times 回のうち、もう done 周したぶんを引く（99回まで）
export function loopMore(times, done) {
  return Math.max(0, Math.min(+times || 0, 99) - (done || 0));
}
