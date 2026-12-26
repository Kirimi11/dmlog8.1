import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), cnt = (l, n) => l.filter((x) => x.includes(n)).length, has = (l, n, k = 1) => cnt(l, n) >= k, no = (l, n) => !cnt(l, n);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", INV = "/侵略する/", RC = "/革命チェンジ/", YES = "/^する$/", CB = "凶戦士ブレイズ・クロー", LF = "フェアリー・ライフ", DH = "デーモン・ハンド";
const DGK = "蒼き団長 ドギラゴン剣", RZ = "轟く侵略 レッドゾーン", DD = "天災 デドダム", SSS = "SSS級天災 デッドダムド", VE = "虹速 ザ・ヴェルデ";
const old = (n) => (x) => x.A.S().change("点検：召喚酔いなし", (s) => s.z.battle.forEach((i) => (s.cards[i] = { ...s.cards[i], bt: 0 })));
const NC = "Disドーン"; // 相手プレイヤーを攻撃できない
export default [
  { q: 37448, t: "シールド・セイバー：ブレイクでなくシールドが墓地へ行く時は使えない", A: { hand: [F] }, B: { battle: ["Disエリカ"], shield: 5 }, go: [(x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "shield", n: 1, to: "grave", f: {}, text: "相手のシールドを1つ墓地に置く" }])], end: (a, b) => b.s.length === 4 && has(b.b, "エリカ") && has(b.g, F), v: 1 },
  { q: 37328, t: "水ステルス：相手のマナに水があればブロックされない", A: { battle: ["アクア・エージェント"] }, B: { battle: [AG], mana: [AG] }, go: ["atk アクア・エージェント"], b: ["/^🛡/"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 37329, t: "ターボラッシュ：他のクリーチャーがシールドをブレイクした後はブロックされない", A: { battle: [CB, "イリュージョン・フィッシュ"] }, B: { battle: [] , hand: [AG], shield: 5 }, go: ["atk ブレイズ", (x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: { type: "クリーチャー" } }]), "atk イリュージョン"], b: ["ガード", "/^🛡/"], end: (a, b) => b.s.length === 3, v: 1 },
  { q: 37292, t: "グロリアス：後から出たクリーチャーは、プレイヤーを攻撃できないまま", A: { hand: ["光神龍ダイヤモンド・グロリアス", NC], battle: [] }, go: ["put 光神龍", "put " + NC, old(), "atk " + NC], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 37291, t: "グロリアス：離れてもそのターンは続く", A: { hand: ["光神龍ダイヤモンド・グロリアス"], battle: [NC] }, go: ["put 光神龍", (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {} }]), "atk " + NC], a: ["グロリアス"], end: (a, b) => has(a.g, "グロリアス") && b.s.length === 2, v: 1 },
  { q: 37287, t: "エリカッチュ：残り3枚からブレイクされたら革命2でS・トリガーになる", A: { battle: [CB, DR] }, B: { shield: ["雪精 エリカッチュ", F, F] }, go: ["atk ブレイズ"], b: ["相:ボルシャック"], end: (a, b) => has(b.b, "エリカッチュ") && has(a.m, "ボルシャック"), v: 1 },
  { q: 37260, t: "フォック：コマンドになった火のクリーチャーから侵略できる", A: { battle: [CB], hand: ["獣軍隊 フォック", "超轟速 SA-W"] }, go: ["put 獣軍隊", "atk ブレイズ"], a: [INV], end: (a, b) => a.b.some((n) => /SA-W.*\{.*ブレイズ/.test(n)) && b.s.length === 3, v: 1 },
  { q: 37250, t: "シリンダ：革命2の後に出たスピードアタッカーは攻撃できる", A: { battle: [AG], hand: ["革命龍程式 シリンダ"], shield: 2 }, B: { battle: [CB], hand: ["ロック・クロック・六九"] }, go: ["put 革命龍程式", "end", "b:start", "b:atk ブレイズ", "b:put ロック", "b:atk ロック"], a: ["ガード"], end: (a, b) => a.s.length === 0 && b.b.some((n) => n === CB), v: 1 },
  { q: 37239, t: "革命0トリガー：攻撃する時の能力でシールドがなくなった時も使える", A: { battle: ["炎龍王子カイザー・プリンス"] }, B: { hand: ["革命の防壁"], shield: 1, deck: [F, F, F, F] }, go: ["atk 炎龍王子"], b: ["宣:革命の防壁"], end: (a, b) => b.s.length === 0 && no(b.h, "革命の防壁"), v: 1 },
  { q: 37231, t: "ゴウ・ブレイクドラゴン：攻撃の後に火のクリーチャーをタップしてアンタップ", A: { battle: ["ゴウ・ブレイクドラゴン", CB] }, go: ["atk ゴウ"], a: ["ブレイズ"], end: (a, b) => a.b.some((n) => n.startsWith("ゴウ")) && a.b.some((n) => n === "↷" + CB) && b.s.length === 3, v: 1 },
  { q: 37127, t: "タイマンド・ツクデ：出たばかりのドラゴンはアンタップのクリーチャーも攻撃できない", A: { battle: ["熱血龍 タイマンド・ツクデ", { n: DR, sick: 1 }] }, B: { battle: [J] }, go: ["atk ボルシャック > ジェニー"], end: (a, b) => has(b.b, "ジェニー"), v: 1 },
  { q: 37043, t: "閃光する穿孔：クリーチャーがいなくても引ける。後から出したクリーチャーはブロックされる", A: { hand: ["閃光する穿孔", "ロック・クロック・六九"] }, B: { battle: [AG] }, go: ["spell 閃光", "put ロック", "atk ロック"], b: ["/^🛡/"], end: (a, b) => a.h.length === 1 && b.s.length === 5, v: 1 },
  { q: 37037, t: "涙の卒業プリン：離れても、選んだクリーチャーは攻撃できない", A: { hand: ["涙の卒業プリン"] }, B: { battle: [DR] }, go: ["put 涙の", "bounce 涙の", "end", "b:start", "b:atk ボルシャック"], a: ["ボルシャック"], end: (a, b) => a.s.length === 5, v: 1 },
  { q: 37030, t: "ザ・ストップ：攻撃中に表向きでシールドに加わると、攻撃はその場で終わりターンが終わる", A: { battle: [DR] }, B: { battle: ["破滅の時計 ザ・ストップ"], hand: [] }, go: ["atk ボルシャック > ザ・ストップ"], end: (a, b) => true, v: 1 },
  { q: 37022, t: "オメガ：2枚重なったシールドが離れたら2回アンタップ", A: { battle: [CB] }, B: { battle: [{ n: "極限右神 オメガ", tap: 1 }, { n: J, tap: 1 }, { n: AG, tap: 1 }], shield: [{ n: F, under: [F] }] }, go: ["atk ブレイズ"], b: ["ジェニー", "ガード"], end: (a, b) => b.b.filter((n) => !n.startsWith("↷")).length === 2, v: 1 },
  { q: 36998, t: "∞ブレイカー：4枚あっても2つだけブレイクできる", A: { battle: ["無限の銃刃 ダン・クローリー"] }, B: { shield: 4 }, go: ["atk 無限の"], a: ["/∞.*2|2つ/"], end: (a, b) => b.s.length === 2, v: 1 },
  { q: 36987, t: "トンギヌスの槍：「神」を「シェン」と読まないクリーチャーでは使えない", A: { battle: ["神人類 ヨミ"], hand: ["トンギヌスの槍"] }, B: { battle: [J] }, go: ["atk 神人類"], a: ["/唱える/"], end: (a, b) => has(a.h, "トンギヌス") && has(b.b, "ジェニー"), v: 1 },
  { q: 36986, t: "カイザー・プリンス：光のドラゴンで《プリン》でも、増えるシールドは1つ", A: { battle: ["炎龍王子カイザー・プリンス"], shield: 5 }, go: ["atk 炎龍王子"], end: (a, b) => a.s.length === 6, v: 1 },
  { q: 36950, t: "ギャラクシー：かわりに他のシールドを手札に加えたら、ブレイクではない", A: { battle: ["怒号の大地ガルボザック"] }, B: { battle: ["反転する不完全 ギャラクシー"], shield: [{ n: "全力艦長 イカリ", up: 1 }, F, F] }, go: ["atk 怒号"], a: [YES, "=/^する$/"], b: ["/^使う$/"], end: (a, b) => a.m.length < 4 && b.s.some((n) => /イカリ/.test(n)), v: 1 },
  { q: 36944, t: "ディーヴァ・ライブ：相手の効果で攻撃できないのは無効にできない（自分の能力の分は無効）", A: { battle: [DR], hand: ["光器の裏技ディーヴァ・ライブ"] }, B: { hand: ["涙の卒業プリン"], battle: [] }, go: [(x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: { type: "クリーチャー" }, etb: true }]), "spell 光器", "atk ボルシャック"], b: ["プリン", "ボルシャック"], end: (a, b) => b.s.length === 5 && a.b.some((n) => n === DR), v: 1 },
  { q: 36943, t: "ディーヴァ・ライブ：相手プレイヤーを攻撃できない能力は無効になる", A: { battle: [NC], hand: ["光器の裏技ディーヴァ・ライブ"] }, go: ["spell 光器", "atk " + NC], end: (a, b) => b.s.length === 2, v: 1 },
  { q: 36941, t: "アリス：手札0枚なら、引いたカードをそのまま山札の上へ", A: { battle: ["侵入する電脳者 アリス", "ジョリー・ザ・ジョニー"], deck: [J, F, F, F] }, go: ["atk ジョリー"], a: [YES], end: (a) => a.h.length === 0 && a.d[0].includes("ジェニー"), v: 1 },
  { q: 36891, t: "ディオジープ：セイバーで身がわりになっても、アンタップする", A: { battle: ["死の獅子 ディオジープ", AG, "T・アナーゴ"] }, go: ["atk 死の獅子"], a: ["ガード", "効果 1"], end: (a) => has(a.b, "ガード") && has(a.g, "アナーゴ") && a.b.some((n) => n.startsWith("死の獅子")), v: 1 },
  { q: 36878, t: "イカリ：シールドで表向きなら、自分のクリーチャーが攻撃する時に引ける", A: { battle: [CB], shield: [{ n: "全力艦長 イカリ", up: 1 }, F] }, go: ["atk ブレイズ"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 37090, t: "ヒッヒー：攻撃は強制されないが、するならヒッヒーを攻撃する", A: { battle: [DR] }, B: { battle: [{ n: "陽動の面 ヒッヒー", tap: 1 }] }, go: ["atk ボルシャック"], end: (a, b) => b.s.length === 5 && has(b.g, "ヒッヒー"), v: 1 },
];
