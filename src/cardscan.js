// スクリーンショット・写真からカードを見分ける（端末内の画像照合）。
// 特徴量の計算はデータ作成側 (tools/fphash.py) と同じ：カードの外周 4% を除き、
// 16x17 のグレー平均から dHash 256bit、4x4 の RGB 平均を出す。

const INSET = 0.04;

let hashPromise = null;

// cards-hash.json: { items: [[img, h, c, h2?, c2?], ...] }
export function loadCardHashes() {
  if (!hashPromise) {
    hashPromise = fetch(`${import.meta.env.BASE_URL || "/"}cards-hash.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => dbFromJson(data))
      .catch((e) => {
        hashPromise = null;
        throw e;
      });
  }
  return hashPromise;
}

// cards-hash.json の中身 → 照合用の配列
export function dbFromJson(data) {
  const rows = [];
  for (const it of data.items || []) {
    rows.push([it[0], it[1], it[2]]);
    if (it[3]) rows.push([it[0], it[3], it[4]]);
  }
  const n = rows.length;
  const bits = new Uint32Array(n * 8);
  const cols = new Uint8Array(n * 48);
  const imgs = new Array(n);
  rows.forEach(([img, h, c], i) => {
    imgs[i] = img;
    for (let w = 0; w < 8; w++) bits[i * 8 + w] = parseInt(h.slice(w * 8, w * 8 + 8), 16) >>> 0;
    for (let k = 0; k < 48; k++) cols[i * 48 + k] = parseInt(c.slice(k * 2, k * 2 + 2), 16);
  });
  return { n, bits, cols, imgs };
}

// px: Uint8ClampedArray (RGBA), W,H: 画像サイズ、rect: {x,y,w,h}（画像座標）
function boxGrid(get, x0, y0, w, h, gh, gw, ch) {
  const out = new Float64Array(gh * gw * ch);
  for (let r = 0; r < gh; r++) {
    const ya = Math.floor((r * h) / gh);
    const yb = Math.max(ya + 1, Math.floor(((r + 1) * h) / gh));
    for (let c = 0; c < gw; c++) {
      const xa = Math.floor((c * w) / gw);
      const xb = Math.max(xa + 1, Math.floor(((c + 1) * w) / gw));
      const acc = new Float64Array(ch);
      let cnt = 0;
      for (let y = ya; y < yb; y++) {
        for (let x = xa; x < xb; x++) {
          const v = get(x0 + x, y0 + y);
          for (let k = 0; k < ch; k++) acc[k] += v[k];
          cnt++;
        }
      }
      for (let k = 0; k < ch; k++) out[(r * gw + c) * ch + k] = acc[k] / cnt;
    }
  }
  return out;
}

export function featuresOf(img, rect) {
  const { data, width } = img;
  const dx = Math.floor(rect.w * INSET);
  const dy = Math.floor(rect.h * INSET);
  const x0 = Math.round(rect.x) + dx;
  const y0 = Math.round(rect.y) + dy;
  const w = Math.max(17, Math.round(rect.w) - dx * 2);
  const h = Math.max(16, Math.round(rect.h) - dy * 2);
  const clampX = (x) => Math.min(img.width - 1, Math.max(0, x));
  const clampY = (y) => Math.min(img.height - 1, Math.max(0, y));
  const rgb = (x, y) => {
    const i = (clampY(y) * width + clampX(x)) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const gray = (x, y) => {
    const i = (clampY(y) * width + clampX(x)) * 4;
    return [data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114];
  };
  const g = boxGrid(gray, x0, y0, w, h, 16, 17, 1);
  const bits = new Uint32Array(8);
  let idx = 0;
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      if (g[r * 17 + c] > g[r * 17 + c + 1]) bits[idx >> 5] |= 1 << (31 - (idx & 31));
      idx++;
    }
  }
  for (let i = 0; i < 8; i++) bits[i] >>>= 0;
  const col = boxGrid(rgb, x0, y0, w, h, 4, 4, 3);
  const cols = new Uint8Array(48);
  for (let k = 0; k < 48; k++) cols[k] = Math.min(255, Math.max(0, Math.round(col[k])));
  return { bits, cols };
}

function popcount(v) {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

const COLOR_W = 0.6;

// 似ている順の候補（img と距離）。距離は 0〜1 程度、0.2 未満ならほぼ同じ絵
export function nearest(db, f, k = 5) {
  const { n } = db;
  const best = [];
  for (let i = 0; i < n; i++) {
    const d = distTo(db, f, i);
    if (best.length < k * 4 || d < best[best.length - 1].d) {
      best.push({ i, d });
      best.sort((a, b) => a.d - b.d);
      if (best.length > k * 4) best.pop();
    }
  }
  return best.map((b) => ({ i: b.i, img: db.imgs[b.i], d: b.d }));
}

// 距離：カード全体と、上の 3/4（絵と名前。下の部分は枚数の札・選択の印などで隠れやすい）の近いほう。
// 上だけの距離は少しだけ不利にする（全体が合うほうを優先）
const TOP_W = 6; // 16行のうち上12行（32bit の語 6つ）
const TOP_C = 36; // 4x4 の色のうち上3行
const TOP_PEN = 0.02;
function distTo(db, f, i) {
  const { bits, cols } = db;
  let hamT = 0, ham = 0;
  for (let w = 0; w < 8; w++) {
    const v = popcount((bits[i * 8 + w] ^ f.bits[w]) >>> 0);
    ham += v;
    if (w < TOP_W) hamT += v;
  }
  let cdT = 0, cd = 0;
  const o = i * 48;
  for (let j = 0; j < 48; j++) {
    const v = Math.abs(cols[o + j] - f.cols[j]);
    cd += v;
    if (j < TOP_C) cdT += v;
  }
  const full = ham / 256 + (COLOR_W * cd) / (48 * 255);
  const top = hamT / (TOP_W * 32) + (COLOR_W * cdT) / (TOP_C * 255) + TOP_PEN;
  return Math.min(full, top);
}

// 1枚ごとに位置・大きさを少しずつ動かし、候補それぞれとの一番近い距離を出す
export function matchBox(img, db, rect) {
  const first = nearest(db, featuresOf(img, rect), 12);
  const best = new Map(first.map((c) => [c.i, c.d]));
  for (const s of [0.97, 1, 1.03]) {
    for (const ox of [-0.02, 0, 0.02]) {
      for (const oy of [-0.02, 0, 0.02]) {
        if (s === 1 && ox === 0 && oy === 0) continue;
        const w = rect.w * s, h = rect.h * s;
        const f = featuresOf(img, { x: rect.x + (rect.w - w) / 2 + ox * rect.w, y: rect.y + (rect.h - h) / 2 + oy * rect.h, w, h });
        for (const c of first) {
          const d = distTo(db, f, c.i);
          if (d < best.get(c.i)) best.set(c.i, d);
        }
      }
    }
  }
  return first.map((c) => ({ img: c.img, d: best.get(c.i) })).sort((a, b) => a.d - b.d);
}

// ---------- カードの並び（グリッド）を見つける ----------

function runs(arr, thr, minLen) {
  const out = [];
  let s = -1;
  for (let i = 0; i <= arr.length; i++) {
    const on = i < arr.length && arr[i] >= thr;
    if (on && s < 0) s = i;
    if (!on && s >= 0) {
      if (i - s >= minLen) out.push([s, i]);
      s = -1;
    }
  }
  return out;
}

// よく出る高さ（±20%に入る数が最多の値）
function modeLen(lens) {
  let best = 0, bestCnt = 0;
  for (const L of lens) {
    const cnt = lens.filter((x) => Math.abs(x - L) <= L * 0.2).length;
    if (cnt > bestCnt || (cnt === bestCnt && L > best)) {
      best = L;
      bestCnt = cnt;
    }
  }
  return { len: best, cnt: bestCnt };
}

const SEP = 0.03; // この割合より変化が少ない線は「すき間・枠」とみなす
const EDGE = 18;

export function lineVar(g, W, x0, x1, y0, y1, horizontal) {
  // horizontal=true: 各行 y について、x 方向の変化の割合
  if (horizontal) {
    const out = new Float32Array(y1 - y0);
    for (let y = y0; y < y1; y++) {
      let c = 0;
      for (let x = x0 + 1; x < x1; x++) if (Math.abs(g[y * W + x] - g[y * W + x - 1]) > EDGE) c++;
      out[y - y0] = c / Math.max(1, x1 - x0);
    }
    return out;
  }
  const out = new Float32Array(x1 - x0);
  for (let x = x0; x < x1; x++) {
    let c = 0;
    for (let y = Math.max(1, y0); y < y1; y++) if (Math.abs(g[y * W + x] - g[(y - 1) * W + x]) > EDGE) c++;
    out[x - x0] = c / Math.max(1, y1 - y0);
  }
  return out;
}

const RATIO = 88 / 63;

function medianOf(arr) {
  const s = Array.from(arr).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

// 変化の少ない「谷」（すき間・枠）を探す。[{a,b,c}]：始まり・終わり・中心
export function valleys(p) {
  const n = p.length;
  const sm = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let k = -1; k <= 1; k++) if (i + k >= 0 && i + k < n) { s += p[i + k]; c++; }
    sm[i] = s / c;
  }
  const thr = Math.max(SEP, medianOf(sm) * 0.45);
  const out = [];
  let st = -1;
  for (let i = 0; i <= n; i++) {
    const low = i < n && sm[i] < thr;
    if (low && st < 0) st = i;
    if (!low && st >= 0) {
      out.push({ a: st, b: i, c: (st + i) / 2 });
      st = -1;
    }
  }
  return out;
}

// 等間隔に並ぶ谷の組を探す（カードは同じ大きさで並ぶため）
export function periodic(vs, L, minP, maxP) {
  let best = null;
  for (let i = 0; i < vs.length; i++) {
    for (let j = i + 1; j < vs.length; j++) {
      const d = vs[j].c - vs[i].c;
      if (d < minP || d > maxP) continue;
      const okW = (v) => v.b - v.a <= d * 0.4;
      if (!okW(vs[i]) || !okW(vs[j])) continue;
      const tol = Math.max(3, d * 0.06);
      const chain = [vs[i]];
      let cur = vs[i].c;
      for (;;) {
        const e = cur + d;
        const nx = vs.find((v) => okW(v) && e >= v.a - tol && e <= v.b + tol);
        if (!nx) break;
        chain.push(nx);
        cur = e;
      }
      if (!best || chain.length > best.chain.length || (chain.length === best.chain.length && d < best.d)) best = { chain, d };
    }
  }
  if (!best || best.chain.length < 2) return null;
  const ch = best.chain;
  const d = (ch[ch.length - 1].c - ch[0].c) / (ch.length - 1);
  const gap = medianOf(ch.map((v) => v.b - v.a));
  const cells = [];
  for (let k = 0; k + 1 < ch.length; k++) cells.push([ch[k].b, ch[k + 1].a]);
  // 端のカード（外側に谷がない）も1枚分だけ候補に足す（中身の確認は呼び出し側）
  const s0 = ch[0].a;
  if (s0 - (d - gap) >= -d * 0.04) cells.unshift([Math.max(0, s0 - (d - gap)), s0, true]);
  const e0 = ch[ch.length - 1].b;
  if (e0 + (d - gap) <= L + d * 0.04) cells.push([e0, Math.min(L, e0 + (d - gap)), true]);
  return { cells, d, count: ch.length };
}

function gridFrom(g, W, H, region, rowsFirst) {
  const { x0, x1, y0, y1 } = region;
  const lenA = rowsFirst ? y1 - y0 : x1 - x0;
  const pa = lineVar(g, W, x0, x1, y0, y1, rowsFirst);
  const A = periodic(valleys(pa), lenA, Math.max(16, lenA / 16), lenA * 0.9);
  if (!A) return null;
  // もう一方向は、見つかった帯の中だけで測る
  const bandA0 = A.cells[0][0], bandA1 = A.cells[A.cells.length - 1][1];
  const sub = rowsFirst ? { x0, x1, y0: y0 + Math.floor(bandA0), y1: y0 + Math.ceil(bandA1) } : { x0: x0 + Math.floor(bandA0), x1: x0 + Math.ceil(bandA1), y0, y1 };
  const lenB = rowsFirst ? sub.x1 - sub.x0 : sub.y1 - sub.y0;
  const pb = lineVar(g, W, sub.x0, sub.x1, sub.y0, sub.y1, !rowsFirst);
  const B = periodic(valleys(pb), lenB, Math.max(12, lenB / 16), lenB * 0.9);
  if (!B) return null;
  const rows = rowsFirst ? A.cells.map(([a, b]) => [y0 + a, y0 + b]) : B.cells.map(([a, b]) => [sub.y0 + a, sub.y0 + b]);
  const cols = rowsFirst ? B.cells.map(([a, b]) => [sub.x0 + a, sub.x0 + b]) : A.cells.map(([a, b]) => [x0 + a, x0 + b]);
  const ch = medianOf(rows.map(([a, b]) => b - a));
  const cw = medianOf(cols.map(([a, b]) => b - a));
  if (!cw || Math.abs(ch / cw - RATIO) > 0.25) return null;
  const cand = [];
  for (const [ya, yb, ey] of rows) {
    for (const [xa, xb, ex] of cols) {
      if (yb - ya < ch * 0.85 || xb - xa < cw * 0.85) continue;
      const v = lineVar(g, W, Math.round(xa), Math.round(xb), Math.round(ya), Math.round(yb), true);
      cand.push({ x: xa, y: ya, w: xb - xa, h: yb - ya, edge: !!(ey || ex), m: v.reduce((s, x) => s + x, 0) / v.length });
    }
  }
  const inner = cand.filter((c) => !c.edge).map((c) => c.m);
  const ref = inner.length ? medianOf(inner) : medianOf(cand.map((c) => c.m));
  // 何も写っていないマス・カードらしくない端のマスは除く
  const boxes = cand.filter((c) => c.m >= 0.06 && (!c.edge || c.m >= ref * 0.6)).map(({ x, y, w, h }) => ({ x, y, w, h }));
  return boxes;
}

function bbox(boxes, W, H) {
  const x0 = Math.min(...boxes.map((b) => b.x)), x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y0 = Math.min(...boxes.map((b) => b.y)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
  const mx = (x1 - x0) * 0.02, my = (y1 - y0) * 0.02;
  return { x0: Math.max(0, Math.floor(x0 - mx)), x1: Math.min(W, Math.ceil(x1 + mx)), y0: Math.max(0, Math.floor(y0 - my)), y1: Math.min(H, Math.ceil(y1 + my)) };
}


// すき間がはっきりした画像（スクショ）向け：ほぼ一様な線で区切る
function gridStrict(g, W, H, region, rowsFirst) {
  const { x0, x1, y0, y1 } = region;
  const out = [];
  if (rowsFirst) {
    const rv = lineVar(g, W, x0, x1, y0, y1, true);
    for (const [a, b] of runs(rv, SEP, Math.max(10, (y1 - y0) / 50))) {
      const ya = y0 + a, yb = y0 + b, h = yb - ya;
      const cv = lineVar(g, W, x0, x1, ya, yb, false);
      const cw = h / RATIO;
      for (const [xa, xb] of runs(cv, SEP, Math.max(6, W / 100))) {
        const w = xb - xa;
        const n = Math.round(w / cw);
        if (n < 1 || Math.abs(w / n - cw) > cw * 0.25) continue;
        for (let i = 0; i < n; i++) out.push({ x: x0 + xa + (w / n) * i, y: ya, w: w / n, h });
      }
    }
  } else {
    const cv = lineVar(g, W, x0, x1, y0, y1, false);
    for (const [a, b] of runs(cv, SEP, Math.max(6, (x1 - x0) / 60))) {
      const xa = x0 + a, xb = x0 + b, w = xb - xa;
      const rv = lineVar(g, W, xa, xb, y0, y1, true);
      const ch = w * RATIO;
      for (const [ya, yb] of runs(rv, SEP, Math.max(6, H / 100))) {
        const h = yb - ya;
        const n = Math.round(h / ch);
        if (n < 1 || Math.abs(h / n - ch) > ch * 0.25) continue;
        for (let i = 0; i < n; i++) out.push({ x: xa, y: y0 + ya + (h / n) * i, w, h: h / n });
      }
    }
  }
  const minW = Math.min(W, H) / 25;
  const big = out.filter((b) => b.w >= minW);
  if (!big.length) return [];
  const { len } = modeLen(big.map((b) => b.h));
  return big.filter((b) => Math.abs(b.h - len) <= len * 0.12);
}

function bestOf(g, W, H, fn) {
  let best = [];
  for (const rowsFirst of [true, false]) {
    let boxes = fn(g, W, H, { x0: 0, x1: W, y0: 0, y1: H }, rowsFirst) || [];
    for (let it = 0; it < 3 && boxes.length; it++) {
      const again = [true, false].map((rf) => fn(g, W, H, bbox(boxes, W, H), rf) || []).sort((a, b) => b.length - a.length)[0];
      if (again.length <= boxes.length) break;
      boxes = again;
    }
    if (boxes.length > best.length) best = boxes;
  }
  return best;
}

// カードの間のすき間や枠を手がかりにカードの位置を探す。
// まずすき間のはっきりしたスクショ向けの方法、だめなら等間隔の「谷」を探す方法（動画の画面・写真など）
export function detectCards(img) {
  const { data, width: W, height: H } = img;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  let best = bestOf(g, W, H, gridStrict);
  // 動画の画面・写真など：すき間がぼやけている場合は、見つかった範囲を手がかりに等間隔の谷を探す
  const seeds = [{ x0: 0, x1: W, y0: 0, y1: H }];
  if (best.length) {
    const bb = bbox(best, W, H);
    seeds.push({ ...bb, y0: 0, y1: H }, { ...bb, x0: 0, x1: W });
  }
  let alt = [];
  for (const seed of seeds) {
    for (const rf of [true, false]) {
      let boxes = gridFrom(g, W, H, seed, rf) || [];
      for (let it = 0; it < 2 && boxes.length; it++) {
        const again = gridFrom(g, W, H, bbox(boxes, W, H), rf) || [];
        if (again.length <= boxes.length) break;
        boxes = again;
      }
      if (boxes.length > alt.length) alt = boxes;
    }
  }
  if (alt.length >= best.length + 8) best = alt;
  const ch = best.length ? medianOf(best.map((b) => b.h)) : 1;
  best.sort((a, b) => (Math.abs(a.y - b.y) < ch / 2 ? a.x - b.x : a.y - b.y));
  return best;
}

// ずれを補正：数枚で拡大率・位置の補正量を探し、全部に当てはめる
export function refineBoxes(img, db, boxes) {
  if (!boxes.length) return boxes;
  const sample = boxes.filter((_, i) => i % Math.max(1, Math.floor(boxes.length / 5)) === 0).slice(0, 5);
  const apply = (b, s, ox, oy) => {
    const w = b.w * s, h = b.h * s;
    return { x: b.x + (b.w - w) / 2 + ox * b.w, y: b.y + (b.h - h) / 2 + oy * b.h, w, h };
  };
  let best = { s: 1, ox: 0, oy: 0, score: Infinity };
  for (const s of [0.96, 1, 1.04, 1.08, 1.12]) {
    for (const ox of [-0.03, 0, 0.03]) {
      for (const oy of [-0.03, 0, 0.03]) {
        let score = 0;
        for (const b of sample) score += nearest(db, featuresOf(img, apply(b, s, ox, oy)), 1)[0].d;
        if (score < best.score) best = { s, ox, oy, score };
      }
    }
  }
  return boxes.map((b) => apply(b, best.s, best.ox, best.oy));
}

// 画像ファイル → 解析用の ImageData（長辺 maxSide まで縮小）
export async function fileToImageData(file, maxSide = 1400) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.round(im.naturalWidth * s);
    cv.height = Math.round(im.naturalHeight * s);
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(im, 0, 0, cv.width, cv.height);
    return { canvas: cv, img: ctx.getImageData(0, 0, cv.width, cv.height) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function cropDataUrl(canvas, rect, maxW = 160, quality = 0.8) {
  const s = Math.min(1, maxW / rect.w);
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(rect.w * s));
  cv.height = Math.max(1, Math.round(rect.h * s));
  cv.getContext("2d").drawImage(canvas, rect.x, rect.y, rect.w, rect.h, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", quality);
}

export function canvasJpeg(canvas, maxSide = 1568, quality = 0.85) {
  const s = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(canvas.width * s);
  cv.height = Math.round(canvas.height * s);
  cv.getContext("2d").drawImage(canvas, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", quality);
}

// ---------- 傾きの補正 ----------
// 写真・画面の撮影などで少し傾いているときは、行と列のすき間がいちばんはっきりする角度を探して、まっすぐに直す
function grayScaled(img, maxSide) {
  const s = Math.min(1, maxSide / Math.max(img.width, img.height));
  const W = Math.max(1, Math.round(img.width * s)), H = Math.max(1, Math.round(img.height * s));
  const g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(img.height - 1, Math.floor(y / s));
    for (let x = 0; x < W; x++) {
      const i = (sy * img.width + Math.min(img.width - 1, Math.floor(x / s))) * 4;
      g[y * W + x] = img.data[i] * 0.299 + img.data[i + 1] * 0.587 + img.data[i + 2] * 0.114;
    }
  }
  return { g, W, H };
}
export function skewAngle(img) {
  const { g, W, H } = grayScaled(img, 480);
  // 横・縦の変化（エッジ）の強い点
  const pts = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const v = Math.abs(g[y * W + x + 1] - g[y * W + x - 1]) + Math.abs(g[(y + 1) * W + x] - g[(y - 1) * W + x]);
      if (v > 40) pts.push(x - W / 2, y - H / 2);
    }
  if (pts.length < 200) return 0;
  const score = (deg) => {
    const t = (deg * Math.PI) / 180, c = Math.cos(t), sn = Math.sin(t);
    const R = Math.ceil(Math.hypot(W, H)) + 2;
    const rows = new Float32Array(R), cols = new Float32Array(R);
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k], y = pts[k + 1];
      rows[Math.round(x * sn + y * c + R / 2)]++;
      cols[Math.round(x * c - y * sn + R / 2)]++;
    }
    let sc = 0;
    for (let i = 1; i < R; i++) sc += (rows[i] - rows[i - 1]) ** 2 + (cols[i] - cols[i - 1]) ** 2;
    return sc;
  };
  let best = 0, bestS = score(0);
  for (let d = -4; d <= 4.001; d += 0.25) {
    const v = score(d);
    if (v > bestS * 1.0001) (best = d), (bestS = v);
  }
  // まわりを細かく
  for (let d = best - 0.2; d <= best + 0.2001; d += 0.05) {
    const v = score(d);
    if (v > bestS) (best = d), (bestS = v);
  }
  return Math.abs(best) < 0.2 ? 0 : best;
}
// ImageData（風のもの）を回転する（中心まわり、deg 度。はみ出したところは近くの色）
export function rotateImage(img, deg) {
  const { width: W, height: H, data } = img;
  const out = new Uint8ClampedArray(W * H * 4);
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const cx = W / 2, cy = H / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // 出力 (x,y) に来る元の位置
      const dx = x - cx, dy = y - cy;
      const sx = dx * c - dy * s + cx, sy = dx * s + dy * c + cy;
      const x0 = Math.min(W - 1, Math.max(0, Math.floor(sx))), y0 = Math.min(H - 1, Math.max(0, Math.floor(sy)));
      const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
      const fx = Math.min(1, Math.max(0, sx - x0)), fy = Math.min(1, Math.max(0, sy - y0));
      const o = (y * W + x) * 4;
      for (let k = 0; k < 4; k++) {
        const a = data[(y0 * W + x0) * 4 + k], b = data[(y0 * W + x1) * 4 + k], cc = data[(y1 * W + x0) * 4 + k], d = data[(y1 * W + x1) * 4 + k];
        out[o + k] = (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy;
      }
    }
  }
  return { data: out, width: W, height: H };
}

// ---------- 並びの穴うめ ----------
// 見つかったカードの位置から、等間隔の並び（行・列）を求め、見落としたマス（途中・端の列や行）を足す。
// 足すマスは、カードの絵と照合して似ているものがあるときだけ（何もないところを拾わないように）
function clusterStarts(vals, tol) {
  const s = vals.slice().sort((a, b) => a - b);
  const groups = [];
  for (const v of s) {
    const g = groups[groups.length - 1];
    if (g && v - g[g.length - 1] <= tol) g.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => medianOf(g));
}
function latticeOf(starts, size) {
  if (starts.length < 2) return null;
  const d = [];
  for (let i = 1; i < starts.length; i++) d.push(starts[i] - starts[i - 1]);
  // 一番小さい間隔のまとまり（見落としで間隔が倍になったところは除く）
  const minD = Math.min(...d);
  const base = medianOf(d.filter((x) => x < minD * 1.5));
  if (!(base >= size * 0.9 && base <= size * 1.6)) return null;
  // 各位置を整数の番号にして、位置 = a + i * pitch を当てはめる
  const idx = starts.map((v) => Math.round((v - starts[0]) / base));
  const n = idx.length;
  const mi = idx.reduce((a, b) => a + b, 0) / n, mv = starts.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) (num += (idx[i] - mi) * (starts[i] - mv)), (den += (idx[i] - mi) ** 2);
  const pitch = den ? num / den : base;
  return { a: mv - mi * pitch, pitch, lo: Math.min(...idx), hi: Math.max(...idx) };
}
export function completeGrid(img, db, boxes) {
  if (boxes.length < 4) return boxes;
  const W = img.width, H = img.height;
  let bw = medianOf(boxes.map((b) => b.w));
  const bh = medianOf(boxes.map((b) => b.h));
  const cx = latticeOf(clusterStarts(boxes.map((b) => b.x + b.w / 2), bw * 0.3), bw * 0.85);
  const cy = latticeOf(clusterStarts(boxes.map((b) => b.y + b.h / 2), bh * 0.3), bh * 0.85);
  if (!cx || !cy) return boxes;
  // カードの縁が黒いと、すき間と間違えて幅を狭く見ることがある：高さとカードの縦横比から幅を直す（列の間隔に収まるとき）
  const wr = bh / RATIO;
  if (bw < wr * 0.96 && wr <= cx.pitch * 1.01) bw = wr;
  const cell = (i, j) => ({ x: cx.a + i * cx.pitch - bw / 2, y: cy.a + j * cy.pitch - bh / 2, w: bw, h: bh });
  // 見つかったカードは、並びのマスにそろえる（位置・大きさのずれを直す）
  const idxOf = (b) => [Math.round((b.x + b.w / 2 - cx.a) / cx.pitch), Math.round((b.y + b.h / 2 - cy.a) / cy.pitch)];
  const seen = new Set();
  const out = [];
  for (const b of boxes) {
    const [i, j] = idxOf(b);
    const k = `${i},${j}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const c = cell(i, j);
    // そろえたほうが絵に近ければ、そろえた位置を使う
    out.push(nearest(db, featuresOf(img, c), 1)[0].d <= nearest(db, featuresOf(img, b), 1)[0].d + 0.01 ? c : b);
  }
  // 今の範囲の1つ外側まで、見落としたマスを調べる（はみ出すマスは除く）
  const ref = out.slice(0, 8).map((b) => nearest(db, featuresOf(img, b), 1)[0].d);
  const thr = Math.min(0.34, Math.max(0.22, medianOf(ref) + 0.1));
  // 外側にカードが見つかったら、さらに外側も調べる（2列・2行続けて見落としたとき）
  let { lo: xlo, hi: xhi } = cx, { lo: ylo, hi: yhi } = cy;
  for (let pass = 0; pass < 4; pass++) {
    let added = 0;
    for (let j = ylo - 1; j <= yhi + 1; j++) {
      for (let i = xlo - 1; i <= xhi + 1; i++) {
        const k = `${i},${j}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const c = cell(i, j);
        if (c.x < -bw * 0.05 || c.y < -bh * 0.05 || c.x + bw > W + bw * 0.05 || c.y + bh > H + bh * 0.05) continue;
        const rect = { x: Math.max(0, c.x), y: Math.max(0, c.y), w: bw, h: bh };
        const near = matchBox(img, db, rect);
        if (near[0] && near[0].d < thr) {
          out.push(rect);
          added++;
          (xlo = Math.min(xlo, i)), (xhi = Math.max(xhi, i)), (ylo = Math.min(ylo, j)), (yhi = Math.max(yhi, j));
        }
      }
    }
    if (!added) break;
  }
  const ch = medianOf(out.map((b) => b.h));
  out.sort((a, b) => (Math.abs(a.y - b.y) < ch / 2 ? a.x - b.x : a.y - b.y));
  return out;
}

// 1枚の画像を照合。cards: カードDB（img → カード）
export function scanImage({ canvas, img }, hashDb, imgToCard) {
  // 傾いていれば、まっすぐに直してから探す（切り抜きの画像も直したものから）
  const ang = skewAngle(img);
  if (ang) {
    img = rotateImage(img, -ang);
    if (typeof document !== "undefined") {
      const cv = document.createElement("canvas");
      cv.width = img.width;
      cv.height = img.height;
      cv.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
      canvas = cv;
    }
  }
  let boxes = detectCards(img);
  boxes = refineBoxes(img, hashDb, boxes);
  boxes = completeGrid(img, hashDb, boxes);
  return boxes.map((rect) => {
    const near = matchBox(img, hashDb, rect);
    // 同じカード名（再録）の候補はまとめる
    const seen = new Set();
    const cands = [];
    for (const c of near) {
      const card = imgToCard.get(c.img);
      if (!card || seen.has(card.n)) continue;
      seen.add(card.n);
      cands.push({ name: card.n, d: c.d });
    }
    const top = cands[0];
    const second = cands[1];
    const sure = !!top && top.d < 0.3 && (!second || second.d - top.d > 0.08);
    return { rect, crop: cropDataUrl(canvas, rect), cands: cands.slice(0, 4), name: top ? top.name : "", sure };
  });
}
