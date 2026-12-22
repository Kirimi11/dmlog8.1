// 続き14：手札・マナゾーンで働く「自分のクリーチャーが攻撃する時」（src/fx/zoneatk.js と SoloPlay の allyAtk・atkEnd）
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const Z = await import(new URL("../src/fx/zoneatk.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, e: (texts[n] || [""])[0] }; };
const bal = card("龍装者 バルチュリス"), ct7 = card("爆裂英雄 C・T・7"), dj = card("黒魔誕ダーク・ジオス"), bar = card("切札連結 バロムレイズ");
const ib = Z.zoneAtkInfo(bal)[0], ic = Z.zoneAtkInfo(ct7)[0], id = Z.zoneAtkInfo(dj)[0], ir = Z.zoneAtkInfo(bar)[0];
ok(ib && ib.zone === "hand" && ib.nth === 2 && ib.after && ib.notEnt === "龍装者 バルチュリス", "バルチュリス：手札・2度目の攻撃・攻撃の後・このターン出ていなければ");
ok(ic && ic.zone === "hand" && ic.draw === 7 && ic.notEnt === "爆裂英雄 C・T・7", "C・T・7：手札・7枚以上引いた・このターン出ていなければ");
ok(id && id.zone === "mana" && id.nth === 2 && id.noneBattle === "黒魔誕ダーク・ジオス", "ダーク・ジオス：マナゾーン・2度目の攻撃・バトルゾーンになければ");
ok(ir && ir.zone === "hand" && ir.pay && ir.pay.civ === "火" && ir.pay.n === 1 && ir.f.min === 2, "バロムレイズ：コスト2以上の進化クリーチャーの攻撃で[火(1)]支払って召喚");
ok([bal, ct7, dj, bar].every((c) => !E.allyAtkWatchers(c).length), "バトルゾーンの「攻撃する時」としては読まない（手で処理を出さない）");
// 誘発の条件
const s = (o) => ({ z: { hand: [1], mana: [2], battle: [3] }, cards: { 1: { n: "龍装者 バルチュリス" }, 2: { n: "黒魔誕ダーク・ジオス" }, 3: { n: "x", up: true } }, atkN: 2, drawT: 0, entT: [], ...o });
ok(Z.zoneAtkFires(s(), 1, ib) && !Z.zoneAtkFires(s({ atkN: 1 }), 1, ib) && !Z.zoneAtkFires(s({ atkN: 3 }), 1, ib), "バルチュリス：2度目の攻撃だけ");
ok(!Z.zoneAtkFires(s({ entT: [9], cards: { 1: { n: "龍装者 バルチュリス" }, 9: { n: "龍装者 バルチュリス" } } }), 1, { ...ib, nth: 0 }), "バルチュリス：このターンに同じ名前が出ていれば出さない");
ok(!Z.zoneAtkFires(s({ z: { hand: [], mana: [2], battle: [] } }), 1, ib), "手札にないなら誘発しない");
ok(Z.zoneAtkFires(s({ drawT: 7 }), 1, ic) && !Z.zoneAtkFires(s({ drawT: 6 }), 1, ic), "C・T・7：このターン7枚以上引いていれば");
ok(Z.zoneAtkFires(s(), 2, id) && !Z.zoneAtkFires(s({ cards: { 2: { n: "黒魔誕ダーク・ジオス" }, 3: { n: "黒魔誕ダーク・ジオス", up: true } } }), 2, id), "ダーク・ジオス：自分の《ダーク・ジオス》がバトルゾーンになければ");
ok(Z.zoneAtkFires(s(), 1, ir, (f) => f.evo && f.min === 2) && !Z.zoneAtkFires(s(), 1, ir, () => false), "バロムレイズ：攻撃クリーチャーがコスト2以上の進化クリーチャーなら");
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/zoneAtkInfo\(hc\.c\)[\s\S]{0,900}to: "zoneOut"[\s\S]{0,900}k: "self", to: "battle", sum: true, paid: true, ifPrev: true/.test(src), "allyAtk：手札・マナゾーンのカードを見て、攻撃の後の予約・支払って召喚");
ok(/a\.to === "zoneOut"[\s\S]{0,600}zoneAtkFires\(s0, a\.h, \{ \.\.\.a\.info, nth: 0 \}/.test(src), "atkEnd：攻撃の後に条件を見直して出す");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
