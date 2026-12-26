// 残り：その他（7）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/", PM = { payMana: true };
const J = "解体人形ジェニー", AG = "アクア・ガード", CB = "凶戦士ブレイズ・クロー", FA = "フォース・アゲイン", TZ = "帝神龍装 ティーゾリス", BB = "不死鳥縫合 ブラック・ビッグバン", JS = "深淵の支配者 ジャシン", BF = "ボルシャック・フォース・ドラゴン", CA = "音響の精霊ルルフーラ";
const lab = (x, P, re) => x[P].S().hist.entries.filter((e) => re.test(e.label)).length;
export default [
  { q: 42130, t: "ソンクン：フォース・ドラゴンがタマシードとして破壊されたら、トリガーしない", A: { hand: ["闇鎧亜ジャック・アルカディアス"] }, B: { battle: [BF, "烈火大聖 ソンクン"] }, go: ["put 闇鎧亜"], a: ["フォース・ドラゴン"], end: (a, b) => has(b.g, BF) && has(a.b, "アルカディアス"), v: 1 },
  { q: 42130.1, t: "ソンクン：クリーチャーとして破壊されたら、トリガーする", A: { hand: ["闇鎧亜ジャック・アルカディアス"] }, B: { battle: [BF, "烈火大聖 ソンクン", CB, CB] }, go: ["put 闇鎧亜"], a: ["フォース・ドラゴン"], b: ["/コスト3以下/", "相:アルカディアス"], end: (a, b) => has(b.g, BF), v: 1 },
  { q: 42082, t: "アイド・ワイズ・シャッター：クリーチャーでなくなってもアンタップしない", A: { battle: [JS, "邪龍 ジャブラッド", "邪龍 ジャブラッド", J] }, B: { hand: ["メヂカラ・コバルト・カイザー／アイド・ワイズ・シャッター"] }, go: ["end", "b:spell メヂカラ", (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "hand", f: {} }]), "b:end"], a: [J, "no", "no", "no"], b: ["ジャシン"], end: (a) => has(a.b, "↷" + JS), v: 1 },
  { q: 42081, t: "権力のコイン：クリーチャーでなくなったらアンタップする", A: { battle: [JS, "邪龍 ジャブラッド", "邪龍 ジャブラッド", J] }, B: { hand: ["権力のコイン"] }, go: ["end", "b:put 権力", (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "hand", f: {} }]), "b:end"], a: [J, "no", "no", "no"], b: ["相:ジャシン"], end: (a) => has(a.b, JS) && no(a.b, "↷"), v: 1 },
  { q: 41989, t: "ウルボランス：タマシードとして出たジャシンではトリガーしない", A: { battle: ["戦霊混成 ウルボランス"], hand: [JS, "フェアリー・ライフ"] }, go: ["sum 深淵"], a: ["ライフ"], end: (a) => has(a.h, "ライフ"), v: 1 },
  { q: 41568, t: "ロマノグリラ0世：山札が2枚なら見られない", A: { battle: [BB], hand: ["零獄接続王 ロマノグリラ0世"], deck: 3 }, go: ["put 零獄"], a: [YES], end: (a) => a.d.length === 2 && a.m.length === 0 && a.g.length === 0, v: 1 },
  { q: 41462, t: "CRYMAX：要塞化している城も1枚に数える", A: { hand: ["CRYMAX ジャオウガ"], shield: 3, battle: [F, F, F] }, B: { shield: 5 }, go: ["put CRYMAX"], end: (a, b) => a.s.length === 3 && b.s.length === 3, v: 1 },
  { q: 41439, t: "ナーガの海黒環：山札が2枚なら置けない", A: { battle: [BB], hand: ["ナーガの海黒環"], deck: 2, grave: [J] }, go: ["put ナーガ"], a: [YES], end: (a) => a.d.length === 2 && a.g.length === 1 && a.h.length === 0, v: 1 },
  { q: 38640, t: "龍世界：山札から墓地に置いた龍世界を出せる", A: { battle: ["龍世界 〜龍の降臨する地〜"], deck: ["龍世界 〜龍の降臨する地〜", F, F, F] }, go: ["end", "b:end"], a: [YES, YES], end: (a) => a.b.length === 1 && a.d.length === 2, v: 1 },
  { q: 38598, t: "ゴルドーザ：フォース・アゲインならラスト・バーストは使えない", A: { battle: ["ゴリガン砕車 ゴルドーザ／ダイナマウス・スクラッパー"], hand: [FA] }, B: { battle: [J] }, go: ["spell フォース"], a: ["ゴルドーザ", YES], end: (a, b) => has(a.b, "ゴルドーザ") && b.b.length === 1, v: 1 },
  { q: 34202, t: "ドゥエ・ミリオーニ：同時に破壊されたら引けない", A: { battle: ["無量大龍 ドゥエ・ミリオーニ"], hand: ["アポカリプス・デイ"] }, B: { battle: X(5, J) }, go: ["spell アポカリプス"], a: [YES, YES, YES], end: (a, b) => a.h.length === 0 && b.b.length === 0 && a.b.length === 0, v: 1 },
  { q: 33593, t: "マジックス：つぶやきブルーバードの追加の分も数える", opt: PM, A: { battle: ["つぶやきブルーバード"], hand: ["水の魔術師マジックス", "フェアリー・ライフ"], mana: X(6, AG), grave: X(3, "フェアリー・ライフ") }, go: ["use 水の魔術師"], a: ["/バズレンダ/"], end: (a) => a.h.length === 4, v: 1 },
  { q: 33273, t: "九十九語：デッドダムドの「重ねた時」は使えない", A: { hand: ["キングダム・オウ禍武斗／轟破天九十九語"], mana: ["SSS級天災 デッドダムド", "天災 デドダム"] }, B: { battle: [J] }, go: ["spell キングダム"], a: ["デドダム"], end: (a, b) => has(b.b, J) && has(a.b, "デッドダムド"), v: 1 },
  { q: 44182, t: "九十九語：相手の「相手のクリーチャーが出た時」もトリガーしない", A: { hand: ["キングダム・オウ禍武斗／轟破天九十九語"], mana: ["CRYMAX ジャオウガ", J], battle: [] }, B: { battle: ["ボン・キゴマイム／♪やせ蛙 ラッキーナンバー ここにあり"] }, go: ["spell キングダム"], end: (a, b) => has(a.b, J) && b.h.length === 0, v: 1 },
  { q: 47927, t: "九十九語：自分の「クリーチャーが出た時」もトリガーしない", A: { battle: ["雷鳴の守護者ミスト・リエス"], hand: ["キングダム・オウ禍武斗／轟破天九十九語"], mana: [F, F] }, go: ["spell キングダム"], a: [YES, YES], end: (a) => has(a.b, F, 2) && a.h.length === 0, v: 1 },
  { q: 39941, t: "九十九語：シンカパワーも使えない", A: { battle: [], hand: ["キングダム・オウ禍武斗／轟破天九十九語"], mana: ["モモキング -旅丸-", "SSS級天災 デッドダムド"] }, go: ["spell キングダム"], a: ["旅丸", "旅丸"], end: () => true, v: 1 },
  { q: 33221, t: "JKスタジアム：ジャンケンに負けても引ける", A: { battle: ["Eのスポーツ JKスタジアム"] }, go: ["end"], end: (a) => a.h.length === 1, v: 1 },
  { q: 33067, t: "ティーゾリス：魚籠びっくんが戻った時を2回", A: { battle: [TZ, "魚籠びっくん"], gr: X(4, "ダラク 丙-二式") }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "hand", f: {} }])], a: ["魚籠"], end: (a) => has(a.b, "ダラク", 2), v: 1 },
  { q: 33066, t: "ティーゾリス：自分のクリーチャーが破壊された時だけ、ダフトファントマは2回", A: { battle: [TZ, "黒神龍装 ダフトファントマ", F] }, go: ["b:kill 予言者"], a: [YES, YES], end: (a) => a.g.length === 3, v: 1 },
  { q: 33064, t: "ティーゾリス：バトルゾーンで破壊された爆撃男は2回", A: { battle: [TZ, "爆撃男"] }, B: { battle: ["アクア・ガード", "アクア・ガード"] }, go: ["b:kill 爆撃男"], a: ["相:" + AG, "相:" + AG], end: (a, b, x) => b.b.length === 0 , v: 1 },
  { q: 33064.1, t: "ティーゾリス：手札から捨てられた爆撃男は1回", A: { battle: [TZ], hand: ["爆撃男"] }, B: { battle: ["アクア・ガード", "アクア・ガード"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {} }])], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 32500, t: "ザ・ヴェルデ：バトルゾーンからマナへはアンタップで置く", A: { battle: ["虹速 ザ・ヴェルデ"] }, go: ["b:tomana 虹速"], end: (a) => a.m.length === 1 && no(a.m, "↷"), v: 1 },
  { q: 32493, t: "スペルサイクリカ：フォース・アゲインで山札の下からは出せない", A: { battle: ["龍素記号Sr スペルサイクリカ"], hand: [FA] }, go: ["spell フォース"], a: ["スペルサイクリカ", YES], end: (a) => a.b.length === 0, v: 1 },
];
