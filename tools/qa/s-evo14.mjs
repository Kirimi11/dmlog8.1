// 合体・裏返し／進化 14組目（読んで確かめていた物から、動かせる物）。12-26、枝 claude/qa-fuse-evo
import { F, has, no, X, YES, idOf, eq, lk, linked, fxp, hyput, flip, hz, canAtk, PM } from "./h-fuse.mjs";
const J = "解体人形ジェニー", BS = "ボルシャック・ドラゴン", AG = "アクア・ガード", LF = "フェアリー・ライフ", DH = "デーモン・ハンド", RAKU = "龍脈術 落城の計", DD = "天災 デドダム", OF = "一音の妖精";
const next = (k) => ["wait 2", (x) => x[k].S().nextTurn(), "wait 2"], myTurn = ["end", ...next("B"), "b:end", "wait 3"];
const und = (P, n) => { const i = idOf(P, n), s = P.st(); return i == null ? [] : (s.cards[i].under || []).map((u) => s.cards[u].n); };
const pwOf = (x, k, n) => { const o = x[k === "A" ? "B" : "A"].S().oppSnap.battle.find((b) => b && b.n && b.n.includes(n)); return o && o.p; };
const HOG = "サイバー・G・ホーガン", AST = "アストラル・ハート", ORO = "トワイライトMk.2 Type オロチ", ALF = "王導聖霊 アルファディオス", MIMI = "黄昏ミミ＆トワイライトMk.3 -挑戦のヒロイン-", MKS = "マクスハト", AMI = "魔誕亡者ボーン・アミーゴ", LUC = "魔誕導師ブラックルシファー", KIR = "神歌の悪夢 ナイトメア・キリコ", COM = "DARK MATERIAL COMPLEX", AEM = "ア：エヌ：マクア", SUZ = "卍 デ・スザーク 卍", AK = "アルカディアス・モモキング", RX = "王来英雄 モモキングRX", GRG = "堕魔 グリギャン", GRL = "堕魔 グリール", MEL = "凶鬼卍号 メラヴォルガル";
const L = (a, re) => a.L.filter((l) => re.test(l)).length;
const KAI = "神ナル機カイ「亜堕無」", SDN = "紫電の炎霊", JB = "ジェニーの黒像", TEI = "「正義星帝」", ACP = "アカシック・パラレル", ZAD = "龍風混成 ザーディクリカ", MRO = "極限邪神M・ロマノフ", CRO = "邪神C・ロマノフ", MDK = "マッド・デーモン閣下／デーモン・ハンド", BUS = "轟く覚醒 レッドゾーン・バスター", USM = "ウシミツ童子 ＜マルバス.鬼＞", SEN = "センメツ邪鬼 ＜ソルフェニ.鬼＞", FUT = "ギガントウサギロボ・フューチャーX";
const aura = (x, a, c) => { const P = x.A; const i = idOf(P, a), j = idOf(P, c); P.S().change("点検：オーラ", (s) => { s.cards[i] = { ...s.cards[i], aura: j }; }); };
const tapd = (P, n) => { const i = idOf(P, n); return i != null && !!P.st().cards[i].tap; };
const TEN = "テラ・スザーク ＜ナーガ.Star＞", MU = "無龍", DRA = "超神星アポロヌス・ドラゲリオン", BUR = "超天星バルガライゾウ", POP = "神滅翔天ポッポ・ジュヴィラ", TOK = "とこしえの超人", GRI = "堕魔 グリギャン", MYO = "魅力医 ミョウオウ", GAL = "ガル・ラガンザーク", DMA = "死神術士デスマーチ", ZATO = "Dの隠家 ザトー・オブ・ウラギリガクレ";
const vsT = (P) => P.S().vsTurn, ups = (P, z) => P.st().z[z].filter((i) => P.st().cards[i].up === true).length;
const WN = "卍 新世壊 卍", URA = "大魔王 ウラギリダムス", BDG = "ボルシャック・ドギラゴン", KRE = "堕呪 エアヴォ", UKI = "堕呪 ウキドゥ", WOZ = "サイバー・K・ウォズレック／ウォズレックの審問", ADA = "蒼世神 ADAM", EVE = "創聖神 EVE";
const top1 = (to) => (x) => x.fx(x.B, [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, either: true, to, bottom: false, f: {}, cond: "カード" }]);
const tuckU = (P, h, n) => P.S().change("点検：下に置く", (s) => { const i = s.z.grave.find((y) => s.cards[y].n === n); s.z.grave = s.z.grave.filter((y) => y !== i); const b = idOf(P, h); s.cards[b] = { ...s.cards[b], under: [...(s.cards[b].under || []), i] }; });
const VAL = "機真装甲ヴァルドリル", D55 = "不死 デッド55", NYU = "エンペラー・ニュロン", CAS = "ダイヤモンド・カスケード", DRI = "ドリドリ・コドリアン";
const dk = (x, k) => x[k].st().z.deck.map((i) => x[k].st().cards[i].n);
const BAJ = "超竜バジュラ", ALI = "アクア・ソルジャー", CPA = "クリスタル・パラディン", HOL = "母なる星域";
const MRR = "邪眼左神M・ロマノフ", RRR = "邪眼破壊神R・R・R", MRO2 = "極限邪神M・ロマノフ", CRO2 = "邪神C・ロマノフ", MAD = "マッド・デーモン閣下／デーモン・ハンド", RANDO = "夢の轟速 ザ・ランド";
const cardOf = (P, n, z = "battle") => P.st().cards[idOf(P, n, z)];
const dn = (P, n) => P.S().change("点検：下のカードを裏向きに", (s) => { const b = idOf(P, n); (s.cards[b].under || []).forEach((u) => (s.cards[u] = { ...s.cards[u], up: false })); });
const ENZ = "卍∞ ジ・エンデザーク ∞卍", GEN = "∞龍 ゲンムエンペラー", ABA = "The ジョギラゴン・アバレガン", GIR = "燃える侵略 レッドギラゴン", CX = "天啓 CX-20";
const auB = (a, c, k = "A") => (x) => { const P = x[k]; const i = idOf(P, a), j = idOf(P, c); P.S().change("点検：オーラ", (s) => { s.cards[i] = { ...s.cards[i], aura: j }; }); };
const crB = (a, c, k = "A") => (x) => { const P = x[k]; const i = idOf(P, a), j = idOf(P, c); P.S().change("点検：装備", (s) => { s.cards[i] = { ...s.cards[i], cross: j }; }); };
const last = (x, k = "A") => dk(x, k).at(-1), cnt = (l, n) => l.filter((y) => y.includes(n)).length, lose = (x, k = "A") => !!x[k].st().lose;
const allTap = (P) => P.st().z.mana.every((i) => P.st().cards[i].tap);
const HV = "ヘビー級ヘビー", MIR = "ミラクル・ミラダンテ", ONS = "激沸騰！オンセン・ガロウズ", FXD = (P, from, to, names, x) => x.fx(P, names.map((n) => ({ k: "pick", from, n: 1, upTo: false, may: false, to, f: {}, cond: n })));
const putU = (P, h, n) => P.S().change("点検：タップ", (s) => { const b = idOf(P, h); s.cards[b] = { ...s.cards[b], tap: true }; });
const GIL = "卍 ギ・ルーギリン 卍", KAG = "堕呪 カージグリ", RAV = "翔天幻獣レイヴン", ANA = "アクア・アナライザー";
const canA = (P, n) => { const i = idOf(P, n); return i != null && !!P.S().canAttack(i); };
const tapN = (P) => P.st().z.mana.filter((i) => P.st().cards[i].tap).length;
const HE = "極限龍神ヘヴィ", ME2 = "極限龍神メタル", ZR = "滅亡の起源 零無", TS = "甲殻 TS-10", TSN = 3, MUR = "神帝ムーラ", MNI = "神帝マニ", VIS = "神帝ヴィシュ", LUCK = "機術士ディール／「本日のラッキーナンバー！」", GEN2 = "∞龍 ゲンムエンペラー";
const NEB = ["手札の儀", "墓地の儀", "復活の儀", "破壊の儀"];
export default [
  { q: 41636, t: "リンクしたヘヴィ・メタルがタップしていれば、2体とも先に攻撃しなければならない", A: { battle: [BS, "凶戦士ブレイズ・クロー"] }, B: { battle: [HE, ME2] }, go: [(x) => (lk(x, "B", HE, ME2), putU(x.B, HE), putU(x.B, ME2)), "wait 2", "atk ブレイズ", "wait 2"], end: (a, b, x) => b.s.length === 5 && has(a.g, "ブレイズ"), v: 1 },
  { q: 40945, t: "新世界秩序：付けたオーラが能力を得ても、付けているGRクリーチャーはスピードアタッカーにならない", A: { hand: ["新世界秩序"], mana: ["新世界王の創造", "新世界王の破壊"], grave: [ENZ], gr: [TS, TS] }, go: ["spell 新世界秩序"], a: [ENZ, "/GR召喚して付ける/"], end: (a, b, x) => has(a.b, TS) && !canAtk(x.A, TS), v: 1 },
  { q: 40916, t: "ルナ・デイブレイクΣ：零無と零龍星雲で、カードタイプは2つ", opt: PM, A: { battle: [ZR, ...NEB], hand: ["ルナ・デイブレイクΣ"], mana: Array(6).fill(AG) }, go: ["use ルナ・デイブレイク"], end: (a, b, x) => has(a.b, "ルナ・デイブレイク") && tapN(x.A) === 4, v: 1 },
  { q: 40033, t: "超英雄タイム：リンクしたゴッドの1枚（コスト3）を選べる", A: { hand: ["ボルシャック・スーパーヒーロー／超英雄タイム"] }, B: { battle: [MUR, MNI] }, go: [(x) => lk(x, "B", MUR, MNI), "spell ボルシャック・スーパー"], a: ["ムーラ"], end: (a, b) => has(b.g, "ムーラ") && has(b.b, "マニ"), v: 1 },
  { q: 39631, t: "ラッキーナンバーで出せなかったGR召喚は、バレット・ザ・シルバーの数に入らない", A: { hand: ["“魔神轟怒”万軍投"], gr: [TS, TS, TS] }, B: { hand: [LUCK, "バレット・ザ・シルバー"] }, go: ["b:spell 機術士", "wait 2", "spell “魔神轟怒”", "wait 2", "end", "wait 4"], b: ["数:" + TSN], end: (a, b) => !has(a.b, TS) && !has(b.b, "バレット"), v: 1 },
  { q: 38619, t: "次元隠しの術：普通のクリーチャーも超次元ゾーンに置かれる", A: { hand: ["怒流牙忍法 次元隠しの術"] }, B: { battle: [BS] }, go: ["spell 怒流牙忍法"], a: ["相:ボルシャック"], end: (a, b, x) => !has(b.b, BS) && !has(b.g, BS) && x.B.st().z.hyper.some((i) => x.B.st().cards[i].n === BS), v: 1 },
  { q: 33072, t: "“極限駆雷”ブランド：2回GR召喚したら、次の火のカードは2少なくなる", opt: PM, A: { battle: ["“極限駆雷”ブランド"], hand: ["“魔神轟怒”万軍投", BS], gr: [TS, TS, TS], mana: Array(11).fill(BS) }, go: ["spell “魔神轟怒”", "wait 2", "use ボルシャック"], end: (a, b, x) => has(a.b, BS) && tapN(x.A) === 9, v: 1 },
  { q: 37199, t: "剣聖ジゲンで裏返したサイキックは召喚酔いする", A: { battle: ["覚星龍界 剣聖ジゲン", "時空の霊魔シュヴァル"] }, go: [(x) => x.A.S().change("点検：このターンに出た", (s) => { const i = idOf(x.A, "シュヴァル"); s.cards[i] = { ...s.cards[i], bt: s.turn }; }), "atk 剣聖ジゲン", "wait 2"], a: ["シュヴァル"], end: (a, b, x) => has(a.b, "シューヴェルト") && !canAtk(x.A, "シューヴェルト"), v: 1 },
  { q: 36340, t: "スーパー・チェイン・スラッシュ：リンクしたムーラを選ぶと、単体のムーラも破壊", A: { hand: ["スーパー・チェイン・スラッシュ"] }, B: { battle: [MUR, MUR, VIS] }, go: [(x) => { const P = x.B, i = P.st().z.battle.filter((y) => P.st().cards[y].n === MUR)[1], j = idOf(P, VIS); P.S().change("点検：リンク", (s) => { s.links = [...(s.links || []), [i, j]]; }); }, "spell スーパー・チェイン"], a: ["相:ムーラ"], b: ["ムーラ"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 34923, t: "相手の呪文でシューヴェルトが離れたら、シールドはブレイクしない", A: { battle: ["霊魔の覚醒者シューヴェルト"] }, B: { hand: [DH] }, go: ["b:spell デーモン"], b: ["相:シューヴェルト"], end: (a, b) => b.s.length === 5 && !has(a.b, "シューヴェルト"), v: 1 },
  { q: 41075, t: "シンカライズ：SMAPONの心絵から、光のクリーチャーから進化するミラクル・ミラダンテへ進化できる", A: { battle: ["SMAPONの心絵"], hand: [MIR], mana: Array(7).fill("予言者クルト") }, go: ["use ミラクル・ミラダンテ"], a: ["進:SMAPON"], end: (a, b, x) => und(x.A, MIR).includes("SMAPONの心絵"), v: 1 },
  { q: 32397, t: "ミクセルを待っている間に相手がドゥポイズとデ・スザークを破壊したら、墓地に置かれたまま", A: { battle: ["奇石 ミクセル／ジャミング・チャフ"] }, B: { battle: [F], hand: ["堕魔 ドゥポイズ"] }, go: ["end", ...next("B"), "b:put 堕魔 ドゥポイズ", "wait 3"], b: ["ドゥポイズ+予言者クルト"], a: ["ミクセル"], end: (a, b) => has(b.g, "ドゥポイズ") && has(b.g, F), v: 1 },
  { q: 36351, t: "サイキック・スーパー・クリーチャーの上に進化したら、下はばらばらのセル3枚", A: { battle: ["ガイアール・カイザー", "ブーストグレンオー", "ドラゴニック・ピッピー"], hand: ["ゴウ・ブレイクドラゴン"] }, go: [...myTurn, "wait 2", "put ゴウ・ブレイク"], a: [YES, "進:オウドラゴン"], end: (a, b, x) => (und(x.A, "ゴウ・ブレイク").length === 3), v: 1 },
];
