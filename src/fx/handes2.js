// 担当 handes2：相手の手札を捨てさせたあと、「その捨てたカード」を使う続きの手順
//  ・ハンプティ・ルピア：「その捨てたカードと同じコストの相手のクリーチャーを1体選び、破壊する」
//    ツインパクトを捨てたときは、どちらの面のコストを使うか自分が決める（公式Q&A 2024.10.18：クリーチャー側3・呪文側2なら、3でも2でもよい）。
//    手札が0枚などで捨てられなかったときは、何も破壊しない（前は「同じコスト」の条件が外れて、相手のクリーチャーをどれでも選べていた）。
//  ・バロム魔神の封：「その後、捨てたカードのコスト以下の相手のクリーチャーを1体破壊する」
//  ・ブラック・タッチ：「その後、そのコスト以下のクリーチャーを1体、自分の墓地から手札に戻す」
//  ・雷獣ヴォルグ・ティーガー／雷鳴の悪魔龍 トラトウルフ：「その捨てたカードよりコストが小さい（闇の）クリーチャーを1体、自分の墓地から出してもよい」
//  ・～墓碑に刻まれし魔弾の名～：「その捨てたカードのコストと同じ枚数、自分の山札の上から墓地に置いてもよい」
//  ・漢気の2号 ボスカツ：「その捨てたカードと同じ文明を持つ、コスト8以下の多色クリーチャーを1体、自分の手札から出してもよい」
// 前はこれらの文を「相手への効果」として相手に頼んでいた（自分の墓地・手札・山札の効果なのに、相手の画面に出ていた）。
// 「見ないで選び、捨てさせる」も、続きの手順で捨てたカードを使うときは、相手の手札の名前の一覧をもらって自分の画面でランダムに選ぶ（randPick）。
// 置換効果などで実際には墓地に置かれなかったとき（公式Q&A 2024.7.19 アナザー・ワールド）は、続きの効果では何もしない。
//  対戦：相手の手札を捨てさせた時は rq をつけて送り、相手の画面が「捨てる時、かわりに」（マッドネス・ラストルなど）を処理し終えたら
//  実際に墓地に置かれたカードの名前を返す（discres）。それまで続きの手順は h2wait で待つ。自分で捨てた時は、置き換えを続きの手順の前に処理して h2Refresh で覚え直す。
// 自分の手札を捨てたあとの続き（2回目）：最期の竜炎・孤高の決闘・ゲット・ザ・フューチャー・邪悪発動・皇天闘と炎天華の決断・
//  絶超哲駆 ロビンフッド（いずれかと同じコスト）・ドドンガ轟キャイエス（コストの合計）・裏斬隠 テンサイ・ハート（同じコストすべて）・拘束の毒 ジェリフィ（捨てた枚数だけ）。
//  捨てたカードは SoloPlay.jsx の fxDo で h2RememberOwn に覚える（引いたあとでも、捨てたカードのコストを使う）。

const norm = (s0) => String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");

export function pre_handes2(s0) {
  const s = norm(s0);
  let m;
  // バロム魔神の封
  if (/^その後、(?:その)?捨てたカードのコスト以下の相手のクリーチャーを1体(?:選び、)?破壊する$/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, maxLast: true, h2last: true, tapf: null, cond: "捨てたカードのコスト以下のクリーチャー", text: s }];
  // ブラック・タッチ
  if (/^その後、そのコスト以下のクリーチャーを1体、自分の墓地から手札に戻す$/.test(s))
    return [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "hand", f: { type: "クリーチャー" }, h2: "le", cond: "捨てたカードのコスト以下のクリーチャー", text: s }];
  // ヴォルグ・ティーガー／トラトウルフ
  if ((m = s.match(/^その後、その捨てたカードよりコストが小さい(闇の)?クリーチャーを1体、自分の墓地から(?:バトルゾーンに)?出してもよい$/)))
    return [{ k: "pick", from: "grave", n: 1, upTo: true, may: true, to: "battle", f: { type: "クリーチャー", ...(m[1] ? { civ: ["闇"] } : {}) }, h2: "lt", cond: `捨てたカードよりコストが小さい${m[1] || ""}クリーチャー`, text: s }];
  // 魔弾の名
  if (/^その後、その捨てたカードのコストと同じ枚数、自分の山札の上から墓地に置いてもよい$/.test(s))
    return [{ k: "top", n: 1, per: "h2cost", to: "grave", up: false, tap: false, may: true, h2: "n", text: s }];
  // ボスカツ
  if ((m = s.match(/^その捨てたカードと同じ文明を持つ、コスト(\d+)以下の多色クリーチャーを1体、自分の手札から(?:バトルゾーンに)?出してもよい$/)))
    return [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", f: { type: "クリーチャー", max: +m[1], multi: true }, h2: "civ", cond: `捨てたカードと同じ文明を持つ、コスト${m[1]}以下の多色クリーチャー`, text: s }];
  // 蒼神龍バイケン：「（捨てるかわりに出した）そうした場合、相手のクリーチャー1体を手札に戻してもよい」
  if (/^そうした場合、相手のクリーチャー1体を(?:持ち主の)?手札に戻してもよい$/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, ifPrev: true, to: "hand", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: s }];
  // ここから自分の手札を捨てたあとの続き（前は「相手への効果」として相手に頼んでいた）
  // 最期の竜炎・孤高の決闘・ゲット・ザ・フューチャー・邪悪発動・皇天闘と炎天華の決断：捨てたカード以下のコストの相手のクリーチャー（エレメント）を破壊
  if ((m = s.match(/^(?:その後、)?(?:その|こうして)捨てたカード以下のコスト(?:を持つ|の)相手の(クリーチャー|エレメント)を1(?:体|つ)、?(?:選び、)?破壊(する|してもよい)$/))) {
    const may = m[2] === "してもよい";
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: may, may, to: "grave", f: m[1] === "クリーチャー" ? { type: "クリーチャー" } : {}, maxLast: true, h2last: true, tapf: null, cond: `捨てたカードのコスト以下の${m[1]}`, text: s }];
  }
  // 絶超哲駆 ロビンフッド：こうして捨てたカードのいずれかと同じコスト
  if ((m = s.match(/^その後、こうして捨てたカードのいずれかと同じコストを持つ相手のクリーチャーを1体選び、持ち主の(手札に戻す|破壊する)$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: m[1] === "手札に戻す" ? "hand" : "grave", f: { type: "クリーチャー" }, sameCost: true, h2last: true, tapf: null, cond: "捨てたカードのいずれかと同じコストのクリーチャー", text: s }];
  // ドドンガ轟キャイエス：コストの合計が捨てたカードのコスト以下になるように
  if ((m = s.match(/^(?:その後、)?コストの合計が(?:その|こうして)?捨てたカードのコスト以下になるように、?相手のクリーチャーを(\d+)体まで選び、破壊する$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: +m[1], upTo: true, may: true, to: "grave", f: { type: "クリーチャー" }, h2: "sum", tapf: null, cond: "コストの合計が捨てたカードのコスト以下", text: s }];
  // 裏斬隠 テンサイ・ハート（同じコスト）・邪悪発動（以上）：相手のクリーチャーはすべて攻撃もブロックもできない
  if ((m = s.match(/^(次の自分のターンのはじめまで|このターン)、(?:その|こうして)捨てたカード(と同じコストの|以上のコストを持つ)相手のクリーチャーは(?:すべて)?、?攻撃もブロックもできない$/)))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tmp", power: 0, until: m[1] === "このターン" ? "turn" : "mystart", note: "攻撃もブロックもできない", f: { type: "クリーチャー" }, h2: /同じ/.test(m[2]) ? "eqAll" : "geAll", tapf: null, cond: `捨てたカード${/同じ/.test(m[2]) ? "と同じコスト" : "以上のコスト"}のクリーチャー`, text: s }];
  // 拘束の毒 ジェリフィ：こうして捨てたカード1枚につき、相手のクリーチャーを1体選ぶ。そのクリーチャーは〜攻撃もブロックもできない
  if ((m = s.match(/^こうして捨てたカード1枚につき、相手のクリーチャーを1体選び、(次の自分のターンのはじめまで|このターン)、そのクリーチャーは攻撃もブロックもできない$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: m[1] === "このターン" ? "turn" : "mystart", note: "攻撃もブロックもできない", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", dynN: { moved: true, w: "カード" }, text: s }];
  return null;
}

// カードのコスト（ツインパクトは両方の面）・文明（両方の面）
const intK = (k) => { const v = parseInt(k, 10); return isNaN(v) ? null : v; };
export const h2CostsOf = (c) => (c ? [c, ...(c.b || [])].map((x) => intK(x.k)).filter((v) => v != null).filter((v, i, a) => a.indexOf(v) === i) : []);
export const h2CivsOf = (c) => (c ? [c, ...(c.b || [])].flatMap((x) => x.c || []).filter((v, i, a) => a.indexOf(v) === i) : []);

// 相手の手札から捨てさせたカードを覚える（効果の中だけ。lastCost は前からある「同じコスト」用の値。ツインパクトは大きいほうを入れておく）
export function h2Remember(cur, name, card) {
  const costs = h2CostsOf(card);
  return { ...cur, lastCost: costs.length ? costs[0] : cur && cur.lastCost, h2: { name, costs, civs: h2CivsOf(card) } };
}
// 覚えているコストの一覧（なければ null）。h2 がなければ前からある lastCost（覚悟の決闘など）
export const h2Costs = (cur) => (cur && cur.h2 && cur.h2.costs && cur.h2.costs.length ? cur.h2.costs : cur && cur.lastCost != null && !isNaN(cur.lastCost) ? [cur.lastCost] : null);

// 「同じコスト」「〜以下」の相手のカードを選べるか：選べる／選べない（捨てたカードがない・コストが合わない）
export function h2CostOk(x, cur, cost) {
  if (!x || (!x.sameCost && !x.maxLast)) return true;
  const ks = h2Costs(cur);
  if (!ks) return false; // 担当 handes2：捨てたカードがない（手札0枚・選ばなかった）：何も選べない
  if (cost == null) return false;
  return x.sameCost ? ks.includes(cost) : cost <= Math.max(...ks);
}
// 相手の画面で選んでもらう時（G城の「かわりに自分が選ぶ」）に送るコストの条件（ツインパクトはクリーチャー側＝最初の面）
export function h2SendFilter(x, cur) {
  const ks = h2Costs(cur);
  if (!ks) return null;
  if (x.sameCost) return { ...x.f, min: ks[0], max: ks[0] };
  if (x.maxLast) return { ...x.f, max: Math.max(...ks) };
  return x.f;
}

// 担当 handes2：自分の手札から捨てたカード（何枚でも）を覚える。コスト・文明はすべてのカード（ツインパクトは両方の面）の分
export function h2RememberOwn(cur, cards, ids) {
  const cs = (cards || []).filter(Boolean);
  if (!cs.length) return cur;
  const costs = cs.flatMap(h2CostsOf).filter((v, i, a) => a.indexOf(v) === i);
  return { ...cur, h2: { name: cs.map((c) => c.n).join("》《"), costs, civs: cs.flatMap(h2CivsOf).filter((v, i, a) => a.indexOf(v) === i), own: true, ...(ids ? { ids: ids.slice() } : {}) } };
}
// 担当 handes2：捨てたカードのうち、実際に墓地に置かれたものだけで覚え直す（置き換えでバトルゾーン・マナゾーンなどへ行ったものは使わない：公式Q&A 2024.7.19）
//  inGrave(id) → 墓地にあるか、cardOf(id) → カード。1枚も墓地になければ h2 を消す（続きの効果は何もしない）
export function h2Refresh(cur, inGrave, cardOf) {
  const h = cur && cur.h2;
  if (!h || !h.ids) return cur;
  const ids = h.ids.filter(inGrave);
  if (ids.length === h.ids.length) return cur;
  if (!ids.length) return { ...cur, h2: null, h2gone: h.name, lastCost: null };
  const r = h2RememberOwn(cur, ids.map(cardOf), ids);
  return { ...r, lastCost: r.h2.costs[0] };
}
// 相手の画面から届いた「実際に墓地に置かれたカードの名前」で覚え直す（対戦：相手の手札を捨てさせた時）
export function h2FromGrave(cur, names, oppCard) {
  const h = cur && cur.h2;
  const ns = (names || []).filter(Boolean);
  if (!h) { // 418：相手が選んで捨てた時（見ないで選ぶのではない）も、返ってきた名前で「捨てたカード」を覚える
    const cs0 = ns.map((n) => oppCard(n)).filter(Boolean);
    if (!ns.length) return { ...cur, h2none: true }; // 419：何も捨てられなかった
    return cs0.length ? { ...cur, lastCost: h2CostsOf(cs0[0])[0], h2: { name: ns.join("》《"), costs: cs0.flatMap(h2CostsOf).filter((v, i, a) => a.indexOf(v) === i), civs: cs0.flatMap(h2CivsOf).filter((v, i, a) => a.indexOf(v) === i) } } : cur;
  }
  if (!ns.length) return { ...cur, h2: null, h2gone: h.name, lastCost: null };
  if (ns.length === 1 && ns[0] === h.name) return cur;
  const cs = ns.map((n) => oppCard(n)).filter(Boolean);
  if (!cs.length) return cur;
  const costs = cs.flatMap(h2CostsOf).filter((v, i, a) => a.indexOf(v) === i);
  return { ...cur, lastCost: costs[0], h2: { name: ns.join("》《"), costs, civs: cs.flatMap(h2CivsOf).filter((v, i, a) => a.indexOf(v) === i) } };
}

// バトルゾーンのカードの「自分が手札を捨てる時、墓地に置くかわりに〜」（魔素縫合 アモデゴラス：マナ／グラディアン・バレット・ドラゴン：コスト3以下のクリーチャーを出す）
export function h2BattleRepl(c) {
  const t = String((c && c.e) || "").normalize("NFKC").replace(/\s+/g, "");
  if (/自分が手札を捨てる時、墓地に置くかわりにマナゾーンに置いてもよい/.test(t)) return { kind: "mana" };
  const m = t.match(/各ターンに一度、コスト(\d+)以下のクリーチャーを1体以上自分の手札から捨てる時、それらを墓地に置くかわりにすべて出してもよい/);
  if (m) return { kind: "out", max: +m[1], sa: /スピードアタッカー/.test(t) };
  return null;
}
// 円舞の使徒ラストル：「相手のターン中、自分の手札を捨てる時、その手札のかわりにこのクリーチャーを破壊すれば1枚も捨てなくてよい」
export const h2IsLastoru = (c) => /相手のターン中、自分の手札を捨てる時、その手札のかわりにこのクリーチャーを破壊すれば1枚も捨てなくてよい/.test(String((c && c.e) || "").normalize("NFKC").replace(/\s+/g, ""));

// 手札を捨てる時、墓地に置くかわりの能力（3回目）：SoloPlay.jsx の place が、使えるなら墓地に置かずに手札に止め（h2p）、
//  選んでから直接動かす（墓地を通らないので「墓地に置かれた時」「捨てた時」「墓地を離れた時」・墓地の枚数は働かない：公式Q&A 2021.9.24・2024.7.19）。
// h2MadStepsOf：捨てるカード自身の置き換え（マッドネス）の手順。opp＝相手の効果で捨てる（true）／一人回しで手で捨てた（"ask"）
//  oppTurn：いまが（対戦の）相手のターン中か。true/false なら「相手のターン中に、捨てられる時」など、ターンの条件に合わない置き換えは外す
//   （前は自分のターンに自分の呪文で捨てても、《メテオキャノン・ドラゴン》などの置き換えを選ばせ、選ぶと捨てられずに手札に残っていた）。undefined＝わからない（一人回しで手で捨てた）：外さない
export function h2TurnOk(steps, oppTurn) {
  const y = steps && steps[0];
  if (oppTurn == null || !y || y.k !== "if" || !y.c || y.c.oppTurn == null) return true;
  if (Object.keys(y.c).some((k) => k !== "oppTurn" && k !== "neg")) return true;
  return y.c.neg ? !oppTurn : !!oppTurn;
}
export function h2MadStepsOf(c, opp, effectsOf, oppTurn) {
  if (!c || !h2IsMad(c)) return [];
  const out = [];
  const e = effectsOf(c, "selfdisc");
  if (e && e.steps && e.steps.length && h2TurnOk(e.steps, oppTurn)) out.push({ opp: false, steps: e.steps });
  const eo = opp ? effectsOf(c, "selfdisco") : null;
  if (eo && eo.steps && eo.steps.length && h2TurnOk(eo.steps, oppTurn)) out.push({ opp: true, steps: eo.steps });
  return out;
}
// h2HoldKindOf：手札から墓地に置く時、止めるか。"last"＝相手のターン中で円舞の使徒ラストルがある／"repl"＝マッドネス・アモデゴラス・グラディアン／null＝そのまま捨てる
//  ctx：{ oppTurn（対戦の相手のターン中）, effectsOf, ignored(id)（能力が無視されている）, gradUsed(b)（グラディアンをこのターンに使った）, isCreature, costOf }
export function h2HoldKindOf(s, id, o, ctx) {
  const c = s.cards[id] && s.cards[id].c;
  if (!c) return null;
  const srcs = s.z.battle.filter((b) => s.cards[b] && s.cards[b].up !== false && s.cards[b].c && !(s.cards[b].seal || []).length);
  if (o.h2ok !== "last" && ctx.oppTurn && srcs.some((b) => h2IsLastoru(s.cards[b].c))) return "last";
  if (!(ctx.ignored && ctx.ignored(id)) && h2MadStepsOf(c, o.h2opp, ctx.effectsOf, o.h2opp === "ask" ? undefined : !!ctx.oppTurn).length) return "repl";
  return srcs.some((b) => {
    const r = h2BattleRepl(s.cards[b].c);
    if (!r) return false;
    if (r.kind === "mana") return true;
    return ctx.isCreature(c) && (ctx.costOf(c) || 0) <= r.max && !(ctx.gradUsed && ctx.gradUsed(b));
  })
    ? "repl"
    : null;
}

// 続きの手順で「捨てたカード」を使うか（見ないで選ぶ時に、自分の画面で選んで名前を覚えるため）
export const h2NeedLast = (steps, i) => steps.slice(i + 1).some((y) => y && !y.skipped && (y.sameCost || y.maxLast || y.h2 || y.needSel || (y.k === "modes" && (y.options || []).some((o) => (o.steps || []).some((z) => z && z.needSel))))); // 続き14：needSel＝選んだカードの名前が要る（模倣の炎）

// 自分の手順（墓地・手札から選ぶ・山札の上から置く）を、捨てたカードで決める。
// 対戦で捨てたカードがわからない（捨てられなかった）ときは飛ばす（null）。一人回し（相手の手札がない）は条件を外して手で確認
export function h2Resolve(x, cur, { vs }) {
  const h = cur && cur.h2;
  const { h2, ...y } = x;
  if (!h || !h.costs) {
    if (vs) return null;
    if (h2 === "n") { const { per, ...z } = y; return { ...z, n: 1, text: `${x.text}（一人回し：捨てたカードのコストは手で確認。1枚ずつ）` }; } // eslint-disable-line no-unused-vars
    return { ...y, upTo: true, may: true, cond: `${x.cond}（一人回し：手で確認）` };
  }
  const hi = Math.max(...h.costs);
  if (h2 === "le") return { ...y, f: { ...x.f, max: hi }, cond: `コスト${hi}以下のクリーチャー（捨てた《${h.name}》）` };
  if (h2 === "lt") return hi - 1 < 0 ? null : { ...y, f: { ...x.f, max: hi - 1 }, cond: `${x.cond}（コスト${hi - 1}以下。捨てた《${h.name}》）` };
  if (h2 === "civ") return h.civs.length ? { ...y, f: { ...x.f, civ: h.civs }, cond: `${x.cond}（${h.civs.join("・")}。捨てた《${h.name}》）` } : null;
  // 相手のクリーチャーへの効果：コストの合計（ドドンガ）・同じコスト／以上のクリーチャーすべて（テンサイ・ハート／邪悪発動。ツインパクトはクリーチャー側／小さいほう）
  if (h2 === "sum") return { ...y, sumMax: hi, text: `${x.text}（コストの合計${hi}以下。捨てた《${h.name}》）` };
  if (h2 === "eqAll") return { ...y, f: { ...x.f, min: h.costs[0], max: h.costs[0] }, cond: `コスト${h.costs[0]}のクリーチャー`, text: `${x.text}（コスト${h.costs[0]}）` };
  if (h2 === "geAll") { const lo = Math.min(...h.costs); return { ...y, f: { ...x.f, min: lo }, cond: `コスト${lo}以上のクリーチャー`, text: `${x.text}（コスト${lo}以上）` }; }
  if (h2 === "n") {
    // ツインパクトはどちらのコストでもよい（ここでは大きいほう。置くかどうかは選べる）
    if (hi <= 0) return null;
    const { per, ...z } = y; // eslint-disable-line no-unused-vars
    return { ...z, n: hi, text: `${x.text}（《${h.name}》のコスト${hi}：${hi}枚）` };
  }
  return y;
}

// ---------- 担当 handes2：手札から捨てられる時の置き換え（マッドネス）の言いかえのゆれ ----------
// normS4（src/fx/s4.js）が「捨てられた時、墓地から出す」に言いかえられる形にそろえる。マナゾーンに置く・出して2枚引くはここで言いかえる
export function normH2Mad(t) {
  let s = String(t || "");
  if (!/捨て(?:られる|る)時/.test(s)) return s;
  s = s
    .replace(/(^|\n|。)相手のターン中、(この(?:クリーチャー|カード)が(?:自分の)?手札から捨てられる時)/g, "$1相手のターン中に、$2") // 宣凶師ビンゴレ・無頼聖者サンフィスト・緑神龍アーク・デラセルナ
    .replace(/(捨てられる時、墓地に置くかわりに)自分のバトルゾーンに/g, "$1バトルゾーンに") // アクア提督 ザ・ミスター
    .replace(/(捨てられる時、墓地に置くかわりに(?:バトルゾーンに)?出して)も良い。/g, "$1もよい。") // 翔竜提督ザークピッチ
    .replace(/このクリーチャーを手札から捨てる時、/g, "このクリーチャーが手札から捨てられる時、") // 永遠のエメラルド・リュウセイ
    .replace(/(^|\n|。)このカードを自分の手札から捨てる時、墓地に置くかわりに自分のNEOクリーチャー1体の下に置いてもよい。/g, "$1このクリーチャーが自分の手札から捨てられた時、このクリーチャーを自分のNEOクリーチャー1体の下に置いてもよい。") // 貝獣 ヒヨク（タマシードの tuck と同じ手順）
    // エイリアン・ファーザー・マザー・エイリアン：マナゾーンに置く
    .replace(/(^|\n|。)((?:相手のターン中に、|相手の、?[^。\n]{0,30}?によって、))?このクリーチャーが自分の手札から捨てられる時、墓地に置くかわりに自分のマナゾーンに置いてもよい。/g, (a, h, pre) => `${h}${pre || ""}このクリーチャーが自分の手札から捨てられた時、このクリーチャーを自分の墓地からマナゾーンに置いてもよい。`)
    // アクア闘士 サンダーボルト：出して2枚引く
    .replace(/(^|\n|。)((?:相手の、?[^。\n]{0,30}?によって、))?このクリーチャーが自分の手札から捨てられる時、墓地に置くかわりにバトルゾーンに出し、カードを(\d+)枚引いてもよい。/g, (a, h, pre, n) => `${h}${pre || ""}このクリーチャーが自分の手札から捨てられた時、このクリーチャーを自分の墓地から出してもよい。そうしたら、カードを${n}枚引く。`);
  return s;
}

// 手札から捨てられる時の置き換え（マッドネス）を持つカードか（自分の効果で捨てた時に、続きの手順の前に処理するため）
export const h2IsMad = (c) => !!c && [c, ...(c.b || [])].some((f) => /(?:捨てられる|捨てる)時、[^。]*かわりに/.test(String((f && f.e) || "").normalize("NFKC")));
