// 12-26：お互いに「引く」など、1人ずつ順に処理する物（114.2a）は、ターンの人が先。先に山札が0枚になった人だけが負ける
import { F } from "./lib.mjs";
const X = (n, s) => Array.from({ length: n }, () => s), CN = "サイバー・N・ワールド";
const R = (x) => (x.r = [x.A.S().vsResultRef, x.B.S().vsResultRef]);
const lose = (a, b, x) => (console.log(JSON.stringify(x.r.map((q) => q.current && [q.current.win, !!q.current.draw, q.current.reason]))), x.r[0].current && !x.r[0].current.win && !x.r[0].current.draw && x.r[1].current && x.r[1].current.win);
export default [
  { q: 1, t: "N・ワールド：お互いに5枚で0枚になる→出したターンの人だけが負け", A: { hand: [CN], deck: 5 }, B: { deck: 5 }, go: ["put サイバー・N", R, "wait 6"], end: lose, v: 1 },
  { q: 2, t: "N・ワールド：相手のターンに出しても、ターンの人が負け", A: { deck: 5 }, B: { hand: [CN], deck: 5 }, go: [R, (x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: {} }]), "wait 6"], b: ["サイバー"], end: lose, v: 1 },
];
