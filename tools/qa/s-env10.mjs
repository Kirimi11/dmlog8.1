// 環境デッキのカード：選び方
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const EMO = "神聖龍 エモーショナル・ハードコア", STE = "天革の騎令嬢 ミラクルステラ", MU = "切札電融 モモムゲン", POP = "ポッピ・冠・ラッキー", KY = "ちょっと☆きゃわ☆じょらごん", JAV = "邪幽 ジャヴェール／「ヤベーのを見たいか？」", ZUZ = "「無月」の頂 ＄スザーク＄", W = "闘門の精霊ウェルキウス";
const YES = "/^(する|出す|唱える|はい|召喚する|召喚|引く)$/";
export default [
  { q: 49854, t: "熊田すず：手札がなくても、その回数は使ったことになる", A: { hand: ["熊田すず＜わらわは天才！＞", "蒼神龍トライクラブ・トライショット"] }, B: { battle: [F], hand: [] }, go: ["put 熊田", "put トライクラブ"], a: ["=" + F], end: (a, b) => b.h.length === 1 },
  { q: 49544, t: "先にいたエモーショナルがモモムゲンを無視する", A: { hand: [MU, EMO] }, B: {}, go: ["put エモーショナル", "put モモムゲン"], a: ["エモーショナル", "モモムゲン"], end: (a, b, x) => { const i = x.find(x.A, "モモムゲン", ["battle"]); return !!x.A.S().sIg(x.A.st().cards[i]); } },
  { q: 49400, t: "モウジャキンガ：選ばれたシールドを、ポッピのエスケープで手札に加えられる", A: { hand: ["勝敵逆夢王 モウジャキンガ"] }, B: { battle: [POP], hand: [F] }, go: ["put モウジャキンガ"], b: ["いっしょに墓地"], end: (a, b) => has(b.b, POP) && b.s.length === 4 && b.h.length === 1 },
  { q: 49038, t: "カワイさ：下にカードがあるじょらごんだけ選べる", A: { hand: ["デーモン・ハンド"] }, B: { battle: [{ n: KY, under: [F] }, "キャンベロ ＜レッゾ.Star＞"] }, go: ["spell デーモン"], a: ["キャンベロ"], end: (a, b) => has(b.b, "キャンベロ") },
  { q: 48744, t: "ジャヴェール2体：アビスが離れたら2枚捨てさせる", A: { battle: [JAV, JAV, "ティンパニ＝シンバリー"], hand: [] }, B: { hand: 3 }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, to: "grave", f: {}, cond: "" }])], a: ["ティンパニ"], end: (a, b) => b.h.length === 1 },
  { q: 47920, t: "ゴルファウンデーション：ジャスミンでマナがたまる前に宣言する", A: { hand: [F, F, F, "ジャスミンの地版", "創世竜 ゴルファウンデーション"], mana: 0 }, go: ["put 予言者", "put 予言者", "put 予言者", (x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, to: "battle", f: { type: "タマシード" }, cond: "タマシード" }])], a: [F, F, F, "ジャスミン", "ジャスミン", "=" + YES, "=/重ねずに出す/"], end: (a) => has(a.b, "ゴルファウンデーション") },
  { q: 46962, t: "ステラの名前を選んでも、もう誘発した能力は使える", A: { hand: [EMO], mana: X(6, EMO) }, B: { battle: [STE] }, go: ["use エモーショナル"], a: ["ミラクルステラ"], b: ["=" + YES], end: (a, b) => b.h.length === 1 },
  { q: 45910, t: "ジャオウガ：選ばなかったシールドを、ポッピのエスケープで手札に加えられる", A: { hand: ["鬼ヶ覇覇覇 ジャオウガ"] }, B: { battle: [POP, "マジシャン・ルピア"], hand: 3, shield: 4 }, go: ["put 鬼ヶ"], b: [F, F, F, F, F, "=マジシャン", "いっしょに墓地"], end: (a, b) => b.s.length === 3 && b.h.length === 3 && has(b.b, POP) && has(b.b, "マジシャン") },
  { q: 44102, t: "名前を選ぶ時は、同期の妖精を選ばなくてよい", A: { hand: [EMO] }, B: { battle: ["同期の妖精／ド浮きの動悸", STE] }, go: ["put エモーショナル"], a: ["ミラクルステラ"], end: (a, b) => a.L.some((l) => /ミラクルステラ》を選/.test(l)) },
  { q: 44180, t: "スザークを選んだエモーショナルが破壊されたら、スザークは誘発する", A: { battle: [ZUZ] , hand: [] }, B: { hand: [EMO, F] }, go: ["b:put エモーショナル", (x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "battle", n: 1, to: "grave", f: {}, cond: "", text: "破壊" }])], b: ["スザーク"], a: ["エモーショナル", YES], end: (a, b) => a.h.length === 1 },
  { q: 38615, t: "エモーショナルが1体離れたら、その名前のクリーチャーは無視されなくなる", A: { hand: [EMO, EMO] }, B: { battle: ["ヤッタレマン", "パーリ騎士"], hand: [] }, go: ["put エモーショナル", "put エモーショナル", (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, to: "grave", f: {}, cond: "" }]), "wait 1"], a: ["ヤッタレマン", "パーリ騎士"], end: (a, b, x) => { const l = x.B.z().battle.map((i) => !!x.B.S().sIg(x.B.st().cards[i])); return l.filter(Boolean).length === 1; } },
];
