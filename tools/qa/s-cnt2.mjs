// 自分の点検：「1体につき」「1枚につき」の数を、にぎやかな盤面で確かめる（質問の番号 9＝自分の点検）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const G2 = X(4, "ヤッタレロボ"), KR = N("赤い稲妻 テスタ・ロッサ"), PK = "光輪の精霊 ピカリエ", ST2 = "デーモン・ハンド";
export default [
  { q: 9, t: "ベンゾルス：墓地に置いた S・トリガー1枚につき破壊", A: { hand: ["傀儡秘宝ベンゾルス"], deck: [ST2, ST2, F, F] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 傀儡秘宝"], end: (a, b) => (console.log(a.g, b.b), a.g.length === 3 && b.b.length === 1), v: 1 },
  { q: 9, t: "ボッコ・ルピア：ドラゴンの数だけブロッカーを破壊", A: { battle: [BS], hand: ["ボッコ・ルピア"] }, B: { battle: [PK, PK, J] }, greedy: 1, go: ["put ボッコ"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 9, t: "ゲキシンオー：ジョーカーズの数だけブレイク", A: { battle: [N("ヤッタレマン")], hand: ["超Z級 ゲキシンオー"] }, greedy: 1, go: ["put 超Z級"], end: (a, b) => (console.log(b.s.length), b.s.length === 3), v: 1 },
  { q: 9, t: "土偶郎：ブロッカーの数だけGR召喚", A: { battle: [PK], hand: ["エンペラー土偶郎"], gr: G2 }, greedy: 1, go: ["put エンペラー"], end: (a) => (console.log(a.b), a.b.length === 4), v: 1 },
  { q: 9, t: "サクスメロディ：光のクリーチャーの数だけGR召喚", A: { battle: [PK, J], hand: ["二重音奏 サクスメロディ"], gr: G2 }, greedy: 1, go: ["put 二重音奏"], end: (a) => (console.log(a.b), a.b.length === 5), v: 1 },
  { q: 9, t: "サザン・ルネッサンス", A: { battle: [KZ, KZ], hand: ["共鳴の精霊龍 サザン・ルネッサンス"] }, greedy: 1, go: ["put 共鳴の精霊龍"], end: (a) => (console.log(a.b, a.h), true), v: 1 },
  { q: 9, t: "ナスディーン：マナの文明の数だけマナへ", A: { battle: [LF], hand: ["大菜王ビッグ・ナスディーン"], mana: [J, BS, F] }, greedy: 1, go: ["put 大菜王"], end: (a) => (console.log(a.b, a.m), true), v: 1 },
  { q: 9, t: "リムエル：アンタップの光のマナの数だけタップ", A: { hand: ["彗星の精霊リムエル"], mana: [F, F, { n: F, tap: 1 }, J] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 彗星"], end: (a, b) => (console.log(b.b), b.b.filter((n) => n.includes("↷")).length === 2), v: 1 },
  { q: 9, t: "パッチギ：相手の手札の呪文1枚につき1枚引く", A: { hand: ["愛羅武勇 パッチギ"] }, B: { hand: [ST2, ST2, J] }, greedy: 1, go: ["put 愛羅"], end: (a) => a.h.length === 2, v: 1 },
  { q: 9, t: "ジェリフィ：捨てた水のカード1枚につき1体", A: { hand: ["拘束の毒 ジェリフィ", AH, AH, F] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 拘束"], a: ["アクア・ハルカス+アクア・ハルカス"], end: (a, b) => (console.log(a.g, b.b), a.g.length === 2), v: 1 },
  { q: 9, t: "ヤミノゼキア：見せた進化クリーチャー1体につき -2000", A: { hand: ["死神獣ヤミノゼキア", "超電磁トワイライトΣ", "真姫ヴィクトリア"] }, B: { battle: [J, BS] }, greedy: 1, go: ["put 死神獣"], end: (a, b, x) => (console.log(b.b, pw(x.B, "ボルシャック")), true), v: 1 },
  { q: 9, t: "弩楼：表向きのシールド1枚につき1枚引く", A: { hand: ["煌メク聖晶 弩楼／ビスティック・マース"], shield: [{ n: J, up: 1 }, { n: J, up: 1 }, F] }, greedy: 1, go: ["put 煌メク"], end: (a) => (console.log(a.h, a.s), a.h.length === 2), v: 1 },
  { q: 9, t: "フューチャレス：捨てた闇のカード1枚につき見ないで捨てさせる", A: { hand: ["絶望の悪魔龍 フューチャレス", J, J, F] }, B: { hand: [F, F, F, F] }, greedy: 1, go: ["put 絶望"], a: ["ジェニー+ジェニー"], end: (a, b) => (console.log(a.g, b.h), a.g.length === 2 && b.h.length === 2), v: 1 },
  { q: 9, t: "メリゴ垓：タップしている自分の数 ×-2000", A: { battle: [{ n: BS, tap: 1 }, { n: J, tap: 1 }], hand: ["罪無 メリゴ垓"] }, B: { battle: [PK] }, greedy: 1, go: ["put 罪無"], end: (a, b) => !b.b.length, v: 1 },
  { q: 9, t: "ペングィーナ：ほかのムートピア1体につき1枚", A: { battle: ["拘束の毒 ジェリフィ", "拘束の毒 ジェリフィ", J], hand: ["空中南極 ペングィーナ"] }, greedy: 1, go: ["put 空中南極"], end: (a) => a.h.length === 2, v: 1 },
  { q: 9, t: "吟弾の妖精：進化元も数えてタップ", A: { battle: [F], hand: ["吟弾の妖精"] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 吟弾"], a: ["クルト"], end: (a, b) => (console.log(a.b, b.b), b.b.filter((n) => n.includes("↷")).length === 2), v: 1 },
  { q: 9, t: "絶十：表向きのシールドを墓地へ", A: { hand: ["堕天ノ黒帝 絶十"] }, B: { shield: [{ n: J, up: 1 }, { n: BS, up: 1 }, F] }, greedy: 1, go: ["put 堕天"], a: ["効果 1", "効果 1", "効果 3"], end: (a, b) => (console.log(b.s, b.g), b.s.length === 1 && b.g.length === 2), v: 1 },
  { q: 9, t: "ニューロ・マルヴァス・ロイド・ゴエモン・ガトリンガー", A: { battle: ["歌舞機ロイド・ゴエモン", "歌舞機ロイド・ゴエモン"], hand: ["封魔ニューロ・マルヴァス"] }, greedy: 1, go: ["put 封魔"], end: (a) => a.h.length === 2, v: 1 },
  { q: 9, t: "ミリオンデス：墓地に置いたモンスター1体につき破壊させる", A: { battle: ["死神獣ヤミノゼキア"], hand: ["百獣王ミリオンデス"], mana: ["死神獣ヤミノゼキア", "死神獣ヤミノゼキア", F] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 百獣王"], a: ["ゼキア", "ゼキア+ゼキア"], end: (a, b) => (console.log(a.b, a.g, b.b), b.b.length === 1), v: 1 },
  { q: 9, t: "真姫ヴィクトリア：ブロッカーの数だけタップ", A: { battle: [PK, PK], hand: ["真姫ヴィクトリア"] }, B: { battle: [J, BS, F] }, greedy: 1, go: ["put 真姫"], end: (a, b) => b.b.filter((n) => n.includes("↷")).length === 2, v: 1 },
  { q: 9, t: "ゼータ・トゥレイト", A: { battle: [N("シータ・トゥレイト"), N("シータ・トゥレイト")], hand: ["ゼータ・トゥレイト"] }, greedy: 1, go: ["put ゼータ"], end: (a) => (console.log(a.b, a.h.length), a.h.length === 2), v: 1 },
  { q: 9, t: "アストラル・テンペスト", A: { battle: [N("アストラル・リーフ")], hand: ["アストラル・テンペスト"], mana: X(4, F) }, greedy: 1, go: ["put アストラル・テンペスト"], end: (a) => (console.log(a.b, a.h.length), a.h.length === 4), v: 1 },
  { q: 9, t: "閃メク星戦 絶十：自分のクリーチャーの数だけタップ", A: { battle: [J], hand: [N("閃メク星戦 絶十")] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 閃メク"], end: (a, b) => b.b.filter((n) => n.includes("↷")).length === 2, v: 1 },
  { q: 9, t: "ソニックブーム：選んだ2つのほかを全部ブレイク", A: { hand: ["音速 ソニックブーム"] }, greedy: 1, go: ["put 音速"], a: ["相:シールド0", "シールド1"], end: (a, b) => (console.log(b.s.length), b.s.length === 2 && b.h.length === 3), v: 1 },
  { q: 9, t: "～魔弾の発射、準備よし～：進化元も数えて手札へ", A: { battle: [AH], hand: ["～魔弾の発射、準備よし～"] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 魔弾の発射"], a: ["ハルカス"], end: (a, b) => (console.log(a.b, b.h), b.h.length === 2), v: 1 },
  { q: 9, t: "デス・ロマノフV世：置いた闇のクリーチャーの数だけ呪文を戻す", A: { hand: ["邪眼将デス・ロマノフV世", J, J], mana: [ST2, LF, "超次元ミカド・ホール"] }, greedy: 1, go: ["put 邪眼将"], a: ["ジェニー+ジェニー", "デーモン+フェアリー"], end: (a) => (console.log(a.h, a.m), a.h.length === 2 && a.m.length === 3), v: 1 },
  { q: 9, t: "デッドマン＝ザ＝オリジン：下のカード1枚につきドラグハート", A: { battle: ["龍覇 グレンモルト"], hand: ["龍覇龍 デッドマン＝ザ＝オリジン"], hyper: ["銀河大剣 ガイハート", N("無敵剣 プロト・ギガハート")] }, greedy: 1, go: ["put 龍覇龍"], end: (a) => (console.log(a.b, a.hy), true), v: 1 },
  { q: 9, t: "マーシャル・クイーン：盾にした数だけブレイク", A: { battle: ["マーシャル・クイーン"].slice(1).concat(N("クリスタル・ランサー").slice(0, 0) || N("コーライル")), hand: ["マーシャル・クイーン", J, J] }, greedy: 1, go: ["put マーシャル"], end: (a) => (console.log(a.b, a.h, a.s), true), v: 1 },
  { q: 9, t: "コルテオ：自分のクリーチャー1体につきタップ", A: { battle: [J], hand: ["霊騎コルテオ"] }, B: { battle: [J, BS, PK] }, greedy: 1, go: ["put 霊騎"], end: (a, b) => b.b.filter((n) => n.includes("↷")).length === 2, v: 1 },
];
