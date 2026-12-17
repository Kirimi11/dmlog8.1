// 担当 seikimatsu：《～世紀末の善悪～》の「相手が手札から呪文を捨てた時、自分はその呪文を相手の墓地からコストを支払わず唱えてもよい」
// ・対戦で、相手の盤面の「手札から捨てた数」（dc）が増えた時、相手の墓地に増えたカード（手札から来たもの・唱えたものは除く）のうち呪文を調べる
// ・呪文1枚につき、このカードを持つ自分のクリーチャー1体ごとに「唱える（任意）」の手順（k: "ocast"）を待機に入れる
// ・唱えると、その呪文の効果を自分の効果として使う。カードは相手のもの：唱えた後は持ち主（相手）の墓地に残る（公式Q&A：レイド・エントリーは相手の山札に加える。
//   ボルメテウス・スクラッパーなどのクリーチャー側は相手のクリーチャーとして出る）ので、カード自身を動かす手順は相手への知らせ（k: "opp"）にする
// ・唱えた呪文が墓地に置かれるのは「捨てた」ではない（公式Q&A 2025.9.19）。一人回しには相手がいないので起きない

const norm = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
export const SEIKI_RE = /相手が手札から呪文を捨てた時、自分はその呪文を相手の墓地からコストを支払わず(?:に)?唱えてもよい/;

// このカードが「相手が手札から呪文を捨てた時、唱えてもよい」を持つか
export function oppSpellDiscWatch(card) {
  if (!card) return false;
  return [card, ...(card.b || [])].some((f) => SEIKI_RE.test(norm(f && f.e)));
}

// 呪文か（ツインパクトの呪文側も：公式Q&A ボルメテウス・スクラッパー）
export const isSpellCard = (c) => !!c && (/呪文/.test(c.t || "") || (c.b || []).some((f) => /呪文/.test((f && f.t) || "")));

// 相手が手札から捨てたカードの名前：相手の盤面の動き（mv）のうち 手札→墓地 で、新しいログで唱えたもの（played）を除き、捨てた数（dn）まで
export function oppDiscardedNames(mv, played, dn) {
  const left = (played || []).slice();
  const out = [];
  for (const x of mv || []) {
    if (!x || x.from !== "hand" || x.to !== "grave") continue;
    const i = left.indexOf(x.n);
    if (i >= 0) {
      left.splice(i, 1);
      continue;
    }
    out.push(x.n);
  }
  return out.slice(0, Math.max(0, dn || 0));
}

// 待機に入れる手順：唱えるかどうか
export const ocastStep = (name, by) => ({ k: "ocast", names: [name], may: true, by: by || "", text: `相手が捨てた《${name}》を、相手の墓地からコストを支払わずに唱える（任意）` });

// 唱えた時の手順：呪文の効果。カード自身を動かす手順（self）は相手への知らせにする
export function ocastSteps(card, name, effectsOf, stepLabel) {
  const r = effectsOf(card, "spell");
  const steps = ((r && r.steps) || []).filter((y) => y && y.k !== "finish");
  return steps.map((y) => {
    if (y.k !== "self") return y;
    let l = "";
    try {
      l = stepLabel ? stepLabel(y) : "";
    } catch (e) {
      l = "";
    }
    const where = y.to === "battle" ? "バトルゾーンに出す（相手のクリーチャーとして）" : l || "持ち主のところへ置く";
    return { k: "opp", text: `唱えた《${name}》は相手のカードなので、持ち主（相手）が処理：${where}` };
  });
}
