// カードの文（1文ずつ）と、読み取った手順の「だれが・どこから・何枚・どこへ」をくらべる（12-30。画面は動かさないので全カードを数秒で見られる）
//   node tools/qa/textnum.mjs [名前の正規表現]   … 文にある動きが、手順のどこにもない物だけ出す。正しいかは人が見る（別の形の手順で正しく動く物もある）
import fs from "node:fs";
const R = new URL("../../public/", import.meta.url), T = JSON.parse(fs.readFileSync(new URL("cards-text.json", R))), E = await import(new URL("../../src/effects.js", import.meta.url));
const Z = { 墓地: "grave", 手札: "hand", マナゾーン: "mana", 山札: "deck", シールドゾーン: "shield", 超次元ゾーン: "hyper", バトルゾーン: "battle" }, z = (t) => Z[Object.keys(Z).find((k) => String(t).startsWith(k))];
const all = (st, o = []) => { for (const x of [].concat(st || [])) { if (!x || typeof x !== "object") continue; o.push(x); for (const v of Object.values(x)) if (v && typeof v === "object") all(v, o); } return o; };
const N = "(\\d+)", CR = "([^、。▶►「」]{0,30}?)(?:クリーチャー|エレメント)", END = "(?=する|し[、。]|してもよい|させる|さ)";
// [文の形, (m) => [説明, 手順を見る関数]]
const oa = (who, zone, n, to) => (x) => x.k === "oact" && (!who || x.who === who) && (!zone || x.zone === zone || x.zone2 === zone) && (n == null || +x.n === n || x.dynN) && (!to || x.to === to || x.alt === to);
const pk = (from, n, to) => (x) => x.k === "pick" && (!from || [x.from, x.from2, x.from3, x.from4].includes(from)) && (n == null || +x.n === n || x.dynN) && (!to || x.to === to || x.alt === to);
const lim = (f, t) => { const s = String(t), a = s.match(/コスト(\d+)以下/), b = s.match(/パワー(\d+)以下/), J = JSON.stringify(f || {}); return (!a || J.includes(`"max":${a[1]}`) || J.includes(`:${a[1]}`)) && (!b || J.includes(`:${b[1]}`)); };
const RULE = [
  [`相手は(?:自身の|自分自身の)?手札(?:を|から)(?:カードを)?${N}枚(?:選び|選んで)?、?捨てる`, (m) => (x) => oa("opp", "hand", +m[1], "grave")(x)],
  [`相手の手札を${N}枚、?見ないで選び、?捨てさせ`, (m) => (x) => oa(null, "hand", +m[1], "grave")(x)],
  [`(?<!相手は|プレイヤーは|それぞれ|相手も)(?:^|。|、)カードを${N}枚(?:まで)?引`, (m) => (x) => (x.k === "draw" || x.draw) && (+x.n === +m[1] || +x.draw === +m[1])],
  [`(?<!相手の|の)(?:^|。|、)自分の山札の上から${N}枚(?:目)?を(?:タップして|裏向きにして|裏向きで)?、?(?:自分の)?(マナゾーン|墓地)に(?:置|加)`, (m) => (x) => (x.k === "top" && +x.n === +m[1] && x.to === z(m[2]))],
  [`(?:^|。|、)自分の山札の上から${N}枚(?:目)?を、?(?:裏向きのまま、?)?シールド化`, (m) => (x) => x.k === "top" && +x.n === +m[1] && x.to === "shield"],
  [`(?<!自分と|自分または)相手の${CR}を${N}(?:体|つ)(?:まで)?選び、?破壊${END}`, (m) => (x) => (oa("me", "battle", +m[2], "grave")(x) && lim(x.f, m[1]))],
  [`(?<!自分と|自分または)相手の${CR}を${N}(?:体|つ)(?:まで)?選び、?(?:持ち主の)(手札|マナゾーン|山札|墓地|超次元ゾーン)に`, (m) => (x) => (oa("me", "battle", +m[2], z(m[3]))(x) && lim(x.f, m[1]))],
  [`(?<!自分と|自分または)相手の${CR}を${N}(?:体|つ)(?:まで)?選び、?シールド化`, (m) => (x) => oa("me", "battle", +m[2], "shield")(x)],
  [`(?<!自分と|自分または)相手の${CR}を${N}(?:体|つ)(?:まで)?選び、?タップ`, (m) => (x) => oa("me", "battle", +m[2], "tap")(x)],
  [`(?<!自分と|自分または)相手の${CR}(?:を)?すべて(?:を)?、?破壊${END}`, (m) => (x) => oa("all", "battle", null, "grave")(x) && lim(x.f, m[1])],
  [`相手は自身の${CR}を${N}(?:体|つ)選び、?破壊`, (m) => (x) => oa("opp", "battle", +m[2], "grave")(x)],
  [`相手は自身の${CR}を${N}(?:体|つ)選び、?(?:自身の|持ち主の)?(手札|マナゾーン|山札)に`, (m) => (x) => oa("opp", "battle", +m[2], z(m[3]))(x)],
  [`(?:^|。|、)${CR}を${N}体(?:まで)?、?自分の(墓地|マナゾーン|手札|超次元ゾーン)から(?:バトルゾーンに)?出`, (m) => (x) => pk(z(m[3]), +m[2], "battle")(x) && lim(x.f, m[1])],
  [`(?:^|。|、)${CR}を${N}体(?:まで)?、?自分の(墓地|マナゾーン)から手札に戻`, (m) => (x) => pk(z(m[3]), +m[2], "hand")(x) && lim(x.f, m[1])],
  [`(?:^|。|、)(?:カード|呪文)を${N}枚(?:まで)?、?自分の(墓地|マナゾーン)から手札に戻`, (m) => (x) => pk(z(m[2]), +m[1], "hand")(x)],
  [`(?:^|。|、)自分の手札を${N}枚(?:選び|選んで)?、?捨て`, (m) => (x) => pk("hand", +m[1], "grave")(x)],
  [`(?:^|。|、)自分の手札を${N}枚(?:まで)?(?:選び)?、?(?:自分の)?(マナゾーン|山札|超次元ゾーン)に`, (m) => (x) => pk("hand", +m[1], z(m[2]))(x)],
  [`相手のシールドを${N}(?:つ|枚)(?:まで)?(?:選び、?)?ブレイク`, (m) => (x) => (x.k === "oact" && x.zone === "shield" && +x.n === +m[1])],
  [`相手のマナゾーン(?:から|にある)カードを${N}枚(?:まで)?(?:選び|選んで)、?(?:持ち主の)?(墓地|手札)に`, (m) => (x) => oa(null, "mana", +m[1], z(m[2]))(x)],
  [`(?:^|。|、)自分の${CR}を${N}(?:体|つ)(?:まで)?(?:選び)?、?破壊`, (m) => (x) => pk("battle", +m[2], "grave")(x)],
  [`(?:^|。|、)自分の${CR}を${N}(?:体|つ)(?:まで)?(?:選び)?、?(?:自分の)?(手札|マナゾーン)に(?:戻|置)`, (m) => (x) => pk("battle", +m[2], z(m[3]))(x)],
  [`(?:^|。|、)自分の山札の上から${N}枚を(?:見る|見て|見せ|表向きに)`, (m) => (x) => +x.n === +m[1] && /look|top|peek|reveal|fx/.test(x.k)],
  [`(?:^|。|、)相手はカードを${N}枚引`, (m) => (x) => /oact|opp/.test(x.k) && (+x.n === +m[1] || +x.draw === +m[1])],
  [`(?:^|。|、)相手のシールドを${N}(?:つ|枚)(?:まで)?選び、?(?:持ち主の)?(墓地|手札|マナゾーン|山札)に`, (m) => (x) => oa(null, "shield", +m[1], z(m[2]))(x)],
  [`(?:^|。|、)自分のシールドを${N}(?:つ|枚)(?:まで)?(?:選び、?|、)?(?:持ち主の|自分の)?(墓地|手札|マナゾーン|山札)に`, (m) => (x) => pk("shield", +m[1], z(m[2]))(x)],
  [`(?:^|。|、)自分の${CR}を${N}(?:体|つ)(?:まで)?(?:選び)?、?アンタップ`, (m) => (x) => pk("battle", +m[2], "untap")(x)],
  [`相手の${CR}すべてのパワーを-(\\d+)`, (m) => (x) => x.k === "oact" && x.who === "all" && Math.abs(x.power) === +m[2]],
  [`相手の${CR}を${N}体(?:まで)?選ぶ。(?:このターン|そのターン)、(?:その|それらの)クリーチャーのパワーを-(\\d+)`, (m) => (x) => x.k === "oact" && +x.n === +m[2] && Math.abs(x.power) === +m[3]],
].map(([r, f]) => [new RegExp(r, "g"), f]);
// 文の中の条件・期間が、手順のどこかにあるか（説明の文字は除いて探す）
const strip = (x) => JSON.stringify(x, (k, v) => (/^(?:text|cond|label|title)$/.test(k) ? undefined : v));
const ATTR = [
  [/コスト(\d+)以下/g, (m, J) => J.includes(`:${m[1]}`) || J.includes(`"${m[1]}"`)], [/コスト(\d+)以上/g, (m, J) => J.includes(`:${m[1]}`)], [/パワー(\d+)以下/g, (m, J) => J.includes(`:${m[1]}`)], [/パワー(\d+)以上/g, (m, J) => J.includes(`:${m[1]}`)],
  [/パワーを([-+]\d+)/g, (m, J) => J.includes(String(+m[1])) || J.includes(m[1].slice(1))],
  [/進化ではない/g, (m, J) => /noEvo|notEvo|evo/i.test(J)], [/多色/g, (m, J) => /multi|多色|civN|minCiv/.test(J)],
  [/(?<!より|かわりに)次の自分のターンのはじめまで/g, (m, J) => /mystart|frz|FRZ|nx|untilMy/.test(J)], [/次の相手のターンの終わりまで/g, (m, J) => /opp|until|nx/.test(J)],
  [/(?:自分|相手)の他の/g, (m, J) => /other|"o":1|noSelf/.test(J)], [/アンタップしている/g, (m, J) => /untapped|unT|tapS/.test(J)], [/(?<!アン)タップしている/g, (m, J) => /tapped|tapS/.test(J)],
  [/「(ブロッカー|S・トリガー|スピードアタッカー|W・ブレイカー|T・ブレイカー|マッハファイター|スレイヤー)」(?:を持つ|を与え|を得)/g, (m, J) => J.includes(m[1])],
  [/(?:^|[、。])(?:相手の|自分の)?(光|水|闇|火|自然)の(?=[^、。]*(?:クリーチャー|カード|呪文))/g, (m, J) => J.includes(m[1])],
];
const rx = process.argv[2] && new RegExp(process.argv[2]); let n = 0, k = 0, bad = 0;
for (const name in T) {
  if (rx && !rx.test(name)) continue;
  for (const e of [].concat(T[name])) for (const l0 of E.cleanText(e).normalize("NFKC").replace(/\([^()]*\)/g, "").split("\n") /* SoloPlay と同じ、整えた後の文 */) {
    const l = l0.trim(), body = l.replace(/^[►▶・]\s*/, "").replace(/^(?:<[^>]*>|[A-Z]+[-−]|[^「」。、]{1,14}[:：])\s*/, "").replace(/^(?:[^、。]*?(?:時|はじめに|終わりに|たび|たびに))、/, ""); if (!body) continue;
    const hits = RULE.flatMap(([re, f]) => [...body.matchAll(re)].map((m) => [m[0], f(m)])); if (!hits.length && !process.env.ATTR) continue;
    let p; try { p = E.parseBody(body); } catch (x) { console.log("ERR", name, x.message); continue; }
    if (!p || !p.length) continue; n++;
    if (JSON.stringify(p).match(/"k":"(manual|opp)"/) && !process.env.ALL) continue; /* 「各ターンはじめて〜」など、きっかけの文が外しきれなかった行（別の所で動く） */
    const A = all(p);
    if (process.env.ATTR) { const J = strip(p); for (const [re, f] of ATTR) for (const m of body.matchAll(re)) { k++; if (!f(m, J)) { bad++; console.log(`${name}｜${m[0]}｜${l.slice(0, 220)}｜→ ${J.slice(0, 330)}`); } } continue; }
    if (process.env.MAY) { for (const [re, f0] of RULE) for (const m of body.matchAll(re)) { const f = f0(m), rest = body.slice(m.index + m[0].length).split("。")[0], may = /もよい/.test(rest) || /まで/.test(m[0]), xs = A.filter((x) => { try { return f(x); } catch { return false; } }); if (!xs.length || /、/.test(rest)) continue; k++; const om = (x) => !!(x.may || x.upTo || x.free); if (may ? !xs.some(om) && !/"modes"/.test(JSON.stringify(p)) : xs.every((x) => x.may || x.upTo)) { bad++; console.log(`${name}｜${may ? "してもよい→必ず" : "必ず→してもよい"}｜${m[0]}${rest.slice(0, 20)}｜${l.slice(0, 160)}｜→ ${strip(xs[0]).slice(0, 200)}`); } } continue; }
    for (const [t, f] of hits) { k++; if (!A.some((x) => { try { return f(x); } catch { return false; } })) { bad++; console.log(`${name}｜${t.replace(/^[。、]/, "")}｜${l.slice(0, 150)}｜→ ${JSON.stringify(p).slice(0, 330)}`); } }
  }
}
console.log(`== ${n}行・${k}か所をくらべて、ない物 ${bad}`);
