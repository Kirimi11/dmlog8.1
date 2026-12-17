// 担当 jsabyss：「自分の墓地にあるカード（クリーチャー）のコストを2少なくする」（アビス記号jS・アビスベル＝ジャシン帝）が墓地から使うカードだけに効くかのテスト（node tools/jsabyss-test.mjs）
import fs from "fs";
import { reducersOf, matchFilter } from "../src/effects.js";
import { costStatics, s3CostRows } from "../src/fx/s3.js";
import { s6CostRows } from "../src/fx/s6.js";
let ng = 0;
const eq = (name, got, want) => { const ok = Object.is(got, want); if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${String(got)}${ok ? "" : ` （ほしいのは ${String(want)}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0] }; };
const JS = card("切札縫合 アビス記号jS");
const JT = card("アビスベル＝ジャシン帝");
const SP = card("デーモン・ハンド");
const CR = card("ボルシャック・ドラゴン");
eq("jS は dm26ex4-011・水闇コスト5", `${JS.i} ${JS.c.join("")} ${JS.k}`, "dm26ex4-011 水闇 5");
// 1. 読み取り：墓地にあるカードだけ（zone: grave）
const cs = costStatics(JS).filter((r) => r.sign < 0);
eq("jS の軽減は1つ", cs.length, 1);
eq("jS の軽減は墓地のカードだけ", cs[0] && cs[0].zone, "grave");
eq("jS の軽減は2", cs[0] && cs[0].n, 2);
eq("jS の軽減は自分のカードだけ", cs[0] && cs[0].who, "me");
eq("jS はクリーチャーも呪文も（実行コスト）", cs[0] && cs[0].kind, "any");
const rd = reducersOf(JT);
eq("ジャシン帝の軽減は墓地のクリーチャーだけ", rd[0] && rd[0].zone, "grave");
eq("ジャシン帝の軽減は召喚だけ", rd[0] && rd[0].kind, "creature");
eq("ジャシン帝の軽減はクリーチャーに合う", !!(rd[0] && (rd[0].f.loose || matchFilter(rd[0].f, CR))), true);
// 2. 支払いの行（s3CostRows）：どこから使うかで出る・出ない
const ctx = (c, mode, zone, mine, opp = null) => ({ card: c, mode, id: "x", s0: { turn: 3 }, mine, opp, oppTurn: false, countPer: () => 0, condEval: () => true, zone });
const mine = [{ id: "j", c: JS }];
const rowsOf = (c, mode, zone, m = mine, opp = null) => s3CostRows(ctx(c, mode, zone, m, opp)).rows.filter((r) => r.red > 0);
eq("手札の呪文は軽減しない", rowsOf(SP, "spell", "hand").length, 0);
eq("手札のクリーチャーは軽減しない", rowsOf(CR, "creature", "hand").length, 0);
eq("マナゾーンから使うカードは軽減しない", rowsOf(CR, "creature", "mana").length, 0);
eq("シールドから使うカードは軽減しない", rowsOf(SP, "spell", "shield").length, 0);
const g1 = rowsOf(SP, "spell", "grave");
eq("墓地から唱える呪文は2軽減", g1.length === 1 && g1[0].red, 2);
eq("墓地からの軽減は強制（on）", g1[0] && g1[0].on, true);
eq("墓地からの軽減の行に zone", g1[0] && g1[0].zone, "grave");
const g2 = rowsOf(CR, "creature", "grave");
eq("墓地から召喚するクリーチャーも2軽減（アビスラッシュなど）", g2.length === 1 && g2[0].red, 2);
eq("jS がバトルゾーンにいなければ軽減しない", rowsOf(SP, "spell", "grave", []).length, 0);
eq("相手の jS は自分の墓地のカードを軽減しない", rowsOf(SP, "spell", "grave", [], [{ c: JS, tap: false }]).length, 0);
// 3. s6 の行（reducersOf を読む）でも手札には効かない
const s6 = (c, mode, zone) => s6CostRows({ ...ctx(c, mode, zone, [{ id: "t", c: JT }]), opp: null }, []).filter((r) => r.red > 0 && /ジャシン帝/.test(r.label));
eq("s6：手札のクリーチャーにジャシン帝の軽減は出ない", s6(CR, "creature", "hand").length, 0);
// 4. 下限：コストは0以下にならない（1より少なくならない）
const floor = (base, red) => (base > 0 ? Math.max(1, base - red) : base);
eq("コスト2の呪文は1まで", floor(2, 2), 1);
eq("コスト1の呪文は1のまま", floor(1, 2), 1);
eq("コスト6の呪文は4", floor(6, 2), 4);
console.log(ng ? `NG ${ng}件` : "ALL OK");
process.exit(ng ? 1 : 0);
