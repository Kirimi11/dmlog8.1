// 担当 gstrike：G・ストライクで選んだ相手のクリーチャーが、そのターン攻撃できないかのテスト：node tools/gstrike-test.mjs
import fs from "node:fs";
const { gsCands, gsBest, noAtkNow, markNoAtk } = await import(new URL("../src/fx/gstrike.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

// ① 選べる相手のクリーチャー
const battle = [
  { n: "攻撃中のA", tap: true, p: 5000 },
  { n: "B", tap: false, p: 3000 },
  { n: "JD", tap: false, p: 9000, ns: 1, na: 1 },
  { n: "選ばれないC", tap: false, p: 8000, nx: 1 },
  { n: "フィールド", nc: 1 },
  { n: null },
  { n: "D", tap: false, p: 7000 },
];
const cs = gsCands(battle);
ok(cs.map((o) => o.n).join(",") === "攻撃中のA,B,D", `攻撃中（タップ）のクリーチャーも選べる・JD/選ばれない/クリーチャーでない/裏向きは選べない（${cs.map((o) => o.n).join(",")}）`);
ok(cs.find((o) => o.n === "D").i === 6, "位置（左から何番目）は盤面のまま");
ok(gsCands(battle, (o) => o.n === "B").every((o) => o.n !== "B"), "「〜によって選ばれない」（ban）は除く");
ok(gsCands(null).length === 0 && gsBest([]) === null, "相手のクリーチャーがいないとき");
// ② CPU が選ぶもの：まだ攻撃できる（アンタップ）・強い・まだ止めていない
ok(gsBest(cs).n === "D", "CPU はアンタップのいちばん強いクリーチャーを選ぶ");
ok(gsBest(gsCands([{ n: "X", tap: false, p: 9000, nk: 1 }, { n: "Y", tap: false, p: 2000 }])).n === "Y", "もう止めているクリーチャーは後回し");
ok(gsBest(gsCands([{ n: "T", tap: true, p: 9000 }])).n === "T", "タップしているものしかいなければ、それを選ぶ（攻撃中も選べる）");
ok(gsBest(gsCands([{ n: "X", tap: false, p: 9000 }, { n: "Y", tap: false, p: 2000 }], undefined, [0])).n === "Y", "2枚目のG・ストライクは、このターンにもう選んだクリーチャーを後回し（相手の盤面が届く前でも）");
// ③ 攻撃する側の印：そのターンだけ
const s = { turn: 4, cards: { a: { n: "A" }, b: { n: "B" } } };
markNoAtk(s, ["b", "zz"]);
ok(noAtkNow(s.cards.b, s) && !noAtkNow(s.cards.a, s), "選ばれたクリーチャーだけ、このターン攻撃できない");
ok(!noAtkNow(s.cards.b, { ...s, turn: 5 }), "次のターンには攻撃できる");
ok(noAtkNow(s.cards.a, { turn: 4, noAtkAll: 4 }), "「すべて攻撃できない」（カルマ コットン）も同じ印");
ok(!noAtkNow(null, s), "カードがないとき");

// ④ SoloPlay.jsx に組み込まれているか（攻撃する側の画面に送る・攻撃を止める・印を出す）
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/to: "noatk", gs: 1/.test(src) && !/vsSend\(\{ t: "req", by: srcName, text: send \}\)/.test(src), "G・ストライクは相手の画面へ「攻撃できない」の効果として送る（ただの文のお願いではない）");
ok(/if \(m\.to === "noatk"\)[\s\S]{0,400}markNoAtk\(s, ids\)/.test(src), "受け取った側で、そのクリーチャーに印を付ける");
ok(/const atkAble = \(id\) => \{\s*const c = st\.cards\[id\];[\s\S]{0,1500}?if \(noAtkLeft\(c, st, igOfS\(st, id\)\)\) return false;/.test(src) && /const canAttack = \(id\) => [^\n]*&& atkAble\(id\);/.test(src), "攻撃ボタン（canAttack）は印のあるクリーチャーを出さない（CPU も canAttack で選ぶ）");
ok(/const attack_? = \(id, target, tidx(?:, mzOk)?\) => \{\s*(?:if \(actHold\("atk"\)\) return;[^\n]*\n\s*)?const c = st\.cards\[id\];[\s\S]{0,1500}?if \(noAtkLeft\(c, st, igOfS\(st, id\)\)\) return flash/.test(src), "攻撃の宣言（ドラッグ・CPU）でも止めて理由を出す");
ok(/noAtkLeft\(c\(id\), st, igOfS\(st, id\)\) \? \{ nk: 1 \}/.test(src) && /b\.nk && vsTurn === "opp"/.test(src), "相手の画面にも「攻撃できない」の印を出す（自分の番の間だけ。担当 redzone：レッドゾーンなどで無視できるときは出さない）");
ok(/\{naTag\(id\)\}/.test(src) && (src.match(/ : bzTags\(id\)\}/g) || []).length >= 2 && /mark\("noatk"\)/.test(src), /* 12-24：印は bzTags にまとめた。混み合う時は短い印「攻✕」 */ "自分の盤面（ふつう・小さい盤面）に「攻撃できない」の印");
ok(/data-cpupick/.test(src) && /gsPick === o/.test(src), "CPU が守る側のとき、G・ストライクで相手のクリーチャーを選ぶ");
ok(/from === "battle" && to !== "battle" && c\.noAtkT != null\) delete c\.noAtkT/.test(src), "バトルゾーンを離れたら印は消える");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
