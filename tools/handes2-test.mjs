// 担当 handes2：《ハンプティ・ルピア》ほか「相手の手札を捨てさせる」と「その捨てたカード」を使う続きの手順のテスト（node tools/handes2-test.mjs）
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { pre_handes2, h2Remember, h2RememberOwn, h2Refresh, h2FromGrave, h2BattleRepl, h2IsLastoru, h2IsMad, normH2Mad, h2Costs, h2CostOk, h2SendFilter, h2NeedLast, h2Resolve, h2CostsOf, h2CivsOf, h2MadStepsOf, h2HoldKindOf } from "../src/fx/handes2.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o && o[k]]));
const kinds = (st) => st.map((y) => `${y.k}${y.who ? "/" + y.who : ""}${y.zone ? "/" + y.zone : y.from ? "/" + y.from : ""}`);

// 1. ハンプティ・ルピア：相手の手札を見て選ぶ → 同じコストの相手のクリーチャー
const hp = effectsOf(card("ハンプティ・ルピア"), "creature").steps;
eq("ハンプティ：手順", kinds(hp), ["oact/me/hand", "oact/me/battle"]);
eq("ハンプティ：1つ目は相手の手札を見て選ぶ（バトルゾーンではない）", pick(hp[0], ["zone", "look", "n", "to"]), { zone: "hand", look: true, n: 1, to: "grave" });
eq("ハンプティ：2つ目は同じコストの相手のクリーチャーを破壊", pick(hp[1], ["zone", "sameCost", "to", "n"]), { zone: "battle", sameCost: true, to: "grave", n: 1 });

// 2. 捨てたカードのコスト（ツインパクトは両方の面：公式Q&A 2024.10.18）
const bon = card("ボン・キゴマイム／♪やせ蛙 ラッキーナンバー ここにあり");
eq("ツインパクトのコスト", h2CostsOf(bon), [3, 2]);
const cur = h2Remember({ key: 1 }, bon.n, bon);
eq("覚えたコスト", h2Costs(cur), [3, 2]);
eq("デドダム（コスト3）を選べる", h2CostOk(hp[1], cur, 3), true);
eq("同期の妖精（コスト2）も選べる", h2CostOk(hp[1], cur, 2), true);
eq("コスト4は選べない", h2CostOk(hp[1], cur, 4), false);
eq("捨てていない（手札0枚）：何も選べない", h2CostOk(hp[1], { key: 1 }, 3), false);
eq("ほかの効果には関係しない", h2CostOk({ k: "oact" }, { key: 1 }, 3), true);
const jn = card("解体人形ジェニー");
eq("ふつうのカード（ジェニー）", h2Costs(h2Remember({}, jn.n, jn)), [4]);
eq("相手に選んでもらう時（G城）の条件：クリーチャー側", pick(h2SendFilter(hp[1], cur), ["min", "max"]), { min: 3, max: 3 });
eq("前からある lastCost（覚悟の決闘）も使える", h2Costs({ lastCost: 5 }), [5]);
eq("文明（両方の面）", h2CivsOf(card("同期の妖精／ド浮きの動悸")).length > 0, true);

// 3. 似たカード：続きの手順が「捨てたカード」を使う（前は相手への効果として相手に頼んでいた）
const steps = (n, m = "creature") => effectsOf(card(n), m).steps;
const bar = steps("バロム魔神の封");
eq("バロム魔神の封：手順", kinds(bar), ["oact/rand/hand", "oact/me/battle"]);
eq("バロム魔神の封：捨てたカードのコスト以下", pick(bar[1], ["maxLast", "to"]), { maxLast: true, to: "grave" });
eq("バロム：コスト6を捨てたらコスト6以下", [h2CostOk(bar[1], { lastCost: 6 }, 6), h2CostOk(bar[1], { lastCost: 6 }, 7)], [true, false]);
const bt = steps("ブラック・タッチ", "spell");
eq("ブラック・タッチ：手順", kinds(bt), ["oact/me/hand", "pick/grave"]);
eq("ブラック・タッチ：自分の墓地から手札", pick(bt[1], ["to", "h2"]), { to: "hand", h2: "le" });
const vg = steps("雷獣ヴォルグ・ティーガー", "attack");
eq("ヴォルグ・ティーガー：手順", kinds(vg), ["oact/rand/hand", "pick/grave"]);
const tw = steps("雷鳴の悪魔龍 トラトウルフ", "attack");
eq("トラトウルフ：闇のクリーチャーを墓地から出す", pick(tw[1], ["to", "h2", "may"]), { to: "battle", h2: "lt", may: true });
eq("トラトウルフ：闇", tw[1].f.civ, ["闇"]);
const md = steps("～墓碑に刻まれし魔弾の名～");
eq("魔弾の名：山札の上から墓地", pick(md[1], ["k", "to", "may", "h2"]), { k: "top", to: "grave", may: true, h2: "n" });
const bk = steps("漢気の2号 ボスカツ");
eq("ボスカツ：手札から多色クリーチャー", pick(bk[1], ["k", "from", "to", "h2"]), { k: "pick", from: "hand", to: "battle", h2: "civ" });

// 4. 捨てたカードで続きを決める（h2Resolve）
const boja = h2Remember({}, "ボルシャック・ドラゴン", card("ボルシャック・ドラゴン")); // コスト6・火
eq("ブラック・タッチ：コスト6以下", h2Resolve(bt[1], boja, { vs: true }).f.max, 6);
eq("ヴォルグ：コスト5以下（より小さい）", h2Resolve(vg[1], boja, { vs: true }).f.max, 5);
eq("魔弾の名：6枚", h2Resolve(md[1], boja, { vs: true }).n, 6);
eq("ボスカツ：火の多色", pick(h2Resolve(bk[1], boja, { vs: true }).f, ["civ", "multi", "max"]), { civ: ["火"], multi: true, max: 8 });
eq("対戦で捨てていない：飛ばす", h2Resolve(vg[1], {}, { vs: true }), null);
eq("一人回し：条件を外して手で確認（任意）", pick(h2Resolve(vg[1], {}, { vs: false }), ["upTo", "may"]), { upTo: true, may: true });
eq("h2 の印は消える", "h2" in h2Resolve(bt[1], boja, { vs: true }), false);
eq("続きで捨てたカードを使う（見ないで選ぶを自分の画面で）", [h2NeedLast(vg, 0), h2NeedLast(bar, 0), h2NeedLast(steps("堕魔 グリペイジ"), 0)], [true, true, false]);

// 4b. 自分の手札を捨てたあとの続き（前は相手に頼んでいた）
const oa = (n, m = "spell") => steps(n, m).filter((y) => y.k === "oact");
eq("最期の竜炎：捨てたカード以下のエレメント", pick(oa("最期の竜炎")[0], ["maxLast", "to", "f"]), { maxLast: true, to: "grave", f: {} });
eq("孤高の決闘：捨てたカード以下のクリーチャー", pick(oa("孤高の決闘")[0], ["maxLast", "to"]), { maxLast: true, to: "grave" });
eq("ゲット・ザ・フューチャー：手順", kinds(steps("ゲット・ザ・フューチャー", "spell")), ["pick/hand", "draw", "oact/me/battle"]);
const ja = oa("邪悪発動");
eq("邪悪発動：破壊してもよい・以上は攻撃もブロックもできない", [pick(ja[0], ["maxLast", "may"]), pick(ja[1], ["who", "to", "h2", "until", "note"])], [{ maxLast: true, may: true }, { who: "all", to: "tmp", h2: "geAll", until: "turn", note: "攻撃もブロックもできない" }]);
eq("テンサイ・ハート：同じコストすべて（次の自分のターンのはじめまで）", pick(oa("裏斬隠 テンサイ・ハート", "creature")[0], ["who", "h2", "until"]), { who: "all", h2: "eqAll", until: "mystart" });
eq("ロビンフッド：いずれかと同じコストを手札に", pick(oa("絶超哲駆 ロビンフッド", "attack")[0], ["sameCost", "to"]), { sameCost: true, to: "hand" });
eq("ドドンガ：コストの合計", pick(oa("ドドンガ轟キャイエス")[0], ["h2", "n", "upTo"]), { h2: "sum", n: 2, upTo: true });
eq("ジェリフィ：捨てた枚数だけ選ぶ", pick(oa("拘束の毒 ジェリフィ", "creature")[0], ["to", "note", "until"]).note + "/" + JSON.stringify(oa("拘束の毒 ジェリフィ", "creature")[0].dynN), "攻撃もブロックもできない/{\"moved\":true,\"w\":\"カード\"}");
const kd = JSON.stringify(steps("皇天闘と炎天華の決断", "spell"));
eq("皇天闘と炎天華の決断：選ぶ効果の中も読む", /"maxLast":true/.test(kd) && !/"k":"opp","text":"こうして捨てた/.test(kd), true);
const own = h2RememberOwn({}, [card("ボルシャック・ドラゴン"), card("解体人形ジェニー")]);
eq("自分が捨てた2枚：いずれかと同じコスト", [h2CostOk({ sameCost: true }, own, 6), h2CostOk({ sameCost: true }, own, 4), h2CostOk({ sameCost: true }, own, 5)], [true, true, false]);
const own1 = h2RememberOwn({}, [card("ボルシャック・ドラゴン")]);
eq("ドドンガ：合計6以下", h2Resolve(oa("ドドンガ轟キャイエス")[0], own1, { vs: true }).sumMax, 6);
eq("邪悪発動：コスト6以上すべて", h2Resolve(ja[1], own1, { vs: true }).f.min, 6);
eq("テンサイ・ハート：コスト6だけ", pick(h2Resolve(oa("裏斬隠 テンサイ・ハート", "creature")[0], own1, { vs: true }).f, ["min", "max"]), { min: 6, max: 6 });
eq("捨てていない：飛ばす", h2Resolve(ja[1], {}, { vs: true }), null);

// 4c. 捨てる時の置き換え（マッドネスなど）：実際に墓地に置かれたカードだけを使う（公式Q&A 2024.7.19 アナザー・ワールド）
const tit = card("剛撃霊樹 タイタニス");
const own2 = h2RememberOwn({}, [tit, card("ボルシャック・ドラゴン")], [10, 11]);
eq("墓地に残ったボルシャックだけ", h2Costs(h2Refresh(own2, (id) => id === 11, (id) => (id === 11 ? card("ボルシャック・ドラゴン") : tit))), [6]);
eq("1枚も墓地にない：何もしない", h2Refresh(own2, () => false, () => tit).h2, null);
eq("全部墓地：そのまま", h2Refresh(own2, () => true, () => tit) === own2, true);
const aw = h2Remember({}, "蒼神龍アナザー・ワールド", card("蒼神龍アナザー・ワールド"));
eq("相手の画面：墓地に置かれなかった（かわりに出した）", h2FromGrave(aw, [], (n) => card(n)).h2, null);
eq("相手の画面：墓地に置かれた", h2FromGrave(aw, ["蒼神龍アナザー・ワールド"], (n) => card(n)) === aw, true);
eq("アモデゴラス：マナゾーンへ", h2BattleRepl(card("魔素縫合 アモデゴラス")), { kind: "mana" });
eq("グラディアン：コスト3以下を出す", h2BattleRepl(card("グラディアン・バレット・ドラゴン")), { kind: "out", max: 3, sa: true });
eq("ラストル", [h2IsLastoru(card("円舞の使徒ラストル")), h2IsLastoru(tit)], [true, false]);
eq("マッドネスのカード", [h2IsMad(tit), h2IsMad(card("蒼神龍アナザー・ワールド")), h2IsMad(card("ボルシャック・ドラゴン"))], [true, true, false]);
const sd = (n, m = "selfdisco") => kinds(effectsOf(card(n), m).steps).concat(effectsOf(card(n), m).steps.map((y) => (y.to ? "→" + y.to : "")).filter(Boolean));
eq("アクア提督 ザ・ミスター（自分のバトルゾーンに）", sd("アクア提督 ザ・ミスター"), ["self", "→battle"]);
eq("エイリアン・ファーザー（マナゾーンに）", sd("エイリアン・ファーザー"), ["self", "→mana"]);
eq("アクア闘士 サンダーボルト（出して2枚引く）", kinds(effectsOf(card("アクア闘士 サンダーボルト"), "selfdisco").steps), ["self", "draw"]);
eq("サンダーボルト：出したら引く", effectsOf(card("アクア闘士 サンダーボルト"), "selfdisco").steps[1].ifPrev, true);
eq("宣凶師ビンゴレ（相手のターン中、）", kinds(effectsOf(card("宣凶師ビンゴレ"), "selfdisc").steps), ["if", "self"]);
eq("翔竜提督ザークピッチ（出しても良い）", effectsOf(card("翔竜提督ザークピッチ"), "selfdisc").steps.slice(-1)[0].may, true);
eq("永遠のエメラルド・リュウセイ", sd("永遠のエメラルド・リュウセイ"), ["self", "→battle"]);
eq("貝獣 ヒヨク：NEOクリーチャーの下", kinds(effectsOf(card("貝獣 ヒヨク"), "selfdisc").steps), ["tuck"]);
eq("蒼神龍バイケン：そうした場合、相手のクリーチャーを手札に戻す", pick(effectsOf(card("蒼神龍バイケン"), "selfdisc").steps.slice(-1)[0], ["k", "to", "ifPrev", "may"]), { k: "oact", to: "hand", ifPrev: true, may: true });
eq("ほかの文は変えない", normH2Mad("このクリーチャーが出た時、カードを1枚引く。"), "このクリーチャーが出た時、カードを1枚引く。");

// 5. ほかの文は読まない
eq("ほかの文", pre_handes2("その後、相手のクリーチャーを1体選び、破壊する。"), null);

// 6. 「相手の手札を見て〜選び、捨てさせる」「見ないで選び、捨てさせる」は、すべて手札から（バトルゾーンを選ぶ手順にしない）
let bad = [];
const reLook = /^(?:このクリーチャーが出た時、|このクリーチャーをバトルゾーンに出した時、|このクリーチャーがバトルゾーンに出た時、|このクリーチャーが攻撃する時、)?相手の手札を見(?:て|ないで)[^。]*?選び、捨てさせる。/;
let cnt = 0;
for (const c0 of db) {
  const t = [].concat(tx[c0.n] || []);
  if (!t.length) continue;
  const c = { ...c0, e: t[0], b: (c0.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) };
  const lines = t.join("\n").split("\n").filter((l) => reLook.test(l.trim()) && !/のクリーチャー(?:を|すべて)/.test(l.split("捨てさせる")[0]));
  if (!lines.length) continue;
  for (const m of ["creature", "spell", "attack", "destroy"]) {
    let st;
    try { st = effectsOf(c, m).steps; } catch { continue; }
    if (!st || !st.length || !st.some((y) => y.k === "oact")) continue;
    if (!effectsOf(c, m).text || !reLook.test(effectsOf(c, m).text.replace(/^[^相]*?(?=相手の手札を見)/, ""))) continue;
    cnt++;
    // 最初に出てくる「相手の〜を選ぶ」手順が手札（バトルゾーンを選ぶ手順になっていない）
    const first = st.find((y) => y.k === "oact" && (y.zone === "hand" || y.zone === "battle"));
    if (!first || first.zone !== "hand") bad.push(`${c0.n}:${m}`);
  }
}
eq(`相手の手札を捨てさせる手順はすべて手札から（${cnt}件）`, bad, []);

// 7. 手札を捨てる時、墓地に置くかわり（3回目）：墓地に置かずに手札に止めるか（h2HoldKindOf）
{
  const cs = { aw: card("蒼神龍アナザー・ワールド"), hy: card("貝獣 ヒヨク"), amo: card("魔素縫合 アモデゴラス"), gr: card("グラディアン・バレット・ドラゴン"), la: card("円舞の使徒ラストル"), ti: card("剛撃霊樹 タイタニス"), bon: card("ボン・キゴマイム／♪やせ蛙 ラッキーナンバー ここにあり") };
  const isCr = (c) => /クリーチャー/.test(c.t || "");
  const costOf = (c) => parseInt(c.k, 10) || 0;
  const S = (hand, battle) => ({ cards: Object.fromEntries([...hand, ...battle].map((k) => [k, { n: cs[k].n, c: cs[k], up: true }])), z: { hand, battle, grave: [] } });
  const ctx = (o = {}) => ({ oppTurn: false, effectsOf, isCreature: isCr, costOf, gradUsed: () => false, ...o });
  eq("アナザー・ワールド：相手の効果で捨てる時は止める", h2HoldKindOf(S(["aw"], []), "aw", { h2opp: true }, ctx()), "repl");
  eq("アナザー・ワールド：自分の効果で捨てる時は止めない（そのまま墓地へ）", h2HoldKindOf(S(["aw"], []), "aw", {}, ctx()), null);
  eq("アナザー・ワールド：一人回しで手で捨てた時は選ぶ", h2HoldKindOf(S(["aw"], []), "aw", { h2opp: "ask" }, ctx()), "repl");
  eq("タイタニス：相手の効果で捨てる時は止める", h2HoldKindOf(S(["ti"], []), "ti", { h2opp: true }, ctx()), "repl");
  eq("ヒヨク：自分の効果で捨てる時も止める", h2HoldKindOf(S(["hy"], []), "hy", {}, ctx()), "repl");
  eq("ふつうのカードは止めない", h2HoldKindOf(S(["bon"], []), "bon", { h2opp: true }, ctx()), null);
  eq("能力が無視されていたら止めない", h2HoldKindOf(S(["aw"], []), "aw", { h2opp: true }, ctx({ ignored: () => true })), null);
  eq("アモデゴラスがいれば、ふつうのカードも止める", h2HoldKindOf(S(["bon"], ["amo"]), "bon", {}, ctx()), "repl");
  eq("グラディアン：コスト3以下のクリーチャー", h2HoldKindOf(S(["bon"], ["gr"]), "bon", {}, ctx()), "repl");
  eq("グラディアン：このターンに使ったら止めない", h2HoldKindOf(S(["bon"], ["gr"]), "bon", {}, ctx({ gradUsed: () => true })), null);
  eq("グラディアン：コスト4以上は止めない", h2HoldKindOf(S(["aw"], ["gr"]), "aw", {}, ctx()), null);
  eq("ラストル：相手のターン中は、自分の効果で捨てる時も止める", h2HoldKindOf(S(["bon"], ["la"]), "bon", {}, ctx({ oppTurn: true })), "last");
  eq("ラストル：自分のターン中は止めない", h2HoldKindOf(S(["bon"], ["la"]), "bon", {}, ctx()), null);
  eq("ラストル：もう聞いた時は、カード自身の置き換えだけ", h2HoldKindOf(S(["aw"], ["la"]), "aw", { h2ok: "last", h2opp: true }, ctx({ oppTurn: true })), "repl");
  const sl = S(["bon"], ["la"]);
  sl.cards.la.seal = [1];
  eq("封印のついたラストルは使えない", h2HoldKindOf(sl, "bon", {}, ctx({ oppTurn: true })), null);
  eq("マッドネスの手順（アナザー・ワールド・相手の効果）", h2MadStepsOf(cs.aw, true, effectsOf).map((m) => [m.opp, m.steps[0].k, m.steps[0].to]), [[true, "self", "battle"]]);
  eq("マッドネスの手順（自分の効果では使えない）", h2MadStepsOf(cs.aw, false, effectsOf), []);
  // 「相手のターン中に、捨てられる時、かわりに」（メテオキャノン・ドラゴン・斬隠蒼頭龍バイケン）：自分のターンに自分の呪文（炎氷渦と鎮魂禍の決断）で捨てる時は止めない
  for (const n of ["メテオキャノン・ドラゴン", "斬隠蒼頭龍バイケン"]) {
    const mc = card(n);
    const S2 = { cards: { m: { n, c: mc, up: true } }, z: { hand: ["m"], battle: [], grave: [] } };
    eq(`${n}：自分のターンに自分の効果で捨てる時は止めない`, h2HoldKindOf(S2, "m", {}, ctx()), null);
    eq(`${n}：相手のターンに捨てる時は止める`, h2HoldKindOf(S2, "m", { h2opp: true }, ctx({ oppTurn: true })), "repl");
    eq(`${n}：一人回しで手で捨てた時は選ぶ`, h2HoldKindOf(S2, "m", { h2opp: "ask" }, ctx()), "repl");
    eq(`${n}：自分のターンの置き換えの手順は出さない`, h2MadStepsOf(mc, false, effectsOf, false), []);
    eq(`${n}：ターンがわからない時は今までどおり`, h2MadStepsOf(mc, false, effectsOf).length, 1);
  }
}

console.log(ng ? `NG ${ng}` : "ALL OK");
