// 12-25：プレイマットの範囲と、人どうしの対戦で相手のマットを出す所
// 自分のマットは真ん中の線から自分側だけ、相手のマットは向こう側だけ（180度回して、相手から見て正しい向き）。
// 画像は、範囲の大きさに合わせて描いた1枚（まわりは同じ絵をぼかした物）を背景に置く。
// 相手に送るのは番号だけ（用意された柄の名前か、公式のマットの番号）。自分で読み込んだ画像は自分の画面だけで、相手には何も送らない
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { rectIn, vw, vh } from "./rotate.js";
import { offMat } from "./officialMats.js";

// ---- 選べる柄と、自分の画像のしまい場所 ----
// 自分の画像は端末の中（IndexedDB）にだけ保存する
export const MATS = [
  { id: "none", label: "なし" },
  { id: "felt", label: "緑のフェルト", bg: "radial-gradient(ellipse at 50% 40%, #2f6b4a 0%, #1d4532 70%, #14301f 100%)" },
  { id: "navy", label: "紺", bg: "radial-gradient(ellipse at 50% 30%, #2b3f6b 0%, #18233f 75%, #0f1629 100%)" },
  { id: "wine", label: "ワイン", bg: "radial-gradient(ellipse at 50% 35%, #6b2b36 0%, #431820 75%, #2a0f14 100%)" },
  { id: "grid", label: "方眼", bg: "repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 28px), repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 1px, transparent 1px 28px), linear-gradient(160deg, #3a3f47, #1f2328)" },
  { id: "sand", label: "砂色", bg: "radial-gradient(ellipse at 50% 30%, #e9dcc0 0%, #cdb990 80%, #b9a477 100%)" },
  { id: "img", label: "自分の画像" },
];
const matDb = () =>
  new Promise((ok, ng) => {
    const r = indexedDB.open("dmlog_playmat", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("img");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ng(r.error);
  });
// 12-26：画像は何枚でも残せる。"mat" は、1枚だけだった時に保存した画像（そのまま使える）。足した画像は "m日時"。どれを使うかは dmlog_solo_opt の matPic
export async function matLoad(key = "mat") {
  const db = await matDb();
  return new Promise((ok) => {
    const q = db.transaction("img").objectStore("img").get(key || "mat");
    q.onsuccess = () => ok(q.result || null);
    q.onerror = () => ok(null);
  });
}
// 保存してある画像の一覧 [{ key, src }]（新しい物が先、前からの1枚は最後）
export async function matList() {
  const db = await matDb();
  return new Promise((ok) => {
    const out = [], q = db.transaction("img").objectStore("img").openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) return ok(out.sort((x, y) => (x.key === "mat") - (y.key === "mat") || (x.key < y.key ? 1 : -1)));
      if (typeof c.value === "string") out.push({ key: String(c.key), src: c.value });
      c.continue();
    };
    q.onerror = () => ok(out);
  });
}
const FULL = "この端末の保存場所がいっぱいです。使わない画像を消してから、もう一度選んでください";
export const matErr = (e) => (/quota/i.test(`${(e && e.name) || ""} ${(e && e.message) || ""}`) ? FULL : (e && /[ぁ-ん]/.test(e.message || "") && e.message) || "保存できませんでした。もう一度選んでください");
// data が空なら消す
export async function matSave(data, key = "mat") {
  const db = await matDb();
  return new Promise((ok, ng) => {
    const t = db.transaction("img", "readwrite");
    if (data) t.objectStore("img").put(data, key);
    else t.objectStore("img").delete(key);
    t.oncomplete = () => { if (!data) matAdjSave(key, null); ok(); }; // 画像を消したら、位置と大きさも消す
    t.onerror = t.onabort = () => ng(new Error(matErr(t.error)));
  });
}
// 12-26：自分の画像の位置と大きさ（src/MatAdjust.jsx で決める）。端末の dmlog_mat_adj に { 画像の番号: { t: 縦の画面, y: 横の画面 } }。決めていない向きは無し＝自動の置き方
// 1つは { x, y, z }：x・y は範囲のまん中に来る所（画像の幅・高さを1とした割合）、z は大きさ（0＝全体が見える、1＝すきまなく埋まる、2＝その2倍、3＝4倍）。端末の大きさが変わっても同じ所が出る
const ADJ = "dmlog_mat_adj", ZONE = "dmlog_mat_zone";
const getLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch { return {}; } };
export const matAdj = (key) => { const a = getLS(ADJ)[key || "mat"] || {}, ok = (v) => (v && [v.x, v.y, v.z].every(Number.isFinite) ? v : null); return { t: ok(a.t), y: ok(a.y) }; };
export const matAdjSave = (key, a) => { try { const all = getLS(ADJ); if (a && (a.t || a.y)) all[key || "mat"] = { t: a.t || undefined, y: a.y || undefined }; else delete all[key || "mat"]; localStorage.setItem(ADJ, JSON.stringify(all)); return true; } catch { return false; } };
// 自分のマットの範囲 [幅, 高さ]。この端末で最後に対戦した時の大きさ。まだ無ければ画面の大きさから
export const matZone = (d) => { const s = getLS(ZONE)[d], S = Math.min(vw(), vh()), L = Math.max(vw(), vh()); return Array.isArray(s) && s[0] >= 250 && s[1] >= 100 ? s : d === "y" ? [L, Math.round(S * 0.52)] : [S, Math.round(L * 0.56)]; };
// 選んだ画像を長い辺 1600px までに縮めて JPEG にする
export function matShrink(file) {
  return new Promise((ok, ng) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.width, im.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(im.width * k);
      cv.height = Math.round(im.height * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      ng(new Error("画像を読めませんでした"));
    };
    im.src = url;
  });
}

// 四隅が白い画像（角の丸いマットの写真・まわりが白い写真）の、絵の所 [左, 上, 幅, 高さ]。白くなければ null。px：RGBA の並び
// 内側へ少し寄せれば四隅が白くなくなる時だけ切る。絵そのものが白い時（寄せても白いまま）は切らない
export function cutWhite(px, w, h) {
  const W = (x, y) => { const i = (y * w + x) * 4; return Math.min(px[i], px[i + 1], px[i + 2]) >= 236; };
  if (![[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].every(([x, y]) => W(x, y))) return null;
  let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
  const col = (x) => { let n = 0; for (let y = y0; y <= y1; y++) n += W(x, y); return n >= (y1 - y0 + 1) * 0.985; }, row = (y) => { let n = 0; for (let x = x0; x <= x1; x++) n += W(x, y); return n >= (x1 - x0 + 1) * 0.985; };
  const mx = Math.floor(w * 0.2), my = Math.floor(h * 0.2);
  while (x0 < mx && col(x0)) x0++; while (w - 1 - x1 < mx && col(x1)) x1--; // まわりの余白
  while (y0 < my && row(y0)) y0++; while (h - 1 - y1 < my && row(y1)) y1--;
  if (x0 >= mx || w - 1 - x1 >= mx || y0 >= my || h - 1 - y1 >= my) return null;
  const lim = Math.ceil(Math.min(w, h) * 0.07); let k = 0; // 角の丸み
  while (k <= lim && [[x0 + k, y0 + k], [x1 - k, y0 + k], [x0 + k, y1 - k], [x1 - k, y1 - k]].some(([x, y]) => W(x, y))) k++;
  if (k > lim) return null;
  k += 2; // にじみの分
  return [(x0 + k) / w, (y0 + k) / h, (x1 - x0 + 1 - 2 * k) / w, (y1 - y0 + 1 - 2 * k) / h];
}
// 範囲 W×H の中の絵の大きさと場所。ゆがめない。a（決めた位置と大きさ）が無い時は、全体が見える大きさの1.2倍まで（はみ出す分は端から約8%ずつ）でまん中
// a がある時も、絵が範囲より大きければすきまを作らず、小さければ範囲の外へ出さない
export const matFit = (iw, ih, W, H, a) => {
  const all = Math.min(W / iw, H / ih), cov = Math.max(W / iw, H / ih), z = a ? Math.max(0, Math.min(3, a.z)) : 0;
  const k = !a ? Math.min(cov, all * 1.2) : z >= 1 ? cov * 2 ** (z - 1) : all * (cov / all) ** z, w = iw * k, h = ih * k;
  const put = (L, S, c) => (a ? Math.min(Math.max(0, L - S), Math.max(Math.min(0, L - S), L / 2 - c * S)) : (L - S) / 2);
  return { w, h, x: put(W, w, a && a.x), y: put(H, h, a && a.y) };
};
// matFit の逆：いまの大きさと場所（f：w・x・y）から、保存する { x, y, z } を作る
export const matPos = (iw, ih, W, H, f) => {
  const all = Math.min(W / iw, H / ih), cov = Math.max(W / iw, H / ih), k = f.w / iw, r = (v) => Math.round(v * 1e5) / 1e5;
  return { x: r((W / 2 - f.x) / f.w), y: r((H / 2 - f.y) / (ih * k)), z: r(Math.max(0, Math.min(3, k >= cov * 0.9999 ? 1 + Math.log2(k / cov) : Math.log(k / all) / Math.log(cov / all)))) };
};
const loadImg = (src) => new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ng(new Error("img")); im.src = src; });
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext("2d")]; };
const cover = (g, im, W, H) => { const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); };
// 画像を読んで、絵の所だけにする（crop："auto"＝まわりの白を切る、[左, 上, 幅, 高さ]＝公式の写真の絵の所）
export async function matPrep(src, crop) {
  const im = await loadImg(src);
  if (crop === "auto") { const k = Math.min(1, 480 / Math.max(im.width, im.height)), [c0, g0] = canvas(im.width * k, im.height * k); g0.drawImage(im, 0, 0, c0.width, c0.height); crop = cutWhite(g0.getImageData(0, 0, c0.width, c0.height).data, c0.width, c0.height); }
  if (!crop) return im;
  const [c0, g0] = canvas(im.width * crop[2], im.height * crop[3]); g0.drawImage(im, -im.width * crop[0], -im.height * crop[1]); return c0;
}
// ぼかした絵：少しずつ小さく描いて引きのばす（一度に縮めると市松もようが出る）
export const matBlur = (im, w, h) => { let s = im; for (const n of [160, 40, 12]) { const [c1, g1] = canvas(n, Math.max(6, (n * h) / w)); g1.imageSmoothingQuality = "high"; cover(g1, s, c1.width, c1.height); s = c1; } return s; };
// 範囲 w×h の絵を g に描く（s：matBlur の絵、a：決めた位置と大きさ）。対戦の画面と、決める画面（MatAdjust.jsx）で同じ物を使う
export function matDraw(g, im, s, w, h, a) {
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(s, 0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, w, h);
  const f = matFit(im.width, im.height, w, h, a), [m, mg] = canvas(w, h);
  mg.imageSmoothingQuality = "high"; mg.drawImage(im, f.x, f.y, f.w, f.h);
  mg.globalCompositeOperation = "destination-in";
  // 余りがある側だけ、絵の端をぼかした絵になじませる（p・q：手前と奥の余りの割合、b：なじませる幅。自分で決めた時は絵の1割まで。小さい絵が消えて見えないように）
  const fade = (x1, y1, p, q) => { const b = a ? Math.min(0.06, (1 - p - q) * 0.1) : 0.06, P = p > 0.002, Q = q > 0.002, c = (p + 1 - q) / 2; if (!P && !Q) return; const l = mg.createLinearGradient(0, 0, x1, y1); [...(P ? [[p, 0], [Math.min(c, p + b), 1]] : []), ...(Q ? [[Math.max(c, 1 - q - b), 1], [1 - q, 0]] : [])].forEach(([o, v]) => l.addColorStop(o, `rgba(0,0,0,${v})`)); mg.fillStyle = l; mg.fillRect(0, 0, w, h); };
  fade(w, 0, f.x / w, 1 - (f.x + f.w) / w); fade(0, h, f.y / h, 1 - (f.y + f.h) / h);
  g.drawImage(m, 0, 0);
}
// 範囲ぴったりの絵を1枚描いて、blob の住所を返す
async function paint(src, W, H, flip, crop, adj) {
  const im = await matPrep(src, crop);
  const q = Math.min(2, window.devicePixelRatio || 1, 1800 / Math.max(W, H)), w = W * q, h = H * q;
  const [c, g] = canvas(w, h);
  if (flip) { g.translate(w, h); g.rotate(Math.PI); }
  matDraw(g, im, matBlur(im, w, h), w, h, adj);
  const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  return b ? URL.createObjectURL(b) : null;
}
// 柄（グラデーションの重ね）を1枚ずつに分けて、範囲の場所と大きさを付ける
const boxed = (bg, y, h) => bg.split(/,\s*(?=(?:repeating-)?(?:linear|radial)-gradient\()/).map((l) => `${l} 0 ${y}px / 100% ${h}px no-repeat`);

// 範囲に合わせて描いた絵（src・大きさが変わったら描き直す。描けなければ null＝普段の背景）
function usePainted(src, W, H, flip, crop, adj) {
  const [u, setU] = useState(null), now = useRef(null);
  useEffect(() => {
    let on = true;
    if (!src) return void setU(null);
    if (W < 20 || H < 20) return;
    const t = setTimeout(() => paint(src, W, H, flip, crop, adj).then((x) => {
      if (!on) return x && URL.revokeObjectURL(x);
      const old = now.current; now.current = x; setU(x);
      if (old) setTimeout(() => URL.revokeObjectURL(old), 1500);
    }, () => on && setU(null)), now.current ? 160 : 0); // 開け閉めの途中では描き直さない
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, W, H, flip, String(crop), adj && `${adj.x},${adj.y},${adj.z}`]); // 同じ画像の別の所を使うマットがあるので、絵の所も見る
  useEffect(() => () => { if (now.current) URL.revokeObjectURL(now.current); }, []);
  return src ? u : null;
}

// root：盤面の箱、list：柄の一覧、id：選んだマット、img：自分で読み込んだ画像、oppMt：相手の盤面に付いてくるマットの番号、foot：下の操作ボタンの高さ
// 返す物：bg（背景。なければ null）と mt（相手に送る番号。自分の画像の時は空）
export function usePlaymats({ root, list, id, img, vs, off, showOpp, oppMt, foot = 0, veil }) {
  const [z, setZ] = useState({ y: 0, w: 0, h: 0 });
  const real = !!vs && !off && !/^cpu-/.test(String(vs.room)); // 人どうしの対戦だけ
  const look = (k) => { const d = list.find((m) => m.id === k && m.bg), o = d ? null : offMat(k); return { def: d, src: o ? o.src : null, crop: o ? o.crop : null }; }; // 知っている番号だけ
  const M = id === "img" ? { src: img, crop: "auto" } : look(id), O = real && showOpp && typeof oppMt === "string" ? look(oppMt) : {};
  const mt = real && id !== "img" && (M.def || M.src) ? id : "";
  const wide = vw() > vh(), adj = useMemo(() => (img ? matAdj(getLS("dmlog_solo_opt").matPic) : {}), [img]); // 自分の画像の位置と大きさ（画像と同じ時に読む）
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
  useEffect(() => { // 決める画面の枠を実物と同じ形にするため、範囲の大きさを残す
    if (id !== "img" || !z.w || !H || !root.current || !root.current.querySelector("[data-midline]")) return;
    const t = setTimeout(() => { try { localStorage.setItem(ZONE, JSON.stringify({ ...getLS(ZONE), [wide ? "y" : "t"]: [z.w, H] })); } catch { /* 残せなくても困らない */ } }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, z.w, H, wide]);
  const a = usePainted(M.src, z.w, H, false, M.crop, id === "img" ? adj[wide ? "y" : "t"] : null), b = usePainted(O.src, z.w, z.y, true, O.crop);
  if (!any || !z.w) return { bg: null, mt };
  const L = (def, u, y, h) => (def && def.bg ? [...boxed(veil, y, h), ...boxed(def.bg, y, h)] : u ? [...boxed(veil, y, h), `url("${u}") 0 ${y}px / 100% ${h}px no-repeat`] : []);
  const l = [...L(M.def, a, z.y, H), ...L(O.def, b, 0, z.y)];
  return { bg: l.length ? l.join(", ") : null, mt };
}
