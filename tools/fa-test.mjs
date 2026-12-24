// 全カード点検 fa（12-24）のテスト（node tools/fa-test.mjs）
import fs from "node:fs";
import { condOkFa, civMatchFa, splitsFa, faRun, faAnsRecv, faAnsTake, hyperCastFa, manaAllFa, selfCostFa, oppAtkCastFa, tmpPreBreakFa, oppShLeaveFa, lastShieldFa, tmpKwFa, faShowRecv } from "../src/fx/fa.js";
import { s1Watchers } from "../src/fx/s1.js";
import { godLinkA16 } from "../src/fx/a16.js";
import { s4BreakTo } from "../src/fx/s4.js";
import { s5Watchers } from "../src/fx/s5.js";
import { altCostE, selfStrigCond } from "../src/fx/e.js";
import { effectsOf, selfShieldWatchers, parseIf, exlLeaveSteps, parseBody, matchFilter } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c || c.n !== n) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (n, m) => ((effectsOf(typeof n === "string" ? F(n) : n, m) || {}).steps || []);
const J = (x) => JSON.stringify(x);

// ---- A1-01 ----
try { const s = st("翔竜提督アークピッチ", "creature").filter((x) => x.k === "pick"); ok(s.length === 2 && s[0].f.word === "ドラゴン" && s[1].f.word === "フェニックス" && s[1].may, "アークピッチ：ドラゴン1枚とフェニックス1枚"); } catch (e) { ok(false, "例外：19行目 " + e.message); }
try { const s = st("蒼狼設計図", "spell").filter((x) => x.k === "pick"); ok(s.length === 2 && s[1].f.notType === "クリーチャー", "蒼狼設計図：クリーチャーではないカードも1枚"); } catch (e) { ok(false, "例外：20行目 " + e.message); }
ok(civMatchFa([["光", "水"], ["光"], ["水"]]) === 2 && civMatchFa([["光", "水"], ["光"], ["闇", "水"]]) === 3 && civMatchFa([[], ["無色"]]) === 0, "各文明1枚ずつ：重ならない割り当て");
ok(/pcL\(\[\.\.\.fx\.sel, i\]\)/.test(src) && /x\.perCiv \? fx\.sel\.length === lim/.test(src), "メガ・マナロック：選ぶ画面で文明が重ならない");
ok(st("邪竜 ロースト＝フォース", "attack")[0].f.type === undefined, "ロースト＝フォース：エレメント（クリーチャーに限らない）");
try { const s = st("ガルド・ライフ", "spell"); ok(s[0].k === "modes" && s[0].options[1].steps[0].k === "oact" && s[1].k === "top", "ガルド・ライフ：相手のクリーチャーも選べる"); } catch (e) { ok(false, "例外：24行目 " + e.message); }
ok(st("次元戴冠プリンプリン", "creature")[1].f.anyF.length === 3, "プリンプリン：クリーチャー・デュエリスト・《ホール》のどれか");
ok(s1Watchers(F("土神 クサビラガミ")).some((d) => d.ev === "untap" && d.atStart), "クサビラガミ：自分のターンのはじめにアンタップした時");
ok(["～飛び立て！提督よ～", "アクア・スティール", "破城の槌"].every((n) => s1Watchers(F(n)).some((d) => d.ev === "untap") && st(n, "creature").length), "出た時またはアンタップした時");
ok(s1Watchers(F("魔誕妖クズトレイン")).some((d) => d.ev === "gleave" && d.once), "クズトレイン：各ターンはじめて墓地からカードが離れた時");
try { const s = st("超暴淵 ボウダン＝ロウ", "attack"); ok(s.length === 3 && s[0].c.atkTgt === "player" && s[1].ig === s[0].g && s[2].ig === s[0].g, "ボウダン＝ロウ：相手プレイヤーを攻撃する時だけ（後半も）"); } catch (e) { ok(false, "例外：29行目 " + e.message); }
try { const s = st("五輪の従者 呼勇気／「名誉ある勝利を！」", "spell"); ok(s.length === 3 && !s[0].c.neg && s[1].f.pmax === 5000 && s[2].og === s[0].g && s[2].f.pmax === 3000, "「名誉ある勝利を！」：かわりに"); } catch (e) { ok(false, "例外：30行目 " + e.message); }
try { const m = st("弐闘路と轟点火の決断", "spell")[0]; ok(m.alt && m.alt.n === 3 && !m.alt.rep, "弐闘路：D・D・Dならすべてを1回ずつ"); ok(st("グランメゾン・ドゥ・メイ様の日常", "spell")[0].alt.n === 2, "メイ様の日常：両方を選んでもよい"); } catch (e) { ok(false, "例外：31行目 " + e.message); }
try { const c = parseIf("自分のエレメントにすべての文明が揃って"); const env = (cv) => ({ s0: { z: { battle: ["a"] }, cards: { a: { up: true, c: { c: cv } } } }, civsOf: (x) => x.c }); ok(c.fa === "allCiv" && condOkFa(c, env(["光", "水", "闇", "火", "自然"])) && !condOkFa(c, env(["光"])), "5文明の決断：すべての文明が揃っていれば"); } catch (e) { ok(false, "例外：32行目 " + e.message); }
try { const c = parseIf(selfStrigCond(F("百威と族絆の決断"))); ok(c.fa === "oppOverMana" && condOkFa(c, { os: { mana: [1, 2], battle: [{ n: "x" }] }, oppCard: () => ({ k: "3" }), costOf: (x) => +x.k }), "百威と族絆：シールドのS・トリガーの条件"); } catch (e) { ok(false, "例外：33行目 " + e.message); }
try { const s = st("鬼人形ブソウ＆ボーグ／ヒーハー・ブースト", "spell")[0]; ok(s.k === "oact" && (s.dynPow.per === "fc:oppHyper" || s.dynPow.per.opp === "hz") && s.dynPow.n === -1000, "ヒーハー・ブースト：相手の超次元ゾーンの枚数"); } catch (e) { ok(false, "例外：34行目 " + e.message); }
try { const s = st("ボルシャック・セブンス／インビンシブル・サンバースト", "spell")[2]; ok(s.k === "oact" && s.who === "all" && /movedPow/.test(JSON.stringify(s.f.dyn.cnt)) && s.f.dyn.add === -1, "インビンシブル・サンバースト：パワーが小さい相手をすべて破壊"); } catch (e) { ok(false, "例外：35行目 " + e.message); }
try { const s = st("地封院ギャイ", "creature"); ok(s[1].f.word === "ドラゴン" && s[2].tap, "ギャイ：ドラゴン・クリーチャーだけ・残りはタップして"); } catch (e) { ok(false, "例外：36行目 " + e.message); }
ok(st("シダン教皇 バラモン／「我が言葉のみを信じるのだ！」", "spell")[1].down, "バラモンの呪文側：裏向きのまま");
ok(st("「戦鬼」の頂天 ベートーベン", "creature")[2].down, "ベートーベン：残りを裏向きに");
ok(st("火神 アポフィス", "start").some((x) => x.k === "eot" && x.to === "grave"), "アポフィス：ターンの終わりに破壊");
ok(st("完全熱血革命", "spell").some((x) => x.op === "luT"), "完全熱血革命：攻撃誘導");
ok(altCostE(F("鬼火と魍魎の決断")).kind === "shpay", "鬼火と魍魎：シールドを墓地に置いて唱える");
ok(st("ミノガミ＆オウ禍武斗／T.2.D.", "creature").some((x) => x.op === "omanacast") && st("ミノガミ＆オウ禍武斗／T.2.D.", "spell").filter((x) => x.k === "pick").length === 2, "ミノガミ：相手のマナゾーンの呪文・T.2.D.は1枚につき");
ok(st("天罪堕将 アルカクラウン", "creature")[1].difCiv && st("天罪堕将 アルカクラウン", "creature")[1].n === 5, "アルカクラウン：各文明1体ずつ");
ok(selfShieldWatchers(F("輝晶 エヴァ-3")).length === 1 && st("輝晶 エヴァ-3", "creature").length === 1, "エヴァ-3：表向きでシールドゾーンに置かれた時も");
ok(st("光器アメリア", "creature")[1].steps.length === 2, "アメリア：後で加えるシールドのS・トリガーは使えない");
ok(/mDDD/.test(src), "心転地と透幻郷：マナゾーンからのD・D・D");

// ---- A1-02 ----
const K = (n, m) => st(n, m).map((x) => x.k + (x.op ? ":" + x.op : "")).join(",");
const noManual = (n, m) => { const s = st(n, m); ok(s.length && !/"k":"(?:manual|opp)"/.test(J(s)), `${n}（${m}）：手作業が残っている ${K(n, m)}`); };
for (const [n, m] of [["アカシック・A／「アサルト！やっちまいな！」", "spell"], ["アカシック・C／「叩き潰すのよ、クラッシュ！」", "spell"], ["アドレック・ワークマン／バイス・スクラッパー", "spell"], ["Q.Q.QX.／終葬 5.S.D.", "spell"], ["ドンドン選べナウ", "spell"], ["東大センセー", "creature"], ["チョウハツ・チュリス／ロンゲスト・ウェイ", "spell"], ["ティアンゴ・ハーミィ／ティアビタンG", "spell"], ["アカシシーマ／レッド・アグラフ", "spell"], ["百全の備え 品紅／モモンド・コール", "spell"], ["アクア・バッド／バッド・フラッド", "spell"], ["天地命動 バラギアラ／天上天下輪廻独尊", "spell"], ["侵略者 ランドショルド", "creature"], ["熱血姫様プリン／狩人秘伝ハンター・ファイア", "spell"], ["凶鬼29号 ゾットバ／ゾットバ・ネッセンス", "spell"], ["鬼姫セッカ／鬼奥義 セッカギリ", "spell"], ["邪精 カラカサ＝スイング／巨打傘打", "spell"], ["S級宇宙 νアダムスキー／スペース・ウィズイン", "spell"], ["深淵の螺穿 ラゼル＝ズバイラル", "tapped"], ["深淵の螺穿 ラゼル＝ズバイラル", "leave"]]) noManual(n, m);
try { const s = st("魔神頂上 “密愛流”9th／「パーフェクト！パーフェクト!!」", "spell"); ok(s[1].n === 4 && s[2].og === s[0].g && s[2].n === 2, "密愛流9th：墓地の呪文が4枚以上なら4体まで"); } catch (e) { ok(false, "例外：52行目 " + e.message); }
try { const s = st("頂上龍覇 サソリス2nd／「ナチュラル、タイマン！」", "spell"); ok(s[0].c.neg && s[1].n === 99 && s[3].n === 99 && s[5].k === "modes", "サソリス2nd：シールドが0なら好きな数"); } catch (e) { ok(false, "例外：53行目 " + e.message); }
try { const s = st("轟炎の竜皇 ボルシャック・カイザー", "attack"); ok(s[0].k === "if" && s[0].c.n === 5 && s[1].ig, "ボルシャック・カイザー：シビルカウント5の条件"); } catch (e) { ok(false, "例外：54行目 " + e.message); }
try { const s = st("輝跡！シャイニングロード・マンティス／輝跡の大地", "spell"); ok(s[1].c.movedW === "クリーチャー" && s[2].fighter, "輝跡の大地：クリーチャーならバトル"); } catch (e) { ok(false, "例外：55行目 " + e.message); }
try { const s = st("極限邪神M・ロマノフ", "attack"); ok(s[1].from === "grave" && s[1].onlyMoved && s[1].to === "cast", "極限邪神M・ロマノフ：墓地に置いた呪文を唱える"); } catch (e) { ok(false, "例外：56行目 " + e.message); }
try { const s = st("超無限神星アポロヌス・アガペリオス", "attack").filter((x) => x.k === "if").map((x) => x.c.movedMin); ok(J(s) === "[9,6,3]", "アガペリオス：墓地に置いたドラゴンの枚数で9・6・3"); } catch (e) { ok(false, "例外：57行目 " + e.message); }
try { const s = st("瞬閃と疾駆と双撃の決断", "spell")[0].options[2].steps; ok(s[0].k === "pick" && s[1].k === "afteratk", "瞬閃と疾駆：アンタップするクリーチャーを選ぶ"); } catch (e) { ok(false, "例外：58行目 " + e.message); }
for (const n of ["「愛と」「勇気で」「「勝負を決める！」」", "調律師ピーカプ／♪音速で 本番中に チューニング"]) ok(st(n, "spell").some((x) => x.k === "afteratk"), `${n}：最初の攻撃の終わりにアンタップ`);
ok(st("芸魔獅子 レオジンロ／♪限りなく 透明に近い このワタシ", "spell").some((x) => (x.kws || []).includes("ブロックされない")), "レオジンロ：ブロックされない");
ok(st("邪闘魔縛 ウェロマノフ＝ルキウス B", "tapped").length === 2 && exlLeaveSteps(F("邪闘魔縛 ウェロマノフ＝ルキウス B")).length === 2, "ウェロマノフ：タップした時・EXライフのシールドが離れた時");
for (const [n, m] of [["ミラクルとミステリーの扉", "spell"], ["神歌と繚嵐の扉", "spell"], ["【問3】ジーン⤴", "creature"], ["テンマ・ジャオー／モメッティ・アサーチ", "creature"], ["禁断のドキンダム", "leave"], ["「十尾」の頂 バック・トゥ・ザ・オレ", "creature"]]) ok(/faAsk/.test(K(n, m)) && st(n, m).some((x) => x.faAns), `${n}：相手が選ぶ`);
ok(splitsFa(5).length === 15 && splitsFa(4).length === 7 && splitsFa(5).every((a) => a.length < 3), "5枚を2つの束に分ける分け方");
{ // 相手の画面で選んだ答えが、番号からカードに戻る
  const sent = []; const api = { vs: true, s0: { z: { look: ["a", "b"], shield: [], grave: [] }, cards: { a: { n: "A", c: {} }, b: { n: "B", c: {} } } }, matchFilter: () => true, insert: (x) => { sent.push(x); return []; } };
  faRun({ op: "faAsk", from: "look", f: {}, text: "選ぶ" }, api, () => {}); faAnsRecv({ ans: 1 });
  ok(sent[0][0].who === "opp" && sent[0][0].steps[0].options.length === 2 && faAnsTake() === "b" && faAnsTake() == null, "相手の選択：答えの受け取り");
  faRun({ op: "faAsk", from: "grave", inv: true, text: "選ぶ" }, { ...api, cur: { moved: ["a"] }, s0: { ...api.s0, z: { ...api.s0.z, grave: ["a"] } } }, () => {}); ok(faAnsTake() === "none", "バック・トゥ・ザ・オレ：1枚だけなら唱えられない");
}
ok(hyperCastFa(F("フューチャー・スクラッパー")).cost === 6 && st("フューチャー・スクラッパー", "spell").some((x) => x.handOnly), "フューチャー・スクラッパー：超次元ゾーンから唱える");
try { const mt = (w, c) => (c.r || []).includes(w.replace("・クリーチャー", "")); ok(manaAllFa(F("ジョー星・チャージャー"), { r: ["ジョーカーズ"] }, "creature", mt) && !manaAllFa(F("ジョー星・チャージャー"), { r: ["ハンター"] }, "creature", mt), "ジョー星：ジョーカーズの召喚だけ、すべての文明"); } catch (e) { ok(false, "例外：71行目 " + e.message); }
for (const n of ["ロスト・チョイス", "熱線と照射の決断", "天頂開戦ゼニス"]) ok(selfCostFa(F(n)), `${n}：コストの軽減`);
for (const [n, m] of [["オカルト・チューナー", "tapped"], ["光神龍アヴァタール", "tapped"], ["神業の精霊ムルジム", "destroy"]]) noManual(n, m);

// ---- A1-03 ----
for (const [n, m] of [["ボンバーの伝説", "spell"], ["ドンド・ラフーイ／ネオン・ジオング", "spell"], ["“KNG”メガヒット", "creature"], ["遣宮使 ネオンクス／ネオ・ブレイン", "creature"], ["The ジョラゴン・ガンマスター", "attack"], ["CATWAE・ネコボン", "attack"], ["キグルミ・チュリス", "attack"]]) noManual(n, m);
ok(st("ボンバーの伝説", "spell").some((x) => x.op === "later"), "ボンバーの伝説：ターンの終わりにアンタップ");
try { const s = st("ドンド・ラフーイ／ネオン・ジオング", "spell"); ok(s[1].fighter && s[2].k === "eot" && s[2].to === "mana", "ネオン・ジオング：バトルさせて、終わりにマナへ"); } catch (e) { ok(false, "例外：78行目 " + e.message); }
try { const c = parseIf("このターンの2回目以降の攻撃なら"); ok(condOkFa(c, { s0: { atkN: 2 } }) && !condOkFa(c, { s0: { atkN: 1 } }) && st("CATWAE・ネコボン", "attack")[0].c.fa === "atk2", "ネコボン：2回目以降の攻撃だけ"); } catch (e) { ok(false, "例外：79行目 " + e.message); }
ok(st("The ジョラゴン・ガンマスター", "attack")[0].c.n === 10, "ガンマスター：10枚以上の条件");
ok(st("ガチャレンジ ガチャロボ", "attack")[0].rnd, "ガチャロボ：見ないで選ぶ");
ok(oppAtkCastFa(F("ジョギライド・ファイナルフィーバー")).cond.includes("ジョギラスタ") && st("ジョギライド・ファイナルフィーバー", "spell").every((x) => x.k !== "ask"), "ジョギライド：攻撃された時に唱える・唱えた時に自分をもう一度唱えない");
ok(tmpPreBreakFa([{ id: 1, text: "このターン、そのクリーチャーの各ブレイクの前に、相手のクリーチャーを1体破壊する" }], 1)[0] === "相手のクリーチャーを1体破壊する", "Jの意志：各ブレイクの前に");
try { const w = s5Watchers(F("遣宮使 ネオンクス／ネオ・ブレイン")); ok(w.length === 1 && w[0].steps.every((x) => x.k !== "manual"), "ネオンクス：《ブレイン》の呪文を唱えた時も"); } catch (e) { ok(false, "例外：84行目 " + e.message); }
ok(st("裁キノ聖堂 ル・キャッソー", "spell").length === 0 || st("裁キノ聖堂 ル・キャッソー", "spell").every((x) => x.k !== "ask"), "ル・キャッソー：唱えた時には使わない");

// ---- A1-04 ----
for (const n of ["爆竜 NEX", "バレット・ザ・シルバー", "凶鬼22号 スパキル", "ぽぽどーどー", "「絶対の楯騎士」", "神聖櫃 シューゲイズ"]) ok(st(n, "attack").length && st(n, "creature").length, `${n}：出た時も攻撃する時も`);
ok(st("凶器の雨", "spell")[0].tapf === "untapped" && !st("凶器の雨", "spell")[0].f.word, "凶器の雨：アンタップされている");
for (const n of ["奇石マクーロ", "改速 スパナードW"]) ok((st(n, "creature")[1].f.any || []).length === 2, `${n}：どちらかを1枚`);
ok(st("暗黒貴族ウノドス・トレス", "creature").filter((x) => x.to === "battle").map((x) => x.f.max).join() === "1,2,3", "ウノドス・トレス：コスト1・2・3");
ok(J(st("赤龍喚士・ソニア", "creature")[0].f) === '{"civ":["闇","火"]}', "ソニア：闇と火のマナ");
ok(st("ミラクル・ミラダンテ", "creature").some((x) => x.k === "restrict"), "ミラクル・ミラダンテ：相手のコマンドは攻撃できない");
ok(st("リンクウッドの龍変化！", "spell").some((x) => x.k === "raceadd") && st("暴龍警報", "spell").some((x) => x.k === "raceadd" && (x.moved || x.tg)), "種族を追加する");
ok(st("王・龍覇 グレンモルト「刃」", "creature")[0].options.length === 2, "グレンモルト「刃」：どちらか");
ok(st("チャケの心意気", "spell").some((x) => x.op === "luT"), "チャケの心意気：攻撃誘導");
ok(st("ジョジョジョ・マキシマム", "spell")[1].dynPow.b === 1 && st("ジョジョジョ・マキシマム", "spell")[2].kws.length === 1, "ジョジョジョ：追加ブレイク・攻撃中の呪文");
try { const S = (n) => ({ z: { battle: ["a"], shield: [] }, cards: { a: { up: true, n, c: F(n) } } }); ok(oppShLeaveFa(S("コンゴウノ裁徒"), ["X", null], [null], parseBody).length === 1 && !oppShLeaveFa(S("コンゴウノ裁徒"), ["X", null], ["X"], parseBody).length && lastShieldFa(S("聖霊龍王 バラディオス"), parseBody).length === 1, "相手の表向きのシールド・自分の最後のシールド"); } catch (e) { ok(false, "例外：98行目 " + e.message); }
{ const g = [{ id: "g1" }]; const sent = []; const api = { vs: true, isCreature: () => true, s0: { z: { grave: ["a", "b", "c"] }, cards: { a: { n: "A", c: {} }, b: { n: "B", c: {} }, c: { n: "C", c: {} } } }, insert: (x) => { sent.push(x); return []; } }; void g;
  faRun({ op: "faJean" }, api, () => {}); faAnsRecv({ ans: 2 }); faRun(sent[0][1], api, () => {}); faAnsRecv({ ans: 1 }); faRun(sent[1][1], api, () => {}); ok(J(sent[2][0].only) === '["b","c"]', "【問3】ジーン：相手が2体選ぶ"); 
  faRun({ op: "faJean" }, api, () => {}); faAnsRecv({ ans: 0 }); faRun(sent[3][1], api, () => {}); ok(sent[4][0].k === "draw", "【問3】ジーン：選ばなければ2枚引く"); }

// ---- A1-05 ----
ok(st("爆熱 キラー・ドライブ", "spell")[0].alt.n === 2, "爆熱：多色クリーチャーがある場合は両方");
ok(godLinkA16(F("爆裂右神ストロークス")).length === 1 && godLinkA16(F("夢幻左神スクエア・プッシャー")).length === 1, "ゴッドとリンクした時も");
try { const s = st("紺碧術者 フューチャー", "attack"); ok(s[1].from === "grave" && s[1].onlyMoved, "フューチャー：墓地に置いた呪文"); } catch (e) { ok(false, "例外：106行目 " + e.message); }
ok(st("希望の絆 鬼修羅", "creature")[1].options[0].steps[0].f.vicOr === 10, "鬼修羅：VICかコスト10以上");
ok(st("天運ゼニスクラッチ", "spell")[2].to === "cast", "ゼニスクラッチ：召喚");
try { const s = st("独走状態！鬼無双・カイザー「真剣」", "attack"); ok(s[1].kws[0] === "ブロックされない" && tmpKwFa([{ id: 1, kws: s[2].kws }], 1, /シールドをブレイクする時/).length === 1 && s4BreakTo({ e: s[2].kws[0] + "。" }).to === "grave", "鬼無双：ブロックされず、シールドは墓地へ"); } catch (e) { ok(false, "例外：109行目 " + e.message); }
ok(tmpKwFa([{ id: 1, kws: st("超次元パワード・ホール", "spell")[1].kws }], 1, /^このクリーチャーは、?パワー(\d+)以下のクリーチャーにブロックされない$/)[0][1] === "3000", "パワード・ホール：パワー3000以下にブロックされない");
ok(st("大勇者「銀河の誘発」", "creature")[0].f.faUlt && matchFilter({ faUlt: true }, { t: "進化クリーチャー", e: "究極進化：進化ドラゴン1体の上に置く。" }) && !matchFilter({ faUlt: true }, F("大勇者「銀河の誘発」")), "銀河の誘発：究極進化だけ");
ok(st("ファイナル・ドッペル", "attack")[0].f.soul.length === 6, "ファイナル・ドッペル：同じソウル");
ok(st("超次元ごっつぁん・ホール", "spell").length === 1, "ごっつぁん・ホール：唱えた時には使わない行");
ok(st("スーパーハッカー サイバー・クーン", "creature")[0].exact && st("超竜G・紫電・ドラゴン", "attack")[0].exact, "ちょうど3つ選んだ時だけ");
{ const sent = []; const api = { vs: true, cur: { moved: ["a"] }, s0: { z: { hand: ["a"] }, cards: { a: { n: "A", c: {} } } }, insert: (x) => { sent.push(x); return []; } }; let out = null;
  faRun({ op: "faShow" }, api, (r, e) => (out = [r, e])); faShowRecv(out[1]); faRun({ op: "faKita" }, api, () => {}); ok(out[0] === "fashow" && sent[0][0].options[0].steps[0].id === "a", "キタロウ：見せた手札から自分が選ぶ"); }

// ---- A1-06・A1-07 ----
try { const s = st("バロン・ゴーヤマ", "creature"); ok(s[1].to === "grave" && s[2].f.word === "ワイルド・ベジーズ" && s[2].f.notName === "バロン・ゴーヤマ", "ゴーヤマ：1枚墓地へ・ワイルド・ベジーズだけ"); } catch (e) { ok(false, "例外：119行目 " + e.message); }
ok(st("無双竜機ヴァルガザーク", "attack")[2].n === 2 && st("無双竜機ヴァルガザーク", "attack")[2].to === "mana", "ヴァルガザーク：2枚マナへ");
ok(st("シースピン・クロウラー", "attack")[0].from === "mana", "シースピン・クロウラー：マナゾーンのカードをタップ");
ok(st("超神星ライラ・ボルストーム", "attack").filter((x) => x.k === "oact").length === 2, "ライラ・ボルストーム：破壊とマナも");
ok(st("無敵巨兵オメガブラックZ", "attack").filter((x) => x.k === "pick").length === 2 && st("海郷楽園 パールパーク", "spell").filter((x) => x.k === "pick").length === 2, "2種類を1枚ずつ");
ok(st("戦技の化身", "attack")[1].f.any.length === 2, "戦技の化身：クリーチャーかクロスギア");
ok(st("レジェンド・アタッカー", "spell")[0].power === 4000 && st("レジェンド・アタッカー", "spell")[1].tg === "ドラゴノイド", "レジェンド・アタッカー：+4000と種族");
ok(st("ストマック・ガーデン", "spell")[0].xAll, "ストマック・ガーデン：クロスギアも");
ok(st("アクア・ハルフォート", "creature")[2].to === "grave", "ハルフォート：それ以外は墓地");
ok(st("オーラ・ブラスター", "spell")[0].kws[0] === "パワーアタッカー+2000", "オーラ・ブラスター");
ok(st("死神ヤミノザンジ", "creature").length === 3 && st("死神ヤミノザンジ", "creature")[2].ig === st("死神ヤミノザンジ", "creature")[1].g, "ヤミノザンジ：もう1回");
ok(st("豪勇者「猛攻の面」", "attack")[0].dblAll === 1 && st("アセビ with 9OD-2", "creature")[0].dblAll === 1, "全体のパワーを2倍");
try { const f = st("アメノン", "creature")[1].f; ok(matchFilter(f, { t: "呪文", e: "" }) && matchFilter(f, { t: "クリーチャー", e: "ブロッカー" }) && !matchFilter(f, { t: "クリーチャー", e: "" }), "アメノン：呪文かブロッカー"); } catch (e) { ok(false, "例外：131行目 " + e.message); }
ok(st("魔鳥機フェニコーラー", "creature").some((x) => x.k === "shuffle"), "フェニコーラー：残りを戻してシャッフル");
ok(st("ポチザウルス", "creature")[0].op === "faRand" && st("光神龍アルティメス", "creature")[0].op === "faRand", "ランダムに1つ");
try { const f = st("スピリチュアルスター・ドラゴン", "creature")[0].f; ok(f.faEvoFrom === "ドラゴン" && matchFilter(f, { t: "進化クリーチャー", e: "進化：自分のアーマード・ドラゴン1体の上に置く。" }) && !matchFilter(f, { t: "進化クリーチャー", e: "進化：自分のヒューマノイド1体の上に置く。" }), "スピリチュアルスター：ドラゴンから進化"); } catch (e) { ok(false, "例外：134行目 " + e.message); }
ok(st("失われし鎧亜の秘術", "spell")[0].op === "faOppModes" && st("失われし鎧亜の秘術", "spell")[0].options.length === 5, "鎧亜の秘術：相手が文明を選ぶ");
ok(st("葬爪人形ザビ・カペラ", "creature")[2].shuffle, "残りをランダムな順番で");
ok(st("神歌の天后 ヘブンズ・キリコ", "attack")[0].c.cx.once, "ヘブンズ・キリコ：各ターン1回");
for (const n of ["龍装の調べ 初不／ホーリー・スパーク", "ナ・チュラルゴ・デンジャー／ナチュラル・トラップ", "龍装車 マグマジゴク／地獄スクラッパー"]) { const w = s5Watchers(F(n)); ok(w.length === 1 && w[0].steps.length && w[0].steps.every((x) => x.k !== "manual"), `${n}：名前の呪文を唱えた時も`); }

console.log(ng ? `NG ${ng}件` : "OK fa-test");
if (ng) process.exit(1);
