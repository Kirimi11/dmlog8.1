// 担当 redzone：「攻撃できない効果を無視する」能力（レッドゾーンなど）のテスト：node tools/redzone-test.mjs
import fs from "node:fs";
const { atkIgnoreRules, atkIgnore, noAtkLeft, noAtkIgnored } = await import(new URL("../src/fx/redzone.js", import.meta.url).href);
const { markNoAtk } = await import(new URL("../src/fx/gstrike.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n, t = "クリーチャー") => ({ n, e: (texts[n] || [""])[0], t });
const plain = { n: "ふつうのクリーチャー", e: "W・ブレイカー", t: "クリーチャー" };
const blocker = { n: "ブロッカー持ち", e: "ブロッカー\nW・ブレイカー", t: "クリーチャー" };

// ① 能力の読み取り（実際のカードの文）
const rz = card("轟く邪道 レッドゾーン");
ok(/相手のカードによる攻撃できない効果を無視/.test(rz.e), "レッドゾーンの文がある");
ok(JSON.stringify(atkIgnoreRules(rz)) === JSON.stringify([{ who: "team", opp: true, tgt: true }]), "レッドゾーン：自分のクリーチャー・相手のカードの効果だけ・攻撃されないも無視");
ok(JSON.stringify(atkIgnoreRules(card("切札電融 リュウセール・カイザー"))) === JSON.stringify([{ who: "team", opp: true, tgt: true }]), "リュウセール・カイザーも同じ");
ok(JSON.stringify(atkIgnoreRules(card("仮面のマジン・クロスノーム"))) === JSON.stringify([{ who: "self", opp: true, tgt: true }]), "クロスノーム：このクリーチャーだけ");
ok(JSON.stringify(atkIgnoreRules(card("震空の鎖 メタルモグラ"))) === JSON.stringify([{ who: "team", opp: false, tgt: true }]), "メタルモグラ：自分のものも含めてすべて（攻撃されないクリーチャーにも攻撃できる：Q&A 39079）");
ok(atkIgnoreRules(card("白騎士の開眼者ウッズ"))[0]?.blk === 1, "ウッズ：「ブロッカー」を持つものだけ");
ok(atkIgnoreRules(card("音奏 バグバイブス"))[0]?.gr === 3 && atkIgnoreRules(card("音奏 バグバイブス"))[0]?.who === "team", "バグバイブス：GR3体以上・自分のクリーチャー");
ok(atkIgnoreRules(card("音奏 アサラト"))[0]?.who === "self" && atkIgnoreRules(card("音奏 アサラト"))[0]?.gr === 3, "アサラト：GR3体以上・このクリーチャー");
ok(atkIgnoreRules(card("覚醒の精霊ダイヤモンド・エイヴン")).length === 0, "「相手プレイヤーを攻撃できない」だけを無視するもの（エイヴン）は入らない");
ok(atkIgnoreRules(card("王来文具ケシキング")).length === 0, "ケシキング（プレイヤーを攻撃できない能力）は入らない");
ok(atkIgnoreRules(card("雷電の覚醒者グレート・チャクラ")).length === 0, "HF−（条件つき）は自動で扱わない");
ok(atkIgnoreRules(card("轟く侵略 レッドゾーン")).length === 0, "轟く侵略 レッドゾーンには無い");

// ② まとめ
const igR = atkIgnore(plain, [{ c: rz, n: rz.n }, { c: plain, n: plain.n, self: true }]);
ok(igR.opp && igR.tgt && !igR.any && igR.by === "轟く邪道 レッドゾーン", "レッドゾーンがいれば、他の自分のクリーチャーも相手の効果を無視");
const igX = atkIgnore(plain, [{ c: card("仮面のマジン・クロスノーム"), n: "クロスノーム" }, { c: plain, n: plain.n, self: true }]);
ok(!igX.opp, "クロスノームは他のクリーチャーには効かない");
ok(atkIgnore(card("仮面のマジン・クロスノーム"), [{ c: card("仮面のマジン・クロスノーム"), n: "クロスノーム", self: true }]).opp, "クロスノーム自身は無視できる");
ok(!atkIgnore(plain, [{ c: card("白騎士の開眼者ウッズ"), n: "ウッズ" }]).any && atkIgnore(blocker, [{ c: card("白騎士の開眼者ウッズ"), n: "ウッズ" }]).any, "ウッズ：ブロッカーだけ");
ok(!atkIgnore(plain, [{ c: card("音奏 バグバイブス"), n: "バグ" }], 2).any && atkIgnore(plain, [{ c: card("音奏 バグバイブス"), n: "バグ" }], 3).any, "バグバイブス：GR3体から");
ok(!atkIgnore(plain, [{ c: plain, n: plain.n, self: true }]).opp, "無視の能力がなければ何もしない");

// ③ G・ストライクの印
const s = { turn: 5, noAtkAll: null, cards: { 1: { n: "A" }, 2: { n: "B" } } };
markNoAtk(s, [1]);
ok(noAtkLeft(s.cards[1], s, null), "印があれば攻撃できない（無視なし）");
ok(!noAtkLeft(s.cards[1], s, igR), "レッドゾーンがいれば G・ストライクの印を無視して攻撃できる（Q&A 47380）");
ok(noAtkIgnored(s.cards[1], s, igR), "無視しているときは「無視して攻撃できる」を出す");
ok(noAtkLeft(s.cards[1], s, { any: false, opp: false }), "レッドゾーンが離れたら（無視がなくなれば）また攻撃できない（Q&A 47377）");
ok(!noAtkLeft(s.cards[2], s, null) && !noAtkIgnored(s.cards[2], s, null), "印のないクリーチャーはそのまま");
ok(!noAtkLeft(s.cards[1], { ...s, turn: 6 }, null), "次のターンは印が消える");
const s2 = { turn: 5, noAtkAll: 5, cards: { 1: { n: "A" } } };
ok(noAtkLeft(s2.cards[1], s2, null) && !noAtkLeft(s2.cards[1], s2, igR), "カルマ コットン（すべて攻撃できない）もレッドゾーンで無視");
const s3 = { turn: 5, cards: { 1: { n: "A", noAtkT: 5, noAtkOwn: 5 } } };
ok(noAtkLeft(s3.cards[1], s3, igR), "自分のカードの効果（封魔ラウームなど）は、相手のカードを無視する能力では無視できない");
ok(!noAtkLeft(s3.cards[1], s3, { any: true, opp: true }), "メタルモグラ（すべて無視）なら自分の効果も無視");

// ④ SoloPlay.jsx に組み込まれているか
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok((src.match(/担当 redzone/g) || []).length >= 10, "SoloPlay.jsx に担当 redzone の印がある");
ok(/if \(noAtkLeft\(c, st, igOfS\(st, id\)\)\) return false;/.test(src), "canAttack（CPUも使う）が無視を見る");
ok(/if \(igOfS\(s0, id\)\.tgt\) return null;/.test(src), "相手の「自分は攻撃されない」も無視");
ok(/myRules\(!!\(ig && ig\.opp\)\)/.test(src), "相手のカードの制限（restrictRules）も無視");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
