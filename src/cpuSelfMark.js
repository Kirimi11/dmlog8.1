// 自己対戦の「続きから」と、休み方の選び（12-28）。端末の中だけ（引き継ぎには入れない）
// 途中の1戦は { A, B（デッキ）, i（1組の何戦目）, seed（種）, rev（打ち直しの途中なら、残りの場面）, run（動いている途中で閉じた）, tries（続きから始めた回数）}。試合は種が同じなら同じ物になるので、盤面は残さない（始めから打ち直しても数秒で同じ所に着く）
export const MARK_KEY = "dmlog_cpu_selfmark", PACE_KEY = "dmlog_cpu_selfpace";
const VER = typeof __APP_VER__ === "string" ? __APP_VER__ : "dev";
const MAX = 400 * 1000, OLD = 7 * 24 * 3600e3; // これより大きければ、打ち直しの残りは覚えない
const deckOk = (d) => d && typeof d.name === "string" && Array.isArray(d.cards) && d.cards.length > 0;
// go：これから続きを始める時に true。同じ所で2回続けて閉じた（落ちたかもしれない）なら、その試合はあきらめて新しく始める
export function loadMark(go) {
  try {
    const m = JSON.parse(localStorage.getItem(MARK_KEY) || "null");
    if (!m || m.ver !== VER || Date.now() - m.at > OLD || !deckOk(m.A) || !deckOk(m.B) || !(m.seed >= 0) || !(m.i >= 0)) return null; // 版が変わった・古い・こわれている時は、静かに最初から
    if (go && (m.tries || 0) >= 2) return null;
    return go ? { ...m, tries: (m.tries || 0) + 1 } : m;
  } catch {
    return null;
  }
}
export function saveMark(m) {
  const put = (x) => localStorage.setItem(MARK_KEY, JSON.stringify({ ...x, ver: VER, at: Date.now() }));
  try {
    const t = JSON.stringify(m);
    if (t.length > MAX) localStorage.removeItem(MARK_KEY);
    else put(m);
  } catch { // 容量いっぱい：覚えないだけ
    clearMark();
  }
}
export const clearMark = () => { try { localStorage.removeItem(MARK_KEY); } catch { /* なくてもよい */ } };
export const selfPace = () => { try { return localStorage.getItem(PACE_KEY) === "calm" ? "calm" : "full"; } catch { return "full"; } };
export const setSelfPace = (v) => { try { v === "calm" ? localStorage.setItem(PACE_KEY, "calm") : localStorage.removeItem(PACE_KEY); } catch { /* その場だけ */ } };
