// 知られているループを、本物の処理で1周回す（人どうしの2画面。マナも本物どおり払う）：1周の後に「ループと認めるか・見出し・行った後の盤面」を見る（12-28）
//   node tools/loops-web/run.mjs [ID…]（なしは全部）　V=1：1手ずつ　V=2：盤面も
// 1つのループ：{ id, t, A, B, go, a, b, want:{ ok, head, left }, run:"fin"|回数|"mac", after:(x)=>正しいか }。go・a の LS＝ループ開始、LE＝1周終わり（書き方は tools/qa/lib.mjs）
import { readFileSync } from "node:fs";
import { scene, brief } from "../qa/lib.mjs";
const V = +process.env.V || 0;
const KC = Object.fromEntries(JSON.parse(readFileSync(new URL("../../public/cards.json", import.meta.url), "utf8")).map((c) => [c.n, c]));
export const LS = async (P, x) => {
  P = P.S ? P : P.A; const q = (s) => P.w.document.querySelectorAll(s), T = P.T_;
  P.once0 = P.S().hist.entries.length; P.mk0 = P.S().macRef.current.n;
  if (P.fx()) { const e = q('[data-loopedge="1"]')[0]; if (!e) throw new Error("「ループ開始」がない（" + P.fx().name + "）"); e.click(); await T.run(0.4); }
  else { const e = q('[aria-label="メニュー"]')[0]; if (e) e.click(); await T.run(0.4); const m = q('[data-menu="loopstart"]')[0]; if (!m) throw new Error("メニューに「ループ開始」がない"); m.click(); await T.run(0.4); }
  const w = q("[data-loopnew]")[0]; if (w) { w.click(); await T.run(0.4); }
  P.snap0 = snap(P);
};
// 効果が1つずつ続くだけのループ用：待機の一覧ではなく、まだ何も選んでいない手順の所で押す
export const LS1 = Object.assign((P, x) => LS(P, x), { any: 1 });
const snap = (P) => { const s = P.st(), o = {}; for (const z of ["battle", "hand", "mana", "grave", "shield", "deck"]) o[z] = s.z[z].length; o.free = s.z.mana.filter((i) => !s.cards[i].tap).length; o.stk = (P.fx() ? P.fx().wait : []).reduce((t, e) => t + (e.cnt || 1), 0); return o; };
export const LE = async (P, x) => {
  P = P.S ? P : P.A; const T = P.T_, o = P.o_, B = P.B_, q = (s) => P.w.document.querySelectorAll(s), clk = (re) => { const b = q("button").filter((e) => re.test(e.textContent.trim()) && !e.disabled).pop(); if (b) b.click(); return !!b; };
  o.halt = true; const R = (o.R = { z0: P.snap0, z1: snap(P) });
  if (!clk(/^1周終わり$/)) { R.why = "「1周終わり」がない"; return; }
  await T.run(1); const L = P.S().loopHit; if (!L) { R.why = "判定の画面が出ない"; return; }
  R.L = { diff: L.diff, ng: L.ng, left: L.left, res: L.res && !L.res.ok ? L.res.why : "", cap: !!(L.res && L.res.cap), srch: L.srch && !L.srch.ok ? L.srch.why : "", untap: L.untap, gain: (L.gain || []).map((g) => `${g.key.split("|").slice(0, 2).join("/")}×${g.n}`), lost: (L.lost || []).map((g) => g.key.split("|")[0]), oppD: L.oppD, acts: (L.acts || []).length, ...(V > 1 ? { actl: JSON.stringify([L.acts, L.opp]).slice(0, 500) } : {}), drift: L.drift };
  R.head = q("[data-loophead]").map((e) => e.textContent).join("｜"); R.ok = !L.diff && !L.ng && (!R.L.res || R.L.cap) && !R.L.srch; R.left = L.res && L.res.left != null ? L.res.left : null;
  R.txt = q("button").map((b) => b.textContent.trim()).filter((t) => /行う|回$|続け|1周ずつ|途中|保存/.test(t)).join("|");
  if (V > 2) (L.ops || [{ k: "手順なし" }]).forEach((y, i) => console.log("   手", i + 1, y.k, y.fk || "", y.sl || "", (y.refs || []).map((r) => r.n + "@" + r.z).join(), y.ref ? y.ref.n : "", y.names ? y.names.join() : "", y.skip ? "skip" : ""));
  if (V > 7) console.log("ops", JSON.stringify(L.ops));
  if (o.book) return void o.book(P, L, B); // 手順書の書き出し（book.mjs）
  if (!R.ok || !o.run) return;
  const b0 = snap(B), a0 = snap(P); let go = false;
  if (o.run === "fin") go = !!q("[data-loopfin]")[0] && (q("[data-loopfin]")[0].click(), true);
  else if (o.run === "mac") go = !!q("[data-maccont]")[0] && (q("[data-maccont]")[0].click(), true);
  else if (o.run === "untap") go = !!q("[data-untapcand]")[0] && (q("[data-untapcand]")[0].click(), true);
  else if (o.run === "any") { const b = (k) => { const e = q(`[data-${k}]`)[0]; return !!e && !e.disabled && (e.click(), true); }; go = b("loopfin") || clk(/^ループとして3回/) || b("maccont") || b("untapcand") || b("macgo") ; if (!go && q('[data-loopnum="n"]')[0]) { q('[data-loopnum="n"]')[0].props.onChange({ target: { value: "3" } }); await T.run(0.3); go = b("loopchoosego"); } }
  else go = clk(new RegExp(`^ループとして${o.run}回`));
  if (!go) { R.why = "行うボタンがない"; return; }
  const t0 = T.C.now, over = () => P.S().vsResultRef.current || B.S().vsResultRef.current;
  for (let i = 0; i < (o.sec || 600) * 2 && !over(); i++) { await T.run(0.5); if (V > 2) { const m = (q("[data-macbar]")[0] || {}).textContent, l = P.S().hist.entries.slice(-1)[0].label.slice(0, 90), f = P.fx(), t = `${m}｜${l}｜${f ? f.name + ":" + ((P.step() || {}).k || "待") : ""}`; if (t !== P.mt) console.log("   回", (P.mt = t)); } B.click(/^確認した/); if (B.fx() && P.act_) await P.act_(B); if (o.bact) await o.bact(B, T); if (o.stop && o.stop({ A: P, B, T, a0, b0 })) break; if (i > 12 && !q("[data-macbar]").length) break; }
  R.stop = (P.S().macRef.current || {}).why || "";
  R.sec = Math.round((T.C.now - t0) / 100) / 10; R.a0 = a0; R.b0 = b0; R.a1 = snap(P); R.b1 = snap(B); R.over = !!over(); R.end = (V > 1 ? q("button").map((e) => e.textContent.trim()).filter(Boolean).join("|").slice(0, 400) + "★" + P.S().hist.entries.slice(-2).map((e) => e.label).join("／") : "") + P.txt().replace(/\s+/g, " ").match(/.{0,40}(前と同じようにできないので|止めました|行いました|終わりました|続けられません).{0,40}/)?.[0] || "";
};
export const LE1 = Object.assign((P, x) => LE(P, x), { any: 1 });
export const runOne = async (o) => {
  o = { opt: { payMana: true }, still: 20, autoPay: 1, hum: 1, run: "any", ...o }; o.R = null;
  const deep = (P, x) => { P.T_ = x.T; P.act_ = x.act; P.o_ = o; P.B_ = P === x.B ? x.A : x.B; }, rdy = o.ready;
  o.ready = async (x) => { deep(x.A, x); deep(x.B, x); o.PA = x.A; if (rdy) await rdy(x); };
  if (process.env.FOE) o.B = { ...(o.B || {}), battle: Array(4).fill("予言者クルト") }; // 相手の場に4体いる時に、「行う」で本当に減るか
  const r = await scene(o, V), R = o.R || {}, w = o.want || {}, ng = [];
  if (r.errs.length) ng.push("エラー " + JSON.stringify(r.errs).slice(0, 300));
  if (!o.R) ng.push("1周が終わらない " + r.stuck);
  else {
    if (R.why) ng.push(R.why);
    if (!!R.ok !== (w.ok !== false)) ng.push(w.ok === false ? "認めてはいけない" : "認められない");
    if (!R.over && !o.stops && /戻りませんでした|使えないので|》がいないので|選べないので|選べる|ちがう|マナが\d+枚足りないので|進まない|見つから|聞かれている|同じようにできない|途中のループ|攻撃できないので/.test(R.stop || "")) ng.push("途中で止まった：" + R.stop);
    { const m = /^(\d+)周しました。.*次の1周はできません/.exec(R.stop || ""); if (m && R.left != null && +m[1] < R.left - 1 && !o.stops) ng.push(`あと${R.left}周のはずが${m[1]}周で止まった：${R.stop}`); }
    if (R.sec >= 595 && !R.over && !o.slow) ng.push("行ったまま進まない");
    if (w.head && !w.head.test(R.head || "")) ng.push("見出し");
    if (w.left != null && R.left !== w.left) ng.push(`あと${R.left}周`);
    if (o.after && R.a1 && !o.after(R)) ng.push("行った後");
    if (o.after && !R.a1 && !R.why) ng.push("行えない");
    if (R.b1 && !R.over && !o.stops && !(/体だけ残して/.test(R.head) && R.b0.battle <= 1) && /相手(?:の|に)(?:手札|シールド|クリーチャー|山札|マナ)/.test(R.head || "") && ["hand", "shield", "battle", "deck", "mana"].every((z) => R.b1[z] === R.b0[z]) && ["手札", "シールド", "クリーチャー", "山札", "マナ"].some((z, k) => new RegExp(`相手(?:の|に)${z}`).test(R.head) && R.b0[["hand", "shield", "battle", "deck", "mana"][k]] > 0)) ng.push("行っても相手の盤面が変わらない");
  }
  if (!o.nopay && r.a.L.some((l) => /^《/.test(l) && /マナをタップせず/.test(l) && !/コスト0で/.test(l) && +((KC[/^《([^》]+)》/.exec(l)[1]] || {}).k || 0) > 0)) ng.push("マナを払っていない");
  if (r.left.length && !o.R) ng.push("残った答え " + r.left.slice(0, 4).join());
  if (V > 6) for (const P of [o.PA].filter(Boolean)) console.log("画面", JSON.stringify({ hit: !!P.S().loopHit, fx: P.fx() && [P.fx().name, (P.fx().wait || []).length], pend: (P.S().pendRef.current || []).length, T: P.txt().replace(/\s+/g, " ").slice(-600) }));
  if (V > 5) console.log(r.b.L.map((l) => "   相 " + l.slice(0, 160)).join("\n"));
  if (V > 3) console.log(r.a.L.map((l) => "   記 " + l.slice(0, 160)).join("\n"));
  if (V || ng.length) { if (V) console.log(r.log.join("\n")); if (V > 1 || !o.R) console.log(brief(r)); console.log("  ", JSON.stringify(R).slice(0, 1500)); }
  console.log(`${ng.length ? "NG" : "OK"} ${o.id}：${o.t || ""}　${ng.join("／")}　［${R.head || ""}］`);
  return !ng.length;
};
