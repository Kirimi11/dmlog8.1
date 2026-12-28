// 12-28（loops-web-2）：「ループ」と紹介されているが、決まりではループと認めない物。1つずつ手で進められることだけを見る
//   終わりがある物・相手の攻撃が来るたびに1回の物・ターンをまたぐ物（競技イベント運営ルールのループの項：1周を回数で宣言できるのは、1人のターンの中で、同じ所へ戻る物だけ）
const F = "予言者ファルシ", TC = "トラップ・コミューン", HY = "凶星王ダーク・ヒドラ", GY = "ギャラップ＝ギャロップ", CH = "チェシャ・ルピア", NK = "熱血の誓い", MG = "百発人形マグナム", SK = "影世界のシクミ", HB = "月を閉じ込めたヒバナ", DV = "黒神龍ネオ・ドボルザーク";
const NV = "天命龍装 ホーリーエンド／ナウ・オア・ネバー", SC = "龍素記号Sr スペルサイクリカ", EM = "音感の精霊龍 エメラルーダ", FZ = "エンドレス・フローズン・カーニバル", IT = "～凍てついた時間～", ZT = "「正義全帝」", ST = "破滅の時計 ザ・ストップ", SR = "不死の墓守 シヴァンリンネ", CL = "終末の時計 ザ・クロック", CM = "クリム・美心・ギャラクシー＜アガる！＞", BR = "ボルシャック・ドラゴン", KU = "予言者クルト", D = "天災 デドダム", GD = "紅神龍バルガゲイザー";
const n = (l, x) => l.filter((y) => y.includes(x)).length, X = (x, k) => Array(k).fill(x);
const turn = (x) => x.B.S().myTurn;
export default [
  { q: 1, t: "ファルシ×トラップ・コミューン：1周で手札も場も元へ（マナだけ減る）", A: { battle: [F, HY], hand: [TC, F], mana: X(D, 8), deck: 10 }, B: { battle: [KU] }, go: ["spell " + TC, "sum " + F], a: ["ライトブリンガー", F, KU, TC, F], end: (a, b) => n(a.h, TC) === 1 && n(a.h, F) === 1 && n(a.b, F) === 1 && !b.b.length },
  { q: 2, t: "クリム・美心：攻撃する時に手札のドラゴンを出す", A: { battle: [{ n: CM, hy: 1 }, KU], hand: [BR] }, B: { shield: 5 }, go: ["atk " + CM], a: [BR], end: (a) => n(a.b, BR) === 1 },
  { q: 3, t: "ギャロップ：進化していれば破壊されても1回だけ戻る", A: { battle: [{ n: GY, under: ["凶戦士ブレイズ・クロー"] }] }, B: {}, go: ["b:kill " + GY, "b:kill " + GY], end: (a) => n(a.g, GY) === 1 && !a.b.length },
  { q: 4, t: "チェシャ×熱血の誓い×マグナム：破壊と蘇生", A: { battle: [CH, NK, MG], hand: [KU] }, B: {}, go: ["put " + KU], a: [CH, CH, CH, KU], end: (a) => n(a.b, CH) === 1 && n(a.g, KU) === 1 },
  { q: 5, t: "ヒバナ×シクミ：攻撃2回を受けて、シクミがシールドへ戻る", A: { shield: [SK], grave: [HB], deck: 20 }, B: { battle: [BR, GD] }, go: ["end", "b:start", "b:atk " + BR, "b:atk " + GD], a: [HB, HB, SK], end: (a) => n(a.s, SK) === 1 && n(a.g, HB) === 1 },
  { q: 6, t: "ドボルザーク×チェシャ：ブロック2回で元へ", A: { battle: [DV], grave: [CH] }, B: { battle: [BR, GD] }, go: ["end", "b:start", "b:atk " + BR, "b:atk " + GD], a: [DV, CH, "=/^する/"], end: (a) => n(a.b, DV) === 1 && n(a.g, CH) === 1 },
  { q: 7, t: "ナウ・オア・ネバー：割られても、またシールドへ", A: { shield: [NV], hand: [SC, EM] }, B: { battle: ["凶戦士ブレイズ・クロー"] }, go: ["end", "b:start", "b:atk ブレイズ"], a: [SC, NV, EM, "=" + NV], end: (a) => n(a.s, "ネバー") === 1 && n(a.h, SC) === 1 && n(a.h, EM) === 1 },
  { q: 8, t: "エンドレス・フローズン・カーニバル：スノーフェアリー5体で唱え、次の相手のターンはアンタップしない", A: { hand: [FZ, ...X("雪精 ジャーベル", 5)] }, B: { battle: [KU, BR], mana: X(D, 3) }, go: ["use " + FZ, "end", "b:start"], a: ["/かわりに|代わりに/", X("ジャーベル", 5).join("+")], end: (a, b) => b.b.every((y) => y[0] === "↷") && b.m.every((y) => y[0] === "↷") && n(a.g, FZ) === 1 },
  { q: 9, t: "凍てついた時間：相手が召喚以外で出したら、ターンの残りをとばす", A: { battle: [IT] }, B: { hand: [KU] }, go: ["end", "b:start", "b:put " + KU], a: ["/使う|とばす/"], end: (a, b, x) => !turn(x) },
  { q: 10, t: "ザ・ストップ：表向きでシールドへ行くと、ターンの残りをとばす", A: { battle: [ST] }, B: { battle: [BR] }, go: ["end", "b:start", "b:kill " + ST], a: [], end: (a, b, x) => n(a.s, ST) === 1 && !turn(x) },
  { q: 11, t: "シヴァンリンネ：離れた時にザ・クロックを出して、ターンの残りをとばす", A: { battle: [SR], grave: [CL] }, B: {}, go: ["end", "b:start", "b:kill " + SR], a: ["/^する|^使う/", CL], end: (a, b, x) => n(a.b, CL) === 1 && !turn(x) },
  { q: 12, t: "攻撃中に破壊されても、エスケープで残れば攻撃は続く", A: { battle: ["Celeb k'Reine"], shield: 5 }, B: { battle: ["特攻秘宝カースガイ"], shield: 5 }, go: ["atk Celeb"], a: ["/^する|^使う|エスケープ/"], b: ["Celeb"], end: (a, b) => n(a.b, "Celeb") === 1 && b.s.length === 2 },
];
