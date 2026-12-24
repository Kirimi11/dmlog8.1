// 全カード点検：3人の係の直しを合わせた時の重なりをそろえる（同じカードの同じ軽減を2回数えない）
// 支払いの画面の軽減の行（SoloPlay の redsFor）：
//   カード自身の軽減＝s番号（selfReductions）を残し、fbs番号・fa番号を外す
//   場のカードの軽減＝fb<場のid>_番号 を残し、fcr<場のid>_番号 を外す。もともとの読み取り（reducersOf）で数える場のカードは、どちらも外す
export function dedupRedFD(rows, selfN, teamOld) {
  const fbT = new Set(rows.map((r) => (String(r.key).match(/^fb(\d+)_/) || [])[1]).filter(Boolean));
  return rows.filter((r) => {
    const k = String(r.key);
    if (selfN > 0 && /^(?:fbs|fa)\d+$/.test(k)) return false;
    const t = k.match(/^(fb|fcr)(\d+)_/);
    if (t && teamOld(+t[2])) return false;
    return !(t && t[1] === "fcr" && fbT.has(t[2]));
  });
}
