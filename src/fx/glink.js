// 続き18：G・リンクを3枚・4枚にも広げる（中央G・リンク「黒幕」・トライ・G・リンク《破壊神デス》・4体神《神王マクベス》）
// リンクは各カードの link（相手のカードの id）をたどった「まとまり」で見る。2枚の時はおたがいを指し、3枚目は今いるカードを指す。
//   linkGrp(s, id)       … id とリンクしているバトルゾーンのカードの Set（id をふくむ）
//   isLinked(s, id)      … ほかのカードとリンクしているか
//   linkMax(s, ids)      … そのまとまりがリンクできる上限（4体神 4・中央／トライ 3・ほか 2）（仮：となりの位置までは見ない）
//   glinkCands(s, id, gl, hasKw) … 出たクリーチャー id がリンクできるゴッド
//   glinkGroupFx(s, pre, afterId) … リンクして増えたまとまりで新しく満たした「〜でリンクした時」「〜体神になった時」の手順 [{ id, steps, text }]
//   metalRelink(s, goneId) … 《破壊神デス》が離れた時の《龍神メタル》（3体がリンクしていて）：リンクし直せる [{ metal, heavy }]

const txt = (c) => String((c && c.c && c.c.e) || "").normalize("NFKC");
const inBattle = (s, id) => id != null && (s.z.battle || []).includes(id) && s.cards[id];

export function linkGrp(s, id) {
  const grp = new Set(id == null ? [] : [id]);
  if (!inBattle(s, id)) return grp;
  let more = true;
  while (more) {
    more = false;
    for (const b of s.z.battle) {
      const l = s.cards[b] && s.cards[b].link;
      if (l == null || !inBattle(s, l)) continue;
      if (grp.has(b) && !grp.has(l)) (grp.add(l), (more = true));
      if (grp.has(l) && !grp.has(b)) (grp.add(b), (more = true));
    }
  }
  return grp;
}

// リンクしているゴッドは1体のクリーチャーとして扱う：コストは全部の合計（公式Q&A 40114・40115）。1枚ずつの「カード」を選ぶ時は、それぞれのコスト
const kNum = (c) => parseInt(String((c && c.k) || "").replace(/[^\d]/g, ""), 10) || 0;
export const linkCost = (s, id) => [...linkGrp(s, id)].reduce((a, g) => a + kNum(s.cards[g].c), 0);
// cond：選ぶ物の言い方。「クリーチャー」「エレメント」を選ぶ時は1体として（コストは合計・特性は全部：42978・40117）、「カード」を選ぶ時は1枚ずつ（40033）
const creF = (f, cond) => !!f && (/クリーチャー/.test(f.type || "") || !!f.anyF || /エレメント/.test(cond || ""));
// リンクしているゴッドの特性をまとめる：種族・文明・名前（_ln）は全部、コストは合計
const glMerge = (c, l, k) => ({ ...c, k: String(k), r: [...new Set([c, ...l].flatMap((x) => (x && x.r) || []))], c: [...new Set([c, ...l].flatMap((x) => (x && x.c) || []))].filter((v, _, a) => v !== "無色" || a.length === 1), _ln: [c, ...l].map((x) => x && x.n).filter(Boolean) });
// 40902：リンクしているゴッドの写し（ほかのカードがそのクリーチャーになる時）：パワー・コストは合計、能力は全部
export const lnkCopy = (c, l) => (l.length ? { ...glMerge(c, l, [c, ...l].reduce((a, x) => a + kNum(x), 0)), p: String([c, ...l].reduce((a, x) => a + (parseInt(x.p, 10) || 0), 0)), e: [c, ...l].map((x) => x.e || "").join("\n") } : c);
export const linkC = (s, id, f, c, all, cond) => (c && (all || creF(f, cond)) && inBattle(s, id) && linkGrp(s, id).size > 1 ? glMerge(c, [...linkGrp(s, id)].filter((g) => g !== id).map((g) => s.cards[g].c), linkCost(s, id)) : c);
export const glSnapC = (o, c, f, cond, cardOf) => (c && o && o.gk != null && creF(f, cond) ? glMerge(c, (o.gn || []).map((n) => cardOf && cardOf(n)).filter(Boolean), o.gk) : c); // 相手の画面の写しから（gn＝リンクしているほかのカードの名前）

export const isLinked = (s, id) => linkGrp(s, id).size > 1;

const glLine = (c) => txt(c).split("\n").map((x) => x.trim()).find((x) => /^(?:左|右|中央|トライ・)?G・リンク/.test(x)) || "";

export function linkMax(s, ids) {
  const ls = [...ids].map((g) => glLine(s.cards[g]));
  if (ls.some((l) => /上側|下側/.test(l))) return 4; // 神王（タイタス・オセロー・リア・マクベス）
  if (ls.every((l) => /^G・リンク《[^》]+》の右横または《[^》]+》の左横/.test(l))) return 5; // 五元神（フレイム・アゴン、ダーク・インドラ など。となりどうしだけつながる：42632）
  if (ls.some((l) => /^(?:中央G・リンク|トライ・G・リンク)/.test(l) || /その間/.test(l))) return 3;
  return 2;
}

// gl は glinkOf の結果、hasKw(card, kw) は「右G・リンク」などを持つか
const nm0 = (n) => String(n || "").normalize("NFKC").replace(/\s+/g, "");
// 《暗黒破壊神デス・フェニックス》は、G・リンクでは《破壊神デス》としても扱う（Q&A 40118・49107・49026：《極限龍神ヘヴィ》《極限龍神メタル》ともリンクする）
const asG = (n) => (/^暗黒破壊神デス・フェニックス$/.test(nm0(n)) ? "破壊神デス" : null);
// 左右（L・R）。中央・トライ・4体神は null
const sideL = (c) => { const l = glLine(c); return /^(?:中央|トライ)/.test(l) || /その間|上側|下側/.test(l) ? null : /^左|左横/.test(l) ? "L" : "R"; };
const sideOk = (s, all) => { const d = [...all].map((g) => sideL(s.cards[g])); return d.filter((x) => x === "L").length < 2 && d.filter((x) => x === "R").length < 2 && d.filter((x) => !x).length < 2; };
export function glinkCands(s, id, gl, hasKw, ig) {
  if (!gl || !inBattle(s, id)) return [];
  const mine = linkGrp(s, id);
  return s.z.battle.filter((g) => {
    if (g === id || mine.has(g) || !s.cards[g] || s.cards[g].up === false) return false;
    const w = s.cards[g];
    const hl = glLine(w);
    if (!hl || (ig && ig(w))) return false; // Q&A 49101・49019：バトルゾーンのゴッドが「G・リンク」を持たない・能力を無視されているなら、リンクできない
    // Q&A 42633：バトルゾーンにいるゴッドの「G・リンク」が、出るゴッドの名前を書いている時も（極限龍神ヘヴィ「《破壊神デス》…の左横」）
    if (!(gl.names.includes(w.n) || (gl.kws || []).some((k) => hasKw(w.c, k)) || hl.includes(`《${nm0((s.cards[id] || {}).n)}》`) || (asG((s.cards[id] || {}).n) && hl.includes(`《${asG(s.cards[id].n)}》`)) || (asG(w.n) && gl.names.includes(asG(w.n))))) return false;
    const grp = linkGrp(s, g);
    if (grp.size < 2 && mine.size < 2) return true;
    const all = new Set([...grp, ...mine]);
    if (linkMax(s, all) === 3 && !sideOk(s, all)) return false; // 真ん中のゴッドの同じ側には、2体つながらない
    if (all.size > linkMax(s, all)) return false;
    if (/^(左|右)G・リンク/.test(hl) && [...mine].some((x) => x !== id && glLine(s.cards[x]).slice(0, 5) === hl.slice(0, 5))) return false; // 同じ側には1枚だけ
    // 中央G・リンクのゴッドがいるまとまりには、その中央のゴッドの横にリンクする（左右のゴッドどうしの外側にはつながない）
    const mid = [...grp].find((x) => /^中央G・リンク/.test(glLine(s.cards[x])));
    return mid == null || mid === g;
  });
}
// 43482：まだバトルゾーンにいないゴッド ids のうち、出せばいまいるゴッド（to があれば、そのゴッドのまとまり）と直接リンクできるもの
// 中央G・リンクのゴッドがいる（または出る）なら、リンクを外してからつなげる（43480・43479・43475・43474）。間に別のゴッドをはさんではつなげない（42632）
export function glinkEnter(s, ids, glOf, hasKw, ig, to) {
  const near = to && to.length ? new Set(to.flatMap((g) => [...linkGrp(s, g)])) : null;
  return ids.filter((id) => {
    const c = s.cards[id];
    if (!c || !c.c) return false;
    const free = isCentral(c) || s.z.battle.some((b) => s.cards[b] && s.cards[b].up !== false && isCentral(s.cards[b]) && !(ig && ig(s.cards[b]) && linkGrp(s, b).size < 2));
    const cards = { ...s.cards, [id]: { ...c, up: true, link: null } };
    if (free) s.z.battle.forEach((b) => cards[b] && cards[b].link != null && (cards[b] = { ...cards[b], link: null }));
    return glinkCands({ ...s, cards, z: { ...s.z, battle: [...s.z.battle.filter((b) => b !== id), id] } }, id, glOf(c.c), hasKw, ig).some((g) => !near || near.has(g));
  });
}
// 1回の出る時に2体以上にリンクできるか（トライ・G・リンク「またはその間」だけ）
// 12-26：中央G・リンクも、左と右の両方にリンクして出せる（Q&A 43747・43753）
export const multiLink = (s, id) => /^トライ・G・リンク|^中央G・リンク|その間|^G・リンク《[^》]+》の右横または《[^》]+》の左横/.test(glLine(s.cards[id])); // 37726：五元神は両どなりとリンクできる

// pre：リンクする前のまとまり（Set の配列）。afterId：リンクしたカード（s はリンクした後の盤面）
export function glinkGroupFx(s, pre, afterId) {
  const grp = linkGrp(s, afterId);
  const out = [];
  for (const g of grp) {
    const c = s.cards[g];
    for (const l of txt(c).split("\n").map((x) => x.trim())) {
      let m;
      let hit = null;
      let body = "";
      if ((m = l.match(/^このクリーチャーがカード(\d+)枚でリンクした時、(.+)$/))) (hit = (n) => n >= +m[1]), (body = m[2]);
      else if ((m = l.match(/^このクリーチャーが(\d+)体神になった時、(.+)$/))) (hit = (n) => n >= +m[1]), (body = m[2]);
      else if ((m = l.match(/^このクリーチャーは、((?:《[^》]+》と?)+)の\d体とリンクした時、(.+)$/))) {
        const names = [...m[1].matchAll(/《([^》]+)》/g)].map((x) => x[1]);
        const has = (set) => names.every((nm) => [...set].some((x) => x !== g && s.cards[x] && s.cards[x].n === nm));
        hit = (n, set) => has(set);
        body = m[2];
      }
      if (!hit) continue;
      const was = pre.find((p) => p.has(g)) || new Set([g]);
      if (hit(grp.size, grp) && !hit(was.size, was)) out.push({ id: g, text: l, body });
    }
  }
  return out;
}

// 「黒幕」の「このクリーチャーは各プレイヤーのシールドをすべてブレイクする」は、相手のと自分のを分けて
export function glinkBodySteps(body, parse) {
  const b = String(body || "").replace(/。$/, "");
  if (/^このクリーチャーは各プレイヤーのシールドをすべてブレイクする$/.test(b)) {
    return [...parse("相手のシールドをすべてブレイクする。"), ...parse("自分のシールドをすべてブレイクする。")];
  }
  return parse(b + "。");
}

// 《龍神メタル》：「このクリーチャー、《龍神ヘヴィ》、《破壊神デス》の3体がリンクしていて《破壊神デス》がバトルゾーンを離れた時、このクリーチャーを《龍神ヘヴィ》とリンクしてもよい」
// before は離れる前の盤面
export function metalRelink(before, goneId) {
  const gone = before.cards[goneId];
  if (!gone || !inBattle(before, goneId)) return [];
  const grp = linkGrp(before, goneId);
  const out = [];
  for (const g of grp) {
    const w = before.cards[g];
    const m = txt(w).match(/このクリーチャー、《([^》]+)》、《([^》]+)》の3体がリンクしていて《([^》]+)》がバトルゾーンを離れた時、このクリーチャーを《([^》]+)》とリンクしてもよい/);
    if (!m || (gone.n !== m[3] && asG(gone.n) !== m[3]) || grp.size < 3) continue;
    const heavy = [...grp].find((x) => before.cards[x] && before.cards[x].n === m[4]);
    if (heavy != null) out.push({ metal: g, heavy });
  }
  return out;
}

// 続き19：中央G・リンク「このクリーチャーまたは自分の他のゴッドを出す時、自分の好きな数のゴッドからカードを1枚ずつリンクを外してもよい」
// centralUnlink(s, id)：id（いま出たゴッド）で外せる時、外せるカードのまとまり [[id…]]（2枚以上のまとまりごと）。外せなければ []
const isGod = (c) => !!c && !!c.c && (c.c.r || []).some((r) => /ゴッド/.test(r));
export const isCentral = (c) => /^中央G・リンク/.test(glLine(c)); // 説明の書き方（「外してもよい」「1枚まで外す」・説明なし）はカードごとにちがう（49098）
export function centralUnlink(s, id) {
  const me = inBattle(s, id);
  if (!me || !isGod(me)) return [];
  if (!isCentral(me) && !(s.z.battle || []).some((b) => b !== id && s.cards[b] && s.cards[b].up !== false && isCentral(s.cards[b]))) return [];
  const seen = new Set();
  const out = [];
  for (const b of s.z.battle) {
    if (seen.has(b) || !s.cards[b]) continue;
    const g = linkGrp(s, b);
    g.forEach((x) => seen.add(x));
    if (g.size >= 2) out.push([...g]);
  }
  return out;
}
// unlinkOne(s, x)：x をまとまりから外す（s.cards を書きかえる）。x を指していたカードも外す（中央が外れたら左右も別々になる）
export function unlinkOne(s, x) {
  if (!s.cards[x]) return;
  s.cards[x] = { ...s.cards[x], link: null };
  for (const b of Object.keys(s.cards)) if (s.cards[b] && s.cards[b].link != null && String(s.cards[b].link) === String(x)) s.cards[b] = { ...s.cards[b], link: null };
}

// リンクしているゴッドは1体のクリーチャー：数える時は、まとまりごとに1つだけ残す（glU＝自分の盤面の id、glUO＝相手の画面の写し）
export const glU = (s, ids) => { const got = new Set(); return ids.filter((id) => (got.has(id) ? false : (linkGrp(s, id).forEach((g) => got.add(g)), true))); };
export const glUO = (l) => { const got = new Set(); return l.filter((o) => !o || o.gi == null || (!got.has(o.gi) && got.add(o.gi))); };
