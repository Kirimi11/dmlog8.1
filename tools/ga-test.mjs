// 全カード点検（2回目）ga（12-24）のテスト（node tools/ga-test.mjs）
import fs from "node:fs";
import { effectsOf, matchFilter, evoInfo, evoMatch } from "../src/effects.js";
import { movedCountGA, plOppGA, gaRun, rootSkipGA, evoOkIds, gateAllGA, eitherSplitGA, eitherRestGA, condOppGA, oppCannotGA } from "../src/fx/ga.js";
import { s5Watchers } from "../src/fx/s5.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const F = (n) => { const c = findCard(n); if (!c || c.n !== n) { ng++; console.log("NG カードがない", n); } return c || {}; };
const st = (n, m) => ((effectsOf(typeof n === "string" ? F(n) : n, m) || {}).steps || []);
const J = (x) => JSON.stringify(x);
const t = (m, f) => { try { ok(f(), m); } catch (e) { ok(false, `例外：${m} ${e.message}`); } };

// ---- A2-01 ----
t("どちらかの墓地から：アンヤク・ゴキーン・ダイスーシドラ・鬼流院 刃・レオジンロ・グリモア", () => [["黒神龍アンヤク・アンヤト", "attack"], ["悪臭怪人ゴキーン", "creature"], ["亜空艦 ダイスーシドラ", "attack"], ["流離の頭目 鬼流院 刃", "attack"], ["芸魔獅子 レオジンロ／♪限りなく 透明に近い このワタシ", "creature"], ["裏魔導書グリモア-I章", "spell"]].every(([n, m]) => st(n, m).some((x) => x.k === "modes" && /"zone":"grave"|"ocastg"/.test(J(x)) && /"from":"grave"/.test(J(x)))));
t("パーフェクト・スターズ：置いたクリーチャーになる", () => { const s = st("桜龍パーフェクト・スターズ", "attack"); return s[3].k === "become" && s[3].mv && s[3].until === "mystart" && s[3].ig === s[2].g && /x\.mv \? mvG && mvG\.c/.test(src); });
t("ACE-Agony：相手が出す分も出た時を使わない", () => { const s = st("鮫鰐竜 ACE-Agony／覚醒の杯", "creature"); return s[0].noEtb && s[1].steps[0].noEtb; });

// ---- A2-02 ----
t("大横綱：マナゾーンのカードを墓地へ", () => st("大感動！ディス・イズ・大横綱", "creature")[1].from === "mana");
t("オブリビオン：呪文は「ブロッカー」がなくてよい", () => { const f = st("偽りの聖霊王 オブリビオン", "creature")[1].f; return !f.kw && matchFilter(f, { n: "x", t: "呪文", e: "", c: ["水"] }) && !matchFilter(f, { n: "x", t: "クリーチャー", e: "", c: ["水"] }) && matchFilter(f, { n: "x", t: "クリーチャー", e: "ブロッカー", c: ["光"] }); });
t("名前が異なる：再興・アセビ", () => st("最高にして彩光なる再興", "spell")[0].difName && st("星宿の巫女 アセビ＝アンドロメダ＝クシナダ", "creature")[1].difName);
t("野生への回帰：3枚まで", () => st("野生への回帰", "spell").some((x) => x.k === "top" && x.upTo));
t("バザガベルグ・閃光：クロスギアを1枚ずつ別のクリーチャーに", () => { const s = st("バザガベルグ・閃光・ドラゴン", "creature"); let got = null; gaRun({ op: "gaCrossEach" }, { s0: { z: { battle: [1, 2, 3] }, cards: { 1: { n: "a" }, 2: { n: "b" }, 3: { n: "c" } } }, cur: { moved: [1, 2] }, insert: (y) => ((got = y), []) }); return s.some((x) => x.op === "gaCrossEach") && got.length === 2 && got[1].gear === 2 && /x\.gear != null/.test(src); });

// ---- A2-03 ----
t("マナゾーンと同じ文明のウエポンだけ", () => ["伝説龍覇 モルトLEGEND", "アーシー", "最終龍覇 グレンモルト", "龍覇 ラブエース"].every((n) => st(n, "creature")[0].f.civMana));
t("残りを1枚ずつ：クエーサー・BEN-K1000・アリス", () => J(st("超愛銀河クエーサー・ラブエクスパンジョン", "creature").map((x) => x.to || "")) === J(["", "shield", "hand", "mana", "grave", "under"]) && J(st("無頼BEN-K1000", "creature").map((x) => x.to || "")) === J(["", "shield", "mana", "under"]) && J(st("電脳の女王 アリス／不埒な再侵入", "creature").map((x) => x.to || "")) === J(["", "hand", "grave", "deck"]));
t("そうしたら、A。その後、B：もとをしなければ B もしない", () => { const s = st("愛銀河ジュピター・カリストエフェクト", "attack"); const x = s.length - 1; return s[x].ifRoot && s[x].to === "mana" && rootSkipGA(s.map((y, i) => (i ? y : { ...y, skipped: true })), x) && !rootSkipGA(s, x) && [["愛銀河プルート・タイドロック", "attack"], ["戦慄の死神アゲゾール／「我が一撃に戦慄せよ」", "creature"], ["真滅神官フェンネル", "creature"], ["ARC REALITY COMPLEX", "attack"]].every(([n, m]) => st(n, m).slice(-1)[0].ifRoot) && /rootSkipGA\(steps, i\)/.test(src); });
t("このクリーチャーから進化できる：NEOも・合うものだけ", () => {
  const s = st("エヴォ・ルピア", "creature").find((x) => x.k === "pick"); const base = F("エヴォ・ルピア");
  const C = (t0, e) => ({ c: { n: "x", t: t0, k: "4", c: ["火"], r: [], e } });
  const cs = { 1: C("NEOクリーチャー", "NEO進化:自分の火のクリーチャー1体の上に置いてもよい"), 2: C("進化クリーチャー", "進化:自分の闇のクリーチャー1体の上に置く"), 3: C("進化クリーチャー", "進化:自分の火のクリーチャー1体の上に置く"), 4: C("クリーチャー", "") };
  return s.evoOk && matchFilter(s.f, cs[1].c) && matchFilter(s.f, cs[2].c) && !matchFilter(s.f, cs[4].c) && J(evoOkIds([1, 2, 3, 4].map(String), cs, base, evoInfo, evoMatch)) === J(["1", "3"]);
});
t("ピットアウト・時空の庭園：置く先のクリーチャーを選ぶ", () => [["ZEROの邪道 ピットアウト", "attack"], ["時空の庭園", "spell"]].every(([n, m]) => { const s = st(n, m).slice(-2); return s[0].to === "sel" && s[0].f.any[0].type === "進化" && s[1].hostMoved && s[1].to === "under"; }));
t("ボルメテウス・エコー：相手の呪文を唱える", () => /"op":"ocastg"[^}]*"selOnly":true.*gaHyGrave/.test(J(st("模倣の炎 ボルメテウス・エコー", "creature"))));

// ---- A2-04 ----
t("バーロウ：マナ・墓地・山札の下に1枚ずつ", () => J(st("死神信徒バーロウ・ビリーバー", "creature").map((x) => x.to || "")) === J(["", "mana", "grave", "deck"]));
t("祝福の頂天：クリーチャー2体と手札2枚", () => { const s = st("「祝福」の頂天 ウェディング", "creature"); return s.length === 2 && s[0].zone === "battle" && s[1].zone === "hand" && s.every((x) => x.who === "opp" && x.n === 2 && x.to === "shield" && x.sumOnly); });
t("裏向きでマナゾーンへ：ニャハン・タブラ＝ラーサ", () => st("策士のシダン ニャハン", "creature")[0].down && st("蠅の王 クリス＝タブラ＝ラーサ", "creature")[0].down && st("蠅の王 クリス＝タブラ＝ラーサ", "creature")[1].steps[0].down && (src.match(/x\.down && x\.to === "mana"/g) || []).length >= 2);
t("鬼退治の心絵：手札にも加えられる", () => { const x = st("鬼退治の心絵", "creature")[1]; return x.to === "hand" && x.alt === "mana"; });
t("邪眼帝 PARTⅡ：ターンの終わりにも", () => st("～邪眼帝 PARTⅡ～", "end").length === 2 && st("～邪眼帝 PARTⅡ～", "creature").length === 2);
t("邪爪の魔法陣：自分のエレメントも", () => /"from":"battle"/.test(J(st("邪爪の魔法陣", "creature"))));
t("プレイヤーを1人選ぶ：選ばなければ何もしない・相手なら相手の画面で自動", () => {
  const s = st("バース＝ターブ", "creature"); const no = plOppGA([{ ...s[0], skipped: true }, s[1]], 1, "me", true); const op = plOppGA(st("ポクチンちん", "creature"), 1, "opp", true);
  return no[1].skipped && op.length === 2 && op[1].special === "h3" && J(op[1].steps.map((x) => x.k)) === J(["plall", "shuffle"]) && plOppGA(s, 1, "me", true) === null && /plOppGA\(steps, i/.test(src);
});

// ---- A2-05 ----
t("こうして破壊した（捨てられた）：相手のカードを数える", () => {
  const d = (n, m) => { const x = st(n, m).slice(-1)[0]; return x.per || x.dynN; };
  const fit = (c) => c.t === "クリーチャー", oc = (n) => ({ n, t: n === "z" ? "呪文" : "クリーチャー" });
  return d("演奏と真剣のLIVE", "spell").opp && d("炎槍と水剣の裁", "spell").mine && d("「鎮魂」の頂 ベートーベン・ソレムニス", "creature").opp && d("衒龍 ブレイタン・ガイスト", "creature").oppHand && d("ダーツ＝デラアーツ", "creature").mine && !(d("氷牙バブル・ヘルマー公", "creature") || {}).opp &&
    movedCountGA({ moved: true, opp: true }, 3, ["a", "z", "b"], 0, fit, oc) === 2 && movedCountGA({ moved: true, opp: true, mine: true }, 3, ["a"], 0, fit, oc) === 4 && movedCountGA({ oppHand: true, mine: true }, 1, null, 1, fit, oc) === 2 && movedCountGA({ moved: true }, 3, ["a"], 5, fit, oc) === 3 && /oHandN: Math\.min/.test(src);
});
t("ガチャック2：選んだ相手のクリーチャーのコスト", () => J(st("機怪人形ガチャック2", "creature")[1].f.dyn.cnt) === J({ qa4: "oCost" }));
t("ブルッチ・T・T・T：次に召喚したクリーチャーにスピードアタッカー", () => st("クック・驚・ブルッチ", "creature").some((x) => x.op === "nextsa") && /nextsa/.test(J(st("T・T・T", "spell"))));
t("マンカラダイル：クリーチャーが攻撃する時も", () => s5Watchers(F("芸魔香車 マンカラダイル")).some((d) => d.ev === "atk" && d.any) && st("芸魔香車 マンカラダイル", "creature").length === 1);
t("ライオネル・ゲート：無色のブロッカーも", () => { const f = st("ライオネル・ゲート", "spell").find((x) => x.k === "pick").f; const C = (c, e) => ({ n: "x", t: "クリーチャー", e, c }); return matchFilter(f, C(["光"], "ブロッカー")) && matchFilter(f, C([], "ブロッカー")) && !matchFilter(f, C(["闇"], "ブロッカー")) && !matchFilter(f, C([], "")); });
t("相手の分もタップしてマナゾーンへ", () => st("シス＝魔＝シャル", "creature")[0].options[0].steps[1].tap && st("マーチングドラム ミドリ／ハーメルン・ハーモニー", "spell")[1].tap && /m\.tap && m\.to === "mana"/.test(src));
// A2-06
t("条件つきの「その後」も条件を満たさなければしない", () => ["“轟轟轟”ブランド", "鬼ヶ伝双 VSジャオウガ"].filter((n) => { try { F(n); return true; } catch { return false; } }).every((n) => { const s = st(n, "creature"); return !s.length || s[0].k !== "if" || s.slice(1).every((x) => x.ig != null || x.og != null || x.elsePrev); }));
t("gateAllGA：全部に印・別の条件や別の行はそのまま", () => {
  const S = [{ k: "if", g: 1, c: {} }, { k: "draw", ig: 1 }, { k: "all" }];
  return gateAllGA("自分のシールドがなければ、カードを1枚引く。その後、手札をすべて捨てる。", S)[2].ig === 1 && gateAllGA("自分のシールドがなければ、カードを1枚引く。\nその後、手札をすべて捨てる。", S)[2].ig == null && gateAllGA("自分のシールドがなければ、カードを1枚引く。そうでなければ、手札をすべて捨てる。", S)[2].ig == null;
});
t("2枚とも：動かしたカード全部を見る", () => { const c = st("カンフーパンヤオ カツドン", "attack").find((x) => x.k === "if").c; return c.lookAll === "アウトレイジ" && c.mv && st("爆熱DX バトライ武神", "attack").find((x) => x.k === "if").c.both; });
t("次に使うアーマードはクリーチャー以外も", () => { const x = st("クック・轟・ブルッチ", "creature")[0]; return x.kind === "any" && !x.f.type; });
t("タップの代価はアンタップのカードだけ", () => st("ギラミリオン・ギラクシー", "attack").find((x) => x.to === "tap").tapf === "untapped" && !st("クリスティナ・フォール", "spell").find((x) => x.to === "tap").tapf);
t("どちらのクリーチャーもN体まで：相手の後に残りを自分から", () => {
  const x = st("テレポーテーション", "spell").find((y) => y.either), o = { k: "oact", n: 2, eitherOf: x }, r = eitherSplitGA(x, o);
  return x.n === 2 && r.length === 2 && r[0].upTo && !r[1].either && eitherRestGA(r, 1, ["a"]) === 1 && eitherRestGA(r, 1, ["a", "b"]) === 0 && eitherRestGA([{ ...r[0], skipped: true }, r[1]], 1, ["a"]) === 2 && eitherRestGA([x, r[1]], 1, []) === 0 && eitherSplitGA({ ...x, n: 1 }, o).length === 1 && /eitherRestGA\(steps, i/.test(src);
});
// A2-07
t("漂流大陸の復活：ウェーブストライカーはクリーチャーだけの条件（相手の分も）", () => { const s = st("漂流大陸の復活", "spell"), C = (r, e) => ({ n: "x", t: "クリーチャー", r, e: e || "" }); const f = s[0].f; return f.anyF && matchFilter(f, C(["サバイバー"]), "grave") && !matchFilter(f, C(["ヒューマノイド"]), "grave") && s[1].steps[0].f.anyF; });
t("DOOM・ドラゲリオン：代価を払わなければ「その後」もしない", () => st("超神星DOOM・ドラゲリオン", "attack")[2].ifRoot === true);
t("ボルシャック・クリスド：可能なら攻撃・攻撃の後に破壊", () => { const s = st("ボルシャック・クリスド", "attack"); return s.some((x) => x.k === "afteratk" && x.target === "last") && s.some((x) => /^可能なら攻撃する（/.test(x.text || "")); });
t("チューシ・シャオ・ハン：相手の分もタップ", () => st("特級チューシ・シャオ・ハン", "creature")[1].tap === true);
t("ゴブレット＝ブレゴ：相手が選んだカードは破壊できない", () => {
  const go = (names) => { let r = null; gaRun({ op: "gaKeep1" }, { s0: {}, vs: true, oppSnap: { battle: names.map((n) => ({ n })) }, insert: (x) => (r = x), flash: () => {} }); return r; };
  const r = go(["A", "B", "B"]);
  return st("ゴブレット＝ブレゴ", "creature")[0].op === "gaKeep1" && r[0].op === "faOppModes" && r[0].options[0].steps[0].f.notName === "A" && !r[0].options[1].steps[0].f.notName && go(["A"]) === null;
});
t("カタパルト・チャージ：次に出たクリーチャー（手札以外からも）", () => st("カタパルト・チャージ", "spell")[0].put === true && /r\.put \|\| came\.includes\(id\)/.test(src));
// A2-08
const allSt = (n, m) => { const c = F(n); return [c, ...(c.b || [])].flatMap((y) => ((effectsOf({ ...y, b: undefined }, m) || {}).steps || [])); };
t("「それ」が相手のカード：選んだ・捨てさせた相手のカードを見る", () => {
  const oc = (n) => ({ a: { n: "a", t: "呪文" }, b: { n: "b", t: "クリーチャー" } })[n];
  const mt = (w, c) => c.t === w;
  return st("シャッフの海幻", "creature")[1].c.gaOpp === "多色クリーチャー" && st("ブチクダキ・ハンマー", "spell")[1].h2 === "ask" && st("天気君", "attack")[1].c.gaOpp === "コスト5以下" && st("奇天烈 ベガス", "creature")[0].look &&
    condOppGA({ gaOpp: "呪文" }, { oppSel: ["a"] }, oc, mt) && !condOppGA({ gaOpp: "呪文" }, { oppSel: ["b"] }, oc, mt) && !condOppGA({ gaOpp: "呪文", neg: true, h2: true }, {}, oc, mt) && condOppGA({ gaOpp: "呪文", neg: true, h2: true }, { h2: { name: "b" } }, oc, mt) &&
    st("龍素記号Bs ボラパール", "attack").find((x) => x.k === "if").c.ref === "it";
});
t("相手がその数だけ捨てられなければ「そうしなければ」へ", () => {
  const s = st("トゥリナーツァッチ ＜エンパペ.Star＞", "attack");
  return s[1].elsePrev && oppCannotGA(s, 0, 1, [], () => true) && !oppCannotGA(s, 0, 2, [], () => true) && !oppCannotGA(s, 0, null, [], () => true) && oppCannotGA(st("死神覇王 ブラックXENARCH", "leave"), 0, 5, [], () => true) && !oppCannotGA([s[0], { k: "draw" }], 0, 0, [], () => true);
});
t("クリーチャーまたはタマシードの数", () => ["式神デイズ", "ギュウジン丸の海幻"].every((n) => st(n, "creature")[0].per.f.anyF.length === 2));
t("お互いのをすべて〜してもよい：選ぶのは1回", () => ["シス＝魔＝シャル", "偽りの星夜 スター・イン・ザ・ラブ"].every((n) => { const x = st(n, "creature")[0]; return x.k === "modes" && x.may && x.options[0].steps.every((y) => !y.may); }) && st("偽りの星夜 スター・イン・ザ・ラブ", "creature")[1].ifPrev);
t("ギガジャドウ：できない分はブレイク", () => {
  let r; gaRun({ op: "gaGigaja" }, { s0: {}, vs: true, cur: { moved: [1, 2, 3] }, oppSnap: { battle: [{ n: "a" }, { n: "f", nc: 1 }] }, insert: (x) => (r = x) });
  return st("ギガジャドウ", "creature")[1].op === "gaGigaja" && r[0].n === 1 && r[1].n === 2 && r[1].brk;
});
t("A・A・A：墓地も選べる", () => st("A・A・A", "spell").find((x) => x.alt === "mana").may);
t("ダブル・ディフェンス：ターンの終わりに", () => st("ダブル・ディフェンス", "spell")[0].op === "later");
t("スペクトラム・サイン：コスト5以下を1枚", () => { const s = allSt("神聖岐 スターゲイザー／スペクトラム・サイン", "spell"); return s.some((x) => x.k === "pick" && x.n === 1 && x.f.max === 5) && s.some((x) => x.c && x.c.gaFace); });
t("ウルザの激怒：キッカーを支払ったらOD", () => { const s = st("ウルザの激怒", "spell"), i = s.findIndex((x) => x.kick); return i > 0 && s[i].n === 9 && s[i + 1].ifPrev && s[i + 1].od == null; });

console.log(ng ? `NG ${ng}件` : "ga OK");
process.exit(ng ? 1 : 0);
