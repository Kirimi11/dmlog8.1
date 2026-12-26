// 進化・下のカード 7組目（日付のない古い質問1）。12-26、枝 claude/qa-fuse-evo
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
export default [
  { q: 38044, t: "イーヴィル・フォースで出したクリーチャーは、進化してもターンの終わりに破壊される", A: { hand: ["龍装05号 イヴィルヴィ／イーヴィル・フォース", J, "侵略者 デカペンタ"] }, go: ["spell イーヴィル", "put デカペンタ", "end"], a: ["ジェニー", "ジェニー"], end: (a) => a.b.length === 0 && has(a.g, "デカペンタ") && has(a.g, J), v: 1 },
  { q: 37860, t: "大地と悪魔の神域：先に出したデーモン・コマンドの上に、進化デーモン・コマンドを重ねられる", A: { hand: ["大地と悪魔の神域"], mana: ["龍装05号 イヴィルヴィ／イーヴィル・フォース", "悪魔神バロム"] }, go: ["spell 神域"], a: ["イヴィルヴィ", "バロム", "イヴィルヴィ"], end: (a, b, x) => und(x.A, "バロム").length === 1, v: 1 },
  { q: 37804, t: "アメッチ隊長のマナ武装：進化ドラゴンは進化元がないと出せない", A: { battle: ["ミスター・アメッチ隊長"], hand: ["ボルシャック・モモキング"], mana: X(5, BS) }, go: ["kill アメッチ"], a: ["モモキング"], end: (a) => no(a.b, "モモキング") && has(a.h, "モモキング"), v: 1 },
  { q: 37799, t: "ミラクル・ミラダンテ：攻撃できないコマンドが、コマンドではないクリーチャーに進化すれば攻撃できる", A: { hand: ["ミラクル・ミラダンテ"], battle: ["一音の妖精"] }, B: { battle: ["D2W ワイルド・スピード"], hand: [TEN] }, go: ["put ミラダンテ", "end", ...next("B"), (x) => { x.c0 = canAtk(x.B, "ワイルド"); }, "b:put テラ"], a: ["一音"], b: ["ワイルド"], end: (a, b, x) => x.c0 === false && canAtk(x.B, "テラ"), v: 1 },
  { q: 37752, t: "サイキック・クリーチャーも進化元にでき、上だけが離れたら残る", A: { battle: ["激沸騰！オンセン・ガロウズ"], hand: [TEN] }, go: ["put テラ", top1("hand")], a: ["オンセン"], b: ["相:テラ"], end: (a) => has(a.b, "オンセン") && has(a.h, "テラ"), v: 1 },
  { q: 37733, t: "ADAMとEVEがリンクしている時のメテオバーンは、どちらの下からでも選べる", A: { battle: [{ n: ADA, under: X(3, F) }, { n: EVE, under: X(3, F) }] }, B: { mana: X(4, F) }, go: [(x) => lk(x, "A", "ADAM", "EVE"), "atk ADAM"], a: [X(5, F).join("+")], end: (a, b) => a.g.length === 5 && b.m.length === 0, v: 1 },
  { q: 37667, t: "エターナル・Ω：進化元になる時は手札に戻らない", A: { battle: ["「祝」の頂 ウェディング"], hand: ["デュエにゃん皇帝"] }, go: ["put デュエにゃん"], a: ["ウェディング"], end: (a, b, x) => und(x.A, "デュエにゃん").length === 1 && no(a.h, "ウェディング"), v: 1 },
  { q: 37553, t: "ソウルシフト：進化元のコストの分だけ召喚コストが少なくなる（11-5=6）", A: { battle: ["アンブッシュ・スコーピオン"], hand: ["宇宙巨匠ゼノン・ダヴィンチ"], mana: X(6, LF) }, opt: PM, go: ["sum ゼノン"], a: ["アンブッシュ"], end: (a, b, x) => und(x.A, "ゼノン").length === 1, v: 1 },
  { q: 37525, t: "爆進ダブル：進化クリーチャーがいなければ、1つだけ選ぶ", A: { hand: ["爆進エナジー・スパイラル"] }, B: { battle: [J] }, go: ["spell 爆進"], end: (a) => (a.h.length > 0 ? 1 : 0) + 0 <= 1, v: 1 },
  { q: 37434, t: "ヴァリアブル・ポーカー：重なっているシールドも1つと数えて、同じ数だけ増やす", A: { shield: 2, hand: ["ヴァリアブル・ポーカー"] }, go: [(x) => x.A.S().change("点検：シールドに重ねる", (s) => { const [h] = s.z.shield, d = s.z.deck.shift(); s.cards[h] = { ...s.cards[h], under: [d] }; }), "spell ポーカー"], a: [F + "+" + F], end: (a, b, x) => a.s.length === 2 && x.A.st().z.shield.every((i) => !(x.A.st().cards[i].under || []).length), v: 1 },
  { q: 37407, t: "ディス・オルトロス：光・闇・火がそろうように進化元を選ぶ（そろわなければ出せない）", A: { battle: [J, BS], hand: ["豪獣王ディス・オルトロス"] }, go: ["put オルトロス"], a: ["ジェニー+ボルシャック"], end: (a) => no(a.b, "オルトロス"), v: 1 },
  { q: 37405, t: "超無限進化の上だけが離れたら、下のカードは残る", A: { battle: [{ n: "龍覇龍 デッドマン＝ザ＝オリジン", under: ["龍覇 グレンモルト", J] }] }, go: [top1("hand")], b: ["相:デッドマン"], end: (a) => has(a.h, "デッドマン") && a.b.length === 1, v: 1 },
  { q: 37403, t: "超無限進化は1体だけでもよい", A: { battle: ["龍覇 グレンモルト"], hand: ["龍覇龍 デッドマン＝ザ＝オリジン"] }, go: ["put デッドマン"], a: ["グレンモルト"], end: (a, b, x) => und(x.A, "デッドマン").length === 1, v: 1 },
  { q: 37400, t: "マナ進化：タップしているマナのカードを進化元にしても、アンタップして出る", A: { hand: [CAS], mana: X(6, "青銅の鎧") }, opt: PM, go: ["sum カスケード"], a: ["青銅"], end: (a, b, x) => has(a.b, "カスケード") && !tapd(x.A, "カスケード") && und(x.A, "カスケード").length === 1 && a.b.length === 1, v: 1 },
  { q: 37396, t: "マナ進化：バトルゾーンのクリーチャーは進化元にできない", A: { battle: ["青銅の鎧"], hand: [CAS] }, go: ["put カスケード"], a: ["青銅"], end: (a) => no(a.b, "カスケード") && has(a.h, "カスケード"), v: 1 },
  { q: 37395, t: "マナ進化：マナゾーンの進化クリーチャーも進化元にできる", A: { hand: [CAS], mana: [DRI] }, go: ["put カスケード"], a: ["ドリドリ"], end: (a, b, x) => und(x.A, "カスケード").includes(DRI), v: 1 },
  { q: 37394, t: "マナ進化：進化元の「出た時」は働かない", A: { hand: [CAS], mana: ["青銅の鎧"] }, go: ["put カスケード"], a: ["青銅"], end: (a, b, x) => a.m.length === 0 && dk(x, "A").length === 20, v: 1 },
  { q: 37391, t: "デッキ進化：バトルゾーンのクリーチャーは進化元にできない（山札の上から）", A: { battle: [AG], hand: [VAL], deck: [J, F, F] }, go: ["put ヴァルドリル"], end: (a, b, x) => und(x.A, "ヴァルドリル")[0] === J && has(a.b, AG), v: 1 },
  { q: 37390, t: "デッキ進化：手札以外から出す時も、めくれたのがクリーチャーでなければ手札へ", A: { mana: [VAL], deck: [LF, F, F] }, go: [fxp("mana", "battle", "ヴァルドリル")], end: (a, b, x) => has(a.h, "ヴァルドリル") && dk(x, "A")[0] === LF, v: 1 },
  { q: 37387, t: "デッキ進化：めくれた進化クリーチャーも進化元にできる", A: { hand: [VAL], deck: ["侵略者 デカペンタ", F, F] }, go: ["put ヴァルドリル"], end: (a, b, x) => und(x.A, "ヴァルドリル")[0] === "侵略者 デカペンタ", v: 1 },
  { q: 37383, t: "墓地進化：墓地から出す時、自分自身を進化元にはできない", A: { grave: [D55] }, go: [fxp("grave", "battle", "デッド55")], end: (a) => has(a.g, "デッド55") && a.b.length === 0, v: 1 },
  { q: 37382, t: "墓地進化：墓地から出す効果でも、墓地に進化元があれば出せる", A: { grave: [D55, J] }, go: [fxp("grave", "battle", "デッド55")], a: ["デッド55", "ジェニー"], end: (a, b, x) => und(x.A, "デッド55")[0] === J, v: 1 },
  { q: 37380, t: "墓地進化：墓地に進化元がなければ、効果で出す時もその場にとどまる", A: { mana: [D55] }, go: [fxp("mana", "battle", "デッド55")], end: (a) => has(a.m, "デッド55"), v: 1 },
  { q: 37379, t: "墓地進化：墓地の進化クリーチャーも進化元にできる", A: { hand: [D55], grave: ["侵略者 デカペンタ"] }, go: ["put デッド55"], a: ["デカペンタ"], end: (a, b, x) => und(x.A, "デッド55")[0] === "侵略者 デカペンタ" && canAtk(x.A, "デッド55"), v: 1 },
  { q: 37373, t: "手札進化：手札に進化元がなければ、効果でも出せない", A: { mana: [NYU] }, go: [fxp("mana", "battle", "ニュロン")], end: (a) => has(a.m, "ニュロン"), v: 1 },
  { q: 37372, t: "手札進化：手札の進化クリーチャーも進化元にできる。「出た時」は働かず、すぐ攻撃できる", A: { hand: [NYU, "アストラル・リーフ"] }, go: ["put ニュロン"], a: ["リーフ"], end: (a, b, x) => und(x.A, "ニュロン")[0] === "アストラル・リーフ" && a.h.length <= 3 && canAtk(x.A, "ニュロン"), v: 1 },
  { q: 37501, t: "進化クロスギアが離れると、下のカードも束ごと移る", A: { battle: [{ n: "龍刃 ヤマト・スピリット", under: ["JK兜 パッパラ・ベンケイ"] }] }, go: [fxp("battle", "hand", "ヤマト")], end: (a) => a.h.length === 2 && a.b.length === 0, v: 1 },
  { q: 37486, t: "クロスギアをクロスしたクリーチャーが進化したら、クロスギアは進化クリーチャーに付いたまま", A: { battle: [MU, "アクテリオン・フォース"], hand: [TEN] }, go: [(x) => eq(x, "A", "アクテリオン", MU), "put テラ"], a: ["無龍"], end: (a, b, x) => x.A.st().cards[idOf(x.A, "アクテリオン")].cross === idOf(x.A, "テラ"), v: 1 },
  { q: 37487, t: "進化クリーチャーの上だけが離れたら、クロスギアは残ったクリーチャーに付く", A: { battle: [{ n: TEN, under: [MU] }, "アクテリオン・フォース"] }, go: [(x) => eq(x, "A", "アクテリオン", "テラ"), top1("hand")], b: ["相:テラ"], end: (a, b, x) => x.A.st().cards[idOf(x.A, "アクテリオン")].cross === idOf(x.A, MU), v: 1 },
  { q: 37359, t: "メテオバーン：下のカードが足りなければ使えない", A: { battle: [{ n: BUR, under: X(2, BS) }] }, go: ["atk バルガライゾウ"], a: [BS + "+" + BS], end: (a, b, x) => und(x.A, "バルガライゾウ").length === 2 && dk(x, "A").length === 20, v: 1 },
  { q: 37358, t: "メテオバーンで墓地に置いた進化元は、破壊されたことにならない", A: { battle: [{ n: DRA, under: ["ミスター・アメッチ隊長", BS, BS] }], mana: X(5, BS), hand: [BS] }, go: ["atk ドラゲリオン"], a: ["アメッチ", BS], end: (a) => has(a.g, "アメッチ") && a.b.length === 1, v: 1 },
  { q: 37352, t: "進化V：2種族を持つ1体だけでは進化元にできない", A: { battle: ["ダーク・鎌・ルピア"], hand: ["暗黒王デス・フェニックス"] }, go: ["put デス・フェニックス"], a: ["鎌"], end: (a) => no(a.b, "デス・フェニックス") && has(a.h, "デス・フェニックス"), v: 1 },
  { q: 37349, t: "進化V：進化元のどちらかがタップしていれば、タップして出る", A: { battle: [{ n: "キーナリー装備【ハンマー】vs.凍峰竜", tap: true }, "エヴォ・ルピア"], hand: ["暗黒王デス・フェニックス"] }, go: ["put デス・フェニックス"], a: ["キーナリー+エヴォ"], end: (a, b, x) => und(x.A, "デス・フェニックス").length === 2 && tapd(x.A, "デス・フェニックス"), v: 1 },
  { q: 37346, t: "進化クリーチャーがマナゾーンに移ると、下のカードも別々のカードとして移る", A: { battle: [{ n: "侵略者 デカペンタ", under: [J] }] }, go: [fxp("battle", "mana", "デカペンタ")], end: (a) => a.m.length === 2, v: 1 },
  { q: 37272, t: "侵略の条件は攻撃した時に見る：進化コマンドでなければ、ベアフガンの侵略は使えない", A: { battle: ["青銅の鎧"], hand: ["超獣軍隊 ベアフガン"] }, go: ["atk 青銅"], a: ["宣:ベアフガン"], end: (a) => no(a.b, "ベアフガン"), v: 1 },
  { q: 36845, t: "ミステリー・キューブ：進化元のない進化クリーチャーは出せず、山札の上にとどまる", A: { hand: ["ミステリー・キューブ"], deck: X(3, "侵略者 デカペンタ") }, go: ["spell ミステリー"], a: ["デカペンタ"], end: (a, b, x) => a.b.length === 0 && dk(x, "A").length === 3 && a.m.length === 0, v: 1 },
  { q: 36972, t: "UK パンク：先に出したクリーチャーの上に進化クリーチャーを重ねられる", A: { hand: ["神聖牙 UK パンク"], deck: [F, F, F] }, go: ["put UK"], end: (a) => a.b.length >= 1, v: 1 },
];
