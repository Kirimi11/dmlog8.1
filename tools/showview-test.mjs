// 公開・回収されたカードを大きく見せる画面（12-25・src/ShowView.jsx）。人どうしの2画面を仮の時計で動かす
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
const T = await two();
ok(await T.start(), "対戦が始まる", JSON.stringify(T.P.errs.slice(0, 1)));
const { A, B } = T, FC = "予言者クルト", JJ = "ジョジョジョ・ジョーカーズ", JC = "ヤッタレマン";
const q = (p, s) => p.w.document.querySelectorAll(s), show = (p) => { const e = q(p, "[data-showtray]")[0]; return e ? { n: +e.getAttribute("data-showtray"), name: e.getAttribute("data-showname"), t: e.textContent, tags: q(p, "[data-showtag]").map((x) => x.textContent) } : null; };
const inShow = (p, re) => { const e = q(p, "[data-showtray]")[0], b = e && e.querySelectorAll("button").filter((x) => re.test(x.textContent.trim())); if (b && b.length) b[b.length - 1].click(); return !!(b && b.length); };
const J = (x) => JSON.stringify(x);
// ① 相手がサーチで手札に加えたカード
A.set({ hand: [JJ, FC], mana: 7, deck: [JC, "天災 デドダム", "哀樹 コシン", "れもんきー"] }); await T.run(3); T.sent.length = 0; A.cast(JJ); await T.run(1);
{ const o = q(A, "[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")); A.S().fxDo(o.slice(0, 1)); await T.run(2); }
let v = show(B);
ok(v && v.name === "rvhand" && v.n === 1 && v.t.includes(`《${JJ}》で手札に加えたカード`) && v.t.includes(JC), "回収したカードが、相手の画面に大きく1枚出る", J(v));
ok(v && !/確認が終わるまで/.test(v.t), "長い説明は「？」の中"); const h = q(B, '[aria-label="説明"]')[0]; if (h) h.click(); await T.run(0.2); ok(show(B) && /確認が終わるまで/.test(show(B).t), "「？」を押すと説明が出る");
ok(v && !["天災 デドダム", "哀樹 コシン", "れもんきー"].some((n) => v.t.includes(n)), "見えてはいけない残りのカードは出ない");
ok(!show(A) && A.step() && A.step().k === "rest", "見せた側は、その間に残りの順番を選べる", J(A.step()));
ok(inShow(B, /^盤面を見る$/) && (await T.run(0.3), !show(B)) && B.click(/^公開されたカードへ戻る/) && (await T.run(0.3), !!show(B)), "盤面を見て、戻れる");
A.click(/^今の並びに決める/); await T.run(5); ok(A.z().look.length === 3, "確認が終わるまで戻らない");
inShow(B, /^確認した$/); await T.run(3); ok(!show(B) && !A.z().look.length && !A.fx(), "確認すると閉じて、決めた順で自動で戻る");
// ② 7777777：相手が表向きにした3枚から選ぶ
A.set({ hand: ["7777777", FC], mana: 7 }); B.set({ battle: [FC], deck: [FC, JC, "天災 デドダム", JC, JC] }); await T.run(3); A.cast("7777777"); await T.run(1); A.click(/表向きにしてもらう/); await T.run(3); A.click(/^確認した/); await T.run(1);
v = show(A); ok(v && v.name === "s7" && v.n === 3 && v.tags.every((t) => /^コスト\d/.test(t)), "7777777：表向きの3枚が、コストつきで大きく並ぶ", J([v, A.step()]));
if (v) { const c = q(A, "[data-showcard]").find((e) => e.getAttribute("aria-label") === "天災 デドダム"); if (c) c.click(); await T.run(0.3); ok(show(A) && /コスト3）を選ぶ/.test(show(A).t), "押したカードのコストで選ぶボタンになる", J(show(A))); inShow(A, /^このカード/); await T.run(3); }
ok(!show(A) && B.z().battle.length === 1, "選んだコスト3だけが対象（コスト1の相手は残る）", J([show(A), B.z().battle.length]));
await T.run(5); B.click(/^今の並びで下に戻す/); await T.run(3);
// ③ 相手の手札を見る
A.set({ hand: ["ハッキング・サーチ", FC], mana: 7 }); B.set({ hand: [JC, FC] }); await T.run(3); A.cast("ハッキング・サーチ"); await T.run(3);
v = show(A); ok(v && v.name === "view" && v.n === 2 && v.t.includes(JC), "相手の手札を見る：大きく並ぶ", J([v, A.step()])); inShow(A, /^確認した$/); await T.run(3); ok(!show(A) && !A.fx(), "確認すると次へ進む", J(A.step()));
// ④ ガチンコ・ジャッジ
A.set({ hand: ["ガチンコ・ジョーカー", FC], mana: 7, deck: ["天災 デドダム", JC, JC, JC, JC] }); B.set({ deck: [FC, JC, JC, JC] }); await T.run(3); A.cast("ガチンコ・ジョーカー"); await T.run(5, () => A.btn(/^ガチンコ・ジャッジする/)); A.click(/^ガチンコ・ジャッジする/); await T.run(3);
v = show(A); ok(v && v.name === "gachi" && v.n === 2 && /自分の勝ち/.test(v.t) && v.tags.join() === "自分：コスト3,相手：コスト1", "ガチンコ・ジャッジ：2枚が並び、勝ち負けが出る", J([v, A.step()])); inShow(A, /^次へ$/); await T.run(2); ok(!show(A) || show(A).name !== "gachi", "次へ進む");
ok(!T.P.errs.length, "エラーなし", J(T.P.errs.slice(0, 2)));
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
