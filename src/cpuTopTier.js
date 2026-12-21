// CPU対戦（実験）：TopTier（デュエマのトップ競技勢の YouTube）の基礎の動画から学んだ考え方（担当 cpurl。2026-12-21）。
// 動画の要点は自分の言葉のまとめだけを docs/features/cpu-toptier.md に置く（文字起こしは置かない）。
// ここは判断への効き方だけ。考え方の一覧（強さ・教え方・「そう思う／弱める／消す」）は cpuPrinciples.js の PRINC に入れてある。
//   drawFirst  ：先にドロー・山札を見る効果を使ってから、ほかのカードを決める（先ドロー）
//   tempoRace  ：自分が先に勝てるなら、相手の脅威の除去より攻撃。遅れているなら除去・守り
//   passLose   ：ターンを渡すと負ける（守っても止まらない）なら、残さず攻める
//   shieldCost ：後攻で、自分のシールドを減らして出すカードは出さない（打点の差＝負けるターンの差）

// 効果文から、ここで使う種類（cardTags とは別。cardTags を増やすと覚えた例の似ている度が変わるため）
export function ttTags(c) {
  const out = {};
  if (!c) return out;
  const faces = [c, ...(c.b || [])];
  const e = faces.map((f) => [(f.a || []).join(" "), f.e || "", f.xe || ""].join("\n")).join("\n").replace(/（[^（）]*）|\([^()]*\)/g, "");
  if (/山札の上から[^。]{0,8}枚を(?:見|表向き)/.test(e)) out.look = 1;
  if (/自分のシールドを\d*(?:つ|枚)?[^。]{0,12}(?:手札に加え|墓地に置|手札に戻)/.test(e)) out.selfShield = 1;
  return out;
}

// 勝つまでのターン数（おおまか）：シールドの数＋とどめの1回を、1ターンのブレイク数で割る
export function clocks(ctx = {}) {
  const my = Math.max(0, +ctx.myBrk || 0);
  const op = Math.max(0, +ctx.oBrk || 0);
  const need = (sh) => Math.max(0, +sh || 0) + 1;
  return { my: my ? Math.ceil(need(ctx.oshield) / my) : 99, op: op ? Math.ceil(need(ctx.shield) / op) : 99 };
}

// princFx から呼ぶ。W(k)：その考え方の強さ（0〜1）
export function ttFx(kind, c, ctx = {}, W = () => 0) {
  const tg = (c && c.tags) || {};
  const tt = (c && c.tt) || {};
  const turn = ctx.turn || 0;
  let s = 0;
  if (kind === "use") {
    // 先ドロー：引く・見る効果は、使ったあともう1枚使えるマナが残るなら先に
    if ((tg.draw || tt.look) && !tg.removal && ctx.free != null && (ctx.free - (c.cost || 0)) >= 1 && ctx.hand >= 2) s += 1.5 * W("drawFirst");
    // テンポ：自分が先に勝てるなら、クリーチャーでない除去は後回し（攻撃の手を増やす）。遅れているなら除去を先に
    if (tg.removal && !tg.creature && (ctx.myBrk != null || ctx.oBrk != null) && !ctx.lethal) {
      const k = clocks(ctx);
      if (k.my < k.op) s -= 2 * W("tempoRace");
      else if (k.op < k.my && ctx.oboard) s += 1.5 * W("tempoRace");
    }
    // 後攻で自分のシールドを減らすカード
    if (tt.selfShield && ctx.first === false && !ctx.lethal) s -= 3 * W("shieldCost");
    if (tt.selfShield && ctx.first === true && turn <= 3) s += 0.5 * W("shieldCost");
  } else if (kind === "atk" || kind === "edge") {
    if (ctx.lethal) return 0;
    const k = (ctx.myBrk != null || ctx.oBrk != null) ? clocks(ctx) : null;
    if (k && k.my <= k.op && k.my < 99) s += (kind === "edge" ? 0.15 : 0.1) * W("tempoRace");
    if (ctx.oLeth) s += (kind === "edge" ? 0.25 : 0.2) * W("passLose");
  }
  return s;
}
