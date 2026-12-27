// CPUと構築する：組み方の会話（2026-12-26〜）。対戦の教え（cpuTalk.js）と同じ考え方：Gemini が主役で考え、使えない時は端末の中で読む。
// ・1つの言葉に Gemini へのお願いは1回だけ。カードの略称は、対戦のチャットと同じ呼び名の表（cardNick.js）で正式名に直す
// ・教えは buildTeach.js に残す（対戦の教えとは別）。CPUの思いつきは、本人が「覚えて」を押した時だけ残す
import { askThink, nickGate } from "../cpuTalk.js";
import { loadWords } from "../cpu.js"; // 本人が教えた言葉の意味
import { looksAsk, looksUndo, looksTeach, loadTeach, addTeach, dropTeach, readTeach, teachPrompt, parseTeach, teachLabel, scopeLabel, effsLabel, fLabel, HARD, nameScope, aboutBuild } from "./buildTeach.js";
import { sceneOf, applies, seenIn, deckLine, statText } from "./buildTeachUse.js";
import { resolveName } from "./buildGen.js";
import { short, textOf } from "./buildCards.js";

const hintsOf = (o) => ({ decks: o.deckNames || [], races: o.ctx.races || [], name: (s) => resolveName(o.ctx, s) });
const csDecks = (o) => o.ctx.decks.filter((d) => d.src === "tier");
const sceneFor = (d, o) => sceneOf({ cards: d.cards, names: [], deckNames: [d.name], kind: "", reg: o.reg, env: o.env, lookup: o.ctx.find, infoOf: o.ctx.infoOf });
const pick = (list, seed) => list[[...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % list.length];

// 増やした時に減る物・減らした時に困る事（短く）
const MORE = { trigger: "自分から動く札が減って、攻めが遅くなりやすい", def: "自分から動く札が減って、攻めが遅くなりやすい", blocker: "攻める札が減りやすい", fin: "重い札が手札にたまりやすい", early: "あとから引いた時に弱い札が増える", low: "あとから引いた時に弱い札が増える", removal: "相手が何も出してこない時に余りやすい", draw: "盤面に触れない札が増えて、押されやすい", boost: "マナはのびるけど、使う札が足りなくなりやすい", lock: "刺さらない相手の時に余りやすい" };
const LESS = { trigger: "速い相手に一気に押し切られやすい", def: "速い相手に一気に押し切られやすい", fin: "決めきれずに長引きやすい", early: "最初の動きが遅れやすい", low: "最初の動きが遅れやすい", removal: "相手の強いクリーチャーを残しやすい", draw: "手札が先に切れやすい", boost: "切り札が間に合わないことがある" };
const roleKey = (f) => (f.role ? f.role : f.cmax != null && f.cmax <= 3 ? "low" : f.cmin != null && f.cmin >= 6 ? "fin" : "");

// 教えへの自分の考え（入賞リストの数字と比べる）
function thought(e, l, o, U) {
  const ds = csDecks(o).filter((d) => applies({ ...l, off: false }, sceneFor(d, o)));
  const use = ds.length ? ds : csDecks(o);
  const who = ds.length && ds.length < csDecks(o).length ? `その形の入賞リスト${ds.length}個` : `今週の入賞リスト${use.length}個`;
  if (e.a === "pair") return `${fLabel(e.if)}が入っていない時は、この話は気にしないでおく。`;
  if (e.a === "four") return "引きたい札を引きやすくなるから賛成。1枚で足りる切り札や、決まりで1枚までの札だけは別にするね。";
  if (e.a === "civmin") return "色が足りなくて何もできない負けは減ると思う。多色のカードは、それぞれの文明で数えるね。";
  if (e.a === "avg" || e.a === "colors" || e.a === "kinds") {
    const val = use.map((d) => (e.a === "kinds" ? d.cards.length : e.a === "avg" ? +(deckLine("", d.cards, U).match(/平均コスト([\d.]+)/) || [])[1] : new Set(d.cards.flatMap((c) => (U.infoOf(c.n) || { civ: [] }).civ.filter((v) => /[火水自然光闇]/.test(v)))).size)).filter((x) => Number.isFinite(x));
    if (!val.length) return "";
    const lo = Math.min(...val), hi = Math.max(...val), avg = Math.round((val.reduce((a, x) => a + x, 0) / val.length) * 10) / 10;
    const out = e.op === "<=" ? e.v < lo : e.v > hi;
    const nm = { avg: "平均コスト", colors: "色の数", kinds: "カードの種類" }[e.a];
    return `${who}の${nm}は${lo}〜${hi}（ならすと${avg}）。${out ? "それより外の数だから、組むとだいぶ形が変わる。強さがどう動いたかは、対戦で測って見せるね。" : "入賞リストにもある形だから、合っていると思う。"}`;
  }
  const s = seenIn(e.f, use, U);
  if (!s) return "";
  if (e.f.names) {
    const has = csDecks(o).filter((d) => d.cards.some((c) => e.f.names.includes(c.n))).length;
    return has ? `今週の入賞リスト${csDecks(o).length}個のうち${has}個に入っている札だね。` : `今週の入賞リストには入っていない札だから、強さは対戦で測って確かめるね。`;
  }
  const rk = roleKey(e.f);
  const base = `${who}は平均${s.avg}枚（${s.min === s.max ? s.min : `${s.min}〜${s.max}`}枚）`;
  if (e.a === "lean") return e.v > 0 ? `${base}。まずは入賞リストより${Math.abs(e.v) >= 2 ? 5 : 3}枚くらい増やす所から考える。${MORE[rk] ? `増やしすぎると${MORE[rk]}から、そこは見ておくね。` : ""}` : `${base}。まずは${Math.abs(e.v) >= 2 ? 5 : 3}枚くらい減らす所から考える。${LESS[rk] ? `減らしすぎると${LESS[rk]}から、そこは見ておくね。` : ""}`;
  // もう守れている入賞リストの数で、無理のない教えかを見る
  const okN = use.filter((d) => { const h = seenIn(e.f, [d], U).avg; return e.op === ">=" ? h >= e.v : h <= e.v; }).length;
  const some = okN > 0 && okN < use.length * 0.6 ? `${base}で、もう守れているのは${okN}個。ほかは${e.op === ">=" ? "増やす" : "減らす"}ことになるから、${(e.op === ">=" ? MORE : LESS)[rk] ? `${(e.op === ">=" ? MORE : LESS)[rk]}のが少し気になる。` : "形が少し変わる。"}弱くなる時は差を見せるね。` : "";
  if (some) return some;
  if (e.op === ">=") {
    if (e.v > s.max) return `${base}だから、${e.v}枚はかなり多い。${MORE[rk] ? `${MORE[rk]}のが気になる。` : ""}教わったとおりに組んで、弱くなる時は差を見せるね。`;
    return e.v <= s.min ? `${base}だから、無理なく守れると思う。` : `${base}だから、合っていると思う。`;
  }
  if (e.v < s.min) return `${base}だから、${e.v}枚までにすると入賞リストより少なくなる。${LESS[rk] ? `${LESS[rk]}のが気になる。` : ""}教わったとおりに組んで、弱くなる時は差を見せるね。`;
  return e.v >= s.max ? `${base}だから、無理なく守れると思う。` : `${base}だから、合っていると思う。`;
}
const opposite = (l, items) => {
  const dir = (e) => (e.a === "lean" ? Math.sign(e.v) : e.op === ">=" ? 1 : -1);
  const key = (e) => JSON.stringify(e.f || e.a);
  const cs = (x) => JSON.stringify((x.cond || []).map((c) => c.k + c.v).sort());
  return items.find((o) => !o.off && cs(o) === cs(l) && (o.eff || []).some((a) => ["n", "lean", "avg", "kinds"].includes(a.a) && l.eff.some((b) => key(a) === key(b) && dir(a) !== dir(b) && !(a.a === "n" && b.a === "n" && (dir(a) > 0 ? a.v <= b.v : a.v >= b.v)))));
};
export function localReply(lessons, o, old = []) {
  const U = { infoOf: o.ctx.infoOf };
  const l = lessons[0];
  if (!l.eff.length) return { reply: pick(["何のカードを、増やすのか減らすのか、そこだけ決めきれなかった。「S・トリガーを8枚以上」みたいに、何を何枚か一言もらえる？", "言いたい事の向きはわかる気がするけど、デッキのどこを変えればいいかまで読めなかった。何を増やす（減らす）話？"], l.src), ask: true };
  const onlyCard = (x) => (x.cond || []).length && x.cond.every((c) => c.k === "card" && x.eff.some((e) => e.f && e.f.names && e.f.names.includes(c.v)));
  const what = lessons.map((x) => `${onlyCard(x) ? "" : (x.cond || []).length ? scopeLabel(x) + "は、" : (x.not || []).length ? scopeLabel(x).replace(/^.*（|の時は別）$/g, "") + "の時のほかは、" : ""}${effsLabel(x)}`).join("。");
  const all = !l.cond.length && !l.not.length;
  const card = (l.cond || []).length && l.cond.every((c) => c.k === "card");
  const head = l.hard ? pick([`${what}。これは必ず守る。`, `${what}、だね。ここは外さないで組む。`], l.src) : pick([`${what}、だね。${all ? "どのデッキを組む時も考えるようにする。" : ""}`, `${what}。${all ? "どのデッキでも、これに寄せて組んでみる。" : card ? "このカードを使う時は、そうする。" : (l.cond || []).length ? "その時だけ、寄せて組むね。" : "ふだんは、これに寄せて組むね。"}`], l.src);
  const parts = [head];
  if (l.why) parts.push(`「${l.why}」から、というのもいっしょに覚えた。`);
  const sc = (l.cond || []).find((c) => c.k === "env");
  if (sc && csDecks(o).length) {
    const sh = sceneFor(csDecks(o)[0], o).envShare(sc.v);
    parts.push(sh >= 0.25 ? `いまの環境だと${sc.v}は${Math.round(sh * 100)}%くらいいるから、もう出番だと思う。` : `いまの環境だと${sc.v}は${Math.round(sh * 100)}%くらいだから、まだ使わない。増えてきたら使うね。`);
  } else parts.push(thought(l.eff[0], l, o, U));
  const op = opposite(l, old);
  if (op) parts.push(`前に聞いた「${teachLabel(op)}」とは逆向きだから、今は新しいほうを使う。`);
  return { reply: parts.filter(Boolean).join("") };
}
// 質問への答え（端末の中でわかる分）
function localAnswer(t, o) {
  const U = { infoOf: o.ctx.infoOf };
  const items = loadTeach().items.filter((x) => !x.off);
  if (/(?:何|なに)を?(?:覚え|教わ|知って)|覚えてる(?:こと|事)/.test(t)) return items.length ? `組み方は${items.length}個教わっている。\n${items.slice(-5).map((x) => `・${teachLabel(x)}`).join("\n")}\n全部は「覚えたこと」で見られるよ。` : "組み方は、まだ何も教わっていない。気をつけている事を、ふだんの言葉で話してくれたら覚えるよ。";
  const d = o.deck;
  const nm = (t.match(/《([^》]+)》/) || [])[1];
  if (d && nm && /なぜ|なんで|どうして|理由/.test(t)) {
    const c = d.cards.find((x) => x.n === nm || x.n.includes(nm));
    if (c) return `「${d.label}」の${short(c.n)}は${c.q}枚。${((d.why || {})[c.n] || ["入賞リストに入っているカードだから"]).join("。")}。`;
    return `${short(nm)}は「${d.label}」には入っていない。`;
  }
  const l = readTeach(t.replace(/[?？]/g, "").replace(/何枚(?:くらい|が|に)?/, "8枚"), hintsOf(o))[0];
  const e = /何枚/.test(t) && l.eff.find((x) => x.a === "n");
  if (e) {
    const s = seenIn(e.f, csDecks(o), U);
    if (s) return `今週の入賞リスト${s.n}個だと、${fLabel(e.f)}は平均${s.avg}枚（${s.min}〜${s.max}枚）。${csDecks(o).slice(0, 4).map((x) => `${x.name}${seenIn(e.f, [x], U).avg}枚`).join("、")}だよ。`;
  }
  return "";
}

// o：{ ctx, env, db, reg, deckNames, deck（いま見ている案 { label, cards, why }）, chat:[{who,t}], ask（前の聞き返し { text, id }）, edit（直す教えの id）, ai（テスト用 { readKey, call }） }
// → { reply, lessons:[覚えた教え], ideas:[CPUの思いつき], ask（次に続きを待つ文）, said }
export async function talkBuild(raw, o) {
  // デッキ名（「レッドゾーンなら」）は、同じ名前のカードと取りちがえないように、いったん隠す
  const hid = [];
  const masked = (o.deckNames || []).filter((n) => n && n.length >= 3).sort((a, b) => b.length - a.length).reduce((s, n) => s.split(n).join(s.includes(n) && !s.includes(`《${n}`) ? String.fromCharCode(0xe000 + hid.push(n) - 1) : n), String(raw || ""));
  const back = (s) => String(s || "").replace(/[\ue000-\ue0ff]/g, (c) => hid[c.charCodeAt(0) - 0xe000] || "");
  const g0 = nickGate(masked, { db: o.db, place: "build", cards: [...new Set([...(o.deck ? o.deck.cards : []), ...csDecks(o).flatMap((d) => d.cards)].map((c) => c.n))] });
  if (g0.say) return { reply: back(g0.say), lessons: [], nick: true };
  const g = { ...g0, text: back(g0.text), note: (r) => back(g0.note(r)) };
  const t = g.text;
  const H = hintsOf(o);
  const store = loadTeach();
  const old = store.items.filter((x) => x.id !== o.edit);
  if (looksUndo(t) && t.length <= 24 && old.length) {
    const last = [...old].sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    dropTeach(last.id);
    return { reply: `「${teachLabel(last)}」を忘れたよ。`, lessons: [], undo: last };
  }
  const now = Date.now();
  const keep = (list, src) => addTeach(list.map((l, i) => ({ ...l, src, at: now + i, ...(o.edit && i === 0 ? { id: o.edit } : {}) })));
  const full = o.ask && t.length <= 40 ? `${o.ask.text.replace(/[。]$/, "")}。${t}` : t;
  const done = () => full !== t && o.ask.id && dropTeach(o.ask.id); // 聞き返した文は、答えといっしょに覚え直す
  // Gemini
  const names = [...full.matchAll(/《([^》]+)》/g)].map((m) => resolveName(o.ctx, m[1])).filter(Boolean);
  const U = { infoOf: o.ctx.infoOf };
  const S = {
    deck: o.deck ? `${deckLine(o.deck.label, o.deck.cards, U)}\n${o.deck.cards.map((c) => `${short(c.n)}×${c.q}`).join(" ")}` : "",
    stats: statText(csDecks(o), U),
    chat: o.chat || [],
    words: loadWords(),
    rules: old.filter((x) => !x.off).map((x) => ({ id: x.id, label: `${scopeLabel(x)}：${teachLabel(x)}` })),
    cards: names.slice(0, 6).map((n) => {
      const c = o.ctx.find(n);
      return `${short(n)} コスト${c && c.k}・${((c && c.c) || []).join("/")}：${textOf(c).replace(/\s+/g, " ").slice(0, 240)}`;
    }),
  };
  const r = parseTeach(await askThink(teachPrompt(full, S), o.ai || {}, 5000), H);
  if (r) {
    const mine = r.lessons.filter((x) => !x.idea).map((x) => ({ ...x, hard: x.hard && HARD.test(full) }));
    if (mine.length) done();
    const kept = mine.length ? keep(mine.map((x) => nameScope(x, full)), full) : [];
    const ids = new Set(old.map((x) => x.id));
    r.replace.filter((id) => ids.has(id)).forEach((id) => dropTeach(id));
    return { reply: g.note([r.reply, r.ask && !r.reply.includes(r.ask) ? r.ask : ""].filter(Boolean).join("\n")), lessons: kept, ideas: r.lessons.filter((x) => x.idea && x.eff.length), ask: r.ask ? { text: full, id: (kept[0] || {}).id } : null, ai: true };
  }
  // 端末の中で読む
  if (looksAsk(t) && !o.ask && !o.edit) {
    const a = localAnswer(t, o);
    if (a) return { reply: g.note(a), lessons: [] };
    if (!looksTeach(t, H)) return { reply: g.note("その質問には、いまは答えられない（よく考える時に使う Gemini につながらなかった）。「S・トリガーは何枚？」「何を覚えてる？」なら、いつでも答えられるよ。"), lessons: [] };
  }
  const les = readTeach(full, H);
  if (!les[0].eff.length && !aboutBuild(full)) return { reply: g.note(pick(["うん。デッキの話なら、組み方の考えでも、カードのことでも聞かせて。", "そうなんだ。組む時に気をつけている事があれば、それも教えてね。"], t)), lessons: [] };
  const lr = localReply(les, o, old);
  done();
  const kept = keep(les, full);
  return { reply: g.note(lr.reply), lessons: kept, ask: lr.ask ? { text: full, id: kept[0].id } : null };
}
export const rememberIdea = (l) => addTeach([{ ...l, idea: undefined, src: "CPUの提案", at: Date.now() }]);
