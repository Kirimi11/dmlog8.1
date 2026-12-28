// 《アルカディア・スパーク》のフィニッシュ・証明の途中にはさむマナアンタップのループ・好きなだけめくる1周（12-28）。2人の画面で本物の1周を回す
// node tools/loop-spark-test.mjs [1|2|3|4|5]（番号なしは全部）
import { kit, SP, SC, AT, PE, GB } from "./pvp/spark-kit.mjs";
let ng = 0;
const ok = (n, c, x) => (c ? console.log(`OK  ${n}`) : (ng++, console.log(`NG  ${n}`, JSON.stringify(x))));
const want = process.argv[2], CASE = {
  // 1：1周を手で回す → 判定 → 最後まで
  async 1() {
    const K = await kit("sp1"); await K.board({ oppDeck: 6, hand: ["予言者クルト"] });
    await K.begin(); await K.lap(0); const L = await K.end();
    ok("1周でループと認める", L && !L.diff && !L.ng && (!L.res || L.res.ok) && L.srch && L.srch.ok, L && { d: L.diff, ng: L.ng, r: L.res, s: L.srch });
    ok("《アルカディア・スパーク》は手札から始まるので、山札の条件はない", !L.parts.dk || (!L.parts.dk.in.length && !L.parts.dk.at.length), L.parts.dk);
    ok("見出しは「相手に山札を全部引かせられる」", /相手に山札を全部引かせられる/.test(K.q("[data-loophead]")[0].textContent));
    const mine = [...K.q("[data-loopboard] [data-loopcard]")].map((e) => e.getAttribute("data-loopcard"));
    ok("宣言の画面に、始まりの盤面（使うカードだけ）が出る", mine.includes(SP) && mine.includes(SC) && mine.length < 9, mine);
    K.q("[data-loopfin]")[0].click(); await K.T.run(2);
    const T = K.B.w.document.querySelector("[data-looptold]"), tx = T ? T.textContent : "", rest = K.A.names("hand").filter((n) => ![SP, SC, AT].includes(n));
    ok("相手の画面にも、始まりの盤面・得られる結果・回数が出る", /始まりの盤面/.test(tx) && /得られる結果/.test(tx) && /あなたに山札を全部引かせられる/.test(tx) && tx.includes(SP) && /\d+回/.test(tx), tx);
    ok("相手の画面に、使わない手札は出さない", rest.length > 0 && rest.every((n) => !tx.includes(n)), rest);
    ok("相手の記録にも残る", K.B.S().hist.entries.some((e) => /始まりの盤面：.*得られる結果：/.test(e.label)));
    if (T) T.querySelector("[data-looptoldclose]").click(); await K.T.run(0.5);
    ok("相手は閉じるだけ", !K.B.w.document.querySelector("[data-looptold]"));
    await K.T.run(20);
    ok("最後まで行うと、相手の山札が0枚で終わる", K.B.z().deck.length === 0 && /負け/.test(K.B.txt()), K.B.z().deck.length);
    return K;
  },
  // 2：たまたま1回めくって取れただけ（好きなだけめくれることを見せていない）
  async 2() {
    const K = await kit("sp2"); await K.board({ oppDeck: 9, mana: 14 });
    await K.begin(); const h = K.so()[0];
    await K.use(SP, 8, ["光", "水"], "spell", h); await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, PE);
    for (let i = 0; i < 9 && !K.A.names("hand").includes(SP); i++) { await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, GB); }
    const L = await K.end();
    ok("★使えるマナがへったままの1周は、いくらでもとは認めない", L && (L.ng || L.diff || (L.res && !L.res.ok)), L && { d: L.diff, ng: L.ng, r: L.res });
    return K;
  },
  // 3：証明ずみのマナアンタップのループを、別の証明の途中にはさむ
  async 3() {
    const K = await kit("sp3"); await K.board({ oppDeck: 6, tapped: 7 }); const h = K.so()[0], free = () => K.freeL().length;
    await K.begin(); ok("証明していないうちは、はさむボタンを出さない", !K.q("[data-loopnest]").length);
    await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, null); let L = await K.end();
    ok("マナアンタップのループを証明", L && L.untap === 2, L && L.untap); K.q("[data-untapcand]")[0].click(); await K.T.run(2);
    await K.begin(); await K.use(SP, 8, ["光", "水"], "spell", h); await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, PE);
    for (let i = 0; i < 6 && !K.A.names("hand").includes(SP); i++) { await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, GB); }
    const b = K.q("[data-loopnest]")[0]; ok("証明の途中に「ループをはさむ」が出る", !!b); b.click(); await K.T.run(0.5); K.q("[data-untapcand]")[0].click(); await K.T.run(2);
    ok("はさむと1枚だけタップで残る", free() === K.A.z().mana.length - 1, free());
    L = await K.end();
    ok("はさんだ1周もループと認める。はさんだ分は1手", L && !L.diff && !L.ng && L.ops.filter((o) => o.k === "loop").length === 1 && (!L.res || L.res.ok), L && { d: L.diff, ng: L.ng, r: L.res, o: L.ops && L.ops.filter((o) => o.k === "loop").length });
    // 同じ所で行えるか：1手ずつ自動でもう1周
    K.clk(/^ループにしない$/); await K.T.run(0.5); const n0 = K.B.z().deck.length; K.S().macStart({ mode: "lap", name: "はさんだ1周", ops: L.ops, parts: L.parts, inFx: L.inFx, oppB: L.oppB, L });
    for (let i = 0; i < 60 && !K.S().loopHit; i++) { await K.T.run(1); if (K.B) K.B.click(/^確認した/); }
    const H = K.S().loopHit; ok("自動でもう1周しても、同じ所ではさんで元の盤面に戻る", H && !H.diff && !H.ng && K.B.z().deck.length === n0 - 1, { H: H && { d: H.diff, ng: H.ng }, d: [n0, K.B.z().deck.length], t: K.A.bs().slice(0, 200) });
    return K;
  },
  // 4：1周の間に、関係ない札が山札と入れかわる・山札が1枚へる
  async 4() {
    const K = await kit("sp4"); await K.board({ hand: ["予言者クルト"], deck: ["フェアリー・ライフ", "アクア・ガード", "フェアリー・ライフ", "アクア・ガード"], tapped: 4 }); const h = K.so()[0], S = K.S;
    await K.begin(); await K.use(SC, 1, ["自然"], "creature", h);
    S().change("点検：関係ない手札を山札の下に置いて1枚引く", (s) => { const i = s.z.hand.find((x) => s.cards[x].n === "予言者クルト"); s.z.hand = s.z.hand.filter((x) => x !== i); s.z.deck = [...s.z.deck, i]; s.z.hand.push(s.z.deck.shift()); });
    await K.use(AT, 1, ["水"], "creature", h, null); const L = await K.end();
    ok("関係ない札が山札と入れかわっても、ループと認める", L && !L.diff && L.drift && !L.ng, L && { d: L.diff, dr: L.drift, ng: L.ng });
    ok("結果だけをまとめず、1周ずつ本物で回すボタンになる", K.q("[data-macgo]").length === 1 && !K.q("[data-loopfin]").length);
    K.q("[data-macgo]")[0].click(); for (let i = 0; i < 25; i++) await K.T.run(1);
    ok("もう1周が最後まで進む", K.A.names("hand").includes(SC) && K.A.names("hand").includes(AT) && /1周/.test(S().hist.entries.map((e) => e.label).join() + K.A.bs()), K.A.bs().slice(0, 300));
    return K;
  },
  // 5：何も取らずに山札を3枚ずつ見て下に置く1周 → 山札を好きな順に
  async 5() {
    for (const n of [7, 6]) {
      const K = await kit(`sp5${n}`), W = ["予言者クルト", "ブラッディ・イヤリング", "ボルカニック・アロー", "デーモン・ハンド", "ホーリー・スパーク", "スパイラル・ゲート", "ナチュラル・トラップ"].slice(0, n); await K.board({ deck: W }); const h = K.so()[0], { A, S, q } = K;
      await K.begin(); await K.use(SC, 1, ["自然"], "creature", h); await K.use(AT, 1, ["水"], "creature", h, GB); const L = await K.end(), t = (q("[data-loophead]")[0] || {}).textContent || "";
      ok(`山札${n}枚：3枚ずつ見る1周を、並べかえのループと認める`, L && L.arr && L.arr.k === 3 && !L.ng, L && { d: L.diff, ng: L.ng, r: L.res, a: L.arr, u: L.untap });
      ok(n % 3 ? "見出し：山札を好きな順に並べられる" : "★3の倍数：組の中だけ", n % 3 ? /山札を好きな順に並べられる/.test(t) : /3枚ずつの組の中だけ/.test(t), t);
      q("[data-arr]")[0].click(); await K.T.run(0.3); const d0 = A.names("deck"), card = (m) => q(`[data-arrcard="${m}"]`)[0];
      card(d0[4]).click(); await K.T.run(0.2);
      if (n % 3) { card(d0[0]).click(); await K.T.run(0.2); q("[data-arrgo]")[0].click(); await K.T.run(1); ok("選んだ順に上へ。残りはそのまま", A.names("deck").join() === [d0[4], d0[0], d0[1], d0[2], d0[3], d0[5], d0[6]].join(), [d0, A.names("deck")]); }
      else ok("★ちがう組の札は選べない", card(d0[0]).disabled && !card(d0[3]).disabled && !card(d0[5]).disabled);
      if (n % 3) { await K.T.run(1); const l = K.B.S().hist.entries.map((e) => e.label).filter((x) => /並べかえ/.test(x)); ok("★相手には、並べかえたことと枚数だけ", l.some((x) => /山札（7枚）を並べかえました/.test(x)) && !W.some((m) => l.join().includes(m)), l); }
    }
    return { T: { P: { errs: [] } } };
  },
};
for (const k of Object.keys(CASE)) if (!want || want === k) { const K = await CASE[k](); ok(`${k}：エラーなし`, !K.T.P.errs.length, K.T.P.errs.map(String).slice(0, 3)); }
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
