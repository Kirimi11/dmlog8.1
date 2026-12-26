// 攻撃の流れの6回目。攻撃の途中で状態が変わる・攻撃の終わり（公式のQ&A）。表は reports/attack-flow.md
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド";
const myTurn = (x, me) => x.A.S().vsTurn === me;
const lose = (x) => !!x.A.S().vsResultRef.current;
const VG = "Dの博才 サイバーダイス・ベガス", MK = "勝熱英雄 モモキング";
export default [
  { q: 41283, t: "ウラミ入道が自分を破壊して攻撃が終わっても、相手のDスイッチ（攻撃する時）は使える", A: { battle: ["ウラミ入道"] }, B: { battle: [VG], hand: ["アクアン・メルカトール", "スパイラル・ゲート"], mana: X(8, F) }, go: ["atk ウラミ"], b: ["/^(する|使う)$/"], end: (a, b, x) => a.b.length === 0 && b.s.length === 5 },
  { q: 40110, t: "プレイヤーへの攻撃：ブロッカーは使えるが、ガードマンは使えない", A: { battle: [DR] }, B: { battle: ["Disジルコン", "デスマッチ・ビートル"] }, go: ["atk ボルシャック"], b: ["=/かわりにバトル/", "/^🛡/"], end: (a, b) => b.s.length === 5 && no(b.b, "ジルコン") && has(b.b, "デスマッチ") },
  { q: 40102, t: "ブロックした後に、ガードマンへ攻撃先は変えられない", A: { battle: [DR] }, B: { battle: ["Disジルコン", "賢樹 エルフィ-1"] }, go: ["atk ボルシャック"], b: ["/^🛡/", "=/かわりにバトル/"], end: (a, b) => a.b.length === 1 && no(b.b, "ジルコン") && has(b.b, "エルフィ") },
  { q: 40022, t: "轟速 S はクリーチャーを攻撃できないので、「可能ならこれを攻撃」がいてもプレイヤーを攻撃できる", A: { battle: ["轟速 S"] }, B: { battle: [{ n: "ロールモデルタイガー", tap: 1 }] }, go: ["atk 轟速"], end: (a, b) => b.s.length === 4 },
  { q: 40023, t: "ギガンディダノスがいると、轟速 S はどこも攻撃できない。ターンは終われる", A: { battle: ["轟速 S"] }, B: { battle: [{ n: "大樹王 ギガンディダノス", tap: 1 }] }, go: ["atk 轟速", "end", "wait 2"], end: (a, b, x) => b.s.length === 5 && !myTurn(x, "me") },
  { q: 40177, t: "攻撃中に「攻撃されない」になっても、攻撃は続く（ギガンディダノスを出す）", A: { battle: [J] }, B: { hand: ["大樹王 ギガンディダノス"] }, go: ["atk ジェニー"], end: (a, b) => b.s.length === 4 },
  { q: 39662, t: "アナリス-2：相手が攻撃する時、1枚引ける", A: { battle: [J] }, B: { battle: ["鎧冑 アナリス-2"] }, go: ["atk ジェニー"], b: [YES], end: (a, b) => b.h.length === 2 && b.s.length === 4 },
  { q: 39784, t: "完全決闘：シールドはブレイクされない（呪文のブレイクも）", A: { battle: [DR], hand: ["グシャット・シールド"], mana: X(5, J) }, B: { hand: ["白騎士の聖霊王アルカディアス／完全決闘"], shield: 3 }, go: ["b:spell 白騎士の聖霊王", "atk ボルシャック", "spell グシャット"], end: (a, b) => b.s.length === 5 },
  { q: 41185, t: "MAX・ザ・ジョニー：1体だけなら10000・W・ブレイカー級。各ブレイクの前に1枚ずつシールド化", A: { battle: ["MAX・ザ・ジョニー", "ジョット・ガン・ジョラゴン"] }, go: ["atk MAX"], end: (a, b) => b.s.length === 2 && a.s.length === 8 },
  { q: 38596, t: "シン・ガイギンガ：攻撃先になっても「選んだ」ではないので、追加ターンはない", A: { battle: [DR] }, B: { battle: [{ n: "シン・ガイギンガ", tap: 1 }] }, go: ["atk ボルシャック > シン"], end: (a, b, x) => a.b.length === 0 && !x.B.S().stX },
  { q: 41315, t: "G・ブレイカー：自分のシールドをブレイクするのは攻撃の後。S・トリガーで離れていてもブレイクする", A: { battle: ["SUPREME-GUN・ザ・ジョニー"], shield: 3 }, B: { shield: [DH, F] }, go: ["atk SUPREME"], b: ["SUPREME"], end: (a, b) => a.s.length === 0 && a.b.length === 0 && b.s.length === 0 },
  { q: 34402, t: "アルティマキャノン：ブレイクの後に離れても、攻撃の後にブレイクした数だけ破壊する", A: { battle: ["龍装砲 アルティマキャノン"] }, B: { battle: [J, BR], shield: [DH, F, F] }, go: ["atk 龍装砲"], b: ["龍装砲"], end: (a, b) => a.b.length === 0 && b.b.length === 1 },
  { q: 33588, t: "ヴェヴェロキラー：相手のクリーチャーの攻撃の終わりにも使える", A: { battle: [J] }, B: { battle: ["電龍 ヴェヴェロキラー", { n: BR, tap: 1 }] }, go: ["atk ジェニー"], b: ["no", BR], end: (a, b) => b.s.length === 4 && b.b.every((n) => !n.startsWith("↷")) },
  { q: 33432, t: "ロマノフI世が唱えたグシャットでブレイクしても、ブロックされたら攻撃の終わりのキリフダッシュは使えない", A: { battle: ["邪眼皇ロマノフI世"], grave: ["グシャット・シールド"], hand: [MK], mana: [...X(4, BR), ...X(4, DR)] }, B: { battle: ["ルナ・イーグル"] }, go: ["atk 邪眼皇"], a: ["グシャット"], end: (a, b) => b.s.length === 4 && has(a.h, MK) },
  { q: 33432, t: "ブレイクした攻撃の終わりなら、キリフダッシュを使える", A: { battle: [J], hand: [MK], mana: [...X(4, BR), ...X(4, DR)] }, go: ["atk ジェニー"], a: ["/キリフダッシュ|召喚|使う/"], end: (a, b) => b.s.length === 4 && has(a.b, MK) },
  { q: 34201, t: "ナラカ・マークラ：攻撃の終わりにシールドを1つ増やす（ブレイクの後）", A: { battle: [{ n: "三界 ナラカ・マークラ", under: [F] }] }, go: ["atk 三界"], end: (a, b) => a.s.length === 6 && b.s.length === 3 },
  { q: 31910, t: "ブレイカー能力はどれか1つだけ（T・ブレイカーとパワード・ブレイカーを足さない）", A: { battle: ["デスマッチ・ビートル", MK, "哀しみの夜 シンベロム・カタルシス"] }, go: ["atk 勝熱"], end: (a, b) => b.s.length === 1 || b.s.length === 2 },
  { q: 32492, t: "ネバーエンド：攻撃する時にタップした誘導クリーチャーへ、攻撃先は変わらない", A: { battle: ["真・天命王 ネバーエンド", DR] }, B: { battle: ["ドンジャングルS7"] }, go: ["atk ボルシャック"], a: ["ドンジャングル"], end: (a, b) => b.s.length === 3 && b.b[0].startsWith("↷") },
  { q: 34337, t: "アバレチェーン（スピンパンダ）：このターン最初の攻撃だけ。ターンの終わりにアンタップ", A: { battle: ["武鍵の鎖 スピンパンダ", J, BR] }, go: ["atk ジェニー", "atk 青銅", "end", "wait 2"], end: (a, b) => a.b.filter((n) => n.startsWith("↷")).length === 1 && has(a.b, "↷" + BR) },
  { q: 95091, t: "攻撃の途中でシールドが増えたら、とどめにならない（ヘブンズ・ゲートではなく、アレフティナなしで）", A: { battle: ["魔の革命 デス・ザ・ロスト"], shield: 0 }, B: { shield: ["ヘブンズ・ダブルテイル"] }, go: ["atk 魔の革命"], b: ["効果 2"], end: (a, b, x) => !lose(x) && b.s.length <= 1 },
  { q: 95101, t: "1回の攻撃の中で、攻撃の終わりの能力は1度だけ（ナラカをアンタップして2回攻撃）", A: { battle: [{ n: "三界 ナラカ・マークラ", under: [F] }, "牙神兵ガンガン・マンモス"], hand: ["電脳聖霊グラリス"] }, go: ["atk 三界", "atk 牙神兵"], a: ["no"], end: (a, b) => a.s.length === 6 && b.s.length === 2 },
  { q: 39849, t: "攻撃の中止（お目覚めメイ様）でも、「攻撃の終わり」は1度起きる（ヴェヴェロキラーでアンタップ）", A: { battle: ["お目覚めメイ様", "電龍 ヴェヴェロキラー"] }, go: ["atk お目覚め"], a: ["お目覚め"], end: (a, b) => b.s.length === 5 && a.b.every((n) => !n.startsWith("↷")) },
];
