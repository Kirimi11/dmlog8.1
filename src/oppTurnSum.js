// 相手のターンのまとめ（12-26）：自分の番の始めに、相手がそのターンにした事を、大事な順に数行で出す。
// 使うのは、もう自分に見えている物だけ：相手から届いた操作の記録（見えないカードの名前は、相手の画面で消してから届く）と、自分の盤面の前後。
// CPUの考え（「CPUの計画」など。手札の中身が書いてある）は、数えないし、全部の一覧にも出さない
const END = /^相手のターンの終わり/, START = /^\d+ターン目へ/, DONE = /^\d+ターン目を終了/;
const HIDE = /^(?:CPU|相手の処理：|相手のターンの終わり|\d+ターン目)|飛ばす）?$|^宣言：|の効果を解決（|^《[^》]+》で相手のクリーチャーを攻撃$/;
// 12-26：CPU対戦のログ。対戦の間は、CPUの考えのうち、まだ見えていないカードの名前が分かる行（計画・判断・コンボ・手読みなど）を出さない。
// 名前が出てもよいのは、場のカードの攻撃・ブロックと、処理を止めた知らせだけ。勝ち負けが決まったら全部出す
export const cpuSecret = (l) => /^CPU/.test(l) && /《/.test(l) && !/^CPU（AI）：《[^》]+》(?:で攻撃する|は攻撃しない|でブロック)|^CPU：《[^》]+》(?:の処理を進められない|が同じこと|の処理が終わらない|を代わりのコストで使う)/.test(l);
const uniq = (l) => { const m = new Map(); l.forEach((n) => m.set(n, (m.get(n) || 0) + 1)); return [...m]; };
const face = (n) => String(n).split("／")[0], spellFace = (n) => String(n).split("／").pop(); // ツインパクト：出した時は上の面、唱えた時は下の面の名前
// 名前を3つまで並べる
const names = (l) => { const u = uniq(l); return u.slice(0, 3).map(([n, k]) => `《${n}》${k > 1 ? `×${k}` : ""}`).join("") + (u.length > 3 ? `など${l.length}枚` : ""); };
// 相手のいちばん新しいターンの記録だけを取り出す（追加ターンが続いた時は、その分も）
export function lastTurnLog(log) {
  const L = (log || []).map((e) => String((e && e.l) || ""));
  let s = -1, e = L.length;
  for (let i = L.length - 1; i >= 0; i--) if (START.test(L[i])) { s = i; break; }
  if (s < 0) return [];
  for (let i = s - 1; i >= 0 && !END.test(L[i]); i--) if (START.test(L[i])) s = i;
  for (let i = L.length - 1; i > s; i--) if (DONE.test(L[i])) { e = i; break; }
  return L.slice(s + 1, e);
}
// 自分の記録から、番を渡した時の盤面と、次の番が始まる前の盤面を取り出す
export function mySpan(entries, idx) {
  const es = (entries || []).slice(0, (idx ?? (entries || []).length - 1) + 1);
  let b = es.length - 1;
  while (b > 0 && !START.test(String(es[b].label))) b--;
  const to = b > 0 ? b - 1 : es.length - 1; // まだ番が始まっていなければ、いまの盤面まで
  let a = to;
  while (a >= 0 && !DONE.test(String(es[a].label)) && !START.test(String(es[a].label))) a--;
  if (a < 0) a = 0; // 後攻の1ターン目の前（ゲーム開始の盤面から）
  if (!es[a] || START.test(String(es[a].label))) return null;
  return { a: es[a].st, b: es[to].st, labels: es.slice(a + 1, to + 1).map((e) => String(e.label)) };
}
const zoneOf = (s, id) => Object.keys(s.z).find((k) => s.z[k].includes(id));
const under = (s, id) => Object.values(s.cards).some((c) => (c.under || []).includes(id));
function losses(sp) {
  const out = [];
  if (!sp || !sp.a || !sp.b) return { out, sh: 0, left: null };
  const { a, b, labels } = sp, by = {};
  for (const id of a.z.battle) {
    if (b.z.battle.includes(id) || under(b, id)) continue;
    const z = zoneOf(b, id), n = a.cards[id].n;
    const k = z === "hand" ? "手札に戻された" : z === "mana" ? "マナに置かれた" : z === "deck" ? "山札に戻された" : z === "shield" ? "シールドに置かれた" : labels.some((l) => l.includes(`《${n}》`) && /破壊/.test(l)) ? "破壊された" : "場を離れた";
    (by[k] || (by[k] = [])).push(face(n));
  }
  for (const [k, l] of Object.entries(by)) out.push({ k: "lost", t: `あなたの${names(l)}が${k}`, w: k === "破壊された" ? 100 : 98 });
  const dis = a.z.hand.filter((id) => b.z.grave.includes(id) && labels.some((l) => l.includes(`《${a.cards[id].n}》`) && /捨て|手札から墓地/.test(l)));
  if (dis.length) out.push({ k: "disc", t: `手札を${dis.length}枚捨てた：${names(dis.map((id) => face(a.cards[id].n)))}`, w: 92 });
  return { out, sh: a.z.shield.length - b.z.shield.length, left: b.z.shield.length };
}
// spellOf(名前)：呪文か（分からなければ false）
export function oppTurnSum({ log, entries, idx, spellOf = () => false }) {
  const L = lastTurnLog(log), all = [];
  const put = [], cast = [], atk = [], lost = [];
  let draw = 0, mana = 0, shield = 0;
  const own = (s) => !/^相手/.test(s);
  for (const l of L) {
    if (HIDE.test(l)) continue;
    const y = l.replace(/相手/g, "あなた");
    if (all[all.length - 1] !== y && !/^あなたのシールドを\d+枚ブレイク$/.test(y)) all.push(y);
    let m;
    if ((m = l.match(/^(?:[^《》：]*：)?《([^》]+)》を(?:(?:[^《》]|《[^》]*》)*?で)?(使う|唱える|コストを支払わずに(?:召喚|唱える)|召喚)/))) {
      if (!/かわりに(?:マナ|墓地|手札|山札)/.test(l)) /唱える/.test(m[2]) || spellOf(m[1]) ? cast.push(spellFace(m[1])) : put.push(face(m[1]));
    } else if ((m = l.match(/((?:《[^》]+》)+)を[^《》]*からバトルゾーンへ/)) && own(l)) (m[1].match(/《([^》]+)》/g) || []).forEach((x) => put.push(face(x.slice(1, -1))));
    else if (own(l) && (m = l.match(/《([^》]+)》を[^《》]*支払わないで唱える/))) cast.push(spellFace(m[1]));
    else if (own(l) && (m = l.match(/《([^》]+)》を出す(?:。|$)/))) put.push(face(m[1]));
    else if ((m = l.match(/^《([^》]+)》で相手(?:プレイヤー|の《[^》]+》|のシールド)?を?攻撃/))) atk.push(face(m[1]));
    if ((m = l.match(/^バトル：《([^》]+)》は破壊された/)) || (m = l.match(/→ ?《([^》]+)》が破壊$/))) /残り、?かわりに|とどまる/.test(l) || lost.push(face(m[1]));
    if ((m = l.match(/カードを(\d+)枚引く/))) draw += +m[1];
    if ((m = l.match(/山札の上から(\d+)枚を(マナ|シールド)/))) m[2] === "マナ" ? (mana += +m[1]) : (shield += +m[1]);
  }
  const { out, sh, left } = losses(mySpan(entries, idx));
  const brk = sh > 0 ? `シールドが${sh}枚減った（残り${left}枚）` : "";
  if (atk.length) out.push({ k: "atk", t: `${brk ? `${brk}：` : ""}${names(atk)}が攻撃`, w: brk ? 95 : 85 });
  else if (brk) out.push({ k: "atk", t: brk, w: 95 });
  if (put.length) out.push({ k: "put", t: `${names(put)}を出した`, w: 80 });
  if (cast.length) out.push({ k: "cast", t: `${names(cast)}を唱えた`, w: 78 });
  if (lost.length) out.push({ k: "olost", t: `相手の${names(lost)}が破壊された`, w: 60 });
  const inc = [draw ? `カードを${draw}枚引いた` : "", mana ? `マナを${mana}枚増やした` : "", shield ? `シールドを${shield}枚増やした` : ""].filter(Boolean);
  if (inc.length) out.push({ k: "inc", t: `効果で${inc.join("・")}`, w: 40 });
  return { lines: out.sort((x, y) => y.w - x.w), all };
}
