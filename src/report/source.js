// 不具合の報告：いま開いている対戦画面の中身と、最近のエラーを覚えておく（送るまではどこにも出さない）
// CPU対戦の CPU の画面（見えない iframe）も同じ仕組みを持ち、手前の画面から読む（CPU側で止まった時に、そちらの盤面も入れるため）。
const errs = [];
let source = null;
export function noteError(m, s) {
  const msg = String(m || "").slice(0, 400);
  if (!msg || /ResizeObserver loop|^Script error\.?$/.test(msg)) return;
  if (errs.length && errs[errs.length - 1].m === msg) return;
  errs.push({ m: msg, s: String(s || "").slice(0, 3000), at: Date.now() });
  if (errs.length > 5) errs.shift();
}
export function watchErrors() {
  window.addEventListener("error", (e) => noteError(e.message || (e.error && e.error.message), e.error && e.error.stack));
  window.addEventListener("unhandledrejection", (e) => noteError((e.reason && e.reason.message) || e.reason, e.reason && e.reason.stack));
  window.__dmlogReport = () => ({ src: readSource(), errors: errs.slice() });
}
// 対戦画面が、いまの中身を返す関数を置く。返り値で外す（画面がエラーで消えた時は最後の中身を残す）
export function setSource(fn) {
  source = fn;
  return () => {
    if (source === fn) source = null;
  };
}
let kept = null;
export const keepSource = () => (kept = readSource());
function readSource() {
  try {
    return source ? source() : kept;
  } catch {
    return kept;
  }
}
export function collect() {
  let cpu = null;
  try {
    for (const f of document.querySelectorAll('iframe[title="CPU"]')) {
      const g = f.contentWindow && f.contentWindow.__dmlogReport;
      if (g) cpu = g();
    }
  } catch {
    /* 読めなければ手前の画面だけ */
  }
  return { src: readSource(), cpuSrc: cpu && cpu.src, errors: [...((cpu && cpu.errors) || []).map((e) => ({ ...e, m: `CPU側：${e.m}` })), ...errs].sort((a, b) => a.at - b.at) };
}
// 報告の画面を開く（どこからでも。src/report/ReportHost.jsx が受ける）
export const OPEN_EV = "dmlog-report-open";
export const openReport = (preset = {}) => window.dispatchEvent(new CustomEvent(OPEN_EV, { detail: preset }));
export const appVer = () => (typeof __APP_VER__ === "string" ? __APP_VER__ : "dev");
