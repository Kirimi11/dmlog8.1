// 残り：コストと使い方（12）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const GE = "∞龍 ゲンムエンペラー", MU = "夢幻の無", DC = "氷結龍 ダイヤモンド・クレバス", KK = "「敬虔なる警官」", PB = "我怒の鎖 パンサーベア", OY = "鬼槍の一撃", SN = "西南の超人";
export default [
  { q: 39538, t: "ササゲールで破壊したゲンシャコを、パギャラダイダで墓地から出せる", opt: PM, A: { battle: ["黙示 ゲンシャコ-1"], hand: ["滅将連結 パギャラダイダ"], mana: ["予言者クルト", ...X(7, CA)] }, go: ["use 滅将"], a: ["/ササゲール/", "ゲンシャコ"], end: (a) => has(a.b, "ゲンシャコ") && has(a.b, "パギャラ"), v: 1 },
  { q: 39431, t: "敬虔なる警官：1体も戻せなくても、相手はコスト2以下を召喚できない", opt: PM, A: { hand: [KK], mana: X(4, CA) }, B: { hand: ["凶戦士ブレイズ・クロー"] }, go: ["use 「敬虔", "end", ban("B", "ブレイズ・クロー", "creature")], a: ["/ギャラクシールド/"], end: (a, b, x) => !!x.ban, v: 1 },
  { q: 39430, t: "零分後の世界：∞を捨てて∞を選んだら、ほかは戻せない", A: { hand: ["零分後の世界", GE] }, B: { battle: [GE, F] }, go: ["spell 零分後"], a: [GE, GE + "+" + F], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 39423, t: "魔王と天使のサイン：クリーチャー側が水のウォズレックは出せない", A: { hand: ["魔王と天使のサイン"], grave: ["サイバー・K・ウォズレック／ウォズレックの審問"] }, go: ["spell 魔王と天使"], a: ["ウォズレック"], end: (a) => no(a.b, "ウォズレック"), v: 1 },
  { q: 39394, t: "夢幻の無：新時代の福音がいても、相手がとばせば次は自分のターン", A: { hand: [MU] }, B: { battle: ["「新時代の福音」"] }, go: ["spell " + MU, "end", (x) => { x.log.push("K 番 " + x.A.S().vsTurnRef.current); x.tn = x.A.S().vsTurnRef.current; }], b: ["とばす"], end: (a, b, x) => x.tn === "me", v: 1 },
  { q: 39140, t: "夢幻の無2回：2ターンとばされる", A: { hand: [MU, MU], shield: 5 }, go: ["spell " + MU, "spell " + MU, "end", "end", (x) => { x.tn = x.A.S().vsTurnRef.current; x.log.push("K 番 " + x.tn); }], b: ["とばす", "とばす"], end: (a, b, x) => x.tn === "me", v: 1 },
  { q: 39081, t: "Q.E.D.：ムゲンクライムのコストは、支払わないといけない", A: { battle: ["龍素王 Q.E.D."], grave: [MU] }, go: [opt(MU, "grave")], end: (a, b, x) => !x.alt.length, v: 1 },
  { q: 39076, t: "それはラグナロク：シールド・プラスされていたカードも数える", A: { hand: ["煌メク聖戦 絶十", "黙示録、それはラグナロク"], shield: 3 }, go: ["put 煌メク", "spell 黙示録"], a: ["~1", "/決定|全部|すべて/"], end: (a) => a.s.length === 4, v: 1 },
  { q: 38667, t: "「みんな一緒に応援してね！」：手札0でも唱えて、1体破壊できる", A: { hand: ["応援妖精エール／「みんな一緒に応援してね！」"] }, B: { battle: [F, J] }, go: [(x) => x.A.S().useAny(x.find(x.A, "応援妖精", ["hand"]))], a: ["/唱える/", F], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 38661, t: "轟破の決断：ハナコの後なら、プリプリズンの革命0を使える", A: { hand: ["生命と大地と轟破の決断", "ヤッタレマン"], mana: ["プリプリズン", "花美師ハナコ"], shield: 1 }, go: ["spell 生命と"], a: ["コスト5以下", "コスト5以下", "ハナコ", "プリプリズン", "花美師ハナコ", "プリプリズン", "ヤッタレマン", "ヤッタレマン"], end: (a) => has(a.b, "ヤッタレ"), v: 1 },
  { q: 38647, t: "エンドレス・フローズン：もうタップされていたカードもアンタップしない", A: { hand: ["エンドレス・フローズン・カーニバル"] }, B: { battle: [{ n: J, tap: 1 }], mana: [{ n: J, tap: 1 }, J] }, go: ["spell エンドレス", "end"], end: (a, b) => b.b[0].startsWith("↷") && tp(b) === 2, v: 1 },
  { q: 34383, t: "チャラ・ルピア2体とコッコ・ルピア：NEXは2コスト", opt: PM, A: { battle: ["チャラ・ルピア", "チャラ・ルピア", "コッコ・ルピア"], hand: ["ボルシャック・NEX"], mana: ["ボルシャック・ドラゴン", ...X(6, CA)] }, go: ["use ボルシャック・NEX"], end: (a) => tp(a) === 2 && has(a.b, "NEX"), v: 1 },
  { q: 34331, t: "イッツ・ショータイム：相手がゲンムを出しても、ゲンムを召喚できる", A: { hand: ["イッツ・ショータイム", GE] }, B: { hand: [GE] }, go: ["spell イッツ"], a: [GE], b: [GE], end: (a, b) => has(a.b, "ゲンム") && has(b.b, "ゲンム"), v: 1 },
  { q: 34256, t: "ライジン天：父なる大地で、マナに置くのは持ち主・出すのは唱えた側が選ぶ", A: { hand: ["父なる大地"], shield: 3 }, B: { battle: ["「迅雷」の鬼 ライジン天", F], mana: [J, DR], shield: 3 }, go: ["spell 父なる"], a: [DR], b: [F], end: (a, b) => has(b.b, "ライジン") && has(b.b, DR) && b.m.length === 2, v: 1 },
  { q: 34249, t: "パンサーベア：出る前に唱えた呪文も数える", A: { hand: [DH, F] }, B: { battle: ["インフェル龍樹"], mana: [PB] }, go: ["spell " + DH, ban("A", F, "creature")], a: ["インフェル"], b: [PB], end: (a, b, x) => has(b.b, "パンサー") && !!x.ban, v: 1 },
  { q: 34247, t: "パンサーベア：効果で出したザロストは召喚に数えない", A: { battle: [F], hand: [F] }, B: { battle: [PB], grave: ["暗黒鎧 ザロスト"], hand: [J] }, go: ["end", (x) => 0], b: [YES], end: () => true },
  { q: 34247.1, t: "パンサーベア：ザロストを出した後も召喚できる", A: { grave: ["暗黒鎧 ザロスト"], hand: [J] }, B: { battle: [PB] }, go: ["end", "b:end", ban("A", J, "creature")], a: [F], end: (a, b, x) => has(a.b, "ザロスト") && !x.ban, v: 1 },
  { q: 34240, t: "ヤッタレマンがいても、キリフダッシュ0は0のまま", opt: PM, A: { battle: ["ヤッタレマン", DR], hand: ["キタカゼマンA"], mana: X(2, CA) }, go: ["atk ボルシャック"], a: ["/^召喚/"], end: (a) => has(a.b, "キタカゼ") && tp(a) === 0, v: 1 },
  { q: 34231, t: "エナジー・フレイム：シールド0でも2枚引く", A: { hand: ["エナジー・フレイム"], shield: 0 }, go: ["spell エナジー"], a: ["/2枚まとめて/"], end: (a) => a.h.length === 2, v: 1 },
  { q: 34215, t: "鬼槍の一撃（鬼タイム）：セイバーは使えず2体とも破壊", A: { hand: [OY], shield: 3 }, B: { battle: [SN, SN], shield: 3 }, go: ["spell " + OY], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 34212, t: "鬼槍の一撃（鬼タイム）：エスケープは使えない", A: { hand: [OY], shield: 3 }, B: { battle: [LL], shield: 3 }, go: ["spell " + OY], end: (a, b) => b.b.length === 0 && b.s.length === 3, v: 1 },
  { q: 34213, t: "鬼槍の一撃：後でシールドが減っても、鬼タイムは発動しない", A: { battle: [DR], hand: [OY], shield: 3 }, B: { battle: [LL], shield: 4 }, go: ["spell " + OY, "atk ボルシャック", "kill " + LL], end: (a, b) => has(b.b, LL), v: 1 },
  { q: 38564, t: "カエルB ジャック2体：軽減は重ならない", opt: PM, A: { battle: ["カエルB ジャック", "カエルB ジャック", F], hand: [CB], mana: X(4, CA) }, go: [(x) => { const r = x.A.S().redsFor(x.find(x.A, CB, ["hand"]), "spell"); (x.kr = r.filter((y) => /カエルB/.test(y.label)).length), x.log.push("K " + r.map((y) => y.key + ":" + y.label).join(" | ")); }], end: (a, b, x) => x.kr === 1, v: 1 },
  { q: 39108, t: "ニャガ：マナゾーンからキリフダッシュで召喚できる", opt: PM, A: { battle: [DR], mana: ["にゃがぐつを履いたニャガ", CA, CA, CA] }, go: ["atk ボルシャック"], a: ["/^召喚/"], end: (a) => has(a.b, "ニャガ"), v: 1 },
  { q: 38686, t: "クレバスがシールドになったら、下のカードも新しいシールドになる", A: { hand: ["龍装の悟り 天命／ヘブン・デ・エンドレーサ"] }, B: { battle: [{ n: DC, under: [F, J] }] }, go: [(x) => x.A.S().useAny(x.find(x.A, "龍装の悟り", ["hand"]))], a: ["/^唱えるコスト/", "クレバス"], end: (a, b) => b.s.length === 8 && b.h.length === 0, v: 1 },
  { q: 38683, t: "クレバスが超次元ゾーンに置かれたら、下のカードをすべて手札に加える", A: { hand: ["怒流牙忍法 次元隠しの術"] }, B: { battle: [{ n: DC, under: [F, J] }] }, go: ["spell 怒流牙"], a: ["クレバス"], end: (a, b) => b.h.length === 2 && b.b.length === 0, v: 1 },
  { q: 34333, t: "炎乱と水幻の裁：セイバーで1体残っても、2枚引ける", A: { hand: ["炎乱と水幻の裁"] }, B: { battle: [SN, SN] }, go: ["spell 炎乱"], a: [YES], end: (a, b) => a.h.length === 2 && b.b.length === 1, v: 1 },
];
