// 公式Q&Aとの照合（4回目）で足した小さな処理
// 対戦：相手のクリーチャーをタップする効果を送ったあと、相手の盤面（スナップショット）が届くまでは、
// そのクリーチャーをタップしているものとして数える（「その後、相手のタップしているクリーチャー1体につき、カードを1枚引く」用）
const TAP = new WeakMap();
export function qa4NoteTap(snap, x, idx) {
  if (!snap || !x || x.to !== "tap" || x.zone !== "battle" || !Array.isArray(snap.battle)) return;
  const plain = !x.f || Object.keys(x.f).every((k) => k === "type");
  const add = idx && idx.length ? idx : x.who === "all" && plain && !x.tapf ? snap.battle.map((_, i) => i) : [];
  if (!add.length) return;
  TAP.set(snap, new Set([...(TAP.get(snap) || []), ...add]));
}
export function qa4TapView(snap) {
  const set = snap && TAP.get(snap);
  if (!set || !set.size || !Array.isArray(snap.battle)) return snap;
  return { ...snap, battle: snap.battle.map((o, i) => (o && typeof o === "object" && set.has(i) ? { ...o, tap: true } : o)) };
}

// ---------- 文の読み取り（effects.js の parseSentence の最初のほうから呼ぶ。lib.parseFilter を受け取る） ----------
export function extra_qa4(t0, lib) {
  const t = String(t0 || "").trim().replace(/^[▶■►]/, "");
  let m;
  // 「その選んだクリーチャーよりもコストが小さいゴッドを1つ、自分の墓地から出してもよい」（野望の決闘・ヴィオラの黒像）：
  // 直前に選んだ相手のクリーチャーのコストより小さいもの（対戦で選んだ名前 oNames のコスト。perCount の { qa4: "oCost" }）
  if ((m = t.match(/^(?:その後、)?その選んだクリーチャーより(?:も)?コストが小さい(.+?)を1(?:体|つ|枚)、自分の墓地から(?:バトルゾーンに)?出(す|してもよい)。?$/))) {
    const w = m[1] === "ゴッド" ? "ゴッド" : m[1];
    const f = lib.parseFilter(w);
    if (f.loose) return null;
    return [{ k: "pick", from: "grave", n: 1, upTo: m[2] !== "す", may: m[2] !== "す", to: "battle", bottom: false, tap: false, f: { ...f, dyn: { key: "max", cnt: { qa4: "oCost" }, add: -1 } }, cond: `選んだクリーチャーよりコストが小さい${m[1]}` }];
  }
  // 「カードを1枚相手のマナゾーンから選び、持ち主の墓地に置く」（偽りの王 ヴィルヘルム・マナ・クライシス・レオンザード・ドラゴンなど5枚）：語順ちがい
  if ((m = t.match(/^(?:その後、)?カードを(\d+)枚(まで)?相手のマナゾーンから選び、(?:持ち主の)?(墓地に置く|手札に戻す|手札に加える)。?$/)))
    return [{ k: "oact", who: "me", zone: "mana", n: +m[1], upTo: !!m[2], may: false, to: /墓地/.test(m[3]) ? "grave" : "hand", f: {}, tapf: null, cond: "マナゾーンのカード", text: t }];
  // 「相手のコスト6以下のクリーチャーを1体選び、相手はそれを自身の山札の一番下に置く」（タイム・ストップン・ドツキ万次郎など5枚）
  if ((m = t.match(/^(?:その後、)?(?:バトルゾーンにある)?相手の(.*?)(クリーチャー|エレメント|カード)を(\d+)(?:体|つ|枚)選び、相手はそれを自身の山札の一番下に置く。?$/))) {
    const tapf = /^アンタップしている/.test(m[1]) ? "untapped" : /^タップしている/.test(m[1]) ? "tapped" : null;
    const w = m[1].replace(/^(?:アンタップしている|タップしている)/, "");
    const f = m[2] === "クリーチャー" ? lib.parseFilter(w + "クリーチャー") : w ? lib.parseFilter(w + "カード") : {};
    if (f.loose) return null;
    return [{ k: "oact", who: "me", zone: "battle", n: +m[3], upTo: false, may: false, to: "deck", bottom: true, f: m[2] === "クリーチャー" ? { ...f, type: "クリーチャー" } : f, tapf, cond: `${m[1]}${m[2]}`, text: t }];
  }
  // 「相手の手札を見て、その中から1枚選ぶ。相手はそれを自身の山札の一番下に戻した後、カードを1枚引く（置く）」（蒼神龍ヴェール・バビロニア・告別のカノン 弥勒）
  if ((m = t.match(/^相手はそれを自身の山札の一番下に(?:置く|戻す|戻した後、カードを(\d+)枚引く)。?$/))) {
    // 直前の「相手の手札を見て、その中から1枚選ぶ」（本体では相手に頼む手）を、見て選んで山札の下へ送る手順に書きかえる
    const st = lib.steps || [];
    const last = st[st.length - 1];
    if (last && last.k === "opp" && /^相手の手札を見て、その中から1枚選ぶ。?$/.test(last.text || "")) {
      st[st.length - 1] = { k: "oact", who: "me", zone: "hand", look: true, n: 1, upTo: false, may: false, to: "deck", bottom: true, ...(m[1] ? { draw: +m[1] } : {}), f: {}, tapf: null, cond: "", text: `相手の手札を見て1枚選び、相手の山札の一番下に置く${m[1] ? `（相手はそのあと${m[1]}枚引く）` : ""}` };
      return [];
    }
    // 直前の「バトルゾーンにある相手のカードを1枚選ぶ」（龍脈術 水霊の計など）：選んで相手の山札の一番下へ送る手順にまとめる
    if (!m[1] && last && last.k === "opp" && /^(?:バトルゾーンにある)?相手のカードを1枚選ぶ。?$/.test(last.text || "")) {
      st[st.length - 1] = { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "deck", bottom: true, f: {}, tapf: null, cond: "カード", text: "バトルゾーンにある相手のカードを1枚選び、相手の山札の一番下に置く" };
      return [];
    }
  }
  return null;
}
// perCount の { qa4 } を数える（cur：fxRef.current。api.oppCard：相手のカード名からカード）
export function perQa4(p, cur, api) {
  if (p.qa4 === "oCost") {
    const nm = cur && (cur.oNames || [])[0];
    const c = nm && api.oppCard ? api.oppCard(nm) : null;
    return c ? api.costOf(c) : null;
  }
  return null;
}

// ---------- 「このクリーチャーの召喚コストを2少なくしてもよい。そうしたら、（このターン、）このクリーチャーが出た時、〜」（帝神龍装 ティーゾリス・ボルザード・ゴールド・ドラゴン） ----------
// 言いかえ（cleanText の最後）：軽減を使った時だけ「出た時」を使うように、条件つきの「出た時」にする
const RCIP = /このクリーチャー(?:の召喚コスト|を召喚するコスト)を(\d+)少なくしてもよい。そうしたら、(?:このターン、)?このクリーチャーが(?:バトルゾーンに)?出た時、/g;
export function normQa4(t) {
  return String(t || "").replace(RCIP, (m0, n) => `このクリーチャーの召喚コストを${n}少なくしてもよい。\nこのクリーチャーが出た時、コストを少なくして召喚していれば、`);
}
// 条件（effects.js の parseIf から）：「コストを少なくして召喚していれば」
export function condQa4(c) {
  return /^コストを少なくして召喚して(?:い)?(?:れば|た)?$/.test(String(c || "")) ? { qa4: "rcip" } : null;
}
// 条件の判定（SoloPlay.jsx の ifOk から）：このターン、このカードを軽減して召喚したか（cards[id].qa4cip にターンを覚える）
export function ifQa4(c, s0, src) {
  if (c.qa4 === "rcip") return !!(src != null && s0.cards[src] && s0.cards[src].qa4cip === s0.turn);
  return false;
}
// 支払いの画面の行（SoloPlay.jsx の redsFor から）
export function qa4CostRows(card, mode) {
  if (mode !== "creature" || !card || !card.e) return [];
  const t = String(card.e).normalize("NFKC");
  const m = t.match(/このクリーチャー(?:の召喚コスト|を召喚するコスト)を(\d+)少なくしてもよい。そうしたら、(?:このターン、)?このクリーチャーが(?:バトルゾーンに)?出た時、([^。]+)。/);
  if (!m) return [];
  return [{ key: "qa4cip", type: "toggle", red: +m[1], qa4cip: true, label: `コストを${m[1]}少なく`, note: `使うか選べる・使うと出た時に「${m[2]}」`, on: false, src: null }];
}
