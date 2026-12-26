// 担当 hunt3：「相手は自身の〜」「相手に〜させる」のように、相手が自分のカードで行う（選ぶ）文。
// 文を相手から見た文（「自身の」→「自分の」）に直して読み、その手順を相手の画面に送って、相手が自分で処理する
// （oact の who:"opp"、special:"h3"。受け取った側は h3Recv で自分の効果として処理する。CPU も同じ）。
// 「それ」「この」「選ばれた」など、かけた側の文脈が要る文・「自分は」がまざる文・制限（〜できない）・置換（かわりに）は読まない。

// 相手の手順として動かしてよい手順の種類（相手の盤面だけで完結するもの）
const OK_K = new Set(["draw", "pick", "top", "all", "discard", "tapall", "shuffle", "rest", "look", "until", "keepall", "modes"]);
const okSteps = (st) =>
  Array.isArray(st) &&
  st.length > 0 &&
  st.every((x) => x && OK_K.has(x.k) && !x.any && !x.either && !(x.f && (x.f.loose || /パワー|マナ|手札|墓地|山札|シールド|自分/.test(x.f.word || ""))) && !(x.k === "pick" && /^(?:sel|reveal|view|none)$/.test(x.to || "")) && !(x.n > 99) && (x.k !== "modes" || (x.options || []).every((o) => okSteps(o.steps)))) &&
  // 表向きにしたカードを見ているカードに残す手順（続きはかけた側の文脈）は送らない
  !(st.some((x) => x.k === "look") && !st.some((x) => x.k === "rest")) && !st.some((x) => x.k === "until" && !x.to);

// 相手から見た文にする。読めない（かけた側の文脈が要る）なら null
export function oppSentH3(s) {
  let t = String(s || "").trim().replace(/。$/, "").replace(/^[\s\u200b\ufe0e\ufe0f︎]+/, "");
  const pre = "";
  let m;
  // 「相手は自身の手札を表向きにし（見せ）、その中から闇ではないカードをすべて捨てる」→「自分の手札から闇ではないカードをすべて捨てる」
  t = t.replace(/^相手は、?自身の手札を(?:表向きにし|見せ)、その中(?:から|の)(.+?)をすべて捨てる$/, "相手は自身の手札から$1をすべて捨てる");
  if ((m = t.match(/^相手は、?(.+)$/))) t = m[1];
  else if ((m = t.match(/^相手に、?(.+?)させ(る|てもよい)$/))) t = m[1] + (m[2] === "る" ? "る" : "てもよい");
  else return null;
  if (/相手|自分は|それ|その(?!後)|これ|この|こうして|このように|選ばれ|選んだ|表向きにした|宣言|同じ名前|同じコスト|かわりに|時、|たびに|できない|られない|使えない|出せない|選べない|ことはできない|まで(?:しか|に)|しか|ターン中|次の|GET|ジャンケン|束|言って|好きな順序で、選ばれた|超次元|封印|ではなく|無視|自分の/.test(t)) return null;
  // 「残りを〜」：選んだものを残し、ほかを動かす（keep）
  const keep = /選(?:び|んで)、残り/.test(t);
  t = t.replace(/自分自身/g, "自分").replace(/自身/g, "自分");
  // 「自分の手札から2枚選び、捨てる」→「自分の手札を2枚選び、捨てる」
  t = t.replace(/^自分の手札から(?:カードを)?(\d+)枚(?:カードを)?選(?:び|んで)、?/, "自分の手札を$1枚選び、");
  t = t.replace(/^(?:バトルゾーンから)?自分のクリーチャーを(\d+)体選(?:び|んで)、?/, "自分のクリーチャーを$1体選び、");
  t = t.replace(/^カードを(\d+)枚、自分のマナゾーンから選(?:び|んで)、?/, "自分のマナゾーンからカードを$1枚選び、");
  t = t.replace(/^自分のマナゾーンにあるカードを(\d+)枚選(?:び|んで)、?/, "自分のマナゾーンからカードを$1枚選び、");
  t = t.replace(/^自分の手札を(\d+)枚選び、(?:持ち主の)?墓地に(?:置く|おく)$/, "自分の手札を$1枚選び、捨てる");
  t = t.replace(/^自分のクリーチャーの中から(\d+)体選(?:び|んで)、?/, "自分のクリーチャーを$1体選び、").replace(/^自分の手札をさらに/, "自分の手札を");
  t = t.replace(/に加え、シャッフルする$/, "に加えてシャッフルする").replace(/バトルゾーンに置いてもよい$/, "バトルゾーンに出してもよい");
  t = t.replace(/^自分の墓地をシャッフルし、山札の(?:一番)?下に置く$/, "自分の墓地のカードをすべて山札の下に置く");
  t = t.replace(/墓地におく$/, "墓地に置く").replace(/選び(?=[^、])/, "選び、").replace(/^自分の(?:タップしていない|タップされていない|アンタップされている)/, "自分のアンタップしている");
  t = t.replace(/^自分のアンタップしているクリーチャーを(\d+)体、?選び、?破壊する$/, "自分のアンタップしているクリーチャー$1体を破壊する");
  return { pre, t: t + "。", keep };
}

// 1文 → 手順（相手が処理する oact）か null。parse は effects.js の文の読み取り
export function oppActH3(s, s0, ctx, parse) {
  // 「そのターン、相手がバトルゾーンにあるクリーチャーを選ぶ時、自分のクリーチャーは選ばれない」（慈愛の守護者キュップルン）：このターン、自分のクリーチャーに「選ばれない」を付ける
  if (/^(?:その|この)ターン、相手が(?:バトルゾーンにある)?クリーチャーを選ぶ時、自分のクリーチャーは選ばれない。?(?:[（(][^）)]*[）)])?$/.test(String(s || "").trim())) return parse("このターン、自分のクリーチャーは相手に選ばれない。", ctx || {});
  const s1 = String(s || "").trim().replace(/。$/, "");
  const tx = String(s0 || s).replace(/。$/, "");
  let m;
  // 「相手は自身のパワーが一番小さいクリーチャーすべてに封印を1つずつ付ける」（禁断の轟速 ブラックゾーン）・「〜一番大きいクリーチャーをすべて、超次元ゾーンに置く」（轟く跳躍 テレポートゾーン）
  if ((m = s1.match(/^相手は、?(?:自分)?自身のパワーが一番(小さい|大きい)クリーチャー(?:すべてに封印を1つ(?:ずつ)?付ける|をすべて、?(?:持ち主の)?超次元ゾーンに置く)$/)))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: /封印/.test(s1) ? "seal" : "hyper", f: { pext: m[1] === "小さい" ? "min" : "max", type: "クリーチャー" }, tapf: null, cond: `パワーが一番${m[1]}クリーチャー`, text: tx }];
  // 「相手は自身の、シールドを3つ、手札を2枚、クリーチャーを1体選び、自身の残りのシールドと手札、クリーチャーをすべて墓地に置く」（鬼ヶ覇覇覇 ジャオウガ）：相手が残すものを選ぶ
  if ((m = s1.match(/^相手は、?自身の、?シールドを(\d+)つ、?手札を(\d+)枚、?クリーチャーを(\d+)体選び、自身の残りのシールドと手札、クリーチャーをすべて墓地に置く$/))) {
    const kp = (from, n, f, cond) => ({ k: "pick", from, n, upTo: false, may: false, to: "grave", bottom: false, f, cond: `残す${cond}`, keep: true, forOpp: true });
    return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [kp("shield", +m[1], {}, "シールド"), kp("hand", +m[2], {}, "手札"), kp("battle", +m[3], { type: "クリーチャー" }, "クリーチャー")], f: {}, tapf: null, cond: "", text: tx }];
  }
  const o = oppSentH3(s);
  if (!o) return null;
  let st;
  try {
    st = parse(o.t, { ...(ctx || {}), lastOpp: false });
  } catch {
    return null;
  }
  if (o.keep) {
    // 「1体選び、残りを〜」：選ぶ手順は1つだけのときに、選んだものを残す印を付ける（受け取った側は選ばなかったものを動かす）
    if (st.length !== 1 || st[0].k !== "pick" || st[0].upTo || st[0].may) return null;
    st = [{ ...st[0], keep: true, forOpp: true, cond: `残す${st[0].cond || "カード"}` }];
  }
  if (/^(?:それ以外なら|そうしなければ|そうでなければ|そうしない場合|そうしないなら|そうしなかった)/.test(String(s0 || "").trim())) return null; // 前の「してもよい」が相手の選択のときは、かけた側でわからない
  if (!okSteps(st)) return null;
  // 「山札に加えてシャッフルする」：シャッフルの手順がなければ足す
  if (/シャッフル/.test(o.t) && !st.some((x) => x.k === "shuffle" || x.shuffle) && st.some((x) => x.to === "deck" && !x.bottom)) st = [...st, { k: "shuffle" }];
  const may = st.some((x) => x.may);
  return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: st, f: {}, tapf: null, cond: "", text: String(s0 || s).replace(/。$/, ""), h3may: may }];
}

// 受け取った側：自分の効果として処理する（相手の効果）
export function h3Recv(m, api) {
  const steps = (m.steps || []).map((x) => ({ ...x, h3: true }));
  if (!steps.length) return;
  api.flash(`相手の《${m.by || "カード"}》の効果：${m.text || ""}（あなたが処理します）`, 4000);
  // Q&A 47488：相手の画面を通って戻ってきた自分のカードの効果（水神 ミヅハノメノカミなど）は、そのカードが発生源（「このクリーチャーのパワー」も、そのカードを見る）
  const own = steps.some((y) => y && y.k === "borrow") && api.own ? api.own(m.by) : null;
  return api.queue([api.mkEff(own == null ? null : own, m.by || "相手のカード", own == null ? steps : steps.map((y) => ({ ...y, src: own })), "oppfx")]);
}


// かけた側に返すログ：相手の効果で動いた自分のカード（prev → n）。見えないところ同士の動き（手札→山札など）は名前を出さない
const ZJ3 = { hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", grave: "墓地", shield: "シールド", deck: "山札", hyper: "超次元ゾーン", look: "見ているカード", abyss: "深淵", gr: "超GR" };
const PUB = new Set(["battle", "mana", "grave", "hyper", "abyss"]);
export function h3Moves(prev, n) {
  const zo = (s, id) => Object.keys(s.z || {}).find((k) => (s.z[k] || []).includes(id));
  const g = {};
  const taps = [];
  for (const id of Object.keys(prev.cards || {})) {
    const a = zo(prev, id), b = zo(n, id);
    if (!a || !b) continue;
    const c = n.cards[id] || prev.cards[id];
    if (a !== b) {
      const k = `${a}>${b}`;
      (g[k] = g[k] || []).push(PUB.has(a) || PUB.has(b) || (a === "look" && (prev.cards[id] || {}).up && b !== "shield") ? `《${c.n}》` : null); // 担当 hunt4：手札に入ったカード（表向きで見せたもの以外）は名前を出さない
    } else if (a === "battle" && !!(prev.cards[id] || {}).tap !== !!(n.cards[id] || {}).tap) taps.push(`《${c.n}》を${n.cards[id].tap ? "タップ" : "アンタップ"}`);
  }
  const out = Object.entries(g).map(([k, ns]) => {
    const [a, b] = k.split(">");
    const named = ns.filter(Boolean);
    return `${named.length === ns.length ? named.join("") : `${ns.length}枚`}を${ZJ3[a] || a}から${ZJ3[b] || b}へ`;
  });
  return [...out, ...taps].join("・");
}
