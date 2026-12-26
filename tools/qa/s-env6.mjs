// 環境デッキのカード：封印・禁断
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const KD = "禁断英雄 モモキングダムX", JO = "未来王龍 モモキングJO", GA = "流星のガイアッシュ・カイザー", und = (x, P, n) => { const s = x[P].st(), i = s.z.battle.find((y) => s.cards[y].n === n); return i == null ? -1 : (s.cards[i].under || []).length; };
const BR = (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, only: [x.find(x.A, KD, ["battle"])] }]);
export default [
  { q: 49089, t: "相手が自分の魔導具呪文を唱えても、新世壊の下に置ける", A: { hand: ["嵐神 ミヅハノクエビコ"] }, B: { battle: ["卍 新世壊 卍"], deck: ["堕呪 ウキドゥ", F, F, F, F, F, F] }, go: ["put ミヅハノ"], a: ["ウキドゥ"], b: ["/^(する|はい|使う|置く)/"], end: (a, b, x) => und(x, "B", "卍 新世壊 卍") === 1 },
  { q: 48751, t: "D・D・Dでアプルを倒してから、墓地のS級侵略", A: { battle: ["轟速 ジャ・レッド"], hand: ["轟く邪道 レッドゾーン"], grave: ["禁断の超轟速 バイオレットゾーン"], mana: X(4, "ハッター・ルピア") }, B: { battle: ["若き大長老 アプル"] }, go: ["atk ジャ・レッド"], a: ["/^召喚する$/", "/重ねずに出す/", "=/先に処理する$/", "=" + "ハッター+ハッター+ハッター+ハッター", "=/^この効果を処理する$/", "=/^侵略する$/"], end: (a, b) => a.b.some((y) => y.includes("バイオレットゾーン") && y.includes("ジャ・レッド")) },
  { q: 48152, t: "髑髏魔城を下に置くと、封印は墓地へ", A: { battle: [{ n: "創世竜 Drache der'Zen", under: [F] }], hand: ["覇王の頭蓋 髑髏魔城"] }, go: ["put 髑髏魔城"], a: ["髑髏魔城", "=髑髏魔城", "=Drache"], end: (a, b, x) => und(x, "A", "創世竜 Drache der'Zen") === 2 && a.g.length === 7 },
  { q: 45471, t: "エルボロム・ハッピー：6枚なくても攻撃できる", A: { battle: ["喜びの夜 エルボロム・ハッピー", { n: KD, under: [JO] }] }, go: ["atk モモキングダムX"], end: (a, b) => b.s.length === 2 },
  { q: 45471, t: "エルボロム・ハッピー：相手に選ばれるようになる", A: { battle: ["喜びの夜 エルボロム・ハッピー", { n: KD, under: [JO] }] }, go: ["b:kill モモキングダムX"], end: (a) => has(a.g, KD) && has(a.b, JO) },
  { q: 45471, t: "モモキングダムX：6枚なければ攻撃できず選ばれない", A: { battle: [{ n: KD, under: [JO] }] }, go: ["atk モモキングダムX", "b:kill モモキングダムX"], end: (a, b) => b.s.length === 5 && a.g.length === 0 },
  { q: 44668, t: "禁断解放でガイアッシュを封印したら、出たターンに攻撃できる", A: { battle: [{ n: "禁断 ～封印されしX～", seal: [F], st: { kndn: 1 } }], hand: ["絶速 ザ・ヒート"] }, B: { battle: [GA] }, go: ["put ザ・ヒート", "atk ザ・ヒート"], end: (a, b) => b.s.length === 4 && b.b[0].includes("[封]") },
  { q: 43874, t: "モモキングダムXの禁断スター進化が先（ニンギョは適用されない）", A: { battle: [{ n: KD, under: [JO] }], hand: ["竹馬の超人／テイクバック・チャージャー"] }, B: { battle: ["星空に浮かぶニンギョ"] }, go: ["spell 竹馬"], a: ["モモキングダムX"], end: (a) => has(a.m, KD) && has(a.b, JO) },
  { q: 41661, t: "進化して戻った前のターンのJOは、ガイアッシュがいても攻撃できる", A: { battle: [JO], hand: ["禁断のモモキングダム"] }, B: { battle: [GA] }, go: ["atk モモキングJO", "atk モモキングJO"], a: ["禁断のモモキングダム", "/^はい$/", "=/^いいえ$/"], end: (a, b) => b.s.length === 1 && has(a.g, "禁断のモモキングダム") && a.b[0].startsWith("↷") },
  { q: 41561, t: "ゲンムが離れる前に出たヴィオラでは誘発しない（1回だけ）", A: { battle: [{ n: KD, under: [F] }], hand: ["ヴィオラの黒像"], grave: [JO] }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: ["put ヴィオラ"], a: ["ゲンム", "モモキングJO", "/^(する|はい|置く)/", "/^(する|はい|置く)/"], end: (a, b, x) => und(x, "A", KD) === 2 && has(a.b, JO) },
  { q: 41471, t: "Q.Q.QX：山札を見られないので、下に置けない", A: { hand: [KD], deck: X(9, JO) }, B: { battle: ["Q.Q.QX.／終葬 5.S.D."] }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 0 },
  { q: 41471, t: "Q.Q.QX：他のレクスターズが出た時は、裏向きのまま下に置く", A: { battle: [KD], hand: [JO], deck: X(9, JO) }, B: { battle: ["Q.Q.QX.／終葬 5.S.D."] }, go: ["put モモキングJO"], a: ["/^(する|はい|置く)/"], end: (a, b, x) => und(x, "A", KD) === 1 },
  { q: 41423, t: "曲通風：1枚目だけ表向き（レクスターズでない）", A: { hand: [KD], deck: [F, ...X(9, JO)] }, B: { battle: ["飛ベル津バサ「曲通風」"] }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 0 },
  { q: 41423, t: "曲通風：1枚目がレクスターズなら置ける", A: { hand: [KD], deck: X(9, JO) }, B: { battle: ["飛ベル津バサ「曲通風」"] }, go: ["put モモキングダムX"], a: ["モモキングJO"], end: (a, b, x) => und(x, "A", KD) === 1 },
  { q: 41063, t: "タマシードのレクスターズでも、下に置ける", A: { battle: [KD], hand: ["ヨウガン竜鬼の封"] }, go: ["put ヨウガン"], a: ["/^(する|はい|置く)/"], end: (a, b, x) => und(x, "A", KD) === 1 },
  { q: 41062, t: "出た時：タマシードのレクスターズを下に置く", A: { hand: [KD], deck: [F, "ヨウガン竜鬼の封", JO, F] }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 1 && a.b.some((y) => y.includes("{ヨウガン")) },
  { q: 40590, t: "JOの攻撃する時に、モモキングダムXは重ねられない", A: { battle: [JO], hand: [KD] }, go: ["atk モモキングJO"], a: ["モモキングダムX"], end: (a) => has(a.h, KD) },
  { q: 40525, t: "このターンに下に置いたカードが残ったら、マッハファイターが使える", A: { battle: [KD], hand: ["時空の庭園"], mana: ["超神龍バイラス・カースド"] }, B: { battle: [F] }, go: ["spell 時空の庭園", BR, "atk バイラス > 予言者"], a: [KD, "=バイラス"], end: (a, b) => has(b.g, F) },
  { q: 40524, t: "下から残ったカードは「出た」ではない（ジャストダイバーなし・選ばれる）", A: { battle: [KD], hand: ["時空の庭園"], mana: ["禁断竜王 Vol-Val-8"] }, go: ["spell 時空の庭園", BR, "b:kill Vol-Val"], a: [KD, "=Vol-Val"], end: (a) => has(a.g, "Vol-Val") },
  { q: 40265, t: "旅路：アタック・チャンスは2枚宣言、残っていれば2枚目は手札に残る", A: { battle: ["禁断竜王 Vol-Val-8"], hand: X(2, "禁断竜秘伝エターナルプレミアムズ"), mana: [F] }, B: { battle: ["ジョギラゴン＆ジョニー 〜Jの旅路〜"] }, go: ["atk Vol-Val"], a: ["/^唱える$/", "=/^唱える$/", "=自分のマナゾーン"], end: (a) => has(a.h, "禁断竜秘伝") && has(a.g, "禁断竜秘伝") },
  { q: 40211, t: "モモキングRXの出た時に、モモキングダムXは重ねられない", A: { hand: ["王来英雄 モモキングRX", F, KD] }, go: ["put モモキングRX"], a: [F, "モモキングダムX"], end: (a) => has(a.h, KD) },
  { q: 40210, t: "寄成ギョウ：相手のカードは下に置けない", A: { hand: [KD], deck: X(9, JO) }, B: { battle: ["The邪悪 寄成ギョウ"], deck: X(9, JO) }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 0 && b.b.length === 1 },
  { q: 40209, t: "レクスターズがいなければ、下は0枚で残る", A: { hand: [KD] }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 0 },
  { q: 40206, t: "2枚まとめて入って7枚になっても、6枚になった時は働く", A: { battle: [{ n: KD, under: X(4, JO) }], hand: ["時空工兵タイムチェンジャー"], deck: X(9, JO) }, B: { battle: [F] }, go: ["put タイムチェンジャー"], a: ["モモキングダムX", JO + "+" + JO], end: (a, b, x) => und(x, "A", KD) === 6 && b.b.length === 0 },
  { q: 40203, t: "7枚から6枚になった時も働く", A: { battle: [{ n: KD, under: X(6, JO) }], hand: ["龍脈術 落城の計"] }, B: { battle: [F] }, go: ["spell 落城の計"], a: ["/下|モモキングダムX/", "モモキングJO"], end: (a, b, x) => und(x, "A", KD) === 5 && b.b.length === 0 },
  { q: 40200, t: "Jチェンジで出ても、出た時が働く", A: { battle: ["タイク・タイソンズ"], mana: [KD, F, F, F], deck: X(9, JO) }, go: ["atk タイク"], a: ["/^入れ替える$/", "モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 1 },
  { q: 40199, t: "山札から下に置いたRXのシンカパワーは働かない", A: { hand: [KD], deck: X(9, "王来英雄 モモキングRX") }, go: ["put モモキングダムX"], end: (a, b, x) => und(x, "A", KD) === 1 && !/シンカパワー/.test(a.L.join()) },
];
