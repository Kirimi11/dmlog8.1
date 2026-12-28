// 残り：コストと使い方（13）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const LF = "フェアリー・ライフ", LI = "ラルド・ワースピーダ／H.D.2.", KM = "キング・マニフェスト", BB = "つぶやきブルーバード", ZR = "暗黒鎧 ザロスト", GK = "ダクライ龍樹", MK = "勝熱龍 モモキング", QT = "二角の超人";
const alts = (n, z = "hand") => opt(n, z);
export default [
  { q: 33477, t: "ミラダンテの革命0でも、ザロストは墓地から出せる", A: { grave: [ZR] }, B: { battle: [{ n: "時の革命 ミラダンテ", under: [F] }], shield: 0 }, go: ["end", "b:end"], a: [F], end: (a, b) => has(a.b, "ザロスト") && a.s.length === 4, v: 1 },
  { q: 33622, t: "ドラグ変怪：相手のH.D.2.では、山札はマナに置かれない", A: { hand: [LI] }, B: { battle: ["ドラグ変怪"], deck: [J, F, J] }, go: ["spell ラルド"], a: ["/相手/"], end: (a, b) => b.m.length === 0 && b.d.length === 3, v: 1 },
  { q: 33620, t: "絶・拳・一・番：自分のクリーチャーがいないなら何も起こらない", A: { hand: ["絶・拳・一・番"] }, B: { battle: [J] }, go: ["spell 絶・拳"], end: (a, b) => has(b.b, J) && a.s.length === 5, v: 1 },
  { q: 33604, t: "ジャストアイデア：相手の手札にクリーチャーがないなら引けない", A: { hand: ["ジャストアイデア・ステートメント"] }, B: { hand: [CB] }, go: ["spell ジャスト"], end: (a, b) => a.h.length === 0 && b.h.length === 1, v: 1 },
  { q: 33601, t: "キング・マニフェスト：BRを全部終えてから、出た二角の超人の効果", opt: PM, A: { hand: [KM], deck: [...X(8, QT)], mana: X(11, CA) }, go: ["use キング"], a: ["/バズレンダ 1回/", QT, QT], end: (a) => has(a.b, QT, 2), v: 1 },
  { q: 33589, t: "つぶやきブルーバード：ウマキンのBRを、バズレンダ1回＋もう1回で3回使う", opt: PM, A: { battle: [BB], hand: ["ウマキン☆プロジェクト"], mana: X(6, CA) }, go: ["use ウマキン"], a: ["/バズレンダ 1回/", YES, YES, YES], end: (a) => a.h.length === 3 && a.m.length === 9, v: 1 },
  { q: 33519, t: "スター・ピッピー：光と火の多色は2少なく", opt: PM, A: { battle: ["スター・ピッピー"], hand: ["スター・ピッピー"], mana: X(1, "スター・ピッピー").concat(X(3, DR)) }, go: ["use スター・ピッピー"], a: ["/ピッピー.*少なく/", "/ピッピー.*少なく/"], end: (a) => has(a.b, "ピッピー", 2), v: 1 },
  { q: 33518, t: "雷撃と火炎の城塞：残ったパーフェクト・マドンナをタップできる", A: { hand: ["雷撃と火炎の城塞"] }, B: { battle: ["光器パーフェクト・マドンナ"] }, go: ["spell 雷撃"], a: ["マドンナ", YES, "マドンナ"], end: (a, b) => has(b.b, "↷光器パーフェクト"), v: 1 },
  { q: 33516, t: "剛力の火砲：冥界の手でシールドを並べても、能力は使えない", A: { battle: ["「剛力の火砲」"], hand: ["冥界の手"] }, B: { battle: [J] }, go: ["spell 冥界"], a: [], end: () => true, v: 1 },
  { q: 33478, t: "鬼寄せの術：シールドがなくても、次の召喚は4少ない", opt: PM, A: { hand: ["鬼寄せの術", DR], shield: 0, mana: X(2, CA).concat(X(4, DR)) }, go: ["use 鬼寄せ", "use ボルシャック"], end: (a) => has(a.b, DR) && a.h.length === 0, v: 1 },
  { q: 33464, t: "神回：コストなしなら、BRは1回だけ", A: { hand: ["【神回】バズレンダでマナが大変なことに?!【驚愕】"], mana: X(8, LF) }, go: ["spell 【神回】"], a: [], end: (a) => a.m.length === 9 && tp(a) === 0, v: 1 },
  { q: 33462, t: "完全不明：相手がキリフダッシュを使っても、ターンの残りをとばす", opt: PM, A: { battle: [DR], hand: [MK, F], mana: X(8, DR).concat([LF]) }, B: { hand: ["完全不明"] }, go: ["b:put 完全不明", "atk ボルシャック"], a: ["/^召喚/"], end: () => true, v: 1 },
  { q: 33462.1, t: "完全不明：フシギバースでも、ターンの残りをとばす", opt: PM, A: { battle: [DR], grave: [GK], mana: X(8, LF) }, B: { hand: ["完全不明"], shield: 5 }, go: ["b:put 完全不明", "zuse ダクライ"], a: [DR], end: () => true, v: 1 },
  { q: 33437, t: "ジャオウガを5少なく召喚しても、ラビリピトの効果は使える", opt: PM, A: { battle: ["追憶人形ラビリピト"], hand: ["鬼ヶ覇王 ジャオウガ"], shield: 3, mana: X(4, CA).concat([DR]) }, B: { shield: 3, hand: [F, F] }, go: ["use 鬼ヶ覇王"], end: (a, b) => b.h.length === 0 && has(a.b, "ジャオウガ"), v: 1 },
  { q: 33436, t: "鬼タイムでも、インフェルノ・サインでジャオウガは出せない", A: { hand: ["インフェルノ・サイン"], grave: ["鬼ヶ覇王 ジャオウガ"], shield: 3 }, B: { shield: 3 }, go: ["spell インフェルノ"], end: (a) => a.b.length === 0, v: 1 },
  { q: 33431, t: "ゴルドノフV世：墓地から唱えるナチュラル・トラップは多色なので、モモキングを選べる", A: { battle: ["邪眼死龍ゴルドノフV世"], hand: ["龍素記号Sr スペルサイクリカ"], grave: ["ナチュラル・トラップ"] }, B: { battle: ["勝熱英雄 モモキング"] }, go: ["put 龍素記号Sr"], a: ["ナチュラル", "モモキング"], end: (a, b) => has(b.m, "モモキング"), v: 1 },
  { q: 33430, t: "ボルカニック・アロー：シールドが6つになってから、ウコン丸の鬼タイム", A: { hand: ["ボルカニック・アロー"], battle: [J], shield: 4 }, B: { battle: ["「双打」の鬼 ウコン丸"], shield: 3 }, go: ["spell ボルカニック"], a: ["相:ウコン丸"], b: [J], end: (a, b) => a.b.length === 0 && a.s.length === 3, v: 1 },
  { q: 33422, t: "コスパンダ：相手が2体でも、BRを4回使ったので追加ターン", opt: PM, A: { hand: ["コスパンダメソッド"], mana: X(13, CA) }, B: { battle: [J, F] }, go: ["use コスパンダ", "end"], a: ["/バズレンダ 3回/"], end: (a, b) => b.b.length === 0 && b.h.length === 2, v: 1 },
  { q: 33417, t: "古の守護者：ラッキー・ダーツのシールドは自分が選べる", A: { battle: ["「古の守護者」"], hand: ["ラッキー・ダーツ"], shield: [LF, F, F] }, go: ["spell ラッキー"], a: [LF, LF], end: (a) => a.m.length === 1, v: 1 },
  { q: 33410, t: "フシギバース：自然単色をマナに置いても、文明の支払いは変わらない（水マナだけでは払えない）", opt: PM, A: { battle: [LL], grave: [GK], mana: X(10, CB) }, go: [alts("ダクライ", "grave"), "zuse ダクライ"], a: [LL, "/^やめる/"], end: (a) => a.b.length === 1, v: 1 },
  { q: 33411, t: "ルグンドド：フシギバースのコストも1少ない", opt: PM, A: { battle: ["一番隊 ルグンドド", "大集合！アカネ＆アサギ＆コハク"], grave: ["大樹王 ギガンディダノス"], mana: X(12, CA) }, go: [alts("大樹王", "grave")], end: () => true, v: 1 },
  { q: 33407, t: "タケノコ：ギフト2回の後、1マナでバズレンダ3回まで", opt: PM, A: { hand: ["フェアリー・ギフト", "フェアリー・ギフト", "タケノコ道中ヒアウィ号"], mana: X(3, LF) }, B: { battle: [J, J, J, J] }, go: ["use フェアリー", "use フェアリー", "use タケノコ"], a: ["/バズレンダ 3回/"], end: (a) => tp(a) === 3 && a.h.length === 0, v: 1 },
  { q: 33326, t: "ドラ息子：キリフダッシュもJ・O・E 2で2少なく", opt: PM, A: { battle: [DR, "ドンドド・ドラ息子"], hand: [MK], mana: X(3, DR).concat([LF]) }, go: ["atk ボルシャック"], a: ["/^召喚/", "/J・O・E/"], end: (a) => has(a.b, "モモキング") || a.d.length > 0, v: 1 },
  { q: 33325, t: "プーンギ：呪文のキリフダッシュも1多い", opt: PM, A: { battle: [DR], hand: ["ホメホメ老"], mana: X(8, CA) }, B: { battle: ["音奏 プーンギ"] }, go: ["atk ボルシャック"], end: () => true, v: 1 },
  { q: 33324, t: "ヤッタレマン：キリフダッシュは4", opt: PM, A: { battle: [DR, "ヤッタレマン"], hand: [MK], mana: X(4, DR).concat([LF]) }, go: ["atk ボルシャック"], a: ["/^召喚/"], end: (a) => has(a.b, "モモキング") && tp(a) === 4, v: 1 },
  { q: 33280, t: "ミッツァイル：コストなしで召喚する時は、クリーチャーを破壊できない", A: { battle: [{ n: "超神星ビッグバン・アナスタシス", under: [F] }, J, F], hand: ["超神星ビッグバン・アナスタシス"], deck: ["BAKUOOON・ミッツァイル", F, F, F, F] }, go: [(x) => x.fx(x.A, [{ k: "use", from: "deck", n: 1 }])], end: () => true, v: 1 },
  { q: 33239, t: "英知ザクス・コット：手札に戻される前に、下のカードを加えてS・トリガーを使い、その後に手札へ", A: { hand: ["スパイラル・ゲート"], battle: [J] }, B: { battle: [{ n: "英知ザクス・コット", under: [DH] }] }, go: ["spell スパイラル"], a: ["相:ザクス"], b: ["相:" + J], end: (a, b) => a.b.length === 0 && has(b.h, "ザクス"), v: 1 },
];
