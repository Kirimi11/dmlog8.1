// 全カード点検 fa（12-24）：1行ごとの読み取りと文を照らして見つけた処理漏れ・読み違いの直し
//   normFa   … cleanText のはじめ（かっこ書きを消したすぐ後）で、読める言い回しに直す
//   extraFa  … parseSentence の先頭で、決まった文を手順にする
//   postFa   … parseSentence の結果に、文にあるのに落ちていた印（裏向き・タップして）を足す
//   filterFa … parseFilter の先頭で、「X、または名前に《Y》とあるカード」を分けて読む

const CIV = "(?:光|水|闇|火|自然)";

// 「A時、またはB時、〜」のうち、Bの方が読めずに落ちていた書き方を2行に分ける（▶ の行もつけて）。[Bの書き方, 分けた後の書き方]
const ME = "(?:この(?:クリーチャー|カード)が)?";
const SECOND = [
  [new RegExp(`^${ME}(自分のターンのはじめに)?アンタップした時$`), (m) => `このクリーチャーが${m[1] || ""}アンタップした時`],
  [/^各ターンはじめてカードが自分の墓地から離れた時$/, () => "各ターンに1度、カードが自分の墓地から離れた時"],
  [new RegExp(`^${ME}(相手プレイヤーを攻撃する|タップした|覚醒した|バトルに勝った|破壊された|どこからでも(?:自分の)?墓地に置かれた|自分の手札から捨てられた)時$`), (m) => `このクリーチャーが${m[1]}時`],
  [/^(?:相手がこのクリーチャーを選んだ|(?:このクリーチャーが)?相手(?:によって|に)選ばれた)時$/, () => "相手がこのクリーチャーを選んだ時"],
  [/^相手のターンのはじめに$/, () => "相手のターンのはじめに"],
  [/^自分のターン開始時$/, () => "自分のターンのはじめに"],
  [/^これを(クロス|装備)した(?:クリーチャー)が攻撃する時$/, (m) => `これを${m[1]}したクリーチャーが攻撃する時`],
  [/^自分の[^、。]{1,16}?が攻撃する時$/, (m) => m[0]],
  [/^(?:自分が)?(名前に《[^》]+》とある呪文を唱えた時)$/, (m) => `自分が${m[1]}`],
  [/^(?:自分のカードが破壊された|自分のクリーチャーがバトルに勝った)時$/, (m) => m[0]],
  [/^各ターンはじめて(自分の[^、。]+?を使った時)$/, (m) => `各ターンに1度、${m[1]}`],
];
const FIRST = /^(?:この(?:クリーチャー|タマシード|クロスギア|ドラグハート|カード|ウエポン)[がを](?:召喚によって)?(?:バトルゾーンに)?出(?:た|した)|(?:このクリーチャーが)?攻撃する|このクリーチャーが攻撃された|バトルゾーンに出た)時$/;
function splitDual(t) {
  const ls = t.split("\n");
  const out = [];
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    const m = l.match(/^(\s*(?:[^:：、。「」]{1,14}[:：]\s*)?)([^。、]{3,40}?時)、?(?:または|あるいは|もしくは)、?([^。「」、]{3,40}?(?:時|のはじめに))、(.+)$/);
    let b = null;
    if (m && /^(?:または|あるいは|もしくは)/.test(m[4])) { out.push(l); continue; } // 3つ以上は本体側で分ける（ラゼル＝ズバイラル）
    if (/時、あるいは自分が名前に《[^》]+》とある呪文を唱えた時、/.test(l)) { out.push(l); continue; } // 本体側（pK.js）で読む
    if (m && FIRST.test(m[2].trim())) for (const [re, fn] of SECOND) { const k = m[3].match(re); if (k) { b = fn(k); break; } }
    if (!b && m && /^このクリーチャーがシールドをブレイクした時$/.test(m[2]) && /^(?:バトルゾーンを)?離れた時$/.test(m[3])) b = "このクリーチャーが離れた時"; // 超電磁 パックE
    if (!b && m && /^クリーチャーが自分の手札から召喚によって出た時$/.test(m[2]) && /^このクリーチャーが攻撃する時$/.test(m[3])) b = m[3]; // 我臥牙 ヴェロキボアロス
    if (!b) { out.push(l); continue; }
    const opts = [];
    while (i + 1 < ls.length && /^\s*[▶►]/.test(ls[i + 1])) opts.push(ls[++i]);
    out.push(`${m[1]}${m[2]}、${m[4]}`, ...opts, `${m[1]}${b}、${m[4]}`, ...opts);
  }
  return out.join("\n");
}

export function normFa(t0) {
  let t = String(t0 || "");
  t = t.replace(/(次のうち、?いずれか(?:1|ひと)つを選ぶ。)((?:\s*\n\s*[▶►][^\n]*)+)\n\s*爆進ダブル(?:（[^）\n]*）|\([^)\n]*\))?。?(?=$|\n)/g, "$1自分の進化クリーチャーがあれば、両方選んでもよい。$2"); // 37523：爆進ダブル（前は1つしか選べなかった）
  t = t.replace(/自分の墓地またはマナゾーンにあるクリーチャーを1体選ぶ。このターン、そのクリーチャーをそのゾーンから召喚してもよい。/g, "【FAZONEUSE】。"); // 巨打傘打
  t = t.replace(/こうしてドラゴンを9枚以上墓地に置いた場合、相手のシールドをすべて墓地に置き、6枚以上置いた場合、(相手の「ブロッカー」を持つクリーチャーをすべて破壊)し、3枚以上置いた場合、/, "こうしてドラゴンを9枚以上墓地に置いた場合、相手のシールドをすべて墓地に置く。こうしてドラゴンを6枚以上墓地に置いた場合、$1する。こうしてドラゴンを3枚以上墓地に置いた場合、"); // アポロヌス・アガペリオス
  t = t.replace(/このターン、そのクリーチャーの最初の攻撃の終わりに、そのクリーチャーをアンタップする。/g, "【AFTLASTUNT】。"); // 「愛と」「勇気で」
  t = t.replace(/このターン、自分のクリーチャー1体に「スピードアタッカー」を与え、そのクリーチャーの最初の攻撃の終わりにそのクリーチャーをアンタップする。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーに「スピードアタッカー」を与える。【AFTLASTUNT】。"); // 調律師ピーカプ
  t = t.replace(/このクリーチャーがタップした時、?または、?このクリーチャーの「EXライフ」シールドが離れた時、([^\n]+)/g, "このクリーチャーがタップした時、$1\nこのクリーチャーの「EXライフ」シールドが離れた時、$1"); // ウェロマノフ
  t = t.replace(/次の自分のターンのはじめまで、そのクリーチャーは攻撃もブロックもされず、相手の呪文によって選ばれない。/g, "次の自分のターンのはじめまで、そのクリーチャーは攻撃されない。次の自分のターンのはじめまで、そのクリーチャーはブロックされない。次の自分のターンのはじめまで、そのクリーチャーは相手の呪文によって選ばれない。"); // レオジンロ
  t = t.replace(CAST_HYP, "$1"); // コストの軽減は selfActFa（支払いの画面）
  t = t.replace(/その中から、?好きな(?:数|枚数)の(《[^》\n]+》)を(相手に見せ)、(手札に加え)た後、/g, "その中から$1を好きな枚数、$2てから$3る。その後、"); // 「復活」の鬼 ヨミノ晴明R
  // 「（このクリーチャーが）バトルゾーンに出た時または攻撃する時、」：攻撃する時の読み取りは「出た時または攻撃する時」の形だけだった → 形をそろえる
  t = t.replace(/(^|\n)(\s*(?:[^:：、。「」\n]{1,14}[:：]\s*)?)(?:このクリーチャー[がを])?バトルゾーンに出(?:た|した)時、?または、?(?:このクリーチャーが)?攻撃する時、/g, "$1$2このクリーチャーが出た時または攻撃する時、");
  t = t.replace(/このクリーチャーが出た時、または表向きでシールドゾーンに置かれた時、?または、?攻撃する時、/g, "このクリーチャーが表向きでシールドゾーンに置かれた時、または出た時または攻撃する時、"); // 「絶対の楯騎士」（先に入れかえられた形）
  if (/時、?(?:または|あるいは|もしくは)/.test(t)) t = splitDual(t);
  // 「このカードが表向きでシールドゾーンに置かれた時、またはバトルゾーンに出た時、〜」（輝晶 エヴァ-3・「流水の大楯」など）：前はシールドに置かれた時の分が落ちていた → 2行に（置かれた時は s1 の selfsh）
  t = t.replace(/(^|\n)この(クリーチャー|カード)が表向きで(?:自分の)?シールドゾーンに置かれた時、?(?:または|あるいは)、?(?:このクリーチャーが)?(?:バトルゾーンに)?出た時(、?または攻撃する時)?、([^\n]+)/g, (_, a, k, atk, b) => `${a}このカードが表向きで自分のシールドゾーンに置かれた時、${b}\nこのクリーチャーが出た時${atk || ""}、${b}`);
  // どちらのクリーチャーでもよい「パワー+N・相手プレイヤーを攻撃できない」の言い方をそろえる（c6 の【C6:SELG】が読む形）：ガルド・ライフ・メッサー・シュミット・デカアース・Rev.タイマンなど
  t = t.replace(/(^|[。\n▶►]|時、)(?:バトルゾーンにある)?(他の)?クリーチャーを1体選(ぶ|んでもよい)。(このターン|そのターン|次の自分のターン(?:のはじめ|開始時)まで)、そのクリーチャー(?:は|の)パワー(?:は|を)\+(\d+)(?:され|し)、(?:次の自分のターンのはじめまで、)?(?:そのクリーチャーは)?(?:相手)?プレイヤーを攻撃できない。/g,
    (_, a, o, may, u, n) => `${a}【C6:SELG:1:${may === "ぶ" ? 0 : 1}:${o ? 1 : 0}:${/^次/.test(u) ? "mystart" : "turn"}:${n}】。`);
  // 「その中から好きな数の〜」：前は条件が消えて、どのカードでも選べた → 「好きな枚数の〜」（読める形）
  t = t.replace(/(その中から、?)好きな数の(?!《|[^。\n]*出し、残りをタップして|[^。\n]*選び)/g, "$1好きな枚数の");
  // 「その中からX1枚とY1枚を（表向きにして・相手に見せて）手札に加える」：前はXだけだった → 2文に分ける
  t = t.replace(/その中から、?([^。、\n]{1,24}?)(?:を)?1(枚|体|つ)(?:を)?と([^。、\n]{1,24}?)(?:を)?1(枚|体|つ)(?:を)?、?((?:相手に見せ(?:て(?:から)?)?|公開して(?:から)?|表向きにして(?:から)?)?、?(?:自分の)?手札に加え)(る|てもよい|)(。|、(?=残り))/g,
    (_, a, u, b, v, how, end) => { const h = `${how.replace(/^、/, "")}${end || "る"}。`; return `その中から${a}を1${u}、${h}その中から${b}を1${v}、${h}`; });
  // 「このターン、そのクリーチャーに「X」を与え、このターンの終わりに破壊する（マナゾーンに置く）」：前は終わりの分が落ちていた → 2文に
  t = t.replace(/(?:このターン、)?(?:そのクリーチャー|それ)に((?:「[^」\n]+」と?)+)を与え、このターンの終わりに(?:それを|そのクリーチャーを)?(破壊する|マナゾーンに置く)。/g, "このターン、そのクリーチャーに$1を与える。このターンの終わりに、そのクリーチャーを$2。");
  // 「そのクリーチャーのパワーを+Nし、相手のクリーチャーが攻撃するなら、可能ならそのクリーチャーを攻撃する」（完全熱血革命）：前は攻撃誘導が落ちていた → 2文に
  t = t.replace(/(次の自分のターンのはじめまで)、そのクリーチャーのパワーを\+(\d+)し、相手のクリーチャーが攻撃する(?:なら|時)、可能ならそのクリーチャーを攻撃する。/g, "$1、そのクリーチャーのパワーを+$2する。$1、相手のクリーチャーが攻撃する時、可能ならそのクリーチャーを攻撃する。");
  // 「A。（条件）あれば、かわりにB。」：前はAもして、Bは「相手に頼む」になっていた → 条件を満たせばB、満たさなければA
  t = t.replace(/(^|[\n▶►]|時、)(相手の[^。\n]{1,60}?(?:破壊する|戻す|置く))。((?:自分の|バトルゾーンに自分の)[^。、\n]{1,40}?)があれば、かわりに(相手の[^。\n]{1,60}。)/g, "$1$3がなければ、$2。$3があれば、$4");
  if (/次の能力を1回行ってもよい|マナゾーンから墓地に置き、|から出し、相手のパワー|を得、自分の山札|種族に|クロスされているクロスギア|それ以外なら墓地に|攻撃中\+|さらにもう1回行う|山札に戻しシャッフル|文明をひとつ選ばせる|がある場合は|墓地に置く。それが|VICを持つ|ブロックされ|究極進化|・ソウル|バトルに勝った時、そのクリーチャーをアンタップしてもよい|アンタップされている|数える。|それぞれ1体|または|種族に|カードをすべてアンタップ|相手の[^、。]+は攻撃できない|可能であれば|相手がそうしたら|各相手|ドラゴン・エレメント|サソリス|選ばれたクリーチャー|から墓地に置き|出したのが|1つをブレイク|火か闇の呪文|バトルさせる|山札から1枚目|同じ文明を持つ|裏向きにし|シビルカウント|1体は|自身のマナゾーン|最大マナ|5\.S|終わりにアンタップ|山札に加えて|可能ならクリーチャー|能力がトリガー|パワーの合計が|ジ・アンサー|束に分ける|ターンの終わりに|攻撃でなければ|次の攻撃の終わり|それが呪文なら|このクリーチャーが攻撃する時、好きな|見せなかった|横向きに刺す/.test(t)) t = normFaCards(t);
  return t;
}
// 決まったカードの言い回し（前は「手で処理」「相手に頼む」・条件の読み落としになっていたもの）
function normFaCards(t) {
  t = t.replace(/カードを1枚自分のマナゾーンから墓地に置き、(《[^》]+》以外の進化ではない[^。]{1,16}?を1体、自分のマナゾーンから)(?:バトルゾーンに)?出す。/g, "カードを1枚、自分のマナゾーンから墓地に置く。$1出す。"); // バロン・ゴーヤマ
  t = t.replace(/そうした場合、(?:その|この)ターン、このクリーチャーは(「[^」]+」)を得、(自分の山札の上から\d+枚をマナゾーンに置いてもよい。)/g, "そうした場合、このターン、このクリーチャーに$1を与え、【FAIF】$2"); // ヴァルガザーク
  t = t.replace(/を1体、自分の手札から出し、(相手のパワー\d+以下のクリーチャーを1体)選んで破壊し、相手のマナゾーンにあるカードを1枚選んで持ち主の墓地に置く。/g, "を1体、自分の手札から出し、【FAIF】$1破壊し、【FAIF】相手のマナゾーンにあるカードを1枚選んで持ち主の墓地に置く。"); // ライラ・ボルストーム
  t = t.replace(/、【FAIF】/g, "る。そうした場合、").replace(/与えるる。/g, "与える。").replace(/出しる。/g, "出す。").replace(/破壊しる。/g, "破壊する。");
  t = t.replace(/(その中から、?)([^、。]{1,16}?)1(?:体|枚)、?または、?([^、。]{1,16}?)1(?:体|枚)を(?=(?:選び|選んで)?、?相手に見せ|選び)/g, "$1$2または$3を1枚"); // 戦技の化身
  t = t.replace(/このターン、(?:バトルゾーンにある)?自分の([^、。]{1,14})はすべて、種族に([^、。]+)を追加し、パワーが\+(\d+)され、(「[^」]+」)を得る。/g, "このターン、自分の$1・クリーチャーすべてのパワーを+$3し、$4を与える。【FARACEW:$1:$2】。"); // レジェンド・アタッカー
  t = t.replace(/このターンが終わるまで、(?:バトルゾーンにある)?自分の([^、。]{1,14})はすべて、種族に([^、。]+)を追加し、パワーが\+(\d+)され、(「[^」]+」)を得る。/g, "このターン、自分の$1・クリーチャーすべてのパワーを+$3し、$4を与える。【FARACEW:$1:$2】。");
  t = t.replace(/(?:バトルゾーンにある)?相手のクリーチャーを1体選び、そのクリーチャーとそれにクロスされているクロスギアをすべて持ち主のマナゾーンに置く。/g, "【FASTOMA】。"); // ストマック・ガーデン
  t = t.replace(/(それが[^。、]{1,16}?)であれば、(自分の手札に加え、それ以外)なら(墓地に置く。)/g, "$1であれば$2であれば$3"); // アクア・ハルフォート（1枚だけの版）
  t = t.replace(/(?:このターン|このターンの終わりまで)、(?:バトルゾーンにある)?自分のクリーチャーすべてのパワーは攻撃中\+(\d+)される。/g, "このターン、自分のクリーチャーすべてに「パワーアタッカー+$1」を与える。"); // オーラ・ブラスター
  t = t.replace(/次の能力を1回行う。(名前に《[^》]+》とある)自分の他のクリーチャーがあるなら、さらにもう1回行う。\s*\n\s*[▶►]\s*([^\n]+)/g, "$2自分の、$1他のクリーチャーがあれば、$2"); // ヤミノザンジ
  t = t.replace(/その中からフェニックスを1枚を手札に加え、それ以外を山札に戻しシャッフルする。/g, "その中からフェニックスを1枚、手札に加える。【FARESTSH】。"); // フェニコーラー
  t = t.replace(/その中から、種族に([^、。]{1,10})とあるクリーチャーから進化するクリーチャーを1体選び、/g, "その中から進化クリーチャーを1体選び、【FAEVF:$1】"); // スピリチュアルスター・ドラゴン
  t = t.replace(/相手に文明をひとつ選ばせる。その後、自分の山札を上から(\d+)枚、表向きにする。その中から、相手が選んだ文明のカードを好きな数自分の手札に加え、残りを好きな順序で山札の一番下に戻す。/g, "【FAHIJUTSU:$1】。"); // 失われし鎧亜の秘術
  t = t.replace(/(自分の[^、。]{1,16}?(?:カード|クリーチャー))がある場合は、(両方を選んでもよい)/g, "$1があれば、$2"); // 爆熱 キラー・ドライブ など
  t = t.replace(/(自分の山札の上から1枚目を墓地に置く。それが呪文)であれば、(コストを支払わずに唱えてもよい。)/g, "$1なら、墓地から$2"); // 紺碧術者 フューチャー
  t = t.replace(/VICを持つクリーチャーを1体、またはコスト10以上のクリーチャーを1体、自分の手札から出す。/g, "【FAVIC】。"); // 希望の絆 鬼修羅
  t = t.replace(/(このターン、このクリーチャーは)ブロックされず、(このクリーチャーがシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに)自身の(墓地に置く)。/g, "$1ブロックされない。このターン、このクリーチャーに「$2持ち主の$3」を与える。"); // 鬼無双・カイザー「真剣」
  t = t.replace(/(?:このターン|このターンの終わりまで)、(?:バトルゾーンにある)?自分のクリーチャーすべてのパワーは\+(\d+)され、(パワー\d+以下のクリーチャーにブロックされない)。/g, "このターン、自分のクリーチャーすべてのパワーを+$1する。このターン、自分のクリーチャーすべてに「このクリーチャーは、$2」を与える。"); // 超次元パワード・ホール
  t = t.replace(/その中から究極進化クリーチャーまたは究極進化MAXクリーチャーを好きな組み合わせで2体まで選び、/g, "その中から進化クリーチャーを2体まで選び、【FAULT】"); // 大勇者「銀河の誘発」
  t = t.replace(/このクリーチャーが攻撃する時、次の能力を1回行ってもよい。(?=\s*\n\s*[▶►]\s*自分の他の、進化でないクリーチャーをすべて手札に戻す)/g, "各ターン、このクリーチャーがはじめて攻撃する時、次の能力を1回行ってもよい。").replace(/(^|\n)攻撃する時、次の能力を1回行ってもよい。(?=\s*\n\s*[▶►]\s*自分の他の、進化でないクリーチャーをすべて手札に戻す)/g, "$1各ターン、このクリーチャーがはじめて攻撃する時、次の能力を1回行ってもよい。"); // ヘブンズ・キリコ（各ターン中1回のみ）
  if (/(?:^|\n)\s*[HMEKWB]・ソウル/.test(t)) { const sl = [...new Set([...t.matchAll(/(?:^|\n)\s*([HMEKWB])・ソウル/g)].map((x) => x[1]))].join(""); t = t.replace(/このクリーチャーと同じソウルをひとつでも持つクリーチャーを(\d+)体、自分の手札から/g, `【SL-${sl}】クリーチャーを$1体、自分の手札から`); } // ファイナル・ドッペル
  t = t.replace(/その(?:クリーチャー)がこのターン、はじめてバトルに勝った時、そのクリーチャーをアンタップしてもよい。/g, "【FAWIN1】。"); // 獣達の輪舞
  t = t.replace(/このターン、そのクリーチャーがバトルに勝った時、そのクリーチャーをアンタップしてもよい。/g, "【FAWIN1】。");
  t = t.replace(/アンタップされている(?!クリーチャーを1体選ぶ。その後、バトルゾーンに|クリーチャーをもう1体選ぶ|クリーチャーがなけれ|クリーチャーを攻撃でき、|「ブロッカー」を持つクリーチャーを1体選んでもよい)/g, "アンタップしている"); // 凶器の雨・ザ・ストロング・ブレスなど（「タップされている」と読んでいた）
  t = t.replace(/自分のクリーチャーを数える。このターン、自分のクリーチャー1体はその数のシールドを追加でブレイクし、そのクリーチャーの攻撃中、相手は呪文を唱えられない。/g, "自分のクリーチャーを1体選ぶ。【FAJOJO】。"); // ジョジョジョ・マキシマム
  t = t.replace(/コスト1のクリーチャー、コスト2のクリーチャー、コスト3のクリーチャーをそれぞれ1体、自分の墓地から(?:バトルゾーンに)?出す。/g, "コスト1のクリーチャーを1体、自分の墓地から出す。コスト2のクリーチャーを1体、自分の墓地から出す。コスト3のクリーチャーを1体、自分の墓地から出す。"); // ウノドス・トレス
  t = t.replace(/(その中から、?)([^、。]{1,16}?)を1(?:体|枚)、?または、?([^、。]{1,16}?)を1(?:体|枚)(?=(?:選び|選んで)?、?相手に見せ|選び)/g, "$1$2または$3を1枚"); // 奇石マクーロ・剣参ノ裁キ・スパナードW
  t = t.replace(/自分のマナゾーンにある(光|水|闇|火|自然)のカードと(光|水|闇|火|自然)のカードをすべて/g, "自分のマナゾーンにある$1または$2のカードをすべて"); // 赤龍喚士・ソニア
  t = t.replace(/(次の自分のターンのはじめまで)、このクリーチャーに(「[^」]+」)を与え、(相手の[^、。]{1,16}は攻撃できない。)/g, "$1、このクリーチャーに$2を与える。$1、$3"); // ミラクル・ミラダンテ
  t = t.replace(/このターン、(?:バトルゾーンにある)?自分のクリーチャーすべてのパワーは\+(\d+)され、種族に([^、。]+)を追加する。/g, "このターン、自分のクリーチャーすべてのパワーを+$1する。このターン、自分のクリーチャーすべての種族に$2を追加する。"); // リンクウッドの龍変化！
  t = t.replace(/このターン、そのクリーチャーは(「[^」]+」)を得、種族に([^、。]+)を追加する。/g, "このターン、そのクリーチャーに$1を与える。【FARACE:$2】。"); // 暴龍警報
  t = t.replace(/コスト3以下のドラグハート・フォートレスを2枚まで、または、コスト5以下の火のドラグハートを1枚、自分の超次元ゾーンから(?:バトルゾーンに)?出す。/g, "【FAGLEN】。"); // グレンモルト「刃」
  t = t.replace(/(次の自分のターンのはじめまで)、そのクリーチャーのパワーは\+(\d+)され、相手のクリーチャーが攻撃する時、可能であればそのクリーチャーを攻撃する。/g, "$1、そのクリーチャーのパワーを+$2する。$1、相手のクリーチャーが攻撃する時、可能ならそのクリーチャーを攻撃する。"); // チャケの心意気
  t = t.replace(/相手は、自分の墓地からクリーチャーを2体選んでもよい。相手がそうしたら、それらを自分の手札に戻す。相手がそうしなかったら、もしくはできなければ、カードを2枚引く。/g, "【FAJEAN】。"); // 【問3】ジーン
  t = t.replace(/(このターン、自分の[^。「」]{1,16}?すべてに(?:「[^」]+」と?)+を)与え、(?:この)?ターンの終わりにアンタップする。/g, "$1与える。このターンの終わりに、自分のクリーチャーをすべてアンタップする。"); // ボンバーの伝説
  t = t.replace(/このターン、そのクリーチャーの次の攻撃の終わりに、そのクリーチャーをアンタップする。/g, "【AFTLASTUNT】。"); // “KNG”メガヒット
  t = t.replace(/それが(?:その|この)ターンはじめての攻撃でなければ、(?!この呪文を)/g, "このターンの2回目以降の攻撃なら、"); // CATWAE・ネコボン、キグルミ・チュリス
  t = t.replace(/(自分の山札の上から1枚目を墓地に置く。それが呪文なら、)(コストを支払わずに唱えてもよい。)/g, "$1墓地から$2"); // ネオンクス
  t = t.replace(/(自分のマナゾーンからバトルゾーンに出し)、その後、(相手のクリーチャーを1体選ぶ。その2体をバトルさせる。)このターンの終わりに、こうしてバトルゾーンに出した自分のクリーチャーをマナゾーンに置く。/g, "$1。$2このターンの終わりに、そのクリーチャーをマナゾーンに置く。"); // ネオン・ジオング
  t = t.replace(/(^|\n)(\s*)(?:超天フィーバー[:：]\s*)?([^。\n「」]{4,50}?(?:以上あれば))、(このクリーチャーのパワーを\+\d+し、「[^」]+」を与え)、このクリーチャーが攻撃する時、([^\n]+)/g, "$1$2$3、$4る。\n$2このクリーチャーが攻撃する時、$3、$5"); // The ジョラゴン・ガンマスター
  // アカシック・A／C：「各相手の〜それぞれ」（相手は1人）
  t = t.replace(/各相手のクリーチャーを、相手1人につきパワーの合計が(\d+)以下になるよう、それぞれ(\d+)体まで選び、破壊する。/g, "パワーの合計が$1以下になるよう、相手のクリーチャーを$2体まで選び、破壊する。");
  t = t.replace(/各相手のエレメントを1つずつ選び、/g, "相手のエレメントを1つ選び、");
  // バイス・スクラッパー
  t = t.replace(/相手のクリーチャーを好きな数、パワーの合計が(\d+)以下になるように選び、破壊する。/g, "パワーの合計が$1以下になるよう、相手のクリーチャーを好きな数選び、破壊する。");
  t = t.replace(/([ァ-ヶー・]{3,12})・エレメント(?=なら)/g, "$1・カード"); // バルガリスク
  // サソリス2nd の呪文側
  t = t.replace(/クリーチャーを1体選ぶ。自分のシールドが1つもなければ、クリーチャーを好きな数選ぶ。次の自分のターンのはじめまで、選ばれたクリーチャーのパワーは\+(\d+)され、プレイヤーを攻撃できない。/g, "自分のシールドが1つもなければ、【FASELALL:$1】。自分のシールドが1つ以上あれば、【C6:SELG:1:0:0:mystart:$1】。");
  // “密愛流”9th の呪文側
  t = t.replace(/相手のクリーチャーを(\d+)体まで選ぶ。または自分の墓地に呪文が(\d+)枚以上あれば、相手のクリーチャーを(\d+)体まで選ぶ。選ばれたクリーチャーを相手の手札に戻す。/g, (_, a, n, b) => `自分の墓地に呪文が${n}枚以上あれば、相手のクリーチャーを${b}体まで選び、持ち主の手札に戻す。自分の墓地に呪文が${n - 1}枚以下なら、相手のクリーチャーを${a}体まで選び、持ち主の手札に戻す。`);
  t = t.replace(/(カードを\d+枚、自分のマナゾーンから墓地に)置き、その後、(自分の山札の上から)/g, "$1置く。その後、$2"); // ムボー日和
  t = t.replace(/このようにして出したのがクリーチャーなら、/g, "出したカードがクリーチャーなら、"); // 輝跡の大地
  t = t.replace(/相手のシールドを(\d+)つをブレイクする/g, "相手のシールドを$1つブレイクする"); // ブレイズ・インパクト
  t = t.replace(/(このクリーチャーの下にあるカードを1枚墓地に置いてもよい。)それが(光|水|闇|火|自然)か(光|水|闇|火|自然)の呪文なら、コストを支払わずに唱えてもよい。/g, "$1【FAMETE:$2$3】。"); // 極限邪神M・ロマノフ
  // 「自分のハンター・クリーチャー1体と、相手のクリーチャーを1体選び、その2体をバトルさせる」など
  t = t.replace(/自分の([^。、\n]{0,12}?)クリーチャー(?:を)?1体と、?相手のクリーチャーを1体選び、(?:その2体を)?バトルさせる。/g, "自分の$1クリーチャーと相手のクリーチャーを1体ずつ選ぶ。その2体をバトルさせる。");
  t = t.replace(/(?:自分と相手|相手と自分)のクリーチャーを(?:それぞれ)?1体ずつ選び、バトルさせる。/g, "自分と相手のクリーチャーを1体ずつ選ぶ。その2体をバトルさせる。");
  t = t.replace(/相手のクリーチャー1体を選び、その2体をバトルさせる。/g, "相手のクリーチャーを1体選ぶ。その2体をバトルさせる。"); // セッカギリ
  t = t.replace(/(?<!自分のシールドを1枚見る。その後、)自分の山札から1枚目を/g, "自分の山札の上から1枚目を"); // スターダム・オウ禍武斗
  t = t.replace(/文明を1つ選び、その文明と同じ文明を持つ(相手のクリーチャーをすべて)/g, "文明を1つ選ぶ。その文明を持つ$1"); // 精霊・スパーク
  t = t.replace(/を1体選んで裏向きにし、新しいシールドとして持ち主のシールドゾーンに置く。/g, "を1体選び、シールド化する。"); // ロンゲスト・ウェイ
  // 轟炎の竜皇 ボルシャック・カイザー：条件が前にある攻撃する時
  t = t.replace(/(^|\n)(\s*)(?:シビルカウント\d+[:：]\s*)?(自分の[^。\n]{1,40}?(?:以上あれば|があれば))、このクリーチャーが攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、$3、");
  // ティアビタンG・レッド・アグラフ・モモンド・コール
  t = t.replace(/このターン、自分のクリーチャー1体は(「[^」]+」)を得、次の自分のターンのはじめまで攻撃されない。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーに$1を与える。次の自分のターンのはじめまで、そのクリーチャーは攻撃されない。");
  t = t.replace(/このターン、自分のクリーチャー1体はパワーを\+(\d+)され、(?:タップまたは)?アンタップしているクリーチャーを攻撃できる。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを+$1し、アンタップしているクリーチャーを攻撃できる。");
  t = t.replace(/このターン、自分のクリーチャー1体のパワーを\+(\d+)し、(?:この)?ターンの終わりにアンタップする。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを+$1する。このターンの終わりに、そのクリーチャーをアンタップする。");
  t = t.replace(/相手は、自身のマナゾーンにあるカードの枚数よりコストが大きい自身のクリーチャーをすべて、自身のマナゾーンに置く。/g, "【FAJURA】。"); // ジュラスティック・ハウル
  t = t.replace(/それが相手の最大マナ以上のコストを持つクリーチャーなら、山札の下に置く。/g, "【FACOTTON】。"); // コットンにおまかせなのだわ！
  t = t.replace(/相手のクリーチャーを1体選ぶ。相手はそれを(?:自身の)?山札の上から(\d+)枚目の位置に横向きに刺す。/g, "【FADECKAT:$1】。"); // 終葬 5.S.D.
  t = t.replace(/相手のクリーチャー1体を相手の山札に加えてシャッフルする。そのクリーチャーが山札に加えられたなら、相手はカードを1枚引く。/g, "相手のクリーチャーを1体選び、持ち主の山札に加えてシャッフルする。相手はカードを1枚引く。"); // バッド・フラッド
  t = t.replace(/次の相手のターン中、相手のクリーチャーが攻撃する時、可能ならクリーチャーを攻撃する。/g, "次の自分のターンのはじめまで、相手のクリーチャーが攻撃する時、可能ならクリーチャーを攻撃する。"); // 天上天下輪廻独尊
  t = t.replace(/このターン、次に自分のクリーチャーが(?:バトルゾーンに)?出て、その能力がトリガーする時、その能力は1度のかわりに2度トリガーする。/g, "【FADBL】。"); // 「大当たり!もう一本!!」
  t = t.replace(/その中から水の、侵略者、\?\?\?またはジ・アンサーをすべて手札に加え、それ以外を[^。]*?山札の一番下に(?:置く|戻す)。/g, "【FARAND】。"); // 侵略者 ランドショルド
  t = t.replace(/相手はその5枚を2つの束に分ける。自分は一方の束を手札に加え、もう一方を墓地に置く。/g, "【FASPLIT】。"); // ドンドン選べナウ
  t = t.replace(/自分の山札の上から3枚を見て、そのうちの1枚を見せる。見せた1枚か見せなかった2枚のどちらかを相手に選ばせる。選ばれた方を自分の手札に加え、残りを墓地に置く。/g, "【FATODAI】。"); // 東大センセー
  return t;
}

export function extraFa(s0, ctx, parse) {
  const s = String(s0 || "").trim().replace(/^その後、/, "").replace(/^(【[^】]*】)。$/, "$1");
  let m;
  // 「そのクリーチャーよりパワーが小さい（以下のパワーの）相手のクリーチャーをすべて破壊する」：直前に出した・選んだ自分のクリーチャーのパワーと比べる（インビンシブル・サンバースト）
  const last = ((ctx && ctx.steps) || []).filter((y) => y.k !== "if" && y.k !== "note" && y.k !== "grant").slice(-1)[0];
  if ((m = s.match(/^そのクリーチャー(よりパワーが小さい|以下のパワーの|のパワー以下の)相手のクリーチャーをすべて破壊する。?$/)) && last && last.k === "pick" && ["battle", "sel"].includes(last.to))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", cnt: { a11: "movedPow" }, add: /より/.test(m[1]) ? -1 : 0 } }, tapf: null, cond: "クリーチャー", text: s }];
  // 「相手のクリーチャーを1体選び、このターン、そのクリーチャーのパワーを、相手の超次元ゾーンにあるカード1枚につき-1000する」（ヒーハー・ブースト）：前は「相手に頼む」だった
  if ((m = s.match(/^相手のクリーチャーを1体選(?:ぶ。|び、)このターン、そのクリーチャーのパワーを、?相手の(超次元ゾーン|マナゾーン|墓地|手札|シールドゾーン)にあるカード1枚(?:につき|ごとに)-(\d+)する。?$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", dynPow: { per: { opp: { 超次元ゾーン: "hz", マナゾーン: "mana", 墓地: "grave", 手札: "hand", シールドゾーン: "shield" }[m[1]] }, n: -m[2] }, text: `相手のクリーチャーを1体選び、このターン、そのパワーを相手の${m[1]}にあるカード1枚につき-${m[2]}する` }];
  // 「その中から、コスト7以下の各文明のクリーチャーを1体ずつ選び、出してもよい」（天罪堕将 アルカクラウン）：前は「各文明」という種族で探していて1体も選べなかった
  if ((m = s.match(/^その中から、?(.*?)各文明の(クリーチャー|カード|エレメント)を1(?:体|枚|つ)ずつ選び、出(す|してもよい)。?$/))) {
    const one = parse(`その中から${m[1]}${m[2]}を5体まで出してもよい。`, { ...ctx });
    if (one.length === 1 && one[0].k === "pick" && one[0].from === "look") return [{ ...one[0], n: 5, upTo: true, may: m[3] !== "す", difCiv: true, cond: `${m[1]}各文明の${m[2]}（文明ごとに1体ずつ）` }];
  }
  // 「その中のツインパクトカード1枚につき、それを手札に加えるかマナゾーンに置く」（T.2.D.）：前は1枚だけだった → 見た枚数ぶんくり返す
  if ((m = s.match(/^その中の([^、。]+?)1枚につき、それを手札に加えるかマナゾーンに置く。?$/))) {
    const lk = ((ctx && ctx.steps) || []).filter((y) => y.k === "look").pop();
    const one = parse(`その中の${m[1]}1枚につき、それを手札に加えるかマナゾーンに置く。`, { ...ctx });
    if (lk && lk.n > 1 && one.length === 1 && one[0].k === "pick") return Array.from({ length: lk.n }, () => ({ ...one[0] }));
  }
  if (/この呪文を唱えるコスト/.test(s) && selfCostFa({ e: s }).length) return [{ k: "note", text: "（コストの軽減は、唱える時の支払いの画面で自動で計算）" }];
  if (s[0] === "【") { const y = markFa(s); if (y) return y; }
  if (/^(?:この|その)?ターンの終わりに、(?:そのクリーチャー|それ|それら|それらのクリーチャー)を(?:自分の|持ち主の)?マナゾーンに置く。?$/.test(s)) return [{ k: "eot", target: "last", to: "mana", draw: 0, text: "このターンの終わりに、それらをマナゾーンに置く" }];
  if (/^【FATODAI】$/.test(s)) return [{ k: "look", n: 3, may: false }, { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "sel", bottom: false, tap: false, f: {}, cond: "相手に見せる1枚" }, { k: "fxc7", op: "faTodai", text: "見せた1枚か見せなかった2枚のどちらかを相手に選ばせる" }];
  if (/^【FASPLIT】$/.test(s)) return [{ k: "fxc7", op: "faSplit", text: "相手が2つの束に分け、自分は一方を手札に加え、もう一方を墓地に置く" }];
  if (/^この呪文を、?\[[^\]]*\](?:を)?支払い、自分のシールドを\d+つ墓地に置いて唱えてもよい。?$/.test(s)) return [{ k: "note", text: "（代わりのコストは、手札から使う時に選べます）" }]; // 鬼火と魍魎の決断（e.js の altCostE）
  return null;
}

const oa = (o) => ({ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", ...o });
function markFa(s) {
  let m;
  if ((m = s.match(/^【FASELALL:(\d+)】$/))) return [
    { k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー（好きな数）" },
    { k: "grant", target: "last", f: null, until: "mystart", text: `次の自分のターンのはじめまで、そのクリーチャーのパワーを+${m[1]}し、相手プレイヤーを攻撃できない`, power: +m[1], kws: [], bplus: 0, ifPrev: true },
    oa({ n: 99, upTo: true, may: true, to: "tmp", power: +m[1], until: "mystart", note: "相手プレイヤーを攻撃できない", text: `相手のクリーチャーを好きな数選び、次の自分のターンのはじめまで、パワーを+${m[1]}し、相手プレイヤーを攻撃できない` }),
  ];
  if ((m = s.match(/^【FAMETE:(.+?)】$/))) return [{ k: "pick", from: "grave", n: 1, upTo: true, may: true, to: "cast", f: { type: "呪文", civ: m[1].match(/自然|[光水闇火]/g) }, cond: "墓地に置いた呪文", onlyMoved: true, ifPrev: true }];
  if (/^【FAJURA】$/.test(s)) return [oa({ who: "all", n: 99, to: "mana", f: { type: "クリーチャー", dyn: { key: "min", cnt: { opp: "mana" }, add: 1 } }, cond: "マナゾーンの枚数よりコストが大きいクリーチャー", text: "相手は、自身のマナゾーンの枚数よりコストが大きいクリーチャーをすべてマナゾーンに置く" })];
  if (/^【FACOTTON】$/.test(s)) return [oa({ to: "deck", bottom: true, f: { type: "クリーチャー", nameOppSel: true, dyn: { key: "min", cnt: { opp: "mana" } } }, cond: "タップしたクリーチャー（相手の最大マナ以上のコスト）", text: "タップしたクリーチャーが相手の最大マナ以上のコストなら、山札の下に置く" })];
  if ((m = s.match(/^【FADECKAT:(\d+)】$/))) return [oa({ to: "none", special: "c7", rop: "fadeckat", pos: m[1] - 1, text: `相手のクリーチャーを1体選び、持ち主の山札の上から${m[1]}枚目に横向きに刺す` })];
  if (/^【FADBL】$/.test(s)) return [{ k: "fxc7", op: "faDbl", text: "このターン、次に出る自分のクリーチャーの「出た時」の能力は2度トリガーする" }];
  if (/^【FARAND】$/.test(s)) return [{ k: "all", from: "look", to: "hand", bottom: false, tap: false, may: false, f: { civ: ["水"], any: [{ word: "侵略者" }, { word: "???" }, { word: "ジ・アンサー" }] }, cond: "水の、侵略者・???・ジ・アンサー" }, { k: "rest", to: "deck", bottom: true, shuffle: true }];
  if ((m = s.match(/^【FARACEW:([^:】]+):([^】]+)】$/))) return [{ k: "raceadd", race: m[2], until: "turn", w: m[1], text: `このターン、自分の${m[1]}すべての種族に${m[2]}を追加する` }];
  if (/^【FASTOMA】$/.test(s)) return [oa({ to: "mana", xAll: true, text: "相手のクリーチャーを1体選び、それにクロスされているクロスギアと一緒に、持ち主のマナゾーンに置く" })];
  if (/^【FARESTSH】$/.test(s)) return [{ k: "rest", to: "deck", bottom: true, shuffle: false, ordered: false }, { k: "shuffle" }];
  if ((m = s.match(/^【FAHIJUTSU:(\d+)】$/))) return [{ k: "fxc7", op: "faOppModes", text: "相手に文明を1つ選ばせる", options: ["光", "水", "闇", "火", "自然"].map((v) => ({ text: v, steps: [{ k: "look", n: +m[1], may: false, open: true }, { k: "pick", from: "look", n: 99, upTo: true, may: false, to: "hand", bottom: false, tap: false, f: { civ: [v] }, cond: `${v}のカード` }, { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true }] })) }];
  if (/^【FAVIC】$/.test(s)) return [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", vicOr: 10 }, cond: "VICを持つクリーチャー、またはコスト10以上のクリーチャー", text: "VICを持つクリーチャー、またはコスト10以上のクリーチャーを1体、自分の手札から出す" }];
  if (/^【FAWIN1】$/.test(s)) return [{ k: "fxa", op: "a4tw", on: "bwin", who: "moved", f: null, steps: [{ k: "fxc7", op: "faWin1", atk: true, text: "はじめてバトルに勝ったので、アンタップしてもよい" }], text: "このターン、そのクリーチャーがはじめてバトルに勝った時：アンタップしてもよい" }];
  if (/^【FAJOJO】$/.test(s)) return [{ k: "grant", target: "last", f: null, until: "turn", text: "このターン、そのクリーチャーは自分のクリーチャー1体につきシールドをさらに1つブレイクする", power: 0, kws: [], bplus: 0, dynPow: { per: { zone: "battle", f: { type: "クリーチャー" } }, n: 0, b: 1 } }, { k: "grant", target: "last", f: null, until: "turn", text: "このターン、このクリーチャーの攻撃中、相手は呪文を唱えられない", power: 0, kws: ["このクリーチャーの攻撃中、相手は呪文を唱えられない"], bplus: 0 }];
  if ((m = s.match(/^【FARACE:(.+)】$/))) return [{ k: "raceadd", race: m[1], until: "turn", moved: true, text: `このターン、そのクリーチャーの種族に${m[1]}を追加する` }];
  if (/^【FAGLEN】$/.test(s)) { const p = (n, f, cond) => ({ k: "pick", from: "hyper", n, upTo: n > 1, may: false, to: "battle", bottom: false, tap: false, f, cond }); return [{ k: "modes", n: 1, text: "どちらかを選ぶ", options: [{ text: "コスト3以下のドラグハート・フォートレスを2枚まで出す", steps: [p(2, { max: 3, word: "ドラグハート・フォートレス" }, "コスト3以下のドラグハート・フォートレス")] }, { text: "コスト5以下の火のドラグハートを1枚出す", steps: [p(1, { max: 5, civ: ["火"], word: "ドラグハート" }, "コスト5以下の火のドラグハート")] }] }]; }
  if (/^【FAJEAN】$/.test(s)) return [{ k: "fxc7", op: "faJean", text: "相手は、自分の墓地からクリーチャーを2体選んでもよい（選べば手札に戻し、選ばなければカードを2枚引く）" }];
  if (/^【FAZONEUSE】$/.test(s)) return [{ k: "pick", from: "grave", from2: "mana", n: 1, upTo: false, may: false, to: "sel", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "このターン召喚できるようにするクリーチャー" }, { k: "fxc7", op: "faZoneUse", text: "このターン、選んだクリーチャーをそのゾーンから召喚してもよい（コストは支払う）" }];
  return null;
}

export function postFa(s0, steps) {
  let mm;
  if (!Array.isArray(steps) || !steps.length) return steps;
  const s = String(s0 || "");
  if (/残りを(?:すべて)?(?:裏向きにして、?)?タップして(?:自分の)?マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "rest" && x.to === "mana" && !x.tap ? { ...x, tap: true } : x));
  if (/残りを(?:すべて)?裏向き(?:のまま|にして)、?(?:タップして)?(?:自分の)?マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "rest" && x.to === "mana" ? { ...x, down: true } : x)); // 「戦鬼」の頂天 ベートーベン
  if (/山札の上から\d+枚(?:目)?を、?裏向き(?:のまま|にして|で)[^。]{0,12}マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "top" && x.to === "mana" && !x.down ? { ...x, up: false, down: true } : x));
  if (/下(?:に重ねた|にある)カードを1枚見ないで選び/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "under" ? { ...x, rnd: true } : x)); // ガチャレンジ ガチャロボ
  if (/ランダムな順(?:番|序)で/.test(s)) steps = steps.map((x) => (x.k === "rest" && x.to === "deck" ? { ...x, shuffle: true, ordered: false } : x)); // 「残りをランダムな順番で山札の下に」：前は見た順のまま（または自分で並べて）戻していた
  if (/^(?:そうした場合、)?自分のマナゾーンにある[^。]{0,14}カードを\d+枚タップし/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "battle" && x.to === "tap" ? { ...x, from: "mana", tapf: "untapped" } : x)); // シースピン・クロウラー
  if ((mm = s.match(/【FAEVF:([^】]+)】/))) steps = steps.map((x) => (x.k === "pick" ? { ...x, f: { type: "クリーチャー", faEvoFrom: mm[1] }, cond: `${mm[1]}から進化するクリーチャー` } : x)); // スピリチュアルスター・ドラゴン
  if (/自分の[^。]{0,20}(?:すべての|の)パワーを2倍にし、/.test(s)) steps = steps.map((x) => (x.k === "grant" && ["all", "others"].includes(x.target) && !x.power && !x.dynPow ? { ...x, dblAll: 1 } : x)); // アセビ・豪勇者「猛攻の面」：それぞれのパワーを2倍に
  if (/【FAULT】/.test(s)) steps = steps.map((x) => (x.k === "pick" ? { ...x, f: { type: "クリーチャー", faUlt: true }, cond: "究極進化クリーチャー" } : x)); // 大勇者「銀河の誘発」
  if (/コストを支払わずに召喚してもよい/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "look" && x.to === "battle" && /^それが[^。]+なら/.test(s) ? { ...x, to: "cast" } : x)); // 天運ゼニスクラッチ：召喚（「召喚によって出た時」も使える）
  if (/^相手は自身の手札から2枚[^。]*見せる|^【KITAROU】/.test(s)) steps = [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "pick", from: "hand", n: 2, upTo: false, may: false, to: "sel", f: {}, cond: "見せる手札2枚" }, { k: "fxc7", op: "faShow", text: "選んだ手札を相手に見せる" }], text: "相手の画面で相手が、手札から2枚を選んで見せる" }, { k: "fxc7", op: "faKita", text: "見せた2枚のうち1枚を選び、捨てさせる" }]; // 呪いのシカバネ・キタロウ
  if (/この呪文を自分の手札から唱えた後、.*超次元ゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "spellto" ? { ...x, handOnly: true } : x)); // フューチャー・スクラッパー
  return steps;
}
// 「次の自分のターンのはじめに、自分のシールドを1つ手札に加える。ただし、その「S・トリガー」は使えない」（光器アメリア）：覚えた手順の中に「使えない」の印がなく、後で加えたシールドのS・トリガーを使えた → 中に入れる
export function dlyNoTrigFa(steps) {
  if (!Array.isArray(steps)) return steps;
  return steps.map((x, i) => { const nx = steps[i + 1]; return x && x.k === "dly" && nx && nx.k === "note" && /S・トリガー.{0,3}使えない/.test(nx.text || "") && Array.isArray(x.steps) && x.steps.some((y) => y.from === "shield" && y.to === "hand") ? { ...x, steps: [...x.steps, { ...nx }] } : x; });
}

// 「このクリーチャーが相手プレイヤーを攻撃する時、A。その後、B」（ボウダン＝ロウ・エルボロム）：前はAだけに条件がかかり、クリーチャーを攻撃してもBが働いた → 全部にかける
// 「〜をN体（2体以上）破壊してもよい。そうしたら」：ちょうどN体か、しないか（手札を捨てる分は jagaistExact）。サイバー・クーン、スタジェム など
export function exactFa(steps) {
  if (!Array.isArray(steps)) return steps;
  return steps.map((x, i) => (x && x.k === "pick" && x.may && !x.upTo && !x.exact && x.n >= 2 && x.n < 99 && !x.dynN && !x.nMoved && ["battle", "under", "mana", "grave", "shield"].includes(x.from) && steps[i + 1] && (steps[i + 1].ifPrev || (steps[i + 1].k === "shuffle" && steps[i + 2] && steps[i + 2].ifPrev)) /* 全カード点検 gc：ストームXX */ ? { ...x, exact: true } : x));
}
// effectsOf の結果（本文の外で作られる modes）にも
export const randFaceFa = (r) => (r && Array.isArray(r.steps) && r.steps.some((x) => x && x.k === "modes" && /ランダムに(?:選ぶ|行う)/.test(x.text || "")) ? { ...r, steps: r.steps.map((x) => (x && x.k === "modes" && /ランダムに(?:選ぶ|行う)/.test(x.text || "") ? { ...x, k: "fxc7", op: "faRand" } : x)) } : r);
const randModesFa = (text, steps) => (Array.isArray(steps) && /いずれか(?:ひとつ|1つ)をランダムに(?:選ぶ|行う)/.test(String(text || "")) ? steps.map((x) => (x && x.k === "modes" ? { k: "fxc7", op: "faRand", options: x.options, text: "次のうちいずれか1つをランダムに選ぶ", ...(x.ig != null ? { ig: x.ig } : {}) } : x)) : steps);
export function gateFa(text, steps0) {
  const steps = randModesFa(text, exactFa(oppPickFa(text, dlyNoTrigFa(steps0))));
  if (!Array.isArray(steps) || steps.length < 3 || !steps[0] || steps[0].k !== "if" || !steps[0].c || !steps[0].c.atkTgt || !/^このクリーチャーが(?:相手プレイヤー|クリーチャー)を攻撃しているなら、/.test(String(text || "").trim())) return steps;
  const g = steps[0].g;
  return steps.map((x, i) => (!i || x.ig === g || x.og != null ? x : x.ig == null ? { ...x, ig: g } : { ...x, og: g }));
}

// 「クリーチャー、デュエリスト、または名前に《ホール》とあるカード」：前は名前の条件が全部にかかっていた → どれかに合えばよい（anyF）
export function filterFa(phrase, parseFilter) {
  const kc = String(phrase || "").trim().match(/^((?:ナイト)?呪文)または(「[^」]+」を持つ(?:クリーチャー|呪文))$/); // アメノン・ケンザン・チャージャー・ネロ・グリフィス：前は「能力を持つ」が両方にかかっていた
  if (kc) { const a = kc[1] === "呪文" ? { type: "呪文" } : { type: "呪文", word: "ナイト" }; const b = parseFilter(kc[2]); return b && !b.loose ? { anyF: [a, b] } : null; }
  const m = String(phrase || "").trim().match(/^([^《》「」の]+?)(?:、?または)、?(名前に《[^》]+》とある)(カード|クリーチャー|呪文|エレメント)?$/);
  if (!m) return null;
  const a = parseFilter(m[1].replace(/、$/, "").replace(/、/g, "または"));
  const b = parseFilter(m[2] + (m[3] || "カード"));
  if (!a || !b || a.loose || b.loose || !Object.keys(a).length || !Object.keys(b).length) return null;
  return { anyF: [...(a.any && Object.keys(a).length === 1 ? a.any : [a]), b] };
}

// 条件（parseIf の先頭で使う）→ { fa, … }。確かめるのは condOkFa（SoloPlay の ifOk から）
export function condFa(c0, parseIf) {
  const c = String(c0 || "").normalize("NFKC").trim();
  let m;
  if (/^自分のエレメントにすべての文明が(?:揃って|そろって)(?:い(?:れば|る)?)?$/.test(c)) return { fa: "allCiv" }; // 魔誕と光喜と楽識と炎怒と哀樹の決断
  if (/^(?:その|この)ターンの2回目以降の攻撃(?:なら)?$/.test(c)) return { fa: "atk2" }; // CATWAE・ネコボン
  if ((m = c.match(/^自分のマナゾーンのカードがすべて(光|水|闇|火|自然)(?:なら)?$/))) return { manaAllCiv: [m[1]] }; // バッド・フラッド
  if ((m = c.match(/^自分の、(名前に《[^》]+》とある)他のクリーチャーが(?:あ(?:れば|る)?)?$/))) return parseIf(`自分の他の、${m[1]}クリーチャーが`) || { zone: "battle", w: `他の${m[1]}クリーチャー`, n: 1, op: "以上" }; // ヤミノザンジ
  if (/^相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが(?:あ(?:れば|る)?)?$/.test(c)) return { fa: "oppOverMana" }; // 百威と族絆の決断
  if ((m = c.match(/^(名前に《[^》]+》とある)自分の(クリーチャー|エレメント|カード)が(あ(?:れば|る)?)?$/))) return parseIf(`自分の${m[1]}${m[2]}が${m[3] || ""}`); // ボルメテウス・ホワイト・フレア
  return null;
}
// env：{ s0, os（相手の盤面の写し）, oppCard, costOf, civsOf } → true / false
export function condOkFa(c, env) {
  const { s0, os, oppCard, costOf, civsOf } = env;
  if (c.fa === "atk2") return (s0.atkN || 0) >= 2;
  if (c.fa === "allCiv") {
    const have = new Set(s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c).flatMap((id) => civsOf(s0.cards[id].c)));
    return ["光", "水", "闇", "火", "自然"].every((v) => have.has(v));
  }
  if (c.fa === "oppOverMana") {
    if (!os) return false;
    const n = Array.isArray(os.mana) ? os.mana.length : os.mana || 0;
    return (os.battle || []).some((o) => { const oc = o && o.n && !o.nc ? oppCard(o.n) : null; return !!oc && (costOf(oc) || 0) > n; });
  }
  return false;
}

// 「各文明1枚ずつ」（メガ・マナロック・ドラゴン）：選んだカードに、重ならない文明を1つずつ割り当てられる最大の枚数（多色のカードはどれか1つの文明として選ぶ）。前は文明が重なる5枚でも選べた
export function civMatchFa(lists) {
  const own = {}; // 文明 → カードの番号
  const go = (i, seen) => (lists[i] || []).some((v) => {
    if (!v || v === "無色" || seen.has(v)) return false;
    seen.add(v);
    if (own[v] == null || go(own[v], seen)) { own[v] = i; return true; }
    return false;
  });
  let n = 0;
  lists.forEach((_, i) => { if (go(i, new Set())) n++; });
  return n;
}

// ---------- この呪文を唱えるコストの軽減（前は「コストは使う時に手で調整」だった）----------
// → [{ red（1つあたり）, count(env) , text }]。env：{ s0, isCr, match(条件の文, カード) }
const COST_FA = [
  // 熱線と照射の決断
  [/^自分のターンのはじめにアンタップした自分のクリーチャー1体につき、そのターン中、この呪文を唱えるコストを(\d+)少なくする/, (m) => ({ red: +m[1], count: ({ s0 }) => (s0.untapT || []).length })],
  // ロスト・チョイス
  [/^この呪文を唱えるコストは、自分のシールドの数が(\d+)より少ない分だけ少なくなる/, (m) => ({ red: 1, count: ({ s0 }) => Math.max(0, +m[1] - s0.z.shield.length) })],
  // 天頂開戦ゼニス
  [/^自分の、([^、。と]+)と([^、。と]+)両方を種族に持つクリーチャー1体につき、この呪文を唱えるコストを最大(\d+)少なくする/, (m) => ({ red: +m[3], count: ({ s0, isCr }) => s0.z.battle.filter((b) => { const c = s0.cards[b]; const rs = ((c && c.c && c.c.r) || []).join("・"); return c && c.up !== false && c.c && isCr(c.c) && rs.includes(m[1]) && rs.includes(m[2]); }).length })],
  // 金色証明
  [/^(?:マナ武装\s*\d+[:：]\s*)?自分のマナゾーンに(光|水|闇|火|自然)のカードが(\d+)枚以上あれば、この呪文を唱えるコストは最大(\d+)少なくなる/, (m) => ({ red: +m[3], count: ({ s0, civs }) => (s0.z.mana.filter((x) => s0.cards[x] && s0.cards[x].c && civs(s0.cards[x].c).includes(m[1])).length >= +m[2] ? 1 : 0) })],
  // 魔導書院 クラムノウレッジ
  [/^このターン中に捨てた自分の([^、。]+?)1枚につき、この呪文を唱えるコストを(\d+)少なくする/, (m) => ({ red: +m[2], count: ({ s0, match }) => (s0.discL && s0.discL.t === s0.turn ? s0.discL.ids : []).filter((x) => s0.cards[x] && s0.cards[x].c && match(m[1], s0.cards[x].c)).length })],
  // 邪杯と魔術の決断（grT：このターンに自分の墓地にカードが置かれた／相手の墓地が増えた）
  [/^このターン中に、カードがいずれかのプレイヤーの墓地に置かれていたら、この呪文を唱えるコストを(\d+)少なくする/, (m) => ({ red: +m[1], count: ({ s0 }) => (s0.grT === s0.turn ? 1 : 0) })],
];
const faceLines = (card) => String((card && card.e) || "").normalize("NFKC").replace(/\([^()]*\)/g, "").split("\n").map((l) => l.trim());
export function selfCostFa(card) {
  const out = [];
  for (const l of faceLines(card)) for (const [re, fn] of COST_FA) { const m = l.match(re); if (m) out.push({ ...fn(m), text: l.replace(/。.*$/, "") }); }
  return out;
}
// 支払いの画面の行（s6CostRows と同じ形）
export function faCostRows(card, env) {
  return selfCostFa(card).map((r, i) => { const n = r.count(env); return { key: `fa${i}`, type: "toggle", red: r.red * n, label: `コストを${r.red * n}少なく`, note: `強制・${r.text}（いま${n}）`, on: n > 0 }; }).filter((r) => r.red > 0);
}
// 「この呪文を唱える時、自分の手札を1枚、超次元ゾーンに置いてもよい。そうしたら、この呪文を唱えるコストを2少なくする」（鬼修羅と跳次元の決断）：前は唱えて払った後に手札を選んでいた → 支払いの画面で選ぶ
const CAST_HYP = /(^|\n)\s*この呪文を唱える時、自分の手札を(\d+)枚、超次元ゾーンに置いてもよい。そうしたら、この呪文を唱えるコストを(\d+)少なくする。/;
export function selfActFa(card) {
  const m = String((card && card.e) || "").normalize("NFKC").match(CAST_HYP);
  return m ? [{ k: "act", act: "hyper", from: "hand", n: +m[2], f: {}, what: "カード", per: 0, red: +m[3], text: m[0].trim() }] : [];
}
// このターンに、どちらかの墓地にカードが置かれたか（s.grT＝ターン番号）。相手の墓地は、このターンに初めて見た枚数より増えたら（oppN：相手の墓地の枚数か null）
export function grTrackFa(prev, n, oppN) {
  if (prev.turn === n.turn && n.z.grave.some((x) => !prev.z.grave.includes(x))) n.grT = n.turn;
  if (oppN == null) return;
  if (!n.grO || n.grO.t !== n.turn) n.grO = { t: n.turn, n: oppN };
  else if (oppN > n.grO.n) n.grT = n.turn;
  else n.grO.n = Math.min(n.grO.n, oppN);
}

// ---------- 相手に選ばせる（前は「相手に選んでもらう」と書くだけで、自分で選んでいた）----------
//   faAsk … 相手の画面に選択肢（modes）を送り、選んだ答えを faans で受け取る。続く pick（faAns: true）は、相手が選んだカードだけを選べる
//   一人回しでは今までどおり自分で選ぶ。相手の処理が終わるまで待つのは turnwait（oppwait）の仕組み
const ANS = { v: null };
export const faAnsTake = () => { const v = ANS.v; ANS.v = null; return v; };
export const faAnsSet = (v) => { ANS.v = v; };
const OPP_PICK = /^相手が選(?:ぶシールド|んだ(?:呪文|クリーチャー|自分のシールド))/;
export function oppPickFa(text, steps) {
  if (!Array.isArray(steps) || steps.some((x) => x && x.op === "faAsk")) return steps;
  const tx = String(text || "");
  const sel = /相手に選ばせ(?!てもよい)/.test(tx) && !/見ない|見せずに|見せなかった/.test(tx);
  const nt = steps.some((x) => x && x.k === "note" && /^相手に、.*選んでもらう$/.test(x.text || ""));
  const i = steps.findIndex((x, k) => x && x.k === "pick" && x.n === 1 && !x.upTo && !x.may && ["look", "shield"].includes(x.from) && ((nt && x.from === "look") || OPP_PICK.test(x.cond || "") || (sel && x.from === "look" && k > 0 && steps.slice(0, k).some((y) => y.k === "look"))));
  const j = steps.findIndex((x) => x && x.k === "note" && /^相手に、表向きにした呪文のうち墓地に置く1枚を選んでもらう$/.test(x.text || "")); // バック・トゥ・ザ・オレ
  if (j >= 0) return steps.map((x, k) => (k === j ? { ...x, k: "fxc7", op: "faAsk", from: "grave", inv: true, text: "墓地に残す呪文を1枚選ぶ" } : k === j + 1 ? { ...x, faAns: true } : x));
  if (i < 0) return steps;
  const p = steps[i];
  const ask = { k: "fxc7", op: "faAsk", from: p.from, f: p.f || {}, text: `相手が${p.from === "shield" ? "自分のシールドを1つ" : "1枚"}選ぶ`, ...(p.ig != null ? { ig: p.ig } : {}), ...(p.og != null ? { og: p.og } : {}), ...(p.ifPrev ? { ifPrev: true } : {}) };
  return [...steps.slice(0, i).filter((x) => !(x.k === "note" && /^相手に、.*選んでもらう$/.test(x.text || ""))), ask, { ...p, faAns: true }, ...steps.slice(i + 1)];
}
const nmF = (s0, id) => `《${s0.cards[id].n}》`;
// 5枚を2つの束に分ける分け方（1枚と4枚・2枚と3枚）→ [少ない方の番号の組]
export function splitsFa(n) {
  const out = [];
  for (let b = 1; b < 1 << n; b++) { const a = [...Array(n).keys()].filter((i) => b & (1 << i)); if (a.length < n / 2 || (a.length === n / 2 && a[0] === 0)) out.push(a); }
  return out.sort((x, y) => x.length - y.length);
}
const pick2 = (api, ids) => api.insert(ids.length ? [{ k: "pick", from: "grave", n: ids.length, upTo: false, may: false, to: "hand", bottom: false, tap: false, f: {}, only: ids, cond: "相手が選んだクリーチャー" }] : []);
// fxc7Run から呼ぶ（op が fa で始まるもの）。send(rop, extra, text)
export function faRun(x, api, send) {
  const s0 = api.s0;
  const pickOnly = (ids, to) => (ids.length ? [{ k: "pick", from: "look", n: ids.length, upTo: false, may: false, to, bottom: false, tap: false, f: {}, only: ids, cond: ids.map((id) => nmF(s0, id)).join("") }] : []);
  // 相手の画面で選んでもらう手順（ふつうの「相手が処理する」手順なので、続きは相手が選び終わるまで待つ：turnwait の oppwait）
  const askStep = (text, opts) => ({ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text, steps: [{ k: "modes", n: 1, text, options: opts.map((t, i) => ({ text: t, steps: [{ k: "fxc7", op: "faTell", v: i, text: "選んだものを相手に知らせる" }] })) }] });
  switch (x.op) {
    case "faTell":
      send("faans", { ans: x.v }, "選んだものを知らせる");
      return [];
    case "faOc": { // 44324：相手の「かわりに自分が選ぶ」（ヨミノ晴明R など）で、こちらのクリーチャーを相手が1体ずつ選ぶ
      if (!api.vs) return [];
      let sel = x.sel || [];
      const W = (id) => x.w[x.ids.indexOf(id)] || 0, tot = (l) => l.reduce((a, id) => a + W(id), 0), b = x.base;
      if (x.asked) {
        const v = faAnsTake(), id = x.opts[v == null ? 0 : v];
        if (id === "opp") return api.insert([{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: b.to, bottom: b.bottom, f: b.f, cond: b.cond, text: `相手の${b.cond || "クリーチャー"}を1体選ぶ`, ...(b.odraw ? { draw: b.odraw } : {}), ...(b.tap && b.to === "mana" ? { tap: true } : {}), src: b.src }]);
        sel = [...sel, id];
      }
      for (;;) {
        if (sel.length >= x.n) return api.insert([{ ...b, only: sel, n: sel.length, upTo: false, may: false, sumMin: undefined, sumMax: undefined, force: true, ocDone: 1 }]);
        const left = x.ids.filter((id) => !sel.includes(id) && s0.z.battle.includes(id)), k = x.n - sel.length - 1;
        const rest = (id, d) => left.filter((y) => y !== id).map(W).sort((p, q) => (d ? q - p : p - q)).slice(0, k).reduce((p, q) => p + q, 0);
        const opts = [...left.filter((id) => (!b.sumMin || tot(sel) + W(id) + rest(id, 1) >= b.sumMin) && (b.sumMax == null || tot(sel) + W(id) + rest(id, 0) <= b.sumMax)), ...(x.either ? ["opp"] : [])];
        if (!opts.length) return [];
        if (opts.length > 1) {
          ANS.v = null;
          ANS.ids = null;
          return api.insert([askStep(`${x.text}（かわりに相手が選ぶ）`, opts.map((id) => (id === "opp" ? "自分のクリーチャーから選ぶ" : `相手の${nmF(s0, id)}${s0.cards[id].tap ? "（タップ）" : ""}`))), { ...x, sel, opts, asked: 1 }]);
        }
        if (opts[0] === "opp") return api.insert([{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: b.to, bottom: b.bottom, f: b.f, cond: b.cond, text: `相手の${b.cond || "クリーチャー"}を1体選ぶ`, src: b.src }]);
        sel = [...sel, opts[0]];
      }
    }
    case "faAskUnd": { // 46942：クリーチャーの下のカードから、相手が1枚選ぶ（裏向きのカードは名前を見せない）
      if (!api.vs) return [];
      ANS.v = null;
      ANS.ids = x.ids.slice();
      return api.insert([askStep(`${x.text}（相手が選ぶ）`, x.ids.map((id, i) => (s0.cards[id].up !== false ? nmF(s0, id) : `${i + 1}枚目の裏向きのカード`)))]);
    }
    case "faAsk": {
      ANS.v = null;
      if (x.inv) { // 選ばれなかった方だけを使える（1枚しかなければ、それが選ばれるので使えない）
        const mv = ((api.cur && api.cur.moved) || []).filter((id) => s0.z.grave.includes(id));
        if (mv.length < 2) { ANS.v = "none"; return []; }
        if (!api.vs) return [];
        ANS.ids = mv.slice().reverse();
        return api.insert([askStep(`${x.text}（相手が選ぶ）`, mv.map((id) => nmF(s0, id)))]);
      }
      if (!api.vs) return [];
      const ids = (s0.z[x.from] || []).filter((id) => s0.cards[id] && (x.from === "shield" || api.matchFilter(x.f || {}, s0.cards[id].c, x.from)));
      if (ids.length <= 1) return [];
      ANS.ids = ids.slice();
      return api.insert([askStep(`${x.text}（相手が選ぶ）`, ids.map((id, i) => (x.from === "shield" ? (s0.cards[id].up ? `${i + 1}番目のシールド${nmF(s0, id)}` : `${i + 1}番目のシールド（裏向き）`) : nmF(s0, id))))]);
    }
    case "faMz": // Q&A 47491：攻撃先を相手が選ぶ（ミヅハノメノカミ）
      ANS.v = null;
      ANS.ids = null;
      return api.insert([askStep(x.text, x.opts.map((o, i) => `${o.n}${i ? "に変える" : "（いまの攻撃先）"}`))]);
    case "faTodai": { // 東大センセー：見せた1枚か、見せなかった残りのどちらかを相手が選ぶ
      const shown = ((api.cur && api.cur.moved) || []).find((id) => s0.z.look.includes(id));
      ANS.v = null;
      ANS.ids = null;
      return api.insert([...(api.vs && shown != null ? [askStep("手札に加えさせる方を選ぶ（残りは墓地に置かれる）", [`見せた1枚${nmF(s0, shown)}`, `見せなかった${s0.z.look.length - 1}枚`])] : []), { k: "fxc7", op: "faTodai2", shown, text: "選ばれた方を手札に加え、残りを墓地に置く" }]);
    }
    case "faTodai2": {
      const a = faAnsTake();
      const one = [...pickOnly([x.shown].filter((id) => s0.z.look.includes(id)), "hand"), { k: "rest", to: "grave", bottom: false, shuffle: false }];
      const two = [...pickOnly(s0.z.look.filter((id) => id !== x.shown), "hand"), { k: "rest", to: "grave", bottom: false, shuffle: false }];
      if (a != null) return api.insert(a === 0 ? one : two);
      return api.insert([{ k: "modes", n: 1, text: "選ばれた方を手札に加え、残りを墓地に置く（一人回しでは自分で選ぶ）", options: [{ text: "見せた1枚", steps: one }, { text: "見せなかった方", steps: two }] }]);
    }
    case "faJean": { // 【問3】ジーン：相手が墓地のクリーチャーを2体選ぶ（1体ずつ）か、選ばない
      const L = s0.z.grave.filter((id) => s0.cards[id] && api.isCreature(s0.cards[id].c));
      ANS.v = null;
      ANS.ids = null;
      const draw = { k: "draw", n: 2, may: false, upTo: false };
      if (L.length < 2) return api.insert([draw]);
      if (!api.vs) return api.insert([{ k: "modes", n: 1, text: "相手は、自分の墓地からクリーチャーを2体選んでもよい（一人回しでは自分で決める）", options: [{ text: "相手が2体選んだ", steps: [{ k: "pick", from: "grave", n: 2, upTo: false, may: false, to: "hand", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "相手が選んだクリーチャー" }] }, { text: "相手が選ばなかった", steps: [draw] }] }]);
      return api.insert([askStep("相手の墓地のクリーチャーを2体選んで手札に戻させるか、カードを2枚引かせる（1体目）", ["選ばない（相手はカードを2枚引く）", ...L.map((id) => nmF(s0, id))]), { k: "fxc7", op: "faJean2", L, text: "相手の答えを見る" }]);
    }
    case "faJean2": {
      const a = faAnsTake();
      const L = (x.L || []).filter((id) => s0.z.grave.includes(id));
      if (!a) return api.insert([{ k: "draw", n: 2, may: false, upTo: false }]);
      const one = (x.L || [])[a - 1];
      const rest = L.filter((id) => id !== one);
      ANS.ids = rest;
      return api.insert([askStep("相手の手札に戻させるクリーチャーの2体目を選ぶ", rest.map((id) => nmF(s0, id))), { k: "fxc7", op: "faJean3", one, rest, text: "選ばれた2体を手札に戻す" }]);
    }
    case "faJean3": {
      const b = faAnsTake();
      return pick2(api, [x.one, b != null ? b : (x.rest || [])[0]].filter((id) => id != null && s0.z.grave.includes(id)));
    }
    case "faOppModes": { // 相手に選択肢を選ばせる（一人回しでは自分で選ぶ）
      ANS.v = null;
      ANS.ids = null;
      if (!api.vs) return api.insert([{ k: "modes", n: 1, text: `${x.text}（一人回しでは自分で選ぶ）`, options: x.options }]);
      return api.insert([askStep(x.text, x.options.map((o) => o.text)), { k: "fxc7", op: "faOppModes2", options: x.options, text: "相手が選んだ方を使う" }]);
    }
    case "faOppModes2": {
      const a = faAnsTake();
      return api.insert((x.options[a != null ? a : 0] || { steps: [] }).steps);
    }
    case "faRand": { // 「次のうちいずれかひとつをランダムに選ぶ」
      const o = x.options[Math.floor(Math.random() * x.options.length)];
      api.flash(`ランダムに選ばれた効果：${o.text}`, 4000);
      return api.insert(o.steps);
    }
    case "faWin1": { // このターンはじめてバトルに勝った時だけ
      const id = x.src;
      if (!s0.z.battle.includes(id) || s0.cards[id].faW1 === s0.turn) return [];
      api.change("", (s) => void (s.cards[id] = { ...s.cards[id], faW1: s.turn }));
      return api.insert([{ k: "tapself", tap: false, may: true, src: id }]);
    }
    case "faShow": { // 選んだ手札（2枚まで）の名前を相手に知らせる
      const ids = ((api.cur && api.cur.moved) || []).filter((id) => s0.z.hand.includes(id));
      send("fashow", { list: ids.map((id) => ({ id, n: s0.cards[id].n })) }, "選んだ手札を見せる");
      return [];
    }
    case "faKita": {
      const L = Array.isArray(ANS.list) ? ANS.list : [];
      ANS.list = null;
      if (!api.vs) return api.insert([{ k: "oact", who: "me", zone: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "手札", text: "相手が見せた2枚のうち1枚を捨てさせる" }]);
      if (!L.length) return [];
      return api.insert([{ k: "modes", n: 1, text: "相手が見せた手札から、捨てさせる1枚を選ぶ", options: L.map((q) => ({ text: `《${q.n}》を捨てさせる`, steps: [{ k: "fxc7", op: "faDisc", id: q.id, text: `《${q.n}》を捨てさせる` }] })) }]);
    }
    case "faDisc":
      send("fadisc", { id: x.id }, "選んだ手札を捨てさせる");
      return [];
    case "faSplit": { // ドンドン選べナウ：相手が2つの束に分け、自分がどちらを手札に加えるか選ぶ
      const L = s0.z.look.slice();
      ANS.v = null;
      ANS.ids = null;
      const q = api.vs && L.length > 1 ? [askStep("表向きの5枚を2つの束に分ける（相手が一方を手札に加え、もう一方は墓地に置かれる）", splitsFa(L.length).map((a) => `${a.map((i) => nmF(s0, L[i])).join("")} ／ ${L.filter((_, i) => !a.includes(i)).map((id) => nmF(s0, id)).join("")}`))] : [];
      return api.insert([...q, { k: "fxc7", op: "faSplit2", L, text: "どちらの束を手札に加えるか選ぶ" }]);
    }
    case "faSplit2": {
      const a = faAnsTake();
      const L = (x.L || []).filter((id) => s0.z.look.includes(id));
      const rest = { k: "rest", to: "grave", bottom: false, shuffle: false };
      if (a == null || L.length < 2) return api.insert([{ k: "pick", from: "look", n: L.length, upTo: true, may: false, to: "hand", bottom: false, tap: false, f: {}, cond: "手札に加える方の束" }, rest]);
      const A = splitsFa(L.length)[a].map((i) => L[i]);
      const B = L.filter((id) => !A.includes(id));
      return api.insert([{ k: "modes", n: 1, text: "手札に加える束を選ぶ（もう一方は墓地に置く）", options: [A, B].map((q) => ({ text: q.map((id) => nmF(s0, id)).join(""), steps: [...pickOnly(q, "hand"), rest] })) }]);
    }
    case "faDbl":
      api.change(`効果：${x.text}`, (s) => void (s.faDbl = { t: s.turn, q: ((s.faDbl && s.faDbl.q) || 0) + 1 }));
      return [];
    case "faZoneUse": {
      const ids = ((api.cur && api.cur.moved) || []).filter((id) => s0.z.grave.includes(id) || s0.z.mana.includes(id));
      if (!ids.length) return [];
      api.change(`効果：${ids.map((id) => nmF(s0, id)).join("")}は、このターンそのゾーンから召喚できる（コストは支払う）`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], gUseCr: s.turn })));
      return [];
    }
    default:
      return null;
  }
}
// 相手の《終葬 5.S.D.》：選ばれた自分のクリーチャーを、山札の上から pos+1 枚目に横向きに刺す
export function deckAtRecv(m, api, id, by) {
  if (id == null || !api.s0.z.battle.includes(id)) return api.flash(`${by}：対象がありませんでした`, 3000);
  api.change(`${by}の効果：${nmF(api.s0, id)}を山札の上から${m.pos + 1}枚目に横向きに刺す`, (s) => {
    api.place(s, id, "deck");
    if (!s.z.deck.includes(id)) return;
    s.z.deck = s.z.deck.filter((y) => y !== id);
    s.z.deck.splice(Math.min(m.pos, s.z.deck.length), 0, id);
    s.cards[id] = { ...s.cards[id], sw: true };
  });
  return [];
}
// 相手の答え（fxc7Recv の rop faans）：番号 → カードの id（faAsk の時）
// 見せた手札（キタロウ）：名前を受け取る ／ 選ばれた手札を捨てる
export const faShowRecv = (m) => void (ANS.list = Array.isArray(m.list) ? m.list : []);
export function faDiscRecv(m, api, by) {
  const s0 = api.s0;
  if (!s0.z.hand.includes(m.id)) return api.flash(`${by}：捨てるカードがありませんでした`, 3000);
  api.queue([api.mkEff(m.id, m.by || "相手の効果", [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", bottom: false, tap: false, f: {}, only: [m.id], cond: `${nmF(s0, m.id)}（相手が選んだ1枚を捨てる）` }], "oppfx")]);
}
export function faAnsRecv(m) { ANS.v = Array.isArray(ANS.ids) ? ANS.ids[m.ans] ?? null : m.ans; }

const nk = (t) => String(t || "").normalize("NFKC");
// マナゾーンにある時の能力：「(種類)を召喚する時、マナゾーンにあるこのカードをすべての文明を持つかのようにタップしてもよい」（キズナ・チャージャー、ジョー星・チャージャー）
export function manaAllFa(manaCard, card, mode, match) {
  if (mode !== "creature" || !manaCard || !card) return false;
  const m = nk(manaCard.e).match(/(?:^|\n)([^。\n]{1,30}?)を召喚する時、マナゾーンにあるこのカードをすべての文明を持つかのようにタップしてもよい/);
  return !!m && match(m[1], card);
}
// 「[火]を支払って、この呪文を自分の超次元ゾーンから唱えてもよい」（フューチャー・スクラッパー）→ コスト（かっこの中のマナの数）
export function hyperCastFa(card) {
  const m = nk(card && card.e).match(/(?:^|\n)\[([^\]]+)\]を支払って、この呪文を自分の超次元ゾーンから唱えてもよい/);
  if (!m) return null;
  const q = m[1].match(/^(光|水|闇|火|自然)(?:\((\d+)\))?$/);
  return q ? { civ: q[1], cost: +(q[2] || 1) } : null;
}

// 唱えた時の効果ではない行（きっかけの行）：呪文の手順に入れない
export function spellSkipFa(l) {
  const t = nk(l);
  return /^相手のクリーチャーが攻撃する時、.*このカードを自分の手札から捨ててもよい/.test(t) /* 超次元ごっつぁん・ホール */ || /^相手のクリーチャーが自分を攻撃する時、.+?、この呪文をコストを支払わずに唱えてもよい。?$/.test(t) /* ジョギライド・ファイナルフィーバー */ || /^相手のターンの(?:はじめ|終わり)に、このカードが自分のシールドゾーンに表向きであり/.test(t) /* 裁キノ聖堂 ル・キャッソー */;
}
// 「相手のクリーチャーが自分を攻撃する時、(条件)、この呪文をコストを支払わずに唱えてもよい」（ジョギライド・ファイナルフィーバー）→ { cond, text }
export function oppAtkCastFa(card) {
  for (const l of nk(card && card.e).split("\n")) {
    const m = l.trim().match(/^相手のクリーチャーが自分を攻撃する時、(.+?(?:あれば|なければ|なら))、この呪文をコストを支払わずに唱えてもよい。?$/);
    if (m) return { cond: m[1], text: l.trim() };
  }
  return null;
}
// 効果で与えた「各ブレイクの前に、〜」（ジョニー＆ジョラゴン 〜Jの意志〜）→ 文の列
export const tmpPreBreakFa = (tmp, id) => (tmp || []).filter((t) => t.id === id).map((t) => (nk(t.text).match(/^(?:このターン|次の自分のターンのはじめまで)、そのクリーチャーの各ブレイクの前に、([^。]+)。?$/) || [])[1]).filter(Boolean);

// 相手のシールドゾーンからカードが離れた時（コンゴウノ裁徒「表向きのカードが」、頂上混成 BAKUONSOOO8th）：盤面の送りの前と後（表向きは名前、裏向きは null）を比べる。parse は parseBody
export function oppShLeaveFa(s0, prev, next, parse) {
  const pool = next.slice();
  const lostUp = prev.filter((n) => { if (!n) return false; const i = pool.indexOf(n); if (i < 0) return true; pool.splice(i, 1); return false; }).length;
  const cn = (l) => l.length + (l.sb || []).reduce((a, k) => a + (k || 0), 0); // 45604：重なったシールドは枚数で数える
  const lost = Math.max(lostUp, cn(prev) - cn(next));
  if (lost <= 0) return [];
  const out = [];
  s0.z.battle.forEach((b) => {
    const c = s0.cards[b];
    if (!c || c.up === false || !c.c || (c.seal || []).length) return;
    for (const l of nk(c.c.e).split("\n")) {
      const m = l.replace(/^\s*[■●]\s*/, "").trim().match(/^(?:[^。]{4,24}?時、?または、?)?(?:(表向きの)?カードが相手のシールドゾーン(?:から|を)離れた時|相手のシールドが(?:シールドゾーンを)?離れた時)、(.+)$/); // 12-24 tsweep：「相手のシールドが離れた時」（熱き邪道 レッドゾーンZ）も、ブレイク以外（相手自身の効果・焼却など）で離れた時を含めてここで数える
      if (!m) continue;
      const steps = parse(m[2].replace(/\([^()]*\)/g, ""));
      if (!steps.length || steps.some((y) => y.k === "manual")) continue;
      for (let k = 0; k < Math.min(m[1] ? lostUp : lost, 10); k++) out.push({ src: b, name: c.n, steps: steps.map((y) => ({ ...y, src: b })) });
    }
  });
  return out;
}
// 「自分のシールドの最後の1枚がブレイクされた時、〜」（聖霊龍王 バラディオス）
export function lastShieldFa(s0, parse) {
  if (s0.z.shield.length) return [];
  return s0.z.battle.flatMap((b) => {
    const c = s0.cards[b];
    if (!c || c.up === false || !c.c || (c.seal || []).length) return [];
    const m = nk(c.c.e).match(/(?:^|\n|または)自分のシールドの最後の1(?:枚|つ)がブレイクされた時、([^\n]+)/);
    const steps = m ? parse(m[1]) : [];
    return steps.length && !steps.some((y) => y.k === "manual") ? [{ src: b, name: c.n, steps: steps.map((y) => ({ ...y, src: b })) }] : [];
  });
}

// 究極進化・究極進化MAX のクリーチャーか（大勇者「銀河の誘発」）
export const isUltFa = (c, only) => (only ? /(?:^|\n)\s*[■●]?\s*究極進化(?!MAX)/ : /(?:^|\n)\s*[■●]?\s*究極進化/).test(nk(c && c.e));
// 効果で得た「シールドをブレイクする時、手札に加えるかわりに〜」（鬼無双・カイザー「真剣」）・「パワーN以下のクリーチャーにブロックされない」（超次元パワード・ホール）
export const tmpKwFa = (tmp, id, rx) => (tmp || []).filter((t) => t && t.id === id).flatMap((t) => t.kws || []).map((k) => nk(k).match(rx)).filter(Boolean);

// 「種族に(ドラゴン)とあるクリーチャーから進化するクリーチャー」（スピリチュアルスター・ドラゴン）
export const evoFromFa = (c, w) => nk(c && c.e).split("\n").some((l) => /^\s*[■●]?\s*(?:究極|超無限|超)?(?:墓地)?進化[^:：\-−]{0,8}[:：\-−]/.test(l) && l.replace(/\([^()]*\)/g, "").includes(w));
