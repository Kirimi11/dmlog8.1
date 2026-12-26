// 残り：選び方（2）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DD = "天災 デドダム", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]);
const tapd = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return id != null && !!s.cards[id].tap; };
const MR = "深淵の壊炉 マーダン＝ロウ", AP = "アカシック・パラレル", AT = "あたりポンの助", GG = N("ガシャゴン"), SG = N("ステゴロ・カイザー"), RY = N("卍月 ガ・リュザーク");
const become = (n) => ({ A: { hand: [AP] }, B: { battle: [n], hand: [F, F] } });
export default [
  { q: 42956, t: "ブラッドゥ：墓地が0枚でも選べて、シャッフルする", A: { hand: [GG], deck: [BS, ...X(29, F)] }, go: ["spell 凶鬼98号"], a: ["/自分/"], end: (a) => a.h.length === 1 && a.d.length + a.h.length === 30, v: 1 },
  { q: 42539, t: "インフェル星樹：獣でないジャシン帝は「獣ではないカード」", A: { hand: ["インフェル星樹"] }, B: { battle: [N("深淵の支配者ジャシン")] }, go: ["put インフェル"], a: ["相:ジャシン"], end: (a, b) => b.b.length === 0 && b.m.length === 1, v: 1 },
  { q: 42526, t: "お清めシャラップ：墓地から選ばなければシャッフルしない", A: { hand: [SG], deck: [F, BS, F, F, F] }, go: ["spell 闘争"], end: (a) => a.d[0] === BS && a.m.length === 1, v: 1 },
  { q: 42473, t: "モンジロー：サソリスがいれば、サソリスレイジを出せる", A: { battle: [N("モンジロー"), "龍覇 サソリス"], mana: [N("サソリスレイジ")] }, go: ["end", "wait 1"], a: ["レイジ"], end: (a) => has(a.b, "レイジ"), v: 1 },
  { q: 42472, t: "モンジロー：サソリスレイジがいても、サソリスは出せない", A: { battle: [N("モンジロー"), N("サソリスレイジ")], mana: ["龍覇 サソリス"] }, go: ["end", "wait 1"], a: ["龍覇 サソリス"], end: (a) => a.b.length === 2, v: 1 },
  { q: 41473, t: "バーナイン＋スロットンの心絵：先に引いてから選択肢を選べる", A: { battle: [N("バーナイン")], hand: ["スロットンの心絵"], deck: [BS, F, F, F] }, go: ["put スロットン"], a: ["バーナイン", YES, "効果 1"], end: (a) => a.h.length === 2, v: 1 },
  { q: 41438, t: "海黒環2枚：それぞれ選べる", A: { battle: ["ナーガの海黒環", "ナーガの海黒環"], grave: [F] }, B: { hand: [F] }, go: [fx("A", [P("grave", "hand")])], a: ["クルト", "効果 2", "効果 1"], end: (a, b) => a.h.length === 2 && b.h.length === 0, v: 1 },
  { q: 41293, t: "ブラキオ龍樹がいても、夢幻無月の門は宣言できる", A: { hand: [N("ドゥポイズ"), "ガル・ラガンザーク"], battle: [N("ドゥポイズ")], grave: X(3, N("ドゥポイズ")) }, B: { battle: ["ブラキオ龍樹"] }, go: ["put 堕魔"], a: ["宣:ラガンザーク", YES], end: (a) => has(a.b, "ラガンザーク"), v: 1 },
  { q: 41087, t: "ポンの助：モモキングーMAXは2体残せない", A: { battle: [N("モモキングーMAX".replace("ー", "-"))] , hand: [AT] }, go: ["put あたり"], end: () => true, v: 1 },
  { q: 40914, t: "アカシック・パラレル：デドダムになっても「出た時」は使えない", ...become(DD), go: ["put アカシック"], a: ["デドダム"], end: (a) => a.h.length === 0 && a.m.length === 0, v: 1 },
  { q: 40909, t: "アカシック・パラレル：イワシンになって破壊されても「墓地に置かれた時」は使えない", ...become("一なる部隊 イワシン"), go: ["put アカシック", fx("A", [P("battle", "grave")])], a: ["イワシン", "イワシン", YES], end: (a) => a.h.length === 0 && a.g.length === 1 && has(a.g, "パラレル"), v: 1 },
  { q: 40908, t: "アカシック・パラレル：飛行男になって破壊されたら「破壊された時」を使える", ...become("飛行男"), go: ["put アカシック", fx("A", [P("battle", "grave")])], a: ["飛行男"], end: (a, b) => b.h.length === 1 && has(a.g, "パラレル"), v: 1 },
  { q: 40901, t: "アカシック・パラレル：「このカードがバトルゾーンから墓地に置かれた時」は使える", ...become(N("ディダノス ＜")), go: ["put アカシック", fx("A", [P("battle", "grave")])], a: ["ディダノス"], end: (a, b) => b.h.length === 0, v: 1 },
  { q: 40900, t: "アカシック・パラレル：ポンの助になっても、どの名前も選んでいない", ...become(AT), go: ["put アカシック"], a: ["ポンの助"], end: (a, b, x) => a.b.length === 1 && !JSON.stringify(x.A.st().cards).includes('"igName":"'), v: 1 },
  { q: 40890, t: "アカシック・パラレル：ガイハートの装備はうつらない", A: { hand: [AP] }, B: { battle: [J, N("銀河大剣")] }, go: [(x) => x.B.S().change("点検", (s) => { const [a, g] = s.z.battle; s.cards[g] = { ...s.cards[g], cross: a }; }), "put アカシック", "atk 解体"], a: ["ジェニー"], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 40489, t: "アマテ・ラジアル：クリスタル・メモリーで山札から加えられる", A: { hand: [N("アマテ・ラジアル")], deck: ["クリスタル・メモリー", BS, F, F, F] }, go: ["put 龍素"], a: ["メモリー", "メモリー", "ボルシャック"], end: (a) => has(a.h, BS), v: 1 },
  { q: 40392, t: "ウキドゥ：シールドがなければシールド化できない", A: { hand: [N("ウキドゥ")], shield: 0 }, go: ["spell 堕呪"], a: ["/自分/", YES], end: (a) => a.s.length === 0 && a.h.length === 1, v: 1 },
  { q: 40279, t: "アルカディア・グローリー：下のカードもバラバラに表向きのシールドへ", A: { hand: ["天聖王儀 アルカディア・グローリー"] }, B: { battle: [{ n: "卍 デ・スザーク 卍", under: X(4, N("ドゥポイズ")) }] }, go: ["spell 天聖"], a: ["スザーク", "スザーク"], end: (a, b, x) => { const s = x.B.st(); return b.s.length === 10 && s.z.shield.filter((i) => s.cards[i].up).length === 5; }, v: 1 },
  { q: 40246, t: "サーディン：玄渦がいても、シャッフルだけする", A: { hand: ["缶隊長 サーディン"], grave: [F, F], deck: [BS, ...X(29, F)] }, B: { battle: [N("玄渦")] }, go: ["put 缶隊長"], a: ["/自分/"], end: (a) => a.g.length === 2 && a.d.length === 30 && a.d[0] !== BS, v: 1 },
  { q: 40237, t: "轟戦！：相手の2体をバトルさせられる", A: { hand: [N("轟戦")] }, B: { battle: [J, BS] }, go: ["spell 轟戦"], a: ["効果 2", "ジェニー+ボルシャック"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 39987, t: "ポンの助：灼熱ドロン・ゴーの「そうしたら」以降は無視されない", A: { hand: [AT] }, B: { battle: [N("灼熱の闘志")], hand: ["灼熱連鎖 テスタ・ロッサ"], deck: X(20, F) }, go: ["put あたり", die(N("灼熱の闘志"), "B")], a: ["灼熱連鎖"], b: ["灼熱の闘志", YES], end: (a, b) => has(b.b, "連鎖") && b.g.filter((n) => n === F).length === 5, v: 1 },
  { q: 39979, t: "ホワイト・ウィズダム：タップしている獣も選べて、次のターンにアンタップしない", A: { battle: [N("ホワイト・ウィズダム")] }, B: { battle: [{ n: J, tap: 1 }] }, go: [fx("A", [{ k: "top", n: 1, to: "shield" }]), "end", "wait 1"], a: ["ジェニー"], end: (a, b, x) => tapd(x, "B", J), v: 1 },
  { q: 39861, t: "調和と暴動の混乱：オニカマスは破壊できない", A: { battle: [BS], hand: [N("調和と暴動")] }, B: { battle: [N("異端流し")] }, go: ["spell 調和", "atk ボルシャック"], a: ["オニカマス"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 39789, t: "オルゼキア：持ち主が自分で選んだアポロヌスでは、マナは墓地に行かない", A: { hand: ["魔刻の斬将オルゼキア"], mana: 3 }, B: { battle: ["超神星アポロヌス・ドラゲリオン", F] }, go: ["put 魔刻"], a: ["オルゼキア"], end: (a, b) => a.m.length === 3 && b.b.length === 0, v: 1 },
  { q: 39668, t: "アブソリアス・ガード：自分の獣がいなくても相手をシールド化", A: { hand: [N("アブソリアス")] }, B: { battle: [J] }, go: ["spell アブソリアス"], a: ["ジェニー"], end: (a, b) => b.b.length === 0 && b.s.length === 6, v: 1 },
  { q: 39421, t: "カァテンコヲル：SIIFUは出せない", A: { hand: [N("カァテンコ"), "U・S・A・SIIFU", F, F] }, go: ["put 劇場"], a: ["SIIFU"], end: (a) => a.b.length === 1 && has(a.h, "SIIFU"), v: 1 },
  { q: 39868, t: "寄成ギョウ：ジャストダイバーを使うのはギョウの持ち主", A: { hand: [N("R.S.S. アアル"), "スパイラル・ゲート"] }, B: { battle: [N("寄成ギョウ")], hand: ["スパイラル・ゲート"] }, go: ["put R.S.S.", "b:spell スパイラル"], b: ["アアルカイト"], end: (a, b) => (console.log(a.b, a.h, b.b), true), v: 1 },
];
