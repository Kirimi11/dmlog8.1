// 12-28：機能の画面は、部分的な窓ではなく1つのページ（src/PageBox.jsx）で開く。端末の「戻る」（src/pageBack.js）
// 使い方：node tools/page-open-test.mjs（本物のブラウザで全部の画面を見るのは tools/ui/page-open.mjs）
import fs from "node:fs"; import path from "node:path";
const R = new URL("..", import.meta.url).pathname; let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// ① 下から出る窓・うしろが見える窓を、新しく足していないか。残してよい物：[ファイル, 数, わけ]
const KEEP = [["SoloPlay.jsx", 2, "対戦中に盤面を見ながら使う窓（Sheet）"], ["CpuReplay.jsx", 2, "リプレイの盤面を見ながら使う窓"], ["WatchRoom.jsx", 1, "観戦の盤面を見ながら使う窓"], ["DeckPick.jsx", 1, "盤面を作る画面で、置いたカードを直す小さい窓"]];
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? !/^(data|headless)$/.test(e.name) && walk(path.join(d, e.name)) : /\.jsx$/.test(e.name) && files.push(path.join(d, e.name)); })(path.join(R, "src"));
const got = {};
for (const f of files) for (const l of fs.readFileSync(f, "utf8").split("\n")) if (/position: "fixed"/.test(l) && /background: [^,]*rgba\(0, ?0, ?0/.test(l) && /alignItems: "flex-end"/.test(l)) { const k = path.relative(path.join(R, "src"), f); got[k] = (got[k] || 0) + 1; }
const bad = Object.entries(got).filter(([k, n]) => n > ((KEEP.find((x) => x[0] === k) || [])[1] || 0));
ok("下から出る窓が増えていない（機能の画面は PageBox で開く）", !bad.length, JSON.stringify(bad));
const br = fs.readFileSync(path.join(R, "src/BattleRecord.jsx"), "utf8");
ok("記録の画面の窓は、短い確認の2つだけ", (br.match(/styles\.modalOverlay\}/g) || []).length === 2);
const kit = fs.readFileSync(path.join(R, "src/ChatKit.jsx"), "utf8"), box = fs.readFileSync(path.join(R, "src/PageBox.jsx"), "utf8");
ok("CPUとのチャットの形は PageBox", /<PageBox/.test(kit) && !/position: "fixed", inset: 0, zIndex,/.test(kit));
ok("PageBox は画面いっぱい・地の色は透けない・戻るが付く", /inset: 0/.test(box) && /background: P\.bg/.test(box) && /useBack\(go\)/.test(box) && /<BackBtn/.test(box));
// ② 履歴の印と「戻る」：まねの履歴（go は後から届く。本物と同じ）
const ls = []; let ent = [{ s: null }], at = 0;
globalThis.window = globalThis; window.top = window; window.addEventListener = (k, f) => k === "popstate" && ls.push(f);
window.history = { get state() { return ent[at].s; }, pushState(s) { ent = ent.slice(0, at + 1); ent.push({ s }); at++; }, replaceState(s) { ent[at].s = s; }, go(n) { setTimeout(() => { const k = at + n; if (k < 0 || k >= ent.length || k === at) return; at = k; ls.forEach((f) => f()); }, 5); } };
const user = async (n = -1) => { history.go(n); await wait(120); };
const { add, drop, pageDepth } = await import("../src/pageBack.js");
const mk = (name, lv = 1, stay = false) => { const x = { lv, n: 0, f: () => { x.n++; if (!stay) drop(x); } }; x.name = name; return x; };
const A = mk("A"), B = mk("B"); add(A); await wait(30);
ok("開くと印が1つ", at === 1 && history.state.dmPage === 1); add(B); await wait(30);
ok("重ねると2つ", at === 2 && history.state.dmPage === 2); await user();
ok("「戻る」で上だけ閉じる", B.n === 1 && A.n === 0 && pageDepth() === 1 && at === 1); drop(A); await wait(60);
ok("ボタンで閉じると、印も戻る", at === 0 && pageDepth() === 0 && A.n === 0);
const S = mk("S", 1, true); add(S); await wait(30); await user();
ok("閉じなかった時（確かめる窓）は、印を置き直す", S.n === 1 && pageDepth() === 1 && at === 1); await user(); ok("もう一度「戻る」も届く", S.n === 2 && at === 1); drop(S); await wait(60);
const C = mk("C"), D = mk("D"); add(C); await wait(30); drop(C); add(D); await wait(80);
ok("閉じてすぐ別のページを開いても、印は1つ", at === 1 && pageDepth() === 1 && C.n === 0 && D.n === 0); await user(); ok("そのページも「戻る」で閉じる", D.n === 1 && at === 0);
const hub = mk("hub", 0), top = mk("top"); add(top); add(hub); await wait(30); await user();
ok("土台の画面は、同じ時に開いても下", top.n === 1 && hub.n === 0); drop(hub); await wait(60);
const E1 = mk("E"); add(E1); await wait(30); drop(E1); await wait(60); await user(1); await wait(60);
ok("「進む」で前のページの印に来ても、元に戻す", pageDepth() === 0 && at === 0, String(at));
console.log(ng ? `NG ${ng}` : "page-open ALL OK"); process.exit(ng ? 1 : 0);
