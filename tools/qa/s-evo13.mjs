// 進化・下のカード 13組目（読んで確かめていた物から、動かせる物）。12-26、枝 claude/qa-fuse-evo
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
export default [
  { q: 47468, t: "合体龍解は「出す」ではないので、このターン1体しか出せなくても龍解できる", A: { hand: ["夢双龍覇 モルトDREAM"], hyper: ["爆勇王剣 ラッシュ・ギガハート", "爆勇将龍剣 ガイア・オウバーン"], mana: [BS, BS, BS, BS, BS, BS, BS] }, B: { battle: [], hand: ["頂上連結 ロッド・ゾージア5th"] }, go: ["end", ...next("B"), "b:put 頂上連結", "b:end", "wait 3", "put 夢双龍覇", "put " + BS, "atk モルトDREAM"], a: ["ラッシュ・ギガハート+ガイア・オウバーン"], end: (a) => a.b.some((n) => n.includes("モルトWORLD")) },
  { q: 33412, t: "フシギバース：進化クリーチャーをマナに置くと、下のカードも全部タップしてマナゾーンへ", A: { battle: [{ n: BAJ, under: [BS] }], grave: ["ダクライ龍樹"], mana: Array(3).fill(J) }, go: ["zuse ダクライ龍樹"], a: ["バジュラ"], end: (a, b, x) => has(a.b, "ダクライ") && cnt(a.m, "バジュラ") === 1 && cnt(a.m, BS) === 1 && x.A.st().z.mana.every((i) => ![BS, BAJ].includes(x.A.st().cards[i].n) || x.A.st().cards[i].tap) },
  { q: 35822, t: "ギガジョーカー：選ばれたクリーチャーは、攻撃できる進化クリーチャーがいる間、ほかを攻撃できない", A: { battle: [BS] }, B: { battle: ["ギガジョーカー", { n: BAJ, under: [F] }, J] }, go: ["end", ...next("B"), (x) => (putU(x.B, BAJ), putU(x.B, J)), "b:end", "wait 4", "atk ボルシャック > ジェニー"], b: ["ボルシャック"], end: (a, b, x) => has(b.b, J) },
  { q: 35821, t: "ギガジョーカー：進化クリーチャーがアンタップしていて攻撃できなければ、ほかを攻撃してもよい", A: { battle: [BS] }, B: { battle: ["ギガジョーカー", { n: BAJ, under: [F] }, J] }, go: ["end", ...next("B"), (x) => putU(x.B, J), "b:end", "wait 4", "atk ボルシャック > ジェニー"], b: ["ボルシャック"], end: (a, b) => !has(b.b, J) },
  { q: 40401, t: "イセカイ・プログラム：山札の一番下のドルファディロムは、シールド化せずに出る", A: { hand: ["イセカイ・プログラム"] }, B: { battle: ["「必勝」の頂 カイザー「刃鬼」"], deck: [LF, LF, LF, "聖魔連結王 ドルファディロム"] }, go: ["spell イセカイ"], a: ["相:「必勝」の頂 カイザー「刃鬼」"], end: (a, b, x) => has(b.b, "ドルファディロム") && b.s.length === 5, v: 1 },
  { q: 33288, t: "アカシック・サードが青銅の鎧になってから進化すると、青銅の鎧の「出た時」を使う", A: { battle: ["電磁無頼アカシック・サード"], hand: ["大勇者「ふたつ牙」"], deck: ["青銅の鎧", LF, LF, LF, LF], mana: Array(6).fill(LF) }, B: { battle: [{ n: "タイム1 ドレミ・レード", tap: true }] }, go: ["atk アカシック > ドレミ", "put 大勇者", "wait 2"], a: ["進:青銅の鎧"], end: (a) => a.m.length === 7, v: 1 },
  { q: 32365, t: "イエス・ヤザリスで固定された零は攻撃しても500のまま、選ばれた相手は0になって破壊される", A: { battle: ["零", { n: "超神龍イエス・ヤザリス", under: [AG] }] }, B: { battle: [BS, AG], hand: ["超神龍イエス・ヤザリス"] }, go: ["b:put 超神龍", "wait 2", "atk 零"], a: ["ボルシャック"], b: ["進:アクア・ガード"], end: (a, b, x) => !has(b.b, "ボルシャック") && pwOf(x, "A", "零") === 500, v: 1 },
  { q: 37232, t: "攻撃中にゴウ・ブレイクドラゴンへ進化しても、「攻撃する時」は使えずアンタップしない", A: { battle: [BS, "凶戦士ブレイズ・クロー"], hand: ["ゴウ・ブレイクドラゴン"] }, go: [(x) => x.A.S().attack(idOf(x.A, "ボルシャック"), "player"), "put ゴウ・ブレイク", "wait 2"], a: ["進:ボルシャック"], end: (a, b, x) => tapd(x.A, "ゴウ・ブレイク"), v: 1 },
  { q: 36737, t: "プレミアム・キリコ・ムーン：進化クリーチャーは束ごと1体と数える", A: { battle: [{ n: BAJ, under: [BS] }, { n: CPA, under: [ALI] }, F], hand: ["真実の神羅 プレミアム・キリコ・ムーン"], deck: [LF, AG, LF, J, AG, LF] }, go: ["put 真実の神羅"], a: ["進:バジュラ"], end: (a) => a.b.length === 3 && has(a.b, AG) && has(a.b, J), v: 1 },
  { q: 35876, t: "変身人形イルルカ：墓地進化がいなければ、4枚とも山札の下へ", A: { battle: ["変身人形イルルカ"], deck: [LF, AG, J, BS, F, F, F] }, go: ["b:kill イルルカ"], end: (a, b, x) => a.h.length === 0 && dk(x, "A").slice(0, 3).every((n) => n === F) && dk(x, "A").length === 7, v: 1 },
  { q: 36253, t: "GENJI・ブラスター：コスト7のアイニー1体でもよい", A: { hand: ["GENJI・ブラスター"], deck: ["エコ・アイニー", "ライラ・アイニー", LF] }, go: ["spell GENJI"], a: ["エコ・アイニー"], end: (a, b, x) => has(a.b, "エコ・アイニー") && tapd(x.A, "エコ・アイニー"), v: 1 },
  { q: 35911, t: "オルディオンの攻撃：メテオバーンが先、ブロックは後（ブロッカーは破壊されてブロックできない）", A: { battle: [{ n: "魔星蟲オルディオン", under: [J] }] }, B: { battle: [AG] }, go: ["atk オルディオン"], a: ["ジェニー", "相:アクア・ガード"], b: ["*受け"], end: (a, b) => !has(b.b, AG) && has(a.b, "オルディオン"), v: 1 },
  { q: 37154, t: "龍素力学の特異点：手札のどれを山札に置いてもよい", A: { hand: ["龍素力学の特異点", BS], deck: [LF, LF, F, F] }, go: ["spell 龍素力学"], a: ["/^山札の下/", "ボルシャック"], end: (a, b, x) => last(x) === BS && a.h.length === 2, v: 1 },
  { q: 36098, t: "ジェスター・ブレイン：手札のどれを山札の下に置いてもよい", A: { hand: ["ジェスター・ブレイン", BS], deck: [LF, LF, LF, F, F] }, B: { shield: [F, F, F] }, go: ["spell ジェスター"], a: ["ボルシャック"], b: ["予言者クルト"], end: (a, b, x) => last(x) === BS && b.s.length === 2, v: 1 },
  { q: 37208, t: "真実の王 ワーグナー：残りは山札の上に戻す（旧テキスト）", A: { hand: ["真実の王 ワーグナー"], deck: [LF, AG, J, F, F] }, go: ["put 真実の王"], end: (a, b, x) => has(a.h, LF) && dk(x, "A").slice(0, 2).sort().join() === [AG, J].sort().join(), v: 1 },
  { q: 37216, t: "ν・龍素王 Q-END：山札の下に置くのは墓地から唱えた呪文", A: { battle: ["ν・龍素王 Q-END"], grave: [LF], hand: ["龍素力学の特異点"], deck: [F, F, F, F] }, go: ["spell 龍素力学"], a: ["予言者クルト", LF], end: (a, b, x) => last(x) === LF && has(a.g, "龍素力学"), v: 1 },
  { q: 36680, t: "バロン・ゴーヤマ：山札から置いたワイルド・ベジーズをそのまま出せる", A: { hand: ["バロン・ゴーヤマ"], mana: [LF], deck: [F, "アラーム・ラディッシュ", F] }, go: ["put バロン"], a: ["アラーム・ラディッシュ", LF, "アラーム・ラディッシュ"], end: (a) => has(a.b, "アラーム・ラディッシュ") && has(a.g, LF), v: 1 },
  { q: 36720, t: "おやすみヒッポポさんでジャッジに負けたら、山札の下へ", A: { hand: ["希望の絆 鬼修羅"], deck: ["おやすみヒッポポさん", LF, LF] }, B: { deck: ["「必勝」の頂 カイザー「刃鬼」", LF, LF] }, go: ["put 鬼修羅"], a: ["/ガチンコ・ジャッジする/"], end: (a, b, x) => last(x) === "おやすみヒッポポさん", v: 1 },
  { q: 32363, t: "零で0にした後にパワーを上げても、0のまま（固定）", A: { battle: ["零"] }, B: { battle: [BS] }, go: [(x) => x.B.S().change("点検：+5000", (s) => { s.tmp = [...(s.tmp || []), { id: idOf(x.B, "ボルシャック"), text: "このターン、パワーを+5000する", until: "turn", power: 5000, kws: [], bplus: 0, ref: null, srcName: "", n: 1 }]; }), "atk 零"], a: ["ボルシャック"], end: (a, b, x) => !has(b.b, "ボルシャック") },
  { q: 35804, t: "イエス・ヤザリス：この後にパワーを足しても500のまま", A: { battle: [AG], hand: ["超神龍イエス・ヤザリス"] }, B: { battle: [BS] }, go: ["put 超神龍", "wait 2", (x) => x.B.S().change("点検：+5000", (s) => { s.tmp = [...(s.tmp || []), { id: idOf(x.B, "ボルシャック"), text: "このターン、パワーを+5000する", until: "turn", power: 5000, kws: [], bplus: 0, ref: null, srcName: "", n: 1 }]; })], a: ["進:アクア・ガード"], end: (a, b, x) => pwOf(x, "B", "ボルシャック") === 500 },
];
