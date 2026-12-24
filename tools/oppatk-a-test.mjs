// 手が空いた時の点検 A：相手の攻撃の時の能力（src/fx/s5.js の s5Watchers・s5Atk の "oatk"、src/fx/c4.js の oppAtkC4）
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const S5 = await import(new URL("../src/fx/s5.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, e: (texts[n] || [""])[0] }; };
const W = (n) => S5.s5Watchers(card(n));
const noMan = (st) => st.length && !st.some((y) => y.k === "manual");
// 盤面（相手のターン。自分のバトルゾーン・手札）
const S = (bat, hand = [], o = {}) => {
  const cs = {};
  let i = 1;
  const z = { battle: [], hand: [], shield: o.shield || [], mana: [], grave: [], deck: [] };
  for (const n of bat) (cs[i] = { n, c: card(n), up: true }), z.battle.push(i++);
  for (const n of hand) (cs[i] = { n, c: card(n), up: true }), z.hand.push(i++);
  return { turn: 5, z, cards: cs, ...o.s };
};
const hits = (s, info, mem = {}) => S5.s5Atk(s, "oatk", info, { mem, oppTurn: true });
// 読み取り
{ const w = W("シャダンQ"); ok(w.length === 1 && w[0].ev === "oatk" && w[0].target === "player" && w[0].steps.some((y) => y.k === "tapself" && y.may) && w[0].steps.some((y) => y.op === "oppAtkStop" && y.ifPrev), "シャダンQ：自分への攻撃・タップしてもよい→攻撃を中止"); }
{ const w = W("勝利の覇闘 ガイラオウ"); ok(w.length === 1 && w[0].once === "each" && w[0].target === "player" && w[0].steps[0].k === "oact" && w[0].steps[0].f.atkr, "ガイラオウ：各ターンはじめての自分への攻撃・攻撃しているクリーチャーとバトル"); }
{ const w = W("バイケンの海幻"); ok(w.length === 1 && w[0].steps[0].k === "self" && w[0].steps[0].may && w[0].steps.slice(1).every((y) => y.ifPrev) && w[0].steps.some((y) => y.k === "grant" && y.kws.includes("ブロッカー")) && w[0].steps.some((y) => y.k === "eot" && y.to === "hand"), "バイケンの海幻：破壊してもよい→出す・ブロッカー・ターンの終わりに手札へ"); }
{ const w = W("聖帝ファルマハート"); ok(w.length === 1 && w[0].ev === "oatk" && w[0].steps[0].from === "under" && w[0].steps.some((y) => y.k === "tapself" && !y.tap && y.ifPrev) && w[0].steps.some((y) => y.k === "grant" && y.ifPrev), "ファルマハート：メテオバーン→アンタップ・ブロッカー"); }
{ const w = W("魔皇バルパス"); ok(w.length === 1 && w[0].ev === "atk" && w[0].oppToo && noMan(w[0].steps) && w[0].steps[1].either, "バルパス：どちらの攻撃でも・メテオバーン→コスト3以下を手札に"); }
{ const w = W("光霊姫アレフティナ"); ok(w.length === 1 && w[0].once === "each" && w[0].target === "player" && w[0].steps[0].k === "if" && w[0].steps[1].to === "shield", "アレフティナ：はじめての自分への攻撃・シールドがなければシールド化"); }
{ const w = W("熱血逆転 バトライオウ DX"); ok(w.length === 1 && w[0].ev === "atked" && w[0].zone === "hand" && w[0].f.word === "ドラゴン" && noMan(w[0].steps), "バトライオウ DX：手札・火のドラゴンが攻撃される時"); }
{ const w = W("革命龍程式 プラズマ"); ok(w.length === 1 && w[0].ev === "oatk" && w[0].steps[0].k === "if" && w[0].steps[1].to === "cast", "プラズマ：シールド2つ以下なら S・トリガーを使う"); }
{ const w = W("特攻の菊"); ok(w.length === 1 && noMan(w[0].steps) && w[0].steps[1].op === "oppAtkStop", "特攻の菊：破壊してもよい→攻撃を中止"); }
{ const w = W("邪王来混沌三眼鬼"); ok(w.length === 1 && w[0].steps.filter((y) => y.k === "pick").length === 2, "三眼鬼：進化クリーチャーとタマシードを別々に"); }
{ const w = W("超機動罠 デンジャデオン／地獄極楽トラップ黙示録"); ok(w.length === 1 && w[0].nth === 1 && w[0].steps[0].to === "cast", "デンジャデオン：罠金乱舞（最初の攻撃）"); }
{ const o = E.oppAtkC4(card("瓜割の超人")); ok(o.length === 1 && o[0].newOnly && o[0].that && o[0].steps[0].to === "battle", "瓜割の超人：出たターンの攻撃・攻撃しているクリーチャーとバトル"); }
{ const o = E.oppAtkC4(card("落下男")); ok(o.length === 1 && o[0].newOnly && o[0].steps[0].op === "afterKill", "落下男：出たターンの攻撃・攻撃の後に破壊"); }
{ const w = W("Σ龍").filter((d) => d.ev === "oatk"); ok(w.length === 1 && w[0].once === "each" && w[0].steps[0].powerSet === 0 && w[0].steps[0].f.atkr, "Σ龍：各ターンはじめての相手の攻撃・攻撃しているクリーチャーのパワーを0"); }
{ const w = W("五邪王 ニガ＝ヴェルムート"); ok(w.length === 1 && w[0].oppToo && w[0].steps[0].who === "opp" && w[0].steps[0].to === "mana", "ニガ＝ヴェルムート：どちらの攻撃でも・相手がアンタップのクリーチャーをマナへ"); }
ok(["「K」-9＋9＋9", "ミリオンブレイブ・カイザー", "ワールプール・クロウラー", "雪精 ビッグビッグ"].every((n) => !W(n).some((d) => d.ev === "oatk" || d.ev === "atked")), "「可能なら〜を攻撃する」は誘発にしない（攻撃先の決まりで処理）");
{ const w = W("～西方より来る激流の竜騎公～"); ok(w.length === 1 && w[0].once === "each" && w[0].steps[0].k === "look" && w[0].steps[1].f.dynMax === "hand" && w[0].steps[2].to === "hand", "西方より来る激流の竜騎公：見てもよい→手札の枚数以下なら使う・使わなければ手札へ"); }
{ const S2 = await import(new URL("../src/fx/s2.js", import.meta.url).href); const r = S2.redirS2(card("鬼の轟き 参角")); ok(r && r.same && r.shMore && !W("鬼の轟き 参角").length, "参角：攻撃先を変えるボタン（シールドが相手より多い時・アンタップしたクリーチャーへ）。誘発の手で処理は出さない"); }
{ const P1 = await import(new URL("../src/fx/p1.js", import.meta.url).href); const fa = P1.firstAtkP1(card("秘密妖精ウツギ")); ok(fa && fa.player && fa.steps && fa.steps[1].options.length === 3, "ウツギ：はじめて相手プレイヤーを攻撃する時、山札の上を見て手札・マナ・そのまま"); }
{ const w = W("Dの博才 サイバーダイス・ベガス"); ok(w.length === 1 && w[0].target === "player" && w[0].steps[0].k === "dsw" && w[0].steps[1].ifPrev && w[0].steps[1].to === "cast", "サイバーダイス・ベガス：Dスイッチ（自分への攻撃）→水のコスト7以下の呪文"); }
{ const w = W("Dの機動 ヴァイス・ヴァーチュー"); ok(w.length === 1 && w[0].steps[0].k === "dsw" && w[0].steps[1].f.civMana, "ヴァイス・ヴァーチュー：マナにある文明だけのカードを使う"); }
// 誘発の条件
{ const s = S(["邪王来混沌三眼鬼"]); ok(hits(s, { target: "player", n: 1 }).length === 1 && !hits(s, { target: "player", n: 2 }).length, "三眼鬼：相手のターンの最初の攻撃だけ"); }
{ const s = S(["シャダンQ"]); ok(hits(s, { target: "player" }).length === 1 && !hits(s, { target: 1 }).length, "シャダンQ：自分（プレイヤー）への攻撃だけ"); }
{ const s = S(["勝利の覇闘 ガイラオウ"]); const mem = {}; const h = hits(s, { target: "player", by: "テスト竜" }, mem); ok(h.length === 1 && h[0].steps[0].f.name === "テスト竜" && !hits(s, { target: "player", by: "テスト竜" }, mem).length, "ガイラオウ：攻撃しているクリーチャーの名前で選ぶ・ターンに1度"); }
{ const s = S([], ["熱血逆転 バトライオウ DX"]); s.cards[9] = { n: "火竜", c: { n: "火竜", t: "クリーチャー", c: ["火"], r: ["アーマード・ドラゴン"] }, up: true }; s.z.battle.push(9); ok(hits(s, { target: 9 }).length === 1 && !hits(s, { target: "player" }).length, "バトライオウ DX：手札から・火のドラゴンへの攻撃だけ"); }
{ const s = S(["魔皇バルパス"]); ok(hits(s, { target: "player", n: 3 }).length === 1, "バルパス：相手の攻撃でも"); }
{ const s = S([], ["熱血逆転 バトライオウ DX", "熱血逆転 バトライオウ DX"]); s.cards[9] = { n: "火竜", c: { n: "火竜", t: "クリーチャー", c: ["火"], r: ["アーマード・ドラゴン"] }, up: true }; s.z.battle.push(9); ok(hits(s, { target: 9 }).length === 1, "手札の同じ名前のカードは1回だけ"); }
{ const s = S([], ["MMM-ジョーキング"], { shield: [50] }); s.cards[50] = { n: "x" }; const s2 = S([], ["MMM-ジョーキング"]); s2.z.mana = [60]; s2.cards[60] = { n: "m", c: { n: "m", t: "クリーチャー", c: ["光", "自然"] } }; ok(!hits(s, { target: "player" }).length && hits(s2, { target: "player" }).length === 1 && !hits(S([], ["MMM-ジョーキング"]), { target: "player" }).length, "MMM-ジョーキング：シールドとマナの文明を条件に見る"); }
{ const w = W("聖霊龍王 プロテジェレ"); ok(w.length === 1 && w[0].zone === "hand" && w[0].alsoAtked && w[0].steps[0].evoOnThat, "プロテジェレ：手札・ブロックした時または攻撃された時に、その上に進化"); const s = S(["光霊姫アレフティナ"], ["聖霊龍王 プロテジェレ"]); const h = hits(s, { target: 1 }); ok(h.length === 1 && h[0].steps[0].only[0] === 2 && h[0].steps[0].that === 1 && S5.s5Atk(s, "block", { id: 1 }, { mem: {}, oppTurn: true }).length === 1, "プロテジェレ：攻撃された・ブロックした光のクリーチャーの上に、手札のこのカードだけ"); }
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/const s5OppAtkInfo[\s\S]{0,500}n: \(oppAtkNRef\.current && oppAtkNRef\.current\.n\) \|\| 1/.test(src), "s5OppAtkInfo：このターンの相手の攻撃の回数を渡す");
ok(/革命\\d\\s\*\[−\\-―ー\]相手のクリーチャーが攻撃する時、自分のシールドが\(\\d\+\)つ以下なら/.test(src) && /\(rv && st\.z\.shield\.length <= \+rv\[1\]\) \|\| hv \? \{\} :/.test(src), "vsSnapOf の lu：ビッグビッグはシールドが2つ以下の間だけ攻撃先を引きつける");
ok(/s\.oppAtk\.blocked != null && ev\.includes\(s\.oppAtk\.blocked\)\) s\.oppAtk = \{ \.\.\.s\.oppAtk, blocked: id \}/.test(src), "stackEvo：ブロックした・攻撃されたクリーチャーが進化したら、進化したクリーチャーに付けかえる");
ok((src.match(/fa\.steps \? \{ steps: fa\.steps \} : effectsOf/g) || []).length === 2, "firstAtkP1 の steps をそのまま使う（自分の攻撃・相手の攻撃）");
ok(/このクリーチャーがリンクしている時、相手のクリーチャーはこのクリーチャーを可能であれば攻撃する\/\.test\([^\n]*isLinked\(st, id\)/.test(src), "vsSnapOf の lu：龍神ヘヴィはリンクしている間だけ攻撃先を引きつける");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
