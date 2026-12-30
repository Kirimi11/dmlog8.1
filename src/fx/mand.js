// 担当 mand（12-25）：「〜してもよい」「〜まで」「好きな数」と書かれていない効果は、選ばない・しないで断れない
// （ユーザーの決まり：《カンゴク入道》のシールド回収など。総合ルール 605.2b「指定できる範囲で可能な限り選びます」）
// 手順の印：may・upTo＝断れる／must＝断れない（読み取りの都合で may・upTo が付いているが、文は強制）／free＝断れる（文は任意だが、手順に may がない）
const N = (s) => String(s || "").normalize("NFKC").replace(/\([^()]*\)/g, "").replace(/\s+/g, "");
const OPT = /[てで]も(?:よ|良|い)い|[体枚つ回個]まで|好きな(?:数|枚数|だけ)|何[枚体つ回]でも|任意|最大|メクレイド/;
const NOT_MUST = /^バトル(?:した|に勝った)|選ばな|^出たクリーチャー$|このクリーチャーより/; // 画面に候補が出そろわない・選ばないことに意味がある手順
const picky = (x) => x.k === "pick" || (x.k === "oact" && x.who === "me" && !x.view);

// 任意の手順（may・upTo）のうち、文では強制のもの
function textMust(x, t, sens, inOpt) {
  const c0 = String(x.cond || ""), c = N(c0), all = x.n >= 99;
  if (NOT_MUST.test(c) || /メクレイド|跳次元|連鎖/.test(c0)) return false;
  // 残すカードを選ぶ・手順の文に「すべて」などと書いてあるもの
  if (!x.may && x.to === "keep" && /^残す/.test(c0) && !/まで/.test(c0)) return true;
  if (/すべて選ぶ|^表向きにした呪文（コスト|^マナゾーンに置いたカード（相手のマナ|^山札に残すカード（|^そのカードと同じ文明を持つ、/.test(c0)) return true;
  if (!x.may && /^このターンに破壊された自分の.*（(?:手札に戻す|墓地から出す)）/.test(c0)) return true;
  if (!x.may && x.allOf && x.to === "battle") return true; // 「それがすべて〜なら、出す」
  if (!x.may && /1枚につき1体/.test(c0) && x.to === "sel") return true;
  if (!x.may && x.k === "oact" && /^相手のシールドを\d+つブレイクする$/.test(x.text || "")) return !OPT.test(t);
  if (!c) return false;
  if (/（(?:見た|いま墓地に置いた)カード）$/.test(c0) && !OPT.test(t)) return true;
  if (inOpt && /【/.test(t)) return false; // もとの文が記号になっている選択肢：文から任意かどうかを決められない
  const hit = sens.filter((s) => s.includes(c) && !/(?:出|見つか|現れ)るまで/.test(s));
  if (hit.some((s) => /【/.test(s))) return false;
  // どちらのプレイヤーのクリーチャーでも選べる文（「クリーチャーを1体選ぶ」）は、自分の・相手ので手順が分かれるので、ここでは決めない
  if (x.k === "pick" && x.from === "battle" && !hit.every((s) => /自分の|他の|このクリーチャー/.test(s))) return false;
  if (!hit.length || !hit.every((s) => !OPT.test(s) && !/見る/.test(s.slice(s.indexOf(c))))) return false;
  return !all || hit.every((s) => /すべて/.test(s));
}
// 必ず選ぶ読み方（may・upTo なし）だが、文は任意のもの
function textFree(x, t) {
  if (x.k === "modes") {
    const o = N(x.text), only = (x.options || []).every((q) => /^(?:タップする|アンタップする)$/.test(q.text || ""));
    if (only) return /アンタップ(?:する|して)?(?:か、?|または)?.*もよい|タップまたはアンタップしてもよい|[体枚つ]まで選び、それぞれタップまたはアンタップ/.test(t);
    return /引くか、.*戻してもよい/.test(t) && (x.options || []).length === 2 || (/シールドを1つ(?:選び、持ち主のマナゾーンに置いて|見て)もよい/.test(t) && /シールド/.test(o)) || (/プレイヤー1人の墓地にあるカードを\d+枚選び.*もよい/.test(t) && /墓地/.test(o)) || (/シールド化するか/.test(o) && /【HMS:may】/.test(t));
  }
  return x.k === "pick" && x.from === "look" && /1体バトルゾーンに出し、残りを好きな順序で山札の上に戻してもよい/.test(t);
}
// 「そうしたら、」の前の部分をしたかどうかが、こちらの画面では分からない（「〜」と言ってもよい・相手がしてもよい）：続きをするかは聞く
function askPrev(steps, i) {
  let j = i - 1;
  while (j > 0 && steps[j] && steps[j].ifPrev) j--;
  const p = steps[j];
  return !!p && ((p.k === "note" && /言ってもよい/.test(p.text || "")) || (p.k === "oact" && p.who === "opp" && !!p.may));
}
// 「〜してもよい。そうしたら、このカードを出す（唱える・戻す）」の後ろの部分：前の部分をしたら、聞かずに続ける（進化元を選ぶ画面は出る）
const FOLLOW_K = new Set(["self", "until", "cdefer"]); // このカードを動かす・「〜が出るまで」表向きにする・選んだ言葉で決まる続き
export const isFollow = (x) => !!x && FOLLOW_K.has(x.k) && !!x.ifPrev && !x.may && !x.upTo && !x.free;
export function mandMark(text, steps, up = "") {
  if (!Array.isArray(steps)) return steps;
  const t = up + N(text), sens = t.split(/(?<=。)|[▶►]/);
  return steps.map((x, i) => {
    if (!x || typeof x !== "object") return x;
    if ((FOLLOW_K.has(x.k) || picky(x)) && x.ifPrev && !x.may && !x.upTo && askPrev(steps, i)) return { ...x, free: true };
    if (x.k === "tapall" && x.ifPrev && !x.may && askPrev(steps, i)) return { ...x, may: true }; // 12-30：《勇者ベッカムZ》「「すベッカム」と言ってもよい。そうした場合、すべてタップする」：言わないこともできる
    if (x.k === "modes" && Array.isArray(x.options)) {
      const y = { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: mandMark(o.text, o.steps, `${t}。`) } : o)) };
      return !x.may && !x.upTo && textFree(x, t) ? { ...y, free: true } : y;
    }
    if (!picky(x)) return x;
    if (x.may || x.upTo) return !x.force && !x.must && textMust(x, t, sens, !!up) ? { ...x, must: true } : x;
    return textFree(x, t) ? { ...x, free: true } : x;
  });
}

// ---------- 画面で断れるか ----------
// 条件つきのカードを、相手に見えないゾーン（手札・山札・公開していない山札の上・裏向きのシールド）から選ぶ時は、選ばないことができる（総合ルール 400.2g・701.10b、公式Q&A）
const hidden = (z, o) => z === "hand" || z === "deck" || (z === "look" && !o.reveal);
const hasCond = (x) => !!(x.sumMax || x.sumExact || Object.keys(x.f || {}).some((k) => x.f[k] != null && x.f[k] !== false && k !== "loose" && k !== "other"));
// o：{ zones: 候補のあるゾーン, reveal: 見ているカードが相手にも見えている }
export function isMand(x, o = {}) {
  if (!x || x.free || x.either) return false; // either（どちらのクリーチャーでもよい）は eitherMustC で決める
  if ((x.may || x.upTo) && !x.must && !x.force) return false;
  if (x.sumMin || x.sumExact) return false; // 合計が足りるかは選んでみないと分からない
  if (x.k === "pick" && !x.force && !x.only && hasCond(x) && (o.zones || []).length && o.zones.every((z) => hidden(z, o))) return false;
  return true;
}
// 「いずれか1つを選ぶ」「N回選ぶ」：断れるなら 0、断れないなら選ばないといけない数
// Q&A 44215：「次の中から4回選んでもよい」は、使うなら必ず4回選ぶ（1〜3回ではやめられない）
export const modesNeed = (x) => Math.max(1, modesMin(x), x && x.rep && x.n > 1 && /次の中から[0-9０-９]+回選んでもよい/.test(x.text || "") ? x.n : 0);
export function modesMin(x) {
  if (!x || x.may || x.upTo || x.free) return 0;
  const t = N(x.text);
  const u = t.replace(/(?:両方|同じもの|かわりに)[^。]*?(?:選んで|使って)もよい/g, "");
  if (OPT.test(u) || /使わないなら|しないときは|使うか選/.test(u)) return 0;
  const n = x.n || 1, m = u.match(/(\d+)(?:回|つ)(?:を)?選ぶ/);
  const base = m ? +m[1] : /両方/.test(t) ? 1 : n;
  return Math.max(1, Math.min(n, base, x.rep ? n : (x.options || []).length));
}
