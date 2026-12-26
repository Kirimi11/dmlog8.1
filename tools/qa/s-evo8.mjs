// 進化・下のカード 8組目（日付のない古い質問2）。12-26、枝 claude/qa-fuse-evo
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
export default [
  { q: 36606, t: "フェレットくん：先に出したドリームメイトの上に、進化クリーチャーを重ねられる", A: { battle: ["星降る夜のフェレットくん"], mana: ["蛇手の親分ゴエモンキー！", "大神秘イダ"] }, go: ["b:kill フェレット"], a: ["ゴエモンキー+イダ", "ゴエモンキー"], end: (a) => a.b.length >= 1, v: 1 },
  { q: 36577, t: "偽りの名 イージス：進化クリーチャーは1体と数える（1枚引く）", A: { battle: [{ n: "侵略者 デカペンタ", under: [J] }], hand: ["偽りの名 イージス"] }, go: ["put イージス"], end: (a, b, x) => a.h.length === 1 && dk(x, "A").length === 21, v: 1 },
  { q: 36525, t: "インフェルノ・カイザー：出したクリーチャーがターンの終わりまでに離れていれば、山札の下に置かない", A: { battle: ["屍術師インフェルノ・カイザー"], grave: [J], deck: [ZAD, F, F, F, F] }, go: [fxp("deck", "mana", "ザーディクリカ"), "b:kill ジェニー", "end"], a: ["ジェニー"], end: (a) => has(a.g, J), v: 1 },
  { q: 36391, t: "湧水の光陣：先に水か自然のクリーチャーがいるかを見てから、コスト5以下かコスト3以下かが決まる", A: { battle: [AG], hand: ["湧水の光陣"], grave: ["ボルシャック・モモキング", J, BS] }, go: ["spell 湧水"], a: [J], end: (a) => a.b.length === 2, v: 1 },
  { q: 35956, t: "アトミック・ゲイナー：ふつうのクリーチャーならシールド1枚、進化クリーチャーなら重なっている枚数", A: { battle: [{ n: TEN, under: [MU, J] }], hand: ["白騎士アトミック・ゲイナー"] }, go: ["spell アトミック"], a: ["テラ"], end: (a) => a.s.length === 8, v: 1 },
  { q: 35947, t: "時空の庭園：進化クリーチャーの下には、どんなクリーチャーでも重ねられる", A: { battle: [{ n: TEN, under: [MU] }], hand: ["時空の庭園"], mana: [BS], deck: [F, F] }, go: ["spell 庭園"], a: ["ボルシャック", "テラ"], end: (a, b, x) => und(x.A, "テラ").includes(BS), v: 1 },
  { q: 35941, t: "進化クリーチャーの下にあるドリッピーの能力は働かない", A: { battle: [{ n: "侵略者 デカペンタ", under: ["惑星の勇者ドリッピー"] }] }, go: ["b:kill デカペンタ"], end: (a) => a.g.length === 3 || a.g.length === 2, v: 1 },
  { q: 35938, t: "ドリッピー：進化クリーチャーの下のカードが墓地に置かれた時も働く", A: { battle: ["惑星の勇者ドリッピー", { n: DRA, under: X(3, BS) }], deck: [J, F, F, F] }, B: { battle: ["青銅の鎧"] }, go: ["atk ドラゲリオン"], a: [BS, "コストが4なら"], end: (a, b) => a.g.length >= 1 && b.g.length === 1, v: 1 },
  { q: 35924, t: "超竜G・紫電・ドラゴン：攻撃中にアンタップしても攻撃は続き、残っていればもう1回攻撃できる", A: { battle: [{ n: "超竜G・紫電・ドラゴン", under: ["ボルバルザーク・紫電・ドラゴン", J, F] }] }, go: ["atk G・紫電"], a: ["ボルバルザーク+ジェニー+クルト", "no"], end: (a, b, x) => b.s.length < 5 && canAtk(x.A, "G・紫電"), v: 1 },
  { q: 35919, t: "火ノ鳥カゲキリ：攻撃中にアンタップしても攻撃は続く", A: { battle: [{ n: "火ノ鳥カゲキリ", under: ["惑星の勇者ドリッピー"] }] }, go: ["atk カゲキリ"], a: ["ドリッピー"], end: (a, b, x) => b.s.length === 4 && canAtk(x.A, "カゲキリ"), v: 1 },
  { q: 35917, t: "マッハ・ルピア：上だけが離れて残ったアーマード・ドラゴンは「出した」ではないので手札に戻らない", A: { battle: ["マッハ・ルピア", { n: "ボルシャック・モモキング", under: [BS] }] }, go: [top1("hand"), "end"], b: ["相:モモキング"], end: (a) => has(a.b, BS), v: 1 },
  { q: 35908, t: "クリスタル・ファランクス：自分のクリーチャーを攻撃された時は、メテオバーンは使えない", A: { battle: [{ n: "超電星クリスタル・ファランクス", under: [AG, AG], tap: true }] }, B: { battle: [URA] }, go: ["end", ...next("B"), "b:atk ウラギリダムス > ファランクス"], a: [AG], end: (a) => no(a.b, "ファランクス"), v: 1 },
  { q: 35902, t: "EVE：リンクしている時も、離れるかわりにメテオバーンでとどまれる（リンクしたまま）", A: { battle: [{ n: ADA, under: [F] }, { n: EVE, under: [F] }] }, go: [(x) => lk(x, "A", "ADAM", "EVE"), "b:kill EVE"], a: ["/メテオバーン|とどま|かわり|EVE/", F], end: (a, b, x) => a.b.length === 2 && linked(x.A, "ADAM") && a.g.length === 1, v: 1 },
  { q: 35899, t: "母なる星域：進化元になるマナ進化のカードがマナにある間に枚数を数える", A: { battle: [F], hand: [HOL], mana: [CAS, "青銅の鎧", F, F] }, go: ["spell 星域"], a: [F, "カスケード", "青銅"], end: (a, b, x) => und(x.A, "カスケード")[0] === "青銅の鎧", v: 1 },
  { q: 35898, t: "母なる星域：進化元のない進化クリーチャーは、マナゾーンにとどまる", A: { battle: [F], hand: [HOL], mana: [BAJ, J, J, J, J, J, J] }, go: ["spell 星域"], a: [F, "バジュラ"], end: (a) => has(a.m, "バジュラ") && a.b.length === 0, v: 1 },
  { q: 35890, t: "カイザーウイング：めくれたデッキ進化のファイアー・バードは、その下のクリーチャーの上に出る", A: { battle: ["カイザーウイング・ドラゴン"], deck: ["火之鳥ペリュトン", J, F, F, F] }, go: ["atk カイザーウイング"], a: [YES, "ペリュトン"], end: (a, b, x) => und(x.A, "ペリュトン")[0] === J, v: 1 },
  { q: 35889, t: "カイザーウイング：進化元のない進化クリーチャーのファイアー・バードは、山札の上にとどまる", A: { battle: ["カイザーウイング・ドラゴン"], deck: ["火ノ鳥カゲキリ", J, F, F, F] }, go: ["atk カイザーウイング"], a: [YES, "カゲキリ"], end: (a, b, x) => no(a.b, "カゲキリ") && dk(x, "A").includes("火ノ鳥カゲキリ"), v: 1 },
  { q: 35811, t: "レジェンダリー・デスペラード：破壊される時、上だけ墓地へ、進化元は手札へ（進化元の能力は働かない）", A: { battle: [{ n: "レジェンダリー・デスペラード", under: [ALI] }] }, go: ["b:kill デスペラード"], end: (a) => a.g.filter((n) => n.includes("デスペラード")).length === 1 && has(a.h, ALI), v: 1 },
  { q: 35799, t: "光器クシナダ：選ばれないのはバトルゾーンの進化クリーチャーだけ", A: { battle: ["光器クシナダ", { n: "侵略者 デカペンタ", under: [J] }] }, go: ["b:kill デカペンタ"], b: ["クシナダ"], end: (a) => has(a.b, "デカペンタ"), v: 1 },
  { q: 35139, t: "超竜バジュラは、ドラゴン・ゾンビの上にも進化できる", A: { battle: ["黒神龍ギランド"], hand: [BAJ] }, go: ["put バジュラ"], a: ["ギランド"], end: (a, b, x) => und(x.A, "バジュラ").length === 1, v: 1 },
  { q: 35138, t: "カチュア2体で出したゲキとメツは、リンクしても両方ともターンの終わりに破壊される", A: { battle: ["幻想妖精カチュア", "幻想妖精カチュア"], deck: ["竜極神ゲキ", "竜極神メツ", F, F, F, F] }, go: ["end"], end: (a) => a.b.length === 2, v: 1 },
  { q: 35107, t: "タップしているクリーチャーの上に出した進化クリーチャーは、タップしている", A: { battle: [{ n: MU, tap: true }], hand: [TEN] }, go: ["put テラ"], a: ["無龍"], end: (a, b, x) => tapd(x.A, "テラ"), v: 1 },
  { q: 35106, t: "大自然の意志：進化クリーチャーだけがマナへ行き、残ったクリーチャーは召喚酔いせず、向きもそのまま", A: { battle: [{ n: "侵略者 デカペンタ", under: [J], tap: true }] }, B: { hand: ["大自然の意志"] }, go: ["b:spell 大自然の意志"], b: ["デカペンタ"], end: (a, b, x) => has(a.m, "デカペンタ") && has(a.b, J) && tapd(x.A, J), v: 1 },
  { q: 35092, t: "ゼータ・トゥレイト：下にある進化元のサバイバーは数えない", A: { battle: ["シータ・トゥレイト"], hand: ["ゼータ・トゥレイト"] }, go: ["put ゼータ"], a: ["シータ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 35084, t: "ル・ギラ・レシール：アンタップしているクリーチャーから進化しても、タップして出る", A: { battle: [MU], hand: [TEN] }, B: { battle: ["銀界の守護者ル・ギラ・レシール"] }, go: ["put テラ"], a: ["無龍"], end: (a, b, x) => tapd(x.A, "テラ"), v: 1 },
  { q: 35050, t: "屑男：進化クリーチャーが墓地に置かれても、引くのは1枚", A: { battle: ["屑男", { n: "侵略者 デカペンタ", under: [J] }] }, go: ["b:kill デカペンタ"], a: [YES, YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 35029, t: "シェル・ポーチ：進化クリーチャーの上だけが墓地へ行き、残ったクリーチャーの能力が戻る", A: { hand: ["シェル・ポーチ"] }, B: { battle: [{ n: "侵略者 デカペンタ", under: [J] }] }, go: ["put シェル"], a: ["シェル", "デカペンタ"], end: (a, b) => has(b.g, "デカペンタ") && has(b.b, J), v: 1 },
  { q: 35025, t: "ジャックバイパー：バトルで負けた進化クリーチャーは、下のカードも手札に戻る", A: { battle: ["絶望の魔黒ジャックバイパー", { n: "侵略者 デカペンタ", under: [J] }] }, go: ["b:kill デカペンタ"], a: ["デカペンタ+ジェニー"], end: (a) => a.h.length === 2, v: 1 },
  { q: 35019, t: "クリスタル・パラディンが破壊されても、下のアクア・ソルジャーの能力は働かない", A: { battle: [{ n: CPA, under: [ALI] }] }, go: ["b:kill パラディン"], end: (a) => has(a.g, ALI) && has(a.g, CPA), v: 1 },
  { q: 35012, t: "ヴァルバロス：下にあるヒューマノイドは数えない", A: { battle: [{ n: "機神装甲ヴァルバロス", under: ["凶戦士ブレイズ・クロー"] }] }, end: (a, b, x) => { x.p = pwOf(x, "A", "ヴァルバロス"); return x.p != null; }, v: 1 },
  { q: 35836, t: "ファイアスモーク・ドレイク：進化クリーチャーがいれば、パワー3000以下のこのクリーチャーも攻撃されない", A: { battle: [{ n: TEN, under: [MU] }, { n: "ファイアスモーク・ドレイク", tap: true }] }, B: { battle: [BS] }, go: ["end", ...next("B"), "b:atk ボルシャック > ファイアスモーク"], end: (a) => has(a.b, "ファイアスモーク"), v: 1 },
  { q: 34936, t: "進化クリーチャーが破壊された時、下にあった「進化クリーチャーの下から墓地に置かれた時」の能力が働く", A: { battle: [{ n: "侵略者 デカペンタ", under: ["翔天幻獣レイヴン"] }] }, go: ["b:kill デカペンタ"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
];
