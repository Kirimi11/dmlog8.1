// 手が空いた時の点検 J（12-24 環境J：下位・マイナー大会のデッキ）のテスト（node tools/pJ-test.mjs）
import fs from "node:fs";
import { mugenGrantPJ, soulCardPJ, addOnPJ, freeDrawC4PJ, btoDrawEachPJ, atkTRedPJ, atkTCountPJ, lastBurstBarePJ, bmSpecPJ, condPartsPJ, typesPJ, difTypeOkPJ, mdOncePJ } from "../src/fx/pJ.js";
import { leaveWatchers, parseIf, effectsOf, selfReductions, matchFilter, parseFilter, matchCond, evoCountReduce, hyperPair } from "../src/effects.js";
import { costStatics } from "../src/fx/s3.js";
import { s7Rules, s7CondAll } from "../src/fx/s7.js";
import { s4Repl, s4BreakTo } from "../src/fx/s4.js";
import { oppEnterC4 } from "../src/fx/c4.js";
import { s6AltPay } from "../src/fx/s6.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };

// ∞大龍 ゲンムエンペラー：墓地のクリーチャーに与えたムゲンクライム[闇(3)]
{
  const g = F("∞大龍 ゲンムエンペラー");
  const r = mugenGrantPJ([g], F("ヤッタレマン"), matchFilter, parseFilter);
  ok(r.length === 1 && r[0].n === 3 && r[0].cost === 3 && r[0].civs[0] === "闇", "ゲンムエンペラー：墓地のクリーチャーにムゲンクライム3");
  ok(!mugenGrantPJ([F("ヤッタレマン")], F("ヤッタレマン"), matchFilter, parseFilter).length, "ゲンムエンペラー：ほかのカードは与えない");
  ok(/mugenGrantPJ\(st\.z\.battle/.test(src) && /\.\.\.altAbilities\(c\), (?:\.\.\.joeX, )?\.\.\.mgG/.test(src), "ゲンムエンペラー：altOptions で使う");
}
// カイザー・ルピア：表向きのシールドがあれば追加で1少なく
{
  const r = costStatics(F("カイザー・ルピア"));
  ok(r.length === 2 && r[1].cond === "自分のシールドゾーンに表向きのカードがあれば" && r[1].n === 1, "カイザー・ルピア：追加の軽減");
  ok(addOnPJ(["Aのコストを2多くする。", "Xなら、追加で1少なくする。"])[1] === "Xなら、追加で1少なくする。", "addOnPJ：多く／少なくがちがえば書きかえない");
}
// ハイパー・ザ・ジョニー：ジョーカーズ5枚以上でブロックされない
{
  const r = s7Rules(F("ハイパー・ザ・ジョニー")).find((x) => x.k === "noblk");
  const j = F("ヤッタレマン");
  ok(r && r.who === "self" && s7CondAll(r.cond, { battle: [{ c: j }, { c: j }], mana: [j, j, j] }) === true, "ハイパー・ザ・ジョニー：5枚でブロックされない");
  ok(r && s7CondAll(r.cond, { battle: [{ c: j }], mana: [j, F("アクア・ティーチャー")] }) === false, "ハイパー・ザ・ジョニー：4枚未満ならブロックされる");
}
// メリッサの地版：超魂Xの「離れる時、かわりにタップしてマナゾーン」を上のクリーチャーが持つ
{
  const sc = soulCardPJ(F("メリッサの地版"));
  const r = sc ? s4Repl(sc) : [];
  ok(r.length === 1 && r[0].who === "self" && r[0].dest && r[0].dest.to === "mana" && r[0].dest.tap, "メリッサの地版：超魂Xの置換");
  ok(!soulCardPJ(F("ヤッタレマン")), "soulCardPJ：超魂Xのないカード");
  ok(/soulSync\(n\);/.test(src), "メリッサの地版：下にあるカードの超魂Xは soulSync で上のクリーチャーの文に入る（12-24 の超魂Xの決まり）");
}
// ボン・キゴマイム・邪眼右神デリート：コストを支払わずに出た時だけ引く
{
  for (const n of ["ボン・キゴマイム／♪やせ蛙 ラッキーナンバー ここにあり", "邪眼右神デリート"]) {
    const c = F(n);
    const st = (effectsOf(c, "oppenter") || {}).steps || [];
    ok(st.length === 1 && st[0].k === "grant", `${n}：出た時の手順は攻撃できないだけ`);
    const d = oppEnterC4(c);
    ok(d.length === 1 && d[0].how === "free" && /カードを1枚引いてもよい/.test(d[0].body), `${n}：コストを支払わずに出た時に引く`);
  }
  ok(freeDrawC4PJ("相手のクリーチャーが出た時、カードを1枚引く。") === "相手のクリーチャーが出た時、カードを1枚引く。", "freeDrawC4PJ：ほかの文はそのまま");
}
// ワダゲコノミコト・水蜃 フカフチノカミ：[水(3)]で召喚した時だけ戻す
{
  for (const n of ["ワダゲコノミコト", "水蜃 フカフチノカミ", "ボルシャック・デュアルショック"]) {
    const c = F(n);
    const st = (effectsOf(c, "creature") || {}).steps || [];
    ok(!st.some((x) => x.k === "pick" && (x.to === "hand" || x.to === "grave")), `${n}：ふつうに召喚した時は「そうしたら」を使わない`);
    ok(s6AltPay(c).length === 1 && /このクリーチャーが出た時/.test(s6AltPay(c)[0].then), `${n}：代わりの支払いの「そうしたら」は残る`);
  }
  const w = (effectsOf(F("ワダゲコノミコト"), "leave") || {}).steps || [];
  ok(w.length === 1, "ワダゲコノミコト：離れた時はそのまま");
}
// 切札竜 ボルメテウス・リバース・ドラゴン：山札の下に置いた数、各プレイヤーが引く
{
  const c = F("切札竜 ボルメテウス・リバース・ドラゴン");
  const on = hyperPair(c).on;
  ok(btoDrawEachPJ(on) && !btoDrawEachPJ(F("ヤッタレマン")), "ボルメテウス・リバース：各プレイヤーが引く");
  ok(s4BreakTo(on) && s4BreakTo(on).to === "deck" && s4BreakTo(on).bottom, "ボルメテウス・リバース：山札の下");
  ok(/dEach: true/.test(src) && /m\.dEach && \(m\.broke \|\| 0\) \+ \(m\.rep \|\| 0\) > 0/.test(src) && /a\.bto\.dEach && ids\.length/.test(src), "ボルメテウス・リバース：両方の画面で引く");
}
// 楽蛇の虚 フミガルド：このターン攻撃したクリーチャー1体につき2少なく
{
  const r = selfReductions(F("楽蛇の虚 フミガルド"));
  ok(r.length === 1 && r[0].k === "atkT" && r[0].red === 2 && r[0].min === 1, "フミガルド：攻撃した数の軽減");
  ok(atkTCountPJ(["c1", "c2", "c1"]) === 2 && atkTCountPJ(null) === 0, "フミガルド：同じクリーチャーは1体");
  ok(!atkTRedPJ("このクリーチャーの召喚コストを2少なくする。"), "atkTRedPJ：ほかの文");
  ok(/r\.k === "atkT"/.test(src), "フミガルド：SoloPlay の軽減の行");
}
// 説明のないラスト・バースト（雷撃の冥将クーゼン）・メガ・ラスト・バースト（淡いと濃い ケローラ）
{
  const k = (effectsOf(F("雷撃の冥将クーゼン／ダーク・ライフ"), "destroy") || {}).steps || [];
  ok(k.length === 1 && k[0].k === "self" && k[0].to === "cast" && k[0].spellSide, "クーゼン：破壊された時に呪文側");
  const m = (effectsOf(F("淡いと濃い ケローラ／♪やせガエル 負けるなケローラ スパイラル"), "leave") || {}).steps || [];
  ok(m.length === 1 && m[0].to === "cast" && m[0].spellSide, "ケローラ：離れた時に呪文側");
  ok(lastBurstBarePJ("ラスト・バースト（説明）") === "ラスト・バースト（説明）", "lastBurstBarePJ：説明つきはそのまま");
}
// 王道の弾丸 ジョリー・ザ・ジョニー：ジョーカーズとマナのジョーカーズ・カード1つにつき1少なく
{
  const r = selfReductions(F("王道の弾丸 ジョリー・ザ・ジョニー"));
  ok(r.length === 1 && r[0].k === "count" && r[0].spec.zones.length === 2 && r[0].min === 1, "ジョリー：バトルゾーンとマナを数える");
  ok(r[0] && matchCond(r[0].spec.f, F("ヤッタレマン"), "mana") && !matchCond(r[0].spec.f, F("アクア・ティーチャー"), "mana"), "ジョリー：ジョーカーズだけ");
  ok(!bmSpecPJ("自分の墓地にあるクリーチャー"), "bmSpecPJ：ほかの文");
}
// 轟䡛合体 ゴルギーオージャー：「2以下にはならない」は3まで
{
  const r = evoCountReduce(F("轟䡛合体 ゴルギーオージャー"));
  ok(r && r.per === 2 && r.min === 3, "ゴルギーオージャー：コストは3より下がらない");
}
// ミリオンブレイブ・カイザー（G・G・G）・百万超邪 クロスファイア（G・ゼロ）：2つ続いた条件
{
  const a = condPartsPJ("自分の手札が1枚以下で、自分の《ミリオンブレイブ・カイザー》がなければ");
  ok(a && a[0] === "自分の手札が1枚以下なら" && a[1] === "自分の《ミリオンブレイブ・カイザー》がなければ", "ミリオンブレイブ：条件を2つに");
  const b = condPartsPJ("自分の墓地にクリーチャーが6体以上あり、自分の《百万超邪 クロスファイア》がバトルゾーンになければ");
  ok(b && b[0] === "自分の墓地にクリーチャーが6体以上あれば" && /バトルゾーンになければ$/.test(b[1]), "クロスファイア：条件を2つに");
  ok(b && !!parseIf("自分の墓地にクリーチャーが6体以上") && !!parseIf("自分の《百万超邪 クロスファイア》がバトルゾーンに"), "クロスファイア：それぞれ読める");
  ok(!condPartsPJ("自分のマナゾーンにカードが5枚以上あれば"), "condPartsPJ：1つだけの条件");
  ok(/const ps = condPartsPJ\(text\)/.test(src), "condEval で使う");
}
// 龍V王 Q.E.D.：異なるカードタイプ
{
  const tw = F("呪烏竜 ACE-Curase／繁栄の鏡");
  ok(typesPJ(tw).has("クリーチャー") && typesPJ(tw).has("呪文"), "Q.E.D.：ツインパクトは両方のタイプ");
  ok(difTypeOkPJ([F("ヤッタレマン"), F("AND・スパーク"), F("アロマの海幻")]), "Q.E.D.：クリーチャー・呪文・タマシード");
  ok(!difTypeOkPJ([F("ヤッタレマン"), F("アクア・ティーチャー")]), "Q.E.D.：クリーチャー2枚は選べない");
  ok(difTypeOkPJ([tw, F("AND・スパーク")]) && difTypeOkPJ([tw, tw]) && !difTypeOkPJ([tw, tw, F("AND・スパーク")]), "Q&A 47482：ツインパクトは、クリーチャーか呪文のどちらかとして選べる");
  ok(/異なるカードタイプを持つカード\$\/\.test\(x\.cond/.test(src), "Q.E.D.：選ぶ画面で見る");
}
// デス・ザ・ロストの黒像：このゲーム中まだ選んでいないもの
{
  const md = ((effectsOf(F("デス・ザ・ロストの黒像"), "end") || {}).steps || []).find((x) => x.k === "modes");
  const a = mdOncePJ(md, "c1", []);
  ok(a && a.length === 4 && a[0].steps[0].k === "mdmark" && a[0].steps[0].oi === 0, "黒像：はじめは4つ");
  const b = mdOncePJ(md, "c1", [0, 2]);
  ok(b && b.length === 2 && b[0].steps[0].oi === 1 && /負ける/.test(b[1].text), "黒像：選んだものは出ない");
  ok(!mdOncePJ({ k: "modes", text: "次のうちいずれか1つを選ぶ。", options: [] }, "c1", []), "mdOncePJ：ふつうの選択肢");
  ok(/x\.k === "mdmark"/.test(src), "黒像：mdmark を処理する");
}
// 烈火大聖 ソンクン：自分のクリーチャーが破壊された時も
{
  const w = leaveWatchers(F("烈火大聖 ソンクン"));
  ok(w.length === 1 && w[0].destroy && w[0].steps[0].k === "modes" && w[0].steps[0].options.length === 4, "ソンクン：破壊された時の選択肢");
  ok(((effectsOf(F("烈火大聖 ソンクン"), "attack") || {}).steps || [])[0].k === "modes", "ソンクン：攻撃する時はそのまま");
}
// 大崩壊炉 マーダン＝ダイロウ：出た時の「それが進化クリーチャーなら」はこのクリーチャー
{
  for (const n of ["大崩壊炉 マーダン＝ダイロウ", "死神明王 XENIA"]) {
    const i = ((effectsOf(F(n), "creature") || {}).steps || []).find((x) => x.k === "if");
    ok(i && i.c.ref === "self" && /進化クリーチャー$/.test(i.c.w), `${n}：それ＝このクリーチャー`);
  }
  const m = ((effectsOf(F("救済のカルマ ミルク／リリーフ・水晶チャージャー"), "oppenter") || {}).steps || []).find((x) => x.k === "if");
  ok(!m || m.c.ref !== "self", "ミルク：相手のクリーチャーの「それ」はそのまま");
}
console.log(ng ? `pJ NG ${ng}` : "pJ OK");
process.exit(ng ? 1 : 0);
