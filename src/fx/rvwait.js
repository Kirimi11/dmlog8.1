// 担当 rvwait（ユーザーの依頼 2026-12-21「相手の回収カードの確認も処理中とみなして確認終わるまで処理進めないようにして」）
// 対戦で相手に見せたカード（条件つきで手札に加えるカード・山札から表向きにしたカード）の「確認した」の画面を、処理中として扱う。
// ・見せられた側：自分が「確認した」を押すまで、自分の効果の続き・次の行動（召喚・攻撃・ターン終了など）をしない
// ・見せた側（CPU も）：相手が「確認した」を押す（相手の盤面の rvs＝確認した番号が届く）まで、効果の続き・次の行動をしない
// 相手が古い画面（rvs を送らない）なら待たない。返事が来ないときは maxMs（5分）で待つのをやめる。テストは tools/rvwait-test.mjs。

// 確認の画面に出すカードの名前（SoloPlay の確認の画面と同じ決め方）
export const rvNames = (rv, lk) => (rv ? (rv.hand ? rv.names : lk || rv.names) || [] : []);

// 相手の盤面（snap）に、自分がまだ確認していない公開があるか（seen：自分が確認した番号）
export const rvUnseen = (snap, seen) => !!(snap && snap.rv && snap.rv.k && snap.rv.k !== seen && rvNames(snap.rv, snap.lk).length > 0);

// いま待つべき公開の印：""（待たない）／"rvo:番号"（相手が見せたカードを自分が確認する）／"rvm:番号"（自分が見せたカードを相手が確認する）
// mine：自分の盤面の rv、opp：相手の盤面（rv・lk・rvs）、seen：自分が確認した番号、now：いまの時刻、maxMs：待つ長さの上限
export function rvHoldOf({ mine, opp, seen, now = Date.now(), maxMs = 5 * 60 * 1000 }) {
  if (rvUnseen(opp, seen)) return `rvo:${opp.rv.k}`;
  // ユーザーの依頼 12-23：見せた側が待つのは「回収したカードを見せるだけ」（手札に加えるカード：rv.hand）の時だけ。
  // 山札の上を表向きにして、その結果で処理が続くもの（キング・ザ・スロットン7 など）は待たずに処理し、相手の確認の画面に結果を出す（rvWhere・rvLog）
  if (mine && mine.k && mine.hand && Array.isArray(mine.names) && mine.names.length && opp && typeof opp.rvs === "number" && opp.rvs < mine.k && now - mine.k < maxMs) return `rvm:${mine.k}`;
  return "";
}

// 待っている手順（oppwait）の印が、この公開のものか
export const isRvKey = (sq) => /^rv[om]:/.test(String(sq || ""));

// 山札の公開の結果：見せたカードがいま相手（見せた側）のどこにあるか。snap は見せた側の盤面。見えない所（手札・山札）は "hidden"
const ZN = { battle: "バトルゾーン", mana: "マナゾーン", grave: "墓地", shield: "シールド", lk: "表向きのまま" };
export function rvWhere(names, snap) {
  if (!snap || !Array.isArray(names)) return [];
  const pool = {
    lk: [...(snap.lk || [])],
    battle: (snap.battle || []).map((b) => b && b.n).filter(Boolean),
    mana: (snap.mana || []).map((m) => m && m.n).filter(Boolean),
    grave: [...(snap.grave || [])],
    shield: (snap.shield || []).filter(Boolean),
  };
  return names.map((n) => {
    for (const z of ["lk", "battle", "mana", "grave", "shield"]) {
      const i = pool[z].lastIndexOf(n);
      if (i >= 0) { pool[z].splice(i, 1); return { n, z, at: ZN[z] }; }
    }
    return { n, z: "hidden", at: "手札か山札（見えない所）" };
  });
}
// 公開した後に見せた側がした処理（盤面の log のうち、公開した時刻 rv.k より後のもの）
export const rvLog = (snap) => (snap && snap.rv && Array.isArray(snap.log) ? snap.log.filter((e) => e && e.at && e.at >= snap.rv.k && e.l).map((e) => e.l).slice(-6) : []);
