// 全カード点検：一部だけ自動にならなかった処理（12-24）。純粋な関数と手順だけ
const N = (e) => String(e || "").normalize("NFKC");

import { mandMark } from "./mand.js"; // 担当 mand：強制・任意の印
import { idxFix } from "./idx1.js"; // 担当 card-index（12-27）

// ---------- 「表向きにする。それがXなら出す（手札に加える）」 ----------
// 「〜してもよい」と書かれていないのに、「選ばない」で出さないことも選べていた → force：条件に合うカードがあれば必ず行う。
// 進化元がない進化クリーチャー・同じ名前のドリーム・クリーチャーは出せないので、山札の上に残る（「それ以外なら」にも当たらない：公式Q&A 39645・37296・48942）
const REF_RX = /^(?:もし、?)?(?:それ|それら|そのカード|見せたカード|(?:その)?表向きにした(?:カード|1枚))が、?.*?(?:なら|であれば|だったら)、?(?:それを)?([^。]*)$/;
const DO_RX = /出す|出し|加え|置く|置き|使う|唱える|実行する/;
const mustText = (t) => {
  const hit = N(t).split(/[。\n]/).map((s) => s.trim().match(REF_RX)).filter((m) => m && DO_RX.test(m[1]));
  return hit.length > 0 && hit.every((m) => !/もよい|まで|好きな/.test(m[1]));
};
export function forceHD(text, steps) {
  if (!Array.isArray(steps)) return steps;
  const must = mustText(text);
  return steps.map((x, i) => {
    if (x && x.k === "modes" && Array.isArray(x.options)) return { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: forceHD(o.text, o.steps) } : o)) };
    if (!must || !x || x.k !== "pick" || x.from !== "look" || x.from2 || !(x.may || x.upTo)) return x;
    if ((x.to === "battle" ? /出してもよい/ : x.to === "hand" ? /加えてもよい/ : /ZZ/).test(N(text))) return x; // その行き先が「〜してもよい」（D2V2 禁断のギガトロン：手札に加えるかわりに出してもよい）
    let j = i - 1;
    while (j >= 0 && steps[j] && /^(?:if|note)$/.test(steps[j].k)) j--;
    const lk = steps[j];
    if (!lk || lk.k !== "look" || !((x.n === 1 && lk.n === 1) || (x.n === 99 && steps[i - 1].k === "if" && steps[i - 1].c && steps[i - 1].c.lookAll))) return x;
    return { ...x, force: true };
  });
}

// ---------- 獅子頂龍 ライオネル「かわりに自分のシールドを1つ相手に選ばせてもよい。そうしたら、そのシールドをブレイクする」 ----------
// 前は自分で選んでいた → 相手の画面で選んでもらう（faAsk。一人回しでは自分で選ぶ）
export const askCostHD = (cost, steps) =>
  /相手に選ばせ$/.test(String(cost || "")) && steps.some((y) => y.k === "pick" && y.from === "shield")
    ? steps.flatMap((y) => (y.k === "pick" && y.from === "shield" ? [{ k: "fxc7", op: "faAsk", from: "shield", f: {}, text: "ブレイクするシールドを1つ選ぶ", src: y.src }, { ...y, brk: true, faAns: true, cond: "相手が選んだシールド（ブレイクする）" }] : [y]))
    : steps;
// 相手が「選んだ答えを知らせるだけ」の依頼（faAsk）：盤面は変わらないので、自分の効果が相手待ち（oppwait）で止まっている間でも先に答える。
// （前は待機に入れたままで、相手の効果で離れる時に、お互いに相手を待って止まるおそれがあった）
const tellOnly = (x) => x && x.k === "modes" && Array.isArray(x.options) && x.options.length > 0 && x.options.every((o) => (o.steps || []).length === 1 && o.steps[0].op === "faTell");
export function answerFirstHD(cur) {
  const y = cur && cur.steps && cur.steps[cur.i];
  if (!y || y.k !== "oppwait") return null;
  const k = (cur.wait || []).findIndex((e) => e && e.kind === "oppfx" && (e.steps || []).length === 1 && tellOnly(e.steps[0]));
  if (k < 0) return null;
  return { ...cur, steps: [...cur.steps.slice(0, cur.i), ...cur.wait[k].steps, ...cur.steps.slice(cur.i)], wait: cur.wait.filter((_, j) => j !== k) };
}

// ---------- 「（バトルゾーンにある）クリーチャーを1体選ぶ。〜そのクリーチャーに〜」 ----------
// 「自分の」とも「相手の」とも書かれていないので、お互いのクリーチャーを選べる（ユーザー 12-24）。前は自分のクリーチャーしか選べなかった
// 例：《スキャット・ハンド》は、S・トリガーで攻撃中の相手のクリーチャーを選ぶ。相手のクリーチャーには oact の tmp（kws・race・atkKill つき）で与える
const ANY1 = /(?:^|[。\n、]|:)(?:バトルゾーンにある)?クリーチャーを1体選(?:ぶ|んでもよい)。/;
const lastOf = (y) => y && ((y.k === "grant" && y.target === "last") || (y.k === "raceadd" && y.tg === "last") || (y.k === "fxa" && y.op === "a4tw" && y.who === "moved" && y.on === "attack" && (y.steps || []).length === 1 && y.steps[0].k === "eot" && y.steps[0].to === "grave"));
export function anySideHD(text, steps) {
  if (!Array.isArray(steps) || !ANY1.test(N(text).replace(/\s/g, ""))) return steps;
  steps = steps.map((x) => (x && x.k === "note" && x.memo && /クリーチャーを1体選んでもよい。?$/.test(x.text || "") && !/(?:自分|相手|他)の[^。]*クリーチャーを1体選んでもよい。?$/.test(x.text) ? { k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー", ...(x.ig != null ? { ig: x.ig } : {}) } : x));
  const i = steps.findIndex((x, k) => x && x.k === "pick" && x.from === "battle" && !x.from2 && x.to === "sel" && x.n === 1 && !x.either && x.cond === "自分のクリーチャー" && x.f && Object.keys(x.f).join() === "type" && steps[k + 1] && steps[k + 1].k === "grant" && steps[k + 1].target === "last");
  if (i < 0) return steps;
  let j = i + 1;
  while (j < steps.length && lastOf(steps[j]) && steps[j].ig === steps[i].ig) j++;
  const [p, g, ...more] = steps.slice(i, j);
  const race = more.find((y) => y.k === "raceadd"), ak = more.some((y) => y.k === "fxa");
  const what = String(g.text || "").replace(/。$/, "");
  const ig = p.ig != null ? { ig: p.ig } : {};
  const bare = (y) => { const { ig: _g, ...r } = y; return r; }; // eslint-disable-line no-unused-vars
  const opp = { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", power: g.power || 0, until: g.until, kws: g.kws || [], note: what, tx: what, ...(race ? { race: race.race } : {}), ...(ak ? { atkKill: true } : {}), text: `相手のクリーチャーを1体選び、${what}` };
  return [
    ...steps.slice(0, i),
    { k: "modes", n: 1, ...ig, text: `どちらのクリーチャーを選ぶか（${what}）`, options: [
      { text: "自分のクリーチャーを選ぶ", steps: [{ ...bare(p), may: false }, ...[g, ...more].map(bare)] },
      { text: "相手のクリーチャーを選ぶ", steps: [opp] },
      ...(p.may ? [{ text: "選ばない", steps: [] }] : []),
    ] },
    ...steps.slice(j),
  ];
}
// 受けた側：与えられた種族・「このターンの終わりに、攻撃していたら破壊する」（スキャット・ハンド）
export function tmpExtraHD(s, ids, m) {
  ids.forEach((id) => {
    const c = s.cards[id];
    if (!c) return;
    if (m.race && c.c && !(c.c.r || []).includes(m.race)) s.cards[id] = { ...c, c: { ...c.c, r: [...(c.c.r || []), m.race] }, cp: c.cp || { n: c.n, c: c.c, until: "turn" } };
    if (m.atkKill) s.cards[id] = { ...s.cards[id], akT: s.turn };
  });
}
// 自分のターンの終わりに破壊する：効果で選ばれていて、このターンに攻撃したクリーチャー
export const atkKillHD = (s, id) => s.cards[id].akT != null && s.cards[id].akT === s.turn && (s.atkL || []).includes(id);

// ---------- ゴッドのリンク：クール・ビューティー「進化クリーチャーまたはリンクしているゴッド」 ----------
// f.glF = [{ f, link: 1（リンクしている）/ 省くと見ない }]。自分のカードは盤面、相手のカードは届いた印（gl）で見る
export const linkFitHD = (f, c, linked, fit) => !f || !f.glF || !c || f.glF.some((g) => (g.link == null || !!g.link === !!linked) && fit(g.f, c));

// ---------- 種族選別「異なる種族を持つクリーチャーを好きな数選ぶ」 ----------
// 1枚ずつに、重ならない種族を1つ割り当てられればよい（公式Q&A 31894・45077：種族の一部分だけを見ることはできない）
export function raceSetOkHD(cards) {
  const used = new Map();
  const go = (i, seen) => (cards[i].r || []).some((r) => { if (seen.has(r)) return false; seen.add(r); if (!used.has(r) || go(used.get(r), seen)) { used.set(r, i); return true; } return false; });
  return cards.every((_, i) => go(i, new Set()));
}

// ---------- 「コストの合計がNになるように選び、出す」：CPU がちょうどNになる組を選ぶ ----------
// list：[{ id, cost }] → 選ぶ id（多く出せる組。なければ []）
export function exactSetHD(list, sum) {
  const best = Array(sum + 1).fill(null);
  best[0] = [];
  for (const { id, cost } of list) {
    if (!(cost >= 0) || cost > sum) continue;
    for (let v = sum; v >= cost; v--) if (best[v - cost] && !best[v - cost].includes(id) && (!best[v] || best[v - cost].length + 1 > best[v].length)) best[v] = [...best[v - cost], id];
  }
  return best[sum] || [];
}

// ---------- 手順の実行（fxd8Run から） ----------
const perm = (n) => (n <= 1 ? [[0]] : perm(n - 1).flatMap((p) => Array.from({ length: n }, (_, k) => [...p.slice(0, k), n - 1, ...p.slice(k)])));
export function hdRun(x, api) {
  const s0 = api.s0;
  const by = (s0.cards[x.src] || {}).n || (api.cur && api.cur.name) || "";
  switch (x.op) {
    // 堕天ノ黒帝 絶十「シールドゾーンにある表向きのカードを合計3枚まで選び、持ち主の墓地に置く」：お互いのカード。城も選べる（公式Q&A 31793）
    case "hdUp": {
      const sel = x.sel || [];
      const os = api.oppSnap || {};
      const list = [
        ...(os.shield || []).map((n, i) => (n ? { z: "os", i, n } : null)),
        ...(os.battle || []).map((o, i) => (o && o.ft && o.n ? { z: "ob", i, n: o.n } : null)),
        ...s0.z.shield.filter((id) => s0.cards[id] && s0.cards[id].up).map((id) => ({ z: "me", i: id, n: s0.cards[id].n })),
        ...s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].fort != null).map((id) => ({ z: "me", i: id, n: s0.cards[id].n })),
      ].filter(Boolean);
      const left = list.filter((o) => !sel.some((q) => q.z === o.z && q.i === o.i));
      if (!x.end && sel.length < 3 && left.length) {
        const opt = (o) => ({ text: `${o.z === "me" ? "自分の" : "相手の"}《${o.n}》`, steps: [{ ...x, sel: [...sel, o], text: x.text }] });
        return api.insert([{ k: "modes", n: 1, text: `墓地に置く表向きのカードを選ぶ（合計3枚まで・いま${sel.length}枚）`, options: [...left.filter((o) => o.z !== "me").map(opt), { text: sel.length ? "ここまで" : "選ばない", steps: [{ ...x, sel, end: true }] }, ...left.filter((o) => o.z === "me").map(opt)] }]);
      }
      const mine = sel.filter((o) => o.z === "me").map((o) => o.i);
      if (mine.length) api.change(`効果：${mine.map((id) => `《${s0.cards[id].n}》`).join("")}を墓地に置く`, (s) => mine.forEach((id) => api.place(s, id, "grave")));
      [["os", "shield"], ["ob", "battle"]].forEach(([z, zone]) => { const ix = sel.filter((o) => o.z === z).map((o) => o.i); if (ix.length) api.vsOact({ k: "oact", who: "me", zone, n: ix.length, to: "grave", f: {}, text: "シールドゾーンにある表向きのカードを墓地に置く" }, by, ix); });
      return [];
    }
    // ガード・ビジョン：見た相手の山札の上を、好きな順序で戻す
    case "hdOrd": {
      const L = (api.peek && api.peek()) || [];
      if (!api.vs || L.length < 2) return [];
      const seen = new Set();
      const ps = perm(Math.min(4, L.length)).filter((p) => { const k = p.map((i) => L[i]).join("/"); return !seen.has(k) && seen.add(k); }).sort((a, b) => a.join("") < b.join("") ? -1 : 1);
      if (ps.length < 2) return [];
      return api.insert([{ k: "modes", n: 1, text: "相手の山札の上に戻す順序を選ぶ（左が一番上）", options: ps.map((p, k) => ({ text: `${k ? "" : "そのまま："}${p.map((i) => `《${L[i]}》`).join(" → ")}`, steps: k ? [{ k: "fxd8", op: "hdOrdGo", ord: p, names: p.map((i) => L[i]), text: "選んだ順序で戻す" }] : [] })) }]);
    }
    case "hdOrdGo":
      api.vsOact({ k: "oact", who: "me", special: "c7", rop: "hdord", zone: "deck", n: 0, to: "none", f: {}, ord: x.ord, ons: x.names, text: "山札の上のカードを、選んだ順序で戻す" }, by);
      return [];
    // ハタモチ・チュリス：山札の上から1枚目を見て、コストを支払って召喚する・唱える（しなければ山札の上のまま）
    case "hdPayUse": {
      const id = s0.z.look[0];
      const c = id != null && s0.cards[id].c;
      if (!c) return [];
      const ms = [...(api.isCreature(c) ? ["creature"] : []), ...(api.spellOf(c) ? ["spell"] : [])].map((m) => ({ m, k: api.payable(id, m) })).filter((o) => o.k != null);
      if (!ms.length) return api.flash(`《${s0.cards[id].n}》は、いま使えません（山札の上に戻します）`, 3500), [];
      return api.insert([{ k: "modes", n: 1, text: `《${s0.cards[id].n}》をコストを支払って使ってもよい`, options: [...ms.map((o) => ({ text: o.m === "creature" ? `召喚する（コスト${o.k}）` : `唱える（コスト${o.k}）`, steps: [{ k: "fxd8", op: "hdPayGo", id, m: o.m, text: "コストを支払って使う" }] })), { text: "使わない（山札の上に戻す）", steps: [] }] }]);
    }
    case "hdPayGo":
      if (!s0.z.look.includes(x.id)) return [];
      api.change(`効果：《${s0.cards[x.id].n}》をコストを支払って使う`, (s) => api.place(s, x.id, "deck"));
      api.payUse(x.id, x.m, by);
      return [];
    default:
      return [];
  }
}
// 相手の画面：山札の上の並べ替え（ガード・ビジョン）
export function ordRecvHD(m, api) {
  const top = api.s0.z.deck.slice(0, (m.ord || []).length);
  if (top.length < 2 || m.ord.some((i, k) => !api.s0.cards[top[i]] || api.s0.cards[top[i]].n !== (m.ons || [])[k])) return;
  api.change(`${m.by ? `相手の《${m.by}》` : "相手"}の効果：山札の上${top.length}枚を、相手が選んだ順序で戻した`, (s) => (s.z.deck = [...m.ord.map((i) => top[i]), ...s.z.deck.slice(top.length)]));
}

// ---------- 読んだ手順の後始末（parseBody の最後） ----------
export function postHD(text, steps0) {
  return mandMark(text, idxFix(text, postHD0(text, steps0))); // 担当 mand：いちばん最後に見る
}
function postHD0(text, steps0) {
  if (!Array.isArray(steps0)) return steps0;
  const t = N(text).replace(/\s/g, "");
  let steps = anySideHD(text, forceHD(text, steps0));
  if (/シールドゾーンにある表向きのカードを合計3枚まで選び、持ち主の墓地に置く/.test(t)) steps = steps.map((x) => (x.k === "pick" && x.from === "shield" && x.upOnly ? { k: "fxd8", op: "hdUp", text: "シールドゾーンにある表向きのカードを合計3枚まで選び、持ち主の墓地に置く（お互いのカード）", ...(x.ig != null ? { ig: x.ig } : {}) } : x));
  if (/それがクリーチャーなら召喚してもよい。それが呪文なら唱えてもよい。?(?:$|\(コストは支払う\))/.test(t)) return [{ k: "look", n: 1 }, { k: "fxd8", op: "hdPayUse", text: "見たカードを、コストを支払って召喚する・唱える（してもよい）" }];
  return steps;
}

// ---------- 手動で能力を始めるボタンを残すカード（ユーザー 12-24「14枚だけボタンを残す」） ----------
// 未開封パック・カラオケ・ナーフガンなど、現実の動作が要るので自動にできない。ほかのカードは自動で処理するので、ボタンを出さない
export const MANUAL_KEEP = new Set(["DECKY THE HALL", "Holy Party Night", "JUST IN FOOLING", "Katta's Crew is Coming to Town", "Thank you for Duel Masters 20th!!", "インビンシブル・ナーフ", "カモン・ビクトリー", "カモン・レジェンド", "ハムカツのイラスト百烈ペン", "ラップ仙人 デッドマン", "切札 〜魂の物語〜", "爆アド上ブレヤッホー！", "超電磁 パックE", "母なるパック"]);
// 設定で「効果を自動で処理する」を切っている時は、始める方法がほかにないので出す
export const manualBtnHD = (c, auto) => !auto || !!(c && MANUAL_KEEP.has(c.n));
