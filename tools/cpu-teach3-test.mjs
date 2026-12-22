// 教えの意図を汲み取る（担当 cpurl。2026-12-22）：node tools/cpu-teach3-test.mjs
// 「2ターン目など」は例・「〜だから」は理由・判断のしかたの教えは「その場でリスクとメリットを比べる」1つ・食いちがう決まりを作らない・
// 言い直しで前の決まりを置きかえる・攻撃の判断が実際に変わる・Gemini の読み直しの答えの読み方
import "./cpu-rl/common.mjs";
const P = await import(new URL("../src/cpuPolicy.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const AI = await import(new URL("../src/cpuTeachAi.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const T1 = "2ターン目などにクリーチャーを出した時考え無しに攻撃してることがあるから意味もなく攻撃しないでってこと";
const T2 = "2ターン目ならとかじゃなくて状況見て殴るリスクとメリットをそれぞれ考えて有効になりそうな方を選択して";
const T3 = "場合によっては有効な場合はあるが基本的には相手のシールドを不用意にブレイクすると相手の手札が増えるから無闇にシールドはブレイクしに行かないで";
const one = (t) => P.parsePolicy(t).items;
for (const [t, m] of [[T1, "考え無しに攻撃しないで"], [T2, "状況見てリスクとメリット"], [T3, "不用意にブレイクしないで（理由は条件にしない）"]]) {
  const it = one(t);
  ok(it.length === 1 && it[0].act.k === "atk" && it[0].act.v === "judge" && !it[0].cond.length, `${m}：その場で比べる方針1つ、ターンの条件なし（${it.map(P.policyLabel).join(" / ")}）`);
}
ok(P.parsePolicy("2ターン目などはマナを伸ばして").items.every((x) => !x.cond.some((c) => c.k === "turn" && c.v === 2)), "「2ターン目など」は例で条件にしない");
ok(P.parsePolicy("2ターン目はマナを伸ばして").items.some((x) => x.cond.some((c) => c.k === "turn" && c.v === 2)), "「2ターン目は」は今までどおり条件");
// 食いちがう決まりを作らない
const mix = P.parsePolicy("序盤は攻撃しないで。序盤は強気に攻めて").items.filter((x) => x.act.k === "atk");
ok(mix.length === 1 && mix[0].act.v === "more", `1つの教えで同じ条件の攻め方は1つだけ（後の文：${mix.map(P.policyLabel).join(" / ")}）`);
// 言い直しで置きかえる（チャットで続けて教える）
["dmlog_cpu_prof", "dmlog_cpu_chat"].forEach((k) => localStorage.removeItem(k));
const pols = () => ((C.loadProfiles()[C.ALL_ME] || { notes: {} }).notes || {}).policy || [];
C.teachCpu("序盤は攻撃しないで", { noAi: true });
const n0 = pols().filter((x) => x.act.k === "atk").length;
const rep = C.teachCpu(T2, { noAi: true });
const atk = pols().filter((x) => x.act.k === "atk");
ok(n0 === 1 && atk.length === 1 && atk[0].act.v === "judge", `言い直しで前の「攻撃しない」を置きかえる（${atk.map(P.policyLabel).join(" / ")}）`);
ok(/やめるね/.test(rep) && /リスクとメリット/.test(rep), "返事で何をやめて何にしたかを言う");
// 攻撃の判断が変わる：決まった罰ではなく、その場の得と損で（攻撃する場面・しない場面の両方）
const pj = { notes: { policy: [{ id: "j", cond: [], act: { k: "atk", v: "judge" } }] } };
const base = { turn: 2, oshield: 5, shield: 5, board: 1, oboard: 0, oblk: 0, ready: 1, omax: 0, ohand: 5 };
const E = (c, a = { p: 3000 }) => C.attackEdge(pj, { ...base, ...c }, a);
const e0 = C.attackEdge(null, base, { p: 3000 });
const eMid = E({});
ok(e0 >= 0.7 && eMid > 0.2 && eMid < 0.5, `中速デッキ・2ターン目・1体だけで遠いシールド：教える前 ${e0}（必ず攻撃）→ ${eMid}（しないことが多いが、決めつけない）`);
ok(E({ deck: { type: "速攻" } }) >= 0.7, `速攻デッキで殴り合い：攻撃（${E({ deck: { type: "速攻" } })}）`);
ok(E({ ohand: 1, otype: "コントロール" }) >= eMid + 0.1, `相手の手札が少なく遅いデッキ：割っても困らないので攻撃寄り（${E({ ohand: 1, otype: "コントロール" })}）`);
ok(E({ turn: 5, oshield: 3, board: 3, ready: 3 }) >= 0.7, `数がそろってとどめが見える：攻撃（${E({ turn: 5, oshield: 3, board: 3, ready: 3 })}）`);
ok(E({ oboard: 1, omax: 5000 }) < eMid, `タップすると相手の大きいクリーチャーに倒される：控える（${E({ oboard: 1, omax: 5000 })}）`);
ok(E({ turn: 6, shield: 2, oboard: 2, omax: 4000 }, { p: 3000, blocker: true }) <= 0.1, `自分のシールドが少なく守りに要るブロッカー：攻撃しない（${E({ turn: 6, shield: 2, oboard: 2, omax: 4000 }, { p: 3000, blocker: true })}）`);
ok(E({ lethal: true }) === 1, "とどめをさせるなら攻撃する");
ok(C.aggression(pj, base) <= 0.1, "くせ（いつもの攻撃の強さ）では攻撃せず、場面の得と損で決める");
ok(!C.rlGate("atk", [], pj, base), "判断の教えは先読み（候補ごとの試し打ち）を止めない");
// Gemini の読み直しの答え
const ans = JSON.stringify({ intent: "意味のない攻撃はせず、得になる時だけ殴る", items: [{ cond: [{ k: "turn", op: "==", v: 2 }], act: { k: "atk", v: "no" } }, { cond: [], act: { k: "atk", v: "judge" } }], replace: ["p1", "zz"], ask: "" });
const u = AI.parseUnderstand(ans, ["p1", "p2"]);
ok(u.items.length === 1 && u.items[0].act.v === "judge" && u.replace.join() === "p1" && /得になる/.test(u.intent), "Gemini の答え：食いちがう攻め方は判断の方針だけ・知らない id は消さない");
const pr = AI.understandPrompt(T1, { chat: [{ who: "user", t: "前の文" }], rules: [{ id: "p1", label: "2ターン目なら、攻撃しない" }] });
ok(/直近の会話/.test(pr) && /p1：2ターン目なら、攻撃しない/.test(pr) && /例であって条件ではない/.test(pr), "Gemini に会話の流れと今の決まりと読み方の決まりを渡す");
const r2 = await AI.aiUnderstand(T1, { rules: [{ id: "p1", label: "x" }] }, { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async () => ans });
ok(r2 && r2.items.length === 1, "aiUnderstand は答えを読んで返す");
ok((await AI.aiUnderstand(T1, {}, { readKey: async () => "" })) === null, "キーがなければ使わない");
const rc = await AI.aiRecall("攻撃のことは？", { rules: [{ label: "いつも：攻撃するかは…" }] }, { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, parts) => (/攻撃するかは/.test(parts[0].text) ? "攻撃は、その場で得と損を比べて決めるよ。" : "") });
ok(/得と損/.test(rc), "覚えていることを聞く：決まりとメモから答える");
// DmLog のチャットで言い直す：CPUの説明（覚えたこと）に「ほぼ攻撃しないじゃなくて状況見て動いて」
["dmlog_cpu_prof", "dmlog_cpu_chat"].forEach((k) => localStorage.removeItem(k));
C.teachCpu("攻撃しないで", { noAi: true });
C.teachCpu("今日は雨", { noAi: true });
const fr = C.teachCpu("ほぼ攻撃しないじゃなくて状況見て動いて", { noAi: true });
const fa = pols().filter((x) => x.act.k === "atk");
ok(fa.length === 1 && fa[0].act.v === "judge" && /やめるね/.test(fr), `言い直しで決まった「攻撃しない」を、その場で比べる方針に置きかえる（${fa.map(P.policyLabel).join(" / ")}）`);
ok(/とどめが見える/.test(fr) && /控える/.test(fr), "返事で、どんな時に攻撃し・どんな時に控えるかを言う");
// わからない時は聞く（推測で決まりを作らない）
const un = AI.parseUnderstand(JSON.stringify({ intent: "", sure: false, items: [{ cond: [], act: { k: "atk", v: "no" } }], ask: "攻撃を減らしてほしいの？それともブロッカーを残してほしいの？" }), []);
ok(!un.sure && !un.items.length && /それとも/.test(un.ask), "Gemini が自信がない時は決まりを作らず聞き返す");
ok(/自信が持てない時/.test(pr) && /sure/.test(pr), "Gemini に、わからない時は聞き返すよう伝える");
["dmlog_cpu_prof", "dmlog_cpu_chat"].forEach((k) => localStorage.removeItem(k));
const qr = C.teachCpu("なんかいい感じにやって", { noAi: true });
ok(/どう動いてほしい/.test(qr) && !pols().length, `何も読めない教えは聞き返し、決まりは作らない（${qr.slice(0, 30)}…）`);
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
