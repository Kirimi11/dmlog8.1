// 複雑な処理：S・トリガー等（4。2020年より前の質問）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", SG = "スパイラル・ゲート", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", SURF = "アクア・サーファー", OCH = "天真妖精オチャッピィ", LIFE = "フェアリー・ライフ";
const DECL = "/宣言する/", YES = "/^する$/";
export default [
  { q: 37959, t: "メラヴォルガル：出た時のブレイク中でも、S・トリガーを先に使う", A: { shield: [F, J], battle: [DR], hand: ["凶鬼卍号 メラヴォルガル"] }, B: { shield: [DH, F, SURF] }, go: ["put メラヴォルガル"], a: ["予言者+ジェニー"], b: [DECL, DH, "メラヴォルガル", "相:ボルシャック"], end: (a, b) => no(a.b, "メラヴォルガル") && has(b.b, SURF), v: 1 },
  { q: 37858, t: "アルファリオン：S・トリガーの召喚はコストがいらない", A: { battle: [F, "聖霊王アルファリオン"] }, B: { shield: [SURF, F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.b, SURF) },
  { q: 37846, t: "アリーナ・カモーネのDスイッチ：後から出たクリーチャーは攻撃できない", A: { battle: ["Dの炎闘 アリーナ・カモーネ", F, DR] }, B: { battle: [J], shield: [SURF, F] }, go: ["end"], end: () => true },
  { q: 37689, t: "G・ブレイカー：S・トリガーで足されたシールドはブレイクしない", A: { battle: ["20thSP じーさん"] }, B: { shield: ["DNA・スパーク"] }, go: ["atk じーさん"], b: [DECL, YES], end: (a, b) => b.s.length === 1, v: 1 },
  { q: 37516, t: "ランチャーE：S・トリガーで唱えた時も使える", A: { battle: [F] }, B: { battle: [J, "パオルネイチャー"], shield: ["アークロジック・エナジー", F] }, go: ["atk 予言者"], b: [DECL], end: () => true, v: 1 },
  { q: 37490, t: "S・トリガーX：クリーチャーがいなくても、クロスせずに出せる", A: { battle: [F] }, B: { shield: ["クイック・ディフェンス", F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.b, "クイック・ディフェンス") },
  { q: 37427, t: "3枚の束がブレイクされたら、3枚ともS・トリガーを使える", A: { battle: [F, J, DR, "学校男"] }, B: { shield: [{ n: DH, under: [DH, DH] }, F] }, go: ["atk 予言者"], b: [DECL, F, "ジェニー", "ボルシャック"], end: (a) => a.b.length === 1, v: 1 },
  { q: 37421, t: "エメラルで手札に加えたカードを捨てて、S・バックを使える", A: { hand: ["エメラル", OCH], shield: [LIFE, F] }, go: ["put エメラル"], a: ["オチャッピィ", "no"], end: () => true, v: 1 },
  { q: 37420, t: "S・トリガーかS・バックか、どちらかだけ", A: { battle: [F, J] }, B: { hand: [OCH], shield: [LIFE, F] }, go: ["atk 予言者"], b: ["/S・トリガー使う/", "/S・バック使わない/", DECL, "/^使う/"], end: (a, b) => has(b.b, OCH) && has(b.g, LIFE) && b.m.length === 0, v: 1 },
  { q: 374201, t: "同じ：S・トリガーを先に使ったら、もう捨てられない", A: { battle: [F, J] }, B: { hand: [OCH], shield: [LIFE, F] }, go: ["atk 予言者"], b: ["/S・バック使わない/", DECL, "/^使う/"], end: (a, b) => has(b.h, OCH) && b.m.length === 1, v: 1 },
  { q: 37419, t: "シールドから手札に加えるS・バックのカード自身は、使えない", A: { battle: [F, J] }, B: { shield: [OCH, F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.h, OCH) },
  { q: 37418, t: "捨てたカード1枚につき、S・バックは1枚だけ", A: { battle: [F, J] }, B: { hand: [OCH, OCH], shield: [LIFE, F] }, go: ["atk 予言者"], b: ["/S・トリガー使う/", "/S・バック使わない/", DECL, "/^使う/", "/^使う/"], end: (a, b) => has(b.b, OCH) && has(b.h, OCH), v: 1 },
  { q: 37306, t: "ザシャックのクルー・ブレイカー：枚数はブロックされないと決まった時に決まる", A: { battle: ["超竜ザシャック", DR] }, B: { shield: [DH, F, F] }, go: ["atk ザシャック"], b: [DECL, "ボルシャック"], end: (a, b) => b.s.length === 1, v: 1 },
  { q: 37302, t: "シータ・トゥレイト：S・トリガーは共有されない", A: { battle: [F] }, B: { battle: ["シータ・トゥレイト"], shield: [J, F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.h, J) },
  { q: 37245, t: "デュエンジェル：3つから1つブレイクすると2つなので、光以外の呪文は唱えられない", A: { battle: [F, "九極 デュエンジェル"] }, B: { shield: [DH, F, F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.h, DH) },
  { q: 37235, t: "バリアーマーのエスケープで手札に加えるカードを捨てて、S・バックを使える", A: { battle: ["アクア防衛隊 バリアーマー"], hand: [OCH], shield: [LIFE] }, B: { hand: [DH] }, go: ["b:kill バリアーマー"], a: [YES, "シールド1", "/S・バック使わない/", DECL, "/^使う/"], end: () => true, v: 1 },
  { q: 37230, t: "リュウイーソウ：共通の文明が1つあれば、S・バック−同文明を使える", A: { battle: [F, J] }, B: { battle: ["龍素記号 Sb リュウイーソウ"], hand: ["エナジー・ライト"], shield: ["切札勝太＆カツキング -熱血の物語-", F] }, go: ["atk 予言者"], b: ["/S・トリガー使う/", "/S・バック使わない/", DECL, "/^使う/"], end: (a, b) => has(b.g, "エナジー・ライト") && has(b.g, "カツキング"), v: 1 },
  { q: 37128, t: "チュレンテンホウ：クリーチャーへの攻撃では使えない", A: { battle: [DR] }, B: { battle: ["術英雄 チュレンテンホウ", { n: J, tap: 1 }], hand: [DH] }, go: ["atk ボルシャック > ジェニー"], b: [DH], end: (a, b) => has(b.h, DH) },
  { q: 371281, t: "チュレンテンホウ：プレイヤーへの攻撃では使える", A: { battle: [DR] }, B: { battle: ["術英雄 チュレンテンホウ"], hand: [DH] }, go: ["atk ボルシャック"], b: [DH, "ボルシャック"], end: (a, b) => no(a.b, "ボルシャック") },
  { q: 37044, t: "ボッカン＆ドックン：後から出たクリーチャーは-1000されない", A: { battle: [F], hand: ["一極両得 ボッカン＆ドックン"] }, B: { shield: ["電磁麗姫ジェリー", F] }, go: ["spell 一極両得", "atk 予言者"], a: ["すべて"], b: [DECL], end: (a, b) => has(b.b, "ジェリー"), v: 1 },
  { q: 37021, t: "極限右神オメガ：S・トリガーを先に使い、それからアンタップ", A: { battle: [F, J] }, B: { battle: [{ n: "極限右神 オメガ", tap: 1 }], shield: [DH, F] }, go: ["atk 予言者"], b: [DECL, "ジェニー"], end: (a, b) => no(a.b, "ジェニー") && b.b.every((x) => x[0] !== "↷"), v: 1 },
  { q: 37008, t: "G・イズモ：コスト6以上の呪文は、S・トリガーで唱えられる", A: { battle: [F, "無法神類 G・イズモ"] }, B: { shield: [DH, SG, F] }, go: ["atk 予言者"], b: [DECL, "G・イズモ"], end: (a) => no(a.b, "イズモ") },
  { q: 370081, t: "G・イズモ：コスト5以下の呪文は唱えられない", A: { battle: [F, "無法神類 G・イズモ"] }, B: { shield: [SG, F] }, go: ["atk 予言者"], b: [DECL], end: (a, b) => has(b.h, SG) },
  { q: 34220, t: "月光MAX：光と闇を持つ1体だけでも、両方選べる", A: { battle: [F, J] }, B: { battle: ["月と破壊と魔王と天使"], shield: ["剥楯!月光MAX", F] }, go: ["atk 予言者"], b: [DECL, "裏向きのまま、新しい+相手のクリーチャーを1体破壊", "ジェニー"], end: (a, b) => no(a.b, "ジェニー") && b.d.length === 19, v: 1 },
];
