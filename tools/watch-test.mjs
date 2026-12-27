// 観戦：3つの画面のうち、対戦している2人に、相手の手札が1回も届かない事を確かめる（12-26）。node tools/watch-test.mjs
// 部屋は本物の api/room.js（メモリ）。2人の画面に届いた通信を全部読み、相手の手札・シールド・山札の名前をさがす。観戦する人は同じ部屋に直接つなぐ
import { two } from "./pvp/two.mjs";
import { watchView, hiddenIds } from "../src/watchView.js";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const T = await two("wt"), got = { a: [], b: [] }, posts = { a: [], b: [] }, api = T.P.api, seat = {};
let rec = false, reqN = 0;
T.P.api = async (u, o) => { // 届いた物を全部おぼえる
  const r = await api(u, o); if (!/room/.test(u)) return r;
  const b = o && o.body ? JSON.parse(o.body) : null, q = Object.fromEntries(new URLSearchParams(u.split("?")[1] || "")), t = await r.text();
  if (b && b.op === "join") seat[JSON.parse(t).seat] = b.pid.endsWith("a") ? "a" : "b";
  const who = b && b.pid && /[ab]$/.test(b.pid) ? b.pid.slice(-1) : seat[(b || q).seat];
  reqN++; if (rec && who) { got[who].push(t); if (b) posts[who].push(b); }
  return r;
};
const call = async (op, x) => { const r = await api("/api/room", { method: "POST", body: JSON.stringify({ op, room: ROOM, ...x }) }); return { code: r.status, ...(await r.json()) }; };
await T.start();
const ROOM = T.room()[0][0].split(":")[1], { A, B } = T, KN = "予言者クルト";
// だれも見ていない間：送る物に、観戦の物も端末の番号も入らない
rec = true; await T.run(10); { const n = reqN; await T.run(10); ok("だれも見ていない時：送る物に観戦の分がない", ![...posts.a, ...posts.b].some((b) => "wv" in b || (b.op === "snap" && "pid" in b)), ""); globalThis.base = reqN - n; }
// 手札・シールド・山札に、ほかに出てこない名前を入れる
const SEC = { a: { hand: ["凶戦士ブレイズ・クロー", "アクア・ハルカス"], shield: ["青銅の鎧", "デーモン・ハンド"], deck: ["ボルシャック・ドラゴン", "フェアリー・ライフ"] }, b: { hand: ["ホーリー・スパーク", "シビレアシダケ"], shield: ["スパイラル・ゲート", "ナチュラル・トラップ"], deck: ["地獄スクラッパー", "アクアン"] } };
const watch = await call("watch", { pid: "p-w", name: "みるひと" });
await T.run(5); // 12-27：動きがない間は、見に行く間が延びる（src/vsPace.js。自分の番で何もしていない時は4秒まで）
const ask = (s) => s.w.document.querySelectorAll("div").find((d) => d.getAttribute && d.getAttribute("data-watch") === "ask");
ok("2人の画面に、名前つきで出る", !!ask(A) && !!ask(B) && /みるひと/.test(A.txt()) && /みるひと/.test(B.txt()));
A.set({ ...SEC.a, battle: [KN], mana: 3 }); B.set({ ...SEC.b, battle: [KN], mana: 3 }); await T.run(3);
const look = () => call("look", { wid: watch.wid, key: watch.key });
A.click(/^許可する$/); await T.run(3);
ok("1人だけの許可では見えず、手札もサーバーに置かれない", (await look()).st === "wait" && !/"wv:/.test(JSON.stringify(T.room())) && /相手の許可待ち/.test(A.txt()), A.bs());
ok("許可の前に、手札を送っていない", ![...posts.a, ...posts.b].some((b) => "wv" in b));
B.click(/^許可する$/); await T.run(4);
const v = await look();
const names = (x, z) => x.s.z[z].map((id) => x.N[+x.s.c[id].split("|")[0]]);
ok("2人とも許可すると、観戦する人に2人の手札が届く", v.st === "on" && v.a && v.b && names(v.a, "hand").join() === SEC.a.hand.join() && names(v.b, "hand").join() === SEC.b.hand.join(), JSON.stringify(v).slice(0, 300));
ok("観戦する人にも、シールドと山札の中身は届かない", ![...SEC.a.shield, ...SEC.a.deck, ...SEC.b.shield, ...SEC.b.deck].some((n) => JSON.stringify(v).includes(n)) && names(v.a, "shield").every((n) => !n) && v.a.s.d === 2);
ok("2人の画面に「観戦 1人」", /観戦 1人/.test(A.txt()) && /観戦 1人/.test(B.txt()));
// 観戦がある間、いろいろ動かす
A.click(/ターン終了/); await T.run(20, () => B.S().vsTurn === "me"); await T.run(6); B.click(/ターン終了/); await T.run(20, () => A.S().vsTurn === "me"); await T.run(6);
{ const n = reqN; await T.run(10); ok(`観戦があっても、2人の通信の回数は同じ（10秒で${base}回と${reqN - n}回）`, Math.abs(reqN - n - base) <= 4); }
{ const w = await look(); ok("番と操作の文が届く", w.a.me === 1 && !w.b.me && w.a.log.some((x) => /ターン目/.test(x.l)), JSON.stringify(w.a.log).slice(0, 200)); }
const all = { a: got.a.join(), b: got.b.join() }; ok(`届いた物を読んだ（${got.a.length}回・${got.b.length}回）`, got.a.length > 30 && got.b.length > 30 && /ターン目/.test(all.a));
const drawn = (s) => [...s.z().mana, ...s.z().grave, ...s.z().battle].map((i) => s.st().cards[i].n);
ok("Aに届いた物に、Bの手札・シールド・山札の名前がない", ![...SEC.b.hand, ...SEC.b.shield, ...SEC.b.deck].filter((n) => !drawn(B).includes(n)).some((n) => all.a.includes(n)));
ok("Bに届いた物に、Aの手札・シールド・山札の名前がない", ![...SEC.a.hand, ...SEC.a.shield, ...SEC.a.deck].filter((n) => !drawn(A).includes(n)).some((n) => all.b.includes(n)));
ok("2人に届いた物に、観戦の札・端末の番号・観戦用の盤面がない", ![all.a, all.b].some((x) => x.includes(watch.key) || /"wv"|"pid"|p-a|p-b/.test(x)));
// 投了 → もう一戦でも続く → 止める
A.w.document.querySelectorAll("button").find((b) => /メニュー/.test(b.textContent + (b.getAttribute("aria-label") || ""))).click(); await T.run(1); A.click(/^投了/); await new Promise((r) => setTimeout(r, 30)); await T.run(5);
{ const w = await look(); ok("決着が届く", w.a.r && w.a.r.win === 0 && w.b.r && w.b.r.win === 1, JSON.stringify([w.a.r, w.b.r])); }
A.click(/^もう一戦$/); await T.run(1); B.click(/^もう一戦$/); await T.run(15, () => A.S().vsPhase === "game" && B.S().vsPhase === "game"); await T.run(4);
{ const w = await look(); ok("「もう一戦」でも、許可しなおさずに続く", w.st === "on" && w.a.g === 2 && w.b.g === 2 && w.a.ph === "game" && names(w.a, "hand").length >= 5); }
A.w.document.querySelectorAll("button").find((b) => b.getAttribute("data-watch") === "chip").click(); await T.run(1); A.click(/^止める$/); await T.run(3);
ok("止めるとすぐ見えなくなり、置いた手札も消える", (await look()).code === 410 && !/"wv:/.test(JSON.stringify(T.room())) && !/観戦 \d人/.test(A.txt() + B.txt()));
{ posts.a.length = posts.b.length = 0; A.click(/ターン終了/); B.click(/ターン終了/); await T.run(6); ok("止めた後は、手札を送らない", ![...posts.a, ...posts.b].some((b) => "wv" in b)); }
// 見せない物の決まり（盤面だけ）
{ const c = (n, up, x) => ({ n, up, under: [], ...x }), st = { turn: 3, reveal: false, z: { deck: ["d"], hand: ["h"], battle: ["b", "f"], shield: ["s", "u"], mana: [], grave: ["g"], hyper: ["y"], gr: ["r"], look: ["l"], use: [], abyss: [] }, cards: { d: c("山札", false), h: c("手札", true), b: c("場", true, { under: ["e"] }), e: c("進化元", true), f: c("裏の場", false), s: c("裏シールド", false, { under: ["s2"] }), s2: c("下シールド", false), u: c("表シールド", true, { under: ["u2"] }), u2: c("表の下", false), g: c("墓地", true), y: c("超次元", true), r: c("超GR", false), l: c("見ている山札", true) } };
  const j = JSON.stringify(watchView(st, { fx: { name: "裏の場", src: "f" } }));
  ok("裏のシールド・その下・表の下の裏・山札・見ている山札・超GR・裏の場は出さない", !/裏シールド|下シールド|表の下|山札|超GR|裏の場/.test(j) && /手札/.test(j) && /進化元/.test(j) && /表シールド/.test(j) && /超次元/.test(j), j);
  ok("公開している山札のカードは出す", /見ている山札/.test(JSON.stringify(watchView({ ...st, reveal: true }, {}))) && hiddenIds(st).size === 7); }
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
