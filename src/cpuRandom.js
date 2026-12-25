// CPU対戦の「ランダムな環境デッキ」（2026-12-25 ユーザーの依頼）：今週の環境デッキのサンプル（tierSamples.js）から、対戦を始める時に1つ選ぶ。
// 何のデッキかは始まるまでどこにも出さない（待合画面の間は、CPUの席に自分のデッキを仮に置いておき、「対戦開始」を押した時に入れかえる）。
// 始まった後も名前は自分からは出さず、メニューの「CPUのデッキ名を見る」か、勝ち負けが決まった時に出す。
export const RAND_KEY = "dmlog_cpu_rand"; // { on：前にこれを選んだ, even：どれも同じ確率 }
export const RAND_NAME = "ランダムな環境デッキ";
export const RAND_HINT = "何が来るかはお楽しみ";
export const loadRand = () => { try { return JSON.parse(localStorage.getItem(RAND_KEY) || "null") || {}; } catch { return {}; } };
export const saveRand = (v) => { try { localStorage.setItem(RAND_KEY, JSON.stringify(v)); } catch { /* 覚えられなくても今回は使える */ } };

// 候補：全部のカードが読めて、メインデッキがちょうど40枚のリストだけ。zone(名前) は "main" など（カードがなければ ""）
export function randPool(decks, zone) {
  return (decks || []).filter((d) => {
    if (!d || !Array.isArray(d.cards) || !d.cards.length) return false;
    let main = 0;
    for (const x of d.cards) {
      const z = x && x.n && +x.q > 0 ? zone(x.n) : "";
      if (!z) return false;
      if (z === "main") main += +x.q;
    }
    return main === 40;
  });
}
// 使用率（CS入賞率）の多いデッキほど「少し」出やすい：平方根にして差をゆるめる。even ならどれも同じ
export const randWeight = (d, even) => (even ? 1 : Math.sqrt(Math.max(1, +d.rate || 0)));
export function pickRand(pool, { even = false, rnd = Math.random } = {}) {
  if (!pool.length) return null;
  const w = pool.map((d) => randWeight(d, even));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) < 0) return pool[i];
  return pool[pool.length - 1];
}
export const randName = (d) => String(d.archetype || d.name || "デッキ").replace(/^【サンプル】(Tier\d+ )?/, "");
