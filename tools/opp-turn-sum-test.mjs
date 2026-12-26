// 相手のターンのまとめ（12-26。src/oppTurnSum.js）：node tools/opp-turn-sum-test.mjs
import { oppTurnSum, cpuSecret } from "../src/oppTurnSum.js";
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const T0 = "4ターン目へ（マナとバトルを全アンタップ・1枚ドロー）", T9 = "4ターン目を終了", S = (l, entries = [], idx) => oppTurnSum({ log: ["3ターン目へ（1枚ドロー）", "《前のターン》を使う（マナ3枚をタップ）", "3ターン目を終了", "相手のターンの終わり", T0, ...l, T9, "《後のブロック》でブロック"].map((x, i) => ({ i, l: x, t: 4 })), entries, idx, spellOf: (n) => n === "呪文" });
const tx = (r) => r.lines.map((x) => x.t);
ok("マナに置いただけの時は出さない", !S(["《A》を手札からマナゾーンへ"]).lines.length);
{ const r = S(["《A／a》を使う（マナ2枚をタップ）", "《B／b》を唱える（マナ2枚をタップ）", "《B／b》の効果を解決（墓地へ）", "効果：《C》を、相手の墓地からコストを支払わないで唱える（《A》の効果）", "効果：《D》を手札からバトルゾーンへ", "効果：カードを2枚引く"]);
  ok("出した・唱えた・引いた", tx(r).join("/") === "《A》《D》を出した/《b》《C》を唱えた/効果でカードを2枚引いた", tx(r).join("/")); }
{ const r = S(["CPUの計画：2ターン目に《ひみつ》（マナには《ひみつ2》）", "CPU（AI）：《A》で攻撃する（自信 100%）", "カードを1枚引く"]); ok("CPUの考え（手札の中身）は、まとめにも一覧にも出さない", !/ひみつ|CPU/.test(JSON.stringify(r)), JSON.stringify(r)); }
ok("前のターン・自分の番のあとの記録は入れない", !/前のターン|後のブロック/.test(JSON.stringify(S(["《A》を使う（マナ1枚をタップ）"]))));
{ const c = (n) => ({ n, under: [] }), a = { cards: { 1: c("マイ"), 2: c("進化元"), 3: c("手札1"), 4: c("戻り"), 9: { n: "進化", under: [2] }, s: c("S") }, z: { battle: ["1", "2", "4"], hand: ["3"], grave: [], shield: ["s", "t", "u"], mana: [], deck: [] } };
  a.cards[9].under = ["2"];
  const b = { ...a, z: { ...a.z, battle: ["9"], hand: ["4", "s"], grave: ["1", "3"], shield: ["t", "u"] } };
  const es = [{ label: "3ターン目を終了", st: a }, { label: "相手の《A》の効果：《マイ》を破壊", st: a }, { label: "相手の《A》の効果：《手札1》を手札から墓地へ", st: b }, { label: "相手のターンの終わり", st: b }, { label: T0, st: { ...b, z: { ...b.z, battle: [] } } }];
  const r = tx(S(["《A》で相手プレイヤーを攻撃", "《A》の攻撃：相手のシールドを1枚ブレイク"], es));
  ok("自分が失ったものが先。進化で下に入ったカードは数えない", r[0] === "あなたの《マイ》が破壊された" && r[1] === "あなたの《戻り》が手札に戻された" && r[2] === "シールドが1枚減った（残り2枚）：《A》が攻撃" && r[3] === "手札を1枚捨てた：《手札1》" && !/進化元/.test(r.join()), r.join("/")); }
{ const hid = ["CPUの計画：2ターン目に《A》", "CPUの判断：《A》はマナに置かず", "CPUのコンボ：《A》→《B》（1ターン後にそろう）", "CPU（AI）：迷ったので Gemini に聞いた →《A》をマナに置く", "CPUの手読み：《A》", "CPU：デッキに教えてもらったとおり、3ターン目に《A》を使う"], see = ["CPU（AI）：《A》で攻撃する（自信 90%）", "CPU（AI）：《A》は攻撃しない（自信 90%）", "CPUの読み：相手は「赤単」", "《A》を使う（マナ2枚をタップ）", "CPU：《A》の処理を進められないので、ここで中止しました"];
  ok("対戦中のログ：CPUの手札が分かる行だけを隠す", hid.every(cpuSecret) && !see.some(cpuSecret)); }
const T = await two("os"), KN = "予言者クルト", BG = "うごめく者ボーン・グール";
await T.start();
const { A, B } = T, box = (s) => s.w.document.querySelectorAll("button").find((b) => b.getAttribute("data-oppsum"));
A.set({ battle: [KN], hand: [KN], mana: 2 }); await T.run(2);
A.click(/ターン終了/); ok("相手の番になる", await T.run(20, () => B.S().vsTurn === "me" && B.st().turn > 0 && /ターン終了/.test(B.txt()))); await T.run(4);
B.set({ hand: [BG, KN], mana: 5 }); await T.run(2);
B.S().change(`《${BG}》を使う（マナ2枚をタップ）`, (s) => { const id = s.z.hand.find((i) => s.cards[i].n === BG); s.z.hand = s.z.hand.filter((x) => x !== id); s.z.battle.push(id); });
await T.run(2); ok("相手の番の間は出ない", !box(A));
B.click(/ターン終了/); ok("自分の番に戻る", await T.run(20, () => A.S().vsTurn === "me")); await T.run(3);
ok("自分の番の始めに、まとめが出る", !!box(A) && box(A).getAttribute("data-oppsum") === "big" && A.txt().includes(`《${BG}》を出した`), A.txt().slice(0, 300));
await T.run(9); ok("しばらくすると小さくなる", !!box(A) && box(A).getAttribute("data-oppsum") === "min");
box(A).click(); await T.run(1); ok("押すと全部見える", /した事を順番に/.test(A.txt()));
ok("CPUやほかの人の画面には出ない", !box(B));
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
