// 全カード点検：ユーザーに決めてもらった処理（12-24・質問3〜6）。純粋な関数と手順だけ
const N = (e) => String(e || "").normalize("NFKC");
export const CIV5 = ["光", "水", "闇", "火", "自然"];

// ---------- 質問3：アクア・ツヴァイソードなど「このターンアンタップしたクリーチャー」 ----------
// 「自分の」と書かれていないので、相手のクリーチャーも数える。相手の盤面の変化（a → b）から、アンタップした相手のクリーチャーを足す：{ k, ids }
export function oppUntapHQ(prev, k, a, b) {
  const old = prev && prev.k === k ? prev.ids : [];
  const A = (a && a.battle) || [], B = (b && b.battle) || [];
  const now = B.map((e, i) => (e && !e.nc && !e.tap && A[i] && A[i].tap && A[i].n === e.n ? `${i}:${e.n}` : null)).filter((x) => x && !old.includes(x));
  return { k, ids: [...old, ...now] };
}

// ---------- 一番上のカードだけを墓地に置く ----------
// 下のカードがクリーチャーとして残る。「破壊されない」などで一番上が残ったら、元の重なりのまま（アンタップはする：公式Q&A 43746・45799）
export function topOffHQ(s, id, { to = "grave", untap = false, place, alone = false }) {
  const me = s.cards[id];
  const under = alone ? [] : me.under || [];
  if (!under.length) {
    place(s, id, to);
    if (untap && s.z.battle.includes(id)) s.cards[id] = { ...s.cards[id], tap: false };
    return null;
  }
  const [next, ...rest] = under;
  const nx = s.cards[next];
  const at = s.z.battle.indexOf(id);
  const on = s.z.battle.filter((g) => s.cards[g].cross === id || s.cards[g].aura === id);
  const link = (a, b) => on.forEach((g) => s.cards[g] && (s.cards[g] = { ...s.cards[g], ...(s.cards[g].cross === a ? { cross: b } : {}), ...(s.cards[g].aura === a ? { aura: b } : {}) }));
  const atk = !!(s.atk && s.atk.id === id);
  s.cards[id] = { ...me, under: [] };
  s.z.battle.splice(at, 1, next);
  s.cards[next] = { ...nx, under: rest, tap: untap ? false : !!me.tap, bt: nx.bt != null ? nx.bt : me.bt, up: true }; // 担当 neosick：残るカードは自分がバトルゾーン（下を含む）に来たターン
  s.z.battle.push(id);
  if (atk) s.atk = { ...s.atk, id: next };
  link(id, next);
  place(s, id, to, { noExl: true });
  if (!s.z.battle.includes(id)) return next;
  s.z.battle = s.z.battle.filter((x) => x !== id && x !== next);
  s.z.battle.splice(at, 0, id);
  s.cards[id] = { ...me, tap: untap ? false : me.tap };
  s.cards[next] = nx;
  if (atk) s.atk = { ...s.atk, id };
  link(next, id);
  return id;
}

// ---------- 質問4：未来王龍 モモキングJO のシンカパワー ----------
// 「このターン、このクリーチャーの攻撃の終わりに」なので、最初の攻撃だけではなく、このターンの攻撃のたびに使える。進化した回数だけ重なる（公式Q&A 40623）
// 覚え方：s.joT = { k: ターン, m: { JOのカード: 進化した回数 } }。JO が場を離れたら消す
const stackOf = (s, b) => [b, ...((s.cards[b] || {}).under || [])];
const hostOf = (s, id) => s.z.battle.find((b) => stackOf(s, b).includes(id));
const JO_RX = /シンカパワー\s*:\s*このクリーチャーが進化する時、このターン、このクリーチャーの攻撃の終わりに、このクリーチャーの一番上のカードを墓地に置いてもよい/;
export function joMarkHQ(s, src, k) {
  const host = hostOf(s, src);
  if (host == null) return null;
  const jo = ((s.cards[host] || {}).under || []).find((x) => s.cards[x] && s.cards[x].c && JO_RX.test(N(s.cards[x].c.e)));
  const id = jo != null ? jo : src;
  const m = s.joT && s.joT.k === k ? s.joT.m : {};
  s.joT = { k, m: { ...m, [id]: (m[id] || 0) + 1 } };
  return id;
}
// 攻撃を終えたクリーチャー（重なり）で使えるシンカパワー → [{ jo, n }]
export const joDueHQ = (s, id, k) => (s.joT && s.joT.k === k && s.z.battle.includes(id) ? stackOf(s, id).filter((x) => s.joT.m[x]).map((x) => ({ jo: x, n: s.joT.m[x] })) : []);
// 場（重なりの中も）を離れた JO を忘れる（change のたび）
export function joCleanHQ(s) {
  if (!s.joT) return s.joT;
  const m = Object.fromEntries(Object.entries(s.joT.m).filter(([x]) => s.z.battle.some((b) => stackOf(s, b).some((y) => String(y) === x))));
  return Object.keys(m).length ? { ...s.joT, m } : null;
}
let gid = 7.7e8;
export const joStepsHQ = (jo) => {
  const g = ++gid;
  return [{ k: "ask", neg: false, text: "シンカパワー：一番上のカードを墓地に置いて、アンタップし、カードを1枚引く", g }, { k: "fxd8", op: "hqJoTop", jo, text: "一番上のカードを墓地に置き、アンタップして、カードを1枚引く", ig: g }];
};

// ---------- 質問5：飛翔の守護者ディス・アル・マーズ ----------
// お互いのシールドを1つずつ見た後に、見たシールドのどちらを山札の下に送るか（送らないか）を選ぶ
export const marsStepsHQ = () => [
  { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "view", bottom: false, tap: false, f: {}, cond: "見る自分のシールド" },
  { k: "oshv", n: 1, grave: false, refill: false, mark: true },
  { k: "fxd8", op: "hqMars", text: "見たシールドのどちらかを、持ち主の山札の一番下に置いてもよい" },
];

// ---------- 質問6：偽りの名 リベルラ ----------
// 水晶武装4の間、自分の呪文を唱える時、マナゾーンの無色のカード（裏向きのマナ・ゼロ文明）だけをすべての文明として扱う
const LIB_RX = /(?:^|\n)\s*水晶武装(\d+):自分のマナゾーンに裏向きのカードが\d+枚以上あれば、自分の呪文を唱える時、自分のマナゾーンにある無色カードをすべての文明のカードとして扱い/;
export function colorlessAllHQ(s, m, mode, civs) {
  if (mode !== "spell" || !s.z.mana.includes(m)) return false;
  if (s.cards[m].up !== false && (civs || []).some((v) => CIV5.includes(v))) return false;
  const dn = s.z.mana.filter((x) => s.cards[x] && s.cards[x].up === false).length;
  return s.z.battle.some((b) => { const c = s.cards[b]; if (!c || c.up === false || !c.c || (c.seal || []).length) return false; const q = N(c.c.e).match(LIB_RX); return !!q && dn >= +q[1]; });
}

// ---------- 手順の実行（fxd8Run から） ----------
export function hqRun(x, api) {
  const s0 = api.s0;
  const nm = (id) => (s0.cards[id] ? `《${s0.cards[id].n}》` : "");
  switch (x.op) {
    case "hqJoMark":
      api.change("シンカパワー：このターン、このクリーチャーの攻撃の終わりに、一番上のカードを墓地に置いてもよい（アンタップして1枚引く）", (s) => void joMarkHQ(s, x.src, api.turnKey));
      return [];
    case "hqJoTop": {
      const id = hostOf(s0, x.jo);
      if (id == null) return api.flash("シンカパワー：このクリーチャーがもうバトルゾーンにいません", 3000), [];
      const alone = !/進化/.test(N((s0.cards[id].c || {}).t)); // 進化クリーチャーではない JO だけなら、下のカードは残らない（公式Q&A 41654）
      api.change(`シンカパワー：${nm(id)}（一番上のカード）を墓地に置き、アンタップする`, (s) => void topOffHQ(s, id, { untap: true, place: api.place, alone }));
      return api.insert([{ k: "draw", n: 1, may: false, upTo: false }]);
    }
    case "hqMars": {
      const cur = api.cur || {};
      const own = (cur.moved || []).find((id) => s0.z.shield.includes(id));
      const opp = cur.oshvM;
      const options = [
        ...(own != null ? [{ text: `自分のシールド${nm(own)}を山札の一番下に置く（山札の上から1枚を新しいシールドにする）`, steps: [{ k: "fxd8", op: "hqShDown", id: own, text: "見た自分のシールドを山札の一番下に置く" }, { k: "top", n: 1, up: false, tap: false, to: "shield", may: false }] }] : []),
        ...(opp && opp.n ? [{ text: `相手のシールド《${opp.n}》を山札の一番下に置く（相手は山札の上から1枚を新しいシールドにする）`, steps: [{ k: "fxd8", op: "hqOshDown", i: opp.i, text: "見た相手のシールドを山札の一番下に置く" }] }] : []),
      ];
      if (!options.length) return [];
      return api.insert([{ k: "modes", n: 1, text: "見たシールドのどちらかを、持ち主の山札の一番下に置いてもよい", options: [...options, { text: "どちらも置かない", steps: [] }] }]);
    }
    case "hqShDown":
      if (s0.z.shield.includes(x.id)) api.change("効果：見た自分のシールドを山札の一番下に置く", (s) => api.place(s, x.id, "deck", { bottom: true }));
      return [];
    case "hqOshDown": {
      const by = (s0.cards[x.src] || {}).n || "";
      api.vsOact({ k: "oact", who: "me", zone: "shield", n: 1, to: "deck", bottom: true, f: {}, text: "見たシールドを山札の下に置く" }, by, [x.i]);
      api.vsOact({ k: "oact", who: "top", zone: "deck", n: 1, to: "shield", f: {}, text: "山札の上から1枚をシールド化する" }, by);
      return [];
    }
    default:
      return [];
  }
}
