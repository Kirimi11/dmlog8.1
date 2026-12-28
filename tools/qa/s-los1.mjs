// 複雑な処理・環境：敗北・山札切れ（1）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", AQ = "アクア・サーファー", MU = "無頼勇騎ゴンタ";
const KEN = "ケンゲキオージャ 〜究極火焔〜", HK = "勝利龍装 クラッシュ“覇道”", WIN = "/勝ち|勝つ|勝利し/";
const r1 = (P) => { const r = P.S().vsResultRef.current; return !r ? "-" : r.win ? "win" : "lose"; }, R = (x) => `${r1(x.A)}/${r1(x.B)}`;
const WINA = (a, b, x) => R(x) === "win/lose", LOSE = (a, b, x) => R(x) === "lose/win", NONE = (a, b, x) => R(x) === "-/-";
const kn = (P, n = 1) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
export default [
  { q: 42019, nopay: "見たいのは支払いではない", t: "ギュウジン丸：手札に戻ったベートーベンは、山札に加えた数に入らない", A: { hand: ["伝説の正体 ギュウジン丸"] , mana: X(12, AQ) }, B: { battle: ["「修羅」の頂 VAN・ベートーベン", ...X(5, F)] }, opt: { payMana: true }, go: ["use 伝説の正体"], end: (a, b, x) => b.b.length === 0 && has(b.h, "ベートーベン") && NONE(a, b, x), v: 1 },
  { q: 42019.1, nopay: "見たいのは支払いではない", t: "ギュウジン丸：6体加えたら勝ち", A: { hand: ["伝説の正体 ギュウジン丸"], mana: X(12, AQ) }, B: { battle: X(6, F) }, opt: { payMana: true }, go: ["use 伝説の正体"], end: (a, b, x) => WINA(a, b, x), v: 1 },
  { q: 41302, t: "エモーショナルで覇道を選ばれていても、B・A・D 2で安く召喚できる", opt: { payMana: true }, A: { battle: [], hand: [HK], mana: X(8, DR) }, B: { battle: [{ n: "神聖龍 エモーショナル・ハードコア", on: 1 }] }, go: ["wait 1", "use 勝利龍装"], a: ["/B・A・D/"], end: (a) => some(a.b, "覇道"), v: 1 },
  { q: 38717, t: "リュウセイ・ホール：出た時点のマナ6枚で、ミクセルに山札の下へ置かれる", A: { hand: ["超次元リュウセイ・ホール"], mana: X(6, F), hyper: ["勝利のガイアール・カイザー"] }, B: { battle: ["奇石 ミクセル／ジャミング・チャフ"] }, go: ["spell 超次元"], a: ["ガイアール", "＋3", "/^決定/"], end: (a) => a.b.length === 0 && a.m.length === 7, v: 1 },
  { q: 48159, t: "カツドン：ピッピーとリュウセイで2回覚醒し、カツマスターまで裏返る", A: { battle: ["勝首領龍 カツドン"], hand: ["カモン・ピッピー"], hyper: ["勝利のリュウセイ・カイザー"] }, B: {}, go: ["put カモン"], a: ["ピッピー", "＋2", "/^決定/", "リュウセイ", OK, OK], end: (a) => some(a.b, "カツマスター"), v: 1 },
  { q: 47382, t: "「GG」-001：ヴォルジャアクの「ドラゴンが出た時」は働く", A: { battle: ["炎龍神ヴォルジャアク"], hand: ["勝利宣言 鬼丸「覇」"] }, B: { battle: [{ n: "「GG」-001", under: [F] }, J] }, go: ["put 勝利宣言"], a: ["ジェニー"], end: (a, b) => has(b.g, J), v: 1 },
  { q: 43057, t: "バドフレア：ブレイクではなく手札に加わった時は、プラスの効果は使えない", A: { hand: ["憎悪と怒りの獄門"], shield: 0, battle: [DR] }, B: { shield: ["極凰呪文「バドフレア」", F, F, F, F] }, go: ["spell 憎悪"], b: ["/宣言する/"], end: (a, b, x) => has(b.g, "バドフレア") && !x.B.S().live.current.noLose?.length, v: 1 },
  { q: 42131, t: "ミステリー・キューブ：最後の1枚のミノガミは、出る前に負ける", A: { hand: ["ミステリー・キューブ"], deck: ["始虹帝 ミノガミ"], mana: X(9, F) }, B: {}, go: ["spell ミステリー"], a: [OK, "始虹帝"], end: LOSE, v: 1 },
  { q: 41268, t: "レジェンド ガイアール：革命チェンジで離れたら「破壊された時」は働かない", A: { battle: ["勝利のレジェンド ガイアール"], hand: ["龍の極限 ドギラゴールデン"], deck: X(6, DR) }, B: { battle: [F, J], shield: 5 }, go: ["atk 勝利のレジェンド"], a: ["/入れ替える|革命チェンジ/", "ドギラゴールデン"], end: (a, b, x) => no(a.b, "ボルシャック・ドラゴン"), v: 1 },
  { q: 41266, t: "ドキンダム・アポカリプス：お互いの山札が同時に0になったら、どちらも負け", A: { battle: X(4, F), hand: ["ドキンダム・アポカリプス"], deck: 4 }, B: { battle: X(5, F), deck: 3 }, go: ["put ドキンダム"], end: (a, b, x) => R(x) === "lose/lose", v: 1 },
  { q: 41263, t: "究極銀河ユニバース：ラピアで墓地のカードもフェニックスなので勝てる", A: { battle: ["ユニバース・ラピア", { n: "究極銀河ユニバース", under: ["魔光蟲ヴィルジニア卿"] }] }, B: { shield: 5 }, go: ["atk 究極銀河"], a: [OK, "ヴィルジニア"], end: (a, b, x) => WINA(a, b, x), v: 1 },
  { q: 40960, t: "ケンゲキオージャ：パワー0で破壊されても勝たない", A: { hand: ["永遠の無"] }, B: { battle: [KEN] }, go: ["spell 永遠の無"], a: ["ケンゲキ"], end: (a, b, x) => b.b.length === 0 && NONE(a, b, x), v: 1 },
  { q: 40959, t: "ケンゲキオージャ：ケロディ・フロッグの離れた時で戻されたら勝つ", A: { battle: ["ケロディ・フロッグ"] }, B: { battle: [KEN] }, go: [kn("A")], a: ["ケロディ", KEN], end: (a, b, x) => LOSE(a, b, x), v: 1 },
  { q: 40957, t: "ケンゲキオージャ：キューブリックの墓地で誘発する能力では勝たない", A: { battle: ["疾封怒闘 キューブリック"], mana: X(3, AQ) }, B: { battle: [KEN] }, go: [kn("A")], a: ["キューブリック", "/^相手のクリーチャーから選ぶ$/", KEN], end: (a, b, x) => has(b.h, "ケンゲキ") && NONE(a, b, x), v: 1 },
  { q: 40956, t: "ケンゲキオージャ：ドキンダムエリアがあれば封印されて、勝たない", A: { hand: [DH] }, B: { battle: [KEN, "Dの禁断 ドキンダムエリア"] }, go: ["spell デーモン"], a: [KEN], end: (a, b, x) => some(b.b, "ケンゲキ") && NONE(a, b, x), v: 1 },
];
