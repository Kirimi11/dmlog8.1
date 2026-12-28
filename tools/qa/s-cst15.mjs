// 残り：コストと使い方（15）日付のある質問の終わり
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const LF = "フェアリー・ライフ", DB = "無限合体 ダンダルダBB", GR = "龍装艦 ゴクガ・ロイザー", JO = "ジョット・ガン・ジョラゴン", PJ = "スゴ腕プロジューサー／りんご娘はさんにんっ娘", OB = "隻眼ノ裁キ", GV = "天風のゲイル・ヴェスパー", RM = "赤攻銀 サハラン／レッド・マジック", BD = "“罰怒”ブランド";
const reds = (n) => (x) => { const S = x.A.S(), id = x.find(x.A, n, ["hand"]); x.r = S.redsFor(id, /呪文/.test(x.A.st().cards[id].c.t) ? "spell" : "creature"); x.log.push("K 軽減 " + JSON.stringify(x.r.map((r) => [r.label, r.red, r.on]))); };
const use = (n) => (x) => x.A.S().useAny(x.find(x.A, n, ["hand"]));
export default [
  { q: 33071, t: "オラオラ・スラッシュ：唱えた後に出たクリーチャーは、プレイヤーを攻撃できる", A: { hand: ["バーンメア・ザ・シルバー／オラオラ・スラッシュ"], battle: [{ n: J, tap: 1 }] }, B: { hand: [BD], battle: [{ n: F, tap: 0 }] }, go: ["spell バーンメア", "end", "b:put “罰怒”", "b:atk “罰怒”"], a: [], end: (a) => a.s.length === 3, v: 1 },
  { q: 33000, t: "Jトルネードで戻したツインパクトは、クリーチャー側のコスト5だけ", A: { battle: ["ジェイ-SHOCKER", PJ] }, B: { hand: [J, CB] }, go: ["atk ジェイ"], a: ["スゴ腕"], end: (a) => a.h.length === 1, v: 1 },
  { q: 32915, t: "ダンダルダBBとブロッケン・ヴォーン：唱えた呪文を、マナか山札の下か選べる", A: { battle: [DB, "ブロッケン・ヴォーン", JO], hand: [CB] }, go: ["atk 無限合体"], a: ["ジョット", CB, "/3枚まとめて/", "マナゾーン（"], end: (a) => has(a.m, CB), v: 1 },
  { q: 32907, t: "ダンダルダBBで唱えたチャージャーは、マナゾーンへ", A: { battle: [DB, JO], hand: ["スペルブック・チャージャー"] }, go: ["atk 無限合体"], a: ["ジョット", "スペルブック"], end: (a) => has(a.m, "スペルブック"), v: 1 },
  { q: 32904, t: "ダンダルダBBで唱えた呪文は、フェニクジャーラでもう一度唱えられない", A: { battle: [DB, JO, "無限杖 フェニクジャーラ"], hand: [LF] }, go: ["atk 無限合体"], a: ["ジョット", LF, YES], end: (a) => a.m.length === 1 && a.d.some((n) => n.includes(LF)), v: 1 },
  { q: 32477, t: "ヒラメキ・プログラム：自分のクリーチャーがいなければ何も出ない", A: { hand: ["ヒラメキ・プログラム"], deck: [J, F, J] }, go: ["spell ヒラメキ"], end: (a) => a.b.length === 0 && a.d.length === 3, v: 1 },
  { q: 32450, t: "バングリッドX7：マナのミッツァイルを召喚する時、バングリッドX7を破壊しても召喚できる", opt: PM, A: { battle: ["バングリッドX7", F, F, F], mana: ["BAKUOOON・ミッツァイル", DR, DR, DR] }, go: ["zuse BAKU"], a: [["バングリッド", F, F, F].join("+")], end: (a) => has(a.b, "ミッツァイル"), v: 1 },
  { q: 32449, t: "レッド・マジック：後から出たクリーチャーは、スピードアタッカーにならない", A: { hand: [RM, J], battle: [{ n: F, sick: 1 }] }, go: ["spell 赤攻銀", "put " + J, "atk " + J], end: (a, b) => b.s.length === 5 && has(a.b, "↷", 0), v: 1 },
  { q: 32417, t: "ゴクガ・ロイザーとインテリエイル：魔天降臨の処理が止まらない", A: { battle: [GR, "最高学府 インテリエイル"], hand: ["魔天降臨", LF], mana: [CB, F] }, go: ["spell 魔天"], a: ["/3枚まとめて/"], end: () => true, v: 1 },
  { q: 31712, t: "アミダナスカ：コストはシールドの数（6）まで", A: { battle: ["超運命 アミダナスカ"], hand: [OB], shield: 6, deck: ["「絶対の楯騎士」", F] }, B: { battle: [J] }, go: ["spell 隻眼"], a: [J], end: (a) => no(a.b, "絶対の楯騎士"), v: 1 },
  { q: 31710, t: "ゴクガ・ロイザー2体：手札から唱えると合計3回", A: { battle: [GR, GR], hand: [LF] }, go: ["spell フェアリー"], a: [LF, LF, LF, YES, YES], end: (a) => a.m.length === 3, v: 1 },
  { q: 31703, t: "ボントボルト：相手のクリーチャーも数える", opt: PM, A: { battle: [F, F], hand: ["ボントボルト"], mana: X(8, LF) }, B: { battle: [J, J] }, go: ["use ボントボルト"], end: (a) => has(a.b, "ボントボルト") && tp(a) === 8, v: 1 },
  { q: 31693, t: "ジョラゴン：ジョーカーズ7体を戻して、コスト0で召喚", opt: PM, A: { battle: X(7, "SMAPON"), hand: [JO] }, go: ["use ジョット"], a: [X(7, "SMAPON").join("+")], end: (a) => has(a.b, "ジョラゴン") && a.h.length === 7, v: 1 },
  { q: 31643, t: "サッヴァークDG：ターンの終わりに裁きの紋章で3枚になれば、最後の能力も使える", A: { battle: ["サッヴァークDG"], hand: [OB, "煌龍 サッヴァーク"], shield: [{ n: F, up: 1 }, { n: F, up: 1 }, J] }, B: { battle: [J] }, go: ["end"], a: [OB, J, "シールド2", YES, "煌龍"], end: (a) => has(a.b, "煌龍"), v: 1 },
  { q: 31633, t: "隻眼ノ裁キ：シールドがなければ墓地へ", A: { hand: [OB], shield: 0 }, B: { battle: [J] }, go: ["spell 隻眼"], a: [J], end: (a) => has(a.g, OB), v: 1 },
  { q: 31626, t: "無双と竜機の伝説：同じターンにもう1枚唱えられる", A: { hand: X(2, "無双と竜機の伝説") }, go: ["spell 無双", "spell 無双"], end: (a) => a.g.length === 2, v: 1 },
  { q: 31615, t: "“必駆”蛮触礼亞：B・A・D・Sで捨てたビートジョッキーは出せない", opt: PM, A: { hand: ["“必駆”蛮触礼亞", BD], mana: X(3, DR) }, B: { battle: [J] }, go: ["use “必駆”"], a: ["/B・A・D・S/"], end: (a) => has(a.g, BD) && a.b.length === 0, v: 1 },
  { q: 31605, t: "ゲイル・ヴェスパー：いまのパワーで12000以上を数える", A: { battle: [{ n: "勝熱英雄 モモキング" }, "ボルシャック・ドラゴン"], hand: [GV] }, go: [opt(GV, "hand")], end: (a, b, x) => x.alt.some((t) => t.includes("コスト8")), v: 1 },
  { q: 31604, t: "ゲイル・ヴェスパーがいる時、手札のゲイル・ヴェスパーは1体につき4少ない", opt: PM, A: { battle: [GV], hand: [GV], mana: X(6, LF) }, go: [opt(GV, "hand"), "use 天風"], a: ["/シンパシー/"], end: (a) => has(a.b, GV, 2) && tp(a) === 6, v: 1 },
  { q: 31582, t: "ドルゲーザ：ジャイアント／アースイーターのクリーチャーは1回分", opt: PM, A: { battle: ["剛撃戦攻ドルゲーザ"], hand: ["剛撃戦攻ドルゲーザ"], mana: X(7, CA) }, go: ["use 剛撃"], a: ["/シンパシー/", "no"], end: (a) => tp(a) === 7 && has(a.b, "ドルゲーザ", 2), v: 1 },
  { q: 31576, t: "キング・アルカディアス：コスト0にしたジョラゴンは、破壊される", opt: PM, A: { battle: X(7, "ヤッタレマン"), hand: [JO] }, B: { battle: [{ n: "闇鎧亜キング・アルカディアス", under: [F] }] }, go: ["put " + JO], end: (a) => has(a.g, "ジョラゴン"), v: 1 },
  { q: 31561, t: "ガンブルマン：重ねて出すなら3少なく、3マナで召喚できる", opt: PM, A: { battle: [DR], hand: ["ランド覇車 ガンブルマン"], mana: X(3, DR) }, go: ["use ランド覇車"], a: [DR], end: (a) => has(a.b, "ガンブルマン") && tp(a) === 3, v: 1 },
  { q: 31555, t: "“罰怒”ブランド：火を2体召喚した後のB・A・Dは6少ない", opt: PM, A: { hand: ["凶戦士ブレイズ・クロー", "凶戦士ブレイズ・クロー", BD], mana: X(5, DR) }, go: ["use 凶戦士", "use 凶戦士", "use “罰怒”"], a: ["/B・A・D/"], end: (a) => has(a.b, BD) && tp(a) === 3, v: 1 },
  { q: 31552, t: "“BC” ヒット：手札が3枚なら召喚できない", opt: PM, A: { hand: ["“BC” ヒット", F, F], mana: X(5, DR) }, go: ["use “BC”"], end: (a) => a.b.length === 0, v: 1 },
  { q: 31541, t: "阿修羅ムカデ：キング・アルカディアスに破壊されても、戻すか選べる（やめられる）", A: { hand: ["阿修羅ムカデ"] }, B: { battle: [{ n: "闇鎧亜キング・アルカディアス", under: [F] }, J, J] }, go: ["put 阿修羅"], a: ["ジェニー", "~8", YES, "ジェニー", "no"], end: (a) => has(a.g, "阿修羅"), v: 1 },
  { q: 31539, t: "ジョルジュ・バタイユ：4体いなければ、破壊して召喚できない", A: { battle: [F, F, F], hand: ["ジョルジュ・バタイユ"] }, go: [opt("ジョルジュ", "hand")], end: (a, b, x) => !x.alt.some((t) => /代わりのコスト/.test(t)), v: 1 },
  { q: 31539.1, t: "ジョルジュ・バタイユ：4体いれば召喚できる", A: { battle: X(4, F), hand: ["ジョルジュ・バタイユ"] }, go: [opt("ジョルジュ", "hand")], end: (a, b, x) => x.alt.some((t) => /代わりのコスト/.test(t)), v: 1 },
  { q: 49428, t: "サヴェスヴァーク：表向き3枚なら、煌龍 サッヴァークを1で召喚できる", opt: PM, A: { battle: ["煌風逆夢 サヴェスヴァーク"], hand: ["煌龍 サッヴァーク"], shield: X(3, { n: F, up: 1 }), mana: X(1, "ホーリー・スパーク") }, go: [opt("煌龍", "hand"), "use 煌龍"], a: ["/シンパシー/"], end: (a) => has(a.b, "煌龍") && tp(a) === 1, v: 1 },
  { q: 31632, t: "隻眼ノ裁キ：S・トリガーで唱えた後も、シールドの上に置ける", A: { battle: [J] }, B: { shield: [OB, F] }, go: ["atk ジェニー"], a: [], b: [J], end: (a, b) => b.s.some((n) => n.includes("隻眼")) && has(a.b, "↷" + J), v: 1 },
];
