// 担当 magnum：百発人形マグナム（タップせずに出した・唱えた時）と、炎氷渦と鎮魂禍の決断（[水/闇/火(4)]支払って唱える）のテスト：node tools/magnum-test.mjs
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const M = await import(new URL("../src/fx/magnum.js", import.meta.url).href);
const S6 = await import(new URL("../src/fx/s6.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, e: (texts[n] || [""])[0] }; };

// ① 読み取り
const hy = M.magnumOf(card("百発人形マグナム"));
ok(hy.length === 1 && hy[0].cre && hy[0].xg && hy[0].spell && !hy[0].that, "百発人形マグナム：クリーチャー・クロスギア・呪文、自分のクリーチャーを選んで破壊");
const ha = M.magnumOf(card("早撃人形マグナム"));
ok(ha.length === 1 && ha[0].cre && !ha[0].xg && !ha[0].spell && ha[0].that, "早撃人形マグナム：出たクリーチャーを破壊");
ok(!M.magnumOf(card("ボルシャック・ドラゴン")).length, "関係ないカードは読まない");

// ② 払ったか
ok(M.magPaidOf({ mana: 3 }) === true, "マナを3枚タップ：払った");
ok(M.magPaidOf({ mana: 0, payMana: false, cost: 4 }) === true, "手でタップする設定のふつうの召喚：払った");
ok(M.magPaidOf({ mana: 0, payMana: true, cost: 4 }) === false, "払う設定で1枚もタップしていない：タップせずに");
ok(M.magPaidOf({ mana: 0, alt: { label: "G・ゼロ" } }) === false, "G・ゼロ：タップせずに");
ok(M.magPaidOf({ mana: 0, alt: { label: "代わりのコスト" } }) === false, "代わりのコスト：タップせずに");
ok(M.magPaidOf({ mana: 0, alt: { label: "[水/闇/火(4)]支払い", cost: 4 } }) === true, "[水/闇/火(4)]支払い：払った");
ok(M.magPaidOf({ mana: 0, cost: 0 }) === false, "コスト0：タップせずに");
// マナ爆誕：「マナ爆誕N（このクリーチャーを自分のマナゾーンから、コストNを支払って召喚してもよい）」はマナを払う。マナ爆誕0 は「コストを支払わずに召喚」
ok(M.magPaidOf({ mana: 0, alt: { label: "マナ爆誕", cost: 0 } }) === false, "マナ爆誕0：タップせずに");
ok(M.magPaidOf({ mana: 0, alt: { label: "マナ爆誕", cost: 6 } }) === true && M.magPaidOf({ mana: 6, payMana: true, alt: { label: "マナ爆誕", cost: 6 } }) === true, "マナ爆誕6：マナをタップして払う");

// ③ 当たるか
const mine = { w: "m1", n: "百発人形マグナム", c: card("百発人形マグナム"), mine: true };
const opp = { w: null, n: "百発人形マグナム", c: card("百発人形マグナム"), mine: false };
const haya = { w: "h1", n: "早撃人形マグナム", c: card("早撃人形マグナム"), mine: true };
ok(M.magnumHits([mine, opp], [{ id: "x", k: "cre" }]).length === 2, "自分と相手のマグナムが1回ずつ");
ok(M.magnumHits([mine], [{ id: "x", k: "spell" }]).length === 1 && M.magnumHits([haya], [{ id: "x", k: "spell" }]).length === 0, "呪文は百発人形マグナムだけ");
ok(M.magnumHits([haya], [{ id: "x", k: "xg" }]).length === 0 && M.magnumHits([mine], [{ id: "x", k: "xg" }]).length === 1, "クロスギアは百発人形マグナムだけ");
const so = M.magnumSteps(M.magnumHits([opp], [{ id: "x", k: "cre" }])[0], "X")[0];
ok(so.k === "pick" && so.from === "battle" && so.n === 1 && !so.may && !so.upTo && so.forOpp && so.to === "grave", "相手のマグナム：自分のクリーチャーを必ず1体選んで破壊");
const sm = M.magnumSteps(M.magnumHits([mine], [{ id: "x", k: "cre" }])[0], "X")[0];
ok(sm.k === "pick" && !sm.forOpp, "自分のマグナム：自分のクリーチャーを1体選んで破壊");
const sh = M.magnumSteps(M.magnumHits([haya], [{ id: "x", k: "cre" }])[0], "X")[0];
ok(sh.k === "self" && sh.src === "x" && sh.to === "grave", "早撃人形マグナム：出たクリーチャーを破壊");

// ④ 炎氷渦と鎮魂禍の決断
const kc = card("炎氷渦と鎮魂禍の決断");
const ap = S6.s6AltPay(kc);
ok(ap.length === 1 && ap[0].spell && ap[0].n === 4 && ap[0].civs.join("/") === "水/闇/火" && /墓地にカードが6枚以上/.test(ap[0].cond), "[水/闇/火(4)]支払って唱える（墓地6枚以上）を読む");
const opts = (g) => S6.s6AltOptions({ id: 1, c: kc, zone: "hand", battle: [], condEval: () => g });
ok(opts(true).length === 1 && opts(true)[0].spell && opts(true)[0].alt.cost === 4 && opts(true)[0].alt.civs.length === 3, "使う画面に「[水/闇/火(4)]を支払って唱える」");
ok(opts(false).length === 0, "墓地が5枚以下なら出さない");
ok(!S6.s6AltPay(card("アクア・サーファー")).length, "関係ないカードは読まない");
const st = E.effectsOf(kc, "spell").steps;
ok(st.length === 1 && st[0].k === "modes" && st[0].n === 2 && st[0].rep, "効果は「2回選ぶ（同じものも）」だけ（前は「墓地6枚以上あれば」が効果の条件になっていた）");
const o1 = st[0].options[0].steps.map((x) => x.k).join(",");
ok(o1 === "all,draw,draw" && st[0].options[0].steps[1].dynN && st[0].options[0].steps[2].n === 1, "手札をすべて捨て、その枚数より1枚多く引く（前は引かなかった）");
ok(st[0].options[2].steps.map((x) => x.k).join(",") === "pick,grant,eot", "墓地からコスト5以下を出し、スピードアタッカー・ターンの終わりに破壊");
// ペダンティック（そうしたら、つき）は、使い方で選ぶ（12-29。続きは唱えた時の効果）
ok(S6.s6AltPay({ t: "呪文", e: "この呪文を[光(4)]支払って唱えてもよい。そうしたら、カードを1枚引く。" })[0].apl, "「そうしたら、」つきの呪文も使い方で選ぶ");

console.log(fail ? `${fail} NG` : "ALL OK");
process.exit(fail ? 1 : 0);
