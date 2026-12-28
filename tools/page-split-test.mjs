// 12-28：盤面ではないページ（待合画面）に、うしろの盤面・裏の対戦の物が出ないか
// 使い方：node tools/page-split-test.mjs（ブラウザで全部のページを見るのは tools/ui/page-bg.mjs）
import fs from "node:fs";
import { two } from "./pvp/two.mjs";
import { ROOT } from "./headless/hooks.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const ZM = "滅亡の起源 零無";
// 盤面のページの物（カード・ゾーン・飛ぶカード・割れたシールド・捨てたカード・大きく出す物）
const BOARD = ["data-cid", "data-zone", "data-flylayer", "data-shards", "data-discshow", "data-pickshow", "data-dockbig", "data-landtop"];
const left = (M) => M.w.document.querySelectorAll("div").concat(M.w.document.querySelectorAll("span")).map((e) => BOARD.find((k) => e.getAttribute(k) != null)).filter(Boolean);

const T = await two("ps", { lobby });
async function lobby({ A, B }) {
await T.run(3);
ok("待合画面にいる", /対戦ルーム/.test(A.txt()) && A.S().vsPhase === "lobby", A.txt().slice(0, 200));
ok("待合画面のうしろに盤面を作らない", !left(A).length, [...new Set(left(A))].join());
const n0 = [A.z().hand.length, A.z().deck.length].join(), e0 = A.S().live.current;
B.set({ battle: [ZM], hand: 5 }); await T.run(4); // 相手の盤面の知らせが待合画面に届く（前はここで1枚引いて、カードが待合画面の上を飛んだ）
ok("相手の盤面が届いている", ((A.S().oppSnap || {}).battle || []).some((b) => b && b.n === ZM), JSON.stringify((A.S().oppSnap || {}).battle));
ok("待合画面で《滅亡の起源 零無》の「もう1枚」を引かない", [A.z().hand.length, A.z().deck.length].join() === n0 && A.S().live.current === e0, `${n0} → ${[A.z().hand.length, A.z().deck.length].join()}`);
ok("待合画面に何も飛ばない", !left(A).length, [...new Set(left(A))].join());
}

ok("対戦が始まる", await T.start());
const { A, B } = T;
ok("始まったら盤面が出る", left(A).includes("data-zone") && left(A).includes("data-cid"));
const h1 = A.z().hand.length;
B.set({ battle: [ZM], hand: 5 }); await T.run(4);
ok("対戦に入ってからは、「もう1枚」を引く", A.z().hand.length === h1 + 1, `${h1} → ${A.z().hand.length}`);
B.set({ battle: [ZM], hand: 4 }); await T.run(4);
ok("引くのは1回だけ", A.z().hand.length === h1 + 1, String(A.z().hand.length));

// 裏のCPUの画面：端末に出る物（音・振動・画面の点けたまま・確認の窓）を止める
const { muteBg } = await import("../src/bgMute.js");
const fake = (top) => { const c = [], w = { navigator: { vibrate: () => c.push("vibrate"), wakeLock: {} }, alert: () => c.push("alert"), confirm: () => (c.push("confirm"), true), prompt: () => c.push("prompt"), Audio: 1, AudioContext: 1, webkitAudioContext: 1, Notification: 1 }; w.top = top || w; return { w, c }; };
const bg = fake({}), fr = fake();
ok("裏の画面で止まる", muteBg(bg.w)); bg.w.navigator.vibrate(200); bg.w.alert("x"); bg.w.confirm("x"); bg.w.prompt("x");
ok("裏の画面は、振動・確認の窓を出さない", !bg.c.length, bg.c.join());
ok("裏の画面は、音・点けたまま・お知らせを使えない", !bg.w.navigator.wakeLock && !bg.w.Audio && !bg.w.AudioContext && !bg.w.webkitAudioContext && !bg.w.Notification);
ok("表の画面はそのまま", !muteBg(fr.w) && fr.w.navigator.wakeLock && fr.w.Audio === 1);
ok("裏の画面は必ずここを通る", /muteBg\(\)/.test(fs.readFileSync(`${ROOT}/src/CpuHost.jsx`, "utf8")));
// 裏の画面から、いちばん外の画面の中身（document）に物を足す書き方がない
const bad = ["SoloPlay.jsx", "CpuHost.jsx", "cards.jsx", "FieldPop.jsx", "askBox.jsx", "rotate.js"].flatMap((f) => fs.readFileSync(`${ROOT}/src/${f}`, "utf8").split("\n").map((l, i) => [f, i + 1, l]).filter(([, , l]) => /(?:window|self)\.(?:top|parent)\.document|createPortal\([^)]*top\./.test(l))).map((x) => x.slice(0, 2).join(":"));
ok("裏の画面から、外の画面に直に描かない", !bad.length, bad.join());
console.log(ng ? `NG ${ng}` : "page-split ALL OK");
process.exit(ng ? 1 : 0);
