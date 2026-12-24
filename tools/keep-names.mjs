// CPU対戦の「続きから」（src/cpuKeep.js）：SoloPlay.jsx の中で覚える状態（useState・useRef）の名前を、書いてある順に並べる。
// 覚える時は順番でなく名前を付けておくので、アプリを新しくして状態が増えたり減ったりしても、同じ名前の物に戻せる。
// 組み立て（vite.config.js の __KEEP_NAMES__）と画面なしの対戦（tools/headless/hooks.mjs）が使う。形は「const [名前, set名前] = useState(」「const 名前 = useRef(」を1行に1つ
export function keepNames(src) {
  const a = src.indexOf("= keep.begin();"), b = src.indexOf("\n}\n", a);
  if (a < 0 || b < 0) return "";
  const body = src.slice(a, b), out = [];
  for (const m of body.matchAll(/^  const (?:\[(\w+)(?:, *\w+)?\]|(\w+)) = use(State|Ref)\(/gm)) out.push((m[3] === "State" ? "" : "@") + (m[1] || m[2]));
  const all = (body.match(/(?<![\w.])use(?:State|Ref)\(/g) || []).length; // 注釈の中の物も数える
  const note = (body.match(/\/\/[^\n]*?(?<![\w.])use(?:State|Ref)\(/g) || []).length;
  return out.length && all - note === out.length && new Set(out).size === out.length ? out.join(",") : ""; // 1つでも名前が分からなければ、名前では覚えない（版が同じ時だけ続けられる）
}
