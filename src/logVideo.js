// 対戦ログを動画（WebM/MP4）にして保存する。ログを1行ずつ流す画面を canvas に描き、MediaRecorder で録画する
// lines: [{ who: "me"|"opp"|"", t: ターン数, l: 文 }]
const W = 720;
const H = 1280;

function pickMime() {
  // 写真・ギャラリーに入れやすい MP4 を優先し、使えなければ WebM
  const list = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

export function canRecordVideo() {
  return typeof window !== "undefined" && !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream;
}

function wrap(ctx, text, max) {
  const out = [];
  let cur = "";
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > max) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// 戻り値：{ blob, ext }。secPerLine は1行を見せる秒数
export async function recordLogVideo(lines, { title = "DmLog 対戦ログ", secPerLine = 0.9, onProgress } = {}) {
  if (!canRecordVideo()) throw new Error("このブラウザは動画の保存に対応していません");
  const mime = pickMime();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2_500_000 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  const done = new Promise((res) => (rec.onstop = res));

  const FONT = '28px "Hiragino Sans","Noto Sans JP",sans-serif';
  const draw = (n, frac) => {
    ctx.fillStyle = "#14161f";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#2a2f45";
    ctx.fillRect(0, 0, W, 96);
    ctx.fillStyle = "#fff";
    ctx.font = `bold 34px "Hiragino Sans","Noto Sans JP",sans-serif`;
    ctx.textBaseline = "middle";
    ctx.fillText(title, 28, 48);
    ctx.font = FONT;
    // 下から上へ積む：最新の行を一番下に。今出た行は少しだけ下から滑り込む
    const rows = [];
    for (let i = 0; i < n; i++) {
      const ln = lines[i];
      const head = i === 0 || lines[i - 1].t !== ln.t || lines[i - 1].who !== ln.who;
      const wr = wrap(ctx, ln.l, W - 100);
      rows.push({ ln, head, wr, h: wr.length * 40 + 18 + (head ? 52 : 0) });
    }
    let y = H - 70 + (1 - Math.min(1, frac * 4)) * (rows.length ? rows[rows.length - 1].h : 0) * 0.6;
    for (let i = rows.length - 1; i >= 0 && y > 96; i--) {
      const r = rows[i];
      y -= r.h;
      const me = r.ln.who !== "opp";
      const old = i < rows.length - 1;
      ctx.globalAlpha = old ? 0.62 : 1;
      ctx.fillStyle = me ? "#2f6fd6" : "#e0703a";
      ctx.fillRect(24, y + (r.head ? 52 : 0), 6, r.wr.length * 40 + 10);
      ctx.fillStyle = "#f2f3f8";
      ctx.font = FONT;
      r.wr.forEach((t, k) => ctx.fillText(t, 48, y + (r.head ? 52 : 0) + 24 + k * 40));
      if (r.head) {
        ctx.fillStyle = me ? "#8fb4f0" : "#f0a37a";
        ctx.font = `bold 26px "Hiragino Sans","Noto Sans JP",sans-serif`;
        const w = r.ln.who ? (me ? "自分：" : "相手：") : "";
        ctx.fillText(`${w}${r.ln.t ? `${r.ln.t}ターン目` : "ゲーム開始"}`, 28, y + 26);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#8a8fa8";
    ctx.font = '22px "Hiragino Sans","Noto Sans JP",sans-serif';
    ctx.fillText(`${Math.min(n, lines.length)} / ${lines.length}`, W - 130, H - 30);
  };

  rec.start(250);
  const frameMs = 1000 / 30;
  for (let i = 1; i <= lines.length; i++) {
    const frames = Math.max(2, Math.round((secPerLine * 1000) / frameMs));
    for (let f = 0; f < frames; f++) {
      draw(i, f / frames);
      await new Promise((r) => setTimeout(r, frameMs));
    }
    onProgress && onProgress(i, lines.length);
  }
  // 最後の画面を少し見せる
  for (let f = 0; f < 45; f++) {
    draw(lines.length, 1);
    await new Promise((r) => setTimeout(r, frameMs));
  }
  rec.stop();
  await done;
  const type = rec.mimeType || mime || "video/webm";
  return { blob: new Blob(chunks, { type }), ext: /mp4/.test(type) ? "mp4" : "webm" };
}

// スマホの写真・ギャラリーに保存する：共有シート（「ビデオを保存」「ギャラリー」など）を開く。使えなければ通常のダウンロード。
// 共有はボタンを押した直後でないと開けないので、録画が終わってから別のボタンで呼ぶ
export async function saveVideo(blob, ext) {
  const name = `dmlog-${new Date().toISOString().slice(0, 10)}.${ext}`;
  const file = new File([blob], name, { type: blob.type || (ext === "mp4" ? "video/mp4" : "video/webm") });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "DmLog 対戦ログ" });
      return "shared";
    } catch (e) {
      if (e && e.name === "AbortError") return "cancel";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return "download";
}
