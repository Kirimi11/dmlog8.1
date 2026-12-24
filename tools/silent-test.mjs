// 担当 silent（2026-12-20）：「自動のはずが、だまって何もしていなかった」効果のテスト：node tools/silent-test.mjs
import fs from "node:fs";
const S6 = await import(new URL("../src/fx/s6.js", import.meta.url).href);
const OE = await import(new URL("../src/fx/oppev.js", import.meta.url).href);
const SB = await import(new URL("../src/fx/statban.js", import.meta.url).href);
const LP = await import(new URL("../src/loopFind.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, t: x.t || "クリーチャー", e: (texts[n] || [""])[0] }; };

// ① 代わりの支払い（「召喚してもよい」が読めていなかった）
const en = S6.s6AltPay(card("邪天 エンヤス＝ゴルギーニ"));
ok(en.length === 1 && en[0].n === 4 && en[0].civs.join() === "光" && !en[0].spell, "エンヤス＝ゴルギーニ：[光(4)]支払って召喚");
const wi = S6.s6AltPay(card("ウィリデ・ゴル・ゲルス"));
ok(wi.length === 1 && wi[0].n === 2 && /多ければ/.test(wi[0].cond), "ウィリデ・ゴル・ゲルス：シールドが相手より多ければ[光(2)]");
const mz = S6.s6AltPay(card("愛銀河マーズ・シンギュラリティ"));
ok(mz.length === 1 && mz[0].n === 3, "マーズ・シンギュラリティ：「召喚してよい」も読む");
const E = await import(new URL("../src/effects.js", import.meta.url).href);
ok(E.selfZoneUse(card("深淵首領 ゴルフ＝ゴルファンタジスタ")).some((u) => u.zones.includes("mana")), "ゴルフ＝ゴルファンタジスタ：マナゾーンからは selfZoneUse が読む（重ねて読まない）");
let altN = 0;
for (const [n, v] of Object.entries(texts)) if (/^[^（(<\n]*このクリーチャーを\[[^\]]+\]支払って(?:自分の\S{2,6}から)?召喚してもよい/m.test(String(v[0] || "").normalize("NFKC")) && S6.s6AltPay(card(n)).length) altN++;
ok(altN >= 20, `「このクリーチャーを[〜]支払って召喚してもよい」の行が読める（${altN}枚）`);

// ② 相手のエレメントが出た時または呪文を唱えた時
const ow = OE.oppEvWatchers(card("ウィリデ・ゴル・ゲルス"));
ok(ow.length === 1 && ow[0].spell && ow[0].elem === "エレメント" && ow[0].oppTurn && ow[0].once && ow[0].capRef, "ウィリデ：相手のターン中・はじめて・エレメントか呪文・コストの比べ");
ok(ow[0].steps.some((y) => y.k === "draw" && y.may) && ow[0].steps.some((y) => y.k === "pick" && y.from === "hand" && y.to === "battle"), "ウィリデ：1枚引いてもよい・手札から出してもよい");
const capped = OE.capOppEv(ow[0].steps, 5);
ok(capped.find((y) => y.k === "pick").f.max === 5, "出たカードがコスト5なら、コスト5以下だけ出せる");
ok(OE.capOppEv(ow[0].steps, null).find((y) => y.k === "pick").f.max == null, "コストがわからなければ比べない");
ok(OE.oppEvHits(ow[0], { kind: "spell", oppTurn: true }) && OE.oppEvHits(ow[0], { kind: "enter", oc: { t: "タマシード" }, oppTurn: true }), "相手のターン：呪文でもタマシードが出ても誘発");
ok(!OE.oppEvHits(ow[0], { kind: "spell", oppTurn: false }), "自分のターン：誘発しない");
ok(!OE.oppEvWatchers(card("終末の監視者 ジ・ウォッチ")).length && E.oppUseWatchers(card("終末の監視者 ジ・ウォッチ")).some((d) => d.spell), "ジ・ウォッチ：前からの読み方（2行に分ける）のままで、重ねて読まない");
ok(!OE.oppEvHits({ elem: "クリーチャー", spell: true }, { kind: "enter", oc: { t: "タマシード" }, oppTurn: true }), "「相手のクリーチャーが出た時」はタマシードでは誘発しない");
ok(!OE.oppEvWatchers(card("冥土人形ロッカ・マグナム")).length, "タップせずに〜（ロッカ・マグナム）はここでは読まない");
ok(!OE.oppEvWatchers(card("ボルシャック・ドラゴン")).length, "関係ないカードは読まない");

// ③ シールドゾーンにカードを置けない
const fu = SB.shieldBans(card("鬼星の絆 フウジン天＆ライジン天"));
ok(fu.length === 1 && fu[0].who === "opp" && fu[0].turn === "opp", "フウジン天＆ライジン天：相手のターン中、相手は置けない");
ok(SB.shieldBanOn(fu[0], "opp", { ownerTurn: false }) && !SB.shieldBanOn(fu[0], "opp", { ownerTurn: true }) && !SB.shieldBanOn(fu[0], "me", { ownerTurn: false }), "相手のターンだけ・相手だけにかかる");
const gk = SB.shieldBans(card("極悪！獄鬼夜城"));
ok(gk.length === 1 && gk[0].who === "both" && /合計6つ以下なら$/.test(gk[0].cond), "獄鬼夜城：条件つきで誰も置けない");
ok(SB.shieldBanOn(gk[0], "me", { ownerTurn: true, condOk: () => true }) && !SB.shieldBanOn(gk[0], "me", { ownerTurn: true, condOk: () => false }) && !SB.shieldBanOn(gk[0], "me", { ownerTurn: true, condOk: () => null }), "条件を満たす時だけ（わからない時は止めない）");
const bn = SB.shieldBans(card("バニャーニャ・タンク"));
ok(bn.length === 1 && bn[0].fromBattle && bn[0].who === "both", "バニャーニャ・タンク：バトルゾーンのクリーチャーだけ");
{
  const prev = { z: { deck: ["d1", "d2"], hand: ["h1"], shield: ["s1"], battle: ["b1"], grave: [] }, cards: { d1: { n: "A" }, d2: { n: "B" }, h1: { n: "C" }, s1: { n: "S" }, b1: { n: "E", under: ["u1"] }, u1: { n: "U" } } };
  const n = JSON.parse(JSON.stringify(prev));
  n.z.deck = ["d2"];
  n.z.shield = ["s1", "d1", "b1", "u1"];
  n.z.battle = [];
  n.cards.b1 = { n: "E", under: [] };
  const back = SB.undoShieldPut(prev, n, () => true);
  ok(back.length === 2 && n.z.shield.join() === "s1" && n.z.deck.join() === "d1,d2" && n.z.battle.join() === "b1" && n.cards.b1.under.join() === "u1", "増えたシールドを元の場所（山札の上・バトルゾーン＋進化元）へ戻す");
  const n2 = JSON.parse(JSON.stringify(prev));
  n2.z.deck = ["d2"];
  n2.z.shield = ["s1", "d1"];
  ok(SB.undoShieldPut(prev, n2, (id, z) => z === "battle").length === 0 && n2.z.shield.length === 2, "バトルゾーンからだけの禁止：山札からは置ける");
}

// ⑤ 行動の制限（一覧に出るだけで止めていなかった書き方）
{
  const E2 = await import(new URL("../src/effects.js", import.meta.url).href);
  const S2 = await import(new URL("../src/fx/s2.js", import.meta.url).href);
  const h = (t, c) => E2.restrictRules(t).some((r) => E2.restrictHits(r, c, "spell"));
  ok(h("相手は光ではない呪文を唱えられない", { c: ["水"] }) && !h("相手は光ではない呪文を唱えられない", { c: ["光", "水"] }), "光ではない呪文：光を持たない呪文だけ止める");
  ok(h("相手は多色ではない呪文を唱えられない", { c: ["火"] }) && !h("相手は多色ではない呪文を唱えられない", { c: ["火", "自然"] }), "多色ではない呪文：単色だけ止める");
  ok(h("相手は呪文を唱えることができない", { c: ["火"] }), "「唱えることができない」も止める");
  ok(E2.restrictRules("相手は、各ターンに一度しか呪文を唱えられない")[0].limit === 1, "各ターンに一度しか：1回まで");
  ok(JSON.stringify(E2.restrictRules("相手は、自身のターンに1回までしか呪文を唱えられない")) === '[{"act":"spell","ownTurn":true,"limit":1}]', "自身のターンに〜：自身のターン中だけ1回まで（中途半端の点検 1・ownTurn）");
  const zen = card("全能ゼンノー");
  ok(!!S2.newBanS2(zen, { t: "クリーチャー", r: [], c: [] }, null, "opp") && !S2.newBanS2(zen, { t: "クリーチャー", r: [], c: [] }, null), "ゼンノー：相手のクリーチャーだけ、出たターンに攻撃できない");
}

// ⑥ 2回目：「誰も〜」・種類・種族・このクリーチャーがはじめてタップした時
{
  const E3 = await import(new URL("../src/effects.js", import.meta.url).href);
  const hc = (t, c) => E3.restrictRules(t).some((r) => E3.restrictHits(r, c, "creature"));
  ok(hc("誰もコスト4以下のクリーチャーを召喚できない", { k: "3", c: ["火"] }) && !hc("誰もコスト4以下のクリーチャーを召喚できない", { k: "5", c: ["火"] }), "誰もコスト4以下のクリーチャーを召喚できない");
  ok(hc("誰もゼニスを召喚できない", { k: "12", c: ["光"], r: ["ゼニス"] }) && !hc("誰もゼニスを召喚できない", { k: "12", c: ["光"], r: ["ドラゴン"] }), "ゼニスだけ止める");
  ok(hc("誰もサイキック・クリーチャーをバトルゾーンに出すことはできない", { k: "7", t: "サイキック・クリーチャー" }) && !hc("誰もサイキック・クリーチャーをバトルゾーンに出すことはできない", { k: "7", t: "クリーチャー" }), "サイキック・クリーチャーだけ止める");
  ok(/ONCE:tap/.test(E3.cleanText(card("ボルバルザーク・紫電・ドラゴン").e)), "紫電・ドラゴン：はじめてタップした時は前からの読み方（ONCE）で動く（重ねて読まない）");
}

// ⑦ 3回目：ほかで動いている常在の文を「自動では処理しません」に出さない
{
  const S2b = await import(new URL("../src/fx/s2.js", import.meta.url).href);
  ok(!S2b.restrictNotesS2(card("神聖牙 US パンク")).some((t) => /エグザイル/.test(t)), "エグザイルの名前の制限は a20 が止めるので「手で確かめる」に出さない");
}

// ⑧ 4回目：相手に頼んでいた「攻撃している相手のクリーチャー」を、自分で選んで動かす（atkNow）
{
  const E4 = await import(new URL("../src/effects.js", import.meta.url).href);
  const st = (n) => (E4.effectsOf(card(n), "oppatk") || { steps: [] }).steps;
  const mk = st("ムカチャッカ")[0];
  ok(mk && mk.k === "oact" && mk.atkNow && mk.to === "grave", "ムカチャッカ：攻撃している相手のクリーチャーを破壊（相手に頼まない）");
  const ms = st("流れ星ムサシ")[0];
  ok(ms && ms.k === "oact" && ms.atkNow && ms.f.pmax === 3000, "流れ星ムサシ：攻撃している相手のパワー3000以下を破壊");
}

// ⑨ 5回目：パワー・コストの合計がN以下になるように選ぶ（書き方のゆれ）
{
  const E5 = await import(new URL("../src/effects.js", import.meta.url).href);
  const f = (t) => (E5.parseFace(t, "spell").steps || [])[0] || {};
  const a = f("パワーの合計が7000以下になるように相手のクリーチャーを2体まで選び、破壊する。");
  ok(a.k === "oact" && a.sumPow === 7000 && a.n === 2 && a.to === "grave", "パワーの合計が先に来る書き方（アークゼオス）");
  const b = f("コストの合計が9以下になるように、相手のクリーチャーを2体まで選び、破壊する。");
  ok(b.k === "oact" && b.sumMax === 9 && b.n === 2, "コストの合計（怒像アゲ）");
  const c = f("相手のクリーチャーを、パワーの合計が4000以下になるように好きな数選ぶ。それらをすべて破壊する。");
  ok(c.k === "oact" && c.sumPow === 4000 && c.n === 99, "「選ぶ。それらをすべて破壊する」（スクラッパーレッド）");
  const d = f("相手のクリーチャーをコストの合計が5以下になるように好きな数選び、持ち主のマナゾーンに置く。");
  ok(d.k === "oact" && d.sumMax === 5 && d.to === "mana", "コストの合計・マナゾーンに置く（リャンジャオ）");
}

// ⑩ 5回目：「（条件、）このクリーチャーは破壊されない／離れない」を、とどまる置換として処理する
{
  const S7b = await import(new URL("../src/fx/s7.js", import.meta.url).href);
  const st = (n) => S7b.s7Rules(card(n)).filter((r) => r.k === "stay");
  ok(st("不死身のブーストグレンオー").some((r) => r.who === "self" && r.ev === "destroy" && !r.cond), "ブーストグレンオー：破壊されない");
  ok(st("凶鬼000号 ゼロヴォイド").some((r) => r.ev === "destroy" && /10枚以上/.test(r.cond)), "ゼロヴォイド：墓地10枚以上なら破壊されない");
  ok(st("アウルーリー-T8").some((r) => r.ev === "leave" && /シールドがなければ/.test(r.cond)), "アウルーリー：シールドがなければ離れない");
}

// ④ ループの省略（マナが全部アンタップする・特定のカード以外アンタップできる）
{
  const mk = (tapM, tapB) => ({ turn: 3, z: { mana: ["m1", "m2", "m3"], battle: ["b1", "b2"], hand: ["h1"], grave: [], shield: [], deck: [] }, cards: { m1: { n: "M", tap: tapM[0] }, m2: { n: "M", tap: tapM[1] }, m3: { n: "N", tap: tapM[2] }, b1: { n: "X", tap: tapB[0] }, b2: { n: "Y", tap: tapB[1] }, h1: { n: "H" } } });
  const a = mk([1, 0, 0], [0, 0]);
  const b = mk([0, 0, 1], [0, 0]);
  ok(LP.boardSigN(a) !== LP.boardSigN(b) && LP.boardSigLoose(a) === LP.boardSigLoose(b), "タップの並びだけ違う盤面：ゆるい比べでは同じ");
  ok(LP.loopResOk(LP.resOf(a), LP.resOf(b)).ok, "アンタップのマナの数が同じ：成立");
  const c = mk([1, 1, 0], [1, 0]);
  const r = LP.loopResOk(LP.resOf(a), LP.resOf(c));
  ok(!r.ok && r.left === 1 && /成立しない/.test(r.why), "1周でマナとカードが減る：成立しない（あと何周か）");
  const d = mk([1, 1, 1], [0, 0]);
  const r2 = LP.loopResOk({ mana: 3, cr: 2 }, { mana: 2, cr: 2 });
  ok(!r2.ok && r2.left === 2, "1周でマナが1枚減る・残り2枚：あと2周");
  // findCycle：タップだけ違う盤面に戻り、ストックが増えた
  const stk1 = { "A|x|[]": 1 }, stk2 = { "A|x|[]": 2 };
  const snaps = [{ sig: LP.boardSigN(a), lsig: LP.boardSigLoose(a), res: LP.resOf(a), stk: stk1, q: 1 }, { sig: LP.boardSigN(b), lsig: LP.boardSigLoose(b), res: LP.resOf(b), stk: stk2, q: 5 }];
  const labels = [{ q: 2, label: "《A》を召喚" }, { q: 3, label: "効果：《A》の能力" }, { q: 4, label: "効果：マナをすべてアンタップ" }];
  const fc = LP.findCycle(snaps, labels, []);
  ok(fc && fc.res && fc.res.loose && fc.res.ok, "タップの並びが違っても1周のループとして見つけ、成立と判定");
  ok(/成立/.test(LP.cycleText({ gain: fc.gain, res: fc.res })), "1周の文に成立が出る");
  const snaps2 = [snaps[0], { ...snaps[1], sig: LP.boardSigN(d), lsig: LP.boardSigLoose(d), res: LP.resOf(d) }];
  const fc2 = LP.findCycle(snaps2, labels, []);
  ok(fc2 && fc2.res && !fc2.res.ok, "マナが減っていくくり返し：見つけるが「成立しない」");
}

// ⑪ 常在2：離れない・破壊されない（原因・期間つき）・ブレイクの置き場所・可能なら攻撃する・攻撃の制限の言い回し
{
  const S7 = await import(new URL("../src/fx/s7.js", import.meta.url).href);
  const S4 = await import(new URL("../src/fx/s4.js", import.meta.url).href);
  const S2 = await import(new URL("../src/fx/s2.js", import.meta.url).href);
  const st = (n) => S7.s7Rules(card(n)).filter((r) => r.k === "stay");
  ok(st("ギガデウス").some((r) => r.who === "self" && r.by === "spell"), "ギガデウス：相手の呪文で離れる時だけとどまる");
  ok(st("恋葉ココア").some((r) => r.notDestroy), "恋葉ココア：破壊以外の方法で離れない");
  ok(st("無限龍王ボルシャック・ライジングNEX").some((r) => r.who === "team" && r.notDestroy), "ライジングNEX：自分のクリーチャーは破壊以外で離れない");
  ok(st("永遠のプリンプリン").some((r) => r.battle && r.ev === "destroy"), "プリンプリン：バトルに負けた時だけとどまる");
  ok(st("青守銀 ヘイサン").some((r) => r.newTurn), "ヘイサン：出たターンだけ離れない");
  ok(st("龍装者 ジスタジオ").some((r) => r.notBl && r.x.f.pmin === 12000), "ジスタジオ：パワー12000以上・バトルに負けた時以外");
  ok(st("範丸の超人").some((r) => r.by === "cr"), "範丸の超人：相手のクリーチャーの能力では離れない");
  ok(st("巨人の覚醒者セツダン").some((r) => r.toOnly === "hand" && r.by === "crspell"), "セツダン：手札に戻される時だけ");
  ok(S7.s7Notes(card("ギガデウス")).length === 0, "ギガデウス：「手で処理」に出さない");
  const bt = (e) => S4.s4BreakTo({ n: "x", e });
  ok((bt("このクリーチャーがシールドをブレイクする時、相手はそれを手札に加えるかわりに墓地に置く。") || {}).to === "grave", "ブレイクしたシールドは墓地へ（「それを」）");
  ok((bt("このクリーチャーが相手のシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに自身の山札の一番下に置く。") || {}).bottom === true, "ブレイクしたシールドは山札の下へ（「相手のシールドを」）");
  const mk = (e) => S2.mustAtkS2({ n: "x", t: "クリーチャー", e });
  ok(mk("相手のクリーチャーは可能なら攻撃する。") === "opp" && mk("クリーチャーはすべて、可能なら攻撃する。") === "all" && mk("自分のクリーチャーはすべて、可能であれば毎ターン攻撃する。") === "team", "可能なら攻撃する：相手・すべて・自分");
  ok(mk("相手のターン中、このクリーチャーがタップされていたら、相手のクリーチャーはすべて、可能なら攻撃する。") === "oppTap", "タップしていれば、相手のクリーチャーは可能なら攻撃する");
  const pr = E.playerRestrictions({ n: "x", t: "クリーチャー", e: "パワー4000以下の相手のクリーチャーは攻撃することができない。" });
  const SB2 = await import(new URL("../src/fx/selfban.js", import.meta.url).href);
  ok(SB2.selfSummonBlocked(card("U・S・A・SIIFU"), { zone: "hand" }) && !SB2.selfSummonBlocked(card("地底探検モーグ"), { zone: "mana" }) && SB2.selfSummonBlocked(card("地底探検モーグ"), { zone: "hand" }), "召喚できない・手札から召喚できない（マナからはよい）");
  ok(SB2.selfSummonBlocked(card("予言者ユーク"), { zone: "hand", castN: 0 }) && !SB2.selfSummonBlocked(card("予言者ユーク"), { zone: "hand", castN: 1 }), "呪文を唱えたターンのみ召喚できる");
  const zr = (t) => { const r = E.restrictionOf(t); return r ? E.restrictRules(r.text) : []; };
  const z1 = zr("相手のクリーチャーは、相手の手札以外から出ない")[0];
  ok(z1 && E.restrictHits(z1, { t: "クリーチャー" }, "put", "grave") && !E.restrictHits(z1, { t: "クリーチャー" }, "put", "hand"), "手札以外から出ない：墓地からは止め、手札からは止めない");
  const z2 = zr("クリーチャーを、墓地からバトルゾーンに出せない")[0];
  ok(z2 && E.restrictHits(z2, { t: "クリーチャー" }, "put", "grave") && !E.restrictHits(z2, { t: "クリーチャー" }, "put", "mana"), "墓地からバトルゾーンに出せない");
  ok(!E.restrictHits(z1, { t: "クリーチャー", k: "3" }, "creature"), "ゾーンの制限は召喚の制限としては見ない");
  ok(zr("すべてのプレイヤーは、各ターン、クリーチャーを2体までしか出せない")[0].limit === 2, "すべてのプレイヤーは〜2体までしか出せない");
  ok(E.noStartUntapCond(card("紅の猛り 天鎖")) && S7.s7CondKnown(E.noStartUntapCond(card("紅の猛り 天鎖"))), "天鎖：シールドが少ない時はアンタップしない（条件が読める）");
  ok(S7.s7CondOn("バトルゾーンにある自分の他のクリーチャーが2体以下なら", { battle: [{ c: { t: "クリーチャー" } }], self: null }) === true, "自分の他のクリーチャーがN体以下なら");
  // 8回目
  ok(S7.s7Rules(card("神聖龍 エモーショナル・ハードコア")).some((r) => r.k === "sel" && r.cond), "条件つきの「相手はこのクリーチャーを選べない」");
  ok(SB.shieldBans({ e: "相手のターン中に、相手が自身のシールドゾーンにカードを置く時、かわりに墓地に置く。" })[0].to === "grave", "シールドゾーンに置くかわりに墓地へ");
  ok(S7.s7Repl({ n: "t8", e: "自分の「サイレントスキル」を持つクリーチャーが破壊される時、墓地に置くかわりに自分の手札に戻す。" }).some((r) => r.who === "ally" && r.dest.to === "hand"), "「KW」を持つ自分のクリーチャーが破壊される時、手札へ");
  ok(E.entryMetas({ n: "t8", e: "相手がドラゴンを出す時、相手はかわりにそれを墓地に置く。" }).some((r) => r.owner === "opp" && r.to === "grave"), "相手がドラゴンを出す時、かわりに墓地へ");
  // 9回目
  const HP = await import(new URL("../src/fx/handprot.js", import.meta.url).href);
  ok(HP.handNoDiscard({ e: "相手の呪文の効果またはクリーチャーの能力によって、自分の手札は捨てられない。" }) && HP.handNoDiscard({ e: "自分の手札は、相手のカードの効果によって捨てられない。" }), "自分の手札は捨てられない（言い回し2つ）");
  ok(S2.noBlockS2({ n: "x", e: "このクリーチャーの攻撃先は変更できない。" }, { n: "b" }, {}), "攻撃先は変更できない＝ブロックされない");
  ok(mk("このクリーチャーが攻撃したターン、自分の他のクリーチャーも、可能であれば攻撃する。") === "afterAtk", "攻撃したターン、自分の他のクリーチャーも可能なら攻撃");
  ok(S7.s7Repl({ n: "t9", e: "このクリーチャーがバトルゾーンから自分の墓地に置かれるとき、裏向きにして自分のシールドに加える。" }).some((r) => r.dest.to === "shield"), "墓地に置かれるとき、シールドに加える（古い書き方）");
  const z3 = zr("誰も超次元ゾーンまたは超GRから、クリーチャーをバトルゾーンに出せない")[0] || E.restrictRules("誰も超次元ゾーンまたは超GRから、クリーチャーをバトルゾーンに出せない")[0];
  ok(z3 && E.restrictHits(z3, { t: "サイキック・クリーチャー" }, "put", "hyper") && E.restrictHits(z3, { t: "クリーチャー" }, "put", "gr") && !E.restrictHits(z3, { t: "クリーチャー" }, "put", "hand"), "超次元ゾーン・超GRから出せない");
  // 10回目
  ok(E.playerGuards({ n: "x", e: "相手のパワー3000以下のクリーチャーはすべて、プレイヤーを攻撃できない。" })[0].maxPow === 3000 && E.playerGuards({ n: "x", e: "相手のサイキック・クリーチャーは、プレイヤーを攻撃できない。" })[0].type === "サイキック", "プレイヤーを攻撃できない（パワー・サイキック）");
  ok(E.restrictRules(E.playerRestrictions({ n: "x", e: "相手の呪文を唱えるコストは無限のマナを必要とする。" })[0].text)[0].paid === true, "無限のマナ：コストを支払う時だけ止める");
  // 11回目
  ok(E.playerRestrictions({ n: "x", e: "このクリーチャーがタップしていれば、すべてのプレイヤーは呪文を唱えられない。" })[0].cond === "このクリーチャーがタップしていれば" && E.restrictRules("すべてのプレイヤーは呪文を唱えられない")[0].act === "spell", "タップしていれば、すべてのプレイヤーは呪文を唱えられない");
  { const g = E.restrictRules(E.restrictionOf("墓地から呪文を唱えられない").text)[0]; ok(g && E.restrictHits(g, { t: "呪文" }, "spell", "grave") && !E.restrictHits(g, { t: "呪文" }, "spell"), "墓地から呪文を唱えられない（手札からは止めない）"); }
  ok(S7.s7Rules(card("Dの侵略 クリム・ゾーン")).some((r) => r.k === "stay" && r.toOnly === "hand"), "手札に戻らない");
  ok(E.restrictRules("相手は自身の山札からカードを墓地に置くことはできない")[0].act === "mill", "山札からカードを墓地に置けない");
  // 12回目
  { const t = (x) => { const r = E.restrictionOf(x); return r ? E.restrictRules(r.text) : []; };
    ok(t("相手は手札以外から呪文を唱えられない")[0].from.includes("grave"), "手札以外から呪文を唱えられない");
    ok(t("誰も、光以外のクリーチャーを召喚したり、光以外の呪文を唱えることはできない").length === 2, "〜したり、〜できない（2つの制限）");
    ok(t("自分はGR召喚できない")[0].zone.only[0] === "gr", "GR召喚できない");
    ok(t("誰も、自身のターン中、コスト5以上の呪文を唱えることはできない")[0].ownTurn === true, "自身のターン中だけの制限");
    ok(E.restrictHits(E.restrictRules("相手は名前に《・》とある呪文を唱えられない")[0], { n: "ア・イ", t: "呪文" }, "spell"), "名前に《・》とある呪文");
    ok(t("相手は、自身のターンに2体しかクリーチャーをバトルゾーンに出せない")[0].limit === 2, "自身のターンにN体しか出せない"); }
  // 13・14回目
  ok(S7.s7CondOn("自分の手札が1枚以下なら", { hand: 1 }) === true && S7.s7CondOn("自分のターンなら", { myTurn: false }) === false, "手札N枚以下・自分のターンなら");
  ok(HP.zoneLocks({ e: "カードは相手の墓地またはマナゾーンを離れず、呪文は相手の墓地またはマナゾーンから唱えられない。" })[0].zones.length === 2, "相手の墓地・マナゾーンを離れない");
  ok(HP.atkTgtRule({ e: "このクリーチャーは光以外のクリーチャーを攻撃できない。" }).only === "光のクリーチャー" && HP.atkTgtRule({ e: "このクリーチャーが攻撃する時、可能なら相手プレイヤーを攻撃する。" }).mustPlayer, "攻撃先の決まり");
  // 16回目：条件の読み取り（マナ・墓地の一覧のカードの数え方の直し）
  { const v = { battle: [{ c: { n: "g", t: "クリーチャー", r: ["ゴッド"], c: ["光"] }, tap: false }], mana: [{ n: "a", t: "呪文", c: ["水"] }], grave: [{ n: "b", t: "クリーチャー", c: ["火"] }], hand: 2, shieldN: 1, oppShieldN: 1, oppBattle: [], self: null };
    ok(S7.s7CondOn("自分のマナゾーンに水のカードが1枚以上あれば", v) === true && S7.s7CondOn("自分の墓地に火のクリーチャーが1体以上あれば", v) === true, "マナ・墓地の文明つきの枚数（前は数えられていなかった）");
    ok(S7.s7CondOn("バトルゾーンに自分のゴッドがあれば", v) === true && S7.s7CondOn("自分の光のクリーチャーまたは光のタマシードが合計1つ以上あれば", v) === true, "自分のXがあれば・シビルカウント"); }
  ok(HP.noBreak({ e: "このクリーチャーはシールドをブレイクできない。" }) && HP.noBreak({ e: "このクリーチャーはシールドを1つもブレイクしない。" }) && !HP.noBreak({ e: "W・ブレイカー" }), "シールドをブレイクできない（0枚）");
  // 18回目
  { const st = E.effectsOf({ n: "t18", t: "呪文", e: "各プレイヤーは自身の山札の上から1枚目を裏向きのまま、新しいシールドとしてそれぞれのシールドゾーンに置く。" }, "spell").steps;
    ok(st.some((y) => y.k === "oact" && y.who === "top" && y.to === "shield") && !st.some((y) => y.k === "opp"), "各プレイヤーは山札の上から1枚目をシールドへ（相手のぶんも自動）"); }
  ok(E.effectsOf({ n: "t18b", t: "ドラグハート・ウエポン", e: "このドラグハートが出た時、相手のクリーチャーを1体選んでもよい。その選んだクリーチャーとこれを装備したクリーチャーをバトルさせる。" }, "creature").steps[0].host === true, "装備したクリーチャーとバトルさせる");
  // 19回目
  ok(E.effectsOf({ n: "t19", t: "クリーチャー", e: "このクリーチャーが、このクリーチャーよりパワーの大きいクリーチャーとのバトルに負けた時、相手のクリーチャーを持ち主のマナゾーンに置く。" }, "blose").steps[0].foe === true, "バトルに負けた時、バトルした相手をマナへ");
  ok(E.effectsOf({ n: "t19b", t: "呪文", e: "自分のクリーチャーと相手のクリーチャーを1体ずつ選び、その2体をバトルさせる。" }, "spell").steps.some((y) => y.k === "oact"), "自分と相手のクリーチャーを1体ずつ選び、バトル");
  ok(E.effectsOf({ n: "t19c", t: "呪文", e: "相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを1000にする。" }, "spell").steps[0].powerSet === 1000, "パワーをNにする");
  ok(pr.length === 1 && E.restrictHits(E.restrictRules(pr[0].text)[0], { n: "a", t: "クリーチャー", p: "3000", k: "3" }, "attack"), "「パワー4000以下の相手のクリーチャーは攻撃することができない」を止める");
}

{
  const E = await import("../src/effects.js"), r = E.restrictRules("次の相手のターン中、相手はクリーチャーを1体までしか出せない");
  ok(r.some((x) => E.restrictHits(x, { n: "a", t: "クリーチャー" }, "creature")) && !r.some((x) => E.restrictHits(x, { n: "b", t: "タマシード" }, "creature")), "「クリーチャーを1体までしか出せない」は、タマシードには関係ない（キャンベロ）");
}

console.log(fail ? `NG ${fail}` : "すべて OK");
if (fail) process.exit(1);
