// 中途半端の点検 1 のテスト（node tools/p1-test.mjs）
import { untapCapP1, atkTimeRulesP1, gsBanP1, dynRulesP1, rwRuleP1, brkOneP1, teamAtkBanP1, teamWinP1, teamWinLineP1 } from "../src/fx/p1.js";
import { restrictRules, parseFilter, matchFilter } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const e = (n) => findCard(n).e;
ok(untapCapP1(e("停滞の信者 ブリトニー・ステイシス")) === 1, "ブリトニー・ステイシス：1体しかアンタップできない");
ok(untapCapP1(e("無量大龍 トゥリナーツァッチ")) === 1, "トゥリナーツァッチ：1体");
ok(untapCapP1(e("音奏 サプラクション"), { grN: 2 }) === null && untapCapP1(e("音奏 サプラクション"), { grN: 3 }) === 2, "サプラクション：GR3体以上で2体まで");
ok(untapCapP1(e("聖霊龍王 スタルリード"), { shieldN: 3 }) === null && untapCapP1(e("聖霊龍王 スタルリード"), { shieldN: 2 }) === 1, "スタルリード：革命2");
ok(untapCapP1(e("ボルシャック・ドラゴン")) === null, "関係ないカード");
ok(JSON.stringify(atkTimeRulesP1(findCard("暴突の虹幻"))) === '["相手は呪文を唱えられない"]', "暴突の虹幻：攻撃中は呪文を唱えられない");
ok(JSON.stringify(atkTimeRulesP1(findCard("祝え！冥帝王 ダイジュ・ディダノス"))) === '["相手はクリーチャーを出せない"]', "ダイジュ・ディダノス：攻撃中は出せない");
ok(JSON.stringify(atkTimeRulesP1(findCard("夢の弾丸 ジョリー・ザ・ジョニー"), [5, 3, 5])) === '["相手はコスト5のクリーチャーを召喚できない","相手はコスト3のクリーチャーを召喚できない"]', "ジョリー・ザ・ジョニー：自分のクリーチャーと同じコスト");
ok(["最終勝首領 カツマスター", "轟速 ザ・リフル", "覇帝なき侵略 レッドゾーンF"].every((n) => gsBanP1(findCard(n))) && !gsBanP1(findCard("ボルシャック・ドラゴン")), "攻撃中のG・ストライク禁止");
const pr = (n) => (findCard(n).e.normalize("NFKC").split("\n").find((l) => /唱え/.test(l)) || "").replace(/。$/, "");
ok(JSON.stringify(dynRulesP1(pr("海龍神クリスド"), { opp: { handN: 4 } })) === '["相手はコスト3以下の呪文を唱えられない"]', "クリスド：手札4枚→コスト3以下");
ok(JSON.stringify(dynRulesP1(pr("蠅の王 クリス＝タブラ＝ラーサ"), { opp: { manaDown: 0 } })) === "[]", "タブラ＝ラーサ：裏向き0枚→止めない");
ok(JSON.stringify(dynRulesP1(pr("外道秘宝ラングル"), { me: { graveSpells: [{ n: "A", civs: ["光"] }, { n: "B", civs: ["火"] }] } })) === '["相手は《A》という名前の呪文を唱えられない"]', "ラングル：墓地の光・自然の呪文の名前");
ok(JSON.stringify(dynRulesP1(pr("超電磁マクスウェル Z"), { me: { graveSpells: [{ n: "A", civs: ["水", "闇"] }] } })) === '["相手は水の呪文を唱えられない","相手は闇の呪文を唱えられない"]', "マクスウェル Z：墓地の呪文の文明");
for (const [t, w] of [["相手は、コストを払わずに呪文を唱えられない", "free"], ["相手は自身のクリーチャーを各ターン2体しかバトルゾーンに出せない", "limit"], ["相手は、自身のターンに1回までしか呪文を唱えられない", "ownTurn"], ["相手は、自身のターン中、召喚以外の方法でクリーチャーを出せない", "exec"], ["各プレイヤーは超次元ゾーンからバトルゾーンにカードを出せない", "hyper"]]) ok(JSON.stringify(restrictRules(t)).includes(w), `restrictRules が読む：${t}`);
ok(brkOneP1(findCard("光神龍ラル・アブゾーバー")) && brkOneP1(findCard("我竜塔最高層 ローズ・キャッスル")) && !brkOneP1(findCard("ボルシャック・ドラゴン")), "1回に1つしかブレイクできない");
ok(JSON.stringify(restrictRules(dynRulesP1(findCard("A.Q.C").e.normalize("NFKC").split("\n").find((l) => /出せない/.test(l)).replace(/。$/, ""), { me: { upShieldCres: ["X"] } })[0])).includes("X"), "A.Q.C：表向きのシールドのクリーチャーと同じ名前");
ok(dynRulesP1("相手は自身の超次元ゾーンからクリーチャーを出せず、自身の超次元ゾーンにあるクリーチャーと同じ名前のクリーチャーを出せない", { me: { hyperNames: ["Y"] } }).flatMap((t) => restrictRules(t)).length === 2, "デコローズ：超次元から出せない＋同じ名前");
{ const hy = findCard("審絆の勇み 陽彩"); const fs = findCard("FORBIDDEN STAR ～世界最後の日～");
  ok((teamAtkBanP1(findCard("ボルシャック・ドラゴン"), [hy]) || {}).player === true && !teamAtkBanP1({ n: "x", k: "7", r: [] }, [hy]), "陽彩：コスト6以下は相手プレイヤーを攻撃できない");
  ok(!!fs && teamAtkBanP1(findCard("ボルシャック・ドラゴン"), [fs]) && !teamAtkBanP1({ n: "禁断機関 x", k: "5", r: [] }, [fs]) && !teamAtkBanP1({ n: "y", k: "5", r: ["ドラゴン・コマンド"] }, [fs]), "FORBIDDEN STAR：コマンド・イニシャルズ・《禁断》だけ攻撃できる"); }
{ const fits = (w, c) => matchFilter(parseFilter(w), c, "battle");
  const nv = findCard("天命讃華 ネバーラスト"), lf = findCard("天運の覚醒者ライトニング・ファイブスター"), ri = findCard("真実の名 リアーナ・グローリー"), vi = findCard("D2J2 ヴィスエンマ");
  const light = { n: "光の子", t: "クリーチャー", c: ["光"], r: [] }, fire = { n: "火の子", t: "クリーチャー", c: ["火"], r: [] };
  ok(teamWinP1(light, [{ c: nv }], { fits }) && !teamWinP1(fire, [{ c: nv }], { fits }), "ネバーラスト：自分の光のクリーチャーだけ勝つ");
  ok(teamWinP1(fire, [{ c: lf }], { fits }) && !teamWinP1(lf, [{ c: lf, self: true }], { fits }), "ライトニング・ファイブスター：他のクリーチャーは勝つ・自分は勝たない");
  ok(!teamWinP1(fire, [{ c: ri }], { fits }) && teamWinP1(fire, [{ c: ri }], { fits, oppPsy: true }), "リアーナ：相手のサイキックがある時だけ");
  ok(!teamWinP1(vi, [{ c: vi, self: true }], { fits }) && teamWinP1(vi, [{ c: vi, self: true }], { fits, ownD2: true }), "ヴィスエンマ：D2フィールドがある時");
  ok(teamWinLineP1("自分の他のクリーチャーは、すべてのバトルに勝つ。") && !teamWinLineP1("このクリーチャーはすべてのバトルに勝つ。"), "古い読み方から外す行"); }
console.log(ng ? `p1 NG ${ng}` : "p1 OK");
process.exit(ng ? 1 : 0);
