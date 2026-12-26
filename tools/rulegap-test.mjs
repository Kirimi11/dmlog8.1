// 12-25：公式の決まりと違っていた分の直し（強制の選択・攻撃の中止・タップした時・同時に離れた時・封印・G城など）を、2画面で動かして確かめる
// 使い方：node tools/rulegap-test.mjs（ONLY=ことば・V=1）
import { scene, ok, split, finish, F } from "./pvp/scene.mjs";
import { effectsOf } from "../src/effects.js";
await split(import.meta.url, "公式との違いの直し");
const H = "アクア・ハルカス", D = "ボルシャック・ドラゴン", DH = "デーモン・ハンド";
const pk = (from, to, n = 1, x = {}) => ({ k: "pick", from, n, may: false, to, f: {}, cond: "点検", ...x });
const eff = (P, steps, i = 0) => P.S().queue([P.S().mkEff(P.z().battle[i], "点検", steps, "creature")]);
const own = (P, m = "creature") => { const w = P.z().battle[0] ?? P.z().hand[0]; P.S().queue([P.S().mkEff(w, P.st().cards[w].n, effectsOf(P.st().cards[w].c, m).steps.map((y) => (y.c && y.c.sst ? { ...y, c: { ...y.c, sstOk: true } } : y)), m)]); };
const use = (P, m = "creature") => P.S().useCard(P.z().hand[0], m === "spell" ? "grave" : "battle", m, { label: "点検", cost: 0 });
// 決まった答え：mine（点検の手順で選ぶカードの番号）・pickMode（選択肢）。断れるかどうかは can に残す
// 選ぶ画面（OptTray）の1つを選んで決める
const tray = async (P, T, re, go) => { const e = P.w.document.querySelectorAll("[data-opt]").find((y) => re.test(y.textContent.replace(/\s+/g, ""))); if (!e) return false; e.click(); await T.run(0.4); return P.click(go || /^(決定|唱える|これで使う|この)/); };
const step = (o = {}) => async ({ P, st, f, T, A }) => {
  const W = P.w.document;
  if (o.mine && P === A && f.name === "点検" && st.k === "pick") { A.S().fxDo(o.mine.map((j) => A.z()[st.from][j])); return true; }
  if (st.k === "oact" && st.who === "me") {
    const c = W.querySelectorAll("[data-ocand]"); if (st.look && (P.pw = (P.pw || 0) + 1) < 8) return true;
    if (o.can) o.can.push([st.cond, c.length, !!P.btn(/^選ばない/)]);
    if (c.length && !(f.sel || []).length) { P.S().setF({ ...f, sel: c.map((q) => +q.getAttribute("data-ocand")).slice(0, st.n) }); return true; }
    P.pw = 0; return P.click(/^(決定(?!（0)|次へ)/);
  }
  if (st.k === "pick" && !(f.sel || []).length) { const c = W.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")); if (o.can) o.can.push([st.cond, c.length, !!P.btn(/^選ばない/)]); if (c.length) { P.S().fxDo(c.slice(0, st.n || 1)); return true; } }
  if (st.k === "aura") return (o.gr2 && P.click(/GR召喚を2回/)) || P.click(/に付ける/);
  if (st.k === "ocast") { if (o.can) o.can.push(["ocast", 1, !!P.btn(/^唱えない/)]); return P.click(/^唱える/) || tray(P, T, /./); }
  if (st.k === "modes" && !(f.sel || []).length) { if (o.can) o.can.push(["modes", st.options.map((q) => q.text).join("/"), false]); P.S().setF({ ...f, sel: [0] }); return true; }
  if (st.k === "rest") return P.click(/^今の並び/);
  return P.click(/^(決定(?!（0)|これで|する$|はい|次へ|.*枚引く)/);
};
const oppAtk = (target = "player", i) => async ({ A, B, T }) => { A.S().endTurn(); await T.run(20, () => B.S().vsTurn === "me"); await T.run(5); B.S().attack(B.z().battle[0], target, i); };
const has = (P, z, n) => P.names(z).includes(n), cnt = (L, re) => L.filter((x) => re.test(x)).length;
const B0 = { battle: [H, F], hand: 1 };
// ---- 断れない効果 ----
{ const can = []; await scene("ギャブル：呪文があれば必ず選んで唱える", { step: step({ can }), A: { battle: ["超奇天烈 ギャブル"] }, B: { battle: [F], deck: [F, DH, "エナジー・ライト", F, DH, H, H, H] }, go: ({ A }) => own(A),
  end: ({ B }) => ok(can.length && can.every((x) => !x[2]) && can.some((x) => /^残り/.test(x[0]) && x[1] === 4) && has(B, "grave", DH) && has(B, "grave", F), "ギャブル：唱えた・残り4枚だけ山札の下", can) }); }
{ const can = []; await scene("グリモア：両方の墓地にある", { step: step({ can }), A: { hand: ["裏魔導書グリモア-I章"], shield: 0, grave: ["エナジー・ライト"] }, B: { battle: [F], grave: [DH] }, go: ({ A }) => own(A),
  end: ({ A }) => ok(can[0] && can[0][1] === "自分の墓地から唱える/相手の墓地から唱える" && A.z().hand.length === 3, "グリモア：「唱えない」は選べない", can) }); }
{ const can = []; await scene("グリモア：相手の墓地だけ", { step: step({ can }), A: { hand: ["裏魔導書グリモア-I章"], shield: 0 }, B: { battle: [F], grave: [DH] }, go: ({ A }) => own(A),
  end: ({ B }) => ok(can[0] && can[0][0] === "ocast" && !can[0][2] && has(B, "grave", F) && !has(B, "grave", DH), "グリモア：聞かずに唱えて、持ち主の山札の下へ", can) }); }
await scene("守護と偶然の象徴：1枚だけ", { step: step(), A: { hand: ["守護と偶然の象徴"], deck: ["アクア・ガード", "光器ペトローバ", "アクア・ガード", F, F, F, F] }, B: B0, go: ({ A }) => use(A, "spell"), end: ({ A }) => ok(A.z().hand.length === 1 && A.z().deck.length === 6, "象徴：手札に1枚・残り3枚は山札の下", A.names("hand")) });
// ---- 相手の攻撃を中止する ----
for (const [n, x, t] of [["特攻の菊", { battle: ["特攻の菊"] }], ["超電星クリスタル・ファランクス", { battle: [{ n: "超電星クリスタル・ファランクス", under: [H, F] }] }], ["Dの駅舎 カエリバンホーム", { battle: [F, "Dの駅舎 カエリバンホーム"], deck: [D, D, F, F, F] }], ["STARSCREAM", { battle: [{ n: "STARSCREAM -BOT MODE-", tap: true }] }, 0]])
  await scene(`${n}：攻撃を中止`, { step: step(), A: x, B: { battle: [D] }, go: oppAtk(t == null ? "player" : "creature", t), end: ({ A, B, L, LB }) => ok(cnt(L, /攻撃を中止する/) === 1 && cnt(LB, /攻撃は中止/) === 1 && A.z().shield.length === 5 && B.z().battle.length === 1, `${n}：ブレイクもバトルもしない`, [L, LB]) });
await scene("カエリバン：同じコストがなければ続く", { step: step(), A: { battle: [F, "Dの駅舎 カエリバンホーム"], deck: 9 }, B: { battle: [D] }, go: oppAtk(), end: ({ A }) => ok(A.z().shield.length === 3, "カエリバン：2枚ブレイク") });
// ---- ブロックされなかった時（507.3c：ブレイク・バトルの前） ----
const idx = (L, re) => L.findIndex((x) => re.test(x));
await scene("ブロックされなかった時（攻撃した側）", { step: step(), A: { battle: ["大鉄漢シルバスターズ"] }, B: { battle: [F] }, go: ({ A }) => A.S().attack(A.z().battle[0], "player"), end: ({ A, B, L }) => ok(cnt(L, /カードを1枚引く/) === 1 && idx(L, /カードを1枚引く/) < idx(L, /相手のシールドを1枚ブレイク$/ ) + 9 && idx(L, /カードを1枚引く/) < L.map((x, i) => (/^相手のシールドを1枚ブレイク/.test(x) ? i : -1)).filter((i) => i >= 0).pop() && B.z().shield.length === 4, "引いてからブレイク・1回だけ", L) });
await scene("スクリーム：ブレイクの前に破壊", { step: step(), A: { battle: ["血塗られた奈落 スクリーム"] }, B: { battle: [D] }, go: oppAtk(), end: ({ A, B }) => ok(A.z().shield.length === 5 && !B.z().battle.length, "ブレイクされない") });
await scene("ラーゼス：ブレイクは続く", { step: step(), A: { battle: [{ n: "不屈の精霊ラーゼス", tap: true }] }, B: { battle: [D] }, go: oppAtk(), end: ({ A }) => ok(A.z().shield.length === 3 && !A.st().cards[A.z().battle[0]].tap, "2枚ブレイクされて、攻撃の後にアンタップ", A.st().cards[A.z().battle[0]].tap) });
await scene("エル・ドラード：とどめの前に引く", { step: step(), A: { battle: ["大河聖霊エル・ドラード"], shield: 0, deck: [DH, F, F] }, B: { battle: [D] }, go: oppAtk(), end: ({ A, B }) => ok(!A.st().lose && !B.z().battle.length, "とどめの前に攻撃したクリーチャーを破壊できる") });
await scene("メイ様：7体いなければ攻撃は中止", { step: step(), A: { battle: ["お目覚めメイ様"] }, B: { battle: [F] }, go: ({ A }) => A.S().attack(A.z().battle[0], "player"), end: ({ B }) => ok(B.z().shield.length === 5, "ブレイクしない") });
await scene("CPUの攻撃：禁断X ナーグル", { cpu: true, sec: 60, step: step(), A: { battle: ["禁断X ナーグル"], shield: 1 }, B: { battle: [D], mana: 0 }, go: ({ A }) => A.S().endTurn(), end: ({ A, B }) => ok(A.z().shield.length === 1 && !has(B, "battle", D), "ブレイクされない", [A.names("battle"), B.names("battle")]) });
// ---- タップした時・同時に離れた時・封印・G城 ----
await scene("効果でタップした時（46495）", { step: step({ mine: [0, 1] }), A: { battle: ["バブル・ボール", F] }, B: B0, go: ({ A }) => eff(A, [pk("battle", "tap", 2)]), end: ({ A }) => ok(A.z().hand.length === 1, "1枚引く") });
await scene("相手にタップされた時（コビトロ）", { step: step(), A: { battle: ["接続 CS-20"], hand: ["*／弐幻コビトロ／*"], gr: ["K2マッチョ"] }, B: B0, go: async ({ A, B, T }) => { use(A); await T.run(1); A.click(/に付ける/); await T.run(3); eff(B, [{ k: "oact", who: "me", zone: "battle", n: 1, may: false, to: "tap", f: {}, cond: "", text: "タップ" }]); }, end: ({ A }) => ok(A.z().hand.length === 1, "1枚引く") });
await scene("攻撃してタップした時は1回だけ", { step: step(), A: { battle: ["ルナ・ブルーバード"] }, B: { battle: [] }, go: ({ A }) => A.S().attack(A.z().battle[0], "player"), end: ({ A }) => ok(A.z().hand.length === 1, "1枚引く", A.names("hand")) });
await scene("同時に破壊（43290）", { step: step({ mine: [1, 2] }), A: { battle: [F, "烈火大聖 ソンクン", D] }, B: B0, go: ({ A }) => eff(A, [pk("battle", "grave", 2)]), end: ({ L }) => ok(cnt(L, /^効果：.*ブロッカー.*破壊/) === 1, "自身の分の1回だけ", L) });
await scene("別々に破壊", { step: step({ mine: [0, 2] }), A: { battle: [F, "烈火大聖 ソンクン", D] }, B: B0, go: ({ A }) => eff(A, [pk("battle", "grave", 2)]), end: ({ L }) => ok(cnt(L, /^効果：.*ブロッカー.*破壊/) === 2, "2回", L) });
await scene("インフェル星樹（41321）", { step: step({ mine: [1, 2] }), A: { battle: [F, "インフェル星樹", H] }, B: B0, go: ({ A }) => eff(A, [pk("battle", "mana", 2)]), end: ({ A }) => ok(A.z().hand.length === 1, "自身の分の1枚だけ引く", A.names("hand")) });
await scene("封印が離れた時", { step: step(), A: { battle: ["禁断の邪眼 ドキンダムR", "革命α ドルーター", F, "革命α ドルーター"], hand: ["凶闘の魔人ギリエル"] }, B: B0, go: async ({ A, T }) => { A.S().change("点検：封印", (s) => { const x = s.z.battle[3], t = s.z.deck.splice(0, 2); s.cards[x] = { ...s.cards[x], seal: t }; }); await T.run(1); use(A); }, end: ({ A }) => ok(A.z().hand.length === 2, "1枚引いて、封印だったカードを戻す", A.names("hand")) });
await scene("ドキンダムRが離れても引かない", { step: step({ mine: [0] }), A: { battle: ["禁断の邪眼 ドキンダムR", F] }, B: B0, go: ({ A }) => eff(A, [pk("battle", "mana")]), end: ({ A }) => ok(A.z().hand.length === 0, "引かない") });
await scene("レッド・プロミネンス", { step: step(), A: { battle: [F], hand: ["燃え尽きぬ館 レッド・プロミネンス"], mana: ["凶戦士ブレイズ・クロー", D, D] }, B: { battle: [F] }, go: async ({ A, T }) => { use(A); await T.run(3); A.S().useAny(A.z().mana[0]); await T.run(1); await tray(A, T, /マナゾーンから召喚/); }, end: ({ A, B, L }) => ok(cnt(L, /マナゾーンから・コスト1で使う/) === 1 && A.z().mana.length === 3 && cnt(L, /^バトル：/) === 1 && !A.S().altOptions(A.z().mana[0]).length, "マナから召喚・1枚マナへ・バトル・1ターンに1度", [L, A.names("mana")]) });
await scene("ムゲンクライムでタップした時", { step: step(), A: { battle: ["戯具 ザンボロン", "戯具 ドゥパーボ", "戯具 ドゥメンゴ"], hand: ["不可思議 ビダダ魔ン"], mana: 9 }, B: { battle: [H] }, go: async ({ A, T }) => { A.S().useAny(A.z().hand[0]); await T.run(1); await tray(A, T, /ムゲンクライム/); await T.run(1); for (let i = 0; i < 3; i++) { const ow = A.S().ownSel; ow.toggle([...ow.cands].find((k) => !ow.sel.has(k))); await T.run(0.3); } A.click(/（マナはタップしない）$|^タップして(出す|唱える)$/); }, end: ({ A, B }) => ok(A.z().hand.length === 2 && !B.z().battle.length, "引く・戻す・−2000", A.names("hand")) });
finish();
