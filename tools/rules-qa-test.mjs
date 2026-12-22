// 公式Q&A（public/qa.json）に合わせたルールの小さなチェック。rules-twin-test.mjs から読み込む（単独でも動く）
import fs from "node:fs";
const { matchFilter, parseFilter, effectsOf, entryMetas, entryMetaHit, lureOf } = await import(new URL("../src/effects.js", import.meta.url).href);
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const card = (n) => { const c = db.find((x) => x.n === n || (x.n || "").startsWith(n + "／")); if (!c) throw new Error("no card " + n); const t = tx[c.n]; return t ? { ...c, e: [].concat(t)[0], b: (c.b || []).map((f, i) => ({ ...f, e: [].concat(t)[i + 1] })) } : c; };
export let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
// Q&A 2026.10.16（ドールバロム）：闇を含む多色カードは「闇ではないカード」ではない
const SK = card("真気楼と誠偽感の決断");
ok(!matchFilter(parseFilter("闇ではないカード"), SK, "hand"), "闇を含む多色カードは闇ではないカードではない（Q&A 2026.10.16）");
// Q&A 2025.6.20（アルファディオス）：光を含む多色呪文は「光ではない呪文」ではない
ok(!matchFilter(parseFilter("光ではない呪文"), SK, "hand"), "光を含む多色呪文は光ではない呪文ではない（Q&A 2025.6.20）");
// Q&A 2023.4.14（レイド・エントリー）：山札に加えてシャッフルしてからメクレイド
const RE = card("強襲竜 ボルシャック・レイダー");
const sp = (effectsOf({ ...RE, ...RE.b[0], b: [{ n: "強襲竜 ボルシャック・レイダー", c: RE.c, k: RE.k, t: RE.t, e: RE.e }] }, "spell") || {}).steps || [];
const iS = sp.findIndex((y) => y.k === "spellto" && y.to === "deck" && y.shuffle);
const iM = sp.findIndex((y) => y.k === "look" || (y.k === "pick" && y.from === "look"));
ok(iS >= 0 && sp[iS].target === "now" && (iM < 0 || iS < iM), "レイド・エントリーはすぐ山札に加えてシャッフルし、そのあとメクレイド（Q&A 2023.4.14）");
// Q&A 2021.12.17・2023.12.15：キャディ・ビートルはマナの枚数よりコストが大きいと出られない（マナから出るカード自身は数えない：SoloPlay 側）
const CB = card("キャディ・ビートル");
const m = entryMetas(CB).find((x) => x.costGtMana);
const T = card("謀遠 テレスコ＝テレス");
ok(!!m && entryMetaHit(m, T, 4, false) && !entryMetaHit(m, T, 5, false), "キャディ・ビートル：コスト5はマナ4なら出られず、5なら出られる");
// 目的不明の作戦（公式Q&A）：「唱えた後、墓地に置くかわりに山札の一番下に置く」のは唱えた呪文（この呪文ではない）
const MK = card("目的不明の作戦");
const ms = (effectsOf(MK, "spell") || {}).steps || [];
ok(ms.some((y) => y.k === "spellto" && y.target === "it"), "目的不明の作戦：山札の下に置くのは唱えた呪文");
// Q&A 2025.8.8・2026.6.12（とこしえの超人）：相手が手札以外から出す時、かわりにマナゾーン（手札からは働かない）
const TK = entryMetas(card("とこしえの超人"))[0];
ok(!!TK && TK.owner === "opp" && TK.notHand && TK.to === "mana", "とこしえの超人：相手が手札以外から出すクリーチャーはマナへ（Q&A 2025.8.8・2026.6.12）");
// Q&A 2026.7.9（深淵の逆転撃）：パワーを-∞されたクリーチャーはパワー0以下で破壊される（-99999 として自動で処理）
const GY = ((effectsOf(card("深淵の逆転撃"), "spell") || {}).steps || []).find((y) => y.k === "oact");
ok(!!GY && GY.power <= -99999 && GY.until === "turn", "深淵の逆転撃：選んだ相手のクリーチャーのパワーを-∞（Q&A 2026.7.9）");
// Q&A 2024.6.17（アルカディア・スパーク）：対象がいなくても相手は1枚引く（対戦の受け手の処理。ここでは手順に draw があることだけ）
const AS = ((effectsOf(card("アルカディア・スパーク"), "spell") || {}).steps || [])[0];
ok(!!AS && AS.options && AS.options[0].steps[0].draw === 1 && AS.options[0].steps[0].to === "deck", "アルカディア・スパーク：山札に加えて相手は1枚引く（Q&A 2024.6.17）");
// Q&A 2023.10.11（アビスベル＝覇＝ロード）：「各ターン、相手のクリーチャーがはじめて攻撃するなら」の攻撃誘導は1回目の攻撃だけ
const LB = lureOf(card("アビスベル＝覇＝ロード"));
ok(!!LB && LB.first === true && !lureOf(card("ドンジャングルS7")).first, "アビスベル＝覇＝ロード：攻撃誘導はそのターンのはじめての攻撃だけ（Q&A 2023.10.11）");
// Q&A 2026.9.18（吹貴ゼツ）：「OD [光(1)]」の能力は O・ドライブで追加のコストを払ったときだけ（新しい書き方）
const ZE = card("吹貴ゼツ"); const zs = (effectsOf(ZE, "creature") || {}).steps || [];
ok(zs.length === 2 && zs[0].od === "光" && zs[1].od === "闇", "吹貴ゼツ：OD能力は追加のコストを払ったときだけ（Q&A 2026.9.18）");
// Q&A 2026.9.18（魔王ザダン）：墓地のカードの枚数以下のコストの闇のカードを墓地から実行（自身を含めて数える）
const ZD = ((effectsOf(card("七王を統べる者 魔王ザダン"), "creature") || {}).steps || [])[0];
ok(!!ZD && ZD.f.dynMax === "grave" && (ZD.f.civ || []).includes("闇"), "魔王ザダン：墓地の枚数以下のコストの闇のカード（Q&A 2026.9.18）");
// Q&A 2026.9.18（輪廻虹災）：ツインパクトは実行する面の文明だけを見る。暴氷・暴冥のクリーチャー側（どちらも自然）は両方は実行できない
{
  const { difCivFaces, difCivFaceOk } = await import(new URL("../src/fx/a11.js", import.meta.url).href);
  const { civsOf } = await import(new URL("../src/deckrules.js", import.meta.url).href);
  const { faceHits } = await import(new URL("../src/effects.js", import.meta.url).href);
  const RK = ((effectsOf(card("天地命動 バラギアラ／輪廻虹災"), "spell") || {}).steps || []).find((y) => y.difCiv);
  const L = ["天地命動 バラギアラ／輪廻暴氷", "天地命動 バラギアラ／輪廻暴冥", "天地命動 バラギアラ／輪廻虹災"].map((n) => { const c = db.find((x) => x.n === n); return difCivFaces(c, civsOf, (i) => faceHits(RK.f, c).includes(i)); });
  ok(!!RK && RK.f.face && !difCivFaceOk(L.slice(0, 2), { 0: 0, 1: 0 }) && difCivFaceOk(L.slice(0, 2)) && L[2].length === 1, "輪廻虹災：ツインパクトは実行する面の文明だけ（暴氷・暴冥のクリーチャー側は両方は実行できない。Q&A 2026.9.18）");
}
// Q&A 2022.4.8・2024.10.18（テック団の波壊Go!）：「バトルゾーンにある相手のコスト5以下のカードをすべて手札に戻す」はクリーチャー以外のカードも戻す
{
  const md = ((effectsOf(card("テック団の波壊Go！"), "spell") || {}).steps || [])[0];
  const o = md && md.options[0].steps[0];
  ok(!!o && o.k === "oact" && o.who === "all" && o.zone === "battle" && o.to === "hand" && o.f.max === 5 && !o.f.type, "テック団の波壊Go!：相手のコスト5以下のカード（クリーチャー以外も）をすべて手札へ");
}
// Q&A 2026.6.12（ゾロ・ア・スタート）：相手のターンに相手のクリーチャーが超次元ゾーン以外から出る時、かわりに超次元ゾーンへ（次のターンのはじめに出す）
{
  const ZR = entryMetas(card("「業流」の頂 ゾロ・ア・スタート"))[0];
  ok(!!ZR && ZR.owner === "opp" && ZR.turn === "opp" && ZR.to === "hyper" && ZR.notHyper && ZR.back, "ゾロ・ア・スタート：相手のターンに出る相手のクリーチャーは超次元ゾーンへ（Q&A 2026.6.12）");
}
// 「次の自分のターンのはじめまで、相手のクリーチャーはすべて、攻撃もブロックもできない」（切札竜 ボルメテウス・リバース・ドラゴンなど）：行動の制限として自動で止める
{
  const RV = ((effectsOf(card("切札竜 ボルメテウス・リバース・ドラゴン"), "creature") || {}).steps || [])[0];
  const { restrictRules } = await import(new URL("../src/effects.js", import.meta.url).href);
  ok(!!RV && RV.k === "restrict" && RV.who === "opp" && RV.until === "mystart" && restrictRules(RV.text).length === 2, "ボルメテウス・リバース・ドラゴン：相手のクリーチャーはすべて攻撃もブロックもできない（行動の制限）");
  const AM = ((effectsOf(card("芸魔龍王 アメイジン"), "creature") || {}).steps || []).find((y) => y.k === "restrict");
  ok(!AM || AM.who !== "me", "芸魔龍王 アメイジン：「自分の手札の枚数以下のコストを持つ相手のクリーチャー」は自分への制限ではない");
}
// Q&A 2026.11.20（ボルメテウス・ホワイト・ドラゴン・ネクサス）：同じツインパクト2枚は、それぞれ異なる名前として扱える。同じ名前のカード（ツインパクトでない）が2枚あれば異なる名前ではない
{
  const { namesDistinct } = await import(new URL("../src/fx/a11.js", import.meta.url).href);
  const C = (n) => db.find((x) => x.n === n);
  const RD = C("南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー"), CY = C("世界のY チャクラ・デル・フィン"), RV = C("切札竜 ボルメテウス・リバース・ドラゴン"), JO = C("CRYMAX ジャオウガ");
  ok(!!RD && !!CY && namesDistinct([RV, JO, RD, RD]) && !namesDistinct([RV, JO, CY, CY]) && !namesDistinct([RD, RD, RD]), "ネクサス：同じツインパクト2枚は異なる名前・同じ名前のカード2枚は異なる名前ではない（Q&A 2026.11.20）");
}
// ボルメテウス・スクラッパー：「コストの合計が6以下になるように相手のエレメントを好きな数選び、破壊する」を自動で選ぶ（クリーチャー以外も）
{
  const SC = ((effectsOf(card("南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー"), "spell") || {}).steps || [])[0];
  ok(!!SC && SC.k === "oact" && SC.sumMax === 6 && SC.to === "grave" && !SC.f.type, "ボルメテウス・スクラッパー：コストの合計6以下の相手のエレメントを好きな数破壊");
}
// Q&A 2026.7.17（SSS級侵略 カリスマゾーン）：出た時、相手はこのクリーチャーよりパワーが小さい自身のクリーチャーをすべて、シャッフルして山札の下に置く
{
  const CZ = ((effectsOf(card("SSS級侵略 カリスマゾーン"), "creature") || {}).steps || [])[0];
  ok(!!CZ && CZ.k === "oact" && CZ.who === "all" && CZ.to === "deck" && CZ.bottom && CZ.f.dyn && CZ.f.dyn.srcPower, "カリスマゾーン：パワーが小さい相手のクリーチャーをすべて山札の下へ（Q&A 2026.7.17）");
}
// メタルカオスクラッパー・ドラゴン：「その捨てたカードよりコストが小さい相手のエレメントを1つ選び、破壊する」を捨てたカードのコストで自動にする
{
  const MC = ((effectsOf(card("メタルカオスクラッパー・ドラゴン"), "creature") || {}).steps || [])[1];
  ok(!!MC && MC.k === "oact" && MC.ifPrev && MC.f.dyn && MC.f.dyn.add === -1 && MC.f.dyn.cnt[0] === "movedCost", "メタルカオスクラッパー・ドラゴン：捨てたカードよりコストが小さい相手のエレメントを破壊");
}
// Q&A 2026.4.10（傀儡秘宝ベンゾルス）：条件で「S・トリガー」を与えるだけのカード（宝魂剣と獄門盾の決断）は「S・トリガー」を持つカードとして数えない
{
  const f = parseFilter("「S・トリガー」を持つカード");
  ok(!matchFilter(f, card("宝魂剣と獄門盾の決断"), "grave") && matchFilter(f, card("デーモン・ハンド"), "grave"), "ベンゾルス：宝魂剣と獄門盾の決断は「S・トリガー」を持つカードではない（Q&A 2026.4.10）");
}
// Q&A 2021.9.24（ドラゴンズ・サイン）：メヂカラ・コバルト・カイザー（クリーチャー側は水のドラゴン、呪文側が光）は「光の〜ドラゴン・クリーチャー」として出せない（出すときはクリーチャーの面で見る：SoloPlay の pick to battle で face）
{
  const DS = ((effectsOf(card("ドラゴンズ・サイン"), "spell") || {}).steps || [])[0];
  ok(!!DS && DS.to === "battle" && !matchFilter({ ...DS.f, face: true }, card("メヂカラ・コバルト・カイザー"), "hand"), "ドラゴンズ・サイン：メヂカラ・コバルト・カイザーは出せない（Q&A 2021.9.24）");
}
// Q&A 2023.7.21（悪魔右機 フリル）：「相手のコスト3以下のエレメント」はクリーチャー以外（タマシードなど）も選べる
{
  const FR = ((effectsOf(card("悪魔右機 フリル"), "creature") || {}).steps || [])[0];
  ok(!!FR && FR.k === "oact" && FR.f.max === 3 && !FR.f.type && matchFilter(FR.f, card("NEXの手甲"), "battle"), "悪魔右機 フリル：コスト3以下のエレメント（タマシードも）を選べる（Q&A 2023.7.21）");
}
// 「バトルゾーンにある相手のコスト3以下のカードを1枚選び、破壊する」（超英雄タイムなど）：クリーチャー以外のカードも選んで自動で処理する
{
  const HT = ((effectsOf(card("ボルシャック・スーパーヒーロー／超英雄タイム"), "spell") || {}).steps || [])[0];
  ok(!!HT && HT.k === "oact" && HT.who === "me" && HT.f.max === 3 && !HT.f.type && HT.to === "grave", "超英雄タイム：相手のコスト3以下のカードを1枚選んで破壊");
}
// 照合4：「自分と相手のクリーチャーを1体ずつ選び（選んでもよい。）、その2体をバトルさせる」（キンチョーラー・龍世界 ドラゴ大王など約30枚）
{
  const KC = ((effectsOf(card("キンチョーラー"), "creature") || {}).steps || []);
  const SS = ((effectsOf(card("スクラッパー×スクラッパー"), "spell") || {}).steps || []);
  ok(KC[0] && KC[0].k === "pick" && KC[0].to === "sel" && KC[0].may && KC[1] && KC[1].k === "oact" && KC[1].fighter === "moved" && SS[0] && SS[0].k === "pick" && !SS[0].may && SS[1].fighter === "moved", "自分と相手のクリーチャーを1体ずつ選んでバトルさせる");
}
// 照合4：「相手は自身の手札から7枚選び、捨てる」（ニコル・ボーラス・アクミ団の悪獄Go！）：相手が選んで捨てる
{
  const NB = ((effectsOf(card("ニコル・ボーラス"), "creature") || {}).steps || [])[0];
  ok(!!NB && NB.k === "oact" && NB.who === "opp" && NB.zone === "hand" && NB.n === 7 && NB.to === "grave", "ニコル・ボーラス：相手は手札から7枚選んで捨てる");
}
// 照合4：「相手のクリーチャーを1体選び、持ち主の超次元ゾーンに置く」（怒流牙忍法 次元隠しの術など）：相手のクリーチャーを選んで超次元ゾーンへ
{
  const JK = ((effectsOf(card("怒流牙忍法 次元隠しの術"), "spell") || {}).steps || [])[0];
  ok(!!JK && JK.k === "oact" && JK.who === "me" && JK.to === "hyper", "次元隠しの術：相手のクリーチャーを持ち主の超次元ゾーンへ");
}
// 照合4：「その後、相手のタップしているクリーチャー1体につき、カードを1枚引く」（フラッシュ・スパーク・ボルシャック・マントラなど7枚）：相手の盤面のタップしているクリーチャーを数えて引く
{
  const FS = ((effectsOf(card("フラッシュ・スパーク"), "spell") || {}).steps || [])[1];
  ok(!!FS && FS.k === "draw" && FS.per && FS.per.s6 && FS.per.s6.side === "opp" && FS.per.s6.tap === true, "フラッシュ・スパーク：相手のタップしているクリーチャー1体につき1枚引く");
  const { qa4NoteTap, qa4TapView } = await import("../src/fx/qa4.js");
  const snap = { battle: [{ n: "a" }, { n: "b", tap: true }, { n: "c" }] };
  qa4NoteTap(snap, { to: "tap", zone: "battle", who: "me", f: { type: "クリーチャー" } }, [0]);
  ok(qa4TapView(snap).battle.filter((o) => o.tap).length === 2 && qa4TapView({ battle: [] }).battle.length === 0, "対戦：タップを送ったクリーチャーは盤面が届くまでタップとして数える");
}
// 照合4：「その選んだクリーチャーよりもコストが小さいゴッドを1つ、自分の墓地から出してもよい」（野望の決闘・ヴィオラの黒像）：選んだ相手のクリーチャーのコストで上限を決める
{
  const YB = ((effectsOf(card("野望の決闘"), "spell") || {}).steps || []);
  const { perQa4 } = await import("../src/fx/qa4.js");
  ok(YB[1] && YB[1].k === "pick" && YB[1].from === "grave" && YB[1].to === "battle" && YB[1].f.dyn && YB[1].f.dyn.add === -1 && YB[2] && YB[2].elsePrev, "野望の決闘：選んだクリーチャーよりコストが小さいゴッドを墓地から出す・出さなければ引く");
  ok(perQa4({ qa4: "oCost" }, { oNames: ["x"] }, { oppCard: () => ({ k: "7" }), costOf: (c) => +c.k }) === 7 && perQa4({ qa4: "oCost" }, {}, {}) === null, "選んだ相手のクリーチャーのコストを数える（一人回しでは飛ばす）");
}
// 照合4：言い回しちがいの相手のカードを選ぶ文（偽りの王 ヴィルヘルム・タイム・ストップン・蒼神龍ヴェール・バビロニア）
{
  const VW = ((effectsOf(card("偽りの王 ヴィルヘルム"), "creature") || {}).steps || [])[1];
  const TS = ((effectsOf(card("タイム・ストップン"), "spell") || {}).steps || [])[0];
  const VB = ((effectsOf(card("蒼神龍ヴェール・バビロニア"), "creature") || {}).steps || []);
  ok(!!VW && VW.k === "oact" && VW.zone === "mana" && VW.to === "grave", "ヴィルヘルム：カードを1枚相手のマナゾーンから選び、墓地に置く");
  ok(!!TS && TS.k === "oact" && TS.to === "deck" && TS.bottom && TS.f.max === 6, "タイム・ストップン：相手のコスト6以下のクリーチャーを山札の下へ");
  ok(VB.length === 1 && VB[0].k === "oact" && VB[0].look && VB[0].to === "deck" && VB[0].bottom && VB[0].draw === 1, "バビロニア：相手の手札を見て1枚を山札の下へ・相手は1枚引く");
}
// 照合4：「このクリーチャーの召喚コストを2少なくしてもよい。そうしたら、このターン、このクリーチャーが出た時、自分のクリーチャーを1体破壊する」（帝神龍装 ティーゾリス）：軽減したときだけ
{
  const TZ = ((effectsOf(card("帝神龍装 ティーゾリス"), "creature") || {}).steps || []);
  const { ifQa4, qa4CostRows } = await import("../src/fx/qa4.js");
  ok(TZ[0] && TZ[0].k === "if" && TZ[0].c.qa4 === "rcip" && TZ[1] && TZ[1].ig === TZ[0].g, "ティーゾリス：軽減して召喚したときだけ自分のクリーチャーを破壊");
  ok(ifQa4({ qa4: "rcip" }, { turn: 3, cards: { 1: { qa4cip: 3 } } }, 1) && !ifQa4({ qa4: "rcip" }, { turn: 3, cards: { 1: {} } }, 1) && qa4CostRows(card("帝神龍装 ティーゾリス"), "creature")[0].red === 2, "ティーゾリス：軽減の行と印");
}
// 照合4：「相手のクリーチャーを2体（まで）選ぶ。次の自分のターンのはじめまで、それらは攻撃もブロックもできない」（自由の逆転撃・堕呪 ンカヴァイなど14枚）
{
  const JY = ((effectsOf(card("自由の逆転撃"), "spell") || {}).steps || [])[0];
  ok(!!JY && JY.k === "oact" && JY.n === 2 && JY.upTo && JY.to === "tmp" && JY.until === "mystart" && /攻撃もブロックも/.test(JY.note), "自由の逆転撃：選んだ2体まで攻撃もブロックもできない");
}
// 照合4：「バトルゾーンにある相手のカードを1枚選ぶ。相手はそれを自身の山札の一番下に置く。」（龍脈術 水霊の計）：1つの手順にまとめる
{
  const SR = ((effectsOf(card("龍脈術 水霊の計"), "spell") || {}).steps || [])[0];
  const o = SR && SR.options && SR.options[0] && SR.options[0].steps;
  ok(!!o && o.length === 1 && o[0].k === "oact" && o[0].zone === "battle" && o[0].to === "deck" && o[0].bottom, "水霊の計：相手のカードを1枚選んで山札の下へ");
}
// 照合5（担当 qa5）：バトルする時の相手のパワー-N・ブラックゾーンの封印・下のカード・ジョー星・輪廻虹災の面
{
  const Q = await import("../src/fx/qa5.js");
  const { civsOf, setNoCiv } = await import("../src/deckrules.js");
  const DM = card("死神術士デスマーチ");
  const RC = card("我竜塔最高層 ローズ・キャッスル");
  const s0 = { z: { battle: [1, 2] }, cards: { 1: { up: true, c: DM }, 2: { up: true, c: card("斥候の旋風マーサ") } } };
  ok(Q.qa5BattleMinus(s0, 1) === 4000 && Q.qa5BattleMinus(s0, 2) === 0 && Q.qa5CardMinus(DM) === 4000, "デスマーチ：バトルする時、相手のパワーを-4000（Q&A 2021.12.17）");
  const s1 = { z: { battle: [1, 2, 3] }, cards: { ...s0.cards, 3: { up: true, c: RC } } };
  ok(Q.qa5BattleMinus(s1, 2) === 4000 && Q.qa5CardMinus(RC) === 0, "ローズ・キャッスル：自分のクリーチャーがバトルする時、相手のパワーを-4000");
  ok(Q.qa5BattleMinus({ ...s0, cards: { ...s0.cards, 1: { up: true, c: DM, seal: [9] } } }, 1) === 0, "封印されたデスマーチは相手のパワーを下げない");
  const { s1Watchers } = await import("../src/fx/s1.js");
  ok(!s1Watchers(DM).some((w) => w.ev === "battle"), "デスマーチ：バトルする時の「手で処理」は出さない");
  const BZ = ((effectsOf(card("禁断の轟速 ブラックゾーン"), "creature") || {}).steps || []).find((y) => y.k === "oseal");
  ok(!!BZ && BZ.low && BZ.n === 1, "ブラックゾーン：相手のパワーが一番小さいクリーチャーすべてに封印");
  const bs = { z: { battle: [1, 2, 3, 4] }, cards: { 1: { up: true, c: {} }, 2: { up: true, c: {} }, 3: { up: true, c: {} }, 4: { up: true, c: {}, seal: [8] } } };
  const pw = { 1: 2000, 2: 4000, 3: 2000, 4: 1000 };
  ok(JSON.stringify(Q.qa5SealTargets(bs, (id) => pw[id], () => true)) === "[1,3]", "ブラックゾーン：同じパワーならすべて、封印されたクリーチャーは数えない");
  const AV = ((effectsOf(card("堕呪 エアヴォ"), "spell") || {}).steps || [])[0];
  const us = { z: { battle: [1] }, cards: { 1: { up: true, c: DM, under: [5] }, 5: { up: true, c: card("斥候の旋風マーサ") } } };
  ok(Q.qa5UnderOk(AV) && JSON.stringify(Q.qa5UnderIds(AV, us)) === "[5]", "エアヴォ：クリーチャーの下にあるカードも選べる（Q&A 2021.7.16）");
  ok(!Q.qa5UnderOk({ k: "pick", from: "battle", either: true, f: { type: "クリーチャー" }, cond: "クリーチャー" }), "クリーチャーを選ぶ効果は下のカードを選ばない");
  ok(Q.qa5JoeOn({ z: { battle: [1] }, cards: { 1: { up: true, n: "希望のジョー星" } } }, null) && Q.qa5JoeOn({ z: { battle: [] }, cards: {} }, { battle: [{ n: "希望のジョー星" }] }) && !Q.qa5JoeOn({ z: { battle: [] }, cards: {} }, null), "希望のジョー星：どちらのバトルゾーンにあっても");
  const NR = card("【問2】 ノロン");
  setNoCiv(true);
  const { boardCivs } = await import("../src/deckrules.js");
  const lost = boardCivs(NR).length === 0 && !matchFilter(parseFilter("闇のクリーチャー"), NR, "battle");
  const pure = civsOf(NR).length === 2; // 担当 qa6：デッキ分析・図鑑の文明はジョー星に左右されない
  setNoCiv(false);
  ok(lost && pure && boardCivs(NR).length === 2, "希望のジョー星：盤面のカードは文明を失う（Q&A 2020.7.17）・デッキ分析の文明はそのまま");
  const L2 = [[{ i: 0, civs: ["光"] }, { i: 1, civs: ["水"] }], [{ i: 0, civs: ["光"] }, { i: 1, civs: ["水"] }]];
  const a2 = Q.qa5DifCivAssign(L2);
  ok(JSON.stringify(Q.qa5ZoroSort([1, 2, 3], ["C", "A"], (id) => ({ 1: "A", 2: "B", 3: "C" })[id])) === "[3,1,2]" && JSON.stringify(Q.qa5ZoroSort([1, 2], null, () => "")) === "[1,2]", "ゾロ・ア・スタート：持ち主が決めた順で出す（Q&A 2026.6.12）");
  const EV = { t: "進化クリーチャー" };
  const xs = { z: { shield: [7, 8, 9] }, cards: { 1: { c: EV, exl: [8], under: [2] }, 2: { c: {}, exl: [7] }, 3: { c: { t: "クリーチャー" }, exl: [9], under: [2] } } };
  ok(JSON.stringify(Q.qa5ExlOf(xs, 1)) === "[8,7]" && JSON.stringify(Q.qa5ExlOf(xs, 3)) === "[9]", "EXライフ：進化したときだけ進化元のシールドを引きつぐ（Q&A 2023.2.17・2026.10.16）");
  Q.qa5ExlDrop(xs, 1, 7);
  ok(xs.cards[2].exl.length === 0 && xs.cards[1].exl.length === 1, "EXライフ：使ったシールドを一覧から外す");
  ok(!!a2 && a2[0] !== a2[1] && Q.qa5DifCivAssign([[{ i: 0, civs: ["光"] }, { i: 1, civs: ["水"] }], [{ i: 0, civs: ["火"] }]]) === null, "輪廻虹災：面の選び方で文明が重なりうるときは、重ならない面に決める（Q&A 2026.9.18）");
}
// 照合6（担当 qa6）
{
  const Q5 = await import("../src/fx/qa5.js");
  const Q = await import("../src/fx/qa6.js");
  const RC = card("我竜塔最高層 ローズ・キャッスル");
  const JR = card("ジャリ ＜デスマ.Star＞");
  const DM = card("死神術士デスマーチ");
  const MS = card("斥候の旋風マーサ");
  const g = { z: { battle: [1], shield: [3, 4] }, cards: { 1: { up: true, c: MS }, 3: { up: true, c: RC }, 4: { c: RC } } };
  ok(Q5.qa5BattleMinus(g, 1) === 4000, "ローズ・キャッスル：表向きのG城はシールドゾーンから働く（裏向きは働かない）");
  const j = { z: { battle: [1, 2], shield: [] }, cards: { 1: { up: true, c: JR }, 2: { up: true, c: DM } } };
  ok(Q5.qa5BattleMinus(j, 1) === 4000 && Q5.qa5BattleMinus(j, 1, true) === 4000 && Q5.qa5BattleMinus(j, 2, true) === 0 && Q5.qa5CardMinus(JR, true) === 4000 && Q5.qa5CardMinus(DM, true) === 0, "ジャリ：「このターン」の-4000 はバトルのあとも残る（デスマーチは「そのバトルの終わりまで」）");
  const oc = (n) => card(n);
  const snap = { battle: [{ n: "斥候の旋風マーサ" }, { n: "死神術士デスマーチ" }], shield: [null, "我竜塔最高層 ローズ・キャッスル"] };
  ok(Q.qa6OppTeamMinus(snap, oc, 0) === 4000 && Q.qa6OppTeamMinus({ battle: [{ n: "斥候の旋風マーサ" }], shield: [] }, oc, 0) === 0, "効果によるバトル：相手の表向きのローズ・キャッスルも見る（相手のほかのクリーチャーの「このクリーチャー」は数えない）");
  const t = Q.qa6TurnMinusTmp(5, 4000, "《ジャリ》", "turn");
  ok(t.id === 5 && t.power === -4000 && t.until === "turn", "ジャリ：このターンの間のパワー-4000 の一時効果");
  const jz = { z: { battle: [1, 2, 3] }, cards: { 1: { up: true, n: "薫風妖精コートニー" }, 2: { up: true, n: "希望のジョー星" }, 3: { up: true, n: "透明妖精リリン" } } };
  ok(!Q.qa6OverJoe(jz, 1, true, false) && Q.qa6OverJoe(jz, 3, true, false) && Q.qa6OverJoe(jz, 1, false, false) && !Q.qa6OverJoe(jz, 3, true, true), "ジョー星：あとから出たカードの「すべての文明」が上書きする（Q&A 2020.7.17 リリン）");
  {
    const sv = ((effectsOf(card("煌龍 サッヴァーク"), "creature") || {}).steps || [])[0] || {};
    ok(sv.k === "oact" && sv.to === "shield" && sv.faceUp && sv.shtop && Q.extra_qa6("相手のクリーチャーを1体破壊する。") === null, "煌龍 サッヴァーク：相手のカードを表向きでシールド1つの上に置く（相手の画面で束の一番上へ）");
  }
  const nx = { z: { shield: [7, 8] }, cards: { 1: { c: { t: "NEOクリーチャー" }, exl: [8], under: [2] }, 2: { c: {}, exl: [7] }, 3: { c: { t: "NEOクリーチャー" }, exl: [8] } } };
  ok(JSON.stringify(Q5.qa5ExlOf(nx, 1)) === "[8,7]" && JSON.stringify(Q5.qa5ExlOf(nx, 3)) === "[8]", "EXライフ：NEOクリーチャーとして重ねた（NEO進化）ときも進化元のシールドを引きつぐ");
  const lst = [{ n: "禁断の轟速 ブラックゾーン", un: ["斥候の旋風マーサ"] }, { n: "斥候の旋風マーサ" }];
  const uc = Q.qa6UndCands({ und: 1, zone: "battle" }, lst, oc, () => true);
  const sp = Q.qa6SplitUnd([1, ...uc.map((u) => u.key)], lst);
  const rs = { z: { battle: [10, 11] }, cards: { 10: { n: "禁断の轟速 ブラックゾーン", under: [12, 13], seal: [13] }, 11: { n: "x" }, 12: { n: "斥候の旋風マーサ" }, 13: { n: "斥候の旋風マーサ" } } };
  ok(uc.length === 1 && JSON.stringify(sp.idx) === "[1]" && sp.und[0].n === "斥候の旋風マーサ" && JSON.stringify(Q.qa6UndIds(rs, sp.und)) === "[12]" && !Q.qa6UndCands({ zone: "battle" }, lst, oc).length, "エアヴォ：相手のクリーチャーの下のカードも選べる（Q&A 2021.7.16。封印は選ばない）");
}
// 照合7（担当 qa7）
{
  const Q = await import("../src/fx/qa7.js");
  const st = (n, m) => ((effectsOf(card(n), m) || {}).steps || []);
  const hd = st("勝利龍装 クラッシュ“覇道”", "destroy")[0] || {};
  const s0 = { z: { battle: [1] }, cards: { 1: { tap: true }, 2: {} }, lkTap: { 2: true }, turn: 3 };
  ok(hd.c && hd.c.qa7 === "selfTap" && Q.ifQa7(hd.c, s0, 1, true) && Q.ifQa7(hd.c, s0, 2, true) && !Q.ifQa7(hd.c, { ...s0, lkTap: {} }, 2, true), "クラッシュ“覇道”：破壊された時はバトルゾーンでの最後の状態（タップ）を見る（Q&A 2019.7.2）");
  const { exlLeaveSteps } = await import("../src/effects.js");
  const sc = (exlLeaveSteps(card("勝次逆夢 スコラッシュ“覇嵐”")) || [])[0] || {};
  ok(sc.c && sc.c.noX && Q.ifQa7(sc.c, s0, 1, true) && !Q.ifQa7(sc.c, { ...s0, inXT: 3 }, 1, true) && !Q.ifQa7(sc.c, { ...s0, cards: { 1: {} } }, 1, true), "スコラッシュ“覇嵐”：タップしていて、追加ターン中でなければ追加ターン");
  const dg = st("ディスタス・ゲート", "spell")[0] || {};
  const nv = st("ノヴァルチャ・ハレイズ", "spell").find((y) => y.k === "pick") || {};
  ok(dg.sumMax === 7 && dg.f && dg.f.word === "ディスタス" && nv.sumMax === 4 && nv.f.type === "クリーチャー", "コストの合計がN以下になるように出す：上限と種類を読む（ディスタス・ゲート・ノヴァルチャ・ハレイズ）");
  const { allyAtkWatchers } = await import("../src/effects.js");
  const gp = ((allyAtkWatchers(card("爆龍羅王 ゴリナボルト"))[0] || {}).steps || [])[1] || {};
  const y = Q.qa7AtkDyn(gp, { cards: { 5: { n: "a", c: { k: "6" } } } }, { by: { id: 5 } }, (c) => +c.k);
  ok(gp.f && gp.f.qa7Atk && y && y.f.max === 5 && !y.f.qa7Atk, "ゴリナボルト：攻撃しているクリーチャーよりコストが小さいクリーチャー");
  const gu = st("覇王になる男 ググッピー", "creature");
  const by = st("歓扉逆夢 バイギャラドスツ", "creature");
  ok(gu.length === 1 && /山札の上か下/.test(gu[0].text) && by[0].k === "draw" && by[1].k === "oact", "相手の〜を選ぶ。相手は〜：1つの相手への効果にまとめる／カードを引き、相手の〜：引く手順を分ける");
  const sd = JSON.stringify(st("闘帝合体 サンダイテイオー", "creature"));
  ok(/"oact"[^}]*"to":"mana"/.test(sd), "サンダイテイオー：「1対選び」は「1体選び」として読む");
  const gh = entryMetas(card("自然の四君子 ガイアハザード"))[0];
  ok(gh && gh.manaMore && Q.qa7ManaMore(gh, 6, 5) && !Q.qa7ManaMore(gh, 5, 5), "ガイアハザード：自分のマナが相手より多い時だけ、出るクリーチャーをマナへ");
  const lk = { z: { look: [9], deck: [8] }, cards: { 9: { up: true } }, lookFrom: "deck" };
  const sv7 = Q.extra_qa7("いずれかのシールドゾーンにある表向きのカードを1枚選び、持ち主の墓地に置く。") || [];
  const km7 = Q.extra_qa7("自分のシールドゾーンにある表向きのカードを1枚、裏向きにする。") || [];
  ok(sv7[0] && sv7[0].from === "shield" && sv7[0].upOnly && sv7[0].to === "grave" && km7[0] && km7[0].to === "flip" && km7[0].upOnly, "煌龍 サッヴァーク：離れるかわりに表向きのシールドを墓地へ（払う手順として読む）／カクメイジン：裏向きにする");
  const ut = { z: { shield: [1, 2] }, cards: { 1: { up: true, under: [3, 4], sh0: 1 }, 2: {}, 3: { up: false }, 4: { up: false } } };
  Q.qa7UpTop(ut, 1);
  ok(JSON.stringify(ut.z.shield) === "[3,1,2]" && JSON.stringify(ut.cards[3].under) === "[4]" && !ut.cards[1].under.length, "束の一番上の表向きのカードだけ墓地へ（下のカードはシールドに残る）");
  ok(Q.qa7LookLeft([{ k: "look" }], lk) && (Q.qa7LookBack(lk), lk.z.deck[0] === 9 && !lk.z.look.length && lk.cards[9].up === false), "キング・マニフェスト：効果の終わりに、残った表向きのカードは山札の上に戻す（Q&A 2020.6.26）");
}
// 照合8（担当 qa8）
{
  const Q = await import("../src/fx/qa8.js");
  const Q7 = await import("../src/fx/qa7.js");
  const sv = { z: { shield: [1, 2] }, cards: { 1: { up: true, under: [3], sh0: 1 }, 2: {}, 3: { up: false } } };
  const b0 = Q.qa8PayCount(sv, "shield", true);
  Q7.qa7UpTop(sv, 1);
  sv.z.shield = sv.z.shield.filter((x) => x !== 1);
  const fl = { z: { shield: [5] }, cards: { 5: { up: true } } };
  const f0 = Q.qa8PayCount(fl, "shield", true);
  fl.cards[5].up = false;
  const ord = (n, m) => ((effectsOf(card(n), m) || {}).steps || []);
  const toy = ord("TOYザマス", "creature"), cy = ord("サイバー・ハンド", "spell"), bk = ord("雪精 バケラッタ", "creature");
  ok(cy.length === 2 && cy[0].k === "oact" && cy[0].to === "deck" && cy[0].shuf && cy[0].tapf === "untapped" && cy[1].special === "h3", "サイバー・ハンド：選んだ側が山札に加えてシャッフルし（照合9で自動に）、そのあと相手の画面で「カードを1枚引いてもよい」（順番どおり）");
  const ys = ord("ヤバスギル・ラップ", "spell");
  ok(toy.length === 2 && toy[0].k === "oact" && toy[0].zone === "shield" && toy[0].bottom && (toy[1].special === "h3" || (toy[1].k === "oact" && toy[1].who === "top" && toy[1].to === "shield")) && !bk.some((x) => x.k === "opp") && ys[0].k === "oact" && ys[1].k === "modes" && /【OCH:0】/.test(ys[1].text) /* 391：相手が決める選択は相手に選ばせる（oppchoose） */, "「相手の〜を1つ選ぶ。相手はそれを〜に置く」は選んだ側が動かす（TOYザマス・雪精 バケラッタ）。「相手は〜してもよい」は相手が決めるので依頼のまま（ヤバスギル・ラップ）");
  const lb = Q.qa8AllLabel({ cards: { 1: { n: "A" }, 2: { n: "B" } } }, [1, 2], "battle", "grave", (z) => ({ battle: "バトルゾーン", grave: "墓地", hand: "手札", deck: "山札の下" })[z], "灼熱波");
  const lh = Q.qa8AllLabel({ cards: { 1: { n: "A" } } }, [1], "hand", "deck", (z) => ({ hand: "手札", deck: "山札の下" })[z], "X");
  ok(lb === "相手の《灼熱波》の効果：《A》《B》をバトルゾーンから墓地へ" && lh === "相手の《X》の効果：1枚を手札から山札の下へ", "相手の「自身の〜をすべて」：ログに効果の名前と見えるカードの名前（手札→山札は名前を出さない）");
  const wh = ord("極魔王殿 ウェルカム・ヘル", "end"), je = ord("無限銀河ジ・エンド・オブ・ユニバース", "attack");
  const jeI = je.findIndex((x) => x.k === "pick");
  ok(Q.qa8Short(wh[0], [1, 2, 3], wh[1]) && !Q.qa8Short(wh[0], [1, 2, 3, 4], wh[1]) && !Q.qa8Short({ ...wh[0], upTo: true }, [1], wh[1]) && jeI >= 0 && Q.qa8Short(je[jeI], [1, 2], je[jeI + 1]), "「N体〜してもよい。そうしたら」はN体そろう時だけ（ウェルカム・ヘル：3体では龍解できない／ジ・エンド・オブ・ユニバース：10枚そろわなければ勝てない）");
  const am = ord("神歌の歌姫 アマテラス・キリコ", "attack");
  ok(am[0] && am[0].k === "all" && am[0].f.other && am[1] && am[1].k === "shuffle" && am[2] && am[2].k === "look", "アマテラス・キリコ：他のクリーチャーを山札に加えてシャッフルしてから10枚を見る（前はシャッフルせず、戻したクリーチャーを見ていた）");
  const mel = ord("メルニアの虹勲章", "creature"), gin = ord("銀河の伝説", "spell").concat(ord("アクア・ディープス", "creature"));
  ok(mel[0] && mel[0].k === "draw" && mel[0].per && mel[0].per.s6 && mel[0].per.s6.side === "opp" && mel[0].per.s6.zone === "hand" && mel[1] && (mel[1].k === "manual" || (mel[1].k === "pick" && mel[1].dynN && mel[1].dynN.drawn && mel[1].dynN.d === -1)) && !gin.some((x) => x.k === "opp"), "「相手の〜1体（1枚）につき、カードを1枚引く」は自分が引く（相手の盤面で数える。前は相手への依頼になっていた：メルニアの虹勲章・アクア・ディープスなど6枚）");
  const ym = ord("ヤミノ・ストライク SP", "creature");
  ok(ym.length === 1 && ym[0].k === "oact" && ym[0].to === "tmp" && /^可能なら攻撃する（/.test(ym[0].text), "「相手のクリーチャーを1体選ぶ。」と「次の相手のターン、そのクリーチャーは〜」を1つにまとめ、相手の画面で「可能なら攻撃する」を付ける（ヤミノ・ストライク SP。担当 相手に頼む2で自動に）");
  ok(b0 - Q.qa8PayCount(sv, "shield", true) >= 1 && f0 - Q.qa8PayCount(fl, "shield", true) >= 1 && Q.qa8PayCount(sv, "shield", false) === 2, "煌龍 サッヴァーク：束の一番上の表向きのカードを墓地へ置いて払った時も、払えたとして残る（シールドの数は減らない）／カクメイジン：裏向きにして払う");
}
// 照合9（担当 qa9）
{
  const ord = (n, m) => ((effectsOf(card(n), m) || {}).steps || []);
  const gu = ord("覇王になる男 ググッピー", "creature"), tz = ord("アクア・ツヴァイソード", "creature");
  ok(gu.length === 1 && gu[0].k === "oact" && gu[0].special === "c7" && gu[0].rop === "topbot" && tz[0] && tz[0].rop === "topbot" && tz[0].f.type === "クリーチャー", "「相手の〜を1つ選ぶ。相手はそれを山札の上か下に置く」：選んだ側は対象だけ選び、上か下かは選ばれた側の画面で選ぶ（ググッピー・アクア・ツヴァイソード）");
  const bj = ord("超竜バジュラ", "attack"), ro = ord("超神羅ロマノフカイザー・NEX", "creature"), bs = ord("バジュラ・ザ・スター", "attack"), sh = ord("シェル・フォートレス", "creature");
  ok(bj[0] && bj[0].k === "oact" && bj[0].zone === "mana" && bj[0].to === "grave" && bj[0].n === 2 && bj[0].upTo && ro[1] && ro[1].k === "oact" && ro[1].zone === "mana" && !ro[1].upTo && bs[0] && bs[0].may && sh[0] && sh[0].zone === "mana", "相手のマナゾーンのカードを選んで墓地へ：選んだ側が動かす（超竜バジュラ・ロマノフカイザー・NEX・バジュラ・ザ・スター・シェル・フォートレス）");
  const zg = ord("卍堕呪 ゾグジグス", "spell"), ad = ord("死神アトミック・デストロイヤー", "spell"), rr = ord("邪眼破壊神R・R・R", "attack");
  ok(zg[1] && zg[1].k === "draw" && zg[1].per === "movedCards" && zg[2] && zg[2].k === "oact" && zg[2].dynN === "movedCards" && zg[2].to === "hand" && ad[1] && ad[1].who === "opp" && ad[1].dynN === "movedCards" && rr[0] && rr[0].who === "rand" && rr[0].dynN === "cards", "「そのクリーチャーに含まれるカード1枚につき」：引く枚数・戻す数を選んだクリーチャーのカードの数で数える（ゾグジグス：公式Q&A 2019.7.2・アトミック・デストロイヤー・R・R・R）");
  const tx9 = ord("テキサス・ストーム", "spell"), gz = ord("黒神龍ギザバッカル", "bwin");
  ok(tx9[2] && tx9[2].k === "oact" && tx9[2].zone === "shield" && tx9[2].brk && gz[1] && gz[1].brk, "「このクリーチャーは相手のシールドを1枚ブレイクする」は相手のシールドを選んでブレイク（テキサス・ストーム・黒神龍ギザバッカル）");
  const ag = ord("天聖王儀 アルカディア・グローリー", "spell"), sg = ord("「無情」の極 シャングリラ", "attack");
  ok(ag.some((x) => x.k === "oact" && x.to === "shield" && x.faceUp) && sg[1] && sg[1].k === "oact" && sg[1].shuf && sg[1].ifPrev, "表向きにシールド化（アルカディア・グローリー）・山札に加えてシャッフル（シャングリラ）は選んだ側が動かす");
  const bb = ord("超次元ブラックブルー・ホール", "spell"), bm = ord("バロメアレディの黒像", "creature"), ft = ord("超球の超人／父なるタッチダウン", "spell"), hs = ord("母なる聖地", "spell"), gd = ord("ギガンデュラ", "creature");
  ok(bb.filter((x) => x.k === "opp").length <= 1 && bb.some((x) => x.k === "oact" && /^可能なら攻撃する（/.test(x.text || "")) && bm[0].k === "oact" && bm[0].to === "none" && bm[1].f.dyn.cnt.qa4 === "oCost" && ft[1].f.dyn.add === -1 && !(hs[1].f.dyn && hs[1].f.dyn.cnt && hs[1].f.dyn.cnt.qa4) && gd[0].k === "oact" && gd[0].to === "mana" && gd[1].ifPrev, "「相手のクリーチャーを1体選ぶ。」と続く依頼は1つに（ブラックブルー・ホール）。選んだ相手のクリーチャーのコストで出す（バロメアレディの黒像・父なるタッチダウン。母なる聖地は自分のクリーチャー）。手で処理の依頼のあとの「そうした場合」は依頼のまま（ギガンデュラ）");
}
if (import.meta.url === `file://${process.argv[1]}`) { console.log(fail ? `NG ${fail}` : "ALL OK"); process.exit(fail ? 1 : 0); }
