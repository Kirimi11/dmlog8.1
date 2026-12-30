// 公式Q&Aとの照合（8回目）で足したしくみ（担当 qa8）

// 離れるかわりに払う支払い（s4）が本当に払えたかを数える：選ぶゾーンの枚数
// 表向きのシールドを選ぶ支払い（煌龍 サッヴァークの「表向きのカードを墓地へ」・ボルシャック・カクメイジンの「裏向きにする」）は、
// 束の下のカードがシールドとして残る・裏返すだけで、ゾーンの数が減らない。束の中の枚数と表向きの数を足して数える
export function qa8PayCount(s, from, upOnly) {
  const z = (s && s.z && s.z[from]) || [];
  if (!upOnly) return z.length;
  return z.reduce((t, id) => t + 1 + (((s.cards || {})[id] || {}).under || []).length + (((s.cards || {})[id] || {}).up ? 1 : 0), 0);
}

// 相手の効果を自分の画面で処理する（hunt3 の「相手は自身の〜をすべて〜」）とき、ログに効果の名前と、見えるゾーンのカードの名前を出す
// （対戦のログの「すべて」では、こちらの写しの行「相手の処理：」を出さないので、ここで名前が出ないと「バトルゾーンの2枚を墓地へ」だけになっていた）
const PUB8 = new Set(["battle", "mana", "grave", "hyper", "abyss"]);
export function qa8AllLabel(s0, ids, from, to, toL, by) {
  const named = PUB8.has(from) || PUB8.has(to);
  const ns = named ? ids.map((id) => `《${((s0.cards || {})[id] || {}).n || "カード"}》`).join("") : `${ids.length}枚`;
  return `相手の《${by || "カード"}》の効果：${ns}を${toL(from)}から${toL(to)}へ`;
}

// 読んだ手順の後直し（effects.js の parseBody の最後。postQa7 のあと）
// 手で処理してもらう相手への効果（k:"opp"＝相手に依頼）のすぐ後に、「その後、相手は自身の〜」「そうしたら、相手は〜」（hunt3：相手の画面で自動に処理）が続くと、
// 相手の画面では自動の手順が先に動き、依頼はあとで手で処理されるので順番が逆になる（TOYザマス：新しいシールドを先に置いてしまう、サイバー・ハンド：山札に戻す前に引く）。
// 「そうしたら」の手順は、依頼をしたかどうかもわからない。そこで、続きの手順も1つの依頼の文にまとめる
const DEP8 = /^(?:その後|そうしたら|そうした場合|こうして)、/;
export function postQa8(steps) {
  if (!Array.isArray(steps) || steps.length < 2) return steps;
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i];
    if (x && x.k === "opp" && typeof x.text === "string") {
      let t = x.text;
      while (i + 1 < steps.length && steps[i + 1] && steps[i + 1].k === "oact" && steps[i + 1].special === "h3" && DEP8.test(String(steps[i + 1].text || ""))) {
        t = `${t.replace(/。?$/, "。")}${String(steps[i + 1].text).replace(/。?$/, "。")}`;
        i++;
      }
      out.push(t === x.text ? x : { ...x, text: t });
      continue;
    }
    out.push(x);
  }
  return out;
}

// 「〜をN体（N枚）選び、〜してもよい。そうしたら、〜」：N体そろわない（選んだ数が足りない）ときは、その手順も続きも行わない
// （極魔王殿 ウェルカム・ヘル：クリーチャーが3体しかなければ、破壊して龍解することはできない。公式Q&A）。「N体まで」（upTo）は対象外
export function qa8Short(x, ids, next) {
  return !!(x && x.k === "pick" && x.may && !x.upTo && (x.n || 1) > 1 && (x.n || 1) < 99 && Array.isArray(ids) && ids.length > 0 && ids.length < (x.n || 1) && next && next.ifPrev);
}

// ---------- 文の読み取り（担当 qa8） ----------
// 「相手の〜1体（1枚・1つ）につき、カードを1枚引く」：自分が引く。相手の盤面で数える（前は相手への依頼になり、相手が引くように読めていた：メルニアの虹勲章など）
// 照合4 のフラッシュ・スパーク（相手のタップしているクリーチャー）と同じしくみ（s6Per の per）。一人回しでは相手の盤面がないので0枚
import { s6Per } from "./s6.js";
export function extra_qa8(s0) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "");
  // 「その後、引いた枚数より1枚少ない枚数、自分の手札を捨てる」（メルニアの虹勲章）：捨てる枚数が決まらないので手で処理（前は1枚だけ捨てていた）
  if (/^その後、引いた枚数より1枚少ない枚数、自分の手札を捨てる。?$/.test(s)) return [{ k: "manual", text: "引いた枚数より1枚少ない枚数、自分の手札を捨てる" }];
  const m = s.match(/^(?:その後、)?(?:バトルゾーンにある)?(相手の[^、。]+?(?:1体|1枚|1つ))につき(?:、カードを(\d+)枚|(\d+)枚、カードを)引(く|いてもよい)。?$/);
  if (!m) return null;
  const p6 = s6Per(m[1].replace(/手札にある(?:カード)?(?=1枚$)/, "手札"));
  if (!p6) return null;
  return [{ k: "draw", n: +(m[2] || m[3]), per: { s6: p6 }, may: m[4] !== "く" }];
}

// 12-30：かわりに払う手順（opt.steps）を、いまの盤面で全部払えるか。同時に離れた時、先の1体に払ったあとは枚数が減っている
export function qa8Payable(s, steps) {
  return (steps || []).every((y) => {
    if (y.k !== "pick" || y.upTo || y.may || !["shield", "hand", "mana", "grave"].includes(y.from) || !((y.n || 1) < 90)) return true;
    const n = y.upOnly ? s.z[y.from].filter((id) => s.cards[id] && s.cards[id].up && (!y.only || y.only.includes(id))).length : y.only ? y.only.filter((id) => s.z[y.from].includes(id)).length : s.z[y.from].length;
    return n >= (y.n || 1);
  });
}
