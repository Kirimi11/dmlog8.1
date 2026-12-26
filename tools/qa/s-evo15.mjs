// 合体・裏返し／進化 15組目（最後の残り）。12-26、枝 claude/qa-fuse-evo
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
const DZ = "創世竜 Drache der'Zen", YOM = "機械神類 ヨミ", JUS = "聖霊左神ジャスティス", AKU = "極限究極神アク", ZEN2 = "極限超絶神ゼン", NAU = "遊びだよ！切札一家なう！";
export default [
  { q: 49840, t: "アヴァ＆アーマで3多く、創世竜で2少なく：ジャスミンの地版はコスト3", opt: PM, A: { battle: [DZ], mana: ["ジャスミンの地版", LF, LF, LF, LF] }, B: { battle: ["導楼魔の覚醒者アヴァ＆アーマ"] }, go: ["zuse ジャスミン"], a: ["no", "no"], end: (a, b, x) => /コスト3で使う/.test(a.L.join("/")), v: 1 },
  { q: 43486, t: "ヨミとジャスティスのリンク：パワード・ブレイカーとW・ブレイカーを選べる", A: { battle: [YOM], grave: [JUS] }, go: ["atk ヨミ", "wait 2"], a: [JUS, "/^《機械神類 ヨミ》$/", "/^W：3つ/"], end: (a, b) => has(a.b, JUS) && b.s.length === 2, v: 1 },
  { q: 43483, t: "攻撃中に分かれたゴッドは、どちらか1体で攻撃を続ける", A: { battle: [AKU, YOM], grave: [ZEN2] }, B: { battle: [J, F] }, go: [(x) => lk(x, "A", AKU, YOM), "atk ヨミ", "wait 2"], a: ["ジェニー", ZEN2, "/《極限究極神アク》を外す/", "/^《極限究極神アク》$/"], end: (a, b, x) => !has(b.b, J) && !has(b.b, F) && b.s.length < 5, v: 1 },
  { q: 34930, t: "鬼流院 刃：勝った時のコスト（5）を見る。覚醒した後の10ではない", A: { battle: ["紅蓮の怒 鬼流院 刃", NAU], mana: ["R.S.F.K.", "ガチンコ・ピッピー", LF] }, B: { battle: [{ n: "タイム1 ドレミ・レード", tap: true }] }, go: ["atk 切札一家 > ドレミ", "wait 2"], a: ["R.S.F.K."], end: (a) => has(a.b, "切札勝太") && !has(a.b, "R.S.F.K."), v: 1 },
  { q: 38005, t: "新世壊の下の魔導具呪文を、エアヴォで選べる", A: { hand: [KRE], battle: [{ n: WN, under: [UKI] }] }, go: ["spell 堕呪 エアヴォ"], a: [UKI], end: (a) => has(a.h, UKI) && has(a.b, "新世壊"), v: 1 },
  { q: 37989, t: "ミノガミ：マナゾーンが7枚なら、無敵虹帝は使えない", A: { battle: ["始虹帝 ミノガミ"], shield: [], mana: Array(7).fill(LF) }, B: { battle: [BS] }, go: ["end", ...next("B"), "b:atk ボルシャック", "wait 3"], end: (a, b, x) => lose(x, "A") && a.m.length === 7, v: 1 },
  { q: 35934, t: "ワヤ：メテオバーンで下のカードが墓地に置かれた時も使う", A: { battle: ["呪言人形ワヤ", { n: "魔星蟲オルディオン", under: [J] }] }, B: { battle: ["タイム1 ドレミ・レード"] }, go: ["atk オルディオン"], a: ["ジェニー", "相:ドレミ"], end: (a, b) => !has(b.b, "ドレミ"), v: 1 },
  { q: 35937, t: "下にあるワヤは、上のクリーチャーが墓地に置かれても働かない", A: { battle: [{ n: "魔星蟲オルディオン", under: ["呪言人形ワヤ"] }] }, B: { battle: ["タイム1 ドレミ・レード"] }, go: ["b:kill オルディオン", "wait 2"], end: (a, b) => has(b.b, "ドレミ") && has(a.g, "ワヤ"), v: 1 },
  { q: 38007, t: "玄渦がいても、墓地に置かれたサイキックは超次元ゾーンに戻る", A: { battle: ["封鎖の誓い 玄渦"] }, B: { battle: [NAU] }, go: ["kill 切札一家"], end: (a, b, x) => !has(b.g, "切札一家") && x.B.z().hyper.length === 1, v: 1 },
  { q: 38049, t: "TOKKO-BOON!：攻撃しなければ、そのまま残る", A: { hand: ["TOKKO-BOON!"], gr: [TS, TS] }, go: ["spell TOKKO", "end", "wait 3"], end: (a) => has(a.b, TS), v: 1 },
  { q: 31908, t: "オーラの付いたGRクリーチャーが進化しても、オーラは付いたまま", A: { battle: [TS, "極幻空 ザハ・エルハ"], hand: ["デュエにゃん皇帝"] }, go: [auB("ザハ・エルハ", TS), "put デュエにゃん"], a: ["進:TS-10"], end: (a, b, x) => { const P = x.A, o = P.st().cards[idOf(P, "ザハ・エルハ")]; return !!o && (o.aura === idOf(P, "デュエにゃん")); }, v: 1 },
  { q: 40607, t: "ジョラゴン・ビッグ1でバーンメアの能力：GR召喚した2体ともスピードアタッカー", A: { battle: ["ジョット・ガン・ジョラゴン"], hand: ["バーンメア・ザ・シルバー／オラオラ・スラッシュ"], gr: [TS, TS] }, go: ["atk ジョット・ガン", "wait 2"], a: ["バーンメア", YES], end: (a, b, x) => { const P = x.A, l = P.st().z.battle.filter((i) => P.st().cards[i].n === TS); return l.length === 2 && l.every((i) => P.S().canAttack(i)); }, v: 1 },
  { q: 37735, t: "リンクしたゴッドは1体：自分のクリーチャーすべて+8000は1回だけ足す（合力）", A: { battle: [HE, ME2], hand: ["インビンシブル・パワー"] }, go: [(x) => lk(x, "A", HE, ME2), "wait 1", (x) => { x.p0 = pwOf(x, "A", "ヘヴィ"); }, "spell インビンシブル・パワー", "wait 1"], end: (a, b, x) => pwOf(x, "A", "ヘヴィ") - x.p0 === 8000, v: 1 },
  { q: 37735, t: "リンクしたゴッドは1体：「すべて+3000」が場にあっても1回だけ（合力）", A: { battle: [HE, ME2, "コアラ大佐の虹勲章"] }, go: [(x) => lk(x, "A", HE, ME2), "wait 1"], end: (a, b, x) => pwOf(x, "A", "ヘヴィ") === 15000, v: 1 },
];
