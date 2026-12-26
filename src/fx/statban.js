// 担当 silent（2026-12-20）：「シールドゾーンにカードを置けない」常在の禁止（総合ルール 101.2：「できない」は「する」に優先する）
//   《鬼星の絆 フウジン天＆ライジン天》「相手のターン中、相手はシールドゾーンにカードを置けない。」
//   《極悪！獄鬼夜城》「<鬼タイム>自分と相手のシールドの数が合計6つ以下なら、誰もシールドゾーンにカードを置けない。」
//   《バニャーニャ・タンク》「バトルゾーンにあるクリーチャーは、シールドゾーンに置けない。」
//   これまでは制限の一覧に出るだけ（条件つきは止めない）で、実際にはシールドが増えていた。
//   SoloPlay.jsx の change() が、この禁止がかかっている間に増えたシールドを、元の場所に戻す（置けないカードは移動しない）。
import { cleanText } from "../effects.js";

const cache = new Map();
// → [{ who: "opp"|"me"|"both"（書いた人から見て、だれが置けないか）, turn: "me"|"opp"|null（書いた人から見て、だれのターン中か）, cond（条件の文。「〜なら」まで）, fromBattle（バトルゾーンから置くものだけ）, text }]
export function shieldBans(card) {
  if (!card || !card.e) return [];
  if (cache.has(card.e)) return cache.get(card.e);
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l1 = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").replace(/^[<＜][^>＞]{1,10}[>＞]/, "").trim();
    for (const s of l1.split("。")) {
      let m = s.match(/^(?:(自分|相手)のターン中、)?(?:([^、。]{2,40}?(?:なら|あれば|なければ|ければ))、)?(相手は|自分は|各プレイヤーは|誰も)、?シールドゾーンに(?:カードを)?(?:置けない|置くことはできない|加えられない)$/);
      if (m) {
        out.push({ who: m[3] === "相手は" ? "opp" : m[3] === "自分は" ? "me" : "both", turn: m[1] === "自分" ? "me" : m[1] === "相手" ? "opp" : null, cond: m[2] || null, fromBattle: false, text: s });
        continue;
      }
      // 担当 常在2：「相手のターン中に、相手が自身のシールドゾーンにカードを置く時、かわりに墓地（マナゾーン）に置く」→ to つき
      m = s.match(/^(?:(自分|相手)のターン中に?、)?(相手|自分)が(?:カードを)?(?:自身の)?シールドゾーンに(?:カードを)?置く時、かわりに(墓地|マナゾーン)に置く$/);
      if (m) {
        out.push({ who: m[2] === "相手" ? "opp" : "me", turn: m[1] === "自分" ? "me" : m[1] === "相手" ? "opp" : null, cond: null, fromBattle: false, to: m[3] === "墓地" ? "grave" : "mana", text: s });
        continue;
      }
      m = s.match(/^(相手|自分|誰も|各プレイヤー)は?、?カードをシールド化(?:できない|することはできない)$/); // 担当 常在2
      if (m) {
        out.push({ who: m[1] === "相手" ? "opp" : m[1] === "自分" ? "me" : "both", turn: null, cond: null, fromBattle: false, text: s });
        continue;
      }
      m = s.match(/^バトルゾーンにある(相手の|自分の)?クリーチャーは、?シールドゾーンに置けない$/);
      if (m) out.push({ who: m[1] === "相手の" ? "opp" : m[1] === "自分の" ? "me" : "both", turn: null, cond: null, fromBattle: true, text: s });
    }
  }
  cache.set(card.e, out);
  return out;
}
// 禁止がいまプレイヤー（target：書いた人から見て "me"=書いた人自身 / "opp"=その相手）にかかっているか
// ctx：{ ownerTurn（いま書いた人のターンか）, condOk(cond) → true/false/null }
export function shieldBanOn(rule, target, ctx = {}) {
  if (!rule) return false;
  if (rule.who !== "both" && rule.who !== target) return false;
  if (rule.turn === "me" && !ctx.ownerTurn) return false;
  if (rule.turn === "opp" && ctx.ownerTurn) return false;
  if (rule.cond) return (ctx.condOk ? ctx.condOk(rule.cond) : null) === true;
  return true;
}
// 盤面 n で、prev から新しくシールドゾーンに入ったカードを元の場所に戻す（ban(id)：そのカードが禁止に当たるか）。戻したカードの id を返す
// 盤面の形：{ z: { zone: [id] }, cards: { id: { under } } }。進化元など、ゾーンにない下のカードは、上のカードといっしょに戻す
export function undoShieldPut(prev, n, ban) {
  const added = n.z.shield.filter((id) => !prev.z.shield.includes(id));
  const back = [];
  const zoneOf = (s, id) => Object.keys(s.z).find((k) => Array.isArray(s.z[k]) && s.z[k].includes(id));
  const pull = (id) => Object.keys(n.z).forEach((k) => Array.isArray(n.z[k]) && n.z[k].includes(id) && (n.z[k] = n.z[k].filter((x) => x !== id)));
  // 12-26：シールドの下に重ねて置く時も（Q&A 44187：ムザルミ＝ブーゴ1st とピッピ・修・ピヨッコ）
  const inSh = new Set(prev.z.shield.flatMap((h) => [h, ...((prev.cards[h] && prev.cards[h].under) || [])]));
  for (const h of n.z.shield.filter((x) => prev.z.shield.includes(x))) {
    for (const u of ((n.cards[h] && n.cards[h].under) || []).filter((x) => !inSh.has(x))) {
      const z = zoneOf(prev, u), b = z && z !== "shield" ? ban(u, z) : false;
      if (!b) continue;
      n.cards[h] = { ...n.cards[h], under: n.cards[h].under.filter((x) => x !== u) };
      if (typeof b === "string") (n.z[b] = [...(n.z[b] || []), u]), (n.cards[u] = { ...n.cards[u], tap: false, up: true });
      else (n.z[z] = [u, ...n.z[z]]), (n.cards[u] = prev.cards[u]);
      back.push(u);
    }
  }
  for (const id of added) {
    const z = zoneOf(prev, id);
    const b = z && z !== "shield" ? ban(id, z) : false;
    if (!b) continue;
    // Q&A 39098：シールドの上に重ねて置こうとした物なら、もとのシールドをその場所に残す（前は、下になったシールドごと消えていた）
    ((n.cards[id] && n.cards[id].under) || []).filter((u) => prev.z.shield.includes(u)).forEach((u) => {
      const i = n.z.shield.indexOf(id);
      if (i < 0) n.z.shield.push(u); else n.z.shield.splice(i, 0, u);
      n.cards[u] = prev.cards[u];
      n.cards[id] = { ...n.cards[id], under: n.cards[id].under.filter((x) => x !== u && !((prev.cards[u] && prev.cards[u].under) || []).includes(x)) };
    });
    pull(id);
    if (typeof b === "string") {
      // 置くかわりに別のゾーンへ（担当 常在2）。下にあったカードもいっしょに
      n.z[b] = [...(n.z[b] || []), id, ...((n.cards[id] && n.cards[id].under) || [])];
      if (n.cards[id]) n.cards[id] = { ...n.cards[id], under: [], tap: false };
      back.push(id);
      continue;
    }
    const at = prev.z[z].indexOf(id);
    const arr = (n.z[z] || []).slice();
    arr.splice(Math.min(at, arr.length), 0, id);
    n.z[z] = arr;
    n.cards[id] = prev.cards[id];
    back.push(id);
    // 下にあったカード（進化元など）も元どおり上のカードの下へ
    ((prev.cards[id] && prev.cards[id].under) || []).forEach((u) => {
      pull(u);
      if (prev.cards[u]) n.cards[u] = prev.cards[u];
    });
  }
  return back;
}
