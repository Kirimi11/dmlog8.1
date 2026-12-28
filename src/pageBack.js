// 12-28（ユーザー「部分的なウィンドウではなく、そのページとして開くように」）：開いているページの重なりと、端末の「戻る」（iPhone の横からのスワイプ・ブラウザの戻る）をそろえる。
// 開いたページの数だけ、ブラウザの履歴に印（dmPage）を置く。戻るが来たら、いちばん上のページの「戻る」と同じことをする（確かめる窓が出て、閉じなかった時は、印を置き直す）。
// 裏のCPUの画面（iframe）と、履歴のない所（画面なしの対戦・テスト）では何もしない
import { useEffect, useLayoutEffect, useRef } from "react";

const stack = []; // { f, lv } 下から順（lv：大きいほど上。土台の画面は 0、ふつうは 1）
let on = false, going = 0, timer = 0;
const H = () => { try { return typeof window !== "undefined" && window.top === window && window.history && window.history.pushState && window.addEventListener ? window.history : null; } catch { return null; } };
const depth = (h) => (h.state && +h.state.dmPage) || 0;
const later = (ms = 0) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
// 履歴の印の数を、いま開いているページの数に合わせる
function sync() {
  const h = H();
  if (!h || (going && Date.now() - going < 1000)) return;
  going = 0;
  const now = depth(h), want = stack.length;
  for (let i = now + 1; i <= want; i++) h.pushState({ ...(h.state || {}), dmPage: i }, "");
  if (now > want) { going = Date.now(); h.go(want - now); setTimeout(() => going && later(), 1100); }
}
function pop() {
  const h = H();
  if (!h) return;
  if (going) { going = 0; return later(); } // ページを閉じた分を、こちらで戻しただけ
  const top = stack[stack.length - 1];
  if (top && depth(h) < stack.length) top.f();
  later(60); // 閉じなかったページの分は、置き直す
}
export function add(x) {
  const h = H();
  if (h && !on) {
    on = true;
    if (depth(h)) h.replaceState({ ...h.state, dmPage: 0 }, ""); // 読み直した後：前のページの印は使わない
    window.addEventListener("popstate", pop);
  }
  let i = stack.length;
  while (i > 0 && stack[i - 1].lv > x.lv) i--; // 同じ時に開いても、土台の画面は下に
  stack.splice(i, 0, x);
  if (typeof document !== "undefined" && document.documentElement && document.documentElement.classList) document.documentElement.classList.add("dm-page");
  if (h) later();
}
export function drop(x) {
  const i = stack.indexOf(x);
  if (i >= 0) stack.splice(i, 1);
  if (!stack.length && typeof document !== "undefined" && document.documentElement && document.documentElement.classList) document.documentElement.classList.remove("dm-page");
  if (H()) later();
}
export const pageDepth = () => stack.length;
// ページを開いている間、「戻る」で onBack を呼ぶ。open：開いているか（いつも置いてある部品から使う時）
export function useBack(onBack, open = true, lv = 1) {
  const x = useRef(null);
  if (!x.current) x.current = { f: () => {}, lv };
  useLayoutEffect(() => { x.current.f = onBack || (() => {}); });
  useEffect(() => {
    if (!open) return undefined;
    const me = x.current;
    add(me);
    return () => drop(me);
  }, [open]);
}
