// 複雑な処理：同時の誘発の順番（3）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", AG = "アクア・ガード", DAY = "アポカリプス・デイ", LIFE = "フェアリー・ライフ", JTR = "不和の菜将 ジターナイト", KATANA = "命の灯を枯らすカタナ";
const YES = "/^する$/", DECL = "/^宣言する/";
const before = (t, a, b) => t.indexOf(a) >= 0 && (t.indexOf(b) < 0 || t.indexOf(a) < t.indexOf(b));
const KILL = (P, ns) => (x) => x[P].S().change("点検：破壊", (s) => ns.forEach((n) => { const i = s.z.battle.findIndex((b) => s.cards[b].n.includes(n)); s.z.grave.push(...s.z.battle.splice(i, 1)); }));
export default [
  { q: 34238, t: "アカリの「攻撃の後」より、キリフダッシュのモンキッドの出た時が先", A: { battle: ["街に届かぬ月のアカリ"], hand: ["モモダチ モンキッド"], mana: X(3, LIFE) }, B: { shield: X(5, F) }, go: ["atk アカリ"], a: ["/^召喚/"], end: (a, b, x) => has(a.b, "モンキッド") && no(a.b, "アカリ") && a.m.length === 4, v: 1 },
  { q: 34222, t: "ヴォーバネ：ほかの水と同時に離れたら、自身の1回だけ", A: { battle: ["戯具 ヴォーバネ", AG], hand: [F] }, go: [KILL("A", ["ヴォーバネ", "アクア・ガード"]), "wait 2"], a: [YES], end: (a) => a.d.length === 19 && a.g.length === 3, v: 1 },
  { q: 34218, t: "カタナ：闇3体が同時に破壊されても、出せるのは1体だけ", A: { battle: [KATANA, J, J, J], shield: X(5, F) }, go: [KILL("A", [J, J, J]), "wait 2"], a: [F, F, F], end: (a) => has(a.b, J) && a.s.length === 4, v: 1 },
  { q: 34217, t: "カタナ：ほかの闇と同時に破壊されたら、自身だけ出せる", A: { battle: [KATANA, J], shield: X(5, F) }, go: [KILL("A", [KATANA, J]), "wait 2"], a: [F, F], end: (a) => has(a.b, "カタナ") && no(a.b, J) && a.s.length === 4, v: 1 },
  { q: 33607, t: "ジライヤ齋の入れ替え：出た時・離れた時の両方が誘発する", A: { battle: ["「忍」の鬼 ジライヤ齋", "雷鳴の守護者ミスト・リエス", JTR], shield: X(2, F), grave: [DR] }, B: { shield: X(4, F) }, go: ["atk ジライヤ"], a: [YES, DR, YES, YES, YES], end: (a) => a.d.length === 18, v: 1 },
  { q: 33599, t: "「正義帝」：同時にブレイクされる、もう1つのシールドにもS・トリガーを与える", A: { battle: [DR] }, B: { shield: [{ n: "「正義帝」", up: 1 }, "光牙忍ハヤブサマル"] }, go: ["atk ボルシャック"], b: [DECL], end: (a, b) => has(b.b, "ハヤブサマル"), v: 1 },
  { q: 33591, t: "ジターナイト：アポカリプス・デイで同時に破壊されたら、引くのは1枚", A: { battle: X(4, F), hand: [DAY] }, B: { battle: [JTR, F] }, go: ["spell アポカリプス"], b: [YES, YES], end: (a, b) => b.d.length === 19, v: 1 },
  { q: 33471, t: "ライマー・トール：攻撃の後の破壊より、モモキングのキリフダッシュが先", A: { battle: ["ライマー・トール"], hand: ["勝熱英雄 モモキング"], mana: X(6, LIFE).concat(DR) }, B: { shield: X(5, F) }, go: ["atk ライマー"], a: ["/^召喚/"], end: (a, b, x) => has(a.b, "モモキング") && no(a.b, "ライマー"), v: 1 },
  { q: 33423, t: "ズーラシマ：キリフダッシュの処理中に引いたカードのキリフダッシュは使えない", A: { battle: ["ライマー・トール"], hand: ["オーシャン・ズーラシマ"], mana: X(8, LIFE).concat(DR), deck: X(20, "モモダチ モンキッド") }, B: { shield: X(5, F) }, go: ["atk ライマー"], a: ["/^召喚/", YES], end: (a) => has(a.b, "ズーラシマ") && no(a.b, "モンキッド"), v: 1 },
  { q: 33069, t: "ナウ・オア・ネバー：手札に戻してから、サイクリカの出た時", A: { hand: ["天命龍装 ホーリーエンド／ナウ・オア・ネバー", "龍素記号Sr スペルサイクリカ"], grave: [LIFE] }, go: ["spell ホーリーエンド"], a: ["サイクリカ", "フェアリー"], end: (a, b, x) => !/そのクリーチャー」[^\n]*この効果を使わない/.test(x.log) && has(a.h, "サイクリカ") && has(a.h, LIFE) && a.m.length === 1, v: 1 },
  { q: 32922, t: "シ蔑ザンド：お互いに1体選び、同時に破壊", A: { battle: [F, J], hand: ["斬罪 シ蔑ザンド"], mana: X(4, J), gr: X(3, "カット 丙-二式") }, B: { battle: [F, JTR] }, go: ["use シ蔑ザンド"], a: ["/^ふつうに使う/", "/GR召喚して付ける/", F], b: [JTR], end: () => true, v: 1 },
  { q: 31927, t: "ミッツァイル：破壊したクリーチャーの「破壊された時」は、召喚し終わってから", A: { battle: ["終止の時計 ザ・ミュート", "特攻人形ジェニー", "特攻人形ジェニー"], hand: ["BAKUOOON・ミッツァイル"], mana: X(3, DR), gr: X(6, "カット 丙-二式") }, B: { hand: X(3, F) }, go: ["use ミッツァイル"], a: ["特攻人形+特攻人形"], end: () => true, v: 1 },
  { q: 31877, t: "ドクロデルス：ツインパクトを捨てたら、クリーチャーと呪文の両方を捨てたことになる", A: { hand: ["ドクロデルス", "天命龍装 ホーリーエンド／ナウ・オア・ネバー"] }, B: { battle: [DR] }, go: ["put ドクロデルス"], a: ["ホーリーエンド"], end: () => true, v: 1 },
  { q: 31765, t: "ドラ息子：もともとJ・O・E 2を持つカードは、2つ使って4軽くできる", A: { battle: ["ドンドド・ドラ息子"], hand: ["ケツカッちん"], mana: X(3, DR) }, go: ["use ケツカッちん"], a: ["/J・O・Eを2つ/"], end: (a) => has(a.b, "ケツカッちん"), v: 1 },
  { q: 31724, t: "キンチョーラー：スーパー・S・トリガーで出たら、2つの出た時を好きな順で", A: { battle: [DR, F] }, B: { shield: ["キンチョーラー"] }, go: ["atk ボルシャック"], b: [DECL], end: () => true, v: 1 },
  { q: 31656, t: "ラジコンBOY：相手が1体しかいなければ、手札に加えるだけ", A: { battle: [DR] }, B: { shield: ["ラジコンBOY"] }, go: ["atk ボルシャック"], b: [DECL], end: (a, b) => a.b.length === 0 && a.h.length === 1 && a.m.length === 0 && a.g.length === 0, v: 1 },
  { q: 31644, t: "インテリエイル：神々の逆流で戻った呪文を、好きな順番で唱えられる", A: { battle: ["最高学府 インテリエイル"], hand: ["神々の逆流"], mana: [LIFE, "デーモン・ハンド", F] }, B: { battle: [J], mana: X(2, F) }, go: ["spell 神々の逆流"], end: () => true, v: 1 },
  { q: 31667, t: "デ・スザーク：重なった5枚は、破壊されたら全部同時に墓地へ", A: { hand: [DH] }, B: { battle: [{ n: "卍 デ・スザーク 卍", under: X(4, "堕魔 ヴァイプシュ") }] }, go: ["spell デーモン"], end: (a, b) => b.g.length === 5 && b.b.length === 0, v: 1 },
  { q: 31559, t: "バレット・ザ・シルバー：相手のターンの終わりに出た分も数えて3体", A: { hand: [], battle: [] }, B: { hand: ["バレット・ザ・シルバー"] }, go: ["end"], end: () => true, v: 1 },
  { q: 32348, t: "瞬閃と疾駆と双撃の決断：1つ目で出したクリーチャーに、2つ目のスピードアタッカーを与える", A: { hand: ["瞬閃と疾駆と双撃の決断", F] }, go: ["spell 瞬閃"], a: ["コスト3以下", F, "スピードアタッカー", F], end: () => true, v: 1 },
  { q: 31611, t: "ラトリエ・ロブション：1体ずつ出し、出た時は全部出てから", A: { battle: ["ラトリエ・ロブション"], grave: [AG, "特攻人形ジェニー", "コッコ・ルピア", J, "ドクロデルス", "ラトリエ・ロブション", "龍素記号Sr スペルサイクリカ", "最高学府 インテリエイル"] }, B: { hand: [F] }, go: ["end"], a: ["no"], end: () => true, v: 1 },
  { q: 34216, t: "カタナ：ほかの1体が破壊されたら、シールドを墓地に置いて出す", A: { hand: [DH] }, B: { battle: [KATANA, J], shield: X(5, F) }, go: ["spell デーモン"], a: [J], b: [F], end: (a, b) => has(b.b, J), v: 1 },
];
