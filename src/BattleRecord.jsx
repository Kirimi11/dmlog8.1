import React, { useState, useEffect, useMemo, useRef } from "react";
import { ClipboardPaste, Bot, Image as ImageIcon, MessageCircle, Bug, Inbox, KeyRound, History, Cpu, FlaskConical, Layers, Plus, Trash2, Swords, TrendingUp, X, Trophy, Camera, Loader2, Pencil, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Sparkles, BookOpen, Home, ExternalLink, Award, ListTree, Download, Link as LinkIcon, Upload, Database, Delete, Check, PieChart as PieChartIcon, ImagePlus, Palette, Settings as SettingsIcon, Utensils, ChevronDown, ChevronUp, MapPin, Dice5, Search, Shuffle, Target,
  Users,
} from "lucide-react";
import { UNLOCKS } from "./unlockList.js";
import { matchHit } from "./ideas/matchSearch.js"; // 案1
import { labOn, deckOn, buildOn, trainOn, ownerOn, featureOn, startUnlock, finishUnlock, startBuildUnlock, finishBuildUnlock, checkUnlocks } from "./cpuLock.js";
import { byDay, DayHead } from "./ideas/DayHead.jsx"; // 案2
import { importTier, loadTier, syncTierProfiles, tierHidden, TIER_EVENT } from "./tierSamples.js";
// 予測・提案の計算（次回の使用候補・相性の見込み。2026-12-21 作り直し）と、CPUどうしの対戦で相性を測るしくみ（CPUと構築すると同じ）
import { quickPick, QuickPickBar } from "./ideas/QuickPick.jsx"; // 案3
import { BulkFix } from "./ideas/BulkFix.jsx"; // 案44
import { fitMatchupModel, forecastOpponents, recommendDecks, cpuPairsFromBench, mapDeckName, backtest as predictBacktest } from "./predict.js";
import { deckNames } from "./deckNames.js"; // 同じデッキのちがう呼び名（アビス・クローシスアビス、DUEL HUB のレッドゾーン・リースバイク）をつなぐ。記録は書きかえない
import { forecastGraph, explainForecast, scoreSnapshots } from "./metaForecast.js"; // 週間使用率の予想（先週のグラフを土台に、毎週の差から学ぶ）
import { recentFirst } from "./ideas/recentNames.js"; // 案5
import { PreTour } from "./ideas/PreTour.jsx"; // 案48
import { loadBench, saveBench, addRec, deckSig, recOf, realGame } from "./build/buildReal.js";
import { loadLeague, saveLeague, leagueOff, setLeagueOff, refreshLeague, setLeagueHook, addLeagueGame, nextLeagueJob, leagueToCpu, leagueSummary } from "./envLeague.js"; // 環境デッキどうしのCPU対戦（開いている間に回す）
import { SameAsLast } from "./ideas/SameAsLast.jsx"; // 案6
import FriendHost from "./friend/FriendHost.jsx"; // 12-27：フレンド
import { isFrPass, useFriend, frRoomClear } from "./friend/client.js";
import WatchBtn from "./WatchBtn.jsx"; // 12-26：人との対戦の観戦
import { STORAGE_FULL_EVENT } from "./lsSafe.js"; // 担当 a21
import { VsNote } from "./ideas/VsNote.jsx"; // 案7
import { mergeBoardData, mergeChat, mergeLocalExtra } from "./importMerge.js";
import { mergeNew } from "./memoImportMerge.js";
// CPUと構築する（試作。実験機能を開いた端末だけ。開くと読み込む）
import { WhyChips, WhySection } from "./ideas/LoseWhy.jsx"; // 案8
const BuildScreen = React.lazy(() => importRetry(() => import("./build/BuildScreen.jsx")));
import { CpuSkipOff } from "./ideas/CpuSkip.jsx"; // 案38
// CPUとチャット（デッキの画面から。CPU機能を開いた端末だけ）
import { keepDraft, DraftBar } from "./ideas/formDraft.jsx"; // 案9
const SceneHost = React.lazy(() => importRetry(() => import("./SceneHost.jsx"))); // 好きな盤面で練習・リプレイの途中から
const FriendScreenLazy = React.lazy(() => importRetry(() => import("./friend/FriendScreen.jsx")));
const MatSettingsLazy = React.lazy(() => importRetry(() => import("./MatSettings.jsx")));
import { UndoToast } from "./ideas/UndoToast.jsx"; // 案10
import { noteVers } from "./ideas/deckVers.js"; // 案41
const CpuChatLazy = React.lazy(() => importRetry(() => import("./CpuChat.jsx")));
// 対戦後の振り返り（CPUとチャットとは別の画面。2026-12-22 ユーザー指示）
import { CalJump } from "./ideas/CalJump.jsx"; // 案12
import { MonthCard } from "./ideas/MonthCard.jsx"; // 案42
// 自己対戦で鍛えるCPU（持ち主だけ。2026-12-22〜）
import { FoldSection, useFolds } from "./Fold.jsx"; // たたむ箱（画面の整理）
import { sortRows, SortPick } from "./ideas/SortPick.jsx"; // 案13
import { SelfNowChip } from "./SelfNow.jsx"; // 「自己対戦中」の小さな印
const TrainScreenLazy = React.lazy(() => importRetry(() => import("./CpuTrainSelf.jsx")));
import { TurnByDeck } from "./ideas/TurnByDeck.jsx"; // 案14
// CSシミュレーター（持ち主だけ。自己対戦で鍛えるCPU と同じコードで開く。2026-12-23〜）
const PassChangeLazy = React.lazy(() => importRetry(() => import("./PassChange.jsx"))); // パスワードを変える（持ち主だけ）
import { RowTools, toolRows, rowTool0 } from "./ideas/RowTools.jsx"; // 案15
const ReportInboxLazy = React.lazy(() => importRetry(() => import("./report/ReportInbox.jsx"))); // 届いた不具合の報告（持ち主だけ）
const MemoImportLazy = React.lazy(() => importRetry(() => import("./MemoImport.jsx"))); // 12-27：メモの大会記録をまとめて入れる
const CsSimLazy = React.lazy(() => importRetry(() => import("./CsSim.jsx")));
const DeckPlansLazy = React.lazy(() => importRetry(() => import("./DeckPlans.jsx"))); // デッキの方針（持ち主の端末だけ）
import { useLastWeek } from "./ideas/lastWeek.js"; // 案17
const ReviewScreenLazy = React.lazy(() => importRetry(() => import("./CpuReview.jsx").then((m) => ({ default: m.ReviewScreen }))));
import { dropDead, trashRemoved, revive, mergeTrash, TRASH_KEY, saveTrash } from "./deckKeep.js"; // 最近消したデッキ
import { resultText, copyText } from "./ideas/resultText.js"; // 案18
import { dropNewEmpty } from "./deckTools.js"; // 空の新しいデッキは保存しない
import { RowHead } from "./ideas/RowHead.jsx"; // 案19
import { openReport } from "./report/source.js"; // 不具合の報告
import { MedalSection } from "./ideas/Medals.jsx"; // 案32
import SyncSection from "./cloud/SyncSection.jsx"; // 引き継ぎコードのクラウド保存の欄（サーバーが使えない時は何も出さない）
import { useCloud } from "./cloud/state.js"; // 保存の表示を1つにまとめるため、クラウド保存の様子を見る
import { swipeX } from "./ideas/swipe.js"; // 案33
import { loadMetaWeeks, newWeekEntries, loadDone, saveDone } from "./metaAuto.js"; // 田園補完計画の週間使用率を、毎週自動で足す
import { startTalkWait } from "./talkWait.js";
import { GEMINI_DAILY_LIMIT, readGeminiUsage, callGeminiVision, geminiErrText } from "./gemini.js";
import { rangeStat, RangeTabs } from "./ideas/StatRange.jsx"; // 案26
import { parseRankingText, toMetaRows, guessDeckName, METAPASTE_SOURCE } from "./metaPaste.js"; // 田園補完計画の入賞数ランキングを貼り付けて取り込む
import { profileStats, byMet, MetNote } from "./ideas/profileRecord.jsx"; // 案28
import { importRetry, useNickBook, CardBrowserScreen, DeckBuilder, DeckListAttach, MatchDeckListPicker, DeckListView, KeyCardInput, KeyCardStatsSection, setCardTheme, setGameTheme, getKeywordList, setKeywordList, getKeywordDefs, setKeywordDefs, loadCards, refreshRegulation, reclassDeckLists, palette } from "./cards.jsx";
import PageBox, { OnBack } from "./PageBox.jsx"; // 1つのページとして開く画面
import { HardSection } from "./ideas/HardDecks.jsx"; // 案30
import { practiceList, wantCpu } from "./ideas/cpuPractice.js"; // 案40

// Outside claude.ai's artifact environment, window.storage doesn't exist.
// This shim backs the same get/set/delete/list interface with localStorage so the
// rest of the app (which only ever talks to window.storage) works unchanged when this
// is deployed as a standalone web app. Inside the artifact environment, window.storage
// already exists, so this shim never activates there.
if (typeof window !== "undefined" && !window.storage) {
  window.storage = {
    async get(key) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw === null) return null;
        return { key, value: raw, version: "1" };
      } catch {
        return null;
      }
    },
    async set(key, value) {
      // Deliberately does NOT swallow errors here: quota-exceeded and similar failures
      // must propagate so callers can detect the save failed and tell the user, instead
      // of silently losing data (e.g. a photo that "disappears" after a reload).
      window.localStorage.setItem(key, value);
      return { key, value };
    },
    async delete(key) {
      try {
        window.localStorage.removeItem(key);
        return { key, deleted: true };
      } catch {
        return null;
      }
    },
    async list(prefix) {
      try {
        const keys = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (!prefix || (k && k.startsWith(prefix))) keys.push(k);
        }
        return { keys };
      } catch {
        return null;
      }
    },
  };
}

// チンチロ：役の判定（強さ strength が大きいほど強い）
const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
function judgeChinchiro(d) {
  const [a, b, c] = [...d].sort((x, y) => x - y);
  if (a === b && b === c) {
    if (a === 1) return { kind: "pinzoro", label: "ピンゾロ！", strength: 50, mult: 5 };
    return { kind: "zoro", label: `${a}のゾロ目！`, strength: 30 + a, mult: 3 };
  }
  if (a === 4 && b === 5 && c === 6) return { kind: "456", label: "シゴロ（4-5-6）", strength: 20, mult: 2 };
  if (a === 1 && b === 2 && c === 3) return { kind: "123", label: "ヒフミ（1-2-3）", strength: 0, mult: 2 };
  if (a === b) return { kind: "me", label: `目は${c}`, strength: 1 + c, mult: 1 };
  if (b === c) return { kind: "me", label: `目は${a}`, strength: 1 + a, mult: 1 };
  return { kind: "none", label: "目なし", strength: 1, mult: 1 };
}

// 4チン（サイコロ4個）の役の表示
function judgeChinchiro4(d) {
  const sorted = [...d].sort((x, y) => x - y);
  const counts = {};
  sorted.forEach((v) => {
    counts[v] = (counts[v] || 0) + 1;
  });
  const groups = Object.entries(counts).map(([v, c]) => ({ v: Number(v), c }));
  const key = sorted.join("");
  // 3チンの配点（ピンゾロ5／ゾロ目3／シゴロ2／目1／目なし0／ヒフミ-2）を、サイコロが多い版に当てはめたもの
  if (key === "1111") return { label: "ピンゾロ！", score: 5 };
  // 1が3個（残り1個は何でも）もピンゾロとして扱う
  if (counts[1] === 3) return { label: "ピンゾロ！（1が3個）", score: 5 };
  // フォーカード（4つ揃い）もスリーカードと同じ扱い（3チンのゾロ目と同じ）
  if (groups.length === 1) return { label: `${sorted[0]}のゾロ目！（フォーカード）`, score: 3 };
  // 4-5-6 が入っていれば3チンと同じシゴロ、1-2-3 が入っていれば3チンと同じヒフミ
  if ([4, 5, 6].every((v) => counts[v])) return { label: "シゴロ（4-5-6入り）", score: 2 };
  if ([1, 2, 3].every((v) => counts[v])) return { label: "ヒフミ（1-2-3入り）", score: -2 };
  // スリーカードは3チンのゾロ目と同じ扱い
  const triple = groups.find((g) => g.c === 3);
  if (triple) return { label: `${triple.v}のゾロ目！（スリーカード）`, score: 3 };
  // ツーペアは無し：2組あるときは大きいほうの数字のペアとして扱う
  const pairs = groups.filter((g) => g.c === 2).sort((x, y) => y.v - x.v);
  if (pairs.length >= 1) {
    // ペア以外の残り2個のうち大きいほうが出目（例：1-1-4-6 → 6）。2組あるときは大きく出るほうを採用
    const me = Math.max(
      ...pairs.map((pr) => {
        const rest = [...sorted];
        rest.splice(rest.indexOf(pr.v), 2);
        return Math.max(...rest);
      })
    );
    return { label: `ペア　出目 ${me}`, score: 1 };
  }
  return { label: `目なし　点数 ${sorted[sorted.length - 1]}`, score: 0 };
}

// 配点の表示（3チン用）
function chinchiroScore3(d) {
  const r = judgeChinchiro(d);
  const score = { pinzoro: 5, zoro: 3, "456": 2, me: 1, none: 0, "123": -2 }[r.kind];
  return { label: r.label, score };
}
function chinScoreText(score) {
  return score < 0 ? `配点 ×${score}（負け）` : `配点 ×${score}`;
}

// 立体サイコロ：本物のサイコロと同じ並び（向かい合う面の合計が7）で、24通りの向きを作る
const DIE_STATES = (() => {
  const key = (t, f, r) => `${t}${f}${r}`;
  const seen = new Set([key(1, 2, 3)]);
  const list = [{ t: 1, f: 2, r: 3 }];
  for (let i = 0; i < list.length; i++) {
    const { t, f, r } = list[i];
    const next = [
      { t, f: r, r: 7 - f }, // 縦軸まわりに90度
      { t: 7 - f, f: t, r }, // 手前に倒す
    ];
    next.forEach((n) => {
      const k = key(n.t, n.f, n.r);
      if (!seen.has(k)) {
        seen.add(k);
        list.push(n);
      }
    });
  }
  return list;
})();
const DIE_PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
function DieFace({ value, size, transform, shade }) {
  const dot = value === 1 ? size * 0.3 : size * 0.18;
  return (
    <div
      style={{
        position: "absolute",
        width: size,
        height: size,
        transform,
        background: shade,
        borderRadius: size * 0.12,
        border: "1px solid rgba(0,0,0,0.12)",
        boxSizing: "border-box",
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gridTemplateRows: "repeat(3, 1fr)",
        padding: size * 0.12,
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          {DIE_PIPS[value].includes(i) && (
            <div
              style={{
                width: dot,
                height: dot,
                borderRadius: "50%",
                background: value === 1 ? "#e0301e" : "#111",
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
function Die3D({ value, orient, size, spinRef, flat }) {
  const cands = DIE_STATES.filter((x) => x.t === value);
  const st = cands[orient % cands.length];
  const h = size / 2;
  const yaw = -38 + (orient - 1.5) * 9;
  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        transformStyle: "preserve-3d",
        // 止まったあとは、そのまま真上からの見え方にゆっくり切り替わる（出目が読み取りやすい）
        transform: flat ? "rotateX(-90deg) rotateY(0deg)" : `rotateX(-32deg) rotateY(${yaw}deg)`,
        transition: "transform 0.8s cubic-bezier(0.25, 1.25, 0.5, 1)",
      }}
    >
      <div
        ref={spinRef}
        style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", willChange: "transform" }}
      >
        <DieFace value={value} size={size} shade="#ffffff" transform={`rotateX(90deg) translateZ(${h}px)`} />
        <DieFace value={st.f} size={size} shade="#c9c9c9" transform={`translateZ(${h}px)`} />
        <DieFace value={st.r} size={size} shade="#d9d9d9" transform={`rotateY(90deg) translateZ(${h}px)`} />
        <DieFace value={7 - st.f} size={size} shade="#c9c9c9" transform={`rotateY(180deg) translateZ(${h}px)`} />
        <DieFace value={7 - st.r} size={size} shade="#d9d9d9" transform={`rotateY(-90deg) translateZ(${h}px)`} />
        <DieFace value={7 - value} size={size} shade="#bdbdbd" transform={`rotateX(-90deg) translateZ(${h}px)`} />
      </div>
    </div>
  );
}

// 放り投げたサイコロの高さ（0〜1）：落下→バウンド→小さなバウンド→静止
function chinBounceHeight(p) {
  if (p < 0.36) {
    const u = p / 0.36;
    return 1 - u * u;
  }
  const bounce = (from, to, peak) => {
    const u = (p - from) / (to - from);
    return peak * 4 * u * (1 - u);
  };
  if (p < 0.6) return bounce(0.36, 0.6, 0.26);
  if (p < 0.78) return bounce(0.6, 0.78, 0.09);
  if (p < 0.9) return bounce(0.78, 0.9, 0.025);
  return 0;
}

const CHIN_BGS = {
  red: {
    label: "赤",
    // 赤い絨毯：毛足のような細かい縞、中央が明るいにじみ、金の縁取り
    css:
      "repeating-linear-gradient(0deg, rgba(0,0,0,0.08) 0px, rgba(0,0,0,0.08) 1px, transparent 1px, transparent 3px), repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at 50% 45%, #b8282d 0%, #8e171b 62%, #5c0c10 100%)",
    extra: {
      border: "3px solid #d4af37",
      boxShadow:
        "inset 0 0 0 7px #7a1216, inset 0 0 0 9px #d4af37, inset 0 0 60px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.35)",
    },
  },
};
// 特殊演出の種類：ヒフミ(1-2-3)／シゴロ(4-5-6)／スリーカード・ゾロ目（3チン・4チンのみ）
function chinEffect(count, dice) {
  if (count === 3) {
    const r = judgeChinchiro(dice);
    if (r.kind === "123") return { kind: "hifumi", text: "ヒフミ…" };
    if (r.kind === "456") return { kind: "shigoro", text: "シゴロ！" };
    if (r.kind === "pinzoro") return { kind: "pinzoro", text: "ピンゾロ！" };
    if (r.kind === "zoro") return { kind: "zoro", text: "ゾロ目！" };
  }
  if (count === 4) {
    if (dice.every((v) => v === 1)) return { kind: "god", text: "天下無双！" };
    // 1-2-3-4：判定はヒフミのまま、演出は一通りあるけど弱そうなもの（超ヒフミ）
    if ([...dice].sort((x, y) => x - y).join("") === "1234") return { kind: "weak", text: "ドンマイ！" };
    const l = judgeChinchiro4(dice).label;
    if (l.startsWith("ピンゾロ")) return { kind: "pinzoro", text: "ピンゾロ！" };
    if (l.startsWith("ヒフミ")) return { kind: "hifumi", text: "ヒフミ…" };
    if (l.startsWith("シゴロ")) return { kind: "shigoro", text: "シゴロ！" };
    if (l.includes("スリーカード") || l.includes("フォーカード")) return { kind: "zoro", text: "ゾロ目！" };
  }
  return null;
}

// 画面の横幅・高さに収まる最大のサイコロの大きさ（スクロールしなくても全部見えるように）

// ===== 演出バリエーション（珍しい／レア）：通常とは別の画面構成で作った専用の演出 =====
const chinRnd = (i, m = 97) => ((i * 7919 + 13) % m) / m;
const chinN = (n) => Array.from({ length: n }, (_, i) => i);
function renderChinFxScene(fx, v, rollId, count, dice) {
  const kind = fx.kind;
  const key = `${kind}${v}`;
  const fxText = (CHIN_VAR_TEXT[kind] || [])[v] || fx.text;
  const fs = Math.round((fxText.length <= 3 ? 100 : fxText.length <= 5 ? 76 : fxText.length <= 7 ? 58 : 46) * (v === 2 ? 1.12 : 1));
  const score = count === 3 ? chinchiroScore3(dice).score : judgeChinchiro4(dice).score;
  const bolt = (pts, delay, color = "#bff0ff") => (
    <polyline key={pts} className="s-bolt" points={pts} fill="none" stroke={color} style={{ strokeWidth: 3.5, animationDelay: `${delay}s` }} vectorEffect="non-scaling-stroke" />
  );
  const BANNER_BG = {
    shigoro1: "linear-gradient(90deg,#03214a,#1b7fe0,#03214a)",
    shigoro2: "linear-gradient(90deg,#8a1250,#ff7fb5,#ffd23b,#ff7fb5,#8a1250)",
    zoro1: "linear-gradient(90deg,#5a0a00,#ff5a00,#5a0a00)",
    zoro2: "linear-gradient(90deg,#1a0040,#7a2bd8,#1a0040)",
    pinzoro1: "linear-gradient(90deg,#00a0c8,#ff3bd0,#00a0c8)",
    pinzoro2: "linear-gradient(90deg,#7a0000,#ff3000,#ffd23b,#ff3000,#7a0000)",
    god1: "linear-gradient(90deg,#08003a,#3a3aff,#08003a)",
    god2: "linear-gradient(90deg,#8a5a00,#ffd23b,#fff3a8,#ffd23b,#8a5a00)",
    hifumi1: "linear-gradient(90deg,#1a1d26,#4a5068,#1a1d26)",
    hifumi2: "linear-gradient(90deg,#2a0000,#b00000,#2a0000)",
    weak1: "linear-gradient(90deg,#8a0a4e,#ff7fbf,#8a0a4e)",
    weak2: "linear-gradient(90deg,#6a5000,#e0b400,#6a5000)",
  };
  let decor = null;
  // 出た目の数字（いちばん多い目）をスロットの絞りに使う
  const zcnt = {};
  (dice || []).forEach((d) => { zcnt[d] = (zcnt[d] || 0) + 1; });
  const zmode = Object.keys(zcnt).sort((x, y) => zcnt[y] - zcnt[x])[0] || "7";
  const zv = `${zmode}\uFE0F\u20E3`;
  const FW = [["22%", "30%", "#ff4d6d", 1.2], ["74%", "24%", "#ffd23b", 1.6], ["50%", "40%", "#4dd2ff", 2.0], ["28%", "58%", "#b57bff", 2.5], ["78%", "56%", "#6bff9a", 2.9], ["50%", "18%", "#ff9d00", 3.4], ["16%", "42%", "#ffffff", 3.9], ["86%", "40%", "#ff4dd2", 4.3]];
  const CONF = ["#ff4d6d", "#ffd23b", "#4dd2ff", "#6bff9a", "#b57bff", "#ffffff"];
  if (key === "shigoro1") {
    // 斬撃：画面が斜めに斬られ、二つに割れて飛び去る
    decor = (
      <>
        <div className="s-bg" style={{ background: "radial-gradient(ellipse at center,#fff 0%,#9fdcff 30%,#1b6fd8 70%,#04204a 100%)" }} />
        {chinN(14).map((i) => (
          <i key={i} className="n-spark" style={{ left: `${20 + chinRnd(i + 2) * 60}%`, top: `${20 + chinRnd(i + 9, 83) * 60}%`, animationDelay: `${1.7 + (i % 7) * 0.12}s` }} />
        ))}
        <div className="n-half n-half-a" />
        <div className="n-half n-half-b" />
        {[[-28, 30, 0.9], [24, 62, 1.1], [-8, 46, 1.3], [38, 22, 1.45]].map(([r, t, d], i) => (
          <div key={i} className="n-slash" style={{ top: `${t}%`, transform: `rotate(${r}deg)`, animationDelay: `${d}s` }} />
        ))}
        <div className="n-cut" />
        <div className="s-flash" style={{ background: "#fff", animationDelay: "1.5s" }} />
      </>
    );
  } else if (key === "shigoro2") {
    // 花火：夜空に大輪の花火が次々と開く
    decor = (
      <>
        <div className="s-bg" style={{ background: "linear-gradient(180deg,#02031a 0%,#0b1040 70%,#2a1450 100%)" }} />
        {chinN(26).map((i) => (
          <i key={i} className="s-star" style={{ left: `${chinRnd(i + 1) * 100}%`, top: `${chinRnd(i + 40, 89) * 55}%`, width: 2, height: 2, animationDelay: `${(i % 9) * 0.2}s` }} />
        ))}
        {FW.map(([l, t, c, d], k) => (
          <div key={k} className="n-fw" style={{ left: l, top: t, "--c": c }}>
            {chinN(18).map((i) => (
              <i key={i} style={{ "--a": `${i * 20}deg`, "--d": `${70 + (i % 3) * 22}px`, animationDelay: `${d}s` }} />
            ))}
            <b style={{ animationDelay: `${d}s` }} />
          </div>
        ))}
        <div className="n-city" />
        <div className="s-flash" style={{ background: "#ffe9a0", animationDelay: "1.2s" }} />
      </>
    );
  } else if (key === "zoro1") {
    // スロット：リールが回って揃い、ランプが点滅
    decor = (
      <>
        <div className="s-bg" style={{ background: "radial-gradient(ellipse at center,#5a0a00 0%,#1a0000 100%)" }} />
        <div className="n-lights" />
        <div className="n-slot">
          {[0, 1, 2].map((r) => (
            <div key={r} className="n-reel">
              <div className="n-reelin" style={{ animationIterationCount: String(5 + r * 3) }}>
                {[zmode, "♦", "★", "BAR", "♠", zmode].map((sym, i) => (
                  <b key={i} className={i === 0 || i === 5 ? "n-num" : sym === "BAR" ? "n-bar" : sym === "♦" ? "n-red" : sym === "★" ? "n-star2" : "n-blk"}>
                    {sym}
                  </b>
                ))}
              </div>
            </div>
          ))}
        </div>
        {chinN(30).map((i) => (
          <span key={i} className="chin-coin" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${3.0 + (i % 9) * 0.25}s` }} />
        ))}
        <div className="s-flash" style={{ background: "#ffd23b", animationDelay: "1.8s" }} />
        <div className="s-flash" style={{ background: "#ffd23b", animationDelay: "2.4s" }} />
        <div className="s-flash" style={{ background: "#fff", animationDelay: "3.0s" }} />
      </>
    );
  } else if (key === "zoro2") {
    // 隕石：巨大な隕石が落ちて衝突し、地面が割れる
    decor = (
      <>
        <div className="n-world">
          <div className="s-bg" style={{ background: "linear-gradient(180deg,#2a0a00 0%,#6a1a00 60%,#1a0600 100%)" }} />
          <svg className="s-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            {["50,50 38,34 42,14 30,0", "50,50 66,36 84,40 100,26", "50,50 62,70 52,90 60,100", "50,50 32,64 14,60 0,72", "38,34 22,30 10,14", "66,36 76,20 92,12"].map((p, i) => (
              <polyline key={p} className="n-crk" points={p} fill="none" stroke="#ffb060" style={{ strokeWidth: 3, animationDelay: `${1.5 + (i % 3) * 0.05}s` }} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {[0, 1, 2].map((i) => (
            <div key={i} className="n-shock" style={{ animationDelay: `${1.5 + i * 0.22}s` }} />
          ))}
          {chinN(16).map((i) => (
            <i key={i} className="n-rock" style={{ "--dx": `${(i - 7.5) * 22}px`, "--dy": `${-120 - (i % 5) * 36}px`, width: 8 + (i % 4) * 4, height: 8 + (i % 3) * 4, animationDelay: `${1.5 + (i % 4) * 0.04}s` }} />
          ))}
        </div>
        <div className="n-meteor">
          <i className="n-mtrail" />
          <i className="n-mball" />
        </div>
        <div className="s-flash" style={{ background: "#fff2c0", animationDelay: "1.5s" }} />
        <div className="s-flash" style={{ background: "#ff8a30", animationDelay: "2.1s" }} />
      </>
    );
  } else if (key === "pinzoro1") {
    // ネオン：近未来のグリッドと夕陽、ノイズ走る
    decor = (
      <>
        <div className="s-bg" style={{ background: "linear-gradient(180deg,#12002e 0%,#3a0a5a 52%,#12002e 52.1%,#000 100%)" }} />
        {chinN(20).map((i) => (
          <i key={i} className="s-star" style={{ left: `${chinRnd(i + 3) * 100}%`, top: `${chinRnd(i + 20, 89) * 45}%`, width: 2, height: 2, animationDelay: `${(i % 9) * 0.2}s` }} />
        ))}
        <div className="n-sun" />
        <div className="n-grid" />
        {[1.4, 2.3, 3.5, 4.6].map((d) => (
          <div key={d} className="n-glbar" style={{ animationDelay: `${d}s`, top: `${10 + ((d * 37) % 70)}%` }} />
        ))}
        <div className="n-scan" />
        <div className="s-flash" style={{ background: "#ff3bd0", animationDelay: "1.4s" }} />
        <div className="s-flash" style={{ background: "#3bf5ff", animationDelay: "1.55s" }} />
      </>
    );
  } else if (key === "pinzoro2") {
    // 魔法陣：金の魔法陣が回り、光の柱が立ち上る
    const pts = (p) => p.map((q) => q.join(",")).join(" ");
    decor = (
      <>
        <div className="s-bg" style={{ background: "radial-gradient(ellipse at 50% 70%,#4a0a6a 0%,#12001f 100%)" }} />
        {chinN(9).map((i) => (
          <div key={i} className="n-pillar" style={{ left: `${8 + i * 10}%`, animationDelay: `${1.5 + (i % 5) * 0.16}s` }} />
        ))}
        <svg className="n-mc" viewBox="-100 -100 200 200">
          <g className="n-mc1">
            <circle r="94" />
            <circle r="86" strokeDasharray="3 4" />
            <polygon points={pts([[0, -80], [69.3, 40], [-69.3, 40]])} />
            <polygon points={pts([[0, 80], [69.3, -40], [-69.3, -40]])} />
            <circle r="48" />
          </g>
          <g className="n-mc2">
            <circle r="66" strokeDasharray="10 6" />
            {chinN(12).map((i) => (
              <line key={i} x1="0" y1="-56" x2="0" y2="-70" transform={`rotate(${i * 30})`} />
            ))}
          </g>
        </svg>
        {chinN(22).map((i) => (
          <span key={i} className="n-rise" style={{ left: `${chinRnd(i + 6) * 100}%`, animationDelay: `${1.6 + (i % 9) * 0.3}s` }}>
            ✦
          </span>
        ))}
        <div className="s-flash" style={{ background: "#ffe27a", animationDelay: "1.5s" }} />
        <div className="s-flash" style={{ background: "#ffe27a", animationDelay: "3.5s" }} />
      </>
    );
  } else if (key === "god1") {
    // 天上界：雲の上、後光が差し、羽根が舞い降りる
    decor = (
      <>
        <div className="s-bg" style={{ background: "linear-gradient(180deg,#5aa0ff 0%,#bfe0ff 55%,#fff4d0 100%)" }} />
        <div className="n-rays" />
        <div className="n-halo" />
        {[[-10, 8, 150, 0], [30, 2, 190, 1], [62, 6, 170, 2], [86, -2, 150, 3], [10, 20, 120, 4], [70, 18, 130, 5]].map(([l, b, w, i]) => (
          <div key={i} className="n-cloud" style={{ left: `${l}%`, bottom: `${b}%`, width: w, height: w * 0.4, animationDelay: `${i * 0.4}s` }} />
        ))}
        {chinN(16).map((i) => (
          <span key={i} className="n-feather" style={{ left: `${chinRnd(i + 4) * 100}%`, fontSize: 18 + (i % 3) * 6, animationDelay: `${1.4 + (i % 8) * 0.45}s`, animationDuration: `${3.6 + (i % 4) * 0.5}s` }}>
            🪶
          </span>
        ))}
        {chinN(10).map((i) => (
          <span key={i} className="n-twk" style={{ left: `${chinRnd(i + 8) * 100}%`, top: `${chinRnd(i + 30, 89) * 80}%`, animationDelay: `${(i % 6) * 0.3}s` }}>
            ✨
          </span>
        ))}
        <div className="s-flash" style={{ background: "#fff", animationDelay: "1.6s" }} />
        <div className="s-flash" style={{ background: "#fff", animationDelay: "4.2s" }} />
      </>
    );
  } else if (key === "god2") {
    // 黄金の扉：観音開きの扉が震え、開くと眩い光と王冠
    decor = (
      <>
        <div className="s-bg" style={{ background: "radial-gradient(ellipse at center,#fffbe0 0%,#ffd23b 35%,#8a5a00 100%)" }} />
        <div className="n-rays n-rays-g" />
        <div className="chin-godkanji">王</div>
        <span className="n-crown2">👑</span>
        {chinN(60).map((i) => (
          <span key={i} className="chin-coin" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${2.7 + (i % 10) * 0.28}s` }} />
        ))}
        <div className="n-doors">
          <div className="n-door n-door-l"><i /></div>
          <div className="n-door n-door-r"><i /></div>
        </div>
        <div className="n-slit" />
        <div className="s-flash" style={{ background: "#fff", animationDelay: "2.2s" }} />
        <div className="s-flash" style={{ background: "#fff6c8", animationDelay: "4.4s" }} />
        <div className="s-flash" style={{ background: "#fff6c8", animationDelay: "6.4s" }} />
      </>
    );
  } else if (key === "hifumi1") {
    // 砂嵐：映像が乱れ、NO SIGNAL
    decor = (
      <>
        <div className="s-bg n-noise" />
        <div className="n-bars" />
        <div className="n-roll" />
        <div className="n-dim" />
        <div className="n-nosig">NO SIGNAL</div>
        <div className="n-scan" />
        <div className="s-flash" style={{ background: "#fff", animationDelay: "2.6s" }} />
      </>
    );
  } else if (key === "hifumi2") {
    // 警告：赤い警報、WARNINGのテープが画面を横切る
    decor = (
      <>
        <div className="s-bg n-redpulse" />
        <div className="n-siren n-siren-a" />
        <div className="n-siren n-siren-b" />
        <div className="n-tape n-tape-a">
          <span>{"⚠ WARNING ⚠ WARNING ⚠ WARNING ⚠ WARNING ⚠ WARNING ⚠ WARNING ⚠ WARNING ⚠ WARNING "}</span>
        </div>
        <div className="n-tape n-tape-b">
          <span>{"⚠ DANGER ⚠ DANGER ⚠ DANGER ⚠ DANGER ⚠ DANGER ⚠ DANGER ⚠ DANGER ⚠ DANGER "}</span>
        </div>
        {chinN(10).map((i) => (
          <span key={i} className="n-arrow" style={{ left: `${6 + i * 10}%`, animationDelay: `${1.6 + (i % 5) * 0.3}s` }}>
            ▼
          </span>
        ))}
        <div className="s-flash" style={{ background: "#ff0000", animationDelay: "1.5s" }} />
        <div className="s-flash" style={{ background: "#ff0000", animationDelay: "3.0s" }} />
      </>
    );
  } else if (key === "weak1") {
    // パーティー：紙吹雪と風船で盛大にバカにされる
    decor = (
      <>
        <div className="s-bg" style={{ background: "radial-gradient(ellipse at center,#ffb3d9 0%,#c01870 100%)" }} />
        <div className="n-rays n-rays-p" />
        <span className="n-bigface">😝</span>
        {chinN(36).map((i) => (
          <i key={i} className="n-conf" style={{ left: `${chinRnd(i + 5) * 100}%`, background: CONF[i % 6], animationDelay: `${1.2 + (i % 9) * 0.25}s`, animationDuration: `${2 + (i % 4) * 0.4}s` }} />
        ))}
        {chinN(8).map((i) => (
          <span key={i} className="n-balloon" style={{ left: `${6 + i * 12}%`, animationDelay: `${1.3 + (i % 4) * 0.5}s` }}>
            🎈
          </span>
        ))}
        {chinN(6).map((i) => (
          <span key={i} className="n-w" style={{ left: `${10 + chinRnd(i + 12) * 76}%`, top: `${15 + chinRnd(i + 33, 83) * 65}%`, animationDelay: `${2 + i * 0.5}s` }}>
            ｗ
          </span>
        ))}
        <div className="s-flash" style={{ background: "#fff", animationDelay: "1.5s" }} />
      </>
    );
  } else if (key === "weak2") {
    // 氷の上：ペンギンが腹ばいで滑って止まり、目を回す
    decor = (
      <>
        <div className="s-bg" style={{ background: "linear-gradient(180deg,#bfe6ff 0%,#6fb4e8 55%,#e8f6ff 55.1%,#a8d8f5 100%)" }} />
        {chinN(22).map((i) => (
          <span key={i} className="n-snow" style={{ left: `${chinRnd(i + 2) * 100}%`, fontSize: 12 + (i % 3) * 5, animationDelay: `${(i % 10) * 0.3}s`, animationDuration: `${2.6 + (i % 4) * 0.5}s` }}>
            ❄
          </span>
        ))}
        <div className="n-ice" />
        <span className="n-peng">🐧</span>
        <span className="n-dizzy">💫</span>
        <span className="n-dizzy2">💦</span>
      </>
    );
  }
  const isHit = kind !== "hifumi" && kind !== "weak";
  return (
    <div key={`s-${rollId}`} className={`chin-fx chin-s chin-s-${key}`}>
      <div className={`chin-flick ${isHit ? "" : "chin-flick-bad"}`} />
      {decor}
      <div className="chin-banner" style={{ background: BANNER_BG[key] }}>
        {(CHIN_VAR_BANNER[kind] || [])[v] || ""}
      </div>
      <div className="chin-fx-text">
        <div className="chin-big" style={{ fontSize: `min(${fs}px, calc((100vw - 64px - ${fxText.length * 3}px) / ${fxText.length + 0.9}))`, "--sw1": "0.3em", "--sw2": "0.16em" }}>
          <span className="b1">{fxText}</span>
          <span className="b2">{fxText}</span>
          <span className="b3">{fxText}</span>
        </div>
        <div className="chin-fx-sub">{chinScoreText(score)}</div>
      </div>
    </div>
  );
}

// ご飯検索の飛び先（Googleマップ／食べログ）のURLを作る
const FOOD_KW = { all: "ご飯", restaurant: "レストラン", fast_food: "ファストフード", cafe: "カフェ", ramen: "ラーメン", donburi: "丼" };
const FOOD_DEST_NAME = { google: "Googleマップ", tabelog: "食べログ" };
function foodHref(dest, kind, place, loc) {
  const kw = FOOD_KW[kind] || "ご飯";
  const area = (place || (loc && loc.area) || "").trim();
  if (dest === "tabelog") return `https://tabelog.com/rstLst/?vs=1&sa=${encodeURIComponent(area)}&sk=${encodeURIComponent(kw)}`;
  if (place) return `https://www.google.com/maps/search/${encodeURIComponent(`${place} ${kw}`)}`;
  if (loc) return `https://www.google.com/maps/search/${encodeURIComponent(kw)}/@${loc.lat},${loc.lon},16z`;
  return `https://www.google.com/maps/search/${encodeURIComponent(`${kw} 近く`)}`;
}

// ===== チンチロの効果音（Web Audioで合成。音源ファイル不要） =====
let _sndCtx = null;
let _sndNoiseBuf = null;
let _sndOut = null;
// 鳴っている音（予約済みの音も含む）をすべて止める：出力の経路ごと切って、次回は新しく作り直す
function sndStopAll() {
  try {
    if (_sndOut) {
      _sndOut.node.disconnect();
      _sndOut.post.disconnect();
      _sndOut = null;
    }
  } catch (e) {
    // 止められなくても何もしない
  }
}
function sndCtx() {
  try {
    if (!_sndCtx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      _sndCtx = new C();
    }
    if (_sndCtx.state === "suspended") _sndCtx.resume();
    return _sndCtx;
  } catch (e) {
    return null;
  }
}
// 出力：サチュレーション＋強いコンプレッサー＋短いリバーブ（パチスロの「ぎゅっと詰まった」音）
function sndOut(ctx) {
  if (_sndOut && _sndOut.ctx === ctx) return _sndOut.node;
  const master = ctx.createGain();
  master.gain.value = 2.7;
  const sat = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6);
  }
  sat.curve = curve;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -26;
  comp.knee.value = 6;
  comp.ratio.value = 14;
  comp.attack.value = 0.003;
  comp.release.value = 0.12;
  const post = ctx.createGain();
  post.gain.value = 0.9;
  master.connect(sat);
  sat.connect(comp);
  comp.connect(post);
  post.connect(ctx.destination);
  const len = Math.floor(ctx.sampleRate * 0.7);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.14;
  master.connect(conv);
  conv.connect(wet);
  wet.connect(sat);
  _sndOut = { ctx, node: master, post };
  return master;
}
// 基本の音：lp を指定するとローパスフィルタ（lp→lpTo へ開閉）で丸い音にする。detune はセント
function sndTone(ctx, t, freq, dur, o = {}) {
  const { type = "sine", vol = 0.2, to = null, attack = 0.005, lp = 0, lpTo = 0, detune = 0 } = o;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (detune) osc.detune.value = detune;
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (lp) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(lp, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(100, lpTo || lp), t + dur * 0.7);
    osc.connect(f);
    f.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(sndOut(ctx));
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
function sndNoise(ctx, t, dur, o = {}) {
  const { vol = 0.2, lp = 6000, hp = 0, attack = 0.003 } = o;
  if (!_sndNoiseBuf) {
    _sndNoiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = _sndNoiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = _sndNoiseBuf;
  src.loop = true;
  const f1 = ctx.createBiquadFilter();
  f1.type = "lowpass";
  f1.frequency.value = lp;
  const f2 = ctx.createBiquadFilter();
  f2.type = "highpass";
  f2.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f1);
  f1.connect(f2);
  f2.connect(g);
  g.connect(sndOut(ctx));
  src.start(t);
  src.stop(t + dur + 0.05);
}
// サイコロが台に当たる音（vol 0〜1）
function sndThud(vol = 1) {
  const ctx = sndCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  sndNoise(ctx, t, 0.07, { vol: 0.35 * vol, lp: 1800, hp: 200 });
  sndTone(ctx, t, 170, 0.09, { type: "sine", vol: 0.3 * vol, to: 70 });
}
function sndMf(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}
function sndKick(ctx, t, vol = 0.5) {
  sndTone(ctx, t, 150, 0.22, { type: "sine", vol: vol * 1.2, to: 42 });
  sndNoise(ctx, t, 0.03, { vol: vol * 0.25, lp: 2500 });
}
function sndSnare(ctx, t, vol = 0.3) {
  sndNoise(ctx, t, 0.14, { vol, lp: 9000, hp: 1500 });
  sndTone(ctx, t, 220, 0.09, { type: "triangle", vol: vol * 0.6, to: 140 });
}
// ブラス：ノコギリ波3本＋フィルターが開く金管らしい立ち上がり
function sndBrass(ctx, t, notes, dur, vol = 0.07) {
  notes.forEach((n) => {
    const f = sndMf(n);
    [-9, 0, 9].forEach((dt) => sndTone(ctx, t, f, dur, { type: "sawtooth", vol: vol * 0.7, attack: 0.03, lp: 600, lpTo: 3600, detune: dt }));
    sndTone(ctx, t, f / 2, dur, { type: "sawtooth", vol: vol * 0.5, attack: 0.03, lp: 500, lpTo: 1200 });
  });
}
function sndCymbal(ctx, t, dur = 1.2, vol = 0.3) {
  sndNoise(ctx, t, dur, { vol: vol * 0.7, lp: 9000, hp: 2500 });
}
// リード：2本のノコギリ波（少しずらす）＋やわらかい高音
function sndMelody(ctx, t, notes, step, o = {}) {
  const { vol = 0.09, len = 0.9 } = o;
  notes.forEach((n, k) => {
    if (n == null) return;
    const f = sndMf(n);
    const tt = t + k * step;
    const d = step * len;
    [-12, 12].forEach((dt) => sndTone(ctx, tt, f, d, { type: "sawtooth", vol: vol * 0.8, attack: 0.01, lp: 4200, lpTo: 1800, detune: dt }));
    sndTone(ctx, tt, f / 2, d, { type: "triangle", vol: vol * 0.6 });
  });
}
function sndBass(ctx, t, notes, step, vol = 0.16) {
  notes.forEach((n, k) => sndTone(ctx, t + k * step, sndMf(n), step * 0.85, { type: "sawtooth", vol, lp: 700, lpTo: 250 }));
}
function sndStabs(ctx, t, chord, times) {
  times.forEach((d) => {
    sndBrass(ctx, t + d, chord, 0.14, 0.06);
    sndKick(ctx, t + d, 0.4);
  });
}
// スネアロール（加速）
function sndDrumroll(ctx, t0, dur, vol = 0.12) {
  const n = 22;
  for (let k = 0; k < n; k++) sndSnare(ctx, t0 + dur * Math.pow(k / n, 0.75), vol * (0.5 + 0.8 * (k / n)));
}
// ヒュイーンという上下のスイープ
function sndSweep(ctx, t, from, to, dur, vol = 0.07) {
  sndTone(ctx, t, from, dur, { type: "sawtooth", vol, to, lp: 3500, attack: 0.02 });
  sndTone(ctx, t, from * 1.01, dur, { type: "sawtooth", vol: vol * 0.7, to: to * 1.01, lp: 3500, attack: 0.02 });
}
// 重いインパクト（低音のドン＋中域のバースト）
function sndImpact(ctx, t, big = 1) {
  sndTone(ctx, t, 150, 0.5, { type: "sine", vol: 0.8 * big, to: 45 });
  sndTone(ctx, t, 95, 0.9, { type: "sine", vol: 0.5 * big, to: 55 });
  sndTone(ctx, t, 330, 0.25, { type: "sawtooth", vol: 0.22 * big, to: 170, lp: 2000 });
  sndNoise(ctx, t, 0.35, { vol: 0.5 * big, lp: 5000, hp: 150 });
}
// 重いタム（低いドコドコ）：だんだん速く大きくなる
function sndToms(ctx, t0, dur, vol = 0.5) {
  const n = 14;
  for (let k = 0; k < n; k++) {
    const t = t0 + dur * Math.pow(k / n, 0.8);
    const v = vol * (0.5 + 0.7 * (k / n));
    sndTone(ctx, t, k % 2 ? 130 : 105, 0.2, { type: "sine", vol: v, to: 55 });
    sndNoise(ctx, t, 0.05, { vol: v * 0.3, lp: 1500 });
  }
}
// 低くせり上がる重いライザー
function sndRiser(ctx, t, dur, vol = 0.14) {
  sndTone(ctx, t, 55, dur, { type: "sawtooth", vol, to: 440, lp: 500, lpTo: 3000, attack: 0.1 });
  sndTone(ctx, t, 55.6, dur, { type: "sawtooth", vol: vol * 0.8, to: 442, lp: 500, lpTo: 3000, attack: 0.1 });
  sndTone(ctx, t, 27.5, dur, { type: "sine", vol: vol * 1.5, to: 110, attack: 0.1 });
}
// スネア＋キックの駆け上がり
function sndFill(ctx, t, n, step, vol = 0.3) {
  for (let k = 0; k < n; k++) {
    sndSnare(ctx, t + k * step, vol * (0.6 + 0.6 * (k / n)));
    if (k % 2 === 0) sndKick(ctx, t + k * step, 0.5);
  }
}
// 低音ドローン＋脈打つビート
function sndDrone(ctx, t, dur, vol = 0.16) {
  sndTone(ctx, t, 98, dur, { type: "sawtooth", vol, lp: 500, attack: 0.05 });
  sndTone(ctx, t, 49, dur, { type: "sine", vol: vol * 1.2, attack: 0.05 });
}
// 参考音（神告知SE）の作り：①高音から落ちてくる光のようなスイープ＋4.7kHzの持続音 ②上昇する短い音の高速連打＋低音の脈 ③明るい和音(2.1k/2.6kHz)が長く伸びて消える
function sndArc(ctx, t, from, to, dur, vol = 0.08) {
  [0, 14].forEach((dt) => sndTone(ctx, t, from, dur, { type: "sawtooth", vol: vol * (dt ? 0.6 : 1), to, lp: 7000, attack: 0.04, detune: dt }));
}
function sndChirps(ctx, t, count, step, lo, hi, vol = 0.07) {
  for (let k = 0; k < count; k++) {
    const tt = t + k * step;
    const l = lo * (1 + 0.06 * (k % 4));
    const h = hi * (1 + 0.04 * (k % 3));
    sndTone(ctx, tt, l, step * 0.85, { type: "sawtooth", vol, to: h, lp: 7500, attack: 0.006 });
    sndTone(ctx, tt, l * 2, step * 0.6, { type: "triangle", vol: vol * 0.4, to: h * 2 });
    if (k % 2 === 0) sndTone(ctx, tt, 112, step * 1.2, { type: "sawtooth", vol: vol * 1.4, lp: 400, attack: 0.006 });
  }
}
function sndShine(ctx, t, dur = 1.8, vol = 0.09) {
  [[2093, 1], [2637, 1], [1046.5, 0.6], [4186, 0.35], [3136, 0.4]].forEach(([f, v]) => {
    sndTone(ctx, t, f, dur, { type: "sawtooth", vol: vol * v * 0.5, lp: 6500, attack: 0.01 });
    sndTone(ctx, t, f * 1.003, dur, { type: "triangle", vol: vol * v, attack: 0.01 });
  });
  sndNoise(ctx, t, 0.5, { vol: 0.3, lp: 8000, hp: 2000 });
}
// パッド（ノコギリ波を重ねたコーラス風の和音）
function sndPad(ctx, t, notes, dur, vol = 0.06) {
  notes.forEach((n) => {
    const f = sndMf(n);
    [-10, 0, 10].forEach((dt) => sndTone(ctx, t, f, dur, { type: "sawtooth", vol: vol * 0.7, attack: 0.03, lp: 4200, lpTo: 1800, detune: dt }));
  });
}
// 逆回転シンバルのように盛り上がるノイズ
function sndSwell(ctx, t, dur, vol = 0.25) {
  if (!_sndNoiseBuf) sndNoise(ctx, t, 0.01, { vol: 0.001 });
  const src = ctx.createBufferSource();
  src.buffer = _sndNoiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(800, t);
  f.frequency.exponentialRampToValueAtTime(7000, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  src.connect(f);
  f.connect(g);
  g.connect(sndOut(ctx));
  src.start(t);
  src.stop(t + dur + 0.1);
}
// 役ごとに違う「終わり」の音
function sndFinale(ctx, t, kind) {
  if (kind === "shigoro") {
    // 上がっていく2段＋明るく短い余韻
    sndPad(ctx, t, [72, 76, 79], 0.35, 0.07);
    sndPad(ctx, t + 0.22, [76, 79, 84], 1.2, 0.07);
    sndShine(ctx, t + 0.22, 1.0, 0.06);
  } else if (kind === "zoro") {
    // ジャン・ジャン・ジャーン＋落ちていく余韻
    [0, 0.2].forEach((d) => {
      sndBrass(ctx, t + d, [48, 60, 64, 67, 72], 0.15, 0.085);
      sndKick(ctx, t + d, 0.6);
    });
    sndBrass(ctx, t + 0.4, [48, 60, 64, 67, 72, 76], 1.3, 0.09);
    sndImpact(ctx, t + 0.4, 1.0);
    sndArc(ctx, t + 0.5, 4200, 500, 1.2, 0.06);
    sndCymbal(ctx, t + 0.4, 1.1, 0.25);
  } else if (kind === "pinzoro") {
    // 盛り上がるノイズ→和音が半音ずつ上がって転調→最後は長く伸ばす
    sndSwell(ctx, t - 0.6, 0.6, 0.3);
    [[60, 64, 67, 72], [62, 66, 69, 74], [64, 68, 71, 76], [67, 71, 74, 79]].forEach((c, k) => {
      const last = k === 3;
      sndPad(ctx, t + k * 0.3, c, last ? 2.4 : 0.34, 0.075);
      sndBrass(ctx, t + k * 0.3, c.slice(0, 3), last ? 1.6 : 0.3, 0.07);
      sndKick(ctx, t + k * 0.3, 0.55);
    });
    sndImpact(ctx, t + 0.9, 1.4);
    sndShine(ctx, t + 0.9, 2.0, 0.1);
    sndCymbal(ctx, t + 0.9, 1.6, 0.28);
  } else {
    // 天下無双：逆回転シンバル→大爆発→3段のカデンツ→光が降り注ぐ長い余韻
    sndSwell(ctx, t - 0.9, 0.9, 0.35);
    sndImpact(ctx, t, 1.8);
    sndPad(ctx, t, [41, 53, 57, 60, 65], 0.9, 0.08);
    sndPad(ctx, t + 0.9, [43, 55, 59, 62, 67], 0.9, 0.08);
    sndPad(ctx, t + 1.8, [48, 60, 64, 67, 72, 76], 3.0, 0.09);
    sndBrass(ctx, t + 1.8, [48, 60, 64, 67, 72], 2.2, 0.09);
    sndImpact(ctx, t + 1.8, 1.6);
    sndShine(ctx, t + 1.8, 2.6, 0.12);
    [0, 0.5, 1.0].forEach((d, k) => sndArc(ctx, t + 2.0 + d, 5200 - k * 800, 500, 1.4, 0.06));
    sndCymbal(ctx, t, 1.4, 0.35);
    sndCymbal(ctx, t + 1.8, 2.2, 0.3);
  }
}
// 暗転の音：画面が消える「シュッ」という下降音と、低い余韻
function sndBlackout() {
  const ctx = sndCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  sndTone(ctx, t, 3200, 0.4, { type: "sawtooth", vol: 0.08, to: 70, lp: 5000 });
  sndNoise(ctx, t, 0.25, { vol: 0.3, lp: 4000, hp: 500 });
  sndTone(ctx, t + 0.05, 70, 0.9, { type: "sine", vol: 0.35, to: 40 });
}
// 予告音：ドンと当たる→一瞬で高く跳ね上がる→「ヒュ〜ン」と低く落ちていき、うなりが尾を引く（参考動画の音を分析して再現）
function sndOmen() {
  const ctx = sndCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  // ① 入りのヒット：控えめに（ドン＋うっすらシンバル）
  sndImpact(ctx, t, 0.45);
  sndKick(ctx, t, 0.25);
  sndCymbal(ctx, t, 0.9, 0.1);
  sndBrass(ctx, t, [43, 50, 55], 0.4, 0.025);
  sndTone(ctx, t, 720, 0.14, { type: "sawtooth", vol: 0.06, to: 340, lp: 2500 });
  // ② 跳ね上がり → 落ちる音を3本ずらして重ねる（倍音つき）
  sndTone(ctx, t + 0.15, 400, 0.06, { type: "sawtooth", vol: 0.12, to: 2400, lp: 7000, attack: 0.004 });
  [[0.2, 2300, 0.15], [0.32, 3400, 0.1], [0.46, 2600, 0.09]].forEach(([d, f, v]) => {
    [0, 14, -14].forEach((dt) => sndTone(ctx, t + d, f, 0.8, { type: "sawtooth", vol: v * (dt ? 0.6 : 1), to: f / 10, lp: 6500, lpTo: 900, attack: 0.01, detune: dt }));
  });
  sndTone(ctx, t + 0.17, 4700, 0.8, { type: "sawtooth", vol: 0.06, to: 470, lp: 7500, lpTo: 1200, attack: 0.01 });
  sndTone(ctx, t + 0.3, 6200, 0.7, { type: "sine", vol: 0.05, to: 800, attack: 0.01 });
  sndNoise(ctx, t + 0.15, 1.0, { vol: 0.07, lp: 4500, hp: 400, attack: 0.02 });
  // 最後の「てーん」は無し：落ちる音がそのまま消える
}
// 当たり役のとき、出目が止まる直前に音で予告する確率
const CHIN_OMEN_RATE = 0.35;
// 暗転が入る確率（役が強いほど入りやすい）
const CHIN_DARK_RATE = { zoro: 0.4, pinzoro: 0.6, god: 0.8 };
// 演出ありで役が出るとき、止まった目が転がって本当の目に変わる「どんでん返し」が入る確率（最終的な出目は投げる前に決まっていて、確率は変わらない）
const CHIN_TURN_RATE = 0.1;
// ピンゾロが出るとき、直前に「1・2・3」で止まってから3つとも転がって1になる演出の確率
const CHIN_PINZORO_TURN_RATE = 0.2;
// 先バレの縁の色（固定）
const CHIN_EDGE_COLOR = { on: "#ff2b2b" };
// 出目の結果に応じた音（演出と同じタイミング：溜め→1.5秒ごろにドン）
// 演出バリエーションの音（v=1：やや珍しい／v=2：レア）。流れは通常と同じで、1.5秒前後にドンと当たる
function sndResultAlt(ctx, t, kind, v) {
  const k = `${kind}${v}`;
  if (k === "shigoro1") {
    // 電撃：パチパチと弾ける連打＋昇る音
    sndChirps(ctx, t, 14, 0.1, 2500, 5500, 0.08);
    sndSweep(ctx, t, 300, 2600, 1.4, 0.06);
    sndNoise(ctx, t + 0.1, 1.3, { vol: 0.06, lp: 6000, hp: 1500, attack: 0.3 });
    sndImpact(ctx, t + 1.5, 1.0);
    sndCymbal(ctx, t + 1.5, 1.2, 0.25);
    sndPad(ctx, t + 1.55, [74, 78, 81], 1.4, 0.08);
    sndShine(ctx, t + 1.6, 1.6, 0.08);
  } else if (k === "shigoro2") {
    // 太鼓＋ファンファーレ
    sndToms(ctx, t, 1.5, 0.5);
    sndImpact(ctx, t + 1.5, 1.0);
    sndMelody(ctx, t + 1.5, [72, 76, 79, 84, 79, 84], 0.17, { vol: 0.09 });
    sndCymbal(ctx, t + 1.5, 1.4, 0.28);
    sndPad(ctx, t + 2.5, [72, 76, 79, 84], 1.2, 0.07);
  } else if (k === "zoro1") {
    // ドラムロール＋ブラス3連打
    sndDrumroll(ctx, t, 1.5, 0.14);
    sndRiser(ctx, t, 1.5, 0.14);
    sndStabs(ctx, t + 1.5, [48, 60, 64, 67, 72], [0, 0.2, 0.4]);
    sndImpact(ctx, t + 1.5, 1.2);
    sndBrass(ctx, t + 2.0, [48, 60, 64, 67, 72, 76], 1.4, 0.09);
    sndImpact(ctx, t + 2.0, 1.0);
    sndCymbal(ctx, t + 2.0, 1.4, 0.3);
    sndArc(ctx, t + 2.1, 4200, 500, 1.2, 0.06);
  } else if (k === "zoro2") {
    // タム回し＋ファンファーレ
    sndFill(ctx, t, 10, 0.14, 0.28);
    sndRiser(ctx, t, 1.5, 0.1);
    sndImpact(ctx, t + 1.5, 1.2);
    sndMelody(ctx, t + 1.5, [60, 64, 67, 72, null, 67, 72, 76, 79], 0.17, { vol: 0.1 });
    sndCymbal(ctx, t + 1.5, 1.2, 0.25);
    sndBrass(ctx, t + 3.0, [48, 60, 64, 67, 72], 1.2, 0.09);
    sndImpact(ctx, t + 3.0, 1.0);
    sndCymbal(ctx, t + 3.0, 1.4, 0.28);
  } else if (k === "pinzoro1") {
    // 盛り上がる→ブラス連打が上がって転調
    sndSwell(ctx, t, 1.5, 0.35);
    sndFill(ctx, t + 0.3, 10, 0.12, 0.3);
    sndStabs(ctx, t + 1.5, [60, 64, 67, 72], [0, 0.15, 0.3, 0.45]);
    sndStabs(ctx, t + 2.1, [67, 71, 74, 79], [0, 0.15, 0.3, 0.45]);
    sndImpact(ctx, t + 2.8, 1.6);
    sndPad(ctx, t + 2.8, [60, 64, 67, 72, 76], 2.2, 0.08);
    sndShine(ctx, t + 2.8, 2.0, 0.1);
    sndCymbal(ctx, t + 2.8, 1.6, 0.3);
  } else if (k === "pinzoro2") {
    // 壮大：ドラムロール＋長い旋律
    sndRiser(ctx, t, 1.6, 0.16);
    sndDrumroll(ctx, t, 1.6, 0.14);
    sndArc(ctx, t + 0.2, 4600, 450, 1.3, 0.08);
    sndArc(ctx, t + 0.5, 4000, 400, 1.1, 0.08);
    sndImpact(ctx, t + 1.6, 1.6);
    sndMelody(ctx, t + 1.6, [67, 71, 74, 79, 74, 79, 83, 86], 0.2, { vol: 0.1 });
    sndPad(ctx, t + 1.6, [43, 55, 59, 62, 67], 3.0, 0.08);
    sndShine(ctx, t + 2.4, 2.2, 0.11);
    sndCymbal(ctx, t + 1.6, 1.6, 0.3);
    sndCymbal(ctx, t + 3.2, 2.0, 0.3);
    sndImpact(ctx, t + 3.2, 1.4);
  } else if (k === "god1") {
    // 雷鳴：落雷3発
    [0.1, 0.6, 1.1].forEach((d) => {
      sndNoise(ctx, t + d, 0.7, { vol: 0.4, lp: 900, attack: 0.02 });
      sndImpact(ctx, t + d, 1.0);
    });
    sndRiser(ctx, t, 1.7, 0.18);
    sndDrone(ctx, t, 1.7, 0.18);
    sndImpact(ctx, t + 1.7, 2.0);
    sndCymbal(ctx, t + 1.7, 2.0, 0.35);
    sndFinale(ctx, t + 2.4, "god");
  } else if (k === "god2") {
    // 賛歌：和音が移ろう→長い旋律→光が降り注ぐ
    sndPad(ctx, t, [48, 52, 55], 0.9, 0.07);
    sndPad(ctx, t + 0.9, [50, 53, 57], 0.9, 0.07);
    sndSwell(ctx, t, 1.7, 0.3);
    sndDrumroll(ctx, t, 1.7, 0.14);
    sndImpact(ctx, t + 1.7, 2.0);
    sndMelody(ctx, t + 1.7, [72, 76, 79, 84, 83, 79, 84, 88], 0.24, { vol: 0.1 });
    sndPad(ctx, t + 1.7, [48, 60, 64, 67, 72, 76], 3.6, 0.09);
    sndShine(ctx, t + 1.7, 3.2, 0.13);
    sndCymbal(ctx, t + 1.7, 2.2, 0.3);
    sndCymbal(ctx, t + 3.5, 2.4, 0.3);
  } else if (k === "hifumi1") {
    // 沈むトロンボーン
    sndDrone(ctx, t, 1.5, 0.12);
    sndSweep(ctx, t + 0.2, 900, 160, 1.2, 0.06);
    sndImpact(ctx, t + 1.5, 0.8);
    [[330, 0], [294, 0.35], [262, 0.7]].forEach(([f, d]) => sndTone(ctx, t + 1.5 + d, f, 0.34, { type: "sawtooth", vol: 0.1, to: f * 0.97, lp: 1300, attack: 0.02 }));
    sndTone(ctx, t + 2.55, 247, 1.3, { type: "sawtooth", vol: 0.11, to: 110, lp: 1100, attack: 0.02 });
  } else if (k === "hifumi2") {
    // 鼓動が速まって、最後に重く沈む
    [0, 0.55, 1.0].forEach((d) => {
      sndKick(ctx, t + d, 0.55);
      sndKick(ctx, t + d + 0.16, 0.4);
    });
    sndDrone(ctx, t, 1.5, 0.1);
    sndPad(ctx, t + 0.3, [41, 42], 1.2, 0.06);
    sndImpact(ctx, t + 1.5, 1.4);
    sndBrass(ctx, t + 1.5, [36, 43, 46], 1.4, 0.08);
    sndTone(ctx, t + 1.5, 200, 1.4, { type: "sawtooth", vol: 0.1, to: 60, lp: 900 });
  } else if (k === "weak1") {
    // 煽り：パッパッパー↓
    sndDrone(ctx, t, 1.4, 0.05);
    sndKick(ctx, t + 1.5, 0.3);
    [[392, 0], [370, 0.28], [349, 0.56]].forEach(([f, d]) => sndTone(ctx, t + 1.6 + d, f, 0.26, { type: "sawtooth", vol: 0.11, to: f * 0.97, lp: 1500, attack: 0.02 }));
    sndTone(ctx, t + 2.54, 330, 1.0, { type: "sawtooth", vol: 0.11, to: 190, lp: 1300, attack: 0.02 });
    sndTone(ctx, t + 2.54, 332, 1.0, { type: "triangle", vol: 0.1, to: 191 });
  } else if (k === "weak2") {
    // ずっこけ：スライドホイッスルが落ちて、ボヨンと弾む
    sndKick(ctx, t + 1.4, 0.25);
    sndTone(ctx, t + 1.4, 1800, 0.9, { type: "sine", vol: 0.12, to: 220, attack: 0.02 });
    [0, 0.2].forEach((d) => sndTone(ctx, t + 2.4 + d, 180, 0.18, { type: "sine", vol: 0.16, to: 520 }));
    sndTone(ctx, t + 2.9, 330, 0.9, { type: "sawtooth", vol: 0.09, to: 150, lp: 1200, attack: 0.02 });
  } else {
    return false;
  }
  // レアは、通常よりずっと豪華に：直前の盛り上げ＋当たり後の長いファンファーレ・連打・光・シンバルを足す
  const hitAt = { shigoro2: 1.5, zoro2: 1.5, pinzoro2: 1.6, god2: 1.7 }[k];
  if (hitAt != null) {
    sndSwell(ctx, t, hitAt, 0.3);
    sndFill(ctx, t, Math.round(hitAt / 0.12), 0.12, 0.25);
    sndBrass(ctx, t + hitAt + 0.15, [48, 60, 64, 67, 72], 1.8, 0.075);
    sndMelody(ctx, t + hitAt + 0.1, [84, 88, 91, 96], 0.14, { vol: 0.07 });
    sndShine(ctx, t + hitAt, 3.0, 0.11);
    sndChirps(ctx, t + hitAt + 0.3, 14, 0.09, 1800, 3800, 0.075);
    sndArc(ctx, t + hitAt + 0.2, 5200, 500, 1.4, 0.07);
    sndCymbal(ctx, t + hitAt + 0.6, 1.8, 0.3);
    sndImpact(ctx, t + hitAt + 0.6, 1.4);
    // 2段目：和音が移って盛り返す
    sndPad(ctx, t + hitAt + 1.2, [62, 66, 69, 74], 1.6, 0.08);
    sndStabs(ctx, t + hitAt + 1.2, [50, 62, 66, 69, 74], [0, 0.18, 0.36]);
    sndMelody(ctx, t + hitAt + 2.2, [72, 76, 79, 84, 88, 91, 96], 0.16, { vol: 0.08 });
    sndCymbal(ctx, t + hitAt + 1.8, 1.8, 0.3);
    sndImpact(ctx, t + hitAt + 1.8, 1.5);
    // 3段目：最後に特大の和音を長く伸ばす
    sndBrass(ctx, t + hitAt + 3.3, [48, 60, 64, 67, 72, 76], 2.6, 0.085);
    sndPad(ctx, t + hitAt + 3.3, [48, 60, 64, 67, 72, 76, 79], 3.0, 0.085);
    sndImpact(ctx, t + hitAt + 3.3, 2.0);
    sndCymbal(ctx, t + hitAt + 3.3, 2.6, 0.34);
    sndShine(ctx, t + hitAt + 3.3, 3.2, 0.12);
  } else if (k === "hifumi2") {
    sndImpact(ctx, t + 2.1, 1.2);
    sndBrass(ctx, t + 2.1, [33, 40, 43], 1.6, 0.07);
    sndNoise(ctx, t + 1.5, 1.4, { vol: 0.25, lp: 700, attack: 0.02 });
  } else if (k === "weak2") {
    sndTone(ctx, t + 3.2, 1600, 0.7, { type: "sine", vol: 0.1, to: 200, attack: 0.02 });
    [0, 0.18, 0.36].forEach((d) => sndTone(ctx, t + 3.9 + d, 170, 0.16, { type: "sine", vol: 0.15, to: 500 }));
    sndNoise(ctx, t + 2.3, 0.4, { vol: 0.15, lp: 1500, attack: 0.01 });
  }
  return true;
}
// 演出バリエーションの出やすさ（%）：[通常, 珍しい, レア]
const CHIN_VAR_WEIGHTS = [60, 30, 10];
function pickChinVariant() {
  const total = CHIN_VAR_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < CHIN_VAR_WEIGHTS.length; i++) {
    r -= CHIN_VAR_WEIGHTS[i];
    if (r < 0) return i;
  }
  return 0;
}
// 画面に出す文字・バナー（バリエーションごと）
const CHIN_VAR_TEXT = {
  shigoro: ["シゴロ！", "シゴロ！", "シゴロ！！"],
  zoro: ["ゾロ目！", "ゾロ目！！", "ゾロ目！！！"],
  pinzoro: ["ピンゾロ！", "ピンゾロ！！", "ピンゾロ！！！"],
  god: ["天下無双！", "運王の極み！", "天下無双！！！"],
  hifumi: ["ヒフミ…", "ヒフミ…", "ヒフミ…"],
  weak: ["ドンマイ！", "どんまい！", "ドンマイｗｗ"],
};
const CHIN_VAR_BANNER = {
  shigoro: ["チャンス!!", "チャンスアップ!!", "激アツ寸前!!"],
  zoro: ["激アツ!!", "超激アツ!!", "確定!!"],
  pinzoro: ["超プレミア!!", "超超プレミア!!", "神プレミア!!"],
  god: ["運王!!", "運王!!!", "運王確定!!"],
  hifumi: ["ヤバい…", "ガーン…", "絶望…"],
  weak: ["しょぼい…", "どんまい〜", "ずっこけ…"],
};
function sndResult(kind, tone, v = 0) {
  const ctx = sndCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  if (v > 0 && kind && sndResultAlt(ctx, t, kind, v)) return;
  if (kind === "hifumi") {
    // ハズレ：低くうなる→沈むインパクト
    sndDrone(ctx, t, 1.5, 0.12);
    sndSweep(ctx, t + 0.2, 900, 160, 1.2, 0.06);
    sndImpact(ctx, t + 1.5, 0.8);
    sndBrass(ctx, t + 1.5, [43, 46, 50], 1.0, 0.07);
    sndTone(ctx, t + 1.5, 330, 1.2, { type: "sawtooth", vol: 0.1, to: 100, lp: 1200 });
  } else if (kind === "weak") {
    // 超ヒフミ：ヒフミと同じ流れ（唸り→1.5秒でドン）だが全部しょぼく、最後はトロンボーンがへたる
    sndDrone(ctx, t, 1.5, 0.07);
    sndSweep(ctx, t + 0.2, 700, 200, 1.2, 0.04);
    sndKick(ctx, t + 1.5, 0.3);
    sndBrass(ctx, t + 1.5, [48, 52], 0.5, 0.04);
    [[392, 0], [370, 0.3], [349, 0.6]].forEach(([f, d]) => sndTone(ctx, t + 1.65 + d, f, 0.28, { type: "sawtooth", vol: 0.1, to: f * 0.97, lp: 1400, attack: 0.02 }));
    sndTone(ctx, t + 2.55, 330, 1.1, { type: "sawtooth", vol: 0.1, to: 170, lp: 1200, attack: 0.02 });
    sndTone(ctx, t + 2.55, 332, 1.1, { type: "triangle", vol: 0.09, to: 171 });
  } else if (kind === "shigoro") {
    // チャンス：落ちる光のスイープ→連打→和音
    sndArc(ctx, t + 0.1, 4000, 600, 1.2, 0.08);
    sndArc(ctx, t + 0.4, 2400, 400, 1.0, 0.07);
    sndTone(ctx, t, 4700, 1.4, { type: "sine", vol: 0.05, attack: 0.05 });
    sndDrone(ctx, t, 1.5, 0.1);
    sndImpact(ctx, t + 1.5, 0.9);
    sndChirps(ctx, t + 1.5, 8, 0.11, 1500, 2500, 0.07);
    sndFinale(ctx, t + 2.45, "shigoro");
  } else if (kind === "zoro") {
    // 激アツ：スイープの重ね→高速連打→和音
    [0, 0.15, 0.35, 0.55].forEach((d, k) => sndArc(ctx, t + d, 4200 - k * 500, 500, 1.25 - d * 0.5, 0.08));
    sndArc(ctx, t + 0.9, 600, 6000, 0.5, 0.06);
    sndTone(ctx, t, 4700, 1.5, { type: "sine", vol: 0.06, attack: 0.05 });
    sndDrone(ctx, t, 1.6, 0.12);
    sndImpact(ctx, t + 1.5, 1.2);
    sndChirps(ctx, t + 1.5, 12, 0.11, 1500, 2600, 0.08);
    sndDrone(ctx, t + 1.6, 1.4, 0.14);
    sndFinale(ctx, t + 2.85, "zoro");
  } else if (kind === "pinzoro") {
    // 超プレミア：重なる大量のスイープ→連打を2段→強い和音
    [0, 0.1, 0.25, 0.4, 0.55, 0.7].forEach((d, k) => sndArc(ctx, t + d, 4600 - k * 450, 450, 1.3 - d * 0.5, 0.085));
    sndArc(ctx, t + 0.8, 500, 6500, 0.6, 0.06);
    sndTone(ctx, t, 4700, 1.5, { type: "sine", vol: 0.07, attack: 0.05 });
    sndDrone(ctx, t, 1.6, 0.14);
    sndImpact(ctx, t + 1.5, 1.5);
    sndChirps(ctx, t + 1.5, 12, 0.11, 1500, 2600, 0.085);
    sndChirps(ctx, t + 2.85, 8, 0.09, 1800, 3000, 0.085);
    sndDrone(ctx, t + 1.6, 2.2, 0.16);
    sndFinale(ctx, t + 3.55, "pinzoro");
  } else if (kind === "god") {
    // 天下無双：最大のスイープ群→連打を3段→和音を重ねて長く伸ばす
    [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].forEach((d, k) => sndArc(ctx, t + d, 5000 - k * 450, 400, 1.35 - d * 0.5, 0.09));
    sndArc(ctx, t + 0.7, 500, 7000, 0.7, 0.07);
    sndTone(ctx, t, 4700, 1.6, { type: "sine", vol: 0.08, attack: 0.05 });
    sndDrone(ctx, t, 1.7, 0.16);
    sndImpact(ctx, t + 1.6, 1.8);
    sndChirps(ctx, t + 1.6, 14, 0.1, 1500, 2700, 0.09);
    sndChirps(ctx, t + 3.0, 10, 0.09, 1800, 3200, 0.09);
    sndChirps(ctx, t + 3.9, 8, 0.07, 2200, 3800, 0.09);
    sndDrone(ctx, t + 1.7, 3.6, 0.18);
    [2.4, 3.0, 3.9].forEach((d) => sndImpact(ctx, t + d, 1.2));
    sndFinale(ctx, t + 4.7, "god");
  } else if (tone === "pair") {
    // ワンペア：短いドン＋ブラスの2音（ピュンと落ちる音は無し）
    sndImpact(ctx, t, 0.55);
    sndBrass(ctx, t, [48, 55], 0.35, 0.07);
    sndBrass(ctx, t + 0.18, [52, 59], 0.5, 0.07);
  } else if (tone === "great") {
    sndImpact(ctx, t, 0.4);
  } else if (tone === "bad") {
    sndTone(ctx, t, 220, 0.3, { type: "sawtooth", vol: 0.12, to: 150, lp: 700 });
    sndTone(ctx, t + 0.3, 165, 0.5, { type: "sawtooth", vol: 0.12, to: 90, lp: 600 });
  }
}
function chinPanelAvail(full) {
  const w = typeof window !== "undefined" ? window.innerWidth : 390;
  const h = typeof window !== "undefined" ? window.innerHeight : 800;
  if (full) return { W: w - 24 - 24, H: Math.max(260, h - 300) };
  return { W: Math.min(w, 560) - 32 - 24, H: Math.max(260, h - 340) }; // 上の集計画面タブを隠しているぶん広く使う
}
function chinDieSize(count, full) {
  const base0 = count === 1 ? 120 : count === 2 ? 100 : count === 3 ? 86 : count === 4 ? 76 : count <= 6 ? 66 : count <= 8 ? 56 : 50;
  const base = full ? Math.round(base0 * 1.6) : base0;
  const { W, H } = chinPanelAvail(full);
  for (let sz = base; sz > 26; sz -= 2) {
    const perRow = Math.max(1, Math.floor((W + sz * 0.3) / (sz * 1.3)));
    const rows = Math.ceil(count / perRow);
    const need = sz * (2.4 + rows + 0.3 * (rows - 1)) + 18;
    if (need <= H) return sz;
  }
  return 26;
}

// 出目の良し悪し（演出用）
function chinTone(count, dice) {
  if (count === 3) {
    const r = judgeChinchiro(dice);
    if (r.kind === "pinzoro" || r.kind === "zoro" || r.kind === "456") return "great";
    if (r.kind === "123" || r.kind === "none") return "bad";
  }
  if (count === 4) {
    const l = judgeChinchiro4(dice).label;
    if (/^(ピンゾロ|.のゾロ目|シゴロ)/.test(l)) return "great";
    if (/^(ヒフミ|目なし)/.test(l)) return "bad";
    if (/^ペア/.test(l)) return "pair";
  }
  return "normal";
}

// 近くのご飯屋さん検索（OpenStreetMap の Overpass API。無料・キー不要）
const FOOD_CUISINE_JA = {
  ramen: "ラーメン", noodle: "麺類", udon: "うどん", soba: "そば", japanese: "和食", sushi: "寿司",
  chinese: "中華", korean: "韓国料理", italian: "イタリアン", pizza: "ピザ", burger: "ハンバーガー",
  curry: "カレー", donburi: "丼", chicken: "チキン", steak_house: "ステーキ", seafood: "海鮮",
  coffee_shop: "カフェ", cafe: "カフェ", yakiniku: "焼肉", izakaya: "居酒屋", thai: "タイ料理",
  indian: "インド料理", french: "フランス料理", sandwich: "サンドイッチ", bakery: "ベーカリー",
  okonomiyaki: "お好み焼き", tempura: "天ぷら", tonkatsu: "とんかつ", gyudon: "牛丼", regional: "郷土料理",
};
const FOOD_AMENITY_JA = { restaurant: "レストラン", fast_food: "ファストフード", cafe: "カフェ", food_court: "フードコート" };
function foodDistanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const RESULTS = {
  win: { label: "勝ち", short: "○", color: "#b5432e", bg: "#f7ece7" },
  lose: { label: "負け", short: "●", color: "#33475b", bg: "#eef1f4" },
  draw: { label: "分け", short: "△", color: "#8a7a5c", bg: "#f5f1e6" },
};
// 2026-12-20：「デュエル」配色では、勝ちを水色・負けを赤にして暗い地でも見えるようにする
const GAME_RESULT = { win: ["#5ec8ff", "rgba(94,200,255,.14)"], lose: ["#e0614b", "rgba(224,97,75,.16)"], draw: ["#9aa6c7", "rgba(154,166,199,.14)"] };
function rCol(r) {
  return GAME_THEME && GAME_RESULT[r] ? GAME_RESULT[r][0] : (RESULTS[r] || RESULTS.draw).color;
}
function rBg(r) {
  return GAME_THEME && GAME_RESULT[r] ? GAME_RESULT[r][1] : (RESULTS[r] || RESULTS.draw).bg;
}

const TURN_ORDERS = {
  first: { label: "先手", short: "先" },
  second: { label: "後手", short: "後" },
};

const STORAGE_KEY = "matches";
const VS_TOURNAMENT = "通信対戦";
const PHOTOS_KEY = "tournament_photos";
const POINTS_KEY = "tournament_points";
const SUGGESTIONS_KEY = "carried_suggestions";
const FORECAST_SNAPSHOTS_KEY = "forecast_snapshots";
const PERIOD_OVERRIDES_KEY = "period_overrides";
const LAST_BACKUP_KEY = "dmlog_last_backup";
const REMEMBER_EXPORT_PW_KEY = "dmlog_export_pw";
const DECK_PROFILES_KEY = "opponent_deck_profiles";
const LINKS_KEY = "saved_links";
const DECK_LISTS_KEY = "deck_lists";
const CUSTOM_TABS_KEY = "custom_tabs";
const BOARDS_META_KEY = "boards_meta";
const EXTERNAL_META_KEY = "external_meta_shares";
const EXTERNAL_MATCHUPS_KEY = "external_matchups";
const DEFAULT_BOARD_ID = "default";
const UNASSIGNED = "大会外";

// the default board keeps using the original unsuffixed keys for backward compatibility;
// any additional board gets its own suffixed keys
function keyFor(base, boardId) {
  return boardId === DEFAULT_BOARD_ID ? base : `${base}_${boardId}`;
}

function makeRound() {
  return {
    id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    opponent: "",
    opponentDeck: "",
    turnOrder: null,
    result: "win",
  };
}

// 大会ごとのプロモ獲得枚数。手入力した枚数があればそれを使い、なければ自動判定
// （1位=優勝プロモ1枚、121pt以上かつ8位以内=ベスト8プロモ1枚。優勝した大会はベスト8プロモを重ねて数えない）。
// 以前のチェックボックス方式(旧データ)の値もそのまま読めるようにしている
function promoCountsOf(e) {
  const legacy = (flag, auto) => (flag != null ? (flag ? 1 : 0) : auto);
  const winnerAuto = e.rank === 1 ? 1 : 0;
  const winner = e.winnerPromoCount != null ? e.winnerPromoCount : legacy(e.winnerPromoFlag, winnerAuto);
  const best8Auto = winner > 0 ? 0 : e.points >= 121 && e.rank != null && e.rank <= 8 ? 1 : 0;
  const best8 = e.best8PromoCount != null ? e.best8PromoCount : legacy(e.best8PromoFlag, best8Auto);
  return { winner, best8 };
}

// 入力欄に出す初期値。手入力済みなら数字、自動のままなら空欄
function promoInitial(entry, kind) {
  if (!entry) return "";
  const count = kind === "winner" ? entry.winnerPromoCount : entry.best8PromoCount;
  if (count != null) return String(count);
  const flag = kind === "winner" ? entry.winnerPromoFlag : entry.best8PromoFlag;
  if (flag != null) return flag ? "1" : "0";
  return "";
}

function calcRecord(list) {
  const win = list.filter((m) => m.result === "win").length;
  const lose = list.filter((m) => m.result === "lose").length;
  const draw = list.filter((m) => m.result === "draw").length;
  const decisive = win + lose;
  const rate = decisive > 0 ? (win / decisive) * 100 : 0;
  return { win, lose, draw, total: list.length, rate };
}

function formatBytes(n) {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)}KB`;
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

// ---- 大会ポイントの自動計算 ----
// 基礎ポイント（個人戦）: 順位の範囲ごと
const BASE_POINTS = [
  { from: 1, to: 1, points: 1000 },
  { from: 2, to: 2, points: 500 },
  { from: 3, to: 4, points: 250 },
  { from: 5, to: 8, points: 150 },
  { from: 9, to: 16, points: 100 },
  { from: 17, to: 32, points: 50 },
  { from: 33, to: 64, points: 30 },
  { from: 65, to: 128, points: 20 },
  { from: 129, to: 256, points: 10 },
];

// 参加人数 → ポイント獲得者（上位N名）と倍率
const PARTICIPANT_TIERS = (() => {
  const round1 = (x) => Math.round(x * 10) / 10;
  const t = [
    { min: 25, max: 29, topN: 16, mult: 0.4 },
    { min: 30, max: 39, topN: 16, mult: 0.6 },
    { min: 40, max: 49, topN: 16, mult: 0.8 },
  ];
  for (let min = 50; min <= 90; min += 10)
    t.push({ min, max: min + 9, topN: 32, mult: round1(1 + (min - 50) * 0.02) });
  for (let min = 100; min <= 190; min += 10)
    t.push({ min, max: min + 9, topN: 64, mult: round1(2 + (min - 100) * 0.02) });
  for (let min = 200; min <= 390; min += 10)
    t.push({ min, max: min + 9, topN: 128, mult: round1(4 + (min - 200) * 0.01) });
  for (let min = 400; min <= 490; min += 10)
    t.push({ min, max: min + 9, topN: 256, mult: round1(6 + (min - 400) * 0.01) });
  t.push({ min: 500, max: Infinity, topN: 256, mult: 7 });
  return t;
})();

// 参加人数と順位から反映ポイントを計算する。
//   反映ポイント = 基礎ポイント × 参加人数ごとの倍率 ×（ジャッジボーナスがあれば 1.2）
// 小数点以下は切り捨て。入力が足りない場合は null、対象外の場合は { ok:false, reason } を返す。
const JUDGE_BONUS_RATE = 1.2;

function calcTournamentPoints(participantsRaw, rankRaw, judgeBonus = false) {
  if (participantsRaw === "" || rankRaw === "" || participantsRaw == null || rankRaw == null) {
    return null;
  }
  const participants = Math.floor(Number(participantsRaw));
  const rank = Math.floor(Number(rankRaw));
  if (!Number.isFinite(participants) || !Number.isFinite(rank) || participants <= 0 || rank < 1) {
    return null;
  }
  const tier = PARTICIPANT_TIERS.find((t) => participants >= t.min && participants <= t.max);
  if (!tier) return { ok: false, reason: "参加人数25人未満はポイント対象外です" };
  const baseRow = BASE_POINTS.find((r) => rank >= r.from && rank <= r.to);
  if (!baseRow || rank > tier.topN) {
    return {
      ok: true,
      points: 0,
      base: 0,
      multiplier: tier.mult,
      judgeBonus: !!judgeBonus,
      topN: tier.topN,
      outOfRange: true,
    };
  }
  // 倍率(0.1刻み)を10倍、ジャッジボーナス(1.2)を12/10として整数のまま計算し、最後に切り捨てる。
  // 浮動小数点の誤差で1ずれるのを防ぐため。
  const multTenths = Math.round(tier.mult * 10);
  const bonusTenths = judgeBonus ? Math.round(JUDGE_BONUS_RATE * 10) : 10;
  return {
    ok: true,
    points: Math.floor((baseRow.points * multTenths * bonusTenths) / 100),
    base: baseRow.points,
    multiplier: tier.mult,
    judgeBonus: !!judgeBonus,
    topN: tier.topN,
  };
}

// 参加人数から、順位ごとのポイントを全部まとめる（設定の「ポイント計算」用）
//   返り値：null（入力なし）／{ ok:false, reason }／{ ok:true, topN, multiplier, rows:[{ label, points }] }
function tournamentPointTable(participantsRaw, judgeBonus) {
  if (participantsRaw === "" || participantsRaw == null) return null;
  const participants = Math.floor(Number(participantsRaw));
  if (!Number.isFinite(participants) || participants <= 0) return null;
  const tier = PARTICIPANT_TIERS.find((t) => participants >= t.min && participants <= t.max);
  if (!tier) return { ok: false, reason: "参加人数25人未満はポイント対象外です" };
  const rows = BASE_POINTS.filter((r) => r.from <= tier.topN && r.from <= participants).map((r) => {
    const to = Math.min(r.to, tier.topN, participants);
    const res = calcTournamentPoints(participants, r.from, judgeBonus);
    return { label: r.from === to ? `${r.from}位` : `${r.from}〜${to}位`, base: r.points, points: res && res.ok ? res.points : 0 };
  });
  return { ok: true, topN: tier.topN, multiplier: tier.mult, rows };
}

// 計算結果を画面に出す説明文にする
function describeAutoPoints(r) {
  if (!r) return null;
  if (!r.ok) return r.reason;
  if (r.outOfRange) return `参加人数に対して上位${r.topN}名までがポイント対象です（この順位は0pt）`;
  const bonus = r.judgeBonus ? ` × ジャッジボーナス${JUDGE_BONUS_RATE}` : "";
  return `基礎${r.base} × 倍率${r.multiplier}${bonus} = ${r.points}pt（上位${r.topN}名が対象・小数点以下切り捨て）`;
}

// builds unordered-pair win/lose/draw (+ turn-order) tallies from actual recorded matches only
function buildMatchupPairMap(matches) {
  const withBoth = (matches || []).filter(
    (m) => (m.myDeck || "").trim() && (m.opponentDeck || "").trim()
  );
  const pairMap = {};
  withBoth.forEach((m) => {
    const my = m.myDeck.trim();
    const opp = m.opponentDeck.trim();
    if (my === opp) return; // mirror matchup, not meaningful for advantage analysis
    const [a, b] = [my, opp].sort();
    const key = `${a}||${b}`;
    if (!pairMap[key]) {
      pairMap[key] = {
        a,
        b,
        aWin: 0,
        aLose: 0,
        draw: 0,
        aFirstWin: 0,
        aFirstLose: 0,
        aSecondWin: 0,
        aSecondLose: 0,
      };
    }
    const p = pairMap[key];
    const fromAPerspective = my === a;
    const isDraw = m.result === "draw";
    const aWon = !isDraw && (m.result === "win") === fromAPerspective;
    if (isDraw) p.draw++;
    else if (aWon) p.aWin++;
    else p.aLose++;

    if (!isDraw && (m.turnOrder === "first" || m.turnOrder === "second")) {
      const aTurn = fromAPerspective
        ? m.turnOrder
        : m.turnOrder === "first"
        ? "second"
        : "first";
      if (aTurn === "first") {
        if (aWon) p.aFirstWin++;
        else p.aFirstLose++;
      } else {
        if (aWon) p.aSecondWin++;
        else p.aSecondLose++;
      }
    }
  });
  return pairMap;
}

// mutates pairMap in place, blending in externally imported/entered deck-vs-deck records
// (no turn-order data assumed for these)
function addExternalMatchupsToPairMap(pairMap, externalMatchups) {
  (externalMatchups || []).forEach((e) => {
    const my = (e.myDeck || "").trim();
    const opp = (e.opponentDeck || "").trim();
    if (!my || !opp || my === opp) return;
    const win = Number(e.win) || 0;
    const lose = Number(e.lose) || 0;
    const draw = Number(e.draw) || 0;
    if (win + lose + draw <= 0) return;
    const [a, b] = [my, opp].sort();
    const key = `${a}||${b}`;
    if (!pairMap[key]) {
      pairMap[key] = {
        a,
        b,
        aWin: 0,
        aLose: 0,
        draw: 0,
        aFirstWin: 0,
        aFirstLose: 0,
        aSecondWin: 0,
        aSecondLose: 0,
      };
    }
    const p = pairMap[key];
    const fromAPerspective = my === a;
    p.draw += draw;
    p.aWin += fromAPerspective ? win : lose;
    p.aLose += fromAPerspective ? lose : win;
  });
  return pairMap;
}

// turns a pairMap into the per-my-deck breakdown shape used throughout the app
function finalizeMatchupPairMap(pairMap) {
  const rateOf = (win, lose) => {
    const decisive = win + lose;
    return decisive > 0 ? (win / decisive) * 100 : null;
  };

  const byMyDeck = {};
  Object.values(pairMap).forEach((p) => {
    const { a, b, aWin, aLose, draw, aFirstWin, aFirstLose, aSecondWin, aSecondLose } = p;
    const total = aWin + aLose + draw;
    const decisive = aWin + aLose;
    const aRate = decisive > 0 ? (aWin / decisive) * 100 : 0;
    const bRate = decisive > 0 ? (aLose / decisive) * 100 : 0;

    const aFirstRate = rateOf(aFirstWin, aFirstLose);
    const aSecondRate = rateOf(aSecondWin, aSecondLose);
    // B's "first" instances are the same games where A was "second", and vice versa
    const bFirstRate = rateOf(aSecondLose, aSecondWin);
    const bSecondRate = rateOf(aFirstLose, aFirstWin);

    if (!byMyDeck[a]) byMyDeck[a] = [];
    byMyDeck[a].push({
      opponentDeck: b,
      win: aWin,
      lose: aLose,
      draw,
      total,
      rate: aRate,
      firstRate: aFirstRate,
      secondRate: aSecondRate,
      firstN: (aFirstWin || 0) + (aFirstLose || 0),
      secondN: (aSecondWin || 0) + (aSecondLose || 0),
    });
    if (!byMyDeck[b]) byMyDeck[b] = [];
    byMyDeck[b].push({
      opponentDeck: a,
      win: aLose,
      lose: aWin,
      draw,
      total,
      rate: bRate,
      firstRate: bFirstRate,
      secondRate: bSecondRate,
      firstN: (aSecondWin || 0) + (aSecondLose || 0),
      secondN: (aFirstWin || 0) + (aFirstLose || 0),
    });
  });

  return Object.entries(byMyDeck)
    .map(([myDeckName, rows]) => {
      const sorted = [...rows].sort((x, y) => y.rate - x.rate);
      const win = rows.reduce((s, r) => s + r.win, 0);
      const lose = rows.reduce((s, r) => s + r.lose, 0);
      const draw = rows.reduce((s, r) => s + r.draw, 0);
      const total = win + lose + draw;
      const decisive = win + lose;
      return {
        myDeck: myDeckName,
        rows: sorted,
        win,
        lose,
        draw,
        total,
        rate: decisive > 0 ? (win / decisive) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);
}

// draws an already-loaded image onto a canvas at maxDim (longest side) and encodes it as
// compressed image data. WebP is preferred since it's meaningfully smaller than JPEG at the
// same visual quality; canvases that can't encode WebP silently fall back to PNG (which is
// larger, not smaller), so that case is detected and JPEG is used explicitly instead.
function drawToCompressedDataUrl(img, maxDim, quality) {
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round(height * (maxDim / width));
      width = maxDim;
    } else {
      width = Math.round(width * (maxDim / height));
      height = maxDim;
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);

  const webp = canvas.toDataURL("image/webp", quality);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", quality);
}

// all distinct values ever entered for a field, most-frequently-used first
// ---- 他のタブから引き継いだサジェスト ----
// タブを複製するとき、記録は引き継がず「入力時の候補（名前→使用回数）」だけを新しいタブにコピーする。
// 候補 = 引き継いだ使用回数 + このタブの記録から数えた使用回数（多い順）。
const SUGGESTION_FIELDS = ["opponent", "myDeck", "opponentDeck", "tournament"];
const EMPTY_SUGGESTIONS = { opponent: {}, myDeck: {}, opponentDeck: {}, tournament: {} };
// 書き出し・読み込みで引き継ぐ、端末に置いているほかのデータ（CPU対戦の記録・CPU用のデッキ・一人回しの設定・合言葉・カードのよく使う順・絵柄など）
const LOCAL_EXTRA_KEYS = ["dmlog_fmt_reclass", "dmlog_cpu_prof", "dmlog_cpu_deck", "dmlog_cpu_chat", "dmlog_cpu_deckinfo", "dmlog_cpu_games", "dmlog_cpu_princ", "dmlog_cpu_nick", "dmlog_cpu_dplan", "dmlog_solo_opt", "dmlog_vs_passes", "dmlog_card_usage", "dmlog_card_art", "dmlog_theme", "dmlog_cpu_mydeck", "dmlog_deck_sort", "dmlog_deck_vers", "dmlog_deck_layout", "dmlog_deck_image_layout", "dmlog_loops", "dmlog_cpu_rl", "dmlog_cpu_rl_opt", "dmlog_build_learn", "dmlog_build_teach", "dmlog_deck_trash", "dmlog_deck_pins", "dmlog_build_owned", "dmlog_cpu_first"]; // CPUと構築する：直しの記録・持っているカード // 担当 cpurl：CPUのAIのモデル（まとめは学習した対戦の多いほう）とその設定（この端末のまま） // 担当 cpureset：CPU対戦の先攻・後攻（設定なので読み込みはこの端末のまま） // 担当 loop2：保存したループ // 担当 ui7：前にCPU対戦で使ったデッキ・デッキの並べ方も
const readLocalExtras = () => {
  const out = {};
  LOCAL_EXTRA_KEYS.forEach((k) => {
    try {
      const v = window.localStorage.getItem(k);
      if (v != null) out[k] = v;
    } catch {
      // ignore
    }
  });
  return out;
};
LOCAL_EXTRA_KEYS.push("dmlog_entry_names", "dmlog_memo_names", "dmlog_rank_skip"); // 12-27：メモの取り込み（登録名・覚えた書き方・飛ばした大会）
// 読み込み：CPUの記録は、記録ごとに多い方（行数）を残してまぜる。ほかは読み込んだもので置きかえる
// merge（「いまのデータにまとめる」）のとき：CPUの記録はプレーの数を足す（cpu.js の mergeCpuProfiles）。
// 試合のまとめ・デッキの理解・考え方の直し・チャット・よく使う順・絵柄・合言葉は両方を残す（importMerge.js の mergeLocalExtra。担当 ui7）。設定はこの端末にないときだけ入れる
// 戻り値 { n: 戻したものの数, cpu: CPUの記録をまとめた結果 }
const writeLocalExtras = (ex, merge = false, mergeCpuProfiles = null, mergeDeckInfo = null) => {
  const out = { n: 0, cpu: null };
  if (!ex || typeof ex !== "object") return out;
  LOCAL_EXTRA_KEYS.forEach((k) => {
    if (typeof ex[k] !== "string") return;
    try {
      let v = ex[k];
      if (merge && k === "dmlog_cpu_prof" && mergeCpuProfiles) {
        out.cpu = mergeCpuProfiles(JSON.parse(v) || {});
        out.n++;
        return;
      }
      if (merge && k !== "dmlog_cpu_prof") {
        // 担当 ui7
        const cur = window.localStorage.getItem(k);
        const nv = mergeLocalExtra(k, cur, v, { mergeDeckInfo });
        if (nv !== cur && nv != null) {
          window.localStorage.setItem(k, nv);
          out.n++;
        }
        return;
      }
      if (k === "dmlog_cpu_prof") {
        const cur = JSON.parse(window.localStorage.getItem(k) || "{}") || {};
        const inc = JSON.parse(v) || {};
        Object.entries(inc).forEach(([name, pr]) => {
          if (!cur[name] || ((pr && pr.lines) || 0) >= ((cur[name] && cur[name].lines) || 0)) cur[name] = pr;
        });
        v = JSON.stringify(cur);
      } else if (k === "dmlog_cpu_chat") {
        const cur = JSON.parse(window.localStorage.getItem(k) || "[]") || [];
        const inc = JSON.parse(v) || [];
        v = JSON.stringify(mergeChat(cur, inc)); // 時間の順（担当 ui7）
      }
      window.localStorage.setItem(k, v);
      out.n++;
    } catch {
      // ignore
    }
  });
  return out;
};

function mergedSuggestionCounts(matches, carried, field) {
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const counts = {};
  const base = (carried && carried[field]) || {};
  Object.keys(base).forEach((k) => {
    counts[k] = Number(base[k]) || 0;
  });
  (matches || []).forEach((m) => {
    const v = (m[field] || "").trim();
    if (v) counts[v] = (has(counts, v) ? counts[v] : 0) + 1;
  });
  return counts;
}

function mergedSuggestionNames(matches, carried, field) {
  return Object.entries(mergedSuggestionCounts(matches, carried, field))
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);
}

function frequencySortedNames(matches, field) {
  const counts = {};
  (matches || []).forEach((m) => {
    const v = (m[field] || "").trim();
    if (v) counts[v] = (counts[v] || 0) + 1;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);
}

// while typing, narrow the frequency-ranked list down to names containing the query;
// with no query, just show the top of the frequency ranking
function filterNames(allNames, query, limit = 8) {
  const q = (query || "").trim();
  const list = q ? allNames.filter((n) => n.includes(q)) : allNames;
  return list.slice(0, limit);
}

function todayInputValue() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function toDateInputValue(iso) {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

// same tournament name on a different date is a different event
function tournamentSessionKey(name, dateInputValue) {
  return `${(name || "").trim() || UNASSIGNED}__${dateInputValue}`;
}

// minimal CSV helpers: no quoted-comma support, which is fine since deck names
// in this app don't contain commas in practice
function toCSV(headers, rows) {
  const escapeCell = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escapeCell).join(",")];
  rows.forEach((row) => lines.push(row.map(escapeCell).join(",")));
  return lines.join("\n");
}

function parseCSV(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.replace(/^"|"$/g, "").trim()));
}

function downloadTextFile(text, filename, mime = "text/csv;charset=utf-8") {
  const blob = new Blob(["\uFEFF" + text], { type: mime });
  const link = document.createElement("a");
  link.download = filename;
  link.href = URL.createObjectURL(blob);
  link.click();
}

function getWeekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getWeekKey(dateStr) {
  return toDateInputValue(getWeekStart(new Date(dateStr)).toISOString());
}

// 週ごとの相手デッキ件数を作る。自分の記録は1戦=1件、外部の使用率データは割合を擬似的な20件に直して合算する
function buildWeeklyCounts(matches, externalMeta) {
  const EXT_N = 20;
  const weeks = {};
  const add = (wk, deck, c) => {
    if (!weeks[wk]) weeks[wk] = { n: 0, counts: {} };
    weeks[wk].counts[deck] = (weeks[wk].counts[deck] || 0) + c;
    weeks[wk].n += c;
  };
  (matches || []).forEach((m) => {
    const deck = (m.opponentDeck || "").trim();
    if (!deck) return;
    add(getWeekKey(m.date), deck, 1);
  });
  const extTotals = {};
  (externalMeta || []).forEach((e) => {
    extTotals[e.weekKey] = (extTotals[e.weekKey] || 0) + e.percentage;
  });
  (externalMeta || []).forEach((e) => {
    const tot = extTotals[e.weekKey] || 100;
    add(e.weekKey, e.deckType, (e.percentage / tot) * EXT_N);
  });
  return weeks;
}

// 使用率のグラフ（取りこんだ使用率）がない時だけの予想。グラフがある時は src/metaForecast.js。
// 週ごとの相手デッキ割合に対し、直近の週ほど重く見た「水準」に、週ごとの増減の勢い(傾き)を上限つきで足して予想する。
// 記録のない週があっても、最後に記録がある週からの空白の長さを加味して(勢いを延ばしすぎず)計算する。
function forecastMetaShares(matches, externalMeta, targetWeekKey) {
  const DECAY = 0.6; // 1週古くなるごとの重み
  const WINDOW = 12; // 目標週からさかのぼって使う週数
  const MS_WEEK = 7 * 24 * 60 * 60 * 1000;
  const weeks = buildWeeklyCounts(matches, externalMeta);

  const target = new Date(targetWeekKey + "T00:00:00").getTime();
  const idxOf = (k) => Math.round((new Date(k + "T00:00:00").getTime() - target) / MS_WEEK);
  const keys = Object.keys(weeks)
    .filter((k) => idxOf(k) <= 0 && idxOf(k) > -WINDOW)
    .sort();
  if (keys.length === 0) return null;

  const pts = keys.map((k) => {
    const t = idxOf(k);
    const n = weeks[k].n;
    const share = {};
    Object.keys(weeks[k].counts).forEach((d) => {
      share[d] = weeks[k].counts[d] / n;
    });
    return { k, t, n, share, w: Math.pow(DECAY, -t) * Math.min(n, 30) };
  });
  const sumW = pts.reduce((a, p) => a + p.w, 0);
  const tc = pts.reduce((a, p) => a + p.w * p.t, 0) / sumW;
  const sxx = pts.reduce((a, p) => a + p.w * (p.t - tc) * (p.t - tc), 0);
  const horizon = Math.max(0, -tc);
  const decks = Array.from(new Set(pts.flatMap((p) => Object.keys(p.share))));
  const lastPt = pts[pts.length - 1];

  const raw = decks.map((d) => {
    const mean = pts.reduce((a, p) => a + p.w * (p.share[d] || 0), 0) / sumW;
    let slope = 0;
    if (pts.length >= 3 && sxx > 0) {
      slope =
        pts.reduce((a, p) => a + p.w * (p.t - tc) * ((p.share[d] || 0) - mean), 0) / sxx;
    }
    // 勢いの延ばしすぎを防ぐ：延長は最大2週分・半分に割り引き、変化量は±15ptまで
    const adj = Math.max(-0.15, Math.min(0.15, 0.5 * slope * Math.min(horizon, 2)));
    const pred = Math.max(0, mean + adj);
    return { name: d, pred, last: lastPt.share[d] || 0, slope };
  });
  const sumPred = raw.reduce((a, r) => a + r.pred, 0) || 1;
  const rows = raw
    .map((r) => ({
      name: r.name,
      predicted: (r.pred / sumPred) * 100,
      last: r.last * 100,
      change: r.slope * 100,
    }))
    .sort((a, b) => b.predicted - a.predicted);

  const totalN = pts.reduce((a, p) => a + p.n, 0);
  const gapWeeks = -lastPt.t;
  let confidence = "中";
  if (pts.length < 2 || totalN < 10 || gapWeeks >= 3) confidence = "低";
  else if (pts.length >= 4 && totalN >= 40 && gapWeeks <= 1) confidence = "高";
  return { rows, weeksUsed: pts.length, totalN: Math.round(totalN), gapWeeks, lastWeekKey: lastPt.k, confidence };
}

// デッキ名の表記ゆれ判定用：全角半角・大文字小文字・空白や記号を無視して比べる
function normDeckName(n) {
  return (n || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･\-_/＆&+＋()（）]/g, "");
}

function deckNameSimilarity(a, b) {
  const na = normDeckName(a);
  const nb = normDeckName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (Math.min(na.length, nb.length) >= 3 && (na.includes(nb) || nb.includes(na))) return 0.8;
  if (na.length < 2 || nb.length < 2) return 0;
  const grams = (t) => {
    const m = {};
    for (let i = 0; i < t.length - 1; i++) {
      const g = t.slice(i, i + 2);
      m[g] = (m[g] || 0) + 1;
    }
    return m;
  };
  const ga = grams(na);
  const gb = grams(nb);
  let common = 0;
  Object.keys(ga).forEach((g) => {
    if (gb[g]) common += Math.min(ga[g], gb[g]);
  });
  return (2 * common) / (na.length - 1 + (nb.length - 1));
}

function formatWeekLabel(weekKey) {
  const start = new Date(weekKey + "T00:00:00");
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${start.getMonth() + 1}/${start.getDate()}〜${end.getMonth() + 1}/${end.getDate()}`;
}

// points are aggregated in two seasons per year: Apr 1 - Sep 30, and Oct 1 - Mar 31
function readPeriodHide() {
  try { return localStorage.getItem("dmlog_period_hide"); } catch (e) { return null; }
}
function getPeriodKey(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const y = d.getFullYear();
  const m = d.getMonth() + 1; // 1-12
  if (m >= 4 && m <= 9) return `${y}-04`;
  if (m >= 10) return `${y}-10`;
  return `${y - 1}-10`; // Jan-Mar belongs to the previous October's season
}

function formatPeriodLabel(periodKey) {
  const [yStr, mStr] = periodKey.split("-");
  const y = Number(yStr);
  return mStr === "04" ? `${y}年4月〜9月` : `${y}年10月〜${y + 1}年3月`;
}

const PIE_COLORS = ["#b5432e", "#33475b", "#8a7a5c", "#c9a35a", "#6b8f71", "#8f6b8f", "#c98a6b", "#5a8fa3"];

// password-based encryption for backup files (AES-GCM, key derived via PBKDF2)
function bufToBase64(buf) {
  let binary = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToBuf(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
async function deriveKey(password, saltBytes) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations: 150000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}
async function encryptJSON(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(JSON.stringify(obj))
  );
  return {
    encrypted: true,
    salt: bufToBase64(salt),
    iv: bufToBase64(iv),
    data: bufToBase64(ciphertext),
  };
}
async function decryptJSON(payload, password) {
  const salt = new Uint8Array(base64ToBuf(payload.salt));
  const iv = new Uint8Array(base64ToBuf(payload.iv));
  const key = await deriveKey(password, salt);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    base64ToBuf(payload.data)
  );
  return JSON.parse(new TextDecoder().decode(plainBuf));
}

// broad archetype rock-paper-scissors: each category tends to be favored against the next
const DECK_CATEGORIES = ["アグロ", "ソリティア", "コントロール"];
const CATEGORY_ADVANTAGE = { アグロ: "ソリティア", ソリティア: "コントロール", コントロール: "アグロ" };

// ---- 配色テーマ ----
// 元の配色(クラシック)の色を役割ごとにまとめ、テーマごとに置き換える
const COLOR_ROLES = {
  accent: ["#b5432e"],
  accentSoft: ["#f7ece7"],
  accentLine: ["#e0c9be"],
  secondary: ["#33475b"],
  secondarySoft: ["#eef1f4", "#e6ebf0", "#dde3e8"],
  paper: ["#fdfaf4"],
  paper2: ["#fbf7ee"],
  paper3: ["#f5f1e6", "#f2efe8", "#f4efe3", "#f4efe4", "#efe8d6"],
  lineLight: ["#ece5d2", "#ece3cf", "#e6ddc6", "#e6dcc4"],
  line: ["#d9cfb8", "#c9bda0", "#c9bfa5", "#d8cfb8"],
  text: ["#2b2620"],
  text2: ["#5c5240", "#4a4130", "#5a4e38"],
  muted: ["#8a7a5c", "#a89a7e", "#a89c80", "#7a6f5d"],
  // 2026-12-19：上の見出しの帯（テーマに無ければこの色のまま＝紺の帯に白い字）
  headerBg: ["#1f2a49"],
  headerText: ["#fdfaf5"],
};

const THEMES = [
  {
    id: "duel",
    name: "デュエル（標準）",
    // 2026-12-20：対戦カードゲームの画面のような、深い青に金のふちの標準の配色（公式の絵や部品は使わず、色と形だけ）。game: true で形も変える
    game: true,
    c: { accent: "#4277e0", accentSoft: "#17234a", accentLine: "#34477c", secondary: "#f0c64a", secondarySoft: "#18213f", paper: "#111a38", paper2: "#0d1530", paper3: "#080d20", lineLight: "#202c55", line: "#3a4a7a", text: "#eef1fa", text2: "#c6cde3", muted: "#9aa6c7", headerBg: "#070b18", headerText: "#eef1fa" },
  },
  {
    id: "classic",
    name: "スタンダード",
    // 2026-12-19：カードの裏面の紺と金を土台にした標準の配色（前のクリーム色は「クリーム」に残す）
    c: { accent: "#1f2a48", accentSoft: "#e7eaf1", accentLine: "#c3c9d8", secondary: "#2f4a6e", secondarySoft: "#eef1f6", paper: "#ffffff", paper2: "#f7f8fa", paper3: "#eceef2", lineLight: "#e4e7ed", line: "#cfd4de", text: "#161a22", text2: "#3c4453", muted: "#697285" },
  },
  {
    id: "cream",
    name: "クリーム（前の標準）",
    c: { accent: "#b5432e", accentSoft: "#f7ece7", accentLine: "#e0c9be", secondary: "#33475b", secondarySoft: "#eef1f4", paper: "#fdfaf4", paper2: "#fbf7ee", paper3: "#f4efe3", lineLight: "#ece5d2", line: "#d9cfb8", text: "#2b2620", text2: "#5c5240", muted: "#8a7a5c" },
  },
  {
    id: "navy",
    name: "ネイビー",
    c: { accent: "#2f5d8a", accentSoft: "#e8eff7", accentLine: "#c3d3e4", secondary: "#8a5a2b", secondarySoft: "#f4ede4", paper: "#fbfcfe", paper2: "#f3f6fa", paper3: "#eaf0f6", lineLight: "#dde5ee", line: "#c5d1de", text: "#1d2733", text2: "#415366", muted: "#6f8196" },
  },
  {
    id: "moss",
    name: "モスグリーン",
    c: { accent: "#4a7a5a", accentSoft: "#e8f1ea", accentLine: "#c5d9ca", secondary: "#7a5a33", secondarySoft: "#f1ede6", paper: "#fbfdf9", paper2: "#f3f7f0", paper3: "#eaf1e6", lineLight: "#dde7d8", line: "#c6d4c0", text: "#222a22", text2: "#46554a", muted: "#738574" },
  },
  {
    id: "violet",
    name: "パープル",
    c: { accent: "#7a4fa3", accentSoft: "#f1eaf7", accentLine: "#dac8ea", secondary: "#3a6a7a", secondarySoft: "#e9f1f3", paper: "#fdfbfe", paper2: "#f7f3fa", paper3: "#efe9f4", lineLight: "#e5dcec", line: "#d3c5df", text: "#29212f", text2: "#53445f", muted: "#85758f" },
  },
  {
    id: "rose",
    name: "ローズピンク",
    c: { accent: "#c2457a", accentSoft: "#fbe9f1", accentLine: "#f0c6d8", secondary: "#4a5a7a", secondarySoft: "#ecf0f6", paper: "#fffbfc", paper2: "#fdf4f7", paper3: "#f8ebf0", lineLight: "#f0dde5", line: "#e3c9d5", text: "#2f2126", text2: "#5f4450", muted: "#8f7580" },
  },
  {
    id: "sunset",
    name: "サンセットオレンジ",
    c: { accent: "#d9772b", accentSoft: "#fcefe2", accentLine: "#f0cfaf", secondary: "#2f5d6a", secondarySoft: "#e6f0f2", paper: "#fffcf8", paper2: "#fcf6ee", paper3: "#f7eddf", lineLight: "#efe1cf", line: "#e0cdb2", text: "#2c241b", text2: "#5c4a35", muted: "#8f7a5c" },
  },
  {
    id: "mono",
    name: "モノクロ",
    c: { accent: "#3a3a3a", accentSoft: "#ededed", accentLine: "#cfcfcf", secondary: "#6a6a6a", secondarySoft: "#f0f0f0", paper: "#ffffff", paper2: "#f7f7f7", paper3: "#efefef", lineLight: "#e4e4e4", line: "#d0d0d0", text: "#1f1f1f", text2: "#4a4a4a", muted: "#7d7d7d" },
  },
  {
    id: "dark",
    name: "ダーク",
    // 2026-12-19：茶色がかった暗い色から、カードの裏の紺に近い暗い色と青・金に変えた
    c: { accent: "#4a6fc4", accentSoft: "#1e2840", accentLine: "#33466f", secondary: "#c9a64a", secondarySoft: "#1f2433", paper: "#1b202c", paper2: "#161a24", paper3: "#10131a", lineLight: "#262c3a", line: "#363e50", text: "#e9ecf2", text2: "#c3c9d5", muted: "#8c94a7", headerBg: "#161a24", headerText: "#e9ecf2" },
  },
];

const THEME_KEY = "dmlog_theme";

function getTheme(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

function buildColorMap(theme) {
  const map = {};
  Object.keys(COLOR_ROLES).forEach((role) => {
    COLOR_ROLES[role].forEach((hex) => {
      map[hex] = theme.c[role];
    });
  });
  // 暗い背景では、「できました」の緑の字も明るくする
  if (theme.game || theme.id === "dark") for (const g of ["#5c7a5c", "#3a7a3a"]) map[g] = "#86cf98";
  return map;
}

// コンポーネントの描画のたびに、いまのテーマの色対応表をここに入れる
let ACTIVE_COLOR_MAP = {};
// グラフの部品（recharts）は大きいので、グラフを出すときに読み込む（起動を軽くするため）。読み込むまでは同じ高さの「読み込み中」を出す
let rechartsMod = null;
let rechartsP = null;
function LazyCharts({ h, children }) {
  const [R, setR] = useState(rechartsMod);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (R) return;
    let alive = true;
    rechartsP = rechartsP || importRetry(() => import("recharts"));
    rechartsP
      .then((m) => {
        rechartsMod = m;
        alive && setR(m);
      })
      .catch(() => {
        rechartsP = null;
        alive && setErr(true);
      });
    return () => {
      alive = false;
    };
  }, [R]);
  if (R) return children(R);
  return (
    <div style={{ height: h, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#8a7a5c" }}>
      {err ? "グラフを読み込めませんでした（通信を確認してください）" : "グラフを読み込み中…"}
    </div>
  );
}

function th(hex) {
  return ACTIVE_COLOR_MAP[(hex || "").toLowerCase()] || hex;
}

setCardTheme(th);

// 2026-12-20：「デュエル」配色のときだけ、色に加えて形も変える（パネルの角を切る・金のふち・光るボタンなど）
let GAME_THEME = false;
const GAME = {
  bg: "radial-gradient(ellipse at 50% 0%, #1b2a5c 0%, #0b1330 48%, #05081a 100%)",
  panel: "rgba(16,26,58,.88)",
  edge: "#c9a64a",
  edge2: "rgba(201,166,74,.35)",
  gold: "#f0c64a",
  hi: "#5ec8ff",
  link: "#8fb8ff", // 暗い地の上の青い字（配色の accent より明るい）
  btn: "linear-gradient(180deg,#2f56b8 0%,#1b3378 100%)",
  cut: "polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)",
  glow: "0 0 14px rgba(94,200,255,.55)",
  num: "'Rajdhani', 'DIN Alternate', 'Helvetica Neue', sans-serif",
};
function gameStyles(st, c) {
  const out = {};
  Object.keys(st).forEach((k) => {
    let v = st[k];
    if (v && typeof v === "object") {
      v = { ...v };
      // 濃い青の地のボタン・選んだタブ：上から下へ少し暗くなる青に、白い字
      if (v.background === c.accent) {
        v.background = GAME.btn;
        if (v.color === c.paper || v.color === c.paper2) v.color = "#ffffff";
      }
      // 暗い地に青い字は読みにくいので、字だけ明るい青に（2026-12-24 画面の整理）
      if (v.color === c.accent) v.color = GAME.link;
      // カード状のまとまり：半透明の紺に金の細いふち、角は斜めに
      if (/Card$/.test(k) && v.border) {
        v.background = GAME.panel;
        v.border = `1px solid ${GAME.edge2}`;
        v.borderRadius = "2px 14px 2px 14px";
      }
    }
    out[k] = v;
  });
  // 900px より下は配色の一番暗い色（paper3）。グラデーションの終わりも同じ色にして、境目の線が出ないようにする
  const bgPage = { backgroundImage: GAME.bg.replace("#05081a 100%", `${c.paper3 || "#05081a"} 100%`), backgroundRepeat: "no-repeat", backgroundSize: "100% 900px" };
  out.page = { ...out.page, ...bgPage };
  out.gatePage = { ...out.gatePage, ...bgPage };
  out.header = { ...out.header, background: "linear-gradient(180deg,#0f1a40 0%,#070b18 100%)", borderBottom: `2px solid ${GAME.edge}`, boxShadow: "0 2px 12px rgba(0,0,0,.5)" };
  out.title = { ...out.title, fontFamily: GAME.num, fontSize: 25, letterSpacing: "0.04em" };
  out.statCard = { ...out.statCard, background: "linear-gradient(160deg, rgba(42,79,174,.42) 0%, rgba(16,26,58,.94) 60%)", border: `1px solid ${GAME.edge}`, borderRadius: 0, clipPath: GAME.cut, padding: "16px 18px 14px" };
  out.streakDot = { ...out.streakDot, borderRadius: 3, background: "rgba(0,0,0,.25)" };
  out.tabBar = { ...out.tabBar, background: "linear-gradient(180deg,#0d1532 0%,#060a18 100%)", borderTop: `1px solid ${GAME.edge}` };
  out.tabBarBtnActive = { ...out.tabBarBtnActive, color: GAME.gold, textShadow: "0 0 8px rgba(240,198,74,.5)" };
  out.fab = { ...out.fab, borderRadius: "50%", width: 60, height: 60, background: "radial-gradient(circle at 35% 30%, #4f7be0 0%, #2a4fae 55%, #17306f 100%)", border: `2px solid ${GAME.gold}`, boxShadow: `${GAME.glow}, 0 4px 10px rgba(0,0,0,.5)` };
  return out;
}

// 勝率の輪（デュエル配色のホーム）
function WinRing({ rate, size = 112 }) {
  const r = (size - 14) / 2;
  const len = 2 * Math.PI * r;
  const has = rate != null;
  const p = has ? Math.max(0, Math.min(100, rate)) / 100 : 0;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)", filter: "drop-shadow(0 0 6px rgba(240,198,74,.45))" }}>
        <defs>
          <linearGradient id="dmRingG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffe38a" />
            <stop offset="100%" stopColor="#c9952a" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="rgba(5,8,26,.55)" stroke="rgba(255,255,255,.09)" strokeWidth={9} />
        {has && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#dmRingG)" strokeWidth={9} strokeLinecap="round" strokeDasharray={`${len * p} ${len}`} />}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: GAME.num, fontWeight: 700, fontSize: 31, lineHeight: 1, color: GAME.gold, fontVariantNumeric: "tabular-nums" }}>
          {has ? rate.toFixed(1) : "—"}
          {has && <span style={{ fontSize: 15, marginLeft: 1 }}>%</span>}
        </span>
        <span style={{ fontSize: 10, color: "#9aa6c7", marginTop: 3, letterSpacing: "0.08em" }}>勝率</span>
      </div>
    </div>
  );
}

function themeStyleTree(node, map) {
  if (typeof node === "string") {
    return node.replace(/#[0-9a-fA-F]{6}/g, (h) => map[h.toLowerCase()] || h);
  }
  if (Array.isArray(node)) return node.map((x) => themeStyleTree(x, map));
  if (node && typeof node === "object") {
    const out = {};
    Object.keys(node).forEach((k) => {
      out[k] = themeStyleTree(node[k], map);
    });
    return out;
  }
  return node;
}

// 強調の色の字：デュエル配色では明るい青（背景やふちには th("#b5432e") を使う）
const thA = () => (GAME_THEME ? GAME.link : th("#b5432e"));
// 勝率と試合数を一緒に出す。試合数が少ない（5戦未満）数字は薄くして、たまたまの100%を目立たせない
const FEW_GAMES = 5;
function RateN({ rate, n, style }) {
  const few = n != null && n < FEW_GAMES;
  return (
    <span style={{ ...style, opacity: few ? 0.75 : 1, whiteSpace: "nowrap" }} title={few ? "試合数が少ないので目安です" : undefined}>
      {Number(rate).toFixed(0)}%
      {n != null && n > 0 && <span style={{ fontSize: "0.72em", fontWeight: 600, marginLeft: 3, opacity: 0.85 }}>（{n}戦）</span>}
    </span>
  );
}
// 先手・後手の勝率を1行で（どちらも記録がなければ何も出さない）
function TurnSplitLine({ turn, color }) {
  if (!turn) return null;
  const part = (label, r) => (r.win + r.lose > 0 ? <span style={{ display: "inline-block", marginRight: 10, whiteSpace: "nowrap" }}>{label} <RateN rate={r.rate} n={r.win + r.lose} style={{ fontWeight: 700 }} /></span> : null);
  const a = part("先手", turn.first), b = part("後手", turn.second);
  if (!a && !b) return null;
  return <div style={{ fontSize: 12, color, marginTop: 4 }}>{a}{b}</div>;
}
// 並べる時だけ使う：試合数が少ないほど50%に寄せた勝率（1戦1勝が10戦8勝より上に来ないように）
const shrunkRate = (rate, n) => ((rate / 100) * (n || 0) + 0.5 * 4) / ((n || 0) + 4);

export default function BattleRecord() {
  const [themeId, setThemeId] = useState("duel");
  const [themeOpen, setThemeOpen] = useState(false);
  const activeTheme = getTheme(themeId);
  const colorMap = useMemo(() => buildColorMap(activeTheme), [activeTheme]);
  ACTIVE_COLOR_MAP = colorMap;
  GAME_THEME = !!activeTheme.game;
  setGameTheme(GAME_THEME);
  const styles = useMemo(() => {
    const st = themeStyleTree(baseStyles, colorMap);
    return activeTheme.game ? gameStyles(st, activeTheme.c) : st;
  }, [colorMap, activeTheme]);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(THEME_KEY, false);
        // 2026-12-20：新しい標準「デュエル」に一度だけ切り替える（前の標準・ダーク・クリームを使っていた人も）。そのあと選び直した配色はそのまま
        let moved = false;
        try {
          moved = localStorage.getItem("dmlog_theme_v3") === "1";
          localStorage.setItem("dmlog_theme_v3", "1");
        } catch {
          moved = true;
        }
        if (!moved && (!res || !res.value || ["classic", "dark", "cream"].includes(res.value))) {
          setThemeId("duel");
          try {
            await window.storage.set(THEME_KEY, "duel", false);
          } catch {
            // 保存できなくても今回は新しい配色で出す
          }
        } else if (res && res.value) setThemeId(res.value);
      } catch {
        // 保存された配色がなければ標準のまま
      }
    })();
  }, []);

  useEffect(() => {
    // ページ外側(余白)の背景も配色に合わせる
    try {
      document.body.style.background = activeTheme.c.paper3;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", activeTheme.c.headerBg || "#1f2a49"); // 上の見出しの帯と同じ色
    } catch {
      // ignore
    }
  }, [activeTheme]);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(LAST_BACKUP_KEY, false);
        if (res && res.value) setLastBackupAt(res.value);
      } catch {
        // 保存履歴がなければ「未保存」として扱う
      }
      try {
        const res = await window.storage.get(REMEMBER_EXPORT_PW_KEY, false);
        if (res && res.value) {
          setExportPassword(res.value);
          setRememberExportPw(true);
        }
      } catch {
        // 記憶したパスワードがなければ何もしない
      }
    })();
  }, []);

  const chooseTheme = async (id) => {
    setThemeId(id);
    try {
      await window.storage.set(THEME_KEY, id, false);
    } catch {
      // 保存に失敗しても、今回の表示には反映される
    }
  };


  const [matches, setMatches] = useState(null); // null = loading
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [opponent, setOpponent] = useState("");
  const [opponentDeck, setOpponentDeck] = useState("");
  const [myDeck, setMyDeck] = useState("");
  const [tournament, setTournament] = useState("");
  const [turnOrder, setTurnOrder] = useState(null); // "first" | "second" | null
  const [result, setResult] = useState("win");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("all"); // all | opponent | opponentDeck | myDeck | tournament | turnOrder
  // 相手別・相手デッキ別・自分デッキ別・大会別・先手/後手別は、選んだ絞り込みをタブをまたいで引き継ぐ（デッキ相性・対策デッキ・写真は別の情報なので引き継がない）
  const [sel, setSel] = useState({}); // { opponent, opponentDeck, myDeck, tournament, turnOrder }
  const SHARED_TABS = ["opponent", "opponentDeck", "myDeck", "tournament", "turnOrder"];
  const filterValue = SHARED_TABS.includes(filter) ? sel[filter] ?? null : null;
  const setFilterValue = (v) => {
    if (v == null && !SHARED_TABS.includes(filter)) return setSel({});
    if (SHARED_TABS.includes(filter)) setSel((o) => ({ ...o, [filter]: v == null ? undefined : v }));
  };
  const [view, setView] = useState("log"); // log | tournaments
  const [batchMode, setBatchMode] = useState(false);
  // 大会中モード：大会名・自分のデッキ・日付を1回入れたら、各回戦は相手デッキ・勝敗・先後だけで続けて記録する。
  // 途中でアプリを閉じても続きから入れられるよう、この端末だけに覚える（クラウド・書き出しには入れない一時データ）
  const LIVE_KEY = "dmlog_live_event";
  const [liveMode, setLiveMode] = useState(false);
  const [liveRound, setLiveRound] = useState(1);
  const [liveMore, setLiveMore] = useState(false);
  const saveLive = (v) => { try { v ? localStorage.setItem(LIVE_KEY, JSON.stringify(v)) : localStorage.removeItem(LIVE_KEY); } catch {} };
  const readLive = () => { try { return JSON.parse(localStorage.getItem(LIVE_KEY) || "null"); } catch { return null; } };
  const [batchRounds, setBatchRounds] = useState(() => [makeRound()]);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState(null);
  const [memoLoading, setMemoLoading] = useState(false);
  const [memoMessage, setMemoMessage] = useState(null);
  const [tournamentPhotos, setTournamentPhotos] = useState({}); // { [tournamentKey]: [{id, dataUrl, addedAt}] }
  const [viewingPhoto, setViewingPhoto] = useState(null);
  const [photoAddLoading, setPhotoAddLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [expandedMatchupKey, setExpandedMatchupKey] = useState(null);
  const [carriedSuggestions, setCarriedSuggestions] = useState(EMPTY_SUGGESTIONS);
  const [expandedMyDeckRow, setExpandedMyDeckRow] = useState(null);
  const [matchupSearchQuery, setMatchupSearchQuery] = useState("");
  const [selectedMatchupDeck, setSelectedMatchupDeck] = useState(null);
  const [matchDate, setMatchDate] = useState(() => todayInputValue());
  const [points, setPoints] = useState("");
  const [rank, setRank] = useState("");
  const [participants, setParticipants] = useState("");
  const [pointsAuto, setPointsAuto] = useState(false); // ポイント欄が自動計算で入った値かどうか
  const [judgeBonus, setJudgeBonus] = useState(true); // ジャッジボーナス（倍率×1.2）。基本はオン
  const [alwaysReflect, setAlwaysReflect] = useState(false);
  const [winnerPromoManual, setWinnerPromoManual] = useState("");
  const [best8PromoManual, setBest8PromoManual] = useState("");
  const [tournamentPoints, setTournamentPoints] = useState([]); // [{id, tournament, date, points}]
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [screen, setScreen] = useState("home");
  const [deckRateSort, setDeckRateSort] = useState("total"); // デッキ別勝率の並び（試合数順／勝率順）
  const [deckRateAll, setDeckRateAll] = useState(false);
  // ＋ボタンが一覧の編集・削除や分析のボタンに重ならないよう、下へスクロールしている間は隠す（上へ戻す・一番下に着くと出す）
  const [fabHidden, setFabHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY, raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY, d = y - last;
        const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 24;
        if (y < 40 || atBottom || d < -6) setFabHidden(false);
        else if (d > 6) setFabHidden(true);
        if (Math.abs(d) > 6) last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => { setFabHidden(false); }, [screen]);
  // CPUとの会話の返事待ち（Gemini が答えられなかった言葉）があれば、答えられる時に返事をもらう（12-28）
  useEffect(() => startTalkWait(), []);
  // デッキタブ：最初は「対戦・一人回し・デッキ作成」を選ぶ画面（"home"）。デッキ作成の中はリスト／カード検索
  const [deckHub, setDeckHub] = useState("home");
  // 12-26：決めた盤面から始める対戦（リプレイの「ここからCPUと対戦」・好きな盤面で練習。SceneHost.jsx）
  const [sceneRun, setSceneRun] = useState(null);
  useEffect(() => {
    const f = (e) => (setSceneRun(e.detail), setDeckHub("scene"));
    window.addEventListener("dmlog-scene", f);
    return () => window.removeEventListener("dmlog-scene", f);
  }, []);
  const [matOpen, setMatOpen] = useState(false); // プレイマットの設定（12-25）
  const [cpuChatOpen, setCpuChatOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [deckTopKey, setDeckTopKey] = useState(0); // 下の「デッキ」を押し直したら、中の画面（デッキの詳細など）も最初に戻す // "home" | "vs" | "solo" | "build" | "cpu"
  // 実験機能（CPU対戦）：設定でコードを入れた端末だけ、デッキの画面に「CPUと対戦」が出る
  const [labOk, setLabOk] = useState(() => labOn());
  const [labCode, setLabCode] = useState("");
  const [labMsg, setLabMsg] = useState("");
  // デッキ機能：コード（設定の「デッキ機能」）を入れた端末だけ、下の「デッキ」が出る。一度出たら消えない
  const [deckOk, setDeckOk] = useState(() => deckOn());
  const [deckCode, setDeckCode] = useState("");
  const [deckMsg, setDeckMsg] = useState("");
  // 開くときの2段目（LINE に届いた6桁のコード）。rid があるあいだは、コードの入力欄を出す
  const [unlockStep, setUnlockStep] = useState({ deck: null, lab: null, build: null });
  // CPUと構築する（実験機能を開いた端末だけ。開き方はほかと同じ：実験機能のパスワード → LINE に届く6桁のコード）
  const [buildOk, setBuildOk] = useState(() => buildOn());
  const [buildCode, setBuildCode] = useState("");
  const [buildMsg, setBuildMsg] = useState("");
  // 自己対戦で鍛えるCPU（持ち主だけ。CPUと構築すると同じ開き方。2026-12-22〜）
  const [trainOk, setTrainOk] = useState(() => trainOn());
  const [trainCode, setTrainCode] = useState("");
  const [trainMsg, setTrainMsg] = useState("");
  const [trainOpen, setTrainOpen] = useState(false);
  // 自己対戦を始めたままなら、DmLog を開いた時に、その画面を開かなくても続きから（12-28。開いた直後は重くしないよう少し待つ）
  useEffect(() => {
    if (!trainOk) return undefined;
    const t = setTimeout(() => { try { if (localStorage.getItem("dmlog_cpu_selfwant")) importRetry(() => import("./cpuSelfBg.js")).then((m) => m.autoSelf()).catch(() => {}); } catch { /* 次に開いた時に */ } }, 6000);
    return () => clearTimeout(t);
  }, [trainOk]);
  const [passOpen, setPassOpen] = useState(false); // パスワードを変える（持ち主だけ）
  const [ownerOk, setOwnerOk] = useState(() => ownerOn()); // 持ち主の端末（全部の機能を開いている。src/unlockList.js）
  // 一覧（unlockList.js）にあとから足した機能の、開く欄（CPUと構築する・自己対戦で鍛えるCPU は前からの欄）
  const [, setMoreOn] = useState(0); // 開いた・確かめた時に数を増やして描き直す
  const [moreCode, setMoreCode] = useState({});
  const [moreMsg, setMoreMsg] = useState({});
  const moreLocks = UNLOCKS.filter((x) => x.derived && !["build", "train"].includes(x.key) && !featureOn(x.key));
  const [folds, toggleFold] = useFolds(); // たたんだ箱の開け閉め
  const [openRow, setOpenRow] = useState(null); // ホームの記録で、くわしく開いている行
  const [logShow, setLogShow] = useState(30); // ホームの記録で、いちどに出す件数
  const [aiKeyOpen, setAiKeyOpen] = useState(false); // 設定の「AIのキー」
  const [reportsOpen, setReportsOpen] = useState(false); // 届いた不具合の報告（持ち主だけ）
  const [csOpen, setCsOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false); // デッキの方針（持ち主の端末だけ。DeckPlans.jsx）
  const [unlockBusy, setUnlockBusy] = useState(false);
  // 設定の「デッキ機能」「実験機能」を開く入力欄。1段目はパスワード、2段目は LINE に届いた6桁のコード（src/cpuLock.js・api/unlock.js）
  const unlockBox = (f) => {
    const isDeck = f === "deck";
    const isTrain = f === "train";
    const isMore = !["deck", "lab", "build", "train"].includes(f);
    const isBuild = f === "build" || isTrain || isMore;
    const code = isMore ? moreCode[f] || "" : isTrain ? trainCode : isBuild ? buildCode : isDeck ? deckCode : labCode;
    const setCode = isMore ? (v) => setMoreCode((o) => ({ ...o, [f]: v })) : isTrain ? setTrainCode : isBuild ? setBuildCode : isDeck ? setDeckCode : setLabCode;
    const setMsg = isMore ? (v) => setMoreMsg((o) => ({ ...o, [f]: v })) : isTrain ? setTrainMsg : isBuild ? setBuildMsg : isDeck ? setDeckMsg : setLabMsg;
    const rid = unlockStep[f];
    const done = () => {
      setCode("");
      setUnlockStep((s) => ({ ...s, [f]: null }));
      setOwnerOk(ownerOn());
      if (isMore) return setMoreOn((n) => n + 1);
      if (isTrain) setTrainOk(trainOn());
      else if (isBuild) setBuildOk(buildOn());
      else if (isDeck) setDeckOk(deckOn());
      else {
        setLabOk(labOn());
        setDeckOk(deckOn());
      }
      setMsg(isTrain ? "自己対戦で鍛えるCPUが使えるようになりました（「デッキ」の画面にあります）" : isBuild ? "CPUと構築するが使えるようになりました（「デッキ」の画面にあります）" : isDeck ? "デッキが使えるようになりました（下の「デッキ」にあります）" : "CPU対戦が使えるようになりました（「デッキ」の画面にあります）");
    };
    const errText = { need: isBuild ? "先に実験機能（CPU対戦）を開いてください" : "先にデッキ機能を開いてください", off: "まだ準備中です。しばらくしてから試してください", code: "パスワードが違います", otp: "コードが違います", expired: "コードの期限が切れました。パスワードからやり直してください", limit: "試した回数が多すぎます。しばらくしてからやり直してください", net: "通信できませんでした。電波のある所でやり直してください", line: "DiscordにもLINEにも送れませんでした。しばらくしてからやり直してください" };
    const go = async () => {
      if (unlockBusy || !String(code).trim()) return;
      setUnlockBusy(true);
      try {
        if (!rid) {
          const r = isBuild ? await startBuildUnlock(code, f) : await startUnlock(f, code);
          if (r.ok) done();
          else if (r.step === "otp") {
            setCode("");
            setUnlockStep((s) => ({ ...s, [f]: r.rid }));
            setMsg(`${r.to}に6桁のコードを送りました。5分以内に入れてください`);
          } else setMsg(errText[r.error] || errText.net);
        } else {
          const r = isBuild ? await finishBuildUnlock(rid, code, f) : await finishUnlock(f, rid, code);
          if (r.ok) done();
          else {
            if (r.error === "expired" || r.error === "limit") {
              setCode("");
              setUnlockStep((s) => ({ ...s, [f]: null }));
            }
            setMsg(errText[r.error] || errText.net);
          }
        }
      } finally {
        setUnlockBusy(false);
      }
    };
    return (
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <input
          value={code}
          onChange={(e) => setCode(rid ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value)}
          placeholder={rid ? "届いた6桁のコード" : "パスワード"}
          aria-label={(isMore ? "" : isTrain ? "自己対戦で鍛えるCPUの" : isBuild ? "CPUと構築するの" : isDeck ? "デッキ機能の" : "実験機能の") + (rid ? "届いたコード" : "パスワード")}
          autoCapitalize={rid ? "off" : "characters"}
          inputMode={rid ? "numeric" : undefined}
          autoComplete={rid ? "one-time-code" : "off"}
          style={{ ...styles.input, flex: 1, minWidth: 0, fontSize: 16 }}
        />
        <button
          onClick={go}
          disabled={unlockBusy}
          style={{ padding: "8px 14px", border: "none", borderRadius: 10, background: th("#b5432e"), color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: unlockBusy ? "default" : "pointer", opacity: unlockBusy ? 0.6 : 1 }}
        >
          {rid ? "開く" : "入れる"}
        </button>
        {rid && (
          <button
            onClick={() => {
              setCode("");
              setUnlockStep((s) => ({ ...s, [f]: null }));
              setMsg("");
            }}
            style={{ padding: "8px 10px", border: `1px solid ${th("#b5432e")}`, borderRadius: 10, background: "transparent", color: thA(), fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
          >
            戻る
          </button>
        )}
      </div>
    );
  };
  // 対戦を記録・更新した直後に、下に「記録しました」を少し出す（記録の一覧は下のほうにあって見えないことがあるので）
  const [savedNote, setSavedNote] = useState("");
  // 今週の Tier1〜2 のサンプル（デッキ機能を開いた端末ぜんぶ）：起動時と開いた時に public/tier-lists.json の週が新しければデッキ作成の「サンプル」に取り込む（src/tierSamples.js）
  const [tierNote, setTierNote] = useState("");
  useEffect(() => {
    if (!deckOk) return undefined;
    let alive = true;
    let timer = null;
    importTier().then((r) => {
      if (!alive || !r.ok || !r.changed) return;
      setTierNote(`今週のTier1〜2のサンプルを${r.count}件取り込みました`);
      timer = setTimeout(() => setTierNote(""), 5000);
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [deckOk, labOk]);
  const savedTimer = useRef(null);
  const noteSaved = (t) => {
    setSavedNote(t);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSavedNote(""), 2200);
  };
  const [deckVsPass, setDeckVsPass] = useState(""); // 対戦：合言葉（入れ終わったら deckVsReady）
  const [deckVsReady, setDeckVsReady] = useState(false);
  const [friendOpen, setFriendOpen] = useState(false), friend = useFriend(), friendGoRef = useRef(false); // 12-27：フレンド
  // 対戦で使った合言葉（新しい順に5つまで）。前回のものを最初から入れておく
  const [vsPasses, setVsPasses] = useState(() => {
    try {
      const a = JSON.parse(localStorage.getItem("dmlog_vs_passes") || "[]");
      return Array.isArray(a) ? a.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  // 読み込んだ合言葉を画面にも出す（前は読み込んだあと、合言葉を1つ覚えると読み込んだ分が消えていた）。担当 ui7
  const reloadVsPasses = () => {
    try {
      const a = JSON.parse(localStorage.getItem("dmlog_vs_passes") || "[]");
      setVsPasses(Array.isArray(a) ? a.filter((x) => typeof x === "string") : []);
    } catch {
      // ignore
    }
  };
  const rememberVsPass = (p) => {
    const next = [p, ...vsPasses.filter((x) => x !== p)].slice(0, 5);
    setVsPasses(next);
    try {
      localStorage.setItem("dmlog_vs_passes", JSON.stringify(next));
    } catch {
      // ignore
    }
  };
  const [deckHubTab, setDeckHubTab] = useState(() => {
    try {
      return localStorage.getItem("dmlog_deck_hub_tab") === "search" ? "search" : "list";
    } catch {
      return "list";
    }
  });
  // デッキタブを開き直したら選ぶ画面から
  useEffect(() => {
    if (screen === "deck" && !friendGoRef.current) {
      setDeckHub("home");
      setDeckVsReady(false);
    }
    friendGoRef.current = false;
  }, [screen]);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const calSwipe = useRef(swipeX((d) => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + d, 1)))); // 案33
  const [selectedDate, setSelectedDate] = useState(null);
  const [matchupSort, setMatchupSort] = useState("n"); // 案13
  const [pieWeekOffset, setPieWeekOffset] = useState(0);
  const [deckRateWeekOffset, setDeckRateWeekOffset] = useState(0);
  const [rowTool, setRowTool] = useState(rowTool0); // 案15
  const [forecastWeekOffset, setForecastWeekOffset] = useState(0);
  const [mergePrompt, setMergePrompt] = useState(null);
  const [forecastShowCount, setForecastShowCount] = useState(8);
  const [selectedCalTournament, setSelectedCalTournament] = useState(null);
  const [periodOverrides, setPeriodOverrides] = useState({});
  const [editingPeriodKey, setEditingPeriodKey] = useState(null);
  const [periodEditDraft, setPeriodEditDraft] = useState({ reflected: "", excluded: "", winnerPromo: "", best8Promo: "" });
  const [forecastSnapshots, setForecastSnapshots] = useState([]);
  const [globalDataReady, setGlobalDataReady] = useState(false);
  const [showTierOut, setShowTierOut] = useState(false); // 相手デッキ図鑑：Tier外に落ちた自動のサンプルも出すか
  const loadedBoardRef = useRef(null);
  const weeklyPieRef = useRef(null);
  const [searchRank, setSearchRank] = useState("");
  const [searchDeck, setSearchDeck] = useState("");
  const [searchTournamentName, setSearchTournamentName] = useState("");
  const [opponentSearchQuery, setOpponentSearchQuery] = useState("");
  const [editingTournamentDateKey, setEditingTournamentDateKey] = useState(null);
  const [tournamentDateDraft, setTournamentDateDraft] = useState("");
  const [editingTournamentPointsKey, setEditingTournamentPointsKey] = useState(null);
  const [pointsEditDraft, setPointsEditDraft] = useState("");
  const [rankEditDraft, setRankEditDraft] = useState("");
  const [participantsEditDraft, setParticipantsEditDraft] = useState("");
  const [pointsAutoEdit, setPointsAutoEdit] = useState(false);
  const [judgeBonusEdit, setJudgeBonusEdit] = useState(true);
  const [alwaysReflectEditDraft, setAlwaysReflectEditDraft] = useState(false);
  const [winnerPromoEditDraft, setWinnerPromoEditDraft] = useState("");
  const [best8PromoEditDraft, setBest8PromoEditDraft] = useState("");
  const [deckProfiles, setDeckProfiles] = useState([]);
  const [deckDbOpen, setDeckDbOpen] = useState(false);
  const [cardDbOpen, setCardDbOpen] = useState(false);
  const [deckBuildOpen, setDeckBuildOpen] = useState(false);
  const [deckLists, setDeckLists] = useState([]);
  // 実験機能を開いた端末は、デッキ機能も開いている（デッキの入ったデータを読み込んだだけでは開かない。api/unlock.js）
  useEffect(() => {
    if (!deckOk && labOk) setDeckOk(deckOn());
  }, [labOk, deckOk]);
  // 起動時に、開いた券をサーバーで確かめる（端末の記録を書きかえただけの端末は閉じる。通信できないときは今のまま）
  useEffect(() => {
    let live = true;
    checkUnlocks()
      .then((r) => {
        if (!live) return;
        setDeckOk(r.deck);
        setLabOk(r.lab);
        setBuildOk(!!r.build);
        setTrainOk(!!r.train);
        setOwnerOk(ownerOn());
        setMoreOn((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  // サイコロは実験機能（CPU対戦）を開いた端末だけ。開いていないのにサイコロの画面なら、ホームへ
  useEffect(() => {
    // サイコロは2026-12-21 のユーザー指示で入口を消した（画面のコードは残してある）。開いていたらホームへ
    if (screen === "dice") setScreen("home");
  }, [screen, labOk]);
  const [profileDeckListId, setProfileDeckListId] = useState(null);
  const [keyCards, setKeyCards] = useState([]);
  const [matchDeckList, setMatchDeckList] = useState(null);
  const [profileCards, setProfileCards] = useState([]);
  const [deckDbQuery, setDeckDbQuery] = useState("");
  const [dupOpen, setDupOpen] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [profileForm, setProfileForm] = useState(false); // whether the add/edit form is open
  const [profileDeckType, setProfileDeckType] = useState("");
  const [profileFinish, setProfileFinish] = useState("");
  const [profileLink, setProfileLink] = useState("");
  const [profileIconImage, setProfileIconImage] = useState(""); // dataUrl
  const [profileCategory, setProfileCategory] = useState("");
  const [profileSimilarDecks, setProfileSimilarDecks] = useState([]);
  const [similarQuery, setSimilarQuery] = useState("");
  const [similarShowAll, setSimilarShowAll] = useState(false);
  const [recompressLoading, setRecompressLoading] = useState(false);
  const [recompressMessage, setRecompressMessage] = useState(null);
  const [profileIconLoading, setProfileIconLoading] = useState(false);
  const [profilePhotos, setProfilePhotos] = useState([]); // dataUrls
  const [profilePhotoLoading, setProfilePhotoLoading] = useState(false);
  const [boards, setBoards] = useState([{ id: DEFAULT_BOARD_ID, name: "メイン" }]);
  const [activeBoardId, setActiveBoardId] = useState(DEFAULT_BOARD_ID);
  const [boardsLoaded, setBoardsLoaded] = useState(false);
  const [boardManage, setBoardManage] = useState(null); // board id being renamed/deleted
  const [periodBannerDismissed, setPeriodBannerDismissed] = useState(false);
  const [boardRenameValue, setBoardRenameValue] = useState("");
  const [pointsBreakdownOpen, setPointsBreakdownOpen] = useState(false);
  const [links, setLinks] = useState([]);
  const [externalMetaShares, setExternalMetaShares] = useState([]);
  const [externalMatchups, setExternalMatchups] = useState([]);
  const [metaInputOpen, setMetaInputOpen] = useState(false);
  const [metaWeekOffset, setMetaWeekOffset] = useState(0);
  const [metaRows, setMetaRows] = useState([{ deckType: "", percentage: "" }]);
  const [matchupInputRows, setMatchupInputRows] = useState([
    { myDeck: "", opponentDeck: "", win: "", lose: "", draw: "" },
  ]);
  const [matchupImportError, setMatchupImportError] = useState(null);
  const [metaOcrLoading, setMetaOcrLoading] = useState(false);
  const [metaOcrError, setMetaOcrError] = useState(null);
  const [metaMultiNote, setMetaMultiNote] = useState(null);
  const [metaPasteOpen, setMetaPasteOpen] = useState(false);
  const [metaPasteText, setMetaPasteText] = useState("");
  const [linksOpen, setLinksOpen] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);
  // 「ポイント」タブのポイント計算：参加人数・ジャッジボーナス（オン／オフはこの端末に覚えておく）
  const [pcPeople, setPcPeople] = useState("");
  const [pcJudge, setPcJudge] = useState(() => {
    try {
      return localStorage.getItem("dmlog_pointcalc_judge") !== "0";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("dmlog_pointcalc_judge", pcJudge ? "1" : "0");
    } catch {
      /* 保存できなくても計算はできる */
    }
  }, [pcJudge]);
  const [foodRadius, setFoodRadius] = useState(500);
  const [foodKind, setFoodKind] = useState("all");
  const [foodLoading, setFoodLoading] = useState(false);
  const [foodError, setFoodError] = useState(null);
  const [foodResults, setFoodResults] = useState(null);
  const [foodShowCount, setFoodShowCount] = useState(10);

  const [chinOpen, setChinOpen] = useState(false);
  const [chinCount, setChinCount] = useState(3);
  const [chinDice, setChinDice] = useState([1, 1, 1]);
  const [chinRolling, setChinRolling] = useState(false);
  const [chinRolled, setChinRolled] = useState(false);
  const [chinLocked, setChinLocked] = useState(0);
  const [chinHint, setChinHint] = useState(false);
  const [chinEdge, setChinEdge] = useState("");
  const [chinRollId, setChinRollId] = useState(0);
  const chinBg = "red";
  const [chinFull, setChinFull] = useState(false);
  const [chinDark, setChinDark] = useState(false);
  const [chinVar, setChinVar] = useState(0); // 今回の演出バリエーション（0=通常／1=珍しい／2=レア）
  const [chinFxOn, setChinFxOn] = useState(false);
  const [chinSound, setChinSound] = useState(false);
  // サイコロ画面を開き直したら最初の状態（3個・未投擲）に戻す
  const chinTokRef = useRef(0); // 振り直し・画面移動で進める。古い投げの音や演出を止めるための印
  useEffect(() => {
    chinTokRef.current++;
    sndStopAll(); // 画面を移ったとき（開いたとき・閉じたとき）は演出の音を止める
    if (screen !== "dice") return;
    setChinCount(3);
    setChinDice([1, 1, 1]);
    setChinOrient([0, 1, 2]);
    setChinRolling(false);
    setChinRolled(false);
    setChinLocked(0);
    setChinFull(false);
    setChinDark(false);
    // 演出・音のオンオフはツールを閉じるまで維持する（起動時はオフ）
    setChinVar(0);
  }, [screen]);
  // サイコロ画面を開いている間は画面スクロールを止める
  useEffect(() => {
    if (screen !== "dice") return undefined;
    const html = document.documentElement;
    const body = document.body;
    const prev = { ho: html.style.overflow, bo: body.style.overflow, bt: body.style.touchAction, ob: html.style.overscrollBehavior };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.touchAction = "none";
    html.style.overscrollBehavior = "none";
    const stop = (e) => e.preventDefault();
    document.addEventListener("touchmove", stop, { passive: false });
    window.scrollTo(0, 0);
    return () => {
      html.style.overflow = prev.ho;
      body.style.overflow = prev.bo;
      body.style.touchAction = prev.bt;
      html.style.overscrollBehavior = prev.ob;
      document.removeEventListener("touchmove", stop);
    };
  }, [screen]);
  const [chinOrient, setChinOrient] = useState([0, 0, 0]);

  const chinSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chinRandDice = (n) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
  const chinVibrate = (ms) => {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch {
      // 振動に対応していない端末では何もしない
    }
  };
  // 本物のサイコロのように、放り投げて→落ちて→跳ねて→転がって止まる（毎フレーム直接描画するので滑らか）
  const chinMoveRefs = useRef([]);
  const chinSpinRefs = useRef([]);
  const chinShadowRefs = useRef([]);
  const chinRoll = async () => {
    if (chinRolling) return;
    sndStopAll(); // 振り直したら前の音は止める
    const myTok = ++chinTokRef.current;
    const alive = () => chinTokRef.current === myTok;
    if (chinSound) sndCtx(); // iPhoneはタップ中に音を有効化する必要がある
    const n = chinCount;
    const size = chinDieSize(n, chinFull);
    setChinRolling(true);
    setChinRolled(false);
    setChinLocked(0);
    setChinHint(false);
    setChinEdge("");
    const final = chinRandDice(n);
    const finalO = Array.from({ length: n }, () => Math.floor(Math.random() * 4));
    const sign = () => (Math.random() < 0.5 ? -1 : 1);
    const throwH = size * 1.9;
    const step = n >= 6 ? 140 : 220;
    const dice = final.map((_, i) => ({
      dur: 1500 + i * step + (i === n - 1 && n >= 2 ? 350 : 0),
      ax: sign() * (360 * (2 + Math.floor(Math.random() * 2)) + Math.random() * 90),
      ay: sign() * (360 * (1 + Math.floor(Math.random() * 2)) + Math.random() * 90),
      az: sign() * (360 + Math.random() * 120),
      x0: sign() * (20 + Math.random() * 50),
      impacted: false,
      hits: 0,
      done: false,
    }));
    const apply = (i, p) => {
      const d = dice[i];
      const rem = Math.pow(1 - p, 2.4);
      const y = chinBounceHeight(p) * throwH;
      const x = d.x0 * Math.pow(1 - p, 2);
      const mv = chinMoveRefs.current[i];
      const sp = chinSpinRefs.current[i];
      const sh = chinShadowRefs.current[i];
      if (mv) mv.style.transform = `translate3d(${x}px, ${-y}px, 0)`;
      if (sp) sp.style.transform = `rotateX(${d.ax * rem}deg) rotateY(${d.ay * rem}deg) rotateZ(${d.az * rem}deg)`;
      if (sh) {
        const k = 1 - Math.min(1, y / (throwH * 1.4));
        sh.style.transform = `translateX(${x}px) scale(${0.45 + 0.55 * k})`;
        sh.style.opacity = String(0.25 + 0.55 * k);
      }
    };
    dice.forEach((_, i) => apply(i, 0));
    // 456以上の役（シゴロ・ゾロ目・ピンゾロ等）が確定しているとき、一定確率でサイコロを投げた瞬間に予告音を鳴らす
    const myVar = pickChinVariant(); // 今回の演出バリエーション
    setChinVar(myVar);
    const omenFx = chinEffect(n, final);
    // 先バレ：35%で発生し、発生したら「予告音」「サイコロの数の太字」「マットの縁の色」のうちどれか1つだけが出る
    if (chinFxOn && omenFx && omenFx.kind !== "hifumi" && omenFx.kind !== "weak" && Math.random() < CHIN_OMEN_RATE) {
      const pick = Math.floor(Math.random() * 3);
      if (pick === 0) {
        if (chinSound && alive()) sndOmen(); // 投げた瞬間に鳴らす
      } else if (pick === 1) {
        setChinHint(true);
      } else {
        setChinEdge("on");
      }
    }
    // どんでん返し：1つのサイコロが最初は別の目で止まり、あとで転がって本当の目に変わる（見せかけだけで、最終の出目は final のまま）
    // 役（シゴロ・ゾロ目・ピンゾロ・天下無双）が出る投げのときだけ。最初は役にならない目で止まって見せる
    const hitFx = chinEffect(n, final);
    const isHitRoll = !!hitFx && hitFx.kind !== "hifumi" && hitFx.kind !== "weak";
    let turnK = chinFxOn && isHitRoll && Math.random() < CHIN_TURN_RATE ? Math.floor(Math.random() * n) : -1;
    let shownDice = final.slice();
    if (turnK >= 0) {
      let ok = false;
      for (let tries = 0; tries < 12 && !ok; tries++) {
        shownDice = final.slice();
        shownDice[turnK] = ((final[turnK] + Math.floor(Math.random() * 5)) % 6) + 1;
        if (!chinEffect(n, shownDice)) ok = true;
        else turnK = Math.floor(Math.random() * n);
      }
      if (!ok) turnK = -1; // 役にならない見せかけが作れなければ、どんでん返しはやめる
    }
    if (turnK < 0) shownDice = final.slice();
    let turnIdx = turnK >= 0 ? [turnK] : [];
    // ピンゾロ（1・1・1）：先に「1・2・3」を見せてから、3つとも転がって1になる
    if (chinFxOn && n === 3 && hitFx && hitFx.kind === "pinzoro" && Math.random() < CHIN_PINZORO_TURN_RATE) {
      shownDice = [1, 2, 3];
      turnIdx = [0, 1, 2];
    }
    setChinDice(shownDice);
    setChinOrient(finalO);
    await new Promise((resolve) => {
      const start = performance.now();
      let lockedNow = 0;
      const tick = (now) => {
        const el = now - start;
        let doneCount = 0;
        dice.forEach((d, i) => {
          const p = Math.min(1, el / d.dur);
          apply(i, p);
          if (!d.impacted && p >= 0.36) {
            d.impacted = true;
            chinVibrate(15);
          }
          const hitAt = [0.36, 0.6, 0.78];
          if (d.hits < 3 && p >= hitAt[d.hits]) {
            if (chinSound && alive()) sndThud([1, 0.5, 0.25][d.hits]);
            d.hits++;
          }
          if (p >= 1) doneCount++;
        });
        if (doneCount !== lockedNow) {
          lockedNow = doneCount;
          setChinLocked(doneCount);
        }
        if (doneCount >= n) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (!alive()) return; // 画面を移った／別の投げに替わった
    setChinLocked(n);
    if (turnIdx.length > 0) {
      // 一呼吸おいて、そのサイコロだけがぴょんと跳ねて転がり、本当の目に変わる
      await new Promise((resolve) => setTimeout(resolve, 650));
      if (!alive()) return;
      const axisX = Math.random() < 0.5;
      const sgn = sign();
      const DUR = 900;
      await new Promise((resolve) => {
        const t0 = performance.now();
        let swapped = false;
        const tick = (now) => {
          if (!alive()) return resolve();
          const p = Math.min(1, (now - t0) / DUR);
          const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const hop = Math.sin(Math.PI * p) * size * 0.8;
          turnIdx.forEach((ti, q) => {
            const mv = chinMoveRefs.current[ti];
            const sp = chinSpinRefs.current[ti];
            const sh = chinShadowRefs.current[ti];
            const sg = q % 2 === 0 ? sgn : -sgn;
            if (mv) mv.style.transform = `translate3d(0px, ${-hop}px, 0)`;
            if (sp) sp.style.transform = `${axisX ? "rotateX" : "rotateY"}(${sg * 360 * e}deg)`;
            if (sh) {
              sh.style.transform = `translateX(0px) scale(${1 - 0.35 * Math.sin(Math.PI * p)})`;
              sh.style.opacity = String(0.8 - 0.4 * Math.sin(Math.PI * p));
            }
          });
          if (!swapped && p >= 0.5) {
            swapped = true;
            setChinDice(final); // 空中で裏返っている最中に目を入れ替える
          }
          if (p >= 1) {
            turnIdx.forEach((ti) => {
              const sp = chinSpinRefs.current[ti];
              if (sp) sp.style.transform = "rotateX(0deg) rotateY(0deg) rotateZ(0deg)";
            });
            if (chinSound) sndThud(0.9);
            chinVibrate(25);
            resolve();
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      if (!alive()) return;
      setChinDice(final);
      await new Promise((resolve) => setTimeout(resolve, 350));
      if (!alive()) return;
    }
    // ゾロ目以上の当たりは、確率で画面が暗転してから演出に入る
    const preFx = chinEffect(n, final);
    if (chinFxOn && preFx && CHIN_DARK_RATE[preFx.kind] && Math.random() < CHIN_DARK_RATE[preFx.kind]) {
      setChinDark(true);
      if (chinSound && alive()) sndBlackout();
      chinVibrate(60);
      await new Promise((resolve) => setTimeout(resolve, 1150));
      if (!alive()) return;
      setChinDark(false);
    }
    setChinRolling(false);
    setChinHint(false);
    setChinEdge("");
    setChinRolled(true);
    setChinRollId((v) => v + 1);
    const fx = chinEffect(n, final);
    const tone = chinTone(n, final);
    // 演出あり：役ごとの音／演出なし：どの出目でもワンペアと同じ音
    if (chinSound && alive()) {
      if (chinFxOn) sndResult(fx ? fx.kind : null, tone, myVar);
      else sndResult(null, "pair");
    }
    chinVibrate(
      !chinFxOn
        ? 40
        : fx && fx.kind === "god"
        ? [150, 60, 150, 60, 150, 60, 150, 60, 150, 60, 900]
        : fx && fx.kind === "pinzoro"
        ? [100, 50, 100, 50, 100, 50, 100, 50, 500]
        : fx && fx.kind === "weak"
        ? [200, 100, 120]
        : fx && fx.kind === "hifumi"
        ? [300, 80, 300, 80, 400]
        : fx && fx.kind === "shigoro"
        ? [40, 30, 40, 30, 40, 30, 250]
        : fx && fx.kind === "zoro"
        ? [80, 40, 80, 40, 80, 40, 80]
        : tone === "great"
        ? [60, 40, 60, 40, 120]
        : tone === "bad"
        ? 200
        : 40
    );
  };
  const chinChangeCount = (n) => {
    if (chinRolling) return;
    setChinCount(n);
    setChinDice(Array.from({ length: n }, () => 1));
    setChinOrient(Array.from({ length: n }, (_, i) => i % 4));
    setChinRolled(false);
    setChinLocked(0);
  };

  // 指定した緯度・経度の周辺のお店を探す
  const searchFoodAt = async (lat, lon) => {
    setFoodLoading(true);
    setFoodError(null);
    try {
      const around = `(around:${foodRadius},${lat},${lon})`;
      const cuisineKinds = {
        ramen: { cuisine: "ramen|noodle", name: "ラーメン|らーめん|拉麺|中華そば|つけ麺|家系|二郎" },
        donburi: { cuisine: "donburi|gyudon|tendon|katsudon", name: "丼|どんぶり|すき家|吉野家|松屋|なか卯" },
      };
      let parts;
      if (cuisineKinds[foodKind]) {
        const k = cuisineKinds[foodKind];
        const base = '"amenity"~"^(restaurant|fast_food|food_court)$"';
        parts = ["node", "way"].flatMap((t) => [
          `${t}[${base}]["cuisine"~"${k.cuisine}"]${around};`,
          `${t}[${base}]["name"~"${k.name}"]${around};`,
        ]);
      } else {
        const amenity = foodKind === "all" ? "restaurant|fast_food|cafe|food_court" : foodKind;
        parts = ["node", "way"].map((t) => `${t}["amenity"~"^(${amenity})$"]${around};`);
      }
      const query = `[out:json][timeout:20];(${parts.join("")});out center 120;`;
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
      });
      if (!res.ok) throw new Error("status " + res.status);
      const data = await res.json();
      const list = (data.elements || [])
        .map((e) => {
          const t = e.tags || {};
          const name = t["name:ja"] || t.name;
          const elat = e.lat ?? e.center?.lat;
          const elon = e.lon ?? e.center?.lon;
          if (!name || elat == null || elon == null) return null;
          const cuisine = (t.cuisine || "")
            .split(";")
            .map((c) => FOOD_CUISINE_JA[c.trim()] || "")
            .filter(Boolean)
            .slice(0, 2)
            .join("・");
          return {
            id: e.type + e.id,
            name,
            lat: elat,
            lon: elon,
            dist: Math.round(foodDistanceM(lat, lon, elat, elon)),
            genre: cuisine || FOOD_AMENITY_JA[t.amenity] || "",
            hours: t.opening_hours || "",
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.dist - b.dist);
      setFoodResults(list);
      setFoodShowCount(10);
    } catch {
      setFoodError("お店の情報を取得できませんでした。時間をおいてもう一度お試しください。");
    } finally {
      setFoodLoading(false);
    }
  };
  // 現在地を取得して探す（取れないときは、場所を高精度で取り直し、それでもだめなら理由を出す）
  const searchNearbyFood = () => {
    if (foodLoading) return;
    setFoodError(null);
    if (!navigator.geolocation) {
      setFoodError("この端末（ブラウザ）では現在地を取得できません。下の「場所を入力して探す」をお使いください。");
      return;
    }
    setFoodLoading(true);
    const fail = (err) => {
      setFoodLoading(false);
      const code = err && err.code;
      const detail = `（エラー${code ?? "?"}${err && err.message ? "：" + err.message : ""}）`;
      setFoodError(
        detail +
        (code === 1
          ? "現在地の利用が許可されていません。iPhoneの「設定」→「プライバシーとセキュリティ」→「位置情報サービス」でSafari（ホーム画面から開いている場合は「Safari Webサイト」）を「アプリの使用中のみ許可」にしてください。許可できない場合は、下の「場所を入力して探す」をお使いください。"
          : code === 3
          ? "現在地の取得に時間がかかりすぎました（時間切れ）。屋外や電波のよい場所でもう一度お試しいただくか、下の「場所を入力して探す」をお使いください。"
          : "現在地を特定できませんでした。位置情報サービスがオフになっているか、電波が弱い可能性があります。下の「場所を入力して探す」もお使いいただけます。")
      );
    };
    const ok = (pos) => prepareFoodLoc(pos.coords.latitude, pos.coords.longitude);
    navigator.geolocation.getCurrentPosition(
      ok,
      (err) => {
        // 許可されていない場合以外は、高精度で1回だけ取り直す
        if (err && err.code === 1) return fail(err);
        navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };
  // 駅名・地名から探す（現在地が使えないとき用）
  const [foodPlace, setFoodPlace] = useState("");
  const [foodDest, setFoodDest] = useState("google"); // 探す先：google / tabelog
  const [foodLoc, setFoodLoc] = useState(null); // 取得した現在地 { lat, lon, area }
  // 現在地が取れたら、地名も調べて（食べログ用）、飛び先のリンクを出せる状態にする
  const prepareFoodLoc = async (lat, lon) => {
    setFoodLoading(true);
    let area = "";
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&accept-language=ja&lat=${lat}&lon=${lon}`);
      if (res.ok) {
        const a = (await res.json()).address || {};
        area = [a.city || a.town || a.village || a.county, a.suburb || a.neighbourhood || a.quarter || a.city_district]
          .filter(Boolean)
          .join(" ");
      }
    } catch {
      // 地名が調べられなくても、Googleマップなら座標でそのまま開ける
    }
    setFoodLoc({ lat, lon, area });
    setFoodLoading(false);
  };
  const searchFoodByPlace = async () => {
    const q = foodPlace.trim();
    if (!q || foodLoading) return;
    setFoodError(null);
    setFoodLoading(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ja&q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error("status " + res.status);
      const arr = await res.json();
      if (!arr.length) {
        setFoodLoading(false);
        setFoodError("その場所が見つかりませんでした。駅名や住所で入力してみてください。");
        return;
      }
      await searchFoodAt(parseFloat(arr[0].lat), parseFloat(arr[0].lon));
    } catch {
      setFoodLoading(false);
      setFoodError("場所を調べられませんでした。時間をおいてもう一度お試しください。");
    }
  };
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [dataManageOpen, setDataManageOpen] = useState(false);
  const [exportPassword, setExportPassword] = useState("");
  const [rememberExportPw, setRememberExportPw] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState(null);
  const [backupBannerDismissed, setBackupBannerDismissed] = useState(false);
  // クラウドに自動保存できている間は「まだバックアップしていません」を出さない（保存の表示を1つにまとめる）
  const cloud = useCloud();
  const cloudOn = cloud.enabled && !!cloud.code;
  const cloudTrouble = cloudOn && (cloud.status === "error" || cloud.status === "offline" || !!cloud.error);
  // 引き継ぎコードのある端末は、起動時の確かめが終わるまで「まだバックアップしていません」を出さない（開いた直後に帯が出て消え、画面がずれるため）
  const cloudWait = !cloud.checked && !cloudOn && (() => { try { return !!localStorage.getItem("dmlog_sync_code"); } catch { return false; } })();
  const [exportPinOpen, setExportPinOpen] = useState(false);
  const [exportPinDraft, setExportPinDraft] = useState("");
  const [exportPinTextMode, setExportPinTextMode] = useState(false);
  const [importPassword, setImportPassword] = useState("");
  const [pendingEncryptedImport, setPendingEncryptedImport] = useState(null);
  const [decryptLoading, setDecryptLoading] = useState(false);
  const [importMessage, setImportMessage] = useState(null);
  const [pendingImport, setPendingImport] = useState(null); // 読み込むファイル（読み方を選ぶ前）
  const [importBusy, setImportBusy] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [geminiUsage, setGeminiUsage] = useState({ day: "", count: 0, exhausted: false });
  useEffect(() => {
    const load = async () => setGeminiUsage(await readGeminiUsage());
    load();
    window.addEventListener("dmlog-gemini-usage", load);
    return () => window.removeEventListener("dmlog-gemini-usage", load);
  }, []);
  // 担当 a21：CPUの学習などを端末の保存容量がいっぱいで保存できなかったとき、上の帯で知らせる（src/lsSafe.js）
  useEffect(() => {
    const on = (e) => setError(`端末の保存容量がいっぱいで、${(e.detail && e.detail.what) || "データ"}を保存できませんでした。データを書き出してから、いらない写真などを消してください。`);
    window.addEventListener(STORAGE_FULL_EVENT, on);
    return () => window.removeEventListener(STORAGE_FULL_EVENT, on);
  }, []);
  // ほかの画面（スクショからデッキを作る など）から「Gemini APIキーを登録する」を押したとき、キーの入力欄を開く
  useEffect(() => {
    const open = () => {
      setDeckBuildOpen(false);
      setCardDbOpen(false);
      setLinksOpen(false);
      setMetaInputOpen(false);
      setFoodOpen(false);
      setDeckDbOpen(false);
      setDataManageOpen(false);
      setAiKeyOpen(true);
      setScreen("settings");
      setTimeout(() => {
        const el = document.getElementById("gemini-key-input");
        if (el) {
          el.scrollIntoView({ block: "center" });
          el.focus();
        }
      }, 300);
    };
    window.addEventListener("dmlog-open-gemini-key", open);
    return () => window.removeEventListener("dmlog-open-gemini-key", open);
  }, []);
  const geminiUsageLine = geminiApiKey ? (
    <div
      style={{
        ...styles.photoSavedNote,
        color: geminiUsage.exhausted || geminiUsage.count >= GEMINI_DAILY_LIMIT ? th("#b5432e") : undefined,
      }}
    >
      今日のAI利用：{Math.min(geminiUsage.count, GEMINI_DAILY_LIMIT)} / {GEMINI_DAILY_LIMIT}回（無料枠の目安）
      {geminiUsage.exhausted || geminiUsage.count >= GEMINI_DAILY_LIMIT
        ? "　上限に達しました。日本時間の夕方（17時ごろ）にリセットされます。"
        : geminiUsage.count >= GEMINI_DAILY_LIMIT - 4
        ? "　もうすぐ上限です。"
        : ""}
    </div>
  ) : null;
  const [geminiKeyDraft, setGeminiKeyDraft] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("gemini_api_key", false);
        if (res && res.value) {
          setGeminiApiKey(res.value);
          setGeminiKeyDraft(res.value);
        }
      } catch {
        // no key saved yet
      }
    })();
  }, []);

  // 相手デッキ図鑑・リンク集・外部データは全ての集計画面（タブ）で共通して使うため、
  // ボードごとではなく、起動時に一度だけ読み込む
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(DECK_PROFILES_KEY, false);
        setDeckProfiles(res ? JSON.parse(res.value) : []);
      } catch {
        setDeckProfiles([]);
      }
      try {
        const res = await window.storage.get(LINKS_KEY, false);
        setLinks(res ? JSON.parse(res.value) : []);
      } catch {
        setLinks([]);
      }
      try {
        const res = await window.storage.get(DECK_LISTS_KEY, false);
        const got = res ? JSON.parse(res.value) : [];
        // ほかの端末で消したデッキが、まとめた時にもどっていたら外す（deckKeep.js）
        const live = Array.isArray(got) ? dropDead(got) : [];
        setDeckLists(live);
        if (Array.isArray(got) && live.length !== got.length) window.storage.set(DECK_LISTS_KEY, JSON.stringify(live), false).catch(() => {});
      } catch {
        setDeckLists([]);
      }
      try {
        const res = await window.storage.get(EXTERNAL_META_KEY, false);
        setExternalMetaShares(res ? JSON.parse(res.value) : []);
      } catch {
        setExternalMetaShares([]);
      }
      try {
        const res = await window.storage.get(EXTERNAL_MATCHUPS_KEY, false);
        setExternalMatchups(res ? JSON.parse(res.value) : []);
      } catch {
        setExternalMatchups([]);
      }
      setGlobalDataReady(true);
    })();
  }, []);

  const saveGeminiKey = async () => {
    const key = geminiKeyDraft.trim();
    setGeminiApiKey(key);
    try {
      await window.storage.set("gemini_api_key", key, false);
      setImportMessage(key ? "Gemini APIキーを保存しました。" : "Gemini APIキーを削除しました。");
    } catch {
      setError("APIキーの保存に失敗しました。");
    }
  };

  const loadBoardData = async (boardId) => {
    setMatches(null);
    try {
      const res = await window.storage.get(keyFor(FORECAST_SNAPSHOTS_KEY, boardId), false);
      const parsed = res ? JSON.parse(res.value) : [];
      setForecastSnapshots(Array.isArray(parsed) ? parsed : []);
    } catch {
      setForecastSnapshots([]);
    }
    try {
      const res = await window.storage.get(keyFor(PERIOD_OVERRIDES_KEY, boardId), false);
      const parsed = res ? JSON.parse(res.value) : {};
      setPeriodOverrides(parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {});
    } catch {
      setPeriodOverrides({});
    }
    setEditingPeriodKey(null);
    loadedBoardRef.current = boardId;
    try {
      const res = await window.storage.get(keyFor(STORAGE_KEY, boardId), false);
      setMatches(res ? JSON.parse(res.value) : []);
    } catch {
      setMatches([]);
    }
    try {
      const res = await window.storage.get(keyFor(PHOTOS_KEY, boardId), false);
      setTournamentPhotos(res ? JSON.parse(res.value) : {});
    } catch {
      setTournamentPhotos({});
    }
    try {
      const res = await window.storage.get(keyFor(POINTS_KEY, boardId), false);
      setTournamentPoints(res ? JSON.parse(res.value) : []);
    } catch {
      setTournamentPoints([]);
    }
    try {
      const res = await window.storage.get(keyFor(SUGGESTIONS_KEY, boardId), false);
      const parsed = res ? JSON.parse(res.value) : null;
      setCarriedSuggestions(
        parsed && typeof parsed === "object"
          ? { ...EMPTY_SUGGESTIONS, ...parsed }
          : EMPTY_SUGGESTIONS
      );
    } catch {
      setCarriedSuggestions(EMPTY_SUGGESTIONS);
    }
    // deck profiles, links, and external meta/matchup data are shared across all boards
    // and are loaded once on startup instead (see the mount effect above), not per board
  };

  const initNormalBoards = async () => {
    let meta = { boards: [{ id: DEFAULT_BOARD_ID, name: "メイン" }], activeBoardId: DEFAULT_BOARD_ID };
    try {
      const res = await window.storage.get(BOARDS_META_KEY, false);
      if (res) {
        const parsed = JSON.parse(res.value);
        if (parsed && Array.isArray(parsed.boards) && parsed.boards.length > 0) {
          meta = parsed;
        }
      }
    } catch {
      // keep default meta
    }
    setBoards(meta.boards);
    setActiveBoardId(meta.activeBoardId || meta.boards[0].id);
    setBoardsLoaded(true);
    await loadBoardData(meta.activeBoardId || meta.boards[0].id);
  };

  useEffect(() => {
    initNormalBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const persistBoardsMeta = async (nextBoards, nextActiveId) => {
    try {
      await window.storage.set(
        BOARDS_META_KEY,
        JSON.stringify({ boards: nextBoards, activeBoardId: nextActiveId }),
        false
      );
    } catch {
      setError("集計画面の保存に失敗しました。もう一度お試しください。");
    }
  };

  const switchBoard = async (boardId) => {
    if (boardId === activeBoardId) return;
    setActiveBoardId(boardId);
    setFilter("all");
    setFilterValue(null);
    setSelectedDate(null);
    setCalendarOpen(false);
    setDeckDbOpen(false);
    setLinksOpen(false);
    setDataManageOpen(false);
    setPointsBreakdownOpen(false);
    setShowForm(false);
    setEditingId(null);
    setPeriodBannerDismissed(false);
    await loadBoardData(boardId);
    persistBoardsMeta(boards, boardId);
  };

  const createBoard = async () => {
    const name = `集計画面${boards.length + 1}`;
    const id = `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextBoards = [...boards, { id, name }];
    setBoards(nextBoards);
    await switchBoard(id);
    persistBoardsMeta(nextBoards, id);
  };

  // 現在のタブのサジェスト候補(引き継ぎ分+記録から集計)を新しいタブへ保存する
  const saveCarriedSuggestionsFor = async (newId) => {
    const carried = {};
    SUGGESTION_FIELDS.forEach((f) => {
      carried[f] = mergedSuggestionCounts(matches, carriedSuggestions, f);
    });
    try {
      await window.storage.set(keyFor(SUGGESTIONS_KEY, newId), JSON.stringify(carried), false);
    } catch {
      // 保存に失敗しても新規タブ自体は作成する
    }
  };

  const createBoardForCurrentPeriod = async () => {
    const name = formatPeriodLabel(getPeriodKey(todayInputValue()));
    const id = `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await saveCarriedSuggestionsFor(id);
    const nextBoards = [...boards, { id, name }];
    setBoards(nextBoards);
    await switchBoard(id);
    persistBoardsMeta(nextBoards, id);
  };

  const duplicateBoard = async () => {
    const cur = boards.find((b) => b.id === activeBoardId);
    const id = `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await saveCarriedSuggestionsFor(id);
    const nextBoards = [...boards, { id, name: `${cur ? cur.name : "タブ"}のコピー` }];
    setBoards(nextBoards);
    setBoardManage(null);
    await switchBoard(id);
    persistBoardsMeta(nextBoards, id);
  };

  const renameBoard = (id, name) => {
    if (!name.trim()) return;
    const nextBoards = boards.map((b) => (b.id === id ? { ...b, name: name.trim() } : b));
    setBoards(nextBoards);
    persistBoardsMeta(nextBoards, activeBoardId);
    setBoardManage(null);
  };

  const deleteBoard = async (id) => {
    if (boards.length <= 1) return;
    const nm = (boards.find((b) => b.id === id) || {}).name || "";
    if (!window.confirm(`集計画面「${nm}」を削除しますか？この画面の記録・写真・ポイントも消えます。`)) return;
    const nextBoards = boards.filter((b) => b.id !== id);
    setBoards(nextBoards);
    setBoardManage(null);
    const nextActive = id === activeBoardId ? nextBoards[0].id : activeBoardId;
    if (id === activeBoardId) {
      setActiveBoardId(nextActive);
      await loadBoardData(nextActive);
    }
    persistBoardsMeta(nextBoards, nextActive);
    // best-effort cleanup of that board's stored data
    if (id !== DEFAULT_BOARD_ID) {
      [STORAGE_KEY, PHOTOS_KEY, POINTS_KEY, DECK_PROFILES_KEY, SUGGESTIONS_KEY, FORECAST_SNAPSHOTS_KEY, PERIOD_OVERRIDES_KEY].forEach(async (base) => {
        try {
          const res = await window.storage.get(keyFor(base, id), false);
          if (res) await window.storage.delete(keyFor(base, id), res.version);
        } catch {
          // ignore
        }
      });
    }
  };

  const persist = async (next) => {
    const prev = matches;
    setMatches(next);
    try {
      await window.storage.set(keyFor(STORAGE_KEY, activeBoardId), JSON.stringify(next), false);
      return true;
    } catch {
      setMatches(prev);
      setError(
        "保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
      return false;
    }
  };

  const persistPhotos = async (next, prevOverride) => {
    const prev = prevOverride !== undefined ? prevOverride : tournamentPhotos;
    setTournamentPhotos(next);
    try {
      await window.storage.set(keyFor(PHOTOS_KEY, activeBoardId), JSON.stringify(next), false);
    } catch {
      setTournamentPhotos(prev);
      setError(
        "写真の保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
    }
  };

  const savePhoto = (tKey, dataUrl) => {
    const photo = {
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      dataUrl,
      addedAt: new Date().toISOString(),
    };
    // functional update so back-to-back calls (e.g. adding two photos quickly) never
    // overwrite each other with a stale snapshot of tournamentPhotos
    setTournamentPhotos((prev) => {
      const next = {
        ...prev,
        [tKey]: [...(prev[tKey] || []), photo],
      };
      persistPhotos(next, prev);
      return next;
    });
  };

  const deletePhoto = (tKey, id) => {
    setTournamentPhotos((prev) => {
      const next = {
        ...prev,
        [tKey]: (prev[tKey] || []).filter((p) => p.id !== id),
      };
      persistPhotos(next, prev);
      return next;
    });
  };

  const persistPoints = async (next) => {
    const prev = tournamentPoints;
    setTournamentPoints(next);
    try {
      await window.storage.set(keyFor(POINTS_KEY, activeBoardId), JSON.stringify(next), false);
      return true;
    } catch {
      setTournamentPoints(prev);
      setError(
        "ポイントの保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
      return false;
    }
  };

  // 参加人数・順位が揃ったらポイント欄を自動で埋める。
  // ポイント欄が空、または前回の自動入力のままの場合だけ上書きする（手入力した値は守る）
  const applyAutoPointsMain = (nextParticipants, nextRank, nextJudge = judgeBonus) => {
    const r = calcTournamentPoints(nextParticipants, nextRank, nextJudge);
    if (r && r.ok && (pointsAuto || points === "")) {
      setPoints(String(r.points));
      setPointsAuto(true);
    }
  };

  const applyAutoPointsEdit = (nextParticipants, nextRank, nextJudge = judgeBonusEdit) => {
    const r = calcTournamentPoints(nextParticipants, nextRank, nextJudge);
    if (r && r.ok && (pointsAutoEdit || pointsEditDraft === "")) {
      setPointsEditDraft(String(r.points));
      setPointsAutoEdit(true);
    }
  };

  const parsePromoCount = (v) => {
    if (v === "" || v == null || Number.isNaN(Number(v))) return undefined;
    return Math.max(0, Math.floor(Number(v)));
  };

  const savePoints = (
    tournamentName,
    dateStr,
    pts,
    rank,
    deck,
    alwaysReflectFlag,
    winnerPromoFlag,
    best8PromoFlag,
    participantsValue,
    judgeBonusValue
  ) => {
    const hasPoints = pts !== "" && !Number.isNaN(Number(pts));
    const hasRank = rank !== "" && rank != null && !Number.isNaN(Number(rank));
    if (!tournamentName || (!hasPoints && !hasRank)) return;
    const existingIdx = tournamentPoints.findIndex(
      (p) => p.tournament === tournamentName && p.date === dateStr
    );
    const entry = {
      id:
        existingIdx >= 0
          ? tournamentPoints[existingIdx].id
          : `pt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      tournament: tournamentName,
      date: dateStr,
      points: hasPoints ? Number(pts) : existingIdx >= 0 ? tournamentPoints[existingIdx].points : 0,
      rank: hasRank ? Number(rank) : existingIdx >= 0 ? tournamentPoints[existingIdx].rank : null,
      deck: (deck || "").trim() || (existingIdx >= 0 ? tournamentPoints[existingIdx].deck : ""),
      alwaysReflect: !!alwaysReflectFlag,
      // 枚数は空欄なら自動判定。旧データのチェックボックス値は新しい枚数に置き換える
      // 引数が渡されなかった場合(null/undefined)は、すでにある値をそのまま残す
      winnerPromoCount:
        winnerPromoFlag == null
          ? existingIdx >= 0
            ? tournamentPoints[existingIdx].winnerPromoCount
            : undefined
          : parsePromoCount(winnerPromoFlag),
      best8PromoCount:
        best8PromoFlag == null
          ? existingIdx >= 0
            ? tournamentPoints[existingIdx].best8PromoCount
            : undefined
          : parsePromoCount(best8PromoFlag),
      winnerPromoFlag:
        winnerPromoFlag == null && existingIdx >= 0 ? tournamentPoints[existingIdx].winnerPromoFlag : undefined,
      best8PromoFlag:
        best8PromoFlag == null && existingIdx >= 0 ? tournamentPoints[existingIdx].best8PromoFlag : undefined,
      participants:
        participantsValue !== "" && participantsValue != null && !Number.isNaN(Number(participantsValue))
          ? Math.floor(Number(participantsValue))
          : existingIdx >= 0
          ? tournamentPoints[existingIdx].participants
          : undefined,
      judgeBonus:
        judgeBonusValue != null
          ? !!judgeBonusValue
          : existingIdx >= 0
          ? tournamentPoints[existingIdx].judgeBonus
          : undefined,
    };
    const next =
      existingIdx >= 0
        ? tournamentPoints.map((p, i) => (i === existingIdx ? entry : p))
        : [...tournamentPoints, entry];
    persistPoints(next);
  };

  const deletePoints = (id) => {
    persistPoints(tournamentPoints.filter((p) => p.id !== id));
  };

  const resizeImage = (file, maxDim = 1100, quality = 0.72) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          resolve(drawToCompressedDataUrl(img, maxDim, quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  // re-encodes an already-stored data URL at a smaller size/quality, used to shrink
  // photos that were saved before compression was tightened, or to reclaim space on demand
  const recompressDataUrl = (dataUrl, maxDim = 1000, quality = 0.68) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(drawToCompressedDataUrl(img, maxDim, quality));
      img.onerror = reject;
      img.src = dataUrl;
    });

  const persistProfiles = async (next) => {
    const prev = deckProfiles;
    setDeckProfiles(next);
    try {
      await window.storage.set(DECK_PROFILES_KEY, JSON.stringify(next), false);
    } catch {
      setDeckProfiles(prev);
      setError(
        "デッキ図鑑の保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
    }
  };

  // when a match is recorded with an opponent deck type that isn't in the compendium yet,
  // add a minimal entry automatically so it shows up ready to fill in later
  const ensureDeckProfilesExist = (deckTypeNames, baseProfiles = deckProfiles) => {
    const existing = new Set(
      baseProfiles.map((p) => (p.deckType || "").trim()).filter(Boolean)
    );
    const newOnes = [
      ...new Set(deckTypeNames.map((n) => (n || "").trim()).filter(Boolean)),
    ].filter((n) => !existing.has(n));
    if (newOnes.length === 0) return;
    const newProfiles = newOnes.map((n) => ({
      id: `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      deckType: n,
      finish: "",
      icon: "",
      category: "",
      link: "",
      photos: [],
    }));
    persistProfiles([...newProfiles, ...baseProfiles]);
  };

  // 図鑑の「別名」を引いて、どの表記で入力されても同じ(代表の)デッキ名にそろえる
  const deckAliasMap = useMemo(() => {
    const map = {};
    deckProfiles.forEach((p) => {
      const canon = (p.deckType || "").trim();
      if (!canon) return;
      map[normDeckName(canon)] = canon;
      (p.aliases || []).forEach((a) => {
        const k = normDeckName(a);
        if (k) map[k] = canon;
      });
    });
    return map;
  }, [deckProfiles]);

  const canonicalDeckName = (name) => {
    const t = (name || "").trim();
    if (!t) return t;
    return deckAliasMap[normDeckName(t)] || t;
  };

  const removeDeckAlias = (profileId, alias) => {
    persistProfiles(
      deckProfiles.map((p) =>
        p.id === profileId ? { ...p, aliases: (p.aliases || []).filter((a) => a !== alias) } : p
      )
    );
  };

  // 外部データなどで入ってきたデッキ名のうち、図鑑にない名前が図鑑の既存デッキと近ければ
  // 「統合しますか？」を表示する。統合すると別名として登録され、どちらを入力しても同じデッキとして扱う。
  const withDeckMergeCheck = (incomingNames, proceed) => {
    const unique = [...new Set(incomingNames.map((n) => (n || "").trim()).filter(Boolean))];
    const known = new Set(deckProfiles.map((p) => normDeckName(p.deckType)));
    const pairs = [];
    unique.forEach((name) => {
      const key = normDeckName(name);
      if (known.has(key) || deckAliasMap[key]) return;
      let best = null;
      deckProfiles.forEach((p) => {
        if (!(p.deckType || "").trim()) return;
        if ((p.distinct || []).includes(name)) return;
        const sc = deckNameSimilarity(name, p.deckType);
        if (sc >= 0.6 && (!best || sc > best.score)) best = { p, score: sc };
      });
      if (best) {
        pairs.push({ incoming: name, candidateId: best.p.id, candidate: best.p.deckType, merge: true });
      }
    });
    const ctx = { profiles: deckProfiles, meta: externalMetaShares, xm: externalMatchups };
    if (pairs.length === 0) {
      proceed((n) => canonicalDeckName(n), ctx);
      return;
    }
    setMergePrompt({ pairs, proceed });
  };

  const confirmMerge = () => {
    if (!mergePrompt) return;
    const { pairs, proceed } = mergePrompt;
    setMergePrompt(null);
    const accepted = pairs.filter((x) => x.merge);
    const declined = pairs.filter((x) => !x.merge);
    const localMap = {};
    accepted.forEach((x) => {
      localMap[x.incoming] = x.candidate;
    });
    const mapper = (n) => {
      const t = (n || "").trim();
      return localMap[t] || canonicalDeckName(t);
    };
    const uniq = (arr) => [...new Set(arr)];
    const updatedProfiles = deckProfiles.map((p) => {
      const acc = accepted.filter((x) => x.candidateId === p.id).map((x) => x.incoming);
      const dec = declined.filter((x) => x.candidateId === p.id).map((x) => x.incoming);
      if (acc.length === 0 && dec.length === 0) return p;
      return {
        ...p,
        aliases: uniq([...(p.aliases || []), ...acc]),
        distinct: uniq([...(p.distinct || []), ...dec]),
      };
    });
    // すでに記録済みのデータに別名で入っていたものも、代表の名前にそろえる
    const rewriteName = (n) => localMap[(n || "").trim()] || n;
    let nextMeta = externalMetaShares;
    let nextXm = externalMatchups;
    if (accepted.length > 0) {
      nextMeta = externalMetaShares.map((e) => ({ ...e, deckType: rewriteName(e.deckType) }));
      nextXm = externalMatchups.map((e) => ({
        ...e,
        myDeck: rewriteName(e.myDeck),
        opponentDeck: rewriteName(e.opponentDeck),
      }));
      persistExternalMeta(nextMeta);
      persistExternalMatchups(nextXm);
      if (matches && matches.length > 0) {
        persist(
          matches.map((m) => ({
            ...m,
            opponentDeck: rewriteName(m.opponentDeck),
            myDeck: rewriteName(m.myDeck),
          }))
        );
      }
    }
    persistProfiles(updatedProfiles);
    proceed(mapper, { profiles: updatedProfiles, meta: nextMeta, xm: nextXm });
  };

  // 図鑑にすでに登録されているデッキ同士で、名前が近いものの組を探す
  const findSimilarProfilePairs = () => {
    const pairs = [];
    for (let i = 0; i < deckProfiles.length; i++) {
      for (let j = i + 1; j < deckProfiles.length; j++) {
        const a = deckProfiles[i];
        const b = deckProfiles[j];
        const an = (a.deckType || "").trim();
        const bn = (b.deckType || "").trim();
        if (!an || !bn) continue;
        if ((a.distinct || []).includes(bn) || (b.distinct || []).includes(an)) continue;
        const sc = deckNameSimilarity(an, bn);
        if (sc >= 0.6) pairs.push({ a, b, score: sc });
      }
    }
    return pairs.sort((x, y) => y.score - x.score).slice(0, 30);
  };

  // dropId のデッキを keepId のデッキへ統合する（名前は別名として残り、記録も代表名にそろえる）
  const mergeProfiles = (keepId, dropId) => {
    const keep = deckProfiles.find((p) => p.id === keepId);
    const drop = deckProfiles.find((p) => p.id === dropId);
    if (!keep || !drop) return;
    const keepName = (keep.deckType || "").trim();
    const dropName = (drop.deckType || "").trim();
    const uniq = (arr) => [...new Set(arr.filter(Boolean))];
    const merged = {
      ...keep,
      aliases: uniq([...(keep.aliases || []), dropName, ...(drop.aliases || [])]).filter((x) => x !== keepName),
      distinct: uniq([...(keep.distinct || []), ...(drop.distinct || [])]),
      similarDecks: uniq([...(keep.similarDecks || []), ...(drop.similarDecks || [])]).filter(
        (x) => x !== keepName && x !== dropName
      ),
      photos: [...(keep.photos || []), ...(drop.photos || [])],
      finish: keep.finish || drop.finish || "",
      icon: keep.icon || drop.icon || "",
      category: keep.category || drop.category || "",
    };
    const droppedNames = new Set([dropName, ...(drop.aliases || [])].map((n) => (n || "").trim()));
    const rewrite = (n) => (droppedNames.has((n || "").trim()) ? keepName : n);
    const nextProfiles = deckProfiles
      .filter((p) => p.id !== dropId)
      .map((p) => {
        if (p.id === keepId) return merged;
        if (!Array.isArray(p.similarDecks) || !p.similarDecks.some((x) => droppedNames.has(x))) return p;
        return { ...p, similarDecks: uniq(p.similarDecks.map(rewrite)).filter((x) => x !== (p.deckType || "").trim()) };
      });
    persistProfiles(nextProfiles);
    persistExternalMeta(externalMetaShares.map((e) => ({ ...e, deckType: rewrite(e.deckType) })));
  };

  const markProfilesDistinct = (aId, bId) => {
    const a = deckProfiles.find((p) => p.id === aId);
    const b = deckProfiles.find((p) => p.id === bId);
    if (!a || !b) return;
    persistProfiles(
      deckProfiles.map((p) => {
        if (p.id === aId) return { ...p, distinct: [...new Set([...(p.distinct || []), (b.deckType || "").trim()])] };
        if (p.id === bId) return { ...p, distinct: [...new Set([...(p.distinct || []), (a.deckType || "").trim()])] };
        return p;
      })
    );
  };

  const openProfileForm = (profile) => {
    if (profile) {
      setEditingProfileId(profile.id);
      setProfileDeckType(profile.deckType || "");
      setProfileFinish(profile.finish || "");
      setProfileIconImage(profile.icon || "");
      setProfileCategory(profile.category || "");
      setProfileSimilarDecks(profile.similarDecks || []);
      setSimilarQuery("");
      setSimilarShowAll(false);
      setProfilePhotos(profile.photos || []);
      setProfileCards(profile.cards || []);
      setProfileDeckListId(profile.deckListId || null);
    } else {
      setEditingProfileId(null);
      setProfileDeckType("");
      setProfileFinish("");
      setProfileIconImage("");
      setProfileCategory("");
      setProfileSimilarDecks([]);
      setSimilarQuery("");
      setSimilarShowAll(false);
      setProfilePhotos([]);
      setProfileCards([]);
      setProfileDeckListId(null);
    }
    setProfileForm(true);
  };

  const closeProfileForm = () => {
    setProfileForm(false);
    setEditingProfileId(null);
  };

  const toggleProfileSimilarDeck = (deckName) => {
    setProfileSimilarDecks((prev) =>
      prev.includes(deckName) ? prev.filter((d) => d !== deckName) : [...prev, deckName]
    );
  };

  const handleProfileIconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setProfileIconLoading(true);
    try {
      const dataUrl = await resizeImage(file, 200, 0.85);
      setProfileIconImage(dataUrl);
    } catch {
      setError("アイコン画像の読み込みに失敗しました。もう一度お試しください。");
    } finally {
      setProfileIconLoading(false);
    }
  };

  const saveProfile = () => {
    if (!profileDeckType.trim()) return;
    if (editingProfileId) {
      persistProfiles(
        deckProfiles.map((p) =>
          p.id === editingProfileId
            ? {
                ...p,
                deckType: profileDeckType.trim(),
                finish: profileFinish.trim(),
                icon: profileIconImage,
                category: profileCategory,
                similarDecks: profileSimilarDecks,
                photos: profilePhotos,
                cards: profileCards,
                deckListId: profileDeckListId,
              }
            : p
        )
      );
    } else {
      persistProfiles([
        {
          id: `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          deckType: profileDeckType.trim(),
          finish: profileFinish.trim(),
          icon: profileIconImage,
          category: profileCategory,
          similarDecks: profileSimilarDecks,
          photos: profilePhotos,
          cards: profileCards,
          deckListId: profileDeckListId,
        },
        ...deckProfiles,
      ]);
    }
    closeProfileForm();
  };

  const deleteProfile = (id) => {
    persistProfiles(deckProfiles.filter((p) => p.id !== id));
  };

  const recompressAllPhotos = async () => {
    setRecompressLoading(true);
    setRecompressMessage(null);
    try {
      const nextTournamentPhotos = {};
      for (const [key, photos] of Object.entries(tournamentPhotos)) {
        nextTournamentPhotos[key] = await Promise.all(
          photos.map(async (p) => {
            try {
              return { ...p, dataUrl: await recompressDataUrl(p.dataUrl) };
            } catch {
              return p; // keep the original if this particular photo fails to re-encode
            }
          })
        );
      }
      await persistPhotos(nextTournamentPhotos, tournamentPhotos);

      const nextProfiles = await Promise.all(
        deckProfiles.map(async (p) => {
          if (!p.photos || p.photos.length === 0) return p;
          const photos = await Promise.all(
            p.photos.map(async (ph) => {
              try {
                return { ...ph, dataUrl: await recompressDataUrl(ph.dataUrl) };
              } catch {
                return ph;
              }
            })
          );
          return { ...p, photos };
        })
      );
      await persistProfiles(nextProfiles);

      setRecompressMessage("写真を圧縮しました。");
    } catch {
      setError("圧縮中にエラーが発生しました。もう一度お試しください。");
    } finally {
      setRecompressLoading(false);
    }
  };

  const persistDeckLists = async (next) => {
    const prev = deckLists;
    noteVers(prev, next, matches); // 案41
    setDeckLists(next);
    // 図鑑に追加済みのデッキは、元のリストを直したらその内容に合わせる
    const byId = new Map(next.map((l) => [l.id, l]));
    if (deckProfiles.some((p) => p.deckListId && byId.has(p.deckListId) && byId.get(p.deckListId).cards !== p.cards)) {
      persistProfiles(deckProfiles.map((p) => (p.deckListId && byId.has(p.deckListId) ? { ...p, cards: byId.get(p.deckListId).cards || [] } : p)));
    }
    try {
      await window.storage.set(DECK_LISTS_KEY, JSON.stringify(next), false);
    } catch {
      setDeckLists(prev);
      setError("デッキリストの保存に失敗しました。端末の保存容量が上限に達している可能性があります。");
    }
  };

  // 画面からの保存（デッキ作成・CPUと構築・カード図鑑から）：カードが1枚もない新しいデッキは入れない。書き出しの読み込みは persistDeckLists のまま
  // 消したデッキは「最近消したデッキ」に30日残す（deckKeep.js）。ほかの端末で消した物は、ここで書きもどさない
  const saveDeckLists = (next) => {
    const list = dropNewEmpty(deckLists, next);
    trashRemoved(deckLists, list);
    return persistDeckLists(dropDead(list));
  };

  // デッキのフォーマットの自動分類を入れたあと、はじめて開いた時に一度だけ「保存されているデッキを正しい分類に直すか」を聞く。
  // 答えはどちらでも dmlog_fmt_reclass に残し、二度と聞かない（書き出し・引き継ぎコードにも入るので、ほかの端末でも聞かない）。
  // 変わるデッキがなければ聞かずに済ませる。デッキがまだない時（引き継ぎ前など）は印を付けずに待つ
  const fmtAsked = useRef(false);
  useEffect(() => {
    if (!globalDataReady || fmtAsked.current) return;
    let done = false;
    try {
      done = !!window.localStorage.getItem("dmlog_fmt_reclass");
    } catch {
      done = true;
    }
    if (done || !deckLists.some((l) => l && l.format !== "duepa" && (l.cards || []).length)) return;
    fmtAsked.current = true;
    const mark = (v) => {
      try {
        window.localStorage.setItem("dmlog_fmt_reclass", JSON.stringify({ v, at: new Date().toISOString() }));
      } catch {
        // ignore
      }
    };
    Promise.all([loadCards(), refreshRegulation()])
      .then(([db]) => {
        const { next, changed } = reclassDeckLists(deckLists, db);
        if (!changed) {
          mark("same");
          return;
        }
        const yes = window.confirm(
          `デッキのフォーマット（アドバンス・オリジナル・殿堂ゼロ）を、保存の時に中身から自動で決めるようにしました。\n\n保存されているデッキのうち ${changed}件 の分類が変わります。保存されているレギュレーションを正しいものに変更しますか？\n\n（OK＝変更する／キャンセル＝今のまま。この確認は一度だけです）`
        );
        mark(yes ? "changed" : "kept");
        if (yes) persistDeckLists(next);
      })
      .catch(() => {
        fmtAsked.current = false; // カードが読めなかった時は次に開いた時にもう一度
      });
  }, [globalDataReady, deckLists]);

  // 今週の Tier1〜2 のサンプルを相手デッキ図鑑にも入れる（実験機能を開いた端末だけ。tierSamples.js の syncTierProfiles）。
  // 取り込みのたび（週が変わった時）に、変わったリストを置きかえ、Tier 外に落ちた自動のデッキは図鑑に出さない
  const profilesRef = useRef(deckProfiles);
  profilesRef.current = deckProfiles;
  useEffect(() => {
    if (!labOk || !globalDataReady) return undefined;
    const run = () => {
      const r = syncTierProfiles(profilesRef.current, loadTier());
      if (r.changed) persistProfiles(r.next);
    };
    run();
    window.addEventListener(TIER_EVENT, run);
    return () => window.removeEventListener(TIER_EVENT, run);
  }, [labOk, globalDataReady]);

  // デッキリスト作成画面のリストを、相手デッキ図鑑のデッキに付ける（profileId が null なら新しく登録）
  const attachDeckListToProfile = (list, profileId, newName) => {
    if (profileId) {
      const p = deckProfiles.find((x) => x.id === profileId);
      persistProfiles(deckProfiles.map((x) => (x.id === profileId ? { ...x, cards: list.cards || [], deckListId: list.id } : x)));
      return p ? p.deckType : "";
    }
    const name = canonicalDeckName(newName || list.name);
    const existing = deckProfiles.find((x) => (x.deckType || "").trim() === name);
    if (existing) {
      persistProfiles(deckProfiles.map((x) => (x.id === existing.id ? { ...x, cards: list.cards || [], deckListId: list.id } : x)));
      return existing.deckType;
    }
    persistProfiles([
      {
        id: `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        deckType: name,
        finish: "",
        icon: "",
        category: "",
        link: "",
        photos: [],
        cards: list.cards || [],
        deckListId: list.id,
      },
      ...deckProfiles,
    ]);
    return name;
  };

  // カード図鑑から、デッキリストに1枚追加する（"__new" なら新しいリストを作る）
  const addCardToDeckList = (listId, cardName) => {
    if (listId === "__new") {
      const entry = {
        id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: `新しいデッキ ${deckLists.length + 1}`,
        cards: [{ n: cardName, q: 1 }],
        updatedAt: new Date().toISOString(),
      };
      saveDeckLists([entry, ...deckLists]);
      return { id: entry.id, name: entry.name };
    }
    const l = deckLists.find((x) => x.id === listId);
    if (!l) return null;
    persistDeckLists(
      deckLists.map((x) => {
        if (x.id !== listId) return x;
        const cards = x.cards || [];
        const hit = cards.find((c) => c.n === cardName);
        return { ...x, updatedAt: new Date().toISOString(), cards: hit ? cards.map((c) => (c.n === cardName ? { ...c, q: c.q + 1 } : c)) : [...cards, { n: cardName, q: 1 }] };
      })
    );
    return { id: l.id, name: l.name };
  };

  const persistLinks = async (next) => {
    const prev = links;
    setLinks(next);
    try {
      await window.storage.set(LINKS_KEY, JSON.stringify(next), false);
    } catch {
      setLinks(prev);
      setError(
        "リンクの保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
    }
  };

  const addLink = () => {
    if (!linkUrl.trim()) return;
    let url = linkUrl.trim();
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    const entry = {
      id: `lk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: linkTitle.trim() || url,
      url,
    };
    persistLinks([entry, ...links]);
    setLinkTitle("");
    setLinkUrl("");
  };

  const deleteLink = (id) => {
    persistLinks(links.filter((l) => l.id !== id));
  };

  const persistExternalMeta = async (next) => {
    const prev = externalMetaShares;
    setExternalMetaShares(next);
    try {
      await window.storage.set(EXTERNAL_META_KEY, JSON.stringify(next), false);
    } catch {
      setExternalMetaShares(prev);
      setError(
        "メタデータの保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
    }
  };

  // 田園補完計画の週間使用率を、まだない週だけ自動で足す（src/metaAuto.js）。手で入れた・直した週と、足したあとに消した週には触らない
  const [metaAutoWeeks, setMetaAutoWeeks] = useState({}); // weekKey → 記事のURL（出典の表示用）
  const metaAutoRef = useRef({});
  metaAutoRef.current = { meta: externalMetaShares, profiles: deckProfiles, persist: persistExternalMeta };
  const metaAutoReady = globalDataReady && boardsLoaded && !cloudWait;
  useEffect(() => {
    if (!metaAutoReady) return undefined;
    let alive = true;
    loadMetaWeeks().then((weeks) => {
      if (!alive || !weeks) return;
      setMetaAutoWeeks(Object.fromEntries(weeks.map((w) => [w.weekKey, w.url])));
      const { meta, profiles, persist } = metaAutoRef.current;
      const done = loadDone();
      const { entries, added } = newWeekEntries(weeks, { meta, profiles, done });
      if (!added.length) return;
      persist([...meta, ...entries]);
      saveDone([...done, ...added]);
      setMetaMultiNote(`${METAPASTE_SOURCE.name}から自動で足しました：${added.map((wk) => formatWeekLabel(wk)).join("、")}`);
    });
    return () => {
      alive = false;
    };
  }, [metaAutoReady]);

  const persistPeriodOverrides = async (next) => {
    setPeriodOverrides(next);
    try {
      await window.storage.set(keyFor(PERIOD_OVERRIDES_KEY, activeBoardId), JSON.stringify(next), false);
    } catch {
      setError("集計の手入力値を保存できませんでした。端末の保存容量を確認してください。");
    }
  };

  const savePeriodOverride = (periodKey) => {
    const num = (v) => (v === "" || Number.isNaN(Number(v)) ? undefined : Math.max(0, Math.floor(Number(v))));
    const entry = {
      reflected: num(periodEditDraft.reflected),
      excluded: num(periodEditDraft.excluded),
      winnerPromo: num(periodEditDraft.winnerPromo),
      best8Promo: num(periodEditDraft.best8Promo),
    };
    const next = { ...periodOverrides };
    if (Object.values(entry).every((v) => v === undefined)) delete next[periodKey];
    else next[periodKey] = entry;
    persistPeriodOverrides(next);
    setEditingPeriodKey(null);
  };

  const persistForecastSnapshots = async (next) => {
    setForecastSnapshots(next);
    try {
      await window.storage.set(keyFor(FORECAST_SNAPSHOTS_KEY, activeBoardId), JSON.stringify(next), false);
    } catch {
      // 予想の履歴は補助データなので、保存に失敗しても続行する
    }
  };

  const persistExternalMatchups = async (next) => {
    const prev = externalMatchups;
    setExternalMatchups(next);
    try {
      await window.storage.set(EXTERNAL_MATCHUPS_KEY, JSON.stringify(next), false);
    } catch {
      setExternalMatchups(prev);
      setError(
        "デッキ相性データの保存に失敗しました。端末の保存容量が上限に達している可能性があります。不要な写真を削除するか、データを書き出してから空き容量を確保してください。"
      );
    }
  };

  const metaWeekKey = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + metaWeekOffset * 7);
    return toDateInputValue(getWeekStart(base).toISOString());
  }, [metaWeekOffset]);

  useEffect(() => {
    if (!metaInputOpen) return;
    const existing = externalMetaShares.filter((e) => e.weekKey === metaWeekKey);
    setMetaRows(
      existing.length > 0
        ? existing.map((e) => ({ deckType: e.deckType, percentage: String(e.percentage), ...(e.src ? { src: e.src } : {}) }))
        : [{ deckType: "", percentage: "" }]
    );
    setMetaOcrError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metaWeekKey, metaInputOpen]);

  const updateMetaRow = (idx, patch) => {
    setMetaRows((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addMetaRow = () => setMetaRows((rows) => [...rows, { deckType: "", percentage: "" }]);

  const removeMetaRow = (idx) => {
    setMetaRows((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== idx) : rows));
  };

  const saveMetaRows = () => {
    const cleanRows = metaRows
      .map((r) => ({ deckType: r.deckType.trim(), percentage: Number(r.percentage), src: r.src }))
      .filter((r) => r.deckType && !Number.isNaN(r.percentage) && r.percentage > 0);
    withDeckMergeCheck(
      cleanRows.map((r) => r.deckType),
      (mapName, ctx) => {
        const others = ctx.meta.filter((e) => e.weekKey !== metaWeekKey);
        // 同じ週に、統合の結果同じデッキになった行は割合を合算する
        const merged = {};
        const srcOf = {};
        cleanRows.forEach((r) => {
          const name = mapName(r.deckType);
          merged[name] = (merged[name] || 0) + r.percentage;
          if (r.src && !srcOf[name]) srcOf[name] = r.src;
        });
        const entries = Object.keys(merged).map((name) => ({
          id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          weekKey: metaWeekKey,
          deckType: name,
          percentage: Math.round(merged[name] * 10) / 10,
          // 記事の名前（貼り付け・画像から入れたとき）。次に同じ名前が来たら、ここで直した名前に寄せる
          ...(srcOf[name] ? { src: srcOf[name] } : {}),
        }));
        persistExternalMeta([...others, ...entries]);
        ensureDeckProfilesExist(Object.keys(merged), ctx.profiles);
      }
    );
  };

  // 田園補完計画の「オリジナルCS入賞数ランキング」の記事の文を貼り付けて、その週（複数週でも可）の使用率として登録する（src/metaPaste.js）
  const applyMetaPaste = (text) => {
    setMetaOcrError(null);
    setMetaMultiNote(null);
    const weeks = parseRankingText(text, todayInputValue()).filter((w) => w.weekKey);
    if (weeks.length === 0) {
      setMetaOcrError("入賞数ランキングが見つかりませんでした。記事の「入賞数1位(…件、…%)」から下をコピーして、もう一度貼り付けてください。");
      setMetaPasteOpen(true);
      return;
    }
    const ctx0 = { profiles: deckProfiles, meta: externalMetaShares };
    const byWeek = {};
    weeks.forEach((w) => {
      byWeek[w.weekKey] = toMetaRows(w, ctx0);
    });
    const allNames = Object.values(byWeek).flatMap((rows) => rows.map((r) => r.deckType));
    withDeckMergeCheck(allNames, (mapName, ctx) => {
      const weekKeys = Object.keys(byWeek).sort();
      const others = ctx.meta.filter((x) => !weekKeys.includes(x.weekKey));
      const entries = [];
      const profileNames = [];
      weekKeys.forEach((wk) => {
        const merged = {};
        const srcOf = {};
        byWeek[wk].forEach((r) => {
          const name = mapName(r.deckType);
          merged[name] = (merged[name] || 0) + r.percentage;
          if (!srcOf[name]) srcOf[name] = r.src;
        });
        Object.keys(merged).forEach((name) => {
          entries.push({
            id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            weekKey: wk,
            deckType: name,
            percentage: Math.round(merged[name] * 10) / 10,
            src: srcOf[name],
          });
          if (merged[name] >= 1) profileNames.push(name);
        });
      });
      persistExternalMeta([...others, ...entries]);
      ensureDeckProfilesExist(profileNames, ctx.profiles);
      // 表示する週を、貼り付けた一番新しい週に合わせる
      const last = weekKeys[weekKeys.length - 1];
      const cur = new Date(getWeekKey(todayInputValue() + "T00:00:00") + "T00:00:00").getTime();
      const off = Math.round((new Date(last + "T00:00:00").getTime() - cur) / (7 * 24 * 60 * 60 * 1000));
      setMetaWeekOffset(Math.min(0, off));
      setMetaPasteText("");
      setMetaPasteOpen(false);
      setMetaMultiNote(
        `${METAPASTE_SOURCE.name}から${weekKeys.length}週分を登録しました：` +
          weekKeys.map((wk) => `${formatWeekLabel(wk)}（${entries.filter((x) => x.weekKey === wk).length}デッキ）`).join("、")
      );
      const warn = weeks.flatMap((w) => w.warnings);
      if (warn.length) setMetaOcrError(`読み取りの注意：${warn.slice(0, 3).join(" / ")}`);
    });
  };

  // クリップボードの文をそのまま読む（読めない端末では貼り付け欄を出す）
  const pasteMetaFromClipboard = async () => {
    try {
      const t = navigator.clipboard && navigator.clipboard.readText ? await navigator.clipboard.readText() : "";
      if (t && t.trim()) {
        applyMetaPaste(t);
        return;
      }
    } catch {
      /* 読めないときは下の貼り付け欄へ */
    }
    setMetaPasteOpen(true);
  };

  // 使用率の円グラフ画像を複数枚まとめて読み込み、画像のタイトルにある期間(例: 2026/11/16〜11/22)ごとに週別で登録する
  const handleMetaMultiUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    if (!geminiApiKey) {
      setMetaOcrError("Gemini APIキーが未設定です。データ管理画面で登録してください。");
      return;
    }
    setMetaOcrLoading(true);
    setMetaOcrError(null);
    setMetaMultiNote(null);
    const results = [];
    const problems = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const dataUrl = await resizeImage(files[i], 1800, 0.85);
        const base64 = dataUrl.split(",")[1];
        const textBlock = await callGeminiVision(
          geminiApiKey,
          base64,
          "image/jpeg",
          "この画像は、カードゲームの大会結果から集計した「デッキ使用率」の円グラフ（ラベル付き）です。ラベルに書かれたデッキ名とその割合(%)をすべて抽出してください。\n" +
            "画像のタイトルなどに集計期間（例：2026/11/16〜11/22）が書かれていれば、その期間の開始日を periodStart に \"YYYY-MM-DD\" の形で入れてください。年が書かれていなければ年は付けず \"MM-DD\" の形にします。書かれていなければ空文字にしてください。\n" +
            "「その他」の項目も含めてそのまま抽出してください。作成者名やURLなどデッキ以外の文字は含めないでください。デッキ名は画像の表記のまま、割合は数値のみ（%は付けない）にしてください。\n" +
            "出力は必ず次の形式のJSONのみとし、説明文やコードブロック記号（```）は一切付けないでください。\n" +
            '{"periodStart":"","rows":[{"deckType":"デッキ名","percentage":数値}]}',
          6000,
          { thinkingConfig: { thinkingBudget: 0 } }
        );
        const parsed = JSON.parse(textBlock.replace(/```json|```/g, "").trim());
        const rows = (Array.isArray(parsed.rows) ? parsed.rows : [])
          .filter((r) => r && typeof r.deckType === "string" && !Number.isNaN(Number(r.percentage)))
          .map((r) => ({ deckType: r.deckType.trim(), percentage: Number(r.percentage) }))
          .filter((r) => r.deckType && r.percentage > 0 && !/^(その他|others?)$/i.test(r.deckType))
          .map((r) => ({ ...r, src: r.deckType, deckType: guessDeckName(r.deckType, "", { profiles: deckProfiles, meta: externalMetaShares }) }));
        if (rows.length === 0) {
          problems.push(`${i + 1}枚目：使用率を読み取れませんでした`);
          continue;
        }
        let weekKey = null;
        const pad = (n) => String(n).padStart(2, "0");
        const ps = typeof parsed.periodStart === "string" ? parsed.periodStart.trim() : "";
        if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(ps)) {
          const [yy, mm, dd] = ps.split("-").map(Number);
          weekKey = getWeekKey(`${yy}-${pad(mm)}-${pad(dd)}T00:00:00`);
        } else if (/^\d{1,2}-\d{1,2}$/.test(ps)) {
          const [mo, dy] = ps.split("-").map(Number);
          let y = Number(todayInputValue().slice(0, 4));
          if (`${y}-${pad(mo)}-${pad(dy)}` > todayInputValue()) y -= 1;
          weekKey = getWeekKey(`${y}-${pad(mo)}-${pad(dy)}T00:00:00`);
        }
        if (!weekKey) {
          weekKey = metaWeekKey;
          problems.push(`${i + 1}枚目：期間が読み取れなかったため、選択中の週（${formatWeekLabel(metaWeekKey)}）として登録しました`);
        }
        results.push({ weekKey, rows });
      } catch (err) {
        problems.push(`${i + 1}枚目：${geminiErrText(err)}`);
      }
    }
    setMetaOcrLoading(false);
    if (results.length === 0) {
      setMetaOcrError(problems.join(" / ") || "使用率を読み取れませんでした。");
      return;
    }
    // 同じ週の画像が複数あれば、後に読み込んだものを採用
    const byWeek = {};
    results.forEach((r) => {
      byWeek[r.weekKey] = r.rows;
    });
    const allNames = Object.values(byWeek).flatMap((rows) => rows.map((r) => r.deckType));
    withDeckMergeCheck(allNames, (mapName, ctx) => {
      const weekKeys = Object.keys(byWeek);
      const others = ctx.meta.filter((x) => !weekKeys.includes(x.weekKey));
      const entries = [];
      const profileNames = [];
      weekKeys.forEach((wk) => {
        const merged = {};
        const srcOf = {};
        byWeek[wk].forEach((r) => {
          const name = mapName(r.deckType);
          merged[name] = (merged[name] || 0) + r.percentage;
          if (r.src && !srcOf[name]) srcOf[name] = r.src;
        });
        Object.keys(merged).forEach((name) => {
          entries.push({
            id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            weekKey: wk,
            deckType: name,
            percentage: Math.round(merged[name] * 10) / 10,
            ...(srcOf[name] ? { src: srcOf[name] } : {}),
          });
          // 細かいデッキまで図鑑に自動追加すると増えすぎるため、1%以上のものだけ追加
          if (merged[name] >= 1) profileNames.push(name);
        });
      });
      persistExternalMeta([...others, ...entries]);
      ensureDeckProfilesExist(profileNames, ctx.profiles);
      const summary = [...weekKeys]
        .sort()
        .map((wk) => `${formatWeekLabel(wk)}（${entries.filter((x) => x.weekKey === wk).length}デッキ）`)
        .join("、");
      setMetaMultiNote(`${weekKeys.length}週分を登録しました：${summary}`);
      if (problems.length > 0) setMetaOcrError(problems.join(" / "));
    });
  };

  const handleMetaImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (!geminiApiKey) {
      setMetaOcrError("Gemini APIキーが未設定です。データ管理画面で登録してください。");
      return;
    }
    setMetaOcrLoading(true);
    setMetaOcrError(null);
    try {
      const dataUrl = await resizeImage(file);
      const base64 = dataUrl.split(",")[1];
      const textBlock = await callGeminiVision(
        geminiApiKey,
        base64,
        "image/jpeg",
        "この画像はカードゲーム大会のデッキ使用率を示す円グラフ、または割合の一覧表です。読み取れるデッキタイプ名とその使用割合(%)を抽出してください。\n" +
          "出力は必ず次の形式のJSON配列のみとし、説明文やコードブロック記号（```）は一切付けないでください。\n" +
          '[{"deckType": "デッキタイプ名", "percentage": 数値（%は付けない）}]\n' +
          "読み取れない場合は空配列 [] を返してください。",
        800
      );
      const clean = textBlock.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setMetaOcrError("使用率を読み取れませんでした。手動で入力してください。");
        return;
      }
      const newRows = parsed
        .filter((p) => p && typeof p.deckType === "string" && !Number.isNaN(Number(p.percentage)))
        .map((p) => ({ deckType: guessDeckName(p.deckType.trim(), "", { profiles: deckProfiles, meta: externalMetaShares }), percentage: String(Number(p.percentage)), src: p.deckType.trim() }));
      if (newRows.length === 0) {
        setMetaOcrError("使用率を読み取れませんでした。手動で入力してください。");
        return;
      }
      setMetaRows(newRows);
    } catch (err) {
      setMetaOcrError(
        `画像の読み取りに失敗しました：${geminiErrText(err)}`
      );
    } finally {
      setMetaOcrLoading(false);
    }
  };

  const handleMetaCSVUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setMetaOcrError(null);
    try {
      const text = await file.text();
      const rows = parseCSV(text).filter((r) => r.length >= 2);
      const startIdx = rows.length > 0 && Number.isNaN(Number(rows[0][1])) ? 1 : 0;
      const newRows = rows
        .slice(startIdx)
        .map((r) => {
          const deckType = (r[0] || "").trim();
          const percentage = r.length >= 3 ? Number(r[2]) : Number(r[1]);
          return { deckType, percentage: String(percentage) };
        })
        .filter((r) => r.deckType && !Number.isNaN(Number(r.percentage)));
      if (newRows.length === 0) {
        setMetaOcrError("CSVから有効なデータを読み取れませんでした。");
        return;
      }
      setMetaRows(newRows);
    } catch {
      setMetaOcrError("CSVの読み込みに失敗しました。");
    }
  };

  const downloadOpponentPieCSV = () => {
    const rows = weeklyOpponentDeckPie.map((d) => [d.name, d.value, d.percentage.toFixed(1)]);
    const csv = toCSV(["デッキタイプ", "対戦数", "割合(%)"], rows);
    downloadTextFile(
      csv,
      `週間対戦相手デッキ内訳_${toDateInputValue(pieWeekRange.start.toISOString())}.csv`
    );
  };

  const updateMatchupInputRow = (idx, patch) => {
    setMatchupInputRows((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addMatchupInputRow = () =>
    setMatchupInputRows((rows) => [
      ...rows,
      { myDeck: "", opponentDeck: "", win: "", lose: "", draw: "" },
    ]);

  const removeMatchupInputRow = (idx) => {
    setMatchupInputRows((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== idx) : rows));
  };

  const saveMatchupInputRows = () => {
    const clean = matchupInputRows
      .map((r) => ({
        myDeck: r.myDeck.trim(),
        opponentDeck: r.opponentDeck.trim(),
        win: Number(r.win) || 0,
        lose: Number(r.lose) || 0,
        draw: Number(r.draw) || 0,
      }))
      .filter((r) => r.myDeck && r.opponentDeck && r.win + r.lose + r.draw > 0);
    if (clean.length === 0) return;
    withDeckMergeCheck(
      clean.flatMap((r) => [r.myDeck, r.opponentDeck]),
      (mapName, ctx) => {
        const entries = clean.map((r) => ({
          id: `xm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ...r,
          myDeck: mapName(r.myDeck),
          opponentDeck: mapName(r.opponentDeck),
        }));
        persistExternalMatchups([...ctx.xm, ...entries]);
        ensureDeckProfilesExist(
          entries.flatMap((r) => [r.myDeck, r.opponentDeck]),
          ctx.profiles
        );
        setMatchupInputRows([{ myDeck: "", opponentDeck: "", win: "", lose: "", draw: "" }]);
      }
    );
  };

  const handleMatchupCSVUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setMatchupImportError(null);
    try {
      const text = await file.text();
      const rows = parseCSV(text).filter((r) => r.length >= 4);
      const startIdx = rows.length > 0 && Number.isNaN(Number(rows[0][2])) ? 1 : 0;
      const entries = rows
        .slice(startIdx)
        .map((r) => ({
          id: `xm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          myDeck: (r[0] || "").trim(),
          opponentDeck: (r[1] || "").trim(),
          win: Number(r[2]) || 0,
          lose: Number(r[3]) || 0,
          draw: Number(r[4]) || 0,
        }))
        .filter((r) => r.myDeck && r.opponentDeck && r.win + r.lose + r.draw > 0);
      if (entries.length === 0) {
        setMatchupImportError("CSVから有効なデータを読み取れませんでした。");
        return;
      }
      withDeckMergeCheck(
        entries.flatMap((r) => [r.myDeck, r.opponentDeck]),
        (mapName, ctx) => {
          const mapped = entries.map((r) => ({
            ...r,
            myDeck: mapName(r.myDeck),
            opponentDeck: mapName(r.opponentDeck),
          }));
          persistExternalMatchups([...ctx.xm, ...mapped]);
          ensureDeckProfilesExist(
            mapped.flatMap((r) => [r.myDeck, r.opponentDeck]),
            ctx.profiles
          );
        }
      );
    } catch {
      setMatchupImportError("CSVの読み込みに失敗しました。");
    }
  };

  const downloadMatchupCSV = () => {
    const rows = [];
    matchupAnalysis.forEach((deck) => {
      deck.rows.forEach((row) => {
        rows.push([deck.myDeck, row.opponentDeck, row.win, row.lose, row.draw, row.rate.toFixed(1)]);
      });
    });
    const csv = toCSV(
      ["自分のデッキ", "相手のデッキ", "勝ち", "負け", "分け", "勝率(%)"],
      rows
    );
    downloadTextFile(csv, `デッキ相性_${todayInputValue()}.csv`);
  };

  const openExportPin = () => {
    setExportPinDraft(exportPassword);
    setExportPinTextMode(false);
    setExportPinOpen(true);
  };

  const confirmExportPin = (value) => {
    const pw = value !== undefined ? value : exportPinDraft;
    setExportPassword(pw);
    setExportPinOpen(false);
    if (rememberExportPw && pw.trim()) {
      try {
        window.storage.set(REMEMBER_EXPORT_PW_KEY, pw.trim(), false);
      } catch {
        // ignore
      }
    }
  };

  const clearExportPassword = () => {
    setExportPassword("");
    setExportPinDraft("");
    setRememberExportPw(false);
    try {
      window.storage.delete(REMEMBER_EXPORT_PW_KEY, false);
    } catch {
      // ignore
    }
  };

  // ===== 自動セーブ（アプリ内の控え）：記録が変わるたびに、少し待ってから自動で控えを残す（写真は容量が大きいので除く） =====
  const [autoSaveAt, setAutoSaveAt] = useState(null);
  const autoSaveKey = `dmlog_autosave_${activeBoardId}`;
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await window.storage.get(autoSaveKey, false);
        if (alive) setAutoSaveAt(res && res.value ? JSON.parse(res.value).savedAt || null : null);
      } catch {
        if (alive) setAutoSaveAt(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [autoSaveKey]);
  useEffect(() => {
    // 読み込み前の空の状態で、前の控えを上書きしないようにする
    if (!matches || matches.length === 0) return; // 読み込み中（null）や空のときは控えを上書きしない
    const timer = setTimeout(async () => {
      try {
        const savedAt = new Date().toISOString();
        const snap = {
          savedAt,
          matches,
          tournamentPoints,
          deckProfiles,
          links,
          deckLists,
          externalMetaShares,
          externalMatchups,
          forecastSnapshots,
          periodOverrides,
        };
        await window.storage.set(autoSaveKey, JSON.stringify(snap), false);
        setAutoSaveAt(savedAt);
      } catch {
        // 容量不足などで控えを残せなくても、本体のデータには影響しない
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [matches, tournamentPoints, deckProfiles, links, deckLists, externalMetaShares, externalMatchups, forecastSnapshots, periodOverrides, autoSaveKey]);
  const restoreAutoSave = async () => {
    try {
      const res = await window.storage.get(autoSaveKey, false);
      if (!res || !res.value) {
        setBackupMessage("自動の控えがありません。");
        return;
      }
      if (!window.confirm("自動の控えの時点まで戻します。いまの記録は上書きされます（写真はそのまま残ります）。よろしいですか？")) return;
      await applyImportedData(JSON.parse(res.value));
      setBackupMessage("自動の控えから戻しました。");
    } catch {
      setError("自動の控えの読み込みに失敗しました。");
    }
  };
  // どの画面からでも押せるセーブ。終わったことを数秒だけ画面上部に出す
  useEffect(() => {
    if (!backupMessage) return;
    const timer = setTimeout(() => setBackupMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [backupMessage]);

  const exportBoardData = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setBackupMessage(null);
    try {
      const boardName = boards.find((b) => b.id === activeBoardId)?.name || "board";
      const payload = {
        exportedAt: new Date().toISOString(),
        boardName,
        matches,
        tournamentPhotos,
        tournamentPoints,
        deckProfiles,
        links,
        deckLists,
        cardKeywords: getKeywordList(),
        cardKeywordDefs: getKeywordDefs(),
        externalMetaShares,
        externalMatchups,
        forecastSnapshots,
        periodOverrides,
        carriedSuggestions, // 入力履歴（前のタブから引き継いだ入力候補）
        localExtras: readLocalExtras(), // CPU対戦の記録・CPU用のデッキ・一人回しの設定など
      };
      const finalPayload = exportPassword.trim()
        ? await encryptJSON(payload, exportPassword.trim())
        : payload;
      const blob = new Blob([JSON.stringify(finalPayload, null, 2)], {
        type: "application/json",
      });
      const fileName = `DmLog_${boardName}_${todayInputValue()}${
        exportPassword.trim() ? "_暗号化" : ""
      }.json`;

      // スマホでは共有画面（「ファイルに保存」やiCloud Drive、AirDropなど）を開く。使えない場合は通常のダウンロード
      let done = false;
      try {
        const file = new File([blob], fileName, { type: "application/json" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "DmLog バックアップ" });
          done = true;
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          setBackupMessage("保存をキャンセルしました。");
          return;
        }
      }
      if (!done) {
        const link = document.createElement("a");
        link.download = fileName;
        link.href = URL.createObjectURL(blob);
        link.click();
      }
      const nowIso = new Date().toISOString();
      setLastBackupAt(nowIso);
      setBackupBannerDismissed(true);
      try {
        await window.storage.set(LAST_BACKUP_KEY, nowIso, false);
      } catch {
        // 履歴の保存に失敗しても、書き出し自体は完了している
      }
      setBackupMessage(done ? "共有画面から保存しました。" : "ファイルを書き出しました（ダウンロードを確認してください）。");
    } catch {
      setError("データの書き出しに失敗しました。");
    } finally {
      setBackupBusy(false);
    }
  };

  const toggleRememberExportPw = async (checked) => {
    setRememberExportPw(checked);
    try {
      if (checked && exportPassword.trim()) {
        await window.storage.set(REMEMBER_EXPORT_PW_KEY, exportPassword.trim(), false);
      } else {
        await window.storage.delete(REMEMBER_EXPORT_PW_KEY, false);
      }
    } catch {
      // 記憶に失敗してもバックアップ機能には影響しない
    }
  };

  const backupDaysAgo = lastBackupAt
    ? Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / (24 * 60 * 60 * 1000))
    : null;

  // 入力履歴：今の候補に足す（回数は多い方）
  const mergeCarriedSuggestions = async (inc) => {
    if (!inc || typeof inc !== "object") return;
    const next = { ...EMPTY_SUGGESTIONS };
    Object.keys(EMPTY_SUGGESTIONS).forEach((f) => {
      const cur = { ...((carriedSuggestions && carriedSuggestions[f]) || {}) };
      Object.entries(inc[f] || {}).forEach(([k, v]) => {
        if (typeof v === "number" && (!(k in cur) || v > cur[k])) cur[k] = v;
      });
      next[f] = cur;
    });
    setCarriedSuggestions(next);
    try {
      await window.storage.set(keyFor(SUGGESTIONS_KEY, activeBoardId), JSON.stringify(next), false);
    } catch {
      // 入力候補は補助データなので、失敗しても続ける
    }
  };

  // ファイルの内容で置きかえる
  const applyImportedData = async (data) => {
    if (Array.isArray(data.matches)) await persist(data.matches);
    if (data.tournamentPhotos && typeof data.tournamentPhotos === "object") {
      await persistPhotos(data.tournamentPhotos);
    }
    if (Array.isArray(data.tournamentPoints)) await persistPoints(data.tournamentPoints);
    // デッキリストを先に（デッキリストを保存すると図鑑のカードを合わせ直すので、図鑑はそのあと）
    // 「最近消したデッキ」は両方をまとめ、ファイルにあるデッキは「消した」印を外してから入れる（自分で選んで置きかえるので戻してよい）
    if (Array.isArray(data.deckLists)) {
      if (data.localExtras && typeof data.localExtras[TRASH_KEY] === "string") saveTrash(mergeTrash(window.localStorage.getItem(TRASH_KEY), data.localExtras[TRASH_KEY]));
      await persistDeckLists(revive(data.deckLists));
    }
    if (Array.isArray(data.deckProfiles)) await persistProfiles(data.deckProfiles);
    if (Array.isArray(data.links)) await persistLinks(data.links);
    if (Array.isArray(data.cardKeywords)) await setKeywordList(data.cardKeywords);
    if (data.cardKeywordDefs && typeof data.cardKeywordDefs === "object") await setKeywordDefs(data.cardKeywordDefs);
    if (Array.isArray(data.externalMetaShares)) {
      await persistExternalMeta(data.externalMetaShares);
    }
    if (Array.isArray(data.externalMatchups)) {
      await persistExternalMatchups(data.externalMatchups);
    }
    if (Array.isArray(data.forecastSnapshots)) await persistForecastSnapshots(data.forecastSnapshots);
    if (data.periodOverrides && typeof data.periodOverrides === "object") await persistPeriodOverrides(data.periodOverrides);
    await mergeCarriedSuggestions(data.carriedSuggestions);
    const { [TRASH_KEY]: _trash, ...extras } = data.localExtras && typeof data.localExtras === "object" ? data.localExtras : {}; // 「最近消したデッキ」は上で入れた
    const ex = writeLocalExtras(extras);
    reloadVsPasses(); // 担当 ui7
    setImportMessage(ex.n ? "読み込みが完了しました（CPU対戦の記録・CPU用のデッキ・設定も戻しました）。" : "読み込みが完了しました。");
  };

  // いまのデータにまとめる（どちらも残す。同じものは1つ。importMerge.js の mergeBoardData）
  const mergeImportedData = async (data0) => {
    // 先に「最近消したデッキ」をまとめる：どちらかの端末で消したデッキは、もう一方に残っていても戻さない
    const trash = mergeTrash(window.localStorage.getItem(TRASH_KEY), data0.localExtras && data0.localExtras[TRASH_KEY]);
    if (Object.keys(trash.items).length) saveTrash(trash);
    const liveLists = dropDead(deckLists, trash);
    const data = Array.isArray(data0.deckLists) ? { ...data0, deckLists: dropDead(data0.deckLists, trash) } : data0;
    const { data: m, stats } = mergeBoardData(
      {
        matches,
        tournamentPhotos,
        tournamentPoints,
        deckProfiles,
        links,
        deckLists: liveLists,
        cardKeywords: getKeywordList(),
        cardKeywordDefs: getKeywordDefs(),
        externalMetaShares,
        externalMatchups,
        forecastSnapshots,
        periodOverrides,
      },
      data
    );
    if (m.matches) await persist(m.matches);
    if (m.tournamentPhotos) await persistPhotos(m.tournamentPhotos);
    if (m.tournamentPoints) await persistPoints(m.tournamentPoints);
    if (m.deckLists || liveLists.length !== deckLists.length) await persistDeckLists(m.deckLists || liveLists);
    if (m.deckProfiles || m.deckLists) {
      // 図鑑のデッキは、元のデッキリストのカードに合わせる（persistDeckLists と同じ）
      const lists = new Map((m.deckLists || liveLists).map((l) => [l.id, l]));
      await persistProfiles((m.deckProfiles || deckProfiles).map((p) => (p.deckListId && lists.has(p.deckListId) ? { ...p, cards: lists.get(p.deckListId).cards || [] } : p)));
    }
    if (m.links) await persistLinks(m.links);
    if (m.cardKeywords) await setKeywordList(m.cardKeywords);
    if (m.cardKeywordDefs) await setKeywordDefs(m.cardKeywordDefs);
    if (m.externalMetaShares) await persistExternalMeta(m.externalMetaShares);
    if (m.externalMatchups) await persistExternalMatchups(m.externalMatchups);
    if (m.forecastSnapshots) await persistForecastSnapshots(m.forecastSnapshots);
    if (m.periodOverrides) await persistPeriodOverrides(m.periodOverrides);
    await mergeCarriedSuggestions(data.carriedSuggestions);
    // CPUの記録をまとめる処理は cpu.js（大きいので、読み込むときだけ取りに行く。取れなければ前と同じ「多い方を残す」）
    const cpuMerge = await import("./cpu.js").then((m) => m.mergeCpuProfiles).catch(() => null);
    const deckInfoMerge = await import("./cpuDeck.js").then((m) => m.mergeDeckInfo).catch(() => null); // 担当 ui7
    const ex = writeLocalExtras(data.localExtras, true, cpuMerge, deckInfoMerge);
    reloadVsPasses(); // 担当 ui7
    const st = (k) => stats[k] || { added: 0, same: 0, updated: 0 };
    const parts = [`対戦記録 +${st("matches").added}件${st("matches").same ? `（同じもの${st("matches").same}件は1つに）` : ""}`];
    const decks = st("deckLists").added + st("deckProfiles").added;
    parts.push(`デッキ +${decks}件`);
    const others = ["tournamentPoints", "links", "externalMetaShares", "externalMatchups", "tournamentPhotos"].reduce((n, k) => n + st(k).added, 0);
    if (others) parts.push(`ポイント・写真・リンクなど +${others}件`);
    if (ex.cpu && (ex.cpu.added || ex.cpu.merged)) parts.push(`CPUの記録 ${[ex.cpu.added ? `新しく${ex.cpu.added}件` : "", ex.cpu.merged ? `プレーを足した${ex.cpu.merged}件${ex.cpu.games ? `（+${ex.cpu.games}戦）` : ""}` : ""].filter(Boolean).join("・")}`);
    setImportMessage(`まとめました（どちらも残しました）：${parts.join("・")}。`);
  };

  // ファイルを選んだら（暗号化なら復号したら）、読み方を選んでもらう
  const importBoardData = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setImportMessage(null);
    setPendingImport(null);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data && data.encrypted) {
        setPendingEncryptedImport(data);
        return;
      }
      if (!data || typeof data !== "object") throw new Error("bad");
      setPendingImport(data);
    } catch {
      setError("ファイルの読み込みに失敗しました。書き出したJSONファイルを選択してください。");
    }
  };

  const decryptAndImport = async () => {
    if (!pendingEncryptedImport || !importPassword.trim()) return;
    setDecryptLoading(true);
    try {
      const data = await decryptJSON(pendingEncryptedImport, importPassword.trim());
      setPendingEncryptedImport(null);
      setImportPassword("");
      setPendingImport(data);
    } catch {
      setError("パスワードが違うか、ファイルを復号できませんでした。");
    } finally {
      setDecryptLoading(false);
    }
  };

  const runPendingImport = async (how) => {
    const data = pendingImport;
    if (!data) return;
    if (how === "replace" && !window.confirm("いまの記録・デッキなどは消えて、ファイルの内容に置きかわります。よろしいですか？\n（両方残したいときは「キャンセル」→「いまのデータにまとめる」）")) return;
    setImportBusy(true);
    try {
      if (how === "replace") await applyImportedData(data);
      else await mergeImportedData(data);
      setPendingImport(null);
    } catch {
      setError("読み込みに失敗しました。");
    } finally {
      setImportBusy(false);
    }
  };

  const handleProfilePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setProfilePhotoLoading(true);
    try {
      const dataUrl = await resizeImage(file);
      setProfilePhotos((prev) => [
        ...prev,
        { id: `pp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, dataUrl },
      ]);
    } catch {
      setError("写真の読み込みに失敗しました。もう一度お試しください。");
    } finally {
      setProfilePhotoLoading(false);
    }
  };

  const removeProfilePhoto = (id) => {
    setProfilePhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const downloadChartAsImage = (containerEl, filename) => {
    try {
      const svg = containerEl?.querySelector("svg");
      if (!svg) {
        setError("グラフの画像化に失敗しました。");
        return;
      }
      const bbox = svg.getBoundingClientRect();
      const svgClone = svg.cloneNode(true);
      svgClone.setAttribute("width", bbox.width);
      svgClone.setAttribute("height", bbox.height);
      const svgData = new XMLSerializer().serializeToString(svgClone);
      const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        // higher scale keeps small pie-slice labels legible even when zoomed in or
        // re-read by this tool's image-upload OCR features later
        const scale = 4;
        const canvas = document.createElement("canvas");
        canvas.width = bbox.width * scale;
        canvas.height = bbox.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = th("#fdfaf4");
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, bbox.width, bbox.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (!blob) return;
          const link = document.createElement("a");
          link.download = filename;
          link.href = URL.createObjectURL(blob);
          link.click();
        }, "image/png");
      };
      img.onerror = () => setError("グラフの画像化に失敗しました。");
      img.src = url;
    } catch {
      setError("グラフの画像化に失敗しました。");
    }
  };

  const addMatch = () => {
    const dateBase = new Date(matchDate + "T12:00:00").getTime() || Date.now();
    if (editingId) {
      const updated = matches.map((m) =>
        m.id === editingId
          ? {
              ...m,
              opponent: opponent.trim(),
              opponentDeck: canonicalDeckName(opponentDeck),
              myDeck: canonicalDeckName(myDeck),
              tournament: tournament.trim(),
              turnOrder,
              result,
              note: note.trim(),
              keyCards,
              myDeckList: matchDeckList || null,
              date: toDateInputValue(m.date) === matchDate ? m.date : new Date(dateBase).toISOString(), // 日付を変えていなければ、回戦の順番をくずさない
            }
          : m
      );
      persist(updated);
      if (tournament.trim())
        savePoints(tournament.trim(), matchDate, points, rank, myDeck, alwaysReflect, winnerPromoManual, best8PromoManual, participants, judgeBonus);
      if (opponentDeck.trim()) ensureDeckProfilesExist([canonicalDeckName(opponentDeck)]);
      setEditingId(null);
      setOpponent("");
      setOpponentDeck("");
      setMyDeck("");
      setNote("");
      setKeyCards([]);
      setMatchDeckList(null);
      setResult("win");
      setTurnOrder(null);
      setPoints("");
      setRank("");
      setParticipants("");
      setPointsAuto(false);
      setJudgeBonus(true);
      setAlwaysReflect(false);
      setWinnerPromoManual("");
      setBest8PromoManual("");
      setShowForm(false);
      noteSaved("記録を更新しました");
      return;
    }
    const entry = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      opponent: opponent.trim(),
      opponentDeck: canonicalDeckName(opponentDeck),
      myDeck: canonicalDeckName(myDeck),
      tournament: tournament.trim(),
      turnOrder,
      result,
      note: note.trim(),
      ...(keyCards.length ? { keyCards } : {}),
      ...(matchDeckList ? { myDeckList: matchDeckList } : {}),
      ...(liveMode ? { round: liveRound } : {}),
      // 大会中モードは回戦ごとに1分ずらして、同じ日の中でも何回戦目かの順番が残るようにする
      date: new Date(dateBase + (liveMode ? liveRound * 60000 : 0)).toISOString(),
    };
    persist([entry, ...matches]);
    if (liveMode) {
      if (opponentDeck.trim()) ensureDeckProfilesExist([canonicalDeckName(opponentDeck)]);
      const next = liveRound + 1;
      setLiveRound(next);
      saveLive({ date: matchDate, tournament: tournament.trim(), myDeck: myDeck, round: next, list: matchDeckList || null });
      setOpponent("");
      setOpponentDeck("");
      setNote("");
      setKeyCards([]);
      setResult("win");
      setTurnOrder(null);
      setLiveMore(false);
      requestAnimationFrame(() => { const el = document.getElementById("dmlog-add-modal"); if (el) el.scrollTop = 0; });
      noteSaved(`${liveRound}回戦を記録しました（${result === "win" ? "勝ち" : result === "lose" ? "負け" : "分け"}）`);
      return;
    }
    if (tournament.trim())
      savePoints(tournament.trim(), matchDate, points, rank, myDeck, alwaysReflect, winnerPromoManual, best8PromoManual, participants, judgeBonus);
    if (opponentDeck.trim()) ensureDeckProfilesExist([canonicalDeckName(opponentDeck)]);
    setOpponent("");
    setOpponentDeck("");
    setMyDeck("");
    setNote("");
    setKeyCards([]);
    setMatchDeckList(null);
    setResult("win");
    setTurnOrder(null);
    setPoints("");
    setRank("");
    setParticipants("");
    setPointsAuto(false);
    setJudgeBonus(true);
    setAlwaysReflect(false);
    setWinnerPromoManual("");
    setBest8PromoManual("");
    setShowForm(false);
    noteSaved(result === "win" ? "記録しました（勝ち）" : result === "lose" ? "記録しました（負け）" : "記録しました（分け）");
  };

  // 大会ごとの写真（使用デッキリスト）。「写真」タブだけに出す
  const renderGallery = (key) => (
    <>
                          <div style={styles.galleryLabel}>使用デッキリスト</div>
                          <div style={styles.gallery}>
                            {(tournamentPhotos[key] || []).map((p) => (
                              <div key={p.id} style={styles.galleryItem}>
                                <img
                                  src={p.dataUrl}
                                  alt="使用デッキリスト"
                                  style={styles.galleryImg}
                                  onClick={() =>
                                    setViewingPhoto({ kind: "tournament", tKey: key, ...p })
                                  }
                                />
                              </div>
                            ))}
                            <label style={styles.galleryAddTile}>
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: "none" }}
                                disabled={photoAddLoading}
                                onChange={(e) => handleAddPhotoToTournament(e, key)}
                              />
                              {photoAddLoading ? (
                                <Loader2 size={18} className="spin" color={th("#8a7a5c")} />
                              ) : (
                                <>
                                  <Camera size={16} color={th("#8a7a5c")} />
                                  <span style={styles.galleryAddText}>追加</span>
                                </>
                              )}
                            </label>
                          </div>
    </>
  );
  // デッキタブの対戦が終わったとき：結果をそのまま対戦記録に追加する
  const recordVsMatch = ({ list, result, turnOrder, opponent, opponentDeck, note }) => {
    const entry = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      opponent: opponent || "",
      opponentDeck: canonicalDeckName(opponentDeck || ""),
      myDeck: canonicalDeckName((list && list.name) || ""),
      tournament: VS_TOURNAMENT, // 通信対戦はこの名前のイベント（記録の分類）にまとめる。同じ名前があればそこに足される
      turnOrder,
      result,
      note: note || "",
      ...(list ? { myDeckList: { id: list.id, name: list.name, cards: list.cards || [], format: list.format, starters: list.starters, partner: list.partner } } : {}),
      date: new Date().toISOString(),
    };
    persist([entry, ...(matches || [])]);
    if (opponentDeck) ensureDeckProfilesExist([canonicalDeckName(opponentDeck)]);
  };

  const openEdit = (m) => {
    setEditingId(m.id);
    setOpponent(m.opponent || "");
    setOpponentDeck(m.opponentDeck || "");
    setMyDeck(m.myDeck || "");
    setTournament(m.tournament || "");
    setTurnOrder(m.turnOrder || null);
    setResult(m.result || "win");
    setNote(m.note || "");
    setKeyCards(m.keyCards || []);
    setMatchDeckList(m.myDeckList || null);
    setMatchDate(toDateInputValue(m.date));
    const existingPts = tournamentPoints.find(
      (p) => p.tournament === (m.tournament || "") && p.date === toDateInputValue(m.date)
    );
    setPoints(existingPts ? String(existingPts.points) : "");
    setRank(existingPts && existingPts.rank != null ? String(existingPts.rank) : "");
    setParticipants(
      existingPts && existingPts.participants != null ? String(existingPts.participants) : ""
    );
    setPointsAuto(false);
    setJudgeBonus(existingPts && existingPts.judgeBonus != null ? !!existingPts.judgeBonus : true);
    setAlwaysReflect(existingPts ? !!existingPts.alwaysReflect : false);
    setWinnerPromoManual(promoInitial(existingPts, "winner"));
    setBest8PromoManual(promoInitial(existingPts, "best8"));
    setBatchMode(false);
    setShowForm(true);
  };

  const openAddToTournament = (row) => {
    setEditingId(null);
    setLiveMode(false);
    setOpponent("");
    setOpponentDeck("");
    setMyDeck("");
    setNote("");
    setKeyCards([]);
    setMatchDeckList(null);
    setResult("win");
    setTurnOrder(null);
    setTournament(row.name);
    setMatchDate(row.date);
    const existingPts = tournamentPoints.find(
      (p) => p.tournament === row.name && p.date === row.date
    );
    setPoints(existingPts ? String(existingPts.points) : "");
    setRank(existingPts && existingPts.rank != null ? String(existingPts.rank) : "");
    setParticipants(
      existingPts && existingPts.participants != null ? String(existingPts.participants) : ""
    );
    setPointsAuto(false);
    setJudgeBonus(existingPts && existingPts.judgeBonus != null ? !!existingPts.judgeBonus : true);
    setAlwaysReflect(existingPts ? !!existingPts.alwaysReflect : false);
    setWinnerPromoManual(promoInitial(existingPts, "winner"));
    setBest8PromoManual(promoInitial(existingPts, "best8"));
    setBatchMode(false);
    setShowForm(true);
  };

  // moves every match, the points/rank entry, and the saved photos of one tournament
  // session (same name + same original date) to a new date, all at once
  const changeTournamentDate = (row, newDateStr) => {
    if (!newDateStr || newDateStr === row.date) return;
    const oldKey = row.key;
    const newKey = tournamentSessionKey(row.name, newDateStr);
    const baseTime = new Date(newDateStr + "T12:00:00").getTime();

    const sessionMatches = matches.filter(
      (m) => tournamentSessionKey(m.tournament, toDateInputValue(m.date)) === oldKey
    );
    const sorted = [...sessionMatches].sort((a, b) => new Date(a.date) - new Date(b.date));
    const idToNewDate = {};
    sorted.forEach((m, i) => {
      idToNewDate[m.id] = new Date(baseTime + i * 1000).toISOString();
    });
    const nextMatches = matches.map((m) =>
      idToNewDate[m.id] ? { ...m, date: idToNewDate[m.id] } : m
    );
    persist(nextMatches);

    const nextPoints = tournamentPoints.map((p) =>
      p.tournament === row.name && p.date === row.date ? { ...p, date: newDateStr } : p
    );
    persistPoints(nextPoints);

    if (tournamentPhotos[oldKey]) {
      const nextPhotos = { ...tournamentPhotos };
      nextPhotos[newKey] = [...(nextPhotos[newKey] || []), ...nextPhotos[oldKey]];
      delete nextPhotos[oldKey];
      persistPhotos(nextPhotos);
    }

    setFilterValue(newKey);
  };

  const closeForm = () => {
    if (!editingId) keepDraft({ batchMode, matchDate, tournament, opponent, opponentDeck, myDeck, note, keyCards, result, turnOrder, list: matchDeckList || null, batchRounds: batchMode ? batchRounds : null });
    setShowForm(false);
    setEditingId(null);
  };

  const [undoDel, setUndoDel] = useState(null); // 案10：消した直後の記録 { m, at }
  const deleteMatch = (id) => {
    const at = matches.findIndex((m) => m.id === id);
    if (at >= 0) setUndoDel({ m: matches[at], at, board: activeBoardId });
    persist(matches.filter((m) => m.id !== id));
    setConfirmDeleteId(null);
  };

  const updateRound = (id, patch) => {
    setBatchRounds((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRound = () => setBatchRounds((rs) => [...rs, makeRound()]);

  const removeRound = (id) => {
    setBatchRounds((rs) => (rs.length > 1 ? rs.filter((r) => r.id !== id) : rs));
  };

  const submitBatch = () => {
    const dateBase = new Date(matchDate + "T12:00:00").getTime() || Date.now();
    const entries = batchRounds.map((r, i) => ({
      id: `m_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      opponent: r.opponent.trim(),
      opponentDeck: canonicalDeckName(r.opponentDeck),
      myDeck: canonicalDeckName(myDeck),
      tournament: tournament.trim(),
      turnOrder: r.turnOrder,
      result: r.result,
      note: r.note || "",
      ...(matchDeckList ? { myDeckList: matchDeckList } : {}),
      date: new Date(dateBase + i * 1000).toISOString(),
    }));
    // newest round first, matching how single entries are prepended
    persist([...entries.slice().reverse(), ...matches]);
    if (tournament.trim())
      savePoints(tournament.trim(), matchDate, points, rank, myDeck, alwaysReflect, winnerPromoManual, best8PromoManual, participants, judgeBonus);
    ensureDeckProfilesExist(batchRounds.map((r) => canonicalDeckName(r.opponentDeck)));
    setBatchRounds([makeRound()]);
    setMyDeck("");
    setMatchDeckList(null);
    setPoints("");
    setRank("");
    setParticipants("");
    setPointsAuto(false);
    setJudgeBonus(true);
    setAlwaysReflect(false);
    setWinnerPromoManual("");
    setBest8PromoManual("");
    setShowForm(false);
    // 1件ずつの記録と同じく、下に「記録しました」を少し出す
    const w = entries.filter((x) => x.result === "win").length;
    const l = entries.filter((x) => x.result === "lose").length;
    const d = entries.length - w - l;
    noteSaved(`${entries.length}戦を記録しました（${w}勝${l}敗${d ? `${d}分` : ""}）`);
  };

  // 12-27：メモからまとめて入れる（画面は MemoImport.jsx）。保存と、まとめて元に戻す
  const [memoOpen, setMemoOpen] = useState(""); // "memo"：試合を入れる／"rank"：順位とポイント
  const saveMemoImport = async ({ entries, points: pts }) => {
    if (!(await persist(mergeNew(entries, matches)))) return null;
    const had = new Set(deckProfiles.map((p) => (p.deckType || "").trim()));
    const decks = [...new Set(entries.map((x) => x.opponentDeck).filter((n) => n && !had.has(n)))];
    const u = { ids: entries.map((x) => x.id), decks, pts: null };
    if (pts && (await persistPoints(pts))) u.pts = pts.filter((p) => !tournamentPoints.includes(p)).map((p) => ({ id: p.id, old: tournamentPoints.find((q) => q.id === p.id) || null }));
    ensureDeckProfilesExist(decks);
    return u;
  };
  const undoMemoImport = async (u) => {
    const ids = new Set(u.ids), rest = matches.filter((m) => !ids.has(m.id));
    if (!(await persist(rest))) return false;
    if (u.pts) await persistPoints(tournamentPoints.flatMap((p) => { const x = u.pts.find((q) => q.id === p.id); return !x ? [p] : x.old ? [x.old] : []; }));
    // 図鑑に自動で足した、まだ何も書いていないデッキも外す
    const used = new Set(rest.map((m) => m.opponentDeck)), mine = new Set(u.decks || []);
    const keep = deckProfiles.filter((p) => !(mine.has(p.deckType) && !used.has(p.deckType) && !p.finish && !p.icon && !p.category && !p.link && !(p.photos || []).length && !(p.aliases || []).length));
    if (keep.length !== deckProfiles.length) persistProfiles(keep);
    return true;
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setOcrLoading(true);
    setOcrError(null);
    try {
      const dataUrl = await resizeImage(file);
      const base64 = dataUrl.split(",")[1];

      // 振り返り用に、この大会の記録として写真を保存
      const tKey = tournament.trim() || UNASSIGNED;
      savePhoto(tKey, dataUrl);

      if (!geminiApiKey) {
        setOcrError(
          "Gemini APIキーが未設定のため、デッキタイプの自動判定はスキップしました（写真は保存済みです）。データ管理画面でキーを登録してください。"
        );
        return;
      }

      const textBlock = await callGeminiVision(
        geminiApiKey,
        base64,
        "image/jpeg",
        "この画像はカードゲームのデッキ（カード一覧、デッキリスト、デッキの写真など）です。写っているカードの傾向から、このデッキのタイプ・アーキタイプ名を判定してください。\n" +
          "出力は必ず次の形式のJSONのみとし、説明文やコードブロック記号（```）は一切付けないでください。\n" +
          '{"deckName": "デッキタイプ名（判定できない場合は空文字）"}',
        300
      );
      const clean = textBlock.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const deckName = typeof parsed.deckName === "string" ? parsed.deckName.trim() : "";

      if (!deckName) {
        setOcrError("デッキタイプは読み取れませんでしたが、写真はこの大会の記録として保存しました。");
        return;
      }

      setMyDeck(deckName);
    } catch (err) {
      setOcrError(`画像の読み取りに失敗しました：${geminiErrText(err)}`);
    } finally {
      setOcrLoading(false);
    }
  };

  // メモ帳などのスクリーンショットから対戦記録を読み取り、一括入力欄に反映する
  const handleMemoImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setMemoMessage(null);
    if (!geminiApiKey) {
      setMemoMessage({ error: true, text: "Gemini APIキーが未設定です。データ管理画面で登録してください。" });
      return;
    }
    setMemoLoading(true);
    try {
      const dataUrl = await resizeImage(file, 1800, 0.85);
      const base64 = dataUrl.split(",")[1];
      const textBlock = await callGeminiVision(
        geminiApiKey,
        base64,
        "image/jpeg",
        "この画像は、カードゲームの大会の対戦記録を書いたメモのスクリーンショットです。画像の一部にデッキ画面など別の画像が含まれていても、文字で書かれた対戦記録のメモ部分だけを読み取ってください。\n" +
          "メモは1行が1試合で、「相手のデッキ名（＋相手の名前があればそれも）、先手/後手、勝敗」の順に書かれています。上から順に抽出してください。\n" +
          "結果は ⭕/〇/○/勝ち/勝/W → \"win\"、❌/×/●/負け/負/L → \"lose\"、△/引き分け/分け/D → \"draw\" に変換します。\n" +
          "先攻/先手/先 → \"first\"、後攻/後手/後 → \"second\"、書かれていなければ null。行末の「先」「後」の1文字も先手・後手です。\n" +
          "opponentDeck には行の先手/後手・勝敗記号を除いたデッキ名を入れてください（例：「赤零ジョーカーズ先⭕」→ opponentDeck=\"赤零ジョーカーズ\", turnOrder=\"first\", result=\"win\"）。相手の名前が書かれていない場合 opponent は空文字にしてください。\n" +
          "「予選」「本戦」「決勝」などの区切りの行は試合ではありません。区切りより後ろの試合には、その区切りの語を phase に入れてください（区切りの前の試合は phase を空文字）。\n" +
          "大会名・使用デッキ・順位が書かれていれば抽出し、なければ空文字にしてください。日付は「11/19」のように年がなければ年を付けず \"MM-DD\" の形で、年があれば \"YYYY-MM-DD\" で date に入れてください（天気などの余計な語は無視）。\n" +
          "書かれていない情報を推測で補わないでください。\n" +
          "出力は必ず次の形式のJSONのみとし、説明文やコードブロック記号（```）は一切付けないでください。\n" +
          '{"tournament":"","date":"","myDeck":"","rank":"","rounds":[{"opponent":"","opponentDeck":"","turnOrder":null,"result":"win","phase":""}]}\n' +
          "試合が読み取れない場合は rounds を空配列にしてください。",
        4000,
        { thinkingConfig: { thinkingBudget: 0 } }
      );
      const clean = textBlock.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const rounds = (Array.isArray(parsed.rounds) ? parsed.rounds : [])
        .filter((r) => r && ["win", "lose", "draw"].includes(r.result))
        .map((r) => ({
          ...makeRound(),
          opponent: typeof r.opponent === "string" ? r.opponent.trim() : "",
          opponentDeck: typeof r.opponentDeck === "string" ? r.opponentDeck.trim() : "",
          turnOrder: r.turnOrder === "first" || r.turnOrder === "second" ? r.turnOrder : null,
          result: r.result,
          note: typeof r.phase === "string" ? r.phase.trim() : "",
        }));
      if (rounds.length === 0) {
        setMemoMessage({ error: true, text: "対戦記録を読み取れませんでした。手動で入力してください。" });
        return;
      }
      // 過去に入力履歴のある対戦相手名がデッキ名欄などに含まれていたら、対戦相手欄に移す（例：「見本デッキ みほん」→ 相手=みほん、デッキ=見本デッキ）
      const knownOpponents = (suggestOpponentNames || [])
        .filter((n) => typeof n === "string" && n.trim().length >= 2)
        .sort((a, b) => b.length - a.length);
      let autoFilled = 0;
      rounds.forEach((r) => {
        if (r.opponent) return;
        const hay = r.opponentDeck.toLowerCase();
        const hit = knownOpponents.find((n) => hay.includes(n.trim().toLowerCase()));
        if (!hit) return;
        const idx = hay.indexOf(hit.trim().toLowerCase());
        const rest = (r.opponentDeck.slice(0, idx) + " " + r.opponentDeck.slice(idx + hit.trim().length))
          .replace(/\s+/g, " ")
          .trim();
        r.opponent = hit;
        r.opponentDeck = rest;
        autoFilled += 1;
      });
      // 入力済みの空欄だけを埋める（すでに入力した内容は上書きしない）
      if (typeof parsed.tournament === "string" && parsed.tournament.trim() && !tournament.trim())
        setTournament(parsed.tournament.trim());
      if (typeof parsed.myDeck === "string" && parsed.myDeck.trim() && !myDeck.trim())
        setMyDeck(parsed.myDeck.trim());
      if (typeof parsed.date === "string" && !editingId && !selectedDate) {
        const ds = parsed.date.trim();
        let full = null;
        if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(ds)) {
          full = ds;
        } else if (/^\d{1,2}-\d{1,2}$/.test(ds)) {
          // 年が書かれていない場合は今年。未来の日付になる場合は昨年とみなす
          const [mo, dy] = ds.split("-").map(Number);
          const today = todayInputValue();
          let y = Number(today.slice(0, 4));
          const pad = (n) => String(n).padStart(2, "0");
          if (`${y}-${pad(mo)}-${pad(dy)}` > today) y -= 1;
          full = `${y}-${pad(mo)}-${pad(dy)}`;
        }
        if (full) {
          const [yy, mm, dd] = full.split("-").map(Number);
          full = `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
          setMatchDate(full);
        }
      }
      const rk = String(parsed.rank ?? "").replace(/[^0-9]/g, "");
      if (rk && !String(rank).trim()) setRank(rk);
      setBatchRounds((rs) => {
        const isBlank = (r) => !r.opponent.trim() && !r.opponentDeck.trim() && !r.turnOrder && r.result === "win";
        const base = rs.every(isBlank) ? [] : rs;
        // 区切り(本戦など)の後も回戦数は通し番号で続ける（例：予選1〜5回戦 → 本戦 6回戦・7回戦）
        const numbered = rounds.map((r, i) => ({
          ...r,
          note: `${r.note ? r.note + " " : ""}${base.length + i + 1}回戦`,
        }));
        return [...base, ...numbered];
      });
      setMemoMessage({ error: false, text: `${rounds.length}件の対戦を読み取りました。${autoFilled > 0 ? `（過去に入力した相手名を${autoFilled}件、対戦相手欄に入れました）` : ""}内容を確認して「まとめて記録する」を押してください。` });
    } catch (err) {
      setMemoMessage({ error: true, text: `画像の読み取りに失敗しました：${geminiErrText(err)}` });
    } finally {
      setMemoLoading(false);
    }
  };

  const handleAddPhotoToTournament = async (e, tKey) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setPhotoAddLoading(true);
    try {
      const dataUrl = await resizeImage(file);
      savePhoto(tKey, dataUrl);
    } catch {
      setError("写真の読み込みに失敗しました。もう一度お試しください。");
    } finally {
      setPhotoAddLoading(false);
    }
  };

  // 選んでいる絞り込み（exclude の項目は除く）に合う対戦
  const matchesBy = (exclude, ms = matches) =>
    (ms || []).filter((m) =>
      SHARED_TABS.every((k) => {
        const v = sel[k];
        if (v == null || k === exclude) return true;
        if (k === "tournament") return tournamentSessionKey(m.tournament, toDateInputValue(m.date)) === v;
        return m[k] === v;
      })
    );
  const sharedOn = SHARED_TABS.includes(filter);
  const filtered = useMemo(() => {
    if (!matches) return [];
    return sharedOn ? matchesBy(null) : matches;
  }, [matches, filter, sel]);

  const [quick, setQuick] = useState({ result: "", turn: "", deck: "" });
  const nickBk = useNickBook(); // 12-27：カードの呼び名でも探す
  const searchedAll = useMemo(() => {
    const q = opponentSearchQuery.trim();
    if (!q) return filtered;
    return filtered.filter((m) => matchHit(m, q, nickBk));
  }, [filtered, opponentSearchQuery, nickBk]);

  const searchedMatches = useMemo(() => quickPick(searchedAll, quick), [searchedAll, quick]);

  // matches grouped by local calendar date (YYYY-MM-DD)
  const matchesByDate = useMemo(() => {
    const map = {};
    (matches || []).forEach((m) => {
      const k = toDateInputValue(m.date);
      if (!map[k]) map[k] = [];
      map[k].push(m);
    });
    return map;
  }, [matches]);

  const metStats = useMemo(() => profileStats(matches), [matches]); // 案28

  // 日付ごとの出場大会（試合の大会名と、獲得ポイントの大会名をまとめる）。大会名のない試合は「大会外」
  const tournamentsByDate = useMemo(() => {
    const map = {};
    const ensure = (date, name) => {
      if (!map[date]) map[date] = {};
      if (!map[date][name]) map[date][name] = { name, matches: [], points: [] };
      return map[date][name];
    };
    (matches || []).forEach((m) => {
      const name = (m.tournament || "").trim() || UNASSIGNED;
      ensure(toDateInputValue(m.date), name).matches.push(m);
    });
    tournamentPoints.forEach((p) => {
      const name = (p.tournament || "").trim() || UNASSIGNED;
      ensure(p.date, name).points.push(p);
    });
    return map;
  }, [matches, tournamentPoints]);

  const pointsByDate = useMemo(() => {
    const map = {};
    tournamentPoints.forEach((p) => {
      map[p.date] = (map[p.date] || 0) + (p.points || 0);
    });
    return map;
  }, [tournamentPoints]);

  const calendarDays = useMemo(() => {
    const first = new Date(calendarMonth);
    first.setDate(1);
    const startOffset = first.getDay(); // 0=Sun
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - startOffset);

    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const key = toDateInputValue(d.toISOString());
      const dayMatches = matchesByDate[key] || [];
      days.push({
        date: d,
        key,
        inMonth: d.getMonth() === calendarMonth.getMonth(),
        isToday: key === todayInputValue(),
        stats: calcRecord(dayMatches),
        points: pointsByDate[key] || 0,
        tournamentCount: Object.keys(tournamentsByDate[key] || {}).filter((n) => n !== UNASSIGNED).length,
      });
    }
    return days;
  }, [calendarMonth, matchesByDate, pointsByDate, tournamentsByDate]);

  const selectedDateMatches = useMemo(() => {
    if (!selectedDate) return [];
    return matchesByDate[selectedDate] || [];
  }, [selectedDate, matchesByDate]);

  const dayTournaments = useMemo(() => {
    if (!selectedDate) return [];
    const group = tournamentsByDate[selectedDate] || {};
    return Object.values(group).sort((a, b) => {
      if (a.name === UNASSIGNED) return 1;
      if (b.name === UNASSIGNED) return -1;
      return 0;
    });
  }, [selectedDate, tournamentsByDate]);

  // その日の大会（大会外を含む）が1つだけなら、タップしなくても中身を出す
  const activeCalTournament =
    dayTournaments.find((t) => t.name === selectedCalTournament) || (dayTournaments.length === 1 ? dayTournaments[0] : null);

  const selectedDatePoints = useMemo(() => {
    if (!selectedDate) return [];
    return tournamentPoints.filter((p) => p.date === selectedDate);
  }, [selectedDate, tournamentPoints]);

  const stats = useMemo(() => {
    const calc = calcRecord;
    const overall = calc(matches || []);
    // 先手・後手で分けた成績（ホームと自分デッキ別で出す）
    overall.turn = {
      first: calc((matches || []).filter((m) => m.turnOrder === "first")),
      second: calc((matches || []).filter((m) => m.turnOrder === "second")),
    };

    const groupBy = (key) => {
      const map = {};
      (sharedOn ? matchesBy(key) : matches || []).forEach((m) => {
        const k = m[key]?.trim();
        if (!k) return;
        if (!map[k]) map[k] = [];
        map[k].push(m);
      });
      return Object.entries(map)
        .map(([name, list]) => ({ name, ...calc(list) }))
        .sort((a, b) => b.total - a.total);
    };

    const byTournament = (() => {
      const map = {};
      (sharedOn ? matchesBy("tournament") : matches || []).forEach((m) => {
        const name = (m.tournament || "").trim() || UNASSIGNED;
        const date = toDateInputValue(m.date);
        const key = tournamentSessionKey(name, date);
        if (!map[key]) map[key] = { name, date, list: [] };
        map[key].list.push(m);
      });
      return Object.entries(map)
        .map(([key, { name, date, list }]) => ({
          key,
          name,
          date,
          ...calc(list),
        }))
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    })();

    const byTurnOrder = ["first", "second"]
      .map((key) => {
        const list = (sharedOn ? matchesBy("turnOrder") : matches || []).filter((m) => m.turnOrder === key);
        return { name: TURN_ORDERS[key].label, key, ...calc(list) };
      })
      .filter((row) => row.total > 0);

    return {
      overall,
      byOpponent: groupBy("opponent"),
      byOpponentDeck: groupBy("opponentDeck"),
      byMyDeck: groupBy("myDeck"),
      byTournament,
      byTurnOrder,
      filteredCalc: calc(filtered),
    };
  }, [matches, filtered, filter, sel]);

  const [statRange, setStatRange] = useState("all"); // 案26
  const homeStat = useMemo(() => rangeStat(stats.overall, matches, statRange), [stats.overall, matches, statRange]);

  // deck-type win rate regardless of who piloted it: combines matches where I
  // played the deck with matches where the opponent played it (inverted)
  const deckRateWeekRange = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + deckRateWeekOffset * 7);
    const start = getWeekStart(base);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [deckRateWeekOffset]);

  const unifiedDeckWinRates = useMemo(() => {
    const { start, end } = deckRateWeekRange;
    const weekMatches = (matches || []).filter((m) => {
      const t = new Date(m.date).getTime();
      return t >= start.getTime() && t <= end.getTime();
    });
    const byDeck = {};
    weekMatches.forEach((m) => {
      const my = (m.myDeck || "").trim();
      const opp = (m.opponentDeck || "").trim();
      if (my) {
        if (!byDeck[my]) byDeck[my] = { win: 0, lose: 0, draw: 0 };
        if (m.result === "win") byDeck[my].win++;
        else if (m.result === "lose") byDeck[my].lose++;
        else if (m.result === "draw") byDeck[my].draw++;
      }
      if (opp) {
        if (!byDeck[opp]) byDeck[opp] = { win: 0, lose: 0, draw: 0 };
        // from the opponent deck's own perspective: my loss is its win
        if (m.result === "lose") byDeck[opp].win++;
        else if (m.result === "win") byDeck[opp].lose++;
        else if (m.result === "draw") byDeck[opp].draw++;
      }
    });
    return Object.entries(byDeck)
      .map(([name, { win, lose, draw }]) => {
        const decisive = win + lose;
        return {
          name,
          win,
          lose,
          draw,
          total: win + lose + draw,
          rate: decisive > 0 ? (win / decisive) * 100 : 0,
        };
      })
      .filter((d) => d.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [matches, deckRateWeekRange]);

  // deck-vs-deck matchup analysis: for each of my decks, win rate against each opponent deck
  // deck-vs-deck matchup analysis: A-vs-B and B-vs-A results are merged into a single
  // matchup record (an opponent's win with deck B against my deck A is the same data point
  // as A losing to B), so the archetype matchup is learned regardless of which side recorded it
  // shown in the デッキ相性 tab, CSV export, and row-edit expansion: only actual recorded
  // matches count here, per the user's request that this display reflect their own results
  const matchupAnalysis = useMemo(() => {
    return finalizeMatchupPairMap(buildMatchupPairMap(matches));
  }, [matches]);

  // used only for the recommendation engine, where externally imported matchup data is
  // still allowed to inform predictions even though it's excluded from the display above
  const matchupAnalysisForPrediction = useMemo(() => {
    const pairMap = buildMatchupPairMap(matches);
    addExternalMatchupsToPairMap(pairMap, externalMatchups);
    return finalizeMatchupPairMap(pairMap);
  }, [matches, externalMatchups]);

  // for each of my decks, the win rate specifically in games where I piloted it against each
  // opponent deck (asymmetric - "my games only"), compared against the デッキ相性 tab's
  // symmetric rate for that same pairing, so overperformance/underperformance stands out
  const OVER_UNDER_THRESHOLD = 10;
  // 相手別・相手デッキ別で、選んだ項目の下に出す詳細（自分デッキ別と同じ開き方）
  const renderRowDetail = (field, name) => {
    const list = (matches || []).filter((m) => (m[field] || "").trim() === name);
    const groupRows = (key) => {
      const map = {};
      list.forEach((m) => {
        const k = (m[key] || "").trim();
        if (!k) return;
        if (!map[k]) map[k] = [];
        map[k].push(m);
      });
      return Object.entries(map)
        .map(([n, l]) => ({ name: n, ...calcRecord(l) }))
        .sort((a, b) => b.total - a.total);
    };
    const sections =
      field === "opponent"
        ? [
            { title: "相手が使ったデッキ", rows: groupRows("opponentDeck"), prefix: "" },
            { title: "こちらが使ったデッキ", rows: groupRows("myDeck"), prefix: "" },
          ]
        : [
            { title: "こちらが使ったデッキ", rows: groupRows("myDeck"), prefix: "" },
            { title: "対戦相手", rows: groupRows("opponent"), prefix: "" },
          ];
    const turnRows = ["first", "second"]
      .map((k) => ({ name: TURN_ORDERS[k].label, ...calcRecord(list.filter((m) => m.turnOrder === k)) }))
      .filter((r) => r.total > 0);
    const renderRow = (r, withIcon) => (
      <div key={r.name} style={styles.myDeckOppRow}>
        <span style={styles.myDeckOppName}>
          {withIcon && deckIconMap[r.name] && (
            <img src={deckIconMap[r.name]} alt="" style={styles.rowDeckIcon} />
          )}
          {r.name}
        </span>
        <span style={styles.matchupMeta}>
          {r.win}勝{r.lose}敗{r.draw ? `${r.draw}分` : ""}
        </span>
        <span
          style={{
            ...styles.matchupRate,
            color: r.rate >= 50 ? th("#b5432e") : th("#33475b"),
          }}
        >
          {r.rate.toFixed(0)}%
        </span>
      </div>
    );
    const isDeckSection = (title) => title !== "対戦相手";
    return (
      <div style={styles.myDeckOppList}>
        {sections.map(
          (sec) =>
            sec.rows.length > 0 && (
              <div key={sec.title}>
                <div style={styles.hintText}>{sec.title}</div>
                {sec.rows.map((r) => renderRow(r, isDeckSection(sec.title)))}
              </div>
            )
        )}
        {turnRows.length > 0 && (
          <div>
            <div style={styles.hintText}>先手・後手別</div>
            {turnRows.map((r) => renderRow(r, false))}
          </div>
        )}
        {list.length === 0 && <div style={styles.empty}>記録がありません。</div>}
      </div>
    );
  };

  const myDeckOpponentComparison = useMemo(() => {
    const grouped = {};
    (matches || []).forEach((m) => {
      const my = (m.myDeck || "").trim();
      const opp = (m.opponentDeck || "").trim();
      if (!my || !opp) return;
      if (!grouped[my]) grouped[my] = {};
      if (!grouped[my][opp]) grouped[my][opp] = [];
      grouped[my][opp].push(m);
    });

    const matchupLookup = {};
    matchupAnalysis.forEach((deck) => {
      matchupLookup[deck.myDeck] = {};
      deck.rows.forEach((row) => {
        matchupLookup[deck.myDeck][row.opponentDeck] = row.rate;
      });
    });

    const output = {};
    Object.entries(grouped).forEach(([myDeckName, oppMap]) => {
      output[myDeckName] = Object.entries(oppMap)
        .map(([oppDeckName, list]) => {
          const rec = calcRecord(list);
          const symmetricRate = matchupLookup[myDeckName]?.[oppDeckName];
          const delta = symmetricRate != null ? rec.rate - symmetricRate : null;
          return {
            opponentDeck: oppDeckName,
            win: rec.win,
            lose: rec.lose,
            draw: rec.draw,
            total: rec.total,
            rate: rec.rate,
            symmetricRate,
            delta,
          };
        })
        .sort((a, b) => b.total - a.total);
    });
    return output;
  }, [matches, matchupAnalysis]);

  // matchupAnalysis narrowed by the deck-name search box: a deck card is kept if its own
  // name matches (showing all its rows), or if only some of its opponent rows match
  // (showing just those rows)
  const filteredMatchupAnalysis = useMemo(() => {
    const q = matchupSearchQuery.trim();
    if (!q) return matchupAnalysis;
    return matchupAnalysis
      .map((deck) => {
        if (deck.myDeck.includes(q)) return deck;
        const rows = deck.rows.filter((r) => r.opponentDeck.includes(q));
        return rows.length > 0 ? { ...deck, rows } : null;
      })
      .filter(Boolean);
  }, [matchupAnalysis, matchupSearchQuery]);

  // period points: top 2 tournament results per period count toward the total; the rest are shown separately.
  // also tracks weekly breakdown within the period, and promo counts (winner promo for 1st place,
  // best-8 promo for 121pt+ finishes placing 8th or better)
  // detects when this board already holds data from an earlier aggregation period than the
  // current one, so a banner can suggest starting a fresh tab for the new period
  const currentPeriodKey = useMemo(() => getPeriodKey(todayInputValue()), []);
  const hasOlderPeriodData = useMemo(() => {
    const dates = [
      ...(matches || []).map((m) => toDateInputValue(m.date)),
      ...(tournamentPoints || []).map((p) => p.date),
    ];
    return dates.some((d) => getPeriodKey(d) !== currentPeriodKey);
  }, [matches, tournamentPoints, currentPeriodKey]);

  const periodPoints = useMemo(() => {
    const byPeriod = {};
    tournamentPoints.forEach((p) => {
      const pk = getPeriodKey(p.date);
      if (!byPeriod[pk]) byPeriod[pk] = [];
      byPeriod[pk].push(p);
    });
    return Object.entries(byPeriod)
      .map(([periodKey, entries]) => {
        const byWeek = {};
        entries.forEach((e) => {
          const wk = getWeekKey(e.date);
          if (!byWeek[wk]) byWeek[wk] = [];
          byWeek[wk].push(e);
        });

        let periodReflected = 0;
        let periodExcluded = 0;

        const weeks = Object.entries(byWeek)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([weekKey, weekEntries], idx) => {
            // entries checked "always reflect" count toward the total unconditionally and
            // don't take up one of the 2 weekly slots; the remaining entries in that week
            // still compete for the top-2-by-points slots as before
            const forced = weekEntries.filter((e) => e.alwaysReflect);
            const normal = weekEntries.filter((e) => !e.alwaysReflect);
            const sortedNormal = [...normal].sort((a, b) => b.points - a.points);
            const top2Normal = sortedNormal.slice(0, 2);
            const reflectedIds = new Set([...forced, ...top2Normal].map((e) => e.id));

            weekEntries.forEach((e) => {
              if (reflectedIds.has(e.id)) periodReflected += e.points;
              else periodExcluded += e.points;
            });

            const sortedByDate = [...weekEntries].sort(
              (a, b) => new Date(a.date) - new Date(b.date)
            );
            return {
              weekIndex: idx + 1,
              weekKey,
              reflectedPoints: sortedByDate
                .filter((e) => reflectedIds.has(e.id))
                .map((e) => e.points),
              excludedPoints: sortedByDate
                .filter((e) => !reflectedIds.has(e.id))
                .map((e) => e.points),
            };
          });

        let winnerPromo = 0;
        let best8Promo = 0;
        entries.forEach((e) => {
          const c = promoCountsOf(e);
          winnerPromo += c.winner;
          best8Promo += c.best8;
        });

        return {
          periodKey,
          entries: [...entries].sort((a, b) => b.points - a.points),
          reflected: periodReflected,
          excluded: periodExcluded,
          weeks,
          winnerPromo,
          best8Promo,
        };
      })
      .sort((a, b) => b.periodKey.localeCompare(a.periodKey));
  }, [tournamentPoints]);

  // the win rate and points (reflected vs excluded) for the month currently shown in the calendar
  const weekTop2Ids = useMemo(() => {
    const byWeek = {};
    tournamentPoints.forEach((p) => {
      const wk = getWeekKey(p.date);
      if (!byWeek[wk]) byWeek[wk] = [];
      byWeek[wk].push(p);
    });
    const map = {};
    Object.entries(byWeek).forEach(([wk, entries]) => {
      const sorted = [...entries].sort((a, b) => b.points - a.points);
      map[wk] = new Set(sorted.slice(0, 2).map((e) => e.id));
    });
    return map;
  }, [tournamentPoints]);

  const calendarMonthSummary = useMemo(() => {
    const y = calendarMonth.getFullYear();
    const mo = calendarMonth.getMonth();
    const monthMatches = (matches || []).filter((m) => {
      const d = new Date(m.date);
      return d.getFullYear() === y && d.getMonth() === mo;
    });
    const rate = calcRecord(monthMatches);

    let reflected = 0;
    let excluded = 0;
    tournamentPoints.forEach((p) => {
      const d = new Date(p.date + "T00:00:00");
      if (d.getFullYear() !== y || d.getMonth() !== mo) return;
      const wk = getWeekKey(p.date);
      const top2 = weekTop2Ids[wk];
      if (top2 && top2.has(p.id)) reflected += p.points;
      else excluded += p.points;
    });

    // その月の出場大会数（同じ名前でも日付が違えば別の大会。大会名のない試合は数えない）
    const monthPrefix = `${y}-${String(mo + 1).padStart(2, "0")}-`;
    let tournamentCount = 0;
    Object.keys(tournamentsByDate).forEach((date) => {
      if (!date.startsWith(monthPrefix)) return;
      tournamentCount += Object.keys(tournamentsByDate[date]).filter((n) => n !== UNASSIGNED).length;
    });

    return { rate, reflected, excluded, tournamentCount };
  }, [calendarMonth, matches, tournamentPoints, weekTop2Ids, tournamentsByDate]);

  // rank/deck search options and filtered tournament breakdown rows
  const rankOptions = useMemo(() => {
    const set = new Set();
    tournamentPoints.forEach((p) => {
      if (p.rank != null) set.add(p.rank);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [tournamentPoints]);

  const deckOptionsForSearch = useMemo(() => {
    const set = new Set();
    tournamentPoints.forEach((p) => {
      if ((p.deck || "").trim()) set.add(p.deck.trim());
    });
    return Array.from(set);
  }, [tournamentPoints]);

  const filteredTournamentRows = useMemo(() => {
    return stats.byTournament.filter((row) => {
      if (searchTournamentName.trim() && !row.name.includes(searchTournamentName.trim())) {
        return false;
      }
      if (!searchRank && !searchDeck) return true;
      const entries = tournamentPoints.filter(
        (p) => p.tournament === row.name && p.date === row.date
      );
      return entries.some(
        (e) =>
          (!searchRank || String(e.rank) === searchRank) &&
          (!searchDeck || e.deck === searchDeck)
      );
    });
  }, [stats.byTournament, tournamentPoints, searchRank, searchDeck, searchTournamentName]);

  useLastWeek(matches, activeBoardId, [setDeckRateWeekOffset, setPieWeekOffset]); // 案17

  // this-week / navigable week window for the opponent-deck pie chart
  const pieWeekRange = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + pieWeekOffset * 7);
    const start = getWeekStart(base);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [pieWeekOffset]);

  const weeklyOpponentDeckPie = useMemo(() => {
    const { start, end } = pieWeekRange;
    const inWeek = (matches || []).filter((m) => {
      const t = new Date(m.date).getTime();
      return t >= start.getTime() && t <= end.getTime() && (m.opponentDeck || "").trim();
    });
    const counts = {};
    inWeek.forEach((m) => {
      const d = m.opponentDeck.trim();
      counts[d] = (counts[d] || 0) + 1;
    });
    const total = inWeek.length;
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value, percentage: total > 0 ? (value / total) * 100 : 0 }))
      .sort((a, b) => b.value - a.value);
  }, [matches, pieWeekRange]);

  // 相手デッキの使用率(母数)予想：今週 or 来週
  const forecastTargetKey = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + forecastWeekOffset * 7);
    return toDateInputValue(getWeekStart(base).toISOString());
  }, [forecastWeekOffset]);

  const currentWeekKey = useMemo(
    () => toDateInputValue(getWeekStart(new Date()).toISOString()),
    []
  );

  // グラフがあればそれを土台に（毎週の差から学ぶ）。なければ自分の記録から
  const makeForecast = (key) =>
    forecastGraph(matches || [], externalMetaShares, key, { profiles: deckProfiles }) || forecastMetaShares(matches || [], externalMetaShares, key);
  const metaForecast = useMemo(
    () => makeForecast(forecastTargetKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matches, externalMetaShares, deckProfiles, forecastTargetKey]
  );
  // その時に保存しておいた予想の的中度
  const forecastSaved = useMemo(
    () => (metaForecast && metaForecast.history ? scoreSnapshots(forecastSnapshots, metaForecast.history, metaForecast.keyOf) : {}),
    [metaForecast, forecastSnapshots]
  );

  // 来週の予想を自動で保存しておく（週が始まる前の最新の予想を残し、週が終わったあとの実績と照合する）
  useEffect(() => {
    if (matches === null || !globalDataReady || !boardsLoaded) return;
    if (loadedBoardRef.current !== activeBoardId) return;
    const nextKey = toDateInputValue(getWeekStart(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)).toISOString());
    const f = makeForecast(nextKey);
    if (!f) return;
    const rows = f.rows
      .filter((r) => r.predicted >= 0.3)
      .map((r) => ({ name: r.name, predicted: Number(r.predicted.toFixed(1)) }));
    const existing = forecastSnapshots.find((x) => x.weekKey === nextKey);
    if (existing && JSON.stringify(existing.rows) === JSON.stringify(rows)) return;
    const snap = { weekKey: nextKey, madeAt: new Date().toISOString(), rows };
    persistForecastSnapshots(
      [...forecastSnapshots.filter((x) => x.weekKey !== nextKey), snap]
        .sort((a, b) => (a.weekKey < b.weekKey ? -1 : 1))
        .slice(-30)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches, externalMetaShares, deckProfiles, globalDataReady, boardsLoaded]);

  // 予測に使う DUEL HUB のCS入賞の割合（public/tier-lists.json。毎週自動で作られる）。どの端末でも読む（実験機能とは別）
  const [tierData, setTierData] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch(`${import.meta.env.BASE_URL || "/"}tier-lists.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && Array.isArray(j.decks) && setTierData(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // known deck names, most-frequently-used first, for quick-select chips and as fallback
  // candidates for the recommendation engine when no matchup data exists yet
  const suggestOpponentNames = useMemo(
    () => recentFirst(matches, "opponent", mergedSuggestionNames(matches, carriedSuggestions, "opponent")),
    [matches, carriedSuggestions]
  );
  const suggestMyDeckNames = useMemo(
    () => recentFirst(matches, "myDeck", mergedSuggestionNames(matches, carriedSuggestions, "myDeck")),
    [matches, carriedSuggestions]
  );
  const suggestOpponentDeckNames = useMemo(
    () => recentFirst(matches, "opponentDeck", mergedSuggestionNames(matches, carriedSuggestions, "opponentDeck")),
    [matches, carriedSuggestions]
  );
  const suggestTournamentNames = useMemo(
    () => recentFirst(matches, "tournament", mergedSuggestionNames(matches, carriedSuggestions, "tournament")),
    [matches, carriedSuggestions]
  );

  const allMyDeckNames = useMemo(() => frequencySortedNames(matches, "myDeck"), [matches]);
  const recentMyDecks = useMemo(
    () => filterNames(suggestMyDeckNames, myDeck),
    [suggestMyDeckNames, myDeck]
  );

  // deck type -> broad archetype category (アグロ/ソリティア/コントロール), used to estimate
  // matchups the recorded data doesn't cover yet
  const storageUsage = useMemo(() => {
    const matchesSize = JSON.stringify(matches || []).length;
    const photosSize = Object.keys(tournamentPhotos || {}).length ? JSON.stringify(tournamentPhotos).length : 0; // 写真がないときは0（「{}」の2Bを数えない）
    const profilesSize = JSON.stringify(deckProfiles || []).length;
    const pointsSize = JSON.stringify(tournamentPoints || []).length;
    const linksSize = JSON.stringify(links || []).length;
    const metaSize = JSON.stringify(externalMetaShares || []).length;
    const matchupsSize = JSON.stringify(externalMatchups || []).length;
    const profileImagesSize = (deckProfiles || []).reduce(
      (sum, p) => sum + ((p.photos || []).length ? JSON.stringify(p.photos).length : 0) + (p.icon || "").length,
      0
    );
    const total =
      matchesSize + photosSize + profilesSize + pointsSize + linksSize + metaSize + matchupsSize;
    const photosTotal = photosSize + profileImagesSize;
    return { total, photosSize: photosTotal, otherSize: total - photosTotal };
  }, [
    matches,
    tournamentPhotos,
    deckProfiles,
    tournamentPoints,
    links,
    externalMetaShares,
    externalMatchups,
  ]);

  const deckCategoryMap = useMemo(() => {
    const map = {};
    deckProfiles.forEach((p) => {
      if (p.deckType && p.category) map[p.deckType.trim()] = p.category;
    });
    return map;
  }, [deckProfiles]);

  const similarDeckMap = useMemo(() => {
    const map = {};
    deckProfiles.forEach((p) => {
      if (p.deckType && Array.isArray(p.similarDecks) && p.similarDecks.length > 0) {
        map[p.deckType.trim()] = p.similarDecks;
      }
    });
    return map;
  }, [deckProfiles]);

  // CPUどうしの対戦の結果（CPUと構築する・下の「CPU対戦で相性を測る」で測ったもの。端末の dmlog_build_bench）
  const [benchVer, setBenchVer] = useState(0);
  // 自分のデッキリスト → 記録で使っているデッキ名、DUEL HUB のデッキ → 記録にある相手の名前、に寄せる
  // 使用率・DUEL HUB・自分の記録の呼び名のちがいをつなぐ（src/deckNames.js）。相性・当たりそうな相手・練習の相手は、全部これでくらべる
  const deckNm = useMemo(() => deckNames({ meta: externalMetaShares, profiles: deckProfiles, tier: tierData }), [externalMetaShares, deckProfiles, tierData]);
  const cpuDeckMap = useMemo(() => {
    const myNames = allMyDeckNames;
    const lists = (deckLists || [])
      .filter((l) => l && l.name && Array.isArray(l.cards) && l.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 40)
      .map((l) => ({ name: mapDeckName(l.name, myNames) || l.name, cards: l.cards }));
    const oppNames = suggestOpponentDeckNames;
    const opps = ((tierData && tierData.decks) || [])
      .filter((d) => d && d.key && Array.isArray(d.cards) && d.cards.length)
      .map((d) => {
        const rec = mapDeckName(d.archetype, [...oppNames, ...myNames]) || d.archetype;
        return { key: d.key, archetype: deckNm.tierName(d.archetype) || rec, rec /* CPUに渡す名前（方針の選び方は変えない） */, rate: d.rate, cards: d.cards };
      });
    return { lists, opps };
  }, [deckLists, tierData, allMyDeckNames, suggestOpponentDeckNames, deckNm]);
  // 環境デッキどうしのCPU対戦（src/envLeague.js。実験機能を開いた端末で、開いている間に1試合ずつ回す。結果は dmlog_env_bench）
  const [leagueVer, setLeagueVer] = useState(0);
  const [leagueOn, setLeagueOn] = useState(() => !leagueOff());
  const [leagueNow, setLeagueNow] = useState("");
  const league = useMemo(
    () => refreshLeague(loadLeague(), cpuDeckMap.opps, deckSig),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cpuDeckMap, leagueVer]
  );
  const leagueSum = useMemo(() => leagueSummary(league, cpuDeckMap.opps), [league, cpuDeckMap]);
  const cpuPairs = useMemo(() => {
    const nm = {};
    cpuDeckMap.opps.forEach((o) => (nm[o.key] = o.archetype));
    return [...cpuPairsFromBench(loadBench(), cpuDeckMap.lists, cpuDeckMap.opps, deckSig), ...leagueToCpu(league, (k) => nm[k])];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuDeckMap, benchVer, league]);
  const leagueOppsRef = useRef([]);
  leagueOppsRef.current = cpuDeckMap.opps;
  const leagueOppsKey = cpuDeckMap.opps.map((o) => `${o.key}:${deckSig(o.cards).length}`).join(",");
  const leagueAbort = useRef(null);
  const cpuMeasureBusy = useRef(false);
  const screenNowRef = useRef("home");
  // 自己対戦・CSシミュレーターの入口はデッキの最初の画面にある。その画面を開いている間は対戦中ではないので、「デッキの画面」に数えない（数えると自己対戦が休んだままになる）
  const bgScreen = screen === "deck" && deckHub === "home" && (trainOpen || csOpen) ? "decktool" : screen;
  screenNowRef.current = bgScreen;
  if (typeof window !== "undefined") window.__dmlogScreen = bgScreen; // 自己対戦は、デッキ・対戦の画面を開いている間は休む（cpuSelfBg.js）
  useEffect(() => {
    // デッキの画面（一人回し・対戦・CPU）を開いたら、裏の試合はすぐ止める（同じしくみを使うため）
    if (bgScreen === "deck" && leagueAbort.current) leagueAbort.current.abort();
  }, [bgScreen]);
  useEffect(() => {
    if (!labOk || !leagueOn || cpuDeckMap.opps.length < 2) return undefined;
    let alive = true;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // 回してよいとき：画面が見えている・デッキの画面（一人回し・対戦・CPU・CPUと構築する）を開いていない・「CPU対戦で相性を測る」が動いていない
    const canRun = () =>
      alive && document.visibilityState === "visible" && screenNowRef.current !== "deck" && !cpuMeasureBusy.current && !window.__dmlogCsBusy && !window.__dmlogSelfBusy && !window.__dmlogSelfOn; // 自己対戦が動いている間は始めない（1試合1分ほど場所を取り、自己対戦が進まなかった。12-28）。代わりに、自己対戦の側が合間に進める（selfLeagueGame。12-29）。 CSシミュレーターが測っている間も止める
    const onVis = () => {
      if (document.visibilityState !== "visible" && leagueAbort.current) leagueAbort.current.abort();
    };
    const onSelf = () => { if (window.__dmlogSelfOn && leagueAbort.current) leagueAbort.current.abort(); }; // 自己対戦を始めたら、すぐゆずる
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("dmlog-cpu-self", onSelf);
    const next = () => nextLeagueJob(refreshLeague(loadLeague(), leagueOppsRef.current, deckSig), leagueOppsRef.current);
    const add = (job, win) => {
      saveLeague(addLeagueGame(refreshLeague(loadLeague(), leagueOppsRef.current, deckSig), job.a.key, job.b.key, win));
      setLeagueVer((v) => v + 1);
    };
    setLeagueHook({ next, done: add, now: (job) => setLeagueNow(job ? `${job.a.archetype} 対 ${job.b.archetype}` : "") }); // 自己対戦が動いている間は、自己対戦の合間に進める
    (async () => {
      await sleep(20000); // 開いた直後は動かさない（起動を重くしない）
      while (alive) {
        if (!canRun()) {
          await sleep(5000);
          continue;
        }
        const job = next();
        if (!job) break;
        setLeagueNow(`${job.a.archetype} 対 ${job.b.archetype}`);
        const ac = new AbortController();
        leagueAbort.current = ac;
        let r = null;
        try {
          r = await realGame({ name: job.a.rec || job.a.archetype, cards: job.a.cards }, { name: job.b.rec || job.b.archetype, cards: job.b.cards }, { signal: ac.signal });
        } catch {
          r = null;
        }
        leagueAbort.current = null;
        if (!alive) break;
        setLeagueNow("");
        // 途中で止めた試合（画面を閉じた・デッキの画面を開いた）は数えない
        if (r && !ac.signal.aborted) add(job, r.win);
        await sleep(15000); // 1試合ごとに少し休む（端末を重くしない）
      }
    })();
    return () => {
      alive = false;
      setLeagueHook(null);
      if (leagueAbort.current) leagueAbort.current.abort();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("dmlog-cpu-self", onSelf);
      setLeagueNow("");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labOk, leagueOn, leagueOppsKey]);
  const toggleLeague = () => {
    const next = !leagueOn;
    setLeagueOff(!next);
    setLeagueOn(next);
  };
  // 相性の見込み：デッキの地力＋自分の腕を土台に、組み合わせの記録・取りこんだ相性・CPU どうしの対戦・似たデッキ・型で寄せる（src/predict.js）
  const predModel = useMemo(
    () =>
      fitMatchupModel(matches || [], {
        externalMatchups,
        cpu: cpuPairs,
        categories: deckCategoryMap,
        similars: similarDeckMap,
        names: deckNm,
      }),
    [matches, externalMatchups, cpuPairs, deckCategoryMap, similarDeckMap, deckNm]
  );
  // 次に当たりそうな相手デッキの割合：最近の自分の記録＋取りこんだ週間使用率＋DUEL HUB のCS入賞の割合
  const oppDist = useMemo(
    () =>
      forecastOpponents(matches || [], {
        externalMeta: externalMetaShares,
        tier: tierData,
        knownNames: suggestOpponentDeckNames,
        names: deckNm,
      }),
    [matches, externalMetaShares, tierData, suggestOpponentDeckNames, deckNm]
  );
  const estimateMatchupRate = (myDeckName, oppDeckName) => predModel.rate(myDeckName, oppDeckName).p * 100;

  // 外部の使用率データで、長期間(直近の記録がある週のうち4週以上すべて)使用率が1%に満たないデッキは
  // 次回の使用候補から外す。外部データに一度も載っていないデッキ(自分だけの名前など)は判定しない
  const lowMetaDecks = useMemo(() => {
    const byWeek = {};
    externalMetaShares.forEach((e) => {
      if (!byWeek[e.weekKey]) byWeek[e.weekKey] = {};
      const k = deckNm.keyOf(e.deckType);
      byWeek[e.weekKey][k] = (byWeek[e.weekKey][k] || 0) + e.percentage;
    });
    const weekKeys = Object.keys(byWeek).sort().slice(-8);
    if (weekKeys.length < 4) return new Set();
    const listed = new Set();
    const maxPct = {};
    weekKeys.forEach((wk) => {
      Object.keys(byWeek[wk]).forEach((k) => {
        listed.add(k);
        maxPct[k] = Math.max(maxPct[k] || 0, byWeek[wk][k]);
      });
    });
    const out = new Set();
    listed.forEach((k) => {
      if ((maxPct[k] || 0) < 1) out.add(k);
    });
    return out;
  }, [externalMetaShares, deckNm]);

  // 候補にする自分のデッキ：自分が使ったデッキ・取りこんだ相性の自分側・40枚の自分のデッキリスト
  const candidateMyDecks = useMemo(() => {
    const names = [...allMyDeckNames];
    (externalMatchups || []).forEach((e) => {
      const n = (e.myDeck || "").trim();
      if (n) names.push(n);
    });
    cpuDeckMap.lists.forEach((l) => names.push(l.name));
    const seen = new Set();
    const out = names.filter((n) => {
      const k = normDeckName(n);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    // 使用率が長期間1%未満のデッキは候補から外す（全部外れてしまう場合は外さない）
    const kept = out.filter((n) => !lowMetaDecks.has(deckNm.keyOf(n)));
    return kept.length > 0 ? kept : out;
  }, [allMyDeckNames, externalMatchups, cpuDeckMap, lowMetaDecks, deckNm]);

  const recommendation = useMemo(
    () => recommendDecks(predModel, oppDist, candidateMyDecks).slice(0, 3),
    [predModel, oppDist, candidateMyDecks]
  );

  // 「CPU対戦で相性を測る」（実験機能を開いた端末だけ）：候補の上位のデッキ（40枚のリストがあるもの）×当たりそうな相手（DUEL HUB のリストがあるもの）を
  // CPU本体どうしで戦わせ、結果を端末に残す（CPUと構築すると同じ dmlog_build_bench）。1組 CPU_PAIR_GAMES 試合まで。止めても続きから。
  const CPU_PAIR_GAMES = 4;
  const [cpuMeasure, setCpuMeasure] = useState(null); // { running, done, total, msg }
  const cpuMeasureAbort = useRef(null);
  const cpuMeasureJobs = useMemo(() => {
    const mine = recommendation
      .map((r) => cpuDeckMap.lists.find((l) => normDeckName(l.name) === normDeckName(r.myDeck)))
      .filter(Boolean);
    const opps = oppDist
      .map((d) => cpuDeckMap.opps.find((o) => deckNm.keyOf(o.archetype) === deckNm.keyOf(d.name)))
      .filter(Boolean)
      .filter((o, i, a) => a.findIndex((x) => x.key === o.key) === i)
      .slice(0, 4);
    const jobs = [];
    mine.forEach((m) => opps.forEach((o) => jobs.push({ my: m, opp: o })));
    return jobs;
  }, [recommendation, oppDist, cpuDeckMap, deckNm]);
  const cpuJobCount = (bench, j) => {
    const r = recOf(bench, j.my.cards, j.opp.key);
    return { g: r.w + r.l + r.n, stalls: r.n };
  };
  const cpuMeasureLeft = useMemo(() => {
    const bench = loadBench();
    return cpuMeasureJobs.reduce((a, j) => {
      const c = cpuJobCount(bench, j);
      return a + (c.stalls >= 3 ? 0 : Math.max(0, CPU_PAIR_GAMES - c.g));
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuMeasureJobs, benchVer]);
  const startCpuMeasure = async () => {
    if (cpuMeasure && cpuMeasure.running) return;
    const jobs = cpuMeasureJobs.slice();
    const ac = new AbortController();
    cpuMeasureAbort.current = ac;
    const total = cpuMeasureLeft;
    let done = 0;
    cpuMeasureBusy.current = true;
    if (leagueAbort.current) leagueAbort.current.abort(); // 環境デッキどうしの試合と重ねない
    setCpuMeasure({ running: true, done, total, msg: "準備しています" });
    try {
      for (;;) {
        if (ac.signal.aborted) break;
        const bench = loadBench();
        let next = null;
        jobs.forEach((j) => {
          const c = cpuJobCount(bench, j);
          if (c.stalls >= 3 || c.g >= CPU_PAIR_GAMES) return;
          if (!next || c.g < next.g) next = { j, g: c.g };
        });
        if (!next) break;
        const { j } = next;
        setCpuMeasure({ running: true, done, total, msg: `${j.my.name} 対 ${j.opp.archetype}` });
        const r = await realGame({ name: j.my.name, cards: j.my.cards }, { name: j.opp.rec || j.opp.archetype, cards: j.opp.cards }, { signal: ac.signal });
        if (ac.signal.aborted) break;
        saveBench(addRec(loadBench(), j.my.cards, j.opp.key, r));
        done++;
        setBenchVer((v) => v + 1);
      }
      setCpuMeasure({ running: false, done, total, msg: ac.signal.aborted ? "止めました（続きから測れます）" : "測り終わりました" });
    } catch (e) {
      setCpuMeasure({ running: false, done, total, msg: ac.signal.aborted ? "止めました（続きから測れます）" : "途中で止まりました（続きから測れます）" });
    } finally {
      cpuMeasureBusy.current = false;
    }
  };
  const stopCpuMeasure = () => {
    if (cpuMeasureAbort.current) cpuMeasureAbort.current.abort();
  };
  useEffect(() => () => cpuMeasureAbort.current && cpuMeasureAbort.current.abort(), []);

  // 予測の精度：その日より前の記録だけで予想 → その日の実際の結果と照合、を全部の日でくり返す（ボタンを押したときだけ。少し時間がかかる）
  const [predAcc, setPredAcc] = useState(null);
  const runPredAccuracy = () => {
    setPredAcc({ busy: true });
    setTimeout(() => {
      try {
        const r = predictBacktest(matches || [], {
          externalMatchups,
          externalMeta: externalMetaShares,
          categories: deckCategoryMap,
          similars: similarDeckMap,
          names: deckNm,
          cpu: cpuPairs,
          params: { extLagDays: 7 },
        });
        setPredAcc(r);
      } catch {
        setPredAcc({ error: true });
      }
    }, 30);
  };

  // manual counter-deck finder: pick one or more opponent decks, get the top 3 of my decks
  // with the best (estimated) win rate against that combination
  const [counterSearchOpponents, setCounterSearchOpponents] = useState([]);

  const toggleCounterSearchOpponent = (deckName) => {
    setCounterSearchOpponents((prev) =>
      prev.includes(deckName) ? prev.filter((d) => d !== deckName) : [...prev, deckName]
    );
  };

  const counterDeckSuggestions = useMemo(() => {
    if (counterSearchOpponents.length === 0) return [];
    const myDeckNames =
      matchupAnalysisForPrediction.length > 0
        ? matchupAnalysisForPrediction.map((d) => d.myDeck)
        : allMyDeckNames.slice(0, 8);
    if (myDeckNames.length === 0) return [];

    const scored = myDeckNames.map((myDeckName) => {
      const perOpponent = counterSearchOpponents.map((oppDeck) => ({
        opponentDeck: oppDeck,
        rate: estimateMatchupRate(myDeckName, oppDeck),
      }));
      const avgRate = perOpponent.reduce((sum, r) => sum + r.rate, 0) / perOpponent.length;
      return { myDeck: myDeckName, avgRate, perOpponent };
    });

    return scored.sort((a, b) => b.avgRate - a.avgRate).slice(0, 3);
  }, [counterSearchOpponents, matchupAnalysisForPrediction, predModel, allMyDeckNames]);

  // 直近の週に急に増えたデッキ(1週で1.5pt以上)と、それに対する自分のデッキの相性
  const surgeCounters = useMemo(() => {
    if (!metaForecast) return null;
    const surged = metaForecast.rows
      .filter((r) => r.predicted >= 2 && r.change >= 1.5)
      .sort((a, b) => b.change - a.change)
      .slice(0, 3);
    if (surged.length === 0) return { surged: [], overall: [], perDeck: [] };
    const myDeckNames =
      matchupAnalysisForPrediction.length > 0
        ? matchupAnalysisForPrediction.map((d) => d.myDeck)
        : allMyDeckNames.slice(0, 8);
    if (myDeckNames.length === 0) return { surged, overall: [], perDeck: [] };
    const overall = myDeckNames
      .map((my) => {
        // 大きく増えたデッキほど重く見て平均する
        let sum = 0;
        let wsum = 0;
        surged.forEach((sd) => {
          const w = sd.change;
          sum += w * estimateMatchupRate(my, sd.name);
          wsum += w;
        });
        return { myDeck: my, avgRate: wsum > 0 ? sum / wsum : 50 };
      })
      .sort((a, b) => b.avgRate - a.avgRate)
      .slice(0, 3);
    const perDeck = surged.map((sd) => {
      const best = myDeckNames
        .map((my) => ({ myDeck: my, rate: estimateMatchupRate(my, sd.name) }))
        .sort((a, b) => b.rate - a.rate)[0];
      return { name: sd.name, best };
    });
    return { surged, overall, perDeck };
  }, [metaForecast, matchupAnalysisForPrediction, predModel, allMyDeckNames]);


  // for each frequently-seen opponent deck, the best-performing deck of mine against it
  // combo suggestions: (my deck × likely opponent deck) pairs, ranked by win rate,
  // weighted toward opponent decks seen recently
  const comboSuggestions = useMemo(() => {
    if (matchupAnalysisForPrediction.length === 0) return [];
    // 当たりそうな相手（割合3%以上）との、実際に記録のある組み合わせを、相性の見込み（記録が少ないほど土台に寄せた値）の高い順に
    const share = {};
    oppDist.forEach((d) => {
      share[deckNm.keyOf(d.name)] = (share[deckNm.keyOf(d.name)] || 0) + d.share;
    });
    const combos = [];
    matchupAnalysisForPrediction.forEach((deck) => {
      deck.rows.forEach((row) => {
        const freq = share[deckNm.keyOf(row.opponentDeck)] || 0;
        if (freq >= 0.03) {
          const r = predModel.rate(deck.myDeck, row.opponentDeck);
          combos.push({
            myDeck: deck.myDeck,
            opponentDeck: row.opponentDeck,
            rate: r.p * 100,
            total: row.total,
            freq,
          });
        }
      });
    });
    return combos.sort((a, b) => b.rate - a.rate || b.freq - a.freq).slice(0, 3);
  }, [matchupAnalysisForPrediction, oppDist, predModel, deckNm]);

  // overall learned advantage/disadvantage across all matchup history (not limited to recent opponents)
  const learnedMatchupSummary = useMemo(() => {
    const combos = [];
    // 相性の表は「AとB」「BとA」の両方向に同じ組み合わせが入っているので、1組につき1つだけ出す。
    // 向きは自分が多く使ったデッキの側（同じなら名前順）にそろえる
    const myUse = {};
    (matches || []).forEach((m) => {
      const k = (m.myDeck || "").trim();
      if (k) myUse[k] = (myUse[k] || 0) + 1;
    });
    const seenPair = new Set();
    matchupAnalysisForPrediction.forEach((deck) => {
      deck.rows.forEach((row) => {
        if (row.total >= 2) {
          const a = deck.myDeck, b = row.opponentDeck;
          if (a !== b) {
            const ua = myUse[a] || 0, ub = myUse[b] || 0;
            const keepThis = ua !== ub ? ua > ub : a < b;
            if (!keepThis) return;
            const key = `${a}\u0000${b}`;
            if (seenPair.has(key)) return;
            seenPair.add(key);
          }
          combos.push({
            myDeck: deck.myDeck,
            opponentDeck: row.opponentDeck,
            rate: row.rate,
            total: row.total,
          });
        }
      });
    });
    // 勝率50%より上だけを有利、下だけを不利に出す（記録が少ないと0%の組み合わせが「有利」に並んでいた）
    // 並べる順は相性の見込み（記録が少ない組は土台に寄せた値。src/predict.js）
    const pm = (c) => predModel.rate(c.myDeck, c.opponentDeck).p;
    const favorable = combos.filter((c) => c.rate > 50).sort((a, b) => pm(b) - pm(a)).slice(0, 2);
    const unfavorable = combos.filter((c) => c.rate < 50).sort((a, b) => pm(a) - pm(b)).slice(0, 2);
    return { favorable, unfavorable };
  }, [matchupAnalysisForPrediction, matches, predModel]);

  const tournamentTrend = useMemo(() => {
    return [...stats.byTournament]
      .filter((t) => t.name !== UNASSIGNED)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      .map((t) => {
        const shortName = t.name.length > 6 ? t.name.slice(0, 6) + "…" : t.name;
        const shortDate = `${Number(t.date.slice(5, 7))}/${Number(t.date.slice(8, 10))}`;
        return {
          key: t.key,
          name: `${shortName} ${shortDate}`,
          fullName: `${t.name}（${shortDate}）`,
          rate: Math.round(t.rate),
          win: t.win,
          lose: t.lose,
          draw: t.draw,
        };
      });
  }, [stats.byTournament]);

  const [trendAll, setTrendAll] = useState(false); // 案16：多い時は直近の20大会だけ
  const trendRows = trendAll ? tournamentTrend : tournamentTrend.slice(-20);

  // most-frequently-used tournament names, narrowed by what's currently typed
  const allTournamentNames = useMemo(() => frequencySortedNames(matches, "tournament"), [matches]);
  const recentTournaments = useMemo(
    () => filterNames(suggestTournamentNames, tournament, 6),
    [suggestTournamentNames, tournament]
  );

  const allOpponentDeckNames = useMemo(
    () => frequencySortedNames(matches, "opponentDeck"),
    [matches]
  );
  const recentOpponentDecks = useMemo(
    () => filterNames(suggestOpponentDeckNames, opponentDeck),
    [suggestOpponentDeckNames, opponentDeck]
  );

  // most-frequently-faced opponent names, narrowed by what's currently typed
  const allOpponentNames = useMemo(() => frequencySortedNames(matches, "opponent"), [matches]);
  const recentOpponents = useMemo(
    () => filterNames(suggestOpponentNames, opponent),
    [suggestOpponentNames, opponent]
  );

  // deck type -> icon image (dataURL) lookup, set via the opponent deck profile page
  const deckIconMap = useMemo(() => {
    const map = {};
    deckProfiles.forEach((p) => {
      if (p.deckType && p.icon) map[p.deckType.trim()] = p.icon;
    });
    return map;
  }, [deckProfiles]);

  // custom pie labels that show the deck's icon image (when set) above its name
  const RADIAN = Math.PI / 180;
  // 円グラフの名前：円の外側に、左右は円から離れる向きにそろえ、長い名前は2行に分けて枠からはみ出さないようにする
  const pieSideLabel = (props, pctText) => {
    const { cx, cy, midAngle, outerRadius, name } = props;
    const cos = Math.cos(-midAngle * RADIAN), sin = Math.sin(-midAngle * RADIAN);
    const r = outerRadius + 10;
    const x = cx + r * cos, y = cy + r * sin;
    const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
    const nm = String(name || "");
    const half = Math.min(8, Math.ceil(nm.length / 2));
    const lines = nm.length > 8 ? [nm.slice(0, half), nm.length > half + 8 ? nm.slice(half, half + 7) + "…" : nm.slice(half)] : [nm];
    lines.push(pctText);
    const lh = 12, h = lines.length * lh;
    const top = sin < -0.3 ? y - h : sin > 0.3 ? y : y - h / 2;
    const icon = deckIconMap[name];
    const ix = anchor === "start" ? x : anchor === "end" ? x - 18 : x - 9;
    const iy = sin > 0.3 ? top + h + 2 : top - 20;
    return (
      <g>
        {icon && <image href={icon} x={ix} y={iy} width={18} height={18} />}
        <text x={x} y={top} textAnchor={anchor} fontSize={10} fill={th("#5c5240")}>
          {lines.map((t, i) => (
            <tspan key={i} x={x} dy={i === 0 ? 10 : lh}>{t}</tspan>
          ))}
        </text>
      </g>
    );
  };
  const renderOpponentPieLabel = (props) => {
    const pct = props.payload && typeof props.payload.percentage === "number" ? props.payload.percentage : null;
    return pieSideLabel(props, pct != null ? `${pct.toFixed(0)}%` : "");
  };

  // recent streak (last 10, chronological)
  const streak = useMemo(() => {
    return byDay(matches || []).slice(0, 10);
  }, [matches]);

  if (matches === null) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>読み込み中…</div>
      </div>
    );
  }

  // 設定の項目を押すと、すぐ下に中身が開く（ほかの項目は閉じる）
  const togglePanel = (k) => {
    setCardDbOpen(false);
    setDeckBuildOpen(false);
    [["data", setDataManageOpen], ["deckdb", setDeckDbOpen], ["meta", setMetaInputOpen], ["links", setLinksOpen], ["food", setFoodOpen], ["aikey", setAiKeyOpen]].forEach(([x, set]) => set((v) => (x === k ? !v : false)));
  };

  // 下のタブで画面を切り替える。開いていた入力欄や詳細は閉じて、画面の先頭に戻る
  const goTab = (tab) => {
    // デッキを開いているときにもう一度「デッキ」を押したら、デッキの項目のトップ（選ぶ画面）に戻る
    if (tab === "deck" && !deckOk) {
      setBackupMessage("デッキ機能はコードを入れると使えます（設定の「デッキ機能」）");
      return;
    }
    if (tab === "deck" && screen === "deck") {
      setDeckHub("home");
      setDeckVsReady(false);
      setDeckTopKey((k) => k + 1);
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch {
        /* 古いブラウザ */
      }
    }
    setFilter("all");
    setFilterValue(null);
    setSelectedDate(null);
    setSelectedCalTournament(null);
    setLinksOpen(false);
    setDataManageOpen(false);
    setCardDbOpen(false);
    setDeckBuildOpen(false);
    setMetaInputOpen(false);
    setPointsBreakdownOpen(false);
    setShowForm(false);
    setEditingId(null);
    setProfileForm(false);
    setAiKeyOpen(false);
    setOpenRow(null);
    setLogShow(30);
    setBoardManage(null);
    setViewingPhoto(null);
    setBatchMode(false);
    setOcrError(null);
    setScreen(tab);
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  };

  // 案40：その相手のデッキを持ったCPUと練習する
  const practiceOf = (name) => (deckOk && labOk ? practiceList(name, { lists: deckLists, profiles: deckProfiles, names: deckNm }) : null);
  const startPractice = (d) => {
    wantCpu(d.id);
    friendGoRef.current = screen !== "deck"; // デッキの選ぶ画面に戻さない
    if (screen !== "deck") goTab("deck");
    setMatOpen(false);
    setCpuChatOpen(false);
    setReviewOpen(false);
    setDeckVsReady(false);
    setDeckHub("cpu");
  };

  // フレンドとの部屋に入る（招待を受けた・受けてもらった）：デッキを選ぶ画面へ
  const friendGo = ({ pass }) => {
    if (!deckOk || !isFrPass(pass)) return;
    setFriendOpen(false);
    friendGoRef.current = screen !== "deck";
    goTab("deck");
    setMatOpen(false);
    setCpuChatOpen(false);
    setReviewOpen(false);
    setTrainOpen(false);
    setCsOpen(false);
    setDeckVsPass(pass);
    setDeckHub("vs");
    setDeckVsReady(true);
  };

  return (
    <div style={styles.page}>
      {deckOk && <FriendHost onGo={friendGo} onOpen={() => setFriendOpen(true)} open={friendOpen} />}
      {friendOpen && deckOk && <React.Suspense fallback={null}><FriendScreenLazy onClose={() => setFriendOpen(false)} /></React.Suspense>}
      <style>{(GAME_THEME ? "@import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&display=swap');\n" : "") + fontImport}</style>

      {/* 案36：横向きのスマホでは、上の帯を細くして中身を広く */}
      <style>{"@media (max-height:500px){.dmTop36{padding-top:calc(env(safe-area-inset-top) + 4px)!important;padding-bottom:4px!important}.dmTop36 button{bottom:5px!important;min-height:34px!important}}"}</style>
      <header className="dmTop36" style={{ ...styles.header, position: "relative" }}>
        <button
          onClick={exportBoardData}
          disabled={backupBusy}
          aria-label="いますぐセーブ"
          style={{
            position: "absolute",
            right: 14,
            bottom: 11,
            display: "flex",
            alignItems: "center",
            gap: 5,
            minHeight: 36,
            padding: "0 12px",
            border: "1px solid rgba(255,255,255,.45)",
            borderRadius: 8,
            background: "transparent",
            color: th("#fdfaf5"),
            fontSize: 13,
            fontWeight: 700,
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          {backupBusy ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
          セーブ
        </button>
        <div style={styles.headerRow}>
          <Swords size={20} color="#c9a64a" strokeWidth={2.4} />
          <h1 style={styles.title}>
            Dm<span style={{ color: "#f0c64a" }}>Log</span>
          </h1>
        </div>
      </header>

      {screen !== "dice" && screen !== "points" && (
      <div style={styles.boardTabRow}>
        {boards.map((b) => (
          <button
            key={b.id}
            onClick={() => switchBoard(b.id)}
            style={b.id === activeBoardId ? styles.boardTabActive : styles.boardTab}
          >
            {b.name}
          </button>
        ))}
        <button onClick={createBoard} style={styles.boardIconBtn} aria-label="集計画面を追加">
          <Plus size={13} />
        </button>
        <button
          onClick={() => {
            setBoardManage(activeBoardId);
            setBoardRenameValue(boards.find((b) => b.id === activeBoardId)?.name || "");
          }}
          style={styles.boardIconBtn}
          aria-label="集計画面を管理"
        >
          <Pencil size={12} />
        </button>
      </div>
      )}

      {boardManage && screen !== "dice" && (
        <div style={styles.boardManageRow}>
          <input
            value={boardRenameValue}
            onChange={(e) => setBoardRenameValue(e.target.value)}
            style={styles.searchSelect}
          />
          <button
            onClick={() => renameBoard(boardManage, boardRenameValue)}
            style={styles.deckDbAddBtn}
          >
            保存
          </button>
          <button onClick={duplicateBoard} style={styles.deckDbAddBtn}>
            複製
          </button>
          {boards.length > 1 && (
            <button
              onClick={() => deleteBoard(boardManage)}
              style={styles.boardDeleteBtn}
            >
              削除
            </button>
          )}
          <button onClick={() => setBoardManage(null)} style={styles.closeBtn} aria-label="閉じる">
            <X size={14} />
          </button>
          <div style={{ fontSize: 11, color: th("#94a3b8"), width: "100%" }}>
            「複製」は現在のタブのサジェスト候補(相手名・デッキ名・大会名)だけを引き継ぎます。戦績・ポイント・写真は引き継ぎません。
          </div>
        </div>
      )}

      {/* 案11：ホームだけに出し、閉じたら同じ期間のあいだは出さない */}
      {screen === "home" && hasOlderPeriodData && !periodBannerDismissed && readPeriodHide() !== currentPeriodKey && (
        <div style={styles.periodBanner}>
          <span style={{ ...styles.periodBannerText, fontSize: 12.5, color: th("#5c5240") }}>
            この集計画面には前の集計期間（{formatPeriodLabel(currentPeriodKey)}より前）のデータが含まれています。新しい期間は別のタブで記録できます。
          </span>
          <div style={styles.periodBannerActions}>
            <button onClick={createBoardForCurrentPeriod} style={styles.periodBannerBtn}>
              「{formatPeriodLabel(currentPeriodKey)}」タブを作成
            </button>
            <button
              onClick={() => { setPeriodBannerDismissed(true); try { localStorage.setItem("dmlog_period_hide", currentPeriodKey); } catch (e) {} }}
              style={{ ...styles.periodBannerDismiss, color: th("#5c5240"), minWidth: 40, minHeight: 36 }}
              aria-label="閉じる"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {screen === "deck" && deckOk && (() => {
        const hubBack = () => {
          if (deckHub === "vs" && deckVsReady && isFrPass(deckVsPass)) { setDeckVsPass(""); frRoomClear(); setDeckVsReady(false); return setDeckHub("home"); } // フレンド対戦をやめる
          if (deckHub === "vs" && deckVsReady) return setDeckVsReady(false);
          setDeckHub("home");
        };
        // デッキ：最初に「対戦・一人回し・デッキ作成」を大きなボタンで選ぶ
        const back = (
          <>
          <OnBack f={hubBack} lv={0} />
          <button
            onClick={hubBack}
            style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "6px 10px 6px 4px", marginBottom: 8, border: "none", borderRadius: 8, background: "transparent", color: th("#8a7a5c"), fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
          >
            <ChevronLeft size={18} />
            {deckHub === "vs" && deckVsReady && !isFrPass(deckVsPass) ? "合言葉に戻る" : "もどる"}
          </button>
          </>
        );
        if (deckHub === "home") {
          // 2026-12-24 画面の整理：遊ぶ・デッキ・CPUに教える の3つに分ける。自己対戦とCSシミュレーターもCPUに教える の中（ユーザー指示。見えるのは trainOk の端末だけ）
          const go = (k) => {
            if (k === "mat") return setMatOpen(true);
            if (k === "cpuchat") return setCpuChatOpen(true);
            if (k === "review") return setReviewOpen(true);
            if (k === "trainopen") return setTrainOpen(true);
            if (k === "cssim") return setCsOpen(true);
            if (k === "plans") return setPlansOpen(true);
            if (k === "scene") setSceneRun(null);
            setDeckHub(k);
            setDeckVsReady(false);
            if (k === "vs" && (!deckVsPass || isFrPass(deckVsPass))) setDeckVsPass(vsPasses[0] || "");
          };
          const big = [...(labOk ? [["cpu", "CPUと対戦", "前と同じデッキですぐ", Bot]] : []), ["vs", "人と対戦", "合言葉でつなぐ", Swords]];
          const groups = [
            ["対戦する", big, [["solo", "一人回し", "デッキの動きを確かめる・分析", Shuffle], ...(labOk ? [["scene", "好きな盤面で練習", "場や手札を並べて、そこから始める", Target]] : [])]],
            ["デッキ", [], [["build", "デッキ作成", "リストを作る・カード検索", Layers], ["mat", "プレイマット", "対戦・一人回しで自分の側に敷く", ImageIcon], ...(labOk ? [["cobuild", "CPUと構築する", "相談しながら環境に勝てるデッキを組む", Sparkles]] : [])]],
            ...(labOk ? [["CPUに教える", [], [["cpuchat", "CPUとチャット", "動き方を教える・覚えたことを聞く", MessageCircle], ["review", "振り返り", "終わった対戦を見て話し合う", History], ...(ownerOk ? [["plans", "デッキの方針", "CPUが目指すことを貼って入れる・直す", Target]] : []), ...(trainOk ? [["trainopen", "CPUの自己対戦", "CPU同士で戦わせる・改善の提案を見る", Cpu], ["cssim", "CSシミュレーター", "大会の使用デッキから勝ち上がりを試す", Trophy]] : [])]]] : []),
          ];
          const bigStyle = { flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, minHeight: 104, padding: 14, border: "none", borderBottom: "3px solid #c9a64a", borderRadius: 8, background: th("#b5432e"), color: "#ffffff", textAlign: "left", fontFamily: "inherit", cursor: "pointer", ...(GAME_THEME ? { border: `1px solid ${GAME.gold}`, borderRadius: 0, clipPath: GAME.cut, background: "linear-gradient(100deg,#1b3378 0%,#2a4fae 55%,#1b3378 100%)" } : null) };
          return (
            <>
            <section style={{ margin: "0 16px 16px" }}>
              {labOk && <CpuSkipOff styles={styles} />}
              {groups.map(([title, tiles, rows]) => (
                <div key={title}>
                  <div style={{ ...styles.settingsGroupLabel, margin: "18px 4px 6px" }}>{title}</div>
                  {tiles.length > 0 && (
                    <div style={{ display: "flex", gap: 10, marginBottom: 4 }}>
                      {tiles.map(([k, label, desc, Icon]) => (
                        <button key={k} onClick={() => go(k)} style={bigStyle}>
                          <Icon size={26} strokeWidth={2} color="#f0c64a" />
                          <span>
                            <span style={{ display: "block", fontSize: 17, fontWeight: 800 }}>{label}</span>
                            <span style={{ display: "block", fontSize: 12, opacity: 0.8, marginTop: 3, lineHeight: 1.4 }}>{desc}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {rows.map(([k, label, desc, Icon]) => (
                    <button key={k} onClick={() => go(k)} style={styles.settingsItem}>
                      <Icon size={20} color={th("#8a7a5c")} style={{ flexShrink: 0 }} />
                      <span style={{ flex: 1, textAlign: "left" }}>
                        <span style={{ ...styles.settingsItemLabel, fontSize: 15 }}>{label}</span>
                        <span style={styles.settingsItemDesc}>{desc}</span>
                      </span>
                      <ChevronRight size={16} color={th("#a89c80")} />
                    </button>
                  ))}
                </div>
              ))}
            </section>
            {matOpen && (
              <React.Suspense fallback={null}>
                <MatSettingsLazy onClose={() => setMatOpen(false)} />
              </React.Suspense>
            )}
            {cpuChatOpen && labOk && (
              <React.Suspense fallback={null}>
                <CpuChatLazy onClose={() => setCpuChatOpen(false)} cards={[...new Set((deckLists || []).flatMap((d) => (d.cards || []).map((x) => x.n)))]} />
              </React.Suspense>
            )}
            {reviewOpen && labOk && (
              <React.Suspense fallback={null}>
                <ReviewScreenLazy onClose={() => setReviewOpen(false)} cards={[...new Set((deckLists || []).flatMap((d) => (d.cards || []).map((x) => x.n)))]} />
              </React.Suspense>
            )}
            </>
          );
        }
        if (deckHub === "vs" && !deckVsReady) {
          const ok = deckVsPass.trim().length >= 4;
          const go = () => {
            if (!ok) return;
            rememberVsPass(deckVsPass.trim());
            setDeckVsReady(true);
          };
          return (
            <section style={{ margin: "12px 16px" }}>
              {back}
              <div style={{ ...styles.calendarCard, margin: 0 }}>
                <div style={{ fontSize: 17, fontWeight: 800, color: th("#2b2620"), marginBottom: 6 }}>対戦</div>
                <div style={{ fontSize: 12.5, color: th("#5a4e38"), lineHeight: 1.7 }}>相手と同じ合言葉を入れてください。次に使うデッキを選ぶと部屋に入り、2人そろうと先攻・後攻をランダムに決めて始まります。</div>
                <input
                  value={deckVsPass}
                  onChange={(e) => setDeckVsPass(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && go()}
                  placeholder="合言葉（4文字以上）"
                  aria-label="合言葉"
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box", marginTop: 10, fontSize: 16 }}
                />
                {vsPasses.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: 11.5, color: th("#8a7a5c"), marginBottom: 4 }}>前に使った合言葉</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {vsPasses.map((x) => (
                        <span key={x} style={{ display: "inline-flex", alignItems: "center", borderRadius: 16, border: `1px solid ${deckVsPass.trim() === x ? th("#b5432e") : th("#d8cfb8")}`, background: deckVsPass.trim() === x ? th("#b5432e") : "transparent" }}>
                          <button onClick={() => setDeckVsPass(x)} style={{ padding: "5px 4px 5px 12px", border: "none", background: "transparent", color: deckVsPass.trim() === x ? "#fff" : th("#5a4e38"), fontWeight: deckVsPass.trim() === x ? 700 : 400, minHeight: 34, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>
                            {x}
                          </button>
                          <button
                            aria-label={`合言葉「${x}」を消す`}
                            onClick={() => {
                              const next = vsPasses.filter((y) => y !== x);
                              setVsPasses(next);
                              try {
                                localStorage.setItem("dmlog_vs_passes", JSON.stringify(next));
                              } catch {
                                // ignore
                              }
                            }}
                            style={{ display: "flex", padding: "5px 8px 5px 2px", border: "none", background: "transparent", color: deckVsPass.trim() === x ? "#fff" : th("#a89c80"), cursor: "pointer" }}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  disabled={!ok}
                  onClick={go}
                  style={{ width: "100%", marginTop: 10, padding: "12px 0", border: "none", borderRadius: 10, background: th("#b5432e"), color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.45 }}
                >
                  デッキを選ぶ
                </button>
                <WatchBtn pass={deckVsPass} style={{ color: th("#b5432e") }} />
                <button data-friend="open" onClick={() => setFriendOpen(true)} style={{ width: "100%", marginTop: 10, padding: "11px 0", borderRadius: 10, border: "1px solid currentColor", background: "transparent", color: th("#b5432e"), fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>フレンドを招待する</button>
              </div>
            </section>
          );
        }
        if (deckHub === "cobuild") {
          if (!labOk) {
            setTimeout(() => setDeckHub("home"), 0);
            return null;
          }
          return (
            <section style={{ margin: "12px 16px" }}>
              {back}
              <React.Suspense fallback={<div style={{ padding: 16, fontSize: 13, color: th("#8a7a5c") }}>読み込んでいます…</div>}>
                <BuildScreen onClose={() => setDeckHub("home")} lists={deckLists} onSave={saveDeckLists} metaShares={externalMetaShares} deckProfiles={deckProfiles} />
              </React.Suspense>
            </section>
          );
        }
        if (deckHub === "scene" && labOk)
          return (
            <section style={{ margin: "12px 16px" }}>
              {back}
              <React.Suspense fallback={<div style={{ padding: 16, fontSize: 13, color: th("#8a7a5c") }}>読み込んでいます…</div>}>
                <SceneHost run={sceneRun} onRun={setSceneRun} onClose={() => (setSceneRun(null), setDeckHub("home"))} />
              </React.Suspense>
            </section>
          );
        if ((deckHub === "cpu" || deckHub === "scene") && !labOk) {
          setTimeout(() => setDeckHub("home"), 0);
          return null;
        }
        if (deckHub === "vs" || deckHub === "solo" || deckHub === "cpu")
          return (
            <section style={{ margin: "12px 16px" }}>
              {back}
              <DeckBuilder key={isFrPass(deckVsPass) && deckHub === "vs" ? deckVsPass : "deck"} styles={styles} lists={deckLists} matches={matches} onSave={saveDeckLists} deckProfiles={deckProfiles} onAttach={attachDeckListToProfile} mode={deckHub} vsPass={deckVsPass.trim()} onVsRecord={recordVsMatch} onExit={() => setDeckHub("home")} />
            </section>
          );
        // デッキ作成：デッキリストの作成とカード検索を切り替える
        const seg = (
          <div style={{ display: "flex", gap: 4, padding: 3, borderRadius: 10, background: th("#ece3cf") }}>
            {[
              ["list", "デッキリスト", ListTree],
              ["search", "カード検索", Search],
            ].map(([k, label, Icon]) => (
              <button
                key={k}
                onClick={() => {
                  setDeckHubTab(k);
                  try {
                    localStorage.setItem("dmlog_deck_hub_tab", k);
                  } catch {
                    // ignore
                  }
                }}
                style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "8px 0", border: "none", borderRadius: 8, background: deckHubTab === k ? th("#fdfaf4") : "transparent", color: deckHubTab === k ? th("#b5432e") : th("#8a7a5c"), fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", boxShadow: deckHubTab === k ? "0 1px 3px rgba(0,0,0,.12)" : "none" }}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>
        );
        const segBack = (
          <div>
            {back}
            {seg}
          </div>
        );
        return deckHubTab === "search" ? (
          <CardBrowserScreen
            key={deckTopKey}
            embedded
            headerSlot={segBack}
            styles={styles}
            deckProfiles={deckProfiles}
            deckLists={deckLists}
            matches={matches}
            onAddToDeck={addCardToDeckList}
          />
        ) : (
          <section style={{ margin: "12px 16px" }}>
            {back}
            <div style={{ marginBottom: 10 }}>{seg}</div>
            <DeckBuilder key={deckTopKey} styles={styles} lists={deckLists} matches={matches} onSave={saveDeckLists} deckProfiles={deckProfiles} onAttach={attachDeckListToProfile} />
          </section>
        );
      })()}

      {screen === "points" && (() => {
        const pt = tournamentPointTable(pcPeople, pcJudge);
        return (
          <>
        <section style={{ ...styles.calendarCard, marginTop: 14, borderTop: `1px solid ${th("#d9cfb8")}`, borderRadius: 4 }}>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>ポイント計算</span>
          </div>
          <button onClick={() => setMemoOpen("rank")} style={{ ...styles.photoUploadBtn, minHeight: 44, margin: "0 0 12px", fontFamily: "inherit" }}>
            <Trophy size={15} />
            順位とポイントがまだの大会に入れる
          </button>
          <label style={styles.fieldLabel}>参加人数</label>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={pcPeople}
            onChange={(e) => setPcPeople(e.target.value)}
            placeholder="例：64"
            style={styles.input}
          />
          {/* 案27：よくある人数をひと押し */}
          <div style={{ ...styles.chipRow, marginTop: 8 }}>
            {["16", "32", "48", "64", "96", "128", "256"].map((n) => (
              <button key={n} aria-pressed={pcPeople === n} onClick={() => setPcPeople(n)} style={{ ...styles.chip, ...(pcPeople === n ? styles.chipActive : {}), minHeight: 34, minWidth: 44 }}>{n}人</button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
            <span style={{ ...styles.fieldLabel, margin: 0, marginRight: "auto" }}>ジャッジボーナス（×{JUDGE_BONUS_RATE}）</span>
            <button onClick={() => setPcJudge(true)} style={pcJudge ? { ...styles.chip, ...styles.chipActive } : styles.chip}>オン</button>
            <button onClick={() => setPcJudge(false)} style={!pcJudge ? { ...styles.chip, ...styles.chipActive } : styles.chip}>オフ</button>
          </div>
          {!pt ? (
            <div style={{ ...styles.desc, marginTop: 10 }}>参加人数を入れると、順位ごとのポイントが出ます。</div>
          ) : !pt.ok ? (
            <div style={{ ...styles.desc, marginTop: 10, color: thA(), fontWeight: 700 }}>{pt.reason}</div>
          ) : (
            <>
              <div style={{ ...styles.desc, marginTop: 10 }}>
                倍率{pt.multiplier}{pcJudge ? ` × ジャッジボーナス${JUDGE_BONUS_RATE}` : ""}・上位{pt.topN}名までが対象（小数点以下切り捨て）
              </div>
              <div style={{ marginTop: 6, borderTop: `1px solid ${th("#d9cfb8")}` }}>
                {pt.rows.map((r) => (
                  <div key={r.label} style={{ display: "flex", alignItems: "baseline", padding: "8px 2px", borderBottom: `1px solid ${th("#d9cfb8")}` }}>
                    <span style={{ fontSize: 14, fontWeight: 700, minWidth: 90 }}>{r.label}</span>
                    <span style={{ fontSize: 11, color: th("#a89c80"), flex: 1 }}>基礎{r.base}</span>
                    <span style={{ fontSize: 16, fontWeight: 800, color: thA() }}>{r.points.toLocaleString()}pt</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
          </>
        );
      })()}

      {screen === "settings" && (
        <section style={styles.settingsMenu}>
          {/* 保存：今の様子とボタンだけ。引き継ぎ・自動の控え・書き出しは、下の「引き継ぎ・書き出し・容量」の中（2026-12-24 画面の整理） */}
          <div style={styles.backupCard}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {cloudOn && <span style={{ width: 10, height: 10, borderRadius: "50%", background: cloudTrouble ? "#e2603f" : "#4fa36a", flexShrink: 0 }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={styles.settingsItemLabel}>{!cloudOn ? "バックアップ" : cloudTrouble ? "クラウドに保存できていません" : "自動で保存しています"}</div>
                <div style={styles.settingsItemDesc}>
                  {cloudOn && !cloudTrouble && cloud.lastSyncAt ? `最後の保存：${new Date(cloud.lastSyncAt).getHours()}:${String(new Date(cloud.lastSyncAt).getMinutes()).padStart(2, "0")}　` : ""}
                  {lastBackupAt
                    ? `ファイル：${new Date(lastBackupAt).getMonth() + 1}/${new Date(lastBackupAt).getDate()}（${backupDaysAgo === 0 ? "今日" : `${backupDaysAgo}日前`}）`
                    : cloudOn ? "ファイル：まだ" : "まだ保存していません"}
                  {exportPassword.trim() ? "／パスワード付き" : ""}
                </div>
              </div>
              <button onClick={exportBoardData} disabled={backupBusy} style={{ ...styles.backupBtn, width: "auto", marginTop: 0, padding: "9px 12px", fontSize: 12.5, flexShrink: 0 }}>
                {backupBusy ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                ファイルに保存
              </button>
            </div>
            {backupMessage && <div style={styles.photoSavedNote}>{backupMessage}</div>}
          </div>
          {[
            // [キー, 名前, 説明, 絵, 開いているか, 押した時, 見出し]（見出しは同じ物が続く間、1回だけ出す）
            ["data", "引き継ぎ・書き出し・容量", "ほかの端末へ移す・ファイルの読み込み・自動の控え", Database, dataManageOpen, () => togglePanel("data"), ""],
            ...(deckOk ? [["friend", "フレンド", friend.req.length ? `申請が${friend.req.length}件届いています` : "フレンドの登録・一覧・対戦への招待", Users, false, () => setFriendOpen(true), ""]] : []),
            ["deckdb", "相手デッキ図鑑", "相手デッキの情報・類似デッキの統合", BookOpen, deckDbOpen, () => togglePanel("deckdb"), "記録とデッキ"],
            ["meta", "外部の使用率データ", "自動の取り込み・画像・記事・表", PieChartIcon, metaInputOpen, () => togglePanel("meta"), "記録とデッキ"],
            ["links", "リンク集", "", LinkIcon, linksOpen, () => togglePanel("links"), "便利・見た目"],
            ["food", "近くのご飯屋さん", "", Utensils, foodOpen, () => togglePanel("food"), "便利・見た目"],
            ["theme", "配色を変える", "", Palette, false, () => setThemeOpen(true), "便利・見た目"],
            ["aikey", "AIのキー（画像の読み取りなど）", "", KeyRound, aiKeyOpen, () => togglePanel("aikey"), "便利・見た目"],
            // 不具合の報告は、デッキ機能を開いた端末から上だけ（2026-12-24 のユーザー指示。サーバーでも確かめる）
            ...(deckOk ? [["report", "不具合を報告する", "", Bug, false, () => openReport(), "便利・見た目"]] : []),
            // 開いたあとは、解放の項目ごと消す（一度開いたら閉じられない。2026-12-20 のユーザー指示）
            ...(!deckOk ? [["deckfeat", "デッキ機能", "コードを入れると使えます", Layers, false, null, "機能を開く"]] : []),
            ...(deckOk && !labOk ? [["lab", "実験機能", "コードを入れると使えます", FlaskConical, false, null, "機能を開く"]] : []),
            // CPUと構築する：実験機能を開いた端末だけ、同じ場所に出す（開いたあとは出さない）
            ...(labOk && !buildOk ? [["cobuild", "CPUと構築する", "コードを入れると使えます", Sparkles, false, null, "機能を開く"]] : []),
            ...(labOk && !trainOk ? [["train", "自己対戦で鍛えるCPU", "コードを入れると使えます", Cpu, false, null, "機能を開く"]] : []),
            ...(labOk ? moreLocks.map((x) => [`more:${x.key}`, x.name, "コードを入れると使えます", KeyRound, false, null, "機能を開く"]) : []),
            // 持ち主だけの画面はここに集める（ほかの人には見出しも出ない）
            ...(ownerOk ? [["reports", "届いた報告", "", Inbox, false, () => setReportsOpen(true), "持ち主だけ"], ["passchange", "パスワードを変える", "", KeyRound, false, () => setPassOpen(true), "持ち主だけ"]] : []),
            // 2026-12-20：「更新リンク」（外のページを開く項目）はユーザーの希望で出さない
          ].map(([key, label, desc, Icon, active, onClick, group], idx, all) => (
            <React.Fragment key={key}>
            {group && (idx === 0 || all[idx - 1][6] !== group) && <div style={styles.settingsGroupLabel}>{group}{group === "持ち主だけ" && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 400, letterSpacing: 0 }}>ほかの人には出ません</span>}</div>}
            {key === "deckfeat" ? (
              <div style={{ ...styles.settingsItem, display: "block", cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={th("#8a7a5c")} />
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{label}</span>
                    <span style={styles.settingsItemDesc}>{deckOk ? "デッキ：使えます。下の「デッキ」から、デッキ作成・一人回し・対戦ができます。" : "コードを入れると使えます"}</span>
                  </span>
                </div>
                {!deckOk && unlockBox("deck")}
                {deckMsg && <div style={{ fontSize: 12, color: thA(), marginTop: 6 }}>{deckMsg}</div>}
              </div>
            ) : key.startsWith("more:") ? (
              <div style={{ ...styles.settingsItem, display: "block", cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={th("#8a7a5c")} />
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{label}</span>
                    <span style={styles.settingsItemDesc}>専用のパスワードを入れると、持ち主に届く6桁のコードで開きます。</span>
                  </span>
                </div>
                {unlockBox(key.slice(5))}
                {moreMsg[key.slice(5)] && <div style={{ fontSize: 12, color: thA(), marginTop: 6 }}>{moreMsg[key.slice(5)]}</div>}
              </div>
            ) : key === "train" ? (
              <div style={{ ...styles.settingsItem, display: "block", cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={th("#8a7a5c")} />
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{label}</span>
                    <span style={styles.settingsItemDesc}>CPU同士の自己対戦で、形勢の判断を鍛える機能（持ち主だけ）。専用のパスワードを入れると、持ち主に届く6桁のコードで開きます。</span>
                  </span>
                </div>
                {unlockBox("train")}
                {trainMsg && <div style={{ fontSize: 12, color: thA(), marginTop: 6 }}>{trainMsg}</div>}
              </div>
            ) : key === "cobuild" ? (
              <div style={{ ...styles.settingsItem, display: "block", cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={th("#8a7a5c")} />
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{label}</span>
                    <span style={styles.settingsItemDesc}>相談しながら環境に勝てるデッキを組む機能（試作）。専用のパスワードを入れると、持ち主に届くコードで使えます。</span>
                  </span>
                </div>
                {unlockBox("build")}
                {buildMsg && <div style={{ fontSize: 12, color: thA(), marginTop: 6 }}>{buildMsg}</div>}
              </div>
            ) : key === "lab" ? (
              <div style={{ ...styles.settingsItem, display: "block", cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={th("#8a7a5c")} />
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{label}</span>
                    <span style={styles.settingsItemDesc}>{labOk ? "CPU対戦が使えます。「デッキ」の画面の「デッキ作成」の下から始められます。" : "コードを入れると使えます"}</span>
                  </span>
                </div>
                {!labOk && unlockBox("lab")}
                {labMsg && <div style={{ fontSize: 12, color: thA(), marginTop: 6 }}>{labMsg}</div>}
              </div>
            ) : (
            <button onClick={onClick} style={active ? styles.settingsItemActive : styles.settingsItem}>
              <Icon size={18} color={th("#8a7a5c")} />
              <span style={{ flex: 1, textAlign: "left" }}>
                <span style={styles.settingsItemLabel}>{label}</span>
                {desc && <span style={styles.settingsItemDesc}>{desc}</span>}
              </span>
              {active ? <ChevronDown size={16} color={th("#a89c80")} /> : <ChevronRight size={16} color={th("#a89c80")} />}
            </button>
            )}
            {key === "links" && linksOpen && (
        <section style={styles.calendarCard}>
          <div style={styles.profileList}>
            {[["大会日程（dmp-ranking.com）", "https://www.dmp-ranking.com/schedule.asp"], ["デッキメーカー（deck-maker.com）", "https://deck-maker.com/dm/decks/"]].map(([t, u]) => (
              <div key={u} style={styles.linkRow}>
                <a href={u} target="_blank" rel="noopener noreferrer" style={styles.linkAnchor}>{t}</a>
                <ExternalLink size={14} color={th("#a89c80")} />
              </div>
            ))}
          </div>
          {links.length > 0 && (
            <div style={styles.profileList}>
              {links.map((l) => (
                <div key={l.id} style={styles.linkRow}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.linkAnchor}
                  >
                    {l.title}
                  </a>
                  <button onClick={() => deleteLink(l.id)} style={styles.deleteBtn}>
                    <Trash2 size={14} strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div style={{ ...styles.deckDbHeader, marginTop: 14 }}>
            <span style={styles.deckDbTitle}>サイトを足す</span>
          </div>
          <input
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="タイトル（任意）"
            style={styles.input}
          />
          <div style={{ height: 8 }} />
          <div style={styles.pointsRankRow}>
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addLink();
              }}
              placeholder="https://..."
              style={styles.input}
            />
            <button onClick={addLink} style={styles.addRoundBtn}>
              追加
            </button>
          </div>
          <div style={{ ...styles.desc, marginTop: 8 }}>全ての集計画面で共通して使われます。</div>
        </section>
            )}
            {key === "meta" && metaInputOpen && (
        <section style={styles.calendarCard}>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>外部の使用率データ</span>
          </div>
          <div style={styles.desc}>
            大会レポートなどにある「デッキ使用率」を手入力、または円グラフの画像を読み込んで登録できます。「次回の使用候補」の計算にのみ参考情報として反映され、自分の対戦記録から作る「週間 対戦相手デッキ内訳」のグラフには表示・加算されません。全ての集計画面（タブ）で共通して使われます。
          </div>
          {geminiUsageLine}

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button onClick={pasteMetaFromClipboard} style={{ ...styles.photoUploadBtn, flex: 1 }}>
              <ListTree size={14} />
              {METAPASTE_SOURCE.name}の記事を貼り付けて読み込む
            </button>
            <a href={METAPASTE_SOURCE.url} target="_blank" rel="noopener noreferrer" style={{ ...styles.photoUploadBtn, flex: "0 0 auto", width: "auto", padding: "10px 12px", textDecoration: "none" }}>
              <ExternalLink size={14} />
              記事を開く
            </a>
          </div>
          <div style={styles.desc}>
            {METAPASTE_SOURCE.name}の週間使用率は、毎週自動で入ります（まだない週だけ。自分で入れた週や直した週は変わりません）。待たずに入れたい時は、上のボタンで貼り付けられます。
          </div>
          <div style={styles.desc}>
            毎週の「オリジナルCS入賞数ランキング」の記事で、本文をコピーしてからボタンを押すと、期間・デッキ・割合を読み取ってその週に登録します（ページ全体のコピーでも、何週分かまとめても可）。デッキ名は今の名前にそろえます。出典：{METAPASTE_SOURCE.name}
          </div>
          {metaPasteOpen && (
            <div>
              <textarea
                value={metaPasteText}
                onChange={(e) => setMetaPasteText(e.target.value)}
                placeholder="ここに記事の文を貼り付け"
                rows={5}
                style={{ ...styles.inputSmall, width: "100%", boxSizing: "border-box", fontSize: 13 }}
              />
              <button onClick={() => applyMetaPaste(metaPasteText)} style={styles.submitBtn} disabled={!metaPasteText.trim()}>
                貼り付けた文から登録
              </button>
            </div>
          )}

          <div style={styles.weekNav}>
            <button
              onClick={() => setMetaWeekOffset((v) => v - 1)}
              style={styles.weekNavBtn} aria-label="前の週"
            >
              <ChevronLeft size={13} />
            </button>
            <span style={styles.weekNavLabel}>
              {metaWeekOffset === 0 ? "今週" : formatWeekLabel(metaWeekKey)}
            </span>
            <button
              onClick={() => setMetaWeekOffset((v) => Math.min(0, v + 1))}
              style={styles.weekNavBtn} aria-label="次の週"
              disabled={metaWeekOffset >= 0}
            >
              <ChevronRight size={13} />
            </button>
          </div>

          <label style={styles.photoUploadBtn}>
            <input
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              disabled={metaOcrLoading}
              onChange={handleMetaImageUpload}
            />
            {metaOcrLoading ? (
              <>
                <Loader2 size={14} className="spin" />
                読み取り中…
              </>
            ) : (
              <>
                <ImagePlus size={14} />
                円グラフの画像から読み込む
              </>
            )}
          </label>
          <label style={styles.photoUploadBtn}>
            <input
              type="file"
              accept="image/*"
              multiple
              style={{ display: "none" }}
              disabled={metaOcrLoading}
              onChange={handleMetaMultiUpload}
            />
            <ImagePlus size={14} />
            複数週分の画像をまとめて読み込む（期間は画像から自動判定）
          </label>
          {metaMultiNote && <div style={styles.photoSavedNote}>{metaMultiNote}</div>}
          {metaAutoWeeks[metaWeekKey] && (
            <div style={styles.desc}>
              出典：
              <a href={metaAutoWeeks[metaWeekKey]} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>
                {METAPASTE_SOURCE.name}「オリジナルCS入賞数ランキング」（{formatWeekLabel(metaWeekKey)}）
              </a>
            </div>
          )}
          <label style={styles.photoUploadBtn}>
            <input
              type="file"
              accept=".csv,text/csv"
              style={{ display: "none" }}
              onChange={handleMetaCSVUpload}
            />
            <ListTree size={14} />
            表（CSV）から読み込む
          </label>
          {metaOcrError && <div style={styles.ocrErrorText}>{metaOcrError}</div>}

          <div style={styles.batchList}>
            {metaRows.map((row, idx) => (
              <React.Fragment key={idx}>
              <div style={styles.metaRow}>
                <input
                  value={row.deckType}
                  onChange={(e) => updateMetaRow(idx, { deckType: e.target.value })}
                  placeholder="デッキタイプ"
                  style={{ ...styles.inputSmall, marginTop: 0, flex: 1 }}
                />
                <input
                  type="number"
                  inputMode="decimal"
                  value={row.percentage}
                  onChange={(e) => updateMetaRow(idx, { percentage: e.target.value })}
                  placeholder="%"
                  style={styles.metaPercentInput}
                />
                {metaRows.length > 1 && (
                  <button
                    onClick={() => removeMetaRow(idx)}
                    style={styles.batchRemoveBtn}
                    aria-label="この行を削除"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              {deckNm.renamed(row.deckType) && (
                <div data-renamed="1" style={{ ...styles.desc, margin: "-2px 0 4px 2px" }}>
                  今の「{deckNm.renamed(row.deckType)}」につなげて数えます（この週は、ほかの型も入っていることがあります）
                </div>
              )}
              </React.Fragment>
            ))}
          </div>
          <button onClick={addMetaRow} style={styles.addRoundBtn}>
            ＋ デッキを追加
          </button>
          <button onClick={saveMetaRows} style={styles.submitBtn}>
            この週のデータとして保存
          </button>

          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>外部のデッキ相性データ</span>
          </div>
          <div style={styles.desc}>
            他で集計されたデッキ同士の対戦成績（勝ち・負け・分け）を登録できます。自分の対戦記録から作る「デッキ相性」の学習データに統合されます。
          </div>

          <label style={styles.photoUploadBtn}>
            <input
              type="file"
              accept=".csv,text/csv"
              style={{ display: "none" }}
              onChange={handleMatchupCSVUpload}
            />
            <ListTree size={14} />
            表（CSV）から読み込む
          </label>
          {matchupImportError && <div style={styles.ocrErrorText}>{matchupImportError}</div>}

          <div style={styles.batchList}>
            {matchupInputRows.map((row, idx) => (
              <div key={idx} style={styles.matchupInputRow}>
                <input
                  value={row.myDeck}
                  onChange={(e) => updateMatchupInputRow(idx, { myDeck: e.target.value })}
                  placeholder="自分のデッキ"
                  style={{ ...styles.inputSmall, marginTop: 0 }}
                />
                <input
                  value={row.opponentDeck}
                  onChange={(e) => updateMatchupInputRow(idx, { opponentDeck: e.target.value })}
                  placeholder="相手のデッキ"
                  style={{ ...styles.inputSmall, marginTop: 0 }}
                />
                <div style={styles.matchupInputCounts}>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={row.win}
                    onChange={(e) => updateMatchupInputRow(idx, { win: e.target.value })}
                    placeholder="勝ち"
                    style={styles.metaPercentInput}
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    value={row.lose}
                    onChange={(e) => updateMatchupInputRow(idx, { lose: e.target.value })}
                    placeholder="負け"
                    style={styles.metaPercentInput}
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    value={row.draw}
                    onChange={(e) => updateMatchupInputRow(idx, { draw: e.target.value })}
                    placeholder="分け"
                    style={styles.metaPercentInput}
                  />
                  {matchupInputRows.length > 1 && (
                    <button
                      onClick={() => removeMatchupInputRow(idx)}
                      style={styles.batchRemoveBtn}
                      aria-label="この行を削除"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <button onClick={addMatchupInputRow} style={styles.addRoundBtn}>
            ＋ 組み合わせを追加
          </button>
          <button onClick={saveMatchupInputRows} style={styles.submitBtn}>
            デッキ相性データとして保存
          </button>
        </section>
            )}
            {key === "aikey" && aiKeyOpen && (
        <section style={styles.calendarCard}>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>Gemini APIキー</span>
          </div>
          <div style={styles.desc}>
            デッキタイプの画像判定・チャット相談・使用率グラフの読み取り・スクショからのデッキ作成に使うAPIキーです。
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.linkAnchor}
            >
              {" "}
              Google AI Studio
            </a>
            で無料で取得できます。この端末にのみ保存され、外部には送信されません。
          </div>
          <div style={styles.exportPasswordRow}>
            <input
              id="gemini-key-input"
              type="password"
              value={geminiKeyDraft}
              onChange={(e) => setGeminiKeyDraft(e.target.value)}
              placeholder="APIキーを貼り付け"
              style={styles.input}
            />
          </div>
          <button onClick={saveGeminiKey} style={styles.addMatchToTournamentBtn}>
            {geminiApiKey ? "キーを更新する" : "キーを保存する"}
          </button>
          {geminiApiKey && (
            <div style={styles.photoSavedNote}>APIキーが設定されています（AI機能が利用できます）。</div>
          )}
          {geminiUsageLine}
        </section>
            )}
            {key === "data" && dataManageOpen && (
        <>
        <SyncSection th={th} styles={styles} />
        <section style={{ ...styles.calendarCard, marginTop: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, paddingBottom: 12, borderBottom: `1px dashed ${th("#e0c9be")}` }}>
              <div style={{ ...styles.settingsItemDesc, flex: 1, margin: 0 }}>
                自動の控え：
                {autoSaveAt
                  ? `${new Date(autoSaveAt).getMonth() + 1}/${new Date(autoSaveAt).getDate()} ${String(new Date(autoSaveAt).getHours()).padStart(2, "0")}:${String(new Date(autoSaveAt).getMinutes()).padStart(2, "0")}`
                  : "まだありません"}
              </div>
              {autoSaveAt && (
                <button
                  onClick={restoreAutoSave}
                  style={{ padding: "6px 12px", border: `1px solid ${th("#b5432e")}`, borderRadius: 8, background: "transparent", color: thA(), fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
                >
                  戻す
                </button>
              )}
            </div>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>保存容量</span>
          </div>
          <div style={styles.desc}>
            この集計画面が使っているデータ量の目安です。写真が容量の大半を占めることが多いので、増えてきたら圧縮や整理を検討してください。
          </div>
          <div style={styles.storageUsageRow}>
            <span style={styles.storageUsageTotal}>{formatBytes(storageUsage.total)}</span>
            <span style={styles.storageUsageDetail}>
              うち写真 {formatBytes(storageUsage.photosSize)}／その他{" "}
              {formatBytes(storageUsage.otherSize)}
            </span>
          </div>
          <button
            onClick={recompressAllPhotos}
            disabled={recompressLoading || storageUsage.photosSize === 0}
            style={styles.addMatchToTournamentBtn}
          >
            {recompressLoading ? (
              <Loader2 size={13} className="spin" />
            ) : (
              <ImagePlus size={13} />
            )}
            保存済みの写真を圧縮して容量を減らす
          </button>
          {recompressMessage && (
            <div style={styles.photoSavedNote}>{recompressMessage}</div>
          )}

          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>データの書き出し・読み込み</span>
          </div>
          <div style={styles.desc}>
            この集計画面（{boards.find((b) => b.id === activeBoardId)?.name}）の記録・写真・ポイントと、全タブ共通のデッキ図鑑・デッキ・リンク集・外部データ、入力履歴、CPU対戦の記録（CPU用のデッキ・学習）、一人回しの設定をまとめてJSONファイルとして保存、または以前保存したファイルから復元できます。復元すると、デッキ図鑑・リンク集・外部データは全タブに反映されます。
          </div>

          <label style={styles.fieldLabel}>
            書き出し用パスワード（任意・設定するとファイルが暗号化されます）
          </label>
          <div style={styles.exportPasswordRow}>
            <button onClick={openExportPin} style={styles.exportPasswordBtn}>
              {exportPassword.trim() ? "🔒 設定済み（変更する）" : "パスワードを設定する"}
            </button>
            {exportPassword.trim() && (
              <button onClick={clearExportPassword} style={styles.boardDeleteBtn}>
                解除
              </button>
            )}
          </div>
          {exportPassword.trim() && (
            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={rememberExportPw}
                onChange={(e) => toggleRememberExportPw(e.target.checked)}
              />
              このパスワードをこの端末に記憶する（次回から入力不要）
            </label>
          )}
          <button onClick={exportBoardData} disabled={backupBusy} style={styles.addMatchToTournamentBtn}>
            <Download size={13} />
            {exportPassword.trim() ? "パスワード付きで書き出す" : "データを書き出す"}
          </button>
          <div style={styles.hintText}>
            スマホでは共有画面が開きます。「ファイルに保存」を選ぶとiCloud Driveなどに残せます。
          </div>

          <label style={styles.addMatchToTournamentBtn}>
            <input
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={importBoardData}
            />
            <Upload size={13} />
            ファイルから読み込む
          </label>

          {pendingEncryptedImport && (
            <div style={styles.encryptedImportBox}>
              <div style={styles.hintText}>
                このファイルはパスワードで保護されています。パスワードを入力してください。
              </div>
              <input
                type="password"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                placeholder="パスワード"
                style={styles.input}
              />
              <div style={styles.encryptedImportActions}>
                <button
                  onClick={decryptAndImport}
                  disabled={!importPassword.trim() || decryptLoading}
                  style={{ ...styles.addMatchToTournamentBtn, width: "auto", flex: 1, marginBottom: 0 }}
                >
                  {decryptLoading ? (
                    <Loader2 size={13} className="spin" />
                  ) : (
                    <Upload size={13} />
                  )}
                  復号して読み込む
                </button>
                <button
                  onClick={() => {
                    setPendingEncryptedImport(null);
                    setImportPassword("");
                  }}
                  style={styles.boardDeleteBtn}
                >
                  キャンセル
                </button>
              </div>
            </div>
          )}

          {pendingImport && (
            <div style={styles.encryptedImportBox}>
              <div style={{ ...styles.hintText, fontWeight: 700 }}>
                どう読み込みますか？
                {Array.isArray(pendingImport.matches) ? `（ファイルの対戦記録 ${pendingImport.matches.length}件）` : ""}
              </div>
              <button
                onClick={() => runPendingImport("merge")}
                disabled={importBusy}
                style={{ ...styles.addMatchToTournamentBtn, marginBottom: 4, border: "1.5px solid #3f8f55", background: "#e9f3ea", color: "#2f6b40", fontWeight: 700 }}
              >
                {importBusy ? <Loader2 size={13} className="spin" /> : <Upload size={13} />}
                いまのデータにまとめる（どちらも残す）
              </button>
              <div style={{ ...styles.hintText, marginBottom: 8 }}>
                おすすめ。いまの記録はそのままで、ファイルにしかない記録・デッキを足します。同じ記録は1つにします。CPUの記録はプレーの数を足します。
              </div>
              <button
                onClick={() => runPendingImport("replace")}
                disabled={importBusy}
                style={{ ...styles.boardDeleteBtn, width: "100%", padding: "8px 10px", marginBottom: 4 }}
              >
                ファイルの内容で置きかえる
              </button>
              <div style={{ ...styles.hintText, marginBottom: 8 }}>いまの記録・デッキなどは消えて、ファイルの内容になります。</div>
              <button onClick={() => setPendingImport(null)} disabled={importBusy} style={{ ...styles.boardDeleteBtn, color: "#8a7a5c", borderColor: "#c9bfa8" }}>
                やめる
              </button>
            </div>
          )}

          {importMessage && <div style={styles.photoSavedNote}>{importMessage}</div>}
        </section>
        </>
            )}
            {key === "food" && foodOpen && (
        <section style={styles.calendarCard}>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>近くのご飯屋さん</span>
          </div>
          <label style={styles.fieldLabel}>範囲</label>
          <div style={styles.chipRow}>
            {[[300, "300m"], [500, "500m"], [1000, "1km"], [2000, "2km"]].map(([v, l]) => (
              <button
                key={v}
                onClick={() => setFoodRadius(v)}
                style={{ ...styles.chip, ...(foodRadius === v ? styles.chipActive : {}) }}
              >
                {l}
              </button>
            ))}
          </div>
          <label style={styles.fieldLabel}>種類</label>
          <div style={styles.chipRow}>
            {[["all", "すべて"], ["restaurant", "レストラン"], ["fast_food", "ファストフード"], ["cafe", "カフェ"], ["ramen", "ラーメン"], ["donburi", "丼"]].map(([v, l]) => (
              <button
                key={v}
                onClick={() => setFoodKind(v)}
                style={{ ...styles.chip, ...(foodKind === v ? styles.chipActive : {}) }}
              >
                {l}
              </button>
            ))}
          </div>
          <label style={styles.fieldLabel}>探す先</label>
          <div style={styles.chipRow}>
            {[["google", "Googleマップ"], ["tabelog", "食べログ"]].map(([v, l]) => (
              <button
                key={v}
                onClick={() => setFoodDest(v)}
                style={{ ...styles.chip, ...(foodDest === v ? styles.chipActive : {}) }}
              >
                {l}
              </button>
            ))}
          </div>
          <button onClick={searchNearbyFood} disabled={foodLoading} style={{ ...styles.backupBtn, marginTop: 12 }}>
            {foodLoading ? <Loader2 size={15} className="spin" /> : <MapPin size={15} />}
            現在地から探す
          </button>
          {foodLoc && (
            <>
              <a
                href={foodHref(foodDest, foodKind, "", foodLoc)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...styles.addMatchToTournamentBtn, textDecoration: "none", marginTop: 8, justifyContent: "center" }}
              >
                <ExternalLink size={13} />
                {FOOD_DEST_NAME[foodDest]}で開く（現在地{foodLoc.area ? `：${foodLoc.area}` : ""}）
              </a>
              {foodDest !== "google" && !foodLoc.area && (
                <div style={styles.hintText}>地名を調べられなかったので、{FOOD_DEST_NAME[foodDest]}では場所が絞られません。下に駅名などを入れてください。</div>
              )}
            </>
          )}
          <label style={styles.fieldLabel}>場所を入力して探す</label>
          <div style={styles.pointsRankRow}>
            <input
              value={foodPlace}
              onChange={(e) => setFoodPlace(e.target.value)}
              placeholder="例：新宿駅、大阪市北区"
              style={styles.input}
            />
            <a
              href={foodPlace.trim() ? foodHref(foodDest, foodKind, foodPlace.trim(), null) : undefined}
              target="_blank"
              rel="noopener noreferrer"
              style={{ ...styles.addRoundBtn, textDecoration: "none", display: "flex", alignItems: "center", opacity: foodPlace.trim() ? 1 : 0.4 }}
            >
              探す
            </a>
          </div>
          <div style={styles.hintText}>
            現在地は、許可が必要です（ホーム画面から開いていると取れないことがあります。その場合は場所を入力してください）。選んだ「探す先」で開きます。
          </div>
          {foodError && <div style={styles.errorBanner}>{foodError}</div>}
          {foodResults && foodResults.length === 0 && (
            <div style={styles.empty}>
              この範囲では見つかりませんでした。範囲を広げてみてください（地図データに載っていないお店は出ません）。
            </div>
          )}
          {foodResults && foodResults.length > 0 && (
            <div style={styles.profileList}>
              {foodResults.slice(0, foodShowCount).map((r) => (
                <a
                  key={r.id}
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name)}%20${r.lat},${r.lon}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.settingsItem}
                >
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={styles.settingsItemLabel}>{r.name}</span>
                    <span style={styles.settingsItemDesc}>
                      {r.genre ? `${r.genre}／` : ""}
                      {r.dist >= 1000 ? `${(r.dist / 1000).toFixed(1)}km` : `${r.dist}m`}
                      {r.hours ? `／${r.hours}` : ""}
                    </span>
                  </span>
                  <ExternalLink size={14} color={th("#a89c80")} />
                </a>
              ))}
              {foodResults.length > foodShowCount && (
                <button onClick={() => setFoodShowCount((n) => n + 10)} style={styles.viewWeeklyBtn}>
                  さらに表示（残り{foodResults.length - foodShowCount}件）
                </button>
              )}
              <div style={styles.hintText}>
                お店をタップすると地図で開きます。データはOpenStreetMapのものなので、新しいお店や閉店の情報は反映されていないことがあります。
              </div>
            </div>
          )}
        </section>
            )}
            {key === "deckdb" && deckDbOpen && (
        <section style={styles.calendarCard}>
          <div style={styles.deckDbHeader}>
            <span style={styles.deckDbTitle}>相手デッキ図鑑</span>
            <button onClick={() => openProfileForm(null)} style={styles.deckDbAddBtn}>
              <Plus size={13} />
              追加
            </button>
          </div>

          {deckProfiles.length >= 2 && (
            <>
              <button onClick={() => setDupOpen((v) => !v)} style={styles.addMatchToTournamentBtn}>
                <ListTree size={13} />
                似た名前のデッキを統合する
              </button>
              {dupOpen &&
                (() => {
                  const pairs = findSimilarProfilePairs();
                  if (pairs.length === 0) {
                    return <div style={styles.empty}>名前が近いデッキは見つかりませんでした。</div>;
                  }
                  return (
                    <div style={styles.profileList}>
                      {pairs.map(({ a, b }) => (
                        <div key={a.id + b.id} style={styles.confirmDetail}>
                          <div style={{ marginBottom: 6 }}>
                            「<b>{a.deckType}</b>」 ≒ 「<b>{b.deckType}</b>」
                          </div>
                          <div style={styles.confirmActions}>
                            <button onClick={() => mergeProfiles(a.id, b.id)} style={styles.addMatchToTournamentBtn}>
                              「{a.deckType}」に統合
                            </button>
                            <button onClick={() => mergeProfiles(b.id, a.id)} style={styles.addMatchToTournamentBtn}>
                              「{b.deckType}」に統合
                            </button>
                            <button onClick={() => markProfilesDistinct(a.id, b.id)} style={styles.boardDeleteBtn}>
                              別のデッキ
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
            </>
          )}

          {deckProfiles.length === 0 ? (
            <div style={styles.empty}>
              まだ登録がありません。相手デッキのタイプ・サンプルリスト・フィニッシュなどを記録しておくと、対戦準備に役立ちます。全ての集計画面（タブ）で共通して使われます。
            </div>
          ) : (
            <>
            <input
              type="text"
              value={deckDbQuery}
              onChange={(e) => setDeckDbQuery(e.target.value)}
              placeholder="デッキ名・別名・フィニッシュで検索"
              style={{ ...styles.input, marginBottom: 10 }}
            />
            {(() => {
              const q = normDeckName(deckDbQuery);
              const hit = deckProfiles.filter(
                (p) =>
                  !q ||
                  [p.deckType, p.finish, ...(p.aliases || []), ...(p.similarDecks || [])]
                    .filter(Boolean)
                    .some((t) => normDeckName(t).includes(q))
              );
              return q && hit.length === 0 ? (
                <div style={styles.empty}>該当するデッキがありません</div>
              ) : null;
            })()}
            {deckProfiles.some(tierHidden) && (
              <button onClick={() => setShowTierOut((v) => !v)} style={{ ...styles.chip, margin: "6px 0" }}>
                {showTierOut ? "Tier外に落ちたサンプルを隠す" : `Tier外に落ちたサンプル（${deckProfiles.filter(tierHidden).length}件）も見る`}
              </button>
            )}
            <div style={styles.profileList}>
              {deckProfiles
                .filter((p) => {
                  const q = normDeckName(deckDbQuery);
                  if (tierHidden(p) && !showTierOut) return false;
                  return (
                    !q ||
                    [p.deckType, p.finish, ...(p.aliases || []), ...(p.similarDecks || [])]
                      .filter(Boolean)
                      .some((t) => normDeckName(t).includes(q))
                  );
                })
                .sort(byMet(metStats))
                .map((p) => (
                <div key={p.id} style={styles.profileCard}>
                  <div style={styles.profileCardTop}>
                    <div style={styles.profileNameBlock}>
                      {p.icon && (
                        <img src={p.icon} alt="" style={styles.profileIconThumb} />
                      )}
                      <span style={styles.profileDeckName}>
                        {p.deckType || p.name || "（未設定）"}
                      </span>
                      {p.category && (
                        <span style={styles.profileDeckTypeTag}>{p.category}</span>
                      )}
                    </div>
                    <div style={styles.profileCardActions}>
                      <button onClick={() => openProfileForm(p)} style={styles.editBtn}>
                        <Pencil size={13} strokeWidth={2} />
                      </button>
                      <button onClick={() => deleteProfile(p.id)} style={styles.deleteBtn}>
                        <Trash2 size={14} strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                  <MetNote stats={metStats} name={p.deckType} color={th("#8a7a5c")} strong={th("#2b2620")} />
                  {p.finish && <div style={styles.profileFinish}>フィニッシュ：{p.finish}</div>}
                  {Array.isArray(p.aliases) && p.aliases.length > 0 && (
                    <div style={styles.profileFinish}>
                      同じデッキとして扱う別名：
                      {p.aliases.map((a) => (
                        <span key={a} style={{ marginRight: 6 }}>
                          {a}
                          <button
                            onClick={() => removeDeckAlias(p.id, a)}
                            style={{ border: "none", background: "none", color: thA(), cursor: "pointer", padding: "0 2px" }}
                            aria-label={`別名「${a}」を解除`}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {Array.isArray(p.similarDecks) && p.similarDecks.length > 0 && (
                    <div style={styles.profileFinish}>類似デッキ：{p.similarDecks.join("、")}</div>
                  )}
                  <DeckListView list={p.cards} title={p.deckType || p.name} />
                  {p.photos && p.photos.length > 0 && (
                    <div style={styles.gallery}>
                      {p.photos.map((ph) => (
                        <div key={ph.id} style={styles.galleryItem}>
                          <img
                            src={ph.dataUrl}
                            alt="サンプルリスト"
                            style={styles.galleryImg}
                            onClick={() => setViewingPhoto({ kind: "profile", profileId: p.id, ...ph })}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            </>
          )}
        </section>
            )}
            </React.Fragment>
          ))}
        </section>
      )}

      {screen === "calendar" && (
        // 上の帯にくっついて枠の上が切れて見えないように、ほかの画面のカードと同じく少しあけて四方に枠をつける
        <section style={{ ...styles.calendarCard, margin: "14px 20px 0", borderTop: `1px solid ${th("#d9cfb8")}`, borderRadius: 4 }}>
          <div style={styles.calendarNav}>
            <button
              onClick={() =>
                setCalendarMonth((m) => {
                  const d = new Date(m);
                  d.setMonth(d.getMonth() - 1);
                  return d;
                })
              }
              style={styles.calendarNavBtn}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={styles.calendarMonthLabel}>
              {calendarMonth.getFullYear()}年{calendarMonth.getMonth() + 1}月
            </span>
            <button
              onClick={() =>
                setCalendarMonth((m) => {
                  const d = new Date(m);
                  d.setMonth(d.getMonth() + 1);
                  return d;
                })
              }
              style={styles.calendarNavBtn}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <CalJump month={calendarMonth} matches={matches} points={tournamentPoints} styles={styles} onGo={(d) => { setCalendarMonth(d); setSelectedDate(null); setSelectedCalTournament(null); }} />

          {(calendarMonthSummary.rate.total > 0 ||
            calendarMonthSummary.reflected > 0 ||
            calendarMonthSummary.excluded > 0 ||
            calendarMonthSummary.tournamentCount > 0) && (
            <div style={styles.calendarMonthSummary}>
              {calendarMonthSummary.tournamentCount > 0 && (
                <span>出場大会: {calendarMonthSummary.tournamentCount}大会</span>
              )}
              {calendarMonthSummary.rate.total > 0 && (
                <span>
                  勝率{calendarMonthSummary.rate.rate.toFixed(0)}%（{calendarMonthSummary.rate.win}勝
                  {calendarMonthSummary.rate.lose}敗
                  {calendarMonthSummary.rate.draw ? `${calendarMonthSummary.rate.draw}分` : ""}）
                </span>
              )}
              {(calendarMonthSummary.reflected > 0 || calendarMonthSummary.excluded > 0) && (
                <span>
                  獲得pt: {calendarMonthSummary.reflected}pt(集計内)
                  {calendarMonthSummary.excluded > 0 &&
                    ` ${calendarMonthSummary.excluded}pt(集計外)`}
                </span>
              )}
            </div>
          )}

          <div style={styles.calendarGrid} {...calSwipe.current}>
            {["日", "月", "火", "水", "木", "金", "土"].map((w) => (
              <div key={w} style={styles.calendarWeekday}>
                {w}
              </div>
            ))}
            {calendarDays.map((d) => {
              const hasMatches = d.stats.total > 0 || d.tournamentCount > 0;
              const isSelected = selectedDate === d.key;
              return (
                <button
                  key={d.key}
                  onClick={() => {
                    setSelectedDate(isSelected ? null : d.key);
                    setSelectedCalTournament(null);
                  }}
                  style={{
                    ...styles.calendarDay,
                    opacity: d.inMonth ? 1 : 0.3,
                    ...(d.isToday ? styles.calendarDayToday : {}),
                    ...(isSelected ? styles.calendarDaySelected : {}),
                  }}
                >
                  <span style={styles.calendarDayNum}>{d.date.getDate()}</span>
                  {hasMatches && (
                    <span
                      style={{
                        ...styles.calendarDayDot,
                        background:
                          d.stats.rate >= 50 ? th("#b5432e") : d.stats.rate > 0 ? th("#33475b") : th("#c9bda0"),
                      }}
                    >
                      {d.tournamentCount > 0 ? d.tournamentCount : "外"}
                    </span>
                  )}
                  {d.points > 0 && <span style={styles.calendarDayPoints}>{d.points}pt</span>}
                </button>
              );
            })}
          </div>
          {calendarDays.some((d) => d.inMonth && (d.stats.total > 0 || d.tournamentCount > 0)) && (
            <div style={styles.calendarLegend}>
              {[["#b5432e", "勝率50%以上"], ["#33475b", "50%未満"], ["#c9bda0", "0%"]].map(([c, l]) => (
                <span key={l} style={styles.calendarLegendItem}>
                  <span style={{ ...styles.calendarDayDot, background: th(c) }}>&nbsp;</span>{l}
                </span>
              ))}
              <span style={styles.calendarLegendItem}>数字＝出た大会の数、外＝大会外だけ</span>
            </div>
          )}
          <MonthCard month={calendarMonth} matches={matches} points={tournamentPoints} styles={styles} />

          {selectedDate && (
            <div style={styles.calendarDetail}>
              <div style={styles.calendarDetailHeader}>
                <span style={styles.calendarDetailTitle}>{selectedDate}の記録</span>
                <span style={styles.calendarDetailMeta}>
                  {calcRecord(selectedDateMatches).win}勝
                  {calcRecord(selectedDateMatches).lose}敗
                  {calcRecord(selectedDateMatches).draw
                    ? `${calcRecord(selectedDateMatches).draw}分`
                    : ""}
                </span>
              </div>
              {dayTournaments.length === 0 ? (
                <div style={styles.empty}>この日の記録はありません。右下の＋を押すと、この日の記録として書けます。</div>
              ) : (
                <>
                  <div style={styles.calendarTournamentTabs}>
                    {dayTournaments.map((t) => (
                      <button
                        key={t.name}
                        onClick={() =>
                          setSelectedCalTournament(selectedCalTournament === t.name ? null : t.name)
                        }
                        style={activeCalTournament && activeCalTournament.name === t.name ? styles.boardTabActive : styles.boardTab}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                  {!activeCalTournament && (
                    <div style={styles.hintText}>大会名をタップすると、その大会の詳細が表示されます。</div>
                  )}
                  {activeCalTournament && (
                    <div>
                      <div style={styles.calendarDetailHeader}>
                        <span style={styles.calendarDetailTitle}>{activeCalTournament.name}</span>
                        <span style={styles.calendarDetailMeta}>
                          {calcRecord(activeCalTournament.matches).win}勝
                          {calcRecord(activeCalTournament.matches).lose}敗
                          {calcRecord(activeCalTournament.matches).draw
                            ? `${calcRecord(activeCalTournament.matches).draw}分`
                            : ""}
                        </span>
                      </div>
                      {activeCalTournament.points.length > 0 && (
                        <div style={styles.calendarPointsList}>
                          {activeCalTournament.points.map((p) => (
                            <span key={p.id} style={styles.calendarPointsChip}>
                              {p.points}pt
                              {p.rank != null ? `（${p.rank}位）` : ""}
                              {p.participants ? `／参加${p.participants}人` : ""}
                              {p.deck ? `／使用: ${p.deck}` : ""}
                            </span>
                          ))}
                        </div>
                      )}
                      {activeCalTournament.matches.length === 0 ? (
                        <div style={styles.empty}>この大会の試合記録はありません。</div>
                      ) : (
                <ul style={styles.list}>
                  {activeCalTournament.matches.map((m) => (
                    <li key={m.id} style={styles.row}>
                      <span
                        style={{
                          ...styles.resultBadge,
                          color: rCol(m.result),
                          background: rBg(m.result),
                        }}
                      >
                        {RESULTS[m.result].short}
                      </span>
                      <div style={styles.rowBody}>
                        <div style={styles.rowTop}>
                          <RowHead m={m} icon={deckIconMap[m.opponentDeck]} styles={styles} turn={m.turnOrder ? TURN_ORDERS[m.turnOrder].label : ""} />
                          {m.myDeck && (
                            <span style={styles.rowDeckMine}>
                              {deckIconMap[m.myDeck] && (
                                <img src={deckIconMap[m.myDeck]} alt="" style={styles.rowDeckIcon} />
                              )}
                              自分: {m.myDeck}
                            </span>
                          )}
                        </div>
                        {m.tournament && (
                          <div style={styles.rowBottom}>
                            <span>{m.tournament}</span>
                          </div>
                        )}
                      </div>
                      <div style={styles.rowActions}>
                        <button onClick={() => openEdit(m)} aria-label="編集" style={styles.editBtn}>
                          <Pencil size={14} strokeWidth={2} />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(m.id)}
                          aria-label="削除"
                          style={styles.deleteBtn}
                        >
                          <Trash2 size={15} strokeWidth={2} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      )}

      {screen === "dice" && (
        <section
          style={
            chinFull
              ? { ...styles.calendarCard, position: "fixed", inset: 0, zIndex: 95, margin: 0, border: "none", borderTop: 0 /* 担当 ui6：戻した時に上の線が出ないよう borderTop も一緒に更新させる */, borderRadius: 0, display: "flex", flexDirection: "column", overflow: "hidden", padding: "calc(env(safe-area-inset-top, 0px) + 10px) 12px calc(env(safe-area-inset-bottom, 0px) + 10px)", boxSizing: "border-box", height: "100dvh" }
              : styles.calendarCard
          }
        >
          {!chinFull && (
            <button
              onClick={() => !chinRolling && goTab("points")}
              style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "2px 0", marginBottom: 8, border: "none", background: "transparent", color: th("#8a7a5c"), fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
            >
              <ChevronLeft size={16} />
              ポイントに戻る
            </button>
          )}
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            <label style={{ ...styles.fieldLabel, marginRight: "auto" }}>サイコロの数</label>
            <button
              onClick={() => setChinFxOn((v) => !v)}
              style={{ ...styles.chip, marginBottom: 4 }}
            >
              {chinFxOn ? "✨ 演出あり" : "演出なし"}
            </button>
            <button
              onClick={() => { if (chinSound) sndStopAll(); setChinSound((v) => !v); }}
              style={{ ...styles.chip, marginBottom: 4 }}
            >
              {chinSound ? "🔊 音あり" : "🔇 音なし"}
            </button>
            <button
              onClick={() => !chinRolling && setChinFull((v) => !v)}
              style={{ ...styles.chip, marginBottom: 4 }}
            >
              {chinFull ? "✕ 閉じる" : "⛶ 最大化"}
            </button>
          </div>
          <div style={styles.chipRow}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                onClick={() => chinChangeCount(n)}
                style={{
                  ...styles.chip,
                  ...(chinCount === n ? styles.chipActive : {}),
                  ...(chinHint && chinCount === n ? { fontWeight: 900, fontSize: 22, transform: "scale(1.3)", textShadow: "0 0 8px #ffb000, 0 0 16px #ff6a00", transition: "all 0.15s" } : {}),
                }}
              >
                {n}
              </button>
            ))}
          </div>

          <style>{`
            @keyframes chinSpin { 0%{transform:translateY(0) rotateX(0) rotateZ(0)} 25%{transform:translateY(-30px) rotateX(90deg) rotateZ(18deg)} 50%{transform:translateY(0) rotateX(180deg) rotateZ(-14deg)} 75%{transform:translateY(-20px) rotateX(270deg) rotateZ(10deg)} 100%{transform:translateY(0) rotateX(360deg) rotateZ(0)} }
            @keyframes chinLock { 0%{transform:scale(1.55)} 60%{transform:scale(.9)} 100%{transform:scale(1)} }
            @keyframes chinPop { 0%{transform:scale(.5);opacity:0} 70%{transform:scale(1.2);opacity:1} 100%{transform:scale(1)} }
            @keyframes chinGlow { 0%,100%{box-shadow:0 0 0 rgba(255,200,60,0)} 50%{box-shadow:0 0 26px rgba(255,200,60,.95)} }
            @keyframes chinDread { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
            @keyframes chinBlink { 0%,100%{opacity:1} 50%{opacity:.25} }
            .chin-spin{animation:chinSpin .45s infinite linear}
            .chin-lock{animation:chinLock .38s ease-out}
            .chin-pop{animation:chinPop .45s ease-out}
            .chin-great{animation:chinGlow .8s 3;border-radius:14px}
            @keyframes chinQuake { 0%,100%{transform:translate(0,0)} 10%{transform:translate(-9px,4px)} 20%{transform:translate(8px,-5px)} 30%{transform:translate(-7px,-4px)} 40%{transform:translate(7px,5px)} 50%{transform:translate(-5px,2px)} 60%{transform:translate(5px,-2px)} 70%{transform:translate(-3px,1px)} 85%{transform:translate(2px,0)} }
            @keyframes chinFxFade { 0%{opacity:0} 4%{opacity:1} 86%{opacity:1} 100%{opacity:0} }
            @keyframes chinDrop { 0%{transform:translateY(-120px) scale(2.2);opacity:0} 35%{transform:translateY(0) scale(1);opacity:1} 45%{transform:translateY(0) scale(1.08)} 55%{transform:translateY(0) scale(1)} 100%{transform:translateY(8px) scale(1)} }
            @keyframes chinRays { from{transform:rotate(0)} to{transform:rotate(360deg)} }
            @keyframes chinFlash { 0%{opacity:.95} 100%{opacity:0} }
            @keyframes chinZoomIn { 0%{transform:scale(.2);opacity:0} 55%{transform:scale(1.35);opacity:1} 100%{transform:scale(1)} }
            @keyframes chinRise { 0%{transform:translateY(20px) scale(.4);opacity:0} 25%{opacity:1} 100%{transform:translateY(-190px) scale(1.2);opacity:0} }
            @keyframes chinRipple { 0%{transform:scale(.1);opacity:.9} 100%{transform:scale(2.6);opacity:0} }
            @keyframes chinHue { from{filter:hue-rotate(0deg)} to{filter:hue-rotate(360deg)} }
            @keyframes chinRainbowGlow { 0%,100%{box-shadow:0 0 18px 4px #ff3b6b} 33%{box-shadow:0 0 22px 6px #ffd23b} 66%{box-shadow:0 0 22px 6px #3bd6ff} }
            @keyframes chinAppear { to{opacity:1} }
            @keyframes chinFlick { 0%{background:#000} 12%{background:#e00} 24%{background:#000} 36%{background:#ff0} 48%{background:#000} 60%{background:#f0f} 72%{background:#fff} 84%{background:#000} 100%{background:transparent} }
            @keyframes chinFlickBad { 0%{background:#000} 14%{background:#0a2a8a} 28%{background:#000} 42%{background:#3a3a55} 56%{background:#000} 70%{background:#0a2a8a} 85%{background:#000} 100%{background:transparent} }
            @keyframes chinBanner { 0%{transform:translateX(120%) skewX(-14deg)} 22%{transform:translateX(0) skewX(-14deg)} 80%{transform:translateX(0) skewX(-14deg);opacity:1} 100%{transform:translateX(-120%) skewX(-14deg);opacity:0} }
            @keyframes chinSlam { 0%{opacity:0;transform:scale(4)} 60%{opacity:1;transform:scale(.88)} 80%{transform:scale(1.06)} 100%{opacity:1;transform:scale(1)} }
            @keyframes chinBolt { 0%,100%{opacity:0} 20%{opacity:1} 50%{opacity:0} 70%{opacity:1} }
            @keyframes chinFall { 0%{transform:translateY(-20px) rotate(0)} 100%{transform:translateY(340px) rotate(720deg)} }
            @keyframes chinCrack { 0%{opacity:0;transform:scale(.6)} 100%{opacity:.85;transform:scale(1)} }
            @keyframes chinBadgeIn { 0%{opacity:0;transform:translateX(-50%) scale(2.2)} 70%{opacity:1;transform:translateX(-50%) scale(.92)} 100%{opacity:1;transform:translateX(-50%) scale(1)} }
            .chin-badge{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:3;opacity:0;padding:2px 24px;border-radius:30px;font-size:44px;font-weight:900;font-style:italic;line-height:1.15;color:#fff27a;background:rgba(0,0,0,.6);border:3px solid #ffd23b;text-shadow:0 0 14px #ff9d00,2px 2px 0 #000;box-shadow:0 0 18px rgba(255,200,60,.7);animation:chinBadgeIn .45s ease-out forwards}
            .chin-badge-neg{color:#c8d4ff;border-color:#6a7cff;text-shadow:0 0 14px #3a4aff,2px 2px 0 #000;box-shadow:0 0 18px rgba(80,100,255,.7)}
            @keyframes chinDkIn { to{opacity:1} }
            @keyframes chinDkCollapse { 0%{transform:scaleY(1);opacity:1} 80%{transform:scaleY(.02);opacity:1} 100%{transform:scaleY(.02);opacity:0} }
            @keyframes chinDkLine { 0%{opacity:1} 25%{opacity:.35} 40%{opacity:1} 55%{opacity:.5} 100%{opacity:0} }
            .chin-dk{position:absolute;inset:0;background:#000;opacity:0;animation:chinDkIn .18s ease-out forwards}
            .chin-dkflash{position:absolute;inset:0;background:linear-gradient(180deg,#8a3bff 0%,#ff7be0 48%,#6a2bff 100%);transform-origin:center 48%;animation:chinDkCollapse .5s cubic-bezier(.6,0,.9,.4) forwards}
            .chin-dkline{position:absolute;left:0;right:0;top:48%;height:3px;margin-top:-1px;background:#d9c2ff;box-shadow:0 0 14px 5px #8a4dff,0 0 40px 12px rgba(138,77,255,.5);opacity:0;animation:chinDkLine .95s .35s linear forwards}
            .chin-flick{position:absolute;inset:0;z-index:1;animation:chinFlick .9s steps(1) forwards}
            .chin-flick-bad{animation-name:chinFlickBad}
            .chin-banner{position:absolute;left:-10%;right:-10%;top:44%;height:76px;margin-top:-38px;display:flex;align-items:center;justify-content:center;z-index:2;font-size:min(44px,calc((100vw - 64px) / 8.5));font-weight:900;font-style:italic;color:#fff;letter-spacing:3px;text-shadow:3px 3px 0 #000,-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000,0 4px 0 #000;transform:translateX(120%) skewX(-14deg);animation:chinBanner 1.4s ease-out .5s both}
            .chin-banner-zoro{background:linear-gradient(90deg,#7a0010,#e0101e,#7a0010)}
            .chin-fx-zoro.chin-v0 .chin-fx-text::before,.chin-fx-pinzoro.chin-v0 .chin-fx-text::before{content:"";position:absolute;left:50%;width:150vw;margin-left:-75vw;top:-10px;bottom:-10px;z-index:-1;transform:scaleX(0);animation:chinBandIn .45s ease-out 1.5s forwards;border-top:4px solid #fff;border-bottom:4px solid #fff;box-shadow:0 0 22px rgba(255,255,255,.55)}
            .chin-fx-zoro.chin-v0 .chin-fx-text::before{background:linear-gradient(90deg,#4a0008,#c80c20 25%,#ff7a1a 50%,#c80c20 75%,#4a0008)}
            .chin-fx-pinzoro.chin-v0 .chin-fx-text::before{background:linear-gradient(90deg,#3a0060,#c800ff 25%,#ffd23b 50%,#c800ff 75%,#3a0060)}
            @keyframes chinBandIn { 0%{transform:scaleX(0)} 100%{transform:scaleX(1)} }
            .chin-banner-shigoro{background:linear-gradient(90deg,#9a6400,#f0b400,#9a6400)}
            .chin-banner-hifumi{background:linear-gradient(90deg,#0a1440,#1c3a9a,#0a1440)}
            .chin-bolt{position:absolute;inset:0;z-index:2;opacity:0;animation:chinBolt .3s steps(1) 1.45s 5}
            .chin-conf{position:absolute;top:-16px;width:8px;height:14px;opacity:1;z-index:2;animation:chinFall 2.2s linear infinite}
            .chin-crack{position:absolute;inset:0;z-index:2;opacity:0;animation:chinCrack .25s ease-out 1.5s forwards}
            @keyframes chinFlickPz { 0%{background:#000} 8%{background:#ff1e1e} 16%{background:#000} 24%{background:#ffd23b} 32%{background:#fff} 40%{background:#ff1e1e} 48%{background:#000} 56%{background:#ffd23b} 64%{background:#fff} 72%{background:#ff1e1e} 80%{background:#000} 90%{background:#ffd23b} 100%{background:transparent} }
            @keyframes chinPulse { from{opacity:.15;transform:scale(.8)} to{opacity:.75;transform:scale(1.25)} }
            @keyframes chinFw { 0%{transform:rotate(var(--a)) translateX(4px) scale(1);opacity:1} 100%{transform:rotate(var(--a)) translateX(78px) scale(.3);opacity:0} }
            @keyframes chinBannerBg { to{background-position:200% 0} }
            .chin-pz{animation:chinQuake .5s 6 1.5s,chinRainbowGlow 1s 6}
            .chin-flick-pz{animation-name:chinFlickPz;animation-duration:1.1s}
            .chin-banner-pinzoro{background:linear-gradient(90deg,#ff0040,#ffb000,#00d8ff,#9a3bff,#ff0040,#ffb000);background-size:200% 100%;animation:chinBanner 1.6s ease-out .6s both,chinBannerBg 1s linear infinite}
            .chin-pzpulse{position:absolute;inset:-20%;z-index:1;opacity:0;background:radial-gradient(circle,rgba(255,40,40,.95) 0%,rgba(255,40,40,0) 62%);animation:chinPulse .45s ease-in-out 1.45s infinite alternate}
            .chin-fw{position:absolute;width:0;height:0;z-index:2}
            .chin-fw i{position:absolute;left:0;top:0;width:5px;height:20px;margin:-10px 0 0 -2px;border-radius:3px;opacity:0;animation:chinFw 1.3s ease-out infinite}
            .chin-coin{position:absolute;top:-24px;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff7c2,#ffc400 60%,#a06a00);border:1px solid #7a4a00;z-index:2;animation:chinFall 1.9s linear infinite}
            .chin-fx-pinzoro{--edge:#ff1e1e;--edge2:#600000;--glow:#ffcf3b;--g1:#ffffff;--g2:#ffeb7a;--g3:#ff9d00;--g4:#ff3d00}
            .chin-fx-pinzoro .chin-fx-text{animation:chinSlam .6s ease-out 1.5s both,chinHue 1.4s linear 1.5s infinite}
            @keyframes chinGodIn { to{opacity:.55} }
            @keyframes chinBeam { 0%{transform:scaleY(0);opacity:1} 100%{transform:scaleY(1);opacity:0} }
            @keyframes chinKanji { 0%{opacity:0;transform:scale(3)} 100%{opacity:.4;transform:scale(1)} }
            .chin-god{animation:chinQuake .4s 12 1.5s,chinRainbowGlow .8s 10}
            .chin-fx-god{animation-duration:8s;--edge:#ff3b00;--edge2:#5a0000;--glow:#fff27a;--g1:#ffffff;--g2:#fff3a8;--g3:#ffb300;--g4:#fff6c8}
            .chin-flick-god{animation-name:chinFlickPz;animation-duration:1.7s}
            .chin-banner-god{background:linear-gradient(90deg,#ff0040,#ffb000,#00d8ff,#9a3bff,#ff0040,#ffb000);background-size:200% 100%;animation:chinBanner 1.7s ease-out .6s both,chinBannerBg .7s linear infinite}
            .chin-godbg{position:absolute;left:-60%;top:-60%;width:220%;height:220%;z-index:1;opacity:0;background:conic-gradient(#ff3b6b,#ffd23b,#7bff6b,#3bd6ff,#9a3bff,#ff3b6b);animation:chinRays 3s linear infinite,chinGodIn .3s 1.6s forwards;-webkit-mask-image:radial-gradient(circle,transparent 8%,#000 60%);mask-image:radial-gradient(circle,transparent 8%,#000 60%)}
            .chin-godbeam{position:absolute;bottom:0;width:30px;height:100%;z-index:2;transform-origin:bottom;transform:scaleY(0);background:linear-gradient(0deg,rgba(255,244,160,.95),rgba(255,244,160,0));animation:chinBeam 1.3s ease-out infinite}
            .chin-godhalo{position:absolute;left:50%;top:50%;width:min(320px,80vw);height:min(320px,80vw);margin:calc(min(320px,80vw) / -2) 0 0 calc(min(320px,80vw) / -2);border-radius:50%;z-index:2;opacity:0;background:conic-gradient(#fff27a,#fff,#ffb300,#fff,#fff27a);-webkit-mask-image:radial-gradient(farthest-side,transparent calc(100% - 12px),#000 calc(100% - 11px));mask-image:radial-gradient(farthest-side,transparent calc(100% - 12px),#000 calc(100% - 11px));animation:chinRays 2s linear infinite,chinAppear .2s 1.6s forwards}
            .chin-godkanji{position:absolute;left:0;right:0;top:50%;margin-top:-110px;text-align:center;font-size:min(260px,60vw);font-weight:900;line-height:1;color:#fff27a;opacity:0;z-index:2;text-shadow:0 0 30px #ff9d00;animation:chinKanji .8s ease-out 1.6s forwards}
            .chin-fx-god .chin-fx-text{animation:chinSlam .7s ease-out 1.7s both,chinHue 1.2s linear 1.7s infinite}
            .chin-fx-text{font-style:italic;display:flex;flex-direction:column;align-items:center;gap:6px}
            .chin-big{display:grid;place-items:center;line-height:1.05;letter-spacing:3px;white-space:nowrap;font-weight:900}
            .chin-big span{grid-area:1/1;text-shadow:none;font-weight:900;font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif;padding:0 .12em}
            .chin-big .b1{color:#000;-webkit-text-fill-color:#000;-webkit-text-stroke:var(--sw1) #000;text-shadow:0 9px 0 #000,0 0 26px var(--glow)}
            .chin-big .b2{color:var(--edge);-webkit-text-fill-color:var(--edge);-webkit-text-stroke:var(--sw2) var(--edge);text-shadow:0 5px 0 var(--edge2)}
            .chin-big .b3{background:linear-gradient(180deg,var(--g1) 0%,var(--g2) 46%,var(--g3) 54%,var(--g4) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
            .chin-fx-zoro{--edge:#d4002f;--edge2:#6e0016;--glow:#ff3b6b;--g1:#ffffff;--g2:#fff1a0;--g3:#ffc400;--g4:#ff7a00}
            .chin-fx-shigoro{--edge:#8a5200;--edge2:#4a2b00;--glow:#ffd23b;--g1:#fffbe0;--g2:#ffe27a;--g3:#d89a00;--g4:#ffd84a}
            .chin-fx-hifumi{--edge:#10186a;--edge2:#05083a;--glow:#4a5aff;--g1:#ffffff;--g2:#cfd8ff;--g3:#7f8ccf;--g4:#b9c4f5}
            .chin-fx-sub{font-size:20px;font-weight:900;color:#fff;letter-spacing:2px;padding:2px 16px;background:rgba(0,0,0,.55);border:2px solid var(--glow);border-radius:20px;text-shadow:0 2px 0 #000}
            .chin-quake{animation:chinQuake .6s 5 1.5s}
            .chin-rainbow{animation:chinRainbowGlow 1s 5}
            .chin-fx{position:absolute;inset:0;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;animation:chinFxFade 6s forwards}
            .chin-fx.chin-v2{animation-duration:7.5s}
            .chin-fx-text{position:relative;max-width:100%;font-size:46px;font-weight:900;letter-spacing:2px;text-align:center;z-index:3}
            .chin-fx-hifumi{background:radial-gradient(ellipse at center, rgba(10,0,30,.35) 0%, rgba(0,0,0,.88) 100%)}
            .chin-fx-hifumi .chin-fx-text{color:#c8c8ff;text-shadow:0 0 8px #5a5aff,0 0 22px #2b2bb0,0 4px 0 #000;animation:chinDrop 1.2s ease-out 1.5s both}
            @keyframes chinSag { 0%{transform:translateY(0) rotate(0) scale(1)} 100%{transform:translateY(14px) rotate(-5deg) scale(.94)} }
            @keyframes chinDrip { 0%{transform:translateY(-20px);opacity:0} 15%{opacity:.9} 100%{transform:translateY(330px);opacity:0} }
            .chin-fx-weak{--edge:#4a5070;--edge2:#1c2030;--glow:#7f8ab0;--g1:#eef0f8;--g2:#b8bfd6;--g3:#7d86a6;--g4:#aab2cc;background:radial-gradient(ellipse at center, rgba(20,22,40,.4) 0%, rgba(0,0,0,.85) 100%)}
            .chin-fx-weak .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,chinSag 1.6s ease-in 2.7s forwards}
            .chin-banner-weak{background:linear-gradient(90deg,#20232e,#4a5068,#20232e)}
            .chin-drip{position:absolute;top:0;font-size:20px;opacity:0;animation:chinDrip 1.8s ease-in infinite}
            .chin-fx-shigoro .chin-rays{position:absolute;width:min(560px,130vw);height:min(560px,130vw);left:50%;top:50%;margin:calc(min(560px,130vw) / -2) 0 0 calc(min(560px,130vw) / -2);background:repeating-conic-gradient(rgba(255,215,0,.6) 0deg 8deg, transparent 8deg 20deg);-webkit-mask-image:radial-gradient(circle, #000 0%, transparent 68%);mask-image:radial-gradient(circle, #000 0%, transparent 68%);opacity:0;animation:chinRays 5s linear infinite,chinAppear .1s 1.4s forwards}
            .chin-fx-shigoro .chin-flash{position:absolute;inset:0;background:#fff;opacity:0;animation:chinFlash .5s ease-out 1.4s forwards}
            .chin-fx-shigoro .chin-fx-text{animation:chinSlam .6s ease-out 1.5s both}
            .chin-spark{position:absolute;bottom:20px;font-size:22px;opacity:0;animation:chinRise 2s ease-out infinite}
            .chin-fx-zoro .chin-ring{position:absolute;left:50%;top:50%;width:200px;height:200px;margin:-100px 0 0 -100px;border-radius:50%;border:5px solid #fff;opacity:0;animation:chinRipple 1.3s ease-out infinite}
            .chin-fx-zoro .chin-fx-text{color:#fff;text-shadow:0 0 10px #ff3b6b,0 0 24px #3bd6ff,0 3px 0 rgba(0,0,0,.6);animation:chinSlam .6s ease-out 1.5s both,chinHue 1.4s linear 1.5s infinite}
            @keyframes chinWobble { 0%,100%{transform:rotate(-7deg) scale(1)} 50%{transform:rotate(7deg) scale(1.07)} }
            .chin-fx-shigoro.chin-v1{filter:hue-rotate(185deg)}
            .chin-fx-shigoro.chin-v2{filter:hue-rotate(290deg)}
            .chin-fx-zoro.chin-v1{filter:hue-rotate(190deg)}
            .chin-fx-zoro.chin-v2{filter:hue-rotate(60deg)}
            .chin-fx-pinzoro.chin-v1{filter:hue-rotate(130deg)}
            .chin-fx-pinzoro.chin-v2{filter:hue-rotate(250deg)}
            .chin-fx-god.chin-v2{animation-duration:9.5s}
            .chin-fx-god.chin-v1{filter:hue-rotate(190deg)}
            .chin-fx-god.chin-v2{filter:hue-rotate(300deg)}
            .chin-fx-hifumi.chin-v1{filter:hue-rotate(-90deg)}
            .chin-fx-hifumi.chin-v2{filter:hue-rotate(120deg) saturate(1.5)}
            .chin-fx-hifumi.chin-v2 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,chinWobble .12s linear 2.7s infinite}
            .chin-fx-weak.chin-v1{--edge:#d81b7a;--edge2:#6a0a3e;--glow:#ff6bb5;--g1:#ffffff;--g2:#ffd6ec;--g3:#ff7fbf;--g4:#ffe0f0;background:rgba(40,0,28,.4)}
            .chin-fx-weak.chin-v1 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,chinWobble .45s ease-in-out 2.7s infinite}
            .chin-fx-weak.chin-v2{filter:hue-rotate(110deg)}
            .chin-fx-weak.chin-v2 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,chinWobble .9s ease-in-out 2.7s infinite}
            .chin-v1 .chin-ring,.chin-v2 .chin-ring{position:absolute;left:50%;top:50%;width:200px;height:200px;margin:-100px 0 0 -100px;border-radius:50%;border:5px solid #fff;opacity:0;animation:chinRipple 1.3s ease-out infinite}
            .chin-fx-shigoro.chin-v2 .chin-banner,.chin-fx-zoro.chin-v2 .chin-banner,.chin-fx-pinzoro.chin-v2 .chin-banner,.chin-fx-god.chin-v2 .chin-banner{background:linear-gradient(90deg,#ff0040,#ffb000,#00d8ff,#9a3bff,#ff0040,#ffb000);background-size:200% 100%;animation:chinBanner 1.6s ease-out .6s both,chinBannerBg 1s linear infinite}
            .chin-fx-shigoro.chin-v2 .chin-fx-text,.chin-fx-zoro.chin-v2 .chin-fx-text{animation:chinSlam .6s ease-out 1.5s both,chinHue 1.4s linear 1.5s infinite}
            @keyframes chinRareBn { 0%{transform:translateX(120%) skewX(-14deg)} 22%{transform:translateX(0) skewX(-14deg)} 82%{transform:translateX(0) skewX(-14deg);opacity:1} 100%{transform:translateX(-120%) skewX(-14deg);opacity:0} }
            @keyframes chinRareBnR { 0%{transform:translateX(-120%) skewX(-14deg)} 22%{transform:translateX(0) skewX(-14deg)} 82%{transform:translateX(0) skewX(-14deg);opacity:1} 100%{transform:translateX(120%) skewX(-14deg);opacity:0} }
            @keyframes chinRStar { 0%{transform:translateY(-30px) scale(.6);opacity:0} 20%{opacity:1} 100%{transform:translateY(300px) scale(1.3);opacity:0} }
            .chin-rareflash{position:absolute;inset:0;background:#fff;opacity:0;z-index:4;animation:chinFlash .55s ease-out forwards}
            .chin-rarebn{position:absolute;left:-10%;right:-10%;height:38px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;font-style:italic;color:#fff;letter-spacing:3px;background:linear-gradient(90deg,#3a0060,#c800ff,#ffd23b,#c800ff,#3a0060);z-index:4;text-shadow:2px 2px 0 #000;transform:translateX(120%) skewX(-14deg)}
            .chin-rarebn-top{top:7%;animation:chinRareBn 1.5s ease-out .2s both}
            .chin-rarebn-bot{bottom:7%;animation:chinRareBnR 1.5s ease-out .45s both}
            .chin-rstar{position:absolute;top:0;font-size:22px;opacity:0;z-index:3;animation:chinRStar 2.2s ease-in infinite}
            .chin-v2 .chin-fx-text .b1{text-shadow:0 9px 0 #000,0 0 36px var(--glow),0 0 80px var(--glow)}
            .chin-s{animation-duration:6.5s}
            .chin-s-shigoro2,.chin-s-zoro2,.chin-s-pinzoro2,.chin-s-hifumi2,.chin-s-weak2{animation-duration:7.5s}
            .chin-s-god1{animation-duration:8s}
            .chin-s-god2{animation-duration:9.5s}
            .s-bg{position:absolute;inset:0;z-index:0}
            .s-svg{position:absolute;inset:0;width:100%;height:100%;z-index:2}
            .s-flash{position:absolute;inset:0;opacity:0;z-index:4;animation:chinFlash .55s ease-out forwards}
            .s-star{position:absolute;border-radius:50%;background:#fff;z-index:1;animation:sTwink 1.6s ease-in-out infinite}
            @keyframes sTwink { 0%,100%{opacity:.15} 50%{opacity:1} }
            @keyframes sJit { 0%{transform:translate(0,0)} 25%{transform:translate(2px,-2px)} 50%{transform:translate(-3px,1px)} 75%{transform:translate(1px,3px)} 100%{transform:translate(0,0)} }
            @keyframes sFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
            @keyframes sHeat { 0%,100%{transform:skewX(0)} 25%{transform:skewX(3deg) translateY(-2px)} 75%{transform:skewX(-3deg) translateY(2px)} }
            @keyframes sGlitch { 0%{transform:translate(0)} 20%{transform:translate(-4px,2px)} 40%{transform:translate(4px,-2px)} 60%{transform:translate(-2px,-3px)} 80%{transform:translate(3px,3px)} 100%{transform:translate(0)} }
            @keyframes sSag { 0% {transform:translateY(0) rotate(0) scale(1)} 100%{transform:translateY(16px) rotate(-4deg) scale(.95)} }
            @keyframes sTrip { 0%{transform:rotate(0) translateY(0)} 18%{transform:rotate(-24deg) translateY(-14px)} 38%{transform:rotate(80deg) translateY(30px)} 50%{transform:rotate(88deg) translateY(20px)} 60%{transform:rotate(78deg) translateY(30px)} 100%{transform:rotate(86deg) translateY(30px)} }
            @keyframes nSpin { to{transform:rotate(360deg)} }
            @keyframes nRGB { 0%,100%{filter:drop-shadow(3px 0 0 #ff2bd6) drop-shadow(-3px 0 0 #00f0ff)} 50%{filter:drop-shadow(-4px 0 0 #ff2bd6) drop-shadow(4px 0 0 #00f0ff)} }
            .n-rays{position:absolute;left:50%;top:50%;width:900px;height:900px;margin:-450px 0 0 -450px;z-index:1;background:repeating-conic-gradient(rgba(255,255,255,.6) 0 7deg,transparent 7deg 18deg);-webkit-mask-image:radial-gradient(circle,#000 8%,transparent 62%);mask-image:radial-gradient(circle,#000 8%,transparent 62%);animation:nSpin 26s linear infinite}
            .n-rays-g{background:repeating-conic-gradient(rgba(255,255,255,.75) 0 6deg,transparent 6deg 16deg);animation-duration:14s}
            .n-rays-p{background:repeating-conic-gradient(rgba(255,255,255,.45) 0 8deg,transparent 8deg 20deg);animation-duration:10s}
            /* 斬撃 */
            .n-half{position:absolute;inset:-4%;z-index:3;background:linear-gradient(135deg,#0a1a3a,#02060f)}
            .n-half-a{clip-path:polygon(0 0,100% 0,0 100%);animation:nHalfA .7s cubic-bezier(.6,0,1,.6) 1.5s forwards}
            .n-half-b{clip-path:polygon(100% 0,100% 100%,0 100%);animation:nHalfB .7s cubic-bezier(.6,0,1,.6) 1.5s forwards}
            @keyframes nHalfA { 0%{transform:translate(0,0)} 100%{transform:translate(-70%,-70%) rotate(-12deg);opacity:0} }
            @keyframes nHalfB { 0%{transform:translate(0,0)} 100%{transform:translate(70%,70%) rotate(10deg);opacity:0} }
            .n-slash{position:absolute;left:-20%;width:140%;height:5px;z-index:4;background:linear-gradient(90deg,transparent,#fff 20%,#fff 80%,transparent);box-shadow:0 0 14px 4px #9fe6ff;opacity:0;animation:nSlash .35s ease-out both}
            @keyframes nSlash { 0%{opacity:0;clip-path:inset(0 100% 0 0)} 40%{opacity:1;clip-path:inset(0 0 0 0)} 100%{opacity:0;clip-path:inset(0 0 0 0)} }
            .n-cut{position:absolute;left:-30%;width:160%;top:50%;height:6px;margin-top:-3px;z-index:4;background:#fff;box-shadow:0 0 24px 8px #bff0ff;transform:rotate(-37deg);opacity:0;animation:nCut .6s ease-out 1.45s both}
            @keyframes nCut { 0%{opacity:0;clip-path:inset(0 100% 0 0)} 30%{opacity:1;clip-path:inset(0 0 0 0)} 100%{opacity:0} }
            .n-spark{position:absolute;width:7px;height:7px;z-index:2;background:#fff;border-radius:50%;box-shadow:0 0 10px 3px #bff0ff;opacity:0;animation:nSparkA 1.1s ease-out infinite}
            @keyframes nSparkA { 0%{opacity:0;transform:scale(.3)} 30%{opacity:1;transform:scale(1.4)} 100%{opacity:0;transform:scale(.2) translateY(30px)} }
            /* 花火 */
            .n-fw{position:absolute;width:0;height:0;z-index:2}
            .n-fw i{position:absolute;left:0;top:0;width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--c);box-shadow:0 0 8px 2px var(--c);opacity:0;animation:nFw 1.8s ease-out 2 both}
            .n-fw b{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;background:radial-gradient(circle,var(--c),transparent 70%);opacity:0;animation:nFwGlow 1.8s ease-out 2 both}
            @keyframes nFw { 0%{opacity:1;transform:rotate(var(--a)) translateX(0) scale(1.2)} 70%{opacity:1} 100%{opacity:0;transform:rotate(var(--a)) translateX(var(--d)) scale(.3)} }
            @keyframes nFwGlow { 0%{opacity:.9;transform:scale(.3)} 30%{opacity:.6;transform:scale(2.4)} 100%{opacity:0;transform:scale(3)} }
            .n-city{position:absolute;left:0;right:0;bottom:0;height:16%;z-index:2;background:#05061a;clip-path:polygon(0 60%,6% 60%,6% 30%,12% 30%,12% 55%,20% 55%,20% 20%,27% 20%,27% 50%,35% 50%,35% 35%,42% 35%,42% 60%,52% 60%,52% 25%,60% 25%,60% 55%,68% 55%,68% 30%,76% 30%,76% 50%,84% 50%,84% 22%,91% 22%,91% 58%,100% 58%,100% 100%,0 100%)}
            /* スロット */
            .n-lights{position:absolute;inset:6px;border:9px dotted #ffd23b;border-radius:16px;z-index:3;animation:nLights .45s steps(1) infinite}
            @keyframes nLights { 0%{border-color:#ffd23b} 50%{border-color:#ff3b3b} }
            .n-slot{position:absolute;left:50%;top:3%;z-index:3;display:flex;gap:5px;padding:7px;transform:translateX(-50%);border-radius:18px;border:3px solid #ffd23b;background:linear-gradient(180deg,#f4f4fa,#8a8a98 48%,#c8c8d6);box-shadow:0 0 22px rgba(255,210,59,.8),0 6px 0 #5a0a0a,inset 0 2px 3px #fff}
            .n-slot::after{content:"";position:absolute;left:4px;right:4px;top:50%;height:3px;margin-top:-1px;background:rgba(255,40,40,.85);box-shadow:0 0 8px #f33;border-radius:2px}
            .n-reel{position:relative;width:56px;height:72px;overflow:hidden;border-radius:8px;border:2px solid #3a3a48;background:linear-gradient(180deg,#8f8fa0 0,#fff 20%,#fff 80%,#8f8fa0 100%);box-shadow:inset 0 0 10px rgba(0,0,0,.55)}
            .n-reel::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.32) 0,transparent 26%,transparent 74%,rgba(0,0,0,.32) 100%);pointer-events:none}
            .n-reelin{animation:nReel .2s linear forwards;animation-delay:.8s}
            .n-reelin b{display:block;height:72px;line-height:72px;text-align:center;font-weight:900;font-family:"Hiragino Sans","Yu Gothic",sans-serif}
            .n-num{font-size:58px;background:linear-gradient(180deg,#fff7c2 0,#ffd23b 45%,#d88a00 55%,#ffe27a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 1px #7a0a0a) drop-shadow(0 2px 0 #7a0a0a) drop-shadow(0 0 3px #7a0a0a)}
            .n-red{font-size:46px;color:#d4141c}
            .n-star2{font-size:48px;color:#e0a000}
            .n-blk{font-size:46px;color:#1a1a22}
            .n-bar{font-size:26px;color:#fff;letter-spacing:1px;background:#1a1a22;margin:18px 4px;height:36px!important;line-height:36px!important;border-radius:4px}
            @keyframes nReel { 0%{transform:translateY(0)} 100%{transform:translateY(-360px)} }
            /* 隕石 */
            .n-world{position:absolute;inset:0;z-index:0;animation:nQuake .5s linear 1.5s 4}
            @keyframes nQuake { 0%,100%{transform:translate(0,0)} 20%{transform:translate(-8px,5px)} 40%{transform:translate(7px,-6px)} 60%{transform:translate(-6px,-4px)} 80%{transform:translate(6px,6px)} }
            .n-meteor{position:absolute;left:50%;top:50%;width:0;height:0;z-index:3;animation:nMeteor 1.5s cubic-bezier(.4,0,.9,.6) both}
            @keyframes nMeteor { 0%{transform:translate(-100px,-190px) scale(.5)} 92%{opacity:1;transform:translate(0,0) scale(1.6)} 100%{opacity:0;transform:translate(0,0) scale(2.4)} }
            .n-mball{position:absolute;left:-34px;top:-34px;width:68px;height:68px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff7c2,#ff9d00 40%,#c82000 75%,#4a0a00)}
            .n-mtrail{position:absolute;left:-26px;top:-340px;width:52px;height:340px;transform-origin:50% 100%;transform:rotate(-28deg);background:linear-gradient(0deg,rgba(255,160,40,.95),rgba(255,80,0,0));border-radius:50% 50% 0 0}
            .n-shock{position:absolute;left:50%;top:50%;width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;border:6px solid #ffd0a0;opacity:0;animation:nShock 1.2s ease-out both}
            @keyframes nShock { 0%{opacity:.95;transform:scale(.2)} 100%{opacity:0;transform:scale(4.2)} }
            .n-rock{position:absolute;left:50%;top:50%;background:#5a3a22;border:1px solid #2a1608;opacity:0;animation:nRock 2s ease-out both}
            @keyframes nRock { 0%{opacity:1;transform:translate(0,0) rotate(0)} 35%{opacity:1;transform:translate(var(--dx),var(--dy)) rotate(200deg)} 100%{opacity:0;transform:translate(calc(var(--dx) * 1.4),220px) rotate(560deg)} }
            .n-crk{opacity:0;animation:nDraw .4s ease-out both}
            @keyframes nDraw { 0%{opacity:0} 1%{opacity:1} 100%{opacity:1} }
            /* ネオン */
            .n-sun{position:absolute;left:50%;top:14%;width:240px;height:240px;margin-left:-120px;z-index:1;border-radius:50%;background:linear-gradient(180deg,#ffe14a 0%,#ff3bd0 70%);-webkit-mask-image:linear-gradient(#000 0 50%,transparent 50%),repeating-linear-gradient(180deg,#000 0 12px,transparent 12px 18px);mask-image:linear-gradient(#000 0 50%,transparent 50%),repeating-linear-gradient(180deg,#000 0 12px,transparent 12px 18px);box-shadow:0 0 60px #ff3bd0}
            .n-grid{position:absolute;left:-60%;right:-60%;top:52%;height:70%;z-index:1;transform-origin:50% 0;transform:perspective(260px) rotateX(64deg);background:linear-gradient(90deg,rgba(255,60,220,.95) 2px,transparent 2px) 0 0/46px 100%,linear-gradient(180deg,rgba(0,235,255,.95) 2px,transparent 2px) 0 0/100% 34px;animation:nGrid .6s linear infinite}
            @keyframes nGrid { to{background-position:0 0,0 34px} }
            .n-glbar{position:absolute;left:0;right:0;height:16px;z-index:3;background:linear-gradient(90deg,rgba(255,43,214,.55),rgba(0,240,255,.55));opacity:0;animation:nGl .5s steps(2) both}
            @keyframes nGl { 0%{opacity:0;transform:translateX(-30px)} 30%{opacity:1;transform:translateX(24px)} 60%{opacity:1;transform:translateX(-18px)} 100%{opacity:0} }
            .n-scan{position:absolute;inset:0;z-index:3;background:repeating-linear-gradient(180deg,rgba(0,0,0,.28) 0 2px,transparent 2px 4px)}
            /* 魔法陣 */
            .n-mc{position:absolute;left:50%;top:62%;width:min(96vw,440px);height:min(96vw,440px);margin:calc(min(96vw,440px) / -2) 0 0 calc(min(96vw,440px) / -2);z-index:1;transform:perspective(520px) rotateX(64deg);opacity:0;animation:nMcIn 1.2s ease-out .8s forwards}
            @keyframes nMcIn { 0%{opacity:0;transform:perspective(520px) rotateX(64deg) scale(.2)} 100%{opacity:1;transform:perspective(520px) rotateX(64deg) scale(1)} }
            .n-mc *{fill:none;stroke:#ffd23b;stroke-width:1.6}
            .n-mc{filter:drop-shadow(0 0 5px #ffb000)}
            .n-mc1,.n-mc2{transform-box:fill-box;transform-origin:center;animation:nSpin 12s linear infinite}
            .n-mc2{animation-direction:reverse;animation-duration:8s}
            .n-pillar{position:absolute;bottom:30%;width:26px;height:78%;z-index:1;transform-origin:50% 100%;transform:scaleY(0);background:linear-gradient(0deg,rgba(255,226,122,.95),rgba(255,226,122,0));animation:nPillar 1s ease-out both}
            @keyframes nPillar { 0%{transform:scaleY(0);opacity:1} 60%{transform:scaleY(1);opacity:1} 100%{transform:scaleY(1);opacity:.45} }
            .n-rise{position:absolute;bottom:20%;font-size:20px;color:#ffe27a;opacity:0;z-index:2;text-shadow:0 0 8px #ffb000;animation:nRise 2.4s ease-out infinite}
            @keyframes nRise { 0%{opacity:0;transform:translateY(0)} 20%{opacity:1} 100%{opacity:0;transform:translateY(-260px) scale(1.4)} }
            /* 天上界 */
            .n-halo{position:absolute;left:50%;top:50%;width:300px;height:110px;margin:-175px 0 0 -150px;z-index:2;border-radius:50%;border:9px solid #ffe27a;box-shadow:0 0 30px 8px #fff6c8,inset 0 0 22px #fff6c8;opacity:0;animation:nHalo 1.2s ease-out 1.2s forwards}
            @keyframes nHalo { 0%{opacity:0;transform:scale(.2) translateY(60px)} 100%{opacity:.95;transform:scale(1) translateY(0)} }
            .n-cloud{position:absolute;z-index:2;border-radius:50%;background:radial-gradient(ellipse,#fff 30%,rgba(255,255,255,0) 72%);opacity:.95;animation:nDrift 6s ease-in-out infinite alternate}
            @keyframes nDrift { to{transform:translateX(26px)} }
            .n-feather{position:absolute;top:-30px;z-index:3;opacity:0;animation:nFeather 4s ease-in-out infinite}
            @keyframes nFeather { 0%{opacity:0;transform:translate(0,0) rotate(0)} 12%{opacity:1} 30%{transform:translate(30px,90px) rotate(40deg)} 55%{transform:translate(-26px,180px) rotate(-30deg)} 100%{opacity:0;transform:translate(24px,340px) rotate(50deg)} }
            .n-twk{position:absolute;z-index:2;font-size:20px;animation:sTwink 1.4s ease-in-out infinite}
            /* 黄金の扉 */
            .n-doors{position:absolute;inset:0;z-index:3;perspective:900px;pointer-events:none}
            .n-door{position:absolute;top:0;bottom:0;width:50.5%;box-sizing:border-box;border:5px solid #5a3a00;background:linear-gradient(135deg,#8a5a00,#ffd23b 28%,#b8860b 52%,#ffe27a 78%,#8a5a00)}
            .n-door i{position:absolute;left:14%;right:14%;top:12%;bottom:12%;border:3px solid #fff3a8;border-radius:10px;box-shadow:inset 0 0 22px rgba(90,58,0,.7),0 0 10px rgba(255,243,168,.6)}
            .n-door::after{content:"";position:absolute;top:50%;width:18px;height:18px;margin-top:-9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#c89000)}
            .n-door-l{left:0;transform-origin:0 50%;animation:nDShake .12s linear .5s 8,nDoorL 1.6s ease-in-out 1.5s forwards}
            .n-door-l::after{right:10px}
            .n-door-r{right:0;transform-origin:100% 50%;animation:nDShake .12s linear .5s 8,nDoorR 1.6s ease-in-out 1.5s forwards}
            .n-door-r::after{left:10px}
            @keyframes nDShake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-3px)} 75%{transform:translateX(3px)} }
            @keyframes nDoorL { 0%{transform:rotateY(0)} 100%{transform:rotateY(-110deg);opacity:0} }
            @keyframes nDoorR { 0%{transform:rotateY(0)} 100%{transform:rotateY(110deg);opacity:0} }
            .n-slit{position:absolute;left:50%;top:0;bottom:0;width:8px;margin-left:-4px;z-index:4;background:#fff;box-shadow:0 0 34px 16px #fff6c8;opacity:0;animation:nSlit 1.6s ease-in .6s forwards}
            @keyframes nSlit { 0%{opacity:0;transform:scaleX(.3)} 70%{opacity:1;transform:scaleX(2)} 100%{opacity:0;transform:scaleX(5)} }
            .n-crown2{position:absolute;left:0;right:0;top:50%;margin-top:-170px;text-align:center;font-size:76px;z-index:2;opacity:0;animation:nCrown2 1.2s ease-out 2.5s forwards}
            @keyframes nCrown2 { 0%{opacity:0;transform:translateY(-120px) scale(.5)} 60%{opacity:1;transform:translateY(8px) scale(1.2)} 100%{opacity:1;transform:translateY(0) scale(1)} }
            .chin-s-god2 .chin-godkanji{animation-delay:2.3s}
            /* 砂嵐 */
            .n-noise{background:#222 url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>");animation:nNoise .45s steps(5) infinite}
            @keyframes nNoise { 0%{background-position:0 0} 20%{background-position:-40px 30px} 40%{background-position:30px -50px} 60%{background-position:-60px -20px} 80%{background-position:50px 40px} 100%{background-position:0 0} }
            .n-bars{position:absolute;left:0;right:0;top:0;height:24%;z-index:1;opacity:.55;background:linear-gradient(90deg,#fff 0 14%,#ff0 14% 28%,#0ff 28% 42%,#0f0 42% 57%,#f0f 57% 71%,#f00 71% 85%,#00f 85% 100%);animation:nJitter .25s steps(2) infinite}
            @keyframes nJitter { 0%{transform:translateX(0)} 50%{transform:translateX(10px)} 100%{transform:translateX(-6px)} }
            .n-roll{position:absolute;left:0;right:0;height:60px;z-index:2;background:linear-gradient(180deg,transparent,rgba(255,255,255,.35),transparent);animation:nRoll 1.8s linear infinite}
            @keyframes nRoll { 0%{top:-60px} 100%{top:105%} }
            .n-dim{position:absolute;inset:0;z-index:2;background:radial-gradient(ellipse at center,rgba(0,0,0,.72) 20%,transparent 75%)}
            .n-nosig{position:absolute;left:0;right:0;bottom:12%;text-align:center;z-index:3;font-weight:900;font-size:22px;letter-spacing:6px;color:#fff;text-shadow:2px 2px 0 #000;animation:chinBlink .8s steps(1) infinite}
            /* 警告 */
            .n-redpulse{background:radial-gradient(ellipse at center,#600 0%,#1a0000 100%);animation:nRedP .8s ease-in-out infinite alternate}
            @keyframes nRedP { 0%{filter:brightness(.6)} 100%{filter:brightness(1.5)} }
            .n-siren{position:absolute;top:-30%;width:60%;height:160%;z-index:1;background:conic-gradient(from 160deg,rgba(255,40,40,.7),transparent 25%);transform-origin:50% 100%;animation:nSirenA 1.2s linear infinite}
            .n-siren-a{left:-20%}
            .n-siren-b{right:-20%;animation-direction:reverse}
            @keyframes nSirenA { to{transform:rotate(360deg)} }
            .n-tape{position:absolute;left:-20%;width:140%;height:40px;z-index:2;overflow:hidden;background:#ffd000;color:#111;display:flex;align-items:center;font-weight:900;font-size:20px;letter-spacing:2px;white-space:nowrap}
            .n-tape::before,.n-tape::after{content:"";position:absolute;left:0;right:0;height:7px;background:repeating-linear-gradient(45deg,#111 0 10px,#ffd000 10px 20px)}
            .n-tape::before{top:0}
            .n-tape::after{bottom:0}
            .n-tape span{display:block;animation:nTape 4s linear infinite}
            @keyframes nTape { to{transform:translateX(-50%)} }
            .n-tape-a{top:26%;animation:nTapeA .4s ease-out .9s both}
            .n-tape-b{top:64%;animation:nTapeB .4s ease-out 1.1s both}
            .n-tape-b span{animation-direction:reverse}
            @keyframes nTapeA { 0%{transform:rotate(-11deg) translateX(-130%)} 100%{transform:rotate(-11deg) translateX(0)} }
            @keyframes nTapeB { 0%{transform:rotate(11deg) translateX(130%)} 100%{transform:rotate(11deg) translateX(0)} }
            .n-arrow{position:absolute;top:-30px;z-index:2;font-size:26px;color:#ff3030;opacity:0;animation:nArrow 1.4s ease-in infinite}
            @keyframes nArrow { 0%{opacity:0;transform:translateY(0)} 20%{opacity:.9} 100%{opacity:0;transform:translateY(340px)} }
            /* パーティー */
            .n-bigface{position:absolute;left:0;right:0;top:50%;margin-top:-130px;text-align:center;font-size:230px;line-height:1;z-index:1;opacity:.3;animation:nWobBig 1.1s ease-in-out infinite}
            @keyframes nWobBig { 0%,100%{transform:rotate(-8deg) scale(1)} 50%{transform:rotate(8deg) scale(1.1)} }
            .n-conf{position:absolute;top:-14px;width:9px;height:14px;z-index:3;opacity:0;animation:nConf 2.4s linear infinite}
            @keyframes nConf { 0%{opacity:1;transform:translate(0,0) rotate(0)} 100%{opacity:1;transform:translate(30px,350px) rotate(900deg)} }
            .n-balloon{position:absolute;bottom:-50px;font-size:40px;z-index:2;opacity:0;animation:nBalloon 3.4s ease-in infinite}
            @keyframes nBalloon { 0%{opacity:1;transform:translate(0,0)} 50%{transform:translate(-14px,-180px)} 100%{opacity:1;transform:translate(10px,-420px)} }
            .n-w{position:absolute;z-index:3;font-size:30px;font-weight:900;color:#fff;text-shadow:2px 2px 0 #c01870;opacity:0;animation:sPopW 1.6s ease-out infinite}
            @keyframes sPopW { 0%{opacity:0;transform:scale(0)} 25%{opacity:1;transform:scale(1.3)} 70%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(1) translateY(-30px)} }
            /* 氷の上のペンギン */
            .n-snow{position:absolute;top:-20px;z-index:2;color:#fff;opacity:0;animation:nSnow 3s linear infinite}
            @keyframes nSnow { 0%{opacity:.9;transform:translate(0,0)} 50%{transform:translate(16px,160px)} 100%{opacity:.9;transform:translate(-10px,330px)} }
            .n-ice{position:absolute;left:0;right:0;top:55%;bottom:0;z-index:1;background:repeating-linear-gradient(100deg,transparent 0 40px,rgba(255,255,255,.55) 40px 42px)}
            .n-peng{position:absolute;left:0;top:70%;font-size:64px;z-index:3;transform:translateX(-90px);animation:nPeng 3.4s cubic-bezier(.15,.7,.3,1) 1.2s forwards}
            @keyframes nPeng { 0%{transform:translateX(-90px) rotate(0)} 20%{transform:translateX(10vw) rotate(-25deg)} 40%{transform:translateX(34vw) rotate(70deg)} 100%{transform:translateX(74vw) rotate(90deg)} }
            .n-dizzy{position:absolute;left:74%;top:60%;font-size:34px;z-index:3;opacity:0;animation:nDizzy 1.4s ease-in-out 4.6s infinite}
            @keyframes nDizzy { 0%,100%{opacity:0;transform:translateY(0) rotate(0)} 30%,70%{opacity:1;transform:translateY(-10px) rotate(180deg)} }
            .n-dizzy2{position:absolute;left:80%;top:66%;font-size:26px;z-index:3;opacity:0;animation:nDizzy 1.4s ease-in-out 4.9s infinite}
            /* 文字の動き */
            .chin-s-shigoro1{--edge:#0a6cc8;--edge2:#032a5a;--glow:#6bd6ff;--g1:#ffffff;--g2:#bff0ff;--g3:#3bb8ff;--g4:#dff8ff}
            .chin-s-shigoro1 .chin-fx-text{animation:chinSlam .6s ease-out 1.9s both,sJit .12s steps(2) 2.5s infinite}
            .chin-s-shigoro2{--edge:#c2185b;--edge2:#5a0a2a;--glow:#ffb0d0;--g1:#ffffff;--g2:#ffe0ee;--g3:#ff8fbf;--g4:#ffe9a0}
            .chin-s-shigoro2 .chin-fx-text{animation:chinSlam .6s ease-out 1.5s both,sFloat 1.8s ease-in-out 2.1s infinite}
            .chin-s-zoro1{--edge:#c82000;--edge2:#5a0a00;--glow:#ff9a2b;--g1:#ffffff;--g2:#ffe27a;--g3:#ff8a00;--g4:#ff3a00}
            .chin-s-zoro1 .chin-fx-text{animation:chinSlam .6s ease-out 3.0s both,sFloat 1.2s ease-in-out 3.6s infinite}
            .chin-s-zoro2{--edge:#c85a00;--edge2:#4a1a00;--glow:#ffb060;--g1:#ffffff;--g2:#ffe9b0;--g3:#ff9a2b;--g4:#fff0c0}
            .chin-s-zoro2 .chin-fx-text{animation:chinSlam .5s ease-out 1.6s both,sJit .1s steps(2) 2.2s infinite}
            .chin-s-pinzoro1{--edge:#ff2bd6;--edge2:#3a0a5a;--glow:#3bf5ff;--g1:#ffffff;--g2:#c6f6ff;--g3:#ff7fe0;--g4:#9ff}
            .chin-s-pinzoro1 .chin-fx-text{animation:chinSlam .6s ease-out 1.5s both,nRGB .7s steps(2) 2.1s infinite}
            .chin-s-pinzoro2{--edge:#c88a00;--edge2:#3a0a5a;--glow:#ffe27a;--g1:#ffffff;--g2:#ffeb7a;--g3:#ffb300;--g4:#fff3a8}
            .chin-s-pinzoro2 .chin-fx-text{animation:chinSlam .6s ease-out 1.7s both,sFloat 2s ease-in-out 2.3s infinite}
            .chin-s-god1{--edge:#2a4adf;--edge2:#0a1a60;--glow:#fff6c8;--g1:#ffffff;--g2:#fff6c8;--g3:#ffd23b;--g4:#fffbe0}
            .chin-s-god1 .chin-fx-text{animation:chinSlam .7s ease-out 1.7s both,sFloat 2.4s ease-in-out 2.4s infinite}
            .chin-s-god2{--edge:#a06000;--edge2:#3a2000;--glow:#fff6c8;--g1:#ffffff;--g2:#fff3a8;--g3:#ffb300;--g4:#fff6c8}
            .chin-s-god2 .chin-fx-text{animation:chinSlam .7s ease-out 2.6s both,sFloat 2s ease-in-out 3.3s infinite}
            .chin-s-hifumi1{--edge:#4a5068;--edge2:#10131c;--glow:#8ea0d0;--g1:#eef0f8;--g2:#b8bfd6;--g3:#7d86a6;--g4:#aab2cc}
            .chin-s-hifumi1 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,sSag 2.2s ease-in 2.7s forwards}
            .chin-s-hifumi2{--edge:#b00000;--edge2:#2a0000;--glow:#ff3030;--g1:#ffffff;--g2:#ffd0d0;--g3:#e04040;--g4:#ffb0b0}
            .chin-s-hifumi2 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,sGlitch .18s steps(2) 2.7s infinite}
            .chin-s-weak1{--edge:#d81b7a;--edge2:#6a0a3e;--glow:#ff6bb5;--g1:#ffffff;--g2:#ffd6ec;--g3:#ff7fbf;--g4:#ffe0f0}
            .chin-s-weak1 .chin-fx-text{animation:chinDrop 1.2s ease-out 1.5s both,chinWobble .45s ease-in-out 2.7s infinite}
            .chin-s-weak2{--edge:#2a6aa8;--edge2:#0a2a50;--glow:#bfe6ff;--g1:#ffffff;--g2:#e8f6ff;--g3:#7fc0f0;--g4:#dff0ff}
            .chin-s-weak2 .chin-fx-text{animation:chinDrop 1.0s ease-out 1.5s both,sTrip 1.6s ease-out 2.8s forwards}
            .chin-bad{animation:chinDread .3s 2}
            .chin-blink{animation:chinBlink .6s infinite}
          `}</style>
          {(() => {
            const settled = chinRolled && !chinRolling;
            const tone = settled && chinFxOn ? chinTone(chinCount, chinDice) : "normal";
            const fx = settled && chinFxOn ? chinEffect(chinCount, chinDice) : null;
            const size = chinDieSize(chinCount, chinFull);
            const panelClass = fx
              ? chinVar === 2 && (fx.kind === "shigoro" || fx.kind === "zoro")
                ? "chin-pz"
                : fx.kind === "weak"
                ? ""
                : fx.kind === "god"
                ? "chin-god"
                : fx.kind === "pinzoro"
                ? "chin-pz"
                : fx.kind === "hifumi"
                ? "chin-quake"
                : fx.kind === "shigoro"
                ? "chin-great"
                : "chin-rainbow"
              : tone === "great"
              ? "chin-great"
              : tone === "bad"
              ? "chin-bad"
              : "";
            return (
              <div
                className={panelClass}
                onClick={() => {
                  if (!chinRolling) chinRoll(); // 画面をタップして振る
                }}
                style={{
                  cursor: "pointer",
                  WebkitTapHighlightColor: "transparent",
                  userSelect: "none",
                  WebkitUserSelect: "none",
                  position: "relative",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  alignItems: "flex-end",
                  gap: size * 0.3,
                  margin: "12px 0 6px",
                  padding: `${size * 1.9}px 12px ${size * 0.5}px`,
                  minHeight: chinFull ? 0 : Math.min(300, chinPanelAvail(false).H),
                  ...(chinFull ? { flex: 1, alignContent: "center" } : {}),
                  borderRadius: 14,
                  background: (CHIN_BGS[chinBg] || CHIN_BGS.red).css,
                  boxShadow: "inset 0 0 40px rgba(0,0,0,0.18)",
                  ...((CHIN_BGS[chinBg] || CHIN_BGS.red).extra || {}),
                  ...(CHIN_EDGE_COLOR[chinEdge]
                    ? {
                        border: `3px solid ${CHIN_EDGE_COLOR[chinEdge]}`,
                        boxShadow: `inset 0 0 0 7px #1a1a1a, inset 0 0 0 9px ${CHIN_EDGE_COLOR[chinEdge]}, inset 0 0 60px rgba(0,0,0,0.5), 0 0 22px 4px ${CHIN_EDGE_COLOR[chinEdge]}`,
                      }
                    : {}),
                  overflow: "hidden",
                }}
              >
                {chinDark && (
                  <>
                    <div className="chin-dk" />
                    <div className="chin-dkflash" />
                    <div className="chin-dkline" />
                  </>
                )}
                {chinDice.map((d, i) => (
                  <div
                    key={i}
                    style={{
                      position: "relative",
                      width: size,
                      height: size,
                      perspective: 800,
                      marginBottom: (chinRolled && !chinRolling) || chinDark ? 0 : i % 2 === 1 ? 0 : size * 0.25,
                      opacity: chinDark ? 0 : 1,
                      transition: chinDark ? "margin-bottom 0.8s ease, opacity 0.12s ease-out" : "margin-bottom 0.8s ease",
                    }}
                  >
                    <div
                      ref={(el) => {
                        chinShadowRefs.current[i] = el;
                      }}
                      style={{
                        position: "absolute",
                        left: "6%",
                        right: "6%",
                        bottom: -size * 0.12,
                        height: size * 0.3,
                        borderRadius: "50%",
                        background: "radial-gradient(ellipse at center, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 70%)",
                      }}
                    />
                    <div
                      ref={(el) => {
                        chinMoveRefs.current[i] = el;
                      }}
                      style={{ width: size, height: size, transformStyle: "preserve-3d", willChange: "transform" }}
                    >
                      <Die3D
                        value={d}
                        orient={chinOrient[i] || 0}
                        size={size}
                        flat={(chinRolled && !chinRolling) || chinDark}
                        spinRef={(el) => {
                          chinSpinRefs.current[i] = el;
                        }}
                      />
                    </div>
                  </div>
                ))}
                {settled && (chinCount === 3 || chinCount === 4) && (() => {
                  const sc = chinCount === 3 ? chinchiroScore3(chinDice).score : judgeChinchiro4(chinDice).score;
                  if (!(sc >= 2 || sc < 0)) return null;
                  const delay = fx ? (fx.kind === "god" ? 8 : 6) + (chinVar === 2 ? 1.5 : 0) : 0.2;
                  return (
                    <div key={`badge-${chinRollId}`} className={`chin-badge ${sc < 0 ? "chin-badge-neg" : ""}`} style={{ animationDelay: `${delay}s` }}>
                      ×{sc}
                    </div>
                  );
                })()}
                {fx && chinVar === 0 && (
                  <div key={chinRollId} className={`chin-fx chin-fx-${fx.kind} chin-v${chinVar}`}>
                    {<div className={fx.kind === "hifumi" || fx.kind === "weak" ? "chin-flick chin-flick-bad" : fx.kind === "god" ? "chin-flick chin-flick-god" : fx.kind === "pinzoro" ? "chin-flick chin-flick-pz" : "chin-flick"} />}
                    {(fx.kind === "pinzoro" || fx.kind === "god" || (chinVar === 2 && (fx.kind === "zoro" || fx.kind === "shigoro"))) && <div className="chin-pzpulse" />}
                    {(fx.kind === "god" || (chinVar === 2 && (fx.kind === "pinzoro" || fx.kind === "zoro" || fx.kind === "shigoro"))) && (
                      <>
                        {(fx.kind === "god" || (chinVar === 2 && (fx.kind === "shigoro" || fx.kind === "zoro" || fx.kind === "pinzoro" || fx.kind === "god"))) && <div className="chin-godbg" />}
                        {[6, 20, 34, 48, 62, 76, 90].map((l, k) => (
                          <div key={l} className="chin-godbeam" style={{ left: `${l}%`, animationDelay: `${1.5 + k * 0.17}s` }} />
                        ))}
                        <div className="chin-godhalo" />
                        <div className="chin-godkanji">{fx.kind === "god" ? ["天", "運", "王"][chinVar] : "超"}</div>
                      </>
                    )}
                    {(chinVar === 2 && (fx.kind === "shigoro" || fx.kind === "zoro" || fx.kind === "pinzoro" || fx.kind === "god")) && (
                      <>
                        <div className="chin-rareflash" style={{ animationDelay: "1.4s" }} />
                        <div className="chin-rareflash" style={{ animationDelay: "3.4s" }} />
                        <div className="chin-rarebn chin-rarebn-top">超絶レア演出!!</div>
                        <div className="chin-rarebn chin-rarebn-bot">大当たり確定!!</div>
                        {[1.4, 1.7, 2.0, 2.3, 2.6, 3.4].map((d) => (
                          <div key={d} className="chin-ring" style={{ animationDelay: `${d}s` }} />
                        ))}
                        {Array.from({ length: 14 }, (_, k) => (
                          <span key={k} className="chin-rstar" style={{ left: `${(k * 71) % 100}%`, animationDelay: `${1.5 + (k % 7) * 0.35}s` }}>
                            ✨
                          </span>
                        ))}
                      </>
                    )}
                    <div className={`chin-banner chin-banner-${fx.kind}`}>
                      {(CHIN_VAR_BANNER[fx.kind] || [])[chinVar] || ""}
                    </div>
                    {(fx.kind === "pinzoro" || fx.kind === "god" || (chinVar === 2 && (fx.kind === "zoro" || fx.kind === "shigoro"))) && (
                      <>
                        {(fx.kind === "god" || (chinVar === 2 && (fx.kind === "shigoro" || fx.kind === "zoro" || fx.kind === "pinzoro" || fx.kind === "god"))
                          ? [[22, 30], [78, 28], [50, 62], [18, 74], [82, 70], [50, 20], [10, 50], [90, 52], [35, 45], [65, 48]]
                          : [[22, 30], [78, 28], [50, 62], [18, 74], [82, 70]]
                        ).map(([x, y], b) => (
                          <div key={b} className="chin-fw" style={{ left: `${x}%`, top: `${y}%` }}>
                            {Array.from({ length: 14 }, (_, r) => (
                              <i
                                key={r}
                                style={{
                                  "--a": `${r * (360 / 14)}deg`,
                                  background: ["#ff3b6b", "#ffd23b", "#3bd6ff", "#7bff6b", "#fff"][(r + b) % 5],
                                  animationDelay: `${1.5 + b * 0.32}s`,
                                }}
                              />
                            ))}
                          </div>
                        ))}
                        {Array.from({ length: fx.kind === "god" ? (chinVar === 2 ? 56 : 36) : chinVar === 2 ? 44 : 16 }, (_, k) => (
                          <span
                            key={k}
                            className="chin-coin"
                            style={{ left: `${(k * 53) % 100}%`, animationDelay: `${1.6 + (k % 6) * 0.3}s` }}
                          />
                        ))}
                      </>
                    )}
                    {fx.kind === "shigoro" && (
                      <>
                        <div className="chin-rays" />
                        <div className="chin-flash" />
                        {[8, 20, 33, 47, 60, 73, 86].map((l, k) => (
                          <span key={l} className="chin-spark" style={{ left: `${l}%`, animationDelay: `${1.4 + k * 0.22}s` }}>
                            ✨
                          </span>
                        ))}
                      </>
                    )}
                    {(fx.kind === "zoro" || (chinVar > 0 && fx.kind === "shigoro")) && (
                      <>
                        <div className="chin-ring" style={{ animationDelay: "1.4s" }} />
                        <div className="chin-ring" style={{ animationDelay: "1.8s" }} />
                        <div className="chin-ring" style={{ animationDelay: "2.2s" }} />
                      </>
                    )}
                    {fx.kind !== "hifumi" && fx.kind !== "weak" && (
                      <>
                        <svg className="chin-bolt" viewBox="0 0 100 100" preserveAspectRatio="none">
                          <polyline points="18,0 28,30 14,34 30,66 20,70 36,100" fill="none" stroke="#fff27a" strokeWidth="1.6" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 4 }} />
                          <polyline points="82,0 70,28 86,34 70,62 80,68 64,100" fill="none" stroke="#fff27a" strokeWidth="1.6" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 4 }} />
                        </svg>
                        {Array.from({ length: chinVar === 2 ? 44 : 22 }, (_, k) => (
                          <span
                            key={k}
                            className="chin-conf"
                            style={{
                              left: `${(k * 37) % 100}%`,
                              background: ["#ff3b6b", "#ffd23b", "#3bd6ff", "#7bff6b", "#fff", "#c46bff"][k % 6],
                              animationDelay: `${1.5 + (k % 7) * 0.28}s`,
                              animationDuration: `${1.8 + (k % 5) * 0.25}s`,
                            }}
                          />
                        ))}
                      </>
                    )}
                    {fx.kind === "weak" && [10, 28, 46, 64, 82].map((l, k) => (
                      <span key={l} className="chin-drip" style={{ left: `${l}%`, animationDelay: `${1.5 + k * 0.3}s` }}>💧</span>
                    ))}
                    {(fx.kind === "hifumi" || fx.kind === "weak") && (
                      <svg className="chin-crack" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polyline points="50,50 38,30 44,10 36,0" fill="none" stroke="#dfe6ff" style={{ strokeWidth: 3 }} vectorEffect="non-scaling-stroke" />
                        <polyline points="50,50 70,38 88,44 100,36" fill="none" stroke="#dfe6ff" style={{ strokeWidth: 3 }} vectorEffect="non-scaling-stroke" />
                        <polyline points="50,50 58,72 46,90 52,100" fill="none" stroke="#dfe6ff" style={{ strokeWidth: 3 }} vectorEffect="non-scaling-stroke" />
                        <polyline points="50,50 28,62 12,58 0,68" fill="none" stroke="#dfe6ff" style={{ strokeWidth: 3 }} vectorEffect="non-scaling-stroke" />
                      </svg>
                    )}
                    {(() => {
                      const fxText = (CHIN_VAR_TEXT[fx.kind] || [])[chinVar] || fx.text;
                      const fs = Math.round((fxText.length <= 3 ? 100 : fxText.length <= 5 ? 76 : fxText.length <= 7 ? 58 : 46) * (chinVar === 2 ? 1.18 : 1));
                      const score = chinCount === 3 ? chinchiroScore3(chinDice).score : judgeChinchiro4(chinDice).score;
                      return (
                        <div className="chin-fx-text">
                          <div
                            className="chin-big"
                            style={{ fontSize: `min(${fs}px, calc((100vw - 64px - ${fxText.length * 3}px) / ${fxText.length + 0.9}))`, "--sw1": "0.3em", "--sw2": "0.16em" }}
                          >
                            <span className="b1">{fxText}</span>
                            <span className="b2">{fxText}</span>
                            <span className="b3">{fxText}</span>
                          </div>
                          <div className="chin-fx-sub">{chinScoreText(score)}</div>
                        </div>
                      );
                    })()}
                  </div>
                )}
                {fx && chinVar > 0 && renderChinFxScene(fx, chinVar, chinRollId, chinCount, chinDice)}
              </div>
            );
          })()}
          {chinRolled && !chinRolling && (
            <div className="chin-pop" style={{ textAlign: "center", fontSize: 13 }}>
              {chinCount >= 2 && <div>合計 {chinDice.reduce((x, y) => x + y, 0)}</div>}
              {chinCount === 3 && (
                <>
                  <div style={{ fontWeight: 700, fontSize: 20 }}>{chinchiroScore3(chinDice).label}</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{chinScoreText(chinchiroScore3(chinDice).score)}</div>
                </>
              )}
              {chinCount === 4 && (
                <>
                  <div style={{ fontWeight: 700, fontSize: 20 }}>{judgeChinchiro4(chinDice).label}</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{chinScoreText(judgeChinchiro4(chinDice).score)}</div>
                </>
              )}
            </div>
          )}
          <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: th("#8a7a5c"), padding: "4px 0 2px" }}>
            {chinRolling ? "振っています…" : chinRolled ? "画面をタップでもう一度振る" : "画面をタップで振る"}
          </div>
          {!chinFull && (chinCount === 3 || chinCount === 4) && (
            <div style={styles.hintText}>
              {chinCount === 3
                ? "3チンの配点：ピンゾロ×5／ゾロ目×3／シゴロ(4-5-6)×2／目×1／目なし×0／ヒフミ(1-2-3)×-2"
                : "4チンの配点：ピンゾロ(1が3個以上)×5／スリーカード・フォーカード（3チンのゾロ目と同じ）×3／4-5-6が入っていればシゴロ×2／ペア×1／目なし×0／1-2-3が入っていればヒフミ×-2。ペアの出目はペア以外の2個のうち大きいほう（例：1-1-4-6 → 6）、目なしの点数は一番大きい目です。"}
            </div>
          )}
        </section>
      )}

      {mergePrompt && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.confirmTitle}>デッキ名を統合しますか？</div>
            <div style={{ fontSize: 12, color: th("#8a7a5c"), marginBottom: 10, lineHeight: 1.6 }}>
              図鑑にあるデッキと名前が近いものがあります。統合すると、どちらの名前で入力しても同じデッキとして記録・集計されます。
            </div>
            {mergePrompt.pairs.map((pr, i) => (
              <div key={pr.incoming} style={styles.confirmDetail}>
                <div style={{ marginBottom: 6 }}>
                  「<b>{pr.incoming}</b>」 ≒ 図鑑の「<b>{pr.candidate}</b>」
                </div>
                <div style={styles.confirmActions}>
                  <button
                    onClick={() =>
                      setMergePrompt((mp) => ({
                        ...mp,
                        pairs: mp.pairs.map((x, j) => (j === i ? { ...x, merge: true } : x)),
                      }))
                    }
                    style={pr.merge ? styles.confirmDeleteBtn : styles.confirmCancelBtn}
                  >
                    統合する
                  </button>
                  <button
                    onClick={() =>
                      setMergePrompt((mp) => ({
                        ...mp,
                        pairs: mp.pairs.map((x, j) => (j === i ? { ...x, merge: false } : x)),
                      }))
                    }
                    style={!pr.merge ? styles.confirmDeleteBtn : styles.confirmCancelBtn}
                  >
                    別のデッキ
                  </button>
                </div>
              </div>
            ))}
            <button onClick={confirmMerge} style={styles.submitBtn}>
              決定して取り込む
            </button>
          </div>
        </div>
      )}

      {passOpen && ownerOk && (
        <React.Suspense fallback={null}>
          <PassChangeLazy onClose={() => setPassOpen(false)} />
        </React.Suspense>
      )}
      {reportsOpen && ownerOk && (
        <React.Suspense fallback={null}>
          <ReportInboxLazy onClose={() => setReportsOpen(false)} />
        </React.Suspense>
      )}
      {themeOpen && (
        <PageBox P={palette()} z={50} title={"配色を選ぶ"} onBack={() => setThemeOpen(false)}>
            <div style={{ fontSize: 12, color: th("#8a7a5c"), marginBottom: 10, lineHeight: 1.6 }}>
              タップするとすぐに全体の配色が変わります。選んだ配色はこの端末に保存されます。
            </div>
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => chooseTheme(t.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "10px 12px",
                  marginBottom: 8,
                  borderRadius: 8,
                  border: t.id === themeId ? `2px solid ${t.c.accent}` : `1px solid ${t.c.line}`,
                  background: t.c.paper,
                  color: t.c.text,
                  fontSize: 13.5,
                  fontWeight: 500,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  textAlign: "left",
                }}
              >
                <span style={{ display: "flex" }}>
                  {[t.c.accent, t.c.secondary, t.c.paper3, t.c.line, t.c.text].map((col, i) => (
                    <span
                      key={i}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: "50%",
                        background: col,
                        border: `1px solid ${t.c.line}`,
                        marginLeft: i === 0 ? 0 : -5,
                      }}
                    />
                  ))}
                </span>
                <span style={{ flex: 1 }}>{t.name}</span>
                {t.id === themeId && <Check size={16} color={t.c.accent} />}
              </button>
            ))}
        </PageBox>
      )}

      {pointsBreakdownOpen && (
        <PageBox P={palette()} z={50} title={"週別ポイント内訳"} onBack={() => setPointsBreakdownOpen(false)}>

            {periodPoints.length === 0 ? (
              <div style={styles.empty}>まだポイントの記録がありません。</div>
            ) : (
              periodPoints.map((w) => (
                <div key={w.periodKey} style={styles.periodDetailBlock}>
                  <div style={styles.periodDetailHeader}>
                    <span style={styles.periodDetailTitle}>{formatPeriodLabel(w.periodKey)}</span>
                    <span style={styles.pointsValue}>
                      {w.reflected}pt
                      {w.excluded > 0 && (
                        <span style={styles.pointsExcluded}> ({w.excluded}pt)</span>
                      )}
                    </span>
                  </div>
                  <div style={styles.weeklyBreakdown}>
                    {w.weeks.map((wk) => (
                      <div key={wk.weekKey} style={styles.weeklyRow}>
                        <span style={styles.weeklyLabel}>{wk.weekIndex}週目</span>
                        <span style={styles.weeklyPoints}>
                          {wk.reflectedPoints.length > 0
                            ? `(${wk.reflectedPoints.join("pt, ")}pt)`
                            : "―"}
                          {wk.excludedPoints.length > 0 && (
                            <span style={styles.pointsExcluded}>
                              {" "}
                              反映外: {wk.excludedPoints.join("pt, ")}pt
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
        </PageBox>
      )}

      {screen === "home" && (matches || []).length > 0 && !backupBannerDismissed && !cloudWait && (cloudOn ? cloudTrouble : (lastBackupAt == null || backupDaysAgo >= 7)) && (
        <div style={styles.backupBanner}>
          <span style={{ flex: 1 }}>
            {cloudOn
              ? (cloud.error === "full" ? "クラウドの容量がいっぱいで保存できていません。" : "クラウドに保存できていません（電波が戻ると自動で保存します）。")
              : lastBackupAt == null ? "まだバックアップしていません。" : `前回のバックアップから${backupDaysAgo}日たっています。`}
          </span>
          <button onClick={exportBoardData} disabled={backupBusy} style={styles.backupBannerBtn}>
            今すぐ保存
          </button>
          <button onClick={() => setBackupBannerDismissed(true)} style={styles.closeBtn} aria-label="閉じる">
            <X size={14} />
          </button>
        </div>
      )}

      {screen === "home" && (
      <>
      <section style={styles.statCard}>
        {stats.overall.total > 30 && <RangeTabs value={statRange} onChange={setStatRange} styles={styles} />}
        {GAME_THEME ? (
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <WinRing rate={homeStat.win + homeStat.lose > 0 ? homeStat.rate : null} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, color: "#9aa6c7", letterSpacing: "0.1em" }}>総合成績</div>
              <div style={{ fontFamily: GAME.num, fontWeight: 700, fontSize: 26, lineHeight: 1.15, color: "#eef1fa", marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                {homeStat.win}
                <span style={{ fontSize: 13, color: "#9aa6c7", margin: "0 6px 0 2px" }}>勝</span>
                {homeStat.lose}
                <span style={{ fontSize: 13, color: "#9aa6c7", marginLeft: 2 }}>敗</span>
                {homeStat.draw ? (
                  <>
                    <span style={{ marginLeft: 6 }}>{homeStat.draw}</span>
                    <span style={{ fontSize: 13, color: "#9aa6c7", marginLeft: 2 }}>分</span>
                  </>
                ) : null}
              </div>
              <div style={{ fontSize: 12, color: "#c6cde3", marginTop: 4 }}>全{homeStat.total}戦</div>
              <TurnSplitLine turn={homeStat.turn} color="#c6cde3" />
            </div>
          </div>
        ) : (
        <>
        <div style={styles.rateBlock}>
          {/* 引き分けは勝率に入れない。勝ち・負けが0のときは「—」 */}
          <span style={styles.rateNumber}>{homeStat.win + homeStat.lose > 0 ? homeStat.rate.toFixed(1) : "—"}</span>
          {homeStat.win + homeStat.lose > 0 && <span style={styles.ratePercent}>%</span>}
        </div>
        <div style={styles.rateLabel}>総合勝率（{homeStat.win}勝{homeStat.lose}敗{homeStat.draw ? `${homeStat.draw}分` : ""}・全{homeStat.total}戦）</div>
        <div style={{ textAlign: "center" }}><TurnSplitLine turn={homeStat.turn} color={th("#8a7a5c")} /></div>
        </>
        )}

        {streak.length > 0 && (
          <div style={styles.streakRow}>
            {streak.map((m) => (
              <span
                key={m.id}
                title={`${RESULTS[m.result].label} vs ${m.opponent}`}
                style={{
                  ...styles.streakDot,
                  color: rCol(m.result),
                  borderColor: rCol(m.result),
                }}
              >
                {RESULTS[m.result].short}
              </span>
            ))}
            <span style={styles.streakCaption}>新しい順</span>
          </div>
        )}
      </section>

      </>
      )}

      {screen === "analysis" && (
      <>
      {/* 記録が0件のときは画面が真っ白にならないよう、ひとこと出す */}
      {(matches || []).length === 0 && (
        <section style={styles.chartCard}>
          <div style={styles.empty}>まだ記録がありません。記録をつけると、ここに勝率のグラフや分析が出ます。</div>
        </section>
      )}
      {/* 見る物の切りかえ：いちばん上に、折り返して全部見せる（2026-12-24 画面の整理。前は一番下で横に動かしていた） */}
      {(stats.byOpponent.length > 0 || stats.byOpponentDeck.length > 0 || stats.byMyDeck.length > 0 || stats.byTournament.length > 0 || stats.byTurnOrder.length > 0 || matchupAnalysis.length > 0 || allOpponentDeckNames.length > 0) && (
          <div style={{ ...styles.tabRow, flexWrap: "wrap", overflowX: "visible", margin: "14px 20px 0" }}>
            <button
              onClick={() => { setFilter("all"); setSel({}); }}
              style={filter === "all" ? styles.tabActive : styles.tab}
            >
              まとめ
            </button>
            {stats.byOpponent.length > 0 && (
              <button
                onClick={() => setFilter("opponent")}
                style={filter === "opponent" ? styles.tabActive : styles.tab}
              >
                相手別
              </button>
            )}
            {stats.byOpponentDeck.length > 0 && (
              <button
                onClick={() => setFilter("opponentDeck")}
                style={filter === "opponentDeck" ? styles.tabActive : styles.tab}
              >
                相手デッキ別
              </button>
            )}
            {stats.byMyDeck.length > 0 && (
              <button
                onClick={() => setFilter("myDeck")}
                style={filter === "myDeck" ? styles.tabActive : styles.tab}
              >
                自分デッキ別
              </button>
            )}
            {stats.byTournament.length > 0 && (
              <button
                onClick={() => setFilter("tournament")}
                style={filter === "tournament" ? styles.tabActive : styles.tab}
              >
                大会別
              </button>
            )}
            {stats.byTournament.length > 0 && (
              <button
                onClick={() => setFilter("photos")}
                style={filter === "photos" ? styles.tabActive : styles.tab}
              >
                写真
              </button>
            )}
            {stats.byTurnOrder.length > 0 && (
              <button
                onClick={() => setFilter("turnOrder")}
                style={filter === "turnOrder" ? styles.tabActive : styles.tab}
              >
                先手/後手別
              </button>
            )}
            {matchupAnalysis.length > 0 && (
              <button
                onClick={() => setFilter("matchup")}
                style={filter === "matchup" ? styles.tabActive : styles.tab}
              >
                デッキ相性
              </button>
            )}
            {allOpponentDeckNames.length > 0 && (
              <button
                onClick={() => setFilter("counter")}
                style={filter === "counter" ? styles.tabActive : styles.tab}
              >
                対策デッキ
              </button>
            )}
          </div>
      )}
      {filter === "all" && <HardSection matches={matches} practiceOf={practiceOf} onPractice={startPractice} styles={styles} icon={Swords} open={!!folds.hard} onToggle={() => toggleFold("hard")} hintColor={thA()} colors={{ sub: th("#8a7a5c"), line: th("#ece5d2"), bad: rCol("lose") }} />}

      {/* Tournament win-rate trend chart */}
      {tournamentTrend.length > 0 && filter === "all" && (
        <FoldSection styles={styles} icon={Trophy} title="大会別 勝率の推移" hint={(() => { const t = tournamentTrend[tournamentTrend.length - 1]; return `最近：${t.fullName} ${t.rate}%`; })()} hintColor={thA()} open={!!folds.trend} onToggle={() => toggleFold("trend")}>
          {tournamentTrend.length > 20 && (
            <div style={{ display: "flex", gap: 6, margin: "2px 0 8px" }}>
              {[[false, "直近20大会"], [true, `全部（${tournamentTrend.length}）`]].map(([v, l]) => (
                <button key={l} aria-pressed={trendAll === v} onClick={() => setTrendAll(v)} style={{ ...styles.chip, ...(trendAll === v ? styles.chipActive : {}), minHeight: 32 }}>{l}</button>
              ))}
            </div>
          )}
          <LazyCharts h={150}>{(R) => (
          <R.ResponsiveContainer width="100%" height={150}>
            <R.BarChart data={trendRows} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
              <R.CartesianGrid stroke={th("#e6ddc6")} vertical={false} />
              <R.XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: th("#8a7a5c") }}
                axisLine={{ stroke: th("#d9cfb8") }}
                tickLine={false}
              />
              <R.YAxis
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: th("#8a7a5c") }}
                axisLine={false}
                tickLine={false}
                width={30}
              />
              <R.Tooltip
                cursor={{ fill: "rgba(31,42,72,0.08)" }}
                contentStyle={{
                  fontSize: 12,
                  fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
                  border: `1px solid ${th("#d9cfb8")}`,
                  borderRadius: 4,
                  background: th("#fdfaf4"),
                }}
                formatter={(value) => [`${value}%`, "勝率"]}
                labelFormatter={(_, payload) =>
                  payload && payload[0] ? payload[0].payload.fullName : ""
                }
              />
              <R.Bar dataKey="rate" radius={[3, 3, 0, 0]} maxBarSize={34}>
                {trendRows.map((entry, i) => (
                  <R.Cell key={i} fill={entry.rate >= 50 ? th("#b5432e") : th("#c9bda0")} />
                ))}
              </R.Bar>
            </R.BarChart>
          </R.ResponsiveContainer>
          )}</LazyCharts>
        </FoldSection>
      )}

      {filter === "all" && <MedalSection points={tournamentPoints} styles={styles} icon={Award} open={!!folds.medal} onToggle={() => toggleFold("medal")} hintColor={thA()} colors={{ sub: th("#8a7a5c"), line: th("#ece5d2") }} />}

      {/* Unified deck win-rate chart (mine + opponents', combined) */}
      {(matches || []).some((m) => (m.myDeck || "").trim() || (m.opponentDeck || "").trim()) && filter === "all" && (
        <FoldSection styles={styles} icon={Swords} title="デッキ別 勝率" note="自分・相手 合算" hint={unifiedDeckWinRates.length ? `${deckRateWeekOffset === 0 ? "今週" : formatWeekLabel(toDateInputValue(deckRateWeekRange.start.toISOString()))}：` + [...unifiedDeckWinRates].sort((a, b) => b.total - a.total).slice(0, 2).map((d) => `${d.name} ${Math.round(d.rate)}%`).join("・") : "この週の記録はありません"} hintColor={thA()} open={!!folds.deckrate} onToggle={() => toggleFold("deckrate")}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
            <div style={styles.weekNav}>
              <button
                onClick={() => setDeckRateWeekOffset((v) => v - 1)}
                style={styles.weekNavBtn} aria-label="前の週"
              >
                <ChevronLeft size={13} />
              </button>
              <span style={styles.weekNavLabel}>
                {deckRateWeekOffset === 0
                  ? "今週"
                  : formatWeekLabel(toDateInputValue(deckRateWeekRange.start.toISOString()))}
              </span>
              <button
                onClick={() => setDeckRateWeekOffset((v) => Math.min(0, v + 1))}
                style={styles.weekNavBtn} aria-label="次の週"
                disabled={deckRateWeekOffset >= 0}
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
          {unifiedDeckWinRates.length === 0 ? (
            <div style={styles.empty}>この週の記録はありません。</div>
          ) : (
            <>
          {/* 円グラフだとデッキが多い時に読めないので、試合数つきの横棒にする（並び替え・全部表示つき） */}
          <div style={{ display: "flex", gap: 6, margin: "2px 0 8px" }}>
            {[["total", "試合数順"], ["rate", "勝率順"]].map(([k, l]) => (
              <button key={k} onClick={() => setDeckRateSort(k)} style={{ ...styles.weekNavBtn, width: "auto", padding: "3px 10px", fontSize: 11.5, fontWeight: deckRateSort === k ? 800 : 500, opacity: deckRateSort === k ? 1 : 0.65 }}>{l}</button>
            ))}
          </div>
          {(() => {
            const rows = [...unifiedDeckWinRates].sort((a, b) =>
              deckRateSort === "rate" ? shrunkRate(b.rate, b.win + b.lose) - shrunkRate(a.rate, a.win + a.lose) || b.total - a.total : b.total - a.total
            );
            const shown = deckRateAll ? rows : rows.slice(0, 10);
            return (
              <div style={{ display: "grid", gap: 6 }}>
                {shown.map((r) => (
                  <div key={r.name} style={{ display: "grid", gridTemplateColumns: "minmax(0, 7.5em) 1fr auto", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                    <span style={{ overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: 1.25, wordBreak: "break-all", color: th("#2b2620") }}>{r.name}</span>
                    <div style={{ position: "relative", height: 10, borderRadius: 5, background: th("#e6ddc6"), overflow: "hidden", opacity: r.win + r.lose < FEW_GAMES ? 0.55 : 1 }}>
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${r.win + r.lose > 0 ? r.rate : 0}%`, borderRadius: 5, background: r.rate >= 50 ? th("#b5432e") : th("#8a7a5c") }} />
                      <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, background: th("#8a7a5c"), opacity: 0.5 }} />
                    </div>
                    <RateN rate={r.rate} n={r.win + r.lose} style={{ fontWeight: 700, color: th("#2b2620"), minWidth: "5.6em", textAlign: "right" }} />
                  </div>
                ))}
                {rows.length > 10 && (
                  <button onClick={() => setDeckRateAll((v) => !v)} style={{ ...styles.weekNavBtn, width: "auto", justifySelf: "center", padding: "4px 14px", fontSize: 12 }}>
                    {deckRateAll ? "上位10だけにする" : `すべて表示（${rows.length}）`}
                  </button>
                )}
              </div>
            );
          })()}
          <div style={styles.recoNote}>
            自分が使った時と相手が使った時の結果を合算した、デッキタイプごとの総合的な勝率です。（ ）は試合数、真ん中の線が50%です。
          </div>
            </>
          )}
        </FoldSection>
      )}

      </>
      )}

      {screen === "home" && (
      <>
      {/* Recommended decks based on matchup data */}
      {recommendation.length > 0 && (
        <section style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <TrendingUp size={14} color={th("#8a7a5c")} strokeWidth={2.2} />
            <span style={{ ...styles.chartTitle, fontSize: 13 }}>次回の使用候補</span>
            <PreTour
              decks={[...new Set([...recommendation.map((r) => r.myDeck), ...(matches || []).slice(0, 60).map((m) => (m.myDeck || "").trim()), ...allMyDeckNames])].filter(Boolean)}
              dist={oppDist}
              keyOf={deckNm.keyOf}
              matches={matches}
              rate={estimateMatchupRate}
              listOf={(name) => (cpuDeckMap.opps.find((o) => deckNm.keyOf(o.archetype) === deckNm.keyOf(name)) || {}).cards}
              practiceOf={practiceOf}
              onPractice={startPractice}
              styles={styles}
              colors={{ text: th("#2b2620"), sub: th("#8a7a5c"), line: th("#ece5d2"), good: rCol("win"), bad: rCol("lose") }}
              style={{ marginLeft: "auto" }}
            />
          </div>
          <div style={styles.recoList}>
            {/* ふだんは上の2つを1行ずつ。くわしい中身は下のボタンで開く（2026-12-24 画面の整理） */}
            {(folds.reco ? recommendation : recommendation.slice(0, 2)).map((r, i) => (
              <div key={r.myDeck} style={folds.reco ? { ...styles.recoRow, flexDirection: "column", alignItems: "stretch", gap: 4 } : { padding: "5px 2px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={styles.recoRank}>{i + 1}</span>
                  <span style={styles.recoDeckName}>{r.myDeck}</span>
                  <RateN rate={r.expectedRate} n={r.sampleSize} style={styles.recoRate} />
                </div>
                {folds.reco && <div style={styles.recoDetail}>
                  見込みの幅 {Math.round(r.lo)}〜{Math.round(r.hi)}%
                  {r.cpuGames > 0 && `・CPU対戦 ${r.cpuGames}戦`}
                </div>}
                {folds.reco && r.top.length > 0 && (
                  <div style={styles.recoDetail}>
                    おもな相手：
                    {r.top.map((t, k) => (
                      <span key={t.opp}>
                        {k > 0 && "、"}
                        {t.opp}（{Math.round(t.share * 100)}%・勝率{Math.round(t.rate)}%）
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          {folds.reco && (
          <>
          <div style={styles.recoNote}>
            当たりそうな相手の割合（最近の自分の記録・取りこんだ週間使用率・DUEL HUB のCS入賞の割合）と、相性の見込み（自分の記録・取りこんだ相性・CPUどうしの対戦）から出した期待勝率です。
            記録が少ない組み合わせは、デッキの地力と自分の通算の勝ちやすさから見込みます。
            {lowMetaDecks.size > 0 && "外部の使用率データで直近の4週以上ずっと使用率が1%未満のデッキは、候補から除いています。"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <button onClick={runPredAccuracy} style={styles.viewWeeklyBtn} disabled={!!(predAcc && predAcc.busy)}>
              {predAcc && predAcc.busy ? "確かめています…" : "予想の精度を確かめる"}
            </button>
            {labOk && cpuMeasureJobs.length > 0 && (
              cpuMeasure && cpuMeasure.running ? (
                <button onClick={stopCpuMeasure} style={styles.viewWeeklyBtn}>CPU対戦を止める</button>
              ) : (
                cpuMeasureLeft > 0 && (
                  <button onClick={startCpuMeasure} style={styles.viewWeeklyBtn}>
                    CPU対戦で相性を測る（残り{cpuMeasureLeft}試合）
                  </button>
                )
              )
            )}
          </div>
          {predAcc && !predAcc.busy && (
            <div style={styles.recoNote}>
              {predAcc.error || !predAcc.games
                ? "記録が少ないため、まだ確かめられません。"
                : `過去${predAcc.days}日・${predAcc.games}戦で「その日より前の記録だけで予想→実際と照合」すると、勝ち負けの的中は${(predAcc.acc * 100).toFixed(1)}%（いつも勝ちと予想した場合は${(predAcc.winShare * 100).toFixed(1)}%）、相手の顔ぶれの重なりは${(predAcc.distOverlap * 100).toFixed(0)}%です。`}
            </div>
          )}
          {cpuMeasure && (
            <div style={styles.recoNote}>
              CPU対戦：{cpuMeasure.done}/{cpuMeasure.total}試合　{cpuMeasure.msg}
              {cpuMeasure.running && "（この画面を開いたままにしてください。1試合およそ1分）"}
            </div>
          )}

          {labOk && cpuDeckMap.opps.length >= 2 && (
            <>
              <div style={styles.recoSubHeader}>環境デッキどうしのCPU対戦</div>
              <div style={styles.recoNote}>
                {leagueSum.games}試合{leagueSum.left > 0 ? `・残り${leagueSum.left}試合` : "・すべて終わりました"}
                {leagueOn ? (leagueNow ? `・いま ${leagueNow}` : "") : "・止めています"}
              </div>
              {leagueSum.games > 0 && (
                <div style={styles.recoList}>
                  {leagueSum.rows
                    .filter((x) => x.g > 0)
                    .slice(0, 5)
                    .map((x) => (
                      <div key={x.key} style={styles.recoRowAlt}>
                        <span style={styles.recoComboLabel}>{x.name}</span>
                        <RateN rate={x.rate} n={x.g} style={styles.recoRate} />
                      </div>
                    ))}
                </div>
              )}
              <div style={styles.recoNote}>
                今週のCS入賞リストどうしを、アプリを開いている間（デッキの画面以外）に1試合ずつCPUで戦わせます。自己対戦が動いている間は、その合間に進めます。結果は上の相性の見込みに入り、試合が貯まるほど重く効きます。
              </div>
              <button onClick={toggleLeague} style={styles.viewWeeklyBtn}>
                {leagueOn ? "裏のCPU対戦を止める" : "裏のCPU対戦を再開する"}
              </button>
            </>
          )}

          {comboSuggestions.length > 0 && (
            <>
              <div style={styles.recoSubHeader}>自分のデッキ×相手のデッキ 組み合わせ提案</div>
              <div style={styles.recoList}>
                {comboSuggestions.map((s) => (
                  <div key={`${s.myDeck}-${s.opponentDeck}`} style={styles.recoRowAlt}>
                    <span style={styles.recoComboLabel}>
                      {s.myDeck} <span style={styles.recoVs}>vs</span> {s.opponentDeck}
                    </span>
                    <RateN rate={s.rate} n={s.total} style={styles.recoRate} />
                  </div>
                ))}
              </div>
            </>
          )}

          {(learnedMatchupSummary.favorable.length > 0 ||
            learnedMatchupSummary.unfavorable.length > 0) && (
            <>
              <div style={styles.recoSubHeader}>学習した有利・不利</div>
              <div style={styles.matchupSummaryGrid}>
                <div>
                  <div style={styles.matchupSummaryLabel}>有利</div>
                  {learnedMatchupSummary.favorable.map((c) => (
                    <div key={`f-${c.myDeck}-${c.opponentDeck}`} style={styles.matchupSummaryRow}>
                      <span style={styles.matchupSummaryText}>
                        {c.myDeck} vs {c.opponentDeck}
                      </span>
                      <RateN rate={c.rate} n={c.total} style={styles.matchupSummaryRateGood} />
                    </div>
                  ))}
                </div>
                <div>
                  <div style={styles.matchupSummaryLabel}>不利</div>
                  {learnedMatchupSummary.unfavorable.map((c) => (
                    <div key={`u-${c.myDeck}-${c.opponentDeck}`} style={styles.matchupSummaryRow}>
                      <span style={styles.matchupSummaryText}>
                        {c.myDeck} vs {c.opponentDeck}
                      </span>
                      <RateN rate={c.rate} n={c.total} style={styles.matchupSummaryRateBad} />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          </>
          )}
          <button onClick={() => toggleFold("reco")} aria-expanded={!!folds.reco} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, width: "100%", minHeight: 40, marginTop: 6, border: "none", borderTop: `1px solid ${th("#ece5d2")}`, background: "transparent", color: th("#5c5240"), fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" }}>
            {folds.reco ? "たたむ" : "くわしく・相性の提案を見る"}
            {cpuMeasure && cpuMeasure.running && !folds.reco ? "（CPU対戦を実行中）" : ""}
            {folds.reco ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </section>
      )}

      </>
      )}

      {screen === "analysis" && (
      <>
      {/* Weekly opponent deck breakdown (pie chart) */}
      {(matches || []).some((m) => (m.opponentDeck || "").trim()) && filter === "all" && (
        <FoldSection styles={styles} icon={PieChartIcon} title="週間 対戦相手デッキ内訳" hint={weeklyOpponentDeckPie.length ? `${pieWeekOffset === 0 ? "今週" : formatWeekLabel(toDateInputValue(pieWeekRange.start.toISOString()))}：${weeklyOpponentDeckPie[0].name} ${Math.round(weeklyOpponentDeckPie[0].percentage)}%` : "この週の記録はありません"} hintColor={thA()} open={!!folds.pie} onToggle={() => toggleFold("pie")}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
            <div style={styles.weekNav}>
              <button onClick={() => setPieWeekOffset((v) => v - 1)} style={styles.weekNavBtn} aria-label="前の週">
                <ChevronLeft size={13} />
              </button>
              <span style={styles.weekNavLabel}>
                {pieWeekOffset === 0 ? "今週" : formatWeekLabel(toDateInputValue(pieWeekRange.start.toISOString()))}
              </span>
              <button
                onClick={() => setPieWeekOffset((v) => Math.min(0, v + 1))}
                style={styles.weekNavBtn} aria-label="次の週"
                disabled={pieWeekOffset >= 0}
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
          {/* 記録のない週へ動かしても、箱ごと消えないように（前は消えて戻れなかった） */}
          {weeklyOpponentDeckPie.length === 0 ? <div style={styles.empty}>この週の記録はありません。</div> : (
          <>
          <div ref={weeklyPieRef}>
            <LazyCharts h={240}>{(R) => (
            <R.ResponsiveContainer width="100%" height={240}>
              <R.PieChart>
                <R.Pie
                  data={weeklyOpponentDeckPie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={65}
                  label={renderOpponentPieLabel}
                  labelLine={false}
                >
                  {weeklyOpponentDeckPie.map((entry, i) => (
                    <R.Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </R.Pie>
                <R.Tooltip
                  contentStyle={{
                    fontSize: 12,
                    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
                    border: `1px solid ${th("#d9cfb8")}`,
                    borderRadius: 4,
                    background: th("#fdfaf4"),
                  }}
                  formatter={(value, name, entry) => [
                    `${value}戦（${entry?.payload?.percentage?.toFixed(0) ?? 0}%）`,
                    name,
                  ]}
                />
              </R.PieChart>
            </R.ResponsiveContainer>
            )}</LazyCharts>
          </div>
          <button
            onClick={() =>
              downloadChartAsImage(
                weeklyPieRef.current,
                `週間対戦相手デッキ内訳_${toDateInputValue(pieWeekRange.start.toISOString())}.png`
              )
            }
            style={styles.viewWeeklyBtn}
          >
            <Download size={13} />
            画像として保存
          </button>
          <button onClick={downloadOpponentPieCSV} style={styles.viewWeeklyBtn}>
            <Download size={13} />
            表として保存（CSV）
          </button>
          </>
          )}
        </FoldSection>
      )}

      {/* Forecast of opponent deck shares (population) */}
      {metaForecast && metaForecast.rows.length > 0 && filter === "all" && (
        <FoldSection styles={styles} icon={TrendingUp} title="相手デッキ使用率の予想" hint={`${forecastWeekOffset === 0 ? "今週" : "来週"}の1位：${metaForecast.rows[0].name} ${metaForecast.rows[0].predicted.toFixed(0)}%`} hintColor={thA()} open={!!folds.forecast} onToggle={() => toggleFold("forecast")}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
            <div style={styles.weekNav}>
              <button
                onClick={() => setForecastWeekOffset(0)}
                style={forecastWeekOffset === 0 ? styles.tabActive : styles.tab}
              >
                今週
              </button>
              <button
                onClick={() => setForecastWeekOffset(1)}
                style={forecastWeekOffset === 1 ? styles.tabActive : styles.tab}
              >
                来週
              </button>
            </div>
          </div>
          <div style={{ fontSize: 11, color: th("#8a7a5c"), marginBottom: 6, lineHeight: 1.6 }}>
            {formatWeekLabel(forecastTargetKey)} の予想（信頼度：{metaForecast.confidence}）／
            {metaForecast.history
              ? `使用率のグラフ ${metaForecast.weeksUsed}週分（最新は${formatWeekLabel(metaForecast.lastWeekKey)}）`
              : `使用データ ${metaForecast.weeksUsed}週・約${metaForecast.totalN}戦分${metaForecast.gapWeeks > 0 ? `／最後の記録は${metaForecast.gapWeeks}週前（${formatWeekLabel(metaForecast.lastWeekKey)}）` : ""}`}
          </div>
          <LazyCharts h={Math.min(forecastShowCount, metaForecast.rows.length) * 38 + 36}>{(R) => (
          <R.ResponsiveContainer width="100%" height={Math.min(forecastShowCount, metaForecast.rows.length) * 38 + 36}>
            <R.BarChart
              data={metaForecast.rows.slice(0, forecastShowCount).map((r) => ({
                name: r.name,
                予想: Number(r.predicted.toFixed(1)),
                直近: Number(r.last.toFixed(1)),
              }))}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
            >
              <R.CartesianGrid strokeDasharray="3 3" stroke={th("#e6dcc4")} horizontal={false} />
              <R.XAxis type="number" unit="%" tick={{ fontSize: 10, fill: th("#8a7a5c") }} />
              <R.YAxis
                type="category"
                dataKey="name"
                width={98}
                tickFormatter={(x) => (String(x).length > 9 ? `${String(x).slice(0, 8)}…` : x)}
                tick={{ fontSize: 10, fill: th("#4a4130") }}
              />
              <R.Tooltip
                formatter={(v) => `${v}%`}
                contentStyle={{
                  fontSize: 12,
                  border: `1px solid ${th("#d9cfb8")}`,
                  borderRadius: 4,
                  background: th("#fdfaf4"),
                }}
              />
              <R.Legend wrapperStyle={{ fontSize: 11 }} />
              <R.Bar dataKey="直近" fill={th("#c9bfa5")} radius={[0, 2, 2, 0]} />
              <R.Bar dataKey="予想" fill={th("#b5432e")} radius={[0, 2, 2, 0]} />
            </R.BarChart>
          </R.ResponsiveContainer>
          )}</LazyCharts>
          <div style={{ marginTop: 6 }}>
            {metaForecast.rows.slice(0, forecastShowCount).map((r) => (
              <div
                key={r.name}
                style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, padding: "3px 0", color: th("#4a4130") }}
              >
                <span>{r.name}</span>
                <span>
                  {r.predicted.toFixed(0)}%
                  <span style={{ color: r.change > 0.3 ? th("#b5432e") : r.change < -0.3 ? th("#33475b") : th("#8a7a5c") }}>
                    {" "}
                    {r.change > 0.3 ? "▲" : r.change < -0.3 ? "▼" : "→"}
                    {Math.abs(r.change) >= 0.1 ? `${r.change > 0 ? "+" : "−"}${Math.abs(r.change).toFixed(1)}pt` : "横ばい"}
                  </span>
                </span>
              </div>
            ))}
            {metaForecast.rows.length > 8 && (
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                {forecastShowCount < metaForecast.rows.length && (
                  <button
                    onClick={() => setForecastShowCount((v) => v + 8)}
                    style={styles.viewWeeklyBtn}
                  >
                    さらに表示（残り{metaForecast.rows.length - forecastShowCount}デッキ）
                  </button>
                )}
                {forecastShowCount > 8 && (
                  <button onClick={() => setForecastShowCount(8)} style={styles.viewWeeklyBtn}>
                    上位8件に戻す
                  </button>
                )}
              </div>
            )}
          </div>
          {surgeCounters && surgeCounters.surged.length > 0 && (
            <div style={styles.surgeBox}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>急に増えたデッキ</div>
              {surgeCounters.surged.map((r) => (
                <div key={r.name} style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{r.name}</span>
                  <span style={{ color: thA() }}>
                    {Math.max(0, r.last - r.change).toFixed(0)}% → {r.last.toFixed(0)}%（▲+{r.change.toFixed(1)}pt）
                  </span>
                </div>
              ))}
              <div style={{ fontWeight: 700, margin: "8px 0 4px" }}>対策推奨デッキ</div>
              {surgeCounters.overall.length > 0 ? (
                <>
                  {surgeCounters.overall.map((o, i) => (
                    <div key={o.myDeck} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>
                        {i + 1}. {o.myDeck}
                      </span>
                      <span>想定勝率 {o.avgRate.toFixed(0)}%</span>
                    </div>
                  ))}
                  <div style={{ marginTop: 4, color: th("#8a7a5c") }}>
                    {surgeCounters.perDeck
                      .filter((d) => d.best)
                      .map((d) => `${d.name}には${d.best.myDeck}（${d.best.rate.toFixed(0)}%）`)
                      .join(" ／ ")}
                  </div>
                </>
              ) : (
                <div style={{ color: th("#8a7a5c") }}>
                  自分のデッキの戦績がまだないため、推奨を出せません。
                </div>
              )}
            </div>
          )}
          <div style={styles.forecastAccuracy}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>予想の精度</div>
            {metaForecast.history && metaForecast.avg != null ? (
              <>
                <div>
                  直近{metaForecast.avgWeeks}週の平均的中度 {metaForecast.avg.toFixed(1)}%（「先週と同じ」と予想した場合 {metaForecast.lastAvg.toFixed(1)}%）
                </div>
                <div style={{ marginTop: 6 }}>
                  {metaForecast.history
                    .slice(-4)
                    .reverse()
                    .map((h) => (
                      <div key={h.weekKey} style={{ marginBottom: 4 }}>
                        <b>{formatWeekLabel(h.weekKey)}</b>：的中度 {h.overlap.toFixed(0)}%（先週と同じなら {h.lastOverlap.toFixed(0)}%
                        {forecastSaved[h.weekKey] != null ? `・その時に出した予想は ${forecastSaved[h.weekKey].toFixed(0)}%` : ""}）
                        <div style={{ color: th("#8a7a5c") }}>
                          外れ：{h.misses.map((m) => `${m.name} ${m.predicted.toFixed(0)}→${m.actual.toFixed(0)}%`).join("、")}
                        </div>
                      </div>
                    ))}
                </div>
                <div style={{ fontWeight: 700, margin: "6px 0 2px" }}>差から直していること</div>
                {explainForecast(metaForecast).map((t) => (
                  <div key={t}>・{t}</div>
                ))}
              </>
            ) : (
              <div>使用率のグラフが3週分以上たまると、毎週の予想と実際の差を照合して、次の予想に反映します。</div>
            )}
          </div>
          <div style={{ fontSize: 10.5, color: th("#a89c80"), marginTop: 6, lineHeight: 1.6 }}>
            {metaForecast.history
              ? "先週の使用率のグラフを土台に、過去の週の予想と実際の差から学んだ直しを加えた目安です。どの週も、その週より前のグラフだけで予想して照合しています。"
              : "直近の週ほど重く見た使用率に、週ごとの増減の勢いを加えた目安です。使用率のグラフを取りこむと、より当たるようになります。"}
          </div>
        </FoldSection>
      )}

      {/* Period points (Apr-Sep / Oct-Mar) */}
      {periodPoints.length > 0 && filter === "all" && (
        <FoldSection styles={styles} icon={Award} title="期間獲得ポイント" note="週2つまで・チェックした大会は別枠" hint={(() => { const w = periodPoints[0]; const ov = periodOverrides[w.periodKey] || {}; return `${formatPeriodLabel(w.periodKey)}：${ov.reflected != null ? ov.reflected : w.reflected}pt`; })()} hintColor={thA()} open={!!folds.points} onToggle={() => toggleFold("points")}>
          <div style={styles.pointsList}>
            {periodPoints.map((w) => {
              const ov = periodOverrides[w.periodKey] || {};
              const reflected = ov.reflected != null ? ov.reflected : w.reflected;
              const excluded = ov.excluded != null ? ov.excluded : w.excluded;
              const winnerPromo = ov.winnerPromo != null ? ov.winnerPromo : w.winnerPromo;
              const best8Promo = ov.best8Promo != null ? ov.best8Promo : w.best8Promo;
              const edited = Object.values(ov).some((v) => v != null);
              const isEditing = editingPeriodKey === w.periodKey;
              return (
                <div key={w.periodKey} style={styles.pointsCard}>
                  <div style={styles.pointsRow}>
                    <span style={styles.pointsWeekLabel}>{formatPeriodLabel(w.periodKey)}</span>
                    <span style={styles.pointsValue}>
                      {reflected}pt
                      {excluded > 0 && <span style={styles.pointsExcluded}> ({excluded}pt)</span>}
                      <button
                        onClick={() => {
                          if (isEditing) {
                            setEditingPeriodKey(null);
                            return;
                          }
                          setEditingPeriodKey(w.periodKey);
                          setPeriodEditDraft({
                            reflected: ov.reflected != null ? String(ov.reflected) : "",
                            excluded: ov.excluded != null ? String(ov.excluded) : "",
                            winnerPromo: ov.winnerPromo != null ? String(ov.winnerPromo) : "",
                            best8Promo: ov.best8Promo != null ? String(ov.best8Promo) : "",
                          });
                        }}
                        style={styles.editBtn}
                        aria-label="集計を編集"
                      >
                        <Pencil size={13} strokeWidth={2} />
                      </button>
                    </span>
                  </div>

                  {(winnerPromo > 0 || best8Promo > 0) && (
                    <div style={styles.promoRow}>
                      <Award size={12} color={th("#c9a35a")} />
                      {winnerPromo > 0 && (
                        <span style={styles.promoChip}>優勝プロモ ×{winnerPromo}</span>
                      )}
                      {best8Promo > 0 && (
                        <span style={styles.promoChip}>ベスト8プロモ ×{best8Promo}</span>
                      )}
                    </div>
                  )}
                  {edited && !isEditing && (
                    <div style={styles.hintText}>手入力した値を表示しています（鉛筆で自動の値に戻せます）。</div>
                  )}

                  {isEditing && (
                    <div style={styles.myDeckOppList}>
                      <div style={styles.hintText}>
                        この期間の集計を直接書き換えられます。空欄の項目は、大会の記録から自動で計算した値になります。
                      </div>
                      {[
                        ["reflected", "合計ポイント（集計内）", "pt", w.reflected],
                        ["excluded", "集計外ポイント", "pt", w.excluded],
                        ["winnerPromo", "優勝プロモ", "枚", w.winnerPromo],
                        ["best8Promo", "ベスト8プロモ", "枚", w.best8Promo],
                      ].map(([key, label, unit, auto]) => (
                        <label key={key} style={styles.checkboxRow}>
                          <span style={{ minWidth: 130 }}>{label}</span>
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            value={periodEditDraft[key]}
                            onChange={(e) =>
                              setPeriodEditDraft((d) => ({ ...d, [key]: e.target.value }))
                            }
                            placeholder={`自動(${auto})`}
                            style={{ ...styles.promoCountInput, width: 92 }}
                          />
                          {unit}
                        </label>
                      ))}
                      <div style={styles.tournamentDateEditRow}>
                        <button onClick={() => savePeriodOverride(w.periodKey)} style={styles.dateConfirmBtn}>
                          保存する
                        </button>
                        <button
                          onClick={() => {
                            const next = { ...periodOverrides };
                            delete next[w.periodKey];
                            persistPeriodOverrides(next);
                            setEditingPeriodKey(null);
                          }}
                          style={styles.boardDeleteBtn}
                        >
                          自動に戻す
                        </button>
                        <button onClick={() => setEditingPeriodKey(null)} style={styles.boardDeleteBtn}>
                          キャンセル
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <button
            onClick={() => setPointsBreakdownOpen(true)}
            style={styles.viewWeeklyBtn}
          >
            <ListTree size={13} />
            週別の内訳を見る
          </button>
        </FoldSection>
      )}


      {filter !== "all" && (stats.byOpponent.length > 0 || stats.byOpponentDeck.length > 0 || stats.byMyDeck.length > 0 || stats.byTournament.length > 0 || stats.byTurnOrder.length > 0 || matchupAnalysis.length > 0 || allOpponentDeckNames.length > 0) && (
        <section style={styles.breakdownSection}>
          {sharedOn && SHARED_TABS.some((k) => sel[k] != null) && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, alignItems: "center", fontSize: 12 }}>
              <span style={{ color: th("#7a6f5d") }}>絞り込み中（タブを移っても引き継ぎます）：</span>
              {SHARED_TABS.filter((k) => sel[k] != null).map((k) => {
                const label = { opponent: "相手", opponentDeck: "相手デッキ", myDeck: "自分デッキ", tournament: "大会", turnOrder: "先手/後手" }[k];
                const val = k === "tournament" ? ((stats.byTournament.find((r) => r.key === sel[k]) || {}).name || sel[k]) : k === "turnOrder" ? (TURN_ORDERS[sel[k]] || {}).label : sel[k];
                return (
                  <button key={k} onClick={() => setSel((o) => ({ ...o, [k]: undefined }))} style={{ ...styles.tab, padding: "3px 10px", fontSize: 11.5 }}>
                    {label}：{val} ×
                  </button>
                );
              })}
            </div>
          )}

          {filter === "opponent" && (
            <>
              <input
                value={opponentSearchQuery}
                onChange={(e) => setOpponentSearchQuery(e.target.value)}
                placeholder="対戦相手の名前で検索"
                style={styles.searchInput}
              />
              <div style={styles.breakdownList}>
                {stats.byOpponent
                  .filter((row) =>
                    opponentSearchQuery.trim()
                      ? row.name.includes(opponentSearchQuery.trim())
                      : true
                  )
                  .map((row) => (
                    <div key={row.name}>
                      <button
                        onClick={() => setFilterValue(filterValue === row.name ? null : row.name)}
                        style={{
                          ...styles.breakdownRow,
                          ...(filterValue === row.name ? styles.breakdownRowActive : {}),
                        }}
                      >
                        <span style={styles.breakdownName}>{row.name}</span>
                        <span style={styles.breakdownMeta}>
                          {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                        </span>
                        <span style={styles.breakdownRate}>{row.rate.toFixed(0)}%</span>
                      </button>
                      {filterValue === row.name && renderRowDetail("opponent", row.name)}
                    </div>
                  ))}
                {stats.byOpponent.filter((row) =>
                  opponentSearchQuery.trim() ? row.name.includes(opponentSearchQuery.trim()) : true
                ).length === 0 && <div style={styles.empty}>該当する対戦相手がいません。</div>}
              </div>
            </>
          )}

          {(filter === "opponentDeck" || filter === "myDeck") && <RowTools t={rowTool} setT={setRowTool} styles={styles} />}
          {filter === "opponentDeck" && (
            <div style={styles.breakdownList}>
              {toolRows(stats.byOpponentDeck, rowTool).map((row) => (
                <div key={row.name}>
                  <button
                    onClick={() => setFilterValue(filterValue === row.name ? null : row.name)}
                    style={{
                      ...styles.breakdownRow,
                      ...(filterValue === row.name ? styles.breakdownRowActive : {}),
                    }}
                  >
                    <span style={styles.breakdownName}>
                      {deckIconMap[row.name] && (
                        <img src={deckIconMap[row.name]} alt="" style={styles.rowDeckIcon} />
                      )}
                      {row.name}
                    </span>
                    <span style={styles.breakdownMeta}>
                      {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                    </span>
                    <span style={styles.breakdownRate}>{row.rate.toFixed(0)}%</span>
                  </button>
                  {filterValue === row.name && renderRowDetail("opponentDeck", row.name)}
                </div>
              ))}
            </div>
          )}

          {filter === "myDeck" && (
            <div style={styles.breakdownList}>
              {toolRows(stats.byMyDeck, rowTool).map((row) => {
                const isOpen = expandedMyDeckRow === row.name;
                const oppRows = myDeckOpponentComparison[row.name] || [];
                return (
                  <div key={row.name}>
                    <button
                      onClick={() => {
                        setExpandedMyDeckRow(isOpen ? null : row.name);
                        setFilterValue(filterValue === row.name ? null : row.name);
                      }}
                      style={{
                        ...styles.breakdownRow,
                        ...(isOpen ? styles.breakdownRowActive : {}),
                      }}
                    >
                      <span style={styles.breakdownName}>
                        {deckIconMap[row.name] && (
                          <img src={deckIconMap[row.name]} alt="" style={styles.rowDeckIcon} />
                        )}
                        {row.name}
                      </span>
                      <span style={styles.breakdownMeta}>
                        {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                      </span>
                      <span style={styles.breakdownRate}>{row.rate.toFixed(0)}%</span>
                    </button>

                    {isOpen && (
                      <div style={styles.myDeckOppList}>
                        {(() => {
                          const l = (matches || []).filter((m) => (m.myDeck || "").trim() === row.name);
                          const turn = { first: calcRecord(l.filter((m) => m.turnOrder === "first")), second: calcRecord(l.filter((m) => m.turnOrder === "second")) };
                          return <div style={{ padding: "2px 4px 6px" }}><TurnSplitLine turn={turn} color={th("#8a7a5c")} /></div>;
                        })()}
                        {oppRows.length === 0 && (
                          <div style={styles.empty}>対戦相手デッキの記録がありません。</div>
                        )}
                        {oppRows.map((o) => {
                          const showDelta =
                            o.delta != null && Math.abs(o.delta) >= OVER_UNDER_THRESHOLD;
                          return (
                            <div key={o.opponentDeck} style={styles.myDeckOppRow}>
                              <span style={styles.myDeckOppName}>
                                {deckIconMap[o.opponentDeck] && (
                                  <img
                                    src={deckIconMap[o.opponentDeck]}
                                    alt=""
                                    style={styles.rowDeckIcon}
                                  />
                                )}
                                vs {o.opponentDeck}
                              </span>
                              <span style={styles.matchupMeta}>
                                {o.win}勝{o.lose}敗{o.draw ? `${o.draw}分` : ""}
                              </span>
                              <span
                                style={{
                                  ...styles.matchupRate,
                                  color: o.rate >= 50 ? th("#b5432e") : th("#33475b"),
                                }}
                              >
                                {o.rate.toFixed(0)}%
                              </span>
                              {showDelta && (
                                <span
                                  style={{
                                    ...styles.deltaChip,
                                    ...(o.delta > 0
                                      ? styles.deltaChipUp
                                      : styles.deltaChipDown),
                                  }}
                                >
                                  {o.delta > 0 ? "上振れ" : "下振れ"}
                                  {o.delta > 0 ? "+" : ""}
                                  {o.delta.toFixed(0)}%
                                </span>
                              )}
                            </div>
                          );
                        })}
                        {oppRows.some(
                          (o) => o.delta != null && Math.abs(o.delta) >= OVER_UNDER_THRESHOLD
                        ) && (
                          <div style={styles.hintText}>
                            「上振れ／下振れ」は、このデッキを実際に使った対戦の勝率と、デッキ相性欄の相性データ（自分・相手どちらが使った時も含む）の勝率を比べた差です。
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {filter === "tournament" && (
            <>
              <input
                value={searchTournamentName}
                onChange={(e) => setSearchTournamentName(e.target.value)}
                placeholder="大会名で検索"
                style={styles.searchInput}
              />
              {(rankOptions.length > 0 || deckOptionsForSearch.length > 0) && (
                <div style={styles.searchRow}>
                  {rankOptions.length > 0 && (
                    <select
                      value={searchRank}
                      onChange={(e) => setSearchRank(e.target.value)}
                      style={styles.searchSelect}
                    >
                      <option value="">順位で絞り込み</option>
                      {rankOptions.map((r) => (
                        <option key={r} value={r}>
                          {r}位
                        </option>
                      ))}
                    </select>
                  )}
                  {deckOptionsForSearch.length > 0 && (
                    <select
                      value={searchDeck}
                      onChange={(e) => setSearchDeck(e.target.value)}
                      style={styles.searchSelect}
                    >
                      <option value="">デッキで絞り込み</option>
                      {deckOptionsForSearch.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              <div style={styles.breakdownList}>
                {filteredTournamentRows.map((row) => {
                  const entries = tournamentPoints.filter(
                    (p) => p.tournament === row.name && p.date === row.date
                  );
                  const bestRank = entries
                    .filter((e) => e.rank != null)
                    .sort((a, b) => a.rank - b.rank)[0];
                  const isOpen = filterValue === row.key;
                  const rowMatches = isOpen
                    ? matches.filter(
                        (m) => tournamentSessionKey(m.tournament, toDateInputValue(m.date)) === row.key
                      )
                    : [];
                  return (
                    <div key={row.key}>
                      <button
                        onClick={() => setFilterValue(isOpen ? null : row.key)}
                        style={{
                          ...styles.breakdownRow,
                          ...(isOpen ? styles.breakdownRowActive : {}),
                        }}
                      >
                        <span style={styles.breakdownName}>
                          {row.name}
                          <span style={styles.breakdownDateTag}>
                            {row.date.slice(5).replace("-", "/")}
                          </span>
                        </span>
                        {bestRank && (
                          <span style={styles.rankBadge}>{bestRank.rank}位</span>
                        )}
                        {(tournamentPhotos[row.key] || []).length > 0 && (
                          <span style={styles.photoBadge}>
                            <Camera size={10} />
                            {tournamentPhotos[row.key].length}
                          </span>
                        )}
                        <span style={styles.breakdownMeta}>
                          {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                        </span>
                        <span style={styles.breakdownRate}>{row.rate.toFixed(0)}%</span>
                      </button>

                      {isOpen && (
                        <div style={styles.tournamentDetailBox}>
                          <button
                            onClick={() => openAddToTournament(row)}
                            style={styles.addMatchToTournamentBtn}
                          >
                            <Plus size={13} />
                            この大会に対戦を追加
                          </button>

                          {editingTournamentDateKey === row.key ? (
                            <div style={styles.tournamentDateEditRow}>
                              <input
                                type="date"
                                value={tournamentDateDraft}
                                onChange={(e) => setTournamentDateDraft(e.target.value)}
                                style={styles.inputSmall}
                              />
                              <button
                                onClick={() => {
                                  changeTournamentDate(row, tournamentDateDraft);
                                  setEditingTournamentDateKey(null);
                                }}
                                style={styles.dateConfirmBtn}
                              >
                                変更する
                              </button>
                              <button
                                onClick={() => setEditingTournamentDateKey(null)}
                                style={styles.boardDeleteBtn}
                              >
                                キャンセル
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingTournamentDateKey(row.key);
                                setTournamentDateDraft(row.date);
                              }}
                              style={styles.addMatchToTournamentBtn}
                            >
                              <CalendarIcon size={13} />
                              この大会の日付をまとめて変更
                            </button>
                          )}

                          {(() => {
                            const pointsEntry = tournamentPoints.find(
                              (p) => p.tournament === row.name && p.date === row.date
                            );
                            const isEditingPoints = editingTournamentPointsKey === row.key;
                            if (isEditingPoints) {
                              return (
                                <div style={styles.tournamentPointsEditBox}>
                                  <div style={styles.pointsRankRow}>
                                    <div style={{ flex: 1 }}>
                                      <label style={styles.fieldLabel}>獲得ポイント</label>
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        value={pointsEditDraft}
                                        onChange={(e) => {
                                          setPointsEditDraft(e.target.value);
                                          setPointsAutoEdit(false);
                                        }}
                                        placeholder="例：12"
                                        style={styles.input}
                                      />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                      <label style={styles.fieldLabel}>順位</label>
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        value={rankEditDraft}
                                        onChange={(e) => {
                                          setRankEditDraft(e.target.value);
                                          applyAutoPointsEdit(participantsEditDraft, e.target.value);
                                        }}
                                        placeholder="例：1"
                                        style={styles.input}
                                      />
                                    </div>
                                  </div>
                                  <label style={styles.fieldLabel}>
                                    参加人数（順位と合わせて入力するとポイントを自動計算します）
                                  </label>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    value={participantsEditDraft}
                                    onChange={(e) => {
                                      setParticipantsEditDraft(e.target.value);
                                      applyAutoPointsEdit(e.target.value, rankEditDraft);
                                    }}
                                    placeholder="例：128"
                                    style={styles.input}
                                  />
                                  <label style={styles.checkboxRow}>
                                    <input
                                      type="checkbox"
                                      checked={judgeBonusEdit}
                                      onChange={(e) => {
                                        setJudgeBonusEdit(e.target.checked);
                                        applyAutoPointsEdit(
                                          participantsEditDraft,
                                          rankEditDraft,
                                          e.target.checked
                                        );
                                      }}
                                    />
                                    ジャッジボーナスあり（倍率×{JUDGE_BONUS_RATE}）
                                  </label>
                                  {(() => {
                                    const auto = calcTournamentPoints(
                                      participantsEditDraft,
                                      rankEditDraft,
                                      judgeBonusEdit
                                    );
                                    const desc = describeAutoPoints(auto);
                                    if (!desc) return null;
                                    const canApply =
                                      auto && auto.ok && String(auto.points) !== String(pointsEditDraft);
                                    return (
                                      <div style={styles.autoPointsBox}>
                                        <span style={styles.autoPointsText}>{desc}</span>
                                        {canApply && (
                                          <button
                                            onClick={() => {
                                              setPointsEditDraft(String(auto.points));
                                              setPointsAutoEdit(true);
                                            }}
                                            style={styles.autoPointsBtn}
                                          >
                                            この値にする
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })()}
                                  <label style={styles.checkboxRow}>
                                    <input
                                      type="checkbox"
                                      checked={alwaysReflectEditDraft}
                                      onChange={(e) => setAlwaysReflectEditDraft(e.target.checked)}
                                    />
                                    週2枠に含めず、必ず合計ポイントに反映する
                                  </label>
                                  <label style={styles.checkboxRow}>
                                    優勝プロモの獲得枚数
                                    <input
                                      type="number"
                                      min="0"
                                      inputMode="numeric"
                                      value={winnerPromoEditDraft}
                                      onChange={(e) => setWinnerPromoEditDraft(e.target.value)}
                                      placeholder="自動"
                                      style={styles.promoCountInput}
                                    />
                                    枚
                                  </label>
                                  <label style={styles.checkboxRow}>
                                    ベスト8プロモの獲得枚数
                                    <input
                                      type="number"
                                      min="0"
                                      inputMode="numeric"
                                      value={best8PromoEditDraft}
                                      onChange={(e) => setBest8PromoEditDraft(e.target.value)}
                                      placeholder="自動"
                                      style={styles.promoCountInput}
                                    />
                                    枚
                                  </label>
                                  <div style={styles.hintText}>
                                    空欄の場合は自動で数えます（1位なら優勝プロモ1枚、121pt以上かつ8位以内ならベスト8プロモ1枚）。
                                  </div>
                                  <div style={styles.tournamentDateEditRow}>
                                    <button
                                      onClick={() => {
                                        savePoints(
                                          row.name,
                                          row.date,
                                          pointsEditDraft,
                                          rankEditDraft,
                                          pointsEntry?.deck,
                                          alwaysReflectEditDraft,
                                          winnerPromoEditDraft,
                                          best8PromoEditDraft,
                                          participantsEditDraft,
                                          judgeBonusEdit
                                        );
                                        setEditingTournamentPointsKey(null);
                                      }}
                                      style={styles.dateConfirmBtn}
                                    >
                                      保存する
                                    </button>
                                    <button
                                      onClick={() => setEditingTournamentPointsKey(null)}
                                      style={styles.boardDeleteBtn}
                                    >
                                      キャンセル
                                    </button>
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <button
                                onClick={() => {
                                  setEditingTournamentPointsKey(row.key);
                                  setPointsEditDraft(
                                    pointsEntry ? String(pointsEntry.points) : ""
                                  );
                                  setRankEditDraft(
                                    pointsEntry && pointsEntry.rank != null
                                      ? String(pointsEntry.rank)
                                      : ""
                                  );
                                  setParticipantsEditDraft(
                                    pointsEntry && pointsEntry.participants != null
                                      ? String(pointsEntry.participants)
                                      : ""
                                  );
                                  setPointsAutoEdit(false);
                                  setJudgeBonusEdit(
                                    pointsEntry && pointsEntry.judgeBonus != null
                                      ? !!pointsEntry.judgeBonus
                                      : true
                                  );
                                  setAlwaysReflectEditDraft(!!pointsEntry?.alwaysReflect);
                                  setWinnerPromoEditDraft(promoInitial(pointsEntry, "winner"));
                                  setBest8PromoEditDraft(promoInitial(pointsEntry, "best8"));
                                }}
                                style={styles.addMatchToTournamentBtn}
                              >
                                <Pencil size={13} />
                                {pointsEntry
                                  ? `ポイント・順位を編集（${pointsEntry.points}pt${
                                      pointsEntry.rank != null ? `・${pointsEntry.rank}位` : ""
                                    }${
                                      pointsEntry.participants != null
                                        ? `・${pointsEntry.participants}人`
                                        : ""
                                    }${pointsEntry.alwaysReflect ? "・週2枠外" : ""}）`
                                  : "ポイント・順位を記録する"}
                              </button>
                            );
                          })()}

                          {rowMatches.length > 0 && (
                            <button
                              onClick={async () => {
                                const e = tournamentPoints.find((p) => p.tournament === row.name && p.date === row.date);
                                noteSaved((await copyText(resultText(row, rowMatches, e))) ? "結果の文をコピーしました" : "コピーできませんでした");
                              }}
                              style={styles.addMatchToTournamentBtn}
                            >
                              <ListTree size={13} />
                              結果を文でコピー（XやLINEに貼る用）
                            </button>
                          )}

                          {rowMatches.length > 0 && (
                            <ul style={styles.list}>
                              {rowMatches.map((m) => (
                                <li key={m.id} style={styles.row}>
                                  <span
                                    style={{
                                      ...styles.resultBadge,
                                      color: rCol(m.result),
                                      background: rBg(m.result),
                                    }}
                                  >
                                    {RESULTS[m.result].short}
                                  </span>
                                  <div style={styles.rowBody}>
                                    <div style={styles.rowTop}>
                                      <RowHead m={m} icon={deckIconMap[m.opponentDeck]} styles={styles} turn={m.turnOrder ? TURN_ORDERS[m.turnOrder].label : ""} />
                                      {m.myDeck && (
                                        <span style={styles.rowDeckMine}>
                                          {deckIconMap[m.myDeck] && (
                                            <img
                                              src={deckIconMap[m.myDeck]}
                                              alt=""
                                              style={styles.rowDeckIcon}
                                            />
                                          )}
                                          自分: {m.myDeck}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div style={styles.rowActions}>
                                    <button
                                      onClick={() => openEdit(m)}
                                      aria-label="編集"
                                      style={styles.editBtn}
                                    >
                                      <Pencil size={14} strokeWidth={2} />
                                    </button>
                                    <button
                                      onClick={() => setConfirmDeleteId(m.id)}
                                      aria-label="削除"
                                      style={styles.deleteBtn}
                                    >
                                      <Trash2 size={15} strokeWidth={2} />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}

                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredTournamentRows.length === 0 && (
                  <div style={styles.empty}>条件に合う大会がありません。</div>
                )}
              </div>
            </>
          )}

          {filter === "photos" && (
            <div style={styles.breakdownList}>
              {stats.byTournament.map((row) => (
                <div key={row.key} style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    {row.name}
                    <span style={styles.breakdownDateTag}>{row.date.slice(5).replace("-", "/")}</span>
                  </div>
                  {renderGallery(row.key)}
                </div>
              ))}
            </div>
          )}

          {filter === "turnOrder" && (
            <div style={styles.breakdownList}>
              {stats.byTurnOrder.map((row) => (
                <button
                  key={row.key}
                  onClick={() => setFilterValue(filterValue === row.key ? null : row.key)}
                  style={{
                    ...styles.breakdownRow,
                    ...(filterValue === row.key ? styles.breakdownRowActive : {}),
                  }}
                >
                  <span style={styles.breakdownName}>{row.name}</span>
                  <span style={styles.breakdownMeta}>
                    {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                  </span>
                  <span style={styles.breakdownRate}>{row.rate.toFixed(0)}%</span>
                </button>
              ))}
            </div>
          )}

          {filter === "turnOrder" && <TurnByDeck matches={matchesBy("turnOrder")} colors={{ sub: th("#8a7a5c"), line: th("#d9cfb8"), bg: th("#fdfaf4"), strong: thA() }} />}

          {filter === "matchup" && (() => {
            const activeMatchupDeck =
              filteredMatchupAnalysis.find((d) => d.myDeck === selectedMatchupDeck) ||
              filteredMatchupAnalysis[0] ||
              null;
            return (
              <div style={styles.matchupList}>
                <input
                  value={matchupSearchQuery}
                  onChange={(e) => setMatchupSearchQuery(e.target.value)}
                  placeholder="デッキ名で検索（自分・相手どちらも）"
                  style={styles.searchInput}
                />
                {filteredMatchupAnalysis.length === 0 && (
                  <div style={styles.empty}>該当するデッキがありません。</div>
                )}
                {filteredMatchupAnalysis.length > 0 && (
                  <div style={styles.matchupDeckTabRow}>
                    {filteredMatchupAnalysis.map((deck) => (
                      <button
                        key={deck.myDeck}
                        onClick={() => setSelectedMatchupDeck(deck.myDeck)}
                        style={
                          activeMatchupDeck?.myDeck === deck.myDeck
                            ? styles.matchupDeckTabActive
                            : styles.matchupDeckTab
                        }
                      >
                        {deckIconMap[deck.myDeck] && (
                          <img
                            src={deckIconMap[deck.myDeck]}
                            alt=""
                            style={styles.rowDeckIcon}
                          />
                        )}
                        {deck.myDeck}
                      </button>
                    ))}
                  </div>
                )}

                {activeMatchupDeck && (
                  <div style={styles.matchupCard}>
                    <div style={styles.matchupCardHeader}>
                      <span style={styles.matchupDeckName}>
                        {deckIconMap[activeMatchupDeck.myDeck] && (
                          <img
                            src={deckIconMap[activeMatchupDeck.myDeck]}
                            alt=""
                            style={styles.rowDeckIcon}
                          />
                        )}
                        {activeMatchupDeck.myDeck}
                      </span>
                      <span style={styles.matchupCardRate}>
                        総合 {activeMatchupDeck.rate.toFixed(0)}%
                      </span>
                    </div>
                    <SortPick value={matchupSort} onChange={setMatchupSort} styles={styles} />
                    {sortRows(activeMatchupDeck.rows, matchupSort).map((row) => {
                      const pairKey = `${activeMatchupDeck.myDeck}__${row.opponentDeck}`;
                      const isOpen = expandedMatchupKey === pairKey;
                      const pairMatches = isOpen
                        ? (matches || [])
                            .filter((m) => {
                              const my = (m.myDeck || "").trim();
                              const opp = (m.opponentDeck || "").trim();
                              return (
                                (my === activeMatchupDeck.myDeck && opp === row.opponentDeck) ||
                                (my === row.opponentDeck && opp === activeMatchupDeck.myDeck)
                              );
                            })
                            .sort((a, b) => new Date(b.date) - new Date(a.date))
                        : [];
                      return (
                        <div key={row.opponentDeck}>
                          <button
                            onClick={() => setExpandedMatchupKey(isOpen ? null : pairKey)}
                            style={row.total < 3 ? { ...styles.matchupRowBtn, opacity: 0.6 } : styles.matchupRowBtn}
                          >
                            <span style={styles.matchupOpponent}>
                              {deckIconMap[row.opponentDeck] && (
                                <img
                                  src={deckIconMap[row.opponentDeck]}
                                  alt=""
                                  style={styles.rowDeckIcon}
                                />
                              )}
                              vs {row.opponentDeck}
                            </span>
                            <span style={styles.matchupMeta}>
                              {row.win}勝{row.lose}敗{row.draw ? `${row.draw}分` : ""}
                            </span>
                            <span
                              style={{
                                ...styles.matchupRate,
                                color: row.rate >= 50 ? th("#b5432e") : th("#33475b"),
                              }}
                            >
                              {row.rate.toFixed(0)}%
                            </span>
                          </button>

                          {isOpen && (
                            <ul style={styles.list}>
                              {pairMatches.map((m) => (
                                <li key={m.id} style={styles.row}>
                                  <span
                                    style={{
                                      ...styles.resultBadge,
                                      color: rCol(m.result),
                                      background: rBg(m.result),
                                    }}
                                  >
                                    {RESULTS[m.result].short}
                                  </span>
                                  <div style={styles.rowBody}>
                                    <div style={styles.rowTop}>
                                      <span style={styles.rowOpponent}>
                                        {m.opponent || (
                                          <span style={styles.rowOpponentBlank}>
                                            対戦相手未記入
                                          </span>
                                        )}
                                      </span>
                                      <span style={styles.rowDeck}>
                                        自分:{m.myDeck} 相手:{m.opponentDeck}
                                      </span>
                                    </div>
                                    <div style={styles.rowBottom}>
                                      <span>{formatDate(m.date, m.round)}</span>
                                      {m.tournament && (
                                        <span style={styles.rowTournament}>・{m.tournament}</span>
                                      )}
                                    </div>
                                  </div>
                                  <div style={styles.rowActions}>
                                    <button
                                      onClick={() => openEdit(m)}
                                      aria-label="編集"
                                      style={styles.editBtn}
                                    >
                                      <Pencil size={14} strokeWidth={2} />
                                    </button>
                                    <button
                                      onClick={() => setConfirmDeleteId(m.id)}
                                      aria-label="削除"
                                      style={styles.deleteBtn}
                                    >
                                      <Trash2 size={15} strokeWidth={2} />
                                    </button>
                                  </div>
                                </li>
                              ))}
                              {pairMatches.length === 0 && (
                                <div style={styles.empty}>該当する記録がありません。</div>
                              )}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                    {activeMatchupDeck.rows.some(
                      (r) => r.firstRate != null || r.secondRate != null
                    ) && (
                      <div style={styles.matchupTurnList}>
                        {activeMatchupDeck.rows
                          .filter((r) => r.firstRate != null || r.secondRate != null)
                          .map((row) => (
                            <div key={`turn-${row.opponentDeck}`} style={styles.matchupTurnRow}>
                              <span style={styles.matchupTurnLabel}>vs {row.opponentDeck}</span>
                              <span style={styles.matchupTurnValue}>
                                先手{row.firstRate != null ? <RateN rate={row.firstRate} n={row.firstN} /> : "―"}
                                　後手
                                {row.secondRate != null ? <RateN rate={row.secondRate} n={row.secondN} /> : "―"}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
                {matchupAnalysis.length > 0 && (
                  <button onClick={downloadMatchupCSV} style={styles.viewWeeklyBtn}>
                    <Download size={13} />
                    相性データを表として保存（CSV）
                  </button>
                )}
              </div>
            );
          })()}

          {filter === "counter" && (
            <div style={styles.matchupList}>
              {counterDeckSuggestions.length > 0 && (
                <div style={styles.recoList}>
                  {counterDeckSuggestions.map((s, i) => (
                    <div key={s.myDeck} style={styles.counterDeckCard}>
                      <div style={styles.recoRow}>
                        <span style={styles.recoRank}>{i + 1}</span>
                        <span style={styles.recoDeckName}>
                          {deckIconMap[s.myDeck] && (
                            <img src={deckIconMap[s.myDeck]} alt="" style={styles.rowDeckIcon} />
                          )}
                          {s.myDeck}
                        </span>
                        <span style={styles.recoRate}>{s.avgRate.toFixed(0)}%</span>
                      </div>
                      <div style={styles.counterDeckDetail}>
                        {s.perOpponent.map((p) => (
                          <span key={p.opponentDeck} style={styles.counterDeckDetailChip}>
                            vs {p.opponentDeck} {p.rate.toFixed(0)}%
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={styles.recoNote}>
                対戦相手のデッキを選ぶと（複数選択可）、その組み合わせに対して勝ちやすい自分のデッキを3つ提案します。
              </div>
              <div style={styles.chipRow}>
                {allOpponentDeckNames.map((d) => (
                  <button
                    key={d}
                    onClick={() => toggleCounterSearchOpponent(d)}
                    style={{
                      ...styles.chip,
                      ...(counterSearchOpponents.includes(d) ? styles.chipActive : {}),
                    }}
                  >
                    {deckIconMap[d] && (
                      <img src={deckIconMap[d]} alt="" style={styles.rowDeckIcon} />
                    )}
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {filter === "all" && <WhySection matches={matches} styles={styles} icon={Target} open={!!folds.why} onToggle={() => toggleFold("why")} hintColor={thA()} bar={rCol("lose")} />}

      {filter === "all" && <KeyCardStatsSection styles={styles} matches={matches} fold={{ open: !!folds.keycard, onToggle: () => toggleFold("keycard"), hintColor: thA() }} />}

      </>
      )}

      {screen === "home" && (
      <>
      {/* Match log */}
      <section style={styles.logSection}>
        <div style={styles.logHeader}>
          <span style={styles.logTitle}>
            記録
            {filterValue ? `（${filterValue}）` : ""}
          </span>
          <span style={{ ...styles.logCount, marginLeft: 8 }}>{searchedMatches.length}件</span>
          {matches.length > 0 && (
            <BulkFix
              data={{ matches, points: tournamentPoints, photos: tournamentPhotos }}
              board={activeBoardId}
              names={{ myDeck: suggestMyDeckNames, opponentDeck: suggestOpponentDeckNames, tournament: suggestTournamentNames }}
              canon={canonicalDeckName}
              onSave={(r) => {
                persist(r.matches);
                if (r.points !== tournamentPoints) persistPoints(r.points);
                if (r.photos !== tournamentPhotos) persistPhotos(r.photos);
              }}
              styles={styles}
              colors={{ text: th("#2b2620"), sub: th("#8a7a5c"), line: th("#ece5d2") }}
            />
          )}
        </div>
        <QuickPickBar q={quick} setQ={setQuick} matches={matches} styles={styles} />

        <input
          value={opponentSearchQuery}
          onChange={(e) => setOpponentSearchQuery(e.target.value)}
          placeholder="デッキ・相手・大会・メモで検索"
          style={styles.opponentSearchInput}
        />
        {/* 案31：検索の字をひと押しで消す */}
        {opponentSearchQuery && (
          <div style={{ position: "relative", height: 0 }}>
            <button onClick={() => setOpponentSearchQuery("")} aria-label="検索の字を消す" style={{ position: "absolute", right: 2, bottom: 10, width: 42, height: 40, display: "flex", alignItems: "center", justifyContent: "center", border: "none", background: "transparent", color: th("#8a7a5c"), cursor: "pointer" }}>
              <X size={17} />
            </button>
          </div>
        )}

        {searchedMatches.length === 0 ? (
          <div style={styles.empty}>
            {opponentSearchQuery.trim() || quick.result || quick.turn || quick.deck
              ? "該当する記録がありません。"
              : "まだ記録がありません。右下の＋から対戦結果を追加してください。"}
          </div>
        ) : (
          <ul style={styles.list}>
            {/* ふだんは2行だけ。押すと、すぐ下にくわしい中身と 編集・削除（2026-12-24 画面の整理） */}
            {byDay(searchedMatches).slice(0, logShow).map((m, i, rows) => {
              const on = openRow === m.id;
              const hasList = m.myDeckList && Array.isArray(m.myDeckList.cards) && m.myDeckList.cards.length > 0;
              const cardsN = Array.isArray(m.keyCards) ? m.keyCards : [];
              const sub = [m.opponentDeck ? m.opponent : "", m.turnOrder ? TURN_ORDERS[m.turnOrder].label : "", formatDate(m.date, m.round), m.tournament].filter(Boolean).join("・");
              return (
              <React.Fragment key={m.id}>
              <DayHead m={m} prev={rows[i - 1]} all={matches} color={th("#8a7a5c")} first={!i} />
              <li style={{ ...styles.row, display: "block", padding: 0 }}>
                <button onClick={() => setOpenRow(on ? null : m.id)} aria-expanded={on} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 54, padding: "9px 12px", border: "none", background: "transparent", color: "inherit", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
                  <span style={{ ...styles.resultBadge, color: rCol(m.result), background: rBg(m.result) }}>{RESULTS[m.result].short}</span>
                  <span style={styles.rowBody}>
                    <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                      <span style={{ ...styles.rowOpponent, flex: 1, minWidth: 0, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {deckIconMap[m.opponentDeck] && <img src={deckIconMap[m.opponentDeck]} alt="" style={{ ...styles.rowDeckIcon, marginRight: 4 }} />}
                        {m.opponentDeck || m.opponent || <span style={styles.rowOpponentBlank}>相手のデッキ未記入</span>}
                      </span>
                      {m.myDeck && <span style={{ flexShrink: 0, maxWidth: "42%", fontSize: 11, color: th("#8a7a5c"), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>自分 {m.myDeck}</span>}
                    </span>
                    <span style={{ ...styles.rowBottom, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span>
                  </span>
                  {on ? <ChevronDown size={15} color={th("#a89c80")} style={{ flexShrink: 0 }} /> : <ChevronRight size={15} color={th("#a89c80")} style={{ flexShrink: 0 }} />}
                </button>
                {on && (
                  <div style={{ padding: "0 12px 12px 50px", fontSize: 12.5, lineHeight: 1.7, color: th("#5c5240") }}>
                    <div>対戦相手：{m.opponent || "未記入"}</div>
                    {m.myDeck && <div>自分のデッキ：{m.myDeck}</div>}
                    {m.tournament && <div>大会：{m.tournament}</div>}
                    {cardsN.length > 0 && <div>相手が使ったカード：{cardsN.join("、")}</div>}
                    {m.note && <div style={{ whiteSpace: "pre-wrap" }}>メモ：{m.note}</div>}
                    {hasList && <DeckListView list={m.myDeckList.cards} title={m.myDeckList.name} label={`使ったリスト：${m.myDeckList.name}`} />}
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      <button onClick={() => openEdit(m)} style={{ ...styles.chip, display: "inline-flex", alignItems: "center", gap: 5, minHeight: 36, padding: "0 14px" }}><Pencil size={14} />編集</button>
                      <button onClick={() => setConfirmDeleteId(m.id)} style={{ ...styles.chip, display: "inline-flex", alignItems: "center", gap: 5, minHeight: 36, padding: "0 14px" }}><Trash2 size={14} />削除</button>
                    </div>
                  </div>
                )}
              </li>
              </React.Fragment>
              );
            })}
            {searchedMatches.length > logShow && (
              <li>
                <button onClick={() => setLogShow((v) => v + 50)} style={styles.viewWeeklyBtn}>さらに表示（残り{searchedMatches.length - logShow}件）</button>
              </li>
            )}
          </ul>
        )}
      </section>

      </>
      )}

      {error && <div style={styles.errorBanner}>{error}</div>}

      {backupMessage && screen !== "settings" && (
        <div
          style={{
            position: "fixed",
            top: 12,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 120,
            padding: "9px 18px",
            borderRadius: 20,
            background: "rgba(30,26,20,0.92)",
            color: "#fff",
            fontSize: 13,
            fontWeight: 700,
            maxWidth: "90vw",
            textAlign: "center",
          }}
        >
          {backupMessage}
        </div>
      )}

      {/* Bottom tab bar */}
      <nav style={styles.tabBar} aria-label="画面の切り替え">
        <div style={styles.tabBarInner}>
          {[
            ["home", "ホーム", Home],
            ["calendar", "カレンダー", CalendarIcon],
            ["analysis", "分析", TrendingUp],
            ["deck", "デッキ", Layers],
            // ポイント計算（とサイコロ）：デッキと設定の間（2026-12-21 のユーザー指示）
            ["points", "ポイント", Trophy],
            ["settings", "設定", SettingsIcon],
          ].filter(([key]) => key !== "deck" || deckOk).map(([key, label, Icon]) => {
            const on = screen === key;
            return (
            <button
              key={key}
              onClick={() => goTab(key)}
              style={on ? styles.tabBarBtnActive : styles.tabBarBtn}
              aria-label={label}
              aria-current={on ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={on ? 2.4 : 1.8} />
              <span style={styles.tabBarLabel}>{label}</span>
            </button>
            );
          })}
        </div>
      </nav>

      {/* FAB（サイコロ・デッキ・設定の画面では出さない。設定では下の方の説明に重なっていたため） */}
      {screen !== "dice" && screen !== "deck" && screen !== "settings" && screen !== "points" && (
        <button
          onClick={() => {
            setEditingId(null);
            setOpponent("");
            setOpponentDeck("");
            setMyDeck("");
            setNote("");
            setKeyCards([]);
            setMatchDeckList(null);
            setResult("win");
            setTurnOrder(null);
            setBatchMode(false);
            setMatchDate(selectedDate || todayInputValue());
            setPoints("");
            setRank("");
            setParticipants("");
            setPointsAuto(false);
            setJudgeBonus(true);
            setAlwaysReflect(false);
            setWinnerPromoManual("");
            setBest8PromoManual("");
            {
              const lv = readLive();
              if (lv && lv.date === todayInputValue()) {
                setLiveMode(true);
                setLiveRound(lv.round || 1);
                setLiveMore(false);
                setMatchDate(lv.date);
                setTournament(lv.tournament || "");
                setMyDeck(lv.myDeck || "");
                setMatchDeckList(lv.list || null);
              } else {
                if (lv) saveLive(null);
                setLiveMode(false);
              }
            }
            setShowForm(true);
          }}
          style={{ ...styles.fab, transition: "transform .2s ease, opacity .2s ease", ...(fabHidden ? { transform: "translateY(120px)", opacity: 0, pointerEvents: "none" } : null) }}
          aria-label="対戦結果を追加"
        >
          <Plus size={24} color={GAME_THEME ? "#ffffff" : th("#fdfaf4")} strokeWidth={2.4} />
        </button>
      )}
      {/* 自己対戦の画面（どの画面からでも開ける）と、動いている間の小さな印。対戦の画面（上に重なる）では隠れる */}
      {trainOk && !trainOpen && <SelfNowChip onOpen={() => setTrainOpen(true)} />}
      {/* CSシミュレーター：入口はデッキの「CPUに教える」 */}
      {plansOpen && ownerOk && <React.Suspense fallback={null}><DeckPlansLazy onClose={() => setPlansOpen(false)} /></React.Suspense>}
      {csOpen && trainOk && (
        <React.Suspense fallback={null}>
          <CsSimLazy onClose={() => setCsOpen(false)} myLists={deckLists} profiles={deckProfiles} metaShares={externalMetaShares} />
        </React.Suspense>
      )}
      {trainOpen && trainOk && (
        <React.Suspense fallback={null}>
          <TrainScreenLazy onClose={() => setTrainOpen(false)} />
        </React.Suspense>
      )}
      {memoOpen && (
        <React.Suspense fallback={null}>
          <MemoImportLazy
            start={memoOpen}
            boardName={boards.length > 1 ? (boards.find((b) => b.id === activeBoardId) || {}).name || "" : ""}
            onClose={() => setMemoOpen("")}
            styles={styles}
            th={th}
            matches={matches}
            profiles={deckProfiles}
            carried={carriedSuggestions}
            points={tournamentPoints}
            calcPoints={calcTournamentPoints}
            geminiKey={geminiApiKey}
            boardId={activeBoardId}
            onSave={saveMemoImport}
            onUndo={undoMemoImport}
            onPoints={persistPoints}
            links={links}
          />
        </React.Suspense>
      )}
      {tierNote && (
        <div role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 150, zIndex: 42, padding: "8px 16px", borderRadius: 20, background: th("#2b2620"), color: th("#fdfaf4"), fontSize: 13, fontWeight: 700, boxShadow: "0 4px 12px rgba(0,0,0,.25)", pointerEvents: "none", maxWidth: "90vw", textAlign: "center" }}>
          {tierNote}
        </div>
      )}
      {savedNote && (
        <div role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 150, zIndex: 42, padding: "8px 16px", borderRadius: 20, background: th("#2b2620"), color: th("#fdfaf4"), fontSize: 13, fontWeight: 700, boxShadow: "0 4px 12px rgba(0,0,0,.25)", pointerEvents: "none", whiteSpace: "nowrap" }}>
          ✓ {savedNote}
        </div>
      )}

      <UndoToast
        item={undoDel && undoDel.board === activeBoardId ? undoDel : null}
        onEnd={() => setUndoDel(null)}
        onUndo={() => {
          const back = matches.filter((m) => m.id !== undoDel.m.id);
          back.splice(undoDel.at, 0, undoDel.m);
          persist(back);
          setUndoDel(null);
        }}
      />

      {/* Add form modal */}
      {showForm && (
        <PageBox P={palette()} z={50} title={editingId ? "対戦を編集" : batchMode ? "大会の結果をまとめて記録" : liveMode ? `大会中・${liveRound}回戦` : "対戦を記録"} onBack={closeForm} maxW={560} bodyId="dmlog-add-modal">

            {!editingId && (
              <div style={styles.modeToggleRow}>
                <button
                  onClick={() => setBatchMode(false)}
                  style={!batchMode ? styles.modeTabActive : styles.modeTab}
                >
                  1件ずつ
                </button>
                <button
                  onClick={() => setBatchMode(true)}
                  style={batchMode ? styles.modeTabActive : styles.modeTab}
                >
                  大会をまとめて
                </button>
              </div>
            )}
            {!editingId && (
              <button onClick={() => { setShowForm(false); setMemoOpen("memo"); }} style={{ ...styles.photoUploadBtn, width: "100%", boxSizing: "border-box", minHeight: 44, margin: "0 0 12px", fontFamily: "inherit" }}>
                <ClipboardPaste size={16} />
                メモの文を貼って、まとめて入れる
              </button>
            )}

            {!editingId && (
              <DraftBar
                styles={styles}
                color={th("#8a7a5c")}
                onUse={(d) => {
                  setBatchMode(!!d.batchMode);
                  setMatchDate(d.matchDate || todayInputValue());
                  setTournament(d.tournament || "");
                  setOpponent(d.opponent || "");
                  setOpponentDeck(d.opponentDeck || "");
                  setMyDeck(d.myDeck || "");
                  setNote(d.note || "");
                  setKeyCards(d.keyCards || []);
                  setResult(d.result || "win");
                  setTurnOrder(d.turnOrder || null);
                  setMatchDeckList(d.list || null);
                  if (d.batchMode && d.batchRounds) setBatchRounds(d.batchRounds);
                }}
              />
            )}

            {!editingId && !batchMode && (
              <div style={{ ...styles.backupCard, padding: "10px 12px", marginBottom: 12 }}>
                <label style={{ ...styles.checkboxRow, margin: 0, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={liveMode}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setLiveMode(on);
                      setLiveMore(false);
                      if (on) {
                        // 今日すでにこの大会の記録があれば、その次の回戦から
                        const done = (matches || []).filter((m) => toDateInputValue(m.date) === matchDate && (m.tournament || "").trim() === tournament.trim()).length;
                        setLiveRound(done + 1);
                        saveLive({ date: matchDate, tournament: tournament.trim(), myDeck, round: done + 1, list: matchDeckList || null });
                      } else saveLive(null);
                    }}
                  />
                  大会中モード（続けて記録する）
                </label>
                <div style={{ ...styles.hintText, marginTop: 4 }}>
                  {liveMode
                    ? "記録しても画面を閉じず、次の回戦をすぐ入れられます。大会名・デッキは引き継ぎます。"
                    : "大会名とデッキを1回入れたら、あとは相手デッキ・勝敗・先後だけで続けて記録できます。"}
                </div>
                {liveMode && (() => {
                  const today = (matches || [])
                    .filter((m) => toDateInputValue(m.date) === matchDate && (m.tournament || "").trim() === tournament.trim())
                    .sort((x, y) => (x.round || 0) - (y.round || 0) || (x.date < y.date ? -1 : 1));
                  if (today.length === 0) return null;
                  const w = today.filter((m) => m.result === "win").length, l = today.filter((m) => m.result === "lose").length;
                  return (
                    <div style={{ marginTop: 8, fontSize: 12.5 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>ここまで {w}勝{l}敗</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {today.map((m, k) => (
                          <span key={m.id} style={{ ...styles.chip, cursor: "default", borderColor: rCol(m.result), color: rCol(m.result) }}>
                            {m.round || k + 1}. {m.result === "win" ? "○" : m.result === "lose" ? "●" : "△"} {m.opponentDeck || "相手不明"}
                          </span>
                        ))}
                      </div>
                      <button
                        onClick={() => { saveLive(null); setLiveMode(false); setShowForm(false); noteSaved(`大会の記録を終えました（${w}勝${l}敗）`); }}
                        style={{ ...styles.backupBannerBtn, marginTop: 8 }}
                      >
                        大会を終える
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}

            {!editingId && (
              <SameAsLast
                matches={matches}
                tournament={tournament}
                myDeck={myDeck}
                styles={styles}
                onUse={(m) => {
                  setTournament((m.tournament || "").trim());
                  setMyDeck((m.myDeck || "").trim());
                  if (m.myDeckList) setMatchDeckList(m.myDeckList);
                }}
              />
            )}
            <label style={styles.fieldLabel}>日付</label>
            <input
              type="date"
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
              style={styles.input}
            />

            <label style={styles.fieldLabel}>大会名（任意）</label>
            <input
              value={tournament}
              onChange={(e) => setTournament(e.target.value)}
              placeholder="例：8月度チャンピオンシップ"
              style={styles.input}
            />
            {recentTournaments.length > 0 && (
              <div style={styles.chipRow}>
                {recentTournaments.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTournament(t)}
                    style={{
                      ...styles.chip,
                      ...(tournament === t ? styles.chipActive : {}),
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            {/* 大会中モードでは回戦ごとの入力を短くするため、ポイント・順位の欄は出さない（大会別からあとで入れる） */}
            {!(liveMode && !editingId && !batchMode) && (<>
            {/* 大会名を入れるまではポイント・順位・参加人数の欄を出さない（入力できないので、勝敗の欄を上に出す） */}
            {tournament.trim() && (<>
            <div style={styles.pointsRankRow}>
              <div style={{ flex: 1 }}>
                <label style={styles.fieldLabel}>獲得ポイント（任意）</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={points}
                  onChange={(e) => {
                    setPoints(e.target.value);
                    setPointsAuto(false);
                  }}
                  placeholder="例：12"
                  style={styles.input}
                  disabled={!tournament.trim()}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={styles.fieldLabel}>順位（任意）</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={rank}
                  onChange={(e) => {
                    setRank(e.target.value);
                    applyAutoPointsMain(participants, e.target.value);
                  }}
                  placeholder="例：1"
                  style={styles.input}
                  disabled={!tournament.trim()}
                />
              </div>
            </div>
            <label style={styles.fieldLabel}>
              参加人数（任意・順位と合わせて入力するとポイントを自動計算します）
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={participants}
              onChange={(e) => {
                setParticipants(e.target.value);
                applyAutoPointsMain(e.target.value, rank);
              }}
              placeholder="例：128"
              style={styles.input}
              disabled={!tournament.trim()}
            />
            </>)}
            {tournament.trim() && (
              <label style={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={judgeBonus}
                  onChange={(e) => {
                    setJudgeBonus(e.target.checked);
                    applyAutoPointsMain(participants, rank, e.target.checked);
                  }}
                />
                ジャッジボーナスあり（倍率×{JUDGE_BONUS_RATE}）
              </label>
            )}
            {tournament.trim() &&
              (() => {
                const auto = calcTournamentPoints(participants, rank, judgeBonus);
                const desc = describeAutoPoints(auto);
                if (!desc) return null;
                const canApply = auto && auto.ok && String(auto.points) !== String(points);
                return (
                  <div style={styles.autoPointsBox}>
                    <span style={styles.autoPointsText}>{desc}</span>
                    {canApply && (
                      <button
                        onClick={() => {
                          setPoints(String(auto.points));
                          setPointsAuto(true);
                        }}
                        style={styles.autoPointsBtn}
                      >
                        この値にする
                      </button>
                    )}
                  </div>
                );
              })()}
            {!tournament.trim() && (
              <div style={{ ...styles.hintText, marginBottom: 12 }}>大会名を入力するとポイント・順位を記録できます</div>
            )}
            {tournament.trim() && (
              <>
                <label style={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={alwaysReflect}
                    onChange={(e) => setAlwaysReflect(e.target.checked)}
                  />
                  週2枠に含めず、必ず合計ポイントに反映する
                </label>
                <label style={styles.checkboxRow}>
                  優勝プロモの獲得枚数
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={winnerPromoManual}
                    onChange={(e) => setWinnerPromoManual(e.target.value)}
                    placeholder="自動"
                    style={styles.promoCountInput}
                  />
                  枚
                </label>
                <label style={styles.checkboxRow}>
                  ベスト8プロモの獲得枚数
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={best8PromoManual}
                    onChange={(e) => setBest8PromoManual(e.target.value)}
                    placeholder="自動"
                    style={styles.promoCountInput}
                  />
                  枚
                </label>
                <div style={styles.hintText}>
                  空欄の場合は自動で数えます（1位なら優勝プロモ1枚、121pt以上かつ8位以内ならベスト8プロモ1枚）。
                </div>
              </>
            )}
            </>)}
            {liveMode && !editingId && !batchMode && <div style={{ height: 10 }} />}

            {!batchMode ? (
              <>
                <div style={styles.resultPicker}>
                  {Object.entries(RESULTS).map(([key, val]) => (
                    <button
                      key={key}
                      onClick={() => setResult(key)}
                      style={{
                        ...styles.resultOption,
                        borderColor: rCol(key),
                        background: result === key ? rCol(key) : "transparent",
                        color: result === key ? (GAME_THEME ? "#08122c" : th("#fdfaf4")) : rCol(key),
                      }}
                    >
                      {val.short} {val.label}
                    </button>
                  ))}
                </div>

                <div style={styles.turnPicker}>
                  {Object.entries(TURN_ORDERS).map(([key, val]) => (
                    <button
                      key={key}
                      onClick={() => setTurnOrder(turnOrder === key ? null : key)}
                      style={{
                        ...styles.turnOption,
                        ...(turnOrder === key ? styles.turnOptionActive : {}),
                      }}
                    >
                      {val.short} {val.label}
                    </button>
                  ))}
                </div>

                {(!liveMode || editingId || liveMore) && (<>
                <label style={styles.fieldLabel}>対戦相手（任意）</label>
                <input
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  placeholder="例：たなかさん／未記入でも可"
                  style={styles.input}
                />
                </>)}

                <label style={styles.fieldLabel}>相手のデッキタイプ（任意）</label>
                <input
                  value={opponentDeck}
                  onChange={(e) => setOpponentDeck(e.target.value)}
                  placeholder="例：赤単アグロ"
                  style={styles.input}
                />
                {recentOpponentDecks.length > 0 && (
                  <div style={styles.chipRow}>
                    {recentOpponentDecks.map((d) => (
                      <button
                        key={d}
                        onClick={() => setOpponentDeck(d)}
                        style={{
                          ...styles.chip,
                          ...(opponentDeck === d ? styles.chipActive : {}),
                        }}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}

                <VsNote matches={matches} my={myDeck} opp={opponentDeck} skipId={editingId} color={th("#8a7a5c")} strong={th("#2b2620")} />

                {liveMode && !editingId && !liveMore && myDeck.trim() ? (
                  <div style={{ ...styles.hintText, margin: "4px 0 10px" }}>自分のデッキ：<b>{myDeck}</b></div>
                ) : (<>
                <label style={styles.fieldLabel}>自分の使用デッキ（任意）</label>
                <input
                  value={myDeck}
                  onChange={(e) => setMyDeck(e.target.value)}
                  placeholder="例：青白コントロール"
                  style={styles.input}
                />
                {recentMyDecks.length > 0 && (
                  <div style={styles.chipRow}>
                    {recentMyDecks.map((d) => (
                      <button
                        key={d}
                        onClick={() => setMyDeck(d)}
                        style={{
                          ...styles.chip,
                          ...(myDeck === d ? styles.chipActive : {}),
                        }}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}

                </>)}

                {(!liveMode || editingId || liveMore) && (<>
                {deckOk && (<>
                <label style={styles.fieldLabel}>使ったデッキリスト（任意）</label>
                <MatchDeckListPicker
                  styles={styles}
                  lists={deckLists}
                  value={matchDeckList}
                  onChange={(v) => {
                    setMatchDeckList(v);
                    if (v && !myDeck.trim()) setMyDeck(v.name);
                  }}
                />
                </>)}

                <label style={styles.fieldLabel}>相手が使ったカード（任意・キーカードの集計に使われます）</label>
                <KeyCardInput styles={styles} value={keyCards} onChange={setKeyCards} />

                <label style={styles.fieldLabel}>メモ（任意）</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="一言メモ"
                  style={styles.input}
                />
                </>)}
                {result === "lose" && <WhyChips note={note} setNote={setNote} styles={styles} />}
                {liveMode && !editingId && (
                  <button onClick={() => setLiveMore((v) => !v)} style={{ ...styles.weekNavBtn, width: "auto", padding: "4px 12px", fontSize: 12, margin: "2px 0 10px" }}>
                    {liveMore ? "くわしい欄をとじる" : "くわしく入れる（相手の名前・カード・メモ・デッキ）"}
                  </button>
                )}

                <button onClick={addMatch} style={liveMode && !editingId ? { ...styles.submitBtn, position: "sticky", bottom: 0, zIndex: 2, boxShadow: "0 -8px 14px rgba(0,0,0,.35)" } : styles.submitBtn}>
                  {editingId ? "更新する" : liveMode ? `${liveRound}回戦を記録して次へ` : "記録する"}
                </button>
              </>
            ) : (
              <>
                <label style={styles.fieldLabel}>自分の使用デッキ（任意・全戦共通）</label>
                <input
                  value={myDeck}
                  onChange={(e) => setMyDeck(e.target.value)}
                  placeholder="例：青白コントロール"
                  style={styles.input}
                />
                {recentMyDecks.length > 0 && (
                  <div style={styles.chipRow}>
                    {recentMyDecks.map((d) => (
                      <button
                        key={d}
                        onClick={() => setMyDeck(d)}
                        style={{
                          ...styles.chip,
                          ...(myDeck === d ? styles.chipActive : {}),
                        }}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}

                {deckOk && (<>
                <label style={styles.fieldLabel}>使ったデッキリスト（任意・全戦共通）</label>
                <MatchDeckListPicker
                  styles={styles}
                  lists={deckLists}
                  value={matchDeckList}
                  onChange={(v) => {
                    setMatchDeckList(v);
                    if (v && !myDeck.trim()) setMyDeck(v.name);
                  }}
                />
                </>)}

                <label style={styles.photoUploadBtn}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: "none" }}
                    disabled={ocrLoading}
                  />
                  {ocrLoading ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      読み取り中…
                    </>
                  ) : (
                    <>
                      <Camera size={14} />
                      デッキの写真から読み込む
                    </>
                  )}
                </label>
                {ocrError && <div style={styles.ocrErrorText}>{ocrError}</div>}
                {(tournamentPhotos[tournament.trim() || UNASSIGNED] || []).length > 0 && (
                  <div style={styles.photoSavedNote}>
                    この大会に写真を{tournamentPhotos[tournament.trim() || UNASSIGNED].length}枚保存済み（あとで振り返りタブから確認できます）
                  </div>
                )}

                <label style={styles.photoUploadBtn}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleMemoImageUpload}
                    style={{ display: "none" }}
                    disabled={memoLoading}
                  />
                  {memoLoading ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      メモを読み取り中…
                    </>
                  ) : (
                    <>
                      <Camera size={14} />
                      メモのスクショから対戦記録を読み込む
                    </>
                  )}
                </label>
                {memoMessage && (
                  <div style={memoMessage.error ? styles.ocrErrorText : styles.photoSavedNote}>
                    {memoMessage.text}
                  </div>
                )}

                <div style={styles.batchList}>
                  {batchRounds.map((r, idx) => (
                    <div key={r.id} style={styles.batchRound}>
                      <div style={styles.batchRoundHeader}>
                        <span style={styles.batchRoundLabel}>第{idx + 1}戦</span>
                        {batchRounds.length > 1 && (
                          <button
                            onClick={() => removeRound(r.id)}
                            style={styles.batchRemoveBtn}
                            aria-label="この対戦を削除"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      <div style={styles.batchOptionRow}>
                        {Object.entries(RESULTS).map(([key, val]) => (
                          <button
                            key={key}
                            onClick={() => updateRound(r.id, { result: key })}
                            style={{
                              ...styles.batchResultOption,
                              borderColor: rCol(key),
                              background: r.result === key ? rCol(key) : "transparent",
                              color: r.result === key ? (GAME_THEME ? "#08122c" : th("#fdfaf4")) : rCol(key),
                            }}
                          >
                            {val.short}
                          </button>
                        ))}
                        <span style={styles.batchDivider} />
                        {Object.entries(TURN_ORDERS).map(([key, val]) => (
                          <button
                            key={key}
                            onClick={() =>
                              updateRound(r.id, {
                                turnOrder: r.turnOrder === key ? null : key,
                              })
                            }
                            style={{
                              ...styles.batchTurnOption,
                              ...(r.turnOrder === key ? styles.turnOptionActive : {}),
                            }}
                          >
                            {val.short}
                          </button>
                        ))}
                      </div>

                      <input
                        value={r.opponent}
                        onChange={(e) => updateRound(r.id, { opponent: e.target.value })}
                        placeholder="対戦相手（任意）"
                        style={styles.inputSmall}
                      />
                      {filterNames(suggestOpponentNames, r.opponent, 5).length > 0 && (
                        <div style={styles.chipRowTight}>
                          {filterNames(suggestOpponentNames, r.opponent, 5).map((n) => (
                            <button
                              key={n}
                              onClick={() => updateRound(r.id, { opponent: n })}
                              style={{
                                ...styles.chipSmall,
                                ...(r.opponent === n ? styles.chipActive : {}),
                              }}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      )}
                      <input
                        value={r.opponentDeck}
                        onChange={(e) => updateRound(r.id, { opponentDeck: e.target.value })}
                        placeholder="相手のデッキタイプ（任意）"
                        style={styles.inputSmall}
                      />
                      {filterNames(suggestOpponentDeckNames, r.opponentDeck, 5).length > 0 && (
                        <div style={styles.chipRowTight}>
                          {filterNames(suggestOpponentDeckNames, r.opponentDeck, 5).map((d) => (
                            <button
                              key={d}
                              onClick={() => updateRound(r.id, { opponentDeck: d })}
                              style={{
                                ...styles.chipSmall,
                                ...(r.opponentDeck === d ? styles.chipActive : {}),
                              }}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <button onClick={addRound} style={styles.addRoundBtn}>
                  ＋ 対戦を追加
                </button>

                <button onClick={submitBatch} style={styles.submitBtn}>
                  {batchRounds.length}件まとめて記録する
                </button>
              </>
            )}
        </PageBox>
      )}

      {/* Opponent deck profile form modal */}
      {profileForm && (
        <PageBox P={palette()} z={50} title={editingProfileId ? "相手デッキを編集" : "相手デッキを登録"} onBack={closeProfileForm} maxW={560}>

            <label style={styles.fieldLabel}>大まかなデッキタイプ</label>
            <input
              value={profileDeckType}
              onChange={(e) => setProfileDeckType(e.target.value)}
              placeholder="例：赤単アグロ"
              style={styles.input}
              autoFocus
            />
            {filterNames(suggestOpponentDeckNames, profileDeckType).length > 0 && (
              <div style={styles.chipRow}>
                {filterNames(suggestOpponentDeckNames, profileDeckType).map((d) => (
                  <button
                    key={d}
                    onClick={() => setProfileDeckType(d)}
                    style={{
                      ...styles.chip,
                      ...(profileDeckType === d ? styles.chipActive : {}),
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            <label style={styles.fieldLabel}>
              系統（任意・デッキ提案の相性推定に使われます）
            </label>
            <div style={styles.turnPicker}>
              {DECK_CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setProfileCategory(profileCategory === c ? "" : c)}
                  style={{
                    ...styles.turnOption,
                    ...(profileCategory === c ? styles.turnOptionActive : {}),
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <label style={styles.fieldLabel}>
              類似デッキ（任意・複数選択可、相性データが無い相手デッキの勝率推定に使われます）
            </label>
            {allOpponentDeckNames.filter((d) => d !== profileDeckType.trim()).length > 0 ? (
              (() => {
                const SIMILAR_LIMIT = 10;
                const cands = allOpponentDeckNames.filter((d) => d !== profileDeckType.trim());
                const q = normDeckName(similarQuery);
                const selected = cands.filter((d) => profileSimilarDecks.includes(d));
                const others = cands.filter(
                  (d) => !profileSimilarDecks.includes(d) && (!q || normDeckName(d).includes(q))
                );
                const shownOthers = similarShowAll || q ? others : others.slice(0, SIMILAR_LIMIT);
                const hidden = others.length - shownOthers.length;
                return (
                  <>
                    <input
                      type="text"
                      value={similarQuery}
                      onChange={(e) => setSimilarQuery(e.target.value)}
                      placeholder="デッキ名で絞り込み"
                      style={styles.input}
                    />
                    <div style={styles.chipRow}>
                      {[...selected, ...shownOthers].map((d) => (
                        <button
                          key={d}
                          onClick={() => toggleProfileSimilarDeck(d)}
                          style={{
                            ...styles.chip,
                            ...(profileSimilarDecks.includes(d) ? styles.chipActive : {}),
                          }}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    {hidden > 0 && (
                      <button onClick={() => setSimilarShowAll(true)} style={styles.addMatchToTournamentBtn}>
                        さらに表示（残り{hidden}件）
                      </button>
                    )}
                    {q && others.length === 0 && (
                      <div style={styles.hintText}>該当するデッキがありません</div>
                    )}
                  </>
                );
              })()
            ) : (
              <div style={styles.hintText}>
                他のデッキタイプが記録されると、ここから選べるようになります
              </div>
            )}

            <label style={styles.fieldLabel}>
              アイコン画像（任意、円グラフに反映されます）
            </label>
            <div style={styles.iconUploadRow}>
              {profileIconImage ? (
                <div style={styles.iconPreviewWrap}>
                  <img src={profileIconImage} alt="アイコン" style={styles.iconPreviewImg} />
                  <button
                    onClick={() => setProfileIconImage("")}
                    style={styles.galleryRemoveBtn}
                    aria-label="アイコンを削除"
                  >
                    <X size={11} color={th("#fdfaf4")} />
                  </button>
                </div>
              ) : (
                <label style={styles.iconUploadTile}>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    disabled={profileIconLoading}
                    onChange={handleProfileIconUpload}
                  />
                  {profileIconLoading ? (
                    <Loader2 size={16} className="spin" color={th("#8a7a5c")} />
                  ) : (
                    <Camera size={16} color={th("#8a7a5c")} />
                  )}
                </label>
              )}
            </div>

            <label style={styles.fieldLabel}>フィニッシュ・勝ち筋（任意）</label>
            <input
              value={profileFinish}
              onChange={(e) => setProfileFinish(e.target.value)}
              placeholder="例：〇〇+△△の無限コンボ"
              style={styles.input}
            />

            {deckOk && (<>
            <label style={styles.fieldLabel}>デッキリスト（任意・下の「デッキ」タブで作ったリストを追加）</label>
            <DeckListAttach
              styles={styles}
              lists={deckLists}
              value={profileCards}
              onChange={(cards, listId) => {
                setProfileCards(cards);
                setProfileDeckListId(listId);
              }}
            />
            </>)}

            <label style={styles.fieldLabel}>サンプルリストの写真（任意）</label>
            <div style={styles.gallery}>
              {profilePhotos.map((ph) => (
                <div key={ph.id} style={styles.galleryItem}>
                  <img src={ph.dataUrl} alt="サンプルリスト" style={styles.galleryImg} />
                  <button
                    onClick={() => removeProfilePhoto(ph.id)}
                    style={styles.galleryRemoveBtn}
                    aria-label="写真を削除"
                  >
                    <X size={11} color={th("#fdfaf4")} />
                  </button>
                </div>
              ))}
              <label style={styles.galleryAddTile}>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  disabled={profilePhotoLoading}
                  onChange={handleProfilePhotoUpload}
                />
                {profilePhotoLoading ? (
                  <Loader2 size={18} className="spin" color={th("#8a7a5c")} />
                ) : (
                  <>
                    <Camera size={16} color={th("#8a7a5c")} />
                    <span style={styles.galleryAddText}>追加</span>
                  </>
                )}
              </label>
            </div>

            <button
              onClick={saveProfile}
              style={styles.submitBtn}
              disabled={!profileDeckType.trim()}
            >
              {editingProfileId ? "更新する" : "登録する"}
            </button>
        </PageBox>
      )}

      {/* Export password PIN modal */}
      {exportPinOpen && (
        <div style={styles.gatePinOverlay}>
          <OnBack f={() => setExportPinOpen(false)} />
          <button
            onClick={() => setExportPinOpen(false)}
            style={styles.gatePinCloseBtn}
            aria-label="閉じる"
          >
            <X size={20} color={th("#f2efe8")} />
          </button>

          <div style={styles.gatePinTop}>
            <span style={styles.gatePinTitle}>書き出し用パスワード</span>
            <p style={styles.gatePinDesc}>
              {exportPinTextMode
                ? "ファイルを暗号化するパスワードを入力してください。空のままでも確定できます。"
                : "数字で設定できます。空のまま右下のボタンで暗号化なしにできます。"}
            </p>
          </div>

          {exportPinTextMode ? (
            <div style={styles.gateTextBox}>
              <input
                type="password"
                value={exportPinDraft}
                onChange={(e) => setExportPinDraft(e.target.value)}
                placeholder="パスワード（任意）"
                style={styles.gateTextInput}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmExportPin();
                }}
              />
              <button onClick={() => confirmExportPin()} style={styles.submitBtn}>
                決定
              </button>
              <button
                onClick={() => {
                  setExportPinTextMode(false);
                  setExportPinDraft("");
                }}
                style={styles.gatePinSwitchBtn}
              >
                数字パッドに戻る
              </button>
            </div>
          ) : (
            (() => {
              const maxLen = 6;
              const digits = exportPinDraft.replace(/\D/g, "").slice(0, maxLen);
              const tapDigit = (d) => {
                if (digits.length >= maxLen) return;
                const next = digits + d;
                setExportPinDraft(next);
                if (next.length === maxLen) {
                  setTimeout(() => confirmExportPin(next), 80);
                }
              };
              const tapBackspace = () => setExportPinDraft(digits.slice(0, -1));
              return (
                <>
                  <div style={styles.gatePinDots}>
                    {Array.from({ length: maxLen }).map((_, i) => (
                      <span
                        key={i}
                        style={{
                          ...styles.gatePinDot,
                          ...(i < digits.length ? styles.gatePinDotFilled : {}),
                        }}
                      />
                    ))}
                  </div>

                  <div style={styles.gatePinGrid}>
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button key={d} onClick={() => tapDigit(d)} style={styles.gatePinKey}>
                        {d}
                      </button>
                    ))}
                    <button
                      onClick={() => confirmExportPin(digits)}
                      style={styles.gatePinKeyIcon}
                      aria-label="この内容で確定"
                    >
                      <Check size={22} />
                    </button>
                    <button onClick={() => tapDigit("0")} style={styles.gatePinKey}>
                      0
                    </button>
                    <button
                      onClick={tapBackspace}
                      style={styles.gatePinKeyIcon}
                      aria-label="1文字削除"
                    >
                      <Delete size={20} />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setExportPinTextMode(true);
                      setExportPinDraft("");
                    }}
                    style={styles.gatePinTextLink}
                  >
                    パスワードを文字で入力する
                  </button>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDeleteId && (() => {
        const target = (matches || []).find((m) => m.id === confirmDeleteId);
        if (!target) return null;
        return (
          <div style={styles.modalOverlay} onClick={() => setConfirmDeleteId(null)}>
            <div style={styles.confirmDialog} onClick={(e) => e.stopPropagation()}>
              <div style={styles.confirmTitle}>この記録を削除しますか？</div>
              <div style={styles.confirmDetail}>
                {formatDate(target.date, target.round)}
                {target.opponent ? `　vs ${target.opponent}` : ""}
                {target.tournament ? `　${target.tournament}` : ""}
                　{RESULTS[target.result]?.label}
              </div>
              <div style={styles.confirmActions}>
                <button
                  onClick={() => setConfirmDeleteId(null)}
                  style={styles.confirmCancelBtn}
                >
                  キャンセル
                </button>
                <button
                  onClick={() => deleteMatch(confirmDeleteId)}
                  style={styles.confirmDeleteBtn}
                >
                  削除する
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Photo lightbox */}
      {viewingPhoto && (
        <div style={styles.lightboxOverlay} onClick={() => setViewingPhoto(null)}>
          <OnBack f={() => setViewingPhoto(null)} />
          <div style={styles.lightboxTop}>
            <button
              onClick={() => {
                if (viewingPhoto.kind === "profile") {
                  persistProfiles(
                    deckProfiles.map((d) =>
                      d.id === viewingPhoto.profileId
                        ? { ...d, photos: (d.photos || []).filter((ph) => ph.id !== viewingPhoto.id) }
                        : d
                    )
                  );
                } else {
                  deletePhoto(viewingPhoto.tKey, viewingPhoto.id);
                }
                setViewingPhoto(null);
              }}
              style={styles.lightboxDeleteBtn}
            >
              <Trash2 size={15} />
              削除
            </button>
            <button onClick={() => setViewingPhoto(null)} style={styles.lightboxCloseBtn}>
              <X size={20} color={th("#fdfaf4")} />
            </button>
          </div>
          <img
            src={viewingPhoto.dataUrl}
            alt="大会の写真"
            style={styles.lightboxImg}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

function formatDate(iso, round) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  // 大会中モードの記録は時刻を1分ずつずらしてあるので、時刻ではなく「N回戦」を出す
  if (round) return `${sameDay ? "今日" : `${d.getMonth() + 1}/${d.getDate()}`} ${round}回戦`;
  if (sameDay) {
    // 日付だけで記録した対戦は12:00で保存しているので、時刻は出さない（全部「12:00」になって紛らわしいため）
    if (d.getHours() === 12 && d.getMinutes() === 0 && d.getSeconds() === 0) return "今日";
    return `今日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const fontImport = `
/* 文が長いボタンでも、絵がつぶれないように */
button > svg, a > svg, label > svg { flex-shrink: 0; }
  .spin { animation: br-spin 0.9s linear infinite; }
  @keyframes br-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
`;

// 下から出る画面の高さの上限。iPhone の Safari は 100vh が「下のバーを隠した時」の高さなので、使える端末では dvh にする
const SHEET_MAX_H = (() => {
  try { return typeof CSS !== "undefined" && CSS.supports && CSS.supports("height", "1dvh") ? "88dvh" : "80vh"; } catch { return "80vh"; }
})();

const baseStyles = {
  page: {
    minHeight: "100vh",
    boxSizing: "border-box", // 中身が短い画面で、下に何もない余白まで動かないように
    backgroundColor: "#f4efe3", // 担当 ui6：background（まとめ書き）だと配色を変えた時に点の模様が消えるので backgroundColor にする
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    color: "#2b2620",
    paddingBottom: "calc(150px + env(safe-area-inset-bottom, 0px))", // iPhone：一番下の記録が＋に隠れないように
    position: "relative",
  },
  gatePage: {
    minHeight: "100vh",
    boxSizing: "border-box", // 中身が短い画面で、下に何もない余白まで動かないように
    backgroundColor: "#f4efe3", // 担当 ui6：background（まとめ書き）だと配色を変えた時に点の模様が消えるので backgroundColor にする
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    color: "#2b2620",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  gateCard: {
    width: "100%",
    maxWidth: 380,
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderRadius: 8,
    padding: "26px 22px",

  },
  gateHeaderRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  gateDesc: {
    fontSize: 12,
    color: "#8a7a5c",
    lineHeight: 1.7,
    marginBottom: 16,
  },
  gatePinPage: {
    minHeight: "100vh",
    background: "#242926",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "40px 24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    boxSizing: "border-box",
  },
  gatePinOverlay: {
    position: "fixed",
    inset: 0,
    background: "#242926",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "40px 24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    boxSizing: "border-box",
    zIndex: 90,
  },
  gatePinCloseBtn: {
    position: "absolute",
    top: 20,
    right: 20,
    border: "none",
    background: "transparent",
    cursor: "pointer",
    padding: 6,
  },
  gatePinTop: {
    textAlign: "center",
    marginBottom: 28,
  },
  gatePinTitle: {
    display: "block",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    fontSize: 22,
    fontWeight: 700,
    color: "#f2efe8",
    letterSpacing: "0.06em",
    marginBottom: 10,
  },
  gatePinDesc: {
    fontSize: 12,
    color: "rgba(242,239,232,0.55)",
    lineHeight: 1.7,
    maxWidth: 280,
    margin: "0 auto",
  },
  gatePinDots: {
    display: "flex",
    justifyContent: "center",
    gap: 14,
    marginBottom: 14,
  },
  gatePinDot: {
    width: 12,
    height: 12,
    borderRadius: "50%",
    border: "1.5px solid rgba(242,239,232,0.5)",
    background: "transparent",
    boxSizing: "border-box",
  },
  gatePinDotFilled: {
    background: "#f2efe8",
    borderColor: "#f2efe8",
  },
  gatePinError: {
    fontSize: 11.5,
    color: "#e0897a",
    textAlign: "center",
    marginBottom: 10,
  },
  gatePinGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    columnGap: 34,
    rowGap: 6,
    marginTop: 12,
  },
  gatePinKey: {
    width: 78,
    height: 78,
    borderRadius: "50%",
    border: "none",
    background: "transparent",
    color: "rgba(242,239,232,0.92)",
    fontSize: 32,
    fontWeight: 400,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  gatePinKeyIcon: {
    width: 78,
    height: 78,
    borderRadius: "50%",
    border: "none",
    background: "transparent",
    color: "rgba(242,239,232,0.75)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  gatePinTextLink: {
    marginTop: 28,
    border: "none",
    background: "transparent",
    color: "rgba(242,239,232,0.55)",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "inherit",
    textDecoration: "underline",
  },
  gatePinSwitchBtn: {
    marginTop: 14,
    width: "100%",
    border: "none",
    background: "transparent",
    color: "rgba(242,239,232,0.55)",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "inherit",
    textDecoration: "underline",
  },
  gateTextBox: {
    width: "100%",
    maxWidth: 300,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  gateTextInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 14px",
    borderRadius: 8,
    border: "1px solid rgba(242,239,232,0.25)",
    background: "rgba(242,239,232,0.06)",
    color: "#f2efe8",
    fontSize: 15,
    fontFamily: "inherit",
  },
  loading: {
    padding: 40,
    textAlign: "center",
    color: "#7a6f5d",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  header: {
    padding: "calc(env(safe-area-inset-top) + 12px) 16px 12px",
    background: "#1f2a49",
    color: "#fdfaf5",
    borderBottom: "3px solid #c9a64a",
  },
  headerRow: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", rowGap: 6, minHeight: 34 },
  title: {
    fontSize: 21,
    fontWeight: 800,
    margin: 0,
    letterSpacing: "0.01em",
  },
  headerSub: {
    fontSize: 12,
    color: "#8a7a5c",
    marginTop: 4,
    letterSpacing: "0.05em",
  },
  calendarToggleBtn: {
    width: 30,
    height: 30,
    borderRadius: "50%",
    border: "1px solid #d9cfb8",
    background: "transparent",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  headerIconGroup: {
    marginLeft: "auto",
    display: "flex",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    rowGap: 6,
  },
  calendarCard: {
    margin: "0 20px",
    padding: "14px 14px 10px",
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderTop: "none",
    borderRadius: "0 0 4px 4px",
  },
  calendarNav: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  calendarNavBtn: {
    border: "1px solid #d9cfb8",
    background: "transparent",
    borderRadius: 6,
    padding: 4,
    cursor: "pointer",
    color: "#5c5240",
  },
  calendarMonthLabel: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#2b2620",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  calendarMonthSummary: {
    display: "flex",
    justifyContent: "center",
    gap: 12,
    fontSize: 11,
    color: "#5c5240",
    marginBottom: 10,
    flexWrap: "wrap",
  },
  calendarGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 3,
  },
  calendarWeekday: {
    textAlign: "center",
    fontSize: 10.5,
    color: "#a89a7e",
    paddingBottom: 4,
  },
  calendarDay: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    padding: "5px 0",
    border: "1px solid transparent",
    borderRadius: 6,
    background: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  calendarDayToday: {
    border: "1px solid #b5432e",
  },
  calendarDaySelected: {
    background: "#f7ece7",
  },
  calendarDayNum: { fontSize: 11.5, color: "#2b2620" },
  calendarTournamentTabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    margin: "6px 0 8px",
  },
  calendarDayDot: {
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    color: "#fdfaf4",
    fontSize: 9,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 2px",
  },
  calendarLegend: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: "4px 12px",
    fontSize: 10,
    color: "#8a7a5c",
    marginTop: 6,
  },
  calendarLegendItem: { display: "inline-flex", alignItems: "center", gap: 3 },
  calendarDayPoints: {
    fontSize: 8,
    color: "#8a7a3a",
    fontWeight: 700,
  },
  calendarDetail: {
    marginTop: 12,
    paddingTop: 10,
    borderTop: "1px dashed #d9cfb8",
  },
  calendarDetailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 8,
  },
  calendarDetailTitle: { fontSize: 12.5, fontWeight: 700, color: "#5c5240" },
  calendarDetailMeta: { fontSize: 11.5, color: "#8a7a5c" },
  calendarPointsList: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  calendarPointsChip: {
    fontSize: 10.5,
    color: "#7a6a2a",
    background: "#f5ecd0",
    border: "1px solid #e0d3a0",
    borderRadius: 10,
    padding: "2px 8px",
  },
  deckDbHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  deckDbTitle: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#2b2620",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  deckDbAddBtn: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    border: "1px solid #b5432e",
    background: "#f7ece7",
    color: "#b5432e",
    borderRadius: 8,
    padding: "5px 12px",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  profileList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  profileCard: {
    border: "1px solid #d9cfb8",
    borderRadius: 6,
    padding: "10px 12px",
    background: "#fbf7ee",
  },
  profileCardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  profileNameBlock: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
  profileIconDisplay: { fontSize: 16 },
  profileIconThumb: {
    width: 20,
    height: 20,
    borderRadius: 5,
    objectFit: "cover",
    border: "1px solid #d9cfb8",
  },
  profileDeckName: { fontSize: 13.5, fontWeight: 700, color: "#2b2620" },
  profileDeckTypeTag: {
    fontSize: 10.5,
    color: "#8a7a5c",
    background: "#efe8d6",
    padding: "1px 7px",
    borderRadius: 10,
  },
  profileCardActions: { display: "flex", gap: 2 },
  profileFinish: {
    fontSize: 12,
    color: "#5c5240",
    marginBottom: 6,
    lineHeight: 1.5,
  },
  linkRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: "9px 12px",
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
  },
  linkAnchor: {
    fontSize: 13,
    color: "#b5432e",
    textDecoration: "none",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  statCard: {
    margin: "18px 20px 0",
    padding: "20px 20px 16px",
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderRadius: 8,
  },
  rateBlock: { display: "flex", alignItems: "baseline" },
  rateNumber: {
    fontSize: 48,
    fontWeight: 800,
    letterSpacing: "-0.02em",
    fontVariantNumeric: "tabular-nums",
    color: "#b5432e",
    lineHeight: 1,
  },
  ratePercent: {
    fontSize: 20,
    color: "#b5432e",
    marginLeft: 3,
    fontWeight: 700,
  },
  rateLabel: { fontSize: 12.5, color: "#5c5240", marginTop: 6 },
  chartCard: {
    margin: "14px 20px 0",
    padding: "14px 14px 6px",
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderRadius: 4,
  },
  chartHeader: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap", // 狭い画面では週の切りかえを次の行へ（右にはみ出さない）
    marginBottom: 4,
  },
  chartTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: "#5c5240",
    letterSpacing: "0.04em",
  },
  recoList: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    marginTop: 4,
  },
  recoRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 10px",
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
  },
  counterDeckCard: {
    display: "flex",
    flexDirection: "column",
  },
  counterDeckDetail: {
    display: "flex",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 6,
    paddingLeft: 28,
  },
  counterDeckDetailChip: {
    fontSize: 10,
    color: "#8a7a5c",
    border: "1px solid #d9cfb8",
    borderRadius: 10,
    padding: "1px 7px",
  },
  recoRank: {
    width: 18,
    height: 18,
    borderRadius: "50%",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 10.5,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  recoDeckName: { fontSize: 13.5, fontWeight: 500, flex: 1, color: "#2b2620" },
  recoRate: { fontSize: 14, fontWeight: 700, color: "#b5432e" },
  recoDetail: { fontSize: 11, color: "#8a7a5c", lineHeight: 1.5, paddingLeft: 28 },
  recoNote: {
    fontSize: 10.5,
    color: "#a89a7e",
    marginTop: 8,
    lineHeight: 1.6,
  },
  recoSubHeader: {
    fontSize: 11,
    fontWeight: 700,
    color: "#8a7a5c",
    marginTop: 12,
    marginBottom: 6,
    paddingTop: 10,
    borderTop: "1px dashed #d9cfb8",
  },
  recoRowAlt: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 10px",
    background: "#eef1f4",
    border: "1px solid #dde3e8",
    borderRadius: 6,
  },
  recoOppLabel: { fontSize: 11.5, color: "#5c5240", minWidth: 76 },
  recoComboLabel: { fontSize: 12.5, color: "#2b2620", flex: 1, fontWeight: 500 },
  recoVs: { color: "#a89a7e", fontWeight: 400, fontSize: 11 },
  matchupSummaryGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },
  matchupSummaryLabel: {
    fontSize: 10.5,
    fontWeight: 700,
    color: "#8a7a5c",
    marginBottom: 4,
  },
  matchupSummaryRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 4,
    padding: "4px 0",
  },
  matchupSummaryText: {
    fontSize: 10.5,
    color: "#5c5240",
    flex: 1,
    lineHeight: 1.4,
  },
  matchupSummaryRateGood: { fontSize: 11.5, fontWeight: 700, color: "#b5432e" },
  matchupSummaryRateBad: { fontSize: 11.5, fontWeight: 700, color: "#33475b" },
  weekNav: {
    marginLeft: "auto",
    display: "flex",
    alignItems: "center",
    gap: 4,
  },
  weekNavBtn: {
    border: "1px solid #d9cfb8",
    background: "transparent",
    borderRadius: 4,
    padding: 2,
    minWidth: 30, // 指で押しやすい大きさ
    minHeight: 30,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: "#5c5240",
  },
  weekNavLabel: { fontSize: 10.5, color: "#8a7a5c", minWidth: 60, textAlign: "center" },
  pointsModeRow: {
    display: "flex",
    gap: 6,
    marginTop: 6,
    marginBottom: 8,
    padding: 3,
    background: "#efe8d6",
    borderRadius: 8,
  },
  pointsModeTab: {
    flex: 1,
    padding: "6px 0",
    borderRadius: 6,
    border: "none",
    background: "transparent",
    color: "#8a7a5c",
    fontSize: 11.5,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  pointsModeTabActive: {
    flex: 1,
    padding: "6px 0",
    borderRadius: 6,
    border: "none",
    background: "#fdfaf4",
    color: "#b5432e",
    fontSize: 11.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    boxShadow: "none",
  },
  pointsList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    marginTop: 4,
  },
  pointsCard: {
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
    overflow: "hidden",
  },
  pointsRow: {
    width: "100%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "7px 10px",
    background: "transparent",
    border: "none",
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  pointsWeekLabel: { fontSize: 12, color: "#5c5240" },
  pointsValue: { fontSize: 13.5, fontWeight: 700, color: "#b5432e" },
  pointsExcluded: { fontSize: 11, fontWeight: 400, color: "#a89a7e" },
  promoCountInput: {
    width: 56,
    margin: "0 4px 0 8px",
    padding: "3px 6px",
    border: "1px solid #d9cfb8",
    borderRadius: 4,
    background: "#fdfaf4",
    color: "#2b2620",
    fontSize: 13,
    fontFamily: "inherit",
  },
  promoRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "0 10px 8px",
    flexWrap: "wrap",
  },
  promoChip: {
    fontSize: 10.5,
    color: "#8a7228",
    background: "#f5ecd0",
    border: "1px solid #e0d3a0",
    borderRadius: 10,
    padding: "2px 8px",
  },
  weeklyBreakdown: {
    borderTop: "1px dashed #d9cfb8",
    padding: "6px 10px 8px",
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  weeklyRow: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    fontSize: 11.5,
  },
  weeklyLabel: { color: "#8a7a5c", minWidth: 44 },
  weeklyPoints: { color: "#5c5240" },
  viewWeeklyBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    width: "100%",
    boxSizing: "border-box",
    marginTop: 8,
    padding: "8px 0",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#5c5240",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  periodDetailBlock: {
    marginBottom: 14,
    paddingBottom: 12,
    borderBottom: "1px dashed #d9cfb8",
  },
  periodDetailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 8,
  },
  periodDetailTitle: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#2b2620",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  streakRow: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    marginTop: 14,
    paddingTop: 12,
    borderTop: "1px dashed #d9cfb8",
    flexWrap: "wrap",
  },
  streakDot: {
    width: 20,
    height: 20,
    borderRadius: "50%",
    border: "1.5px solid",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 11,
    fontWeight: 700,
  },
  streakCaption: {
    fontSize: 10.5,
    color: "#a89a7e",
    marginLeft: "auto",
  },
  breakdownSection: { margin: "18px 20px 0" },
  tabRow: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 },
  tab: {
    flexShrink: 0,
    whiteSpace: "nowrap",
    padding: "6px 14px",
    fontSize: 12.5,
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  tabActive: {
    flexShrink: 0,
    whiteSpace: "nowrap",
    padding: "6px 14px",
    fontSize: 12.5,
    borderRadius: 8,
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
    cursor: "pointer",
    fontFamily: "inherit",
    fontWeight: 500,
  },
  breakdownList: {
    marginTop: 10,
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderRadius: 4,
    overflow: "hidden",
  },
  breakdownRow: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    border: "none",
    borderBottom: "1px solid #ece5d2",
    background: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  breakdownRowActive: { background: "#f7ece7" },
  breakdownName: {
    fontSize: 13.5,
    fontWeight: 500,
    flex: 1,
    color: "#2b2620",
  },
  breakdownDateTag: {
    fontSize: 10.5,
    fontWeight: 400,
    color: "#a89a7e",
    marginLeft: 6,
  },
  breakdownMeta: { fontSize: 11.5, color: "#8a7a5c" },
  matchupList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    marginTop: 10,
  },
  matchupDeckTabRow: {
    display: "flex",
    gap: 6,
    overflowX: "auto",
    paddingBottom: 2,
  },
  matchupDeckTab: {
    flex: "0 0 auto",
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "6px 12px",
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    whiteSpace: "nowrap",
  },
  matchupDeckTabActive: {
    flex: "0 0 auto",
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "6px 12px",
    borderRadius: 8,
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    whiteSpace: "nowrap",
  },
  matchupCard: {
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    borderRadius: 6,
    padding: "10px 12px 8px",
  },
  matchupCardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 6,
    paddingBottom: 6,
    borderBottom: "1px dashed #d9cfb8",
  },
  matchupDeckName: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#2b2620",
    display: "flex",
    alignItems: "center",
    gap: 5,
  },
  matchupCardRate: { fontSize: 11.5, color: "#8a7a5c" },
  matchupRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 0",
  },
  matchupRowBtn: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 0",
    width: "100%",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  matchupOpponent: {
    fontSize: 12.5,
    color: "#5c5240",
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: 5,
  },
  matchupMeta: { fontSize: 11, color: "#a89a7e" },
  matchupRate: { fontSize: 13, fontWeight: 700, minWidth: 34, textAlign: "right" },
  matchupTurnList: {
    marginTop: 6,
    paddingTop: 6,
    borderTop: "1px dashed #ece5d2",
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  matchupTurnRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 10.5,
    color: "#a89a7e",
  },
  matchupTurnLabel: { color: "#a89a7e" },
  matchupTurnValue: { color: "#8a7a5c" },
  myDeckOppList: {
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
    padding: "8px 10px",
    marginTop: 2,
    marginBottom: 6,
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  myDeckOppRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  myDeckOppName: {
    fontSize: 12.5,
    color: "#5c5240",
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: 4,
    minWidth: 90,
  },
  deltaChip: {
    fontSize: 10,
    fontWeight: 700,
    borderRadius: 10,
    padding: "2px 7px",
    whiteSpace: "nowrap",
  },
  deltaChipUp: {
    color: "#b5432e",
    background: "#f7ece7",
    border: "1px solid #e0c9be",
  },
  deltaChipDown: {
    color: "#33475b",
    background: "#eef1f4",
    border: "1px solid #d5dce2",
  },
  breakdownRate: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#b5432e",
    minWidth: 36,
    textAlign: "right",
  },
  photoBadge: {
    display: "flex",
    alignItems: "center",
    gap: 3,
    fontSize: 10.5,
    color: "#8a7a5c",
    border: "1px solid #d9cfb8",
    borderRadius: 10,
    padding: "1px 6px",
  },
  rankBadge: {
    fontSize: 10.5,
    color: "#fdfaf4",
    background: "#b5432e",
    borderRadius: 10,
    padding: "1px 7px",
    fontWeight: 700,
  },
  searchRow: {
    display: "flex",
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  searchSelect: {
    flex: 1,
    minWidth: 0,
    padding: "7px 8px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    color: "#5c5240",
    fontSize: 12,
    fontFamily: "inherit",
  },
  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    color: "#5c5240",
    fontSize: 12.5,
    fontFamily: "inherit",
    marginTop: 8,
    marginBottom: 8,
  },
  addMatchToTournamentBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 0",
    borderRadius: 6,
    border: "1.5px dashed #c9bda0",
    background: "transparent",
    color: "#5c5240",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
    marginBottom: 10,
  },
  gallery: {
    display: "flex",
    gap: 8,
    overflowX: "auto",
    marginTop: 8,
    paddingBottom: 2,
  },
  gallerySection: { marginTop: 10 },
  tournamentDetailBox: {
    padding: "10px 4px 6px",
    marginBottom: 6,
    borderLeft: "2px solid #e0c9be",
    paddingLeft: 12,
  },
  tournamentDateEditRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  tournamentPointsEditBox: {
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
    padding: "10px 10px 4px",
    marginBottom: 10,
  },
  dateConfirmBtn: {
    flex: "0 0 auto",
    padding: "9px 14px",
    borderRadius: 6,
    border: "none",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 12.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  },
  galleryLabel: {
    fontSize: 11,
    color: "#8a7a5c",
    letterSpacing: "0.03em",
  },
  galleryItem: {
    position: "relative",
    flex: "0 0 auto",
    width: 76,
    height: 76,
    borderRadius: 6,
    overflow: "hidden",
    border: "1px solid #d9cfb8",
  },
  galleryImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    cursor: "pointer",
    display: "block",
  },
  galleryRemoveBtn: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: "50%",
    background: "rgba(20,17,12,0.6)",
    border: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    padding: 0,
  },
  galleryAddTile: {
    flex: "0 0 auto",
    width: 76,
    height: 76,
    borderRadius: 6,
    border: "1.5px dashed #c9bda0",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    cursor: "pointer",
    background: "#fbf7ee",
  },
  galleryAddText: { fontSize: 10, color: "#8a7a5c" },
  lightboxOverlay: {
    position: "fixed",
    inset: 0,
    background: "#070a14", // うしろの画面は見せない
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 60,
    padding: 16,
  },
  lightboxTop: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  lightboxDeleteBtn: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    border: "1px solid rgba(253,250,244,0.4)",
    background: "transparent",
    color: "#fdfaf4",
    fontSize: 12.5,
    padding: "6px 12px",
    borderRadius: 8,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  lightboxCloseBtn: {
    border: "none",
    background: "transparent",
    cursor: "pointer",
    padding: 4,
  },
  lightboxImg: {
    maxWidth: "100%",
    maxHeight: "80vh",
    borderRadius: 6,
    objectFit: "contain",
  },
  logSection: { margin: "22px 20px 0" },
  logHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 8,
  },
  logTitle: {
    fontSize: 13,
    fontWeight: 700,
    letterSpacing: "0.05em",
    color: "#5c5240",
  },
  logCount: { fontSize: 11.5, color: "#a89a7e" },
  opponentSearchInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 12px",
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    fontSize: 13,
    fontFamily: "inherit",
    color: "#2b2620",
    marginBottom: 10,
  },
  empty: {
    padding: "28px 16px",
    textAlign: "center",
    fontSize: 12.5,
    color: "#a89a7e",
    background: "#fdfaf4",
    border: "1px dashed #d9cfb8",
    borderRadius: 4,
    lineHeight: 1.7,
  },
  // 設定画面の説明文（空の表示 empty と同じ色で、左寄せ・枠なし）
  desc: {
    fontSize: 12,
    color: "#8a7a5c",
    lineHeight: 1.7,
    margin: "2px 0 10px",
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  row: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    padding: "12px 14px",
    background: "#fdfaf4",
    border: "1px solid #ece5d2",
    borderRadius: 4,
    marginBottom: 7,
  },
  resultBadge: {
    width: 26,
    height: 26,
    minWidth: 26,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 700,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTop: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
  rowOpponent: { fontSize: 14, fontWeight: 500 },
  rowOpponentBlank: { fontSize: 13, fontWeight: 400, color: "#c9bda0", fontStyle: "italic" },
  rowDeck: {
    display: "inline-flex",
    alignItems: "center",
    gap: 3,
    fontSize: 10.5,
    color: "#8a7a5c",
    background: "#efe8d6",
    padding: "1px 7px",
    borderRadius: 10,
  },
  rowDeckIcon: {
    width: 12,
    height: 12,
    borderRadius: "50%",
    objectFit: "cover",
  },
  rowTurn: {
    fontSize: 10.5,
    color: "#5c5240",
    border: "1px solid #d9cfb8",
    padding: "1px 7px",
    borderRadius: 10,
  },
  rowDeckMine: {
    display: "inline-flex",
    alignItems: "center",
    gap: 3,
    fontSize: 10.5,
    color: "#33475b",
    background: "#e6ebf0",
    padding: "1px 7px",
    borderRadius: 10,
  },
  rowBottom: {
    fontSize: 11,
    color: "#a89a7e",
    marginTop: 3,
  },
  rowNote: { color: "#a89a7e" },
  rowTournament: { color: "#8a7a5c" },
  chipRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  chip: {
    padding: "4px 11px",
    fontSize: 11.5,
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  chipActive: {
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
  },
  chipRowTight: {
    display: "flex",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 6,
  },
  chipSmall: {
    padding: "3px 9px",
    fontSize: 10.5,
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  rowActions: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  editBtn: {
    border: "none",
    background: "transparent",
    color: "#a89a7e",
    cursor: "pointer",
    padding: 4,
  },
  deleteBtn: {
    border: "none",
    background: "transparent",
    color: "#a89a7e",
    cursor: "pointer",
    padding: 4,
  },
  errorBanner: {
    margin: "12px 20px 0",
    padding: "10px 14px",
    background: "#f7ece7",
    color: "#b5432e",
    fontSize: 12,
    borderRadius: 4,
  },
  boardTabRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "8px 20px",
    overflowX: "auto",
    borderBottom: "1px solid #d9cfb8",
  },
  boardTab: {
    flex: "0 0 auto",
    padding: "5px 12px",
    borderRadius: 8,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    whiteSpace: "nowrap",
  },
  boardTabActive: {
    flex: "0 0 auto",
    padding: "5px 12px",
    borderRadius: 8,
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    whiteSpace: "nowrap",
  },
  boardIconBtn: {
    flex: "0 0 auto",
    width: 30,
    height: 30,
    borderRadius: "50%",
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#8a7a5c",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  surgeBox: {
    marginTop: 10,
    padding: "8px 10px",
    background: "#f7ece7",
    border: "1px solid #e0c9be",
    borderRadius: 6,
    fontSize: 11.5,
    color: "#4a4130",
    lineHeight: 1.7,
  },
  forecastAccuracy: {
    marginTop: 10,
    padding: "8px 10px",
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
    fontSize: 11,
    color: "#5c5240",
    lineHeight: 1.7,
  },
  boardManageRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    padding: "8px 20px",
    borderBottom: "1px solid #d9cfb8",
    background: "#fbf7ee",
  },
  periodBanner: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap", // 狭い画面で文が1文字ずつの縦長にならないよう、ボタンを下の行へ
    padding: "10px 20px",
    background: "#f7ece7",
    borderBottom: "1px solid #e0c9be",
  },
  periodBannerText: {
    flex: "1 1 200px",
    fontSize: 11.5,
    color: "#7a4a3a",
    lineHeight: 1.5,
  },
  periodBannerActions: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    flex: "0 0 auto",
  },
  periodBannerBtn: {
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
    borderRadius: 6,
    padding: "6px 10px",
    fontSize: 11.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  },
  periodBannerDismiss: {
    border: "none",
    background: "transparent",
    color: "#a8776a",
    cursor: "pointer",
    padding: 4,
  },
  boardDeleteBtn: {
    border: "1px solid #b5432e",
    background: "transparent",
    color: "#b5432e",
    borderRadius: 6,
    padding: "6px 10px",
    fontSize: 12,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  },
  fab: {
    position: "fixed",
    right: 20,
    bottom: "calc(84px + env(safe-area-inset-bottom, 0px))", // iPhone：下の帯は安全領域の分だけ高くなるので、＋も同じだけ上げる
    zIndex: 41,
    width: 56,
    height: 56,
    borderRadius: 14,
    background: "#b5432e",
    border: "2px solid #c9a64a",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
    cursor: "pointer",
  },
  tabBar: {
    position: "fixed",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    background: "#fdfaf4",
    borderTop: "1px solid #d9cfb8",
    paddingBottom: "env(safe-area-inset-bottom)",
  },
  tabBarInner: {
    display: "flex",
    maxWidth: 560,
    margin: "0 auto",
  },
  tabBarBtn: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    padding: "8px 0 6px",
    border: "none",
    background: "transparent",
    color: "#8a7a5c",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  tabBarBtnActive: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    padding: "8px 0 6px",
    border: "none",
    background: "transparent",
    color: "#b5432e",
    cursor: "pointer",
    fontFamily: "inherit",
    fontWeight: 700,
  },
  tabBarLabel: {
    fontSize: 10.5,
    lineHeight: 1.2,
  },
  settingsMenu: {
    margin: "12px 16px",
    display: "flex",
    flexDirection: "column",
    gap: 0,
  },
  settingsGroupLabel: {
    margin: "22px 4px 4px",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.08em",
    color: "#8a7a5c",
  },
  backupCard: {
    padding: "12px 14px",
    background: "#f7ece7",
    border: "1px solid #e0c9be",
    borderRadius: 10,
  },
  backupBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
    marginTop: 10,
    padding: "11px 0",
    border: "none",
    borderRadius: 8,
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  backupBanner: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    margin: "10px 16px 0",
    padding: "8px 10px",
    background: "#f7ece7",
    border: "1px solid #e0c9be",
    borderRadius: 8,
    fontSize: 12,
    color: "#4a4130",
  },
  backupBannerBtn: {
    padding: "5px 10px",
    border: "none",
    borderRadius: 6,
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  settingsItem: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    boxSizing: "border-box",
    minHeight: 52,
    padding: "11px 6px",
    background: "transparent",
    border: "none",
    borderBottom: "1px solid #d9cfb8",
    borderRadius: 0,
    color: "#2b2620",
    cursor: "pointer",
    fontFamily: "inherit",
    textDecoration: "none",
  },
  settingsItemActive: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    boxSizing: "border-box",
    minHeight: 52,
    padding: "11px 6px",
    background: "#f7ece7",
    border: "none",
    borderBottom: "1px solid #b5432e",
    borderRadius: 0,
    color: "#2b2620",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  settingsItemLabel: {
    display: "block",
    fontSize: 14,
    fontWeight: 600,
  },
  settingsItemDesc: {
    display: "block",
    fontSize: 11.5,
    color: "#8a7a5c",
    marginTop: 2,
  },
  homeBtn: {
    position: "fixed",
    left: 20,
    bottom: 24,
    width: 48,
    height: 48,
    borderRadius: "50%",
    background: "#fdfaf4",
    border: "1px solid #d9cfb8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 14px rgba(90,50,30,0.18)",
    cursor: "pointer",
    zIndex: 100,
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(43,38,32,0.45)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 50,
  },
  confirmDialog: {
    width: "100%",
    maxWidth: 480,
    background: "#fdfaf4",
    borderRadius: "12px 12px 0 0",
    padding: "22px 20px 24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  confirmTitle: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    fontSize: 16,
    fontWeight: 700,
    color: "#2b2620",
    marginBottom: 8,
  },
  confirmDetail: {
    fontSize: 12.5,
    color: "#5c5240",
    background: "#fbf7ee",
    border: "1px solid #ece5d2",
    borderRadius: 6,
    padding: "8px 10px",
    marginBottom: 18,
    lineHeight: 1.6,
  },
  confirmActions: {
    display: "flex",
    gap: 10,
  },
  confirmCancelBtn: {
    flex: 1,
    padding: "12px 0",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "transparent",
    color: "#5c5240",
    fontSize: 13.5,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  confirmDeleteBtn: {
    flex: 1,
    padding: "12px 0",
    borderRadius: 6,
    border: "none",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 13.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  modal: {
    width: "100%",
    maxWidth: 480,
    maxHeight: SHEET_MAX_H, // iPhone の Safari：下のバーが出ている時も上が切れないよう dvh（見えている高さ）を使う
    overflowY: "auto",
    overscrollBehavior: "contain", // 下から出る画面をスクロールしても後ろの画面が動かないように
    WebkitOverflowScrolling: "touch",
    background: "#fdfaf4",
    borderRadius: "12px 12px 0 0",
    padding: "26px 20px calc(24px + env(safe-area-inset-bottom, 0px))",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    fontSize: 17,
    fontWeight: 700,
  },
  closeBtn: {
    border: "none",
    background: "transparent",
    color: "#8a7a5c",
    cursor: "pointer",
    padding: 9, // 指で押しやすく（見た目の位置は margin で変えない）
    margin: -5,
  },
  resultPicker: { display: "flex", gap: 8, marginBottom: 16 },
  modeToggleRow: {
    display: "flex",
    gap: 6,
    marginBottom: 16,
    padding: 3,
    background: "#efe8d6",
    borderRadius: 8,
  },
  modeTab: {
    flex: 1,
    padding: "7px 0",
    borderRadius: 6,
    border: "none",
    background: "transparent",
    color: "#8a7a5c",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  modeTabActive: {
    flex: 1,
    padding: "7px 0",
    borderRadius: 6,
    border: "none",
    background: "#fdfaf4",
    color: "#b5432e",
    fontSize: 12.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    boxShadow: "none",
  },
  batchList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    marginTop: 10,
    maxHeight: "38vh",
    overflowY: "auto",
    paddingRight: 2,
  },
  batchRound: {
    border: "1px solid #d9cfb8",
    borderRadius: 6,
    padding: "10px 10px 11px",
    background: "#fbf7ee",
  },
  batchRoundHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  batchRoundLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: "#5c5240",
    letterSpacing: "0.03em",
  },
  batchRemoveBtn: {
    border: "none",
    background: "transparent",
    color: "#c9bda0",
    cursor: "pointer",
    padding: 2,
  },
  batchOptionRow: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    marginBottom: 8,
  },
  batchResultOption: {
    width: 32,
    height: 30,
    borderRadius: 6,
    border: "1.5px solid",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    background: "transparent",
  },
  batchTurnOption: {
    width: 32,
    height: 30,
    borderRadius: 6,
    border: "1.5px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  batchDivider: {
    width: 1,
    height: 22,
    background: "#d9cfb8",
    margin: "0 3px",
  },
  inputSmall: {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    fontSize: 13,
    fontFamily: "inherit",
    color: "#2b2620",
    marginTop: 6,
  },
  metaRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 0",
  },
  matchupInputRow: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: "8px 0",
    borderBottom: "1px dashed #d9cfb8",
  },
  matchupInputCounts: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  metaPercentInput: {
    width: 64,
    boxSizing: "border-box",
    padding: "8px 8px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    fontSize: 13,
    fontFamily: "inherit",
    color: "#2b2620",
    textAlign: "right",
  },
  addRoundBtn: {
    width: "100%",
    marginTop: 10,
    padding: "10px 0",
    borderRadius: 6,
    border: "1.5px dashed #c9bda0",
    background: "transparent",
    color: "#8a7a5c",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  photoUploadBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
    boxSizing: "border-box",
    marginTop: 8,
    padding: "10px 0",
    borderRadius: 6,
    border: "1px solid #b5432e",
    background: "#f7ece7",
    color: "#b5432e",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
  },
  ocrErrorText: {
    fontSize: 11.5,
    color: "#b5432e",
    marginTop: 6,
    lineHeight: 1.5,
  },
  photoSavedNote: {
    fontSize: 11,
    color: "#5c7a5c",
    marginTop: 6,
    lineHeight: 1.5,
  },
  hintText: {
    fontSize: 11,
    color: "#a89a7e",
    marginTop: 4,
  },
  autoPointsBox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 6,
    padding: "6px 10px",
    background: "#f5ecd0",
    border: "1px solid #e0d3a0",
    borderRadius: 6,
  },
  autoPointsText: {
    flex: 1,
    fontSize: 11,
    color: "#7a6a2a",
    lineHeight: 1.5,
    minWidth: 160,
  },
  autoPointsBtn: {
    border: "1px solid #b5432e",
    background: "#b5432e",
    color: "#fdfaf4",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  },
  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    fontSize: 11.5,
    color: "#5c5240",
    marginTop: 8,
    cursor: "pointer",
  },
  storageUsageRow: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 10,
    flexWrap: "wrap",
  },
  storageUsageTotal: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif",
    fontSize: 20,
    fontWeight: 700,
    color: "#b5432e",
  },
  storageUsageDetail: {
    fontSize: 11,
    color: "#8a7a5c",
  },
  exportPasswordRow: {
    display: "flex",
    gap: 8,
    marginBottom: 10,
  },
  exportPasswordBtn: {
    flex: 1,
    padding: "9px 12px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    color: "#5c5240",
    fontSize: 12.5,
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  encryptedImportBox: {
    marginTop: 10,
    padding: "10px 12px",
    background: "#f7ece7",
    border: "1px solid #e0c9be",
    borderRadius: 6,
  },
  encryptedImportActions: {
    display: "flex",
    gap: 8,
    marginTop: 8,
  },
  pointsRankRow: {
    display: "flex",
    gap: 10,
  },
  turnPicker: { display: "flex", gap: 8, marginBottom: 4 },
  turnOption: {
    flex: 1,
    padding: "7px 0",
    borderRadius: 6,
    border: "1.5px solid #d9cfb8",
    background: "transparent",
    color: "#7a6f5d",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  turnOptionActive: {
    border: "1.5px solid #33475b",
    background: "#33475b",
    color: "#fdfaf4",
  },
  resultOption: {
    flex: 1,
    padding: "9px 0",
    borderRadius: 6,
    border: "1.5px solid",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
    transition: "background 0.15s",
  },
  fieldLabel: {
    display: "block",
    fontSize: 11.5,
    color: "#8a7a5c",
    marginTop: 12,
    marginBottom: 5,
    letterSpacing: "0.03em",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 6,
    border: "1px solid #d9cfb8",
    background: "#fdfaf4",
    fontSize: 14,
    fontFamily: "inherit",
    color: "#2b2620",
  },
  iconUploadRow: { display: "flex" },
  iconUploadTile: {
    width: 56,
    height: 56,
    borderRadius: 10,
    border: "1.5px dashed #c9bda0",
    background: "#fbf7ee",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  iconPreviewWrap: {
    position: "relative",
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: "hidden",
    border: "1px solid #d9cfb8",
  },
  iconPreviewImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },
  submitBtn: {
    width: "100%",
    marginTop: 20,
    padding: "13px 0",
    borderRadius: 6,
    border: "none",
    background: "#b5432e",
    color: "#fdfaf4",
    fontSize: 14.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: "0.05em",
  },
};
