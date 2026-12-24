// 全カード点検（12-24・担当 ha：A2-09〜13）：文の途中の語が抜けていたもの（純粋な関数だけ）

// ---------- 文の言いかえ（cleanText0 の normGA の後） ----------
const RULES_HA = [
  // スパイク・スピーゲル：手札から出した時も引いていた
  [/(^|\n)このクリーチャーが、自分の手札以外のどこからでも(?:バトルゾーンに)?出た時、/g, "$1このクリーチャーが出た時、自分の手札以外から出ていれば、"],
  // 自然星人・ドルツヴァイ・アステリオ：1枚も置けなかった（数えた枚数が続く文に渡っていなかった）
  [/自分のマナゾーンにあるカードを数える。それと同じ枚数(?:のカード)?を、?自分の山札の上から(?:マナゾーンにタップして|タップしてマナゾーンに)置いてもよい。/g, "【HAMANA2】。"],
  // ビギニング・ザ・メラビート：山札の下に置かれず、その場で1枚引いていた（メラビート・ザ・ジョニーと同じ書き方に）
  [/このターンの終わりに、それを自分の山札の一番下に置く。下に置いたら、カードを1枚引く。/g, "このターンの終わりに、それらを好きな順序で自分の山札の一番下に置き、その後、こうして下に置いたクリーチャー1体につき、カードを1枚引く。"],
];
export function normHA(t0) {
  let t = String(t0 || "");
  for (const [a, b] of RULES_HA) t = t.replace(a, b);
  return t;
}
// ---------- parseFilter の先頭 ----------
export function filterHA(p) {
  if (/^クリーチャー以外のカード$/.test(String(p || ""))) return { notType: "クリーチャー" }; // ダイナボルト ＜エタフェニ.Star＞・ヤミノカムスター：クリーチャーも選べた
  const m = String(p || "").match(/^《([^》]+)》または名前に《([^》]+)》とあるクリーチャー$/); // The ネギミソ漢：《名人》の方が抜けていた
  if (m) return { nameAny: [m[1], m[2]], type: "クリーチャー" };
  return null;
}
// ---------- 1文の読み取り（parseSentence の先頭） ----------
export function sentHA(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  // 弾丸のリュウセイ・リボルバー・未知なる弾丸 リュウセイ：選んだ6枚の方が墓地に置かれていた
  if ((m = s.match(/^カードを(\d+)枚自分のマナゾーンから選び、残りを墓地に置く$/))) return [{ k: "pick", from: "mana", n: +m[1], upTo: false, may: false, to: "grave", bottom: false, tap: false, f: {}, cond: "カード", keep: true }];
  if ((m = s.match(/^自分の手札を(\d+)枚選び、残りを(?:すべて)?捨てる$/))) return [{ k: "pick", from: "hand", n: +m[1], upTo: false, may: false, to: "grave", bottom: false, tap: false, f: {}, cond: "手札", keep: true }]; // 「ぶっ飛び特攻ッス!」：選んだ方を捨てていた
  if ((m = s.match(/^自分のクリーチャーを(\d+)体選び、残りのクリーチャーを自分のマナゾーンに置く$/))) return [{ k: "pick", from: "battle", n: +m[1], upTo: false, may: false, to: "mana", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "クリーチャー", keep: true }]; // オニオン・リング
  // 天体かんそ君・夢のジョー星：1枚を山札の上に置くだけだった（ほかの行き先が抜けていた）
  if ((m = s.match(/^そのうち(?:の)?1枚ずつ、((?:(?:手札|マナゾーン|墓地|山札の下)、)+)山札の上に置く$/)))
    return [...m[1].split("、").filter(Boolean).map((w) => ({ k: "pick", from: "look", n: 1, upTo: false, may: false, to: { 手札: "hand", マナゾーン: "mana", 墓地: "grave", 山札の下: "deck" }[w], bottom: w === "山札の下", tap: false, f: {}, cond: `${w}に${w === "手札" ? "加える" : "置く"}カード` })), { k: "rest", to: "deck", bottom: false, shuffle: false, ordered: false }];
  if (s === "【HAMANA2】") return [{ k: "top", n: 1, per: { zone: "mana", f: {}, w: "", tapf: null, other: false }, up: false, tap: true, to: "mana", may: true }];
  // 地獄極楽トラップ黙示録：シールドしか選べなかった
  if (/^相手の、?クリーチャー1体またはシールドを1つ選び、持ち主のマナゾーンに置く$/.test(s)) return [{ k: "modes", n: 1, rep: false, text: "どちらをマナゾーンに置くか選ぶ", options: [
    { text: "相手のクリーチャーを1体選び、持ち主のマナゾーンに置く", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "mana", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選び、持ち主のマナゾーンに置く" }] },
    { text: "相手のシールドを1つ選び、持ち主のマナゾーンに置く", steps: [{ k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "mana", f: {}, tapf: null, cond: "", text: "相手のシールドを1つ選び、持ち主のマナゾーンに置く" }] },
  ] }];
  // 逆転のオーロラ：バトルゾーンのクリーチャーから選んでいた
  if (/^自分のシールドを好きな(?:数|枚数)、?(?:自分の)?マナゾーンに置く$/.test(s)) return [{ k: "pick", from: "shield", n: 99, upTo: true, may: true, to: "mana", bottom: false, tap: false, f: {}, cond: "自分のシールド" }];
  // サイバー・K・ウォズレック：相手の墓地から選ぶ分は手で処理していた
  if (s === "【A10:WOZ】") {
    const own = (n) => [{ k: "pick", from: "grave", n, upTo: true, may: true, to: "cast", f: { type: "呪文", max: 3 }, cond: "コスト3以下の呪文" }, { k: "spellto", to: "deck", bottom: true, target: "it", now: true, text: "唱えた呪文を持ち主の山札の下に置く" }];
    const opp = (n) => [{ k: "fxc7", op: "ocastg", n, bot: true, kmax: 3, text: `相手の墓地にあるコスト3以下の呪文を${n === 1 ? "1枚" : `${n}枚まで`}、コストを支払わずに唱える（その後、持ち主の山札の下へ）` }];
    return [{ k: "modes", n: 1, rep: false, text: "コスト3以下の呪文を合計2枚まで、だれの墓地から選ぶか", options: [
      { text: "自分の墓地から2枚まで唱える", steps: own(2) },
      { text: "自分の墓地から1枚と、相手の墓地から1枚を唱える", steps: [...own(1), ...opp(1)] },
      { text: "相手の墓地から2枚まで唱える", steps: opp(2) },
    ] }];
  }
  return null;
}
// 自分のクリーチャーを「タップしてもよい」：タップしているクリーチャーは選べない（タップした数を数えるカード・「そうしたら」のカードで、何もせずに得をしていた）
const tapHA = (x) => (x.k === "pick" && x.from === "battle" && x.to === "tap" && !x.either && (x.may || x.upTo) && !x.tapf ? { ...x, tapf: "untapped" } : x);
// 「《A》、《B》、《C》のいずれか」：f.any は名前を見ないので、どのカードも選べた（真実の名 ラゴン・NEX）
const nameHA = (x) => (x.k === "pick" && x.f && x.f.any && x.f.any.every((a) => a.name && Object.keys(a).length === 1) ? { ...x, f: { ...x.f, any: undefined, nameAny: x.f.any.map((a) => a.name) } } : x);
// 与える手順の文にあるのに効いていなかったもの：「ブロックされない」の書き方のゆれ・「攻撃もブロックもされない」・「パワーN以下のクリーチャーにブロックされない」・「シールドをさらに1枚ブレイクする」
export function grantHA(x) {
  if (x.k !== "grant" || !x.text || !/ブロック/.test(x.text)) return x;
  const add = (y, k) => ((y.kws || []).includes(k) ? y : { ...y, kws: [...(y.kws || []), k] });
  let y = x;
  const m = y.text.match(/、パワー(\d+)以下のクリーチャーにブロックされ(?:ない|ず)/);
  if (m) y = add(y, `このクリーチャーは、パワー${m[1]}以下のクリーチャーにブロックされない`); // 護蓮妖精ミスティーナ
  if (/攻撃もブロックもされない$/.test(y.text)) y = add({ ...y, text: y.text.replace(/攻撃もブロックもされない$/, "攻撃されない（ブロックもされない）") }, "ブロックされない"); // サーフ a.k.a. 無敵・ナレーターの助・漂流大陸の進撃・海底歩き カグッツ
  if (/(?:クリーチャーは|、|・)ブロックされ(?:ない$|ず、)/.test(y.text)) y = add(y, "ブロックされない"); // 超次元ブルーホワイト・ホール・コバシーラ・ポコポーコ など
  if (/よりパワーの小さいクリーチャーにブロックされない$/.test(y.text)) y = { ...y, text: y.text.replace(/よりパワーの小さい/, "よりパワーが小さい") }; // 自己暗示の儀式
  const b = !y.bplus && !y.dynPow && y.text.match(/シールドをさらに(\d+)(?:枚|つ)ブレイク(?:し、|する)/);
  if (b) y = { ...y, bplus: +b[1] }; // ドスコイ・イチバンボシ
  return y;
}
// 「〜は、Aされず、B」：実行は「離れない」「選ばれない」「攻撃されない」の書き方しか見ないので、2つに分ける
function splitHA(x) {
  if (x.k !== "grant" || !x.text) return [x];
  let m = x.text.match(/^(.+?、)(自分のクリーチャー(?:すべて)?は|そのクリーチャーは)相手に選ばれず、攻撃されない$/); // 悪魔世界の激流
  if (m) return [{ ...x, text: `${m[1]}${m[2]}相手に選ばれない` }, { ...x, power: 0, kws: [], bplus: 0, text: `${m[1]}${m[2]}攻撃されない` }];
  m = x.text.match(/^このターン、自分のクリーチャーはバトルゾーンを離れず、次の自分のターンのはじめまで「([^」]+)」を得る$/); // 龍装者 フィフス
  if (m) return [{ ...x, kws: [], until: "turn", text: "このターン、自分のクリーチャーはバトルゾーンを離れない" }, { ...x, until: "mystart", kws: [m[1]], text: `次の自分のターンのはじめまで、自分のクリーチャーすべてに「${m[1]}」を与える` }];
  return [x];
}
// ---------- 読み取った手順の後始末（parseSentence の後） ----------
export function postHA(s0, steps0) {
  if (!steps0 || !steps0.length) return steps0;
  const s = String(s0 || "");
  const steps = steps0.some((x) => x.k === "grant" || x.k === "pick") ? steps0.flatMap(splitHA).map((x) => nameHA(tapHA(grantHA(x)))) : steps0;
  // 「マナゾーンからカードを1枚、表向きのまま、新しいシールドとして」（暴座の羊駱駝）：裏向きになっていた
  if (/表向きのまま、?新しいシールドとして/.test(s) && !/相手|持ち主/.test(s)) return steps.map((x) => (x.k === "pick" && x.to === "shield" && !x.up ? { ...x, up: true } : x));
  // 「もう1枚を表向きにシールド化する」（「絶対の楯騎士」）
  if (/もう1枚を表向きにシールド化/.test(s)) return steps.map((x) => (x.k === "pick" && x.from === "look" && x.to === "shield" ? { ...x, up: true } : x));
  // 「相手の墓地にあるカードの枚数以下のコストを持つ、相手のクリーチャー」（床弾坊）：自分の墓地を数え、どのクリーチャーも選べなかった
  if (/相手の墓地にあるカードの枚数以下のコストを持つ、?相手のクリーチャー/.test(s)) return steps.map((x) => (x.k === "oact" && x.f && x.f.word === "相手" ? { ...x, f: { type: "クリーチャー", dyn: { key: "max", cnt: { opp: "grave" }, add: 0 } }, cond: "相手の墓地の枚数以下のコストのクリーチャー" } : x));
  // 「シールドを1つブレイクする」：だれのシールドか書かれていない＝自分のシールドも選べる
  const b = s.replace(/^(?:その後、|そうしたら、|◆)*/, "").match(/^(?:このクリーチャーは、?)?シールドを(\d+)つブレイク(?:する|してもよい)。?$/);
  if (b && steps.length === 1 && steps[0].k === "oact" && steps[0].zone === "shield" && steps[0].who === "me") {
    const { upTo, may, ...x } = steps[0];
    return [{ k: "modes", n: 1, rep: false, text: `ブレイクするシールドを選ぶ`, options: [
      { text: `相手のシールドを${b[1]}つブレイクする`, steps: [{ ...x, upTo: false, may: false }] },
      { text: `自分のシールドを${b[1]}つブレイクする`, steps: [{ k: "pick", from: "shield", n: +b[1], upTo: false, may: false, to: "hand", brk: true, f: {}, cond: "ブレイクする自分のシールド" }] },
      ...(may ? [{ text: "ブレイクしない", steps: [] }] : []),
    ] }];
  }
  return steps;
}
// ---------- 条件（parseIf の先頭 → SoloPlay の ifOk で condHA） ----------
export function ifHA(c0) {
  const c = String(c0 || "").normalize("NFKC");
  if (/^自分の手札以外から出てい(?:れば|る)$/.test(c)) return { ha: { k: "entHand" }, neg: true }; // スパイク・スピーゲル
  return null;
}
export function condHA(h, s0, src, ctx) {
  if (h.k === "entHand") { const c = s0.cards[src]; return !!c && c.ent === "hand"; }
  return true;
}
// 数（SoloPlay の perCount）：{ ha }
export function perHA(p, s0, costOf) {
  if (p.ha === "lookCost") return (s0.z.look || []).reduce((a, id) => a + ((s0.cards[id] && costOf(s0.cards[id].c)) || 0), 0);
  return 0;
}
