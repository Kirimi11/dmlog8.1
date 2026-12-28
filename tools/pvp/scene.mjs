// 画面なしの2画面・一人回しで、場面（盤面・操作・確かめること）を並べて走らせる（oniend-test・cardlv-test で使う）
// ONLY=ことば（その場面だけ）・V=1（くわしく）。場面は4つに分けて同時に走らせる（SHARD）
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { two } from "./two.mjs";
let ng = 0, uid = 0; const V = process.env.V, ONLY = process.env.ONLY;
export const F = "予言者クルト";
export const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 900)}`); };
export const put = (T, P, o) => P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = []; if (o.opp != null) s.opp = o.opp;
  const mk = (n, z, x = {}) => { const id = "t" + ++uid, e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n); s.cards[id] = { id, n, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}), ...x }; return id; };
  for (const [z, v] of Object.entries({ deck: 20, hand: 0, shield: 5, mana: 0, ...o })) if (s.z[z]) for (const n of Array.isArray(v) ? v : Array.from({ length: v }, () => F))
    s.z[z].push(typeof n === "string" ? mk(n, z) : mk(n.n, z, { under: (n.under || []).map((u) => mk(u, "battle")), tap: !!n.tap }));
});
export const labs = (P, h) => P.S().hist.entries.slice(h).map((e) => e.label);
// go のあと、画面の選びを step（扱ったら true）か、決まった答えで進める。tl：起きたことの並び
const SH = process.env.SHARD, NSH = 4; let sn = 0; // 場面は4つに分けて同時に走らせる
export const scene = async (name, o) => {
  if (ONLY ? !name.includes(ONLY) : sn++ % NSH !== +SH) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two("on" + ++uid, { ...(o.cpu ? { cpu: true } : {}), opt: o.opt });
  if (o.solo) await T.solo1(); else if (!(await T.start())) return ok(false, name, "始まらない");
  const { A, B } = T; if (o.solo) { A.click(/^(対戦開始|開始|このまま始める)/); await T.run(2); }
  put(T, A, o.A || {}); if (B) put(T, B, o.B || {}); await T.run(3);
  for (const P of [A, B]) for (let i = 0; P && P.fx() && i < 9; i++) { P.S().fxStop(); await T.run(0.5); }
  if (o.cpu) { for (let q = 0; q < 6; ) { await T.run(0.5); A.click(/^確認した/); q = A.fx() || B.fx() ? 0 : q + 1; } }
  const h = A.S().hist.entries.length, hb = B ? B.S().hist.entries.length : 0, tl = [];
  await o.go({ A, B, T });
  let still = 0;
  for (let i = 0; i < (o.sec || 25) * 5 && still < 12; i++) {
    await T.run(0.2);
    for (const P of o.cpu ? [A] : [A, B]) {
      if (!P) continue;
      const dc = P.S().trigAskRef.current && P.S().trigAskRef.current.dc; // 12-26：宣言の画面。o.dc（使う物の種類）がなければ、鬼エンドなどもとからある効果だけ宣言する
      if (dc) { dc.on = dc.items.filter((x) => (o.dc ? o.dc.includes(x.kind) : !!x.eff)).map((x) => x.k); tl.push({ tag: `${P.k}:decl:${dc.items.map((x) => x.kind).join()}` }); P.S().trigDecide(); continue; }
      const f = P.fx(), st = P.step(), tag = `${P.k}:${f && f.steps.length ? `${f.kind}:${f.name}:${st && st.k}` : f ? "wait" : ""}`;
      if (f && (tl[tl.length - 1] || {}).tag !== tag) tl.push({ tag, opp: B ? B.z().shield.length : A.st().opp, atk: !!A.st().atk, wait: f.wait.map((w) => w.kind) });
      if (f && o.step && st && (await o.step({ P, st, f, T, A, B }))) continue;
      if (f && !f.steps.length && f.wait.length) { const b = P.w.document.querySelectorAll("button").find((x) => /^この効果を処理する|^OK$/.test(x.textContent.trim())); if (b) { b.click(); continue; } }
      if (st && st.k === "pick" && !st.may && !st.upTo && st.only) { P.S().fxDo(st.only.slice(0, st.n)); continue; }
      if (st && st.k === "pick" && st.from === "shield" && !st.may) { P.S().fxDo(P.z().shield.slice(0, st.n)); continue; }
      const b = P.btn(/^(攻撃を受ける|攻撃を通す|おまかせで通す|(?:残りは)?おまかせでブレイク|ブレイクせずに進む|確認した|わかった|決定(?!（0))/) || P.btn(/^(使わない|選ばない|しない|ブロックしない)/); if (b && V > 2) console.log("  押す", P.k, b.textContent.slice(0, 40)); if (b) b.click();
    }
    const idle = !A.fx() && !A.st().atk && !(B && A.st().oppAtk) && (!B || (!B.fx() && !B.st().oppAtk)); still = idle ? still + 1 : 0;
  }
  if (V > 1) console.log(name, tl, labs(A, h), B && labs(B, hb));
  ok(still >= 12, `${name}：止まらずに終わる`, [A.step(), B && B.step(), A.bs().slice(0, 300)]);
  await o.end({ A, B, tl, L: labs(A, h), LB: B ? labs(B, hb) : [], T });
  ok(!T.P.errs.length, `${name}：エラーなし`, T.P.errs.slice(0, 1));
};
// 場面を並べる前に呼ぶ：親は4つの子を走らせて終わり、子はそのまま続ける
export const split = async (url, title) => {
  if (ONLY || SH != null) return;
  const rs = await Promise.all(Array.from({ length: NSH }, (_, i) => new Promise((done) => { const p = spawn(process.execPath, [fileURLToPath(url)], { env: { ...process.env, SHARD: i }, stdio: ["ignore", "inherit", "inherit"] }); p.on("exit", done); })));
  console.log(ng || rs.some(Boolean) ? "NG" : `OK ${title}`);
  process.exit(ng || rs.some(Boolean) ? 1 : 0);
};
export const finish = () => { if (V || ng) console.log(`組${SH ?? ""}：${ng ? `NG ${ng}件` : "OK"}`); process.exit(ng ? 1 : 0); };
