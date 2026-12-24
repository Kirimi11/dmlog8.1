// 全カード点検（2回目）担当 ga（12-24）：機械の照合では見つからなかった読み漏れを、文の型ごとに直す
//   normGA：能力の文を、決まった形のものだけ印（【GA:…】）に書きかえる（effects.js の cleanText0）
//   sentGA：印や決まった文 → 手順（effects.js の parseSentenceX）
const opt = (text, steps) => ({ text, steps });
const modes = (text, options) => ({ k: "modes", n: 1, rep: false, text, options });
const ogr = (o) => ({ k: "oact", who: "me", zone: "grave", n: 1, upTo: false, may: false, f: {}, tapf: null, cond: "相手の墓地のカード", ...o });

export function normGA(t0) {
  let t = t0;
  // 「いずれかのプレイヤーの墓地から〜」：前は自分の墓地だけだった
  t = t.replace(/いずれかのプレイヤーの墓地から呪文を1枚、コストを支払わずに唱えてもよい。そうした場合、その後、その呪文を持ち主の墓地に置く。/g, "【GA:ANYCAST::】。"); // 亜空艦 ダイスーシドラ
  t = t.replace(/コスト(\d+)以下の呪文を1枚、いずれかのプレイヤーの墓地からコストを支払わずに唱える。それを唱えた後、墓地のかわりに持ち主の山札の下に置く。/g, "【GA:ANYCAST:$1:bot】。"); // 裏魔導書グリモア-I章
  t = t.replace(/カードを1枚、いずれかのプレイヤーの墓地から選び、持ち主の山札の一番上か一番下に置いてもよい。/g, "【GA:ANYTB:】。"); // 悪臭怪人ゴキーン
  t = t.replace(/いずれかのプレイヤーの墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい。/g, "【GA:ANYTB:呪文】。"); // 黒神龍アンヤク・アンヤト
  t = t.replace(/いずれかのプレイヤーの墓地から、すべてのカードを持ち主の山札に加えてシャッフルする。/g, "【GA:ANYSHUF】。"); // 流離の頭目 鬼流院 刃
  t = t.replace(/いずれかのプレイヤーの墓地からカードを(\d+)枚選び、そのプレイヤーはそれらを好きな順序で山札の下に置く。/g, "【GA:ANYBOT:$1】。"); // 芸魔獅子 レオジンロ
  t = t.replace(/自分のマナゾーンにあるカードを(\d+)枚墓地に置く。/g, "カードを$1枚、自分のマナゾーンから墓地に置く。"); // 大感動！ディス・イズ・大横綱（前は自分のバトルゾーンから選んでいた）
  return t;
}

// 読んだ手順に、落ちていた印を足す（parseSentence の最後）
export function postGA(s0, steps) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const s = String(s0 || "");
  const dn = /名前が異なる|異なる名前|名前の異なる/;
  steps = steps.map((x) => (x.k === "pick" && (dn.test(s) || dn.test(x.cond || "")) && (x.n > 1 || x.dynN) && !x.difName && !(x.f && x.f.difName) && !x.onlyMoved ? { ...x, difName: true } : x)); // 最高にして彩光なる再興・アセビ＝アンドロメダ
  if (/山札の上から\d+枚まで、?(?:タップして|裏向きで)/.test(s)) steps = steps.map((x) => (x.k === "top" && !x.upTo ? { ...x, upTo: true } : x)); // 野生への回帰：「3枚まで」
  if (/「[^」]+」を持つクリーチャー(?:と|または)呪文/.test(s)) steps = steps.map((x) => (x.f && x.f.kw && Array.isArray(x.f.any) && x.f.any.some((y) => y.type === "呪文") ? { ...x, f: { anyF: x.f.any.map((y) => (y.type === "呪文" ? y : { ...y, kw: x.f.kw })) } } : x)); // オブリビオン（呪文にも「ブロッカー」を求めていた）
  return steps;
}

export function sentGA(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  if ((m = s.match(/^(?:その後、)?【GA:([A-Z0-9]+)(?::([^】]*))?】$/))) {
    const a = (m[2] || "").split(":");
    switch (m[1]) {
      case "ANYCAST": {
        const w = `${a[0] ? `コスト${a[0]}以下の` : ""}呪文`, bot = a[1] === "bot";
        const f = { ...(a[0] ? { max: +a[0] } : {}), type: "呪文" };
        return [modes("どちらの墓地の呪文を唱えるか", [
          opt("自分の墓地から唱える", [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "cast", bottom: false, tap: false, f, cond: w }, ...(bot ? [{ k: "spellto", to: "deck", bottom: true, target: "it", may: false, text: "それを唱えた後、墓地のかわりに山札の下に置く" }] : [{ k: "spellto", to: "grave", bottom: false, target: "it", now: true, ifPrev: true, may: false, text: "唱えた呪文を墓地に置く" }])]),
          opt("相手の墓地から唱える", [{ k: "fxc7", op: "ocastg", n: 1, ...(bot ? { bot: true } : {}), ...(a[0] ? { kmax: +a[0] } : {}), text: `相手の墓地にある${w}を1枚、コストを支払わずに唱える（その後、持ち主の${bot ? "山札の下" : "墓地"}へ）` }]),
          opt("唱えない", []),
        ])];
      }
      case "ANYTB": {
        const w = a[0] || "カード", f = a[0] ? { type: a[0] } : {};
        const mine = (bottom) => [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom, tap: false, f, cond: w }];
        const his = (bottom) => [ogr({ to: "deck", bottom, may: true, f, cond: `相手の墓地の${w}`, text: `相手の墓地の${w}を1枚選び、相手の山札の一番${bottom ? "下" : "上"}に置く` })];
        return [modes(`どちらの墓地の${w}を、山札のどこに置くか`, [
          opt(`自分の墓地の${w}を、山札の一番上に置く`, mine(false)), opt(`自分の墓地の${w}を、山札の一番下に置く`, mine(true)),
          opt(`相手の墓地の${w}を、相手の山札の一番上に置く`, his(false)), opt(`相手の墓地の${w}を、相手の山札の一番下に置く`, his(true)),
          opt("置かない", []),
        ])];
      }
      case "ANYSHUF":
        return [modes("どちらの墓地のカードを、すべて山札に加えてシャッフルするか", [
          opt("自分の墓地", [{ k: "all", from: "grave", to: "deck", f: {}, cond: "墓地のカード", may: false }, { k: "shuffle" }]),
          opt("相手の墓地", [ogr({ who: "all", n: 99, to: "deck", shuf: true, text: "相手の墓地のカードをすべて、相手の山札に加えてシャッフルする" })]),
        ])];
      case "ANYBOT":
        return [modes("どちらの墓地から選ぶか", [
          opt("自分の墓地", [{ k: "pick", from: "grave", n: +a[0], upTo: false, may: false, to: "deck", bottom: true, tap: false, f: {}, cond: "山札の下に置くカード" }]),
          opt("相手の墓地", [ogr({ n: +a[0], to: "deck", bottom: true, text: `相手の墓地のカードを${a[0]}枚選び、相手の山札の下に置く` })]),
        ])];
      default:
        return null;
    }
  }
  // 桜龍パーフェクト・スターズ：前は手順はあったが、何も起きなかった
  if (/^次の自分のターンのはじめまで、このクリーチャーはそのクリーチャーになる$/.test(s)) return [{ k: "become", until: "mystart", mv: true, text: "次の自分のターンのはじめまで、このクリーチャーは、超次元ゾーンに置いたクリーチャーになる" }];
  return null;
}

// 盤面で決まる手順（src/fx/c7.js の fxc7Run から）。op は ga で始まる
export function gaRun(x, api) {
  const s0 = api.s0;
  switch (x.op) {
    case "gaCrossEach": { // バザガベルグ・閃光・ドラゴン：選んだクロスギアを1枚ずつ、別々のクリーチャーにもクロスできる（公式Q&A 48742）
      const gs = ((api.cur && api.cur.moved) || []).filter((g) => s0.z.battle.includes(g));
      return api.insert(gs.map((g) => ({ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "crossmoved", gear: g, f: { type: "クリーチャー" }, cond: `《${s0.cards[g].n}》をクロスするクリーチャー` })));
    }
    default:
      return null;
  }
}
