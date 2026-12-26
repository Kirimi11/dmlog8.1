// 残り：その他（1）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const GE = "∞龍 ゲンムエンペラー", LF = "フェアリー・ライフ", FR = "鬼星の絆 フウジン天＆ライジン天", XE = "死神覇王 ブラックXENARCH", DD = "ボルシャック・ドリーム・ドラゴン", OG = "魔誕の斬将オルゲイト", MI = "仙界の麒麟児 ミロク", AP = "若き大長老 アプル", HC = "環嵐！ホールインワン・ヘラクレス";
export default [
  { q: 49865, t: "フウジン天：相手のターンにホワイト・スワンを出しても、出した側はシールド化できない", A: { hand: ["ホワイト・スワン"] }, B: { battle: [FR] }, go: ["put ホワイト"], end: (a, b) => a.s.length === 5 && b.s.length === 7, v: 1 },
  { q: 49539, t: "零災：3回のうち、1回ずつ解決する", A: { hand: ["切札縫合 零災"], deck: [F, J, CB, F, J, CB, F, J, CB, F, F] }, go: ["put 切札縫合"], a: Array.from({ length: 12 }, (_, i) => ["山札の上から3枚", F, J][i % 3]), end: (a) => a.h.length === 3 && a.m.length === 3 && a.g.length === 3, v: 1 },
  { q: 49419, t: "アシュノムカメイ：出す前に破壊されていたエレメントも出せる", A: { battle: ["魔具 ヴァイポイズ-4"], hand: ["羅明逆夢 アシュノムカメイ", DH] }, B: { battle: [J] }, go: ["b:kill 魔具", "put 羅明逆夢", "end"], a: ["no", YES, "魔具"], end: (a) => has(a.b, "魔具"), v: 1 },
  { q: 49017, t: "Disメイデン：自分がマナに置かれた時は、アンタップしない", A: { battle: ["Disメイデン"] }, go: ["b:tomana Dis"], end: (a) => has(a.m, "↷Dis"), v: 1 },
  { q: 48944, t: "ミケランジェロ：表向きのカードを含むシールドの数（3）だけ引く", A: { hand: ["熱血美刃 ミケランジェロ"], shield: [{ n: F, up: 1 }, { n: J, up: 1 }] }, go: ["put 熱血美刃"], a: [YES, YES, YES, YES], end: (a) => a.h.length === 3 && a.s.length === 3, v: 1 },
  { q: 48475, t: "ヴェノム・ランブル（ハイパーモード）：タマシードもタップして出る", A: { battle: [{ n: "蝕眼のV ヴェノム・ランブル", hy: 1 }], mana: 2 }, B: { hand: ["アストラルの海幻"] }, go: ["end", "b:put アストラル"], end: (a, b) => has(b.b, "↷アストラル"), v: 1 },
  { q: 48142, t: "シュタイン：7r0yで手札に戻せる", A: { battle: ["沈黙の守護者、シュタイン"], hand: ["聖沌忍法 7r0y"] }, go: ["spell 聖沌忍法 7r0y"], a: ["シュタイン"], end: (a) => has(a.h, "シュタイン"), v: 1 },
  { q: 48142.1, t: "シュタイン：b4ckd00rではタップできない", A: { battle: ["沈黙の守護者、シュタイン"], hand: ["聖沌忍法 b4ckd00r"], deck: X(5, "聖沌忍法 7r0y") }, go: ["spell 聖沌忍法 b4ck"], a: ["シュタイン"], end: (a) => no(a.b, "↷") && a.d.length === 5, v: 1 },
  { q: 47677, t: "グレンアイラ：グレンリベット（クリーチャー側だけドラグナー）なら、もう1枚マナへ", A: { hand: ["伝説龍覇 グレンアイラ"], deck: ["爆龍覇 グレンリベット／「爆流秘術、暴龍の大地！」", F, F, F] }, go: ["put 伝説龍覇"], end: (a) => a.m.length === 2 && a.h.length === 0, v: 1 },
  { q: 47482, t: "ミロク：ウォズレック2枚を、クリーチャーと呪文として加える", A: { hand: [MI], deck: ["サイバー・K・ウォズレック／ウォズレックの審問", "サイバー・K・ウォズレック／ウォズレックの審問", F, F, F, F, F, F] }, go: ["put 仙界"], a: ["ウォズレック+ウォズレック"], end: (a) => a.h.length === 2, v: 1 },
  { q: 47481, t: "ミロク：ヘラクレス2枚を、タマシードとクリーチャーとして加える", A: { hand: [MI], deck: [HC, HC, CB, CB, CB, CB, CB, CB] }, go: ["put 仙界"], a: [HC + "+" + HC], end: (a) => a.h.length === 2, v: 1 },
  { q: 47064, t: "トワイライトΣ：タマシードを戻しても、クリーチャーは出せない", A: { battle: ["アストラルの海幻", "マリン・フラワー"], hand: ["超電磁トワイライトΣ", "マリン・フラワー"] }, go: ["put 超電磁"], a: ["マリン", "アストラル"], end: (a) => has(a.h, "アストラル") && a.b.length === 1, v: 1 },
  { q: 47059, t: "カイザルルール：Q.Q.G.QX.がいて山札を見られないなら、シールド化もできない", A: { battle: ["連戦の精霊龍 カイザルルール"] }, B: { battle: ["Q.Q.G.QX.／「この子はさわらせないわ！」"] }, go: ["end", "b:end"], a: [YES], end: (a) => a.s.length === 5, v: 1 },
  { q: 46589, t: "範丸の超人：3体いても、2回だけバトルできる", A: { battle: [F, J], hand: ["範丸の超人"] }, B: { battle: [F, F, F] }, go: ["put 範丸"], a: [YES, F, YES, F, "no"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 46532, t: "ヘブンズ・ゲート：ガヤルドスカイ-A3を出せる", A: { hand: ["ヘブンズ・ゲート", "ガヤルドスカイ-A3"] }, go: ["spell ヘブンズ"], a: ["ガヤルド"], end: (a) => has(a.b, "ガヤルド"), v: 1 },
  { q: 46527, t: "フレアスポーン：∞を捨てても、∞＋ほかは出せず手札へ", A: { hand: ["悪魔神フレアスポーン", GE], deck: [GE, J, F] }, go: ["put 悪魔神フレア"], a: [GE], end: (a) => a.h.length === 2 && a.b.length === 1, v: 1 },
  { q: 46513, t: "～邪眼帝～：グレンモルトを戻しても、最終龍覇 グレンモルトは出せない", A: { battle: ["～邪眼帝～", "龍覇 グレンモルト"], hand: ["最終龍覇 グレンモルト"] }, go: ["atk ～邪眼帝～", "end"], a: ["龍覇 グレンモルト", "最終龍覇"], end: (a) => no(a.b, "最終龍覇"), v: 1 },
  { q: 46395, t: "フォーク＝フォック：山札を置かないなら、墓地から戻せない", A: { hand: ["フォーク＝フォック"], grave: ["フォーク＝フォック"] }, go: ["put フォーク"], a: ["no"], end: (a) => a.h.length === 0 && a.g.length === 1, v: 1 },
  { q: 45902, t: "キール・ロワイヤル：シールドがないなら引けない", A: { hand: ["キール・ロワイヤル"], shield: 0 }, go: ["put キール"], end: (a) => a.h.length === 0 && a.s.length === 0, v: 1 },
  { q: 45795, t: "バーロウの効果で墓地に置いたシンベロスは、バーロウが出た時では戻せない", A: { hand: ["死神信徒バーロウ・ビリーバー"], deck: ["従獄の死神シンベロス／「地獄まで我に従え」", CB, LF, F] }, go: ["put 死神信徒"], a: [CB, "シンベロス", LF, YES], end: (a) => has(a.g, "シンベロス"), v: 1 },
  { q: 45794, t: "アゲゾール：破壊しなければ、相手は手札を捨てない", A: { hand: ["戦慄の死神アゲゾール／「我が一撃に戦慄せよ」"], battle: [F] }, B: { hand: [F], battle: [J] }, go: ["put 戦慄"], a: ["no"], end: (a, b) => b.h.length === 1 && b.b.length === 1, v: 1 },
  { q: 45222, t: "エリカッチュX：アプルでマナから動かなくても、メクレイドできる", A: { battle: ["龍后妖精エリカッチュX"], mana: [F], deck: ["桜風妖精ステップル", F, F, F] }, B: { battle: [AP] }, go: ["end"], a: [F, "ステップル"], end: (a) => has(a.b, "ステップル") && a.m.length >= 1, v: 1 },
  { q: 45143, t: "ブラックXENARCH：ターンの終わりの途中で墓地に置かれたら、使えない", A: { battle: ["霊淵 アガルーム＝プルーフ", { n: F, tap: 1 }, { n: J, tap: 1 }, { n: J, tap: 1 }], hand: [XE], mana: [DH] }, go: [(x) => 0, "end"], end: (a) => no(a.b, XE), v: 1 },
  { q: 45119, t: "バセヌテレジ：捨てた枚数と同じだけ引く（2枚だけは引けない）", A: { battle: ["芸魔桂馬 バセヌテレジ"], hand: [F, F, F, "MEGATOON・ドッカンデイヤー"] }, go: ["put MEGATOON", "end"], a: [YES], end: (a) => a.h.length === 3, v: 1 },
  { q: 45083, t: "オリーブオイル：5枚引いても、捨てるのは1枚", A: { hand: ["埋没のシダン オリーブオイル／記憶喪失魔法 アブラカタブーラ"], mana: X(5, "ジョット・ガン・ジョラゴン") }, go: ["put 埋没"], a: [YES, YES, YES, YES, YES], end: (a) => a.h.length === 4 && a.g.length === 1, v: 1 },
  { q: 44618, t: "ピクシー・ライフ：裏向きのマナを、手札に戻せる", A: { hand: ["シャングリラ・クリスタル", "ピクシー・ライフ"] }, go: ["spell シャングリラ", "spell ピクシー"], a: [F], end: (a) => a.h.length === 1 && a.m.length === 1, v: 1 },
  { q: 45120, t: "Eine k'Reine：出たターンは、ハイパー化を使えない", A: { hand: ["文藍月 Eine k'Reine"], battle: [F] }, go: ["put 文藍月"], end: (a, b, x) => !/ハイパー化/.test(x.A.bs()), v: 1 },
];
