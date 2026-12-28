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

// ───────── 担当 silent（2026-12-20）：タップの違いを見ないループ ─────────
// ユーザーの依頼：「ループの過程で繰り返すとマナが全部アンタップしたり、特定のカード以外アンタップできる場合もループとして省略。成立しているかの判別も」
// 1周ごとにマナ（とクリーチャー）のタップの並びが違っても、同じカードが同じゾーンに戻っていれば同じ盤面とみなす（lsig）。
// そのかわり、アンタップしているマナ・バトルゾーンのカードの数（res）が1周で減らないか調べる。減るなら、続けられる周の数を出す（成立しない）
export function boardSigLoose(s) {
  const z = boardZones(s);
  const strip = (x) => String(x).replace(/\|T(?=\||$)/g, "|");
  if (z.mana) z.mana = z.mana.map((x) => String(x).replace(/\|T$/, "")).sort();
  if (z.battle) z.battle = z.battle.map(strip).sort();
  return JSON.stringify([s && s.turn, z]);
}
export function resOf(s) {
  if (!s || !s.z || !s.cards) return { mana: 0, cr: 0 };
  const un = (k) => (s.z[k] || []).filter((id) => s.cards[id] && !s.cards[id].tap).length;
  return { mana: un("mana"), cr: un("battle") };
}
// a：始めの res、b：1周後の res → { ok（成立）, left（成立しないとき、あと何周できるか）, why }
export function loopResOk(a, b) {
  if (!a || !b) return { ok: true, left: null, why: "" };
  const dm = (b.mana || 0) - (a.mana || 0);
  const dc = (b.cr || 0) - (a.cr || 0);
  if (dm >= 0 && dc >= 0) return { ok: true, left: null, why: "" };
  const lefts = [];
  if (dm < 0) lefts.push(Math.floor((b.mana || 0) / -dm));
  if (dc < 0) lefts.push(Math.floor((b.cr || 0) / -dc));
  const parts = [dm < 0 ? `アンタップしているマナが1周で${-dm}枚減る` : "", dc < 0 ? `アンタップしているバトルゾーンのカードが1周で${-dc}枚減る` : ""].filter(Boolean);
  const left = Math.min(...lefts);
  return { ok: false, left, why: `${parts.join("・")}ので、あと${left}周しかできない（ループは成立しない）` };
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
    m[k] = (m[k] || 0) + stockN(e); // 担当 loop2：まとめた効果（×n）は n 個と数える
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
  return (list || []).some((e) => e && (TRANSIENT.has(e.kind) || e.decl || e.cont));
}
// 相手の操作・相手の効果を受けたログ（対戦。あいだに入っていたら自分のループではない）
export const OPP_LABEL = /^相手の(?:処理|《|効果|カード)|^相手が/;

// カードの使用・効果を含む操作か（手でタップをくり返すなどは数えない）
export const USE_RE = /効果|唱え|召喚|出す|使う|S・トリガー|能力|破壊|ブレイク|蘇生|回収/;
export const isUse = (x) => USE_RE.test(x) && !/使わない|しない$|^効果を破棄/.test(x);
// 12-28：操作のログの見分け（u：使用・効果、o：相手の操作、e：宣言・ターンの区切り）。長いループでは同じ文が何百回も出るので、覚えておく
const KIND_OF = new Map();
const labKind = (x) => {
  let k = KIND_OF.get(x);
  if (!k) { if (KIND_OF.size > 3000) KIND_OF.clear(); KIND_OF.set(x, (k = { u: isUse(x), o: OPP_LABEL.test(x), e: /^ループを宣言|^ターン|[0-9]+ターン目へ/.test(x) })); }
  return k;
};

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
  // 12-28：間の操作は、後ろから1つずつ足して数える（前は同じ盤面が見つかるたびに、ログを全部読み直していて、ループを回すほど重くなった）。q は後の操作ほど大きい
  const labs = labels || [], at = (l, q) => { let k = l.length; while (k > 0 && l[k - 1].q > q) k--; return k; };
  const end = at(labs, b.q), aL = acts || [], aEnd = at(aL, b.q);
  let p = end, ap = aEnd, uses = 0, opp = false;
  for (let i = j - 1; i >= minI; i--) {
    const a = snaps[i];
    let cut = false;
    while (p > 0 && labs[p - 1].q > a.q) { const k = labKind(labs[--p].label); if (k.u) uses++; if (k.o) opp = true; if (k.e) cut = true; }
    while (ap > 0 && aL[ap - 1].q > a.q) ap--;
    if (cut) break; // 宣言・ターンをまたぐものは数えない（これより前は、どれもまたぐ）
    const loose = a.sig !== b.sig && !!a.lsig && a.lsig === b.lsig; // 担当 silent：タップの違いだけ
    if ((a.sig !== b.sig && !loose) || a.busy) continue;
    if (uses < 2) continue;
    if (opp) continue; // 担当 marshal：相手の操作・効果が入っている（テレスコ＝テレスで捨てさせて、相手が捨てるたびに引く効果が増えるなど） // カードを使っていない（同じ区切りが続いただけ・宣言しなかっただけ）。ループは使う・効果の2手以上
    const { gain: g0, lost } = stockDiff(a.stk, b.stk);
    if (lost.length) continue; // 待機中の効果が減った：まだ処理の途中（ループではない）
    // 始めに待機中の効果が何もないときは、増えた効果は数えない（ブレイクして同じ盤面に戻り、誘発した効果が待っているだけのことがある）
    const gain = Object.keys(a.stk || {}).length ? g0 : [];
    const oppD = (b.opp || 0) - (a.opp || 0);
    const nActs = aEnd - ap;
    const oppE = (b.oe || 0) - (a.oe || 0); // 担当 marshal：一人回しで省いた相手への効果（ゼノミックナウの「各プレイヤーは…破壊」の相手の分など）
    // 担当 untaploop（2026-12-24）：タップの違いだけの盤面で、アンタップしているマナが増える（スコーピオン＋アトランティスなど）も「増えた」に数える
    const untap = untapGain(loose, a.res, b.res);
    // 何も増えないくり返しは知らせない（ふつうの操作で出ないように。増えないループは前のやり方＝2周で見つける）
    if (!gain.length && !oppD && !nActs && !oppE && !untap) continue;
    // いくつも当てはまるときは、増えた数がいちばん少ない（＝本当の1周の）ものにする。同じなら近いほう
    const size = gain.reduce((t, x) => t + x.n, 0) + Math.abs(oppD) + nActs + oppE + untap;
    const res = loose ? { ...loopResOk(a.res, b.res), loose: true } : null; // 担当 silent
    if (!best || size < best.size) best = { i, j, gain, oppD, nActs, oppE, untap, from: p, size, res };
  }
  if (best) { const { from, ...r } = best; best = { ...r, labels: labs.slice(from, end).map((x) => x.label) }; }
  return best;
}

// 1周で減った待機中の効果のうち、1周の手順で本当に使った物（使わないを選んだだけの物・手順に出てこない物は、回数に関係しない）。
// lost：stockDiff の減った分、stk：1周の終わりの待機中の効果、ops：1周の手順 → いちばん早くなくなる { n：名前, per：1周で減る数, left：あと何周 }、なければ null
// gain：増えた分。同じカードの同じ能力が、2つまとめた形から1つずつの形に変わっただけなら、減ったとみなさない（《ループ点検H》のように同じ能力を2つ持つ物）
export function lostUse(lost, stk, ops, gain) {
  const half = (g) => (gain || []).some((y) => { const a = g.key.split("|"), b = y.key.split("|"); return a[0] === b[0] && a[1] === b[1] && y.n >= g.n && a[2] && b[2] && b[2].length > 4 && a.slice(2).join("|").includes(b.slice(2).join("|").slice(1, -1)); });
  const out = (lost || []).flatMap((g) => {
    if (half(g)) return [];
    const [n, kind] = g.key.split("|"), l = (ops || []).filter((o) => o.fk === `${n}|${kind}`), act = l.filter((o) => o.k !== "res");
    if (!l.length || (act.length && act.every((o) => o.skip))) return [];
    return [{ n, per: g.n, left: Math.floor(((stk || {})[g.key] || 0) / g.n) }];
  });
  return out.sort((x, y) => x.left - y.left)[0] || null;
}

// 手で宣言：「ループ開始」のときと「1周終わり」のときを比べる
export function manualCycle(a, b, labels, acts) {
  const between = (labels || []).filter((x) => x.q > a.q && x.q <= b.q).map((x) => x.label);
  const { gain, lost } = stockDiff(a.stk, b.stk);
  const loose = a.sig !== b.sig && !!a.lsig && a.lsig === b.lsig; // 担当 silent：タップの違いだけ
  return {
    res: loose ? { ...loopResOk(a.res, b.res), loose: true } : null,
    same: a.sig === b.sig || loose,
    diff: a.sig === b.sig || loose ? "" : a.turn !== b.turn ? "ターンが変わっています" : zoneDiffText(a.z, b.z),
    gain,
    lost,
    oppD: (b.opp || 0) - (a.opp || 0),
    nActs: (acts || []).filter((x) => x.q > a.q && x.q <= b.q).length,
    oppE: (b.oe || 0) - (a.oe || 0),
    untap: untapGain(loose, a.res, b.res), // 担当 untaploop
    labels: between,
  };
}

// ───────── 担当 untaploop（2026-12-24 ユーザー「グランドスラムスコーピオンとアトランティスのビジョンのマナアンタップループがループとして処理ができていない。
// 最終的に青1マナをタップしてアトランティスのビジョンで手札に戻した状態を最終盤面にするため、最後にタップした状態にする青マナを1枚選択してループを証明する形にしたい」）─────────
// 1周でアンタップしているマナが何枚増えるか（タップの違いだけの盤面のときだけ）
export function untapGain(loose, ra, rb) {
  if (!loose || !ra || !rb) return 0;
  return Math.max(0, (rb.mana || 0) - (ra.mana || 0));
}
// 最後にタップで残すマナの候補：1周の最後に使ったカードの文明を出せるマナ（なければマナすべて）。
// mana：[id]、civsOf(id) → 文明の配列、need：最後に使ったカードの文明の配列
export function untapKeepCands(mana, civsOf, need) {
  const all = mana || [];
  if (!need || !need.length) return all;
  const c = all.filter((id) => (civsOf(id) || []).some((v) => need.includes(v)));
  return c.length ? c : all;
}
// 1周の操作のログから、最後に使ったカードの名前（「《A》を使う」「《A》を出す」など）
export function lastUsedName(labels) {
  for (let i = (labels || []).length - 1; i >= 0; i--) {
    const l = String(labels[i]);
    if (!isUse(l)) continue;
    const m = l.match(/《([^》]+)》/);
    if (m) return m[1];
  }
  return "";
}
// 最終盤面：マナをすべてアンタップし、keep だけタップする（s をそのまま書きかえる）。くり返した周の数 = 残りのタップしたマナ ÷ 1周で増える枚数（切り上げ）
export function untapFinish(s, keep) {
  const tapped = (s.z.mana || []).filter((id) => s.cards[id] && s.cards[id].tap && id !== keep).length;
  (s.z.mana || []).forEach((id) => {
    if (!s.cards[id]) return;
    s.cards[id] = { ...s.cards[id], tap: id === keep };
  });
  return tapped;
}
// 12-28：回数で宣言した時：n 枚だけアンタップする（1周の最後に払うマナ tail 枚は、last にある物を先に、タップで残す）→ アンタップした枚数
export function untapSome(s, n, tail, last) {
  const tp = (s.z.mana || []).filter((id) => s.cards[id] && s.cards[id].tap), keep = new Set([...tp.filter((id) => (last || []).includes(id)), ...tp].slice(0, Math.max(0, tail || 0))), go = tp.filter((id) => !keep.has(id)).slice(0, Math.max(0, n));
  go.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: false }));
  return go.length;
}
export const untapMore = (tapped, per) => (per > 0 ? Math.ceil(Math.max(0, tapped) / per) : 0);

// 残りの回数：合計 times 回のうち、もう done 周したぶんを引く（LOOP_MAX 回まで）
export function loopMore(times, done) {
  return Math.max(0, Math.min(Math.floor(+times) || 0, LOOP_MAX) - (done || 0));
}

// ───────── 担当 loop2：大きな回数のループ・ストックのまとめ・「このループを行う」・保存したループ ─────────
// 前は、ループで増えた待機中の効果（ストック）を1つずつ別の効果として待機に入れていた（99回×2種類でも約200個）。
// さらに、宣言のあとに同じループをもう1周すると、宣言で足したストックまで「1周で増えた」と数えて、次の宣言で 98×99＝9702 個…と雪だるま式に増え、画面が固まった。
// ここでは：ストックは「×n」の1つの効果（cnt）として持ち、1つ処理するたびに n を1減らす。宣言のあとは見つけ方の記録を消し、同じループは聞き直さない。
export const LOOP_MAX = 99999; // 回数の上限（入力は5けたまで）
export const ACT_CAP = 40; // 相手への効果をくり返す上限（相手のカードは有限なので、それ以上は同じ結果。対戦の通信もこれで1回にまとめる）
// まとめた効果の数（ふつうの効果は1）
export const stockN = (e) => (e && e.cnt > 1 ? Math.floor(e.cnt) : 1);
// 待機の一覧の合計（まとめた効果は n 個）
export const waitCount = (list) => (list || []).reduce((t, e) => t + stockN(e), 0);
// 待機の一覧から e を1つ取り出す：まとめた効果（×n）なら、1つ（cnt なし・新しい key）を取り出して、残り（×n−1）は同じ場所に残す
export function takeW(list, e, newKey) {
  if (!e) return [null, list || []];
  if (stockN(e) > 1) {
    const one = { ...e, key: newKey != null ? newKey : e.key };
    delete one.cnt;
    const left = stockN(e) - 1;
    const rest = (list || []).map((w) => (w === e ? (left > 1 ? { ...e, cnt: left } : (({ cnt, ...o }) => o)(e)) : w));
    return [one, rest];
  }
  return [e, (list || []).filter((w) => w !== e)];
}
// 1周の結果の文（「ストック＋《A》×1・《B》×1、相手のシールド−1、相手への効果2つ」）
export function cycleText(c) {
  const out = [];
  const st = (c.gain || []).map((g) => `《${String(g.key || "").split("|")[0]}》×${g.n}`);
  if (st.length) out.push(`ストック＋${st.join("・")}`);
  if (c.oppD) out.push(`相手のシールド${c.oppD > 0 ? "+" : "−"}${Math.abs(c.oppD)}`);
  const na = (c.acts || []).length || c.nActs || 0;
  if (na) out.push(`相手への効果${na}つ`);
  else if (c.oppE) out.push(`相手への効果${c.oppE}つ`);
  if (c.untap) out.push(`アンタップしているマナ+${c.untap}`); // 担当 untaploop
  const base = out.join("、") || "盤面は変わらない";
  // 担当 silent：タップの違いを見ないループの成立
  if (c.res && c.res.loose) return base + (c.res.ok ? "（マナ・カードのタップは1周ごとに戻るので、ループは成立）" : `（${c.res.why}）`);
  return base;
}
// ループの名前：操作のログに出てくるカード名の多い順に2つ
export function loopName(labels) {
  const cnt = {};
  (labels || []).forEach((l) => (String(l).match(/《[^》]+》/g) || []).forEach((n) => (cnt[n] = (cnt[n] || 0) + 1)));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
  return top.length ? `${top.join("・")}のループ` : "ループ";
}
// 盤面（ターンを見ない）：保存したループと比べる
export const zoneSig = (z) => JSON.stringify(z || {});
// 保存したループの始めの盤面と、いまの盤面が合うか：バトルゾーン・手札・墓地・シールドに、始めのカードがすべてある（ほかにカードがあってもよい）
// 山札・マナは対戦ごとにちがうので見ない。本当にループできるかは、相手に1周見せて確かめる（見せた1周が始めの盤面に戻り、増えるものが同じ）
export const MATCH_ZONES = ["battle", "hand", "grave", "shield"];
export function savedMatch(sv, z) {
  if (!sv || !sv.z || !z) return false;
  const cnt = (l) => (l || []).reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
  return MATCH_ZONES.every((k) => {
    const A = cnt(sv.z[k]), B = cnt(z[k]);
    return Object.keys(A).every((x) => (B[x] || 0) >= A[x]);
  });
}
// 1周の結果が保存したループと同じか：増える待機中の効果（ストック）の種類と数が同じ
// （相手への効果は、一人回しでは送らずに数えるだけ・対戦では送るので、数え方がちがう。ストックで見分ける。ストックが増えないループは相手への効果があること）
export function sameResult(sv, c) {
  const g = (l) => JSON.stringify((l || []).map((x) => [x.key, x.n]).sort());
  if (g(sv.gain) !== g(c.gain)) return false;
  if ((sv.gain || []).length) return true;
  return !!((sv.nActs || sv.oppE || sv.oppD) && ((c.acts || []).length || c.oppE || c.oppD));
}
// 保存する形（ストックの見本は名前・種類・手順だけ。id は対戦ごとにちがう）
export function toSaved(c, z, now = Date.now()) {
  const gain = (c.gain || []).map((g) => ({ key: g.key, n: g.n, e: g.e ? { name: g.e.name, kind: g.e.kind, opt: !!g.e.opt, steps: g.e.steps } : null }));
  const acts = (c.acts || []).map((m) => ({ ...m }));
  const base = { z, gain: gain.map(({ key, n }) => ({ key, n })), oppD: c.oppD || 0, nActs: acts.length || c.nActs || 0 };
  // id：同じ始めの盤面・同じストックなら同じループ（一人回しと対戦で相手への効果の数え方がちがっても1つ）
  return { id: "lp" + hash(zoneSig(z) + JSON.stringify(base.gain)), name: loopName(c.labels), k: c.k || (c.labels || []).length, labels: (c.labels || []).slice(0, SAVE_LABELS), z, gain, oppD: c.oppD || 0, oppE: c.oppE || 0, acts, nActs: base.nActs, at: now, ...(c.ops && c.parts && !c.diff && !c.ng ? { ops: c.ops, parts: c.parts, inFx: c.inFx || [], oppB: c.oppB || [], atk: !!c.atk, ...(c.tgt ? { tgt: true } : {}), ...((c.opp || []).length ? { opp: c.opp } : {}), ...(c.untap ? { untap: c.untap } : {}), ...((c.decls || []).length ? { declN: c.decls.map((d) => d.name) } : {}), ...(c.brk ? { brk: true } : {}), ...(c.drift ? { drift: c.drift, net: c.net || [] } : {}), ...(c.fxAt ? { fxAt: c.fxAt } : {}), ...(c.arr ? { arr: c.arr } : {}) } : {}) }; // 12-25：ops＝1周の手順（loopMacro.js）。次の対戦で、1周を自動で進めて証明できる
}
function hash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
// 保存したループの一覧に足す（同じ id は新しいほう）。多すぎたら古いものから消す
export function addSaved(list, sv, max = 30) {
  const l = (list || []).filter((x) => x && x.id !== sv.id);
  return [sv, ...l].slice(0, max);
}
// 書き出しファイルの読み込み：両方を残す（同じ id は新しいほう）
export function mergeLoops(a, b) {
  const m = {};
  [...(a || []), ...(b || [])].forEach((x) => { if (x && x.id && (!m[x.id] || (x.at || 0) > (m[x.id].at || 0))) m[x.id] = x; });
  return Object.values(m).sort((x, y) => (y.at || 0) - (x.at || 0));
}

// ───────── 12-25 ユーザー「1回登録されたループと同じ挙動が繰り返された場合のみ、そのループにしますかというウィンドウを表示してほしい」─────────
// 登録ずみ＝保存したループ（本人が「ループとしてN回」まで押したもの。この端末に残り、次の対戦でも使う）。
// 同じかどうかは、1周の操作（カードと操作の文）が同じ並び・同じ数の時だけ。似ているだけでは同じにしない
export const SAVE_LABELS = 400; // 保存する1周の手数の上限（前は60手まで。60手より長い前の保存は、残っている60手と全体の手数で比べる）
const headSame = (sv, l, r) => sv.labels.every((x, i) => x === l[(i + r) % l.length]);
const isReg = (sv) => !!(sv && Array.isArray(sv.labels) && sv.labels.length && (sv.k || sv.labels.length) >= sv.labels.length);
// 見つけた1周 labels が、登録ずみのどれかと同じか（1周のどこから数え始めたかは見ない）
export function regLoop(list, labels) {
  const l = labels || [];
  return (list || []).find((sv) => isReg(sv) && (sv.k || sv.labels.length) === l.length && l.some((_, r) => headSame(sv, l, r))) || null;
}
// いま終わった操作までの並び labs（{ q, label }）の最後の1周が、登録ずみのどれかと、始めから終わりまで同じか。{ sv, at：1周の始めの1つ前の番号 }
export function regTail(list, labs) {
  const L = labs || [];
  for (const sv of list || []) {
    if (!isReg(sv)) continue;
    const k = sv.k || sv.labels.length, at = L.length - k - 1;
    if (at < 0) continue; // 1周の前の盤面を覚えていない
    const l = L.slice(at + 1).map((x) => x.label);
    if (headSame(sv, l, 0) && !l.some((x) => OPP_LABEL.test(x))) return { sv, at };
  }
  return null;
}
