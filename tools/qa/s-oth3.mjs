// 残り：その他（3）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const DE = "天災 デドダム", SW = "白騎士の精霊ホワイト・ウィズダム", OR = "斬龍電融 オロチリュウセイ", GN = "極悪！獄鬼夜城", MX = "モモキング-MAX", EJ = "鬼ヶ王魔 エンド・ジャオウガ", UM = "アストラルの海幻";
export default [
  { q: 41435, t: "ウシミツ童子：墓地にいる時は「自分のタマシードが出た時」を使えない", A: { grave: ["ウシミツ童子 ＜マルバス.鬼＞"], hand: [UM] }, go: ["put アストラル"], a: [F], end: (a) => a.b.length === 1 && has(a.g, "ウシミツ"), v: 1 },
  { q: 41418, t: "七王無き宮殿：光のクリーチャー側・水の呪文側のツインパクトも捨てさせる", A: { hand: ["七王無き宮殿"] }, B: { hand: ["記憶の精霊ソウルガルド／ダイヤモンド・スラッシュ", "龍装者 バルチュリス", "煌銀河 サヴァクティス／桜風妖精ステップル", DE].slice(3).concat(J) }, go: ["spell 七王"], end: (a, b) => b.h.length === 1 && has(b.h, J), v: 1 },
  { q: 41417, t: "HEAVEN：相手にフウジン天がいたら、何もしない", A: { battle: [J, "白騎士の精霊ホワイト・キッド"], hand: ["白騎士の聖霊王 HEAVEN"] }, B: { battle: ["鬼星の絆 フウジン天＆ライジン天"] }, go: ["put 白騎士の聖霊王"], a: ["HEAVEN", "ホワイト・キッド"], end: (a, b) => has(a.b, J), v: 1 },
  { q: 41279, t: "ボルメテウス・ブラック：永遠リュウセイを破壊しても、タップで出る", A: { hand: ["ボルメテウス・ブラック・ドラゴン"] }, B: { battle: ["永遠のリュウセイ・カイザー"] }, go: ["put ボルメテウス"], end: (a, b) => has(a.b, "↷ボルメテウス") && b.b.length === 0, v: 1 },
  { q: 41181, t: "キンキラ：光でない呪文も戻せる", A: { hand: ["僥倖！キンキラ・シャン・メリー"], grave: [DH] }, go: ["put 僥倖"], a: [DH], end: (a) => has(a.h, DH), v: 1 },
  { q: 41156, t: "正義星帝2体：それぞれ使える", A: { battle: [{ n: "「正義星帝」 ＜ライオネル.Star＞", under: [F] }, { n: "「正義星帝」 ＜ライオネル.Star＞", under: [F] }, F, F], hand: [UM, ...X(2, "「正義星帝」 ＜鬼羅.Star＞")] }, go: ["put アストラル"], a: ["ライオネル", "鬼羅", F, "ライオネル", "鬼羅", F], end: (a) => has(a.b, "鬼羅", 2), v: 1 },
  { q: 41150, t: "ヴァリヴァリウス：マジボンバーで出したEXライフは、次のカードをシールド化", A: { battle: ["雷龍 ヴァリヴァリウス"], hand: ["龍風混成 ザーディクリカ"], deck: [J, "ナチュラル・トラップ", F, F, F, F, F, F, F] }, go: ["atk 雷龍"], a: ["ザーディクリカ"], end: (a) => has(a.b, "ザーディ") && has(a.s, "ナチュラル"), v: 1 },
  { q: 41120, t: "グールジェネレイド：ドラゴンのオーラが墓地に置かれてもトリガー", A: { battle: ["Code：1059"], grave: ["黒神龍グールジェネレイド"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {} }])], a: ["1059", YES], end: (a) => has(a.b, "グールジェネレイド"), v: 1 },
  { q: 41092, t: "モモキング-MAX：不動がいれば2体残せる", A: { battle: [MX, "気高き魂 不動"], hand: [MX] }, go: ["put モモキング"], end: (a) => a.b.length === 3, v: 1 },
  { q: 41092.1, t: "モモキング-MAX：不動がいなければ1体残して手札へ", A: { battle: [MX], hand: [MX] }, go: ["put モモキング"], end: (a) => a.b.length === 1 && a.h.length === 1, v: 1 },
  { q: 40869, t: "アカシック・サード：イゾリストヴァルになってパワー0なら、バトルの前に墓地へ", A: { battle: ["電磁無頼アカシック・サード"], deck: ["黒神龍イゾリストヴァル", F, F] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk 電磁 > 解体"], end: (a, b) => a.b.length === 0 && b.b.length === 1, v: 1 },
  { q: 40826, t: "バラフィオル：自分のターンに破壊されたら、そのターンの終わりまで", A: { battle: ["地龍神バラフィオル", F] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {} }]), "end"], a: ["バラフィオル"], end: (a, b, x) => { const o = x.B.S().oppSnap.battle[0]; return o.p === 500; }, v: 1 },
  { q: 40778, t: "グローリー・ゲート：ファンキー・ナイトメアを加えられる", A: { hand: ["魔弾グローリー・ゲート"], deck: ["悪魔 フッシ-1", F, F, F] }, go: ["spell 魔弾"], a: ["フッシ"], end: (a) => has(a.h, "フッシ"), v: 1 },
  { q: 40649, t: "コートニー＋バインド・シャドウ：マナから召喚するスズランはタップして出る", A: { battle: ["薫風妖精Re：コートニー", "緊縛の影バインド・シャドウ"], mana: ["再生妖精スズラン"] }, go: ["zuse 再生妖精"], end: (a) => has(a.b, "↷再生"), v: 1 },
  { q: 40500, t: "バサラ：EXライフで残っても、相手はシールドを1つ墓地へ", A: { hand: ["バサラ"], shield: 0 }, B: { hand: ["龍風混成 ザーディクリカ"] }, go: ["b:put 龍風", "put バサラ"], b: ["no"], end: (a, b) => has(b.b, "ザーディ") && b.s.length === 4, v: 1 },
  { q: 40405, t: "りんご娘のツインパクト：マナに置く時はタップ", A: { battle: ["スゴ腕プロジューサー／りんご娘はさんにんっ娘"] }, go: ["b:tomana スゴ腕"], end: (a) => has(a.m, "↷スゴ腕"), v: 1 },
  { q: 40225, t: "ウルボランス：自身を最初に召喚した時もトリガー", A: { hand: ["戦霊混成 ウルボランス", CB] }, go: ["sum 戦霊"], a: [CB], end: (a) => has(a.g, CB), v: 1 },
  { q: 40190, t: "ドラゴンズ・サイン：メヂカラ・コバルトは出せない", A: { hand: ["ドラゴンズ・サイン", "メヂカラ・コバルト・カイザー／アイド・ワイズ・シャッター"] }, go: ["spell ドラゴンズ"], a: ["メヂカラ"], end: (a) => a.b.length === 0, v: 1 },
  { q: 39978, t: "ホワイト・ウィズダム：シールド化と重ねるので2回トリガー", A: { hand: [SW] }, B: { battle: [F, J, DH].slice(0, 2) }, go: ["put 白騎士"], a: [YES, YES, YES], end: (a, b, x) => (x.log.match(/の効果：《》?.*をタップ|をタップ/g) || []).length >= 1, v: 1 },
  { q: 39651, t: "オロチリュウセイ：吸い込むナウの途中は5枚だけ見る", A: { battle: [OR], hand: ["ドンドン吸い込むナウ"], deck: [F, F, F, F, F, J, F] }, go: ["spell ドンドン"], a: [J], end: (a) => no(a.h, J), v: 1 },
  { q: 39059, t: "ジャオウガ2体：追加ターンを2つ得る", A: { battle: [], hand: [EJ, EJ], shield: 0 }, go: ["put 鬼ヶ王魔", "put 鬼ヶ王魔"], end: (a, b, x) => x.A.st().xturn === 2, v: 1 },
  { q: 39305, t: "ホーガン・ブラスター：ツインパクトは、どちらを使うか選べる（呪文側）", A: { hand: ["ホーガン・ブラスター"], deck: X(4, "従獄の死神シンベロス／「地獄まで我に従え」") }, go: ["spell ホーガン"], a: ["no", "シンベロス"], end: (a) => a.m.length === 1, v: 1 },
  { q: 39103, t: "ティーゾリス：コオニ童子の能力は2回使えない", A: { battle: ["帝神龍装 ティーゾリス"], hand: ["コオニ童子"] }, B: { hand: 3 }, go: ["put コオニ"], a: [YES, "手札"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 39332, t: "鬼面城で要塞化したシールドをコダマンマで戻す：城は墓地へ", A: { hand: ["海底鬼面城", "斬斬人形コダマンマ"], shield: [J] }, go: ["put 海底", "put 斬斬"], end: (a) => has(a.g, "鬼面城") && has(a.h, J), v: 1 },
  { q: 39349, t: "ナゾまる：手札や墓地からはマナに置けない", A: { grave: ["最強虫 ナゾまる"], mana: [F, F] }, go: ["end", "b:end"], a: [YES], end: (a) => has(a.g, "ナゾまる"), v: 1 },
  { q: 39648, t: "オロチリュウセイ：山札の上のスザークは無月の門を使えない", A: { battle: [OR, "堕魔 ドゥグラス"], grave: X(3, "堕魔 ドゥグラス"), hand: ["堕魔 ドゥグラス"], deck: ["卍 デ・スザーク 卍", F, F] }, go: ["put 堕魔"], end: (a) => no(a.b, "スザーク"), v: 1 },
];
