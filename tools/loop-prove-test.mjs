// 「次もまた同じ手順で始められるか」の決まり（src/loopProve.js の nextLap・deckSee・searchOk・manaSteady、loopMacro.js の deckMiss）。成り立つ例と、認めない例
import { nextLap, deckSee, searchOk } from "../src/loopProve.js";
import { deckMiss, deckText } from "../src/loopMacro.js";
let ng = 0;
const ok = (n, c, x) => (c ? console.log(`OK  ${n}`) : (ng++, console.log(`NG  ${n}`, JSON.stringify(x))));
// 盤面：山札などは「名前#番号」の並び
const B = (o) => { const cards = {}, z = {}; for (const k of ["deck", "hand", "mana", "grave", "battle", "shield", "look", "hyper"]) z[k] = (o[k] || []).map((x) => { const t = x.endsWith("*"), id = x.replace("*", ""); cards[id] = { n: id.split("#")[0], tap: t }; return id; }); return { z, cards, turn: 1 }; };
const parts = (o) => ({ hand: [], battle: [], grave: [], hyper: [], mana: [], shield: 0, free: 0, deck: 0, ...o });
const op = (id, x = {}) => ({ k: "use", ref: { id, n: id.split("#")[0], z: "hand" }, ...x });
const run = (a, b, o) => nextLap({ A: { s: B(a), kd: new Set(o.ka || []) }, B: { s: B(b), kd: new Set(o.kb || []) }, ops: o.ops, parts: o.parts || parts({}), srch: o.srch || null, pulls: o.pulls || [], low: o.low, steady: o.steady });
{ // 関係ない札
  const o = { ops: [op("甲#1")], parts: parts({ hand: ["甲"] }) };
  ok("関係ない札が手札で入れかわっても認める", run({ hand: ["甲#1", "乙#1"], deck: ["丙#1", "丁#1"] }, { hand: ["甲#1", "丙#1"], deck: ["乙#1", "丁#1"] }, o).ok);
  ok("墓地がふえるだけなら、いくらでも", (() => { const r = run({ hand: ["甲#1"], grave: [], deck: ["丙#1"] }, { hand: ["甲#1"], grave: ["丙#1"], deck: ["丙#2"] }, o); return r.ok && r.left == null && r.net.some((x) => x.l === "墓地" && x.n === 1); })());
  const r = run({ hand: ["甲#1", "乙#1"], deck: ["丙#1"] }, { hand: ["乙#1"], deck: ["甲#1", "丙#1"] }, o);
  ok("★要る札が山札に行ったままは認めない", !r.ok && /山札に行ったまま/.test(r.why), r);
  const r2 = run({ hand: ["甲#1"], deck: ["丙#1"] }, { hand: [], grave: ["甲#1"], deck: ["丙#1"] }, o);
  ok("★要る札が墓地に行ったままは認めない", !r2.ok && /手札に戻っていない/.test(r2.why), r2);
}
{ // 減っていく物は、回れる周の数を出す
  const D = (n) => Array.from({ length: n }, (_, i) => `丙#${i + 1}`), o = { ops: [op("甲#1")], parts: parts({ hand: ["甲"] }), low: 9 };
  const r = run({ hand: ["甲#1"], deck: D(10) }, { hand: ["甲#1", "丙#10"], deck: D(9) }, o);
  ok("山札が1周で1枚へる：引き切って負ける前まで（残り9枚 → あと8周）", r.ok && r.left === 8, r);
  ok("始まりの盤面の条件に、山札の枚数が出る", r.dk && r.dk.min === 2, r.dk);
  const h = run({ hand: ["甲#1", "乙#1", "乙#2", "乙#3"] }, { hand: ["甲#1", "乙#2", "乙#3"], grave: ["乙#1"] }, { ops: [op("甲#1"), op("乙#1")], parts: parts({ hand: ["甲", "乙"] }) });
  ok("手札の部品が1周で1枚へる：残り2枚であと2周", h.ok && h.left === 2, h);
  const m = run({ mana: ["緑#1", "緑#2", "緑#3"] }, { mana: ["緑#1*", "緑#2", "緑#3"] }, { ops: [op("甲#1")], parts: parts({ free: 1 }) });
  ok("使えるマナが1枚ずつへる：あと2周", m.ok && m.left === 2, m);
  ok("★使えるマナが足りないと認めない", !run({ mana: ["緑#1", "緑#2"] }, { mana: ["緑#1*", "緑#2*"] }, { ops: [op("甲#1")], parts: parts({ free: 1 }) }).ok);
}
{ // 山札が固定されている
  const a = { deck: ["丙#1", "甲#1", "丁#1"], hand: ["乙#1"] }, o = { ops: [op("乙#1"), op("甲#1")], parts: parts({ hand: ["乙"] }), low: 1 }, pull = (kn) => [{ id: "丙#1", at: 0, kn }, { id: "甲#1", at: 0, kn }];
  const same = run(a, { deck: ["丙#1", "甲#1", "丁#1"], hand: ["乙#1"] }, { ...o, ka: ["甲#1"], kb: ["甲#1"], pulls: pull(true) });
  ok("本人が知っている並びが元に戻れば認める", same.ok && same.dk.at.length === 1 && same.dk.at[0].i === 1 && same.dk.at[0].n === "甲", same);
  ok("関係ない札（1枚目・3枚目）の順番は見ない", run(a, { deck: ["丁#1", "甲#1", "丙#1"], hand: ["乙#1"] }, { ...o, ka: ["甲#1"], kb: ["甲#1"], pulls: pull(true) }).ok);
  const moved = run(a, { deck: ["甲#1", "丙#1", "丁#1"], hand: ["乙#1"] }, { ...o, ka: ["甲#1"], kb: ["甲#1"], pulls: pull(true) });
  ok("★要る札の位置がずれていたら認めない", !moved.ok && moved.deck, moved);
  ok("★切り直しで中身が分からなくなったら、並びが同じでも認めない", !run(a, { deck: ["丙#1", "甲#1", "丁#1"], hand: ["乙#1"] }, { ...o, ka: ["甲#1"], kb: [], pulls: pull(true) }).ok);
  const blind = run(a, { deck: ["丙#1", "甲#1", "丁#1"], hand: ["乙#1"] }, { ...o, pulls: pull(false) });
  ok("★知らない山札から引いた札を使う1周は認めない", !blind.ok && /次の周でも来るとは言えない/.test(blind.why), blind);
  const own = run({ deck: ["丁#1"], hand: ["乙#1", "甲#1"] }, { deck: ["丁#1"], hand: ["乙#1", "甲#1"] }, { ops: [op("乙#1"), op("甲#1")], parts: parts({ hand: ["乙", "甲"] }), pulls: [{ id: "甲#1", at: 0, kn: true }], low: 1 });
  ok("自分で上に置いて引き直した札は、始まりの条件に入らない", own.ok && !(own.dk && own.dk.at.length), own);
}
{ // 好きなだけめくって取る
  const pick = { k: "do", sl: "pick|look|hand|", rnd: true, refs: [{ id: "甲#1", n: "甲", z: "look" }], q: 5 }, s = { ok: true, names: ["甲"], why: "" }, bad = { ok: false, names: ["甲"], why: "《甲》を取るまで好きなだけめくれることが分からない" };
  const a = { deck: ["甲#1", "丙#1", "丁#1", "丁#2", "丁#3"], hand: ["乙#1"] }, o = { ops: [op("乙#1"), pick], parts: parts({ hand: ["乙"] }), pulls: [{ id: "甲#1", at: 0, kn: false }], low: 5 };
  const r = run(a, a, { ...o, srch: s });
  ok("必ず取れる形なら認める。条件は「山札に《甲》がある」だけ", r.ok && r.dk.in[0] === "甲" && !r.dk.at.length, r);
  const n = run(a, a, { ...o, srch: bad });
  ok("★たまたまめくれただけは認めない", !n.ok && n.deck, n);
  ok("山札を全部見る時は、たまたまではない", run(a, a, { ...o, srch: bad, pulls: [{ id: "甲#1", at: 0, kn: false, all: true }] }).ok);
  const z = (deck, hand) => ({ q: 0, z: { deck, hand, mana: ["緑"] }, res: { mana: 1, cr: 1 }, stk: {}, once: [] });
  ok("めくる動きだけで元に戻る：成立", searchOk([{ ...z(["甲", "丙"], ["乙"]), q: 1 }, { ...z(["丙"], ["乙", "甲"]), q: 6 }], [pick]).ok);
  ok("★めくるたびにほかの手札がへる：不成立", !searchOk([{ ...z(["甲", "丙"], ["乙", "丁"]), q: 1 }, { ...z(["丙"], ["乙", "甲"]), q: 6 }], [pick]).ok);
  ok("★ターンに1回の効果でめくる：不成立", !searchOk([{ ...z(["甲", "丙"], ["乙"]), q: 1 }, { ...z(["丙"], ["乙", "甲"]), q: 6, once: ["x"] }], [pick]).ok);
  ok("★めくるたびに使えるマナがへる：不成立", !searchOk([{ ...z(["甲", "丙"], ["乙"]), q: 1 }, { ...z(["丙"], ["乙", "甲"]), q: 6, res: { mana: 0, cr: 1 } }], [pick]).ok);
}
{ // 本人が中身を知っているカード
  const K = new Set(), s = (o) => B(o);
  deckSee(K, s({ deck: ["丙#1"], look: ["甲#1", "乙#1"] }), s({ deck: ["甲#1", "乙#1", "丙#1"] }), false, "見ているカード2枚を山札の上へ");
  ok("見て戻した札は知っている", K.has("甲#1") && K.has("乙#1") && !K.has("丙#1"), [...K]);
  const l = deckSee(K, s({ deck: ["甲#1", "乙#1", "丙#1"] }), s({ deck: ["乙#1", "丙#1"], hand: ["甲#1"] }), false, "1枚引く");
  ok("引いた札が知っていた札か、上から何枚目だったかが分かる", l.length === 1 && l[0].kn && l[0].at === 0 && !K.has("甲#1"), l);
  deckSee(K, s({ deck: ["乙#1", "丙#1"], shield: ["丁#1"] }), s({ deck: ["乙#1", "丙#1", "丁#1"] }), false, "");
  ok("裏向きのシールドから山札へ行った札は知らない", !K.has("丁#1") && K.has("乙#1"), [...K]);
  deckSee(K, s({ deck: ["乙#1", "丙#1"], look: ["戊#1", "己#1"] }), s({ deck: ["乙#1", "丙#1", "己#1", "戊#1"] }), true, "残り2枚をシャッフルして山札の下へ");
  ok("好きな順番ではなく混ぜて下に置いた札は知らない。上の並びはそのまま", !K.has("戊#1") && K.has("乙#1"), [...K]);
  deckSee(K, s({ deck: ["乙#1", "丙#1"] }), s({ deck: ["丙#1", "乙#1"] }), true, "山札をシャッフル");
  ok("切り直したら全部分からなくなる", !K.size, [...K]);
}
{ // 盤面が山札の条件に合うか
  const dk = { at: [{ i: 1, n: "甲" }], in: ["乙"], min: 3 }, g = B({ deck: ["丙#1", "甲#1", "乙#1"] });
  ok("条件に合う", !deckMiss(dk, g, new Set(["甲#1"])).length);
  const m = deckMiss(dk, g, new Set());
  ok("★本人が知らない並びは、合っていても「分かっていない」と出す（中身をもらさない）", m.length === 1 && /分かっていない/.test(m[0]), m);
  ok("知っていてちがう時は、足りない所を出す", /《甲》ではない/.test(deckMiss({ at: [{ i: 0, n: "甲" }] }, g, new Set(["丙#1"]))[0]));
  ok("枚数が足りない", /1枚足りない/.test(deckMiss({ min: 4 }, g, new Set())[0]));
  ok("山札にあるかは、見えている所に全部ある時だけ「ない」と言う", /山札に《乙》がない/.test(deckMiss({ in: ["乙"] }, B({ hand: ["乙#1"], deck: ["丙#1"] }), new Set())[0]) && !deckMiss({ in: ["乙"] }, B({ shield: ["乙#1"], deck: ["丙#1"] }), new Set()).length);
  ok("条件の文", deckText(dk).join() === "上から2枚目が《甲》,《乙》がある（順番は問わない）,3枚以上", deckText(dk));
}
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
