// デッキの方針（src/cpuDeckPlan.js）のテスト：node tools/cpu-deck-plan-test.mjs
// いちばん大事な決まり：全部の機能を開放していない端末・自己対戦では、方針が端末に置いてあっても、CPUは見ない。
import { readFileSync } from "node:fs";
import { teachPrior } from "../src/cpu.js";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {} };
const src = (f) => new URL("../src/" + f, import.meta.url);
const P = await import(src("cpuDeckPlan.js").href), L = await import(src("cpuLock.js").href), U = await import(src("unlockList.js").href), S = await import(src("cloud/syncCore.js").href), J = await import(src("cpuJoseki.js").href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

const names = "あいうえおかきくけこ".split("").map((x) => `試しのカード${x}`);
const plan = { id: "x", dn: "試しのデッキ", say: "試しに書いた言葉\n2行目", d: names, c: [{ k: "stand", n: names[0], t: 1 }, { k: "until", l: [names[1], names[2]] }, { k: "after", n: names[0], m: names[1] }, { k: "meta", t: 4 }] };
const text = P.planToText(plan), got = P.readPlanText("前の文\r\n" + text.replace(/\n/g, "\r\n  ") + "\n後の文").plan;
ok(got && JSON.stringify([got.c, got.d, got.say, got.dn]) === JSON.stringify([plan.c, plan.d, plan.say, plan.dn]), "貼った文から、書いた通りに読む（前後の文・改行のちがいは気にしない）");
ok(/切れて/.test(P.readPlanText(text.slice(0, text.length * 0.7)).error || ""), "とちゅうで切れた文は、そう言う");
const L0 = text.split("\n");
ok(L0.every((_, i) => i === 0 || !!P.readPlanText(L0.filter((_, j) => j !== i).join("\n")).error), "どの1行が抜けても、読まない");
ok(!!P.readPlanText(text.replace("stand", "spare")).error && !!P.readPlanText("こんにちは").error, "変わった文・ちがう文は読まない");
const p2 = { ...plan, dn: "相手つき", c: [{ k: "seek", n: names[0], l: [names[3], names[4]] }, { k: "toss", l: [names[5], names[6]] }, { k: "burst", t: 2 }, { k: "press", m: "thin", t: 5 }, { k: "cheap", n: names[1], m: names[2] }, { k: "cover", n: names[0] }, { k: "strip", l: [names[1], names[2]], t: 1 }, { k: "strip", l: [names[3]], t: 4 }], vs: [{ dn: "ほかのデッキ", c: [{ k: "until", l: [names[1]] }, { k: "go", n: names[2] }] }] };
const g2 = P.readPlanText(P.planToText(p2)).plan;
ok(g2 && JSON.stringify([g2.c, g2.vs]) === JSON.stringify([p2.c, p2.vs]) && P.planLines(g2).every((t) => t && !/undefined/.test(t)), "相手ごとの動きも、書いた通りに読む");
ok(J.partsNow(g2, { dn: "ほかのデッキ改", names: new Set() })[0].k === "until" && J.partsNow(g2, { dn: "べつ", names: new Set() }) === g2.c && J.partsNow(g2, null) === g2.c, "見分けた相手の時だけ、その動きを先に使う");
const openAll = () => { mem.set("dmlog_lab", "1"); mem.set("dmlog_deck_on", "1"); U.unlockKeys().forEach((f) => (mem.set(`dmlog_unlock_${f}`, "x"), !["lab", "deck"].includes(f) && mem.set(`dmlog_${f}_on`, "1"))); };

ok(!P.putPlan(got) && !mem.has(P.PLAN_KEY), "開放していない端末では、入れられない");
openAll();
ok(L.ownerOn(), "（用意）全部の機能を開放した端末");
ok(P.usePlans().length === 0, "貼っただけでは使わない");
ok(P.putPlan(got, 10) && P.usePlans().length === 1 && !!J.pickJoseki(P.usePlans(), names), "「入れる」を押したら使う");
const id = got.id;
ok(P.putPlan({ ...got, c: [{ k: "stand", n: names[0], t: 2 }] }, 11) && P.allPlans().length === 1 && P.usePlans()[0].c[0].t === 2, "直す・入れ替える");
P.putPlan(got, 12);
ok(P.planLines(P.allPlans()[0]).every((t) => t && !/undefined/.test(t)), "普通の言葉で出る");
ok(!!J.pickJoseki(P.usePlans(), [...names.slice(0, 7), "新しいカード1", "新しいカード2", "新しいカード3"]) && !J.pickJoseki(P.usePlans(), [...names.slice(1), "ほか"]) && !J.pickJoseki(P.usePlans(), [names[0], "ほか1", "ほか2", "ほか3"]), "少し入れ替えたデッキにも合い、軸のカードがない・別のデッキには合わない");
P.setPlan(id, false, 13);
ok(P.usePlans().length === 0, "「止める」で使わなくなる");
P.setPlan(id, true, 14);
// 1つでも閉じている・券がない → 使わない（いちばん新しいパスワードの機能もふくむ）
for (const f of U.unlockKeys().filter((k) => k !== "deck")) { // deck の券は lab の券が兼ねる（unlockList.js の allOpen）
  const k = `dmlog_unlock_${f}`;
  mem.delete(k);
  ok(P.usePlans().length === 0, `${f} の券がない端末では、方針が置いてあっても使わない`);
  mem.set(k, "x");
}
const last = U.derivedKeys().slice(-1)[0];
if (last) { mem.delete(`dmlog_${last}_on`); ok(P.usePlans().length === 0, "いちばん新しい機能を開いていない端末では使わない"); mem.set(`dmlog_${last}_on`, "1"); }

// 本体：方針を見る所は1か所だけで、自己対戦（cpuFast）では見ない
const solo = readFileSync(src("SoloPlay.jsx"), "utf8");
// 12-29：方針の「残す・先に使う」は、デッキの回し方（自動の「使う予定のターン」）より先。安くする使い方（J・O・E など）のカードにも効く
{ const h = (k) => teachPrior("charge", { n: "札", tags: {} }, null, k).v || 0; let a = 0, b = 0; try { a = h({ turn: 1, deck: { want: { 札: 3 } } }); b = h({ turn: 1, deck: { want: {} } }); } catch { /* 下で NG */ } ok(a < 0 && !b, "回し方の「使う予定」は、マナに置く点を下げる（方針を見る時は外す）"); }
ok(/const ctxJo = \{ \.\.\.ctx, deck: ctx\.deck \? \{ \.\.\.ctx\.deck, want: \{\} \}/.test(solo) && (solo.match(/teachPrior\("(?:charge|use)", [^)]*ctxJo/g) || []).length === 4, "方針で札を替えてよいかは、回し方を外して見る");
ok(!/!\(u && u\.altKey\)/.test(solo), "安くする使い方のカードも、方針と記録に入る");
ok((solo.match(/usePlans\(\)/g) || []).length === 1 && solo.includes("...(cpuFast ? [] : usePlans())"), "本体が方針を見るのは1か所で、自己対戦では見ない");
["cpuSelfWorker.js", "cpuSelfBg.js", "cpuTalk.js", "cpuThink.js"].forEach((f) => { let t = ""; try { t = readFileSync(src(f), "utf8"); } catch { /* ないファイル */ } ok(!/cpuDeckPlan|dmlog_cpu_dplan/.test(t), `${f} は方針を読まない`); });
ok(!/dplan|cpuDeckPlan/.test(readFileSync(new URL("../api/report.js", import.meta.url), "utf8") + readFileSync(src("report/ReportSheet.jsx"), "utf8")), "不具合の報告に方針は入らない");

// まとめ方・引き継ぎ
const a = { list: [{ id: "t1", at: 5, st: "on" }] }, b = { list: [{ id: "t1", at: 9, st: "off" }, { id: "t2", at: 1, st: "new" }] };
const m = JSON.parse(S.mergeValue(P.PLAN_KEY, JSON.stringify(a), JSON.stringify(b)));
ok(m.list.length === 2 && m.list.find((x) => x.id === "t1").st === "off", "2つの端末：方針ごとに新しいほう");
const kept = P.plansRaw();
P.dropPlan(id, 20);
ok(P.allPlans().length === 0 && P.usePlans().length === 0, "消せる");
ok(P.mergePlans(P.plansRaw(), kept).list.every((x) => x.del), "消した物は、ほかの端末とまとめても戻らない");
P.putPlan(got, 30);
ok(P.allPlans().length === 1, "消したあとに、また入れられる");
ok(S.isSyncedKey(P.PLAN_KEY), "引き継ぎ・書き出しに入る");
const v = mem.get(P.PLAN_KEY), z = await S.sealValue(P.PLAN_KEY, "ABCDEFGH23456789", v);
ok(!z.includes("試し") && !z.includes("stand") && !atob(z.split(":")[2]).includes("stand"), "サーバーへ送る形は読めない");
ok((await S.openValue(P.PLAN_KEY, "ABCDEFGH23456789", z)) === v, "同じ引き継ぎコードなら元にもどる");
ok(await S.openValue(P.PLAN_KEY, "ZZZZZZZZ23456789", z).then(() => false, () => true), "ちがうコードでは開けない");
ok((await S.sealValue("dmlog_theme", "A", "red")) === "red", "ほかのデータの送り方は前のまま");

// 部品の動き（名前は試しの物）
const st = { t: 3, hand: [names[0], names[2]], mana: [names[3], names[3]], battle: [], grave: [], civ: (n) => (n === names[0] ? ["光", "自然"] : n === names[2] ? ["光"] : ["自然"]) };
const ps = [{ k: "stand", n: names[0], t: 1 }];
ok(J.civFit(st.civ, names[0], st.mana) === 1 && J.civFit(st.civ, names[0], [...st.mana, names[2]]) === 2, "出したいカードの文明を数える");
ok(J.joCharge(ps, st, [names[3], names[2], names[0]]) === 1, "足りない文明のカードをマナに置く");
ok(J.joUse(ps, { ...st, used: new Set() }, [names[2], names[0]], names[2]) === names[0], "場にいなければ、先に出す");
const pf = [{ k: "pref", n: names[0], m: "big", t: 4 }, { k: "pref", n: names[2], m: "cut", t: 4 }], tr = (o) => (k) => o[k] || 0;
ok(J.joUse(pf, { ...st, trait: tr({ big: 0.6, cut: 0.9 }) }, [names[0], names[2]], names[0]) === names[2] && J.joUse(pf, { ...st, trait: tr({ big: 0.9, cut: 0.6 }) }, [names[0], names[2]], names[2]) === names[0], "相手の性質に合うカードを先に使う");
ok(J.joUse(pf, { ...st, trait: tr({}) }, [names[0], names[2]], names[0]) === names[0] && J.joUse(pf, st, [names[0], names[2]], names[0]) === names[0], "相手がわからない間は、今の考えのまま");
ok(J.lookCount("このタマシードが出た時、自分の山札の上から2枚をマナゾーンに置く。相手はカードを1枚引く。") === 2 && J.lookCount("カードを3枚引いてもよい。") === 3 && J.lookCount("自分の山札の上から1枚目をタップしてマナゾーンに置く。") === 1, "山札を何枚見られるかを、文から数える");
const sk = [{ k: "seek", n: names[0], l: [names[3]] }], ss = { ...st, battle: [names[0], names[0]], mana: [names[5]], free: 3, look: (n) => ({ [names[1]]: { see: 3, cost: 2 }, [names[2]]: { see: 2, cost: 1 }, [names[3]]: { see: 0, cost: 1 } })[n] || { see: 0, cost: 3 } };
ok(J.joUse(sk, ss, [names[1], names[2], names[4]], names[4]) === names[2] && J.joSeekPick(sk, ss, names[3]) > J.joSeekPick(sk, ss, names[2]) && J.joSeekPick(sk, ss, names[2]) > J.joSeekPick(sk, ss, names[4]), "足りない部品がある間は、少ないマナで多く見られるカードから使う・戻す");
ok(J.joUse(sk, { ...ss, mana: [names[3]] }, [names[1], names[2], names[4]], names[4]) === names[4], "部品がそろえば、今の考えにもどる");
ok(J.joAtk([{ k: "burst", t: 2 }], 5, false, [], null, 1) === -1 && J.joAtk([{ k: "burst", t: 2 }], 5, false, [], null, 2) === 1, "とどめ＋余分の打点がそろうまで待ち、そろったら攻撃する");
ok(J.joPick([{ k: "toss", l: [names[5], names[6]] }], names[5], "toss") > J.joPick([{ k: "toss", l: [names[5], names[6]] }], names[6], "toss") && J.joPick([], names[5], "toss") === 0, "捨てる順");
{ const st = { t: 3, hand: [], mana: [], battle: [names[1]], grave: [] }, ps = [{ k: "go", n: names[0] }, { k: "stand", n: names[1], t: 2 }, { k: "spare", n: names[2], t: 1 }]; ok(J.joPut(ps, st, names[1]) > J.joPut(ps, st, names[0]) && J.joPut(ps, st, names[0]) > J.joPut(ps, st, names[2]) && J.joPut(ps, st, names[5]) === 0 && J.joPut(ps, { ...st, battle: [names[0]] }, names[0]) === 0, "効果で場に出すカードの好み"); }
{ const jv = { c: [{ k: "go", n: "ア" }], vs: [{ dn: "共通", c: [{ k: "go", n: "イ" }] }, { dn: "片方", c: [{ k: "go", n: "ウ" }] }] }, dk = [{ dn: "甲", names: new Set(["x", "y", "共通札"]) }, { dn: "乙", names: new Set(["x", "y", "共通札", "片方札"]) }], g = (seen) => J.partsNow(jv, J.readFoe(seen, dk), seen, dk).map((p) => p.n).join("");
  ok(g(["x", "y"]) === "イア" && g(["x"]) === "ア" && g(["z", "片方札"]) === "ウア" && g(["z", "w"]) === "ア", "相手ごとの動き：デッキが1つに決まらなくても、合うデッキ全部に入っているカードなら使う"); }
const sp = [{ k: "strip", l: [names[1], names[2]], t: 1 }, { k: "strip", l: [names[3]], t: 4 }];
ok(J.joStrip(sp, [names[2], names[3]]) === names[2] && J.joStrip(sp, [names[1], names[2], names[3]]) === names[3] && J.joStrip(sp, [names[5]]) === "" && J.joStrip([], [names[1]]) === "", "相手の手札から捨てさせる物：少ない役から");
const F = (await import(src("cpuMeta.js").href)).foeTraits, card = (e, k, t = "クリーチャー") => ({ n: e, q: 4, c: { e, k: String(k), t, p: "2000", c: ["火"] } });
const fc = F([card("このクリーチャーの召喚コストを2少なくする。", 4), card("", 3)]), fr = F([card("スピードアタッカー", 3), card("", 2)]);
ok(fc.cut > 0.5 && fc.rush < 0.3 && fr.rush > 0.5 && fr.cut === 0 && F([]).big === 0, "デッキの性質を、名前ではなくカードの文から読む");
ok(J.joAtk([{ k: "until", l: [names[1]] }], 9, false, []) === -1 && J.joAtk([{ k: "until", l: [names[1]] }], 9, false, [names[1]]) === 0, "決めたカードが場に出るまで、相手プレイヤーを攻撃しない");
console.log(fail ? `NG ${fail}件` : "全部 OK");
process.exit(fail ? 1 : 0);
