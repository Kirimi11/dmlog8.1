// 中途半端の点検 3〜 のテスト（node tools/p2-test.mjs）
import { civAddRulesP1, civAddOfP1, raceAddOfP1, p1Handled, strigGiveP1, strigGraveNameP1, ttGrantP1, crossStaticP1, allCrossedPowP1, xgAtkBanP1, nobleCapP1, meteorCanP1, teamStaticP1, atkIgnP1, firstAtkP1, handGrantRulesP1, xgAtkBanP1 as xgb, evoAnyGrantP1 } from "../src/fx/p1.js";
import { parseCond, matchCond, parseFilter, matchFilter, evoInfo, evoMatch } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
import { oppEnterC4, oppAtkC4 } from "../src/fx/c4.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const e = (n) => findCard(n).e;
// 文明の追加
{
  const r = civAddRulesP1(e("ペイント・フラッペ"));
  ok(r.length === 1 && r[0].add[0] === "水" && r[0].from.join() === "光,闇", "ペイント・フラッペ：光と闇→水");
  ok(civAddOfP1({ t: "クリーチャー" }, "battle", r, ["光"]).join() === "水", "光のクリーチャーは水も");
  ok(civAddOfP1({ t: "クリーチャー" }, "battle", r, ["火"]).length === 0, "火は変わらない");
  ok(civAddOfP1({ t: "クリーチャー" }, "battle", r, ["水"]).length === 0, "もう水なら足さない");
  for (const [n, a] of [["幻染妖精リリアン", "自然"], ["黒染妃ゼノビア", "闇"], ["染空の守護者エルス・エリクシオン", "光"], ["染風の宮司カーズ", "火"]]) ok(civAddRulesP1(e(n)).some((x) => x.add[0] === a), n);
  const g = civAddRulesP1(e("邪眼死龍ゴルドノフV世"));
  ok(civAddOfP1({ t: "呪文" }, "grave", g, ["火"]).join() === "闇" && civAddOfP1({ t: "クリーチャー" }, "grave", g, ["火"]).length === 0 && civAddOfP1({ t: "呪文" }, "battle", g, ["火"]).length === 0, "ゴルドノフ：墓地の呪文だけ闇");
  const im = civAddRulesP1(e("覇王類虹色目 イメン＝ボアロ"));
  ok(civAddOfP1({ t: "呪文" }, "deck", im, ["火"]).length === 4 && civAddOfP1({ t: "呪文" }, "mana", im, ["火"]).length === 0, "イメン＝ボアロ：山札とバトルゾーンはすべての文明");
  ok(p1Handled("自分の光のクリーチャーと闇のクリーチャーはすべて、水のクリーチャーでもある。"), "一覧から消える");
}
// S・トリガーを与える
{
  const L = (n, re) => e(n).split("\n").find((l) => re.test(l));
  const fit = (c) => (w) => { try { return matchCond(parseCond(w), c) || matchFilter(parseFilter(w), c, "shield"); } catch { return false; } };
  const zen = findCard("「祝誓」の頂 ウェディング・グレイス"), drg = findCard("ボルシャック・ドラゴン");
  ok(strigGiveP1(L("「俺獅」の頂天 ライオネル", /S・トリガー/), { fits: fit(zen) }) && !strigGiveP1(L("「俺獅」の頂天 ライオネル", /S・トリガー/), { fits: fit(drg) }), "ライオネル：ゼニスだけ");
  const big = findCard("ボルシャック・ドギラゴン");
  ok(strigGiveP1(L("仰天無双 鬼セブン「勝」", /S・トリガー」を得る/), { fits: fit(big) }) && !strigGiveP1(L("仰天無双 鬼セブン「勝」", /S・トリガー」を得る/), { fits: fit(drg) }), "鬼セブン「勝」：コスト7以上のクリーチャー");
  ok(strigGiveP1(L("龍爪者“SVN”ムソウ／二爪流トレーニング", /すべてに/), { fits: fit(big) }), "ムソウ");
  const gr = L("聖英雄 ゴール・ド・レイユ", /マナ武装/);
  ok(!strigGiveP1(gr, { fits: () => true, manaN: () => 6 }) && strigGiveP1(gr, { fits: () => true, manaN: () => 7 }), "ゴール・ド・レイユ：マナ武装7");
  const dog = L("「超感覚の聖狗」", /レインボーナス/);
  ok(!strigGiveP1(dog, { up: true, multiCre: true }) && strigGiveP1(dog, { up: true, multiCre: true, oppTurn: true }) && !strigGiveP1(dog, { up: false, multiCre: true, oppTurn: true }), "超感覚の聖狗：相手のターン・表向き");
  ok(strigGiveP1(L("ガイアール・ディエス", /S・トリガー/), { fits: (w) => w === "コスト5以下の火のハンター" }), "ディエス");
  ok(strigGiveP1(L("海魔城 ティーツー", /S・トリガー/), { fortHere: true }) && !strigGiveP1(L("海魔城 ティーツー", /S・トリガー/), {}), "ティーツー：要塞化したシールドだけ");
  ok(strigGraveNameP1(findCard("邪眼獣ヤミノオーダー")) === "ロマノフ", "ヤミノオーダー");
  ok(p1Handled(L("精霊聖邪ライジング・サン", /S・トリガー/)), "ライジング・サン：一覧から消える");
}
// ほかのカードが与えるTT能力
{
  ok(ttGrantP1(findCard("フォート・メガクラスター")).civ === "水" && ttGrantP1(findCard("フォート・メガクラスター")).text === "カードを1枚引く。", "フォート・メガクラスター：水のクリーチャーにTT");
  for (const n of ["甲冑神龍エグゼキューター", "守護聖天アーク・バイン", "超空要塞バビロン", "超幻獣グラザルド"]) ok(ttGrantP1(findCard(n)) && ttGrantP1(findCard(n)).civ, n);
  for (const n of ["クリムゾン・ライフル", "ドラム・スピリット", "ハングリー・ガントレット", "次元のハングリー・ガントレット"]) ok(ttGrantP1(findCard(n)) && ttGrantP1(findCard(n)).cross, n);
  ok(ttGrantP1(findCard("ボルシャック・ドラゴン")) === null, "関係ないカード");
}
// クロスギア
{
  ok(crossStaticP1(findCard("クイーン・オブ・プロテクション"), { others: ["ロード・オブ・レジェンドソード"] }).power === 8000 && crossStaticP1(findCard("クイーン・オブ・プロテクション"), { others: [] }).power === 0, "クイーン：ロードもクロスなら+12000（+8000足す）");
  ok(crossStaticP1(findCard("次元のロード・オブ・レジェンドソード"), { others: ["クイーン・オブ・プロテクション"] }).bplus === 2, "次元のロード：さらに2つ");
  ok(crossStaticP1(findCard("パワード・マスク"), { tappedN: 3 }).power === 3000, "パワード・マスク：タップ3体で+3000");
  ok(crossStaticP1(findCard("聖竜鎧 シデンズ・ソウル")).kws.includes("スピードアタッカー"), "シデンズ・ソウル：スピードアタッカー");
  ok(allCrossedPowP1(findCard("銀河の守護者グラン・シリス")) === 1000, "グラン・シリス");
  const ash = findCard("邪将グレイト・アシカガ");
  ok(xgAtkBanP1(ash, { crossed: false }).creature && !xgAtkBanP1(ash, { crossed: true }), "アシカガ：クロスなしはクリーチャーを攻撃できない");
  const nb = nobleCapP1([{ c: findCard("次元のノーブル・エンフォーサー"), crossed: false }]);
  ok(nb === 2000 && nobleCapP1([{ c: findCard("次元のノーブル・エンフォーサー"), crossed: true }]) === null, "ノーブル・エンフォーサー：クロスされていない時だけ");
  ok(xgAtkBanP1(findCard("ボルシャック・ドラゴン"), { noble: 2000, pw: 2000 }).player && !xgAtkBanP1(findCard("ボルシャック・ドラゴン"), { noble: 2000, pw: 6000 }), "パワー2000以下は攻撃できない");
}
// 相手がコストを支払わずに（召喚以外の方法で）出した時
{
  for (const [n, how] of [["ウソと盗みのエンターテイナー", "free"], ["闇鎧亜キング・アルカディアス", "free"], ["爆炎覇龍ガイフレア", "free"], ["火之鳥ベンヌ", "free"], ["異端流し オニカマス", "notSum"], ["策士のカルマ シフォン", "notSum"], ["制御の翼 オリオティス", ""], ["天翼 クリティブ-1", ""]]) {
    const r = oppEnterC4(findCard(n));
    ok(r.length === 1 && r[0].how === how, `${n}：出た時に読む`);
  }
  ok(oppEnterC4(findCard("火之鳥ベンヌ"))[0].turn === "opp", "ベンヌ：相手ターン中だけ");
}
// メテオバーン（攻撃できる時）
{
  ok(meteorCanP1(findCard("炎竜凰シャイニング・ノヴァ")).self && !meteorCanP1(findCard("獄竜凰ドラザルク")).self, "シャイニング・ノヴァはこのクリーチャー・ドラザルクは自分のクリーチャー");
  ok(/攻撃する時/.test(meteorCanP1(findCard("聖帝ソルダリオス")).text) && /進化ではない/.test(meteorCanP1(findCard("聖帝ソルダリオス")).text), "ソルダリオス：読める言い方に");
}
// 自分の場が与える常在の強化
{
  const fit = (c) => (w) => { try { return matchFilter(parseFilter(w), c, "battle"); } catch { return false; } };
  const bd = findCard("ボルシャック・ドラゴン");
  ok(teamStaticP1(findCard("メガ・カラクリ・ドラゴン"), bd, { fits: fit(bd) }).power === 3000, "メガ・カラクリ：火のドラゴン+3000");
  ok(teamStaticP1(findCard("護法の精霊アムシオン"), bd, { tapped: true }).power === 7000 && teamStaticP1(findCard("護法の精霊アムシオン"), bd, { tapped: true, attacking: true }).power === 0, "アムシオン：タップして攻撃していない時");
  ok(teamStaticP1(findCard("激相撲！ツッパリキシ"), bd, { civN: 2 }).power === 2000 && teamStaticP1(findCard("激相撲！ツッパリキシ"), bd, { civN: 2, self: true }).power === 0, "ツッパリキシ：他のクリーチャーの文明の数");
  ok(teamStaticP1(findCard("「正義星帝」 ＜鬼羅.Star＞"), { k: "3" }).kws.includes("ブロッカー") && !teamStaticP1(findCard("「正義星帝」 ＜鬼羅.Star＞"), { k: "5" }).kws.length, "正義星帝：コスト4以下にブロッカー");
}
// 出たターンに攻撃する時
{
  const d = oppAtkC4(findCard("試練の大地ダン・ティラン"))[0];
  ok(d && d.newOnly && d.that && d.steps[0].to === "mana", "ダン・ティラン：出たターンに攻撃したクリーチャーをマナへ");
  const k = oppAtkC4(findCard("走らせぬ者 カエランコ"))[0];
  ok(k && k.newOnly && k.steps[0].k === "draw" && k.steps[0].n === 2, "カエランコ：2枚引いてもよい");
}
// 攻撃できないを無視
{
  ok(atkIgnP1(findCard("ガワラ入道"), { shieldSum: 6 }) && !atkIgnP1(findCard("ガワラ入道"), { shieldSum: 7 }), "ガワラ入道：鬼タイム");
  ok(atkIgnP1(findCard("ブルータル・リベンジャー"), { manaN: 7 }) && !atkIgnP1(findCard("ブルータル・リベンジャー"), { manaN: 6 }), "ブルータル・リベンジャー：メタモーフ");
  ok(atkIgnP1(findCard("ボルシャック・ドラゴン"), { blocker: true, team: [findCard("偽りの名 オレワレオ")] }), "オレワレオ：ブロッカーは攻撃できる");
}
// はじめての攻撃
{
  const e1 = firstAtkP1(findCard("赤翼の精霊エルラ・ルージュ")), e2 = firstAtkP1(findCard("サファイア・ペンダット"));
  ok(e1 && e1.any && /カードを1枚引いてもよい/.test(e1.text), "エルラ・ルージュ");
  ok(e2 && e2.player && /その後、カードを1枚引いてもよい/.test(e2.text), "サファイア・ペンダット：攻撃クリーチャーの持ち主＝自分");
  ok((firstAtkP1(findCard("秘密妖精ウツギ")) || {}).steps, "ウツギ：手が空いた時の点検 A で読む（山札の上を見て手札・マナ・そのまま）");
}
// 手札のカードに与える能力（流星アーシュ＜私が主役!?＞など）
{
  const r = handGrantRulesP1(e("流星アーシュ＜私が主役!?＞"));
  ok(r.length === 1 && r[0].w === "生徒会組カード" && r[0].ab === "シンパシー:自分のドラゴン", "アーシュ：生徒会組カードにシンパシー");
  ok(handGrantRulesP1(e("偽神殺しのツラトゥストラ")).length === 2, "ツラトゥストラ：2つ");
  ok(handGrantRulesP1(e("勝熱百覇 モモキングReVo"))[0].ab === "キリフダッシュ[火/自然(2)]", "モモキングReVo：キリフダッシュのコストを残す");
  ok(xgb(findCard("ボルシャック・ドラゴン"), { newNoDragon: true }).player, "ドラゴンではないクリーチャーは出たターンに攻撃できない");
}
// 好きな種族として進化
{
  ok(evoAnyGrantP1(findCard("メガ・イノセントソード")).who === "cross" && evoAnyGrantP1(findCard("KUMPU-外套膝92")).civ, "クロスギア・KUMPU");
  const info = evoInfo(findCard("聖剣炎獣バーレスク")), base = findCard("アクア・ハルカス");
  ok(!evoMatch(info, base) && evoMatch(info, { ...base, _evoAny: { race: true, civ: false } }), "好きな種族なら進化できる");
}
// 種族・文明の追加（中途半端の点検 25）
{
  const rp = civAddRulesP1(e("永遠のプリンプリン")), al = { t: "クリーチャー", r: ["エイリアン"], c: ["自然"] };
  ok(raceAddOfP1(al, "mana", rp).join() === "ハンター" && !raceAddOfP1(al, "hand", rp).length, "プリンプリン：マナのエイリアンはハンター");
  ok(raceAddOfP1(findCard("ボルシャック・ドラゴン"), "hand", civAddRulesP1(e("熱血の誓い"))).join() === "ワールド・ドラゴン", "熱血の誓い：手札もワールド・ドラゴン");
  const rl = civAddRulesP1(e("透明妖精リリン"));
  ok(civAddOfP1(findCard("透明妖精リリン"), "mana", rl, ["無色"]).length === 5 && !civAddOfP1(findCard("ボルシャック・ドラゴン"), "mana", rl, ["火"]).length, "リリン：マナのスノーフェアリーだけ");
  ok(civAddOfP1({ t: "クリーチャー" }, "battle", civAddRulesP1(e("革命類侵略目 パラスキング")), ["火"]).length === 4, "パラスキング：場はすべての文明");
}
console.log(ng ? `p2 NG ${ng}` : "p2 OK");
process.exit(ng ? 1 : 0);
