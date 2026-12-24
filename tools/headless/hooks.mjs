// 画面なしの対戦の道具：src の部品を Node でそのまま読むための入れかえ（npm install は要らない）。
// ・「?s=名前」つきで読むと、その名前の画面（globalThis.__scr[名前]）の window・document・Date・Math… を使う別々の部品になる（1つの Node の中で2人分を動かせる）
// ・.jsx は TypeScript（Node に付いてくる物。TSC で場所を変えられる）で変換し、/tmp/dmheadless にためる
// ・react は src/headless/react.js、lucide-react・recharts は空の絵にする
import { registerHooks, createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
const ROOT = process.env.REPO || fileURLToPath(new URL("../..", import.meta.url));
const SRC = path.join(ROOT, "src") + path.sep;
const OUT = process.env.DMH_CACHE || "/tmp/dmheadless";
fs.mkdirSync(OUT, { recursive: true });
const { NAMES } = await import(new URL("../../src/headless/dom.js", import.meta.url));
let ts = null;
const tsc = () => (ts = ts || createRequire(import.meta.url)(process.env.TSC || [path.join(ROOT, "node_modules/typescript/lib/typescript.js"), path.join(process.execPath, "../../lib/node_modules/typescript/lib/typescript.js")].find((f) => fs.existsSync(f))));
import { keepNames } from "../keep-names.mjs";
const VER = "v5" + crypto.createHash("md5").update(NAMES.join()).digest("hex").slice(0, 6);
// globalThis.__srcPatch(ファイル, 中身, 画面の名前)：アプリが新しくなった形を試す時に、中身を少し変えて読む
const compile = (file, scr = "") => {
  let src = fs.readFileSync(file, "utf8");
  if (globalThis.__srcPatch) src = globalThis.__srcPatch(file, src, scr) ?? src;
  const h = crypto.createHash("md5").update(VER + file + "\0" + src).digest("hex");
  const f = path.join(OUT, h + ".mjs");
  if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  let s = src;
  if (file.endsWith(".jsx")) { const T = tsc(); s = T.transpileModule(src, { fileName: file, compilerOptions: { target: T.ScriptTarget.ESNext, module: T.ModuleKind.ESNext, jsx: T.JsxEmit.ReactJSX, allowJs: true, verbatimModuleSyntax: true, removeComments: true } }).outputText; }
  if (/SoloPlay\.jsx$/.test(file)) s = s.replace(/__KEEP_NAMES__/g, JSON.stringify(keepNames(src)));
  s = s.replace(/import\.meta\.env/g, '({BASE_URL:"/",PROD:true,DEV:false,MODE:"production"})');
  if (/headless\/(react|dom)\.js$/.test(file)) { fs.writeFileSync(f, s); return s; } // この2つは画面の側の部品なので入れかえない
  const use = NAMES.filter((n) => new RegExp(`(?<![\\w$.])${n}(?![\\w$])`).test(s) && !new RegExp(`^(?:export )?(?:const|let|var|function|class) ${n}\\b`, "m").test(s));
  s = `const {${use.join(",")}}=${"globalThis"}.__scr[new URL(import.meta.url).searchParams.get("s")];` + s;
  if (use.includes("globalThis")) s = s.replace("=globalThis.__scr", "=(0,eval)('globalThis').__scr");
  const tmp = f + process.pid;
  fs.writeFileSync(tmp, s);
  fs.renameSync(tmp, f);
  return s;
};
const H = new URL("../../src/headless/", import.meta.url).href;
registerHooks({
  resolve(spec, ctx, next) {
    const s = /[?&]s=(\w+)/.exec(ctx.parentURL || "");
    if (spec === "react" || spec === "react/jsx-runtime" || spec === "react-dom/client") return { url: H + "react.js" + (s ? `?s=${s[1]}` : ""), shortCircuit: true, format: "module" };
    if (spec === "react-dom") return { url: "data:text/javascript,export const createPortal=(x)=>x;", shortCircuit: true, format: "module" };
    if (spec === "lucide-react" || spec === "recharts") return { url: H + `stub.js?m=${spec}&k=${encodeURIComponent(ctx.parentURL || "")}`, shortCircuit: true, format: "module" };
    if (s && /^\.{1,2}\//.test(spec) && !/[?]/.test(spec)) {
      const u = new URL(spec, ctx.parentURL);
      if (u.pathname.startsWith(SRC)) return { url: u.origin === "null" ? `file://${u.pathname}?s=${s[1]}` : u.href, shortCircuit: true, format: "module" };
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (/headless\/stub\.js/.test(url)) {
      // 使う側が名前で取り込むので、その名前を全部「何も描かない部品」として出す
      const p = fileURLToPath(new URL(decodeURIComponent(/k=(.*)$/.exec(url)[1])).href.replace(/\?.*/, ""));
      const m = /m=([\w-]+)/.exec(url)[1], names = new Set();
      for (const x of fs.readFileSync(p, "utf8").matchAll(new RegExp(`import \\{([^}]*)\\} from "${m}"`, "g"))) x[1].split(",").forEach((n) => n.trim() && names.add(n.trim().split(/\s+as\s+/)[0]));
      return { format: "module", shortCircuit: true, source: [...names].map((n) => `export const ${n}=()=>null;`).join("\n") };
    }
    const q = /^file:\/\/(.*)\?s=(\w+)$/.exec(url);
    if (q && q[1].startsWith(SRC)) return { format: "module", shortCircuit: true, source: compile(decodeURIComponent(q[1]), q[2]) };
    return next(url, ctx);
  },
});
export { ROOT };
