// 零龍（ゼーロン）の「離れない」と、破壊の儀の数え方（担当 zeron）
// 実行は SoloPlay.jsx：place()（離れない）・代わりのコストの候補（フォーエバー・オカルトなど）・change（破壊の儀の数）
// ・zeronStay(card, power, mu) … バトルゾーンを離れないなら理由の文、離れるなら ""
//     《零龍》「このクリーチャーは、パワーが0以下の間離れず」：パワーが0以下の間は離れない（パワーが1以上なら離れて、ゲームに負ける）
//     《滅亡の起源 零無》「零龍カードは離れない」：零無がバトルゾーンにある間、お互いの零龍カード（零龍星雲・零龍の儀・零龍クリーチャー）は離れない（公式Q&A 33056・42654）
// ・代わりのコスト・置換の「かわりに破壊する」では、離れないクリーチャーは選べない（公式Q&A 40503 フォーエバー・オカルト・41459・40629）
// ・muOf(cards)               … カードの一覧に「零龍カードは離れない」（零無）があるか
// ・destroyedIds(prev, n, isCr) … この動きで破壊されたクリーチャー（墓地に置かれた・GR／サイキック／ドラグハートで墓地から戻った）
//     GRクリーチャー・サイキック・ドラグハートは、破壊されると墓地に置かれてすぐ超GR・超次元ゾーンに戻る（総合ルール 804.4b・806.4b・809.2b、公式Q&A 41648・34920）ので、破壊されたことになる
//     スター進化の一番上だけ墓地に置いたのも破壊（公式Q&A 40197）。「墓地に置くかわりにマナ」などの置換で墓地に行かなかったものは破壊ではない（公式Q&A 34924）
const nk = (s) => String(s || "").normalize("NFKC");

// 零龍カード（カードタイプに「零龍」とある：零龍星雲・零龍の儀・零龍クリーチャー。公式Q&A 33055）
export const isZeronCard = (card) => !!card && /零龍/.test(nk(card.t));
// 「零龍カードは離れない」を持つカード（滅亡の起源 零無）
export const zeronGuard = (card) => !!card && /(?:^|\n)\s*零龍カードは(?:バトルゾーンを)?離れない/.test(nk(card.e));
// 「このクリーチャーは、パワーが0以下の間離れず」（零龍）
export const pow0Stay = (card) => !!card && /このクリーチャーは、?パワーが0以下の間(?:、)?(?:バトルゾーンを)?離れ(?:ず|ない)/.test(nk(card.e));

// 担当 leftover-b：能力が無視されている（または失っている）クリーチャーか（一時的な効果 tmp の文で見る）
// 公式Q&A 41143：能力を無視された《零龍》は「パワーが0以下の間離れず」も無視されるので、パワー0のまま状況起因処理で破壊され、持ち主はゲームに負ける
// 公式Q&A 42654：ただし《滅亡の起源 零無》の「零龍カードは離れない」は零無の能力なので、零龍の能力を無視しても離れない
const IGN_RE = /能力をすべて無視|能力を無視する|(?:すべての|全ての)?能力を失/;
export const abilIgn = (tmp, id) => (tmp || []).some((t) => t && t.id === id && (IGN_RE.test(t.text || "") || IGN_RE.test(t.note || "")));
// 担当 leftover-b：《鬼槍の一撃》の鬼タイム「このターン、クリーチャーがバトルゾーンを離れない効果を無視する」（公式Q&A 34211：パワー0の零龍はすぐ破壊される）
export const noStayLine = (t) => /このターン、?クリーチャーが(?:バトルゾーンを)?離れない効果を(?:すべて)?無視する/.test(nk(t));
// noStay：覚えたターンの印（desKey と同じ形）。いまのターンの印と同じなら「離れない」を無視する
export const noStayOn = (s, key) => !!s && s.noStay != null && s.noStay === key;

export function zeronStay(card, power, mu, ign) {
  if (!card) return "";
  if (pow0Stay(card) && !ign && (power == null || power <= 0)) return "パワーが0以下の間は離れない"; // 担当 leftover-b：能力が無視されていたら離れる（公式Q&A 41143）
  if (mu && isZeronCard(card)) return "《滅亡の起源 零無》の効果で、零龍カードは離れない";
  return "";
}

export const muOf = (cards) => (cards || []).some((c) => zeronGuard(c));

export function destroyedIds(prev, n, isCr) {
  const back = n.desGo || [];
  return prev.z.battle.filter((id) => (n.z.grave.includes(id) || back.includes(id)) && prev.cards[id] && prev.cards[id].c && isCr(prev.cards[id].c));
}

// 破壊の儀の「このターン中、他に2体以上破壊されていたら」は、お互いのクリーチャーを数える（「自分の」と書いていない）
// 対戦では自分と相手のターンを分けて数える（key：一人回しは turn、対戦は `${turn}:${vsTurn}`）
// ・addDes(rec, key, d) … このターンの数に d を足す（ターンが変わっていたら数えなおす。0 より小さくしない：相手が「戻す」をした時）
// ・desCount(own, opp, key) … 自分の分と相手の分を足した、このターンに破壊されたクリーチャーの数
// 相手の分は、相手の盤面の送り（dk：このゲームで破壊された自分のクリーチャーの数の合計）の増えた分で知る。合計なので、送りを取りこぼしても1回ずつ数える
export const desKey = (turn, vs, vsTurn) => (vs ? `${turn}:${vsTurn}` : `${turn}`);
export function addDes(rec, key, d) {
  const base = rec && rec.k === key ? rec.n : 0;
  return { k: key, n: Math.max(0, base + d) };
}
export const desCount = (own, opp, key) => (own && own.k === key ? own.n : 0) + (opp && opp.k === key ? opp.n : 0);

// ---------- 担当 leftover-b：相手のクリーチャーの能力を無視する効果の読み取り（effects.js の parseSentence から） ----------
// 前は「相手に頼む（手で処理）」になっていて、能力を無視された零龍が破壊されなかった（公式Q&A 41143）。
// ・「このターン、相手のクリーチャーすべての能力を無視する」（伝説の禁断 ドキンダムX GS・ケッシング・ゼロ）
// ・「次の自分のターンのはじめまで、相手のクリーチャーすべての能力を無視する」（禁時混成王 ドキンダンテXXII）
// ・「相手のクリーチャーを1体選んでもよい。そうしたら、そのターン、そのクリーチャーの能力を無視する」（闇鎧亜グランド・アルカディアス）
// 相手の画面では「能力をすべて無視する」の一時効果（tmp）として付く（abilIgn が見る）
const UNT = { このターン: "turn", そのターン: "turn", 次の自分のターンのはじめまで: "mystart", 次の相手のターンのはじめまで: "oppstart" };
export function pre_zeron(s0) {
  const s = nk(s0).trim().replace(/。$/, "");
  let m;
  if ((m = s.match(/^(そうしたら、)?(このターン|そのターン|次の自分のターンのはじめまで|次の相手のターンのはじめまで)、相手のクリーチャーすべての能力を(?:すべて)?無視する$/)))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tmp", power: 0, until: UNT[m[2]], f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", note: "能力をすべて無視する", text: `${m[2]}、相手のクリーチャーすべての能力をすべて無視する`, ...(m[1] ? { ifPrev: true } : {}) }];
  if ((m = s.match(/^相手のクリーチャーを1体選んでもよい。そうしたら、(このターン|そのターン)、そのクリーチャーの能力を(?:すべて)?無視する$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", note: "能力をすべて無視する", text: "相手のクリーチャーを1体選び、このターン、そのクリーチャーの能力をすべて無視する" }];
  return null;
}
