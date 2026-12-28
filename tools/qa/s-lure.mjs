// 12-28：「可能ならこのクリーチャーを攻撃する」（《ドンジャングルS7》など）。人が攻撃する時・CPU が攻撃する時
import { setBoard } from "./lib.mjs";
const F = "予言者クルト", DR = "ボルシャック・ドラゴン", J = "解体人形ジェニー", AG = "アクア・ガード", DJ = "ドンジャングルS7", MF = "雷撃の冥将クーゼン／ダーク・ライフ", BC = "凶戦士ブレイズ・クロー", ZG = "暗黒の騎士ザガーン", WS = "偽りの名 ゾルゲ";
const X = (n, c) => Array.from({ length: n }, () => c), T = (n, o) => ({ n, tap: 1, ...o }), GR = "青銅の鎧";
const hit = (x, P = "a") => { const m = [...(P === "a" ? x.A : x.B).S().hist.entries.map((e) => e.label || "").join("\n").matchAll(/相手の《([^》]+)》を攻撃|(相手プレイヤーを攻撃)/g)].map((y) => y[1] || y[2]); console.log("　　攻撃先：" + (m.join("・") || "なし")); return m.join("・"); };
const lure = (x, want, tg = "player", P = "A", w = 0) => { const S = x[P].S(), id = x[P].z().battle[w], l = S.lureIdx(id, tg).map((i) => S.oppSnap.battle[i].n); if (l.join() !== want.join()) throw new Error(`${want.join()} ${tg}：${l.join() || "なし"}（正しくは ${want.join() || "なし"}）`); };
const nm = (s) => s.split("／")[0];
// ふつうの誘導：タップしていれば、プレイヤーを攻撃しようとしてもそれを攻撃する。クリーチャーを選ぶ時もそれだけ。アンタップしていれば何も決まらない（1つの場面で、盤面を入れかえて続けて見る）
const L = ["ドンジャングルS7", "「K」-9＋9＋9", "「戦慄」の頂 ベートーベン", "いきのこりのキノコ", "お口にチャックスパロウ", "がんばれ！ガンバンジー", "ばんじきゅうす", "アビスベル＝覇＝ロード", "ガチンコ・ピッピー", "クサビエノキノヌシ", "ゴイチゴ隊長", "スピナッチ・パンツァー／スピナー・ブル", "ゼロノ・スタッガー", "タマタンゴ・パンツァー", "デカブタC", "フルフワモケダケ", "ベジタバッタ・パンツァー", "ミリオンブレイブ・カイザー", "モナオミオ", "モースキモト", "ロールモデルタイガー", "不落の超人", "仁義類鬼流目 ブラキオヤイバ", "土用の超人", "戦祭SAMBA-38", "振卓！ザザームvs.強振", "星龍グレイテスト・アース", "暴鼓の猩々", "次世代龍覇 サソリスJr.", "死滅の大地ヴァイストン", "死罪非HARUSA-863", "永遠のエメラルド・リュウセイ", "深巨天 ミドフェシー", "清浄のラクシャ インカ", "爆転の妖精", "牙英雄 アワザ＝カーン", "獣軍隊X ゲリラフガン", "自然の四君子 ガイアハザード", "諸肌の桜吹雪", "護神のP エメラルド・ファラオ", "超天星ライゾウ「灼」", "超獣軍隊 ゲリランチャー", "超神龍アバス・ノナリス", "超神龍バイラス・カースド", "開運うれぴーマネッキー", "陽動の面 ヒッヒー", "零戦ガイアール・ゲキドラゴン", "雷乱接続 サンダニカ", "鬼覇 ザ＝デッドジャオウガ", "黒神龍オドル・ニードル", "瞬撃の大地 ザンヴァッカ", "イイネIV", "雪精 ビッグビッグ"];
const EX = { "イイネIV": { mana: X(4, GR) }, "雪精 ビッグビッグ": { shield: 2 }, "クサビエノキノヌシ": { mana: 4 } }, HY = { "護神のP エメラルド・ファラオ": 1, "鬼覇 ザ＝デッドジャオウガ": 1 };
const each = (l) => l.flatMap((n) => [0, 1].map((tap) => async (x) => { setBoard(x.T, x.B, { battle: [{ n, tap, ...(HY[n] ? { hy: 1 } : {}) }, T(J)], ...EX[n] }); for (let i = 0; i < 60; i++) { await x.T.run(0.2); const o = (x.A.S().oppSnap || {}).battle || []; if (o.length === 2 && o[0].n === n && !!o[0].tap === !!tap && !HY[n]) break; } (x.T.after || []).splice(0).forEach((f) => f()); lure(x, tap ? [n] : []); lure(x, tap ? [n] : [], "creature"); }));
const at = (l, w, P = "a") => (a, b, x) => { const h = hit(x, P); return h === w; };
export default [
  ...[0, 1, 2].map((k) => ({ q: 100 + k, t: `誘導のカード ${k + 1}/3`, sec: 4, A: { battle: [DR] }, B: {}, go: each(L.filter((_, i) => i % 3 === k)), end: () => true })),
  // 人が攻撃する時
  { q: 1, t: "プレイヤーを攻撃しようとしても、タップしているドンジャングルを攻撃する", A: { battle: [DR] }, B: { battle: [T(DJ), T(J)] }, go: ["atk ボルシャック"], end: at(0, DJ) },
  { q: 2, t: "ほかのクリーチャーを攻撃しようとしても同じ", A: { battle: [DR] }, B: { battle: [T(J), T(DJ)] }, go: ["atk ボルシャック > ジェニー"], end: at(0, DJ) },
  { q: 3, t: "アンタップしているドンジャングルは攻撃できないので、プレイヤーを攻撃できる", A: { battle: [DR] }, B: { battle: [DJ, T(J)] }, go: ["atk ボルシャック"], end: (a, b, x) => /プレイヤー/.test(hit(x)) },
  { q: 4, t: "マッハファイターは、アンタップしているドンジャングルを攻撃する（46500・31723）", A: { battle: [{ n: MF, sick: 1 }] }, B: { battle: [DJ, J] }, go: ["atk クーゼン > ジェニー"], end: at(0, DJ) },
  { q: 5, t: "2体いれば、好きなほうを選ぶ（37092）", A: { battle: [DR] }, B: { battle: [T(DJ), T(J), T("デカブタC")] }, go: ["atk ボルシャック"], a: ["デカブタ"], end: at(0, "デカブタC") },
  { q: 6, t: "攻撃しないでターンを終えられる（31722）", A: { battle: [DR] }, B: { battle: [T(DJ)] }, go: ["end"], end: (a, b, x) => hit(x) === "" && x.A.S().vsTurn !== "me" },
  { q: 7, t: "《D2S 皇帝ワルスラ》で攻撃されないドンジャングルには引き寄せられず、プレイヤーを攻撃できる（37091）", A: { battle: [DR] }, B: { battle: [T(DJ), T(J), "D2S 皇帝ワルスラ"] }, go: ["atk ボルシャック"], end: (a, b, x) => /プレイヤー/.test(hit(x)) },
  { q: 8, t: "アロー・ワーム：出たターンのマッハファイターは、プレイヤーを攻撃できないので、クリーチャーを攻撃できる", A: { battle: [{ n: MF, sick: 1 }] }, B: { battle: ["指示虫アロー・ワーム", J] }, go: ["atk クーゼン > ジェニー"], end: at(0, J) },
  { q: 9, t: "G・ストライクの後など、攻撃できないクリーチャーは攻撃しなくてよい", A: { battle: [DR] }, B: { battle: [T("極限龍神ヘヴィ"), T(J)] }, go: ["atk ボルシャック"], end: (a, b, x) => /プレイヤー/.test(hit(x)) },
  // 効果で付く誘導
  ...[["この子はさわらせないわ", "Q.Q.G.QX.／「この子はさわらせないわ！」", ["Q.Q.G.QX.／「この子はさわらせないわ！」"], [], "Q.Q.G.QX.／「この子はさわらせないわ！」", ["/^する$|出す/", "Q.Q"]], ["断断打つべしナウ", "西南の超人／断断打つべしナウ", [], [AG], AG, [AG]], ["ドンドン打つべしナウ", "ドンドン打つべしナウ", [], [AG], AG, [AG]], ["チャケの心意気", "チャケの心意気", [], [AG], AG, [AG]], ["完全熱血革命", "完全熱血革命", [], [AG], AG, [AG]]].map(([t, n, deck, bt, want, b], i) => ({ q: 20 + i, t: `${t}：タップしたクリーチャーを攻撃する`, A: { battle: [DR] }, B: { battle: [...bt, T(J)], hand: [n], ...(deck.length ? { deck } : {}) }, go: ["b:spell " + n, "atk ボルシャック"], b, end: (a, x1, x) => hit(x).startsWith(want) })),
  // CPU が攻撃する時（A＝人の場にドンジャングル）。CPU のターンに、負けるだけの攻撃をしない・倒せるなら倒す
  { q: 40, t: "CPU：ドンジャングルに負けるだけなら、攻撃しない", cpu: true, A: { battle: [T(DJ)], shield: 5 }, B: { battle: [ZG, DR], deck: X(20, F) }, go: ["end", "wait 25"], end: (a, b, x) => !/攻撃/.test(hit(x, "b")) && has(b.b, "ザガーン") && has(b.b, "ボルシャック") },
  { q: 41, t: "CPU：倒せるなら、プレイヤーではなくデカブタCを攻撃する", cpu: true, A: { battle: [T("デカブタC"), T(J)], shield: 5 }, B: { battle: [DR], deck: X(20, F) }, go: ["end", "wait 25"], end: (a, b, x) => { const h = hit(x, "b"); return h.startsWith("デカブタC") || h === ""; } },
  { q: 42, t: "CPU：シールド0の人の場にタップしたドンジャングル：とどめに行けると数えない", cpu: true, A: { battle: [T(DJ)], shield: 0 }, B: { battle: [ZG], deck: X(20, F) }, go: ["end", "wait 25"], end: (a, b, x) => hit(x, "b") === "" && has(b.b, "ザガーン") },
  { q: 43, t: "CPU：リンクした《極限龍神ヘヴィ》は、攻撃しないでターンを終えられない（41635）", cpu: true, A: { battle: [T("極限龍神ヘヴィ"), T("極限龍神メタル")], shield: 5 }, B: { battle: [DR], deck: X(20, F) }, go: [(x) => x.A.S().change("点検", (s) => { const g = s.z.battle; g.forEach((i, j) => (s.cards[i] = { ...s.cards[i], link: g[1 - j] })); }), "end", "wait 25"], end: (a, b, x) => /極限龍神/.test(hit(x, "b")) },
];
function has(l, n) { return l.some((y) => y.includes(n)); }
