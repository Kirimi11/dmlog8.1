// 12-28（ユーザーの報告：メクレイドで出したクイーン・ルピアを、相手のハッター・ルピアが破壊する前に、一瞬シールドを選べた）
// 自分のターンに自分の盤面が動いた時、相手の場に「相手のクリーチャーが出た時」のような能力があれば、
// 相手がその盤面を見て（stq → 盤面の印 tq）、誘発した効果を片づけた（actack）と返すまで、次の段階（シールドを選ぶ・攻撃を通す・次の攻撃・ターンの終わり）へ進まない。
// 前は、相手の画面に盤面が届いて効果が始まるまでの1〜2秒、「何も残っていない」と見えていた。
// そういう能力が相手になければ、何も聞かず、何も待たない。
export const STL_MAX = 6000; // 相手が何も選んでいないのに返事が来ない（古い画面・画面を閉じている）時は、ここまでで待つのをやめる

const N = (t) => String(t || "").normalize("NFKC").replace(/[（(][^）)]*[）)]/g, "").replace(/「([^「」。\n]{1,16})」|《([^《》\n]*)》/g, "$1$2"); // 「S・トリガー」などの短い言葉は、かぎを外して読む
// 「（相手・いずれか）の〜した時」の1かたまり
const SEG = /(?:相手の|相手が|いずれかの|誰かが|プレイヤーが|(?:^|[、。:：\n■])(?:他の|コスト\d+以[上下]の|パワー\d+以[上下]の)?(?:クリーチャー|エレメント|カード)が)[^。\n「」]{0,60}?(?:時|たび)/g;
const VERB = [[/出た|出て|出し|召喚|重ね|進化|トリガー/, "e"], [/離れ|破壊/, "l"], [/タップ/, "t"], [/唱え|実行/, "u"], [/使っ|使う/, "eu"], [/引い|引く|捨て|手札/, "hk"], [/置か|置い|置く/, "glms"], [/シールド/, "s"], [/マナ/, "m"], [/墓地/, "g"], [/山札/, "k"]];
const C = new Map();
export function watchOf(c) {
  if (!c) return "";
  if (!C.has(c.n)) {
    const t = [c, ...(c.b || [])].map((f) => N(f && f.e)).join("\n"), l = new Set();
    for (const m of t.match(SEG) || []) for (const [rx, k] of VERB) if (rx.test(m.slice(-16))) for (const x of k) l.add(x);
    C.set(c.n, [...l].sort().join(""));
  }
  return C.get(c.n);
}
// 自分のカードが相手のクリーチャーのパワーを下げる（相手の画面でパワー0の破壊が起きる）
const DOWN = /相手の[^。\n]{0,30}クリーチャー[^。\n]{0,20}パワー[^。\n]{0,6}[-−－]\s*(?:\d|∞|無限)/;
const D = new Map();
const downs = (c) => { if (!c) return false; if (!D.has(c.n)) D.set(c.n, DOWN.test(N(c.e))); return D.get(c.n); };

// 相手のどのカードが、こちらの盤面の何を見ているか："" なら待つ物はない
// snap：相手の盤面（battle・grave・shield）／card：名前 → カード／s：自分の盤面
export function foeWatch(snap, card, s) {
  if (!snap) return "";
  const l = new Set(), add = (n) => { const c = n && card(n); if (c) for (const k of watchOf(c)) l.add(k); };
  for (const b of snap.battle || []) if (b && b.n && !b.sl) { add(b.n); if (b.up && Array.isArray(b.eq)) b.eq.forEach(add); }
  for (const z of [snap.grave, snap.shield]) for (const g of z || []) if (g) add(typeof g === "string" ? g : g.n);
  if (s && !l.has("e") && (snap.battle || []).length && s.z.battle.some((i) => s.cards[i] && s.cards[i].up !== false && downs(s.cards[i].c))) l.add("e");
  return [...l].sort().join("");
}
// 自分の盤面の、見られる所：b 場（番号ごとに、いちばん上の名前と下の枚数）・t タップ・g 墓地・h 手札・k 山札・m マナ・s シールド・u 使った数
export function watchState(s, used = 0) {
  const z = s.z, c = s.cards;
  return { b: Object.fromEntries(z.battle.map((i) => [i, c[i] ? c[i].n + (c[i].under || []).length : ""])), t: z.battle.filter((i) => c[i] && c[i].tap).length, g: z.grave.length, h: z.hand.length, k: z.deck.length, m: z.mana.length, s: z.shield.length, u: used };
}
// 相手が見終わった時（was）から、相手の能力が見ている所（w。e 出た・l 離れた・ほかは上の印）が変わったか
export function watchDiff(w, was, now) {
  if (w.includes("e") && Object.keys(now.b).some((i) => was.b[i] !== now.b[i])) return true;
  if (w.includes("l") && Object.keys(was.b).some((i) => !(i in now.b))) return true;
  return [...w].some((k) => k !== "e" && k !== "l" && was[k] !== now[k]);
}
