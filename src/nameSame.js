// 「同じ名前を持つカード」「選んだ名前を持つ」か（公式Q&A 39756・42472〜42475・44103）
//   ・その名前と完全に同じ文字列が、カードの名前（ツインパクトはどちらの面でも）に入っていれば、同じ名前を持つ
//   ・ルビ（読み）も参照する。《トロン》は《ドンジャングルS7》に、《レオ》は《Napo獅子-Vi無粋》に入っている
//   ・漢字が入っている名前は、漢字とルビの両方が同じ時だけ（《零》と《零獄接続王 ロマノグリラ0世》はちがう）
const nz = (t) => String(t || "").normalize("NFKC").replace(/〜/g, "~");
const flat = (t) => nz(t).replace(/\s+/g, "");
const kana = (t) => flat(t).replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const KANJI = /[\u3400-\u9fff々]/;
const cache = new Map();
// c：カード（n・y を持つ）、name：調べる名前、yomi：その名前の読み（わからなければ省く）
export function nameHas(c, name, yomi) {
  if (!c || !c.n || !name) return false;
  if (c.n === name) return true;
  const key = `${c.n}|${c.y || ""}|${name}|${yomi || ""}`;
  let r = cache.get(key);
  if (r === undefined) { r = calc(c, name, yomi); if (cache.size > 20000) cache.clear(); cache.set(key, r); }
  return r;
}
function calc(c, name, yomi) {
  const N = flat(name), inText = flat(c.n).includes(N);
  if (!KANJI.test(N)) return inText || (kana(N).length > 1 && kana(c.y).includes(kana(N)));
  if (!inText) return false;
  if (!yomi || !c.y) return true;
  const cs = nz(c.n).split(/[\s/／]+/).filter(Boolean), ys = nz(c.y).split(/[\s/／]+/).filter(Boolean), ps = nz(name).split(/[\s/／]+/).filter(Boolean), py = nz(yomi).split(/[\s/／]+/).filter(Boolean);
  if (cs.length !== ys.length || ps.length !== py.length) return kana(c.y).includes(kana(yomi));
  return ps.every((p, i) => !KANJI.test(p) || cs.some((t, k) => t.includes(p) && kana(ys[k]).includes(kana(py[i]))));
}
// 「名前が異なる」カードを選ぶ時の名前（Q&A 47473）：ツインパクトは、条件に合うどちらの側の名前としても選べる（場のクリーチャーを選ぶ時は使わない）
export function difNames(c, f) {
  if (!c || !c.n) return ["?"];
  if (!/／/.test(c.n) || !(c.b || []).length) return [c.n];
  const w = f && (f.word || f.type), fs = [c, ...c.b], ns = c.n.split("／");
  const ok = ns.filter((_, i) => !w || !fs[i] || [fs[i].t, fs[i].type, ...(fs[i].r || [])].some((t) => String(t || "").includes(w)));
  return ok.length ? ok : [c.n];
}
// lists：カードごとの名乗れる名前。1枚ずつちがう名前を割り当てられるか
export function difNameOk(lists, used = new Set()) {
  if (!lists.length) return true;
  return lists[0].some((n) => !used.has(n) && difNameOk(lists.slice(1), new Set([...used, n])));
}
