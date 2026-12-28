// 残り：コストと使い方（5）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", CB = "サイバー・ブレイン", LF = "フェアリー・ライフ", ET = "エマージェンシー・タイフーン";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length, KL = "Kl'avia Tune", RD = "レディゴ・カリゾミダーマ", UM = "ウマキン☆プロジェクト", OB = "♪面白き こともなき墓地を 面白く";
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const paid = (x, n) => (x.A.paid || [])[0] === n;
const HY = "文藍月 Drache der'Zen", SK = "煌風逆夢 サヴェスヴァーク", BK = "頂上混成 BAKUONSOOO8th", KB = "天翼 クリティブ-1", SI = "試算の妖精";
const mf = (x, id) => !!x.A.S().canAttack(id);
export default [
  { q: 49945, t: "シキガミ：呪文を唱えられない時は、ステイ・バーストを使えない（タップも捨てるのもできない）", A: { battle: ["邪忍 シキガミ＝ゼーシキ"], hand: [F] }, B: { battle: ["龍聖霊マギア・デル・フィン"], grave: X(5, LF) }, go: [(x) => x.A.S().useAny(x.find(x.A, "シキガミ", ["battle"]))], a: ["=/ステイ・バースト/"], end: (a) => a.h.length === 1 && !a.b[0].startsWith("↷") },
  { q: 49933, t: "天使と悪魔の墳墓：クゥオーン・ゲルド2枚は、同じ名前として墓地へ", A: { hand: ["天使と悪魔の墳墓"], mana: ["久遠の本質の光芒", "久遠の本質の光芒", F] }, go: ["spell 天使と悪魔"], end: (a) => a.m.length === 1 && a.g.length === 3 },
  { q: 49432, t: "コンダマ-2：ササゲール2を2つ持てば、合計4少なくできる", opt: PM, A: { battle: ["大地 コンダマ-2"], hand: [BK], mana: [F, AG, "凶戦士ブレイズ・クロー", ...X(6, F)] }, go: [(x) => x.A.S().nextTurn(), "wait 2", "use 頂上混成"], a: ["コンダマ", "のササゲール+のササゲール"], end: (a, b, x) => paid(x, 5), v: 1 },
  { q: 49086, t: "ジャオウガ-8：墓地の CRYMAX は、7コストを支払って召喚", opt: PM, A: { battle: [{ n: "禁鬼機関 ジャオウガ-8", under: [J], hy: 1 }], grave: ["CRYMAX ジャオウガ"], mana: X(8, DH) }, go: [opt("CRYMAX", "grave"), "zuse CRYMAX"], end: (a, b, x) => has(a.b, "CRYMAX") && tp(a) === 7, v: 1 },
  { q: 48910, t: "轟破天：相手にゾロがいれば、自分のクリーチャーは超次元へ、相手のクリーチャーは出る", A: { hand: ["キングダム・オウ禍武斗／轟破天九十九語"], mana: [AG, J] }, B: { battle: ["「業流」の頂 ゾロ・ア・スタート"], mana: [AG, F] }, go: ["spell キングダム"], end: (a, b) => a.b.length === 0 && b.b.length === 3 && a.m.length === 0 },
  { q: 48747, t: "ザーディアン・サイン：手札に多色コマンドがいても、出さなくてよい", A: { hand: ["龍素記号Si サインサイクリカ／ザーディアン・サイン", "蒼き団長 ドギラゴン剣"] }, go: ["spell 龍素記号Si"], a: ["no"], end: (a) => a.b.length === 0 && a.h.length === 1 },
  { q: 47933, t: "夜鏡：カオス・チャージャーは唱えられない（デスライガーは召喚できる）", A: { battle: ["凶乱タル月光ノ夜鏡"], mana: ["混沌の獅子デスライガー／カオス・チャージャー", ...X(7, DH)] }, go: [opt("デスライガー", "mana")], end: (a, b, x) => x.alt.length === 1 && !/唱え/.test(x.alt[0]), v: 1 },
  { q: 47931, t: "大邪眼：実行する3枚は先に指定する（サイバー・ブレインで引いたカードは使えない）", A: { battle: ["～大邪眼は称えすぎる～"], hand: [CB, LF], deck: X(10, LF) }, go: [(x) => x.A.S().change("t", (s) => s.z.hand.push(...s.z.shield.splice(0, 3))), "end", "wait 3"], a: [CB, "/まとめて引く/"], end: (a) => a.h.includes(LF), v: 1 },
  { q: 47919, t: "ゴルギーネクスト：D・D・D のコストを、レディゴで2にはできない", opt: PM, A: { battle: [RD, DR], hand: ["創世竜 ゴルギーネクスト"], mana: [F, F, "サイバー・ブレイン", "フェアリー・ライフ", F] }, go: ["atk ボルシャック"], a: ["宣:ゴルギーネクスト", "no", "手札に加える"], end: (a, b, x) => paid(x, 4), v: 1 },
  { q: 47898, t: "破壊と殺戮の連鎖：[2] を支払って召喚。ゼロ・ルピアがいても0にはならない", opt: PM, A: { battle: ["ゼロ・ルピア"], hand: ["～破壊と殺戮の連鎖～"], mana: [F, AG, J, J] }, go: ["use ～破壊", ], a: ["/コスト2/", "/重ねずに/"], end: (a, b, x) => paid(x, 2), v: 1 },
  { q: 47480, t: "ミロク：相手がホールインワンを実行したら、クリーチャーかタマシードを手札から実行できる", A: { battle: ["仙界の麒麟児 ミロク"], hand: [DR, LF, "繁茂のコイン"] }, B: { hand: ["環嵐！ホールインワン・ヘラクレス"] }, go: ["b:sum 環嵐"], a: ["=フェアリー", DR], b: ["自分"], end: (a) => has(a.b, DR), v: 1 },
  { q: 47463, t: "鬼ヶ大王：俺丸2体の革命0は、1体だけ召喚できる", A: { hand: ["鬼ヶ大王 ジャオウガ"], shield: ["E2連結 俺丸「ライバック」", "E2連結 俺丸「ライバック」"] }, go: ["put 鬼ヶ大王"], a: [YES, YES, YES, YES], end: (a) => has(a.b, "俺丸") && has(a.h, "俺丸") },
  { q: 47362, t: "Parヒルズ：アンタップしていても、呪文を唱えたら引ける", A: { battle: ["三番龍 マンション＆ドラゴン Parヒルズ"], hand: [LF] }, go: ["spell フェアリー"], a: [YES], end: (a) => a.h.length === 1 },
  { q: 47359, t: "試算の妖精：ホーガン・ブラスターで唱えた呪文は、山札の上にとどまる", A: { hand: ["ホーガン・ブラスター"], deck: X(8, LF) }, B: { battle: [SI] }, go: ["spell ホーガン"], a: ["/^次へ/", LF], end: (a) => a.m.length === 0 && no(a.g, LF), v: 1 },
  { q: 47358, t: "試算の妖精：アマテで唱えた呪文は、山札にとどまる", A: { hand: ["龍素記号 Og アマテ・ラジアル"], deck: [CB, ...X(9, F)] }, B: { battle: [SI] }, go: ["put 龍素記号"], a: [CB, CB, "/まとめて引く/"], end: (a) => no(a.g, CB) && a.h.length === 3, v: 1 },
  { q: 47048, t: "天翔と紋章の門：自分のクリーチャーがいなくても、マナからエンジェル・コマンドを出す", A: { hand: ["天翔と紋章の門"], mana: ["賢門の精霊ヘブンストライク", ...X(5, F)] }, go: ["spell 天翔"], end: (a) => has(a.b, "ヘブンストライク") },
  { q: 46864, t: "王導聖霊 アルファディオス：相手は光を含む呪文なら唱えられる", A: { battle: ["王導聖霊 アルファディオス"] }, B: { hand: ["真気楼と誠偽感の決断", LF] }, go: [(x) => { const S = x.B.S(); x.r = ["真気楼", "フェアリー"].map((n) => S.blockedBy(S.live.current.cards[x.find(x.B, n, ["hand"])].c, "spell", x.find(x.B, n, ["hand"]))); x.log.push("K " + x.r); }], end: (a, b, x) => !x.r[0] && !!x.r[1], v: 1 },
  { q: 46834, t: "炎氷渦と鎮魂禍：墓地5枚なら6コスト（自分を数えない）", opt: PM, A: { hand: ["炎氷渦と鎮魂禍の決断"], grave: X(5, F), mana: [AG, J, "凶戦士ブレイズ・クロー", F, F, F, F] }, go: ["use 炎氷渦"], end: (a, b, x) => paid(x, 6), v: 1 },
  { q: 46628, t: "BAKUONSOOO8th：クリティブを破壊しながら、そのササゲールも使える（9−2−1＝6）", opt: PM, A: { battle: [KB], hand: [BK], mana: [F, AG, "凶戦士ブレイズ・クロー", ...X(6, F)] }, go: ["use 頂上混成"], a: ["のササゲール", "＝天翼 クリティブ-1"], end: (a, b, x) => paid(x, 6), v: 1 },
  { q: 46619, t: "ギャイア：マナの4枚目が自分でも、ドリーム・ドラゴンはコスト4で召喚", opt: PM, A: { battle: ["地封龍 ギャイア"], mana: ["ボルシャック・ドリーム・ドラゴン", "ボルシャック・ドリーム・ドラゴン", "ボルシャック・ドリーム・ドラゴン", "ボルシャック・ドリーム・ドラゴン"] }, go: [opt("ドリーム", "mana"), "zuse ボルシャック・ドリーム"], end: (a, b, x) => paid(x, 4), v: 1 },
  { q: 45442, t: "大玉の妖精：いなくなったら、マッハファイターも消える", A: { battle: ["大玉の妖精", { n: AG, sick: 1 }, { n: DR, sick: 1 }] }, B: { battle: [J] }, go: [(x) => { const S = x.A.S(), id = x.find(x.A, DR, ["battle"]); x.k1 = mf(x, id); }, "b:kill 大玉", (x) => { const S = x.A.S(), id = x.find(x.A, DR, ["battle"]); x.k2 = mf(x, id); x.log.push(`K ${x.k1} ${x.k2}`); }], end: (a, b, x) => x.k1 && !x.k2 },
  { q: 45441, t: "緑狩の爪：いなくなっても、マッハファイターは残る", A: { battle: ["緑狩の爪"], hand: [DR] }, B: { battle: [J] }, go: ["put ボルシャック", "b:kill 緑狩", (x) => { const S = x.A.S(), id = x.find(x.A, DR, ["battle"]); x.k2 = mf(x, id); }], end: (a, b, x) => !!x.k2 },
  { q: 45437, t: "ハイパー・ザ・ジョニー：4体タップしても1コスト", opt: PM, A: { battle: [J, AG, DR, "エメラルド・クーラー"], hand: ["ハイパー・ザ・ジョニー"], mana: X(3, F) }, go: ["use ハイパー・ザ"], a: ["＝" + J, "＝" + AG, "＝" + DR, "＝エメラルド・クーラー"], end: (a, b, x) => paid(x, 1), v: 1 },
  { q: 45436, t: "ジョラゴン：ヤッタレマンを戻しても、その軽減も使える（7−1−1＝5）", opt: PM, A: { battle: ["ヤッタレマン"], hand: ["ジョット・ガン・ジョラゴン"], mana: X(7, F) }, go: ["use ジョット"], a: ["ヤッタレマン"], end: (a, b, x) => paid(x, 5), v: 1 },
  { q: 45221, t: "カラクリバーシ：引かなければ、呪文も唱えられない", A: { hand: ["芸魔隠狐 カラクリバーシ", LF] }, go: ["put 芸魔"], a: ["no", "=" + LF], end: (a) => a.h.includes(LF) && a.m.length === 0 },
  { q: 45145, t: "文藍月2体：手札から唱えた呪文を、墓地から2回唱えられる", A: { battle: [{ n: HY, hy: 1 }, { n: HY, hy: 1 }], hand: [LF] }, go: ["spell フェアリー"], a: ["/^する$/", "/^する$/"], end: (a) => a.m.length === 3, v: 1 },
  { q: 45144, t: "ハイパー・エントリー：出した文藍月で、もう一度は唱えられない", A: { hand: ["ハイパー・エントリー", HY] }, go: ["spell ハイパー・エントリー"], a: ["Drache"], end: () => true, v: 1 },
  { q: 45117, t: "ハイパー・キャストオフ：超化獣でないクリーチャーを選んだら、バトルしない", A: { battle: [DR], hand: ["ハイパー・キャストオフ"] }, B: { battle: [J] }, go: ["spell ハイパー・キャストオフ"], a: [DR, J], end: (a, b) => b.b.length === 1 },
  { q: 45092, t: "タブラサ：2枚同時にマナへ置いても、裏向きは1枚だけ", A: { battle: ["Dの寺院 タブラサ・チャンタラム"], hand: ["ベートーベン・キューブ"] }, go: ["spell ベートーベン"], a: [F], end: (a, b, x) => { const s = x.A.st(); return s.z.mana.filter((i) => !s.cards[i].up).length === 1; }, v: 1 },
];
