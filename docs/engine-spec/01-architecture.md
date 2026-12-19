# DmLog 対戦エンジン アーキテクチャ調査（dmlog8.1 / HEAD ed1663e・2026-12-19）

> 仕様書 [README](README.md) の第1章。2026-12-19 の調査結果。行番号は HEAD ed1663e 時点なので、関数名で grep して探すこと。2026-12-19 の作業ブランチで useTrigger・selfPutOut・ninja に sumRef の設定を足した（[05 §6](05-open-issues.md)）。

対象：一人回し・2人対戦・CPU対戦の「盤面」と「効果の自動処理」。
目的：Claude Code のエージェント向け仕様書の土台にする、正確な構造の地図。
読み方：`ファイル:行` は HEAD ed1663e 時点。行番号は変わりやすいので、関数名で grep して探すこと。

---

## 0. 全体像（30秒版）

```
public/cards.json / cards-text.json      … カードデータ（n=名前, t=タイプ, e=効果文 …）
        │
src/effects.js  (4,100行・358KB)        … 効果文 → 手順(step)の配列 に変える「パーサー」（正規表現の山）
  ├ cleanText0 → normXX(t) を約25個つなぐ「言い回しをそろえる」前処理
  ├ parseFace(e, kind) … TRIG[kind] の正規表現で「〜時、」の行を見つけて本文を切り出す
  ├ parseBody → parseSentence2 → parseSentence → pre_*/extra_*（fx）→ parseSentenceCore
  └ effectsOf(card, mode) / enterWatchers / leaveWatchers … などの読み取り API（約80 export）
src/fx/*.js  (75ファイル・約1.4MB)       … 担当（a, b, c, qa5, s4 …）ごとに足した「追加の読み取り」と「実行の小部品」
src/SoloPlay.jsx (18,020行・1.36MB)     … 盤面・ルール・効果の実行・2人対戦の通信・CPU操作・画面すべて
  └ export default function SoloPlay(...) は 776行目〜18020行目の「1つの関数コンポーネント」
     useState 101個 / useRef 133個 / useEffect 57個 / setTimeout 103か所
src/versus.js (132行)                   … 部屋・メッセージ送受信（/api/room = Upstash Redis、CPUは端末内メモリ）
src/CpuHost.jsx                         … 見えない iframe で SoloPlay をもう1つ開き、cpu プロフィールを渡すだけ
src/strigOrder.js (19行)                … 待機中の効果の優先度 waitPri
src/loopFind.js (241行)                 … ループ検出
tools/*-test.mjs (57本)                 … node で effects.js / fx / cpu*.js を直接呼ぶテスト（盤面の実行はテストしない）
```

**要点**：効果の「読み取り」は effects.js + fx（純粋関数・テスト可能）、効果の「実行・誘発・順番・通信」は SoloPlay.jsx の巨大コンポーネント内のクロージャ（React に密結合・テスト不可）に分かれている。

---

## 1. ゲームの状態（State model）

### 1.1 盤面オブジェクト `st`（片方のプレイヤーの分だけ）

生成：`setup(rows, first)` SoloPlay.jsx:130。

```js
st = {
  cards: { [id]: CardInst },          // インスタンスの辞書（id は "c0","c1",…。零龍の儀は "zr0"…）
  z: { deck, hand, battle, mana, shield, grave, hyper, gr, look, use, abyss },  // 各ゾーン = id の配列（並び順に意味あり：deck[0] が山札の上）
  turn, first,                         // ターン数・先攻か
  lookFrom, lookUp,                    // 「見ているカード」(z.look) の出どころ・表向きか
  opp: 5,                              // ★一人回しの「相手のシールド」は枚数だけ（中身なし）
  win: 0,                              // 勝ったターン
  // 以下は必要になったときに足される（スキーマ定義はどこにもない）
  atk, oppAtk,                         // 自分の攻撃中 { id, target, tidx } / 相手の攻撃中（対戦）
  tmp: [ { id, text, until, power, kws, bplus, ref, srcName, n } ],  // 一時的な効果（until: turn/oppstart/mystart/oppend/myend）
  putT, castT, drawT, discT, entT, desT, shPutT, fsT, ...  // 「このターン〜した」系：{ t: turn, n } の形が多い
  atkN, atkL, lastBrk, brk, brokenMe, nextRed, gyaku, kiri, reveal, rv, rva,
  exlMsg, s4Pend, h2Hold, a15Q, a16Q, magIn, toBottom, desGo, desV, ...  // ★change() への「伝言」用の一時フィールド
}
```

- 出現数（`s.xxx`/`st.xxx` 参照の多い順）：cards 2171, turn 227, atk 153, oppAtk 128, exlMsg 70, tmp 49, opp 49, lookFrom 28, win 26, castT 26 …（grep 集計）。**状態の型定義・一覧は存在しない**。フィールドは各担当が必要に応じて足している。
- `exlMsg`/`s4Pend`/`h2Hold`/`a16Q`/`magIn` などは「state を介して change() の後処理へ伝える伝言板」で、change() が読んで `delete` する（SoloPlay.jsx:1906-1951）。ゲームの状態と制御フローの伝言が同じオブジェクトに混ざっている。

### 1.2 カードのインスタンス `CardInst`

```js
{ id, n /*名前*/, c /*カードデータ（面）*/, tap, up /*表向き*/, under: [id] /*下のカード=進化元・封印以外*/,
  hp /*ハイパー化*/, sh0 /*開始時のシールド*/, bt /*バトルゾーンに出たターン=召喚酔いの元*/,
  seal: [id] /*封印*/, aura /*付いているクリーチャーid*/, auraQ, cross /*クロスギア・ウエポンの装備先*/,
  link, kndn, zm, fs, cor, exl /*EXライフ*/, flipFrom, noCip, noAtkT, frz, eot, dsw, jd, ninja, uFrom, ent, ... }
```
- 設定箇所の集計（`cards[x] = { ...cards[x], key:`）：tap 42, under 20, up 19, c 9, n 8, aura 7, cross 6, seal 3 …
- 召喚酔い：`bt = s.turn`（place 内 SoloPlay.jsx:3781）＋ `sickOf(id)`（SoloPlay.jsx:5216）が進化・NEO・リンク・覚醒などを見て決める（fx/neosick.js の evoNow / btUnder）。
- 進化：上のカードの `under` に下のカードの id を持つ（スタック）。下のカードはどのゾーン配列にも入らない（`parentOf` で探す）。
- 封印：`seal` に山札から付けたカードの id。封印付きのクリーチャーは能力が無視される扱い（leaveCheck など各所で `seal.length` を個別に確認）。
- 超次元・GR：`z.hyper` / `z.gr`。setup で cardZone() により振り分け。禁断などはゲーム開始時に `z.battle`（startPlace SoloPlay.jsx:178）。

### 1.3 履歴・巻き戻し

- `hist = { entries: [{ label, turn, st, at }], idx }`（SoloPlay.jsx:782）。**1操作ごとに盤面全体のコピー**を積む（pushHist, histTrim.js、上限 histMax()=300）。
- `const st = hist.entries[hist.idx].st`（783行）が描画用、`live = useRef(st)`（855行）が「最新」。change() は `live.current = n` を同期で書き、React の state は後から追いつく。コード中で `live.current` 454回・`st.z/cards/...` 987回が混在しており、**どちらを読むかで「1つ前の盤面」を見てしまう**種類の不具合が起きうる。

### 1.4 state の外にあるゲーム状態（useRef）

useRef 133個のうち、ゲームのルール上の状態を持つものが多数ある（**巻き戻し・再読み込み・相手への送信の対象外**）：
`frRef`（ファイナル革命を使ったターン/ゲーム）, `odPaidRef`（O・ドライブで払った文明）, `viaRef`（どの方法で出したか：革命チェンジ/D・D・D…）, `sumRef`（召喚中のカード）, `noEnterRef`, `cOnceRef`/`allyOnceRef`/`onceRef`（1ターンに1度）, `gsDoneRef`（G・ストライクで選んだもの）, `oppDesRef`（破壊の儀の数）, `winBlockRef`, `magHoldRef`/`magPaidRef`, `zmDrewRef`, `startPhRef`/`passAfterRef`/`osWaitRef`/`oeWaitRef`/`drawRef`（ターンの段階）, `pendRef`（キューに入る前の効果）, `fxRef`（処理中の効果の最新値）… 
→ 「ターンの段階（フェイズ）」も明示的な状態機械ではなく、これらのフラグの組み合わせから `turnPhaseOf(...)`（fx/turnwait.js）で推定している（SoloPlay.jsx:4301）。

### 1.5 2人対戦での状態の持ち方

- **各プレイヤーの画面が自分の `st` だけを持つ**（権威あるサーバー状態はない）。相手の盤面は `oppSnap`（相手が送ってくる公開情報のスナップショット）でしか分からない。
- `vsSnapOf(st, hist, dn, room)` SoloPlay.jsx:713：battle は `{ n:名前, tap, nc, ns, nx, lu, … }` の配列、mana/grave は名前、shield は表向きなら名前・裏なら null、hand/deck は枚数、`rs`（行動制限）、`ti`（タップして出る）、`pg`（攻撃されない）、`b7`（このターンの出来事）、ログ 15件 など。**カードの id は送らない**ので、相手のカードは「名前＋配列の位置」で指す（例：攻撃対象 `m.target` は相手の battle の添字、`s1.z.battle[m.target]` で名前も照合 SoloPlay.jsx:6611）。
- 相手のカードに効く効果は、相手に「依頼」（`req` = 手で処理してもらう文、`act` = 構造化された操作）を送り、**相手の画面がその人の state を変える**。バトルの結果も守る側の画面で計算して `atkres` で返す。
- CPU 対戦も同じ仕組み：CpuHost.jsx が見えない iframe で `<SoloPlay cpu={prof} vsAuto="cpu:…">` を開き、versus.js の端末内の部屋（`cpu-` で始まる room、`window.top.__dmlogCpuRooms`）でつなぐ。CPU の操作は `cpuTick`（SoloPlay.jsx:10872）がボタンを押す代わりに関数を呼ぶ。

---

## 2. 効果のパイプライン（文 → 手順 → 実行）

### 2.1 読み取りの入口

- `effectsOf(card, mode)` effects.js:2378 → `parseFace(e, kind)` effects.js:2226（結果は `kind + 文` でキャッシュ）。
- mode（=きっかけの種類）は `TRIG` の鍵（effects.js:2073〜）。実行時に fx が足す（trigC / trigA4 / trigA13：**`if (!T[k])` なので先に登録した方が勝つ**）。現在35種：
  `creature rev frev start gplace gleave end oppend oppatk attack atkend unblk block leave destroy oppenter bwin kaihou tograve tograveb fromgrave tograved blose tapped castme attacked blocked brk allybwin oppstart tt tograveu togravee selfdisc selfdisco`（＋ `spell`）。
  - 例 `frev`：`/ファイナル革命[：:]このクリーチャーが(?:「革命チェンジ」によって)?出た時、…/`。`res.ext` で極限かどうか。`frSteps()` SoloPlay.jsx:~8187 が「そのターン（極限はゲーム中）に他のファイナル革命を使っていないか」を **frRef（state外）** で判定。
- `parseFace` の流れ：
  1. `cleanText(expandKw(e, kind))`：NFKC・かっこ書き削除・**norm関数 約25個を固定順で直列適用**（effects.js:286-328：normB3→normB4→normOni→normB5→normB6→normA4→…→normQa4→normC（中で normC2→normC3→…→normC8 が入れ子）→normA2）。言い回しを「本体が読める形」や `【FRZ:1】【REP:…】【A10:…】` のような**内部マーカー文字列**に書き換える。
  2. 行に分け、`▶` 行を直前の行の選択肢 `opts` に。
  3. 呪文：キーワード行を除いた全行を本文に。それ以外：各行を `TRIG[kind]` の正規表現で探し、マッチ後ろを本文にする。`【BR】【経由:…】【手札から】【召喚以外】【OD:…】` などのマーカーを剥がして step に印（br, viaOnly, handOnly, noSum, od）を付ける。
  4. `withModes(body, opts)` で「次のうちいずれか」→ `{k:"modes", n, options:[{text, steps}]}`。
  5. 本文 → `parseBody`（effects.js:1945）。
- `parseBody(text)`：先頭で特殊ケース（zeron, jagaist）→ `parseBodyQ7`→`parseBodyRaw`（`【LP】【CHAIN】【FRZ】【JUMP】【REP】【HENREI】【SHUU】【STP】…` マーカーの解釈）→ `parseBody0`。結果に後処理を**入れ子の関数呼び出し**で重ねる：
  `abyssRushMark(jagaistMekRest(jagaistExact(postQa8(postQa9(postQa7(parseBodyQ7(preQa7(text)), parseBodyQ7))))))`（effects.js:1951）。
- `parseBody0`：`joinFix(text).split("。")` で文に分け、文ごとに `parseSentence2(s, ctx)`。`そうしたら、` → 直前を条件に `ifPrev`、`それ以外なら/そうしなければ` → `elsePrev`。`ctx.steps` で前の文の手順を後の文の読み取りが見られる（＝文脈依存の読み取り）。
- `parseSentence2`：読めなかった（manual）文を「〜し、〜」で2文に割って再挑戦。
- `parseSentence`（effects.js:1322〜1460）＝**フックの優先順位そのもの**：
  1. `extra_d7` → `extra_d8` → `extra_qa4` → `extra_qa5` → `extra_qa6` → `extra_qa7` → `extra_qa8` → `extra_qa9`（「決まった文だけ」なので最優先）
  2. `preA2`, `preA4`, `preB7`, `preA5`, `sealSentence`, `pre_d`, `pre_e`, `pre_murdan`, `pre_handes2`, `pre_onikiri`, `pre_zeron`, `pre_viva` …（本体より先）
  3. 本体 `parseSentenceCore(s0, ctx)`（effects.js:1460〜1906 の巨大な if 連鎖）
  4. 本体の結果が全部 `manual`（または条件の読めない「すべて」）なら：`extra_a, extra_b, extra_c(→c3→c4→…→c8 の連鎖), extra_d, extra_e, extra_b2` → `extra_b3` → `b4` → `b5` → `b6` → `b7` → `d6` → `a9` → `a10` → `a11` → `a12` → `a13` の順に**最初に値を返したものを採用**。
  5. `opp`（相手に頼む）や `note memo`（覚えておく）になった文も extra_a で再挑戦。一部 manual なら extra_c / extra_e で部分置換。
- つまり**優先順位＝ effects.js 内のコードの並び順**で、モジュール間の上書き関係はどこにも宣言されていない。後から来たモジュールは (a) norm で文を書き換えて前のモジュールに読ませる、(b) pre_* で先回りする、(c) post* で結果を書き換える、(d) 実行時に SoloPlay.jsx に直接コードを足す、のいずれかで「前のものを直す」。

### 2.2 手順（step）のスキーマ

effects.js:62-75 のコメントが元の定義（draw/top/look/pick/rest/shuffle/gr/opp/modes/self/note/manual の12種）だが、現在は **`k:` の種類が約146**（effects.js+fx の `k: "…"` の集計。誤検出含む）、全カード走査で実際に出たのは77種。代表：

| k | 意味 | 主なフィールド |
|---|---|---|
| draw | 引く | n, may, per |
| top | 山札の上から n 枚を to へ | n, to, tap, may |
| look / rest | 山札の上を見る / 見ているカードの残りを戻す | n / to, bottom, shuffle, ordered |
| pick | from から条件 f のカードを選んで to へ | from, from2, n, upTo, may, to, tap, f, cond, exact, sumMax, host, only, rest |
| oact | 相手（または両者）のカードへの操作（対戦で相手に送る） | who(me/opp/all/rand), zone, n, to, f, tapf, frz, fighter |
| opp | 相手への効果（読めないので文のまま。一人回しは省略、対戦は相手に手で処理を頼む） | text |
| if | 条件。満たさなければ同じグループ(ig/og/g)を飛ばす | c (parseIf の結果), g |
| modes | 「次のうちいずれか」 | n, rep, options[{text, steps}], alt |
| grant / restrict / until | 能力付与・行動制限・期限つき効果 | target, until, power, kws, who |
| self | このカード自身を動かす | to, may, auto, noEtb, eotChk |
| gr, gachi, rep, md, kz, spellto, … | GR召喚・ガチンコ・くり返し・マナドライブ … | |
| fxa, fxb4..fxb7, fxc5..fxc8, fxd6..fxd8, fxd8m | **担当モジュール専用の「中身は op で分岐」する手順**（実行は fx/*Run） | op, text, … |
| note | メモ（memo:true は「覚えておく効果」） | text, memo |
| manual | 読めない文（手で処理） | text |

共通の修飾フィールド：`may`（任意）, `ifPrev`/`elsePrev`（直前をした/しなかった）, `ig/og/g/gg/gl/rg/mdg`（グループ id：effects.js の**モジュール変数 `gid` を増やして採番**）, `src`（実行時に付く発生源 id）, `evoOnly/sumOnly/noSum/handOnly/viaOnly/od`（stepsFor で使用可否を判定）, `once`, `per`（「〜1体につき」）, `skipped`/`done`/`ok`（実行時に書き込まれる）。
**スキーマの単一定義ファイルはない**。各 fx が新しいフィールドを自由に足す。

### 2.3 実行（SoloPlay.jsx 内）

- 効果オブジェクト（eff）：`mkEff(id, name, steps, kind, by)` SoloPlay.jsx:8146 → `{ key, name, src, steps, opt, kind, by }`。複数能力は `split` に分け `flatEffs` で別々の効果にする（abilParts）。
- 処理中の効果：`fx = { src, name, steps, i /*いまの手順*/, sel, all, wait: [eff…] /*待機中の効果*/, moved, movedN, movedTo, memo, drawn, hold, only, … }`（setF で fxRef と state を同時更新 SoloPlay.jsx:8140）。
- `effFor(id, mode)` SoloPlay.jsx:8250：置換で出なかった・能力無視（s4IgnoreBy）・noCip を除外 → abilParts（stepsFor で evoOnly/sumOnly/handOnly/viaOnly/odOk を判定）＋ 超魂（soulFor）＋ サバイバー（svFor）＋ 出る時の追加（G・リンク・シールド・フォース）＋ ファイナル革命（frSteps）。
- `queue(effs)` SoloPlay.jsx:8276：処理中があれば `wait` に足す（`sba` は先頭）。なければ `pendRef` にためて **`setTimeout(flushQueue, 0)`** で「同じ操作で誘発したもの」をまとめ、1つなら即 advance、2つ以上なら nextWait。
- `advance(f, skipIf)` SoloPlay.jsx:9577-9876（約300行）：手順を前から見て、`skipped/elsePrev/ifPrev/md/rep/shkeep/if/oppwait…` を処理しつつ、`isAuto(x)`（SoloPlay.jsx:8137。AUTO 表＋条件）な手順は `runStep(x)` を呼んで自動で進め、**自動でない手順（選ぶ・任意）で止まって UI に出す**（setF）。最後まで行けば `nextWait(wait)`。S・トリガーの宣言待ち（trigAskRef）中は止めて `hold` に記録。
- `runStep(x)` SoloPlay.jsx:8645〜9576（約930行の `switch(x.k)`、case 約76）：各手順を `change(label, fn)` で盤面に適用し、新しく誘発した効果の配列を返す。担当専用の手順は `fxaRun / fxb4Run…fxd8Run / fxc5Run…fxc8Run` に api（盤面・change・place 等）を渡して実行。
- ユーザーの選択：UI が `fx.steps[fx.i]` を表示し、押されたら `fxDo(ids, cnt)` SoloPlay.jsx:10012 → 手順ごとの分岐（約280行）→ `fxNext(ins, skip, effs)` SoloPlay.jsx:9941（次の手順へ。ins で手順を差し込み、effs で誘発を wait へ）。「中止」は fxStop、待機から選ぶのは fxResolve / 破棄は fxDiscard。CPU は cpuTick が同じ関数（fxDoRef / fxResolve）を呼ぶ。
- 「必ず選ぶ」で候補が足りないときの自動選択は useEffect＋setTimeout 400ms（SoloPlay.jsx:~9995）。
- 手で処理（manual）：`{k:"manual", text}` は isAuto でないので UI に文を出し、「処理した」で進めるだけ。盤面はユーザーが手でカードを動かす。`manualGuess(text)`（effects.js:3860）は文から from/to/n を推測して UI の補助に使う。対戦で相手側の文（`opp`）は `req` メッセージで相手に送り、相手の画面の `vsReqs` 一覧に出る。**CPU は手で処理できないので受け取った瞬間に ack を返す（＝その効果は実質無視）** SoloPlay.jsx:6851。
- 一人回しの相手：`opp` 手順は省略（何もしない）、相手のシールドは `st.opp` の数だけ。

全カード走査（node で effectsOf を creature/attack/leave/destroy/start/end/spell に適用、12,476枚、8.4秒）：
手順のあるカード 7,754枚、`manual` を含むカード 155枚、`opp`（相手に手で頼む）を含むカード **938枚**、例外 0。多い手順：pick 4311, oact 2629, draw 1122, opp 1119, if 1030, top 981 …
（「〜時、」がどの TRIG にも当たらず**黙って読まれない**能力は数えられない。fx/a15list.js が既知のもの164文を手で列挙している。）

---

## 3. タイミングと順番の仕組み

### 3.1 誘発の検出：**盤面の差分（prev → n）方式**

中心は `change(label0, fn)` SoloPlay.jsx:1900〜2120（約220行＋後処理）：
1. `n = clone(live.current)`、`fn(n)` で盤面を書き換える（place などで直接ゾーン配列を操作）。
2. 伝言フィールドを処理（magIn→magnum, s4Pend→置換を選ぶ, h2Hold→捨てる時の置き換え, a16Q, a15Q, a18 の多色アンタップ/封印が全部外れた時, exlMsg, nextRed, ウエポン装備, オーラ 310.5 …）。多くは **`setTimeout(() => queueRef.current(effs), 0)`** で後から待機に入れる（このパターンが24か所）。
3. `live.current = n` のあと、**差分チェック関数を固定順で全部呼ぶ**（SoloPlay.jsx:2085-2105）：
   `leaveCheck → jingiCheck → hyperCheck → enterCheck → (evoPendFlush) → untapCheck → tapUntapCheck → s1Check → s5Check → graveCheck → b3GraveLeave → shieldCheck → scCheck → sizeCheck → eCheck → (G城 gplace/gleave) → mugetsuCheck → atkCheck → loopTrack`
   各チェックは `prev` と `n` のゾーン配列を比べて「出た・離れた・墓地に増えた・タップした…」を推測し、カードの *Watchers（effects.js / fx の約35関数：enterWatchers, leaveWatchers, manaWatchers, s1Hits, s5Hits, destroyWatchersB3, shieldLeaveWatchers, drawWatchers, millWatcher …）で誘発する能力を探して queue する。
4. `pushHist` で履歴に積む。

→ **「イベント」（破壊された／手札に戻された／召喚された／効果で出た／置換された）はデータとして存在せず、ゾーンの変化から逆算**している。そのため「破壊されて超次元に戻った」（`desGo`）、「捨てた」（`h2opp`）、「バトルに負けて破壊」（`bl`）、「相手の効果で」（`oppEff`）、「召喚で」（`sumRef`）などの区別は、place のオプション・state の伝言・useRef に個別に足されている。

ほかの検出の入口（差分ではなく直接呼ぶもの）：
- 出た時：`cipFor(ids, from, to)` SoloPlay.jsx:3932（place の中 3889・4057 から）
- ターンのはじめ/終わり：`trigEffs(kind)` / `turnTriggers` SoloPlay.jsx:4081-4150（battle/grave/mana/hyper/hand/shield を走査）、無月の門 mgEffs
- 攻撃：`attack(id, target)` SoloPlay.jsx:5662 → effFor(id,"attack")（侵略・革命チェンジを先に宣言できるよう `atkWaitEff` で包む）、allyAtk、startFx(id,"tapped")
- ブレイク・S・トリガー：trigDecl → 宣言 UI（trigAsk）→ trigDecide → trigQueue（SoloPlay.jsx:10568-10611）
- 呪文を唱えた時：castWatch（magnum, castme, s5）
- 対戦の相手の出来事：メッセージ受信（atk→oppAtkTrig、atkres→blocked/bwin/brk/unblk/atkEnd …）、相手のスナップショットの差分（oppMoves, s1OppHits, s5OppHits, oppSpellDiscWatch …）

### 3.2 キュー（待機）と順番

- 単一の「待機中の効果」リスト `fx.wait`（処理中の効果に付属）＋ 一時バッファ `pendRef` ＋ 宣言待ち `trigAskRef` ＋ 捨てる時の置き換え `h2HoldRef` ＋ シンカパワー `evoPendRef` ＋ 担当ごとの保留（`magHoldRef`, `atkEndWaitRef`, `sqPendRef`, `brkPreRef` …）。**中央のスタック/キューは1つではなく、少なくとも6〜8か所に分散**。
- 順番 `nextWait(wait)` SoloPlay.jsx:9895：`waitPri`（strigOrder.js：sba=5 > 唱えている呪文/manabonus=4 > 宣言したS・トリガー等=3 > その他=0）の最大の組だけを候補にし、組に2つ以上あればユーザーに順番を選ばせる、同じ能力だけなら1つ目から。CPU は `cpuDeclRank` と学習スコアで並べる（SoloPlay.jsx:11042）。
- **ターン・プレイヤー優先（APNAP・総合ルール 603.3）は一般には実装されていない**。各画面が自分の効果だけを自分の順番で処理する。docs/rules-notes.md:635 にも「ターン・プレイヤーの効果を先に解決する所（501.2）は2つの画面で同時に処理する簡略化」とある。例外として magnum だけ個別対応（magHoldRef, SoloPlay.jsx:857/1911/10706）。
- `setTimeout(…, 0)` で後から queue される誘発と、同期で queue される誘発が混在するため、**同じ操作で起きた誘発の「まとめ」に入るかどうかがタイミング依存**（flushQueue の 0ms 待ちに間に合うか）。drache2・marshal・loop2 などのコメントは、この「先に勝手に始まってしまった」系の直しの履歴。

### 3.3 置換効果（「かわりに」）

一元的な置換の層はなく、場所ごとに別実装：
- `place(s, id, to, o)` SoloPlay.jsx:3503-3930（約430行）の中に「かわりに」の分岐が約21か所（handes2 の捨てる時、qa7 の束、zeron の離れない、s4 の離れるかわりに、s7、frev の oppStay、オーラ・ウエポンの行き先 …）。
- fx/s4.js（離れる/破壊される時の置換、出た時の能力の無効、ブレイクの置換）、fx/s7.js（制限と置換 W4）、fx/b7.js（このターンの間の置換）、fx/bswap.js（バトルするかわりに）、fx/handes2.js（マッドネス等：墓地へ置かずに手札に止めて選ばせる h2Hold）、fx/a15.js（置換のあとの続き a15Q）。
- 「選ぶまで動かさずに止める」方式（s4Pend, h2Hold）は change の伝言＋setTimeout queue で実装。

### 3.4 状況起因処理（SBA）と勝敗

- パワー0以下の破壊：`useEffect(..., [st])` SoloPlay.jsx:1330-1342。**描画のあとに走る**ので、効果の途中（ユーザーの選択待ち）でも破壊が入る／逆に1つの手順の中では入らない。同じ盤面で繰り返さないために pow0Ref の文字列キーで抑止。
- 山札0枚：useEffect SoloPlay.jsx:1271-1302（`st.deck0` で「効果の途中で一瞬0枚」を検出）。
- 常在の勝利条件（「〜あれば、ゲームに勝つ」）：useEffect SoloPlay.jsx:1304-1328 が**毎回全カードの効果文を正規表現で読み直す**。
- 封印を外す（コマンドが出た時）は `sba:true` の効果として wait の先頭へ（queue 8281・nextWait 9910）。
- 勝ちの宣言は `vsDeclareWin`→相手が `won` を受けて `loseSave`（負けない効果）を確認→`wonok/wonno`。

### 3.5 ブレイク・S・トリガー・ブレイク前の能力（breakcast）

fx/breakcast.js のコメントが手順を定義：①ブロックされなかったらブレイクするシールドを決める（数も確定）②ブレイク前の能力を数だけ解決③残っているシールドだけブレイク、全部なくなったら攻撃中止。対戦では守る側が①を決めて `brkq` を送り、攻撃側が②を終えたら `brkgo` を返す（brkPreStart/brkPreGo SoloPlay.jsx:7096-7112、受信 6704-6718）。守る側は `setInterval` 300ms で自分の画面が落ち着くまで待ってからブレイクを受ける。
S・トリガー：ブレイクで手札に来たカード → trigDecl（CPUは全部使う）→ 宣言 UI → trigDecide → declEffs（decl:true, waitPri=3）。宣言待ちの間は advance/nextWait が止まる。

### 3.6 2人対戦の待ち合わせ（プロトコル）

送信：`vsSend(msg)` SoloPlay.jsx:6294 = `vsSendMsg(room, seat, rkTag(sqTag(mainTag(turnTag(atkAckTag(msg))))))`（**番号付けのタグを5重に巻く**）。versus.js は部屋ごとに直列送信・指数バックオフで最大10回再送・mid で重複排除。受信は `vsPoll` を一定間隔で呼ぶポーリング（SoloPlay.jsx:1369）。

メッセージ種別（送信回数の多い順）：`atkres`(10か所) `req` `discres` `osdone` `end` `actack` `brkgo` … 受信側の分岐は SoloPlay.jsx:~6590-6900：
`turn`（ターンを渡す）, `atk`/`atkcancel`/`atkres`（攻撃・結果）, `blkq`/`blkqa`（ブロックされた時の能力を済ませてからバトル）, `brkq`/`brkgo`（ブレイク前の能力）, `trigdone`（相手のS・トリガー処理が終わった→攻撃の終わりの能力）, `req`（手で処理の依頼）, `act`（構造化された操作。`aq`→`actack`、`sq`→`sqack`）, `osgo`/`osdone`（相手のターンのはじめの効果）, `idlew/idleok/idleend`, `peek/peeka`, `gtop/gtopa`, `shpeek/shpeeka`, `s7top/s7topa/s7do`, `seal`, `discres`, `won/wonok/wonno/lost/end`, `rewind`, `loop`, `skipturn`, `zoroOrd`, `actlog`, `start`。

待ちの仕組みは**ack 番号の種類ごとに別実装**：
- `aq`/`actack`（攻撃する時の効果・ターン中の効果）：fx/atkorder.js `oppAckBusy`、受信側 `ackWhenCalm`（setInterval 250ms で「3回続けて暇なら」ack）。
- `sq`/`sqack`（呪文の続きは相手の処理後）：fx/turnwait.js `sqBusy`, `sqWrap` で `{k:"oppwait"}` 手順を差し込む。
- `q`/`blkqa`（ブロックされた時）、`brkq`/`brkgo`、`trigdone`、`osgo/osdone`、ターンの段階（turnwait：turnPhaseOf, turnGate, TURN_ACK_MAX=5分, FORCE=15秒で「待たずに進める」ボタン）。
- 「自分の画面が暇か」の判定が `actLocalBusy`(4360), `atkLocalBusy`, `turnLocalBusy`(4303), `ackWhenCalm` 内のインライン, `brkgo` 内のインライン と**少なくとも5つの写し**があり、含めるフラグ（busyRef＝支払い・進化選択中 など）が微妙に違う。

---

## 4. テストの仕組み

- `tools/*-test.mjs` 57本。**まとめて走らせるランナー・npm script はない**（package.json は dev/build/preview だけ）。各ファイルが `node tools/xxx-test.mjs` で動き、`OK/NG` を出して `fail` を数える。
- 対象：
  - effects.js の読み取り API（effectsOf, enterWatchers, keywordsOf, parseIf …）を public/cards-text.json の実カード文で呼び、手順の形（k や from/to/n）を確かめる（例 finalrev-test.mjs）。
  - fx の純粋関数（brkRemain, waitPri, turnPhaseOf, oppAckBusy, loopFind …）。
  - cpu*.js の学習・方針の読み取り。
  - **SoloPlay.jsx は import できない**（React・巨大コンポーネント）ので、breakcast / turnwait / neosick / redzone / opphand0 など16本は `readFileSync("SoloPlay.jsx")` して**文字列が含まれるか**で「つなぎ忘れ」を確かめているだけ。
- **できないこと**：盤面を作って効果を実際に解決する・誘発の順番・待機の並び・2人対戦のメッセージのやりとり・置換・SBA のタイミングのテスト。つまり「処理の順番が違う」系の不具合はテストで再現できない。
- 実行結果（2026-12-19、Node v22.24.0）：**57本すべて rc=0、NG 0**。OK 行の合計 2,190（ALL OK だけを出すファイルが6本）。時間はほぼ0.04〜0.5秒、reveal-test 7.8秒、a21-long-test 5.5秒。代表：finalrev-test OK33、handes2-test OK94、strig-test OK12、rules-twin-test OK102。
- `npm ci`（6秒）＋ `vite build`（11秒）を /tmp のコピーで実行：**成功**。SoloPlay のチャンクが 1,337.78kB（gzip 479kB）で 500kB 超の警告。

---

## 5. 「複雑な効果を処理できない」「処理の順番を間違える」の構造的な原因

### W1. 効果文を正規表現で1枚ずつ読む＋担当ごとの継ぎ足し（パーサー側）
- 正規表現リテラルの使用：effects.js 約1,180、fx 約2,850、SoloPlay.jsx 約320。
- 文の読み取りの優先順位が effects.js のコードの並び（parseSentence の pre→core→extra の数十段）だけで決まり、宣言されていない。新しい担当は既存を壊さないよう「より前に割り込む pre」「より後ろで拾う extra」「文を書き換える norm」「結果を直す post」を足すので、**同じ文に複数の読み方が存在し、どれが採用されるかは順番次第**。
- norm が文を `【A10:…】` のような内部マーカーに書き換え、別モジュールがそのマーカーを読む。norm の順（normC7 は normC6 の「はじめ」、normC8 は normC7 の「はじめ」…）を変えると別のカードが壊れる。
- 文単位（「。」区切り）の読み取りなので、文をまたぐ参照（「その」「こうして」「それ」）は `ctx.steps`・`moved`・`ifPrev` などの暗黙の約束で表す。
- モジュールレベルの可変状態：`gid`（グループ番号）・`busy`（c〜c8, d6 の再入防止）・`trigDone`・TRIG への実行時追加。parseFace のキャッシュと合わせて、**読み取り結果が呼んだ順番に依存しうる**。
- 循環 import：effects.js が fx を import し、fx 37本が effects.js を import している。
- 読めなかった「〜時、」は TRIG に当たらず**黙って消える**（a15list.js に既知の164文を手で並べて「手で処理」と知らせているだけ）。

### W2. 誘発を「イベント」ではなく「盤面の差分」から推測（実行側）
- change() のあとに15個以上の *Check が固定順で走り、各々が prev/n の違いから誘発を探す。何が「破壊」で何が「手札に戻した」か、誰の効果か、置換されたか、などの文脈は差分に残らないので、place のオプション・伝言フィールド・useRef に**後付けで個別に**運ばれている。
- 誘発の検出順＝ Check 関数の並び順で、ルール上の順番（APNAP、S・トリガー優先、置換→誘発）とは無関係。

### W3. 中央の解決モデル（スタック／優先権／段階）がない
- 待機の場所が fx.wait / pendRef / trigAskRef / h2HoldRef / evoPendRef / magHoldRef / atkEndWaitRef / sqPendRef / brkPreRef … と分散。
- `setTimeout(...,0)` での queue（24か所）、`setInterval` での「暇になったら」待ち、useEffect での SBA が混ざり、**順番が React の描画やタイマーのタイミングに依存**する。
- ターンの段階は明示的な状態ではなく refs のフラグから推定（turnPhaseOf）。
- APNAP は2画面で別々に処理する簡略化のまま（magnum だけ例外）。

### W4. 状態の二重化・state 外の状態
- 描画用 `st` と最新 `live.current` の混在（987 vs 454 参照）。
- ルール上の状態（1ターンに1度、ファイナル革命使用済み、O・ドライブ支払い、出し方 via、召喚中…）が useRef にあり、巻き戻し・再読み込み・相手への送信から漏れる。

### W5. 一人回し・2人対戦・CPU の分岐が同じ関数の中に混在
- `vs` の分岐 約377か所、`cpuMode` 約61か所が SoloPlay.jsx の同じ関数に散らばる。一人回しでは相手は「シールド枚数」と「省略」なので、2人対戦でしか起きない順番の問題が一人回しでは再現しない。
- CPU は手で処理できないので `req` を即 ack（効果が無視される）。938枚が `opp`（手で頼む）手順を含む。
- 2人対戦では権威ある状態がなく、相手のカードは名前＋添字で指す。バトル結果は守る側、ブレイク前の能力は攻撃側… と**手続きごとに誰が計算するかが違う**ため、プロトコルの種類が増えるたびに ack の仕組みが増える。

### W6. 巨大ファイル・名前の不透明さ・テストの穴
- SoloPlay.jsx は 1関数 17,240 行。runStep 930行、place 430行、advance 300行、fxDo 280行、change 220行。`担当 xxx` コメント 1,042個（turnwait 72, handes2 55, a 54, c 51, zonepay2 33, breakcast 31, qa5 27 …）。
- fx のファイル名（a9, a10, b5, c7, d8, qa6, s5, hunt6…）は「何回目の担当か」で、**内容が名前から分からない**。同じ種類の仕組み（例：誘発の見張り）が a2・a4・a13・b3・c4・c5・e・s1・s5 に散らばる。
- 変更の速さ：2026-12-01以降、SoloPlay.jsx を触ったコミット 437件、effects.js 178件、src/fx 260件（fx は 12-08 に始まり11日で75ファイル）。
- 実行（解決）を確かめる自動テストがないので、直しが別の順番の不具合を生んでも検出できない。

### 典型的な不具合の流れ（コメントから読み取れる実例）
- 「進化クリーチャーの出た時が先に勝手に始まって順番を選べない」（drache2：evoPendRef を change の中と fxNext から取り出すよう直した SoloPlay.jsx:895-）
- 「S・トリガーの宣言より先に待機中のバウMが始まった」（marshal：flushQueue で trigAskRef を見る SoloPlay.jsx:8298-8302）
- 「効果の途中でブレイクして宣言待ちの間に続きが進んだ」（loop2：advance の hold SoloPlay.jsx:9583-9586）
- 「サガが何も出さないのに自分を破壊」（marshal：skipped の may のあと ifPrev も飛ばす 9590-）
- 「相手の処理待ちのまま止まる」「待ち合いで止まる」（turnwait／hunt4 の ack・タイマー群）
いずれも中央モデルがないため**症状ごとに局所的なフラグを足す**形で直されている。

---

## 6. fx モジュール一覧（75ファイル）

列：ファイル｜行数｜主なフック（norm=文の書き換え, pre=本体より先, extra=読めなかった文を拾う, post=結果の後直し, trig=きっかけ追加, Run=実行部, Watchers/Hits=誘発の見張り）｜使う側（E=effects.js, S=SoloPlay.jsx, 他=fx）｜内容

| ファイル | 行 | フック | 使う側 | 内容 |
|---|---|---|---|---|
| a.js | 977 | extra, prejoin | E | 担当a：バトル・パワー変化・能力付与・タップ/アンタップ・条件つき破壊・ターン終わりの予約（手順 fxa） |
| a_run.js | 292 | Run | S | 担当a 系の `fxa` 手順の実行（React 非依存、api 注入） |
| a2.js | 186 | join, pre, norm, Watchers | E,S | フリーズの1文化・装備/攻撃時の見張り（eqAtk/eqDestroy/shAtk/selfShield） |
| a4.js | 228 | trig, norm, pre, Run | E,S | きっかけ追加（tograveu/togravee）・墓地の種類・条件 |
| a5.js | 106 | norm, pre | E | 「こうして破壊した1体につき」「このターン〜していたら」 |
| a9.js | 208 | norm, extra | E | 担当a 9回目：複数文を【A9:】印に |
| a10.js | 129 | norm, extra | E | 担当a 10回目（【A10:】） |
| a11.js | 289 | norm, extra, Run | E,S | 担当a 11回目・面の文明（difCivFaces）・per |
| a12.js | 179 | norm, extra, Run | E,S | 担当a 12回目・マナ側の制限・条件（ifA12） |
| a13.js | 203 | trig, norm, extra, Run | E,S | きっかけ selfdisc/selfdisco（手札から捨てられた時） |
| a14.js | 231 | norm | E,S | ダッシュ等の表記ゆれ・進化の種類（evoA14）・ゾーンから使う許可・開始時手札 |
| a15.js | 220 | trig(notes) | E,S | 「そうしたら」等の続き文をつなぐ・未処理の「〜時」を手で処理として知らせる |
| a15list.js | 169 | (データ) | a15 | 自動処理していない「〜時、」の文の一覧164件 |
| a16.js | 183 | norm | E,S | 返霊・「1体につき次のうち」・1枚目を引く時・ゴッドリンク |
| a17oni.js | 62 | — | S | 鬼タイムで真上の能力を無視 |
| a18.js | 200 | norm | E,S | 邪心臓の魔法陣・封印が全部外れた時・多色アンタップ・G・ストライク/ニンジャ使用時 |
| a20.js | 116 | — | S | ニンジャ・ストライク/侵略/エグザイル/G・ゼロの使用条件判定 |
| atkorder.js | 19 | — | S,turnwait | 「攻撃する時」が全部解決したかの判定（aq/actack、5分/15秒） |
| aura.js | 186 | Watchers | S | オーラ（310）の読み取り・付いた時/攻撃終わり |
| b.js | 1207 | extra | E | 担当b：山札・手札・超次元・シールドなどカードを動かす文 |
| b3.js | 201 | norm, extra | E,S | きっかけ表記の統一・他が破壊された時などの見張り・GR/墓地離れ |
| b4.js | 163 | norm, extra, Run | E,S | 担当b 3回目（fxb4） |
| b5.js | 346 | norm, extra, Run | E,S | 担当b 4回目（fxb5）・くり返しガチンコ（gachiLoopB5） |
| b6.js | 228 | norm, extra, Run | E,S | 担当b 5回目（fxb6） |
| b7.js | 321 | norm, pre, extra, Run | E,S | 「このターン〜していれば」・このターンの間の置換・出来事の記録 b7Snap |
| breakcast.js | 19 | — | S | 各ブレイクの前の能力の順番（brkq/brkgo） |
| bswap.js | 82 | — | E,S | 「バトルするかわりに〜」（ジャシン帝の深淵送り等） |
| c.js | 366 | norm, extra | E,S | 担当c：言い回し統一・C_TRIG（bwin/blose/tapped/castme…）・TT・攻撃制限 |
| c3.js | 152 | norm, extra | S,c | 担当c 2回目（normC/extra_c の連鎖の中） |
| c4.js | 321 | norm, extra, Run | E,S | 担当c 3回目・相手が出た時/味方攻撃時 |
| c5.js | 280 | norm, extra, Run | S | 担当c 4回目・ガチンコ勝利時・相手シールド離れ・味方ブレイク時 |
| c6.js | 416 | norm, extra, Run | S | 担当c 5回目（fxc6） |
| c7.js | 736 | norm, extra, Run | S | 担当c 6回目（fxc7、相手からの受信 fxc7Recv） |
| c8.js | 431 | norm, extra, Run | S | 担当c 7回目（fxc8） |
| d.js | 66 | pre, extra | E | 担当d：特殊な仕組み（自分を守る効果など） |
| d6.js | 333 | norm, extra, Run | E,S | 担当d 5回目（fxd6） |
| d7.js | 185 | norm, extra, Run | E,S | 担当d 6回目（fxd7、parseSentence 最優先） |
| d8.js | 244 | norm, extra, Run | E,S | 担当d 7回目（fxd8/fxd8m） |
| e.js | 263 | prejoin, pre, extra, Watchers | E,S | 担当e：追加デッキで見つかった文・シールド離れ/ドロー/山札削り等の見張り |
| gstrike.js | 30 | — | S | G・ストライクの対象・攻撃禁止 |
| h3.js | 110 | — | E,S | 「相手は自身の〜」を相手の画面で処理（oact who:opp, h3） |
| handes2.js | 222 | norm, pre | E,S | ハンデス後の続き・捨てる時の置換（マッドネス等 h2Hold） |
| hunt5.js | 19 | — | S | 総当たりで見つけた直し：パワー∞・Jチェンジ |
| hunt6.js | 55 | — | S | パワー-∞・0000+・CPUのくり返しガチンコ |
| jagaist.js | 69 | — | E,S | ジャガイスト（ちょうどN枚捨てる・メクレイド） |
| kernel.js | 71 | — | （他） | ツインパクトの片面と同名の通常カードの区別 |
| leftoverC.js | 57 | — | S | CPU の「どちらのクリーチャーでもよい」対象選び |
| magnum.js | 57 | Hits | S | 百発人形マグナム（タップせず出した/唱えた時） |
| matakanarazu.js | 67 | — | S | 対戦で相手のクリーチャーを動かした後、スナップ到着までいない扱い |
| murdan.js | 38 | pre | E,S | 相手のカードの「出た時」を自分が使う |
| neosick.js | 23 | — | S | 進化の現在状態・召喚酔い（NEO） |
| onikiri.js | 181 | norm, pre, Run | E,S | 鬼丸「V」・刃鬼 |
| opphand0.js | 99 | — | E,S | 相手の手札・マナ等の数の条件 |
| qa4.js | 90 | norm, extra | E,S | Q&A照合4：タップ送付後の数え方・軽減時の出た時 |
| qa5.js | 159 | extra | E,S | Q&A照合5：バトル時パワー-N・封印対象・ゾロ・ア・スタート |
| qa6.js | 98 | extra | E,S | Q&A照合6：相手場のバトル時-N 等 |
| qa7.js | 158 | pre, post, extra | E,S | Q&A照合7：手順の後直し・見たカードを戻す(401.5) |
| qa8.js | 64 | post, extra | E,S | Q&A照合8：置換の支払いの数え方・依頼のまとめ |
| qa9.js | 114 | post, extra | E | Q&A照合9：相手のクリーチャー/エレメント条件 |
| redzone.js | 73 | — | S | 攻撃できない効果を無視する能力 |
| reveal.js | 56 | — | S | 条件つきサーチの公開 |
| s1.js | 673 | norm, Watchers, Hits | E,S | 汎用きっかけ：盤面の変化から未読の「〜時」を見つける |
| s2.js | 358 | — | E,S | 攻撃・ブロック・選ぶ制限/許可、タップして出る、攻撃先変更 |
| s3.js | 494 | — | E,S | 常在のコスト・パワー・ブレイク数・キーワード |
| s4.js | 198 | norm | E,S | 置換効果（離れる/破壊される時かわりに・出た時無効・ブレイク置換） |
| s5.js | 713 | norm, Watchers, Hits | E,S | 未読のきっかけ（ターン・攻撃・相手の出来事） |
| s6.js | 556 | — | E,S | 常在のパワー・能力・種族・代わりの支払い |
| s7.js | 598 | — | S | 制限と置換（W4）の続き |
| seikimatsu.js | 54 | — | S | 世紀末の善悪（相手が捨てた呪文を唱える） |
| turnwait.js | 93 | — | S | ターンのはじめ/終わりの効果の待ち合わせ（turnPhaseOf 等） |
| twin.js | 51 | — | E,S | ツインパクトの文明 |
| viva.js | 83 | pre | E,S | ビバ・ラ・レヴォリューション（勝った数だけ選ぶ） |
| zeron.js | 71 | pre | E,S | 零龍の離れない・破壊の儀の数・能力の無視 |

（行数は `wc -l`。b.js 107KB・a.js 95KB・c7.js 73KB が大きい。）

---

## 7. 主要関数の索引（SoloPlay.jsx）

| 関数 | 行 | 役割 |
|---|---|---|
| setup / startPlace | 130 / 178 | ゲーム開始の盤面 |
| vsSnapOf | 713 | 相手に送る公開スナップ |
| SoloPlay (component) | 776–18020 | すべて |
| 山札0・常在勝利・パワー0 SBA | 1271 / 1304 / 1330 | useEffect で判定 |
| vsPoll ループ | ~1369 | 対戦メッセージ受信 |
| change | 1900 | 盤面更新＋差分チェック＋履歴 |
| leaveCheck / enterCheck | 2574 / 3004 | 離れた時・出た時の検出 |
| place | 3503 | 1枚を動かす（置換・オーラ・ウエポン・召喚酔いの bt） |
| cipFor | 3932 | 出た時の誘発 |
| trigEffs / turnTriggers / nextTurn / turnDraw / endTurn | 4081 / 4147 / 4152 / 4263 / 4456 | ターンの流れ |
| sickOf / canAttack | 5216 / 5342 | 召喚酔い・攻撃可否 |
| attack / resolveAttack0 / resolveAttack / block | 5662 / 5774 / 5979 / 6218 | 攻撃 |
| vsSend / メッセージ処理 | 6294 / ~6590–6900 | 対戦プロトコル |
| applyAct / brkPreStart/Go | 7014 / 7096–7112 | 相手からの操作・ブレイク前 |
| doUse / startAlt | 7849 / 8010 | カードを使う・代わりのコスト |
| isAuto / isOpt / setF / mkEff | 8137–8146 | 効果の基本 |
| stepsFor / frSteps / abilParts / effFor | 8170–8250 | カード→効果 |
| queue / flushQueue / startFx | 8276 / ~8293 / 8350 | 待機に入れる |
| runStep | 8645–9576 | 自動手順の実行（switch） |
| advance | 9577–9876 | 手順を進める |
| nextWait / fxResolve / fxDiscard / fxNext / fxDo | 9895 / 9925 / 9932 / 9941 / 10012 | 待機・選択 |
| trigDecl / trigQueue / trigDecide | 10568 / 10587 / 10593 | S・トリガー等の宣言 |
| cpuTick | 10872 | CPU の操作 |
