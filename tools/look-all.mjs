// 12-28：山札などを見る効果を全カード、本物の画面（ブラウザなしの2画面）で1枚ずつ動かし、見ているカードを手で戻す画面に落ちる物を数える
// node tools/look-all.mjs 番号/組（4組なら 0/4〜3/4 を同時に）。ONLY=名前 で1枚、V=1 でくわしく。落ちた物が0なら OK
import { lines, loadRead } from "./cardidx/lib.mjs";
import { two } from "./pvp/two.mjs";
const lists = (r, out = []) => { if (Array.isArray(r)) { if (r.some((s) => s && typeof s.k === "string")) out.push(r); else r.forEach((y) => lists(y, out)); } else if (r && typeof r === "object") for (const k in r) if (k !== "f") lists(r[k], out); return out; };
const tx = (r) => (Array.isArray(r) ? r.map(tx) : r && typeof r === "object" ? { ...(typeof r.k === "string" ? { text: "（文）" } : {}), ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "f" ? v : tx(v)])) } : r); // 読み取りの控えには文（text）が入っていない
const isLook = (y) => !!y && (y.k === "look" || y.k === "until" || (y.k === "pick" && y.to === "look"));
const [me, all] = (process.argv[2] || "0/1").split("/").map(Number), ONLY = process.env.ONLY, V = process.env.V;
// 同じ形の手順は、まとめて1回（数字・条件の文がちがうだけの物も別に数えるが、手順の並びが同じなら1枚で代表させない：全部流す）
const L = []; const seen = new Set();
const deep = (r) => (Array.isArray(r) ? r.some(deep) : r && typeof r === "object" ? isLook(r) || Object.entries(r).some(([k, v]) => k !== "f" && deep(v)) : false);
for (const x of lines(loadRead())) for (const a of lists(x.r)) if (deep(a)) { const key = x.n + JSON.stringify(a); if (!seen.has(key)) seen.add(key), L.push({ n: x.n, a }); }
const M = L.filter((x, i) => (ONLY ? x.n.includes(ONLY) : i % all === me));
const T = await two("la" + me); await T.start(); const { A, B } = T, D = ["ボルシャック・ドリーム・ドラゴン", "フェアリー・ギフト", "天災 デドダム", "予言者クルト", "S.Q.QX／5.S.U.", "“LES”のスパナ", "A・ザラシー", "お宝猫ニャンジロー"];
const res = { ok: 0, fell: [], left: [], stuck: [], bad: [] }, t0 = Date.now();
for (const { n, a } of M) {
  for (const P of [A, B]) for (let i = 0; P.fx() && i < 20; i++) { P.S().fxStop(); await T.run(0.2); }
  A.set({ battle: ["予言者クルト", "ボルシャック・ドリーム・ドラゴン"], mana: D.slice(0, 6), hand: D.slice(0, 4), grave: D.slice(2, 5), deck: [...D, ...D, ...D] }); B.set({ battle: ["予言者クルト", "A・ザラシー"], mana: 4, hand: 3 }); await T.run(0.6);
  const id = A.z().battle[0], e0 = T.P.errs.length; let fell = "", idle = 0, last = "", same = 0;
  try { A.S().queue([A.S().mkEff(id, n, tx(a).map((y) => ({ ...y, src: y.src ?? id })), "creature")]); } catch (e) { res.bad.push(`${n}：${e.message}`); continue; }
  for (let k = 0; k < 160 && idle < 6; k++) {
    await T.run(0.25);
    if (/から見ているカード \d+枚（左が上）/.test(A.txt()) || A.w.document.querySelectorAll('[data-zone="look"]').length) { fell = A.step() ? A.step().k : "手順の外"; break; }
    const f = A.fx(), s = A.step(), key = `${f ? f.key : ""}:${f ? f.i : ""}:${f ? f.sel.length : ""}:${B.fx() ? B.fx().i : ""}`; same = key === last ? same + 1 : 0; last = key;
    idle = f || B.fx() ? 0 : idle + 1;
    B.click(/^(確認した.*|確認|OK|閉じる|わかった)$/) || (B.fx() && B.step() && (B.step().k === "pick" ? pick(B) : B.click(/^(する|はい|使う|次へ|決定.*|この効果を処理する|選ばない|しない|使わない)/)));
    if (B.step() && B.step().k === "modes") opt(B);
    if (s && /wait$/.test(s.k)) A.click(/^確認した/);
    if (!f || (s && /wait$/.test(s.k))) continue;
    if (same > 25) { f.stk = 1; break; }
    if (s && s.k === "pick") { pick(A); continue; }
    if (s && s.k === "oact") { if (!A.click(/^決定(?!（0)/)) { const e = A.w.document.querySelectorAll("[data-opick]")[0]; e ? e.click() : A.click(/^(次へ|選ばない)/); } continue; }
    if (s && s.k === "choosew") { const b = A.w.document.querySelectorAll("button").find((y) => /^(ライトブリンガー|グランセクト|火)$/.test(y.textContent.trim())); b && b.click(); }
    if (s && s.k === "declare") { A.click(/^3$/); await T.run(0.2); A.click(/^宣言/); continue; }
    if (s && s.k === "shieldstack") { A.click(/^決定$/); if (same > 3) A.click(/^置かない$/); continue; }
    if (s && s.k === "rest" && A.click(/^今の並び/)) continue;
    A.click(/^(確認した.*|わかった|OK|決定(?!（0).*|する|はい|使う|次へ.*|この効果を処理する|ガチンコ・ジャッジする|唱える|出す|そのまま.*|今の並び.*|\d+枚引く.*|宣言.*|処理した.*)$/) || opt(A) || (same > 6 && A.click(/^(選ばない|しない|使わない|やめる.*|どれも選ばない|引かない|何も使わない.*)/));
  }
  if (fell) res.fell.push(`${n}（${fell}）`); else if (A.fx() || B.fx()) res.stuck.push(`${n}（${(A.step() || B.step() || {}).k}）`); else if (A.z().look.length) res.left.push(n); else res.ok++;
  if (T.P.errs.length > e0) res.bad.push(`${n}：${String((T.P.errs[e0] && (T.P.errs[e0].stack || T.P.errs[e0].message || JSON.stringify(T.P.errs[e0]))) || "").slice(0, 200)}`);
  if (V) console.log(n, fell || "ok", A.step() && A.step().k, A.z().look.length, A.fx() || B.fx() ? A.bs().slice(0, 300) : "");
}
function pick(P) { // 選べるだけ選ぶ（強制でも任意でも）
  const s = P.step(), S = P.S(), q = (x) => P.w.document.querySelectorAll(x);
  if (q("[data-slot]").some((e) => /^s/.test(e.getAttribute("data-slot"))) && P === A) { const e = q('[data-tcard="1"]').find((y) => !y.querySelectorAll("[data-dest]").length); if (e && !P.btn(/^決定$/)) return void e.click(); return void P.click(/^(決定|どれも選ばない)$/); }
  const c = [...new Set(q("[data-pcand]").map((y) => y.getAttribute("data-pcand")))].map((k) => Object.keys(P.st().cards).find((id) => String(id) === k)).filter(Boolean);
  if (c.length) return void S.fxDo(c.slice(0, Math.min(s.n || 1, 3)));
  P.click(/^決定(?!（0)/) || P.click(/^(選ばない|次へ|どれも選ばない|しない)/) || S.fxDo([]);
}
function opt(P) { // 効果を選ぶ画面：選んでから決める
  const l = P.w.document.querySelectorAll("[data-opt]"); if (!l.length) return false;
  const plus = P.w.document.querySelectorAll("button").find((b) => b.textContent.trim() === "＋" && !b.disabled); if (plus) return plus.click(), true; // 回数を増やして選ぶ物
  if (l.some((e) => e.getAttribute("aria-pressed") === "true") && P.click(/^(決定(?!（0)|これを使う|これで使う|これにする|使う)/)) return true;
  const e = l.find((y) => y.getAttribute("aria-pressed") !== "true"); if (e) e.click(); return true;
}
console.log(`組${me}：${M.length}件・手で戻す画面に落ちた ${res.fell.length}${res.fell.length ? "：" + res.fell.slice(0, 30).join("、") : ""}・残ったまま ${res.left.length}${res.left.length ? "：" + res.left.slice(0, 10).join("、") : ""}・自動の答えで進めなかった ${res.stuck.length}${res.stuck.length ? "：" + res.stuck.slice(0, 40).join("、") : ""}・例外 ${res.bad.length}${res.bad.length ? "：" + res.bad.slice(0, 6).join("、") : ""}・${Math.round((Date.now() - t0) / 1000)}秒`);
process.exit(res.fell.length || res.left.length ? 1 : 0);
