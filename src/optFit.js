// 効果を選ぶ画面（12-25）：選択肢を何列に並べ、文字をどの大きさにすると、送らずに全部読めるかを決める
// lens：それぞれの文の長さ（全角を1と数える）。W・H：並べる所の幅と高さ。extra：1つの札で文のほかに使う高さ。tall：縦画面（1列を先に試す）
export const textLen = (t) => [...String(t || "")].reduce((n, c) => n + (/[ -~｡-ﾟ]/.test(c) ? 0.56 : 1), 0);
export const OPT_GAP = 8;
export function fitOpt(lens, W, H, { extra = 40, tall = false, side = 0, min = 150 } = {}) {
  const n = Math.max(1, lens.length), cand = [];
  for (let c = 1; c <= Math.min(n, 5); c++) {
    const w = (W - OPT_GAP * (c - 1)) / c;
    if (c > 1 && w < min) break;
    for (const f of [16, 15, 14, 13, 12.5]) {
      const per = Math.max(4, Math.floor((w - 26 - side) / f)); // 1行の字の数
      let h = OPT_GAP * (Math.ceil(n / c) - 1);
      for (let i = 0; i < n; i += c) h += Math.max(...lens.slice(i, i + c).map((l) => Math.ceil((l * 1.04) / per))) * f * 1.5 + extra;
      cand.push({ cols: c, font: f, h: Math.round(h), ok: h <= H, w });
    }
  }
  const pref = (x) => (tall ? x.cols : Math.abs(x.w - 270) / 100 + (n % x.cols ? 0.6 : 0)); // 横画面は、読みやすい幅で横に並べる
  const ok = cand.filter((x) => x.ok).sort((a, b) => Math.min(b.font, 15) - Math.min(a.font, 15) || pref(a) - pref(b) || b.font - a.font);
  return ok[0] || cand.sort((a, b) => a.h - b.h)[0];
}
