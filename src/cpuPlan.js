// CPU対戦（実験）：先読みの計画。手札・マナ（枚数と文明）から、この先2〜3ターンに「どのターンにどのカードを使うか」を考える
// ・毎ターン使うマナをなるべく多く（早いターンほど大事）
// ・使う予定のカードの文明がマナにあるように、マナに置くカードを選ぶ（色を出せるカード・使えないカード・同じカードが多いものから）
// ・計画で使うカードと切り札（役わり fin）はマナに置かない。カードの組み合わせ（combo：「A のあとで B」）は同じターンに
// ・前の計画（prev）と同じ所は少し点を足して、ドローなどで良くならない限り計画どおりに動く
// 山札から引くカードはわからないので、いまの手札だけで考える

const short = (n) => `《${String(n).split("／")[0]}》`;
import { tk } from "./cpuTune.js";
const ROUND = (x) => Math.round(x * 10) / 10;
// 同じターンに使うカードの文明が、マナで払えるか（文明ごとに別のマナが1枚ずついる：112.2a。
// 闇のマナが1枚だけなら、闇のカードは1枚しか使えない）。reqs を mana（[[文明]]）に1枚ずつ割り当てる
export function civFit(cards, mana) {
  const reqs = cards.flatMap((c) => c.civ || []);
  if (reqs.length > mana.length) return false;
  const to = new Array(mana.length).fill(-1);
  const put = (r, seen) => {
    for (let j = 0; j < mana.length; j++) {
      if (seen[j] || !(mana[j] || []).includes(reqs[r])) continue;
      seen[j] = true;
      if (to[j] < 0 || put(to[j], seen)) return (to[j] = r), true;
    }
    return false;
  };
  return reqs.every((_, r) => put(r, []));
}

// civFit と同じ答えを、組み合わせごとに割り当て直さずに出す（12-28。計画は1回に何万通りも確かめるので）：どの文明の組 S でも「S の文明の要る数 ≦ S のどれかを出せるマナの数」なら払える（ホールの定理）
// bit：文明 → 印（使う文明が BITS 種類より多ければ使わない）
const BITS = 7;
const manaCount = (mana, bit, n) => {
  const t = new Int32Array(1 << n), one = new Int32Array(1 << n);
  for (const m of mana) { let b = 0; for (const x of m || []) b |= bit.get(x) || 0; if (b) one[b]++; }
  for (let S = 1; S < t.length; S++) for (let b = 1; b < t.length; b++) if (S & b) t[S] += one[b];
  return t;
};

// hand：[{ id, n, cost, civ: [文明], dup? }]、mana：[[そのマナの文明]]、charged：このターンもうマナに置いた
// opt：{ dq：デッキの枚数 { 名前: 枚数 }, turn, horizon=3, role(n)：役わり, combo：{ "A→B": 回数 }, prev：前の計画, beam=6, free：このターンにいま使えるマナの数, want：{ 名前: 使う予定のターン } }
const DRAW = { n: null, civ: [], cost: 0, draw: true };
const COLL = new Intl.Collator(); // localeCompare（ロケールなし）と同じ順
const skOf = (x) => (x.sk != null ? x.sk : (x.sk = x.steps.map((y) => y.cards.join()).join()));
// 除去だけのカード（ドロー・マナ加速・ハンデス・クリーチャーではない）
const remOnly = (c) => !!(c && c.tags && c.tags.removal && !c.tags.creature && !c.tags.draw && !c.tags.boost && !c.tags.handes);
export function makePlan(hand, mana, charged, opt = {}) {
  const H = opt.horizon || 4; // 4ターン先まで（3ターンだと、5コストのカードを残す値打ちが見えず、今使える安いカードをマナに置いてしまう）
  const turn = opt.turn || 1;
  const role = opt.role || (() => "");
  const combo = opt.combo || {};
  const prev = opt.prev || null;
  const K = (n, d) => tk(opt.ctx, n, d); // 担当 cpureal：学んだ点の強さ（cpuTune.js。なければ今までの値）
  const pFin = K("pFin", 6), pOver = K("pFinOver", 0), pCnt = K("pCnt", 0.3), pNow = K("pNow", 0.5), pV = { creature: K("pCre", 0), removal: K("pRem", 0), draw: K("pDraw", 0), boost: K("pBst", 0), blocker: K("pBlk", 0), handes: K("pHnd", 0) };
  const worth = (c) => { const t = c.tags || {}; let v = 0; for (const x in pV) if (pV[x] && t[x]) v += pV[x]; return v; };
  // dead：今は出せないカード（同じ名前のドリーム・クリーチャーがもういる など）。使う予定には入れず、マナに置く候補にする
  const cards = (hand || []).filter((c) => c && c.n != null).slice(0, 11).map((c) => (c.dead ? { ...c, cost: 99 } : c));
  const maxMana = (mana || []).length + H;
  // 前の計画で、このターン以降に使う予定だったカード（名前 → ターン）
  const prevAt = {};
  if (prev && prev.steps) prev.steps.forEach((s) => s.turn >= turn && s.cards.forEach((n) => (prevAt[n] = s.turn)));
  const civsOfMana = (mana || []).flat();
  // 名前ごとの枚数（同じカードが多いものはマナに置きやすい）
  const cnt = {};
  cards.forEach((c) => (cnt[c.n] = (cnt[c.n] || 0) + 1));
  // マナに置く点（高いほど置きたい）
  const chargeVal = (c, rem) => {
    let s = 0;
    // 同じ切り札が手札に3枚以上あれば1枚は置いてよい。2枚でも、この先のターンでは使えないほど重いなら1枚は置いてよい
    // デッキに4枚以上入っている切り札（opt.dq：デッキの枚数）は、この先のターンで使えないなら1枚置いてもよい（今使える軽いカードを使うほうが得）
    if (role(c.n) === "fin") { const nn = rem.filter((x) => x.n === c.n).length; s -= nn > 2 || (nn === 2 && (c.cost || 0) > maxMana) ? 2 : nn === 1 && ((opt.dq || {})[c.n] || 0) >= 4 && (c.cost || 0) > maxMana ? 2.5 : pFin; if ((c.cost || 0) > maxMana) s += pOver; }
    if ((c.cost || 0) > maxMana) s += 1.5; // この先のターンでは使えない
    // 相手にクリーチャーがいるときは、手札で最後の除去カードはマナに置かない（opt.ocr：相手のクリーチャーの数）
    const isRem = (x) => role(x.n) === "removal" || !!(x.tags && x.tags.removal);
    if (opt.ocr > 0 && isRem(c) && !rem.some((x) => x !== c && isRem(x))) s -= 3;
    if (rem.filter((x) => x.n === c.n).length > 1) s += 1; // 同じカードがまだある
    // マナ加速・コンボのパーツ・大事なカード（デッキの理解の役わり）は、使うと得をするのでマナに置きにくく（マナが少ないうちほど）
    const rl = role(c.n);
    if (rl === "boost" && (mana || []).length < 8) s -= 1.5;
    else if (rl === "combo" || rl === "key") s -= 1.5;
    s += (c.cost || 0) * 0.05;
    return s;
  };
  const HC = Object.keys(combo).length > 0;
  // 文明の印と、カードごとの要る数
  const bit = new Map();
  cards.forEach((c) => (c.civ || []).forEach((x) => bit.has(x) || bit.set(x, 1 << bit.size)));
  const nb = bit.size, hall = nb <= BITS;
  const reqOf = new Map(cards.map((c) => [c, (c.civ || []).map((x) => bit.get(x))]));
  // 状態：{ rem: 残りの手札, civ: マナの文明, m: マナの数, steps, score }
  const B = opt.beam || 6;
  let beam = [{ rem: cards, civ: new Set(civsOfMana), ml: (mana || []).map((x) => x || []), m: (mana || []).length, steps: [], score: 0 }];
  for (let k = 0; k < H; k++) {
    // 上から B 個だけを持つ（全部を作って並べかえるのと同じ答え。12-28。前は1回に何万個も作り、時間とメモリの多くを使っていた）
    const next = [];
    const disc = [1.3, 0.7, 0.5, 0.4][k] || 0.4; // 先のターンほど軽く。このターンに使えるのに使わないのはいちばん損（そのころには引いたカードも使える）
    beam.forEach((st) => {
      // このターンにマナに置くカード（k=0 でもう置いていれば置かない。手札がなければ置けない）
      // 次のターンからは、そのターンに引いたカードをマナに置いてもよい（DRAW：文明はわからないので、色のないマナ1枚として数える）。
      // 手札のカードを毎ターン置くと決めつけると、使う予定のカードまでマナに置く計画になってしまう
      const uniq = st.rem.filter((c, i) => st.rem.findIndex((x) => x.n === c.n) === i);
      const chs = k === 0 && charged ? [null] : k > 0 ? [...uniq, DRAW] : uniq.length ? uniq : [null];
      chs.forEach((ch) => {
        const isDraw = ch === DRAW;
        const rem = ch && !isDraw ? st.rem.filter((x) => x !== ch) : st.rem;
        const civ = new Set(st.civ);
        if (ch) (ch.civ || []).forEach((x) => civ.add(x));
        const ml = ch ? [...st.ml, ch.civ || []] : st.ml;
        const m = st.m + (ch ? 1 : 0);
        // 多色のカードはタップしてマナに置く：そのターンに使えるマナは1枚少ない
        let av = m - (ch && (ch.civ || []).length > 1 ? 1 : 0);
        // このターンは、もうタップしたマナは使えない（opt.free：いま使えるマナの数。使ったあとで計画を立て直すときに効く）
        if (k === 0 && opt.free != null) av = Math.min(av, opt.free + (ch && (ch.civ || []).length <= 1 ? 1 : 0));
        // 相手にクリーチャーがいない（opt.ocr === 0）：除去だけのカードはこのターンは使わない（あとのターンは半分の値打ち）
        // 多色のカードはタップして置くので、その文明はこのターンには使えない（次のターンから）
        const tapIn = ch && !isDraw && (ch.civ || []).length > 1;
        const mlNow = tapIn ? st.ml : ml;
        const civNow = tapIn ? new Set(st.ml.flat()) : civ;
        const ok = rem.filter((c) => (c.cost || 0) > 0 && (c.cost || 0) <= av && (c.civ || []).every((x) => civNow.has(x)) && !(k === 0 && opt.ocr === 0 && remOnly(c)));
        // 使うカードの組み合わせ（マナの数まで）
        const subs = [[]];
        const sc = [0]; // それぞれの組み合わせのコストの合計（毎回足し直さない）
        const mc = hall && ok.length ? manaCount(mlNow, bit, nb) : null, rq = [[]]; // rq：組み合わせごとの、要る文明の印
        const fits = (l) => { for (let S = 1; S < mc.length; S++) { let q = 0; for (let i = 0; i < l.length; i++) if (l[i] & S) q++; if (q > mc[S]) return false; } return true; };
        ok.forEach((c) => {
          const n0 = subs.length;
          for (let i = 0; i < n0 && subs.length < 512; i++) {
            const cost = sc[i] + (c.cost || 0);
            if (cost <= av) {
              if (mc) {
                const q = rq[i].concat(reqOf.get(c));
                if (fits(q)) subs.push(subs[i].concat(c)), sc.push(cost), rq.push(q);
              } else {
                const t = [...subs[i], c];
                if (civFit(t, mlNow)) subs.push(t), sc.push(cost);
              }
            }
          }
        });
        subs.forEach((sub) => {
          const used = sub.reduce((a, x) => a + (x.cost || 0), 0);
          let s = used + sub.length * pCnt;
          sub.forEach((c) => (s += worth(c)));
          if (opt.ocr === 0) sub.forEach((c) => remOnly(c) && (s -= (c.cost || 0) * 0.5));
          // 文明が多いカードを同じターンに何枚も使うと、マナの色が足りないことがある：少しだけ下げる
          if (m < nb && new Set(sub.flatMap((x) => x.civ || [])).size > m) s -= 2;
          if (HC) sub.forEach((a) => sub.forEach((b) => a !== b && (s += 0.5 * Math.min(3, combo[a.n + "→" + b.n] || 0))));
          sub.forEach((c) => role(c.n) === "fin" && (s += 0.5));
          // マナ加速は早く使うほど、あとのターンのマナが増える
          sub.forEach((c) => c.tags && c.tags.boost && !c.tags.creature && k < H - 1 && st.m < 8 && (s += 0.5));
          // 前の計画と同じ（同じターンに同じカード）なら少し足す
          sub.forEach((c) => prevAt[c.n] === turn + k && (s += 0.6));
          // このターンのマナを余らせるのはいちばん損：前の計画どおり（多色をタップして置く など）でも、このターンに使えるマナが減るなら選ばない
          if (k === 0) s += used * pNow;
          // 使う予定のターン（デッキの理解・教えてもらった予定：opt.want）に使うなら足す
          if (opt.want) sub.forEach((c) => opt.want[c.n] === turn + k && (s += 3));
          // 予定のカード（1枚しかない）をそのターンより前にマナに置かない
          if (opt.want && ch && !isDraw && opt.want[ch.n] >= turn + k && !st.rem.some((x) => x !== ch && x.n === ch.n)) s -= 3;
          if (ch && !isDraw) s += chargeVal(ch, st.rem) * 0.5;
          else if (isDraw) s -= 0.2; // 引いたカードが要るカードのこともある
          const score = st.score + s * disc;
          let at = next.length;
          if (at >= B && score < next[at - 1].score) return;
          // 同じ点の並べ方（文字の順）は、同じ点の時だけ文字を作る（並びは前と同じ）
          let k0 = null;
          const sk = () => (k0 != null ? k0 : (k0 = [...st.steps.map((y) => y.cards.join()), sub.map((x) => x.n).join()].join()));
          while (at > 0 && (score > next[at - 1].score || (score === next[at - 1].score && COLL.compare(sk(), skOf(next[at - 1])) < 0))) at--;
          if (at >= B) return;
          const left = rem.filter((x) => !sub.includes(x));
          next.splice(at, 0, { rem: left, civ, ml, m, score, steps: [...st.steps, { turn: turn + k, charge: ch && !isDraw ? ch.n : null, chargeId: ch && !isDraw ? ch.id : null, cards: sub.map((x) => x.n), ids: sub.map((x) => x.id), mana: m, used }] });
          if (next.length > B) next.pop();
        });
      });
    });
    beam = next;
  }
  const best = beam[0];
  if (!best) return null;
  // 切り札はマナに置かない（使えないあいだも）・計画で使うカードは置かない
  const keep = {};
  best.steps.forEach((s) => s.cards.forEach((n) => (keep[n] = (keep[n] || 0) + 1)));
  cards.forEach((c) => role(c.n) === "fin" && (keep[c.n] = Math.max(keep[c.n] || 0, cnt[c.n] >= 2 && (c.cost || 0) > maxMana ? cnt[c.n] - 1 : cnt[c.n])));
  const now = best.steps[0] ? best.steps[0].cards : [];
  const later = [...new Set(best.steps.slice(1).flatMap((s) => s.cards))];
  const charge = best.steps[0] && best.steps[0].charge;
  return { turn, at: Date.now(), steps: best.steps.map(({ turn: t, charge: c, cards: cs, mana: mm, used }) => ({ turn: t, charge: c, cards: cs, mana: mm, used })), keep, now, later, charge, chargeId: best.steps[0] && best.steps[0].chargeId, nowIds: best.steps[0] ? best.steps[0].ids : [], score: ROUND(best.score), text: planText(best.steps, role) };
}

// 計画の1行（CPUのログ・チャット）：「計画：3ターン目に《A》、4ターン目に《B》（マナには《C》）」
export function planText(steps, role = () => "") {
  const ss = (steps || []).filter((s) => s.cards.length);
  const play = ss.map((s) => `${s.turn}ターン目に${s.cards.map(short).join("")}`).join("、");
  const ch = steps && steps[0] && steps[0].charge;
  const why = ch ? `（マナには${short(ch)}）` : "";
  return play ? `計画：${play}${why}` : `計画：今はマナをためる${why}`;
}

// 計画が今の手札のままか（引いたカード・捨てたカードがあれば立て直す）
// handIds：今の手札の id、known：計画を立てたときの手札の id（CPUが使った・マナに置いたものは消してある）
export function planStale(handIds, known) {
  if (!known) return true;
  const h = new Set(handIds);
  if (h.size !== known.size) return true;
  for (const x of h) if (!known.has(x)) return true;
  return false;
}
