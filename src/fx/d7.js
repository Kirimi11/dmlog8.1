// 追加の文の読み取り（担当 d・6回目）
// normD7：cleanText の最後で、読める書き方に言いかえる
// extra_d7：本体で「手で処理」になった文を手順にする（effects.js の parseSentence から呼ぶ）
// perD7：dynN の { d7 } を数える（SoloPlay.jsx の perCount から呼ぶ）
// fxd7Run：{ k: "fxd7", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
// 「このクリーチャーが自分の手札から出た時」は effects.js で【手札から】の印 → 手順に handOnly（SoloPlay.jsx の stepsFor で、手札から出た時だけ使う）
import { parseFilter } from "../effects.js";

// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない（a_run.js と同じ）
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);
const shuf = (a) => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

// ---------- 言いかえ ----------
export function normD7(t) {
  let s = String(t || "");
  // 「このクリーチャーが自分の手札からバトルゾーンに出た時、破壊する」（ライマー・ドルイド）：このクリーチャーを破壊する
  s = s.replace(/出た時、【手札から】破壊する。/g, "出た時、【手札から】このクリーチャーを破壊する。");
  // 「自分のシールドゾーンに表向きで置かれた、コスト7以下のクリーチャーを1体、バトルゾーンに出してもよい」（「快速のハッチャキ」）
    // 超GR・山札の上を見る（予知 TE-20・シックス・ピストルズ・ボボボ三坊主）
  s = s.replace(/自分の山札または超GRの上から1枚目を見る。それをその一番下に置いてもよい。/g, "自分の山札または超GRの上から1枚目を見て、それをその一番下に置いてもよい。");
  s = s.replace(/自分の超GRの上から1枚目を見る。そのカードを超GRの一番下に置いてもよい。/g, "自分の超GRの上から1枚目を見て、そのカードを超GRの一番下に置いてもよい。");
  s = s.replace(/自分の超GRの上から(\d+)枚を見る。その後、それらを好きな順序で戻す。/g, "自分の超GRの上から$1枚を見て、それらを好きな順序で超GRの上に戻す。");
  // クローン（クローン・クラッシュ・クローン・ライトニング・クローン・バイス）：1体＋すべての墓地にある同じ名前のカード1枚につき1体
  s = s.replace(/(?:バトルゾーンにある)?相手の([^、。\n]{0,20}?)クリーチャーを1体選ぶ。その後、すべての墓地にある《([^》]+)》1枚につき、(?:バトルゾーンにある)?相手の他の\1クリーチャーを1体選んでもよい。選んだクリーチャーをすべて(破壊する|タップする)。/g, (m0, f, name, v) => `相手の${f}クリーチャーを1体と、すべての墓地にある《${name}》1枚につき相手の他の${f}クリーチャーを1体まで選び、すべて${v}。`);
  s = s.replace(/相手の手札を1枚見ないで選ぶ。その後、すべての墓地にある《([^》]+)》1枚につき、相手の手札から他の1枚を見ないで選んでもよい。選んだ手札をすべて捨てさせる。/g, "相手の手札を1枚と、すべての墓地にある《$1》1枚につき他の1枚を見ないで選び、すべて捨てさせる。");
  // 「自分のシールドの数を5から引く。その枚数、相手の手札を見ないで選び、捨てさせる」（イビルアイ・アドバンテージ）
  s = s.replace(/自分のシールドの数を(\d+)から引く。その枚数、相手の手札を見ないで選び、捨てさせる。/g, "$1から自分のシールドの数を引いた枚数、相手の手札を見ないで選び、捨てさせる。");
  // 「いずれかのプレイヤーの墓地からカードを1枚選んでもよい。そのプレイヤーは、そのカードを自身の山札に加えてシャッフルする」（掘削機装エンター・ザ・ショベル）
  s = s.replace(/(?:いずれかのプレイヤーの|自分の)墓地からカードを1枚選んでもよい。そのプレイヤーは、そのカードを自身の山札に加えてシャッフルする。/g, "どちらかのプレイヤーの墓地のカードを1枚、持ち主の山札に加えてシャッフルしてもよい。");
  // 「自分の墓地にある、このカード以外のカードをシャッフルする。その中から1枚、見ないで選び、手札に加える。その後、残りのカードを全て表向きにして墓地に戻す」（爆熱 タイガー・ヴァーム）
  s = s.replace(/自分の墓地にある、このカード以外のカードをシャッフルする。その中から1枚、見ないで選び、手札に加える。その後、残りのカードを全て表向きにして墓地に戻す。/g, "自分の墓地にある、このカード以外のカードから1枚を見ないで選び、手札に加える。");
  // 「自分の山札の上から、同じ名前のカードが2枚出るまで表向きにする。その2枚を自分の手札に加え、その後山札をシャッフルする」（エンペラー・ニュロン）
  s = s.replace(/自分の山札の上から、同じ名前のカードが2枚出るまで表向きにする。その2枚を自分の手札に加え、その後山札をシャッフルする。/g, "自分の山札の上から、同じ名前のカードが2枚出るまで表向きにし、その2枚を手札に加え、山札をシャッフルする。");
  // 「自分のシールドゾーンにあるカードをすべてまとめてシャッフルし、裏向きにして1つのシールドにする。その後、そのシールドの束と自分の山札を入れ替える」（オールサンライズ）
  s = s.replace(/自分のシールドゾーンにあるカードをすべてまとめてシャッフルし、裏向きにして1つのシールドにする。その後、そのシールドの束と自分の山札を入れ替える。/g, "自分のシールドゾーンにあるカードをすべてまとめてシャッフルして1つの裏向きのシールドにし、そのシールドの束と自分の山札を入れ替える。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_d7(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  if ((m = s.match(/^自分のシールドゾーンに表向きで置かれた、コスト(\d+)以下のクリーチャーを1体、バトルゾーンに出してもよい$/))) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: true, upOnly: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: +m[1] }, cond: `表向きのコスト${m[1]}以下のクリーチャー` }];
  // 見たカードを、一番下に置くか上に戻すかを選ぶ
  const peek = (look) => {
    const r = (bottom) => ({ k: "rest", to: "deck", bottom, shuffle: false });
    return [look, { k: "modes", ifPrev: false, n: 1, rep: false, text: "見たカードを一番下に置いてもよい", options: [{ text: "一番下に置く", steps: [r(true)] }, { text: "上に戻す（そのまま）", steps: [r(false)] }] }];
  };
  const grLook = (n) => ({ k: "fxd7", op: "grLook", n, text: `超GRの上から${n}枚を見る` });
  if ((m = s.match(/^自分の(山札または超GR|超GR)の上から1枚目を見て、(?:それをその|そのカードを超GRの)一番下に置いてもよい$/))) {
    if (m[1] === "超GR") return peek(grLook(1));
    return [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "山札か超GRのどちらかの上から1枚目を見る", options: [{ text: "山札の上から1枚目を見る", steps: peek({ k: "look", n: 1 }) }, { text: "超GRの上から1枚目を見る", steps: peek(grLook(1)) }] }];
  }
  if ((m = s.match(/^自分の超GRの上から(\d+)枚を見て、それらを好きな順序で超GRの上に戻す$/))) return [grLook(+m[1]), { k: "rest", to: "deck", bottom: false, shuffle: false }];
  if ((m = s.match(/^相手の([^、。]{0,20}?)クリーチャーを1体と、すべての墓地にある《([^》]+)》1枚につき相手の他の\1クリーチャーを1体まで選び、すべて(破壊する|タップする)$/))) {
    const w = m[1] + "クリーチャー";
    const f = parseFilter(w);
    if (f.loose) return null;
    const act = m[3];
    return [{ k: "oact", who: "me", zone: "battle", n: 1, dynN: { d7: "graveName", name: m[2], plus: 1 }, upTo: true, may: false, to: act === "破壊する" ? "grave" : "tap", f: { ...f, type: "クリーチャー" }, tapf: null, cond: w, text: `相手の${w}を、1体＋すべての墓地にある《${m[2]}》の数まで選び、${act}` }];
  }
  if ((m = s.match(/^相手の手札を1枚と、すべての墓地にある《([^》]+)》1枚につき他の1枚を見ないで選び、すべて捨てさせる$/))) return [{ k: "oact", who: "rand", zone: "hand", n: 1, dynN: { d7: "graveName", name: m[1], plus: 1 }, to: "grave", f: {}, cond: "", text: `相手の手札を、1枚＋すべての墓地にある《${m[1]}》の数だけ見ないで選び、捨てさせる` }];
  if ((m = s.match(/^(\d+)から自分のシールドの数を引いた枚数、相手の手札を見ないで選び、捨てさせる$/))) return [{ k: "oact", who: "rand", zone: "hand", n: 1, dynN: { d7: "minusShield", from: +m[1] }, to: "grave", f: {}, cond: "", text: `相手の手札を、${m[1]}から自分のシールドの数を引いた枚数、見ないで選び、捨てさせる` }];
  if (/^どちらかのプレイヤーの墓地のカードを1枚、持ち主の山札に加えてシャッフルしてもよい$/.test(s))
    return [
      {
        k: "modes", ifPrev: false, n: 1, rep: false, text: "どちらかのプレイヤーの墓地からカードを1枚選び、持ち主の山札に加えてシャッフルしてもよい",
        options: [
          { text: "自分の墓地から選ぶ", steps: [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom: false, tap: false, f: {}, cond: "カード" }, { k: "shuffle" }] },
          { text: "相手の墓地から選ぶ", steps: [{ k: "oact", who: "me", zone: "grave", n: 1, upTo: true, may: true, to: "deck", shuf: true, f: {}, tapf: null, cond: "カード", text: "相手の墓地からカードを1枚選び、相手の山札に加えてシャッフルする" }] },
        ],
      },
    ];
  if (/^自分の墓地にある、このカード以外のカードから1枚を見ないで選び、手札に加える$/.test(s)) return [{ k: "fxd7", op: "randGrave", text: "墓地のこのカード以外のカードから1枚を見ないで選び、手札に加える" }];
  if (/^自分の山札の上から、同じ名前のカードが2枚出るまで表向きにし、その2枚を手札に加え、山札をシャッフルする$/.test(s)) return [{ k: "fxd7", op: "same2", text: "山札の上から同じ名前のカードが2枚出るまで表向きにし、その2枚を手札に加えて山札をシャッフルする" }];
  if (/^自分のシールドゾーンにあるカードをすべてまとめてシャッフルして1つの裏向きのシールドにし、そのシールドの束と自分の山札を入れ替える$/.test(s)) return [{ k: "fxd7", op: "sunrise", text: "シールドゾーンのカードをすべてシャッフルして山札にし、山札を1つのシールドの束にする" }];
  // 「相手の墓地にある呪文1枚につき、自分の山札の上から1枚、マナゾーンに置いてもよい」（霊騎キヨマサ・コムソー）
  if ((m = s.match(/^相手の墓地にある([^、。]{1,20}?)1(?:枚|体)につき、自分の山札の上から1枚、マナゾーンに置いてもよい$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "top", n: 1, up: false, tap: false, to: "mana", may: true, dynN: { d7: "oppGrave", f } }];
  }
  // 「進化クリーチャーまたはリンクしているゴッドを1体選び、持ち主の手札に戻してもよい」（クール・ビューティー）：ゴッドはリンクしているものだけ（glF：hd.js の linkFitHD）
  if (/^進化クリーチャーまたはリンクしているゴッドを1体選び、持ち主の手札に戻してもよい$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to: "hand", bottom: false, f: { any: [{ evo: true, type: "進化" }, { word: "ゴッド" }], glF: [{ f: { evo: true, type: "進化" } }, { f: { word: "ゴッド" }, link: 1 }] }, cond: "進化クリーチャーまたはリンクしているゴッド" }];
  // 並列 F：《Dの文殿 アルケミスト・ヒルズ》の相手のほう「そのプレイヤーにカードを1枚引かせてもよい」（引かせるかは自分が決める。s5 の normS5 で相手の行にしたもの）
  if (/^そのプレイヤーにカードを1枚引かせてもよい$/.test(s)) return [{ k: "modes", n: 1, text: "相手にカードを1枚引かせてもよい", options: [{ text: "相手に1枚引かせる", steps: [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ k: "draw", n: 1, may: false, upTo: false }], f: {}, tapf: null, cond: "", text: "相手はカードを1枚引く" }] }, { text: "引かせない", steps: [] }] }];
  // 並列 F：偽りの星夜ライス・シャワー（s5 の normS5 で「破壊したクリーチャー」と言いかえたもの。攻撃する時の文の「そのクリーチャー」＝攻撃しているクリーチャーと読まれないように）
  if (/^相手のクリーチャーを1体破壊し、破壊したクリーチャーと同じ名前を持つ相手のクリーチャーをすべて破壊する$/.test(s)) return extra_d7("相手のクリーチャーを1体破壊し、そのクリーチャーと同じ名前を持つ相手のクリーチャーをすべて破壊する");
  // 「相手のクリーチャーを1体破壊し、そのクリーチャーと同じ名前を持つ相手のクリーチャーをすべて破壊する」（スーパー・チェイン・スラッシュ）
  if (/^相手のクリーチャーを1体破壊し、そのクリーチャーと同じ名前を持つ相手のクリーチャーをすべて破壊する$/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体破壊する" }, { k: "fxd7", op: "sameNameOpp", text: "そのクリーチャーと同じ名前を持つ相手のクリーチャーをすべて破壊する" }];
  return null;
}

// ---------- 数える（dynN の { d7 }） ----------
// o：{ vs, oppSnap, oppCard, matchFilter }
export function perD7(p, s0, src, o) {
  const opGrave = o.vs && o.oppSnap && Array.isArray(o.oppSnap.grave) ? o.oppSnap.grave.filter(Boolean) : []; // 相手の墓地（名前。一人回しでは数えない）
  if (p.d7 === "graveName") return (p.plus || 0) + s0.z.grave.filter((id) => s0.cards[id] && s0.cards[id].n === p.name).length + opGrave.filter((n) => n === p.name).length;
  if (p.d7 === "oppGrave") return opGrave.filter((n) => o.oppCard(n) && o.matchFilter(p.f || {}, o.oppCard(n))).length;
  if (p.d7 === "minusShield") return Math.max(0, (p.from || 5) - s0.z.shield.length);
  return 0;
}

// ---------- 手順の実行 ----------
// api：{ s0, cur, src, change, place, flash, vsOact, ... }（SoloPlay.jsx の fxaApi）
export function fxd7Run(x, api) {
  const s0 = api.s0;
  const src = x.src != null ? x.src : api.src;
  switch (x.op) {
    case "grLook": {
      // 超GRの上から n 枚を見る（見ているカードへ。残りは rest で超GRに戻す：SoloPlay.jsx の rest は lookFrom を見る）
      const k = Math.min(x.n || 1, (s0.z.gr || []).length);
      if (!k) return api.flash("超GRにカードがありません", 3000), [];
      if (s0.z.look.length) return api.flash("見ているカードがあるので、超GRは手で見てください", 3000), [];
      api.change(`効果：超GRの上から${k}枚を見る`, (s) => {
        s.lookFrom = "gr";
        s.lookUp = true;
        s.z.gr.slice(0, k).forEach((id) => api.place(s, id, "look"));
        s.reveal = false;
      });
      return [];
    }
    case "randGrave": {
      const ids = s0.z.grave.filter((id) => id !== src);
      if (!ids.length) return api.flash("墓地にこのカード以外のカードがないので、手札に加えません", 3000), [];
      const id = ids[Math.floor(Math.random() * ids.length)];
      api.change(`効果：墓地から見ないで選んだ${nm(s0, id)}を手札に加える`, (s) => api.place(s, id, "hand"));
      return [];
    }
    case "same2": {
      // 山札の上から1枚ずつ表向きにして、前に出た名前と同じ名前のカードが出たら止める
      const d = s0.z.deck;
      const seen = {};
      let hit = null;
      let i = 0;
      for (; i < d.length; i++) {
        const n = s0.cards[d[i]].n;
        if (seen[n] != null) {
          hit = [seen[n], d[i]];
          break;
        }
        seen[n] = d[i];
      }
      const shown = d.slice(0, hit ? i + 1 : d.length);
      if (!shown.length) return api.flash("山札がありません", 3000), [];
      api.change(`効果：山札の上から${shown.length}枚を表向きにする：${shown.map((id) => `《${s0.cards[id].n}》`).join("")}${hit ? `→ 同じ名前の《${s0.cards[hit[0]].n}》2枚を手札に加え、山札をシャッフル` : "→ 同じ名前のカードは出ませんでした。山札をシャッフル"}`, (s) => {
        if (hit) hit.forEach((id) => api.place(s, id, "hand"));
        s.z.deck = shuf(s.z.deck);
      });
      return [];
    }
    case "sunrise": {
      // シールドのカード（重なっているカードも）をシャッフルして山札に、山札のカードを1つのシールドの束（裏向き）に
      const sh = s0.z.shield.flatMap((id) => [id, ...(s0.cards[id].under || [])]);
      const dk = s0.z.deck.slice();
      // Q&A 41303：《極幻空 ザハ・エルハ》がいれば、シールドは山札へ行かず、1つにまとめたシールドが残る。山札だけがシールドになる
      if (sh.length && s0.z.battle.some((b) => s0.cards[b].up !== false && /自分のシールドが、?シールドゾーンから手札以外のゾーンに置かれる時、かわりにシールドゾーンにとどまる|自分のシールドは、?手札以外のゾーンに置かれない/.test(String((s0.cards[b].c || {}).e || "").normalize("NFKC")))) {
        api.change(`効果：シールドゾーンのカード${sh.length}枚を1つのシールドにまとめ（離れない）、山札${dk.length}枚を1つのシールドにする`, (s) => {
          const nd = shuf(sh), pile = (l) => (l.length ? (l.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false, under: [] })), (s.cards[l[0]] = { ...s.cards[l[0]], under: l.slice(1) }), [l[0]]) : []);
          s.z.shield = [...pile(nd), ...pile(dk)];
          s.z.deck = [];
        });
        return [];
      }
      api.change(`効果：シールドゾーンのカード${sh.length}枚をシャッフルして山札にし、山札${dk.length}枚を1つのシールドにする`, (s) => {
        const nd = shuf(sh);
        nd.forEach((id) => {
          const c = { ...s.cards[id], up: false, tap: false, under: [] };
          delete c.sh0;
          s.cards[id] = c;
        });
        dk.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false, under: [] }));
        s.z.deck = nd;
        s.z.shield = dk.length ? [dk[0]] : [];
        if (dk.length) s.cards[dk[0]] = { ...s.cards[dk[0]], under: dk.slice(1) };
      });
      return [];
    }
    case "sameNameOpp": {
      const name = ((api.cur && api.cur.oNames) || [])[0];
      if (!api.oppSnap) return api.flash("相手のクリーチャーと同じ名前のクリーチャーの破壊は、相手が処理します（一人回しでは省略）", 3000), [];
      if (!name) return [];
      api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f: { type: "クリーチャー" }, nameIn: api.selNames ? api.selNames([name]) : [name], tapf: null, cond: "クリーチャー", text: `《${name}》と同じ名前の相手のクリーチャーをすべて破壊する` }, (s0.cards[src] && s0.cards[src].n) || "");
      return [];
    }
    default:
      return [];
  }
}
