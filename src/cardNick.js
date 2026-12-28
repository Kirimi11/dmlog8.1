// カードの呼び名（略称）→ 正式名（担当 cardnick。2026-12-24〜）
// ユーザー「aiとのチャットである程度カード名を略称で会話できるようにしたい」
// ・Gemini は使わず、手元のカードデータだけで決める（回数・料金・待ち時間を増やさない）。ここは計算と、端末に覚える呼び名だけ（会話は cpuTalk.js）
// ・見る順番：本人に聞いて覚えた呼び名 → 呼び名の表 → いまのデッキ・場面 → さっき話したカード → 環境デッキ → 全カード
// ・ふつうの言葉（旅路・決断 など）は、カードを扱う言い方（「旅路を出す」「手札の旅路」）の時だけカードとして読む
// ・全カードから見つけた物は、はっきりした名前の時だけ。候補が2〜6枚なら聞き返す（ask）。わからない言葉はそのまま残す

import { TERMS } from "./termBook.js"; // プレイの用語（カードの名前と読まない）
import { WEB_NICKS } from "./nickWeb.js"; // ネットの用語集にある俗称（12-27）

// ---- 呼び名の表：[呼び名, 正式名] ----
// 本人が使った呼び方と、上位の人の動画のまとめ（toptier）で意味を確かめた物だけ。確かめられない物は入れない（正式名は tools/card-nick-test.mjs がカードデータと合わせる）
export const NICKS = [
  ["ppp", "PP-「P」"],
  ["旅路", "ジョギラゴン＆ジョニー 〜Jの旅路〜"],
  ["焔舞", "ジョギメラゴン＆メラビート 〜Jの焔舞〜"],
  ["メラベンチャー", "メラベンチャー・ザ・ジョニー"],
  ["ザゼゼーン", "楯教の求道者 ザゼ・ゼーン"],
  ["キャディ", "キャディ・ビートル"],
  ["富士山ッピング", "Dr.富士山ッピング"],
  ["フジアマッピング", "Dr.富士山ッピング"],
  ["インコピ", "アシステスト・インコッピ"],
  ["インタビュー", "アリスの突撃インタビュー"],
  ["クラウンラッキー", "ポッピ・冠・ラッキー"],
  ["ルピガナ", "ルピア＆ガ：ナテハ"],
  ["アルスパ", "アルカディア・スパーク"],
  ["オーパーツバスター", "完璧団長 オーパーツ銃"],
  ["オーパーツ", "完璧団長 オーパーツ銃"],
  ["超鯱鉾城", "我竜塔第三層 超鯱城"],
  ["超社長五条", "我竜塔第三層 超鯱城"], // 音声で入れると、こう変わる
  ["スクラブフェアリー", "洗打の妖精"], // 同じ
  ["洗打", "洗打の妖精"],
  ["ミラダンテバスター", "時の団長 ミラダンテ槍"],
  ["ドギラゴンキング", "剣轟の団長 ドギラゴン王道"],
];

// ---- 文字をそろえる：記号・中黒・長音・空白・全角半角・大文字小文字・ひらがなカタカナ・小さい文字・ヴ のちがいを無視 ----
const SMALL = { ぁ: "あ", ぃ: "い", ぅ: "う", ぇ: "え", ぉ: "お", ゃ: "や", ゅ: "ゆ", ょ: "よ", ゎ: "わ", ゕ: "か", ゖ: "け" };
const DROP = /[^\p{L}\p{N}]|[ー]/u; // 記号と長音
// → { s：そろえた文字, at：それぞれの元の位置 }
export function foldMap(raw) {
  const s = [];
  const at = [];
  [...String(raw || "")].reduce((i, ch) => {
    for (const c0 of ch.normalize("NFKC").toLowerCase()) {
      let c = c0.replace(/[ァ-ヶ]/, (x) => String.fromCharCode(x.charCodeAt(0) - 0x60));
      // 半角カナの濁点（ﾃﾞ）は前の文字につける
      if (/[\u3099\u309a]/.test(c) && s.length) {
        s[s.length - 1] = (s[s.length - 1] + c).normalize("NFC");
        continue;
      }
      if (DROP.test(c) || c === "っ") continue; // 「インコッピ」と「インコピ」も同じに
      // ヴィ→び・ヴァ→ば・ヴ→ぶ
      if (/[ぁぃぇぉ]/.test(c) && s[s.length - 1] === "ゔ") {
        s[s.length - 1] = { ぁ: "ば", ぃ: "び", ぇ: "べ", ぉ: "ぼ" }[c];
        continue;
      }
      s.push(SMALL[c] || c);
      at.push(i);
    }
    return i + ch.length;
  }, 0);
  return { s: s.join("").replace(/ゔ/g, "ぶ"), at };
}
const FC = new Map();
export const fold = (x) => {
  const k = String(x || "");
  let v = FC.get(k);
  if (v === undefined) {
    if (FC.size > 5000) FC.clear();
    FC.set(k, (v = foldMap(k).s));
  }
  return v;
};

// 文字の種類：K カタカナ・J 漢字・H ひらがな・L 英数字・S 記号
const kind = (c) => (!c ? "S" : /[ァ-ヺーｦ-ﾟ]/.test(c) ? "K" : /[\p{sc=Han}々〆]/u.test(c) ? "J" : /[ぁ-ゖ]/.test(c) ? "H" : /[\p{L}\p{N}]/u.test(c) ? "L" : "S");

// ---- カードにしない言葉 ----
// ゲームの言葉（《》で書いた時と、本人が覚えさせた時だけカード）。種族・能力の名前はカードデータから足す
const GAME = "マナ シールド クリーチャー クリーチャ カード デッキ ターン ドロー ブロッカー トリガー コスト パワー ブースト リソース メタ ハンデス ランプ ビート コントロール コンボ ループ アグロ ミッドレンジ フィニッシャー フィニッシュ アタック アタッカー ブロック ブレイク ブレイカー ダブルブレイカー タップ アンタップ チャージ チャージャー サーチ サルベージ リアニメイト ツインパクト フィールド エレメント タマシード クロスギア オーラ ドラグハート サイキック スター スピード アタッカ スピードアタッカー マッハファイター ジャストダイバー スレイヤー ダイナモ チェンジ プレイ プレイヤー プレイング キープ ミラー ミラーマッチ リーサル ジャスキル テンポ アド アドバンテージ カウンター リカバリー ワンショット バトル バトルゾーン ゾーン メクレイド ヨビニオン シンカパワー ラスト バースト ステイバースト フォース フォースアゲイン ガードストライク ストライク ニンジャストライク ハイパーモード ハイパー スーパー ウルトラ カウント ルール テキスト サイド ジョーカーズ ドラゴン アビス コマンド エンジェル デーモン 革命 侵略 革命チェンジ 超次元 文明 単色 多色 無色 呪文 進化 進化元 山札 墓地 手札 盤面 除去 打点 速攻 切札 切り札 相手 自分 序盤 中盤 終盤 先攻 後攻 先行 後行 効果 能力 召喚 攻撃 防御 破壊 バトル場 マナゾーン 踏み倒し 受け 初動 対面 環境 入賞 優勝 joe cs cpu ai gemini zラッシュ sトリガー gストライク sa neo gneo";
// ふつうの言葉：カードの名前の一部と同じでも、カードを扱う言い方がなければカードにしない
const PLAIN =
  "アイデア アイテム アクション アシスト アップ アドバイス アプリ イメージ インタビュー インパクト エース エネルギー エラー エンジン エンド オープン オーバー オフ オリジナル オン ガード ガイド カット カバー カメラ カラー キー キャッスル キャッチ キャラ キング クイーン クイズ クラウン グループ クリア グレート ゲーム ゲート コース コード コピー コマンド コメント コレクション サイクル サイズ サイン サポート サンプル サプライズ シーズン システム ジャッジ ジャンプ ショット シリーズ シンプル スキル スタート スタイル スタンダード ストーリー ストック ストップ ストレート スペース スマホ スルー セット セーフ セーブ ゼロ センス タイプ タイミング タイム ダウン ダブル ダメージ チーム チェック チャット チャンス チャレンジ チャンネル ツイン データ テーマ テスト テンション トップ トラップ トラブル トリプル トレード ナイス ナンバー ネタ ノーマル バウンス パーツ パーフェクト パス パターン パック バック パニック バランス ハンド ヒーロー ピース ピンチ ファイト ファイナル ファイル フォロー フォーム プラス プラン フリー プラットフォーム プレッシャー プレゼント プレミアム プロ プロセス ページ ベース ベスト ヘルプ ポイント ボーナス ボール ポケット ボス ボタン マーク マイナス マスター マックス マッチ ミス ミラクル メイン メッセージ メニュー メモ メモリー メンバー モード モンスター ライフ ライン ラスト ラッキー ランキング ランク ランダム ランプ リアル リスク リスト リセット リターン リーダー リミット ルート ルーン レベル ロック ロマン ワールド ワン ビジョン ニュース ボム スピード スター タイム パワフル ライバル レース ロード ラジオ スーツ ドラマ サービス リンク リズム デビュー ステージ ドリーム デリート バースト クラッシュ マジック ブラック ホワイト レッド ブルー グリーン ゴールド シルバー ダーク ライト ファイア ウォーター サンダー ストーム フレア フレイム ソード ナイト キラー ハンター ガール ボーイ ベビー パパ ママ コスモ ギャラクシー ユニバース レジェンド ヒット ブラスト クロス ソウル ハート デス ヘル エンペラー プリンス プリンセス クライマックス ネクスト ニュー フェアリー カイザー ビクトリー リバース セッション クラウド ランチャー ニンジャ エージェント レアリティ エスケープ プリズム デンジャラス レジスタンス ティーチャー スリング アーカイブ アカウント アクセス アンケート イベント ウイルス エリア オプション カテゴリ カレンダー キャンセル キャンペーン クリック クレーム ケース コーナー コンテンツ コンディション サーバー サークル ショップ スイッチ スケジュール スコア スタッフ ステータス スパイ スペック スポーツ セレクト ソフト タブレット ダイナマイト タワー ツール テーブル テレビ デザイン トーナメント トレーニング ドア ニックネーム ハード バージョン バイク パーティ パーティー パソコン パトロール パワーアップ ビデオ ビッグ ビル ファン フォルダ フォント プログラム プロジェクト ブースター ブログ ホーム マシン マップ マニュアル ミックス ムービー メール メカ メダル モデル ユーザー ユニット ラッシュ リーグ リーフ リクエスト レース レポート レンジ ロボット ワイルド ワープ " +
  "可能性 基本的 理想的 最終的 大会 仲間 運命 希望 決断 絶望 奇跡 未来 時空 世界 伝説 神聖 禁断 覚醒 解放 勝利 無限 究極 最強 最終 最高 最後 最初 全部 今回 今日 明日 人生 大事 大切 必要 無理 一番 少年 少女 天才 天使 悪魔 魔法 魔王 英雄 勇者 王道 騎士 戦士 将軍 皇帝 女王 妖精 精霊 時代 時間 学校 自由 平和 完璧 完全 宇宙 地獄 地球 太陽 音楽 物語 冒険 作戦 開始 終了 一撃 連撃 反撃 逆転 逆襲 援軍 覇王 革命軍 次元 超速 計画 手段 秘密 約束 記憶 魂 夢 剣 盾 絆";
const setOf = (s) => new Set(s.split(/\s+/).filter(Boolean).map(fold));
const GAME_SET = setOf(GAME);
const PLAIN_SET = setOf(PLAIN);
// 本人が書いた字面だけで「ふつうの言葉かもしれない」か
const isPlain = (raw) => {
  const f = fold(raw);
  if (PLAIN_SET.has(f)) return true;
  const ks = new Set([...raw].map(kind).filter((k) => k !== "S"));
  if (ks.has("K") || ks.has("L")) return f.length < 3;
  if (!ks.has("J")) return true; // ひらがなだけ
  return ks.has("H") ? f.length <= 4 : f.length <= 2;
};

// プレイの用語（「プリンで止める」「スーサイドで動く」）：同じ言葉がいまのデッキのカードの名前にある時だけカード
const TERM_SET = new Set(TERMS.flatMap((t) => [t[0], ...t[1].split(" ")]).map(fold).filter((x) => x.length >= 2));

// ---- カードを扱う言い方か ----
const ACT = "出(?:す|し|せ|さ|た|て|る|ろ|そ|番)|だ(?:す|し|せ|さ)|使|撃|打(?!点)|うつ|唱え|置|おく|おい|埋め|引(?!き分)|召喚|チェンジ|マナ|手札|墓地|山札|盤面|残|キープ|サーチ|握|着地|除去|倒|破壊|効果|能力|コスト|回収|進化|殴|攻撃|止め|とめ|抜い|抜く|踏|めく|捨て|戻|投げ|採用|積|入れ|抱え|温存|役割|役わり|対面|対策|持って(?:く|こ|き|い|お|る)|切って|切る|立て|立っ|通し|通す|通る|見え|来(?:た|る|な|れ)|つな[がげ]|つなぎ|探|重い|軽い|強い|弱い|強く|弱く|[0-9０-９一二三四1-4]?枚|体目|どう(?:使|動|し|思)|って何|って(?:強|弱|どう|いつ|なに)|いれば|いない|いる(?:時|とき|なら|から|と)|のほう|の方";
const AFTER = new RegExp(`^(?:を|は|が|で|から|と|も|って|の|や|より|まで|だけ|とか|に|・|、)?[^。、\\n]{0,12}?(?:${ACT})`);
const PARTICLE = /^(?:を|は|が|で|から|と|も|って|の|や|より|まで|だけ|とか|に|側|型|対面|入り|$|[、。?？!！\s」』）)])/;
const NOUN_NO = /(?:相手|自分|お互い|手札|マナ|墓地|盤面|場|山札|シールド|枚|体|回|目|ターン|デッキ|下|上|トップ|今|次|最後|最初|さっき|前|型|側|用|コスト|以外|ゾーン|こっち|そっち|あっち|例)の$/;
function strong(text, i, j) {
  const a = text.slice(0, i).replace(/[\s「『（(]+$/, "");
  const b = text.slice(j).replace(/^[」』）)\s]+/, "");
  if (/の$/.test(a) && !NOUN_NO.test(a)) return false; // 人生の旅路・勝利の決断
  if (/[いな]$/.test(a) && !/(?:たい|ない|から|くらい|ぐらい|なら|みたいな)$/.test(a)) return false; // 長い旅路・大きな決断
  if (/^に出[るたてよ発]/.test(b)) return false; // 旅路に出る
  if (!a.trim() && !b.replace(/[?？!！。]/g, "").trim()) return true; // その言葉だけ
  return AFTER.test(b);
}
const loose = (text, j) => PARTICLE.test(text.slice(j).replace(/^[」』）)\s]+/, "")) || new RegExp(`^(?:${ACT})`).test(text.slice(j));

// ---- 1枚の名前から、呼ばれ方を作る ----
const SEP = /[\s　・＝=&＆:：／/〜~～＜＞<>「」【】“”"!！?？.．,、*＊–—-]+/;
const parts = (n) => String(n || "").split(SEP).filter(Boolean);
// → [[そろえた呼び方, 段階]]（3＝全部の名前・2＝区切りまるごと・1＝「〜の◯◯」の前か後ろ）
function aliases(name, yomi) {
  const out = new Map();
  const put = (a, k) => {
    const f = fold(a);
    if (f.length >= 2 && (out.get(f) || 0) < k) out.set(f, k);
  };
  [name, yomi].filter(Boolean).forEach((n) => {
    put(n, 3);
    const p = parts(n);
    for (let i = 0; i < p.length; i++) for (let j = i; j < Math.min(p.length, i + 5); j++) if (p.length > 1) put(p.slice(i, j + 1).join(""), 2);
    p.forEach((x) => {
      const h = /^([ァ-ヺー]{4,})[^ァ-ヺー]/.exec(x); // ドギラゴン逆 → ドギラゴン
      if (h) put(h[1], 1);
      const m = /^(.+?)の(.+)$/.exec(x);
      if (!m) return;
      if (fold(m[1]).length >= 3) put(m[1], 1);
      if (fold(m[2]).length >= 2) put(m[2], 1);
    });
  });
  return [...out];
}
// カード → 面 [{ n：面の名前, c：カードの名前, y }]
function facesOf(c) {
  const ns = c.n.startsWith("*") ? [c.n] : c.n.split("／");
  const ys = String(c.y || "").split("／");
  const out = ns.map((n, i) => ({ n: n.trim(), c: c.n, y: ys.length === ns.length ? ys[i] : "" }));
  (c.b || []).forEach((b) => b.n && !ns.includes(b.n) && out.push({ n: b.n, c: c.n, y: b.y || "" }));
  return out;
}
function indexOf(faces) {
  const by = new Map();
  let max = 0;
  faces.forEach((f) => {
    f.f = fold(f.n);
    aliases(f.n, f.y).forEach(([a, k]) => {
      const l = by.get(a);
      if (l) l.push([f, k]);
      else by.set(a, [[f, k]]);
      if (a.length > max) max = a.length;
    });
  });
  return { faces, by, max: Math.min(max, 40) };
}
// 全カードの索引は1回だけ作る（スマホでも1秒かからない。送った時ではなく、チャットを開いた時に warmNick で作っておく）
const FAR = new WeakMap();
function far(db) {
  if (!db || !db.list) return null;
  let x = FAR.get(db);
  if (!x) {
    x = indexOf(db.list.flatMap(facesOf));
    x.stop = new Set([...(db.races || []), ...(db.types || []).map((t) => (typeof t === "string" ? t : t.k || t[0] || "")), ...(db.abilities || []).map((t) => (typeof t === "string" ? t : t.k || t[0] || ""))].map(fold).filter((s) => s.length >= 2));
    x.card = new Map(db.list.map((c) => [c.n, c]));
    FAR.set(db, x);
  }
  return x;
}
export const warmNick = (db) => void far(db);

// ---- 環境デッキのカード（public/tier-lists.json。1回だけ読む） ----
let ENV = [];
let envP = null;
export const setNickEnv = (names) => (ENV = [...new Set(names || [])]);
export function loadNickEnv(url = "/tier-lists.json") {
  if (!envP)
    envP = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setNickEnv((j.decks || []).flatMap((d) => (d.cards || []).map((c) => c.n))))
      .catch(() => (envP = null));
  return envP;
}

// ---- 端末に覚えた呼び名 { そろえた呼び名: { s：書いた呼び名, n：[面の名前]（空＝カードの話ではない）, at } } ----
export const NICK_KEY = "dmlog_cpu_nick";
export const NICK_EV = "dmlog-cpu-nick";
export function loadNick() {
  try {
    const o = JSON.parse(localStorage.getItem(NICK_KEY) || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}
const putNick = (o) => {
  try {
    localStorage.setItem(NICK_KEY, JSON.stringify(o));
    window.dispatchEvent(new Event(NICK_EV));
  } catch {
    // 覚えられなくても会話は続ける
  }
};
export function learnNick(src, names) {
  const k = fold(src);
  if (k.length < 2) return false;
  const o = loadNick();
  o[k] = { s: String(src).trim().slice(0, 30), n: [...new Set(names || [])].slice(0, 6), at: Date.now() };
  // 多くなりすぎたら古い物から
  const ks = Object.keys(o);
  if (ks.length > 300) ks.sort((a, b) => (o[a].at || 0) - (o[b].at || 0)).slice(0, ks.length - 300).forEach((x) => delete o[x]);
  putNick(o);
  return true;
}
export function dropNick(src) {
  const o = loadNick();
  delete o[fold(src)];
  putNick(o);
}
// ---- カード検索から引く（12-27）：入れた言葉がまるごと呼び名の時だけ、正式名の並び ----
// 覚えた呼び名があればそれだけ（「カードの話じゃない」と覚えた言葉は空）、なければ表。覚え直し・消したあともすぐ効くように、毎回いまの中身と比べる
const TAB = new Map();
NICKS.forEach(([s, n]) => TAB.set(fold(s), [...new Set([...(TAB.get(fold(s)) || []), n])]));
// ネットの俗称：手で確かめた表に同じ呼び名があれば、表のほう
const WEB = new Map();
WEB_NICKS.forEach(([s, n, w]) => {
  const k = fold(s);
  if (!TAB.has(k)) WEB.set(k, { n: [...new Set([...((WEB.get(k) || {}).n || []), n])], w: !!w });
});
export const nickBook = () => {
  try {
    return localStorage.getItem(NICK_KEY) || "";
  } catch {
    return "";
  }
};
let BOOK = null;
export function nickNames(raw) {
  const k = fold(String(raw || "").slice(0, 60));
  if (k.length < 2) return [];
  const r = nickBook();
  if (!BOOK || BOOK.r !== r) BOOK = { r, o: loadNick() };
  const x = Object.hasOwn(BOOK.o, k) ? BOOK.o[k] : null;
  return x ? (Array.isArray(x.n) ? x.n : []) : TAB.get(k) || (WEB.get(k) || {}).n || [];
}
export const listNick = () => Object.values(loadNick()).filter((x) => x && x.s).sort((a, b) => (b.at || 0) - (a.at || 0));

// ---- 少しくずした呼び方（区切りの頭どうしをつなぐ・途中を抜く・名前の途中まで） ----
// 点：3＝区切りの頭から・2＝頭どうしをつないだ（ドラサイ）・1＝途中の文字／抜けた文字／頭文字
function fuzzy(q, f, K) {
  let best = 0;
  if (!f.p) f.p = [f.n, f.y].filter(Boolean).map((n) => parts(n).map((x) => foldMap(x).s).filter(Boolean)).map((p) => ({ p, all: p.join("") }));
  f.p.forEach(({ p, all }) => {
    if (p.some((_, i) => p.slice(i).join("").startsWith(q))) best = Math.max(best, 3);
    else if (all.includes(q)) best = Math.max(best, 1);
    if (!K) return;
    // 頭どうし：2文字以上ずつ、2つ以上の区切りから
    if (q.length >= 4) {
      const go = (qi, pi, n2) => {
        if (qi === q.length) return n2 >= 2;
        for (let i = pi; i < p.length; i++) for (let l = Math.min(p[i].length, q.length - qi); l >= 2; l--) if (p[i].startsWith(q.slice(qi, qi + l)) && go(qi + l, i + 1, n2 + 1)) return true;
        return false;
      };
      if (go(0, 0, 0)) best = Math.max(best, 2);
      // 途中の文字が抜けた：区切りの頭から始まり、6割以上が合う
      p.forEach((x) => {
        if (best || x[0] !== q[0] || q.length < x.length * 0.6) return;
        let i = 0;
        for (const ch of x) if (ch === q[i]) i++;
        if (i === q.length) best = 1;
      });
    }
    if (q.length >= 3 && p.length === q.length && p.map((x) => x[0]).join("") === q) best = Math.max(best, 1);
  });
  return best;
}

const HARD = /[、。,\n!！?？（）()|｜「」『』]/;
const group = (list) => [...new Map(list.map((f) => [f.f, f])).values()];

// 文の中のカードの呼び名を見つけて、正式名に直す
// ctx：{ db, deck:[いまのデッキ・場面のカード], recent:[さっき話したカード], env, nick（覚えた呼び名。なければ端末から） }
// → { text（呼び名を《正式名》にした文）, hits:[{ src, n（正式名）, c（カードの名前）, same（もともと正式名） }], ask:{ src, opts:[{ n, c }] } | null }
export function resolveNick(raw, ctx = {}) {
  const text = String(raw || "");
  const F = far(ctx.db);
  const cardBy = (n) => (F && F.card.get(n)) || { n };
  const tier = (names) => indexOf([...new Set((names || []).filter(Boolean))].flatMap((n) => facesOf(cardBy(n))));
  const near = [tier(ctx.deck), tier(ctx.recent), tier(ctx.env || ENV)];
  const learned = ctx.nick || loadNick();
  const table = new Map(NICKS.map(([a, n]) => [fold(a), n]));
  const faceOf = (n) => {
    const f = fold(n);
    const l = [...near, F].filter(Boolean).flatMap((x) => (x.by.get(f) || []).filter((y) => y[1] === 3).map((y) => y[0]));
    return l.find((x) => x.f === f) || l[0] || null;
  };
  const M = foldMap(text);
  const s = M.s;
  const N = s.length;
  const end = (j) => (j < N ? M.at[j] : text.length); // 呼び名のすぐ後ろ（記号・長音は前の言葉につける）
  const rawEnd = (j) => {
    let e = M.at[j - 1] + 1;
    while (e < end(j) && /[ー\-‐－]/.test(text[e])) e++;
    return e;
  };
  const used = new Array(N).fill(false);
  const hits = [];
  const asks = [];
  const take = (i, j, faces, src) => {
    for (let k = i; k < j; k++) used[k] = true;
    let a = M.at[i];
    let e = rawEnd(j);
    // 名前の前後の記号（PP-「P」の」・～邪眼帝～ など）も、呼び名に入れる
    if (faces.length === 1) {
      const nk = (x) => x.normalize("NFKC");
      const [, h, , t] = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(faces[0].n);
      const n = faces[0].f || fold(faces[0].n);
      const q = s.slice(i, j);
      if (t && n.endsWith(q)) for (const c of t) if (text[e] && nk(text[e]) === nk(c)) e++;
      if (h && n.startsWith(q)) for (const c of [...h].reverse()) if (a && nk(text[a - 1]) === nk(c)) a--;
    }
    hits.push({ i: a, j: e, src, faces });
  };
  const skip = (i, j) => {
    for (let k = i; k < j; k++) used[k] = true;
  };
  const ask = (i, j, src, faces) => {
    skip(i, j);
    if (!asks.some((x) => fold(x.src) === fold(src))) asks.push({ src, opts: faces.slice(0, 3).map((f) => ({ n: f.n, c: f.c })) });
  };
  // いちばん近い所から順に、候補を1つにしぼる
  const pick = (get) => {
    for (let t = 0; t < near.length; t++) {
      const g = get(near[t], t);
      if (g.length) return { g, t };
    }
    return null;
  };
  const best = (list) => {
    const m = Math.max(0, ...list.map((x) => x[1]));
    return group(list.filter((x) => x[1] === m).map((x) => x[0]));
  };
  const loosely = (q, x, K, min = 1) => best(x.faces.map((f) => [f, fuzzy(q, f, K)]).filter((y) => y[1] >= min));

  // ネットの俗称 → 候補の面。いまのデッキにその中のカードがあれば、それだけ。デッキのほかのカードの名前に同じ言葉があれば使わない（そちらの話）
  const webFaces = (q) => {
    const x = WEB.get(q);
    if (!x) return null;
    const fs = x.n.map((n) => faceOf(n) || (F && F.card.has(n) ? { n, c: n, f: fold(n) } : null)).filter(Boolean); // ツインパクトは両面の名前のまま（5枚ある《バラギアラ》を区別する）
    const inDeck = fs.filter((f) => near[0].faces.some((y) => y.c === f.c));
    if (inDeck.length) return inDeck;
    return fs.length && !(near[0].by.get(q) || []).length && !loosely(q, near[0], false).length ? fs : null;
  };

  // ① 《》で書いた所：カードの話と決まっている
  for (const m of text.matchAll(/《([^《》]{1,60})》/g)) {
    const a = m.index + 1;
    const i = M.at.findIndex((x) => x >= a);
    let j = i;
    while (j < N && M.at[j] < a + m[1].length) j++;
    if (i < 0 || j <= i) continue;
    const q = s.slice(i, j);
    const L = learned[q];
    const put = (fs) => {
      skip(i, j);
      hits.push({ i: m.index, j: m.index + m[0].length, src: m[1], faces: fs });
    };
    if (L && (L.n || []).length) {
      put(L.n.map((n) => faceOf(n) || { n, c: n }));
      continue;
    }
    const T = table.has(q) && faceOf(table.get(q));
    const W = !T && webFaces(q);
    const p = T ? { g: [T] } : W ? { g: W } : pick((x) => best(x.by.get(q) || [])) || (F && F.by.has(q) ? { g: best(F.by.get(q)) } : null) || pick((x) => loosely(q, x, true)) || (F && q.length >= 3 ? { g: loosely(q, F, true, 2) } : null);
    if (p && p.g.length === 1) put(p.g);
    else if (p && p.g.length > 1 && p.g.length <= 6) ask(i, j, m[1], p.g);
    else skip(i, j);
  }

  // 言葉の切れ目か（カタカナ・漢字・英数字の途中から読まない）
  const TAILS = /^(?:デッキ|ミラー|チェンジ|マナ|コスト|プラン|ルート|ターン|型|側|入|込|無|有|以外|対面|含|着地|使用|召喚|本体|二|三|一|軸|効果|能力|後|前|時|分|達|用|出|採用|[0-9０-９])/;
  const edge = (i, j) => {
    const a = M.at[i];
    const e = rawEnd(j);
    const p = text[a - 1];
    const n = text[e];
    const k0 = kind(text[a]);
    const k1 = kind(text[M.at[j - 1]]);
    if (k0 !== "H" && k0 !== "S" && kind(p) === k0 && !(k0 === "J" && /[各両]/.test(p))) return false;
    if (k0 === "K" && p === "・") return false;
    if (k1 !== "H" && kind(n) === k1 && !TAILS.test(text.slice(e))) return false;
    if (n === "・" && k1 === "K" && kind(text[e + 1]) === "K") return false;
    return true;
  };
  const free = (i, j) => {
    for (let k = i; k < j; k++) if (used[k]) return false;
    return true;
  };
  const cross = (i, j) => HARD.test(text.slice(M.at[i], M.at[j - 1]));
  const stop = (q) => GAME_SET.has(q) || (F && F.stop.has(q));

  // 「てレポート」のように、助詞とカタカナがつながっただけの所を名前と読まない
  const likeKana = (src, q) => {
    if (!/[ぁ-ゖ]/.test(src) || !/[ァ-ヺ]/.test(src)) return true;
    const hs = src.match(/[ぁ-ゖ]+/g);
    return [...near, F].filter(Boolean).some((x) => (x.by.get(q) || []).some(([f]) => hs.every((h) => f.n.includes(h) || (f.y || "").includes(h)))) || table.has(q) || WEB.has(q);
  };

  // ② 長い呼び名から順に、文に当てる
  const spans = [];
  const top = Math.max(1, ...near.map((x) => x.max), F ? F.max : 0, ...Object.keys(learned).map((k) => k.length), ...NICKS.map((x) => fold(x[0]).length), ...[...WEB.keys()].map((k) => k.length));
  for (let i = 0; i < N; i++) {
    if (used[i]) continue;
    for (let j = Math.min(N, i + top); j - i >= 2; j--) {
      const q = s.slice(i, j);
      if (learned[q] || table.has(q) || WEB.has(q) || near.some((x) => x.by.has(q)) || (F && F.by.has(q))) spans.push([i, j, q]);
    }
  }
  spans.sort((x, y) => y[1] - y[0] - (x[1] - x[0]));
  spans.forEach(([i, j, q]) => {
    if (!free(i, j) || !edge(i, j)) return;
    const a = M.at[i];
    const e = rawEnd(j);
    const src = text.slice(a, e);
    const L = learned[q];
    const plain = isPlain(src);
    if (L) {
      if (!(L.n || []).length) return skip(i, j); // 「カードの話ではない」と聞いた言葉
      if (plain && !strong(text, a, e)) return;
      return take(i, j, L.n.map((n) => faceOf(n) || { n, c: n }), src);
    }
    // 名前そのまま（記号のちがいだけ）は、デッキでも全カードでも同じ
    const full = [...near, F].filter(Boolean).flatMap((x) => (x.by.get(q) || []).filter((y) => y[1] === 3).map((y) => y[0]));
    if (cross(i, j) && !full.length) return;
    if (stop(q) || !likeKana(src, q)) return;
    if (TERM_SET.has(q) && !table.has(q) && !full.length && !(near[0].by.get(q) || []).length && !loosely(q, near[0], true).length) return skip(i, j);
    // ネットの俗称：正式名と同じ言葉なら正式名。ふつうの言葉でもある物は「〜を出す」のように助詞つきでカードを扱う言い方の時だけ
    const W = !table.has(q) && !full.length && webFaces(q);
    if (W) {
      if ((plain || WEB.get(q).w) && !(strong(text, a, e) && PARTICLE.test(text.slice(e).replace(/^[」』）)\s]+/, "")))) return;
      return W.length === 1 ? take(i, j, W, src) : ask(i, j, src, W);
    }
    if (/^[\x20-\x7e]+$/.test(src) && !table.has(q) && !full.length && (q.length < 4 || !near[0].by.has(q))) return; // memo・MAX などの英語は、いまのデッキの長い言葉だけ
    if (plain && !strong(text, a, e)) return;
    const onlyHira = [...src].every((c) => ["H", "S"].includes(kind(c)));
    if (onlyHira && q.length < 5) return;
    const inNear = pick((x) => best(x.by.get(q) || []));
    if (table.has(q)) {
      const T = faceOf(table.get(q));
      // いまのデッキに、同じ呼び方のほかのカードがある時は、そちら
      const d = best(near[0].by.get(q) || []);
      if (T && !(d.length === 1 && d[0].f !== T.f)) return take(i, j, [T], src);
    }
    if (inNear) {
      let { g, t } = inNear;
      // 環境デッキのカードより、いまのデッキのカードの途中の言葉（《龍后凰翔クイーン・ルピア》の「クイーン」）を先に見る
      if (t > 0) {
        const d = loosely(q, near[0], true);
        if (d.length === 1) (g = d), (t = 0);
        // ふつうの言葉は、同じ言葉の入ったカードがほかに何枚もあれば、決めつけない（「決断」など）
        else if (plain && t > 1 && F && best(F.by.get(q) || []).length > 1) return;
      }
      if (g.length === 1) return take(i, j, g, src);
      if (t === 0 && g.length >= 3) return skip(i, j); // 「ルピア」のような仲間の呼び方：そのデッキのその仲間ぜんぶの話のまま
      return ask(i, j, src, g);
    }
    // 全カード：はっきりした名前だけ
    const g = best(F ? F.by.get(q) || [] : []);
    if (!g.length || onlyHira) return;
    const lv = Math.max(...F.by.get(q).map((x) => x[1]));
    if (plain) return; // ふつうの言葉は、近くにあるカードの時だけ
    if (lv === 3 && q.length >= 4 && g.length === 1) return take(i, j, g, src);
    if (q.length < (kind(text[a]) === "J" ? 3 : 4) || lv < 2 || !loose(text, e)) return;
    if (g.length === 1) return take(i, j, g, src);
    if (g.length <= 6 && strong(text, a, e)) return ask(i, j, src, g);
    skip(i, j);
  });

  // ③ 残ったカタカナ・漢字・英数字の言葉：少しくずした呼び方
  for (let i = 0; i < N; i++) {
    const k = kind(text[M.at[i]]);
    if (used[i] || k === "H" || k === "S" || (i && kind(text[M.at[i] - 1]) === k)) continue;
    let j = i + 1;
    while (j < N && !used[j] && kind(text[M.at[j]]) === k && !/[^ー・\-ッっ]/.test(text.slice(M.at[j - 1] + 1, M.at[j]))) j++;
    // 「ザゼデッキ」の「デッキ」などは外す
    const q0 = s.slice(i, j);
    const tail = ["でつき", "みら", "たん", "まな"].find((x) => q0.length > x.length + 1 && q0.endsWith(x) && !near.some((y) => loosely(q0, y, true).length));
    if (tail) j -= tail.length;
    const q = s.slice(i, j);
    const a = M.at[i];
    const e = rawEnd(j);
    const src = text.slice(a, e);
    const plain = isPlain(src);
    if (TERM_SET.has(q) && !loosely(q, near[0], true).length) continue;
    if (k === "L" && (q.length < 3 || !loosely(q, near[0], false).length)) continue; // 英語・数字の言葉は、いまのデッキの中だけ
    if (q.length < 2 || stop(q) || (k === "L" && /^\d+$/.test(q)) || (k !== "J" && q.length < 3) || (PLAIN_SET.has(q) && !near[0].faces.length)) continue;
    const st = strong(text, a, e);
    if (plain && !st) continue;
    const p = pick((x, t) => (t > 0 && PLAIN_SET.has(q) ? [] : t === 0 || q.length >= 3 ? loosely(q, x, k === "K", t === 0 ? 1 : 2) : []));
    if (p) {
      // デッキの外のカードの頭と同じだけの言葉が、ほかのカードのちゃんとした呼び名でもある時は決めない（モモキング → モモキングダム）
      if (p.t > 0 && F && (F.by.get(q) || []).some((x) => x[1] >= 2 && !p.g.includes(x[0]) && x[0].f !== p.g[0].f)) continue;
      if (p.g.length === 1) take(i, j, p.g, src);
      else if (p.g.length <= 6 && st) ask(i, j, src, p.g);
      continue;
    }
    if (!F || plain || !st || q.length < 4) continue;
    const g = loosely(q, F, k === "K", 2);
    if (g.length === 1) take(i, j, g, src);
    else if (g.length > 1 && g.length <= 4) ask(i, j, src, g);
  }

  hits.sort((x, y) => x.i - y.i);
  let out = "";
  let p = 0;
  hits.forEach((h) => {
    if (h.i < p) return;
    const same = h.faces.length === 1 && (text.slice(h.i, h.j) === h.faces[0].n || text.slice(h.i, h.j) === `《${h.faces[0].n}》`);
    out += text.slice(p, h.i) + (same ? text.slice(h.i, h.j) : h.faces.map((f) => `《${f.n}》`).join("と"));
    p = h.j;
  });
  out += text.slice(p);
  const list = hits.flatMap((h) => h.faces.map((f) => ({ src: h.src, n: f.n, c: f.c, same: fold(h.src) === fold(f.n) && (h.src === f.n || !table.has(fold(h.src))) })));
  return { text: out, hits: [...new Map(list.map((h) => [fold(h.src) + h.n, h])).values()], ask: asks[0] || null };
}

// 1つのカード名だけを書いた文（聞き返しの答え・呼び名の直し）→ [{ n, c }]（決まらなければ、候補が2つ以上か空）
export function oneCard(raw, ctx = {}) {
  const t = String(raw || "").trim().replace(/[。.!！]+$/, "").replace(/(?:だよ|です|のこと|のほう|の方)+$/, "").replace(/^《|》$/g, "").trim();
  if (!t || t.length > 50) return [];
  const r = resolveNick(`《${t}》`, { ...ctx, nick: {} });
  return r.hits.length ? r.hits.map((h) => ({ n: h.n, c: h.c })) : r.ask ? r.ask.opts : [];
}
// 「旅路は《X》のこと」「旅路＝X」「ppp って PP-「P」の略」→ { src, name }
export function nickSay(raw) {
  const t = String(raw || "").trim().replace(/[。!！]+$/, "");
  const m = /^[「『]?([^「」『』《》。、\s]{2,16}?)[」』]?\s*(?:というのは|っていうのは|とは|って|は|＝|=)\s*(.{2,50}?)\s*(?:のこと(?:だよ|です|ね|だ)?|の略(?:だよ|です|ね)?|って意味(?:だよ|です)?)$/.exec(t) || /^[「『]?([^「」『』《》。、\s]{2,16}?)[」』]?\s*[＝=]\s*(《.{2,50}》)$/.exec(t);
  return m ? { src: m[1], name: m[2] } : null;
}

// ---- 聞き返し（どのカード？）の続き：画面を閉じても残る。place："chat"（チャット・振り返り）か "deck"（デッキの動き方） ----
const PEND_KEY = "dmlog_cpu_nick_pend";
const pendAll = () => {
  try {
    return JSON.parse(localStorage.getItem(PEND_KEY) || "{}") || {};
  } catch {
    return {};
  }
};
export function nickPend(place = "chat") {
  const p = pendAll()[place];
  return p && Date.now() - (p.at || 0) < 86400000 ? p : null;
}
export function setNickPend(place, p) {
  const o = pendAll();
  if (p) o[place] = { ...p, at: Date.now() };
  else delete o[place];
  try {
    localStorage.setItem(PEND_KEY, JSON.stringify(o));
  } catch {
    // 覚えられない時は、名前で書いてもらえばよい
  }
}
export const NOT_CARD = "カードの話じゃない";
export const askText = (p) => `「${p.src}」はどのカードのこと？\n${p.opts.map((o, i) => `${i + 1}. 《${o.n}》`).join("\n")}\n番号かカード名で答えてね（ほかのカードなら、その名前を書いて）。次からは聞かないよ。`;
// 聞き返しへの答えか → { names:[正式名] }（空＝カードの話ではない）か null（答えではない）
export function pendAnswer(p, raw, ctx = {}) {
  const t = String(raw || "").trim();
  if (!p || !t || t.length > 50) return null;
  const m = /^[(（]?([1-9])[)）.]?\s*(?:番|つ目|かな|です|だよ|で|のカード)*[。.]?$/.exec(t.normalize("NFKC"));
  if (m && ctx.old) return null; // 聞き返しのあとに別の話をしていたら、数字だけの文は答えと読まない
  if (m) return p.opts[m[1] - 1] ? { names: [p.opts[m[1] - 1].n] } : null;
  if (/カード(?:の話|の名前|名|のこと)?(?:じゃ|では)な/.test(t)) return { names: [] };
  if (/^(?:全部|ぜんぶ|どれも|両方|どっちも|どちらも|全て|すべて)/.test(t) && t.length <= 12) return { names: p.opts.map((o) => o.n) };
  const near = oneCard(t, { ...ctx, deck: p.opts.map((o) => o.c), recent: [], env: [] });
  const c = near.length === 1 ? near : oneCard(t, ctx);
  return c.length === 1 ? { names: [c[0].n] } : null;
}
