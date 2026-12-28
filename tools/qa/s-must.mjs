// 12-28：「可能ならこのクリーチャーを選ぶ」（《同期の妖精》など9枚）と、「可能ならこのクリーチャーを攻撃する」（《ドンジャングルS7》など）の場面
// 選ぶ・攻撃する側が、わざとほかを選ぼうとしても、できないことを見る
const N = (s) => s, F = "予言者クルト", DR = "ボルシャック・ドラゴン", J = "解体人形ジェニー", DZ = "同期の妖精／ド浮きの動悸", DH = "デーモン・ハンド", TOKO = "とこしえの超人", DEC = "/^宣言する/", AQ = "アクア・ガード", BIG = "偽りの王 ナンバーナイン", DJ = "ドンジャングルS7", RL = "フェアリー・Re:ライフ";
const X = (n, c) => Array.from({ length: n }, () => c), T = (n, o) => ({ n, tap: 1, ...o });
const has = (l, n) => l.some((y) => y.includes(n));
const stop = (x, P = "A") => { const s = x[P].st(); return s.z.battle.filter((i) => s.cards[i].noAtkT === s.turn).map((i) => s.cards[i].n); }; // 攻撃を止められたクリーチャー
const only = (x, n, P) => { const l = stop(x, P); console.log("　　止めた：" + l.join("・")); return l.length === 1 && l[0].includes(n); };
// G・ストライク：must がいれば must、いなければ・働いていなければ 予言者 を選べる
const GS = (q, t, must, want, o = {}) => ({ q, t: `G・ストライク：${t}`, A: { battle: [DR, must, F], ...o.A }, B: { shield: [o.g || TOKO, F, F], ...o.B }, go: ["atk ボルシャック"], b: [DEC, "予言者", ...(want && want !== F ? [want] : [])], end: (a, b, x) => only(x, want), ...o.x });
const goes = (x, n) => new RegExp(`相手の(?:クリーチャー)?《${n}[^》]*》を攻撃`).test(x.all);
export default [
  GS(1, "同期の妖精がいれば、ほかは選べない", DZ, "同期の妖精"),
  GS(2, "タギャースツ", "歓楽のタギャースツ", "タギャースツ"),
  GS(3, "ミルク", "救済のラクシャ ミルク", "ミルク"),
  GS(4, "バイギャラドスツ", "歓扉逆夢 バイギャラドスツ", "バイギャラドスツ"),
  GS(5, "雨森まもり", "雨森まもり", "雨森"),
  GS(6, "ワールプール・クロウラー", "ワールプール・クロウラー", "ワールプール"),
  GS(7, "デコイ（水のマナ3枚）", "アクア特攻兵 デコイ", "デコイ", { A: { mana: X(3, AQ) } }),
  GS(8, "デコイ（水のマナ2枚）なら、ほかも選べる", "アクア特攻兵 デコイ", F, { A: { mana: X(2, AQ) } }),
  GS(9, "ギギギのギタロー（出たターン）", { n: "ギギギのギタロー", sick: 1 }, "ギタロー"),
  GS(10, "ギギギのギタロー（前から場にいる）なら、ほかも選べる", "ギギギのギタロー", F),
  GS(11, "パス・オクタンは自分のターンには働かない", "パス・オクタン", F),
  GS(12, "じょらごん（下に1枚）", { n: "ちょっと☆きゃわ☆じょらごん", under: [F] }, "じょらごん"),
  GS(13, "呪文のG・ストライクでも同じ", DZ, "同期の妖精", { g: RL }),
  GS(14, "同期の妖精2体なら、好きなほう（ほかは選べない）", DZ, "同期の妖精", { A: { battle: [DR, DZ, DZ, F] } }),
  GS(15, "カルミアで選べない同期の妖精なら、ほかを選べる", DZ, F, { A: { battle: [DR, "世界樹妖精カルミア・ディダノス", DZ, F] } }),
  GS(16, "同期の妖精がタップしていても、それを選ぶ", T(DZ), "同期の妖精"),
  GS(17, "選ばないこともできる", DZ, "", { x: { b: [DEC, "no"], end: (a, b, x) => !stop(x).length } }),
  GS(18, "2枚とも同期の妖精を選ぶ", DZ, "同期の妖精", { B: { shield: [TOKO, TOKO, F] }, x: { a: ["シールド0+シールド1"], b: [DEC, "予言者", "同期の妖精", "同期の妖精"] } }),
  GS(20, "CPUが選ぶ時も、同期の妖精だけ", DZ, "同期の妖精", { A: { battle: [DR, DZ, "暗黒の騎士ザガーン"] }, x: { cpu: true, b: [] } }),
  GS(21, "CPUが選ぶ時：デコイ", "アクア特攻兵 デコイ", "デコイ", { A: { battle: [DR, "アクア特攻兵 デコイ", "暗黒の騎士ザガーン"], mana: X(3, AQ) }, x: { cpu: true, b: [] } }),
  { q: 30, t: "CPUのS・トリガーの除去も、同期の妖精だけ", cpu: true, A: { battle: [DR, DZ, F] }, B: { shield: [DH, F, F] }, go: ["atk ボルシャック"], end: (a) => !has(a.b, "同期") && has(a.b, "ボルシャック") && has(a.b, F) },
  { q: 31, t: "人がCPUの同期の妖精のとなりを選ぼうとしても、選べない", cpu: true, A: { hand: [DH] }, B: { battle: [DZ, J] }, go: ["spell デーモン"], a: ["ジェニー"], end: (a, b) => !has(b.b, "同期") && has(b.b, J) },
  // ほかの選ぶ場面：わざと ジェニー を選ぼうとする（A が使う・B の場に同期の妖精とジェニー）
  ...[
    ["マナに置く", "ナチュラル・トラップ"], ["手札に戻す（どちらのクリーチャーでも）", "スパイラル・ゲート"], ["バトルさせる", "熱血姫様プリン／狩人秘伝ハンター・ファイア", { battle: [DR] }], ["出た時のバトル", "勇狩の蛮人", {}, "put"],
    ["タマシードも選べる破壊", "漆黒の深淵 ジャシン帝", { grave: X(6, F) }, "put"], ["合計で選ぶ・2体まで", "爆流奥義 紅蓮NEXTREME", { mana: X(3, DR), deck: X(5, DR) }],
  ].map(([t, n, A, op], i) => ({ q: 40 + i, t: `${t}（${n.split("／")[0]}）`, A: { hand: [n], ...A }, B: { battle: [DZ, J] }, go: [`${op || "spell"} ${n}`], a: ["ジェニー", "同期の妖精", "ボルシャック", "相:同期の妖精"], b: ["no", "no"], end: (a, b, x) => { const c = [...x.log.matchAll(/A 選ぶ (\S+)/g)].map((m) => m[1]); console.log("　　選んだ：" + c.join("・") + "／場：" + b.b.join("・")); return has(c, "同期") && (has(b.b, J) || !has(b.b, "同期")); } })),
  // 効果の種類ごとに、選べる物の印が同期の妖精だけか（破壊・手札・マナ・山札・シールド・タップ・攻撃できない・パワーを下げる）
  { q: 60, t: "1体を選ぶ効果は、行き先がどれでも同期の妖精だけ", A: {}, B: { battle: [J, DZ, F] }, go: ["grave", "hand", "mana", "deck", "shield", "tap", "noatk", "tmp"].map((to) => async (x) => {
    x.A.S().queue ? 0 : 0; const id = "k" + to; x.A.S().setF({ key: id, name: "点検", kind: "creature", src: null, i: 0, sel: [], steps: [{ k: "oact", who: "me", zone: "battle", n: 1, to, ...(to === "tmp" ? { power: -1000, until: "turn" } : {}), f: { type: "クリーチャー" }, cond: "クリーチャー", text: "相手のクリーチャーを1体選ぶ：" + to }], wait: [] });
    await x.T.run(0.3); const can = x.A.w.document.querySelectorAll("[data-ocand]").map((e) => x.A.S().oppSnap.battle[+e.dataset.ocand].n); x.A.S().setF(null); await x.T.run(0.2);
    if (can.join() !== DZ) throw new Error(`${to}：${can.join() || "なし"}`);
  }), end: () => true },
  { q: 61, t: "2体を選ぶ効果：同期の妖精を先に、その後はほかも", A: {}, B: { battle: [J, DZ, F] }, go: [async (x) => {
    x.A.S().setF({ key: "k2", name: "点検", kind: "creature", src: null, i: 0, sel: [], steps: [{ k: "oact", who: "me", zone: "battle", n: 2, to: "tap", f: { type: "クリーチャー" }, cond: "クリーチャー", text: "2体選ぶ" }], wait: [] });
    await x.T.run(0.3); const see = () => x.A.w.document.querySelectorAll("[data-ocand]"), nm = () => see().map((e) => x.A.S().oppSnap.battle[+e.dataset.ocand].n);
    if (nm().join() !== DZ) throw new Error("1体目：" + nm().join()); see()[0].click(); await x.T.run(0.3); if (nm().length !== 3) throw new Error("2体目：" + nm().join()); x.A.S().setF(null); await x.T.run(0.2);
  }], end: () => true },
  { q: 62, t: "同期の妖精の能力が無視されていれば、ほかも選べる（ゲンムエンペラー）", A: { battle: [DR, "∞龍 ゲンムエンペラー"], hand: [DH] }, B: { battle: [DZ, J] }, go: ["spell デーモン"], a: ["ジェニー"], end: (a, b) => a.b.length === 2 && (a.h.length || !has(b.b, J)) },
  // どちらのクリーチャーでもよい効果：自分のだけを選ぶことはできない
  { q: 70, t: "タイマンやろうぜ！：自分のクリーチャーは選べない", A: { hand: ["タイマンやろうぜ！"], battle: [DR] }, B: { battle: [DZ, J] }, go: ["spell タイマン"], a: ["自分のクリーチャー", "相手のクリーチャー", "ジェニー", "同期の妖精"], end: (a, b, x) => pw(x, "B", "同期") === 7000 && pw(x, "A", "ボルシャック") === 6000 },
  { q: 71, t: "同じ：同期の妖精がいなければ、自分のを選べる", A: { hand: ["タイマンやろうぜ！"], battle: [DR] }, B: { battle: [J] }, go: ["spell タイマン"], a: ["自分のクリーチャー", "ボルシャック"], end: (a, b, x) => pw(x, "A", "ボルシャック") === 11000 },
  { q: 72, t: "伝説の逆転撃：同期の妖精を必ず1体に入れる", A: { hand: ["伝説の逆転撃"], battle: [DR, F] }, B: { battle: [DZ, J] }, go: ["spell 伝説の逆転撃"], a: ["自分のクリーチャー2体", "自分のクリーチャー1体", "ボルシャック", "ジェニー", "同期の妖精"], b: ["no"], end: (a, b) => !has(b.b, "同期") && has(b.b, J) && has(a.b, F) },
  { q: 73, t: "伝説の逆転撃：同期の妖精が2体なら、2体とも選ぶ", A: { hand: ["伝説の逆転撃"], battle: [DR, F] }, B: { battle: [DZ, J, DZ] }, go: ["spell 伝説の逆転撃"], a: ["自分のクリーチャー1体", "同期の妖精+同期の妖精"], b: ["no", "no"], end: (a, b) => b.b.length === 1 && has(b.b, J) && has(a.b, "ボルシャック") },
  { q: 74, t: "Uta-Awase：自分のエレメントは選べない", A: { hand: ["Uta-Awase選手宣誓のスピーチ"], battle: [DR] }, B: { battle: [DZ, J] }, go: ["spell Uta"], a: ["自分のエレメント", "ジェニー", "同期の妖精"], b: ["no", "no"], end: (a, b) => has(a.b, "ボルシャック") && !has(b.b, "同期") && has(b.b, J) },
  { q: 75, t: "2体まで戻す（テレポーテーション）：同期の妖精を選んでから、残りは自分のでもよい", A: { hand: ["テレポーテーション"], battle: [DR] }, B: { battle: [DZ, J] }, go: ["spell テレポーテーション"], a: ["ボルシャック", "相:同期の妖精", "=ボルシャック"], b: ["no"], end: (a, b, x) => has(a.h, "ボルシャック") && !has(b.b, "同期") && has(b.b, J) && x.log.indexOf("選ぶ 同期") < x.log.lastIndexOf("選ぶ ボルシャック") },
  { q: 76, t: "同じ：1体も選ばないこともできる", A: { hand: ["テレポーテーション"], battle: [DR] }, B: { battle: [DZ, J] }, go: ["spell テレポーテーション"], a: ["no"], end: (a, b) => a.b.length === 1 && b.b.length === 2 },
  { q: 77, t: "CPUが2体まで戻す時も止まらず、同期の妖精を入れる", cpu: true, A: { battle: [DZ, J, "暗黒の騎士ザガーン"] }, B: { hand: ["アクア・ナルトサーファー"], battle: [F] }, go: ["b:put ナルトサーファー", "wait 12"], b: ["ナルトサーファー"], end: (a, b, x) => !x.B.fx() && (a.b.length === 3 || !has(a.b, "同期")) },
  { q: 78, t: "CPUの伝説の逆転撃も止まらず、同期の妖精を入れる", cpu: true, A: { battle: [DZ, J, "暗黒の騎士ザガーン"] }, B: { hand: ["伝説の逆転撃"], battle: [DR, F], mana: [DR, DR, DR] }, go: ["b:spell 伝説の逆転撃", "wait 12"], end: (a, b, x) => !x.B.fx() && /と相手の《同期の妖精/.test(b.L.join()) },
];
const pw = (x, P, n) => { const S = x[P].S(), id = x.find(x[P], n, ["battle"]); return (S.boardStats ? S.boardStats(x[P].st())[id] : {}).power; };
