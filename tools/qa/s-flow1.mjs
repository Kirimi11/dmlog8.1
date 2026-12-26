// 攻撃の流れ（総合ルール 505〜510・115・701.13）を段ごとに確かめる場面。q の下4けたはルールの番号（95061＝506.1）。表は reports/attack-flow.md
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", HY = "光牙忍ハヤブサマル", GP = "ゴルピィ・パーピー";
const can = (n, z = "A") => (x) => x.log.push(`K ${n}=${!!x[z].S().canAttack(x.find(x[z], n, ["battle"]))}`);
const myTurn = (x, me) => x.A.S().vsTurn === me;
export default [
  // ---- 506 攻撃クリーチャー指定
  { q: 95061, t: "召喚酔い・タップしているクリーチャーは攻撃できない", A: { battle: [{ n: J, sick: 1 }, { n: DR, tap: 1 }, BR] }, go: [can(J), can(DR), can(BR)], end: (a, b, x) => x.log.includes(`K ${J}=false`) && x.log.includes(`K ${DR}=false`) && x.log.includes(`K ${BR}=true`) },
  { q: 95061, t: "攻撃されないクリーチャー・アンタップのクリーチャーは攻撃できない", A: { battle: [BR] }, B: { battle: [{ n: "クック・ポロン", tap: 1 }, J] }, go: ["atk 青銅 > クック", "atk 青銅 > ジェニー"], end: (a, b) => has(b.b, "クック") && has(b.b, J) && has(a.b, BR) && !a.b.some((n) => n.startsWith("↷")) },
  { q: 95061, t: "攻撃しなければならないクリーチャーがいれば、ターンを終われない", A: { battle: ["ドラグライド"] }, go: ["end", "wait 2"], end: (a, b, x) => myTurn(x, "me") || b.s.length < 5, v: 1 },
  { q: 95061, t: "攻撃しなければならなくても、召喚酔いならターンを終われる", A: { battle: [{ n: "ドラグライド", sick: 1 }] }, go: ["end", "wait 2"], end: (a, b, x) => !myTurn(x, "me") },
  { q: 95056, t: "攻撃する時の効果で攻撃先が離れたら、攻撃は終わる（シールドはブレイクしない）", A: { battle: ["ニコル・ボーラス"] }, B: { battle: [{ n: J, tap: 1 }, AG] }, go: ["atk ニコル > ジェニー"], a: [], b: ["=/^🛡/"], end: (a, b) => b.s.length === 5 && no(b.b, J) && has(b.b, AG) && !b.b.some((n) => n.startsWith("↷")) && a.b[0].startsWith("↷"), v: 1 },
  { q: 95056, t: "相手の効果で攻撃クリーチャーが離れたら、攻撃は終わる。ブロックもニンジャ・ストライクも聞かない", A: { battle: [DR] }, B: { battle: ["特攻秘宝カースガイ", AG], hand: [HY], mana: X(4, F) }, go: ["atk ボルシャック"], b: ["ボルシャック", "=ハヤブサマル"], end: (a, b) => a.b.length === 0 && b.s.length === 5 && has(b.b, AG) && has(b.h, "ハヤブサマル"), v: 1 },
  { q: 95056, t: "攻撃中にアンタップしても、攻撃は続く", A: { battle: ["死の獅子 ディオジープ", J] }, go: ["atk ディオ"], a: [J], end: (a, b) => b.s.length === 3 && !a.b[0].startsWith("↷"), v: 1 },
  // ---- 507 ブロッククリーチャー指定
  { q: 95071, t: "タップしているブロッカーはブロックできない", A: { battle: [J] }, B: { battle: [{ n: AG, tap: 1 }] }, go: ["atk ジェニー"], b: ["=/^🛡/"], end: (a, b) => b.s.length === 4 && has(b.b, AG) },
  { q: 95071, t: "ブロックされないクリーチャーには、ブロッカーを使えない", A: { battle: ["アクア・メル"] }, B: { battle: [AG] }, go: ["atk アクア・メル"], b: ["=/^🛡/"], end: (a, b) => b.s.length === 4 && !b.b[0].startsWith("↷") },
  { q: 95071, t: "ガードマンは、プレイヤーへの攻撃には使えない", A: { battle: [J] }, B: { battle: ["ウッカ・リザード"] }, go: ["atk ジェニー"], b: ["=/ガードマン|かわりに/"], end: (a, b) => b.s.length === 4 && !b.b[0].startsWith("↷") },
  { q: 95071, t: "ブロックできる時に必ずブロックする（ルナ・イーグル）", A: { battle: [DR] }, B: { battle: ["ルナ・イーグル"] }, go: ["atk ボルシャック"], end: (a, b) => b.s.length === 5 && b.b.length === 0, v: 1 },
  { q: 95071, t: "相手のクリーチャーは可能であればブロックする（座美の花）", A: { battle: [DR, "小結 座美の花"] }, B: { battle: [AG] }, go: ["atk ボルシャック"], end: (a, b) => b.s.length === 5 && b.b.length === 0, v: 1 },
  { q: 95071, t: "必ずブロックでも、タップしていればブロックしない", A: { battle: [DR] }, B: { battle: [{ n: "ルナ・イーグル", tap: 1 }] }, go: ["atk ボルシャック"], end: (a, b) => b.s.length === 3 && has(b.b, "ルナ") },
  { q: 95072, t: "ブロックした後、ブロッカーがいなくなったら、バトルもブレイクもしない（フォルテ）", A: { battle: ["勇騎恐皇フォルテ"] }, B: { battle: [AG, "ルナ・イーグル"] }, go: ["atk フォルテ"], b: ["/^🛡 《アクア/"], end: (a, b) => b.s.length === 5 && b.b.length === 0 && has(a.b, "フォルテ"), v: 1 },
  { q: 95073, t: "ブロックされた時：2つブレイクしてからバトル（ネギオ＆ナスオ）", A: { battle: ["ノーガルディ・ネギオ＆ガルダンディ・ナスオ"] }, B: { battle: [AG] }, go: ["atk ノーガルディ"], b: ["/^🛡/"], end: (a, b) => b.s.length === 3 && b.b.length === 0 && has(a.b, "ノーガルディ"), v: 1 },
  { q: 95073, t: "ブロックされなければ、「ブロックされた時」は使えない", A: { battle: ["ノーガルディ・ネギオ＆ガルダンディ・ナスオ"] }, B: { battle: [AG] }, go: ["atk ノーガルディ"], b: ["/攻撃を受ける/"], end: (a, b) => b.s.length === 4 },
  { q: 95073, t: "ブロックした時：バトルの前に引く（ゴルピィ）。負けても引ける", A: { battle: [DR] }, B: { battle: [GP] }, go: ["atk ボルシャック"], b: ["/^🛡/"], end: (a, b) => b.h.length === 1 && b.b.length === 0 && b.s.length === 5, v: 1 },
  { q: 95073, t: "ガードマンはブロックではない（「ブロックされた時」は使えない）", A: { battle: ["奮迅の化身"] }, B: { battle: [{ n: J, tap: 1 }, "ウッカ・リザード"] }, go: ["atk 奮迅 > ジェニー"], a: ["=" + YES], b: ["/ガードマン|かわりに|ウッカ/"], end: (a, b) => a.m.length === 0 && no(b.b, "ウッカ") && has(b.b, J), v: 1 },
  { q: 95073, t: "ブロックされた時：バトルの前に使う（奮迅の化身）", A: { battle: ["奮迅の化身"] }, B: { battle: ["ルナ・イーグル"] }, go: ["atk 奮迅"], a: ["=" + YES], end: (a, b) => a.m.length === 1 && a.b.length === 0, v: 1 },
  { q: 95073, t: "ブロックされたらアンタップして、もう一度攻撃できる（マルドゥック）", A: { battle: ["暴走特急 マルドゥック"] }, B: { battle: [AG] }, go: ["atk マルドゥック", "atk マルドゥック"], b: ["/^🛡/"], end: (a, b) => b.b.length === 0 && b.s.length === 2, v: 1 },
  { q: 95073, t: "クリーチャーを攻撃した時も、別のクリーチャーがブロックできる", A: { battle: [DR] }, B: { battle: [{ n: J, tap: 1 }, AG] }, go: ["atk ボルシャック > ジェニー"], b: ["/^🛡/"], end: (a, b) => has(b.b, J) && no(b.b, AG) && b.s.length === 5 },
  // ---- 508・115 バトル
  { q: 95080, t: "同じパワーなら、両方破壊", A: { battle: [J] }, B: { battle: [{ n: "狂気と凶器の墓場", tap: 1 }].slice(1).concat([{ n: J, tap: 1 }]) }, go: ["atk ジェニー > ジェニー"], end: (a, b) => a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "ブロック中のパワー（シンマダ 5000）で、4000に勝つ", A: { battle: ["奮迅の化身"] }, B: { battle: ["深海審判 シンマダ"] }, go: ["atk 奮迅"], b: ["/^🛡/"], end: (a, b) => a.b.length === 0 && has(b.b, "シンマダ") },
  { q: 95080, t: "攻撃中のパワー（ピュセン 5000）で、4000に勝つ", A: { battle: ["南風の奇行士ピュセン"] }, B: { battle: [{ n: "奮迅の化身", tap: 1 }] }, go: ["atk ピュセン > 奮迅"], end: (a, b) => b.b.length === 0 && has(a.b, "ピュセン") },
  { q: 95080, t: "攻撃されている側には、攻撃中のパワーは足さない（3000どうしで相打ち）", A: { battle: ["奮迅の化身"] }, B: { battle: [{ n: "南風の奇行士ピュセン", tap: 1 }] }, go: ["atk 奮迅 > ピュセン"], end: (a, b) => b.b.length === 0 && a.b.length === 0 },
  { q: 95080, t: "スレイヤー：負けても相手を破壊する", A: { battle: [DR] }, B: { battle: [{ n: "凶鬼20号 オメデット", tap: 1 }] }, go: ["atk ボルシャック > オメデット"], end: (a, b) => a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "バトルの後に破壊する（ボーン・スパイダー）。勝っても破壊", A: { battle: ["捕らえる者ボーン・スパイダー"] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk 捕らえる > ジェニー"], end: (a, b) => a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "バトルしなければ、ボーン・スパイダーは残る", A: { battle: ["捕らえる者ボーン・スパイダー"] }, go: ["atk 捕らえる"], end: (a, b) => a.b.length === 1 && b.s.length === 4 },
  { q: 95080, t: "バトルに勝った時（Kフック）：自分を破壊", A: { battle: [J] }, B: { battle: ["暗黒鎧 Kフック"] }, go: ["atk ジェニー"], b: ["/^🛡/"], end: (a, b) => a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "バトルに負けた時（ギラン）：タップして戻る。攻撃はもう終わり", A: { battle: [DR] }, B: { battle: ["暗黒鎧 ギラン"] }, go: ["atk ボルシャック"], b: ["/^🛡/"], end: (a, b) => has(b.b, "↷暗黒鎧 ギラン") && b.s.length === 5, v: 1 },
  { q: 95080, t: "自分よりパワーの大きい相手に負けた時（イロケロ）：相手をマナへ", A: { battle: [DR] }, B: { battle: [{ n: "矢毒の面 イロケロ", tap: 1 }] }, go: ["atk ボルシャック > イロケロ"], end: (a, b) => a.m.length === 1 && a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "攻撃された時の能力（アメーバ）は、バトルの後に戻す", A: { battle: [DR] }, B: { battle: [{ n: "バイバイ・アメーバ", tap: 1 }] }, go: ["atk ボルシャック > バイバイ"], end: (a, b) => a.h.length === 1 && a.b.length === 0 && b.b.length === 0 },
  { q: 95080, t: "ブロックしてバトルの後にアンタップ（ラ・バイル）", A: { battle: [J] }, B: { battle: ["風撃の求道者ラ・バイル"] }, go: ["atk ジェニー"], b: ["/^🛡/"], end: (a, b) => a.b.length === 0 && b.b[0] === "風撃の求道者ラ・バイル" },
  { q: 95080, t: "バトルするかわりに（ロケットマン）：手札に戻し、バトルしない", A: { battle: ["宇宙 ロケットマン", J] }, B: { battle: [{ n: DR, tap: 1 }] }, go: ["atk 宇宙 > ボルシャック"], a: [J], end: (a, b) => has(a.b, "ロケットマン") && has(b.b, DR) && has(a.h, J) && b.s.length === 5, v: 1 },
  // ---- 509 ダイレクトアタック・ブレイク
  { q: 95091, t: "シールドが0なら、ダイレクトアタックで勝つ", A: { battle: [J] }, B: { shield: 0 }, go: ["atk ジェニー"], end: (a, b, x) => !!x.A.S().vsResultRef.current },
  { q: 95091, t: "W・ブレイカーでシールドが1つ：1つだけブレイクし、まだ勝たない", A: { battle: [DR] }, B: { shield: 1 }, go: ["atk ボルシャック"], end: (a, b, x) => b.s.length === 0 && !x.A.S().vsResultRef.current },
  { q: 95095, t: "S・トリガーで攻撃クリーチャーが破壊されても、選んだ2つはどちらも割れている", A: { battle: [DR, J] }, B: { shield: [DH, F, F, F, F] }, go: ["atk ボルシャック"], b: ["ボルシャック"], end: (a, b) => b.s.length === 3 && no(a.b, DR) && has(a.b, J) && b.h.length === 1, v: 1 },
  { q: 95095, t: "ブレイクの後に離れたクリーチャーの「攻撃の終わりに」は使えない（ビリヤード）", A: { battle: ["撞仇 ビリヤード＝ヤドロンド", J, BR] }, B: { shield: [DH, F, F, F, F] }, go: ["atk 撞仇"], b: ["ビリヤード"], end: (a, b) => has(a.b, J) && has(a.b, BR) && no(a.b, "ビリヤード"), v: 1 },
  // ---- 510 攻撃の終わり
  { q: 95101, t: "攻撃の終わりに山札の下へ（ハリート）。ブレイクの後", A: { battle: ["ハリート＝ハイホ"] }, go: ["atk ハリート"], end: (a, b) => a.b.length === 0 && b.s.length === 4 && a.d[a.d.length - 1].includes("ハリート") },
  { q: 95101, t: "ブロックされて破壊されたら、攻撃の終わりの能力は使えない（タッキュは墓地のまま）", A: { battle: ["ハリート＝ハイホ"] }, B: { battle: ["ルナ・イーグル"] }, go: ["atk ハリート"], end: (a, b) => has(a.g, "ハリート") },
  { q: 95101, t: "攻撃が中止されても、攻撃の終わりの能力は使う（バッテン親父）", A: { battle: ["ハリート＝ハイホ"] }, B: { battle: ["バッテン親父"] }, go: ["atk ハリート"], b: [YES], end: (a, b) => a.b.length === 0 && b.s.length === 5 && has(b.b, "↷バッテン"), v: 1 },
  { q: 95101, t: "「攻撃の後」の破壊は、中止されても行う（フレンジー・ドラム）", A: { battle: ["フレンジー・ドラム"] }, B: { battle: ["バッテン親父"] }, go: ["atk フレンジー"], b: [YES], end: (a, b) => a.b.length === 0 && b.s.length === 5, v: 1 },
  { q: 95101, t: "攻撃先がいなくなって終わった攻撃でも、「攻撃の後」は行う（ヤドロンドで自分の2体）", A: { battle: ["撞仇 ビリヤード＝ヤドロンド", J, BR] }, go: ["atk 撞仇"], a: [J + "+" + BR], end: (a, b) => has(a.b, "ビリヤード") && a.b.length === 1 && b.s.length === 2 },
  { q: 95102, t: "攻撃中のパワーは、攻撃が終わったら戻る（ピュセン 3000）", A: { battle: ["南風の奇行士ピュセン"] }, go: ["atk ピュセン", (x) => x.log.push("P" + x.B.S().oppSnap.battle[0].p)], end: (a, b, x) => x.log.includes("P3000") },
  { q: 95102, t: "1つの攻撃が終わってから、次の攻撃ができる（2体で3枚）", A: { battle: [DR, J] }, go: ["atk ボルシャック", "atk ジェニー"], end: (a, b) => b.s.length === 2 },
];
