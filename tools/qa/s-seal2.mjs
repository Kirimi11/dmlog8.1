// 複雑な処理：封印・禁断（2）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DD = "天災 デドダム", AG = "アクア・ガード", LF = "フェアリー・ライフ", RZ = "轟く侵略 レッドゾーン", RED = "轟速 ザ・レッド", BZ = "禁断の轟速 ブラックゾーン", VV = "禁断機関 VV-8";
const YES = "/^する$/", DECL = "/^宣言する/", NEXT = ["end", "b:end", "wait 3"], BACK = ["b:end", "wait 3"];
const KX = (n = 6) => ({ n: "禁断 ～封印されしX～", seal: X(n, F), st: { kndn: 1 } });
const seals = (a, n) => { const b = a.st.z.battle.find((i) => a.st.cards[i].n.includes(n)); return b == null ? -1 : (a.st.cards[b].seal || []).length; };
export default [
  { q: 43860, t: "レッドゾーンF：S級侵略で上に重なったら、最初の攻撃の終わりの能力は使えない", A: { battle: ["覇帝なき侵略 レッドゾーンF"], hand: [BZ] }, B: { battle: [F] }, go: ["atk レッドゾーンF"], a: ["/侵略/", YES], end: (a) => a.b.some((x) => /^↷.*ブラックゾーン/.test(x)) && no(a.g, "ブラックゾーン"), v: 1 },
  { q: 43792, t: "マクア：封印されたクリーチャーにクロスしたクロスギアはマナへ", A: { hand: ["ア：エヌ：マクア"] }, B: { battle: [{ n: DR, seal: [F] }, "竜装 ザンゲキ・マッハアーマー"] }, go: ["put マクア"], a: ["クリーチャーではない"], end: (a, b) => b.m.length === 1 && has(b.m, "ザンゲキ"), v: 1 },
  { q: 43791, t: "マクア：封印の付いた Black Lotus だけマナへ、封印は墓地へ", A: { hand: ["ア：エヌ：マクア"] }, B: { battle: [{ n: "Black Lotus", seal: [F] }] }, go: ["put マクア"], a: ["クリーチャーではない"], end: (a, b) => b.m.length === 1 && has(b.g, F), v: 1 },
  { q: 43468, t: "フリル：封印の付いたフィールドをシールド化、封印は墓地へ", A: { hand: ["悪魔右機 フリル"] }, B: { battle: [{ n: "FORBIDDEN SUNRISE ～禁断の夜明け～", seal: X(2, F) }] }, go: ["put フリル"], a: ["FORBIDDEN"], end: (a, b) => b.s.length === 6 && b.g.length === 2, v: 1 },
  { q: 43351, t: "冥逝邪夢で火のコマンドが出たら、禁断の封印は外れる", A: { hand: ["冥逝邪夢"], grave: ["轟速 ザ・レッド"], battle: [KX()], mana: X(5, F), deck: X(20, AG) }, go: ["spell 冥逝"], end: (a) => seals(a, "禁断") === 5 },
  { q: 43080, t: "ゴルファンタジスタを封印したら、小さいクリーチャーでも攻撃できる", A: { hand: ["秩序の意志"], battle: [J] }, B: { hand: ["首領竜 ゴルファンタジスタ"] }, go: ["end", "b:put ゴルファンタジスタ", ...BACK, "spell 秩序", "atk ジェニー"], a: ["ゴルファンタジスタ"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 42982, t: "ザーク・砲・ピッチ：封印は選べない", A: { hand: ["ザーク・砲・ピッチ"] }, B: { battle: [{ n: DR, seal: [F] }] }, go: ["put ピッチ"], end: (a, b) => b.g.length === 0 },
  { q: 42638, t: "ブラックゾーン：S級侵略で、進化元ごと上に重なる", A: { battle: [{ n: BZ, under: ["絶速 ザ・ヒート"] }, RED] }, B: { battle: [F] }, go: ["atk ザ・レッド"], a: ["/侵略/", YES], end: (a) => a.b.length === 1 && /ザ・ヒート/.test(a.b[0]) && /ザ・レッド/.test(a.b[0]), v: 1 },
  { q: 42522, t: "超英雄タイム：相手の封印を破壊できる", A: { hand: ["ボルシャック・スーパーヒーロー／超英雄タイム"], mana: X(4, DR) }, B: { battle: [{ n: J, seal: [F] }] }, go: ["use スーパーヒーロー"], a: ["/超英雄タイム/", "封印"], end: (a, b) => has(b.g, F) && b.b.length === 1 && !b.b[0].includes("封"), v: 1 },
  { q: 42512, t: "マーダン＝ロウ：VV-8 の能力を使うと、自分に封印が3つ付く", A: { battle: ["深淵の壊炉 マーダン＝ロウ", "闇戦士ザビ・クロー", "闇戦士ザビ・クロー"] }, B: { grave: [VV] }, go: ["atk マーダン"], a: ["VV-8", "/^この能力を使う/", F, F], end: (a) => seals(a, "マーダン") === 3, v: 1 },
  { q: 41983, t: "シビルカウント：封印されているクリーチャーは数えない", A: { battle: ["深淵の壊炉 マーダン＝ロウ", "闇戦士ザビ・クロー", { n: "闇戦士ザビ・クロー", seal: [F] }] }, B: { grave: [VV] }, go: ["atk マーダン"], end: (a) => a.h.length === 0 && seals(a, "マーダン") === 0 },
  { q: 41755, t: "下にカードのない 時空の禁断 レッドゾーンX も、メテオバーン覚醒できる", A: { battle: ["時空の禁断 レッドゾーンX"] }, B: { battle: [F] }, go: NEXT, a: [YES], end: (a) => has(a.b, "BSR"), v: 1 },
  { q: 41749, t: "BSR：攻撃先を封印したら攻撃は中止、ニンジャ・ストライクは使えない", A: { battle: ["終焉の覚醒者 レッドゾーンBSR"] }, B: { battle: [{ n: "ロッキーロック", tap: 1 }], hand: ["終断χ ベガスランチャー"], mana: X(8, J) }, go: ["atk BSR > ロッキーロック"], a: ["封印", "ロッキーロック"], end: (a, b) => has(b.b, "ロッキーロック") && has(b.h, "ベガス"), v: 1 },
  { q: 41748, t: "BSR：攻撃先を封印しても、三眼鬼の「クリーチャーが攻撃する時」は使える", A: { battle: ["終焉の覚醒者 レッドゾーンBSR"] }, B: { battle: ["邪王来混沌三眼鬼", { n: "ロッキーロック", tap: 1 }], deck: [...X(18, F), "機神装甲ヴァルボーグ", F] }, go: ["atk BSR > ロッキーロック"], a: ["封印", "ロッキーロック"], end: () => true, v: 1 },
  { q: 41649, t: "モモキングダム(3枚)の上に重ねたモモキングダム：4枚になった時は1回だけ", A: { battle: [{ n: "禁断のモモキングダム", under: X(2, J) }], hand: ["禁断のモモキングダム"] }, B: { battle: [F] }, go: ["put モモキングダム"], a: ["モモキングダム"], end: () => true, v: 1 },
  { q: 41319, t: "下に2枚あるクリーチャーにモモキングダムを重ねて4枚：使える", A: { battle: [{ n: J, under: X(2, J) }], hand: ["禁断のモモキングダム"] }, B: { battle: [F] }, go: ["put モモキングダム"], a: [J], end: () => true, v: 1 },
  { q: 41638, t: "ジョーカーズの心絵：フィールド・封印は山札に入らない", A: { hand: ["ジョーカーズの心絵"], battle: [{ n: J, seal: [F] }, KX(3), AG, "Dの博才 サイバーダイス・ベガス"] }, B: { battle: [F, AG] }, go: ["put 心絵"], a: ["心絵"], b: [F], end: (a) => has(a.b, J) && has(a.b, "ベガス") && no(a.b, AG) && seals(a, "禁断") === 3, v: 1 },
  { q: 41274, t: "ナウ・オア・ネバーで出した VV-8：封印は付かず、3枚は山札の上", A: { hand: ["天命龍装 ホーリーエンド／ナウ・オア・ネバー", VV], mana: X(6, J) }, go: ["use ホーリーエンド"], a: ["/ナウ・オア・ネバー/", VV, F, F], end: (a) => has(a.h, VV) && a.d.length === 18, v: 1 },
  { q: 41121, t: "ダーク・ルピア：ドラゴンの封印が墓地に置かれても使えない", A: { battle: ["ダーク・ルピア", { n: J, seal: [DR] }], hand: ["凶鬼000号 ゼロヴォイド"] }, B: { battle: [F] }, go: ["put ゼロヴォイド"], end: (a, b) => has(b.b, F) && has(a.g, DR) },
  { q: 41064, t: "ヴィオラの黒像：闇のコマンドなので、闇のクリーチャーの封印を外せる", A: { battle: [{ n: J, seal: [F] }], hand: ["ヴィオラの黒像"] }, B: { battle: [F] }, go: ["put ヴィオラ"], a: [F], end: (a) => has(a.g, F) },
  { q: 40843, t: "ギガタック・ハイパー・トラップ：Black Lotus をマナに置いても「封印がすべてなくなった時」は使えない", A: { hand: ["ハイパー・ギガタック／ギガタック・ハイパー・トラップ"], battle: [{ n: "Black Lotus", seal: [F] }], mana: X(9, LF) }, B: { battle: [F] }, go: ["use ギガタック"], a: ["/ギガタック・ハイパー・トラップ/"], end: () => true, v: 1 },
  { q: 40450, t: "とこしえの超人：解放せしX に付く封印はすべてマナへ", A: { hand: ["禁断 ～解放せしX～"], mana: [DR, DR] }, B: { battle: ["とこしえの超人"] }, go: ["use 解放"], end: (a) => a.m.length === 8 && seals(a, "解放") === 0 && a.h.length === 1, v: 1 },
  { q: 40449, t: "キクチ師範代：解放せしX に封印は付かない", A: { hand: ["禁断 ～解放せしX～"], mana: [DR, DR], battle: ["デュエマの鬼！キクチ師範代"] }, go: ["use 解放"], end: (a) => seals(a, "解放") === 0 && a.d.length === 19 && a.h.length === 1, v: 1 },
  { q: 40286, t: "侵略2枚：1枚目が重なった時に禁断の封印が外れる", A: { battle: [KX(), RED], hand: [RZ, RZ] }, B: { battle: [F, DR] }, go: ["atk ザ・レッド"], a: ["/侵略/", "/侵略/"], end: (a) => seals(a, "禁断") === 4, v: 1 },
  { q: 40223, t: "ウルボランス：封印が外れても、そのコマンドの「召喚によって出た時」は使えない", A: { battle: [{ n: "戦霊混成 ウルボランス", seal: [AG] }], hand: [RED, "スパイラル・ゲート"], mana: X(5, DR) }, B: { battle: [F] }, go: ["use ザ・レッド"], end: (a) => has(a.h, "スパイラル") && has(a.g, AG) },
  { q: 39974, t: "レッドゾーンX：S級侵略で場から場へ移っても「出た時」は使えない", A: { battle: ["禁断の轟速 レッドゾーンX", "覇王速 ド・レッド"], mana: X(3, DR) }, B: { battle: [J] }, go: ["atk ド・レッド"], a: ["/侵略/", YES], end: (a, b) => seals(b, J) === 0 && a.b.length === 1, v: 1 },
  { q: 39971, t: "ジョー星の後にイメン＝ボアロ：封印を外せる", A: { battle: ["希望のジョー星", { n: J, seal: [AG] }], hand: ["覇王類虹色目 イメン＝ボアロ"] }, go: ["put イメン"], end: (a) => has(a.g, AG), v: 1 },
  { q: 39970, t: "イメン＝ボアロがいても、水のコマンドの召喚では禁断の封印は外せない", A: { battle: ["覇王類虹色目 イメン＝ボアロ", { n: "FORBIDDEN STAR ～世界最後の日～", seal: X(4, F), st: { fs: 1, cor: ["α", "β", "γ", "δ"] } }], hand: ["サイバー・S・リエス"], mana: X(8, AG) }, go: ["use リエス"], end: (a) => a.g.length === 0, v: 1 },
  { q: 42077, t: "オーラの付いたクリーチャーを封印しても、クロスギアは別のクリーチャーにクロスできる", A: { battle: [{ n: DR, seal: [F] }, "竜装 ザンゲキ・マッハアーマー"] }, go: ["wait 1"], end: (a) => a.b.length === 2 },
  { q: 37855, t: "デカルパ：自身が出て外した封印でも引ける", A: { battle: [{ n: DR, seal: [AG] }], hand: ["禁断V デカルパ"] }, B: { battle: [F] }, go: ["put デカルパ"], a: [YES], end: () => true, v: 1 },
  { q: 37778, t: "一時的な強化を受けたクリーチャーを封印して外す：45072（新しい回答）に合わせ、受けていた効果は残る", A: { battle: [J], hand: ["秩序の意志"] }, go: ["wait 1"], end: () => true },
];
