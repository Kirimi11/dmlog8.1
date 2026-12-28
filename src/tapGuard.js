// 12-28（no-auto-advance）：前の画面を押した指が、次に出た画面の答えにならないようにする。
// ・key＝いま何を聞かれているか。変わってすぐの押し（自分が押して変わった時 0.25秒、相手の処理などで急に出た時 0.45秒）と、
//   押している間に変わった時の「離した」は受けない。同じ問いの中（カードを続けて選ぶなど）は、どれだけ速くても受ける。
// ・問いが終わるたびに、何が決めたか（押した／自動の種類／時間）を30個まで覚える。不具合の報告に入る（report/reportCore.js の why）。
// 人の指だけを見る（isTrusted）。CPUや試験が押す click() はそのまま通る。
import { useEffect, useLayoutEffect, useRef } from "react";

export const GUARD_OWN = 250, GUARD_ASYNC = 450; // ミリ秒
const NEAR = 150; // 押してからこの間に変わった物は、自分が押して変わったとみなす

export function newGuard(now = () => Date.now()) {
  const G = { key: null, ask: "", at: -1e9, wait: 0, tap: -1e9, down: null, last: null, why: null, log: [], cut: 0 };
  // 問いが変わった。ask＝その問いの名前（人が答える物だけ。なければ空）
  G.note = (key, ask = "") => {
    if (G.key === key) return;
    const t = now(), first = G.key == null, own = t - G.tap < NEAR;
    if (G.ask && !first) {
      const w = G.why && t - G.why.at < 1500 ? G.why.t : "";
      G.log = [...G.log, { t, q: G.ask, by: w || (t - G.tap < 1500 ? "押した" : "ほか"), ms: Math.round(t - G.at) }].slice(-30);
    }
    G.why = null;
    G.key = key; G.ask = ask;
    if (!first) (G.at = t), (G.wait = own ? GUARD_OWN : GUARD_ASYNC);
  };
  const fresh = (t) => t - G.at < G.wait;
  const more = (t, x, y) => { const l = G.last; G.last = { x, y }; if (l && Math.hypot(l.x - x, l.y - y) < 24) G.wait = Math.max(G.wait, t - G.at + GUARD_OWN); }; // 同じ所を続けて押している間は、のばす（ほかの所を押したら、のばさない）
  // 指を置いた。false＝この指は受けない
  G.press = (x = 0, y = 0) => { const t = now(), ok = !fresh(t); G.down = { key: G.key, ok, t, x, y }; if (ok) G.last = { x, y }; else G.cut++, more(t, x, y); return ok; };
  // 指を離した：置いた時と問いが変わっていれば受けない
  G.lift = () => { const d = G.down; if (!d || !d.ok) return !d; if (d.key !== G.key) { d.ok = false; G.cut++; more(now(), d.x, d.y); } return d.ok; };
  // 押したことになる所（click）。指を置いた知らせがない時（キーボードなど）は、出てすぐかだけを見る
  G.click = () => { const d = G.down, t = now(), ok = d && t - d.t < 5000 ? d.ok && d.key === G.key : !fresh(t); if (ok) G.tap = t; return ok; };
  // 動きだけで決まる所（startDrag のように、離した時に選ぶ物）も、押したことに数える
  G.did = () => { G.tap = now(); };
  G.auto = (t) => { G.why = { t, at: now() }; };
  return G;
}

export function useTapGuard(key, ask, on) {
  const r = useRef(null);
  if (!r.current) r.current = newGuard();
  const G = r.current;
  useLayoutEffect(() => { if (on) G.note(key, ask); });
  useEffect(() => {
    if (!on) return undefined;
    const out = (e) => (e.stopImmediatePropagation(), e.preventDefault());
    const box = (e) => !!(e.target && e.target.closest && e.target.closest("[data-askbox],input,textarea,select")); // askBox は自分で同じ事をする
    const down = (e) => { if (e.isTrusted && !box(e) && e.isPrimary !== false && !G.press(e.clientX, e.clientY)) e.stopImmediatePropagation(); };
    const up = (e) => {
      if (!e.isTrusted || box(e) || e.isPrimary === false) return;
      if (!G.down) return;
      if (G.lift()) return void G.did();
      e.stopImmediatePropagation();
      if (typeof PointerEvent !== "undefined") window.dispatchEvent(new PointerEvent("pointercancel", { pointerId: e.pointerId })); // カードを押した時の見張り（startDrag）を、何も選ばずに終わらせる
    };
    const click = (e) => { if (e.isTrusted && !box(e) && !G.click()) out(e); };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("click", click, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("click", click, true); };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return G;
}
