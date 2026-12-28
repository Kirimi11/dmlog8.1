// 残り：コストと使い方（1）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", CB = "サイバー・ブレイン", BS = "ブレイン・スラッシュ";
const EV = "～大邪眼は称えすぎる～", AT = "アーテル・ゴルギーニ", MX = "爆衆 マキシ-2", ZD = "七王を統べる者 魔王ザダン", FK = "水蜃 フカフチノカミ", SV = "煌風逆夢 サヴェスヴァーク";
const PM = { payMana: true };
const tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const shl = (n) => (x) => x.A.S().change("点検", (s) => { s.shLeft = n; s.shLeftT = `${s.turn}:me`; for (let i = 0; i < n; i++) x.A.S().place && 0; });
export default [
  { q: 49947, t: "ツルベオ＝ソルベ：唱えた自身は、まだ墓地にない", A: { hand: ["ツルベオ＝ソルベ／「いくらでも汲めるぞ？」"], grave: [F, F] }, go: ["spell ツルベオ"], end: (a) => a.h.length === 2 && a.g.length === 1 },
  { q: 49848, t: "逆転撃：2体をバトルさせる（くらべ）", A: { hand: ["伝説の逆転撃"] }, B: { battle: [J, DR] }, go: ["spell 逆転撃"], a: ["効果 2", J + "+" + DR], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 49848, t: "相手どうしのバトルでも、スレイヤーは働く", A: { hand: ["伝説の逆転撃"] }, B: { battle: ["轟速 ジャ・レッド", DR] }, go: [(x) => x.B.S().change("点検", (s) => { s.tmp = [...(s.tmp || []), { id: x.find(x.B, "ジャ・レッド"), kws: ["スレイヤー"], text: "点検", until: "turn" }]; }), "wait 2", "spell 逆転撃"], a: ["効果 2", "ジャ・レッド+" + DR], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 49837, t: "ゲンムエンペラーがいると、ギャラクシールドは使えない", A: { hand: ["十・二・神・騎"], mana: X(5, AG) }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: ["use 十・二・神・騎"], a: ["ギャラクシールド"], end: (a) => a.s.length === 5, v: 1 },
  { q: 49837, t: "ゲンムエンペラーがいると、表向きの十・二・神・騎は、ターンのはじめに唱えられない", A: { shield: [F, F, { n: "十・二・神・騎", up: 1 }] }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: ["end", "wait 2", (x) => x.B.S().endTurn(), "wait 2", (x) => x.A.S().nextTurn(), "wait 3"], end: (a) => a.s.length === 3, v: 1 },
  { q: 49556, opt: PM, t: "ペダンティック・ニール：ほかに手札がなくても4コストで唱えられる", A: { hand: ["ペダンティック・ニール"], mana: X(4, DH) }, B: { hand: [F, F, F] }, go: ["use ペダンティック"], a: ["/^\\[闇/"], end: (a, b) => b.h.length === 1 && a.m.filter((n) => n.startsWith("↷")).length === 4, v: 1 },
  { q: 49554, t: "アルケミック・プラチナム：実行するカードを含めて13枚", A: { battle: ["アルケミック・プラチナム"], hand: [AG, ...X(12, F)] }, go: ["use アクア・ガード"], a: ["/コストを支払わ|プラチナム/"], end: (a) => has(a.b, AG), v: 1 },
  { q: 49554, t: "アルケミック・プラチナム：12枚では使えない", A: { battle: ["アルケミック・プラチナム"], hand: [AG, ...X(11, F)] }, go: ["use アクア・ガード"], a: ["/プラチナム/"], end: (a, b, x) => !/プラチナム》/.test(x.all), v: 1 },
  { q: 49549, opt: PM, t: "モモムゲン：タップしたマキシ-2のササゲールも使える（文明は4つ払う）", A: { hand: ["切札電融 モモムゲン"], battle: [MX, J, J, J, J], mana: [AG, DH, DR, BR] }, go: ["use モモムゲン"], a: ["/ムゲンクライム/", ["爆衆 マキシ-2", J, J, J, J].join("+"), "ササゲール"], end: (a) => has(a.b, "モモムゲン") && no(a.b, MX), v: 1 },
  { q: 49527, opt: PM, t: "ゴリナボルト：シンパシーとササゲール2で5少なく", A: { hand: ["爆龍羅王 ゴリナボルト"], battle: [MX, J, J], mana: [F, DR, BR] }, go: ["use ゴリナボルト"], a: ["/シンパシー/", "ササゲール"], end: (a) => has(a.b, "ゴリナボルト") && no(a.b, MX), v: 1 },
  { q: 49425, opt: PM, t: "ヤッタレマンがいれば、J・O・E 2でも1は払う", A: { hand: ["ヤッタレマン"], battle: ["ヤッタレマン", "ドラマチック息子"], mana: [DR, DR] }, go: ["use ヤッタレマン"], a: ["/J・O・E/"], end: (a) => has(a.b, "ヤッタレマン", 2) && tp(a) === 1, v: 1 },
  { q: 49424, opt: PM, t: "激アツポンの助：J・O・E 2でコスト0", A: { hand: ["激アツポンの助"], battle: ["ドラマチック息子"] }, go: ["use 激アツポンの助"], a: ["/J・O・E/"], end: (a) => has(a.b, "激アツポンの助"), v: 1 },
  { q: 49424, opt: PM, t: "ビーチボーイズ・Ⅱ・メン：J・O・E 2でも水1", A: { hand: ["ビーチボーイズ・Ⅱ・メン"], battle: ["ドラマチック息子"], mana: [AG, DR] }, go: ["use ビーチボーイズ"], a: ["/J・O・E/"], end: (a) => has(a.b, "ビーチボーイズ") && tp(a) === 1, v: 1 },
  { q: 49420, opt: PM, t: "ザダン：墓地が自身を含めて7枚なら、墓地から6コスト", A: { grave: [ZD, ...X(6, F)], mana: X(6, DH) }, go: ["zuse ザダン"], end: (a) => has(a.b, "ザダン") && tp(a) === 6, v: 1 },
  { q: 49231, opt: PM, t: "フカフチノカミ：3コストで出し、引いてから戻せる", A: { hand: [FK], battle: [J], mana: X(3, AG) }, go: ["use フカフチノカミ"], a: ["/3/", "引", J], end: (a) => has(a.b, FK) && a.h.includes(J), v: 1 },
  { q: 49225, opt: PM, t: "吹貴ゼツ：O・ドライブを両方払う", A: { hand: ["吹貴ゼツ", CB], grave: [J], mana: [AG, AG, AG, F, DH] }, B: { hand: [F] }, go: ["use 吹貴ゼツ"], a: ["/光×1・闇/", CB, "/まとめて引く/", J], end: (a) => has(a.b, "吹貴ゼツ") && tp(a) === 5, v: 1 },
  { q: 49090, t: "野望の決闘：相手がいなくても2枚引ける", A: { hand: ["野望の決闘"] }, go: ["spell 野望"], a: ["/^する$|引く/"], end: (a) => a.h.length === 2 },
  { q: 49070, opt: PM, t: "龍頭星雲人：水闇の多色1枚は1だけ", A: { hand: ["龍頭星雲人／零誕祭"], grave: [BS], mana: X(9, DH) }, go: ["use 龍頭"], a: ["/龍頭|クリーチャー/"], end: (a) => has(a.b, "龍頭") && tp(a) === 9, v: 1 },
  { q: 48749, t: "ジャオウガ：アプルで山札に戻らなければ、破壊できない", A: { hand: ["鬼ヶ魔槍 ジャオウガ"], grave: [F, F] }, B: { battle: ["若き大長老 アプル"] }, go: ["put ジャオウガ"], a: ["効果 1", "アプル"], end: (a, b) => a.g.length === 2 && has(b.b, "アプル"), v: 1 },
  { q: 48503, t: "バルザーク：まとめて3枚捨てても1枚だけ引く", A: { hand: ["ロスト・ソウル"] }, B: { shield: [F, { n: "我竜塔第八層 バルザーク", up: 1 }], hand: [F, F, F] }, go: ["spell ロスト・ソウル"], b: ["/^する$|引く/"], end: (a, b) => b.h.length === 1 && b.g.length === 3, v: 1 },
  { q: 48476, t: "墓地から唱えた呪文が墓地に戻っても、置かれたことにはならない", A: { hand: ["Wave ウェイブ"], grave: [CB], mana: X(5, AG), gr: X(6, "マシンガン・トーク") }, B: { battle: ["蝕眼のV ヴェノム・ランブル"] }, go: ["sum Wave"], a: [CB, "/まとめて引く/"], a2: 0, b: ["/^する$|引く/"], end: (a, b) => b.h.length === 0 && a.h.length === 3, v: 1 },
  { q: 48124, t: "決闘者・チャージャー：BOLSHA9 も手札に入る", A: { hand: ["ボルシャック・ドラゴン／決闘者・チャージャー"], deck: ["BOLSHA9-銅鑼-5", F, DR, F] }, go: ["spell ボルシャック"], end: (a) => a.h.length === 2, v: 1 },
  { q: 47929, t: "大邪眼：指定した呪文は捨てられない", A: { battle: [EV], hand: [BS, BS], shield: 5 }, go: [(x) => x.A.S().change("点検", (s) => { for (let i = 0; i < 3; i++) { const id = s.z.shield[0]; x.A.S().place ? x.A.S().place(s, id, "grave") : 0; } }), "end"], end: () => true, v: 1 },
  { q: 49657, t: "ネクサス：同じツインパクト2枚は、違う名前として見てよい", A: { hand: ["ボルメテウス・ホワイト・ドラゴン・ネクサス"], deck: ["切札竜 ボルメテウス・リバース・ドラゴン", "CRYMAX ジャオウガ", "南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー", "南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー", F] }, B: { battle: [J] }, go: ["put ネクサス"], a: ["CRYMAX"], end: (a) => has(a.b, "CRYMAX"), v: 1 },
  { q: 49656, t: "ネクサス：実行せず、1枚を手札に戻せる", A: { hand: ["ボルメテウス・ホワイト・ドラゴン・ネクサス"], deck: [J, AG, BR, DR, F] }, go: ["put ネクサス"], a: ["no", J], end: (a) => a.h.includes(J), v: 1 },
];
