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
      .then((data) => {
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
      })
      .catch((e) => {
        hashPromise = null;
        throw e;
      });
  }
  return hashPromise;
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
  const { n, bits, cols } = db;
  const best = [];
  for (let i = 0; i < n; i++) {
    let ham = 0;
    for (let w = 0; w < 8; w++) ham += popcount((bits[i * 8 + w] ^ f.bits[w]) >>> 0);
    let cd = 0;
    const o = i * 48;
    for (let j = 0; j < 48; j++) cd += Math.abs(cols[o + j] - f.cols[j]);
    const d = ham / 256 + (COLOR_W * cd) / (48 * 255);
    if (best.length < k * 4 || d < best[best.length - 1].d) {
      best.push({ i, d });
      best.sort((a, b) => a.d - b.d);
      if (best.length > k * 4) best.pop();
    }
  }
  return best.map((b) => ({ i: b.i, img: db.imgs[b.i], d: b.d }));
}

function distTo(db, f, i) {
  let ham = 0;
  for (let w = 0; w < 8; w++) ham += popcount((db.bits[i * 8 + w] ^ f.bits[w]) >>> 0);
  let cd = 0;
  for (let j = 0; j < 48; j++) cd += Math.abs(db.cols[i * 48 + j] - f.cols[j]);
  return ham / 256 + (COLOR_W * cd) / (48 * 255);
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

// カードの間のすき間や黒枠は「ほぼ一様な線」になる。その線で区切ってカードを探す
export function detectCards(img) {
  const { data, width: W, height: H } = img;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  const rowVar = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    let c = 0;
    for (let x = 1; x < W; x++) if (Math.abs(g[y * W + x] - g[y * W + x - 1]) > EDGE) c++;
    rowVar[y] = c / W;
  }
  const rowRuns = runs(rowVar, SEP, Math.max(10, H / 50)).map(([a, b]) => ({ a, b, h: b - a }));
  if (!rowRuns.length) return [];
  const out = [];
  const rowsUsed = [];
  for (const r of rowRuns) {
    const colVar = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      let c = 0;
      for (let y = Math.max(1, r.a); y < r.b; y++) if (Math.abs(g[y * W + x] - g[(y - 1) * W + x]) > EDGE) c++;
      colVar[x] = c / r.h;
    }
    const cols = runs(colVar, SEP, Math.max(6, W / 100));
    // カードの中身は縦横比がおよそ 88:63
    const ratio = 88 / 63;
    const cw = r.h / ratio;
    for (const [xa, xb] of cols) {
      const w = xb - xa;
      const n = Math.round(w / cw);
      if (n < 1 || Math.abs(w / n - cw) > cw * 0.25) continue;
      for (let i = 0; i < n; i++) out.push({ x: xa + (w / n) * i, y: r.a, w: w / n, h: r.h, row: rowsUsed.length });
    }
    rowsUsed.push(r);
  }
  if (!out.length) return [];
  // 行ごとの高さがそろっているものだけ残す（見出しの文字などを除く）
  const { len } = modeLen(out.map((b) => b.h));
  const kept = out.filter((b) => Math.abs(b.h - len) <= len * 0.12);
  kept.sort((a, b) => (a.row - b.row) || (a.x - b.x));
  return kept.map(({ x, y, w, h }) => ({ x, y, w, h }));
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

// 1枚の画像を照合。cards: カードDB（img → カード）
export function scanImage({ canvas, img }, hashDb, imgToCard) {
  let boxes = detectCards(img);
  boxes = refineBoxes(img, hashDb, boxes);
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
