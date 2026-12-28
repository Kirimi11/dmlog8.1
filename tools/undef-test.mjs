// 読み込み忘れ（定義のない名前）を探す：全部の画面をまとめ、どこにも定義のない名前が残っていないか見る（12-25）
// npx vite build は定義のない名前を止めないので、開いた時に初めて壊れる。CPU対戦の準備画面で起きた
import fs from "node:fs"; import path from "node:path";
import { createRequire } from "node:module";
const R = new URL("..", import.meta.url).pathname, req = createRequire(R + "x.js");
let parse, traverse;
try { parse = req("@babel/parser").parse; traverse = req("@babel/traverse"); traverse = traverse.default || traverse; } catch { console.log("OK 飛ばした（@babel がない）"); process.exit(0); }
const G = new Set("__SELF_SIM__ window document globalThis navigator location localStorage sessionStorage indexedDB console fetch setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback queueMicrotask Promise Map Set WeakMap WeakSet Symbol Object Array String Number Boolean Math JSON Date RegExp Error TypeError RangeError SyntaxError Intl Proxy Reflect BigInt NaN Infinity undefined isNaN isFinite parseInt parseFloat encodeURIComponent decodeURIComponent encodeURI decodeURI escape unescape btoa atob URL URLSearchParams Blob File FileReader FormData Headers Request Response AbortController AbortSignal Image ImageData OffscreenCanvas Path2D createImageBitmap Worker MessageChannel BroadcastChannel ResizeObserver MutationObserver IntersectionObserver Event CustomEvent KeyboardEvent MouseEvent PointerEvent DOMParser XMLSerializer CSS getComputedStyle matchMedia performance crypto TextEncoder TextDecoder Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array Int16Array Int32Array Float32Array Float64Array ArrayBuffer DataView SharedArrayBuffer Atomics structuredClone self postMessage importScripts alert confirm prompt history screen caches Notification CompressionStream DecompressionStream ReadableStream WritableStream WebSocket EventSource Node Element HTMLElement HTMLCanvasElement HTMLInputElement HTMLImageElement ClipboardItem MediaRecorder VideoEncoder VideoFrame AudioContext process arguments eval require module exports Function WeakRef FinalizationRegistry IDBKeyRange DOMException ErrorEvent Audio Buffer global clients skipWaiting __KEEP_NAMES__ __APP_VER__ Storage setImmediate addEventListener removeEventListener close name onmessage speechSynthesis SpeechSynthesisUtterance".split(" "));
let n = 0, ng = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(jsx?|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
for (const f of walk(path.join(R, "src"))) {
  n++;
  const ast = parse(fs.readFileSync(f, "utf8"), { sourceType: "module", plugins: ["jsx"] });
  traverse(ast, { Program(p) { for (const [k, v] of Object.entries(p.scope.globals)) if (!G.has(k)) { ng++; console.log(`NG ${path.relative(R, f)}:${v.loc && v.loc.start.line} ${k} の読み込みがない`); } p.stop(); } });
}
console.log(ng ? `NG ${ng}` : `ALL OK（${n}つのファイル）`); process.exit(ng ? 1 : 0);
