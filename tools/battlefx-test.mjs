// 12-25：シールドブレイク・コスト軽減・手札を捨てる時の見せ方（BattleFx.jsx・costShow.js）。人どうしの2画面を仮の時計で動かす
import { two } from "./pvp/two.mjs";
import { whyOf, whyText } from "../src/costShow.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + JSON.stringify(x)}`); };
{ // コスト：同じ名前はまとめ、切ってある分・0の分は出さない
  const R = [{ type: "toggle", key: "a", red: 1, label: "《一番隊 チュチュリス》：火のコマンド" }, { type: "toggle", key: "b", red: 1, label: "《一番隊 チュチュリス》：火のコマンド" }, { type: "toggle", key: "c", red: 2, label: "別" }, { type: "toggle", key: "d", red: -1, label: "《重くするカード》：呪文" }];
  const t = whyText(whyOf(R, { a: true, b: true, d: true })); ok(t.join() === "《一番隊 チュチュリス》×2 −2,《重くするカード》 ＋1", "何で軽くなったかを、名前と数でまとめる", t);
}
const T = await two();
ok(await T.start(), "対戦が始まる", T.P.errs.slice(0, 1));
const { A, B } = T, W = "ガウレザル・ドラゴン", FC = "予言者クルト";
const q = (p, s) => p.w.document.querySelectorAll(s), one = (p, s) => q(p, s)[0];
const id = (p, z, n) => p.z()[z].find((i) => p.st().cards[i].n === n);
// ① ブレイクするシールドを大きい画面で選ぶ（12-28：相手がブロックしないと決めた後）
A.set({ battle: [W], mana: 3 }); B.set({ battle: 0, shield: 5 }); await T.run(4);
A.S().attack(id(A, "battle", W), "player"); await T.run(1); ok(!one(A, "[data-shpickview]"), "相手がブロックするか決めるまでは、まだ選べない"); await T.run(4);
let v = one(A, "[data-shpickview]"); ok(v && /ブレイクするシールドを2つ選んでください/.test(v.textContent) && q(A, "[data-shpick]").length === 5 && /0\/2/.test(v.textContent), "攻撃すると、シールドを選ぶ大きい画面が開く", A.bs().slice(0, 300));
ok(!!one(B, "[data-shaim]"), "相手が選んでいる間、自分のシールドの欄が光る");
A.click(/^盤面を見る$/); await T.run(0.3); ok(!one(A, "[data-shpickview]") && !!A.btn(/^シールドを選ぶ画面へ$/), "盤面を見て、戻れる"); A.click(/^シールドを選ぶ画面へ$/); await T.run(0.3);
for (const i of [3, 1]) { const b = q(A, "[data-shpick]")[i]; if (b) b.click(); await T.run(0.2); }
ok(JSON.stringify((A.S().shSh || {}).pick) === "[3,1]" && /2\/2/.test(one(A, "[data-shpickview]").textContent), "押した順に番号がつく", A.S().shSh);
const sh = B.z().shield.slice(); A.click(/^ブレイクする$/); await T.run(1.5); ok(!one(A, "[data-shpickview]"), "通すと閉じる");
for (let i = 0; i < 6 && B.z().shield.length > 3; i++) { B.click(/^(攻撃を受ける|受ける|ブロックしない)/); await T.run(1); }
ok(B.z().shield.length === 3 && !B.z().shield.includes(sh[1]) && !B.z().shield.includes(sh[3]), "選んだ2つがブレイクされる", [B.z().shield.length, B.bs().slice(0, 200)]);
await T.run(8); ok(!one(B, "[data-shaim]"), "選び終わると光が消える");
// ② 手札を捨てる
A.set({ hand: ["サイバー a.k.a. 獅子", FC], mana: 7 }); B.set({ hand: 3 }); await T.run(3); A.cast("サイバー a.k.a. 獅子"); await T.run(2);
for (let i = 0; i < 3 && !(A.step() && A.step().k === "pick"); i++) { A.click(/^(引く|\d枚引く|決定)/); await T.run(1); }
ok(A.step() && A.step().to === "grave" && /捨てるカードを2枚選んでください/.test(A.txt()), "捨てるカードを選ぶ、とわかる題", A.txt().slice(-200));
const hs = A.z().hand.slice(0, 2), ns = hs.map((i) => A.st().cards[i].n); A.S().fxDo(hs); await T.run(0.3);
v = one(A, "[data-discshow]"); ok(v && v.getAttribute("data-discshow") === "2" && /捨てたカード/.test(v.textContent), "捨てたカードが大きく出る", A.names("grave"));
let sb = null; await T.run(6, () => (sb = one(B, "[data-discshow]"))); ok(sb && /相手が捨てたカード/.test(sb.textContent), "相手の画面にも、捨てたカードが出る");
await T.run(2); ok(!one(A, "[data-discshow]"), "約1秒で勝手に消える"); await T.run(6);
// ③ 相手に捨てさせられた時
const sp = "ゴースト・クラッチ"; A.set({ hand: [sp], mana: 7 }); B.set({ hand: [W, FC] }); await T.run(4); A.cast(sp);
sb = null; await T.run(12, () => (sb = one(B, "[data-discshow]"))); ok(sb && new RegExp(`相手の.*${sp}.*捨てたカード`).test(sb.textContent), "捨てさせられた時は、何の効果かも出る", [B.names("hand"), sb && sb.textContent, A.bs().slice(0, 200)]);
await T.run(3); if (A.fx()) A.S().fxStop(); await T.run(8);
// ④ ツインパクト・能力の言葉・受けている効果・攻撃中のパワー・とどめ
const TW = "ゴリガン砕車 ゴルドーザ／ダイナマウス・スクラッパー", GR = "DASH 総帥 グレッグ", PA = "Angry Maple";
A.set({ hand: [TW], battle: [PA, GR], mana: 7 }); B.set({ battle: 0, shield: 0, hand: 0 }); await T.run(5);
A.S().useAny(A.z().hand[0], true); await T.run(0.4); v = one(A, "[data-twinpick]");
ok(v && q(A, "[data-twin]").length === 2 && /召喚する/.test(v.textContent) && /唱える/.test(v.textContent) && !/【/.test(v.textContent), "ツインパクトは、上下を見くらべて選ぶ", v && v.textContent.slice(0, 200));
const kw = q(A, "[data-kw]").find((e) => e.getAttribute("data-kw") === "ラスト・バースト"); if (kw) kw.click(); await T.run(0.2);
ok(one(A, "[data-kwhelp]") && /破壊された時/.test(one(A, "[data-kwhelp]").textContent) && one(A, "[data-twinpick]"), "言葉を押すと、選ばずに説明が出る");
A.click(/^やめる/); await T.run(0.4); ok(!one(A, "[data-twinpick]") && A.z().hand.length === 1, "やめると、使わずに閉じる");
{ const o = (B.S().oppSnap.battle || []).find((x) => x.n === PA) || {}; ok(o.pa === 1000 * (o.pa / 1000) && o.pa > 0 && (o.rf || []).some((x) => x.n === GR && /パワー\+500/.test(x.t)), "相手の画面に、攻撃中のパワーと受けている効果が届く", o); ok(B.txt().includes(`${o.p}+`), "「2000+」の形で出る"); }
A.S().attack(id(A, "battle", PA), "player"); await T.run(1); ok(!!one(A, "[data-finish]"), "シールドが0の相手への攻撃は「とどめ」"); ok(!one(B, "[data-finish]"), "受ける側には出さない");
ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
