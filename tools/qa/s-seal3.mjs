// 複雑な処理：封印・禁断（3）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), cnt = (l, n) => l.filter((x) => x.includes(n)).length, has = (l, n, k = 1) => cnt(l, n) >= k, no = (l, n) => !cnt(l, n);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DD = "天災 デドダム", AG = "アクア・ガード", BR = "青銅の鎧", CB = "凶戦士ブレイズ・クロー", RED = "轟速 ザ・レッド", BZ = "禁断の轟速 ブラックゾーン", VV = "禁断機関 VV-8", QE = "コートニー", ME = "不明な不透明 メモッタ", TK = "とこしえの超人", KR = "検問の守り 輝羅";
const YES = "/^する$/";
const KX = (n = 6) => ({ n: "禁断 ～封印されしX～", seal: X(n, F), st: { kndn: 1 } });
const seals = (a, n) => { const b = a.st.z.battle.find((i) => a.st.cards[i].n.includes(n)); return b == null ? -1 : (a.st.cards[b].seal || []).length; };
const CR = (z, w, h) => (x) => x[z].S().change("点検", (s) => { s.cards[x.find(x[z], w)].cross = x.find(x[z], h, ["battle"]); });
export default [
  { q: 48926, t: "メモッタ：ガリィングマールはタップ・封印・EXライフつきで出る", A: { hand: [ME], grave: ["飢動混成 ガリィングマール"] }, go: ["sum 不明な"], a: ["ガリィング"], end: (a) => a.b.length === 2 && a.b.some((n) => n.startsWith("↷") && n.includes("ガリィング")) && seals(a, "ガリィング") === 1 && a.s.length === 6, v: 1 },
  { q: 48922, t: "メモッタ：封印つきで出たクリーチャーの「出た時」は働かない", A: { hand: [ME], grave: [BR] }, go: ["sum 不明な"], a: ["青銅"], end: (a) => seals(a, "青銅") === 1 && a.m.length === 0, v: 1 },
  { q: 48925, t: "メモッタ：封印つきのヴリドガルドがトットロに重なる時、「進化元になる時」は働く", A: { battle: ["デンジャラス＝トットロ"], hand: [ME], grave: ["究極の虚 ジャシン＝ヴリドガルド", CB] }, go: ["sum 不明な"], a: ["ヴリドガルド", "トットロ", "ブレイズ"], end: (a) => has(a.b, "ブレイズ") && seals(a, "ヴリドガルド") === 1, v: 1 },
  { q: 48750, t: "バイオレットゾーン：相手が先に唱えたら、ハラグロX の「捨てられた時」は使えない", A: { battle: [CB], hand: ["禁断の超轟速 バイオレットゾーン"], deck: X(20, "薫風妖精コートニー") }, B: { hand: ["ハラグロX☆行っくよー！"], deck: X(20, "薫風妖精コートニー") }, go: ["sum 禁断の超轟速"], a: ["ブレイズ", YES, "コートニー+コートニー"], b: [YES], end: (a, b) => has(a.b, QE) && b.b.length === 0, v: 1 },
  { q: 48129, t: "NX・ワールド：進化元のあるレッドゾーンXを裏返しても、進化元はそのまま", A: { battle: ["新世界の覚醒者サイバー・NX・ワールド", { n: "時空の禁断 レッドゾーンX", under: [J] }] }, go: ["atk 新世界"], a: ["レッドゾーンX", "/BSR/"], end: (a) => a.b.some((n) => n.includes("BSR") && n.includes("ジェニー")), v: 1 },
  { q: 48128, t: "NX・ワールド：進化元のないBSRを裏返したレッドゾーンXは、進化元なしで残る", A: { battle: ["新世界の覚醒者サイバー・NX・ワールド", "終焉の覚醒者 レッドゾーンBSR", J] }, go: ["atk 新世界"], a: ["BSR", "/レッドゾーンX/"], end: (a) => a.b.some((n) => n.includes("レッドゾーンX") && !n.includes("{")) && a.b.length === 3, v: 1 },
  { q: 47936, t: "封印つきの Black Lotus が深淵送り：封印は墓地へ", A: { battle: [{ n: "アビスラブ＝ジャシン帝", under: ["禁忌の昇淵 アビスベル"] }], grave: X(13, F) }, B: { battle: [{ n: "Black Lotus", seal: [CB] }] }, go: ["atk アビスラブ"], a: ["/アビスベル|相手のエレメント/"], end: (a, b) => no(b.b, "Lotus") && no(b.g, "Lotus") && has(b.g, "ブレイズ"), v: 1 },
  { q: 47351, t: "クズトレイン：墓地からの S級侵略では「墓地から離れた時」は働かない", A: { battle: ["魔誕妖クズトレイン"], hand: [J], grave: [BZ] }, B: { battle: [AG] }, go: ["atk 魔誕妖"], a: ["宣:ブラックゾーン", YES], end: (a) => has(a.b, "ブラックゾーン") && a.h.length === 1 && has(a.h, "ジェニー"), v: 1 },
  { q: 46860, t: "喜像エル：ブラックゾーンが重なっても、攻撃する時の能力で進化元のエルを墓地に置ける", A: { battle: ["喜像エル"], hand: [BZ] }, B: { battle: [AG] }, go: ["atk 喜像"], a: ["宣:ブラックゾーン", "喜像", "喜像"], end: (a, b) => has(a.g, "喜像") && b.g.length === 1, v: 1 },
  { q: 45928, t: "♪立ち上がる で0を選んでも、コストのない禁断は無視されない", A: { hand: ["♪立ち上がる 悪魔に天使 堕ちるかな"], battle: [J] }, B: { battle: [KX(1)], hand: [RED] }, go: ["spell ♪", "end", "b:start", "b:sum 轟速"], a: ["数:0"], end: (a, b) => seals(a, "ジェニー") === 1 && has(b.b, "ドキンダム"), v: 1 },
  { q: 46066, t: "♪立ち上がる で99を選ぶと、ドキンダムXの能力が無視されて封印は付かない", A: { hand: ["♪立ち上がる 悪魔に天使 堕ちるかな"], battle: [J] }, B: { battle: [KX(1)], hand: [RED] }, go: ["spell ♪", "end", "b:start", "b:sum 轟速"], a: ["数:99"], end: (a, b) => seals(a, "ジェニー") === 0 && has(b.b, "ドキンダム"), v: 1 },
  { q: 45080, t: "封印されたタップ状態のグレンモルト：ウルオヴェリアは龍解しない", A: { battle: [{ n: "最終龍覇 グレンモルト", tap: 1, seal: [F] }, "神光の龍槍 ウルオヴェリア"] }, go: [CR("A", "ウルオヴェリア", "グレンモルト"), "end"], end: (a) => has(a.b, "ウルオヴェリア"), v: 1 },
  { q: 44834, t: "ハイパーモードのまま封印され、封印が外れたら、解放されたまま", A: { battle: [{ n: "蒼き王道 ドギラゴン超", hy: 1, seal: [F] }], hand: [RED] }, go: ["put 轟速", "wait 1", (x) => { const o = x.B.S().oppSnap.battle.find((b) => b && b.n.includes("ドギラゴン超")); x.log.push("P" + (o && o.p)); }], a: ["ドギラゴン超"], end: (a, b, x) => seals(a, "ドギラゴン超") === 0 && x.log.includes("P13000"), v: 1 },
  { q: 43793, t: "マクア：封印されたコスト5以下のクリーチャーは、マナに置かれない（封印も）", A: { hand: ["ア：エヌ：マクア"] }, B: { battle: [{ n: J, seal: [F] }] }, go: ["put マクア"], a: ["クリーチャーではない"], end: (a, b) => b.m.length === 0 && seals(b, "ジェニー") === 1, v: 1 },
  { q: 43595, t: "Vol-Val-8：5枚見ても、破壊するかは選べる", A: { battle: ["禁断竜王 Vol-Val-8", J] }, B: { battle: [J] }, go: ["atk 禁断竜王"], a: ["クルト+クルト", "no"], end: (a, b) => a.h.length === 2 && has(b.b, "ジェニー") && has(a.b, "ジェニー"), v: 1 },
  { q: 42510, t: "マーダン＝ロウ：墓地のフィールドの「出た時」も使える（ドキンダムーン）", A: { battle: ["深淵の壊炉 マーダン＝ロウ", J, J] }, B: { grave: ["禁断の月 ドキンダムーン"] }, go: ["atk マーダン"], a: ["ドキンダムーン", "/山札の上から2枚/"], end: (a, b) => a.g.length === 2 && no(b.g, "ドキンダムーン"), v: 1 },
  { q: 39788, t: "ドキンダムエリア×相手のとこしえ：離れるかわりに封印が付く", A: { battle: ["Dの禁断 ドキンダムエリア", DR] }, B: { battle: [TK] }, go: ["b:kill ボルシャック"], end: (a) => seals(a, DR) === 1, v: 1 },
  { q: 39787, t: "ドキンダムエリア×輝羅：封印は付かず、そのまま離れる", A: { battle: ["Dの禁断 ドキンダムエリア", DR] }, B: { battle: [KR] }, go: ["b:kill ボルシャック"], end: (a) => has(a.g, DR), v: 1 },
  { q: 39676, t: "とこしえがいる：相手のクリーチャーに付ける封印は、マナに置かれる", A: { battle: [TK, CB], hand: [BZ] }, B: { battle: [AG] }, go: ["sum 禁断の轟速"], a: ["ブレイズ"], end: (a, b) => seals(b, AG) === 0 && b.m.length === 1, v: 1 },
  { q: 39669, t: "輝羅がいる：封印は付かない（山札のまま）", A: { battle: [KR, CB], hand: [BZ] }, B: { battle: [AG] }, go: ["sum 禁断の轟速"], a: ["ブレイズ"], end: (a, b) => seals(b, AG) === 0 && b.m.length === 0 && b.d.length === 20, v: 1 },
];
