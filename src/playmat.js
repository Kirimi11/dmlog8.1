// 12-25：プレイマットの範囲と、人どうしの対戦で相手のマットを出す所
// 自分のマットは真ん中の線から自分側だけ、相手のマットは向こう側だけ（180度回して、相手から見て正しい向き）。
// 画像は、範囲の大きさに合わせて描いた1枚（まわりは同じ絵をぼかした物）を背景に置く。
// 相手に送るのは番号だけ（用意された柄の名前か、公式のマットの番号）。自分で読み込んだ画像は自分の画面だけで、相手には何も送らない
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { rectIn } from "./rotate.js";
import { offMat, offCrop } from "./officialMats.js";

// 範囲 W×H の中の絵の大きさ。全体が見える大きさの1.2倍まで（はみ出す分は端から約8%ずつ）。ゆがめない
export const matFit = (iw, ih, W, H) => {
  const all = Math.min(W / iw, H / ih), k = Math.min(Math.max(W / iw, H / ih), all * 1.2);
  return { w: iw * k, h: ih * k, x: (W - iw * k) / 2, y: (H - ih * k) / 2 };
};
const loadImg = (src) => new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ng(new Error("img")); im.src = src; });
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext("2d")]; };
const cover = (g, im, W, H) => { const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); };
// 範囲ぴったりの絵を1枚描いて、blob の住所を返す
async function paint(src, W, H, flip, crop) {
  let im = await loadImg(src);
  if (crop) { const [c0, g0] = canvas(im.width * crop[2], im.height * crop[3]); g0.drawImage(im, -im.width * crop[0], -im.height * crop[1]); im = c0; } // 公式の写真は、マットの絵の所だけ
  const q = Math.min(2, window.devicePixelRatio || 1, 1800 / Math.max(W, H)), w = W * q, h = H * q;
  const [c, g] = canvas(w, h);
  if (flip) { g.translate(w, h); g.rotate(Math.PI); }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  const [s, sg] = canvas(20, Math.max(6, (20 * h) / w)); cover(sg, im, s.width, s.height); // 小さく描いて引きのばす＝ぼかし
  g.drawImage(s, 0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, w, h);
  const f = matFit(im.width, im.height, w, h), [m, mg] = canvas(w, h);
  mg.imageSmoothingQuality = "high"; mg.drawImage(im, f.x, f.y, f.w, f.h);
  mg.globalCompositeOperation = "destination-in";
  const fade = (x0, y0, x1, y1, a) => { if (a <= 0.002) return; const l = mg.createLinearGradient(x0, y0, x1, y1), b = a + 0.06; [[a, 0], [Math.min(0.5, b), 1], [Math.max(0.5, 1 - b), 1], [1 - a, 0]].forEach(([p, o]) => l.addColorStop(p, `rgba(0,0,0,${o})`)); mg.fillStyle = l; mg.fillRect(0, 0, w, h); };
  fade(0, 0, w, 0, f.x / w); fade(0, 0, 0, h, f.y / h);
  g.drawImage(m, 0, 0);
  const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  return b ? URL.createObjectURL(b) : null;
}
// 柄（グラデーションの重ね）を1枚ずつに分けて、範囲の場所と大きさを付ける
const boxed = (bg, y, h) => bg.split(/,\s*(?=(?:repeating-)?(?:linear|radial)-gradient\()/).map((l) => `${l} 0 ${y}px / 100% ${h}px no-repeat`);

// 範囲に合わせて描いた絵（src・大きさが変わったら描き直す。描けなければ null＝普段の背景）
function usePainted(src, W, H, flip, crop) {
  const [u, setU] = useState(null), now = useRef(null);
  useEffect(() => {
    let on = true;
    if (!src) return void setU(null);
    if (W < 20 || H < 20) return;
    const t = setTimeout(() => paint(src, W, H, flip, crop).then((x) => {
      if (!on) return x && URL.revokeObjectURL(x);
      const old = now.current; now.current = x; setU(x);
      if (old) setTimeout(() => URL.revokeObjectURL(old), 1500);
    }, () => on && setU(null)), now.current ? 160 : 0); // 開け閉めの途中では描き直さない
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, W, H, flip]);
  useEffect(() => () => { if (now.current) URL.revokeObjectURL(now.current); }, []);
  return src ? u : null;
}

// root：盤面の箱、list：柄の一覧、id：選んだマット、img：自分で読み込んだ画像、oppMt：相手の盤面に付いてくるマットの番号、foot：下の操作ボタンの高さ
// 返す物：bg（背景。なければ null）と mt（相手に送る番号。自分の画像の時は空）
export function usePlaymats({ root, list, id, img, vs, off, showOpp, oppMt, foot = 0, veil }) {
  const [z, setZ] = useState({ y: 0, w: 0, h: 0 });
  const real = !!vs && !off && !/^cpu-/.test(String(vs.room)); // 人どうしの対戦だけ
  const look = (k) => { const d = list.find((m) => m.id === k && m.bg), o = d ? null : offMat(k); return { def: d, src: o ? o.src : null, crop: o ? offCrop(o) : null }; }; // 知っている番号だけ
  const M = id === "img" ? { src: img } : look(id), O = real && showOpp && typeof oppMt === "string" ? look(oppMt) : {};
  const mt = real && id !== "img" && (M.def || M.src) ? id : "";
  // ---- 範囲 ----
  const any = !!(M.def || M.src || O.def || O.src);
  useLayoutEffect(() => {
    const el = root.current;
    if (!any || !el || !el.getBoundingClientRect || !el.querySelector) return;
    const r = rectIn(el.getBoundingClientRect()), m = el.querySelector("[data-midline]"), b = m || el.querySelector('[data-zone="battle"]');
    if (!r.width || !b) return;
    const q = rectIn(b.getBoundingClientRect()), n = { y: Math.max(0, Math.round((m ? q.top + q.height / 2 : q.top - 4) - r.top)), w: Math.round(r.width), h: Math.round(r.height) };
    if (Object.keys(n).some((k) => Math.abs(n[k] - z[k]) > 1)) setZ(n);
  });
  const H = Math.max(0, z.h - z.y - foot);
  const a = usePainted(M.src, z.w, H, false, M.crop), b = usePainted(O.src, z.w, z.y, true, O.crop);
  if (!any || !z.w) return { bg: null, mt };
  const L = (def, u, y, h) => (def && def.bg ? [...boxed(veil, y, h), ...boxed(def.bg, y, h)] : u ? [...boxed(veil, y, h), `url("${u}") 0 ${y}px / 100% ${h}px no-repeat`] : []);
  const l = [...L(M.def, a, z.y, H), ...L(O.def, b, 0, z.y)];
  return { bg: l.length ? l.join(", ") : null, mt };
}
