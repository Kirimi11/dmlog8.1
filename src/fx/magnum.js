// 担当 magnum：「マナゾーンのカードをタップせずに出した（唱えた）時」に、そのプレイヤーが自分のクリーチャーを破壊するメタ
//   《百発人形マグナム》「いずれかのプレイヤーが、マナゾーンのカードをタップせずに、クリーチャーまたはクロスギアを出した時または呪文を唱えた時、
//                       そのプレイヤーは自身のクリーチャーを1体選んで破壊する。」
//   《早撃人形マグナム》「いずれかのプレイヤーが、マナゾーンのカードをタップせずにクリーチャーをバトルゾーンに出した時、そのクリーチャーを破壊する。」
// 出した（唱えた）プレイヤーの画面で処理する（対戦では相手の盤面のマグナムも見る。相手のマグナムなら「相手のカードの効果」oppfx）
//   magnumOf(card)          … カードの文から [{ cre, xg, spell, that, text }]
//   magPaidOf(o)            … doUse で使ったカードが、マナゾーンのカードをタップして払ったか
//   magnumHits(srcs, list)  … 出た・唱えたカード list（[{ id, k: "cre"|"xg"|"spell" }]）に当たるマグナム [{ src, id, that }]
//   magnumSteps(hit)        … 処理の手順（自分のクリーチャーを1体選んで破壊する・出たクリーチャーを破壊する）
const N = (s) => String(s || "").normalize("NFKC");
const cache = new Map();
export function magnumOf(card) {
  if (!card || !card.e) return [];
  if (cache.has(card.e)) return cache.get(card.e);
  const out = [];
  for (const l0 of N(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
    const m = l.match(/^いずれかのプレイヤーが、?マナゾーン(?:にある|の)カードをタップせずに、?(クリーチャー(?:またはクロスギア)?|クロスギア)を(?:バトルゾーンに)?出した時(または、?呪文を唱えた時)?、(そのプレイヤーは、?自身のクリーチャーを1体選(?:んで|び、?)破壊する|そのクリーチャーを破壊する)。?$/);
    if (!m) {
      // 全カード点検 gc：「いずれかのプレイヤーがコストを支払わずにクリーチャーを出した時、そのクリーチャーを破壊する」（マグナム・チュリス、キャタピラ親方）の自分の分（相手の分は fx/c4.js）
      if (/^いずれかのプレイヤーが、?コストを支払わずにクリーチャーを(?:バトルゾーンに)?出した時、そのクリーチャーを破壊する/.test(l)) out.push({ cre: true, xg: false, spell: false, that: true, own: true, text: l });
      continue;
    }
    const that = /^そのクリーチャー/.test(m[3]);
    out.push({ cre: /クリーチャー/.test(m[1]), xg: /クロスギア/.test(m[1]), spell: !!m[2], that, text: l });
  }
  cache.set(card.e, out);
  return out;
}

// mana：タップしたマナの枚数。payMana：支払いの画面でマナをタップする設定か（オフなら手でタップする）
// alt：doUse の alt（label・cost・gyaku）。cost：使ったコスト（alt.cost か、カードのコスト）
export function magPaidOf({ mana = 0, payMana = false, alt = null, cost = null } = {}) {
  if (mana > 0) return true;
  // 代わりのコスト（手札に戻す・破壊するなど）・G・ゼロ・コストを支払わずに・逆転撃（あとで払う）は、マナをタップしていない
  if (alt && (alt.gyaku || alt.free || /^代わりのコスト$|G・ゼロ|コストを支払わずに|S・トリガー|踏み倒し/.test(alt.label || ""))) return false;
  if (alt && alt.cost === 0) return false;
  if (payMana) return false; // 支払いの画面でマナを払う設定なのに、1枚もタップしていない（コスト0）
  return !(cost != null && cost <= 0); // 手でマナをタップする設定：ふつうに使ったら払ったものとする
}

// 12-28：コストを支払わずに使ったか（G・ゼロ・コスト0・「コストを支払わずに」・S・トリガー。c：使うカード）。見分け方は fx/c4.js の enterHowC4 と同じ（代わりのコストは支払ったもの）
export function useFree(c, alt = null) {
  const l = String((alt && alt.label) || "");
  if (/^G・ゼロ$|^S・トリガー$|コストを支払わず/.test(l) || (alt && (alt.free || alt.freeP)) || (alt && alt.cost === 0)) return true;
  return !(alt && alt.cost > 0) && parseInt(c && c.k, 10) === 0; // Q&A 40376：コスト0のカードの召喚は、コストを支払っていない
}
// 召喚して出た印（cards[id].sumd・相手へ送る sm）：8＝召喚、2＝コストを支払っていない、4＝マナゾーンのカードをタップしていない。前の版の印は 1（召喚だけ）、召喚でなければ 0
export const sumBits = (free, noTap) => 8 | (free ? 2 : 0) | (free || noTap ? 4 : 0);

// srcs：[{ w（自分のカードのid・相手なら null）, n, c, mine }]。list：[{ id, k }]
export function magnumHits(srcs, list) {
  const out = [];
  for (const it of list || []) {
    for (const s of srcs || []) {
      for (const d of magnumOf(s.c)) {
        if (it.k === "cre" ? !d.cre : it.k === "xg" ? !d.xg : !d.spell) continue;
        if (d.that && it.k !== "cre") continue;
        if (d.own && !s.mine) continue;
        out.push({ src: s, id: it.id, that: d.that, text: d.text });
      }
    }
  }
  return out;
}

// that：出たクリーチャー（id）を破壊する。そうでなければ、自分のクリーチャーを1体選んで破壊する（相手のマグナムなら必ず選ぶ forOpp）
export function magnumSteps(hit, name) {
  if (hit.that) return [{ k: "self", to: "grave", bottom: false, may: false, src: hit.id, text: `出た《${name || ""}》を破壊する` }];
  return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "破壊する自分のクリーチャー", ...(hit.src && !hit.src.mine ? { forOpp: true } : {}) }];
}
