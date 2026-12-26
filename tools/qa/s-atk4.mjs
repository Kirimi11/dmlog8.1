// 残り：攻撃とブレイク（4）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", RC = "/革命チェンジ/", INV = "/侵略する/", GT = "首領竜 ゴルファンタジスタ", AR = "闇鎧亜グランド・アルカディアス";
const YES = "/^する$/", CAN = (n) => (x) => { const S = x.A.S(); x.r = S.atkOkNow ? S.atkOkNow(x.find(x.A, n, ["battle"])) : null; };
const enter = (n) => (x) => x.B.S().startFx(x.find(x.B, n, ["battle"]), "creature");
const myTurn = [(x) => x.B.S().nextTurn && 0];
export default [
  { q: 43944, t: "パラキン8th：アンタップしてから革命チェンジ", A: { battle: ["頂上印鑑 パラキン8th／「魔物が居るな……」"], hand: ["蒼き団長 ドギラゴン剣"] }, go: ["atk パラキン"], a: ["/先に処理/", RC, RC], end: (a) => a.b.some((n) => n.startsWith("蒼き団長")) },
  { q: 43937, t: "アメイジン：相手の手札0枚でも、コスト0は攻撃できない", A: { battle: [{ n: "芸魔龍王 アメイジン" }] }, B: { battle: [{ n: "試作品 クロコギア", under: [] }, "予言者クルト"], hand: [] }, go: [(x) => x.A.S().startFx(x.find(x.A, "アメイジン"), "creature"), "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3", "b:atk 予言者"], end: (a, b) => a.s.length === 4 },
  { q: 43926, t: "ダイナモ：2体目は「タップした時」を2つ持つ", A: { battle: X(3, "一なる伝印 イワシモンズ") }, go: [], end: () => true, v: 1 },
  { q: 43869, t: "覇＝ロード：2回目の攻撃は自由", A: { battle: [DR, J] }, B: { battle: ["邪幽 ジャガイスト", { n: "アビスベル＝覇＝ロード", tap: 1 }] }, go: ["atk ドラゴン > 覇", "atk ジェニー"], b: ["ジャガイスト", "no"], end: (a, b) => b.s.length === 4 },
  { q: 43804, t: "カクメイジン：2回目のブレイクの前に、引いた・捨てた呪文を唱えられる", A: { battle: ["芸魔王将 カクメイジン"], hand: ["エマージェンシー・タイフーン"], deck: ["デーモン・ハンド", F, F, F], mana: X(7, F) }, B: { battle: [J] }, go: ["atk カクメイジン"], a: ["エマージェンシー", "/まとめて引く/", F, "デーモン・ハンド", J], end: (a, b) => has(b.g, J) },
  { q: 43800, t: "カクメイジン：テキサス・ストームで戻しても、選んだシールドは2つだけ", A: { battle: ["芸魔王将 カクメイジン"], hand: ["テキサス・ストーム"], mana: X(7, F) }, B: { shield: 3 }, go: ["atk カクメイジン"], a: ["テキサス", "カクメイジン", "シールド0"], end: (a, b) => b.s.length <= 1, v: 1 },
  { q: 43798, t: "カクメイジン：1回目のチャージャーで増えたマナで、2回目は4コストを唱えられる", A: { battle: ["芸魔王将 カクメイジン"], hand: ["ボイル・チャージャー", "クリスタル・メモリー"], mana: X(3, F) }, B: { battle: ["凶戦士ブレイズ・クロー"] }, go: ["atk カクメイジン"], a: ["ボイル", "ブレイズ", "クリスタル"], end: (a) => a.m.length === 4 && no(a.h, "クリスタル") },
  { q: 43773, t: "アメイジン：破壊されても効果は残る", A: { battle: ["芸魔龍王 アメイジン"], hand: X(7, F) }, B: { battle: ["龍風混成 ザーディクリカ"], hand: ["デーモン・ハンド"] }, go: [(x) => x.A.S().startFx(x.find(x.A, "アメイジン"), "creature"), "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3", "b:spell デーモン", "b:atk ザーディクリカ"], b: ["アメイジン"], end: (a) => a.s.length === 5 },
  { q: 43772, t: "アメイジン：手札がなくなれば攻撃できる", A: { battle: ["芸魔龍王 アメイジン"], hand: X(7, F) }, B: { battle: ["龍風混成 ザーディクリカ"], hand: ["ロスト・Re：ソウル"] }, go: [(x) => x.A.S().startFx(x.find(x.A, "アメイジン"), "creature"), "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3", "b:spell ロスト", "b:atk ザーディクリカ"], end: (a) => a.s.length < 5 },
  { q: 43771, t: "アメイジン：後から出たクリーチャーは攻撃できる", A: { battle: ["芸魔龍王 アメイジン"], hand: X(7, F) }, B: { hand: ["轟速 ザ・レッド"] }, go: [(x) => x.A.S().startFx(x.find(x.A, "アメイジン"), "creature"), "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3", "b:put ザ・レッド", "b:atk ザ・レッド"], end: (a) => a.s.length === 4 },
  { q: 43463, t: "クロスギアは革命チェンジで外れる", A: { battle: [DR, "バジュラズ・ソウル"], hand: ["蒼き団長 ドギラゴン剣"] }, go: [(x) => x.A.S().change("点検", (s) => { s.cards[x.find(x.A, "バジュラズ")].cross = x.find(x.A, DR, ["battle"]); }), "atk ドラゴン"], a: ["no", RC, "ドギラゴン剣", RC], end: (a, b, x) => a.b.some((n) => n.includes("ドギラゴン剣")) && !x.A.st().cards[x.find(x.A, "バジュラズ")].cross, v: 1 },
  { q: 43361, t: "イザベラ：破壊したツインパクトは、クリーチャー側のコスト（8枚）", A: { battle: ["深淵の襲傘 アンブレラ＝イザベラ"] }, B: { battle: ["超球の超人／父なるタッチダウン"] }, go: ["atk イザベラ"], a: ["相手のエレメント", "超球", YES], end: (a) => a.g.length === 8 },
  { q: 43356, t: "超球の超人：相手はバイケンの海幻の能力は使える", A: { battle: ["超球の超人／父なるタッチダウン"] }, B: { battle: ["バイケンの海幻"], hand: [AG] }, go: ["atk 超球"], b: [YES, AG, "no"], end: (a, b) => has(b.g, "バイケン") },
  { q: 43337, t: "バジュラズ・ソウル：能力によるブレイクも1つ多い", A: { battle: ["炎渦双奏 タイダル＆バーン", "バジュラズ・ソウル"], hand: ["エナジー・ライト"] }, go: [(x) => x.A.S().change("点検", (s) => { s.cards[x.find(x.A, "バジュラズ")].cross = x.find(x.A, "タイダル"); }), "spell エナジー"], a: ["ブレイク"], end: (a, b) => b.s.length === 3 },
  { q: 43299, t: "ニンジャ・チェンジ：攻撃されたハヤブサマルと入れ替わったクノイチマントラとバトル", A: { battle: [DR] }, B: { battle: [{ n: "光牙忍ハヤブサマル", tap: 1 }], hand: ["聖なる混沌 クノイチマントラ"] }, go: ["atk ドラゴン > ハヤブサマル"], b: ["/ニンジャ・チェンジ|入れ替える/", "ハヤブサマル"], end: (a, b) => has(a.g, DR) || has(b.g, "クノイチ") },
  { q: 43297, t: "k3mur1：もうタップしている物を選んだら、メクレイドできない", A: { battle: ["煙幕の聖沌 k3mur1／聖沌忍法 メカくしの術", { n: "星姫械 シリエス", tap: 1 }], deck: X(5, "星姫械 シリエス") }, go: ["atk k3mur1"], a: ["シリエス", "シリエス"], end: (a) => a.b.length === 2 },
  { q: 43247, t: "グ：ボガメン：他にクリーチャーがいなければ使えない", A: { battle: ["グ：ボガメン"], deck: X(5, "グ：ボガメン") }, go: ["atk ボガメン"], a: ["ボガメン", "ボガメン"], end: (a) => a.b.length === 1 },
];
