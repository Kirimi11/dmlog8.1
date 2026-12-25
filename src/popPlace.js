// 窓の置き場所：r は押したカードの位置、W・H は画面。横は左（カードと重なる時は右）、縦はカードの下か上の広い方
export const popPlace = (r, W, H, tall, sf = { l: 8, r: 8, t: 8, b: 8 }) => {
  if (tall) {
    const w = Math.min(430, W - 12), left = Math.round((W - w) / 2);
    if (!r) return { left, width: w, bottom: sf.b, maxHeight: Math.round(H * 0.45) };
    const dn = H - r.bottom - 10 - sf.b, up = r.top - 14 - sf.t;
    return dn >= up || dn >= 260 ? { left, width: w, top: Math.round(r.bottom + 10), maxHeight: Math.min(340, Math.round(dn)) } : { left, width: w, bottom: Math.round(H - r.top + 14), maxHeight: Math.min(340, Math.round(up)) };
  }
  const w = Math.round(Math.max(224, Math.min(310, W * 0.33))), pos = { width: w, top: sf.t, maxHeight: H - sf.t - sf.b };
  if (!r) return { ...pos, left: sf.l };
  const L = r.left - 8 - sf.l, R = W - sf.r - r.right - 8;
  return L >= w || L >= R ? { ...pos, left: sf.l } : { ...pos, right: sf.r };
};
