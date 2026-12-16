// ツインパクトの特性（ゾーンごと）と公式Q&Aに合わせたルールのテスト：node tools/rules-twin-test.mjs
import fs from "node:fs";
const { matchFilter, matchCond, parseFilter } = await import(new URL("../src/effects.js", import.meta.url).href);
const { battleFace, bzCivs, civsForFilter } = await import(new URL("../src/fx/twin.js", import.meta.url).href);
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(db) ? db : db.cards || Object.values(db);
const card = (n) => arr.find((x) => x.n === n || (x.n || "").startsWith(n + "／")) || (() => { throw new Error("no card " + n); })();
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const HE = card("天命龍装 ホーリーエンド"); // 光の クリーチャー7 ／ 水の呪文5
const MK = card("メヂカラ・コバルト・カイザー"); // 水 クリーチャー7 ／ 光の呪文4
// Q&A 2021.2.19（レインボーナス）：バトルゾーンでは多色ではない。手札などでは多色
ok(!matchFilter(parseFilter("多色クリーチャー"), HE, "battle"), "バトルゾーンのホーリーエンドは多色クリーチャーではない");
ok(matchFilter(parseFilter("多色カード"), HE, "hand"), "手札のホーリーエンドは多色カード（Q&A 2022.6.24 七王無き宮殿）");
ok(bzCivs(HE).join() === "光", "バトルゾーンの文明は光だけ（Q&A 2026.12.10 封印）");
ok(!matchFilter(parseFilter("水のクリーチャー"), HE, "battle"), "バトルゾーンのホーリーエンドは水のクリーチャーではない");
ok(matchFilter(parseFilter("水のカード"), HE, "grave"), "墓地のホーリーエンドは水のカード");
// Q&A 2021.9.24（ジャック・アルカディアス）：バトルゾーンではクリーチャー側のコスト
ok(!matchFilter(parseFilter("コスト4以下のクリーチャー"), MK, "battle"), "バトルゾーンのメヂカラはコスト4以下ではない");
// Q&A 2022.9.16（デカベッタ）・2019.7.2（ナンバーナイン）：バトルゾーン以外は両方のコスト
ok(matchFilter(parseFilter("コスト4以下のカード"), MK, "under"), "下にあるメヂカラはコスト4以下のカード");
ok(matchFilter(parseFilter("コスト4以下のカード"), MK, "hand"), "手札のメヂカラはコスト4以下のカード");
ok(!matchFilter(parseFilter("コスト4以下のクリーチャー"), MK, "hand"), "手札のメヂカラはコスト4以下のクリーチャーではない（クリーチャー側は7）");
ok(matchFilter(parseFilter("コスト4以下の呪文"), MK, "grave"), "墓地のメヂカラはコスト4以下の呪文（Q&A 2024.12.20 邪脳の魔法陣）");
ok(!matchFilter(parseFilter("コスト4以下の呪文"), HE, "grave"), "墓地のホーリーエンドはコスト4以下の呪文ではない（呪文側は5）");
// 名前：バトルゾーンではクリーチャー側の名前だけ
ok(!matchFilter({ name: "ナウ・オア・ネバー" }, HE, "battle"), "バトルゾーンでは呪文側の名前を持たない");
ok(matchFilter({ name: "ナウ・オア・ネバー" }, HE, "hand"), "手札では呪文側の名前も持つ");
ok(matchFilter({ nameEq: HE.n }, HE, "battle"), "同じ名前（もとの名前）はバトルゾーンでも合う");
// ゾーンが分からないときは今までどおり
ok(civsForFilter({ type: "クリーチャー" }, HE).join() === "光", "ゾーン不明のクリーチャー条件は上の面の文明");
ok(matchCond({ civ: ["水"] }, HE, "hand") && !matchCond({ civ: ["水"] }, HE, "battle"), "matchCond もゾーンで見分ける");
ok(battleFace(HE).b === undefined && battleFace(HE).p === "9500", "battleFace はクリーチャーの面だけ");
// ふつうのカードは変わらない
const BS = card("ボルシャック・スーパーヒーロー");
ok(matchFilter(parseFilter("火のクリーチャー"), BS, "battle") && matchFilter(parseFilter("コスト6以下のドラゴン"), BS, "hand"), "ツインパクトでないカードは今までどおり");
if (fs.existsSync(new URL("./rules-qa-test.mjs", import.meta.url))) await import(new URL("./rules-qa-test.mjs", import.meta.url).href).then((m) => (fail += m.fail || 0));
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
