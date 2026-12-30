// CPU の「次の中からN回選ぶ」と「条件つきで捨てる」の選び方（担当 cpureal・2026-12-24。cpuFlags().fxsel の時だけ）。
// 前は、いつもいちばん上の選択肢を1回だけ選んでいた（《武将利と威嚇命の決断》で、倒せる相手がいても「呪文のコストを言う」を選び、2回目は使わなかった）。
const num = (s) => +String(s).replace(/[^\d]/g, "") || 0;
const kan = (s) => String(s || "").normalize("NFKC");
// q：{ foe:[{ p, cost, blk, tap, cre }], ohand, osh, sh, deck, hand, turn, mana, ready（攻撃できる自分のクリーチャー）, my（自分のクリーチャー）, mine（自分の番）, cand:{ hand:[{cost,cre}], mana:[…], grave:[…] } }
// used：同じ相手を2回数えないように、もう選んだ相手の番号
export function modeVal(text, q, used = new Set()) {
  const t = kan(text), foe = q.foe || [], n = num((t.match(/(\d+)(?:体|つ|枚)/) || [])[1]) || 1;
  const lim = (x) => { const p = t.match(/パワー(\d+)以下/), c = t.match(/コスト(\d+)以下/); return (!p || x.p <= num(p[1])) && (!c || x.cost <= num(c[1])) && (!/ブロッカー」を持つ(?:相手の)?クリーチャー/.test(t) || x.blk) && (/エレメント|カード/.test(t) || x.cre !== false); };
  const tgt = (all) => { const l = foe.map((x, i) => ({ x, i, v: 1 + (x.cost || 0) * 0.45 + (x.blk ? 0.5 : 0) })).filter((y) => !used.has(y.i) && lim(y.x)).sort((a, b) => b.v - a.v).slice(0, all ? 99 : n); return { v: l.reduce((s, y) => s + y.v, 0), ids: l.map((y) => y.i) }; };
  const all = /すべて|好きな数/.test(t);
  if (/相手の[^。]*(?:クリーチャー|エレメント|ブロッカー)|クリーチャーを\d+体選び、(?:破壊|持ち主)|エレメントを\d+つ選び、持ち主/.test(t) && /破壊|持ち主の|封印|シールド化|山札の下/.test(t) && !/バトル中/.test(t)) {
    const r = tgt(all), w = /破壊|山札の下|シールド化|封印|マナゾーン/.test(t) ? 1 : 0.75;
    return { v: r.v * w, ids: r.ids };
  }
  if (/相手の[^。]*パワーを(?:、?自分の墓地にあるカード1枚につき)?-(\d+)/.test(t)) { const d = num(t.match(/パワーを(?:、?自分の墓地にあるカード1枚につき)?-(\d+)/)[1]) * (/自分の墓地にあるカード1枚につき/.test(t) ? (q.grave || 0) * (q.mul || 1) : 1), l = foe.map((x, i) => ({ x, i })).filter((y) => !used.has(y.i) && y.x.p <= d).sort((a, b) => b.x.cost - a.x.cost).slice(0, /すべて/.test(t) ? 99 : n); return { v: l.reduce((s, y) => s + 1 + (y.x.cost || 0) * 0.45, 0) || 0.1, ids: l.map((y) => y.i) }; }
  if (/相手の[^。]*(?:タップする|攻撃もブロックもできない|攻撃できない|ブロックできない|能力をすべて無視)/.test(t)) { const un = foe.filter((x) => !x.tap && x.cre !== false).length; return { v: un ? (q.mine ? (q.ready ? 0.8 + (foe.some((x) => x.blk && !x.tap) ? 1 : 0) : 0.3) : 2 + ((q.sh || 0) <= 2 ? 2 : 0)) * Math.min(1.5, (all ? un : Math.min(n, un)) * 0.6 + 0.4) : 0.05, ids: [] }; }
  if (/相手[^。]*手札[^。]*捨て/.test(t)) return { v: Math.min(q.ohand || 0, /すべて/.test(t) ? 3 : n) * 1.5, ids: [] };
  const zone = /手札から出す|手札から[^。]*出す/.test(t) ? "hand" : /墓地から出す|墓地から[^。]*出す/.test(t) ? "grave" : /マナゾーンから出す/.test(t) ? "mana" : null;
  if (zone) { const c = t.match(/コスト(\d+)以下/), l = ((q.cand || {})[zone] || []).filter((x) => x.cre !== false && (!c || x.cost <= num(c[1]))).sort((a, b) => b.cost - a.cost); return { v: l.length ? 1.5 + l[0].cost * 0.5 : 0, ids: [] }; }
  if (/GR召喚|JビッグN|Jビッグ/.test(t)) return { v: 2.5, ids: [] };
  const dr = t.match(/カードを(\d+)枚引/);
  if (dr) { const k = num(dr[1]); if ((q.deck || 0) - k < 4) return { v: -2, ids: [] }; return { v: k * ((q.hand || 0) >= 7 ? 0.6 : (q.hand || 0) <= 2 ? 1.5 : 1.2) - (/捨てる/.test(t) && !/相手/.test(t) ? 0.7 : 0), ids: [] }; }
  if (/山札の上から\d+枚/.test(t) && (q.deck || 0) < 6) return { v: -2, ids: [] };
  if (/シールド化/.test(t)) return { v: n * ((q.sh || 0) <= 2 ? 2.2 : 1), ids: [] };
  if (/山札の上から[^。]*マナゾーン/.test(t)) return { v: n * ((q.mana || 0) >= 8 ? 0.4 : (q.turn || 0) <= 5 ? 1.6 : 1.1), ids: [] };
  if (/手札に(?:加|戻)/.test(t)) return { v: n * 1.1, ids: [] };
  if (/自分のクリーチャー[^。]*(?:アンタップ|スピードアタッカー|ブレイカー|攻撃できる|パワーを?\+|最初の攻撃)/.test(t) || /ブレイカー」を与える/.test(t)) return { v: q.mine && (q.ready || 0) > 0 ? 1.3 + ((q.osh || 0) <= (q.ready || 0) * 2 + 1 ? 1.5 : 0) : 0.1, ids: [] };
  if (/唱えられない|使えない/.test(t)) return { v: q.mine && (q.ready || 0) > 0 ? 1.4 : 0.7, ids: [] };
  if (/離れない|破壊されない/.test(t)) return { v: (q.my || 0) ? 1 : 0.1, ids: [] };
  if (/墓地に置く/.test(t)) return { v: 0.4, ids: [] };
  return { v: 0.5, ids: [] };
}
// 選ぶ番号の並び（n 回。rep：同じものを何回でも）。得がないものは選ばない（1つは必ず選ぶ）
export function modePick(options, n, rep, q) {
  const used = new Set(), sel = [], cnt = {};
  for (let k = 0; k < n; k++) {
    let best = null;
    options.forEach((o, i) => {
      if (!rep && sel.includes(i)) return;
      let r = modeVal(o.text, q, used);
      const same = cnt[i] || 0;
      if (rep && /1枚につき/.test(kan(o.text)) && n - k > 1 && !same) { const w = modeVal(o.text, { ...q, mul: n - k }, used); if (w.v / (n - k) > r.v) r = { v: w.v / (n - k), ids: [] }; } // 2回選んで合わせると倒せる
      else if (same && /1枚につき/.test(kan(o.text))) r = modeVal(o.text, { ...q, mul: same + 1 }, used);
      // 同じものの2回目：引く・捨てさせる・マナは同じだけ得。「唱えられない」などは別の数字で少しだけ
      const v = same && !r.ids.length && /できない|ブレイカー|アンタップ|離れない|パワー/.test(kan(o.text)) ? r.v * 0.35 : r.v;
      if (!best || v > best.v) best = { i, v, ids: r.ids };
    });
    if (!best || (best.v <= 0 && sel.length)) break;
    sel.push(best.i);
    cnt[best.i] = (cnt[best.i] || 0) + 1;
    best.ids.forEach((x) => used.add(x));
  }
  return sel;
}
// 「こうしてパワー6000以上のクリーチャーを捨てたら、相手の〜を破壊する」：条件に合うカードを捨てると得になる時、その条件（カード → 合うか）。得にならなければ null
export function discWant(text, q) {
  const t = kan(text), m = t.match(/(?:こうして|その)[^。]*?((?:パワー|コスト)\d+(?:以上|以下)|[光水闇火自然または、]+の)[^。]*?捨てたら、([^。]*)/);
  if (!m) return null;
  if (/相手の[^。]*(?:破壊|戻|置|封印)/.test(m[2]) && !(q.foe || []).length) return null;
  const pc = m[1].match(/(パワー|コスト)(\d+)(以上|以下)/);
  if (pc) return (c) => { const v = pc[1] === "パワー" ? c.p : c.cost; return pc[3] === "以上" ? v >= num(pc[2]) : v <= num(pc[2]); };
  const cv = m[1].match(/[光水闇火]|自然/g) || [];
  return (c) => cv.some((x) => (c.civ || []).includes(x));
}
// 「数字を1つ選ぶ」：text＝そのあとの効果の文。foe＝相手の場、pool＝相手のデッキに入っていそうなカード [{ cost, spell, trig }]
export function numPick(text, foe, pool = []) {
  const t = kan(text), sum = {};
  if (/同じコストの相手の[^。]*(?:エレメント|クリーチャー|カード)[^。]*(?:破壊|戻|置|封印|タップ)/.test(t)) {
    for (const x of foe) if (x.cost > 0) sum[x.cost] = (sum[x.cost] || 0) + 1 + x.cost;
    const l = Object.entries(sum).sort((a, b) => b[1] - a[1]);
    if (l.length) return +l[0][0];
  }
  if (/唱えられない|実行できない|使えない/.test(t)) {
    const sp = /呪文/.test(t);
    for (const x of pool) if (x.cost > 0 && (!sp || x.spell)) sum[x.cost] = (sum[x.cost] || 0) + (x.trig ? 2 : 1);
    const l = Object.entries(sum).sort((a, b) => b[1] - a[1]);
    if (l.length) return +l[0][0];
  }
  return 3;
}
// 「クリーチャーの名前を1つ選ぶ（能力を無視する）」：names＝選べる名前。相手の場でいちばん重いもの → 番号（いなければ -1）
export function namePick(names, foe) {
  const l = foe.filter((x) => x.n && x.cre !== false).sort((a, b) => b.cost - a.cost);
  const key = (n) => kan(n).split("/")[0].replace(/[《》\s]/g, "");
  for (const x of l) { const i = names.findIndex((n) => key(n) === key(x.n)); if (i >= 0) return i; }
  return -1;
}
// 「そのカードの『出た時』の能力を使ってもよい」（旅路・ジョラゴンなど。手順 borrow）：使うとどれだけ得か。0 以下なら使わない。
// hits：手札などから出せるカードのコスト（出す能力の時だけ。出せるものがなければ []）。q は modeVal と同じ
export function borrowVal(text, q, hits = null) {
  let v = 0;
  for (const s of kan(text).split("。").map((x) => x.trim()).filter(Boolean)) {
    // 自分だけが損をする文（してもよい、は後で断れるので数えない）
    if (/^(?:その後、)?自分の(?:他の)?(?:クリーチャー|シールド|手札|マナ)[^。]*(?:破壊する|墓地に置く|捨てる|手札に戻す)$/.test(s) && !/相手/.test(s)) { v -= 1; continue; }
    if (hits && /出し|出す|出して/.test(s) && !/相手/.test(s)) { v += hits.reduce((a, c) => a + 1.5 + c * 0.4, 0); continue; }
    const d = /カードを\d+枚引/.test(s) ? modeVal(s, q).v : null;
    if (d != null && d < 0) { if (!hits || !hits.length) return -2; continue; } // 山札が切れる（出したカードを山札に戻してから引くものは別）
    v += modeVal(s, q).v;
  }
  return v;
}
// 相手の「出た時」の能力・呪文を止める物（消王ケシカス・王来文具ケシキング・超神星マーキュリー・ギガブリザード・オラマッハ・ザ・ジョニー）を使うか（12-27）。
// texts：止められる効果の文の並び。q：効果を使う側（相手）から見た盤面（foe＝こちらの場）。→ 止める番号（使わない＝-1）
export const DENY_COST = { cip: 2.6, noon: 2.6, jk: 1.8, mb: 1.1 }; // 払う物の重さ（コスト5のクリーチャー1体・手札1枚・下のカード1枚）
export function denyVal(text, q, cost = 4) {
  const t = kan(text).replace(/\([^()]*\)/g, "").replace(/相手の([^。]{0,20}?)(?:を|から)?(\d+)体選(?:ぶ|び)[。、](?:(?:この|その)ターン(?:の終わりまで)?、)?(?:その|それらの)クリーチャーの(?=パワーを-)/g, "相手の$1$2体の"); // 「1体選ぶ。そのクリーチャーのパワーを-N」は1つの文にする
  if (!t.trim()) return cost >= 5 ? 3 : 0; // 文が読めない時は、コストだけで決める
  let v = (cost - 4) * 0.25; // 読み切れない効果もあるので、コストの重さも少し見る
  const used = new Set();
  for (const l of t.split(/\n|。/).map((x) => x.trim()).filter(Boolean)) {
    if (/^(?:S・トリガー|G・ストライク|[^、]{1,12}$)/.test(l) && !/破壊|引く|捨て|戻|出す/.test(l)) continue;
    if (/ゲームに勝つ|追加(?:の)?ターン|もう一度自分のターン/.test(l)) { v += 9; continue; }
    if (/^(?:その後、)?自分の(?:他の)?(?:クリーチャー|シールド|手札|マナ)[^。]*(?:破壊する|墓地に置く|捨てる|手札に戻す)$/.test(l) && !/相手/.test(l)) { v -= 1; continue; } // 自分だけが損をする文
    if (/相手は[^。]*(?:出せない|召喚できない|唱えられない|使えない|しか(?:出|召喚|唱え|使)[^。]*ない)/.test(l)) { v += 2.6; continue; } // 相手（こちら）の動きを止める
    if (/次の自分のターンのはじめまで[^。]*攻撃もブロックもできない/.test(l)) { v += q.foe && q.foe.length ? 1.6 : 0; continue; }
    if (/【?ヨビニオン】?/.test(l)) { v += 3; continue; }
    if (/シールドを[^。]*ブレイクする/.test(l)) { v += /すべて/.test(l) ? 4 : 1.2 * (num((l.match(/シールドを(\d+)/) || [])[1]) || 1); continue; }
    if (/相手の[^。]*シールド[^。]*クリーチャー\d*体?を選ぶ|残りの自身のクリーチャーをすべて/.test(l)) { v += 3; continue; }
    const dm = l.match(/カードを(\d+)枚まで引/); if (dm) { v += num(dm[1]) * 1.2; continue; }
    const z = /(手札|墓地|マナゾーン|山札|超次元ゾーン)[^。]*出(?:す|して|し、)/.exec(l), c = l.match(/コスト(\d+)以下/); // 踏み倒し：何が出るかは見えないので、条件のコストで見る
    if (z && !/相手/.test(l)) { v += (1.5 + Math.min(8, c ? num(c[1]) : 5) * 0.4) * Math.min(2, num((l.match(/(\d+)体/) || [])[1]) || 1); continue; }
    const r = modeVal(l, q, used);
    r.ids.forEach((x) => used.add(x));
    v += r.v;
  }
  return v;
}
export function denyPick(kind, texts, q, costs = []) {
  const l = texts.map((t, i) => ({ i, v: denyVal(t, q, costs[i]) })).sort((a, b) => b.v - a.v);
  return l.length && l[0].v >= (DENY_COST[kind] || 2) ? l[0].i : -1;
}
