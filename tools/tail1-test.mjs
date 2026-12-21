// 担当 tail1（2026-12-21）：読めなかった「〜時」・文を読めるようにした分のテスト：node tools/tail1-test.mjs
import fs from "node:fs";
const S1 = await import(new URL("../src/fx/s1.js", import.meta.url).href);
const S4 = await import(new URL("../src/fx/s4.js", import.meta.url).href);
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const { A15_LIST } = await import(new URL("../src/fx/a15list.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, t: x.t || "クリーチャー", e: (texts[n] || [""])[0] }; };
const w1 = (n, ev) => S1.s1Watchers(card(n)).find((d) => d.ev === ev);
// 盤面：{ ゾーン: [[id, カード名, {tap}]] }
const st = (zs, turn = 3) => {
  const s = { turn, z: { battle: [], hand: [], grave: [], mana: [], shield: [], deck: [], hyper: [] }, cards: {} };
  for (const [z, list] of Object.entries(zs)) for (const [id, n, o] of list) (s.z[z].push(id), (s.cards[id] = { id, n, c: card(n), up: true, ...(o || {}) }));
  return s;
};
const ctx = () => ({ mem: {}, oppTurn: false, vs: false });

// ① 選ぶ時（公式Q&A 35800：選んだ瞬間に誘発）
const kn = w1("感応 TT-20", "chosen");
ok(kn && kn.selfOnly && kn.steps[0].k === "draw", "感応 TT-20：相手がこのクリーチャーを選ぶ時、1枚引く");
ok(w1("光器クシナダ", "chosen") && w1("光器クシナダ", "chosen").steps[0].to === "shield", "光器クシナダ：選ぶ時、山札の上から1枚をシールドに");
ok(w1("ノロイ 丙-三式", "chosen") && w1("ノロイ 丙-三式", "chosen").steps[0].k === "oact", "ノロイ 丙-三式：選んだ時、相手は手札を捨てる（〜によって、の前置きつき）");
const sb = w1("スペース・セブ・ポセイドン", "chosen");
ok(sb && !sb.selfOnly && sb.other && sb.f && sb.f.word === "エイリアン", "スペース・セブ・ポセイドン：自分の他のエイリアンを選ぶ時");
const sS = st({ battle: [[1, "スペース・セブ・ポセイドン"], [2, "ボルシャック・ドラゴン"], [3, "宇宙 セブ・コアクマン"]] });
ok(!S1.s1Chosen(sS, [2], ctx()).length, "エイリアンでないクリーチャーが選ばれても誘発しない");
ok(S1.s1Chosen(sS, [1], ctx()).every((h) => h.w !== 1 || h.d.selfOnly), "このクリーチャー自身が選ばれても「他の」は誘発しない");

// ② 召喚した時・唱えた時（両方のプレイヤー）
const ru = card("要塞の覚醒者ルナ・アレグリア");
ok(S1.s1Watchers(ru).some((d) => d.ev === "enter" && d.how === "召喚して"), "ルナ・アレグリア：自分がクリーチャーを召喚した時");
ok(E.oppUseWatchers(ru).length === 2, "ルナ・アレグリア：相手が召喚した時・唱えた時");
ok((E.effectsOf(ru, "castme").steps || []).some((y) => y.k === "draw"), "ルナ・アレグリア：自分が呪文を唱えた時");
const os = w1("応援者 オシヤバミ", "enter");
ok(os && os.how === "召喚して" && os.f.civ.join() === "水,火", "応援者 オシヤバミ：水または火のクリーチャーを召喚した時");
ok(w1("TOYザマス", "oshput"), "TOYザマス：相手のシールドゾーンにカードが置かれた時");
ok(w1("巡霊者シリアス", "enter") && w1("巡霊者シリアス", "enter").f.word === "クロスギア", "巡霊者シリアス：クロスギアを出した時");
ok((E.effectsOf(card("神帝スヴァ"), "leave").steps || []).some((y) => y.k === "win" && y.win === false), "神帝スヴァ：離れた時、ゲームに負ける");

// ③ 手札に戻された時（このクリーチャーまたは自分の他のクリーチャー）
const a = st({ battle: [[1, "魚籠びっくん"], [2, "ボルシャック・ドラゴン"]] });
const b = st({ battle: [[1, "魚籠びっくん"]], hand: [[2, "ボルシャック・ドラゴン"]] });
ok(S1.s1Hits(a, b, ctx()).some((h) => h.w === 1 && h.d.ev === "bounce"), "魚籠びっくん：他のクリーチャーが手札に戻された時");
const b2 = st({ battle: [[2, "ボルシャック・ドラゴン"]], hand: [[1, "魚籠びっくん"]] });
ok(S1.s1Hits(a, b2, ctx()).some((h) => h.w === 1 && h.d.ev === "bounce"), "魚籠びっくん：自分自身が手札に戻された時も");
const b3 = st({ battle: [[1, "魚籠びっくん"]], grave: [[2, "ボルシャック・ドラゴン"]] });
ok(!S1.s1Hits(a, b3, ctx()).some((h) => h.d.ev === "bounce"), "墓地に置かれた時は誘発しない");

// ④ 墓地からXが離れた時（各ターン1回：かっこ書きから）
const ho = w1("黒神龍ヘル・オベル", "gleave");
ok(ho && ho.once === "each" && ho.f.word === "ドラゴン・ゾンビ", "ヘル・オベル：墓地からドラゴン・ゾンビが離れた時（各ターン1回）");
const g0 = st({ battle: [[1, "黒神龍ヘル・オベル"]], grave: [[2, "黒神龍バズラデューダ"], [3, "ボルシャック・ドラゴン"]] });
const g1 = st({ battle: [[1, "黒神龍ヘル・オベル"]], grave: [[2, "黒神龍バズラデューダ"]], hand: [[3, "ボルシャック・ドラゴン"]] });
const g2 = st({ battle: [[1, "黒神龍ヘル・オベル"]], grave: [[3, "ボルシャック・ドラゴン"]], hand: [[2, "黒神龍バズラデューダ"]] });
ok(!S1.s1Hits(g0, g1, ctx()).some((h) => h.d.ev === "gleave"), "ドラゴン・ゾンビでないカードが離れても誘発しない");
const cx = ctx();
ok(S1.s1Hits(g0, g2, cx).some((h) => h.d.ev === "gleave"), "ドラゴン・ゾンビが離れた時に誘発");
ok(!S1.s1Hits(g0, g2, cx).some((h) => h.d.ev === "gleave"), "同じターンの2回目は誘発しない");

// ⑤ 相手のクリーチャーがバトルゾーンか手札から墓地に置かれた時（対戦）
const bri = card("地獄魔槍 ブリティッシュ");
const sb0 = st({ battle: [[1, "地獄魔槍 ブリティッシュ"]] });
const fc = (n) => card(n);
const oh = (mv) => S1.s1OppHits(sb0, { shield: [], hand: 3, deck: 20 }, { shield: [], hand: 3, deck: 20 }, mv, { ...ctx(), findCard: fc }).filter((h) => h.d.ev === "ograve").length;
ok(oh([{ n: "ボルシャック・ドラゴン", from: "battle", to: "grave" }]) === 1, "ブリティッシュ：相手のクリーチャーが破壊された時");
ok(oh([{ n: "ボルシャック・ドラゴン", from: "deck", to: "grave" }]) === 0, "ブリティッシュ：山札から墓地は誘発しない");
void bri;
// ⑥ クロスギアがバトルゾーンから墓地に置かれた時（自分・相手）
const gw = w1("紅神龍ガルワインド", "xgrave");
ok(gw, "紅神龍ガルワインド：クロスギアがバトルゾーンから墓地に置かれた時");
const xg = arr.find((c) => /クロスギア/.test(c.t || "") && texts[c.n]);
if (xg) {
  const x0 = st({ battle: [[1, "紅神龍ガルワインド"], [2, xg.n]] });
  const x1 = st({ battle: [[1, "紅神龍ガルワインド"]], grave: [[2, xg.n]] });
  ok(S1.s1Hits(x0, x1, ctx()).some((h) => h.d.ev === "xgrave"), `自分のクロスギア（${xg.n}）が墓地に置かれた時`);
  ok(S1.s1OppHits(st({ battle: [[1, "紅神龍ガルワインド"]] }), { shield: [] }, { shield: [] }, [{ n: xg.n, from: "battle", to: "grave" }], { ...ctx(), findCard: fc }).some((h) => h.d.ev === "xgrave"), "相手のクロスギアが墓地に置かれた時");
}

// ⑦ 破壊される時、〜してもよい。そうした場合、墓地に置かれるかわりにとどまる（置換のコスト）
for (const [n, k] of [["黒神龍バズラデューダ", 1], ["緑神龍ソウルガルダス", 2], ["騒音機装DJアフロ・スピーカー", 1]]) {
  const r = S4.s4Repl(card(n));
  const cost = r[0] && E.parseBody(S4.s4CostText(r[0].cost));
  ok(r.length === 1 && r[0].ev === "destroy" && r[0].may && cost.length === k && cost.every((y) => y.k === "pick" && !y.f.loose), `${n}：破壊されるかわりにコストを払って残る`);
}

// ⑧ 2行に分ける・言い回しのゆれ
ok(S1.s1Watchers(card("ラスティ・ザ・レインボー")).some((d) => d.ev === "enter" && d.f.multi) && (E.effectsOf(card("ラスティ・ザ・レインボー"), "castme").steps || []).some((y) => y.k === "draw"), "ラスティ：多色の呪文を唱えた時・多色クリーチャーを召喚した時");
const ac = w1("神星の守護者アルト・コロニス", "under");
ok(ac && ac.evoHost && E.leaveWatchers(card("神星の守護者アルト・コロニス")).some((d) => d.other && d.destroy), "アルト・コロニス：他のクリーチャーが破壊された時・進化クリーチャーの下のカードが墓地に置かれた時");
const evo = arr.find((c) => /進化クリーチャー/.test(c.t || "") && texts[c.n]);
const u0 = st({ battle: [[1, "神星の守護者アルト・コロニス"], [2, evo.n], [3, "ボルシャック・ドラゴン"]] });
u0.cards[2].under = [9]; u0.cards[3].under = [8]; u0.cards[9] = { id: 9, n: "ボルシャック・ドラゴン", c: card("ボルシャック・ドラゴン"), up: true }; u0.cards[8] = { ...u0.cards[9], id: 8 };
const u1 = JSON.parse(JSON.stringify(u0)); u1.cards[2].under = []; u1.cards[3].under = []; u1.z.grave = [9, 8];
ok(S1.s1Hits(u0, u1, ctx()).filter((h) => h.d.ev === "under").length === 1, "進化でないクリーチャーの下から墓地へは誘発しない（進化の下の1枚だけ）");
ok((E.effectsOf(card("ガチャンコ ブラックミニ"), "destroy").steps || []).some((y) => y.k === "draw"), "ガチャンコ ブラックミニ：マナ武装3、破壊された時に引く");
ok(E.oppDiscardWatchers(card("奇術王エンドレス・パペット")).length === 1, "エンドレス・パペット：相手が手札を捨てた時（1枚ずつ）");
ok((E.effectsOf(card("不死身のブーストグレンオー"), "blose").steps || []).some((y) => y.k === "self" && y.to === "hyper"), "ブーストグレンオー：バトルに負けた時、超次元ゾーンに戻す");
ok(E.enterWatchers(card("スカウト・クラスター")).some((d) => d.steps[0].k === "self" && d.steps[0].to === "hand"), "スカウト・クラスター：手札に戻す");
ok((E.effectsOf(card("メタルコックのタイマー"), "tt").steps || []).some((y) => y.k === "pick" && y.to === "untap"), "メタルコックのタイマー：他のクリーチャーを1体アンタップ");
ok((E.effectsOf(card("エメラルド・ミスト"), "tt").steps || []).some((y) => y.k === "all" && y.to === "hand"), "エメラルド・ミスト：クリーチャーをすべて手札に戻す");
const tk = S1.s1Watchers(card("滝水仙人")).find((d) => d.ev === "bounce");
ok(tk && tk.f.word === "ジョーカーズ", "滝水仙人：自分のジョーカーズが手札に戻された時");
const jk = arr.find((c) => (c.r || []).some((r) => /ジョーカーズ/.test(r)) && /クリーチャー/.test(c.t || "") && texts[c.n]).n;
const tka = st({ battle: [[1, "滝水仙人"], [2, jk]] });
const tkb = st({ battle: [[1, "滝水仙人"]], hand: [[2, jk]] });
const tkh = S1.s1Hits(tka, tkb, ctx()).find((h) => h.d.ev === "bounce");
ok(tkh && tkh.steps.some((y) => y.k === "borrow" && y.ref === "list" && y.ids.join() === "2"), "滝水仙人：戻ったカードの「出た時」の能力を使う");

// ⑨ 2回目：言いかえ・ゴッドとリンク・ブレイクの数
const A16 = await import(new URL("../src/fx/a16.js", import.meta.url).href);
const S3 = await import(new URL("../src/fx/s3.js", import.meta.url).href);
const ana = A16.godLinkA16(card("神帝アナ"));
ok(ana.length === 1 && ana[0].steps[0].k === "oact" && ana[0].steps[0].who === "opp" && ana[0].steps[0].may, "神帝アナ：ゴッドとリンクした時、相手が選んで手札に戻す（してもよい）");
ok(A16.godLinkA16(card("天神シャイン・バルキリー")).length === 1, "天神シャイン・バルキリー：前から自動（一覧から消した）");
const bh = S3.s3AllBuffs(card("超竜バハム")).find((b) => b.bplus);
ok(bh && bh.target === "self" && bh.per && bh.per.s3 && bh.per.s3.f, "超竜バハム：自分のドラゴノイド1体につき、シールドをさらに1つブレイク");
const dt = w1("終断γ ドルテラ", "seal");
ok(dt && dt.once === "each" && dt.steps[0].who === "rand", "終断γ ドルテラ：封印を墓地に置いた時、相手の手札をランダムに捨てる（各ターン1回）");
const bg = w1("魔道凶獣バラムゲイナー", "enter");
ok(bg && bg.zone === "grave" && bg.f.multi, "魔道凶獣バラムゲイナー：多色クリーチャーを召喚した時、墓地から手札に");
ok(E.leaveWatchers(card("ゼロ・カイザー")).some((d) => d.steps.some((y) => y.k === "oact" && y.brk)), "ゼロ・カイザー：相手のシールドを1つブレイク");
ok(E.bwinWatchers(card("零戦ガイアール・ゲキドラゴン")).some((d) => d.steps.some((y) => y.k === "oact" && y.brk)), "零戦ガイアール・ゲキドラゴン：相手のシールドを1つブレイク");
ok((E.effectsOf(card("終末の覇王アザファウスト"), "attack").steps || []).some((y) => y.k === "oact" && y.keep && y.brk), "アザファウスト：相手のシールドを1つ残してブレイク");
ok(E.leaveWatchers(card("宇宙巨匠ゼノン・ダヴィンチ")).some((d) => d.steps[0].k === "pick" && d.steps[0].from === "mana"), "宇宙巨匠ゼノン・ダヴィンチ：マナゾーンから出す");
ok((E.effectsOf(card("ムラマサ・リザード"), "tt").steps || []).some((y) => y.k === "grant"), "ムラマサ・リザード：スピードアタッカーを与える");
ok(E.ssAbility(card("災厄秘宝ゲジラ")).some((y) => y.k === "oact" && y.brk && y.n === 2), "災厄秘宝ゲジラ：SS 相手のシールドを2つブレイク");
ok(E.evoInfo({ ...card("無敵巨兵グランダイバーX") }) && E.evoInfo(card("無敵巨兵グランダイバーX")).cond === "グレートメカオー", "グランダイバーX：グレートメカオーの上に進化");
ok(E.evoPowers(card("ストップンの心絵")).some((a) => a.steps.some((y) => y.k === "oact" && y.to === "shield")), "ストップンの心絵：シンカパワーで相手のクリーチャーをシールド化");
const sc = w1("減退の魔将スクリューマー", "omanadeck");
const scs = st({ battle: [[1, "減退の魔将スクリューマー"]] });
ok(sc && S1.s1OppHits(scs, { shield: [] }, { shield: [] }, [{ n: "ボルシャック・ドラゴン", from: "deck", to: "mana" }], ctx()).some((h) => h.d.ev === "omanadeck"), "スクリューマー：相手が山札からマナゾーンに置いた時");
ok(!S1.s1OppHits(scs, { shield: [] }, { shield: [] }, [{ n: "ボルシャック・ドラゴン", from: "hand", to: "mana" }], ctx()).some((h) => h.d.ev === "omanadeck"), "スクリューマー：手札からのマナは誘発しない");

// 読めるようになった文は a15list から消した
for (const n of ["感応 TT-20", "光器クシナダ", "ノロイ 丙-三式", "要塞の覚醒者ルナ・アレグリア", "応援者 オシヤバミ", "TOYザマス", "巡霊者シリアス", "神帝スヴァ", "魚籠びっくん", "ディープ・パープルドラゴン", "黒神龍ヘル・オベル", "地獄魔槍 ブリティッシュ", "紅神龍ガルワインド", "黒神龍バズラデューダ", "緑神龍ソウルガルダス", "騒音機装DJアフロ・スピーカー", "レッド・ABYTHEN・カイザー", "ガチャンコ ブラックミニ", "奇術王エンドレス・パペット", "滝水仙人", "天神シャイン・バルキリー", "神帝アナ", "超竜バハム", "終断γ ドルテラ", "魔道凶獣バラムゲイナー", "ゼロ・カイザー", "零戦ガイアール・ゲキドラゴン", "神滅恐皇グールギヌス", "ベノム・カプセル", "災厄秘宝ゲジラ", "堕チシ八叉ノ蛇神", "減退の魔将スクリューマー", "ストップンの心絵", "ルベル・ゴルギーニ", "無敵巨兵グランダイバーX"])
  ok(!A15_LIST[n], `${n}：「手で処理」の一覧に残っていない`);
console.log(fail ? `NG ${fail}` : "すべて OK");
process.exit(fail ? 1 : 0);
