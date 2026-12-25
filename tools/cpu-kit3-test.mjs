// 逆転龍神ループ（src/cpuKit3.js・スイッチ gy）：始められる形・先に使うカード・1周の選び方・手放さない札。最後に、選び方だけで盤面をまねて回す
import { GY, GY_ATK, gyDeck, gyReady, gyPlan, gyNext, gyModes, gyFight, gyPut, gyBreak, gyCastle, gyMill, gyWant, gyHold } from "../src/cpuKit3.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };
const { hwm: W, hib: H, ken: K, be: B } = GY;
const st = (o) => ({ hand: [], grave: [], battle: [], up: [], down: 3, mana: [], deck: 25, osh: 5, canAtk: true, fin: true, left: 0, hibW: 0, ...o });
ok(gyDeck([W, H, K, B, "x"]) && !gyDeck([W, H, K]), "部品4種の入ったデッキだけが対象");
ok(gyReady(st({ battle: [W, W], grave: [H], hand: [K] })), "2体＋ヒバナで始められる");
ok(gyReady(st({ battle: [W, H], grave: [H, B], hand: [K] })), "1体でも、ヒバナ2枚とブラック・エクスプロードで始められる");
ok(!gyReady(st({ battle: [W], grave: [H, B], hand: [K] })), "1体とヒバナ1枚では、相手のシールドが減らないので始めない");
ok(!gyReady(st({ battle: [W, H], grave: [H], hand: [K], deck: 10 })), "ブラック・エクスプロードを探す山札がない時は始めない");
ok(!gyReady(st({ battle: [W, W], grave: [H], hand: [K], canAtk: false })), "とどめに行けない時は始めない");
ok(gyPlan(st({ battle: [W], hand: [K, H], grave: [H, B], canAtk: false }), 6) === H, "先にヒバナを出せばそろう");
ok(gyPlan(st({ battle: [W], hand: [K, H], grave: [H, B], canAtk: false }), 5) === null, "マナが足りなければ始めない");
ok(gyPlan(st({ battle: [W], hand: [K], grave: [H, H, B] }), 3) === K, "宝魂剣でヒバナを2体出してから攻撃");
ok(gyPlan(st({ battle: [W, H, H], grave: [K, B] }), 0) === GY_ATK && gyPlan(st({ battle: [W, H, H], grave: [K, B], canAtk: false }), 0) === null, "攻撃から始める");
ok(gyNext(st({ battle: [W], grave: [H, H, K] }), [W, W, H, H]) === H, "まずヒバナで宝魂剣を置く");
ok(gyNext(st({ battle: [W], grave: [H, H], up: [K, B] }), [W, W, H]) === W, "次にブラック・エクスプロードをブレイク");
ok(gyBreak(st({ battle: [W], grave: [H, H], up: [K, B], left: 1, hibW: 1 })).n === B && gyBreak(st({ battle: [W, H], up: [K, B], left: 0 })).n === K, "最後のブレイクは宝魂剣");
ok(gyBreak(st({ battle: [W, W], up: [K], left: 1 })).side === "opp", "2体いれば、1つは相手のシールドへ");
ok(gyCastle(st({ up: [K, B] })) === K && gyCastle(st({ up: [B] })) === false && gyCastle(st({ up: [B, "x"], canAtk: false, sick: true })) === "x" && gyCastle(st({ up: [B, "x"], canAtk: false })) === false && gyCastle(st({ up: [K, B, "x"], osh: 0, fin: false })) === "x" && gyCastle(st({ up: [B, "x"], osh: 0, fin: true })) === false, "各ターン1度のブレイク");
ok(gyMill(st({ battle: [W, H] })) && !gyMill(st({ battle: [W, H], grave: [B] })) && !gyMill(st({ battle: [W, H], deck: 4 })), "山札を落とすのは探している時だけ");
ok(gyHold(st({ hand: [K] }), K, "grave") && !gyHold(st({ hand: [K, K] }), K, "mana") && !gyHold(st({ hand: [H] }), H, "grave") && gyWant(st({}), W) > gyWant(st({}), H), "手放さない札・欲しい札");
ok(gyBreak(st({ battle: [W, H], up: [K, B], osh: 0, fin: false })).n === K && gyBreak(st({ battle: [W, H], up: [K, B], osh: 0 })) === null, "シールドを割り切っても攻撃できるクリーチャーがいなければ、もう1周（G・ストライクで止められた時）");
ok(gyModes(st({ battle: [W, H, H], up: [B], blk: 1 })).join() === "1,1" && gyModes(st({ battle: [W, H, H], up: [B] })).join() === "1,2" && !gyReady(st({ battle: [W], hand: [K], osh: 1, blk: 1 })), "相手のブロッカーは、ループの中のバトルで倒す");
// 盤面をまねて回す（1体・ヒバナ2枚・ブラック・エクスプロード）
const drop = (l, n) => { const i = l.indexOf(n); if (i < 0) throw new Error("ない " + n); l.splice(i, 1); };
function run(s) {
  let casts = 0;
  const cast = () => {
    if (++casts > 60) throw new Error("終わらない");
    let wait = [];
    const back = () => { if (s.grave.includes(H)) { drop(s.grave, H); s.battle.push(H); } };
    for (const m of gyModes(s)) {
      if (m === 0) back();
      else if (m === 2) s.osh = Math.max(0, s.osh - 1);
      else { const f = gyFight(s), dead = f[0] === f[1] ? [H, H] : [H]; dead.forEach((x) => { drop(s.battle, x); s.grave.push(x); wait.push(H, ...s.battle.filter((y) => y === W)); }); }
    }
    s.grave.push(K);
    while (wait.length) {
      const n = gyNext(s, wait);
      drop(wait, n);
      const q = { ...s, left: wait.filter((x) => x === W).length, hibW: wait.filter((x) => x === H).length };
      if (n === H) { const c = gyPut(q); if (c) { drop(s.grave, c); s.up.push(c); if (c === B) wait.push(B); } }
      else if (n === B) back();
      else if (n === W) {
        const b = gyBreak(q);
        if (!b) continue;
        if (b.side === "opp") { s.osh = Math.max(0, s.osh - 1); continue; }
        drop(s.up, b.n);
        if (b.n === B) { s.grave.push(B); wait.push(B); } else cast();
      }
    }
  };
  drop(s.hand, K);
  cast();
  return { casts, osh: s.osh };
}
for (const [nm, o] of [["1体・ヒバナ2枚・ブラック・エクスプロード（墓地）", { battle: [W, H], grave: [H, B], hand: [K] }], ["1体・ブラック・エクスプロード（シールド）", { battle: [W, H], grave: [H], up: [B], hand: [K] }], ["2体・ヒバナ1枚", { battle: [W, W], grave: [H], hand: [K] }]]) {
  let r; try { r = run(st(o)); } catch (e) { r = { osh: 9, casts: String(e.message) }; }
  ok(r.osh === 0, `${nm}：相手のシールド5→${r.osh}（宝魂剣${r.casts}回）`);
}
console.log(ng ? `NG ${ng}` : "全部OK");
process.exit(ng ? 1 : 0);
