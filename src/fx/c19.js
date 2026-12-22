// 続き19（2026-12-22）：常在の「読めない条件」を読む（ifVariant の続き）と、バトル中だけ効く文の言いかえ
// - ifVariant19(t)：常在の条件の文 → { cond, flip } | null（effects.js の ifVariant が最初に呼ぶ）
// - battleRewrite19(s)：「このクリーチャーがブロックしている時、〜」などを s3 の splitBuff が読める「ブロック中、〜」に直す
// - strigCond19(card)：シールド・手札で「S・トリガー」を得る条件（星騎士・ピュアザル・オラシオン・フンボルト）→ 条件 | null
// - strigAllFromShield19(card)：表向きのシールドから、手札に加えるシールドカードすべてに「S・トリガー」（正義帝）→ { oppTurn } | null
import { parseIf } from "../effects.js";

const N = (s) => String(s || "").normalize("NFKC").trim();
const pI = (t) => {
  try {
    return parseIf(t);
  } catch {
    return null;
  }
};
const all = (...cs) => (cs.every(Boolean) ? { am: { all: cs } } : null);
const any = (...cs) => (cs.every(Boolean) ? { am: { any: cs } } : null);
const R = (cond, flip = false) => (cond ? { cond, flip } : null);

export function ifVariant19(t0) {
  const t = N(t0).replace(/^<[^>]+>\s*/, "").replace(/^(?:革命\d+[―−\-]\s*)/, "");
  let m;
  // 鬼タイム：「自分と相手のシールドが（合計）6つ以下」
  if ((m = t.match(/^自分と相手のシールドが(?:合計)?(\d+)(?:つ|枚)(以上|以下)$/))) return R({ zone: "shield", who: "both", n: +m[1], op: m[2] });
  // 「自分のシールドが3枚または4枚」
  if ((m = t.match(/^自分のシールドが(\d+)(?:つ|枚)または(\d+)(?:つ|枚)$/))) return R(all({ zone: "shield", n: +m[1], op: "以上" }, { zone: "shield", n: +m[2], op: "以下" }));
  // 「シールドが2つ以下のプレイヤーが（いれば）」
  if ((m = t.match(/^シールドが(\d+)(?:つ|枚)(以上|以下)のプレイヤーが$/))) return R(any({ zone: "shield", n: +m[1], op: m[2] }, { zone: "shield", who: "opp", n: +m[1], op: m[2] }));
  // 「自分の闇の、クリーチャーまたはタマシードが合計3つ以上」（邪嵐 ワニュウ＝インワン）
  if (/^自分の(?:光|水|闇|火|自然)の、/.test(t)) { const c = pI(t.replace("の、", "の")); if (c) return R(c); }
  // 相手のクリーチャー（アンタップ・サイキック）
  if ((m = t.match(/^バトルゾーンに相手の(アンタップされている|アンタップしている|タップされている|タップしている)クリーチャーが$/))) return R({ oppZ: "battle", tapf: /アンタップ/.test(m[1]) ? "untapped" : "tapped", n: 1, op: "以上" });
  if ((m = t.match(/^(?:バトルゾーンに)?相手の([^、。]{1,20}?)がバトルゾーンに(?:ある)?$/))) return R(pI(`相手の${m[1]}が`));
  if ((m = t.match(/^バトルゾーンに相手の([^、。]{1,20}?カード)が(1枚もない|1枚も)?$/))) return R({ oppZ: "battle", w: m[1], n: 1, op: "以上" }, m[2] === "1枚もない");
  if ((m = t.match(/^バトルゾーンに相手の、?名前が同じクリーチャーが(\d+)体以上$/))) return R({ oppSameName: +m[1] });
  // 数をくらべる
  if (/^バトルゾーンに相手のほうが自分より多くクリーチャーを持って(?:い(?:る)?)?$/.test(t)) return R({ cmpZ: "battle", mine: false, op: "more" });
  if (/^バトルゾーンに自分のほうが多くの文明のカードを持って(?:い(?:る)?)?$/.test(t)) return R({ bzCivMore: true });
  // 自分のクリーチャー：「または」「と」「少なくとも1体ずつ」
  if ((m = t.match(/^(?:バトルゾーンに)?自分の他の、?(.{1,20}?)または(.{1,20}?)が$/))) return R(any(pI(`バトルゾーンに自分の他の${m[1]}が1体以上`), pI(`バトルゾーンに自分の他の${m[2]}が1体以上`)));
  if ((m = t.match(/^(?:バトルゾーンに)?自分の、?名前に《([^》]+)》または《([^》]+)》とあるクリーチャーが(?:ある)?$/))) return R(any(pI(`バトルゾーンに自分の名前に《${m[1]}》とあるクリーチャーが1体以上`), pI(`バトルゾーンに自分の名前に《${m[2]}》とあるクリーチャーが1体以上`)));
  if ((m = t.match(/^(?:バトルゾーンに)?自分の、?名前に《([^》]+)》とあるクリーチャーと《([^》]+)》とあるクリーチャーが(?:ある)?$/))) return R(all(pI(`バトルゾーンに自分の名前に《${m[1]}》とあるクリーチャーが1体以上`), pI(`バトルゾーンに自分の名前に《${m[2]}》とあるクリーチャーが1体以上`)));
  if ((m = t.match(/^バトルゾーンに自分の(.{1,12}?)と(.{1,12}?)が少なくとも1体ずつ(?:ある)?$/))) return R(all(pI(`バトルゾーンに自分の${m[1]}が1体以上`), pI(`バトルゾーンに自分の${m[2]}が1体以上`)));
  if (/^このクリーチャーと同じ種族を持つ自分の他のクリーチャーが$/.test(t)) return R({ sameRaceOther: true });
  // このクリーチャー・このカードの状態
  if (/^(?:SV[−\-]\s*)?バトルゾーンにある$/.test(t)) return R({ selfIn: "battle" });
  if (/^このクリーチャーがリンクしてる$/.test(t)) return R({ linked: true });
  if (/^このクリーチャーの下に裏向きのカードが$/.test(t)) return R({ underDown: true });
  if (/^このクリーチャーの「EXライフ」シールドが$/.test(t)) return R({ exlHas: true });
  if ((m = t.match(/^このクロスギアが(.{1,20}?)にクロスされて(?:い(?:る)?)?$/))) return R({ crossedTo: m[1] });
  if (/^自分のマナゾーンのカードがすべてタップされて(?:い(?:る)?)?$/.test(t)) return R({ manaAllTap: true });
  if (/^(?:このカード|このクリーチャー)が(?:自分の)?シールド(?:ゾーン)?(?:に|で)表向き(?:で)?$/.test(t)) return R({ selfShUp: true });
  if (/^このクリーチャーがバトルゾーンまたは表向きで自分のシールドゾーンに$/.test(t)) return R({ selfShUp: true, orBattle: true });
  if (/^(?:相手のターン中、)?このクリーチャーが表向きで(?:自分の)?シールドゾーンに$/.test(t)) return R(/^相手のターン中/.test(t) ? all({ oppTurn: true, turnOnly: true }, { selfShUp: true }) : { selfShUp: true });
  // このターンの記録
  if (/^このターン、自分のマナゾーンから1枚でもカードが離れて(?:い(?:る)?)?$/.test(t)) return R({ s5stat: "manaOut" });
  if ((m = t.match(/^自分の(.{1,16}?)を(\d+)体以上バトルゾーンに出したターン$/))) return R({ entT: m[1], min: +m[2] });
  // 相手のクリーチャーが攻撃している間（ブロッカー）：相手のターン中（攻撃している時だけブロックできるので、ほぼ同じ（仮））
  if (/^相手のクリーチャーが攻撃して(?:い(?:る)?)?$/.test(t)) return R({ oppTurn: true, turnOnly: true });
  return null;
}

// s3 の splitBuff の前に、バトル中だけ効く文を読める形にする
export function battleRewrite19(s0) {
  let s = N(s0).replace(/。$/, "");
  let m;
  // シールド・手札で自分に「S・トリガー」を与える文はバトルゾーンの強化ではない（strigCond19 で読む）
  if (/(?:シールドゾーンにあれば|シールドゾーンから手札に加える時)、.*このクリーチャー(?:に|は)「S・トリガー」を(?:与える|得る)$/.test(s)) return null;
  // 「バトル中、またはこれを山札で表向きにしている間、これのパワーを∞にする」（V頂神話 カツムゲン）：山札の分はバトルに関係しない
  if ((m = s.match(/^バトル中、またはこれを山札で表向きにしている間、(.+)$/))) return `バトル中、${m[1]}`;
  // 「相手のクリーチャーが攻撃している間、〜」（ブロッカー）：相手のターン中（仮）
  if ((m = s.match(/^相手のクリーチャーが攻撃して(?:いる|てる)(?:間|時)、(.+)$/))) return `相手のターン中、${m[1]}`;
  // 「革命2―自分のシールドが2つ以下で、このクリーチャーがブロックしていれば、〜」→「ブロック中、自分のシールドが2つ以下なら、〜」
  if ((m = s.match(/^(?:革命\d+[―−\-]\s*)?(自分の[^、。]{1,20}?)で、このクリーチャーがブロックして(?:いれば|いる時|いる間)、(.+)$/))) return `ブロック中、${m[1]}なら、${m[2]}`;
  if ((m = s.match(/^このクリーチャーがブロックして(?:いる|てる)(?:時|間)、(.+)$/))) return `ブロック中、${m[1]}`;
  if ((m = s.match(/^([^、。]{1,30}?クリーチャー)をブロックして(?:いる|てる)(?:時|間)、(.+)$/))) return `ブロック中、${m[1]}とバトル中なら、${m[2]}`;
  // 「G・G・G:このクリーチャーがクリーチャーを攻撃中、〜」「このクリーチャーがバトル中、〜」「マナ武装 5:このクリーチャーがバトル中、〜」
  if ((m = s.match(/^((?:[^:：、。「」]{1,16})[:：]\s*)?このクリーチャーが(?:クリーチャーを)?攻撃中、(.+)$/))) return `${m[1] || ""}攻撃中、${m[2]}`;
  if ((m = s.match(/^((?:[^:：、。「」]{1,16})[:：]\s*)?このクリーチャーがバトル(?:中|している間|している時)、(.+)$/))) return `${m[1] || ""}バトル中、${m[2]}`;
  return s0;
}
// 「ブロック中、Xとバトル中なら、〜」の X（ワダツミ・フィッシュ）
export function blockFoe19(condText) {
  const m = N(condText).match(/^(.{1,30}?クリーチャー)とバトル中$/);
  return m ? m[1] : null;
}

// シールド・手札で「S・トリガー」を得る条件
export function strigCond19(card) {
  for (const l of String((card && card.e) || "").normalize("NFKC").split("\n")) {
    const t = l.trim().replace(/。$/, "");
    let m;
    if ((m = t.match(/^(.+?)があり、このクリーチャーが自分のシールドゾーンにあれば、このクリーチャーに「S・トリガー」を与える$/))) return pI(`${m[1]}が`);
    if ((m = t.match(/^このクリーチャーを自分のシールドゾーンから手札に加える時、(.+?)があれば、このクリーチャーは「S・トリガー」を得る$/))) {
      if (/^自分のシールドゾーンに城$/.test(m[1])) return { castleIn: true };
      return pI(`${m[1]}が`);
    }
    if ((m = t.match(/^バトルゾーンに相手の、?名前が同じクリーチャーが(\d+)体以上あれば、自分のシールドゾーンにあるこのクリーチャーに「S・トリガー」を与える$/))) return { oppSameName: +m[1] };
  }
  return null;
}
export function strigAllFromShield19(card) {
  for (const l of String((card && card.e) || "").normalize("NFKC").split("\n")) {
    const m = l.trim().match(/^(相手のターン中、)?このクリーチャーが表向きでシールドゾーンにあれば、自分の手札に加えるシールドカードすべてに「S・トリガー」を与える/);
    if (m) return { oppTurn: !!m[1] };
  }
  return null;
}
