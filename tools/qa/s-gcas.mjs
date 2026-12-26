// 表向きのG城（シールドゾーン）の能力を、全部のG城で1つずつ
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", LF = "フェアリー・ライフ", UP = (n) => ({ n, up: 1 });
const YES = "/^する$/", NX = (P) => (x) => x[P].S().nextTurn(), BT = ["end", "wait 2", NX("B"), "wait 2"];
export default [
  { q: 90101, t: "ホワイト・ネオウェーブ：自分のターンのはじめに1枚引いて、手札からコスト4以下", A: { battle: [F] }, B: { shield: [UP("創造の天空城 ホワイト・ネオウェーブ"), F], hand: [J, AG] }, go: BT, b: [AG], end: (a, b) => b.h.length === 4 && has(b.b, AG), v: 1 },
  { q: 90102, t: "マイハマタワー：ターンの終わりにアーマードをアンタップ、アーマードはスピードアタッカー", A: { shield: [UP("希望の太陽 マイハマタワー"), F], battle: [{ n: DR, tap: 1 }] }, go: [(x) => (x.k = [...x.A.S().kwsOf ? x.A.S().kwsOf(x.find(x.A, DR, ["battle"])) : []].join()), "end"], end: (a, b, x) => !x.A.st().cards[x.A.z().battle[0]].tap, v: 1 },
  { q: 90103, t: "マイハマタワー：離れた時、山札の上を表向きでシールド化", A: { battle: [DR] }, B: { shield: [UP("希望の太陽 マイハマタワー")], deck: [J, F, F] }, go: ["atk ドラゴン"], end: (a, b, x) => has(b.g, "マイハマ") && has(b.s, J) && x.B.st().cards[x.B.z().shield[0]].up, v: 1 },
  { q: 90104, t: "ローズ・キャッスル：バトルする相手は-4000", A: { battle: [{ n: "青銅の鎧" }] , shield: [UP("我竜塔最高層 ローズ・キャッスル"), F] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk 青銅 > ジェニー"], end: (a, b) => has(b.g, J) && has(a.b, "青銅"), v: 1 },
  { q: 90105, t: "ローズ・キャッスル：相手は1つしかブレイクできない", A: { battle: [DR] }, B: { shield: [UP("我竜塔最高層 ローズ・キャッスル"), F, F, F] }, go: ["atk ドラゴン"], end: (a, b) => b.s.length === 3 },
  { q: 90106, t: "ハッスル・キャッスル：相手の召喚以外の方法で出るクリーチャーはマナへ", A: { hand: [J] }, B: { shield: [UP("我竜塔第七層 ハッスル・キャッスル"), F] }, go: ["put ジェニー"], end: (a) => has(a.m, J) && no(a.b, J) },
  { q: 90107, t: "超鯱城：マナの枚数よりコストの大きい相手のクリーチャーを破壊", A: { hand: [J] }, B: { shield: [UP("我竜塔第三層 超鯱城"), F] }, go: ["put ジェニー"], end: (a) => has(a.g, J) },
  { q: 90108, t: "ダルマンディ：自分のクリーチャーが出たらハイパーモード解放", A: { shield: [UP("我竜塔第二層 ダルマンディ"), F], battle: ["闘龍騎アポロヌス・ドラグーン"], hand: [F] }, go: ["put クルト"], a: [F], end: (a, b, x) => /hy|ハイパー/.test(JSON.stringify(x.A.st().cards[x.A.z().battle[0]]) + JSON.stringify(x.A.st().tmp || [])), v: 1 },
  { q: 90109, t: "バルザーク：はじめて手札を捨てた時に1枚引く", A: { shield: [UP("我竜塔第八層 バルザーク"), F], hand: [J, "ダーク・ライフ"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {}, cond: "捨てる手札" }])], a: [J, YES], end: (a) => a.h.length === 2, v: 1 },
  { q: 90110, t: "バルザーク：表向きで離れた時、1枚捨てて2枚引く", A: { battle: [DR] }, B: { shield: [UP("我竜塔第八層 バルザーク")], hand: [J] }, go: ["atk ドラゴン"], b: [J, YES], end: (a, b) => has(b.g, J) && has(b.g, "バルザーク"), v: 1 },
  { q: 90111, t: "シルヴァー・グローリー：相手のターン中+2000", A: { battle: [{ n: "青銅の鎧" }] }, B: { battle: [{ n: F, tap: 1 }], shield: [UP("我竜塔第六層 シルヴァー・グローリー"), F] }, go: ["atk 青銅 > クルト"], end: (a, b) => has(a.g, "青銅"), v: 1 },
  { q: 90112, t: "シルヴァー・グローリー：破壊されたクリーチャーをこのシールドの下に", A: { battle: [J], shield: [UP("我竜塔第六層 シルヴァー・グローリー"), F] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, cond: "破壊" }])], a: [J, "シルヴァー"], end: (a, b, x) => no(a.g, J) && (x.A.st().cards[x.A.z().shield[0]].under || []).length === 1, v: 1 },
  { q: 90113, t: "ポチョムキン：はじめてクリーチャーが破壊された時に引く", A: { shield: [UP("我竜塔第四層 ポチョムキン"), F], hand: ["デーモン・ハンド"] }, B: { battle: [J] }, go: ["spell デーモン"], a: [YES], end: (a) => a.h.length === 1 },
  { q: 90114, t: "ブルー・ツナミ：自分のターンに引いたら相手が捨てる", A: { shield: [UP("深き知識の神殿 ブルー・ツナミ"), F], hand: ["ブレイン・チャージャー"] }, B: { hand: [J] }, go: ["spell ブレイン"], end: (a, b) => b.h.length === 0 },
  { q: 90115, t: "ブルー・ツナミ：はじめて攻撃する時に引く", A: { shield: [UP("深き知識の神殿 ブルー・ツナミ"), F], battle: [J] }, B: { hand: [J, J] }, go: ["atk ジェニー"], a: [YES], end: (a, b) => a.h.length === 1 },
  { q: 90116, t: "レッド・プロミネンス：マナゾーンから出たらバトル", A: { shield: [UP("燃え尽きぬ館 レッド・プロミネンス"), F], mana: [DR] }, B: { battle: [J] }, go: ["put ドラゴン"], a: [J], end: (a, b) => has(b.g, J), v: 1 },
  { q: 90117, t: "レッド・プロミネンス：マナゾーンから召喚できる", A: { shield: [UP("燃え尽きぬ館 レッド・プロミネンス"), F], mana: ["凶戦士ブレイズ・クロー", DR, DR] }, go: ["zuse ブレイズ"], a: [YES], end: (a) => has(a.b, "ブレイズ") && a.m.length === 3, v: 1 },
  { q: 90118, t: "ジ・オリジナル：ターンの終わりに引く・相手が選ぶかわりに自分が選ぶ", A: { shield: [UP("神帝の黒月 ジ・オリジナル"), F] }, go: ["end"], a: [YES], end: (a) => a.h.length === 1 },
  { q: 90119, t: "ジ・オリジナル：相手がクリーチャーを選ぶ時、かわりに自分が選ぶ", A: { hand: ["デーモン・ハンド"] }, B: { battle: [J, F], shield: [UP("神帝の黒月 ジ・オリジナル"), F] }, go: ["spell デーモン"], b: [F], end: (a, b) => has(b.b, J) && no(b.b, F), v: 1 },
  { q: 90120, t: "ザ・ラムーン：はじめて攻撃する時、離れなくなって1枚引く", A: { shield: [UP("神羅の銀月 ザ・ラムーン"), F], battle: [J] }, go: ["atk ジェニー"], end: (a) => a.h.length === 1 },
  { q: 90121, t: "ティーツー：はじめて攻撃する時、相手を攻撃もブロックもできなく", A: { shield: [UP("究極我竜塔 ティーツー"), F], battle: [J] }, B: { battle: [AG] }, go: ["atk ジェニー"], a: [AG], b: ["アクア・ガード"], end: (a, b) => b.s.length === 4 && has(a.b, J), v: 1 },
  { q: 90122, t: "マントラ丸：墓地に置いてメカを出す（ブロッカー）", A: { battle: [DR] }, B: { shield: [UP("般若真城 マントラ丸"), F, F], hand: ["アーテル・ゴルギーニ"] }, go: ["atk ドラゴン"], b: [YES, "ゴルギーニ", "＋2", "＋2", "/^決定/"], end: (a, b) => has(b.g, "マントラ丸") && has(b.b, "ゴルギーニ"), v: 1 },
  { q: 90123, t: "マントラ丸：相手のターンの終わりに引く", A: {}, B: { shield: [UP("般若真城 マントラ丸"), F] }, go: ["end", "wait 2"], b: [YES], end: (a, b) => b.h.length === 1 },
  { q: 90124, t: "ブラック・エクスプロード：出た時にシールドをブレイクしてスピードアタッカー", A: { shield: [UP("覇王の前線基地 ブラック・エクスプロード"), F, F], hand: [J] }, go: ["put ジェニー"], a: [YES, F, J], end: (a) => a.s.length === 2, v: 1 },
  { q: 90125, t: "ブラック・エクスプロード：離れた時、墓地からコスト3以下", A: { battle: [DR] }, B: { shield: [UP("覇王の前線基地 ブラック・エクスプロード")], grave: [AG] }, go: ["atk ドラゴン"], b: [AG], end: (a, b) => has(b.b, AG), v: 1 },
  { q: 90126, t: "グリーン・グランドクロス：ターンの終わりに引く", A: { shield: [UP("魂が休む庭園 グリーン・グランドクロス"), F], battle: [J] }, go: ["end"], a: [YES], end: (a) => a.h.length === 1 },
  { q: 90127, t: "セイント・キャッスル：かわりにこのシールドをブレイク", A: { battle: [DR] }, B: { shield: [UP("我竜塔第一層 セイント・キャッスル"), F, F, F] }, go: ["atk ドラゴン"], end: (a, b) => b.s.length === 3 && has(b.h, "セイント"), v: 1 },
  { q: 90128, t: "ジャスティス・グローリー：クリーチャーではないカードのコスト-1", A: { shield: [UP("天空城 ジャスティス・グローリー"), F], hand: ["ホーリー・スパーク"], mana: X(5, F) }, go: ["use ホーリー"], end: (a) => has(a.g, "ホーリー"), v: 1 },
];
