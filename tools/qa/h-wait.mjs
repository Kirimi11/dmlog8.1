// 「次の段階」が、効果の残っている間に開いていないかを、画面を細かく見て確かめる（12-28。flash.mjs と s-wait.mjs が使う）
//   早い：相手（B）が効果を処理している・待機に入れている間に、A が シールドを選べる／次の攻撃ができる
//   一瞬：だれも押していないのに、選べる形になってから閉じた（攻撃を受ける・ブロックする も）
// watchEarly(T, hit) → { bump }：場面の操作（go）をする前に bump() を呼ぶ（「押した」に数える）
export function watchEarly(T, hit) {
  const run = T.run, { A, B } = T, st = { a: {}, b: {} }, cl = { a: 0, b: 0 }; let last = -1, in1 = 0;
  // 押した数（どちらの画面で押しても、両方に数える）
  for (const P of [A, B]) { const pr = Object.getPrototypeOf(P.w.document.body); if (!pr.__w) { const c0 = pr.click; pr.__w = {}; pr.click = function (...x) { pr.__w.f(); return c0.apply(this, x); }; } pr.__w.f = () => { cl.a++; cl.b++; }; }
  const busy = (P) => { const S = P.S(), f = P.fx(), y = P.step(); return S.pendRef.current.length || S.nioQ || (f && !(y && ["oppwait", "h2wait"].includes(y.k)) && ((f.steps || []).length || (f.wait || []).length)) ? (f ? f.name || ((f.wait || [])[0] || {}).name : "待機") || "効果" : ""; };
  const open = (P) => {
    const S = P.S(), D = P.w.document, l = {}, s = P.st(); if (S.vsResultRef.current) return l;
    if (s.atk && (D.querySelectorAll("[data-shopen]").length || D.querySelectorAll("[data-shpick]").some((b) => !b.disabled))) l["シールドを選ぶ"] = `${s.turn}:${s.atkN}`;
    if (S.shSh && S.shRdy === S.shSh.q && D.querySelectorAll("[data-shpick]").length) l["シールドを選ぶ"] = S.shSh.q; // ブロックなどの後に選ぶ形（12-28）
    if (S.vsTurn === "me" && !s.atk && S.actGateNow && s.turn > 0 && !s.ended) { try { if (S.actGateNow("atk").go) l["次の攻撃"] = `${s.turn}:${s.atkN}`; } catch { /* 描く前 */ } }
    if (s.oppAtk && !s.oppAtk.blocked) { for (const b of D.querySelectorAll("button")) if (!b.disabled && /^(攻撃を受ける|ブロックしない)/.test(b.textContent.trim())) l["受ける・ブロック"] = `${s.turn}:${s.oppAtk.an}`; }
    return l;
  };
  const see = () => {
    for (const [P, O] of [[A, B], [B, A]]) {
      const now = open(P), w = st[P.k];
      for (const k of new Set([...Object.keys(w), ...Object.keys(now)])) {
        if (now[k] && w[k] && w[k].key === now[k]) { const b = P === A ? busy(O) : ""; if (b && T.C.now - w[k].at > 0 && !w[k].b) (w[k].b = 1), hit("早い" + P.k + k, `早い ${P.k.toUpperCase()} ${k}：相手が《${b}》を処理している`); continue; }
        if (w[k] && !now[k] && cl[P.k] === w[k].c && T.C.now > w[k].at) { const b = busy(P); if (b && !(k === "受ける・ブロック" && !P.st().oppAtk)) hit("一瞬" + P.k + k, `一瞬 ${P.k.toUpperCase()} ${k}：${((T.C.now - w[k].at) / 1000).toFixed(2)}秒開いてから《${b}》`); }
        if (now[k]) w[k] = { key: now[k], at: T.C.now, c: cl[P.k] }; else delete w[k];
      }
    }
  };
  T.run = (s, u) => run(s, () => { if (!in1 && T.C.now - last >= 20) { in1 = 1; last = T.C.now; try { see(); } catch (e) { hit("x", "早い 例外 " + e.message); } finally { in1 = 0; } } return u ? u() : false; });
  return { bump: () => { cl.a++; cl.b++; } };
}
// 場面に付ける：early（見つけた分）を返す。end の中で x.early を見る
export const withWatch = (o, out = new Map()) => {
  let w = null;
  const hit = (k, t) => { if (!out.has(k)) out.set(k, t); };
  return { ...o, go: { *[Symbol.iterator]() { for (const g of o.go || []) { if (w) w.bump(); yield g; } } }, pre: (T) => { if (o.pre) o.pre(T); out.clear(); w = watchEarly(T, hit); } };
};
