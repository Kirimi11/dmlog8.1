// 12-25：同時に誘発した自分の効果は、どれから処理するか必ず選べる（《百発人形マグナム》・「ほかのクリーチャーが出た時」など、遅れて待機に入るものも）。
// 人どうしの2画面（tools/pvp/two.mjs）で動かす。使い方：node tools/same-time-test.mjs（ONLY=ことば・V=1・REPO=前のソース）
import { two } from "./pvp/two.mjs";
let ng = 0, uid = 0, T, A, B; const V = process.env.V, ONLY = process.env.ONLY, F = "予言者クルト";
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
const put = (P, o) => P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
  for (const [z, v] of Object.entries({ deck: 20, hand: 0, shield: 5, mana: 0, ...o })) for (const n of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
    const id = "t" + ++uid, e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n);
    s.cards[id] = { id, n, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}) }; s.z[z].push(id);
  }
});
const id = (P, n) => ((l) => (l.find((c) => P.z().battle.includes(c.id)) || l[0] || {}).id)(Object.values(P.st().cards).filter((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))));
const MG = "百発人形マグナム", CIP = "The 淡口ラー漢 極", OA = "アクア・サーファー／ボイル・チャージャー";
const pk = (from, n = 1) => [{ k: "pick", from, n, upTo: false, may: false, to: "battle", f: {}, cond: "点検" }];
const eff = (P, steps, src = P.z().battle[0]) => P.S().queue([P.S().mkEff(src, "点検", steps, "point")]);
const YES = /^(攻撃を受ける|攻撃を通す|確認した|宣言する|決定(?!（0)|使う（[1-9]|する$)/;
// go のあと、x（出すカード）の出た時か見はりが動き始める所まで進め、その時の待機（選ぶ画面）を調べる
const scene = async (name, o) => {
  if (ONLY && !name.includes(ONLY)) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  T = await two("st" + ++uid); if (!(await T.start())) return ok(false, name, "対戦が始まらない"); ({ A, B } = T);
  put(A, o.A || {}); put(B, o.B || {}); await T.run(3);
  for (let i = 0; i < 12 && (A.fx() || B.fx()); i++) { for (const P of [A, B]) if (P.fx()) P.S().fxStop(); await T.run(0.5); }
  const P = o.side === "B" ? B : A; await o.go({ A, B, P });
  let menu = null, first = null;
  for (let i = 0; i < 30; i++) {
    await T.run(0.25);
    const f = P.fx(), st = P.step();
    if (f && !f.steps.length && f.wait.length) { menu = { all: f.wait.map((e) => e.name), can: f.wait.filter((e) => !f.only || f.only.includes(e.key)).map((e) => e.name) }; break; }
    if (f && st && f.name !== "点検" && !(st.k === "modes" && st.face) && st.k !== "strig") { first = f.name; break; }
    const cs = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand"));
    if (f && f.name === "点検" && st && st.k === "pick" && cs.length) { P.S().fxDo(cs.filter((c) => !o.pick || o.pick.includes(P.st().cards[c].n)).slice(0, st.n)); continue; }
    for (const Q of [A, B]) if (!Q.click(YES) && o.want) { const b = Q.w.document.querySelectorAll("button").find((y) => !y.disabled && y.textContent.includes(o.want) && !/一覧|ログ/.test(y.textContent)) || Q.w.document.querySelectorAll("[data-opt]").find((y) => (y.props || {})["aria-pressed"] !== true && y.textContent.includes(o.want)); if (b) b.click(); }
  }
  const got = JSON.stringify(menu ? menu : { first });
  if (o.menu) ok(menu && o.menu.every((n) => menu.can.includes(n)) && menu.can.length === o.menu.length, `${name}：順番を選べる`, got);
  if (o.no) ok(!menu, `${name}：余計な選ぶ画面を出さない`, got);
  if (o.first) ok(menu ? menu.can.length === 1 && menu.can[0] === o.first : first === o.first, `${name}：先に《${o.first}》`, got);
  if (o.end) await o.end({ A, B, P });
  ok(!T.P.errs.length, `${name}：エラーなし`, JSON.stringify(T.P.errs.slice(0, 1)).slice(0, 300));
};
// 効果で出す（出た時は元の効果のあと。見はりは少し遅れて入る）
await scene("効果で手札から出す", { A: { battle: [MG, F], hand: [OA] }, go: ({ A }) => eff(A, pk("hand")), menu: [MG, OA] });
await scene("効果で墓地から出す", { A: { battle: [MG, F], grave: [OA] }, go: ({ A }) => eff(A, pk("grave")), menu: [MG, OA] });
await scene("このカードを出す（self）", { A: { battle: [MG, F], hand: [OA] }, go: ({ A }) => eff(A, [{ k: "self", to: "battle", src: id(A, OA) }], id(A, OA)), menu: [MG, OA] });
await scene("コスト0で召喚", { A: { battle: [MG, F], hand: [OA] }, go: ({ A }) => A.S().useCard(id(A, OA), "battle", "creature", { label: "G・ゼロ", cost: 0 }), menu: [MG, OA] });
await scene("効果で使う（cast）", { A: { battle: [MG, F], hand: ["アオジシ・スパイダー"] }, go: ({ A }) => eff(A, [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "cast", f: {}, cond: "点検" }]), menu: [MG, "アオジシ・スパイダー"] });
await scene("ほかのクリーチャーが出た時の見はり", { A: { battle: ["無頼勇騎ゴンタ", "ファニー・クロウラー", MG], hand: [OA] }, go: ({ A }) => eff(A, pk("hand")), menu: ["ファニー・クロウラー", MG, OA] });
await scene("自分のS・トリガー（自分のマグナム）", { side: "B", A: { battle: [F] }, B: { battle: [MG, F], shield: [OA] }, want: "アクア・サーファー", go: ({ A }) => A.S().attack(id(A, F), "player"), menu: [MG, OA] });
// ターン・プレイヤーの側が先
await scene("自分の番・相手のマグナム", { A: { battle: [F], hand: [OA] }, B: { battle: [MG] }, go: ({ A }) => eff(A, pk("hand")), first: OA });
await scene("相手の番のS・トリガー・相手のマグナム（Q&A 40280）", { side: "B", A: { battle: [F, MG] }, B: { battle: [F], shield: [OA] }, want: "アクア・サーファー", go: ({ A }) => A.S().attack(id(A, F), "player"), first: MG });
await scene("相手の番に効果で出す・相手のマグナム", { side: "B", A: { battle: [MG] }, B: { battle: [F], hand: [OA] }, go: ({ B }) => eff(B, pk("hand")), first: MG });
// 1つだけ・同じ効果だけなら選ばせない
await scene("出た時だけ", { A: { battle: [F], hand: [OA] }, go: ({ A }) => eff(A, pk("hand")), no: true, first: OA });
await scene("マグナムだけ", { A: { battle: [MG, F], hand: ["A・ザラシー"] }, go: ({ A }) => eff(A, pk("hand")), no: true, first: MG });
await scene("効果の途中で出たら、元の効果が先", { A: { battle: [MG, F], hand: [OA, F] }, go: ({ A }) => eff(A, [{ ...pk("hand")[0], only: null }, { k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }]), pick: [OA, F], menu: [MG, OA], end: ({ A }) => ok(!A.z().hand.length, "効果の途中で出たら：元の効果の残り（手札を捨てる）が終わっている") });
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
