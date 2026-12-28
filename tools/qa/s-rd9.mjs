// 読んだだけだった質問を動かす（9）：コストと使い方（その3・日付のない古い質問）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, tp = (a) => a.m.filter((n) => n.includes("↷")).length;
export default [
  { q: 31624, t: "ニュー・ディアボロス：破壊しても払えなければ使えない", A: { battle: [J], hand: ["逆襲の支配者 ニュー・ディアボロス"], mana: X(5, DD) }, ...PM, go: ["use 逆襲"], end: (a) => (console.log(a.b, a.h), true), v: 1 },
  { q: 38011, t: "ワンコピー：コスト7以下がいなければ何も出ない", A: { hand: [N("名犬機 ワンコピー／")], mana: [J] }, go: ["put 名犬機"], end: (a) => a.b.length === 1 && a.m.length === 2, v: 1 },
  { q: 37885, t: "サファイア・ウィズダム：引くのは自分", A: { hand: [J], mana: X(4, "デーモン・ハンド") }, B: { battle: ["サファイア・ウィズダム"] }, ...PM, go: ["sum ジェニー"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 37841, t: "ヨー・サーク：マナのコスト1はコストを払って召喚", A: { battle: ["D2Y ヨー・サーク"], mana: [N("凶戦士ブレイズ・クロー"), BS, LF] }, ...PM, go: ["zuse 凶戦士"], end: (a) => has(a.b, "ブレイズ") && a.m.length === 2, v: 1 },
  { q: 37840, t: "ダースシスK：代わりのコスト（マナがなくても）", A: { battle: [J], hand: ["暗黒鎧 ダースシスK", F] }, ...PM, go: ["use 暗黒鎧"], a: ["/代わり/", "ジェニー", "クルト"], end: (a) => (console.log(a.b, a.g), has(a.b, "ダースシス") && a.g.length === 3), v: 1 },
  { q: 37839, t: "ダースシスK：手札がなければ代わりのコストは使えない", A: { battle: [J], hand: ["暗黒鎧 ダースシスK"] }, ...PM, go: ["use 暗黒鎧"], end: (a) => has(a.b, "ジェニー") && !a.g.length, v: 1 },
  { q: 37788, t: "シャッフ：呪文のコストは元のコストで見る", A: { battle: [N("氷牙フランツI世")], hand: [N("有象夢造")], mana: X(6, DD) }, B: { hand: ["奇天烈 シャッフ"] }, ...PM, go: ["b:put 奇天烈", "use 有象"], b: ["数:4"], end: (a) => has(a.h, "有象夢造"), v: 1 },
  { q: 37204, t: "マスター・セブン：マナ武装7で全部の能力", A: { battle: ["熱血龍 マスター・セブン"], mana: X(7, BS) }, B: { shield: 5 }, go: ["atk 熱血龍"], end: (a, b) => b.s.length === 2, v: 1 },
  { q: 37186, t: "ザ＝デッドマン：5文明1枚ずつで使える", A: { battle: ["龍覇 ザ＝デッドマン"], hand: ["ボルシャック・ドラゴン"], mana: [F, AH, J, BS, LF] }, ...PM, go: ["use ボルシャック"], a: ["/5文明|光水闇火自然|デッドマン/"], end: (a) => (console.log(a.b, tp(a)), has(a.b, "ボルシャック")), v: 1 },
  { q: 37176, t: "ザウロディレクス：選ぶ枚数は自由", A: { hand: ["始英雄 ザウロディレクス"], deck: ["青銅の鎧", BR, F, J, F] }, go: ["put 始英雄"], a: ["青銅の鎧"], end: (a) => a.h.length === 1, v: 1 },
  { q: 37147, t: "タイガニトロ：相手の手札が1枚なら捨てない", A: { battle: ["爆霊魔 タイガニトロ"], mana: X(5, J) }, B: { hand: [F] }, go: ["end"], end: (a, b) => b.g.length === 0, v: 1 },
  { q: 37147, t: "タイガニトロ：3枚なら1枚残して捨てる", A: { battle: ["爆霊魔 タイガニトロ"], mana: X(5, J) }, B: { hand: [F, F, F] }, go: ["end"], end: (a, b) => b.g.length === 2, v: 1 },
  { q: 37074, t: "龍素解析：手札が0でもシャッフルして4枚引く", A: { hand: ["龍素解析"] }, go: ["spell 龍素解析"], end: (a) => a.h.length === 4, v: 1 },
  { q: 37041, t: "マクノカ＆ヌクノカ：両方選んだら、置いたカードでなくても戻せる", A: { battle: [N("暴走龍 5000GT")], hand: [N("一極両得")], mana: [BS], deck: [J, F] }, go: ["spell 一極"], a: ["効果 1"], end: (a) => (console.log(a.m, a.h, a.b), true), v: 1 },
  { q: 37033, t: "阿弥陀ハンド：シールドが0でも破壊できる", A: { hand: ["阿弥陀ハンド"], shield: [] }, B: { battle: [J] }, go: ["spell 阿弥陀"], end: (a, b) => !b.b.length, v: 1 },
  { q: 37001, t: "キャロルの空中ライブ：クリーチャーがいなければ引けない", A: { hand: ["キャロルの空中ライブ"] }, go: ["spell キャロルの"], end: (a) => a.h.length === 0, v: 1 },
  { q: 36966, t: "ワイの龍炎：7体なら、あとで減っても +77777", A: { battle: X(7, "無重力 ナイン"), hand: ["必殺！ワイの龍炎"] }, go: ["spell 必殺", die], a: ["ナイン"], end: (a, b, x) => pw(x.A, "ナイン") === 1000 + 77777, v: 1 },
  { q: 36935, t: "サリックス：マナからエグザイルを召喚（自身のマナも使える）", A: { battle: ["呼ぶ者 サリックス"], mana: ["爆霊魔 タイガニトロ", LF] }, ...PM, go: ["zuse タイガニトロ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 36921, t: "ブータン両成敗：自分にいなくても、相手は1体破壊", A: { hand: ["ブータン両成敗"] }, B: { battle: [J, BS] }, go: ["spell ブータン"], b: ["ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 36900, t: "デス・ゲート：相手にアンタップがいなければ出せない", A: { hand: ["地獄門デス・ゲート"], grave: [F] }, B: { battle: [{ n: BS, tap: 1 }] }, go: ["spell 地獄門"], end: (a, b) => !a.b.length && b.b.length === 1, v: 1 },
  { q: 36832, t: "神々しき光：シールド・ゴー持ちでも裏向きのシールドになる", A: { hand: ["神々しき光"] }, B: { battle: ["呼ぶ者 サリックス", J] }, go: ["spell 神々しき"], b: ["サリックス+ジェニー"], end: (a, b) => (console.log(b.s), !b.b.length && b.s.length === 7 && no(b.s, "表")), v: 1 },
  { q: 36773, t: "空腹の超人：マナの無色を、コストを払って召喚", A: { battle: ["空腹の超人"], mana: ["神聖鬼 デトロイト・テクノ", ...X(7, LF)] }, ...PM, go: ["zuse 神聖鬼"], end: (a) => has(a.b, "デトロイト") && tp(a) >= 6, v: 1 },
  { q: 36723, t: "フレッシュ・レモン2体：3番目の召喚は6少なく", A: { battle: ["剛勇妖精フレッシュ・レモン", "剛勇妖精フレッシュ・レモン"], hand: [N("凶戦士ブレイズ・クロー"), N("凶戦士ブレイズ・クロー"), "大喰の超人"], mana: [...X(4, BS), ...X(4, LF)] }, ...PM, go: ["use 凶戦士", "use 凶戦士", "use 大喰"], end: (a) => (console.log(a.b.length, a.h, tp(a), a.g), a.b.length === 5 && tp(a) <= 4), v: 1 },
  { q: 36689, t: "カンタービレ2体：マナからドラゴンを2体召喚できる", A: { battle: ["偽りの王 カンタービレ", "偽りの王 カンタービレ"], mana: [BS, BS, ...X(12, BS)] }, ...PM, go: ["zuse ボルシャック", "zuse ボルシャック", "zuse ボルシャック"], end: (a) => (console.log(a.b.length, tp(a)), a.b.length === 4), v: 1 },
  { q: 36681, t: "ピーチ・プリンセス：自身が2番目なら、次は3番目なので下がらない", A: { hand: [N("凶戦士ブレイズ・クロー"), "剛勇妖精ピーチ・プリンセス", "青銅の鎧"], mana: [BS, ...X(9, LF)] }, ...PM, go: ["use 凶戦士", "use 剛勇妖精", "use 青銅"], a: [YES], end: (a) => (console.log(a.b, tp(a)), tp(a) === 7), v: 1 },
  { q: 36666, t: "タキシード：シールドが1枚でも召喚できる", A: { hand: ["最愛の堕天タキシード"], shield: [F] }, go: ["put 最愛"], end: (a) => a.b.length === 1 && !a.s.length, v: 1 },
  { q: 36655, t: "ボルカニック・アロー：シールドが0でも使える", A: { hand: ["ボルカニック・アロー"], shield: [] }, B: { battle: [J] }, go: ["spell ボルカニック"], a: ["相:ジェニー"], end: (a, b) => !b.b.length, v: 1 },
  { q: 36519, t: "五武吸魂：自分の場の文明ひとつにつき -2000", A: { battle: [J, BS], hand: ["五武吸魂"] }, B: { battle: [BS] }, go: ["spell 五武"], end: (a, b, x) => pw(x.B, "ボルシャック") === 2000, v: 1 },
  { q: 36502, t: "デス・サンライズ：あとで闇のマナを増やしても変わらない", A: { hand: ["炎獄デス・サンライズ", J], mana: [J, J] }, B: { battle: [BS] }, go: ["spell 炎獄", fx("A", [P("hand", "mana", {}, { cond: "カード" })])], end: (a, b, x) => (console.log(pw(x.B, "ボルシャック")), pw(x.B, "ボルシャック") === 4000), v: 1 },
  { q: 36471, t: "打つべしナウを2度：どちらかを攻撃すればよい", A: { battle: [J, BS], hand: ["ドンドン打つべしナウ", "ドンドン打つべしナウ"] }, go: ["spell ドンドン", "spell ドンドン"], a: ["ジェニー", "ボルシャック"], end: (a) => a.b.filter((n) => n.includes("↷")).length === 2, v: 1 },
  { q: 36277, t: "ガガマル：マナ爆誕のコストも2少なく", A: { battle: ["大地幻獣ガガマル"], mana: [N("アラゴト・ムスビ"), ...X(5, LF)] }, ...PM, go: ["zuse アラゴト"], end: (a) => (console.log(a.b, tp(a)), has(a.b, "アラゴト")), v: 1 },
  { q: 40415, t: "プロト・ギガハート：テック団なら、龍解したオウギンガ・ゼロも手札（超次元）へ", A: { hand: ["テック団の波壊Go！"] }, B: { hand: ["龍覇 グレンアイラ"], mana: [DD, BS], hyper: ["無敵剣 プロト・ギガハート"] }, go: ["b:put 龍覇", "spell テック団"], a: ["効果 1"], b: ["プロト"], end: (a, b, x) => (console.log(b.b, b.h, x.B.st().z.hyper.length), has(b.b, "グレンアイラ") && b.b.length === 1), v: 1 },
  { q: 3, t: "プロト・ギガハート：1体だけ手札に戻される時", A: {}, B: { hand: ["龍覇 グレンアイラ"], mana: [DD, BS], hyper: ["無敵剣 プロト・ギガハート"] }, go: ["b:put 龍覇", "bounce グレンアイラ"], a: ["相:グレンアイラ"], b: ["プロト"], end: (a, b, x) => (console.log(b.b, b.h, x.B.st().z.hyper.length), has(b.b, "グレンアイラ") && b.b.length === 2), v: 1 },
  { q: 3, t: "プロト・ギガハート：ウエポンだけ手札に戻される時は超次元へ", A: { hand: ["テック団の波壊Go！"] }, B: { hand: ["龍覇 グレンモルト"], mana: [DD, BS], hyper: ["無敵剣 プロト・ギガハート"] }, go: ["b:put 龍覇", "spell テック団"], a: ["効果 1"], b: ["プロト"], end: (a, b, x) => (console.log(b.b, b.h, x.B.st().z.hyper.length), b.b.length === 1 && x.B.st().z.hyper.length === 1), v: 1 },
  { q: 3, t: "悪夢卍 ミガワリ：装備したクリーチャーが破壊される時、龍解して残る", A: {}, B: { hand: ["龍覇 グレンアイラ"], mana: [DD, BS, J], hyper: ["悪夢卍 ミガワリ"] }, go: ["b:put 龍覇", "kill グレンアイラ"], a: ["グレンアイラ"], b: ["ミガワリ"], end: (a, b) => (console.log(b.b, b.g), b.b.length === 2), v: 1 },
];
