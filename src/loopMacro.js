// 1周の手順を覚えて、本物の処理でもう1度進めるための部品（12-25）。ここは判定だけで、進めるのは SoloPlay.jsx の macStep、画面は LoopMacroUI.jsx
// 使う所：①この対戦で証明ずみのループをすぐ行う ②保存したループを1周だけ自動で進めて証明する ③途中まで進める ④証明できない1周（疑似ループ）を「マクロ」として1周ずつ進める ⑤1周ずつ続けて回す
// 手順（op）：{ k, n（通し番号）, turn, free（アンタップのマナ）, cr（場のアンタップの数）, src（処理中の効果のカード）, fk（効果の見分け）, …種類ごとの中身 }
//   use（使う）pay（支払い）evo（進化元）alt0／alt（代わりのコスト）hyp（ハイパー化）trig（S・トリガーなどの宣言）res（待機から処理）disc（破棄）
//   do（選んで決定）next（する・しない・選んだモード）num（数字）atk（攻撃）uatk（革命チェンジ・侵略など）brk（ブレイクするシールド）pass（攻撃を通す）tap（タップ）stop（効果をやめる）
// カードは { id, n（名前）, z（その時のゾーン）, t（タップ） } で覚え、同じカード→同じ名前の順に探す
export const ZN2 = { hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", grave: "墓地", shield: "シールド", hyper: "超次元ゾーン", gr: "超GRゾーン", deck: "山札", look: "見ているカード" };
export const MAC_MAX = 4000; // 覚えておく手順の上限
export const LAP_MAX = 300; // 1周の手順の上限（これより長い1周は、自動では進めない）
// めくった・見たカードから選ぶ所：毎回中身がちがうので、マクロでは必ず止めて本人が選ぶ
export const RANDOM_ZONES = new Set(["look", "deck", "gr"]);

export const zoneIn = (s, id) => Object.keys((s && s.z) || {}).find((k) => Array.isArray(s.z[k]) && s.z[k].includes(id)) || null;
const undN = (s, id) => (((s.cards[id] || {}).under) || []).map((x) => (s.cards[x] || {}).n || "").sort();
export function refOf(s, id) {
  const c = s && s.cards && s.cards[id];
  if (!c) return null;
  const z = zoneIn(s, id);
  return { id, n: String(c.n || ""), z, t: !!c.tap, ...(z === "battle" ? { u: undN(s, id), ...(c.hy ? { hy: 1 } : {}), ...(s.atk && s.atk.id != null ? { at: s.atk.id === id ? 1 : 0 } : {}) } : {}) }; // u：下にあるカードの名前（12-28。同じ名前が2体いる時、役割で見分ける）
}
// 覚えたカードを、いまの盤面から探す。cands：選べるカードの一覧（なければ、その時と同じゾーン）。見つからなければ null
// role：下にあるカードで見分ける（12-28。《創世竜 Drache der'Zen》が2体いるループで、下にカードがない方を手札に戻していた）。下のカードの並びがいちばん近い物だけに絞ってから探す
export const LONE = -1; // role の時：覚えた時は下にカードがあったのに、いまはどれの下にもない
const near = (u, v) => (u.join("|") === v.join("|") ? 3 : !u.length !== !v.length ? 0 : u.length && Object.entries(count(u)).every(([n, k]) => v.filter((x) => x === n).length >= k) ? 2 : 1);
export function findRef(s, r, used = [], cands = null, role = false) {
  if (!r || !s) return null;
  const ok = (i) => s.cards[i] && s.cards[i].n === r.n && !used.includes(i);
  if (r.b) { // 手順書（cpuBook.js）の #番号：1度結びつけたカードをずっと使う。ほかの番号のカードは、ほかにない時だけ
    const h = r.b[r.id], z = cands || s.z[r.z] || [];
    if (h != null && s.cards[h] && !used.includes(h) && z.includes(h)) return h;
    if (r.n === "*") { // どのカードでもよい所：手順の部品ではない物から、向きの合う物を
      const q = new Set(Object.values(r.b)), a = z.filter((i) => s.cards[i] && !used.includes(i) && !q.has(i)), c = a.filter((i) => !r.b.own.has(s.cards[i].n)), g = c.length ? c : a, y = g.find((i) => !!s.cards[i].tap === !!r.t) || g[0];
      return y == null ? null : (r.b[r.id] = y);
    }
    const o = new Set(Object.values(r.b)), l = z.filter((i) => ok(i) && !o.has(i)), got = findRef(s, { ...r, b: null, id: null }, used, l.length ? l : z.slice(), role);
    if (got != null && got !== LONE) r.b[r.id] = got;
    return got;
  }
  let list = (cands || s.z[r.z] || []).filter(ok);
  if (role && r.u && r.z === "battle" && list.length) {
    const p = list.map((i) => near(r.u, undN(s, i))), m = Math.max(...p);
    if (!m && r.u.length) return LONE;
    list = list.filter((_, k) => p[k] === m);
  }
  if (r.z === "battle" && list.some((i) => !!s.cards[i].hy !== !!r.hy)) { const l = list.filter((i) => !!s.cards[i].hy === !!r.hy); if (l.length) list = l; } // 12-28：同じ名前が2体いる時は、ハイパーモードかどうかでも見分ける（《完璧妖精サエポヨX》）
  if (r.at != null && r.z === "battle" && s.atk && list.some((i) => (s.atk.id === i ? 1 : 0) !== r.at)) { const l = list.filter((i) => (s.atk.id === i ? 1 : 0) === r.at); if (l.length) list = l; } // 12-28：同じ名前が2体いて、交代で攻撃するループ（《ラッシュ“ATK”ワイルド》）：いま攻撃している方かどうかで見分ける
  if (list.includes(r.id) && !!s.cards[r.id].tap === r.t) return r.id;
  const same = list.find((i) => !!s.cards[i].tap === r.t);
  return same != null ? same : list.includes(r.id) ? r.id : list.length ? list[0] : null;
}
export function findRefs(s, refs, cands = null, role = false) {
  const out = [];
  for (const r of refs || []) { const id = findRef(s, r, out, cands, role); if (id == null) return null; if (id === LONE) return LONE; out.push(id); }
  return out;
}

const HIDDEN = new Set(["tap"]);
// 1周の中で、攻撃やTT能力に使う前に、効果でアンタップしている場のカードの名前（12-28。《ボルシャック・デンジャラス・ドラゴン》の攻撃で起きる《ポップ・ルビン》）
// labs：操作のログ { q, label }。選ぶ相手が1体だけの時は自動で進んで手順に残らないので、ログの「《名前》をアンタップ」で見る
export function wakeFirst(ops, labs) {
  const use = {}, wake = {};
  (ops || []).forEach((o) => (o.k === "atk" || o.k === "tap" || o.k === "hyp" || isTT(o) ? [o.ref] : o.k === "pay" || o.k === "alt" ? o.refs || [] : []).forEach((r) => r && r.z === "battle" && use[r.n] == null && (use[r.n] = o.q)));
  (labs || []).forEach((x) => { const t = String(x.label || ""), m = /^効果：((?:《[^》]+》、?)+)をアンタップ/.exec(t); if (m) for (const y of m[1].matchAll(/《([^》]+)》/g)) if (wake[y[1]] == null) wake[y[1]] = x.q; });
  return new Set(Object.keys(wake).filter((n) => use[n] != null && wake[n] <= use[n]));
}
const isTT = (o) => o.k === "fact" && /^tt/.test(String(o.ak || ""));
export const lapOps = (ops, a, b) => (ops || []).filter((o) => o.n > a && o.n <= b);
// 自動で進められる1周か：カードの処理と結びつかない手の操作（動かすなど）が入っていると進められない
export const lapBad = (ops) => !ops || !ops.length || ops.length > LAP_MAX || ops.some((o) => o.k === "hand");

const refsIn = (o) => [o.ref, o.src, ...(o.refs || []), ...(o.sel || [])].filter((r) => r && r.id != null && r.n);
const count = (l) => l.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
// その1周に要る物：始めの盤面 s0（1周の前）で、手順に出てくるカードがどこにあったか・アンタップのマナが何枚要ったか・ターンに1回の印
export function lapParts(ops, s0, wake) {
  const seen = new Set(), p = { hand: [], battle: [], grave: [], hyper: [], mana: [], shield: 0, free: 0, deck: 0 };
  if (!s0) return p;
  const add = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    const z = zoneIn(s0, id), c = s0.cards[id];
    if (z === "battle") return void p.battle.push({ n: c.n, u: (c.under || []).map((u) => (s0.cards[u] || {}).n).filter(Boolean).sort(), t: !!c.tap, id });
    if (z === "hand" || z === "grave" || z === "hyper") return void p[z].push(c.n);
    if (z === "mana") return; // マナは枚数だけ（どのマナを使うかは支払いの時に決まる）
    if (z) return;
    const host = s0.z.battle.find((b) => ((s0.cards[b] || {}).under || []).includes(id)); // 下にあったカード：上のカードごと要る
    if (host != null) add(host);
  };
  (ops || []).forEach((o) => {
    if (o.k === "loop") { // はさんだループに要るカードのうち、始めの盤面にある分
      const q = (o.L || {}).parts || {}, used = new Set();
      for (const z of ["hand", "grave", "hyper"]) (q[z] || []).forEach((n) => { const i = (s0.z[z] || []).find((x) => !used.has(x) && s0.cards[x] && s0.cards[x].n === n); if (i != null) used.add(i), add(i); });
      return (q.battle || []).forEach((b) => { const i = s0.z.battle.find((x) => !used.has(x) && s0.cards[x] && s0.cards[x].n === b.n); if (i != null) used.add(i), add(i); });
    }
    if (o.k === "res" || o.k === "disc") return o.src && add(o.src.id);
    if (o.any || o.whole) return o.src && add(o.src.id); // どのカードでもよい所（手札を1枚捨てるなど）：選んだカードは要る物に数えない
    refsIn(o).forEach((r) => (r.z === "mana" && o.k !== "pay" && o.k !== "tap" && zoneIn(s0, r.id) === "mana" ? seen.has(`m${r.id}`) || (seen.add(`m${r.id}`), p.mana.push(r.n)) /* 12-28：同じマナを何度アンタップしても、要るのは1枚（「6枚ない」と出てループを始められなかった） */ : add(r.id)));
  });
  p.battle.forEach((b) => wake && wake.has(b.n) && (b.t = true)); // 使う前にアンタップするカードは、始めにタップしていてもよい
  const un = s0.z.mana.filter((m) => s0.cards[m] && !s0.cards[m].tap).length;
  p.free = Math.max(0, un - Math.min(un, ...(ops || []).map((o) => (o.free == null ? un : o.free)), ...(ops || []).map((o) => (o.k === "pay" && o.free != null ? o.free - (o.refs || []).length : un))));
  p.deck = (ops || []).some((o) => o.rnd) ? 1 : 0;
  return p;
}
// 山札の条件（12-28 ユーザー「初期盤面は山札が固定されている時などもある」）。dk：{ at:[{ i（上から何枚目。0から）, n }], in:[名前], min（要る枚数）}、kd：本人が中身を知っている山札のカード（Set）
// 本人が知らない並びは「分かっていない」とだけ出す（裏で分かっている中身を使わない）
export function deckMiss(dk, s, kd) {
  if (!dk) return [];
  const out = [], D = s.z.deck || [], nm = (i) => (s.cards[i] || {}).n;
  if (dk.min && D.length < dk.min) out.push(`山札が${dk.min - D.length}枚足りない`);
  (dk.at || []).forEach((x) => { const id = D[x.i]; if (id == null) return out.push(`山札の上から${x.i + 1}枚目がない`); if (!kd || !kd.has(id)) out.push(`山札の上から${x.i + 1}枚目が《${x.n}》と分かっていない`); else if (nm(id) !== x.n) out.push(`山札の上から${x.i + 1}枚目が《${x.n}》ではない`); });
  // 山札にあるかは本人にも分からないことがある。見えている所に全部ある時だけ、ないと言える
  (dk.in || []).forEach((n) => { const all = Object.values(s.cards).filter((c) => c && c.n === n).length, see = ["hand", "grave", "mana", "battle", "hyper"].flatMap((z) => (s.z[z] || []).flatMap((i) => [i, ...((s.cards[i] || {}).under || [])])).filter((i) => nm(i) === n).length; if (see >= all) out.push(`山札に《${n}》がない`); });
  return out;
}
export const deckText = (dk) => (!dk ? [] : [...(dk.at || []).map((x) => `上から${x.i + 1}枚目が《${x.n}》`), ...(dk.in || []).map((n) => `《${n}》がある（順番は問わない）`), ...(dk.min ? [`${dk.min}枚以上`] : [])]);
// いまの盤面 s に、要る物がそろっているか → 足りない物の文の配列（空ならそろっている）
export function missParts(p, s, kd) {
  const out = [];
  if (!p || !s) return ["手順がありません"];
  const nameOf = (i) => (s.cards[i] || {}).n;
  for (const z of ["hand", "grave", "hyper", "mana"]) {
    const have = count(s.z[z].map(nameOf));
    Object.entries(count(p[z] || [])).forEach(([n, k]) => (have[n] || 0) < k && out.push(`${ZN2[z]}に《${n}》が${k > 1 ? `${k}枚` : ""}ない`));
  }
  const used = [];
  for (const b of [...(p.battle || [])].sort((x, y) => y.u.length - x.u.length)) {
    const same = s.z.battle.filter((i) => !used.includes(i) && nameOf(i) === b.n && s.cards[i].up !== false);
    const fit = same.filter((i) => { const h = count(((s.cards[i].under) || []).map(nameOf)); return Object.entries(count(b.u)).every(([n, k]) => (h[n] || 0) >= k); });
    const go = fit.find((i) => b.t || !s.cards[i].tap);
    if (go != null) { used.push(go); continue; }
    out.push(!same.length ? `バトルゾーンに《${b.n}》がない` : !fit.length ? `《${b.n}》の下に${[...new Set(b.u)].map((n) => `《${n}》`).join("")}がそろっていない` : `《${b.n}》がタップしている`);
  }
  out.push(...deckMiss(p.dk, s, kd));
  const un = s.z.mana.filter((m) => s.cards[m] && !s.cards[m].tap).length;
  if (un < (p.free || 0)) out.push(`アンタップしているマナが${p.free - un}枚足りない`);
  return out;
}

// ── 向き（タップ・アンタップ）のちがい ──
// 1周の手順で、場のカードの向きを使っている名前（攻撃・タップ・支払い）と、向きを条件に読む効果があるか
const TAP_TXT = /タップ|攻撃/;
export function tapUse(ops) {
  const names = new Set();
  let reads = false;
  (ops || []).forEach((o) => {
    if (o.k === "atk" || o.k === "tap" || o.k === "hyp" || isTT(o)) refsIn(o).forEach((r) => names.add(r.n));
    if (o.k === "pay" || o.k === "alt") (o.refs || []).forEach((r) => r.z === "battle" && names.add(r.n));
    if (o.tapf && !/\|untap\|/.test(o.sl || "")) reads = true; // 「タップしている〜を選ぶ」など
    if (o.zb && TAP_TXT.test(o.sg || "")) (o.refs || []).forEach((r) => names.add(r.n));
  });
  return { names, reads };
}
const tapMap = (s) => { const m = {}; s.z.battle.forEach((i) => { const c = s.cards[i]; if (!c) return; const k = `${c.n}|${(c.under || []).length}`; m[k] = m[k] || { n: c.n, un: 0, all: 0 }; m[k].all++; if (!c.tap) m[k].un++; }); return m; };
// 1周の前 s0 と後 s1 の、場の向きのちがい：{ need：[1周ごとに減って、手順に要る名前]、free：[減るが手順に関係しない名前]、left：あと何周 }
export function tapDiff(s0, s1, ops, wake) {
  const A = tapMap(s0), B = tapMap(s1), U = tapUse(ops), need = [], free = [];
  (wake || []).forEach((n) => U.names.delete(n)); // 使う前に自分たちで起こす
  let left = null;
  for (const k of Object.keys(A)) {
    const b = B[k] || { un: 0 }, d = A[k].un - b.un;
    if (d <= 0) continue;
    if (U.reads || U.names.has(A[k].n)) { need.push({ n: A[k].n, d }); const l = Math.floor(b.un / d); left = left == null ? l : Math.min(left, l); }
    else free.push({ k, n: A[k].n, d });
  }
  return { need, free, left };
}
// 省いた m 周分、関係しないカードの向きも実際と同じにする（1周ごとに d 枚ずつタップしていく。s をそのまま書きかえる）
export function tapFree(s, free, m) {
  (free || []).forEach((f) => { let k = f.d * m; for (const i of s.z.battle) { const c = s.cards[i]; if (k <= 0) break; if (c && !c.tap && `${c.n}|${(c.under || []).length}` === f.k) (s.cards[i] = { ...c, tap: true }), k--; } });
}

// ── 相手に関わる1周か ──
// 相手の手札を捨てさせる・相手のシールドに触る・相手に選ばせるなど、相手側の「かわりに」「〜た時」が起きうる効果：かけ算でまとめず、1回ずつ行う
export function actKind(m) {
  if (!m || m.t !== "act") return "";
  const js = m.steps ? JSON.stringify(m.steps) : "", to = String(m.to || "");
  if ((m.zone === "hand" && to !== "hand") || /"from":"hand"/.test(js) || /手札[^。]*捨て/.test(m.text || "")) return "hand";
  if (m.zone === "shield" || /"from":"shield"/.test(js) || /ブレイク|シールド/.test(m.text || "")) return "shield";
  if (m.who === "opp" || m.special === "h3" || m.special === "c7") return "ask";
  if (m.zone === "battle" && ["grave", "hand", "mana", "deck", "shield"].includes(to)) return "leave";
  return "";
}
// 相手の手札を捨てさせるだけの効果か（相手の手札が0枚なら、それ以上くり返しても何も起きない）
export const onlyDiscard = (steps) => { const l = (steps || []).filter((y) => y && !["finish", "note"].includes(y.k)); return l.length > 0 && l.every((y) => (y.k === "oact" || y.k === "opp") && actKind({ ...y, t: "act" }) === "hand"); };
export const hasDiscard = (acts) => (acts || []).some((m) => actKind(m) === "hand");
// 相手のカードを指して選ぶ1周か（tgt）・相手のシールドを選んでブレイクする1周か（brk）：結果だけを足せないので、1周ずつ本物で回す
export const tgtOf = (ops) => { const l = (ops || []).filter((o) => o.k === "do" && /^oact\|/.test(o.sl || "") && (o.oi || []).length); const sh = (ops || []).some((o) => o.osh && o.osh.g); /* 見たシールドを墓地へ（《堕呪 ウキドゥ》） */ return { tgt: !!l.length || sh, brk: sh || l.some((o) => /\|shield$/.test(o.sl)) }; };
// 相手の手札を捨てさせる・相手のシールドをブレイクする手順がある効果か（1周ごとに済ませる。後にためない）
export const oneStep = (steps) => (steps || []).some((x) => /^o/.test(x.k || "") && ((x.zone === "hand" && x.to !== "hand") || x.zone === "shield" || x.brk));
// 攻撃を使う1周か
export const isAtkLap = (ops) => (ops || []).some((o) => o.k === "atk");

// 相手のカードで、1周のじゃまになりうるもの（使えない・出せない・かわりに・能力を無視）。証明した時にはなかった名前だけ → 名前の配列
const HINDER = /(?:相手|プレイヤー|誰も)[^。\n]{0,60}(?:できない|無視)|かわりに|コストを?[^。\n]{0,12}多く|相手のクリーチャーが(?:出|バトルゾーンに)[^。\n]{0,24}(?:時|する)/;
const SELF_LEAVE = /この(?:クリーチャー|エレメント|カード|タマシード)が[^。]{0,40}(?:捨てられる|離れる|破壊される|負ける)時/; // 自分が離れる・捨てられる時の「かわりに」は、じゃまをしない（バイケンなど）
export function hinder(before, now, textOf) {
  const old = count(before || []), out = [];
  Object.entries(count(now || [])).forEach(([n, k]) => { if (k > (old[n] || 0) && String(textOf(n) || "").normalize("NFKC").split(/[。\n]/).some((l) => HINDER.test(l) && !SELF_LEAVE.test(l))) out.push(n); });
  return out;
}

// ── 手順の表示 ──
const nm = (l) => (l || []).map((r) => `《${r.n}》`).join("");
export function opText(o) {
  const e = o.src ? `《${o.src.n}》の効果：` : "";
  switch (o.k) {
    case "use": return `${nm([o.ref])}を${o.mode === "spell" ? "唱える" : "出す"}`;
    case "atk": return `${nm([o.ref])}で${o.target === "player" ? "相手プレイヤー" : o.tn ? `相手の《${o.tn}》` : "クリーチャー"}を攻撃する`;
    case "uatk": return `${nm([o.ref])}を攻撃中に使う`;
    case "pass": return "攻撃を通す";
    case "alt": return `代わりのコスト：${nm(o.refs)}`;
    case "evo": return (o.refs || []).length ? `進化元：${nm(o.refs)}` : "重ねずに出す";
    case "hyp": return `${nm([o.ref])}をハイパー化する`;
    case "trig": return (o.on || []).length ? `宣言：${o.on.map((x) => `《${x.n}》`).join("")}` : "S・トリガーなどを使わない";
    case "do": return `${e}${(o.names || []).filter(Boolean).length ? o.names.filter(Boolean).map((n) => `《${n}》`).join("") + "を選ぶ" : (o.refs || []).length === 0 && o.ids0 ? "何も選ばない" : "処理する"}`;
    case "next": return `${e}${o.skip ? "使わない" : "進める"}`;
    case "loop": return `ループ「${(o.L || {}).name || ""}」を行う`;
    case "num": return `${e}数字「${o.v}」`;
    case "disc": return `${e}使わない（破棄）`;
    case "res": return `${o.src ? `《${o.src.n}》の効果を使う` : "効果を使う"}`;
    default: return "";
  }
}
// 「ここまで進める」で選べる手順：[{ i（この手順まで行う）, text }]。支払い・進化元・タップのような、選ぶ途中の手順は、前の手順にまとめる
export function stopList(ops) {
  const out = [];
  (ops || []).forEach((o, i) => {
    const t = ["pay", "brk", "evo", "alt"].includes(o.k) || HIDDEN.has(o.k) ? "" : opText(o);
    if (t) out.push({ i, text: t });
    else if (out.length) out[out.length - 1].i = i;
  });
  return out;
}
// 保存する形（盤面の番号はその対戦だけのもの。名前で探し直せるので、番号はそのまま残してよい）。書けない物が入っていたら null
export function packOps(ops) {
  try { const s = JSON.stringify(ops); return s.length < 60000 ? JSON.parse(s) : null; } catch { return null; }
}
