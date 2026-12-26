// 残り：コストと使い方（14）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const SN = "西南の超人", LF = "フェアリー・ライフ", BL = "“轟轟轟”ブランド", ZJ = "煌メク聖戦 絶十", CZ = "龍装艦 チェンジザ／六奇怪の四 〜土を割る逆瀧〜", CV = "不夜城艦 クランヴィア", OR = "オラマッハ・ザ・ジョニー";
const alts = (n, z = "hand") => opt(n, z);
export default [
  { q: 33611, t: "飴の女王 スイート：マナに置いたツインパクトは、どちらかのコストを選ぶ（クリーチャー側8）", A: { hand: ["飴の女王 スイート"], deck: ["遣宮使 ネオンクス／ネオ・ブレイン", F, F] }, B: { battle: ["龍覇 ザ＝デッドマン", "カエルB ジャック"] }, go: ["sum 飴の女王"], a: [], end: () => true, v: 1 },
  { q: 33427, t: "キリフダッシュのコストを、ザ＝デッドマンの5色払いに置き換えられない", opt: PM, A: { battle: ["龍覇 ザ＝デッドマン", DR], hand: ["勝熱龍 モモキング"], mana: ["ホーリー・スパーク", CB, DH, DR, LF] }, go: ["atk ボルシャック"], a: ["/^召喚/"], end: () => true, v: 1 },
  { q: 33425, t: "リツイーギョ：トリプル・リバイブの3体目はマナゾーンへ", A: { hand: ["復活のトリプル・リバイブ"], grave: ["ヤッタレマン", "ドゥリンリ", "一番隊 クリスタ"].map((n, i) => ["ヤッタレマン", "一番隊 ルグンドド", "一番隊 クリスタ"][i]) }, B: { battle: ["リツイーギョ ＃桜 ＃満開"] }, go: ["spell 復活の"], a: ["ヤッタレ+ルグンドド+クリスタ"], end: (a) => a.b.length === 2 && a.m.length === 1, v: 1 },
  { q: 33403, t: "コストなしの召喚では、ギャラクシールドは使えない", A: { hand: ["「正義帝」"] }, go: ["put 「正義帝」"], end: (a) => has(a.b, "正義帝") && a.s.length === 5, v: 1 },
  { q: 33399, t: "召喚できない時、シールドのギャラクシールドは残る", A: { shield: [{ n: "「正義帝」", up: 1 }, F] }, B: { battle: [{ n: "時の革命 ミラダンテ", under: [F] }], shield: 0 }, go: ["end", "b:end"], end: (a) => a.s.length === 2 && a.b.length === 0, v: 1 },
  { q: 33402, t: "ザハ・エルハがいる時、ギャラクシールドの呪文は唱えた後もシールドに残る", A: { battle: ["極幻空 ザハ・エルハ"], shield: [{ n: "団・鎧・鉄・壁", up: 1 }, F] }, go: ["end", "b:end"], end: (a) => a.s.some((n) => n.includes("団・鎧")), v: 1 },
  { q: 32406, t: "ギガタック・ハイパー・トラップ：セイバーで代わりに破壊されたクリーチャーは墓地のまま", A: { hand: ["ハイパー・ギガタック／ギガタック・ハイパー・トラップ"] }, B: { battle: [SN, SN] }, go: ["spell ハイパー・ギガ"], end: () => true, v: 1 },
  { q: 32347, t: "カエルB ジャック：召喚酔いのクリーチャーもタップして軽減できる", opt: PM, A: { battle: [{ n: "カエルB ジャック", sick: 1 }], hand: [CB], mana: X(4, CA) }, go: [(x) => { const S = x.A.S(), id = x.find(x.A, CB, ["hand"]); x.r = S.redsFor(id, "spell").length; }, "use サイバー"], a: ["/3枚まとめて/"], end: (a, b, x) => x.r > 0, v: 1 },
  { q: 32027, t: "ドンドン水撒くナウ：マナにクリーチャーがないと、相手のクリーチャーを戻せない", A: { hand: ["ドンドン水撒くナウ"], deck: [CB, CB, CB] }, B: { battle: [J] }, go: ["spell ドンドン"], end: (a, b) => has(b.b, J) && a.h.length === 0, v: 1 },
  { q: 31996, t: "ドッカンデイヤー：手札3枚を捨てて、GR召喚を3回", A: { hand: ["MEGATOON・ドッカンデイヤー", F, F, F], gr: 0 }, go: ["sum MEGATOON"], end: () => true, v: 1 },
  { q: 31937, t: "大当たり！もう一本：「出た時」が2度トリガーする", A: { hand: ["凶鬼90号 ゾレーゴ／「大当たり!もう一本!!」", "龍装艦 ゴクガ・ロイザー"] }, go: ["spell 凶鬼90号", "put 龍装艦"], end: (a) => a.h.length === 4, v: 1 },
  { q: 31890, t: "バロム砲：闇と水の多色はマナに残る", A: { hand: ["悪魔神バロム／バロム砲"], mana: [CA, LF, DH] }, go: ["spell 悪魔神バロム"], end: (a) => a.m.length === 2 && has(a.g, LF), v: 1 },
  { q: 31888, t: "クロス・NEXがいても、コスト4以下を効果で出せる", A: { battle: ["ボルシャック・クロス・NEX"], hand: [J, "ヤッタレマン"] }, go: ["put " + J, ban("A", "ヤッタレマン", "creature")], end: (a, b, x) => has(a.b, J) && !!x.ban, v: 1 },
  { q: 31881, t: "クランヴィア：無色の呪文は、マナに無色があっても唱えられない", A: { battle: [{ n: CV, under: ["ゼロ・ルピア"].map(() => "MAXジョーカーズ") }], mana: ["ジョット・ガン・ジョラゴン"] }, go: ["atk 不夜城艦"], a: ["MAXジョ"], end: (a, b) => true, v: 1 },
  { q: 31880, t: "クランヴィア：闇水の多色の呪文は、マナに水があれば唱えられる", A: { battle: [{ n: CV, under: ["ドンドン水撒くナウ"] }], mana: [CB] }, go: ["atk 不夜城艦"], a: ["ドンドン"], end: (a) => a.m.length >= 2, v: 1 },
  { q: 31832, t: "オラマッハ：相手の呪文と同じコストのジョーカーズを捨てると、効果を失う", A: { hand: [DH] }, B: { battle: [OR], hand: ["飴の女王 スイート"] }, go: ["spell " + DH], a: [OR], b: [YES, "飴の女王"], end: (a, b) => has(b.b, OR) && b.h.length === 0 && has(a.g, DH), v: 1 },
  { q: 31819, t: "メガロ・デストロイト：ターンの終わりに出たマフィ・ギャングでも−1000", A: { battle: ["メガロ・デストロイト", "メガロ・デストロイト"], grave: ["堕魔 ドゥスン", "堕魔 ドゥスン"] }, B: { battle: ["ヤッタレマン"] }, go: ["end"], a: ["ドゥスン", "ドゥスン"], end: (a, b) => b.b.length === 0 && has(a.b, "ドゥスン", 2), v: 1 },
  { q: 31805, t: "スチームオクトパンク：水8枚のうち多色4枚で、両方のマナ武装を使える", A: { hand: ["スチームオクトパンク"], mana: X(4, CA).concat(X(4, CB)) }, B: { battle: [J], hand: 2 }, go: ["sum スチーム"], a: ["相:" + J], end: (a, b) => a.h.length === 8 && b.h.length === 8 && b.b.length === 0, v: 1 },
  { q: 31796, t: "ウォーター・イン・ザ・ダーク：コスト7以下の呪文でないなら山札の上に残る", A: { hand: ["ウォーター・イン・ザ・ダーク"], deck: X(4, J) }, go: ["spell ウォーター"], end: (a) => a.d.length === 4, v: 1 },
  { q: 31764, t: "マツぽっくん：召喚はできないが、ミノまじかるで出せる", A: { battle: ["最強虫 ナゾまる"], hand: ["マツぽっくん"], mana: ["マツぽっくん", F, F, F] }, go: [ban("A", "マツぽっくん", "creature"), "use マツぽっくん", "end", "b:end"], a: [YES, "マツぽっくん"], end: (a) => has(a.b, "マツぽっくん") && has(a.h, "マツぽっくん"), v: 1 },
  { q: 31762, t: "ジョラゴン：ザブンプルを戻して召喚すれば、アンタップで出る", opt: PM, A: { battle: ["波乗りザブンプル"], hand: ["ジョット・ガン・ジョラゴン"], mana: X(6, CA) }, go: ["use ジョット"], a: ["ザブンプル"], end: () => true, v: 1 },
  { q: 31761, t: "ゴゴゴ・Go1・ナックル：手札がなくても破壊できる", A: { hand: ["ゴゴゴ・Go1・ナックル"] }, B: { battle: [J] }, go: ["spell ゴゴゴ"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 31756, t: "ネオンクス：山札の上のブレインを唱えたら、もう一度使える", A: { hand: ["遣宮使 ネオンクス／ネオ・ブレイン"], deck: [CB, CB, J, J, J, J, J, J, J, J] }, go: ["sum 遣宮使"], a: [CB, "/3枚まとめて/", CB], end: (a) => has(a.g, J) && has(a.g, CB), v: 1 },
  { q: 31747, t: "絶十：シールドに2枚置いた後の光のカードは6少ない", opt: PM, A: { battle: [ZJ], hand: ["ヘブンズ・ゲート"], shield: 5, mana: 3 }, go: [(x) => x.fx(x.A, [{ k: "top", n: 2, to: "shield", up: false, tap: false, may: false }]), (x) => { const S = x.A.S(), id = x.find(x.A, "ヘブンズ", ["hand"]); x.r = S.redsFor(id, "spell").reduce((a, r) => a + (r.red || 0), 0); x.log.push("K 軽減 " + JSON.stringify(S.redsFor(id, "spell").map((r) => [r.label, r.red]))); }], end: (a, b, x) => x.r === 21 /* 盤面を作る時の5枚＋2枚 */, v: 1 },
  { q: 31743, t: "チェンジザ：出る前にコスト5以下の呪文を捨てていたら、次に捨てても唱えられない", A: { hand: ["ゴゴゴ・Go1・ナックル", CB, CZ, CB] }, go: ["spell ゴゴゴ", "sum 龍装艦"], a: [CB, CB], end: (a) => a.g.filter((n) => n.includes(CB)).length === 2 && a.h.length === 2, v: 1 },
  { q: 31739, t: "終焉の開闢：唱えている自分自身は手札に戻せない", A: { hand: ["龍装鬼 オブザ08号／終焉の開闢"], deck: X(5, CB) }, go: ["spell 龍装鬼"], a: ["オブザ"], end: (a) => a.h.length === 0 && has(a.g, "オブザ"), v: 1 },
  { q: 31738, t: "墓地の轟轟轟ブランドは、マスターG・G・Gでは召喚できない", A: { grave: [BL], hand: 0, battle: ["暗黒鎧 ザロスト"] }, go: [alts(BL, "grave")], end: (a, b, x) => !x.alt.some((t) => /G・G・G|支払わず/.test(t)), v: 1 },
  { q: 31733, t: "ドゥスン：1枚目の呪文の後に出たら、2枚目は多くならない", opt: PM, A: { hand: [LF, LF], mana: X(6, LF) }, B: { hand: ["堕魔 ドゥスン"] }, go: ["use フェアリー", "b:put 堕魔", "use フェアリー"], end: (a) => tp(a) === 4, v: 1 },
];
