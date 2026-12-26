// フレンド：引き継ぎコードと、本人の印（key）のつながり（12-27）。引き継ぎコードを変える所（src/cloud/sync.js）と client.js が使う
export const MOVE_KEY = "dmlog_fr_move"; // まだつなぎ終わっていない、前の印 [{ from, drop }]（この端末だけ。つなぎ終わったら消す）
export const loadMoves = () => { try { const l = JSON.parse(localStorage.getItem(MOVE_KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => x && /^[0-9a-f]{64}$/.test(x.from)) : []; } catch { return []; } };
export const saveMoves = (l) => { try { if (l.length) localStorage.setItem(MOVE_KEY, JSON.stringify(l)); else localStorage.removeItem(MOVE_KEY); } catch { /* 覚えられない時も続ける */ } };
export async function keyOf(code) {
  if (!code) return "";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmlog-friend:" + code)); // 置き場に送る id（dmlog-sync:）とは別の値。サーバーは引き継ぎコードも元の値も知らない
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// 引き継ぎコードが変わる直前に呼ぶ。drop：前のコードをもう使わない（作り直した時）
export async function noteMove(code, drop) {
  try {
    const from = await keyOf(code);
    if (from) saveMoves([...loadMoves().filter((x) => x.from !== from), { from, drop: !!drop }]);
  } catch { /* 覚えられない時も、引き継ぎは続ける */ }
}
export const tellMove = () => { try { window.dispatchEvent(new Event("dmlog-friend-move")); } catch { /* なくてもよい */ } };
