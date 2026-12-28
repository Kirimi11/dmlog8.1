// 12-28（move-behind）：対戦中の「動き」と「知らせ」の重なりの順番と、出しておく長さ。
// ・順番：盤面（0〜5）＜ Z_MOVE カードの移動・捨てたカード・割れたシールド ＜ Z_CAND 選べるカード・処理パネル ＜ Z_NOTE 知らせの帯 ＜ 9〜 選ぶ画面・確認の画面。
//   動きを新しく足す時は Z_MOVE を使う。選ぶ画面は 9 以上にする（動きを消して合わせない）
// ・知らせは、選ぶ画面が出ている間は待ち、閉じたら残りの時間だけ出す。続けて来たら新しい物に入れ替わる（ためない）
import { useEffect, useRef, useState } from "react";

export const Z_MOVE = 6, Z_CAND = 7, Z_NOTE = 8;
export const FADE = 250; // 消える時の長さ（ミリ秒）
const IN = 200, OUT = 250; // 選ぶ画面が一瞬だけ出入りしても、知らせをちらつかせない
const len = (l) => l.reduce((a, x) => a + String(x).length, 0);
export const moveMs = (n) => Math.min(3000, 1700 + 300 * Math.max(0, n - 1)); // 相手のカードの移動（枚数で少しのばす）
export const textMs = (l, max = 4500) => Math.min(max, 1800 + 30 * len(l)); // 文を読む知らせ
export const PLAY_MS = 2000;

// item：知らせ（null＝なし）。hold：選ぶ画面が出ている。clear：消す。返り値 { on, out }：on＝いま見せる・out＝薄くなって消えるところ
export function useNotice(item, ms, hold, clear) {
  const r = useRef({ item: null, left: 0, at: 0, held: false });
  const [ph, setPh] = useState({ item: null, p: "" });
  useEffect(() => {
    const R = r.current;
    let t;
    if (!item) { R.item = null; R.held = !!hold; return undefined; }
    if (R.item !== item) (R.item = item), (R.left = ms), (R.at = 0);
    const rest = () => { if (R.at) (R.left -= Date.now() - R.at), (R.at = 0); };
    const start = () => {
      R.held = false; R.at = Date.now(); setPh({ item, p: "on" });
      t = setTimeout(() => { R.at = 0; R.left = 0; setPh({ item, p: "out" }); t = setTimeout(() => clear(item), FADE); }, R.left);
    };
    if (hold) {
      const stop = () => { rest(); R.held = true; if (R.left < 600) clear(item); else setPh({ item, p: "hold" }); }; // ほとんど見せ終わっていれば、出し直さない
      if (!R.at && R.left < ms) stop(); else if (R.held) stop(); else (R.at = R.at || Date.now()), (t = setTimeout(stop, IN));
    } else if (R.held) t = setTimeout(start, OUT);
    else start();
    return () => { clearTimeout(t); rest(); };
  }, [item, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = ph.item === item ? ph.p : r.current.held ? "hold" : "on";
  return { on: !!item && p !== "hold", out: p === "out" };
}
export const outSt = (out) => ({ transition: `opacity ${FADE}ms ease-in, transform ${FADE}ms ease-in`, ...(out ? { opacity: 0, transform: "translateY(-10px)" } : {}) });
