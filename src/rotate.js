// 12-25：対戦中の画面の向き（縦／横）を、端末の向きと別に選ぶ。
// iPhone の Safari はページから向きを固定できないので、#root ごと90度回して画面いっぱいに出す。
// 回した中では、幅・高さ・押した位置・部品の位置・カメラをよける余白を「中の向き」に読みかえる（この部品の関数を通す）。
//   位置の計算は vw() vh() at() rectIn() elAt()、CSS は var(--vh, 1vh) と var(--sa-top, env(...)) を使う。clientX・innerWidth を直に使わない
// 回すのは対戦中だけ（setRotOn）。端末を実際に回したら、その試合の間は端末の向きに従う
export const DIR_KEY = "dmlog_duel_dir"; // "yoko" / "tate"（端末の中だけ）

// 端末の画面の座標 ⇔ 回した中の座標。r：0 回さない／1 右へ90度（端末は縦・上が左に来る持ち方）／-1 左へ90度
export const toIn = (r, W, H, x, y) => (r === 1 ? { x: y, y: W - x } : r === -1 ? { x: H - y, y: x } : { x, y });
export const toOut = (r, W, H, x, y) => (r === 1 ? { x: W - y, y: x } : r === -1 ? { x: y, y: H - x } : { x, y });
// どちらへ回すか。want：選んだ向き、por：端末が縦か、ang：端末の回り方（270＝上が右）
export const rotOf = (want, por, ang) => (!want || (want === "tate") === por ? 0 : want === "yoko" ? 1 : ang === 270 || ang === -90 ? 1 : -1);
// 回した中の上下左右が、端末のどの辺にあたるか
export const SIDES = { 1: { top: "right", right: "bottom", bottom: "left", left: "top" }, "-1": { top: "left", right: "top", bottom: "right", left: "bottom" } };

const has = typeof window !== "undefined" && typeof document !== "undefined";
let R = 0, on = false, cur = null, por0 = null, scr = 0;
const iw = () => (has ? window.innerWidth : 390), ih = () => (has ? window.innerHeight : 844);
export const rot = () => R;
export const vw = () => (R ? ih() : iw());
export const vh = () => (R ? iw() : ih());
export const at = (e) => toIn(R, iw(), ih(), e.clientX, e.clientY);
export const elAt = (x, y) => { const p = toOut(R, iw(), ih(), x, y); return document.elementFromPoint(p.x, p.y); };
export const rectIn = (r) => {
  if (!R || !r) return r;
  const a = toIn(R, iw(), ih(), r.left, r.top), b = toIn(R, iw(), ih(), r.right, r.bottom);
  const left = Math.min(a.x, b.x), top = Math.min(a.y, b.y), width = r.height, height = r.width;
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
};
// 測るための見えない箱は、回した中の余白を読めるように #root の中に置く
export const measureIn = () => document.getElementById("root") || document.body;
// 向きのボタンを出すのは、指で使う端末だけ（パソコンの画面を横倒しにしない）
export const canRot = () => has && typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;

const typing = () => { const e = document.activeElement; return !!e && /^(INPUT|TEXTAREA)$/.test(e.tagName); };
const portrait = () => (por0 != null && typing() ? por0 : iw() <= ih()); // 字を打つ間は、キーボードで縮んだ高さを「端末を回した」と数えない
const angle = () => { const a = (window.screen && window.screen.orientation && window.screen.orientation.angle) ?? window.orientation ?? 0; return +a || 0; };
const VARS = ["--vw", "--vh", "--sa-top", "--sa-right", "--sa-bottom", "--sa-left"], ST = ["position", "left", "top", "width", "height", "transform", "transformOrigin", "overflow"];
const draw = () => {
  const el = document.getElementById("root");
  if (!el) return;
  const r = on ? rotOf(cur, portrait(), angle()) : 0, was = R;
  if (r && !was) scr = window.scrollY || 0;
  R = r;
  if (!r) {
    if (!was) return;
    ST.forEach((k) => (el.style[k] = ""));
    VARS.forEach((k) => el.style.removeProperty(k));
    el.removeAttribute("data-rot");
    window.scrollTo(0, scr);
    return;
  }
  const W = iw(), H = ih();
  Object.assign(el.style, { position: "fixed", left: "0", top: "0", width: `${H}px`, height: `${W}px`, transformOrigin: "0 0", transform: r === 1 ? `translateX(${W}px) rotate(90deg)` : `translateY(${H}px) rotate(-90deg)`, overflow: "hidden" });
  el.style.setProperty("--vw", `${H / 100}px`);
  el.style.setProperty("--vh", `${W / 100}px`);
  for (const [k, v] of Object.entries(SIDES[r])) el.style.setProperty(`--sa-${k}`, `env(safe-area-inset-${v}, 0px)`);
  el.setAttribute("data-rot", String(r));
};
const tell = () => window.dispatchEvent(new Event("resize")); // 画面の大きさを見ている部品に、測り直してもらう
const saved = () => { try { const v = localStorage.getItem(DIR_KEY); return v === "yoko" || v === "tate" ? v : null; } catch { return null; } };
// 対戦中かどうか。対戦が終わったら回すのをやめ、次の対戦では覚えた選びに合わせる
export const setRotOn = (v) => {
  if (!has || !!v === on) return;
  on = !!v;
  cur = on && canRot() ? saved() : null;
  por0 = portrait();
  const was = R;
  draw();
  if (R !== was) tell();
};
export const flipDir = () => {
  cur = vw() > vh() ? "tate" : "yoko";
  try { localStorage.setItem(DIR_KEY, cur); } catch { /* 覚えられなくても、この試合では使える */ }
  draw();
  tell();
};
if (has)
  window.addEventListener("resize", () => {
    const p = portrait();
    if (por0 != null && p !== por0) cur = null; // 端末を実際に回した：二重に回さず、端末の向きに従う
    por0 = p;
    if (on || R) draw();
  });
