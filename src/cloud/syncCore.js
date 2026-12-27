// クラウド保存（Googleログイン）の中身の決まり。Firebase を使わない部分だけ（node のテスト tools/cloud-sync-test.mjs から読む）
// ・どの localStorage のキーをクラウドに置くか（isSyncedKey。書き出しファイルと同じ範囲。APIキー・一時データ・端末ごとのデータは置かない）
// ・この端末とクラウドの値が両方変わった時のまとめ方（mergeValue。書き出しの「まとめる」と同じ決まり：importMerge.js）
// ・3つの値（この端末・クラウド・前にそろえた時）から、何をするか決める（decide）
import { mergeBoardData, mergeLocalExtra, mergeCpuAll, hashStr } from "../importMerge.js";

// 集計画面（タブ）ごとのキー。2つ目からのタブは「キー_タブのid」
const BOARD_FIELDS = {
  matches: "matches",
  tournament_photos: "tournamentPhotos",
  tournament_points: "tournamentPoints",
  forecast_snapshots: "forecastSnapshots",
  period_overrides: "periodOverrides",
  opponent_deck_profiles: "deckProfiles",
};
// 全部のタブで共通のキー
const SHARED_FIELDS = {
  saved_links: "links",
  deck_lists: "deckLists",
  external_meta_shares: "externalMetaShares",
  external_matchups: "externalMatchups",
  card_keywords: "cardKeywords",
  card_keyword_defs: "cardKeywordDefs",
};
// 端末に置いているほかのデータ（BattleRecord.jsx の LOCAL_EXTRA_KEYS と同じ。足したらここにも）
export const EXTRA_KEYS = ["dmlog_fmt_reclass", "dmlog_cpu_rl", "dmlog_cpu_rl_opt", "dmlog_cpu_prof", "dmlog_cpu_deck", "dmlog_cpu_chat", "dmlog_cpu_deckinfo", "dmlog_cpu_games", "dmlog_cpu_princ", "dmlog_cpu_nick", "dmlog_cpu_dplan", "dmlog_solo_opt", "dmlog_vs_passes", "dmlog_card_usage", "dmlog_card_art", "dmlog_theme", "dmlog_cpu_mydeck", "dmlog_deck_sort", "dmlog_deck_vers", "dmlog_deck_layout", "dmlog_deck_image_layout", "dmlog_loops", "dmlog_build_learn", "dmlog_build_teach", "dmlog_deck_trash", "dmlog_deck_pins", "dmlog_build_owned", "dmlog_cpu_first"];
const OTHER = ["boards_meta"];
// サーバーに読める形で置かない物：引き継ぎコードから作った鍵（AES-GCM）で閉じて送る。サーバーに来るのはコードの SHA-256 だけなので、サーバーでは開けられない
export const SEALED = new Set(["dmlog_cpu_dplan"]);
const b64 = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sealKey = async (code) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmlog-seal:" + code)), "AES-GCM", false, ["encrypt", "decrypt"]);
export async function sealValue(k, code, v) {
  if (v == null || !SEALED.has(k)) return v;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return "sealed:" + b64(iv) + ":" + b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sealKey(code), new TextEncoder().encode(v))));
}
export async function openValue(k, code, s) {
  if (!SEALED.has(k) || typeof s !== "string" || !s.startsWith("sealed:")) return s;
  const [, iv, d] = s.split(":");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await sealKey(code), unb64(d)));
}
const BOARD_RE = new RegExp(`^(${[...Object.keys(BOARD_FIELDS), "carried_suggestions"].join("|")})(?:_(.+))?$`);

export function isSyncedKey(k) {
  if (typeof k !== "string" || !k) return false;
  return BOARD_RE.test(k) || k in SHARED_FIELDS || EXTRA_KEYS.includes(k) || OTHER.includes(k);
}

// 同じ中身なら同じ値（null は ""）
export const hashOf = (v) => (v == null ? "" : hashStr(String(v)) + ":" + String(v).length);

const jp = (s, d) => {
  try {
    const v = s == null ? d : JSON.parse(s);
    return v == null ? d : v;
  } catch {
    return d;
  }
};
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

// この端末の値 L とクラウドの値 R（どちらも localStorage の文字列か null）をまとめた文字列を返す。
// 決まりは書き出しの「まとめる」と同じ（どちらも残す。同じものは1つ。設定はこの端末のまま）。
// helpers：{ mergeTaught, mergeDeckInfo }（cpu.js・cpuDeck.js。大きいので呼ぶ側で読み込んで渡す。なくてもまとめられる）
export function mergeValue(k, L, R, helpers = {}) {
  if (R == null) return L;
  if (L == null || L === "" || L === "null") return R;
  if (L === R) return L;
  const m = BOARD_RE.exec(k);
  const field = m ? BOARD_FIELDS[m[1]] || (m[1] === "carried_suggestions" ? "carried" : null) : SHARED_FIELDS[k];
  if (field === "carried") {
    // 入力履歴：名前ごとに多いほうの回数
    const a = jp(L, {});
    const b = jp(R, {});
    const out = { ...a };
    Object.entries(isObj(b) ? b : {}).forEach(([f, o]) => {
      const cur = { ...(isObj(out[f]) ? out[f] : {}) };
      Object.entries(isObj(o) ? o : {}).forEach(([n, v]) => {
        if (typeof v === "number" && !(cur[n] >= v)) cur[n] = v;
      });
      out[f] = cur;
    });
    return JSON.stringify(out);
  }
  if (field) {
    const cur = jp(L, null);
    const inc = jp(R, null);
    if (cur == null) return R;
    if (inc == null) return L;
    const { data } = mergeBoardData({ [field]: cur }, { [field]: inc });
    return field in data ? JSON.stringify(data[field]) : L;
  }
  if (k === "boards_meta") {
    // タブの一覧：id ごとに両方。開いているタブはこの端末のまま
    const a = jp(L, {});
    const b = jp(R, {});
    const list = [...(Array.isArray(a.boards) ? a.boards : [])];
    const ids = new Set(list.map((x) => x && x.id));
    (Array.isArray(b.boards) ? b.boards : []).forEach((x) => x && x.id && !ids.has(x.id) && (ids.add(x.id), list.push(x)));
    return JSON.stringify({ ...b, ...a, boards: list });
  }
  if (k === "dmlog_cpu_prof") {
    const cur = jp(L, {});
    mergeCpuAll(cur, jp(R, {}), helpers.mergeTaught || null);
    return JSON.stringify(cur);
  }
  if (EXTRA_KEYS.includes(k)) {
    const v = mergeLocalExtra(k, L, R, { mergeDeckInfo: helpers.mergeDeckInfo || null });
    return v == null ? L : v;
  }
  return L;
}

// L・R：この端末とクラウドの値（ない時は null）。base：前にそろえた時の hashOf（はじめての端末・キーなら undefined）
// 戻り値 { act, value }
//  "same"   … 同じ。そろえた印だけ直す
//  "pull"   … この端末は変わっていない → クラウドの値にする（value。null なら消す）
//  "push"   … クラウドは変わっていない → この端末の値をクラウドへ
//  "merge"  … 両方変わった・はじめて → まとめた value をこの端末に書き、クラウドとちがえばクラウドへ
export function decide(k, L, R, base, helpers) {
  const hL = hashOf(L);
  const hR = hashOf(R);
  if (hL === hR) return { act: "same", value: L };
  if (base !== undefined) {
    if (hL === base) return { act: "pull", value: R };
    if (hR === base) return { act: "push", value: L };
  }
  return { act: "merge", value: mergeValue(k, L, R, helpers) };
}

// 大きい値は分けて送る（日本語は1文字3バイトなので、30万字ずつ＝1MB 未満。api/sync.js の PART と同じ）
export const CHUNK = 300000;
export function splitValue(v) {
  if (v == null) return [];
  const out = [];
  let i = 0;
  while (i < v.length) {
    let j = Math.min(v.length, i + CHUNK);
    const c = v.charCodeAt(j - 1);
    if (j < v.length && c >= 0xd800 && c <= 0xdbff) j--; // 絵文字などの2つで1文字を途中で切らない
    out.push(v.slice(i, j));
    i = j;
  }
  return out.length ? out : [""];
}

// ---- 引き継ぎコード ----
// 32種類の文字（まぎらわしい 0・1・O・I はなし）×16文字 = 80ビット。4文字ずつ「-」で区切って見せる
export const CODE_ABC = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function makeCode(rand) {
  const b = new Uint8Array(16);
  rand(b);
  return [...b].map((x) => CODE_ABC[x & 31]).join("");
}
// 入れた文字をそろえる（小文字・空白・「-」はOK）。正しくなければ null
export function normCode(s) {
  const c = String(s || "").toUpperCase().replace(/[\s\-ー－・]/g, "");
  return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/.test(c) ? c : null;
}
export const showCode = (c) => (c || "").replace(/(.{4})(?=.)/g, "$1-");
