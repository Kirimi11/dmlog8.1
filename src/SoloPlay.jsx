// 一人回し：デッキリストのカードを、自分の手で動かして試す
// 効果自動処理（設定でオン/オフ）：出た時・唱えた時・S・トリガーの効果のうち、よくある書き方のものを手順にして順に処理する（src/effects.js）
// ゾーン：山札・手札・マナ・バトルゾーン・シールド・墓地・超次元・超GR、それと山札の上から見ているカード（look）
// 操作はすべて履歴に残り、戻す・進む・「ここまで戻す」ができる。
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Shuffle, Undo2, Redo2, RotateCcw, Play, History, Settings2, Layers, Zap, CheckSquare, Flag, Swords } from "lucide-react";
import { renderLogImages, saveImages } from "./logVideo.js";
import { CardImage, useLandscape, CivDots, palette, useCardText, useCards, findCard, cardsNow, DeckEditorScreen } from "./cards.jsx";
import { loadProfiles, deleteProfile, summary as cpuSummary, labOn, recordOppLog, recordLog, recordOppDeck, recordMyAttack, recordGame, recordFxOrder, recordPick, resolveMeKey, resolveOppKey, recordSeen, levelOf, skills as cpuSkills, pickUse, loadPolicies, policyNow, cardTags, aggression, creatureRate, blockRate, attacksAt, attackFirst, chargeLater, fxScore, pickScore, predictType, stanceVs, buildCpuProfile, ALL_ME, askCpu, askNewGame, exportCpuData, importCpuData, rankCharge, attackEdge, loadExamples, cardAttrs, roleOf as cpuRoleOf } from "./cpu.js";
import { makePlan, planStale } from "./cpuPlan.js";
import { recordDemo, recordDemoSeq, blockEdge, suicideAtk, retryAtk, deckDrain, atkCap, worthHit, sitOf as cpuSitOf, payPick, targetVal, holdBlocker } from "./cpu.js"; // 担当 お手本
import { classifyDemo, isKeyDecision } from "./cpuDemo.js"; // 担当 お手本
import { DemoBanner, DemoAsk, DemoSummary, useDemoFlag, setDemoFlag, readDemoFlag } from "./CpuDemo.jsx"; // 担当 お手本
import { understandDeck, deckCtx, analyzeDeck } from "./cpuDeck.js"; // 担当 お手本：デッキの理解
import { comboBook, pickRoute, comboText, routeKey } from "./cpuCombo.js"; // 担当 お手本：コンボ
import { lsSet, STORAGE_FULL_EVENT } from "./lsSafe.js"; // 担当 a21：保存容量がいっぱいのときに知らせる
import { pushHist } from "./histTrim.js"; // 担当 a21：操作の記録の上限
import { princCtx, princFx, summarizeGame, recordGameSummary } from "./cpuPrinciples.js"; // 担当 お手本：ゲームの考え方
import CpuChat, { CpuChatButton } from "./CpuChat.jsx";
import { roomKey, vsJoin, vsSendMsg, vsSendSnap, vsRestart, vsPoll, VS_ERR } from "./versus.js";
import { s4Repl, s4Hit, s4CostText, s4BreakTo, s4CipLock, s4LoseOnLeave, s4Ignore, s4Ignored, s4PreBreak } from "./fx/s4.js"; // 担当 s4：置換効果
import { s7Rules, s7Repl, s7Fits, s7ByOk, s7CondAll, s7EvNotes, s7Notes, s7Auto } from "./fx/s7.js"; // 担当 s7：制限と置換（W4）
import { oppAckBusy, atkGate } from "./fx/atkorder.js"; // 担当 atkorder：攻撃時の効果が終わってから攻撃を通す
import { h3Recv, h3Moves } from "./fx/h3.js"; // 担当 hunt3：相手が自分で処理する「相手は自身の〜」
import { faceHits, oppUseWatchers, oppDiscardWatchers, exlLeaveSteps, selfZoneUse, selfManaTrig, manaWatchers, effectsOf, hasStrig, parseFace, stepLabel, matchFilter, keywordsOf, breakCount, attackAbilities, matchCond, kwName, altAbilities, parseCond, altCosts, reducersOf, selfReductions, cipAbilities, discardBorrow, kzOf, parseFilter, trigZone, evoInfo, evoMatch, leaveWatchers, parseIf, exLife, leaveRedirect, staticBuffs, breaksFrom, breakOpts, soulX, enterWatchers, cleanText, playerRestrictions, hyperPair, mugetsuInfo, mugetsuFollow, hasGStrike, shieldTopSpell, evoPowers, manaUseBonus, shieldWatchers, entersTapped, noStartUntap, dddReduce, soulSteps, scAbilities, underLock, restrictRules, restrictHits, manaToBattle, entryMetas, entryMetaHit, evoCountReduce, manualGuess, parseDeferred, ssAbility, svSteps, glinkOf, flipName, jingiSteps, parallelNames, allyAtkWatchers, rinneOf, smaxOf, rev0Of, playerGuards, globalBreakPlus, bwinWatchers, untapWatchers, tapUntapWatchers, oppTapIn, lureOf, plHasteOf, parseBody } from "./effects.js";
import { cardZone, boardCivs as civsOf, shuffle, firstMoveOdds, setNoCiv } from "./deckrules.js"; // 担当 qa5：setNoCiv／担当 qa6：盤面はジョー星を見る boardCivs
import { qa5BattleMinus, qa5CardMinus, qa5SealTargets, qa5UnderIds, qa5JoeOn, qa5DifCivAssign, qa5ZoroSort, qa5ExlOf, qa5ExlDrop } from "./fx/qa5.js"; // 担当 qa5
import { qa6OppTeamMinus, qa6TurnMinusTmp, qa6UndCands, qa6SplitUnd, qa6UndIds, qa6OverJoe } from "./fx/qa6.js"; // 担当 qa6
import { qa5UnderOk } from "./fx/qa5.js"; // 担当 qa6
import { ifQa7, qa7AtkDyn, qa7LookBack, qa7LookLeft, qa7ManaMore, qa7UpTop } from "./fx/qa7.js"; // 担当 qa7
import { qa8PayCount, qa8AllLabel, qa8Short } from "./fx/qa8.js"; // 担当 qa8
import { bzCivs } from "./fx/twin.js"; // 担当 twin：バトルゾーンのツインパクトはクリーチャーの面の文明
import { destroyWatchersB3, enterNthB3, graveLeaveB3, shieldLeaveB3, mustAtkCrB3 } from "./fx/b3.js";
import { zeronStay, muOf, destroyedIds, desKey, addDes, desCount } from "./fx/zeron.js"; // 担当 zeron
import { selfStrigCond, grantsSaverFromShield, shieldLeaveWatchers, strigUseWatchers, oppLossWatchers, drawWatchers, millWatcher, manaMods, atkCancelOf, altCostE, oniEndOf, shieldDiscountOf } from "./fx/e.js";
import { atkBan, ttAbility, noBlock, unattackable, allyWinOk, selfStrigCondC } from "./fx/c.js";
import { atkIgnoreS2, mustAtkS2, teamNoBlockS2, unattackS2, teamUnattackS2, untapAtkS2, plHasteS2, teamHasteS2, newBanS2, selBanS2, teamSelBanS2, redirS2, battleSafeS2, teamBattleSafeS2, manaTapS2, restrictNotesS2, newNoBlockS2 } from "./fx/s2.js"; // 担当 s2
import { shieldLeaveC3, oppLossC3 } from "./fx/c3.js";
import { oppEnterC4Run, allyAtkC4, oppAtkC4, allyEnterOppC4 } from "./fx/c4.js";
import { fxaRun, fxaDyn, fxaPick, fxaOact, fxaLater } from "./fx/a_run.js";
import { perA11, difCivFaces, difCivFaceOk, difCivFaceOf, namesDistinct } from "./fx/a11.js"; // 担当 a（11回目）・Q&A 2026.9.18：面の文明
import { perA12, manaLockA12, ifA12 } from "./fx/a12.js"; // 担当 a（12回目）
import { perA13, retHandA13 } from "./fx/a13.js"; // 担当 a（13回目）
import { deckEvoA14, evoLineA14, evoCostA14, hasEvoCostA14, hostEvoCostA14, startHandA14, saverA14 } from "./fx/a14.js"; // 担当 a14
import { s3OppBuffs, s3BattleBuffs, svKeywords, ignoreBreaker, s3CostRows, s3PayCost, costStatics } from "./fx/s3.js"; // 担当 s3：常在のコスト・パワー・ブレイク数
import { s6Count, s6PowGate, s6BattleBuffs, s6CostRows, s6ManaAny, s6AltOptions } from "./fx/s6.js"; // 担当 s6：常在のコスト・パワー・能力と代わりの支払い
import { s5Hits, s5Turn, s5Atk, s5Use, s5OppHits } from "./fx/s5.js"; // 担当 s5：まだ読めていなかったきっかけ（ターン・攻撃・相手の出来事など）
import { s1Hits, s1OppHits, s1Chosen, s1Battle, s1AtkEnd, zoneUseS1, s1OppUse } from "./fx/s1.js"; // 担当 s1：汎用のきっかけ（盤面の変化・相手の盤面・選ばれた時・バトルする時）
import { eqAtkWatchers, eqDestroyWatchers, eqBwinWatchers, shAtkWatchers, selfShieldWatchers } from "./fx/a2.js";
import { fxb4Run } from "./fx/b4.js";
import { oniFix, oniLabel } from "./fx/a17oni.js"; // 担当 a17：鬼タイムで真上の能力を無視する
import { gsA18, ninjaA18, sealGoneA18, manaUntapA18, bottomDrawA18 } from "./fx/a18.js"; // 担当 a18：G・ストライク・ニンジャ・ストライクを使った時・封印がすべてなくなった時・多色マナのアンタップ・山札の下に置いた時
import { ninjaWhy, atkWhy, askOverride, exileBlocked, gzEval } from "./fx/a20.js"; // 担当 a20：使える条件の判定（ニンジャ・ストライク・侵略・エグザイル・G・ゼロ）
import { fxc5Run, fortLeftC5, gachiWinC5, oppShieldLeftC5, allyBrkC5 } from "./fx/c5.js"; // 担当 c（4回目）
import { fxd6Run } from "./fx/d6.js"; // 担当 d（5回目）
import { fxd7Run, perD7 } from "./fx/d7.js"; // 担当 d（6回目）
import { fxd8Run, perD8 } from "./fx/d8.js"; // 担当 d（7回目）

import { fxc6Run } from "./fx/c6.js"; // 担当 c（5回目）
import { fxc7Run, fxc7Recv } from "./fx/c7.js"; // 担当 c（6回目）
import { fxc8Run, fxc8Recv } from "./fx/c8.js"; // 担当 c（7回目）
import { qa4NoteTap, qa4TapView, perQa4, ifQa4, qa4CostRows } from "./fx/qa4.js"; // 担当 qa4
import { fxb5Run, perB5, gachiLoopB5, shieldOnceB5, manaFromBattleB5 } from "./fx/b5.js";
import { basePowerH5, powerTextH5, jSwapOpenH5 } from "./fx/hunt5.js"; // 担当 hunt5
import { isNegInfH6, powDeltaTextH6, powerAfterNegInfH6, powerCheckedH6, cpuGachiMoreH6, gachiTargetsH6 } from "./fx/hunt6.js"; // 担当 hunt6
import { fxb6Run } from "./fx/b6.js";
import { fxb7Run, b7Track, b7Repl, b7OppSh, b7Brk, b7Snap, condB7Ok, perB7, strigCondB7 } from "./fx/b7.js"; // 担当b（6回目）：このターンの出来事の記録・このターンの間の置換
import { graveKindsA4, twA4, condA4Ok, perA4 } from "./fx/a4.js";
import { contA15, thenA15, trigNotesA15, boardNotesA15 } from "./fx/a15.js";
import { repCntA16, drawA16, drawFitA16, godLinkA16 } from "./fx/a16.js"; // 担当 a16：「〜1体につき、次のうち〜」の回数・1枚目を引く時（ベイB）・引く時の知らせのしぼりこみ・ゴッドとリンクした時 // 担当 a15：続きの文（そうしたら・その後）と、読めていない「〜時、」の知らせ
import { vivaRepSteps, vivaCpuCand } from "./fx/viva.js"; // 担当 viva
import { oniExpand, gachiValOni, gachiValText, oniCpuVal } from "./fx/onikiri.js"; // 担当 onikiri
import { oppSpellDiscWatch, isSpellCard, oppDiscardedNames, ocastStep, ocastSteps } from "./fx/seikimatsu.js"; // 担当 seikimatsu：相手が手札から呪文を捨てた時、その呪文を唱える（～世紀末の善悪～）
import { murdanRemember, murdanStep } from "./fx/murdan.js"; // 担当 murdan：相手のカードの「出た時」の能力を自分が使う
import { waitPri, cpuDeclRank as cpuDeclRank0 } from "./strigOrder.js"; // 担当 strig：宣言したS・トリガーは呪文もクリーチャーも同じ組で使う順を選ぶ
import { boardSigN, boardZones, stockMap, stockKeyN, findCycle, manualCycle, loopMore, isUse, busyList, OPP_LABEL, LOOP_MAX, ACT_CAP, stockN, waitCount, takeW, cycleText, zoneSig, savedMatch, sameResult, toSaved, addSaved, loopName } from "./loopFind.js"; // 担当 loop：手順の長いループを見つける・手で宣言する
import { isAura, auraKind, auraPower, auraBuffs, auraTrig, auraAttachWatchers, auraHandAtk } from "./fx/aura.js"; // オーラ（付ける・付いたオーラの能力）
const CIVS5 = ["光", "水", "闇", "火", "自然"];

// 担当 s4：「離れるかわりに〜して残る」を調べる行き先（深淵送りは置換できない）
const S4_LEAVE_TO = new Set(["grave", "hand", "mana", "shield", "deck", "hyper", "gr"]);
const ZN = {
  deckbottom: "山札の下",
  under: "下のカード",
  deck: "山札",
  hand: "手札",
  battle: "バトルゾーン",
  mana: "マナゾーン",
  shield: "シールド",
  grave: "墓地",
  hyper: "超次元",
  gr: "超GR",
  look: "見ているカード",
  use: "使う",
  abyss: "深淵ゾーン",
};
// 攻撃中のカード（ハイパーモード中なら印をつける：条件「ハイパーモード状態の」用）
const atC = (at) => (at && at.hy ? { ...at.c, _hy: 1 } : at && at.c);
// タマシード/クリーチャーの「〜なければ、バトルゾーンにあるこのタマシードはクリーチャーとして扱わない」を読む（{ civ, n } か { grave }）
const TC_RULE = new WeakMap();
const tamaCreRule = (c) => {
  if (!c || !/タマシード/.test(c.t || "") || !/クリーチャー/.test(c.t || "")) return null;
  if (TC_RULE.has(c)) return TC_RULE.get(c);
  const e = c.e || "";
  let m, r = null;
  if ((m = e.match(/自分の、?(光|水|闇|火|自然)の、?クリーチャーまたは(?:(?:光|水|闇|火|自然)の)?タマシードが合計(\d+)つ以上なければ、バトルゾーンにあるこのタマシードはクリーチャーとして扱わない/))) r = { civ: m[1], n: +m[2] };
  else if ((m = e.match(/自分の墓地にカードが(\d+)枚以上なければ、バトルゾーンにあるこのタマシードはクリーチャーとして扱わない/))) r = { grave: +m[1] };
  if (e) TC_RULE.set(c, r); // 効果文を読み込む前は覚えない
  return r;
};
// 担当 a21：一人回し・対戦で覚えておく操作（戻す・ログ）の数。確かめる用に window.__histMax で変えられる
const histMax = () => Math.max(20, (typeof window !== "undefined" && +window.__histMax) || 300);
const SHORT = { deck: "山札", hand: "手札", battle: "バトル", mana: "マナ", shield: "シールド", grave: "墓地", hyper: "超次元", gr: "超GR", look: "見ている", use: "使う" };

function setup(rows, first) {
  const cards = {};
  // use：使っている（唱えて解決中の）カード
  const z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [], abyss: [] };
  let k = 0;
  rows.forEach((x) => {
    const zone = cardZone(x.c);
    for (let i = 0; i < x.q; i++) {
      const id = `c${k++}`;
      const hp = hyperPair(x.c);
      cards[id] = { id, n: x.n, c: hp ? hp.off : x.c, tap: false, up: zone !== "main", under: [], ...(hp ? { hp } : {}) };
      if (zone === "hyper") z.hyper.push(id);
      else if (zone === "gr") z.gr.push(id);
      else if (zone === "special") z.battle.push(id); // 禁断などはゲーム開始時にバトルゾーンへ
      else z.deck.push(id);
    }
  });
  z.deck = shuffle(z.deck);
  z.gr = shuffle(z.gr);
  startPlace(cards, z);
  z.shield = z.deck.splice(0, 5);
  z.shield.forEach((id) => (cards[id] = { ...cards[id], sh0: true })); // ゲーム開始時に置いたシールド（あとから増えたものと区別する）
  z.hand = z.deck.splice(0, 5);
  startHandA14(cards, z, shuffle); // 担当 a14：「ゲーム開始時の5枚の手札に含める」（src/fx/a14.js）
  z.hand.forEach((id) => (cards[id].up = true));
  // opp：相手のシールドの枚数（攻撃の練習用）、win：ダイレクトアタックしたターン
  return { cards, z, turn: 0, first, lookFrom: null, lookUp: true, opp: 5, win: 0 };
}

// ゲーム開始時にバトルゾーンに置くカードを正しい状態にする（仮）
// ・禁断の鼓動（禁断 ～封印されしX～）：山札の上から効果文の数（なければ6）だけ裏向きで封印を付ける
// ・最終禁断フィールド（FORBIDDEN STAR）：四隅（α・β・γ・δ）に封印を1つずつ
// ・滅亡の起源 零無：零龍星雲（儀）とリンクせずに置く（儀はそれぞれバトルゾーンに置く）
// デッキに裏の面（伝説の禁断 ドキンダムX など）の名前で入っていたら、表の面にする
const FS_COR = ["α", "β", "γ", "δ"];
const backFace = (c) => {
  const db = cardsNow();
  if (!db || !c) return null;
  const nm = flipName(c, "up");
  return (nm && findCard(db, nm)) || db.list.find((x) => x.fr === c.n) || null;
};
// 超次元ゾーンのカード（ドラグハート・サイキック）の裏の面（龍解・覚醒した面）。覚醒リンク・合体のように何枚かで1体になるものは除く
const hyperBack = (c) => {
  if (!c || cardZone(c) !== "hyper") return null;
  if (/(?:覚醒リンク|合体龍解|合体|リンク)後⇒/.test(String(c.e || "").normalize("NFKC"))) return null;
  const bk = backFace(c);
  return bk && bk.n !== c.n ? bk : null;
};
function startPlace(cards, z) {
  const db = cardsNow();
  z.battle.forEach((id) => {
    let c = cards[id];
    if (c.c.fr && /禁断クリーチャー|零龍クリーチャー/.test(c.c.t || "")) {
      const f = db && findCard(db, c.c.fr);
      if (f) cards[id] = c = { ...c, n: f.n, c: f };
    }
    const t = c.c.t || "";
    const seal = (n) => {
      const out = [];
      for (let k = 0; k < n && z.deck.length; k++) {
        const top = z.deck.shift();
        cards[top] = { ...cards[top], up: false };
        out.push(top);
      }
      return out;
    };
    if (/最終禁断フィールド/.test(t)) cards[id] = { ...c, kndn: 1, fs: 1, seal: seal(4), cor: FS_COR.slice() };
    else if (/禁断の鼓動/.test(t)) {
      const m = String(c.c.e || "").normalize("NFKC").match(/封印を(\d+)つ付けて/);
      cards[id] = { ...c, kndn: 1, seal: seal(m ? +m[1] : 6) };
    } else if (/零龍の儀/.test(t)) cards[id] = { ...c, zm: 1 };
  });
  // 零龍（滅亡の起源 零無）は5枚で1枚のカード（仮）：デッキに零無（零龍）だけで、零龍星雲（儀）が入っていなければ、4種類の儀も一緒に置く
  if (db && z.battle.some((id) => cards[id].zm) && !z.battle.some((id) => /零龍星雲/.test((cards[id].c && cards[id].c.t) || ""))) {
    ["手札の儀", "墓地の儀", "破壊の儀", "復活の儀"].forEach((nm, i) => {
      const f = findCard(db, nm);
      if (!f) return;
      const id = `zr${i}`;
      cards[id] = { id, n: f.n, c: f, tap: false, up: true, under: [] };
      z.battle.push(id);
    });
  }
}

const STAT_CACHE = new WeakMap(); // 盤面（st）ごとの常在効果の計算結果
// 一時的な効果（このターン・次のターンのはじめまで…）の「いつまで」の表示と、期限の切れ方
const UNTIL_LABEL = { turn: "このターンの終わりまで", oppstart: "次の相手のターンのはじめまで", mystart: "次の自分のターンのはじめまで", oppend: "次の相手のターンの終わりまで", myend: "次の自分のターンの終わりまで" };
// 自分のターンを終えたとき（when="end"）／次の自分のターンになったとき（when="start"）に切れる一時効果を取り除く
const expireTmp = (tmp, when) =>
  (tmp || []).flatMap((t) => {
    if (when === "end") return t.until === "turn" || t.until === "oppstart" ? [] : t.until === "myend" ? (t.n > 1 ? [{ ...t, n: t.n - 1 }] : []) : [t];
    return t.until === "mystart" || t.until === "oppend" ? [] : [t];
  });
// いまの盤面から出る、プレイヤーの行動の制限（常在のものと、効果で記録した一時的なもの）。who は持ち主から見て opp／me／both
// プレイヤーを守る常在効果の条件（このクリーチャーがタップしている・シールドがない・タップしているクリーチャーがN体以上）を満たしているか
const guardOn = (s0, id, g) => !g.cond || (g.cond === "selfTap" ? !!s0.cards[id].tap : g.cond === "noShield" ? !s0.z.shield.length : g.cond.tapN ? s0.z.battle.filter((b) => s0.cards[b].tap && s0.cards[b].up !== false).length >= g.cond.tapN : false);
// いま働いている「自分は攻撃されない」効果（対戦では相手に送り、相手の攻撃を止める）：mp＝このパワー以下、lt＝このパワーより小さい、nw＝出たターンのクリーチャー、cv＝この文明
// 文明の支払い（総合ルール112.2a）：必要な文明ひとつにつき、別々のマナのカードを1枚ずつタップする。
// 多色のマナ1枚はどれか1つの文明としてしか数えない。足りない文明を返す（文明とマナの組み合わせを最大にして調べる）
const civShort = (need, pools) => {
  const own = new Array(pools.length).fill(-1);
  const tryV = (v, seen) =>
    pools.some((p, j) => {
      if (seen[j] || !p.includes(need[v])) return false;
      seen[j] = true;
      if (own[j] < 0 || tryV(own[j], seen)) return (own[j] = v), true;
      return false;
    });
  return need.filter((_, v) => !tryV(v, new Array(pools.length).fill(false)));
};
// 山札の枚数（山札の上から見ているカードも山札にあるものとして数える）
// 置いておいた見ているカードの残り（いちばん新しいもの）を、見ているカードに戻す
const unholdLook = (s) => {
  const hs = (s.lookHold || []).slice();
  const h = hs.pop();
  if (hs.length) s.lookHold = hs;
  else delete s.lookHold;
  if (!h) return;
  const ids = h.ids.filter((id) => s.cards[id] && !Object.values(s.z).some((v) => v.includes(id)));
  if (!ids.length) return;
  s.z.look = [...ids, ...s.z.look.filter((id) => !ids.includes(id))];
  s.lookFrom = h.from;
  s.lookUp = h.up;
  if (h.rv) s.reveal = h.rv;
};
// lookHold：メクレイドなどで使ったカードの処理が終わるまで置いておく、見ているカードの残り（山札の上にあるものとして数える）
const deckN = (s0) => s0.z.deck.length + (s0.lookFrom === "deck" || (!s0.lookFrom && s0.z.look.length) ? s0.z.look.length : 0) + (s0.lookHold || []).reduce((a, h) => a + (h.from === "deck" ? h.ids.length : 0), 0);
// 表向きのG城（シールドゾーンにあっても、常在効果はバトルゾーンのカードと同じように働く）
const castleUps = (s0) => s0.z.shield.filter((g) => s0.cards[g] && s0.cards[g].up && s0.cards[g].c && /G城/.test(s0.cards[g].c.t || ""));
const activeGuards = (s0) => {
  const out = [];
  [...s0.z.battle, ...castleUps(s0)].forEach((id) => {
    const c = s0.cards[id];
    if (!c.up || !c.c || (c.seal || []).length) return; // 封印されたクリーチャーは能力がない
    playerGuards(c.c).forEach((g) => guardOn(s0, id, g) && out.push({ ...(g.maxPow != null ? { mp: g.maxPow } : {}), ...(g.newOnly ? { nw: 1 } : {}), s: c.n }));
  });
  (s0.tmp || []).filter((t) => t.pg).forEach((t) => out.push({ ...(t.pg.maxPow != null ? { mp: t.pg.maxPow } : {}), ...(t.pg.ltPow != null ? { lt: t.pg.ltPow } : {}), ...(t.pg.civ ? { cv: t.pg.civ } : {}), s: t.srcName || "" }));
  return out;
};
const restrictionsOf = (s0) => {
  const out = [];
  [...s0.z.battle, ...castleUps(s0)].forEach((id) => {
    const c = s0.cards[id];
    if ((c.seal || []).length) return; // 封印されたクリーチャーは能力がない
    // 「これが進化クリーチャーなら」（一音の妖精）：下にカードがあれば条件を満たす
    const evoNow = (c.under || []).length > 0 || /進化/.test((c.c && c.c.t) || "");
    if (c.up && c.c) playerRestrictions(c.c).forEach((r) => out.push({ w: r.who, t: r.cond && /^これが進化クリーチャー$/.test(r.cond) && evoNow ? r.text.replace(/^これが進化クリーチャーなら、/, "") : r.text, s: c.n, u: null, c: r.cond && !(/^これが進化クリーチャー$/.test(r.cond) && evoNow) ? r.cond : "" }));
    // 自分を守る常在効果（行動の制限として読めないもの）：条件を満たしていないときは条件つきで出す
    if (c.up && c.c)
      playerGuards(c.c).forEach((g) => {
        const t = g.text.replace(/\s+/g, "");
        if (playerRestrictions(c.c).some((r) => r.text === t)) return;
        out.push({ w: "opp", t, s: c.n, u: null, c: guardOn(s0, id, g) ? "" : t.split("、")[0] });
      });
  });
  (s0.tmp || []).filter((t) => t.player).forEach((t) => out.push({ w: t.player, t: t.text.replace(/^[^、]*、/, ""), s: t.srcName, u: t.until, c: "" }));
  // 担当 s2：まだ自動で処理しない常在の制限（「このクリーチャーは召喚できない」など）も、ここに「手で確かめる」で出す
  s0.z.battle.forEach((id) => {
    const c = s0.cards[id];
    if (!c.up || !c.c || (c.seal || []).length) return;
    restrictNotesS2(c.c).filter((t) => !s7Auto(c.c, t)).forEach((t) => out.push({ w: /^相手(?:は|の)/.test(t) ? "opp" : /^(?:誰も|すべての)/.test(t) ? "both" : "me", t: /このクリーチャー|このタマシード|このカード/.test(t) ? `《${c.n}》：${t}` : t, s: c.n, u: null, c: "自動では処理しません" }));
  });
  // 担当 s7：自動で処理しない制限・置換（選ばれない・とどまる・かわりに・特殊な勝ち負けなど）も「手で処理」で出す
  s0.z.battle.forEach((id) => { const c = s0.cards[id]; if (c.up && c.c && !(c.seal || []).length) s7Notes(c.c).map((t) => contA15(c.c, t)).forEach((t) => out.push({ w: /^相手(?:は|の|が)/.test(t) ? "opp" : /^(?:誰も|すべての|いずれかの)/.test(t) ? "both" : "me", t: `《${c.n}》：${t}`, s: c.n, u: null, c: "手で処理" })); });
  // 担当 a15：自動で処理していない「〜時、」・常在の文（src/fx/a15list.js）も「手で処理」で出す
  s0.z.battle.forEach((id) => { const c = s0.cards[id]; if (c.up && c.c && !(c.seal || []).length) boardNotesA15(c.c).forEach((t) => out.push({ w: /^相手(?:は|の|が)/.test(t) ? "opp" : /^(?:誰も|すべての|いずれかの)/.test(t) ? "both" : "me", t: `《${c.n}》：${t}`, s: c.n, u: null, c: "手で処理" })); });
  return out;
};
// 見えている制限を「だれに・どんな内容か」でまとめる（同じ内容は1行に：数と出どころ付き）。side は自分から見て "me"（自分にかかる）／"opp"（相手にかかる）
const groupRestrictions = (own, theirs) => {
  const rows = [];
  const add = (r, mine) => {
    const sides = r.w === "both" ? ["me", "opp"] : [(r.w === "me") === mine ? "me" : "opp"];
    sides.forEach((side) => {
      const key = `${side}|${r.t.replace(/《[^》]*》/g, "")}|${r.u || ""}`;
      let g = rows.find((x) => x.key === key);
      if (!g) rows.push((g = { key, side, text: r.t, until: r.u, cond: r.c, n: 0, srcs: [] }));
      g.n += 1;
      if (r.s && !g.srcs.includes(r.s)) g.srcs.push(r.s);
    });
  };
  (own || []).forEach((r) => add(r, true));
  (theirs || []).forEach((r) => add(r, false));
  return rows;
};
const SH_ADD = "#2f9e8f"; // あとから増えたシールドの印の色
// EXライフ：どのクリーチャーのシールドかを色で結ぶ（バトルゾーンの並び順で色を決める）
const EX_COLORS = ["#d9822b", "#7b5cd6", "#d6457a", "#3b82c4", "#5a9e3a", "#b8860b"];
function exOwners(st) {
  const own = {}; // シールドのid → { owner, k }
  const of = {}; // クリーチャーのid → { k, n }
  let k = 0;
  st.z.battle.forEach((b) => {
    const ex = qa5ExlOf(st, b); // 担当 qa5：進化元の分も
    if (!ex.length) return;
    of[b] = { k, n: ex.length };
    ex.forEach((x) => (own[x] = { owner: b, k }));
    k += 1;
  });
  return { own, of };
}
const clone = (s) => ({ ...s, cards: { ...s.cards }, z: Object.fromEntries(Object.entries(s.z).map(([k, v]) => [k, v.slice()])) });
const costOf = (c) => {
  const k = parseInt(c && c.k, 10);
  return isNaN(k) ? null : k;
};
// ツインパクトの呪文側の面
const spellFaceOf = (c) => (c && c.b || []).find((f) => /呪文/.test(f.t || ""));
// 使う面ごとのコスト（ツインパクトの呪文側は下面のコスト）
// 両面とも呪文のツインパクト（エターナル・ブレイン／ブレイン珊瑚の仙樹など）：どちら側を唱えるか選ぶ
const bothSpells = (c) => !!c && Array.isArray(c.b) && c.b.length > 0 && /呪文/.test(c.t || "") && c.b.every((f) => /呪文/.test(f.t || ""));
const faceNames = (c) => {
  const p = String((c && c.n) || "").split("／");
  return [p[0] || "上の面", (c && c.b && c.b[0] && c.b[0].n) || p[1] || "下の面"];
};
// 下の面を唱えるとき：下の面を表の面として扱うカード（元のカードは _sw に覚える）
const swapC = (c) => {
  if (!c || !c.b || !c.b[0] || c._sw) return c;
  const f = c.b[0];
  return { ...c, c: f.c || c.c, k: f.k != null ? f.k : c.k, t: f.t || c.t, e: f.e, a: f.a, b: [{ n: faceNames(c)[0], c: c.c, k: c.k, t: c.t, e: c.e, a: c.a }], _sw: c };
};
const costFor = (c, mode) => {
  if (mode === "spell" && !isSpell(c)) {
    const f = spellFaceOf(c);
    const k = f ? costOf(f) : null;
    if (k != null) return k;
  }
  return costOf(c);
};
// ドリーム・クリーチャー：同じ名前のものがすでにバトルゾーンにいるときは、新たに出せない（進化・革命チェンジ・侵略でも同じ）
const isDream = (c) => /ドリーム・クリーチャー/.test((c && c.t) || "");
const dreamBlocked = (s, id) => !!(s.cards[id] && isDream(s.cards[id].c) && s.z.battle.some((b) => b !== id && s.cards[b].up !== false && isDream(s.cards[b].c) && s.cards[b].n === s.cards[id].n));
const isSpell = (c) => /呪文/.test((c && c.t) || "") && !/クリーチャー/.test((c && c.t) || "");

function CardBack({ w, label, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{ width: w, height: Math.round(w * 1.4), borderRadius: Math.max(3, w / 16), background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "2px solid #c9a64a", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", color: "#c9a64a", fontWeight: 700, fontSize: Math.max(10, w / 5), cursor: onClick ? "pointer" : "default", flexShrink: 0 }}
    >
      {label}
    </div>
  );
}

// タップ（横向き）・重なり（進化元など）を表せるカード
// 与えられたキーワードの短い表示
const KW_ABBR = { スピードアタッカー: "SA", ブロッカー: "ブロッカー", マッハファイター: "MF", パワード・ブレイカー: "PB", スレイヤー: "スレイヤー", ジャストダイバー: "JD", アンタップキラー: "UK", シールド・ゴー: "SG" };
const kwAbbr = (k) => KW_ABBR[k] || (/ブレイカー$/.test(k) ? null : k.replace(/\+\d+$/, "").slice(0, 5));
// glow：選べる候補は光らせる（"cand"）、選んだものは強く（"on"）、対象外は暗く（"dim"）、攻撃できるものは赤く（"atk"）
const GLOW = {
  cand: { boxShadow: "0 0 0 2px #ffd34d, 0 0 12px 3px rgba(255,200,60,.85)", animation: "dmGlow 1.2s ease-in-out infinite" },
  on: { boxShadow: "0 0 0 3px #ff6a3d, 0 0 14px 4px rgba(255,106,61,.9)" },
  atk: { boxShadow: "0 0 0 2px rgba(224,83,61,.9), 0 0 10px 2px rgba(224,83,61,.55)" },
  zone: { boxShadow: "0 0 0 2px #2fd3a0, 0 0 10px 3px rgba(47,211,160,.85)", animation: "dmGlow 1.4s ease-in-out infinite" }, // 担当 zonemark：手札以外のゾーンからいま使えるカード
};
// 担当 zonemark：ゾーンの束（マナ・墓地）を光らせる枠（中の字が薄くならないように、枠だけ点滅させる）
const ZmRing = ({ r = 8 }) => <span style={{ position: "absolute", inset: -1, zIndex: 1, borderRadius: r, pointerEvents: "none", ...GLOW.zone }} />;
// 担当 zonemark：手札以外から使えるカードの小さな印（「フシギバース」「唱える」「出せる」など）
const ZmBadge = ({ label, style }) => (
  <span data-zonemark={label} style={{ position: "absolute", left: "50%", top: -7, transform: "translateX(-50%)", zIndex: 5, maxWidth: "140%", overflow: "hidden", textOverflow: "ellipsis", padding: "0 4px", borderRadius: 7, background: "linear-gradient(135deg,#1fae7e,#e0a21a)", color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "14px", border: "1.5px solid #fff", whiteSpace: "nowrap", pointerEvents: "none", boxShadow: "0 1px 3px rgba(0,0,0,.35)", ...style }}>
    {label}
  </span>
);
// 移動の演出：行き先ごとの光の色
const FLY_C = { battle: "255,92,64", mana: "64,200,110", grave: "150,90,220", hand: "70,150,255", shield: "240,190,60", deck: "90,120,200", hyper: "200,80,200", gr: "60,200,200", look: "255,255,255" };
function Flight({ f, onDone }) {
  const ref = useRef(null);
  const ring = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.animate) return onDone();
    const dx = f.fx - f.x;
    const dy = f.fy - f.y;
    const dist = Math.hypot(dx, dy);
    const lift = Math.min(70, 24 + dist * 0.18); // 弧の高さ
    const dur = Math.round(Math.min(620, 380 + dist * 0.4));
    const rot = dx > 0 ? -9 : 9;
    const delay = f.i * 70;
    const flip = f.up0 !== f.up1;
    const r0 = f.r0 || 0;
    const r1 = f.r1 || 0;
    const a = el.animate(
      [
        { transform: `translate(${dx}px,${dy}px) scale(${f.fs}) rotate(${r0}deg)`, opacity: 1, offset: 0 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.5 - lift}px) scale(1.16) rotate(${(r0 + r1) / 2 + rot}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(0,0) scale(0.96) rotate(${r1}deg)`, opacity: 1, offset: 0.88 },
        { transform: `translate(0,0) scale(1) rotate(${r1}deg)`, opacity: 1, offset: 1 },
      ],
      { duration: dur, delay, easing: "cubic-bezier(.45,.05,.35,1)", fill: "both" }
    );
    const inner = el.firstChild;
    if (flip && inner && inner.animate) inner.animate([{ transform: `rotateY(${f.up0 ? 0 : 180}deg)` }, { transform: `rotateY(${f.up1 ? 0 : 180}deg)` }], { duration: dur * 0.7, delay: delay + dur * 0.15, easing: "ease-in-out", fill: "both" });
    if (ring.current) ring.current.animate([{ transform: "scale(.55)", opacity: 0.95 }, { transform: "scale(1.9)", opacity: 0 }], { duration: 420, delay: delay + dur * 0.86, easing: "ease-out", fill: "both" });
    const t = setTimeout(onDone, delay + dur + 380);
    return () => {
      clearTimeout(t);
      a.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const col = FLY_C[f.z] || "255,255,255";
  const face = (back) => ({ position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: back ? "rotateY(180deg)" : "none", borderRadius: Math.max(3, f.w / 14), overflow: "hidden" });
  return (
    <>
      <span ref={ring} style={{ position: "fixed", left: f.x + f.w / 2 - f.w * 0.6, top: f.y + f.h / 2 - f.w * 0.6, width: f.w * 1.2, height: f.w * 1.2, borderRadius: "50%", border: `3px solid rgba(${col},.9)`, boxShadow: `0 0 18px rgba(${col},.8), inset 0 0 12px rgba(${col},.6)`, opacity: 0 }} />
      <div ref={ref} style={{ position: "fixed", left: f.x, top: f.y, width: f.w, height: f.h, perspective: 600, filter: `drop-shadow(0 0 10px rgba(${col},.95)) drop-shadow(0 8px 10px rgba(0,0,0,.45))`, willChange: "transform" }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${f.up0 ? 0 : 180}deg)` }}>
          <div style={face(false)}>{f.c && f.c.c ? <CardImage card={f.c.c} name={f.c.n} width={f.w} style={{ height: f.h }} /> : <CardBack w={f.w} />}</div>
          <div style={face(true)}>
            <CardBack w={f.w} />
          </div>
        </div>
      </div>
    </>
  );
}
// 相手の盤面のカード：横向きのカードは横長に置く
function WideCard({ card, width, ...rest }) {
  const land = useLandscape(card);
  return <CardImage card={card} width={land ? Math.round(width * 1.4) : width} wide={land} {...rest} />;
}
function PlayCard({ cid, field, card, w: w0, onPointerDown, back, dragging, style, mark, tag, onAttack, onBlock, power, stat, glow }) {
  // 横向きのカード（フィールド・フォートレスなど）は横長に置く（タップすると縦になる）
  const land = useLandscape(field ? card.c : null) && !!field && !back && card.up;
  const w = land ? Math.round(w0 * 1.4) : w0;
  const h = land ? w0 : Math.round(w0 * 1.4);
  const inner = back || !card.up ? <CardBack w={w} /> : <CardImage card={card.c} name={card.n} width={w} wide={land} />;
  const n = (card.under || []).length;
  const g = GLOW[glow];
  return (
    <div
      className="dmCard"
      data-cid={cid}
      onPointerDown={onPointerDown}
      onDragStart={(e) => e.preventDefault()}
      style={{ width: card.tap ? h : w, height: card.tap ? w : h, position: "relative", flexShrink: 0, cursor: "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", opacity: dragging ? 0.35 : glow === "dim" ? 0.4 : 1, filter: glow === "dim" ? "grayscale(.7)" : "none", transition: "width .22s ease, height .22s ease, opacity .2s, translate .15s", ...style }}
    >
      <div style={{ position: "absolute", left: "50%", top: "50%", width: w, height: h, transform: `translate(-50%,-50%) rotate(${card.tap ? 90 : 0}deg)`, transition: "transform .25s cubic-bezier(.3,.7,.4,1.2)" }}>{inner}</div>
      {g && <span style={{ position: "absolute", inset: -1, zIndex: 1, borderRadius: Math.max(4, w / 12), pointerEvents: "none", ...g }} />}
      {power && card.up && card.c && card.c.p && (
        <span style={{ position: "absolute", left: card.tap ? 2 : "50%", bottom: card.tap ? 2 : 8, transform: card.tap ? "none" : "translateX(-50%)", zIndex: 2, padding: "0 4px", borderRadius: 6, background: stat && stat.power > stat.base ? "rgba(30,120,60,.92)" : "rgba(20,20,30,.82)", color: "#fff", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap", pointerEvents: "none" }}>{stat && stat.power !== stat.base ? `${stat.power}${stat.power > stat.base ? "↑" : ""}` : String(card.c.p).replace(/\+$/, "+")}</span>
      )}
      {stat && card.up && stat.breaks >= 2 && (
        <span title={`シールドを${stat.breaks >= 99 ? "すべて" : `${stat.breaks}つ`}ブレイク`} style={{ position: "absolute", left: card.tap ? "auto" : -5, right: card.tap ? 2 : "auto", top: card.tap ? 2 : "38%", zIndex: 3, minWidth: 18, padding: "0 3px", borderRadius: 8, background: stat.breaksUp ? "#1e783c" : "#2b2a33", color: "#fff", border: "1.5px solid #fff", fontSize: 9.5, fontWeight: 800, lineHeight: "15px", textAlign: "center", pointerEvents: "none" }}>
          {stat.breaks >= 99 ? "全" : `×${stat.breaks}`}
        </span>
      )}
      {stat && card.up && stat.granted && stat.granted.length > 0 && (
        <span style={{ position: "absolute", left: "50%", top: 3, transform: "translateX(-50%)", zIndex: 2, maxWidth: "96%", overflow: "hidden", textOverflow: "ellipsis", padding: "0 3px", borderRadius: 5, background: "rgba(30,120,60,.92)", color: "#fff", fontSize: 8.5, fontWeight: 800, whiteSpace: "nowrap", pointerEvents: "none" }}>{stat.granted.join("・")}</span>
      )}
      {stat && stat.srcState && (
        <span style={{ position: "absolute", inset: -3, zIndex: 1, borderRadius: Math.max(4, w / 12), border: stat.srcState === "on" ? "2.5px solid #2fbf62" : stat.srcState === "unk" ? "2px dashed #d9a441" : "2px dashed #9a9a9a", boxShadow: stat.srcState === "on" ? "0 0 8px rgba(47,191,98,.7)" : "none", pointerEvents: "none" }} />
      )}
      {tag && (
        <span style={{ position: "absolute", left: "50%", bottom: -2, transform: "translateX(-50%)", zIndex: 3, padding: "0 5px", borderRadius: 7, background: tag === "処理中" ? "#e0533d" : "#333", color: "#fff", fontSize: 9.5, fontWeight: 700, whiteSpace: "nowrap", pointerEvents: "none" }}>{tag}</span>
      )}
      {mark > 0 && (
        <span style={{ position: "absolute", inset: 0, zIndex: 2, borderRadius: Math.max(3, w / 16), outline: "3px solid #e0533d", outlineOffset: -1, background: "rgba(224,83,61,.18)", pointerEvents: "none" }}>
          <span style={{ position: "absolute", right: 2, top: 2, width: 18, height: 18, borderRadius: 9, background: "#e0533d", color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{mark}</span>
        </span>
      )}
      {onAttack && (
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onAttack();
          }}
          aria-label={`${card.n}で攻撃`}
          style={{ position: "absolute", right: -4, top: -6, zIndex: 4, width: 26, height: 26, borderRadius: 13, border: "2px solid #fff", background: "#e0533d", color: "#fff", fontSize: 13, lineHeight: 1, padding: 0, cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,.35)", touchAction: "manipulation" }}
        >
          ⚔
        </button>
      )}
      {onBlock && (
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onBlock();
          }}
          aria-label={`${card.n}でブロック`}
          style={{ position: "absolute", right: -4, top: -6, zIndex: 4, width: 26, height: 26, borderRadius: 13, border: "2px solid #fff", background: "#2f6fd6", color: "#fff", fontSize: 13, lineHeight: 1, padding: 0, cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,.35)", touchAction: "manipulation" }}
        >
          🛡
        </button>
      )}
      {n > 0 && (
        <span style={{ position: "absolute", left: 1, top: 1, zIndex: 1, display: "flex", alignItems: "center", gap: 1, padding: "0 4px", borderRadius: 8, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 10, fontWeight: 700, pointerEvents: "none" }}>
          <Layers size={9} />
          {n}
        </span>
      )}
    </div>
  );
}

function Sheet({ onClose, children, P, z = 30, max = "80vh", full = false, peek = false }) {
  // peek：効果・使い方を選ぶ画面。低め（画面の半分ほど）に出し、「盤面を見る」でたたんで盤面を見られるようにする
  const [mini, setMini] = useState(false);
  // full：全画面（CPUと対戦の準備画面）
  if (full)
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: z, background: P.bg, overflowY: "auto", padding: "calc(env(safe-area-inset-top, 0px) + 12px) 14px calc(env(safe-area-inset-bottom, 0px) + 16px)", boxSizing: "border-box" }}>
        <div style={{ maxWidth: 560, margin: "0 auto" }}>{children}</div>
      </div>
    );
  if (peek)
    return (
      // たたんでいる間は背景を暗くせず、盤面の上をタップするとひらき直す（盤面のカードを動かしてしまわないように、タップは受け止める）
      // 盤面の上のバー（チャット・履歴など）と、たたんだ時は下の操作ボタン（ドローなど）にはかぶせない（--dmTopB・--dmFootH は盤面が測って入れる）
      <div onClick={mini ? () => setMini(false) : onClose} style={{ position: "fixed", left: 0, right: 0, top: "var(--dmTopB, 0px)", bottom: mini ? "var(--dmFootH, 0px)" : 0, zIndex: z, background: mini ? "transparent" : "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", transition: "background .2s" }}>
        <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: mini ? "none" : "min(48vh, 480px)", overflowY: mini ? "hidden" : "auto", background: P.bg, borderRadius: "14px 14px 0 0", padding: `0 12px ${mini ? "calc(var(--dmSafeB, env(safe-area-inset-bottom, 0px)) + 4px)" : "calc(env(safe-area-inset-bottom, 0px) + 12px)"}`, boxSizing: "border-box", boxShadow: "0 -6px 16px rgba(0,0,0,.22)", borderTop: `2px solid ${P.accent}` }}>
          <button
            onClick={() => setMini(!mini)}
            style={{ position: "sticky", top: 0, zIndex: 2, display: "block", width: "100%", margin: "0 0 4px", padding: "7px 0 5px", border: "none", background: P.bg, color: P.accent, fontWeight: 700, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}
          >
            {mini ? "▲ ひらく（選ぶ画面にもどる）" : "▼ たたんで盤面を見る"}
          </button>
          <div style={{ display: mini ? "none" : "block" }}>{children}</div>
        </div>
      </div>
    );
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: z, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: max, overflowY: "auto", background: P.bg, borderRadius: "14px 14px 0 0", padding: "12px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }}>
        {children}
      </div>
    </div>
  );
}

// プレイマット：一人回し・対戦の画面だけの背景。自分の画像は端末の中（IndexedDB）にだけ保存する
const MATS = [
  { id: "none", label: "なし" },
  { id: "felt", label: "緑のフェルト", bg: "radial-gradient(ellipse at 50% 40%, #2f6b4a 0%, #1d4532 70%, #14301f 100%)" },
  { id: "navy", label: "紺", bg: "radial-gradient(ellipse at 50% 30%, #2b3f6b 0%, #18233f 75%, #0f1629 100%)" },
  { id: "wine", label: "ワイン", bg: "radial-gradient(ellipse at 50% 35%, #6b2b36 0%, #431820 75%, #2a0f14 100%)" },
  { id: "grid", label: "方眼", bg: "repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 28px), repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 1px, transparent 1px 28px), linear-gradient(160deg, #3a3f47, #1f2328)" },
  { id: "sand", label: "砂色", bg: "radial-gradient(ellipse at 50% 30%, #e9dcc0 0%, #cdb990 80%, #b9a477 100%)" },
  { id: "img", label: "自分の画像" },
];
const matDb = () =>
  new Promise((ok, ng) => {
    const r = indexedDB.open("dmlog_playmat", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("img");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ng(r.error);
  });
async function matLoad() {
  const db = await matDb();
  return new Promise((ok) => {
    const q = db.transaction("img").objectStore("img").get("mat");
    q.onsuccess = () => ok(q.result || null);
    q.onerror = () => ok(null);
  });
}
async function matSave(data) {
  const db = await matDb();
  return new Promise((ok, ng) => {
    const t = db.transaction("img", "readwrite");
    if (data) t.objectStore("img").put(data, "mat");
    else t.objectStore("img").delete("mat");
    t.oncomplete = () => ok();
    t.onerror = () => ng(t.error);
  });
}
// 選んだ画像を長い辺 1600px までに縮めて JPEG にする
function matShrink(file) {
  return new Promise((ok, ng) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.width, im.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(im.width * k);
      cv.height = Math.round(im.height * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      ng(new Error("画像を読めませんでした"));
    };
    im.src = url;
  });
}

// 対戦：相手に送る「見えている盤面」。手札・山札の中身は送らない（枚数だけ）
// 履歴の説明は、山札・シールドなど見えないところから手札に入れたカードの名前を伏せる
// エスケープ・シールド・セイバーを持つか（効果文の行頭にあるキーワード）
const hasKwLine = (c, w) => [c, ...((c && c.b) || [])].some((f) => f && f.e && new RegExp(`(?:^|\\n)\\s*${w}(?:\\s|$|[（(])`).test(String(f.e).normalize("NFKC")));
const hasEscape = (c) => hasKwLine(c, "エスケープ");
const hasSaver = (c) => hasKwLine(c, "シールド・セイバー");
const VS_RESUME = "dmlog_vs_resume"; // 担当 hunt4：対戦の途中の盤面（再読み込みから続ける）
// 担当 hunt4：見えないところ同士の動き（山札・シールド→手札、手札→山札・シールドなど）は名前を伏せて「山札から1枚を手札へ」のように送る
const VS_HID = "(?:手札|山札の上|山札|シールド|見ているカード|超GR|超次元ゾーン|重なりの下)";
const vsMask = (l) =>
  String(l || "")
    .replace(new RegExp(`((?:《[^》]+》)+)(?:を|の)(${VS_HID})から(手札|山札の上|山札の下|山札|シールド(?!（表）)(?:（裏）|ゾーン)?)(の下)?へ`, "g"), (_, ns, a, b, u) => `${a}から${(ns.match(/《/g) || []).length}枚を${b}${u || ""}へ`)
    .replace(/^シールドをブレイク：《[^》]+》/, "シールドをブレイク");
// 対戦：相手の盤面の前後をくらべて、公開されたカードの動き（公開ゾーンへ入った・公開ゾーンから出た）を返す
// → [{ n, from, to }]（from / to：battle・mana・grave・shield（表向き）・hand・deck・hshield（裏向きのシールド）・""（不明））
const PUB_Z = ["battle", "mana", "grave", "shield"];
function oppMoves(a, b) {
  if (!a || !b || a.g !== b.g || a.ph !== b.ph || b.ph === "lobby" || (b.turn || 0) < (a.turn || 0)) return [];
  const pub = (s) => ({
    battle: (s.battle || []).flatMap((x) => (x && x.n ? [x.n, ...(x.un || []).filter(Boolean)] : [])),
    mana: (s.mana || []).map((x) => x && x.n).filter(Boolean),
    grave: (s.grave || []).filter(Boolean),
    shield: (s.shield || []).filter(Boolean),
  });
  const pa = pub(a);
  const pb = pub(b);
  const diff = (x, y) => {
    const r = x.slice();
    y.forEach((n) => {
      const i = r.indexOf(n);
      if (i >= 0) r.splice(i, 1);
    });
    return r;
  };
  const added = PUB_Z.flatMap((z) => diff(pb[z], pa[z]).map((n) => ({ n, z })));
  const removed = PUB_Z.flatMap((z) => diff(pa[z], pb[z]).map((n) => ({ n, z })));
  // 見えないゾーン：枚数が増えた（減った）ところを行き先（元）とみなす
  const dh = (b.hand || 0) - (a.hand || 0);
  const dd = (b.deck || 0) - (a.deck || 0);
  const ds = (b.shield || []).filter((x) => !x).length - (a.shield || []).filter((x) => !x).length;
  const hidTo = dh > 0 ? "hand" : ds > 0 ? "hshield" : dd > 0 ? "deck" : "";
  const hidFrom = dh < 0 ? "hand" : ds < 0 ? "hshield" : dd < 0 ? "deck" : "";
  const out = [];
  added.forEach((x) => {
    const j = removed.findIndex((r) => r.n === x.n);
    if (j >= 0) {
      out.push({ n: x.n, from: removed[j].z, to: x.z });
      removed.splice(j, 1);
    } else out.push({ n: x.n, from: hidFrom, to: x.z });
  });
  removed.forEach((r) => out.push({ n: r.n, from: r.z, to: hidTo }));
  return out;
}
// 自分の場の「相手のクリーチャーはタップして出る」を、相手に渡す形に（自分の側の条件はここで見る）
function tapInOf(st, bs = {}) {
  const out = [];
  const c = (id) => st.cards[id];
  const darkN = st.z.battle.filter((id) => c(id).up && c(id).c && bzCivs(c(id).c).includes("闇") && /クリーチャー|タマシード/.test(c(id).c.t || "")).length;
  for (const id of st.z.battle) {
    const x = c(id);
    if (!x.up || !x.c || (x.seal || []).length) continue;
    for (const r of oppTapIn(x.c)) {
      if (r.k === "untap" && x.tap) continue;
      if (r.k === "tap" && !x.tap) continue;
      if (r.k === "under" && (x.under || []).length < r.n) continue;
      if (r.k === "civil" && darkN < r.n) continue;
      if (r.k === "down" && st.z.mana.filter((m) => c(m).up === false).length < r.n) continue; // 水晶武装（担当 s2）
      const o = { k: r.k, by: x.n };
      if (r.k === "lowp") o.p = (bs[id] && bs[id].power) || parseInt(x.c.p, 10) || 0;
      if (r.k === "manacost") o.n = st.z.mana.length;
      if (r.k === "oni") { o.n = r.n; o.s = st.z.shield.length; }
      out.push(o);
    }
    for (const r of s7Rules(x.c)) if (r.k === "tapin" && !r.lbl && (r.who === "opp" || r.who === "all")) out.push({ k: "s7", by: x.n, ...(r.civ ? { cv: r.civ } : {}), ...(r.notCiv ? { nv: r.notCiv } : {}) }); // 担当 s7：「相手のクリーチャーは、バトルゾーンに出す時タップして置く」「闇以外のクリーチャーは〜」
  }
  return out.length ? out : undefined;
}
function vsSnapOf(st, hist, dn = "", room = {}) {
  const c = (id) => st.cards[id];
  const exo = exOwners(st);
  const bs = room.bs || {};
  // ラビリンス：自分のシールドが相手より多ければ、自分の他のメタリカは相手に選ばれない（ns の印）
  const laby = room.os != null && st.z.shield.length > room.os ? st.z.battle.filter((id) => c(id).up && hasKwLine(c(id).c, "ラビリンス")) : [];
  // 効果で与えた「選ばれない」（s.tmp：マガーオ・マーシャル・プリンセス・暴輪ノ裁キなど）：nx（相手の効果で選ばれない）・nxs（相手の呪文だけ）
  const tns = (id) => (st.tmp || []).filter((t) => t && t.id === id && /選ばれない/.test(t.text || ""));
  const tnx = (id) => (tns(id).some((t) => !/呪文によって/.test(t.text) || /能力/.test(t.text)) ? { nx: 1 } : tns(id).length ? { nxs: 1 } : {});
  const nsel = (id) => laby.some((l) => l !== id) && c(id).up && (c(id).c.r || []).some((r) => /メタリカ/.test(r));
  // 相手が選ぶ対象の制限：「相手がクリーチャーを選ぶなら、可能ならこのクリーチャーを選ぶ」（同期の妖精：pr）・「相手がクリーチャーを選ぶ時、かわりに自分が選ぶ」（表向きのG城 ジ・オリジナル：oc）
  const hasLine = (id, re) => c(id).up !== false && !!c(id).c && [c(id).c, ...(c(id).c.b || [])].some((f) => f && f.e && re.test(f.e));
  // 攻撃誘導（lu）：相手の画面で攻撃先を決める。タップの条件はここで見る
  const lu = (id) => {
    const l = c(id).up && c(id).c && !(c(id).seal || []).length ? lureOf(c(id).c) : null;
    return l && (!l.tap || c(id).tap) ? { ...(l.pmin ? { pm: l.pmin } : {}), ...(l.cr ? { cr: 1 } : {}), ...(l.first ? { fs: 1 } : {}) } : null;
  };
  const prio = (id) => c(id).up && hasLine(id, /(?:^|\n)相手がクリーチャーを選ぶなら、可能ならこのクリーチャーを選ぶ/);
  const oc = [...st.z.battle, ...st.z.shield.filter((id) => c(id).up && /G城/.test((c(id).c && c(id).c.t) || ""))].some((id) => c(id).up && hasLine(id, /(?:^|\n)相手がクリーチャーを選ぶ時、かわりに自分が選ぶ/));
  const zbN = (st.zoroBack || []).filter((id) => st.z.hyper && st.z.hyper.includes(id)).map((id) => c(id).n); // 担当 qa5：ゾロ・ア・スタートで出すクリーチャー（出す順番は相手が決める）
  return {
    ...(zbN.length > 1 ? { zb: zbN } : {}), // 担当 qa5
    ...(oc ? { oc: 1 } : {}),
    // 担当b3：mc：相手（自分から見て）のクリーチャーは、可能ならクリーチャーを攻撃する（BUCKET-化決闘372 など）
    ...(st.z.battle.some((id) => c(id).up && c(id).c && !(c(id).seal || []).length && mustAtkCrB3(c(id).c)) ? { mc: 1 } : {}),
    // nc：クリーチャーではないカード（フィールド・フォートレス・禁断の鼓動・零龍星雲など）。攻撃されず、バトルせず、クリーチャーとして選ばれない
    battle: st.z.battle.map((id) => ({ n: c(id).up ? c(id).n : null, tap: !!c(id).tap, ...(c(id).up && c(id).c && ![c(id).c, ...(c(id).c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || "")) ? { nc: 1 } : {}), ...(nsel(id) ? { ns: 1 } : {}), ...tnx(id), ...(prio(id) ? { pr: 1 } : {}), ...(lu(id) ? { lu: lu(id) } : {}), ...(c(id).jd ? { ns: 1, na: 1 } : {}), ...((c(id).seal || []).length ? { ns: 1, na: 1, sl: c(id).seal.length } : {}), u: (c(id).under || []).length, ...(c(id).up && (c(id).under || []).length ? { un: c(id).under.map((u) => (c(u).up === false ? null : c(u).n)) /* 担当 hunt4：裏向きで下にあるカード（OMGデッキ進化など）の名前は送らない */ } : {}), ...(exo.of[id] ? { ex: exo.of[id].k } : {}), ...(c(id).hy ? { hy: 1 } : {}), ...(bs[id] && c(id).up ? { p: bs[id].power, b: bs[id].breaks } : {}), ...(c(id).aura != null && st.z.battle.includes(c(id).aura) ? { au: st.z.battle.indexOf(c(id).aura) } : {}) })), // au：付いているクリーチャーの位置（オーラ）
    mana: st.z.mana.map((id) => ({ n: c(id).n, tap: !!c(id).tap })),
    grave: st.z.grave.map((id) => c(id).n),
    shield: st.z.shield.map((id) => (c(id).up ? c(id).n : null)),
    sb: st.z.shield.map((id) => (c(id).under || []).length), // シールドの束：下にあるカードの枚数（束は1つと数える）
    sx: st.z.shield.map((id) => (exo.own[id] ? 2 + exo.own[id].k : c(id).sh0 ? 0 : 1)), // 1＝あとから増えたシールド、2以上＝EXライフ（2＋色の番号）
    rs: restrictionsOf(st), // この盤面が与えている行動の制限（相手にも見せる）
    ti: tapInOf(st, bs), // 「相手のクリーチャーはタップして出る」（条件はこちらで見て、効いているものだけ）
    mt: st.z.battle.some((id) => c(id).up && c(id).c && !(c(id).seal || []).length && (/(?:^|\n)\s*相手のカードはマナゾーンにタップして置かれる/.test(String(c(id).c.e || "").normalize("NFKC")) || ((m) => m && st.z.mana.filter((x) => c(x).up === false).length >= m.n)(manaTapS2(c(id).c)) || s7Rules(c(id).c).some((r) => r.k === "tapin" && r.who === "oppmana" && !r.lbl))) || undefined, // 担当 s2：「相手のカードはマナゾーンとバトルゾーンにタップして置かれる」・水晶武装 // 「相手のカードはマナゾーンにタップして置かれる」（邪廻 ナマハゲ＝スラム）
    pg: activeGuards(st), // いま働いている「自分は攻撃されない」効果（相手の攻撃を止める）
    hand: st.z.hand.length,
    dk: st.desN || 0, // 担当 zeron：このゲームで破壊された自分のクリーチャーの数の合計（相手の破壊の儀で数える）
    dc: st.discN || 0, // このゲームで手札から捨てた数（相手の「相手が自身の手札を捨てた時」用）
    b7: b7Snap(st), // このターンの出来事の記録（シールドが離れた・手札を捨てた数。担当b 6回目：src/fx/b7.js）
    deck: st.z.deck.length,
    lk: st.reveal && st.z.look.length ? st.z.look.map((id) => c(id).n) : undefined, // 公開中の山札のカード（相手も見られる）
    rv: st.rv || undefined, // 最後に公開したカード
    turn: st.turn,
    ended: !!st.ended,
    dn: String(dn || "").slice(0, 60), // 使っているデッキの名前（相手の記録に入る）
    dl: Array.isArray(room.dl) ? room.dl : undefined, // デッキリスト [名前, 枚数, メインか]（お互いに見られる）
    rd: !!room.rd, // 待合画面で「対戦開始」を押している
    g: room.g || 0, // この部屋で始めた対戦の数（準備がそろったか確かめる）
    ph: room.ph || "lobby",
    log: hist.entries.slice(Math.max(1, hist.idx - 14), hist.idx + 1).map((e, j) => ({ i: Math.max(1, hist.idx - 14) + j + (hist.off || 0), l: vsMask(e.label), at: e.at || 0, t: e.turn })), // 担当 a21：i は通し番号（古い操作を消しても変わらない）
  };
}

// 「相手のクリーチャーが出た時、そのターン、そのクリーチャー（相手のクリーチャーすべて）は攻撃できない」
const isNoAtkStep = (y) => !!y && ((y.k === "grant" && y.target === "last" && /^(?:この|その)ターン、そのクリーチャーは攻撃できない$/.test(y.text || "")) || (y.k === "restrict" && y.who === "opp" && /^(?:この|その)ターン、相手のクリーチャーはすべて攻撃できない$/.test(y.text || "")));
const noAtkOnEnter = (c) => {
  const r = c ? effectsOf(c, "oppenter") : null;
  const y = r && (r.steps || []).find(isNoAtkStep);
  return y ? (y.k === "restrict" ? "all" : "one") : "";
};
export default function SoloPlay({ rows, onZoom: onZoomRaw, vsAuto = "", onVsChange = null, onSoloTurn = null, onRecord = null, deckName = "", deckId = "", deckChoices = null, onPickDeck = null, onExit = null, deckVer = "", onEditDeck = null, cpu = null, cpuStart = false, deckStyles = null }) {
  const P = palette();
  const cpuMode = !!cpu; // CPU対戦（実験）：この画面はCPUが動かす（見えないところで開く）
  const onZoom = (o) => onZoomRaw(o && o.c && o.c._orig ? { ...o, c: o.c._orig } : o);
  const main = useMemo(() => rows.filter((x) => cardZone(x.c) === "main").reduce((s, x) => s + x.q, 0), [rows]);
  // 履歴：entries[i] = { label, turn, st }。いまの盤面は entries[idx].st
  const [hist, setHist] = useState(() => ({ entries: [{ label: "ゲーム開始（シャッフル・シールド5枚・手札5枚）", turn: 0, st: setup(rows, true) }], idx: 0 }));
  const st = hist.entries[hist.idx].st;
  const flyRef = useRef({ st: null, zones: null, idx: null, rects: new Map(), zr: {}, up: new Map(), key: 0 });
  const [flights, setFlights] = useState([]); // 移動の演出中のカード
  const [sel, setSel] = useState(null); // 操作メニューを開いているカード id
  const [pile, setPile] = useState(null); // 一覧を開いているゾーン
  const deckPressRef = useRef({ t: null, long: false }); // 山札：タップで1枚引く・長押しで一覧
  const [picked, setPicked] = useState([]); // 一覧で選んだカード
  const [deckOp, setDeckOp] = useState({ dir: "top", n: 3, up: true });
  const [blindOp, setBlindOp] = useState({ dir: "top", n: 1 }); // 山札の中を見ずに動かす
  const [hyPick, setHyPick] = useState(null); // ハイパー化のコスト（他のクリーチャーをタップ）を選んでいる { id, n, sel }
  const [stackFor, setStackFor] = useState(null); // 重ねる先を選んでいるカード id
  const [pay, setPay] = useState(null); // { id, to, chosen: [] } マナを選んで使う
  const [showHist, setShowHist] = useState(false);
  const [showSet, setShowSet] = useState(false);
  const [opt, setOpt] = useState(() => {
    try {
      if (cpu) return { payMana: true, overlap: false, auto: true, fxDetail: false, simple: true, mat: "none", matVeil: 45 };
      return { payMana: false, overlap: false, auto: true, fxDetail: true, simple: true, mat: "none", matVeil: 45, ...JSON.parse(localStorage.getItem("dmlog_solo_opt") || "{}") };
    } catch {
      return { payMana: false, overlap: false, auto: true, fxDetail: true, simple: true };
    }
  });
  const [msg, setMsg] = useState("");
  const [drag, setDrag] = useState(null); // { id, x, y, over }
  // 動かしているあいだは画面全体で文字を選ばない（指がカードの外の文字の上を通っても青くならない）
  const dragOn = !!drag;
  useEffect(() => {
    if (!dragOn) return;
    const root = document.documentElement;
    root.classList.add("dmNoSel");
    try {
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.rangeCount && !(document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) sel.removeAllRanges();
    } catch (e) {}
    return () => root.classList.remove("dmNoSel");
  }, [dragOn]);
  // 処理中の効果：{ src, steps, i, sel: [], all }
  const [fx, setFx] = useState(null);
  // ブレイクなどで手札に来たカードの S・トリガー・G・ストライク・S・バックの宣言（待機中の効果とは別）
  const [trigAsk, setTrigAsk0] = useState(null); // { st: [S・トリガー], gs: [G・ストライク], sb: [S・バック], off: [使わないもの "k:id"] }
  const trigAskRef = useRef(null);
  const kaihouEffRef = useRef(null); // 禁断解放・禁断爆発・零龍卍誕した時の効果（change の中から使う）
  const ritEffRef = useRef(null); // 零龍星雲の儀の効果（change の中から使う）
  // 複数選択：盤面のカードをタップで選んで、まとめて動かす（null ならオフ）
  const [multi, setMulti] = useState(null);
  // 見ているカードを戻す順番（タップした順）
  const [lookOrd, setLookOrd] = useState([]);
  const [oshv, setOshv] = useState(null); // 相手のシールドを見る（堕呪 ウキドゥ）：{ i, n }（n は相手から届いた名前。届くまで undefined）
  // ループ：自分の盤面が同じ手順で同じ状態に戻るのを2周くり返したら、ループとして宣言できる
  const loopRef = useRef({ h: [], acts: [], skip: null, snaps: [], labs: [], q: 0, skipN: new Set(), mark: null }); // 担当 loop：snaps（効果と効果のあいだの盤面・ストック）・labs（操作のログ）・mark（手で「ループ開始」した所）
  const [loopHit, setLoopHit] = useState(null);
  const [loopMarked, setLoopMarked] = useState(false); // 担当 loop：「ループ開始」を押して、1周終わりを待っている
  const [loopTimes, setLoopTimes] = useState(""); // 担当 loop：回数を自由に入れる欄
  // 担当 loop2：宣言したループ（「このループを行う」）・回数を聞く画面・保存したループ（localStorage dmlog_loops。書き出しにも入れる）
  const [loopDone, setLoopDone] = useState(null);
  const [loopAsk, setLoopAsk] = useState(null);
  const [savedLoops, setSavedLoops] = useState(() => { try { const v = JSON.parse(localStorage.getItem("dmlog_loops") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } });
  const saveLoops = (l) => { try { localStorage.setItem("dmlog_loops", JSON.stringify(l)); } catch { /* 入らなくてもよい */ } };
  const [loopList, setLoopList] = useState(false);
  const [seeView, setSeeView] = useState(null); // 効果で見たシールド（D4に敗北は許されない！など）：確認するまで見せる
  const [rsOpen, setRsOpen] = useState(false); // 行動の制限の一覧を開いている
  const [listView, setListView] = useState(false); // 対戦：お互いのデッキリストを見ている
  const [oppUnder, setOppUnder] = useState(null); // 対戦：相手のクリーチャーの下のカードを見ている { n, un: [名前] }
  const [waitSel, setWaitSel] = useState(null); // 複数の効果が待機中：どれを先に処理するか（選んでからOK）
  const [stopArm, setStopArm] = useState(null); // 「中止」を1回押した効果（もう一度押すと中止）
  const [faceAsk, setFaceAsk] = useState(null); // { ids, back: [], go(back) } 超次元ゾーンのドラグハート・サイキックをどちらの面で出すか
  const [evo, setEvo] = useState(null); // { id, to, mode, mana, alt, info, chosen } 進化元を選んでいる
  const [altPick, setAltPick] = useState(null); // 代わりのコストで使うか選んでいるカード
  const [altUse, setAltUse] = useState(null); // { id, a, from, chosen } 代わりのコストで使うために「使う」ゾーンに置いたカード
  const [useChoice, setUseChoice] = useState(null); // ツインパクトをどちらで使うか選んでいるカード
  // いちばん新しい盤面（1回の操作で続けて盤面を変えるときに使う）
  const live = useRef(st);
  const justSumRef = useRef(new Set()); // この変更で召喚して出たカード（最終禁断フィールドの封印は召喚・侵略ZEROで出たコマンドでだけ外せる）
  const noEnterRef = useRef(new Set()); // 置換効果（キャディ・ビートルなど「出る時、かわりに〜に置く」）で、バトルゾーンに出なかったカード：「出た時」は誘発しない
  live.current = st;
  const text = useCardText(true);
  // 効果文は読み込みが終わってから付く。読み込み前に始めていたら、ハイパーモードのカードを「未解放」の版に差し替える
  useEffect(() => {
    if (!text.ready) return;
    setHist((h) => {
      let ch = false;
      h.entries.forEach((e) =>
        Object.keys(e.st.cards).forEach((id) => {
          const c = e.st.cards[id];
          if (c.hp || !c.c) return;
          const hp = hyperPair(c.c);
          if (hp) {
            e.st.cards[id] = { ...c, c: hp.off, hp };
            ch = true;
          }
        })
      );
      return ch ? { ...h } : h;
    });
  }, [text.ready]);
  const fxRef = useRef(null);
  fxRef.current = fx;
  // 対戦：相手のS・トリガーなどの処理が終わるのを待つ（終わったら攻撃側に trigdone を送る）
  const busyRef = useRef(false);
  busyRef.current = !!(pay || evo);
  const trigWaitRef = useRef(null);
  const atkEndWaitRef = useRef([]); // 相手のS・トリガーの処理が終わるのを待っている、自分の攻撃の終わり（クリーチャーの id）
  const keyRef = useRef(0);
  const drawRef = useRef(false); // ターンのはじめの効果のあとにドローする
  const vsWaitRef = useRef(null); // 相手の返事を待っている自分の攻撃 { by, id }
  const pendRef = useRef([]); // バトルゾーンを離れた時に誘発した効果（盤面を変えたあとで待機に入れる）
  const queueRef = useRef(null);
  const evoPendRef = useRef([]);
  // シンカパワー：進化した直後に、待機へ入れる（効果自動処理がオフなら知らせるだけ）
  useEffect(() => {
    const pend = evoPendRef.current;
    if (!pend.length) return;
    evoPendRef.current = [];
    const seen = new Set();
    const effs = [];
    pend.forEach((p) => {
      if (seen.has(p.k + p.w.text)) return;
      seen.add(p.k + p.w.text);
      if (!live.current.cards[p.id] || !opt.auto) return flash(`シンカパワー：${p.w.text}`, 4000);
      if (!p.w.steps.length) return flash(`《${p.name}》のシンカパワーは自動で処理できません。手で処理してください：${p.w.text}`, 5000);
      effs.push(mkEff(p.id, p.name, p.w.steps.map((x) => ({ ...x, src: p.id })), "evopower"));
    });
    if (effs.length && queueRef.current) queueRef.current(effs);
  }, [hist]);
  const fxDoRef = useRef(null);
  const [dockH, setDockH] = useState(0); // 下に固定した処理パネルの高さ
  const [footH, setFootH] = useState(56); // 下の操作ボタンの高さ
  // 上のバー（ターン・対戦・チャット・ログ・設定）の下の端（画面の上から）。選ぶ画面・相手のカードの知らせをこれより下に出す
  const [topB, setTopB] = useState(0);
  const topEl = useRef(null);
  useEffect(() => {
    const el = topEl.current;
    if (!el) return;
    const upd = () => setTopB(Math.max(0, Math.round(el.getBoundingClientRect().bottom)));
    upd();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(upd) : null;
    if (ro) ro.observe(el);
    window.addEventListener("resize", upd);
    window.addEventListener("scroll", upd, true);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", upd);
      window.removeEventListener("scroll", upd, true);
    };
  });
  const [dockMin, setDockMin] = useState(false); // 処理パネルをたたむ
  // 新しい効果や待機が増えたら、たたんでいても開いて見えるようにする
  const fxSig = fx ? `${fx.key || ""}:${fx.i}:${fx.wait.length}:${waitCount(fx.wait)}` : ""; // 担当 loop2
  useEffect(() => {
    if (fxSig) setDockMin(false);
  }, [fxSig]);
  // ---- 対戦（同じ合言葉の2人をつなぐ） ----
  const [vs, setVs] = useState(null); // { room, seat, first } 部屋に入っている
  // 担当 loop2：「このループを行う」を出すか（宣言したターンの間、ループの1周のどこかの盤面にいる）・対戦で保存したループを出すか（始めの盤面のカードがそろっている）
  const loopNowZ = useMemo(() => (loopDone || (vs && savedLoops.length) ? boardZones(st) : null), [st, loopDone, vs, savedLoops]);
  const loopReady = !!(loopDone && loopNowZ && st.turn === loopDone.turn && loopDone.sigs.includes(JSON.stringify([st.turn, loopNowZ])));
  const [loopOfferOff, setLoopOfferOff] = useState([]);
  const savedOffer = vs && !cpuMode && loopNowZ && !loopReady && !loopHit && !loopMarked ? savedLoops.find((sv) => !loopOfferOff.includes(sv.id) && savedMatch(sv, loopNowZ)) || null : null;
  const [vsOpen, setVsOpen] = useState(false); // 合言葉を入れる画面
  const [cpuJob, setCpuJob] = useState(null); // CPU対戦（実験）：見えないところで開いているCPUの画面の番号
  const [cpuProf, setCpuProf] = useState(() => (labOn() && loadProfiles()[ALL_ME] ? ALL_ME : "")); // CPUがまねするプロフィール（相手のデッキ名）
  // CPU用に中を見て直したデッキ（この端末に覚える）{ name, cards:[{n,q}] }
  const [cpuCustom, setCpuCustom] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null");
      return v && Array.isArray(v.cards) && v.cards.length ? v : null;
    } catch {
      return null;
    }
  });
  const [cpuEdit, setCpuEdit] = useState(null); // 編集画面に渡すデッキ { name, cards }
  const [cpuDeck, setCpuDeck] = useState(() => (cpuCustom ? "custom" : "opp")); // "opp"＝記録した相手のデッキ／"mine"＝自分と同じデッキ
  const [cpuRev, setCpuRev] = useState(0);
  const [vsPass, setVsPass] = useState("");
  const [vsBusy, setVsBusy] = useState("");
  const [vsErr, setVsErr] = useState("");
  const [snapRetry, setSnapRetry] = useState(0);
  const [oppSnap, setOppSnap] = useState(null); // 相手の見えている盤面
  const oppSnapRef = useRef(null);
  setNoCiv(qa5JoeOn(st, oppSnap)); // 担当 qa5：希望のジョー星がバトルゾーンにある間は、すべてのカードが文明を失う
  useEffect(() => () => setNoCiv(false), []); // 担当 qa5
  useEffect(() => () => { clearInterval(trigWaitRef.current); clearTimeout(vsSnapRef.current && vsSnapRef.current.timer); }, []); // 担当 a21：画面を閉じたら、S・トリガーの終わり待ち（最長5分）と盤面の送りを止める
  const oppFxRef = useRef(false); // 相手の効果で自分のカードが動いている間
  const h3WhoRef = useRef(null); // 担当 hunt3：いま処理している相手の効果の who（相手が選んだ・ランダムなどの時だけ、かけた側にログを返す）
  const oppUseRef = useRef(null); // 相手がカードを使った時の能力を待機に入れる（最新の関数）
  const oppDesRef = useRef(null); // 担当 zeron：このターンに破壊された相手のクリーチャーの数 { k, n }（破壊の儀）
  const oppDesFxRef = useRef(null); // 担当 zeron：相手のクリーチャーが破壊された分を数えて、破壊の儀を待機に入れる（最新の関数）
  const oppDestRef = useRef(""); // 相手のエレメントが破壊された（バトルゾーン→墓地）ターン（`${turn}:${vsTurn}`）
  const oppS1Ref = useRef(null); // 担当 s1：相手の盤面の変化から、自分のカードの能力（src/fx/s1.js の s1OppHits）
  const s1Mem = useRef({}); // 担当 s1：各ターン1回・引いた枚数などの記録
  const s5Mem = useRef({}); // 担当 s5：各ターン1回・このターンの記録・「そのターンの終わりに」の予約
  const oppLossRef = useRef(null); // 相手のエレメントが破壊された・相手が手札を捨てた時の能力を待機に入れる（最新の関数）
  const oppEnterRef = useRef(null); // 相手のクリーチャーが出た時の能力を待機に入れる（最新の関数）
  const oppEnterC4Ref = useRef(null); // 担当 c（3回目）：相手のクリーチャーが召喚以外の方法で・コストを支払わずに出た時など（fx/c4.js）
  const oppDiscSpRef = useRef(null); // 担当 seikimatsu：相手が手札から呪文を捨てた時（～世紀末の善悪～）
  const oppDiscRef = useRef(null); // 相手が自身の手札を捨てた時の能力を待機に入れる（最新の関数）
  const zmDrewRef = useRef(false); // 相手の《滅亡の起源 零無》の「ゲーム開始時、相手はもう1枚カードを引く」をこのゲームで引いたか
  const zmDrawRef = useRef(null); // それを引く（最新の関数）
  oppSnapRef.current = oppSnap;
  const [gyakuPay, setGyakuPay] = useState(null); // 逆転撃：次の自分のターンのはじめに払うコスト [{ name, n, civs }]
  const [vsPeek, setVsPeek] = useState(null); // 効果で見た相手の手札（名前の一覧）。null＝まだ届いていない
  const [vsS7, setVsS7] = useState(null); // 7777777：相手が表向きにした山札の上のカード { names }（null＝まだ）
  const zoroOrdRef = useRef(null); // 担当 qa5：ゾロ・ア・スタートで出す順番（相手が決めた名前の並び）
  const [zoroPick, setZoroPick] = useState({ k: "", ord: [] }); // 担当 qa5：相手のクリーチャーを出す順番を選んでいるところ
  const [rvSeen, setRvSeen] = useState(0); // 相手が公開したカード：確認した番号（oppSnap.rv.k）
  const [vsGtop, setVsGtop] = useState(null); // ガチンコ・ジャッジで相手が見せた山札の上のカード { n }。null＝まだ届いていない
  const vsPeekRef = useRef(null);
  const [vsReqs, setVsReqs] = useState([]); // 相手から届いた効果の依頼など
  const [vsWait, setVsWait] = useState(null); // 自分の攻撃に相手が答えるのを待っている
  if (!vsWait) vsWaitRef.current = null;
  const [vsPick, setVsPick] = useState(null); // 攻撃する相手のクリーチャーを選んでいる { id }
  const [vsTurn, setVsTurn] = useState(null); // "me" | "opp"
  const vsTurnRef = useRef(null);
  vsTurnRef.current = vsTurn;
  const [oppLog, setOppLog] = useState([]); // 相手の操作の記録 [{ i, l, at, t }]
  const [oppPlay, setOppPlay] = useState(null); // 相手が使ったカード（しばらく大きく出す） { n, key }
  const [oppMove, setOppMove] = useState(null); // 相手の公開されたカードの動き（しばらく出す） { items: [{ n, from, to }], key }
  const oppPrevRef = useRef(null);
  const [oppList, setOppList] = useState(null); // 相手のゾーンの一覧 "grave" | "mana"
  const [logTab, setLogTab] = useState("all");
  const [coin, setCoin] = useState(null); // 先攻・後攻を決めるコイン { first: 自分が先攻か, key }
  const [turnBanner, setTurnBanner] = useState(null); // 「あなたのターン」を大きく出す { text, key }
  const [vsResult, setVsResult] = useState(null); // 勝ち負け { win, reason, turn, saved }
  const [recOpp, setRecOpp] = useState(""); // 記録に入れる相手の名前
  const vsResultRef = useRef(null);
  // 待合画面：対戦の前と後はここ。2人とも「対戦開始」を押したら始まる
  const [vsPhase, setVsPhase] = useState("lobby"); // "lobby" | "game"
  // 担当 お手本：お手本モード（cpuDemo.js・CpuDemo.jsx）。CPUの画面では、人がCPUのかわりに操作した判断を覚える
  const demoOn = useDemoFlag();
  const [demoQ, setDemoQ] = useState(null); // CPUの画面：いま聞いている「どうして？」（お手本1つ）
  const demoTurnsRef = useRef(new Set()); // 自分の画面：お手本だったCPUのターン（そのプレーはCPUに質問させない）
  const [demoSum, setDemoSum] = useState(null); // CPUの画面：ターンの終わりのまとめ（理由を聞いていないお手本の id）
  const [demoShowP, setDemoShowP] = useState(false); // 自分の画面：CPUの画面を前に出すか（CPUの画面が知らせる）
  const demoRef = useRef({ idx: -1, first: null, turn: -1, used: [], asked: 0, atk: 0, ready: 0, pend: [], charged: false });
  const [vsReady, setVsReady] = useState(false);
  const readyRef = useRef(false);
  readyRef.current = vsReady;
  const [gameNo, setGameNo] = useState(0); // この部屋で始めた対戦の数
  const startingRef = useRef(false);
  const [roomRec, setRoomRec] = useState([]); // この部屋での対戦の結果 [{ k, win, reason, turn, first, myDeck, oppDeck, saved }]
  const [splash, setSplash] = useState(null); // 勝ち負けを大きく出す { win, text, key }
  const [deckPick, setDeckPick] = useState(false); // 待合画面でデッキを選び直している
  const [copied, setCopied] = useState(false);
  const [matImg, setMatImg] = useState(null); // 自分のプレイマット画像（data URL）
  const [matErr, setMatErr] = useState("");
  useEffect(() => {
    let alive = true;
    matLoad()
      .then((d) => alive && setMatImg(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const oppDeckRef = useRef("");
  const cpuSeenRef = useRef(new Set()); // CPU対戦（実験）：相手のログで、もう数えた行
  // 相手のプレーを覚えるか（実験メニューを開いた自分の端末だけ・CPUとの対戦は覚えない）
  const learnOn = () => !!vs && !String(vs.room).startsWith("cpu-") && !cpuMode && labOn();
  // 自分のプレーを覚えるか（一人回し・対戦。CPUの画面では覚えない）
  const learnMe = () => !cpuMode && labOn();
  // CPU対戦（自分の画面）：CPUがわからなかった所を質問する（1ゲームに5つまで。答えはチャットで。src/CpuChat.jsx）
  const cpuRoom = () => !!vs && String(vs.room).startsWith("cpu-") && !cpuMode && labOn();
  const [chatOpen, setChatOpen] = useState(false);
  const cpuJobProf = () => {
    try {
      return (JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null") || {}).prof || "";
    } catch {
      return "";
    }
  };
  // 自分がマナに置いたとき：そのときの手札（置いたカードも入れる）を、CPUの考え方（自分の記録）で並べる
  const myChargeCands = (st0, name, pm, turn) => {
    try {
      if (!st0 || !st0.z) return [];
      const ids = [...st0.z.hand, ...st0.z.mana.filter((id) => st0.cards[id].n === name).slice(-1)];
      const seen = new Set();
      const list = ids
        .filter((id) => st0.cards[id] && st0.cards[id].c && !seen.has(st0.cards[id].n) && seen.add(st0.cards[id].n))
        .map((id) => {
          const c = st0.cards[id];
          const a = cardAttrs(c.c) || {};
          return { id, n: c.n, tags: cardTags(c.c), civ: a.civ, races: a.races, cost: a.cost || 0, multi: (a.civ || []).length > 1, dup: st0.z.hand.filter((h) => st0.cards[h].n === c.n).length - 1 };
        });
      return rankCharge(list, pm && pm.charge ? pm : null, turn || 1, { turn }).slice(0, 4).map((x) => ({ n: x.c.n, s: x.s, a: { civ: x.c.civ, cost: x.c.cost, tags: Object.keys(x.c.tags || {}), races: x.c.races } }));
    } catch {
      return [];
    }
  };
  // CPUが攻撃したときの場面（CPUから見た相手＝自分のシールド・ブロッカー）
  const cpuAtkSit = (t) => {
    const s0 = live.current;
    return { turn: t, oshield: s0.z.shield.length, oblk: s0.z.battle.filter((id) => s0.cards[id].c && !s0.cards[id].tap && cardTags(s0.cards[id].c).blocker).length };
  };
  // 同じ質問（qk が同じ）は一度だけ。数の制限はないが、似た質問を続けて聞きすぎたら・しばらく聞かない種類は聞かない（cpuAskLimit.js）
  // ca：カードの特徴（マナの質問を、似たカードごとに数える）
  const askQ = (q) => {
    if (!cpuRoom()) return;
    let ca = null;
    try {
      ca = q.card && cardDb ? cardAttrs(findCard(cardDb, q.card), q.card) : null;
    } catch {
      ca = null;
    }
    askCpu(ca ? { ...q, ca } : q);
  };
  // 自分のデッキは、デッキ名ではなく採用しているカードで見分ける（似ている記録があればそれに足す）
  const myKeyMemo = useRef({ sig: "", k: "" });
  const myKey = () => {
    const dl = myDl();
    const sig = JSON.stringify(dl);
    if (myKeyMemo.current.sig !== sig) myKeyMemo.current = { sig, k: resolveMeKey(dl) };
    return myKeyMemo.current.k;
  };
  // 相手のデッキも、見えたカードで見分ける。見分けがつくまで（カード3種類まで）は相手のログをためておく
  const oppKeyRef = useRef({ k: "", seen: new Set(), buf: new Map() });
  const myDl = () => rows.filter((x) => cardZone(x.c) === "main").map((x) => [x.n, x.q, 1]);
  const meSeenRef = useRef({ first: null, gid: "", seen: new Set(), maxT: 0 });
  useEffect(() => {
    if (!learnMe()) return;
    const r = meSeenRef.current;
    const e0 = hist.entries[0];
    if (r.first !== e0) {
      // 新しいゲーム：前のゲームが3ターン以上進んでいたら1戦と数える
      if (r.first && r.maxT >= 3) recordGame(myKey(), true, myDl());
      r.first = e0;
      r.gid = Math.random().toString(36).slice(2, 8);
      r.seen = new Set();
      r.maxT = 0;
      recordOppDeck(myKey(), myDl(), true, deckName); // CPUが同じデッキを使えるように、デッキリストも覚える
      if (cpuRoom()) askNewGame([myKey(), ALL_ME, cpuJobProf()]); // 似た質問を「しばらく聞かない」の数え（対戦の数）
    }
    const es = hist.entries.slice(1, hist.idx + 1).map((e, j) => ({ k: r.gid + ":" + (j + 1 + (hist.off || 0)), l: e.label, t: e.turn, st: e.st })); // 担当 a21：通し番号
    r.maxT = Math.max(r.maxT, ...es.map((e) => e.t || 0), 0);
    // 対戦中は、相手のデッキタイプ（相手のデッキ名）ごとの動きも覚える
    const ot = vs ? oppKeyRef.current.k : "";
    recordLog(myKey(), es.slice(-20), r.seen, true, ot); // 自分のプレーを覚える（CPUのまね・コンボの並び）
    if (cpuRoom()) {
      // CPUの質問：はじめて使ったカードの役わり・いつもは使うカードをマナに置いた理由
      const all = loadProfiles();
      const mk = myKey();
      const pm = all[mk] || {};
      const pa = all[ALL_ME] || {};
      const role = (n) => (pm.notes && pm.notes.roles && pm.notes.roles[n]) || (pa.notes && pa.notes.roles && pa.notes.roles[n]);
      const qs = r.qSeen || (r.qSeen = new Set());
      es.slice(-20).forEach((e) => {
        if (qs.has(e.k)) return;
        qs.add(e.k);
        const l = String(e.l || "");
        let m;
        if ((m = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) {
          const u = (pm.use || {})[m[1]] || (pa.use || {})[m[1]];
          const ch = Math.max((pm.charge || {})[m[1]] || 0, (pa.charge || {})[m[1]] || 0);
          if (u && u.c >= 2 && ch <= u.c / 3 + 1 && !(pm.notes && pm.notes.why && pm.notes.why[m[1]])) {
            // CPUならどれを置いたか（このときの手札を、自分の記録で並べる）
            const cands = myChargeCands(e.st, m[1], pm, e.t);
            const alt = cands.filter((x) => x.n !== m[1]).slice(0, 3);
            askQ({ kind: "charge", qk: `charge:${mk}:${m[1]}`, card: m[1], cands, sit: { turn: e.t }, turn: e.t, keys: [mk, ALL_ME], q: `《${m[1]}》をマナに置いたね。いつもは使っているカードなのに、どうして？`, t: `${e.t}ターン目${alt.length ? `・CPUなら ${alt.map((x) => `《${String(x.n).split("／")[0]}》`).join("")} を置くと思った` : ""}` });
          }
        } else if ((m = l.match(/^(?:アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:[^《]*?で)?(?:使う|唱える|コストを支払わずに召喚)/))) {
          if (!role(m[1])) askQ({ kind: "role", qk: `role:${m[1]}`, card: m[1], keys: [mk, ALL_ME], q: `《${m[1]}》はどんな時に使うカード？`, t: `あなたが${e.t}ターン目に使ったカード` });
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hist]);
  // ターンの自動開始：ゲームの最初と、対戦で相手のターンが終わったとき。処理待ちの効果がすべて終わってから「N ターン目へ」を自動で行う
  const autoRef = useRef(true);
  const showMyTurn = () => {
    setTurnBanner({ text: "あなたのターン", sub: `${(live.current.turn || 0) + 1}ターン目を始めます`, key: Date.now() });
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(120);
  };
  useEffect(() => {
    if (onVsChange) onVsChange(!!vs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!vs]);
  // 一人回しのターン（タブを移る・閉じる前の確認に使う。対戦中は 0）
  useEffect(() => {
    if (onSoloTurn) onSoloTurn(vs ? 0 : st.turn || 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.turn, !!vs]);
  // 大きな知らせは少ししたら消す
  useEffect(() => {
    if (!turnBanner) return;
    const t = setTimeout(() => setTurnBanner(null), turnBanner.ms || 2200);
    return () => clearTimeout(t);
  }, [turnBanner]);
  // 画面の大きさ（縦長・横長で盤面の並べ方を変える）
  const [vp, setVp] = useState(() => ({ w: typeof window !== "undefined" ? window.innerWidth : 390, h: typeof window !== "undefined" ? window.innerHeight : 844 }));
  useEffect(() => {
    const f = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
    };
  }, []);
  // カットイン（S・トリガーなどの大きな出来事）：{ title, sub, card: { c, n }, tone, key }
  const [cutin, setCutin] = useState(null);
  useEffect(() => {
    if (!cutin) return;
    const t = setTimeout(() => setCutin(null), cutin.ms || 1800);
    return () => clearTimeout(t);
  }, [cutin]);
  // S・トリガー・G・ストライクを使うか選ぶところに来たら、カットインで大きく知らせる（処理の中身は変えない）
  const strigStep = fx && fx.steps && fx.steps[fx.i] && (fx.steps[fx.i].k === "strig" || fx.steps[fx.i].k === "gstrike") ? fx.steps[fx.i] : null;
  const strigKey = strigStep ? `${fx.key}:${fx.i}:${strigStep.src}` : null;
  useEffect(() => {
    if (!strigKey) return;
    const c = live.current.cards[strigStep.src];
    if (!c) return;
    setCutin({ title: strigStep.k === "gstrike" ? "G・ストライク" : "S・トリガー", sub: `《${c.n}》`, card: { c: c.c, n: c.n }, tone: "trig", key: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strigKey]);
  // ターンの切り替わりを帯で知らせる（一人回しは自分のターンのはじめ、対戦は相手のターンになったとき）
  const prevTurnRef = useRef({ turn: 0, vsTurn: null });
  useEffect(() => {
    const pv = prevTurnRef.current;
    prevTurnRef.current = { turn: st.turn, vsTurn };
    if (vs) {
      if (vsTurn === "opp" && pv.vsTurn === "me") setTurnBanner({ text: "相手のターン", sub: "相手の操作を待っています", tone: "opp", ms: 1500, key: Date.now() });
      return;
    }
    if (st.turn === pv.turn + 1 && st.turn > 0) setTurnBanner({ text: "あなたのターン", sub: `${st.turn}ターン目`, ms: 1300, key: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.turn, vsTurn]);
  // 勝ち負けを大きく出したあと、待合画面へ
  useEffect(() => {
    if (!splash) return;
    const t = setTimeout(() => {
      setSplash(null);
      setVsPhase("lobby");
      setVsTurn(null);
    }, 2400);
    return () => clearTimeout(t);
  }, [splash]);
  // 2人とも「対戦開始」を押したら、部屋を作った側（p1）が先攻・後攻を決めてもらう
  useEffect(() => {
    if (!vs || vs.seat !== "p1" || vsPhase !== "lobby" || !vsReady || startingRef.current) return;
    if (!oppSnap || !oppSnap.rd || (oppSnap.g || 0) !== gameNo) return;
    startingRef.current = true;
    vsRestart(vs.room, vs.seat).catch(() => {
      startingRef.current = false;
      flash("始められませんでした。通信を確かめてください", 4000);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vs, vsPhase, vsReady, oppSnap, gameNo]);
  // 対戦が始まったら盤面をいちばん上から見せる（待合画面でスクロールした分がうしろの盤面に残るため）
  useEffect(() => {
    if (vs && vsPhase === "game") window.scrollTo(0, 0);
  }, [vsPhase, !!vs]);
  // 待合画面でデッキを変えたら、そのデッキで並べ直す
  const deckIdRef = useRef(deckId + "|" + deckVer);
  useEffect(() => {
    if (deckIdRef.current === deckId + "|" + deckVer) return;
    deckIdRef.current = deckId + "|" + deckVer;
    reset(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId, deckVer]);
  // 対戦中に山札が0枚になったら負け
  // 山札の上から見ている（吸い込むナウなど）カードは、まだ山札にある：見ているカードも別のゾーンに移ってから負け
  // 効果の途中で一瞬でも0枚になったとき（st.deck0 が増えた）も、0枚になったとみなす（104.2b）
  const deckLeft = deckN(st);
  const deck0Ref = useRef(0);
  if ((st.deck0 || 0) < deck0Ref.current) deck0Ref.current = st.deck0 || 0; // 巻き戻し・新しいゲーム
  useEffect(() => {
    const blink = (st.deck0 || 0) > deck0Ref.current;
    deck0Ref.current = st.deck0 || 0;
    if (!st.turn || (deckLeft > 0 && !blink)) return;
    // 「山札の最後の1枚を引いたことによって自分がゲームに負ける時、かわりに勝つ」（シャコガイルなど）。引いて山札がなくなったときだけ
    const saver = st.drewOut ? st.z.battle.find((id) => st.cards[id].up && /山札の最後の1枚を引いたことによって自分がゲームに負ける時、かわりに(?:自分は)?(?:ゲームに)?勝つ/.test(cleanText((st.cards[id].c || {}).e || ""))) : null;
    // 一人回し：シャコガイルなどがあれば勝ち。なければ、ルールでは負けになることを知らせる（一人回しはそのまま続けられる）
    if (!vs) {
      if (saver && !st.win) {
        const nm = st.cards[saver].n;
        change(`《${nm}》の効果：山札の最後の1枚を引いたので、負けるかわりに勝つ`, (s) => (s.win = s.win || s.turn || 1));
        flash(`《${nm}》の効果で、負けるかわりにゲームに勝ちました！`, 6000);
      } else if (!saver && !st.win) flash(`山札が0枚になりました${deckLeft > 0 ? "（効果の途中で一瞬0枚）" : ""}。ルールではここでゲームに負けです（一人回しはそのまま続けられます）`, 5000);
      return;
    }
    if (vsPhase !== "game" || !vsTurn || vsResultRef.current) return;
    if (saver) {
      const nm = st.cards[saver].n;
      change(`《${nm}》の効果：山札がなくなったので、負けるかわりに勝つ`, (s) => (s.win = s.win || s.turn || 1));
      flash(`《${nm}》の効果で、負けるかわりにゲームに勝ちました！`, 6000);
      vsDeclareWin(nm);
      return;
    }
    {
      const mg = loseSave("deckout");
      if (mg) return;
    }
    vsSend({ t: "end", reason: "deckout" });
    vsFinish(false, "deckout");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckLeft, vsTurn, st.deck0]);
  // 常に働く勝利条件：「自分のシールドが10以上あれば、自分はゲームに勝つ」（光霊姫アレフティナなど）。盤面が変わるたびに確かめる
  useEffect(() => {
    if (st.win || (vs && (vsPhase !== "game" || vsResultRef.current)) || !st.turn) return;
    for (const id of st.z.battle) {
      const c = st.cards[id];
      if (!c || !c.up || !c.c || !c.c.e) continue;
      for (const l of cleanText(c.c.e).split("\n")) {
        const m = l.trim().normalize("NFKC").match(/^(.{2,60}?)(?:であれば|あれば|なら)、(?:自分は)?ゲームに勝つ。?$/);
        const cond = m && parseIf(m[1]);
        if (!cond || !ifOk(cond)) continue;
        if (vs && (vsWinPendRef.current || winBlockRef.current.has(`${c.n}:${st.turn}`))) continue;
        change(`《${c.n}》の効果：「${m[1]}」ので、ゲームに勝つ`, (s2) => (s2.win = s2.win || s2.turn || 1));
        flash(`《${c.n}》の効果でゲームに勝ちました！`, 6000);
        if (vs) {
          vsDeclareWin(c.n);
        }
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st]);
  // 状況起因処理：パワーが0以下のクリーチャーは破壊される（703.4c）。盤面が変わるたびに確かめる
  // カードのパワーが0のクリーチャーは、読み取れない効果でパワーが決まることがあるので見ない（担当 hunt6：「0000+」で自分のパワーを決める能力が読めるものは見る。∞も見る：-∞されたら0）
  const pow0Ref = useRef("");
  useEffect(() => {
    if (!opt.auto || !st.turn || (vs && (vsPhase !== "game" || vsResultRef.current))) return;
    const bs = boardStats(st);
    const dead = Object.keys(bs).filter((id) => st.z.battle.includes(id) && powerCheckedH6(st.cards[id].c, bs[id].base, staticBuffs(st.cards[id].c)) && bs[id].power <= 0 && !(st.cards[id].seal || []).length); // 担当 hunt6：「0000+」で読めるパワーのカード（命運の守護者ティオスなど）も見る
    const key = dead.length ? `${st.turn}|${dead.join(",")}|${dead.map((id) => bs[id].power).join(",")}` : "";
    if (!dead.length || pow0Ref.current === key) return void (pow0Ref.current = key);
    pow0Ref.current = key; // 「離れない」などで残ったときに、同じ盤面でくり返さない
    change(`パワーが0以下になったので${dead.map((id) => `《${st.cards[id].n}》`).join("")}を破壊（状況起因処理）`, (s) => dead.forEach((id) => s.z.battle.includes(id) && place(s, id, "grave")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st]);
  // コインを投げ終わったら、先攻ならそのまま「あなたのターン」
  useEffect(() => {
    if (!coin) return;
    const t = setTimeout(() => {
      setCoin(null);
      if (coin.first) showMyTurn();
    }, 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coin]);
  const vsSince = useRef(0);
  const waitEndRef = useRef(null); // 担当 hunt4：相手の答えを待っている間の「ターン終了」を一度止めた
  const vsMidRef = useRef(new Set()); // 担当 hunt4：受け取ったメッセージの mid
  const vsRecv = useRef(null);
  const vsSnapRef = useRef({ last: "", timer: null });
  const { db: cardDb } = useCards(!!vs);
  // 届いたメッセージと相手の盤面を1.2秒ごとに取りに行く（画面が見えているときだけ）
  useEffect(() => {
    if (!vs) return;
    let stop = false;
    let t = null;
    let fails = 0;
    const tick = async () => {
      if (stop) return;
      if (typeof document === "undefined" || document.visibilityState !== "hidden") {
        try {
          const r = await vsPoll(vs.room, vs.seat, vsSince.current);
          if (stop) return;
          vsSince.current = r.next;
          if (r.opp) {
            if (r.opp.v !== oppVRef.current) {
              oppVRef.current = r.opp.v;
              oppActRef.current = Date.now();
            }
            setOppSnap((o) => (o && o.v === r.opp.v ? o : r.opp));
            setNoCiv(qa5JoeOn(live.current, r.opp)); // 担当 qa6：相手のジョー星
            // 相手の《滅亡の起源 零無》：ゲーム開始時、相手（自分）はもう1枚カードを引く（ゲームごとに1回）
            if (!zmDrewRef.current && Array.isArray(r.opp.battle) && r.opp.battle.some((b) => b && b.n === "滅亡の起源 零無") && zmDrawRef.current) {
              zmDrewRef.current = true;
              zmDrawRef.current();
            }
            // 公開ゾーンに入った・公開ゾーンから出たカードを、しばらく表示する（使ったカードとして出すものは除く）
            if (!oppPrevRef.current || oppPrevRef.current.v !== r.opp.v) {
              const prevSnap = oppPrevRef.current;
              oppPrevRef.current = r.opp;
              const mv = oppMoves(prevSnap, r.opp);
              // 相手が「戻す」で同じターンの操作を取り消した：何も出ないと盤面が急に変わって見えるので、取り消した操作を知らせる
              if (prevSnap && prevSnap.g === r.opp.g && prevSnap.turn === r.opp.turn && Array.isArray(prevSnap.log) && Array.isArray(r.opp.log) && r.opp.log.length) {
                const top = Math.max(...r.opp.log.map((x) => (x && x.i) || 0));
                const undone = prevSnap.log.filter((x) => x && x.i > top);
                if (undone.length && top < Math.max(...prevSnap.log.map((x) => (x && x.i) || 0))) (flash(`相手が操作を戻しました（${undone.length === 1 ? String(undone[0].l || "").slice(0, 40) : `${undone.length}つ`}）`, 4000), setOppMove(null), setOppPlay(null));
              }
              // 相手のクリーチャーが出た時（バラギアラ ＜ヴェロキボアロ.Star＞ など）
              const ent = mv.filter((x) => x.to === "battle" && x.from !== "battle");
              if (ent.length && oppEnterRef.current) oppEnterRef.current(ent.map((x) => x.n));
              if (ent.length && oppEnterC4Ref.current) oppEnterC4Ref.current(ent, prevSnap, r.opp);
              // 相手が自身の手札を捨てた時（謀遠 テレスコ＝テレス）：相手の盤面の「手札から捨てた数」が増えたぶん（自分の効果で捨てさせたときも）
              // 担当 zeron：相手のクリーチャーが破壊された数（GRクリーチャー・サイキックが戻ったものも。合計の増えた分だけ）
              if (prevSnap && prevSnap.g === r.opp.g && (r.opp.dk || 0) !== (prevSnap.dk || 0) && oppDesFxRef.current) oppDesFxRef.current((r.opp.dk || 0) - (prevSnap.dk || 0));
              if (prevSnap && prevSnap.g === r.opp.g && (r.opp.dc || 0) > (prevSnap.dc || 0) && oppDiscRef.current) oppDiscRef.current(Math.min(10, r.opp.dc - (prevSnap.dc || 0)));
              // 担当 seikimatsu：相手が手札から捨てたカード（手札→墓地。唱えたものは除く）の名前を、「相手が手札から呪文を捨てた時」に渡す
              if (prevSnap && prevSnap.g === r.opp.g && (r.opp.dc || 0) > (prevSnap.dc || 0) && oppDiscSpRef.current) {
                const seenS = new Set(Array.isArray(prevSnap.log) ? prevSnap.log.map((x) => x && x.i) : []);
                const castS = (Array.isArray(r.opp.log) ? r.opp.log : []).filter((x) => x && !seenS.has(x.i)).map((x) => String(x.l || "").match(/《([^》]+)》を(?:[^《]*?で)?唱える/)).filter(Boolean).map((m) => m[1]);
                const dn = oppDiscardedNames(mv, castS, Math.min(10, r.opp.dc - (prevSnap.dc || 0)));
                if (dn.length) oppDiscSpRef.current(dn);
              }
              // 相手がカードを使った時（禁時混成王 ドキンダンテXXII・「相手が呪文を唱えた時」など）：相手のログの新しい「使う／唱える」から
              {
                const seen0 = new Set(prevSnap && Array.isArray(prevSnap.log) ? prevSnap.log.map((x) => x && x.i) : []);
                const used = prevSnap ? (Array.isArray(r.opp.log) ? r.opp.log : []).filter((x) => x && !seen0.has(x.i)).map((x) => String(x.l || "").match(/^(?:アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：|効果：)?《([^》]+)》を(?:[^《]*?で)?(使う|唱える|コストを支払わずに召喚|召喚)/)).filter(Boolean).map((m) => ({ n: m[1], spell: m[2] === "唱える" })) : [];
                if (used.length && oppUseRef.current) oppUseRef.current(used);
                // 相手のエレメントが破壊された（バトルゾーン→墓地）時（邪龍 ジャデンカ など）。手札を捨てた時は discN で別に知らせる
                const lost = mv.filter((x) => x.to === "grave" && x.from === "battle");
                if (lost.length && oppLossRef.current) oppLossRef.current(lost);
                if (oppS1Ref.current) oppS1Ref.current(prevSnap, r.opp, mv); // 担当 s1：相手の墓地・シールド・引いた・タップした時など
              }
              if (mv.length && mv.length <= 12) {
                const seen = new Set(prevSnap && Array.isArray(prevSnap.log) ? prevSnap.log.map((x) => x && x.i) : []);
                const played = (Array.isArray(r.opp.log) ? r.opp.log : []).filter((x) => x && !seen.has(x.i)).map((x) => String(x.l || "").match(/^(?:アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:[^《]*?で)?(?:使う|唱える|コストを支払わずに召喚)/)).filter(Boolean).map((m) => m[1]);
                const items = mv.filter((x) => {
                  const i = (x.to === "battle" || x.to === "grave" || x.to === "mana") && !PUB_Z.includes(x.from) ? played.indexOf(x.n) : -1;
                  if (i >= 0) played.splice(i, 1);
                  return i < 0;
                });
                if (items.length) setOppMove({ items, key: Date.now() });
              }
            }
            if (typeof r.opp.dn === "string" && r.opp.dn) oppDeckRef.current = r.opp.dn;
            const lg = Array.isArray(r.opp.log) ? r.opp.log.filter((x) => x && typeof x === "object") : [];
            if (cpuRoom())
              lg.forEach((x) => {
                const l = String(x.l || "");
                const m = /手で処理|手動で処理/.test(l) && l.match(/《([^》]+)》/);
                if (m) askQ({ kind: "manual", qk: `manual:${m[1]}`, card: m[1], keys: [cpuJobProf()], q: `《${m[1]}》の効果がうまく使えなくて、手で処理になっちゃった。どうしたらいい？`, t: l.slice(0, 80) });
                // CPU自身のプレーについて聞く（マナに置いたカード・出したカードのタイミング・攻撃・相手のデッキの読み）
                const cp = cpuJobProf();
                const g = meSeenRef.current.gid;
                const t = +x.t || 0;
                let k;
                // 担当 お手本：お手本のターン（人がCPUのかわりに操作した）のプレーは、CPUのプレーとして聞かない
                if (t && readDemoFlag()) demoTurnsRef.current.add(t);
                if (!cp || demoTurnsRef.current.has(t)) return;
                if ((k = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) {
                  // CPUが考えた候補（CPUの画面が dmlog_cpu_cand に残す）。2枚以上あれば「この中から選んだよ」と聞く
                  let cd = null;
                  try {
                    const list = JSON.parse(localStorage.getItem("dmlog_cpu_cand") || "[]");
                    cd = (Array.isArray(list) ? list : []).filter((y) => y && y.n === k[1] && (!t || y.t === t) && Date.now() - (y.at || 0) < 10 * 60 * 1000).pop() || null;
                  } catch {
                    cd = null;
                  }
                  const cands = cd && Array.isArray(cd.cands) ? cd.cands : [];
                  if (cands.length >= 2) {
                    const others = cands.filter((y) => y.n !== k[1]);
                    askQ({ kind: "cpucharge", qk: `cpucharge:${cp}:${k[1]}>${others[0].n}`, card: k[1], cands, sit: cd.sit || { turn: t }, turn: t, keys: [cp], q: `${t}ターン目、マナに置くカードをこの中から選んだよ。どれが正しかった？`, t: `CPUの考え（点の高い順）：${cands.map((y, i) => `${"①②③④"[i] || ""}《${String(y.n).split("／")[0]}》${y.n === k[1] ? "（置いた）" : ""}`).join(" ")}` });
                  } else askQ({ kind: "cpucharge", qk: `cpucharge:${cp}:${k[1]}`, card: k[1], turn: t, sit: { turn: t }, keys: [cp], q: `${t}ターン目に《${k[1]}》をマナに置いたけど、それでよかった？` });
                }
                else if ((k = l.match(/^(?:アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:[^《]*?で)?(?:使う|唱える|コストを支払わずに召喚)/)))
                  askQ({ kind: "cpuuse", qk: `cpuuse:${g}:${k[1]}`, card: k[1], turn: t, sit: { turn: t }, keys: [cp], q: `${t}ターン目に《${k[1]}》を使ったけど、タイミングはどうだった？` });
                else if ((k = l.match(/^《([^》]+)》で相手(プレイヤーを攻撃|プレイヤーにとどめ|のクリーチャーを攻撃)/)))
                  askQ({ kind: "cpuatk", qk: `cpuatk:${g}:${t}`, card: k[1], keys: [cp], sit: cpuAtkSit(t), q: `${t}ターン目、《${k[1]}》で${/クリーチャー/.test(k[2]) ? "あなたのクリーチャー" : "あなた"}を攻撃したけど、どうだった？` });
                else if ((k = l.match(/^CPUの読み：相手は「([^」]+)」/)))
                  askQ({ kind: "cpupred", qk: `cpupred:${g}:${k[1]}`, pred: k[1], keys: [cp], q: `あなたのデッキを「${k[1]}」だと読んだけど、合ってる？` });
              });
            if (learnOn()) {
              const ok = oppKeyRef.current;
              // 担当 a21：数えた行の見分けに、相手の対戦の番号（g）も入れる（同じ部屋で続けて対戦すると、ログの番号 i が 1 からやり直しになり、2戦目からの同じ行を数えなかった）
              const lgK = lg.map((x) => ({ ...x, k: `${r.opp.g || 0}:${x.i}` }));
              const names = [...(r.opp.mana || []).map((x) => x && x.n), ...(r.opp.grave || []), ...(r.opp.battle || []).map((x) => x && x.n), ...(r.opp.shield || []), ...lg.map((x) => (String(x.l || "").match(/^(?:アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:手札から|[^《]*?で)?(?:マナゾーンへ|使う|唱える|コストを支払わずに召喚)/) || [])[1])].filter((n) => typeof n === "string" && n);
              names.forEach((n) => ok.seen.add(n));
              const dl = Array.isArray(r.opp.dl) ? r.opp.dl : null;
              if (!ok.k && (ok.seen.size >= 3 || dl)) {
                ok.k = resolveOppKey([...ok.seen], dl);
                if (ok.k) recordOppLog(ok.k, [...ok.buf.values()], cpuSeenRef.current);
                ok.buf.clear();
              }
              if (ok.k) {
                recordOppLog(ok.k, lgK, cpuSeenRef.current);
                recordSeen(ok.k, [...ok.seen]);
                if (dl) recordOppDeck(ok.k, dl, false, r.opp.dn);
              } else lgK.forEach((x) => ok.buf.set(x.k + "\u0001" + x.l, x));
            }
            if (lg.length)
              setOppLog((prev) => {
                const lo = lg[0].i;
                const hi = lg[lg.length - 1].i;
                const known = new Set(prev.map((x) => x.i + "\u0001" + x.l));
                // 新しく増えた「《X》を使う／唱える」は、相手が使ったカードとして大きく出す
                const fresh = lg.filter((x) => !known.has(x.i + "\u0001" + x.l) && x.i > (prev.length ? prev[prev.length - 1].i - 1 : -1));
                const play = [...fresh].reverse().map((x) => x.l.match(/^(アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:[^《]*?で)?(?:使う|唱える|コストを支払わずに召喚)/)).find(Boolean);
                if (play && prev.length) setOppPlay({ n: play[2], how: (play[1] || "").replace(/：$/, ""), key: Date.now() });
                return [...prev.filter((x) => x.i < lo), ...lg].filter((x) => x.i <= hi);
              });
          }
          r.items.forEach((m) => {
            if (m && m.mid) { if (vsMidRef.current.has(m.mid)) return; vsMidRef.current.add(m.mid); } // 担当 hunt4：送り直しで二重に届いたメッセージは1回だけ
            if (vsRecv.current) vsRecv.current(m);
          });
          fails = 0;
          setVsErr("");
        } catch (e) {
          fails++;
          if (fails > 2) setVsErr(VS_ERR[e.message] || "つながりにくくなっています（再接続中）");
        }
      }
      t = setTimeout(tick, fails ? Math.min(8000, 1200 * 2 ** fails) : 900);
    };
    tick();
    // 画面に戻ってきたら、待たずにすぐ最新を取りにいく
    const onVis = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(t);
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop = true;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [vs && vs.room, vs && vs.seat]);
  useEffect(() => {
    if (!oppPlay) return;
    const t = setTimeout(() => setOppPlay(null), 4000);
    return () => clearTimeout(t);
  }, [oppPlay]);
  useEffect(() => {
    if (!oppMove) return;
    const t = setTimeout(() => setOppMove(null), 4000 + Math.min(4, oppMove.items.length - 1) * 800);
    return () => clearTimeout(t);
  }, [oppMove]);
  // 自分の見えている盤面を相手に送る（変わったら0.5秒後に）
  useEffect(() => {
    if (!vs) return;
    const r = vsSnapRef.current;
    clearTimeout(r.timer);
    r.timer = setTimeout(() => {
      const snap = vsSnapOf(st, hist, deckName, { rd: vsReady && vsPhase === "lobby", g: gameNo, ph: vsPhase, bs: boardStats(st), os: oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : null, dl: vsPhase === "lobby" && roomRec.length > 0 ? (rows || []).map((x) => [x.n, x.q, cardZone(x.c) === "main" ? 1 : 0]) : undefined }); // デッキリストは対戦が終わって記録の画面になってから
      const key = JSON.stringify(snap);
      if (key === r.last) return;
      r.last = key;
      r.bad = false;
      vsSendSnap(vs.room, vs.seat, { ...snap, v: Date.now() }).catch(() => {
        r.last = "";
        r.bad = true;
        setSnapRetry((n) => n + 1); // 送れなかったら、少し待ってもう一度送る
      });
    }, 300 + (r.bad ? 1500 : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, vs, vsReady, vsPhase, gameNo, deckName, rows, roomRec.length, snapRetry, vsTurn, oppSnap]); // oppSnap：担当 s6（相手の盤面で変わるパワー「相手のクリーチャー1体につき」も送り直す。同じ中身なら送らない）
  // 担当 hunt4：対戦中の盤面をこの端末に覚える。画面を再読み込みしても、同じ合言葉で入りなおせば続きから（vsEnter で戻す）。CPU対戦の部屋は対象外
  useEffect(() => {
    if (!vs || String(vs.room).startsWith("cpu-")) return;
    if (vsPhase !== "game" || vsResult) {
      try { localStorage.removeItem(VS_RESUME); } catch { /* 入らなくてもよい */ }
      return;
    }
    const t = setTimeout(() => {
      try {
        const e = hist.entries[hist.idx];
        localStorage.setItem(VS_RESUME, JSON.stringify({ room: vs.room, seat: vs.seat, first: vs.first, g: gameNo, since: vsSince.current, turn: vsTurn, at: Date.now(), dn: deckName, e: { label: e.label, turn: e.turn, st: e.st, at: e.at }, ol: oppLog.slice(-60) }));
      } catch { /* 入りきらないときは覚えない */ }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hist, vsTurn, vs, vsPhase, gameNo, vsResult, oppLog]);
  // 無操作の見張り：お互いに IDLE_MS 操作がなければ警告を出し、IDLE_WARN 秒たっても応答がなければルームを解散する
  const IDLE_MS = (typeof window !== "undefined" && window.__idleMs) || 10 * 60 * 1000;
  const IDLE_WARN = (typeof window !== "undefined" && window.__idleWarn) || 60;
  const ownActRef = useRef(Date.now());
  const oppActRef = useRef(Date.now());
  const oppVRef = useRef(0);
  const idleDlRef = useRef(null);
  const [idleLeft, setIdleLeft] = useState(null);
  const idleEndRef = useRef(null);
  useEffect(() => {
    if (!vs) {
      idleDlRef.current = null;
      setIdleLeft(null);
      return;
    }
    ownActRef.current = Date.now();
    oppActRef.current = Date.now();
    const mark = () => {
      if (!idleDlRef.current) ownActRef.current = Date.now();
    };
    ["pointerdown", "keydown", "touchstart"].forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const iv = setInterval(() => {
      const now = Date.now();
      if (idleDlRef.current) {
        const left = Math.ceil((idleDlRef.current - now) / 1000);
        if (left <= 0) {
          idleDlRef.current = null;
          setIdleLeft(null);
          if (idleEndRef.current) idleEndRef.current(true);
        } else setIdleLeft(left);
      } else if (now - Math.max(ownActRef.current, oppActRef.current) > IDLE_MS) {
        idleDlRef.current = now + IDLE_WARN * 1000;
        setIdleLeft(IDLE_WARN);
        if (idleEndRef.current) idleEndRef.current(false);
      }
    }, 1000);
    return () => {
      clearInterval(iv);
      ["pointerdown", "keydown", "touchstart"].forEach((e) => window.removeEventListener(e, mark));
    };
  }, [vs && vs.room]);
  // Zラッシュ：対戦では、相手のシールドの数が減ったときにも（相手の盤面が届いた時に）解放する
  const oppShieldRef = useRef(null);
  useEffect(() => {
    if (!vs || !oppSnap || !Array.isArray(oppSnap.shield) || vsPhase !== "game") {
      oppShieldRef.current = null;
      return;
    }
    const nowN = oppSnap.shield.length;
    const was = oppShieldRef.current;
    oppShieldRef.current = nowN;
    if (was == null || nowN >= was) return;
    const s0 = live.current;
    const hit = s0.z.battle.filter((id) => s0.cards[id].up && s0.cards[id].hp && s0.cards[id].hp.zrush && !s0.cards[id].hy);
    if (!hit.length) return;
    change(`Zラッシュ：相手のシールドが離れたので、${hit.map((id) => `《${s0.cards[id].n}》`).join("")}のハイパーモードを解放`, (s) => hit.forEach((id) => hyperOn(s, id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oppSnap && oppSnap.shield && oppSnap.shield.length, vsPhase]);
  // 担当 a17：対戦で相手のシールドの数が変わった時（相手の盤面が届いた時）も、鬼タイムの「真上の能力を無視する」を見直す（src/fx/a17oni.js）
  useEffect(() => {
    if (!vs || !oppSnap || !Array.isArray(oppSnap.shield) || vsPhase !== "game") return;
    const on = oppSnap.shield.length;
    const s0 = live.current;
    const ol = oniFix({ cards: { ...s0.cards }, z: s0.z }, on);
    if (ol.length) change(oniLabel(ol), (s) => void oniFix(s, on));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oppSnap && oppSnap.shield && oppSnap.shield.length, vsPhase]);
  // 相手のクリーチャーがバトルゾーンを離れたとき：「他のクリーチャーが離れた時」（ダークマテリアルコンプレックスなど）
  const oppBattleRef = useRef(null);
  const oppBKey = oppSnap && Array.isArray(oppSnap.battle) ? oppSnap.battle.map((b) => (b && b.n) || "").join("\u0001") : null;
  useEffect(() => {
    if (!vs || oppBKey == null || vsPhase !== "game") {
      oppBattleRef.current = null;
      return;
    }
    const now = oppBKey ? oppBKey.split("\u0001").filter(Boolean) : [];
    const was = oppBattleRef.current;
    oppBattleRef.current = now;
    if (!was || !opt.auto) return;
    const rest = now.slice();
    const left = was.filter((n) => {
      const i = rest.indexOf(n);
      if (i >= 0) return rest.splice(i, 1), false;
      return true;
    });
    if (!left.length) return;
    const s0 = live.current;
    const effs = [];
    s0.z.battle.forEach((w) => {
      const wc = s0.cards[w];
      if (!wc.up || !wc.c) return;
      leaveWatchers(wc.c).forEach((d) => {
        if (!d.any || d.borrow) return;
        left.forEach((x) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "leaveo", { id: x })));
      });
    });
    if (effs.length && queueRef.current) queueRef.current(effs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oppBKey, vsPhase]);
  const s4PlacedRef = useRef(new Set()); // 担当 s4：この変更で place() が「かわりに〜して残る」を調べた（バトルゾーンを離れる）カード
  const onceRef = useRef(new Set()); // 「各ターンに1度」の能力を使ったか（"カードid:ターン"）
  // 担当 お手本：CPUの画面で、お手本の判断をログから読んで覚える（ログの1行と、その前の盤面）
  useEffect(() => {
    if (!cpuMode) return;
    const R = demoRef.current;
    const e0 = hist.entries[0];
    const off = hist.off || 0; // 担当 a21：R.idx は通し番号（古い操作を消しても続きから読む）
    if (R.first !== e0 || off + hist.idx < R.idx) {
      R.first = e0;
      R.idx = off + hist.idx;
      return;
    }
    const from = Math.max(0, R.idx - off);
    R.idx = off + hist.idx;
    if (!demoOn || !vs || vsPhase !== "game") return;
    try {
      hist.entries.slice(from + 1, hist.idx + 1).forEach((e, j) => demoSee(e, hist.entries[from + j].st));
      if (vsTurn === "me") R.ready = Math.max(R.ready, cpuCtx().ready || 0);
    } catch (err) {
      console.error("demo", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hist]);
  // CPUの画面：お手本で人が操作する場面か（CPUの番・CPUが攻撃を受けている・理由を聞いている）。自分の画面に知らせて前に出してもらう
  const demoShow = cpuMode && demoOn && !!vs && vsPhase === "game" && (vsTurn === "me" || !!st.oppAtk || !!demoQ || !!demoSum);
  useEffect(() => {
    if (!cpuMode) return;
    try {
      window.parent && window.parent !== window && window.parent.postMessage({ dmlogDemo: { show: demoShow } }, "*");
    } catch {
      // ignore
    }
  }, [demoShow]);
  useEffect(() => {
    if (cpuMode) return;
    const on = (e) => e && e.data && e.data.dmlogDemo && setDemoShowP(!!e.data.dmlogDemo.show);
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  // 担当 a21：端末の保存容量がいっぱいで保存できなかったら知らせる（lsSafe.js。CPUの画面からの知らせもここに来る）
  useEffect(() => {
    if (cpuMode) return;
    const on = (e) => {
      const m = `端末の保存容量がいっぱいで、${(e.detail && e.detail.what) || "データ"}を保存できませんでした。設定からデータを書き出して、いらない写真などを消してください`;
      setMsg(m);
      setTimeout(() => setMsg((x) => (x === m ? "" : x)), 7000);
    };
    window.addEventListener(STORAGE_FULL_EVENT, on);
    return () => window.removeEventListener(STORAGE_FULL_EVENT, on);
  }, [cpuMode]);
  // ここより後でフック（useState など）を呼ばないこと（下の早期 return でフックの数が変わると画面が落ちる）

  if (main < 10 && !vs) return <div style={{ padding: 16, fontSize: 13, color: P.sub }}>メインデッキに10枚以上入れると一人回しができます。</div>;

  const saveOpt = (o) => {
    setOpt(o);
    if (cpuMode) return;
    try {
      localStorage.setItem("dmlog_solo_opt", JSON.stringify(o));
    } catch {
      // ignore
    }
  };
  const flash = (m, ms = 2000) => {
    setMsg(m);
    setTimeout(() => setMsg((x) => (x === m ? "" : x)), ms);
  };
  // ハイパーモード：解放する／戻す（カードを解放中のものに差し替える）。Zラッシュ：シールドが離れたら自動で解放
  const hyperOn = (s, id) => {
    const c = s.cards[id];
    if (c && c.hp && !c.hy) s.cards[id] = { ...c, c: c.hp.on, hy: 1 };
  };
  const hyperOff = (s, id) => {
    const c = s.cards[id];
    if (c && c.hp && c.hy) s.cards[id] = { ...c, c: c.hp.off, hy: 0 };
  };
  // タマシード/クリーチャー：「自分の〇のクリーチャーまたは〇のタマシードが合計4つ以上（ダーゼンは墓地10枚以上）なければ、バトルゾーンにあるこのタマシードはクリーチャーとして扱わない」
  // 条件を満たさない間は、カードをタマシードだけのもの（パワーなし）に差し替える。バトルゾーンを離れたら元に戻す（バトルゾーン以外では常にクリーチャーでもある）
  const tamaCreFix = (s) => {
    Object.keys(s.cards).forEach((id) => {
      const x = s.cards[id];
      if (!x || !x.c) return;
      const org = x.c._tcOrg || x.c;
      const rule = tamaCreRule(org);
      if (!rule) return;
      let off = false;
      if (s.z.battle.includes(id) && x.up !== false) {
        if (rule.grave) off = s.z.grave.length < rule.grave;
        else off = s.z.battle.filter((b) => s.cards[b] && s.cards[b].up !== false && s.cards[b].c && bzCivs(s.cards[b].c).includes(rule.civ) && [s.cards[b].c, ...(s.cards[b].c.b || [])].some((f) => /クリーチャー|タマシード/.test((f && f.t) || ""))).length < rule.n;
      }
      if (off && !x.c._tcOrg) s.cards[id] = { ...x, c: { ...org, t: "タマシード", p: "", _tcOrg: org } };
      else if (!off && x.c._tcOrg) s.cards[id] = { ...x, c: org };
    });
  };
  const hyperCheck = (prev, n) => {
    // Zラッシュ：お互いどちらかのシールドが離れたとき（一人回しでは相手のシールドの数が減ったとき）
    if (!prev.z.shield.some((id) => !n.z.shield.includes(id)) && !(!vs && n.opp < prev.opp)) return;
    const hit = n.z.battle.filter((id) => n.cards[id].up && n.cards[id].hp && n.cards[id].hp.zrush && !n.cards[id].hy);
    if (!hit.length) return;
    hit.forEach((id) => hyperOn(n, id));
    setTimeout(() => flash(`Zラッシュ：${hit.map((id) => `《${n.cards[id].n}》`).join("")}のハイパーモードを解放`, 3500), 50);
  };
  // 対戦：相手のシールドが離れた（ブレイクした・効果で離れた）とき、自分のZラッシュを解放する
  const zrushOpp = () => {
    const s0 = live.current;
    const hit = s0.z.battle.filter((id) => s0.cards[id].up && s0.cards[id].hp && s0.cards[id].hp.zrush && !s0.cards[id].hy);
    if (!hit.length) return;
    change(`Zラッシュ（相手のシールドが離れた）：${hit.map((id) => `《${s0.cards[id].n}》`).join("")}のハイパーモードを解放`, (s) => hit.forEach((id) => hyperOn(s, id)));
    flash(`Zラッシュ：${hit.map((id) => `《${s0.cards[id].n}》`).join("")}のハイパーモードを解放`, 3500);
  };
  // 盤面を変える操作。label は履歴に出す説明。続けて呼んでも前の操作のあとの盤面から変える
  // 担当 e：シールドが離れた時（オシオキムーン）・このターンにシールドが置かれた・マナに置いた時のアンタップ（カサブランカ・コンダマ）
  const eCheck = (prev, n) => {
    if (n.z.shield.some((id) => !prev.z.shield.includes(id))) n.shPutT = n.turn;
    // 「カードを1枚以上自分の山札の上から墓地に置いた時、その中から1枚を手札に戻してもよい」（邪粋 ナグリアイ＝バイブス）
    const milled = n.z.grave.filter((id) => prev.z.deck.includes(id));
    if (milled.length && opt.auto) {
      const effs = n.z.battle.filter((b) => n.cards[b].up && n.cards[b].c && !(n.cards[b].seal || []).length).flatMap((b) => {
        const w = millWatcher(n.cards[b].c);
        return w ? [mkEff(b, n.cards[b].n, [{ k: "pick", from: "grave", n: w.n, upTo: false, may: w.may, to: "hand", f: {}, only: milled, cond: "山札の上から墓地に置いたカード", src: b }], "milled")] : [];
      });
      if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
    }
    // 「自分がカードを引いた時」（邪句 コトダマ＝バンデ など）：引いた1枚ごとに
    const dn = (n.drew || 0) - (prev.drew || 0);
    if (dn > 0 && opt.auto) {
      const effs = n.z.battle.filter((b) => n.cards[b].up && n.cards[b].c && !(n.cards[b].seal || []).length).flatMap((b) => drawWatchers(n.cards[b].c).flatMap((w) => Array.from({ length: Math.min(dn, 10) }, () => mkEff(b, n.cards[b].n, w.steps.map((y) => ({ ...y, src: b })), "drawn"))));
      if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
    }
    const mods = n.z.battle.filter((b) => n.cards[b].up && n.cards[b].c).map((b) => manaMods(n.cards[b].c));
    const added = n.z.mana.filter((id) => !prev.z.mana.includes(id));
    if (added.length && mods.some((m) => m.untapCharged)) added.forEach((id) => prev.z.hand.includes(id) && n.cards[id].tap && (n.cards[id] = { ...n.cards[id], tap: false }));
    const twinN = mods.filter((m) => m.twinUntap).length;
    if (added.length && twinN) {
      const twins = added.filter((id) => n.cards[id].c && n.cards[id].c.b && n.cards[id].c.b.length).length;
      const done = [];
      for (let k = 0; k < twins * twinN; k++) {
        const t = n.z.mana.find((id) => n.cards[id].tap);
        if (!t) break;
        n.cards[t] = { ...n.cards[t], tap: false };
        done.push(t);
      }
      if (twins) {
        const kn = n.z.battle.filter((b) => n.cards[b].up && n.cards[b].c && manaMods(n.cards[b].c).twinUntap).map((b) => `《${n.cards[b].n}》`)[0] || "コンダマ";
        setTimeout(() => flash(done.length ? `${kn}の効果：ツインパクトカードをマナゾーンに置いたので、${done.map((id) => `《${n.cards[id].n}》`).join("")}をアンタップしました` : `${kn}の効果：ツインパクトカードをマナゾーンに置いた（タップしているマナがないので、アンタップするカードはありません）`, 4000), 50);
      }
    }
    const left = prev.z.shield.filter((id) => !n.z.shield.includes(id));
    if (!vs && opt.auto && n.opp < prev.opp) { const ol = oppShieldLeftC5(n, prev.opp - n.opp).map((d) => mkEff(d.src, d.name, d.steps, "oppshleave")); if (ol.length) setTimeout(() => queueRef.current && queueRef.current(ol), 0); } // 担当 c（4回目）：一人回しで相手のシールドが減った時（src/fx/c5.js）
    // 担当 c（4回目）：城が要塞化していたシールドが離れたら、その城を墓地へ（src/fx/c5.js）
    { const fl = fortLeftC5(n, left); if (fl.length) setTimeout(() => change(`要塞化していたシールドが離れたので、${fl.map((id) => `《${n.cards[id].n}》`).join("")}を墓地に置く`, (s) => fl.forEach((id) => s.z.battle.includes(id) && place(s, id, "grave"))), 0); }
    // 「このクリーチャーの「EXライフ」シールドが離れた時」（バウ・M・ロマイオンなど）
    if (left.length && opt.auto) {
      const effs = n.z.battle
        .filter((b) => n.cards[b].up && n.cards[b].c && prev.cards[b] && qa5ExlOf(prev, b).some((x) => left.includes(x))) // 担当 qa5：進化元の「EXライフ」シールドも（公式Q&A 2023.6.23）
        .flatMap((b) => {
          const st = exlLeaveSteps(n.cards[b].c);
          return st ? qa5ExlOf(prev, b).filter((x) => left.includes(x)).map(() => mkEff(b, n.cards[b].n, st.map((y) => ({ ...y, src: b })), "exlleave")) : [];
        });
      if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
    }
    if (left.length && opt.auto) {
      const effs = n.z.battle.filter((b) => n.cards[b].up && n.cards[b].c).flatMap((b) =>
        // 担当b3・c3 は同じ文を読むことがあるので、b3 が読めなかったときだけ c3 を使う
        [...shieldLeaveWatchers(n.cards[b].c), ...(shieldLeaveB3(n.cards[b].c).length ? shieldLeaveB3(n.cards[b].c) : shieldLeaveC3(n.cards[b].c))].filter((w, wi) => {
          // 「各ターンに1度」：このターンにもう使ったものは出さない
          if (!w.once) return true;
          const key = `${b}:${wi}`;
          if ((n.slOnce || {})[key] === n.turn) return false;
          n.slOnce = { ...(n.slOnce || {}), [key]: n.turn };
          return true;
        }).map((w) => mkEff(b, n.cards[b].n, w.steps.map((y) => ({ ...y, src: y.src != null ? y.src : b })), "shieldleave")));
      if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
    }
  };
  // 封印をつける：山札の上から1枚ずつ、裏向きでクリーチャーの上に置く（どのゾーンにもない）
  const sealAll = (s, n) => {
    s.z.battle.forEach((id) => {
      const c = s.cards[id];
      if (!c.up || !c.c || !isCreature(c.c)) return;
      for (let k = 0; k < n && s.z.deck.length; k++) {
        const top = s.z.deck.shift();
        s.cards[top] = { ...s.cards[top], up: false };
        s.cards[id] = { ...s.cards[id], seal: [...(s.cards[id].seal || []), top] };
      }
    });
  };
  const unsealFor = (cmds, sumIds = []) => {
    const s0 = live.current;
    const effs = [];
    cmds.forEach((cid) => {
      if (!s0.cards[cid]) return;
      const cc = civsOf(s0.cards[cid].c);
      // 最終禁断フィールド（FORBIDDEN STAR）の封印は、各ターン1つだけ、闇か火のコスト5以上のコマンドを召喚か侵略ZEROで出したときだけ外せる（効果で出したときは外せない）
      const fsOk = (sumIds.includes(cid) || /侵略ZERO/.test(viaRef.current[cid] || "")) && (costOf(s0.cards[cid].c) || 0) >= 5 && cc.some((v) => v === "闇" || v === "火") && s0.fsT !== s0.turn;
      // 相手の《終焉の禁断 ドルマゲドンX》：相手（自分）は自身のクリーチャーに付いている封印を墓地に置けない
      const xLock = vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle) && oppSnapRef.current.battle.some((b) => b && b.n === "終焉の禁断 ドルマゲドンX");
      const cand = s0.z.battle.filter((id) => (s0.cards[id].seal || []).length && bzCivs(s0.cards[id].c).some((v) => cc.includes(v)) && (!s0.cards[id].fs || fsOk) && !(xLock && isCreature(s0.cards[id].c)));
      if (xLock && !cand.length && s0.z.battle.some((id) => (s0.cards[id].seal || []).length && isCreature(s0.cards[id].c))) flash("相手の《終焉の禁断 ドルマゲドンX》があるので、クリーチャーの封印は外せません");
      if (!cand.length) return;
      // 四隅の封印は、外す場所（α・β・γ・δ）を選ぶ
      const opts = cand.flatMap((id) => (s0.cards[id].cor && s0.cards[id].cor.length > 1 ? s0.cards[id].cor.map((k) => ({ text: `《${s0.cards[id].n}》の${k}の封印を外す`, steps: [{ k: "unseal", id, cor: k, src: cid }] })) : [{ text: `《${s0.cards[id].n}》の封印を外す`, steps: [{ k: "unseal", id, src: cid }] }]));
      // sba：状況起因処理（703.4j・116.4b）。ほかの待機中の効果（そのコマンドの「出た時」など）より先に処理する（nextWait・queue）
      effs.push({ ...mkEff(cid, s0.cards[cid].n, opts.length === 1 ? opts[0].steps : [{ k: "modes", n: 1, text: "コマンドが出たので、外す封印を選ぶ", options: opts }], "unseal"), sba: true });
    });
    if (effs.length && queueRef.current) queueRef.current(effs);
  };
  // 封印を1つ外して墓地へ（四隅の封印は外した場所 cor の効果を待機に入れる）。待機に入れる効果を返す
  const unsealOne = (id, cor, why = "") => {
    const t = live.current.cards[id];
    if (!t || !(t.seal || []).length) return [];
    const k = t.cor && t.cor.length ? Math.max(0, cor ? t.cor.indexOf(cor) : 0) : 0;
    const cr = t.cor && t.cor.length ? t.cor[k] : null;
    change(`${why}《${t.n}》の${cr ? `${cr}の` : ""}封印を1つ墓地へ（残り${t.seal.length - 1}）`, (s) => {
      const c = s.cards[id];
      const top = c.seal[k];
      s.cards[id] = { ...c, seal: c.seal.filter((_, i) => i !== k), ...(c.cor ? { cor: c.cor.filter((_, i) => i !== k) } : {}) };
      s.z.grave.push(top);
      s.cards[top] = { ...s.cards[top], up: true };
      if (t.fs) s.fsT = s.turn;
    });
    if (!cr || !opt.auto) return [];
    // 「（左上）α：このカードから封印が外された時、〜」
    const l = cleanText(t.c.e || "").split("\n").find((x) => new RegExp(`^(?:[（(][^）)]*[）)])?\\s*${cr}\\s*[:：]`).test(x.trim()));
    const m = l && l.match(/封印が外された時、(.*)$/);
    if (!m || /禁断爆発/.test(l)) return [];
    const steps = parseBody(m[1]);
    return steps.length ? [mkEff(id, `${t.n}（${cr}）`, steps, "unseal")] : [];
  };
  const change = (label0, fn) => {
    const n = clone(live.current);
    const prev = live.current;
    s4PlacedRef.current = new Set();
    delete n.desGo; // 担当 zeron：この動きで破壊されて超GR・超次元に戻ったクリーチャー（前の動きの分は消す）
    if (fn(n) === false) return;
    if (vs && ((oppFxRef.current && h3WhoRef.current && h3WhoRef.current !== "me" && h3WhoRef.current !== "opp") || (fxRef.current && fxRef.current.kind === "oppfx" && (fxRef.current.steps || []).some((y) => y && (y.forOpp || y.h3))))) { const mv = h3Moves(prev, n); if (mv) vsSend({ t: "actlog", l: mv }); } // 担当 hunt3：相手の効果で動いた自分のカードを、かけた側のログにも出す
    tamaCreFix(n);
    let label = label0;
    { const ol = oniFix(n, vs ? (oppSnapRef.current && Array.isArray(oppSnapRef.current.shield) ? oppSnapRef.current.shield.length : null) : n.opp); if (ol.length) label += `（${oniLabel(ol)}）`; } // 担当 a17：鬼タイムで真上の能力を無視する（src/fx/a17oni.js）
    // 担当 s4：離れるかわりに払って残る置換を選ぶ（動かさずに止めたもの）
    if (n.s4Pend) {
      const pend = n.s4Pend.filter((pd) => n.z.battle.includes(pd.id));
      delete n.s4Pend;
      if (pend.length) {
        label += `（${pend.map((pd) => `《${n.cards[pd.id].n}》`).join("・")}は置換効果を使うか選ぶまでバトルゾーンに残る）`;
        const effs = pend.map((pd) => s4PendEff(pd, n));
        setTimeout(() => queueRef.current && queueRef.current(effs), 0);
      }
    }
    if (n.a16Q) { const q = n.a16Q; delete n.a16Q; setTimeout(() => queueRef.current && queueRef.current(q.filter((x) => live.current.z.battle.includes(x.w)).map((x) => mkEff(x.w, x.n, x.steps.map((y) => ({ ...y, src: x.w })), "a16draw"))), 0); } // 担当 a16
    if (n.a15Q) { const q = n.a15Q; delete n.a15Q; setTimeout(() => queueRef.current && queueRef.current(q.filter((x) => live.current.cards[x.w]).map((x) => mkEff(x.w, x.n, x.steps.map((y) => ({ ...y, src: x.w })), "s4repl"))), 0); } // 担当 a15：置換のあとの続きの手順
    if (opt.auto) { // 担当 a18：多色カードをアンタップ（ポミリン）・山札の一番下に置いた時（ヤッタレ総長）・封印がすべてなくなった時（VV-8・髑髏魔城）（src/fx/a18.js）
      const pu = manaUntapA18(prev, n);
      if (pu.length) { pu.forEach((m) => (n.cards[m] = { ...n.cards[m], tap: false })); label += `（${pu.map((m) => `《${n.cards[m].n}》`).join("・")}をアンタップ）`; }
      const q = [...bottomDrawA18(prev, n), ...n.z.battle.filter((b) => prev.z.battle.includes(b) && n.cards[b] && n.cards[b].c && !n.cards[b].kndn && prev.cards[b] && (prev.cards[b].seal || []).length && !(n.cards[b].seal || []).length).flatMap((b) => sealGoneA18(n.cards[b].c).map((a) => ({ w: b, n: n.cards[b].n, steps: a.steps })))];
      if (q.length) setTimeout(() => queueRef.current && queueRef.current(q.filter((x) => live.current.cards[x.w]).map((x) => mkEff(x.w, x.n, x.steps.map((y) => ({ ...y, src: x.w })), "a18"))), 0);
    }
    if (n.exlMsg) {
      label += `（${n.exlMsg.join("・")}）`;
      const m = n.exlMsg.join("／");
      setTimeout(() => flash(m, 4000), 50);
      delete n.exlMsg;
    }
    if (n.reveal && !n.z.look.length) delete n.reveal; // 公開していたカードを戻した
    if (!vs && (n.opp || 0) < (prev.opp || 0)) b7OppSh(n, b7Key(n), prev.opp - n.opp); // 担当b（6回目）：一人回しで相手のシールドが減った（このターンの記録）
    // 山札の最後の1枚を引いた（手札に入った）か：シャコガイルの特殊勝利用
    if (deckN(prev) > 0 && deckN(n) === 0) n.drewOut = [...prev.z.deck, ...(prev.lookFrom === "deck" ? prev.z.look : [])].every((id) => n.z.hand.includes(id));
    else if (deckN(n) > 0 && n.drewOut) delete n.drewOut;
    // このターンに自分のバトルゾーンに出たクリーチャーの数（「各ターン1体しか出せない」で使う）
    {
      const nw = n.z.battle.filter((id) => !prev.z.battle.includes(id) && n.cards[id] && n.cards[id].c && isCreature(n.cards[id].c)).length;
      if (nw) n.putT = { t: n.turn, n: (n.putT && n.putT.t === n.turn ? n.putT.n : 0) + nw };
    }
    // 次に召喚するクリーチャーのコスト軽減：手札から自分のクリーチャーが出たら1つ使い終わる
    if ((n.nextRed || []).length) {
      const nr = n.nextRed.filter((r) => r.t === n.turn);
      const came = n.z.battle.filter((id) => prev.z.hand.includes(id) && !prev.z.battle.includes(id) && n.cards[id].c && isCreature(n.cards[id].c));
      came.forEach((id) => {
        const k = nr.findIndex((r) => matchFilter(r.f || {}, n.cards[id].c, "battle"));
        // 担当 c（7回目）：「そのクリーチャーが出た時、このターン、「スピードアタッカー」を与える」（スクランブル・チャージャー）
        if (k >= 0 && nr[k].sa) n.tmp = [...(n.tmp || []), { id, text: "このターン、「スピードアタッカー」を得る", until: "turn", power: 0, kws: ["スピードアタッカー"], bplus: 0, ref: null, srcName: nr[k].by || "", n: 1 }];
        if (k >= 0) nr.splice(k, 1);
      });
      n.nextRed = nr;
    }
    // ドラグハート・ウエポン：出した効果のクリーチャー（龍覇）に装備する。わからなければ選ぶ
    {
      const wq = n.z.battle.filter((id) => !prev.z.battle.includes(id) && n.cards[id].c && /ドラグハート・ウエポン/.test(n.cards[id].c.t || ""));
      const src = fxRef.current && fxRef.current.src;
      const cr = n.z.battle.filter((id) => n.cards[id].c && isCreature(n.cards[id].c));
      wq.forEach((id) => {
        const t = src != null && cr.includes(src) ? src : cr.length === 1 ? cr[0] : null;
        if (t != null) {
          n.cards[id] = { ...n.cards[id], cross: t };
          label += `（《${n.cards[t].n}》に装備）`;
        } else if (cr.length) setTimeout(() => queueRef.current && queueRef.current([mkEff(id, n.cards[id].n, [{ k: "crossto", src: id }], "cross")]), 0);
      });
    }
    // オーラ（310）：付いているクリーチャーがいなくなったオーラ・付け先が決まっていないオーラ
    n.z.battle.slice().forEach((id) => {
      const ac = n.cards[id];
      if (!ac || !ac.c || !isAura(ac.c)) return;
      if (ac.aura != null) {
        if (n.z.battle.includes(ac.aura)) return;
        // 付いていたクリーチャーが進化して下に置かれた：進化クリーチャーに付いたまま（310.7）。進化でなく下に置かれたら、オーラも下へ（310.8b）
        const par = parentOf(n, ac.aura);
        if (par != null && n.z.battle.includes(par)) {
          if (/進化/.test((n.cards[par].c && n.cards[par].c.t) || "")) n.cards[id] = { ...ac, aura: par };
          else {
            n.z.battle = n.z.battle.filter((x) => x !== id);
            n.cards[par] = { ...n.cards[par], under: [...(n.cards[par].under || []), id] };
            n.cards[id] = { ...ac, aura: null };
            label += `（《${ac.n}》も《${n.cards[par].n}》の下へ）`;
          }
          return;
        }
        // オーラは単独ではバトルゾーンにいられない（310.5）
        n.z.battle = n.z.battle.filter((x) => x !== id);
        n.z.grave.push(id);
        n.cards[id] = { ...ac, aura: null, tap: false, up: true };
        label += `（付いているクリーチャーがいないので《${ac.n}》は墓地へ：310.5）`;
        return;
      }
      // 新しく出た（使った）オーラ：付けるクリーチャーを選ぶ（GR召喚して付ける）手順を待機に入れる
      if (prev.z.battle.includes(id) || ac.auraQ) return;
      const from0 = zoneOf(prev, id) || "hand";
      n.cards[id] = { ...ac, auraQ: from0 === "use" ? "hand" : from0 };
      setTimeout(() => queueRef.current && queueRef.current([mkEff(id, ac.n, [{ k: "aura", src: id, kind: auraKind(ac.c) }], "aura")]), 0);
    });
    // 攻撃中のクリーチャーがバトルゾーンを離れた：自分の能力で離れたか（革命チェンジはそのときだけ使える）
    if (n.atk && prev.atk && n.atk.id === prev.atk.id && prev.z.battle.includes(n.atk.id) && !n.z.battle.includes(n.atk.id))
      n.atk = { ...n.atk, gone: fxRef.current && fxRef.current.src === n.atk.id ? "self" : "other" };
    // 封印：自分のコマンドが出たら、同じ文明の自分のクリーチャーの封印を1つ外す
    {
      const cmds = n.z.battle.filter((id) => !prev.z.battle.includes(id) && n.cards[id].c && isCreature(n.cards[id].c) && (n.cards[id].c.r || []).some((r) => /コマンド/.test(r)));
      const sumIds = cmds.filter((id) => justSumRef.current.has(id));
      justSumRef.current = new Set();
      if (cmds.length && n.z.battle.some((id) => (n.cards[id].seal || []).length)) setTimeout(() => unsealFor(cmds, sumIds), 0);
    }
    // 禁断解放・禁断爆発（仮）：禁断の鼓動・最終禁断フィールドの封印がすべてなくなったら、クリーチャー側に裏返す
    n.z.battle
      .filter((id) => n.cards[id].kndn && !(n.cards[id].seal || []).length && prev.cards[id] && (prev.cards[id].seal || []).length)
      .forEach((id) => {
        const fc = n.cards[id];
        const bk = backFace(fc.c);
        const word = fc.fs ? "禁断爆発" : "禁断解放";
        if (!bk) return void (label += `（封印がすべて外れました。${word}の面が見つからないので、手で裏返してください）`);
        n.cards[id] = { ...fc, n: bk.n, c: bk, flipFrom: { n: fc.n, c: fc.c }, kndn: 0, cor: null };
        label += `（${word}：《${fc.n}》を《${bk.n}》に裏返す）`;
        setTimeout(() => {
          flash(`${word}！《${bk.n}》`, 3500);
          if (opt.auto && queueRef.current) queueRef.current([kaihouEffRef.current && kaihouEffRef.current(id)].filter(Boolean));
        }, 0);
      });
    // 零龍星雲の儀（仮）：自分のカードの動きで儀の条件を満たしたら、《滅亡の起源 零無》にリンクするか聞く
    {
      const desIds = destroyedIds(prev, n, isCreature); // 担当 zeron：GRクリーチャー・サイキックの破壊も数える
      const desN = desIds.length;
      // ids：このターンに破壊された自分のクリーチャー（担当 a：「このターンに破壊された自分のクリーチャーをすべて墓地から出す」で使う）
      // 担当 zeron：破壊の儀はお互いのクリーチャーを数える。desN（合計）は相手に送り、desV はこのターン（対戦では自分と相手のターンを分ける）の自分の分
      const dKey = desKey(n.turn, vs, vsTurn);
      if (desN) (n.desN = (n.desN || 0) + desN), (n.desV = addDes(n.desV, dKey, desN));
      if (desN) n.desT = { t: n.turn, n: (n.desT && n.desT.t === n.turn ? n.desT.n : 0) + desN, ids: [...(n.desT && n.desT.t === n.turn ? n.desT.ids || [] : []), ...desIds] };
      if (opt.auto && n.z.battle.some((id) => n.cards[id].zm)) {
        const rit = (nm) => n.z.battle.find((id) => n.cards[id].up && n.cards[id].n === nm && /零龍星雲/.test(n.cards[id].c.t || ""));
        const hit = [];
        if (rit("墓地の儀") && n.z.grave.some((id) => !prev.z.grave.includes(id)) && n.z.grave.length >= 8) hit.push(rit("墓地の儀"));
        if (rit("復活の儀") && n.z.battle.some((id) => prev.z.grave.includes(id))) hit.push(rit("復活の儀"));
        if (rit("破壊の儀") && desN && desCount(n.desV, oppDesRef.current, dKey) >= 3) hit.push(rit("破壊の儀")); // 担当 zeron：相手のクリーチャーの分も足す
        if (hit.length) setTimeout(() => queueRef.current && queueRef.current(hit.map((g) => ritEffRef.current && ritEffRef.current(g)).filter(Boolean)), 0);
      }
    }
    // 担当 loop：シールドゾーンを離れた「EXライフ」シールドとのつながりを外す（同じカードがあとでまたシールドになっても、「EXライフ」シールドではない。
    // 前は残っていて、手札からシールドに置いたカードをブレイクすると「「EXライフ」シールドが離れた時」がもう一度誘発していた）
    {
      const gone = (prev.z.shield || []).filter((id) => !n.z.shield.includes(id));
      if (gone.length) Object.keys(n.cards).forEach((id) => { const c = n.cards[id]; if (c && c.exl && c.exl.some((x) => gone.includes(x))) n.cards[id] = { ...c, exl: c.exl.filter((x) => !gone.includes(x)) }; });
    }
    const toBottom = n.toBottom;
    if (toBottom) delete n.toBottom;
    live.current = n;
    setNoCiv(qa5JoeOn(n, oppSnapRef.current)); // 担当 qa6：ジョー星が出た・離れたらすぐ盤面の文明を切りかえる（次の描画を待たない）
    if (toBottom)
      setTimeout(() => {
        const s1 = live.current;
        const ids = toBottom.filter((t) => s1.z.battle.includes(t.id));
        if (ids.length) change(`${ids.map((t) => `《${t.by}》の効果で、《${s1.cards[t.id].n}》を山札の下へ`).join("・")}`, (s) => ids.forEach((t) => place(s, t.id, "deck", { bottom: true, noMeta: true })));
      }, 0);
    leaveCheck(prev, n);
    jingiCheck(prev, n);
    hyperCheck(prev, n);
    enterCheck(prev, n);
    untapCheck(prev, n);
    tapUntapCheck(prev, n);
    s1Check(prev, n); // 担当 s1（src/fx/s1.js）
    s5Check(prev, n); // 担当 s5（src/fx/s5.js）
    graveCheck(prev, n);
    b3GraveLeave(prev, n);
    shieldCheck(prev, n);
    scCheck(prev, n);
    sizeCheck(prev, n);
    eCheck(prev, n);
    // G城が表向きでシールドに置かれた時
    if (opt.auto) {
      const gj = n.z.shield.filter((id) => n.cards[id].up && !prev.z.shield.includes(id) && /G城/.test((n.cards[id].c && n.cards[id].c.t) || ""));
      if (gj.length) setTimeout(() => queueRef.current && queueRef.current(gj.map((id) => effFor(id, "gplace")).filter(Boolean)), 0);
      // 表向きでシールドゾーンを離れた時（神帝の黒月 ジ・オリジナル）
      const gl = prev.z.shield.filter((id) => prev.cards[id] && prev.cards[id].up && !n.z.shield.includes(id) && /G城/.test((prev.cards[id].c && prev.cards[id].c.t) || ""));
      if (gl.length) setTimeout(() => queueRef.current && queueRef.current(gl.map((id) => effFor(id, "gleave")).filter(Boolean)), 0);
    }
    mugetsuCheck(prev, n);
    if ((n.atk && zoneOf(n, n.atk.id) !== "battle") || (vsWaitRef.current && vsWaitRef.current.id && zoneOf(n, vsWaitRef.current.id) !== "battle")) atkCheck();
    loopTrack(label, n);
    setHist((h) => {
      return pushHist(h, { label, turn: n.turn, st: n, at: Date.now() }, histMax()); // 担当 a21：多すぎたら古い操作から消す（src/histTrim.js）
    });
  };
  // ループの検出：自分の盤面（ゾーンの中身と並び・タップ・表裏・重なり）の指紋を操作ごとに覚え、
  // いまの盤面が K 手前と同じで、その間の K 手の操作が、さらに K 手前の K 手とまったく同じ（2周）ならループとして知らせる
  const loopSig = (n) =>
    JSON.stringify([n.turn, Object.keys(n.z).filter((k) => k !== "look").map((k) => n.z[k].map((id) => { const c = n.cards[id]; return c ? [id, c.tap ? 1 : 0, c.up ? 1 : 0, (c.under || []).join("."), c.frz ? 1 : 0] : id; }))]);
  // 待機中の効果（ストック）の見分け：同じカードの同じ能力なら同じもの
  const stockKey = (e) => `${e.src}|${e.kind}|${e.name}|${JSON.stringify((e.steps || []).map((y) => [y.k, y.text || "", y.n || ""]))}`;
  const stockNow = () => [...((fxRef.current && fxRef.current.wait) || []), ...pendRef.current];
  const loopTrack = (label, n) => {
    const L = loopRef.current;
    if (/^ループを宣言/.test(label)) return;
    L.labs.push({ q: ++L.q, label }); // 担当 loop：長いループの見つけ方で、区切りのあいだの操作に使う
    if (L.labs.length > 3000) L.labs = L.labs.slice(-2000);
    if (!L.samples) L.samples = {};
    const stk = {};
    stockNow().forEach((e) => {
      const k = stockKey(e);
      stk[k] = (stk[k] || 0) + stockN(e); // 担当 loop2：まとめた効果（×n）
      L.samples[k] = e;
    });
    L.h.push({ sig: loopSig(n), label, opp: n.opp || 0, stk });
    if (L.h.length > 240) {
      const cut = L.h.length - 240;
      L.h = L.h.slice(cut);
      L.acts = L.acts.map((a) => ({ ...a, h: a.h - cut })).filter((a) => a.h >= 0);
    }
    const h = L.h;
    const j = h.length - 1;
    if (L.skipN.has(boardSigN(n))) return; // 担当 loop2：宣言した（「ループにしない」と言った）ループの盤面は、前の見つけ方でも聞き直さない
    for (let i = j - 1; i >= 0; i--) {
      if (h[i].sig !== h[j].sig) continue;
      const k = j - i;
      if (i - k < 0 || h[i - k].sig !== h[j].sig) break;
      let same = true;
      for (let t = 1; t <= k && same; t++) same = h[i - k + t].label === h[i + t].label;
      const labels = h.slice(i + 1, j + 1).map((e) => e.label);
      // 手でタップ・アンタップをくり返しただけなどは除く（効果やカードの使用を含むものだけ）
      // 担当 viva：相手のカードの効果を受けただけ（「相手の《〜》の効果：」。ビバの -4000 を同じクリーチャーに2回など）は、自分のループではないので除く
      // 担当 marshal：「効果を破棄」「使わない」は使ったことにしない。相手の操作・効果のログが入っているものも除く（テレスコ＝テレスが複数あって、相手が捨てるたびに
      // 誘発する「引いてもよい」を続けて破棄すると、同じ盤面に「効果を破棄」が3回並んでループと出ていた）
      if (!same || !labels.some((x) => isUse(x) && !/^相手の(?:《[^》]*》の)?効果/.test(x)) || labels.some((x) => OPP_LABEL.test(x))) break;
      // 担当 marshal：待機中の効果が減っている＝もとからあった効果を順に処理しているだけ（ループではない）
      if ([h[i - k], h[i]].some((a) => Object.keys(a.stk).some((key) => (h[j].stk[key] || 0) < a.stk[key]))) break;
      if (L.skip === h[j].sig) break;
      const acts = L.acts.filter((a) => a.h > i && a.h <= j).map((a) => a.m);
      // 1周で増えた待機中の効果（ストック）。宣言すると残りの回数分だけ待機に足す
      const gain = Object.keys(h[j].stk)
        .map((key) => ({ key, n: h[j].stk[key] - (h[i].stk[key] || 0) }))
        .filter((g) => g.n > 0)
        .map((g) => ({ ...g, e: L.samples[g.key] }));
      setLoopHit((x) => x || { k, labels, sig: h[j].sig, nsig: boardSigN(n), sigs: [], z: boardZones(n), oppD: h[j].opp - h[i].opp, acts, gain, done: 2 }); // 担当 loop2：nsig（名前で数えた盤面）も覚えて、宣言のあと新しい見つけ方でも聞き直さない
      break;
    }
  };
  // 担当 loop：効果と効果のあいだ（nextWait）で、盤面（名前で数える）と待機中の効果（ストック）を覚える。
  // 前と同じ盤面に戻り、ストックが減らずに何か増えていたら、1周でループとして知らせる（src/loopFind.js の findCycle）
  const loopSnapOf = (list) => {
    const L = loopRef.current;
    const s0 = live.current;
    if (!L.samplesN) L.samplesN = {};
    (list || []).forEach((e) => e && (L.samplesN[stockKeyN(e)] = e));
    return { sig: boardSigN(s0), z: boardZones(s0), turn: s0.turn, stk: stockMap(list), opp: s0.opp || 0, q: L.q, busy: busyList(list), oe: L.oe || 0 }; // 担当 marshal：busy・oe
  };
  const loopGainE = (gain) => gain.map((g) => ({ ...g, e: (loopRef.current.samplesN || {})[g.key] })).filter((g) => g.e);
  const loopActsIn = (qa, qb) => loopRef.current.acts.filter((a) => a.q > qa && a.q <= qb).map((a) => a.m);
  const loopSnap = (wait) => {
    if (cpuMode) return; // CPUは前の見つけ方（2周）だけ。宣言はしない
    const L = loopRef.current;
    const b = loopSnapOf([...(wait || []), ...pendRef.current]);
    L.snaps.push(b);
    if (typeof window !== "undefined" && window.__loopDebug) window.__loopDebug = L; // 確かめる用（テストが true を入れたときだけ）
    if (L.snaps.length > 400) L.snaps = L.snaps.slice(-300);
    const r = findCycle(L.snaps, L.labs, L.acts, { skip: L.skipN });
    if (!r) return;
    const a = L.snaps[r.i];
    const hit = { k: r.labels.length, labels: r.labels, nsig: b.sig, z: b.z, sigs: L.snaps.slice(r.i, r.j + 1).map((x) => x.sig), oppD: r.oppD, oppE: r.oppE, acts: loopActsIn(a.q, b.q), gain: loopGainE(r.gain), done: 1, auto1: true };
    setLoopHit((h) => h || hit);
  };
  // 担当 loop：手で宣言する（自動で見つからないとき）。「ループ開始」で今を覚え、「1周終わり」で比べる
  const loopMarkStart = () => {
    loopRef.current.mark = loopSnapOf(stockNow());
    setLoopMarked(true);
    flash("ここをループの始めにしました。1周したら画面の上の「1周終わり」を押してください", 4500);
  };
  const loopMarkEnd = () => {
    const L = loopRef.current;
    if (!L.mark) return setLoopMarked(false);
    const b = loopSnapOf(stockNow());
    const r = manualCycle(L.mark, b, L.labs, L.acts);
    if (typeof window !== "undefined" && window.__loopDebug) L.lastManual = { a: L.mark, b }; // 確かめる用
    if (!r.labels.length) return flash("まだ何も操作していません。1周したら「1周終わり」を押してください", 3500);
    const hit = { k: r.labels.length, labels: r.labels, nsig: b.sig, z: L.mark.z, savedTry: L.savedTry || null, sigs: [L.mark.sig, ...L.snaps.filter((x) => x.q > L.mark.q && x.q <= b.q).map((x) => x.sig)], oppD: r.oppD, oppE: r.oppE, acts: loopActsIn(L.mark.q, b.q), gain: loopGainE(r.gain), lost: loopGainE(r.lost), diff: r.diff, done: 1, manual: true };
    L.mark = null;
    setLoopMarked(false);
    setLoopHit(hit);
  };
  const loopSkip = (hit) => {
    if (!hit) return;
    if (hit.nsig) [hit.nsig, ...(hit.sigs || [])].forEach((g) => loopRef.current.skipN.add(g)); // 1周の途中の盤面も（同じループを別の所から数え直して、また聞かないように）
    if (hit.sig) loopRef.current.skip = hit.sig;
  };
  // ストックの表示：《マークロ》×1、《バウM》（踏み倒し×1・回収×1）のように、カードごと・能力ごとにまとめる
  const stockAbil = (e) => {
    const y = (e.steps || []).find((x) => x.k !== "finish" && x.k !== "note");
    const t = y ? stepLabel(y) : KIND[e.kind] || "";
    return t.length > 14 ? t.slice(0, 14) + "…" : t;
  };
  const stockText = (list, detail) => {
    const by = {};
    list.filter((x) => x.e).forEach(({ e, n }) => {
      n = n == null ? stockN(e) : n; // 担当 loop2
      const nm = e.name || "効果";
      by[nm] = by[nm] || {};
      const a = detail && KIND[e.kind] ? KIND[e.kind] : stockAbil(e); // 担当 loop：ループで増える効果は、どの能力かを出す
      by[nm][a] = (by[nm][a] || 0) + n;
    });
    return Object.entries(by)
      .map(([nm, ab]) => {
        const xs = Object.entries(ab);
        return xs.length === 1 && !detail ? `《${nm}》×${xs[0][1]}` : `《${nm}》（${xs.map(([a, c]) => `${a}×${c}`).join("・")}）`;
      })
      .join("、");
  };
  // ループを宣言：くり返す回数（合計）を決め、まだくり返していない分の結果（相手のシールドの増減・相手への効果・ストック）をまとめて行う
  // 担当 loop2：ストックは「×n」の1つの効果（cnt）で入れる（何万回でも効果の数は増えない）。相手への効果は1つの通信にまとめる（loopApply）。
  // 宣言のあとは見つけ方の記録を消す（宣言で足したストックを「1周で増えた」と数えて雪だるま式に増え、画面が固まっていた）。
  // 宣言したループは「このループを行う」（loopDone）にして、始めの盤面に戻ったら待機中の効果の一覧から何回でも行える。保存したループ（dmlog_loops）にも入れる
  const loopTxt = (labels) => (labels.length > 12 ? [...labels.slice(0, 5), `…（${labels.length - 10}手）…`, ...labels.slice(-5)].join(" → ") : labels.join(" → "));
  const loopApply = (L, more, times, head) => {
    const text = loopTxt(L.labels || []);
    const res = cycleText(L);
    change(`${head}：「${text}」を合計${times}回くり返す（${L.k}手で一周・1周ごとに${res}）`, (s) => {
      if (!vs && L.oppD) s.opp = Math.max(0, (s.opp || 0) + L.oppD * more);
    });
    const acts = L.acts || [];
    if (vs) vsSend({ t: "loop", times, text, k: L.k, n: more, acts: more ? acts : [], res, name: L.saved || L.name || "", shown: !!L.shown, kind: /^このループを行う/.test(head) ? "do" : "" });
    const add = [];
    (L.gain || []).forEach((g) => {
      const e = g.e ? (({ cnt, ...o }) => o)(g.e) : null; // 見本がまとめた効果（×n）でも、1つ分にしてから数を付ける
      const c = g.n * more;
      if (e && c > 0) add.push(c > 1 ? { ...e, key: ++keyRef.current, i: 0, cnt: c } : { ...e, key: ++keyRef.current, i: 0 });
    });
    if (add.length) queue(add);
    const nAdd = add.reduce((t, e) => t + stockN(e), 0);
    const capped = vs && more > ACT_CAP && acts.length;
    flash(`${/^このループを行う/.test(head) ? `このループを${times}回行いました` : `ループとして${times}回くり返しました`}${nAdd ? `（待機中の効果が${nAdd}つ増えました）` : ""}${more && acts.length ? `（相手への効果を${capped ? `${ACT_CAP}回分まで（それより多くても相手のカードがなくなるので同じです）` : `${more}回分`}送りました）` : ""}`, 4500);
  };
  const loopDeclare = (times) => {
    const L = loopHit;
    if (!L) return;
    times = Math.max(1, Math.min(LOOP_MAX, Math.floor(+times) || 0));
    const more = loopMore(times, L.done || 2); // 担当 loop：もうくり返した周（前の見つけ方は2周、新しい見つけ方・手での宣言は1周）を引く
    loopSkip(L);
    setLoopHit(null);
    const R = loopRef.current;
    R.h = []; // 担当 loop2：宣言の前の記録と比べない（宣言で足したストックを1周の増えた分に数えないように）
    R.snaps = [];
    R.savedTry = null;
    const sv = vs ? savedFor(L) : null; // 担当 loop2：対戦で、保存したループと同じ1周を相手に見せた
    const name = sv ? sv.name : loopName(L.labels);
    loopApply({ ...L, name, saved: sv ? sv.name : "", shown: !!sv }, more, times, sv ? `ループを宣言（保存したループ「${sv.name}」を1周見せた）` : "ループを宣言");
    const sigs = [...new Set([L.nsig, ...(L.sigs || [])].filter(Boolean))];
    setLoopDone({ ...L, name, sigs, turn: live.current.turn, done: 0 });
    if (!cpuMode && L.z && (L.gain && L.gain.length || L.oppD || L.oppE || (L.acts || []).length)) setSavedLoops((l) => { const nl = addSaved(l, toSaved({ ...L, name }, L.z)); saveLoops(nl); return nl; });
  };
  const loopDoRow = () =>
    loopReady && !cpuMode ? (
      <div data-loopdo="1" style={{ display: "flex", gap: 6, alignItems: "center", padding: "6px 8px", marginBottom: 6, borderRadius: 8, background: P.card, border: `2px solid ${P.accent}` }}>
        <span style={{ fontSize: 16, color: P.accent, fontWeight: 700 }}>↻</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ fontSize: 12.5 }}>このループを行う「{loopDone.name}」</b>
          <div style={{ fontSize: 11, color: P.sub }}>1周ごとに：{cycleText(loopDone)}（手順をくり返さずに、結果だけ行います）</div>
        </div>
        <button onClick={() => setLoopAsk({ n: "" })} style={sbtn(true, { padding: "4px 10px" })}>
          行う
        </button>
      </div>
    ) : null;
  const loopSavedBtn = () =>
    !cpuMode && savedLoops.length ? (
      <button onClick={() => setLoopList(true)} title="保存したループの一覧（見る・消す）" style={{ ...sbtn(false), padding: "2px 8px", fontSize: 11, whiteSpace: "nowrap" }}>
        保存したループ{savedLoops.length}
      </button>
    ) : null;
  const savedFor = (h) => (h && h.z ? [h.savedTry, ...savedLoops].filter(Boolean).find((sv) => savedMatch(sv, h.z) && sameResult(sv, h)) || null : null);
  // 担当 loop2：「このループを行う」：始めの盤面に戻っている間、手順をくり返さずに n 周分の結果をまとめて行う
  const loopDoRun = (n) => {
    const D = loopDone;
    n = Math.max(1, Math.min(LOOP_MAX, Math.floor(+n) || 0));
    if (!D || !n) return;
    setLoopAsk(null);
    loopApply(D, n, n, `このループを行う「${D.name}」`);
  };
  // 攻撃中のクリーチャーがバトルゾーンを離れたら、効果の処理がすべて終わったところで攻撃を中断する
  const atkCheck = () =>
    setTimeout(() => {
      if (fxRef.current || pendRef.current.length) return;
      const s0 = live.current;
      if (s0.atk && zoneOf(s0, s0.atk.id) !== "battle") {
        const nm = s0.cards[s0.atk.id] ? s0.cards[s0.atk.id].n : "";
        // 自分の能力で離れたときは、革命チェンジできる手札があれば攻撃を止めずに選ばせる
        if (s0.atk.gone === "self" && atkCards(s0).length && !s0.atk.goneAsk) {
          change(`《${nm}》は自分の能力でバトルゾーンを離れた（革命チェンジできます）`, (s) => (s.atk = { ...s.atk, goneAsk: true }));
          return flash(`《${nm}》は自分の能力で離れたので、革命チェンジを使えます（使わなければ「攻撃を終える」）`, 4500);
        }
        if (s0.atk.gone === "self" && s0.atk.goneAsk) return;
        change(`攻撃の中断：《${nm}》がバトルゾーンを離れた`, (s) => {
          s.atk = null;
        });
        flash(`《${nm}》がバトルゾーンを離れたので、攻撃は中断されました`, 4000);
      }
      const w = vsWaitRef.current;
      if (w && w.id && zoneOf(s0, w.id) !== "battle") {
        vsWaitRef.current = null;
        setVsWait(null);
        vsSend({ t: "atkcancel", by: w.by });
        flash(`《${w.by}》がバトルゾーンを離れたので、攻撃は中断されました`, 4000);
      }
    }, 30);
  // 対戦で、過去のターンまで巻き戻す：自分は「そのターンのはじめ」、相手はそのときの盤面（そのターンの直前の終了時）に戻る
  const rewindApply = (idx, turnOwner) => {
    setHist((h) => ({ ...h, idx: Math.max(0, Math.min(idx, h.entries.length - 1)) }));
    fxRef.current = null;
    setFx(null);
    pendRef.current = [];
    setTrigAsk(null);
    setVsWait(null);
    vsWaitRef.current = null;
    setVsReqs([]);
    setVsTurn(turnOwner);
    autoRef.current = false;
  };
  const logRewind = (e) => {
    if (!vs || vsPhase !== "game" || vsResultRef.current) return setHist((h) => ({ ...h, idx: e.i }));
    // 自分のターン中に、いまのターンの中で戻すだけなら、自分だけ戻す
    if (vsTurn === "me" && e.t === st.turn) return setHist((h) => ({ ...h, idx: e.i }));
    if (!window.confirm(`${e.t ? `${e.t}ターン目` : "ゲーム開始"}のはじめまで、お互いの盤面を巻き戻します。よろしいですか？`)) return;
    const idx = e.t ? hist.entries.findIndex((x) => x.turn === e.t) : 0;
    if (idx < 0) return;
    rewindApply(idx, e.t ? "me" : vs.first === vs.seat ? "me" : "opp");
    vsSend({ t: "rewind", turn: e.t, first: vs.first === vs.seat });
  };
  const undo = () => hist.idx > (hist.off ? 1 : 0) && setHist((h) => ({ ...h, idx: h.idx - 1 })); // 担当 a21：古い操作を消したあとは、ゲーム開始まで飛ばない
  const redo = () => hist.idx < hist.entries.length - 1 && setHist((h) => ({ ...h, idx: h.idx + 1 }));

  const zoneOf = (s, id) => Object.keys(s.z).find((k) => s.z[k].includes(id));
  // id のカードを host のクリーチャーの下に置く（元の場所・別の下から取り除く。カードの下にあったカードも一緒に下へ）
  // 「このクリーチャーに含まれるカードがN枚になった時、〜」（モモキングダムX）：枚数がちょうどNになったら誘発（7枚以上から減ってNになった時も）
  const sizeCheck = (prev, n) => {
    if (!opt.auto) return;
    const effs = [];
    n.z.battle.forEach((id) => {
      const c = n.cards[id];
      if (!c || c.up === false || !c.c || !/含まれるカードが\d+枚になった時/.test(c.c.e || "")) return;
      const now = 1 + (c.under || []).length;
      const was = prev.z.battle.includes(id) ? 1 + ((prev.cards[id] && prev.cards[id].under) || []).length : 0;
      if (now === was) return;
      cleanText(c.c.e).split("\n").forEach((l) => {
        const m = l.trim().match(/^このクリーチャーに含まれるカードが(\d+)枚になった時、(.+)$/);
        if (!m || +m[1] !== now) return;
        const st0 = parseFace(m[2], "spell").steps.map((x) => ({ ...x, src: id }));
        effs.push(mkEff(id, c.n, st0.length ? st0 : [{ k: "manual", text: m[2] }], "creature"));
      });
    });
    if (!effs.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...effs);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  const tuckInto = (s, id, host) => {
    if (!s.cards[host] || id === host) return;
    const from = zoneOf(s, id);
    const par = from ? null : parentOf(s, id);
    if (from) s.z[from] = s.z[from].filter((x) => x !== id);
    else if (par) s.cards[par] = { ...s.cards[par], under: s.cards[par].under.filter((x) => x !== id) };
    const c = { ...s.cards[id] };
    const own = c.under || [];
    c.under = [];
    c.tap = false;
    c.up = true;
    delete c.exl;
    delete c.sh0;
    s.cards[id] = c;
    s.cards[host] = { ...s.cards[host], under: [...(s.cards[host].under || []), id, ...own] };
  };
  // シールドの束：card を target のシールドの「上（top）」または「下（under）」に重ねる。束は1枚のシールドと数える（z.shield には束の一番上だけが入る）
  const stackOnShield = (s, id, target, pos, up) => {
    if (!s.cards[target] || id === target) return;
    const from = zoneOf(s, id);
    const par = from ? null : parentOf(s, id);
    if (from) s.z[from] = s.z[from].filter((x) => x !== id);
    else if (par) s.cards[par] = { ...s.cards[par], under: s.cards[par].under.filter((x) => x !== id) };
    const c = { ...s.cards[id], tap: false, up: !!up };
    const own = c.under || [];
    c.under = [];
    delete c.exl;
    delete c.sh0;
    const t = s.cards[target];
    if (pos === "top") {
      // 束の一番上に重ねる：束の場所はそのままで、一番上のカードが入れ替わる
      const at = s.z.shield.indexOf(target);
      c.under = [target, ...(t.under || []), ...own];
      s.cards[target] = { ...t, under: [] };
      c.sh0 = t.sh0;
      s.z.shield[at] = id;
      s.cards[id] = c;
    } else {
      s.cards[id] = c;
      s.cards[target] = { ...t, under: [...(t.under || []), id, ...own] };
    }
  };
  // 束にいる表向きのカードも含めて、シールドゾーンの表向きのカードの数
  const shieldUpCount = (s0) => s0.z.shield.reduce((n, id) => n + (s0.cards[id].up ? 1 : 0) + (s0.cards[id].under || []).filter((u) => s0.cards[u].up).length, 0);
  // 下に置ける先：NEOクリーチャー・進化クリーチャー（hostF が "evo" のとき）
  const tuckHosts = (s0, x, tuckId) => s0.z.battle.filter((h) => h !== tuckId && s0.cards[h].up && isCreature(s0.cards[h].c) && (x.hostF !== "evo" || /進化|NEO/.test(s0.cards[h].c.t || "")));
  const parentOf = (s, id) => s.z.battle.find((p) => (s.cards[p].under || []).includes(id)) || s.z.shield.find((p) => (s.cards[p].under || []).includes(id));
  // バトルゾーンを離れたクリーチャー（進化元として重なったものは除く）の「離れた時」「破壊された時」と、
  // 他のクリーチャーが離れた時に誘発する能力（富士山ッピングなど）を待機に入れる
  // 仁義：自分の他のクリーチャーがバトルゾーンまたはマナゾーンを離れた時、JG 能力を使ってもよい（離れた1体ごと）
  const jingiCheck = (prev, n) => {
    if (!opt.auto) return;
    const gone = [...prev.z.battle.filter((id) => !n.z.battle.includes(id) && prev.cards[id].up !== false && isCreature(prev.cards[id].c)), ...prev.z.mana.filter((id) => !n.z.mana.includes(id) && isCreature(prev.cards[id].c))];
    if (!gone.length) return;
    const effs = [];
    n.z.battle.forEach((w) => {
      const js = n.cards[w].up !== false && jingiSteps(n.cards[w].c);
      if (!js) return;
      gone.filter((x) => x !== w).forEach((g) => effs.push(mkEff(w, n.cards[w].n, js.steps.map((x, i) => ({ ...x, src: w, ...(i === 0 ? { may: true } : {}) })), "jingi", { id: g })));
    });
    if (effs.length) setTimeout(() => queue(effs), 0);
  };
  // 担当 s4：離れるかわりにコストを払って残る置換の効果（なければ null）
  const s4LeaveCost = (prev, n, id, dest, normal) => {
    const myTurn = !vs || vsTurn !== "opp";
    const cc = prev.cards[id].c;
    if (!cc || !isCreature(cc)) return null;
    const ws = [{ w: id, c: cc, self: true }];
    n.z.battle.forEach((b) => b !== id && n.cards[b].up && n.cards[b].c && !(n.cards[b].seal || []).length && ws.push({ w: b, c: n.cards[b].c, cross: prev.cards[b] && prev.cards[b].cross === id }));
    for (const x of ws) {
      for (const e of s4Repl(x.c)) {
        if (!e.cost || e.who === "opp") continue;
        if (!s4Hit(e, cc, { self: x.self, cross: x.cross, mine: true, from: "battle", to: dest, tap: !!prev.cards[id].tap, turn: myTurn ? "me" : "opp", cond: (t) => condEval(t, x.w, x.self ? prev : n) })) continue;
        const key = `s4c:${x.w}:${e.text}:${n.turn}:${myTurn ? "m" : "o"}`;
        if (e.once && onceRef.current.has(key)) continue;
        const cost = parseBody(s4CostText(e.cost)).map((y) => ({ ...y, src: x.w, may: false }));
        if (!cost.length) continue;
        // 払えるか（選ぶ枚数が足りるか）を確かめる。離れたカード自身は選べない
        let ok = true;
        const steps = cost.map((y) => {
          if (y.k === "pick" && y.from && n.z[y.from]) {
            const cand = n.z[y.from].filter((c) => c !== id && !(y.f && y.f.other && c === x.w) && (!y.f || y.f.loose || matchFilter(y.f, n.cards[c].c || n.cards[c], y.from)) && (!y.upOnly || n.cards[c].up)); // 担当 qa7：表向きのシールドだけ（サッヴァーク）
            if (!y.upTo && cand.length < (y.n || 1)) ok = false;
            return { ...y, only: cand };
          }
          if (y.k === "top" && deckN(n) < (y.n || 1)) ok = false;
          return y;
        });
        if (!ok) continue;
        const wn = x.self ? n.cards[id].n : n.cards[x.w].n;
        const fk = `s4${Date.now()}${Math.random()}`;
        loseFnRef.current[fk] = () => e.once && onceRef.current.add(key);
        const th = thenA15(x.c, e.text); // 担当 a15
        const stay = [...steps, { k: "losefx", key: fk }, { k: "self", to: "battle", noEtb: true, src: id }, ...(th ? th.steps.map((y) => ({ ...y, src: x.w })) : [])];
        const label = `${x.self ? "" : `《${wn}》の効果：`}かわりに${e.cost}（《${n.cards[id].n}》は残る）`;
        const rest = normal().map(({ elsePrev, ...y }) => y);
        return mkEff(x.w, wn, [{ k: "modes", n: 1, text: `《${n.cards[id].n}》が${dest === "grave" && e.ev === "destroy" ? "破壊される" : "離れる"}かわりに、どうするか選ぶ`, options: e.may ? [{ text: label, steps: stay }, { text: "そのまま離れる", steps: rest }] : [{ text: label, steps: stay }] }], "escape");
      }
    }
    return null;
  };
  // 担当 s4：離れる前に使える「かわりに〜して残る」置換の一覧（s：動かす前の盤面）。安いコストから並べる
  const s4Avail = (s, id, dest) => {
    const cc = s.cards[id] && s.cards[id].c;
    if (!cc || isSpell(cc) || s.cards[id].up === false || (s.cards[id].seal || []).length) return [];
    const myTurn = !vs || vsTurn !== "opp";
    const ws = [{ w: id, c: cc, self: true }];
    s.z.battle.forEach((b) => b !== id && s.cards[b].up !== false && s.cards[b].c && !(s.cards[b].seal || []).length && ws.push({ w: b, c: s.cards[b].c, cross: s.cards[b].cross === id }));
    const out = [];
    for (const x of ws) {
      for (const e of s4Repl(x.c)) {
        if (!e.cost || e.who === "opp") continue;
        if (e.who === "self" && !isCreature(cc)) continue;
        if (!s4Hit(e, cc, { self: x.self, cross: x.cross, mine: true, from: "battle", to: dest, tap: !!s.cards[id].tap, turn: myTurn ? "me" : "opp", cond: (t) => condEval(t, x.w, s) })) continue;
        const key = `s4c:${x.w}:${e.text}:${s.turn}:${myTurn ? "m" : "o"}`;
        if (e.once && onceRef.current.has(key)) continue;
        const cost = parseBody(s4CostText(e.cost)).map((y) => ({ ...y, src: x.w, may: false }));
        if (!cost.length) continue;
        // 払えるか（選ぶ枚数が足りるか）。離れるカード自身は選べない
        let ok = true, price = 0;
        const steps = cost.map((y) => {
          if (y.k === "pick" && y.from && s.z[y.from]) {
            const cand = s.z[y.from].filter((c) => c !== id && !(y.f && y.f.other && c === x.w) && (!y.f || y.f.loose || matchFilter(y.f, s.cards[c].c || s.cards[c], y.from)) && (!y.upOnly || s.cards[c].up)); // 担当 qa7：表向きのシールドだけ
            if (!y.upTo && cand.length < (y.n || 1)) ok = false;
            price += (y.n || 1) * (y.from === "hand" || y.from === "shield" ? 3 : y.from === "battle" ? 4 : y.from === "mana" ? 2 : 1);
            return { ...y, only: cand };
          }
          if (y.k === "top" && deckN(s) < (y.n || 1)) ok = false;
          price += 2;
          return y;
        });
        if (!ok) continue;
        out.push({ w: x.w, self: !!x.self, wn: s.cards[x.w].n, e, key, steps, price });
      }
    }
    return out.sort((a, b) => a.price - b.price);
  };
  // 担当 s4：止めた「離れる」ごとに、持ち主に選んでもらう効果（払う＝残る／そのまま離れる）
  const s4PendEff = (pd, s) => {
    const nm = s.cards[pd.id].n;
    const rk = () => `s4${Date.now()}${Math.random()}`;
    const st = { paid: false, base: null };
    const opts = pd.av.map((a) => {
      const k0 = rk(), k1 = rk();
      const need = a.steps.filter((y) => y.k === "pick" && y.from).map((y) => ({ from: y.from, n: y.n || 1, up: !!y.upOnly }));
      // 払う前の枚数を覚えて、選び終わったら本当に払えたか（必要な枚数が動いたか）を確かめる
      // 担当 qa8：表向きのシールドを選ぶ支払い（サッヴァーク・カクメイジン）は、束の下のカードがシールドに残る・裏返すだけで、ゾーンの数が減らないので、束の中の枚数と表向きの数で数える
      const zn = (s1, y) => qa8PayCount(s1, y.from, y.up);
      loseFnRef.current[k0] = () => (st.base = need.map((y) => zn(live.current, y)));
      loseFnRef.current[k1] = () => {
        const s1 = live.current;
        const ok = need.every((y, i) => st.base && st.base[i] - zn(s1, y) >= y.n); // 担当 qa8
        if (!ok) return;
        st.paid = true;
        if (a.e.once) onceRef.current.add(a.key);
        flash(`《${nm}》はバトルゾーンに残りました（《${a.wn}》の効果）`, 3000);
      };
      const th = thenA15(s.cards[a.w] && s.cards[a.w].c, a.e.text); // 担当 a15：「そうしたら、このクリーチャーを手札に戻す」など
      return { text: `${a.self ? "" : `《${a.wn}》の効果：`}かわりに${a.e.cost}（《${nm}》は残る）`, steps: [{ k: "losefx", key: k0, b5label: "払う前の枚数を確かめる" }, ...a.steps, { k: "losefx", key: k1, b5label: `払えたら《${nm}》は残る` }, ...(th ? th.steps.map((y) => ({ ...y, src: a.w })) : [])] };
    });
    const mayAll = pd.av.every((a) => a.e.may);
    if (mayAll) opts.push({ text: `使わない（《${nm}》は${ZN[pd.to] || pd.to}へ）`, steps: [] });
    // 最後に：払っていなければ（使わない・選ばない・払いきれない）、本来の行き先へ動かす
    const gk = rk();
    loseFnRef.current[gk] = () => {
      if (st.paid) return;
      const s1 = live.current;
      if (!s1.z.battle.includes(pd.id)) return;
      change(`《${nm}》は置換効果を使わずに${ZN[pd.to] || pd.to}へ`, (s2) => place(s2, pd.id, pd.to, { ...pd.o, noRepl: true }));
    };
    const verb = pd.to === "grave" ? "破壊される（墓地に置かれる）" : `${ZN[pd.to] || pd.to}に置かれる`;
    return mkEff(pd.av[0].w, pd.av[0].wn, [{ k: "modes", n: 1, text: `《${nm}》が${verb}かわりに、どうするか選ぶ${mayAll ? "（使わないなら、そのまま離れる）" : ""}`, options: opts }, { k: "losefx", key: gk, b5label: `払わなかったら《${nm}》は${ZN[pd.to] || pd.to}へ` }], "s4repl");
  };
  const leaveCheck = (prev, n) => {
    if (!opt.auto) return;
    // 封印の付いていたクリーチャーは無視されているので、離れた時の能力も働かない（116.2a）
    const left = prev.z.battle.filter((id) => !n.z.battle.includes(id) && zoneOf(n, id) && !isSpell(n.cards[id].c) && !((prev.cards[id].seal || []).length && isCreature(prev.cards[id].c)));
    if (!left.length) return;
    // 「相手の呪文またはバトルゾーンにある相手のクリーチャーの能力によって、このクリーチャーが離れる時、自分はゲームに勝つ」（ケンゲキオージャ）
    if (vs && (oppFxRef.current || (fxRef.current && fxRef.current.kind === "oppfx"))) {
      const kw = left.find((id) => /相手の呪文(?:または|か)バトルゾーンにある相手のクリーチャーの能力によって、このクリーチャーが離れる時、自分はゲームに勝つ/.test(cleanText(n.cards[id].c.e || "")));
      if (kw) {
        const nm = n.cards[kw].n;
        setTimeout(() => {
          change(`《${nm}》が相手の効果で離れたので、ゲームに勝つ`, (s) => (s.win = s.win || s.turn || 1));
          flash(`《${nm}》の効果でゲームに勝ちました！`, 6000);
          vsDeclareWin(nm);
        }, 0);
        return;
      }
    }
    const to = (id) => ((n.desGo || []).includes(id) ? "grave" : zoneOf(n, id)); // 担当 zeron：破壊されて超GR・超次元に戻ったものも「破壊された」
    const effs = [];
    // 担当 s4：「このカードがバトルゾーン以外のゾーンにあれば、自分はゲームに負ける」（ドキンダムX・零龍）
    const loser = left.find((id) => prev.cards[id].c && s4LoseOnLeave(prev.cards[id].c));
    if (loser) effs.push(mkEff(loser, n.cards[loser].n, [{ k: "win", win: false, src: loser }], "leave"));
    left.forEach((id) => {
      // 解除：バトルゾーンを離れるかわりに、コストの小さいほうに裏返す（「離れた時」「破壊された時」は起きない）
      const jn = (n.cards[id].c.a || []).includes("解除") || /(?:^|\n)\s*解除/.test(String(n.cards[id].c.e || "").normalize("NFKC")) ? (n.cards[id].flipFrom ? n.cards[id].flipFrom.n : flipName(n.cards[id].c, "down")) : null;
      const other = jn ? (n.cards[id].flipFrom && n.cards[id].flipFrom.n === jn ? n.cards[id].flipFrom.c : oppCard(jn)) : null;
      if (other && (parseInt(other.k, 10) || 0) < (parseInt(n.cards[id].c.k, 10) || 0)) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "jokyo", src: id }], "jokyo"));
        return;
      }
      const cc = n.cards[id].c;
      const ce = String(cc.e || "").normalize("NFKC");
      // リンク解除：覚醒リンクしたクリーチャーが離れる時、サイキック・セルの1枚を超次元ゾーンに戻し、残りは裏返して（元の面で）バトルゾーンに残る
      if (prev.cards[id].cells && prev.cards[id].cells.length) {
        const cells = [id, ...prev.cards[id].cells];
        effs.push(mkEff(id, n.cards[id].n, [{ k: "unlink", src: id, cells }, { k: "pick", from: "battle", n: 1, may: false, to: "hyper", only: cells, f: {}, cond: "リンク解除：超次元ゾーンに戻すサイキック・セル（残りはバトルゾーンに残る）", src: id }], "jokyo"));
        return;
      }
      const normal = () => [...stepsFor(id, "leave"), ...(to(id) === "grave" ? stepsFor(id, "destroy") : [])].map((x) => ({ ...x, elsePrev: true }));
      const back = { k: "self", to: "battle", ifPrev: true, noEtb: true, src: id };
      // 龍回避：バトルゾーンを離れるかわりに、フォートレス側に裏返す
      // 龍回避−（大殺壊 ヘルセカイ）：「自分の他のクリーチャーが1体もいなければ」のときは、そのときだけ
      // 超次元ゾーンに戻ると元の面に戻るので、離れる前の面（prev）で見る
      const pcd = prev.cards[id];
      const pce = String((pcd.c && pcd.c.e) || "").normalize("NFKC");
      const fortN = pcd.flipFrom ? pcd.flipFrom.n : flipName(pcd.c, "down") || pcd.c.fr;
      const ryuOk = /(?:^|\n)\s*龍回避/.test(pce) && fortN && (pcd.flipFrom || oppCard(fortN)) && (!/龍回避[^\n]*他のクリーチャーが1体もいなければ/.test(pce) || !n.z.battle.some((b) => b !== id && n.cards[b].c && isCreature(n.cards[b].c)));
      if (ryuOk) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "jokyo", src: id, label: "龍回避", to: fortN }], "jokyo"));
        return;
      }
      // エターナル・Κ：離れるかわりに、マナゾーンの裏向きのカードを3枚表向きにしてもよい
      if (/(?:^|\n)\s*エターナル・Κ/.test(ce) && n.z.mana.filter((m) => n.cards[m].up === false).length >= 3) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "mana", n: 3, may: true, to: "flipup", downOnly: true, f: {}, cond: "エターナル・Κ：離れるかわりに、裏向きのマナを3枚表向きにする", src: id }, back, ...normal()], "escape"));
        return;
      }
      // L・ゲート：破壊される時、墓地のかわりに、指定の種族を好きな数墓地から手札に戻してもよい。そうしたら、これを山札の一番下に置く
      const lg = ce.match(/(?:^|\n)\s*(?:G・)?L・ゲート\s*[:：]\s*([^\n（(]+)/);
      if (lg && to(id) === "grave") {
        const f = parseFilter(lg[1].trim().replace(/、/g, "または"));
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "grave", n: 99, upTo: true, may: true, to: "hand", f: { ...f, other: true }, cond: `L・ゲート：${lg[1].trim()}を墓地から手札に戻す（そうしたら、これを山札の一番下へ）`, src: id }, { k: "self", to: "deck", bottom: true, ifPrev: true, auto: true, src: id }, ...normal()], "escape"));
        return;
      }
      // ウルトラ・セイバー:X：自分の X が離れる時、かわりに「ウルトラ・セイバー:X」を持つクリーチャーを破壊してもよい
      const savers = prev.z.battle.filter((w) => w !== id && n.z.battle.includes(w) && ((boardStats(prev)[w] || {}).kws ? [...boardStats(prev)[w].kws] : []).concat(String(prev.cards[w].c.e || "").normalize("NFKC").split("\n")).some((k) => {
        const sv = saverA14(k); // 担当 a14：「ウルトラ・セイバー-X」「〜P'S:X」「セイバー:X」（破壊される時だけ）も読む（src/fx/a14.js）
        if (!sv || (!sv.leave && to(id) !== "grave")) return false;
        const uf = sv.f;
        return uf.loose || matchFilter(uf, cc, "battle");
      }));
      if (savers.length) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "battle", n: 1, may: true, to: "grave", only: savers, f: {}, cond: "ウルトラ・セイバー：離れるかわりに、このクリーチャーを破壊する", src: id }, back, ...normal()], "escape"));
        return;
      }
      // 「このクリーチャーが破壊される時、かわりに自分の他の X を1つ（1体）破壊してもよい」（クイーン・ルピアなど）
      {
        const dm = to(id) === "grave" && ce.replace(/\s+/g, "").match(/このクリーチャーが破壊される時、(?:墓地に置く)?かわりに(?:、)?自分の他の(.+?)を(\d+)(?:つ|体|枚)破壊して(?:もよい|よい)?/);
        if (dm) {
          const df = parseFilter(dm[1]);
          const cand = n.z.battle.filter((w) => w !== id && (df.loose || matchFilter(df, n.cards[w].c || n.cards[w], "battle")));
          if (cand.length >= +dm[2]) {
            effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "battle", n: +dm[2], may: true, to: "grave", only: cand, f: {}, cond: `破壊されるかわりに、自分の他の${dm[1]}を${dm[2]}つ破壊する（《${n.cards[id].n}》は残る）`, src: id }, back, ...normal()], "escape"));
            return;
          }
        }
      }
      const restL = () => [...stepsFor(id, "leave"), ...(to(id) === "grave" ? stepsFor(id, "destroy") : [])].map((x) => ({ ...x, elsePrev: true }));
      // パラレル解除：離れるかわりに裏返して、3体のうちの1体にする（強制）
      const pnames = parallelNames(cc).filter((x) => oppCard(x));
      if (pnames.length) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "modes", n: 1, text: "パラレル解除：離れるかわりに裏返して、どれにするか選ぶ", options: pnames.map((nm) => ({ text: `《${nm}》にする`, steps: [{ k: "self", to: "battle", noEtb: true, src: id }, { k: "flipto", name: nm, src: id }] })) }], "escape"));
        return;
      }
      // 鬼S-MAX進化・CRY-S-MAX進化：離れるかわりに、自分の表向きのカードを3枚破壊する（か、シールドを1つ墓地に置く）
      {
        const sm = smaxOf(cc);
        if (sm && sm.up && sm.leave) {
          const others = n.z.battle.filter((b) => b !== id && n.cards[b].up !== false);
          const opts = [];
          if (others.length >= sm.up) opts.push({ text: `表向きのカードを${sm.up}枚破壊して残る`, steps: [{ k: "pick", from: "battle", n: sm.up, may: false, to: "grave", only: others, f: {}, cond: `破壊する自分の表向きのカード（《${n.cards[id].n}》のかわりに）`, src: id }, { k: "self", to: "battle", noEtb: true, src: id }] });
          if (sm.shield && n.z.shield.length >= sm.shield) opts.push({ text: `シールドを${sm.shield}つ墓地に置いて残る`, steps: [{ k: "pick", from: "shield", n: sm.shield, may: false, to: "grave", f: {}, cond: `墓地に置くシールド（《${n.cards[id].n}》のかわりに）`, src: id }, { k: "self", to: "battle", noEtb: true, src: id }] });
          if (opts.length) {
            opts.push({ text: "そのまま離れる", steps: restL().map(({ elsePrev, ...y }) => y) });
            effs.push(mkEff(id, n.cards[id].n, [{ k: "modes", n: 1, text: `${/CRY/.test(ce) ? "CRY-" : "鬼"}S-MAX進化：離れるかわりにどうするか選ぶ`, options: opts }], "escape"));
            return;
          }
        }
      }
      // 真・エスケープ：離れるかわりに、自分のシールドを2つ手札に加えてもよい（そのS・トリガーは使えない）
      if (hasKwLine(cc, "真・エスケープ") && n.z.shield.length) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "shield", n: Math.min(2, n.z.shield.length), may: true, to: "hand", f: {}, cond: "真・エスケープ：離れるかわりに、シールドを2つ手札に加える（S・トリガーは使えない）", src: id }, { k: "self", to: "battle", ifPrev: true, noEtb: true, src: id }, ...restL()], "escape"));
        return;
      }
      // クリスターナル・Κ：離れるかわりに、自分のマナゾーンの裏向きのカードを3枚表向きにしてもよい
      if (hasKwLine(cc, "クリスターナル・Κ") && n.z.mana.filter((m) => n.cards[m].up === false).length >= 3) {
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "mana", n: 3, may: true, downOnly: true, to: "flipup", f: {}, cond: "クリスターナル・Κ：離れるかわりに、マナゾーンの裏向きのカードを3枚表向きにする", src: id }, { k: "self", to: "battle", ifPrev: true, noEtb: true, src: id }, ...restL()], "escape"));
        return;
      }
      // エスケープ：破壊されるかわりに、自分のシールドをひとつ手札に加えてもよい（そのS・トリガーは使えない）。しないなら、ふつうの「離れた時・破壊された時」
      if (to(id) === "grave" && (hasEscape(n.cards[id].c) || ((boardStats(prev)[id] || {}).kws || new Set()).has("エスケープ")) && n.z.shield.length) {
        const rest = [...stepsFor(id, "leave"), ...stepsFor(id, "destroy")].map((x) => ({ ...x, elsePrev: true }));
        effs.push(mkEff(id, n.cards[id].n, [{ k: "pick", from: "shield", n: 1, may: true, to: "hand", f: {}, cond: "エスケープ：破壊されるかわりに、シールドを1つ手札に加える（S・トリガーは使えない）", src: id }, { k: "self", to: "battle", ifPrev: true, noEtb: true, src: id }, ...rest], "escape"));
        return;
      }
      // 担当 s4：「（このクリーチャー／自分の X）が離れる（破壊される）時、かわりに〜してもよい」：払えば残る（「離れた時」は起きない）。src/fx/s4.js
      {
        const se = s4PlacedRef.current.has(id) ? null : s4LeaveCost(prev, n, id, to(id), normal); // place() で先に聞いた（または使えなかった）ものは聞かない
        if (se) return void effs.push(se);
      }
      effs.push(effFor(id, "leave"));
      if (to(id) === "grave") effs.push(effFor(id, "destroy"));
    });
    [...n.z.battle, ...left].forEach((w) => {
      const wc = n.cards[w];
      leaveWatchers(wc.c).forEach((d) => {
        const hits = left.filter((x) => {
          if (d.destroy && to(x) !== "grave") return false;
          if (x === w) return d.self || !d.other;
          return matchFilter(d.f, n.cards[x].c);
        });
        if (!hits.length) return;
        const kind = d.destroy ? "destroyo" : "leaveo";
        if (d.borrow) {
          // 「各ターンに1度」：このターンにもう使った、または同じ能力がもう待機に入っているなら誘発しない
          const key = `${w}:${n.turn}:${vsTurn === "opp" ? "o" : "m"}`;
          if (d.once && (onceRef.current.has(key) || onceWaiting(key))) return;
          // 離れたカードに、いま使える「出た時」の能力（マナドライブなどの条件を満たすもの）があるときだけ
          const ids = hits.filter((x) => usableCip(n.cards[x].c).length);
          if (ids.length) effs.push(mkEff(w, wc.n, [{ k: "borrow", ref: "list", ids, may: true, f: {}, cond: d.what, src: w, once: d.once ? key : null }], kind));
        } else if (condOk(d.text) !== false) hits.forEach((x) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), kind, { id: x })));
      });
    });
    // 担当b3：「（他の）クリーチャーが破壊された時」（どちらのクリーチャーでも）・「各ターン、はじめてクリーチャーが破壊された時」（自分のクリーチャーが破壊された分）
    [...n.z.battle, ...left].forEach((w) => {
      const wc = n.cards[w];
      if (!wc || !wc.up || !wc.c || (wc.seal || []).length) return;
      destroyWatchersB3(wc.c).forEach((d, i) => {
        if (d.opp) return;
        const hits = left.filter((x) => to(x) === "grave" && isCreature(n.cards[x].c) && !(d.other && x === w));
        if (!hits.length) return;
        if (d.once) {
          const key = `b3d:${w}:${i}:${n.turn}:${vsTurn === "opp" ? "o" : "m"}`;
          if (allyOnceRef.current[key]) return;
          allyOnceRef.current[key] = 1;
          hits.splice(1);
        }
        hits.forEach((x) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), "destroyo", { id: x })));
      });
    });
    // 担当 a（2回目）：クロスギア・ウエポンの「これをクロスした（装備した）クリーチャーが破壊された時」
    left.forEach((x) => {
      if (to(x) !== "grave") return;
      prev.z.battle.forEach((g) => {
        const gc = n.cards[g];
        if (g === x || !prev.cards[g] || prev.cards[g].cross !== x || !gc || !gc.c) return;
        eqDestroyWatchers(gc.c).forEach((d) => effs.push(mkEff(g, gc.n, d.steps.map((y) => ({ ...y, src: g, that: x })), "destroyo", { id: x })));
      });
    });
    // オーラ：「これを付けたクリーチャーが破壊された時」（オーラはいっしょに墓地へ行っている：310.8。GRクリーチャーは墓地を経て超GRへ：gto）
    left.forEach((x) => {
      if ((n.cards[x].gto || to(x)) !== "grave") return;
      const au = prev.z.battle.filter((g) => g !== x && prev.cards[g] && prev.cards[g].aura === x && n.cards[g] && n.cards[g].c);
      au.forEach((g) => auraTrig(n.cards[g].c, "destroy", { n: au.length }).forEach((d) => effs.push(mkEff(g, n.cards[g].n, d.steps.map((y) => ({ ...y, src: d.self ? x : g, that: x })), "destroyo", { id: x }))));
    });
    left.forEach((x) => to(x) === "grave" && twA4(n, "destroy", x, vs ? vsTurnRef.current === "opp" : null).forEach((d) => effs.push(mkEff(d.src, d.name, d.steps, "destroyo", { id: x })))); // 担当 a（3回目）：効果で予約した「このターン、そのクリーチャーが破壊された時」
    const list = effs.filter(Boolean);
    if (!list.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...list);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  // バトルゾーンに出たカードを見て、手札・墓地の「無月の門」（魔導具が出た時）を待機に入れる
  const mugetsuCheck = (prev, n) => {
    if (!opt.auto) return;
    const entered = n.z.battle.filter((id) => !prev.z.battle.includes(id) && n.cards[id].up);
    const list = entered.flatMap((id) => mgEffs(n, "enter", id));
    if (!list.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...list);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  // 自分のシールドゾーンにカードが置かれたとき、バトルゾーンの「カードが自分のシールドゾーンに置かれた時」を待機に入れる（置かれたカード1枚ごと）
  // 「表向きで置かれた時」（仮）：表向きでシールドゾーンに置かれたカードと、裏向きのシールドが表向きになったものを数える
  // 「このクリーチャーを自分の手札から出してもよい」（パルフェ・ルピア）は手札から誘発する（1枚ごとではなく1回）
  const shieldCheck = (prev, n) => {
    if (!opt.auto) return;
    const added = n.z.shield.filter((id) => !prev.z.shield.includes(id));
    const upAdded = n.z.shield.filter((id) => n.cards[id].up && (!prev.z.shield.includes(id) || (prev.cards[id] && !prev.cards[id].up)));
    if (!added.length && !upAdded.length) return;
    const effs = [];
    n.z.battle.forEach((w) => {
      const wc = n.cards[w];
      if (!wc.up || !wc.c) return;
      shieldWatchers(wc.c).forEach((d) => !d.hand && (d.up ? upAdded : added).forEach((x) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "shieldput", { id: x }))));
    });
    // 担当b（4回目）：「各ターン、はじめてカードが自分のシールドゾーンに置かれた時」（そのターンの1回目だけ。src/fx/b5.js）
    if (added.length)
      n.z.battle.forEach((w) => {
        const wc = n.cards[w];
        if (!wc.up || !wc.c) return;
        shieldOnceB5(wc.c).forEach((d, i) => {
          const key = `b5sh:${w}:${i}:${n.turn}:${vs && vsTurnRef.current === "opp" ? "o" : "m"}`;
          if (allyOnceRef.current[key]) return;
          allyOnceRef.current[key] = 1;
          effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: added[0] })), "shieldput", { id: added[0] }));
        });
      });
    // 担当 a（2回目）：「このクリーチャーが表向きで自分のシールドゾーンに置かれた時」（そのカード自身）
    upAdded.forEach((x) => {
      const xc = n.cards[x];
      if (xc && xc.c) selfShieldWatchers(xc.c).forEach((d) => effs.push(mkEff(x, xc.n, d.steps.map((y) => ({ ...y, src: x })), "shieldput", { id: x })));
    });
    // 「…置かれた時、このクリーチャーを自分の手札から出してもよい」（パルフェ・ルピア・イザヤックなど）：手札にあるカードが反応する
    n.z.hand.forEach((h) => {
        const hc = n.cards[h];
        if (!hc.c) return;
        shieldWatchers(hc.c).filter((d) => d.hand && (d.up ? upAdded : added).length).slice(0, 1).forEach((d) => effs.push(mkEff(h, hc.n, d.steps.map((y) => ({ ...y, src: h })), "shieldput", { id: (d.up ? upAdded : added)[0] })));
      });
    if (!effs.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...effs);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  // スペース・チャージ：自分のマナゾーンにカードが置かれたとき、バトルゾーンのSC能力を持つクリーチャーの、そのカードの文明に合う能力を待機に入れる（任意）
  const scCheck = (prev, n) => {
    if (!opt.auto || !n.turn) return;
    const added = n.z.mana.filter((id) => !prev.z.mana.includes(id) && n.cards[id].c);
    if (!added.length) return;
    const effs = [];
    n.z.battle.forEach((w) => {
      const wc = n.cards[w];
      if (!wc.up || !wc.c) return;
      const abil = scAbilities(wc.c);
      if (!abil.length) return;
      added.forEach((a) => {
        const civs = civsOf(n.cards[a].c); // 担当 twin：マナに置いたツインパクトは両方の面の文明（どちらかの面が多色・合わせて2文明以上なら多色）
        const multi = civs.length > 1;
        abil
          .filter((b) => !b.civ || (b.civ === "多色" ? multi : civs.includes(b.civ)))
          .forEach((b) => {
            const e = mkEff(w, wc.n, b.steps.map((y, i) => ({ ...y, src: w, ...(i === 0 ? { may: true } : {}) })), "sc", { id: a });
            e.opt = true;
            e.note = `《${n.cards[a].n}》がマナゾーンに置かれた`;
            effs.push(e);
          });
      });
    });
    // 担当b（4回目）：「バトルゾーンから自分のマナゾーンにカードが置かれた時」（置かれたカード1枚ごと。src/fx/b5.js）
    const fromB = added.filter((a) => prev.z.battle.includes(a));
    if (fromB.length)
      n.z.battle.forEach((w) => {
        const wc = n.cards[w];
        if (!wc.up || !wc.c) return;
        manaFromBattleB5(wc.c).forEach((d) => fromB.forEach((a) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "sc", { id: a }))));
      });
    if (!effs.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...effs);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  // 「自分の〜がアンタップした時」（闘将銀河城 ハートバーンの龍解）：タップからアンタップになったバトルゾーンのカードを見る
  const untapCheck = (prev, n) => {
    if (!opt.auto) return;
    const ups = n.z.battle.filter((id) => prev.z.battle.includes(id) && prev.cards[id] && prev.cards[id].tap && !n.cards[id].tap && n.cards[id].up);
    if (!ups.length) return;
    const effs = [];
    n.z.battle.forEach((w) => {
      const wc = n.cards[w];
      if (!wc.up || (wc.seal || []).length) return;
      untapWatchers(wc.c).forEach((d) => {
        const hit = ups.find((x) => isCreature(n.cards[x].c) && matchFilter(d.f, n.cards[x].c, "battle"));
        if (hit != null) effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: hit })), "untapw"));
      });
    });
    if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  };
  // 担当 s1：まだ読めていなかった「〜時、」の能力（出した時・引いた時・捨てた時・タップした時・覚醒した時など。src/fx/s1.js）
  const s1Ctx = () => ({ mem: s1Mem.current, oppTurn: !!(vs && vsTurnRef.current === "opp"), vs: !!vs, findCard: (nm) => (cardDb ? findCard(cardDb, nm) : null) });
  const s1Check = (prev, n) => {
    if (!opt.auto) return;
    const hits = s1Hits(prev, n, s1Ctx());
    if (!hits.length) return;
    const effs = hits.map((h) => mkEff(h.w, h.name, h.steps, "s1", h.that != null ? { id: h.that } : null));
    setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  };
  // 担当 s5：まだ読めていなかったきっかけ（進化・はじめてタップ・破壊された時・ターンのはじめ/終わり・攻撃・相手の出来事。src/fx/s5.js）
  const s5Ctx = () => ({ ...s1Ctx(), mem: s5Mem.current });
  const s5Mk = (hs, kind) => hs.map((h) => mkEff(h.w, h.name, h.steps, kind || "s5", h.that != null ? { id: h.that } : h.oppName ? { name: h.oppName, opp: true } : null));
  const s5Q = (effs) => effs.length && setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  const s5Check = (prev, n) => opt.auto && s5Q(s5Mk(s5Hits(prev, n, s5Ctx())));
  const s5TurnEffs = (ph) => (opt.auto ? s5Mk(s5Turn(live.current, ph, s5Ctx(), vs && oppSnapRef.current ? (oppSnapRef.current.battle || []).filter((b) => b && b.n && !b.sl).map((b) => ({ n: b.n, c: oppCard(b.n) })) : null), { start: "start", end: "end", oppstart: "oppstart", oppend: "oppend" }[ph]) : []);
  const s5AtkEffs = (ev, info) => (opt.auto ? s5Mk(s5Atk(live.current, ev, info, s5Ctx()), ev === "block" ? "block" : ev === "oatk" || ev === "ounblk" ? "oppfx" : "attack") : []);
  const s5AtkFx = (ev, info) => s5Q(s5AtkEffs(ev, info));
  const s5OppAtkInfo = (s0) => {
    const a = s0.oppAtk && typeof s0.oppAtk === "object" ? s0.oppAtk : {};
    const tid = a.target != null && a.target !== "player" ? (s0.z.battle[a.target] && (!a.tname || s0.cards[s0.z.battle[a.target]].n === a.tname) ? s0.z.battle[a.target] : s0.z.battle.find((x) => s0.cards[x].n === a.tname)) : null;
    return { by: a.by, target: tid != null ? tid : "player" };
  };
  // 「各ターン、はじめて自分の、〜をタップした時、それをアンタップする」（ジャシン帝・龍王武陣・コバルト・ウルフェリオン）
  // アンタップからタップになった自分のバトルゾーンのクリーチャー（攻撃・ブロック・TT・コストでタップ・効果でタップ・手でタップ）を見る
  // （仮）相手の効果でタップされたときは「自分がタップした」ではないので働かない。各ターン＝お互いのターンそれぞれ
  const tapUntapOnce = useRef({});
  const tapUntapHist = useRef({});
  const tapUntapCheck = (prev, n) => {
    if (!opt.auto) return;
    const tapped = n.z.battle.filter((id) => prev.z.battle.includes(id) && prev.cards[id] && !prev.cards[id].tap && n.cards[id].tap && n.cards[id].c && isCreature(n.cards[id].c));
    if (!tapped.length) return;
    // 相手の効果でタップされた時もアンタップする（公式Q&A 2026.12.10《にやにYAH》）
    const tk = `${n.turn}:${vs && vsTurnRef.current === "opp" ? "o" : "m"}`;
    // このターンにすでにタップしたクリーチャー（この能力のカードが出る前のものもふくむ。公式Q&A 2025.8.8）
    const hist = tapUntapHist.current[tk] || [];
    tapUntapHist.current = { [tk]: [...hist, ...tapped.map((x) => ({ c: n.cards[x].c, under: (n.cards[x].under || []).length }))] };
    const hits = [];
    const used = new Set();
    n.z.battle.forEach((w) => {
      const wc = n.cards[w];
      if (!wc || !wc.c || !wc.up || (wc.seal || []).length || !prev.z.battle.includes(w)) return;
      tapUntapWatchers(wc.c).forEach((d, i) => {
        const evoF = d.f.evo || (d.f.any || []).some((g) => g.evo);
        // G-NEO進化・スター進化などで下にカードがあるクリーチャーも進化クリーチャー（仮）
        const okC = (c, under) => matchFilter(d.f, c, "battle") || (!!evoF && under > 0);
        const ok = (x) => okC(n.cards[x].c, (n.cards[x].under || []).length);
        if (d.per === "each") {
          tapped.filter(ok).forEach((x) => {
            const key = `${w}:${i}:${x}:${tk}`;
            if (tapUntapOnce.current[key]) return;
            tapUntapOnce.current[key] = 1;
            hits.push({ w, x });
          });
          return;
        }
        const key = `${w}:${i}:${tk}`;
        if (tapUntapOnce.current[key]) return;
        // このターン、前にもう条件に合うクリーチャーがタップしていたら「はじめて」ではない
        if (hist.some((h) => okC(h.c, h.under))) {
          tapUntapOnce.current[key] = 1;
          return;
        }
        // 同時にいくつもタップされた時は、能力1つにつき1体（ほかの能力とは別のクリーチャーを選ぶ）（公式Q&A 2026.12.10）
        const x = tapped.find((t) => ok(t) && !used.has(t)) ?? tapped.find(ok);
        if (x == null) return;
        tapUntapOnce.current[key] = 1;
        used.add(x);
        hits.push({ w, x });
      });
    });
    if (!hits.length) return;
    setTimeout(() => {
      const s1 = live.current;
      const hs = hits.filter((h) => s1.z.battle.includes(h.x) && s1.cards[h.x].tap);
      const xs = [...new Set(hs.map((h) => h.x))];
      if (!xs.length) return;
      const by = [...new Set(hs.map((h) => s1.cards[h.w] ? s1.cards[h.w].n : "カード"))];
      change(`《${by.join("》《")}》の効果で、${xs.map((x) => `《${s1.cards[x].n}》`).join("・")}をアンタップ（このターンはじめてタップした）`, (s) => xs.forEach((x) => (s.cards[x] = { ...s.cards[x], tap: false })));
    }, 0);
  };
  // 墓地に置かれた時（イワシンなど）：自分のカードが新しく墓地に置かれたら、置かれる前の場所に合う能力を待機に入れる（仮）
  const graveCheck = (prev, n) => {
    if (!opt.auto) return;
    const came = n.z.grave.filter((id) => !prev.z.grave.includes(id) && n.cards[id] && n.cards[id].c);
    if (!came.length) return;
    const effs = [];
    came.forEach((id) => {
      const from = zoneOf(prev, id) || "under";
      const kinds = ["tograve", ...(from === "battle" ? ["tograveb"] : []), ...(from === "deck" || from === "look" ? ["tograved"] : [])];
      kinds.push(...graveKindsA4(prev, id, from)); // 担当 a（3回目）：進化クリーチャーの下にあった・進化クリーチャーだった（src/fx/a4.js）
      kinds.forEach((k) => {
        const e = effectsOf(n.cards[id].c, k);
        if (e && e.steps && e.steps.length) effs.push(mkEff(id, n.cards[id].n, e.steps.map((y) => ({ ...y, src: id })), k));
      });
    });
    if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  };
  // 担当b3：「各ターン、はじめてカードが自分の墓地から離れた時」：このターンはじめて自分の墓地からカードが離れた時、その前からバトルゾーンにあったカードの能力を使う
  const b3GraveLeave = (prev, n) => {
    if (!prev.z.grave.some((id) => !n.z.grave.includes(id))) return;
    const key = `b3gl:${n.turn}:${vs && vsTurn === "opp" ? "o" : "m"}`;
    if (allyOnceRef.current[key]) return;
    allyOnceRef.current[key] = 1;
    if (!opt.auto) return;
    const effs = [];
    prev.z.battle.forEach((w) => {
      const wc = n.cards[w];
      if (!n.z.battle.includes(w) || !wc || !wc.up || !wc.c || (wc.seal || []).length) return;
      graveLeaveB3(wc.c).forEach((d) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "gleaveb3")));
    });
    if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  };
  // バトルゾーンに出たカードを見て、「自分のタマシードが出た時、それを〜の下に置いてもよい」（創世竜 Drache der'Zen など）を待機に入れる
  const enterCheck = (prev, n) => {
    if (!opt.auto) return;
    const entered = n.z.battle.filter((id) => !prev.z.battle.includes(id) && n.cards[id].up);
    if (!entered.length && n.z.mana.every((id) => prev.z.mana.includes(id))) return;
    const effs = [];
    // 「このクリーチャーが自分の墓地から出た時、〜」
    entered.forEach((x) => {
      if (zoneOf(prev, x) !== "grave" || !n.cards[x].c) return;
      const e = effectsOf(n.cards[x].c, "fromgrave");
      if (e && e.steps && e.steps.length) effs.push(mkEff(x, n.cards[x].n, e.steps.map((y) => ({ ...y, src: x })), "fromgrave"));
    });
    // S-MAX進化：自分のS-MAX進化クリーチャーが2体以上あれば、そのうちの1体を残し、残りをすべて手札に戻す
    const smax = n.z.battle.filter((id) => n.cards[id].up && /S-MAX進化/.test((n.cards[id].c && n.cards[id].c.t) || ""));
    if (smax.length >= 2 && entered.some((id) => smax.includes(id)))
      effs.push(mkEff(smax[0], "S-MAX進化", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "keep", rest: "hand", only: smax, f: {}, cond: "残すS-MAX進化クリーチャー（残りは手札へ）" }], "smax"));
    n.z.battle.forEach((w) => {
      const wc = n.cards[w];
      enterWatchers(wc.c).forEach((d) => {
        entered.forEach((x) => {
          if (x === w && d.other) return;
          // 「このクリーチャーまたは自分の〜が出た時」：このクリーチャー自身は条件を見ない
          if (!(x === w && d.self) && !matchFilter(d.f, n.cards[x].c, "battle")) return;
          // 「〜が召喚によって出た時」：召喚して出たときだけ
          if (d.sum && sumRef.current !== x) return;
          // 「自分のターン中、〜が出た時」
          if (d.myTurn && vs && vsTurn === "opp") return;
          // 「各ターンに1度」：このターンにもう使った、または同じ能力がもう待機に入っているなら誘発しない
          const key = d.once ? `${w}:${n.turn}:${vsTurn === "opp" ? "o" : "m"}:e` : null;
          if (key && (onceRef.current.has(key) || onceWaiting(key))) return;
          if (key) onceRef.current.add(key);
          if (key) flash(`《${wc.n}》の「各ターンに1度」を使用（このターンは使用済み）`);
          effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), "entero"));
        });
      });
    });
    // 担当 c（3回目）：「相手のターン中、自分の（他の）〜が出た時」（fx/c4.js の allyEnterOppC4。対戦の相手のターン中だけ）
    if (vs && vsTurn === "opp")
      n.z.battle.forEach((w) => {
        const wc = n.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length) return;
        allyEnterOppC4(wc.c).forEach((d) => entered.forEach((x) => (x === w && d.other) || !matchFilter(d.f, n.cards[x].c, "battle") || effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), "entero"))));
      });
    // 担当b3：「各ターン、自分の2体目のクリーチャーが出た時」（このターンに出た自分のクリーチャーを数える。対戦の相手のターンは数えられないので自分のターンだけ）
    if (!(vs && vsTurn === "opp")) {
      const crT = (n.entT || []).filter((id) => n.cards[id] && isCreature(n.cards[id].c));
      n.z.battle.forEach((w) => {
        const wc = n.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length) return;
        enterNthB3(wc.c).forEach((d) => {
          const x = crT[d.nth - 1];
          if (x != null && entered.includes(x)) effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), "entero"));
        });
      });
    }
    // 「ツインパクトカードを自分のマナゾーンに置いた時、〜」（コンダマなど）
    const manaIn = n.z.mana.filter((id) => !prev.z.mana.includes(id));
    // 「このカードを自分の手札からマナゾーンに置いた時、〜このカードをアンタップする」
    manaIn.forEach((x) => {
      const t = selfManaTrig(n.cards[x].c);
      if (!t || (t.hand && !prev.z.hand.includes(x))) return;
      if (t.untap && !n.cards[x].tap) return; // もうアンタップしている
      effs.push(mkEff(x, n.cards[x].n, t.steps.map((y) => ({ ...y, src: x })), "manain"));
    });
    if (manaIn.length)
      n.z.battle.forEach((w) => {
        const wc = n.cards[w];
        if (!wc.up) return;
        manaWatchers(wc.c).forEach((d) => {
          manaIn.forEach((x) => {
            const xc = n.cards[x].c;
            if (!d.fs.some((f) => matchFilter(f, xc, "mana"))) return;
            if (d.that === "untap") {
              if (n.cards[x].tap) effs.push(mkEff(w, wc.n, [{ k: "pick", from: "mana", n: 1, may: false, to: "untap", only: [x], f: {}, cond: `マナゾーンに置いた《${n.cards[x].n}》をアンタップ`, src: w }], "manain"));
              return;
            }
            // 「マナゾーンのカードを1枚アンタップする」：タップしているマナがなければ何もしない
            if (d.steps.every((y) => y.to === "untap" && y.from === "mana") && !n.z.mana.some((m) => n.cards[m].tap)) return;
            effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: x })), "manain"));
          });
        });
      });
    const list = effs.filter(Boolean);
    if (!list.length) return;
    const first = !pendRef.current.length;
    pendRef.current.push(...list);
    if (first)
      setTimeout(() => {
        const q = pendRef.current;
        pendRef.current = [];
        if (queueRef.current) queueRef.current(q);
      }, 0);
  };
  const nameFor = (s, id) => (s.cards[id].up ? `《${s.cards[id].n}》` : "裏向きのカード");
  // カードを動かす（盤面 s を直接書き換える）
  // 担当 e：マナゾーンのカードの文明（「自分のマナゾーンにあるカードは、すべての文明を持つ」があれば5文明すべて）
  const mCivs = (s0, id) => {
    const src = [...s0.z.battle, ...castleUps(s0)].filter((b) => s0.cards[b].up && s0.cards[b].c && qa6OverJoe(s0, b, qa5JoeOn(s0, oppSnapRef.current), qa5JoeOn(null, oppSnapRef.current))).map((b) => manaMods(s0.cards[b].c)); // 担当 qa6：ジョー星より前に出たものは効かない（Q&A 2020.7.17）
    const c = s0.cards[id].c;
    const twin = !!(c && c.b && c.b.length && /／/.test(c.n || ""));
    return src.some((m) => m.allCivs || (twin && m.twinAllCivs)) ? ["光", "水", "闇", "火", "自然"] : civsOf(c);
  };
  // 相手の場の「相手のクリーチャーはタップして出る」が、いま出るこのクリーチャーに効くか
  const tiFirstRef = useRef("");
  const tapInHit = (s, id) => {
    const os = vs && oppSnapRef.current;
    const ti = os && os.ti;
    const card = s.cards[id] && s.cards[id].c;
    if (!ti || !ti.length || !card || !/クリーチャー/.test(card.t || "")) return false;
    const key = `${s.turn}|${vsTurnRef.current}`;
    const first = tiFirstRef.current !== key;
    tiFirstRef.current = key;
    const kw = keywordsOf(card);
    const evo = /進化/.test(card.t || "") && !/進化(?:クロスギア|フィールド)/.test(card.t || "");
    const cost = parseInt(card.k, 10) || 0;
    const pow = parseInt(card.p, 10) || 0;
    const hit = ti.find((r) => r.k === "" || r.k === "untap" || r.k === "tap" || r.k === "under" || r.k === "civil" || r.k === "down"
      || (r.k === "lowp" && pow < r.p)
      || (r.k === "manacost" && cost < r.n)
      || (r.k === "evosa" && (evo || kw.has("スピードアタッカー") || kw.has("マッハファイター")))
      || (r.k === "first" && first)
      || (r.k === "oni" && r.s + s.z.shield.length <= r.n)
      || (r.k === "s7" && (!r.cv || civsOf(card).some((v) => r.cv.includes(v))) && (!r.nv || !civsOf(card).includes(r.nv)))); // 担当 s7
    if (hit) s.exlMsg = [...(s.exlMsg || []), `《${hit.by}》の効果で、《${s.cards[id].n}》はタップして出る`];
    return !!hit;
  };
  // 担当b（6回目）：このターンの出来事の記録の印（ターン番号と、自分のターンか相手のターンか。src/fx/b7.js）
  const b7Key = (s) => `${s.turn}:${vs && vsTurnRef.current === "opp" ? "o" : "m"}`;
  const b7OppKey = () => (oppSnapRef.current ? `${oppSnapRef.current.turn}:${vsTurnRef.current === "opp" ? "m" : "o"}` : "");
  // 担当 s7：制限と置換（W4）。読み取りは src/fx/s7.js。ここは盤面で当てはめるだけ
  // 相手の盤面の見え方（相手のカードの条件を、相手から見て調べる）
  const s7OppView = (self) => {
    const os = vs ? oppSnapRef.current : null;
    if (!os) return null;
    const s0 = live.current;
    return {
      battle: (os.battle || []).filter((b) => b && b.n && oppCard(b.n)).map((b) => ({ c: oppCard(b.n), tap: !!b.tap, p: b.p })),
      mana: (os.mana || []).map((m) => m && m.n && oppCard(m.n)).filter(Boolean),
      grave: (os.grave || []).map((n) => oppCard(n)).filter(Boolean),
      shieldN: (os.shield || []).length,
      oppShieldN: s0.z.shield.length,
      hand: os.hand,
      oppBattle: s0.z.battle.filter((b) => s0.cards[b].up && s0.cards[b].c).map((b) => ({ c: s0.cards[b].c, tap: !!s0.cards[b].tap })),
      self,
    };
  };
  // 自分の盤面の見え方（s：盤面、self：そのカード）
  const s7OwnView = (s, self) => {
    const os = vs ? oppSnapRef.current : null;
    const bs = boardStats(s);
    return {
      battle: s.z.battle.filter((b) => s.cards[b].up && s.cards[b].c).map((b) => ({ c: s.cards[b].c, tap: !!s.cards[b].tap, p: (bs[b] || {}).power })),
      mana: s.z.mana.map((m) => s.cards[m].c).filter(Boolean),
      grave: s.z.grave.map((m) => s.cards[m].c).filter(Boolean),
      shieldN: s.z.shield.length,
      oppShieldN: os ? (os.shield || []).length : vs ? null : s.opp != null ? s.opp : null,
      hand: s.z.hand.length,
      oppBattle: os ? (os.battle || []).filter((b) => b && b.n && oppCard(b.n)).map((b) => ({ c: oppCard(b.n), tap: !!b.tap })) : [],
      self,
    };
  };
  const s7Live = (c) => c && c.up && c.c && !(c.seal || []).length;
  // 相手のクリーチャー c（相手の盤面 list の o）を、いまの効果（how）では選べないか
  const s7SelBan = (c, how, list, o) => {
    const myTurn = !vs || vsTurn !== "opp";
    const ob = o && typeof o === "object" ? o : {};
    const v = s7OppView({ c, tap: !!ob.tap, p: ob.p });
    const hit = (src, self) =>
      s7Rules(src).some((r) => {
        if (r.k !== "sel" || r.lbl || !s7ByOk(r.by, how)) return false;
        if (r.turn && (r.turn === "opp") !== myTurn) return false;
        if (r.who === "self" ? !self : r.who !== "team" || (r.x.other && self) || !s7Fits(r.x, c, { tap: !!ob.tap, p: ob.p })) return false;
        return !r.cond || s7CondAll(r.cond, v) === true;
      });
    if (hit(c, true)) return true;
    return (list || []).some((b) => b && typeof b === "object" && b !== o && b.n && oppCard(b.n) && hit(oppCard(b.n), false));
  };
  const s7CivHit = (a, b) => !!a && !!b && civsOf(a).some((x) => civsOf(b).includes(x));
  // by（〜に／〜から）が、相手のクリーチャー other（パワー op）に当てはまるか。holder：書いてあるクリーチャー（パワー hp）
  const s7ByHit = (by, other, op, holder, hp, board) => {
    if (!by) return false;
    if (by.smaller) return op != null && hp != null && op < hp;
    if (by.smallerK) return (parseInt(other.k, 10) || 0) < (parseInt(holder.k, 10) || 0);
    if (by.sameCiv === "self") return s7CivHit(other, holder);
    if (by.sameCiv === "board") return (board || []).some((x) => s7CivHit(other, x.c));
    if (by.only) return !s7Fits(by.only, other, { p: op });
    if (by.not) return !s7Fits(by.not, other, { p: op });
    if (by.x) return s7Fits(by.x, other, { p: op });
    return true;
  };
  // 守る側：相手の攻撃しているクリーチャー ac を、自分の bid はブロックできないか（a：相手の攻撃）
  const s7BlkBan = (ac, bid, a) => {
    const bc = st.cards[bid].c;
    const bp = (boardStats(st)[bid] || {}).power;
    const v = s7OppView({ c: ac, tap: true, p: a.ap });
    const hit = (src, self) =>
      s7Rules(src).some((r) => {
        if (r.k !== "noblk" || r.lbl) return false;
        if (r.who === "self" ? !self : r.who !== "team" || (r.x.other && self) || !s7Fits(r.x, ac, { p: a.ap })) return false;
        if (r.crAtk && (a.target === "player" || a.target == null)) return false;
        if (r.by && Object.keys(r.by).length && !s7ByHit(r.by, bc, bp, ac, a.ap, v && v.battle)) return false;
        return !r.cond || s7CondAll(r.cond, v) === true;
      });
    if (hit(ac, true)) return true;
    const os = vs ? oppSnapRef.current : null;
    return !!os && (os.battle || []).some((o) => o && o.n && o.n !== a.by && oppCard(o.n) && hit(oppCard(o.n), false));
  };
  // 攻撃する側：自分の id は、相手の b（カード oc）を攻撃できないか（攻撃されない・ドラゴンだけが攻撃できる・「ブロッカー」だけを攻撃できる）
  const s7AtkBan = (id, b, oc) => {
    const ac = st.cards[id].c;
    const ap = (boardStats(st)[id] || {}).power;
    const v = s7OppView({ c: oc, tap: !!b.tap, p: b.p });
    const hit = (src, self) =>
      s7Rules(src).some((r) => {
        if (r.k !== "noatk" || r.lbl) return false;
        if (r.who === "self" ? !self : r.who !== "team" || (r.x.other && self) || !s7Fits(r.x, oc, { tap: !!b.tap, p: b.p })) return false;
        if (r.by && Object.keys(r.by).length && !s7ByHit(r.by, ac, ap, oc, b.p, v && v.battle)) return false;
        return !r.cond || s7CondAll(r.cond, v) === true;
      });
    if (hit(oc, true)) return true;
    const os = vs ? oppSnapRef.current : null;
    if (os && (os.battle || []).some((o) => o && o.n && o !== b && oppCard(o.n) && hit(oppCard(o.n), false))) return true;
    return s7Rules(ac).some((r) => r.k === "onlyatk" && !r.lbl && !s7Fits(r.tx, oc, { tap: !!b.tap, p: b.p }));
  };
  // 攻撃する側：アンタップしている相手の b（カード oc）を攻撃できるか（タップしていないクリーチャーを攻撃できる）
  const s7UntapOk = (id, b, oc) => {
    const c = st.cards[id];
    const v = s7OwnView(st, { c: c.c, tap: !!c.tap });
    const okR = (r, self, mineSrc) => {
      if (r.k !== "untapatk" || r.lbl) return false;
      if (r.who === "self" ? !self : r.who === "team" ? !mineSrc || (r.x.other && self) || !s7Fits(r.x, c.c) : r.who === "all" ? !s7Fits(r.x, c.c) : true) return false;
      if (r.newOnly && c.bt !== st.turn) return false;
      if (!s7Fits(r.tx, oc, { p: b.p })) return false;
      return !r.cond || s7CondAll(r.cond, v) === true;
    };
    if (s7Rules(c.c).some((r) => okR(r, true, true))) return true;
    if (st.z.battle.some((x) => x !== id && s7Live(st.cards[x]) && s7Rules(st.cards[x].c).some((r) => okR(r, false, true)))) return true;
    const os = vs ? oppSnapRef.current : null;
    return !!os && (os.battle || []).some((o) => o && o.n && oppCard(o.n) && s7Rules(oppCard(o.n)).some((r) => r.who === "all" && okR(r, false, false)));
  };
  // 守る側：「可能ならブロックする」で、ブロックしなければならないクリーチャー（bl：ブロックできるもの）
  const s7MustBlk = (s0, bl) => {
    const a = s0.oppAtk && typeof s0.oppAtk === "object" ? s0.oppAtk : null;
    if (!a || !bl.length) return [];
    const ac = a.by ? oppCard(a.by) : null;
    const os = vs ? oppSnapRef.current : null;
    const oppR = os ? (os.battle || []).filter((o) => o && o.n && oppCard(o.n)).flatMap((o) => s7Rules(oppCard(o.n))) : [];
    if (oppR.some((r) => r.k === "mustblk" && !r.lbl && (r.who === "opp" || (r.who === "byme" && ac && s7Fits(r.x, ac, { p: a.ap }))))) return bl;
    return bl.filter((id) => s7Rules(s0.cards[id].c).some((r) => r.k === "mustblk" && r.who === "self" && !r.lbl));
  };
  const s7BlkAsk = useRef(""); // 人が「攻撃を受ける」を押した時に、一度だけ知らせる
  // 離れる（破壊される）時、かわりにとどまる・払って残る（オラクルなど）。とどまったら true
  const s7Stay = (s, id, to) => {
    const vc = s.cards[id].c;
    if (!vc || !isCreature(vc)) return false;
    const myTurn = !vs || vsTurn !== "opp";
    const p = (boardStats(s)[id] || {}).power;
    const me = { c: vc, tap: !!s.cards[id].tap, p: p != null ? p : parseInt(vc.p, 10) || 0 };
    const ws = [{ w: id, c: vc, self: true }];
    s.z.battle.forEach((b) => b !== id && s7Live(s.cards[b]) && ws.push({ w: b, c: s.cards[b].c, self: false }));
    for (const x of ws) {
      for (const r of s7Rules(x.c)) {
        if ((r.k !== "stay" && r.k !== "pay") || r.lbl) continue;
        if (r.who === "self" ? !x.self : r.who !== "team" || (r.x.other && x.self) || !s7Fits(r.x, vc, me)) continue;
        if (r.ev === "destroy" && to !== "grave") continue;
        if (r.notGrave && to === "grave") continue;
        if (r.toOnly && r.toOnly !== to) continue;
        if (r.untap && me.tap) continue;
        if (r.turn && (r.turn === "me") !== myTurn) continue;
        if (r.cond && s7CondAll(r.cond, s7OwnView(s, me)) !== true) continue;
        const nm = s.cards[id].n;
        const by = x.self ? "" : `《${s.cards[x.w].n}》の効果で、`;
        if (r.k === "stay") {
          s.exlMsg = [...(s.exlMsg || []), `${by}《${nm}》は離れるかわりにとどまる（置換効果）`];
          return true;
        }
        // 払う置換（パワーが0より大きい時だけ）
        if (!(me.p > 0)) continue;
        const pay = r.pay;
        if (pay.k === "shield") {
          if (!s.z.shield.length) continue;
          const sh = s.z.shield[Math.floor(Math.random() * s.z.shield.length)];
          place(s, sh, pay.to, { noExl: true });
          s.exlMsg = [...(s.exlMsg || []), `《${nm}》は離れるかわりに、ランダムなシールド1つを${pay.to === "grave" ? "墓地" : "手札"}へ（置換効果）`];
          return true;
        }
        if (pay.k === "destroyMin") {
          const cand = s.z.battle.filter((b) => b !== id && s7Live(s.cards[b]) && s7Fits(pay.x, s.cards[b].c));
          if (!cand.length) continue;
          const k0 = Math.min(...cand.map((b) => costOf(s.cards[b].c) || 0));
          const vic = cand.find((b) => (costOf(s.cards[b].c) || 0) === k0);
          s.exlMsg = [...(s.exlMsg || []), `《${nm}》は離れるかわりに、《${s.cards[vic].n}》を破壊（置換効果）`];
          place(s, vic, "grave");
          return true;
        }
        if (pay.k === "graveBottom") {
          if (s.z.grave.length < pay.n) continue;
          const g = [...s.z.grave].sort(() => Math.random() - 0.5).slice(0, pay.n);
          g.forEach((gid) => place(s, gid, "deck", { bottom: true, noExl: true }));
          s.exlMsg = [...(s.exlMsg || []), `《${nm}》は離れるかわりに、墓地のカード${pay.n}枚を山札の下へ（置換効果）`];
          return true;
        }
      }
    }
    return false;
  };
  // いま起きたこと（ev）にかかわる、自動で処理しない置換などを「手で処理」で知らせる（同じ文は1ターンに1回）
  const s7Seen = useRef(new Set());
  const s7Remind = (s, ev, o = {}) => {
    const out = [];
    const add = (nm, t, mine) => {
      if (ev === "draw" && !drawFitA16(t, { myTurn: !vs || vsTurn !== "opp", nth: s.drawT || 0, deck: s.z.deck.length })) return; // 担当 a16：1枚目・はじめて・山札の枚数などの条件に合わない時は知らせない
      // 「山札の最後の1枚を引く時」は、引いている自分の山札が残り1枚（以下）の時だけ（担当 不具合さがし2）
      if (ev === "draw" && /山札の最後の1枚/.test(t) && s.z.deck.length > 1) return;
      const key = `${s.turn}:${nm}:${t}`;
      if (s7Seen.current.has(key)) return;
      s7Seen.current.add(key);
      out.push(`（手で処理）${mine ? "" : "相手の"}《${nm}》：${t}`);
    };
    // 相手の効果で動いているか（自分のカードから見て）・自分の効果で動いているか（相手のカードから見て）
    const oppFx = !!(vs && (oppFxRef.current || (fxRef.current && fxRef.current.kind === "oppfx")));
    const myFx = !!(fxRef.current && fxRef.current.kind !== "oppfx");
    const mc = o.id != null && s.cards[o.id] ? s.cards[o.id].c || s.cards[o.id] : null; // かかわった自分のカード
    const ac = o.atk ? o.atk.c : null; // 攻撃している相手のクリーチャー（break・battle）
    const fight = ev === "battle" || ev === "break";
    // 自分のカード
    s.z.battle.forEach((b) => s7Live(s.cards[b]) && s7EvNotes(s.cards[b].c, ev, { self: b === o.id, mine: fight ? (ev === "battle" ? mc : null) : mc, opp: ac, shMine: true, byOpp: oppFx }).forEach((t) => add(s.cards[b].n, t, true)));
    if (o.id != null && !s.z.battle.includes(o.id) && s.cards[o.id] && s.cards[o.id].c && (ev === "leave" || ev === "destroy")) s7EvNotes(s.cards[o.id].c, ev, { self: true, mine: mc, byOpp: oppFx }).forEach((t) => add(s.cards[o.id].n, t, true));
    // 相手のカード（対戦）：攻撃しているクリーチャーは self
    const os = vs ? oppSnapRef.current : null;
    const oppEv = (c, self) => ({ self, mine: fight ? ac : null, opp: fight ? (ev === "battle" ? mc : null) : mc, shMine: false, byOpp: myFx });
    if (os) (os.battle || []).forEach((b) => b && b.n && oppCard(b.n) && !(o.atk && b.n === o.atk.n) && s7EvNotes(oppCard(b.n), ev, oppEv(oppCard(b.n), false)).forEach((t) => add(b.n, t, false)));
    if (o.atk && ac) s7EvNotes(ac, ev, oppEv(ac, true)).forEach((t) => add(o.atk.n, t, false));
    // 担当 a15：ほかで読めていない自分のカードの「〜時、」の能力（離れる・破壊・引く・捨てる・ブレイク・バトル・シールド・マナ）も知らせる
    s.z.battle.forEach((b) => s7Live(s.cards[b]) && trigNotesA15(s.cards[b].c, ev, { self: b === o.id, opp: fight && !!ac }).forEach((t) => add(s.cards[b].n, t, true)));
    if (o.id != null && !s.z.battle.includes(o.id) && s.cards[o.id] && s.cards[o.id].c && (ev === "leave" || ev === "destroy")) trigNotesA15(s.cards[o.id].c, ev, { self: true }).filter((t) => /^(?:[^、:：]{1,12}[:：−\-―])?この(?:クリーチャー|カード|タマシード)(?:が|を)/.test(t)).forEach((t) => add(s.cards[o.id].n, t, true));
    if (out.length) s.exlMsg = [...(s.exlMsg || []), ...out];
    return out;
  };
  const s7EvOf = (from, to, o) => (from === "battle" && to !== "battle" ? (to === "grave" ? "destroy" : "leave") : from === "deck" && to === "hand" ? "draw" : from === "hand" && to === "grave" && !o.cast ? "discard" : to === "shield" && from !== "shield" ? "shield" : to === "mana" && from !== "mana" ? "mana" : null);
  // 担当 s7：ブレイク・バトルの時に、自動で処理しない置換を知らせる（a：相手の攻撃）
  const s7Note = (ev, a, myId) => {
    const s0 = { ...live.current };
    const ac = a && a.by ? oppCard(a.by) : null;
    const out = s7Remind(s0, ev, { id: myId, atk: ac ? { n: a.by, c: ac } : null });
    if (out.length) setTimeout(() => flash(out.join("／"), 5000), 60);
  };
  // 担当 s7：身代わりのバトル。「かわりにこのクリーチャーがバトルする」は入れかえる。「〜させてもよい」は知らせるだけ（手で処理）
  const s7Guard = (myId, a) => {
    const s0 = live.current;
    s7Note("battle", a, myId);
    const vc = s0.cards[myId] && s0.cards[myId].c;
    if (!vc) return myId;
    for (const g of s0.z.battle) {
      if (g === myId || !s7Live(s0.cards[g])) continue;
      const r = s7Rules(s0.cards[g].c).find((x) => x.k === "guard" && !x.lbl && s7Fits(x.x, vc));
      if (!r || s0.cards[g].c && !isCreature(s0.cards[g].c)) continue;
      if (!r.may) {
        setTimeout(() => flash(`《${s0.cards[g].n}》の効果で、《${s0.cards[myId].n}》のかわりに《${s0.cards[g].n}》がバトルします`, 4000), 60);
        return g;
      }
      setTimeout(() => flash(`（手で処理）《${s0.cards[g].n}》：かわりにこのクリーチャーにバトルさせてもよい（使うなら手で直してください）`, 5000), 80);
    }
    return myId;
  };
  // 担当 s7：自分の場の「闇以外のクリーチャーは、バトルゾーンに出す時タップして置く」（自分のクリーチャーにも効く）
  const s7TapOwn = (s, id) => {
    const c = s.cards[id] && s.cards[id].c;
    if (!c || !isCreature(c)) return false;
    if (s7Rules(c).some((r) => r.k === "tapin" && r.who === "self" && !r.lbl)) return true;
    const hit = s.z.battle.find((b) => b !== id && s7Live(s.cards[b]) && s7Rules(s.cards[b].c).some((r) => r.k === "tapin" && r.who === "all" && !r.lbl && !bzCivs(c).includes(r.notCiv)));
    if (hit != null) s.exlMsg = [...(s.exlMsg || []), `《${s.cards[hit].n}》の効果で、《${s.cards[id].n}》はタップして出る`];
    return hit != null;
  };
  // 担当 s4：置き場所の置換（自分・自分の他のクリーチャー・クロスギア・相手のカード）。当てはまれば { dest, msg }
  const s4DestHit = (s, id, from, to) => {
    const myTurn = !vs || vsTurn !== "opp";
    const victim = s.cards[id].c;
    if (from === "battle" && !isCreature(victim)) return null;
    const ws = [];
    ws.push({ w: id, c: s.cards[id].c, mine: true, self: true });
    s.z.battle.forEach((b) => b !== id && s.cards[b].up && s.cards[b].c && !(s.cards[b].seal || []).length && ws.push({ w: b, c: s.cards[b].c, mine: true, cross: s.cards[b].cross === id }));
    if (vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle)) oppSnapRef.current.battle.forEach((b) => b && b.n && oppCard(b.n) && ws.push({ w: null, n: b.n, c: oppCard(b.n), mine: false }));
    for (const x of ws) {
      for (const e of [...s4Repl(x.c), ...(x.mine ? s7Repl(x.c) : [])]) { // 担当 s7：「破壊される時、かわりにマナゾーンに置く」（主語なし）・「このクリーチャーまたは自分の他の X」など
        if (!e.dest) continue;
        if (e.who === "cross" ? !x.cross : e.who === "opp" ? x.mine : !x.mine) continue;
        const ok = s4Hit(e, victim, { self: x.self, cross: x.cross, mine: x.mine, from, to, tap: !!s.cards[id].tap, turn: x.mine ? (myTurn ? "me" : "opp") : myTurn ? "opp" : "me", cond: x.mine ? (t) => condEval(t, x.w, s) : null });
        if (!ok) continue;
        if (e.once) {
          const key = `s4d:${x.w}:${e.text}:${s.turn}:${myTurn ? "m" : "o"}`;
          if (onceRef.current.has(key)) continue;
          onceRef.current.add(key);
        }
        const nm = x.mine ? s.cards[x.w].n : x.n;
        return { a15: x.mine ? { c: x.c, w: x.w, n: nm, text: e.text } : null /* 担当 a15 */, dest: e.dest, msg: `${x.mine ? "" : "相手の"}《${nm}》の効果で、《${s.cards[id].n}》は${ZN[to] || to}に置くかわりに${ZN[e.dest.to] || e.dest.to}${e.dest.shuffle ? "（シャッフル）" : e.dest.bottom ? "の下" : ""}へ（置換効果）` };
      }
    }
    return null;
  };
  // 担当 zeron：バトルゾーンを離れないクリーチャーか（零龍「パワーが0以下の間離れず」・零無「零龍カードは離れない」・効果で得た「離れない」・下のカードが少ないうちは離れない）。離れないなら理由の文
  const cantLeave = (s, id) => {
    const cd = s.cards[id];
    if (!cd || !cd.c || cd.up === false) return "";
    if ((s.tmp || []).some((t) => t.id === id && /離れない/.test(t.text || ""))) return "効果で「離れない」";
    const lk = underLock(cd.c);
    if (lk && (cd.under || []).length <= lk.max) return `下のカードが${lk.max}枚以下なので離れない`;
    const mu = muOf([...s.z.battle.filter((b) => s.cards[b] && s.cards[b].up !== false).map((b) => s.cards[b].c), ...(vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle) ? oppSnapRef.current.battle.map((b) => b && b.n && oppCard(b.n)) : [])]);
    const bs = boardStats({ ...s, z: { ...s.z } }); // 動かしている途中の盤面なので、覚えておいた計算は使わない
    return zeronStay(cd.c, bs[id] ? bs[id].power : undefined, mu);
  };
  const place = (s, id, to, o = {}) => {
    let wpn = []; // いっしょに離れるウエポン（装備していたクリーチャーが離れた時）
    let auraTo = null; // 付いているオーラの行き先（付いていたクリーチャーと同じゾーン：310.8）
    if (to === "deckbottom") (to = "deck"), (o = { ...o, bottom: true });
    const from = zoneOf(s, id);
    if (o.upTop && from === "shield") qa7UpTop(s, id); // 担当 qa7：束の一番上の表向きのカードだけ動かす（下のカードはシールドに残る）
    // 超次元ゾーンのドラグハート・サイキックを裏の面（龍解・覚醒した面）で出す（o.back：裏で出すカードのid の配列）
    if (to === "battle" && from && from !== "battle" && Array.isArray(o.back) && o.back.includes(id)) {
      const fc = s.cards[id];
      const bk = hyperBack(fc.c);
      if (bk) s.cards[id] = { ...fc, n: bk.n, c: bk, flipFrom: { n: fc.n, c: fc.c } };
    }
    // ゾロ・ア・スタートで超次元ゾーンに置いたカードが、ほかの効果で超次元ゾーンを離れたら、次のターンのはじめには出さない（公式Q&A 2026.6.12）担当 qa3
    if (from === "hyper" && to !== "hyper" && s.zoroBack && !o.zoro) s.zoroBack = s.zoroBack.filter((y) => y !== id);
    // S・トリガー・プラス：自分のターンのはじめからブレイクされた（シールドから手札に来た）自分のシールドの数
    if (from === "shield" && to === "hand") s.brokenMe = (s.brokenMe || 0) + 1;
    // このターンに捨てた手札の数（マスターG・O・D・S）
    // discN：このゲームで手札から捨てた数（相手の「相手が自身の手札を捨てた時」に知らせる）。唱えた呪文が墓地へ行くのは捨てたのではない
    if (from === "hand" && to === "grave" && !o.cast) (s.discT = (s.discT || 0) + 1), (s.discN = (s.discN || 0) + 1);
    // このターンに自分のエレメントが破壊された（マタン＝マルピア）
    if (from === "battle" && to === "grave") s.destT = s.turn;
    // このターンに引いたカードの数（山札の一番上から手札へ。ティガウォック）
    if (from === "deck" && to === "hand" && s.z.deck[0] === id) (s.drawT = (s.drawT || 0) + 1), (s.drew = (s.drew || 0) + 1); // drew：これまでに引いた数（「自分がカードを引いた時」）
    if (from === "deck" && to === "hand" && s.z.deck[0] === id && opt.auto) s.z.battle.forEach((b) => { const bc = s.cards[b]; if (bc && bc.up !== false && bc.c && !(bc.seal || []).length) drawA16(bc.c, { myTurn: !vs || vsTurn !== "opp", nth: s.drawT }).forEach((a) => (s.a16Q = [...(s.a16Q || []), { w: b, n: bc.n, steps: a.steps }])); }); // 担当 a16：「自分のターン、1枚目のカードを引く時、〜」（ベイB）
    // 2番ウッドのタイガーくん：手札以外からマナゾーンに置かれる時、かわりにバトルゾーンに出す
    if (to === "mana" && from !== "hand" && from !== "mana" && s.cards[id].c && manaToBattle(s.cards[id].c)) {
      s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は手札以外からマナゾーンに置かれる時、かわりにバトルゾーンに出る`];
      to = "battle";
    }
    // 「クリーチャーが出る時、かわりにマナゾーン・墓地に置く」メタ能力（自分・相手のバトルゾーンのカード）
    // とこしえの超人「相手が自身の手札以外からカードを出す時」はクリーチャー以外（タマシード・ドラグハート・フィールドなど）にも働く（notHand だけ。公式Q&A 2026.6.11 タマシード）
    const nonCre = !!s.cards[id].c && !isCreature(s.cards[id].c) && !/呪文/.test(s.cards[id].c.t || ""); // 担当 qa3
    if (to === "battle" && from !== "battle" && s.cards[id].c && (isCreature(s.cards[id].c) || nonCre) && !o.noMeta) {
      const myTurn = !vs || vsTurn !== "opp";
      const casters = [
        ...s.z.battle.filter((b) => b !== id && s.cards[b].up && s.cards[b].c).map((b) => ({ n: s.cards[b].n, c: s.cards[b].c, mine: true })),
        // 表向きのG城（シールドゾーン）も働く（我竜塔第七層 ハッスル・キャッスル）
        ...s.z.shield.filter((g) => s.cards[g].up && s.cards[g].c && /G城/.test(s.cards[g].c.t || "")).map((g) => ({ n: s.cards[g].n, c: s.cards[g].c, mine: true })),
        ...(vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle) ? oppSnapRef.current.battle.map((b) => (b && b.n ? { n: b.n, c: oppCard(b.n), mine: false } : null)).filter((x) => x && x.c) : []),
        ...(vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.shield) ? oppSnapRef.current.shield.map((n) => (n ? { n, c: oppCard(n), mine: false } : null)).filter((x) => x && x.c && /G城/.test(x.c.t || "")) : []),
      ];
      const summoned = !!o.summon;
      if (summoned) justSumRef.current.add(id);
      // 相手の「相手のクリーチャーが出た時、そのターン、そのクリーチャーは攻撃できない」（神判のカルマ コットンなど）：出る側で決める
      for (const w of casters) {
        if (w.mine || nonCre) continue;
        const na = noAtkOnEnter(w.c);
        if (!na) continue;
        if (na === "all") s.noAtkAll = s.turn;
        else s.cards[id] = { ...s.cards[id], noAtkT: s.turn };
        s.exlMsg = [...(s.exlMsg || []), `相手の《${w.n}》の効果で、このターン、${na === "all" ? "自分のクリーチャーはすべて" : `《${s.cards[id].n}》は`}攻撃できない`];
      }
      const cip = effectsOf(s.cards[id].c, "creature");
      for (const w of casters) {
        const hit = entryMetas(w.c).find((m) => {
          // 出るクリーチャー（自分のもの）の持ち主が、書いた人から見て誰か
          const owner = w.mine ? "me" : "opp";
          if (m.owner !== "all" && m.owner !== owner) return false;
          // ターン：書いた人から見て、相手のターン中・自分のターン中
          if (m.turn) {
            const casterTurn = w.mine ? myTurn : !myTurn;
            if (m.turn === "me" ? !casterTurn : casterTurn) return false;
          }
          if (nonCre && !m.notHand) return false; // クリーチャー以外は「カードを出す時」（とこしえの超人）だけ 担当 qa3
          if (m.notHyper && from === "hyper") return false; // 超次元ゾーン以外から出る時（ゾロ・ア・スタート）担当 qa3
          if (m.notSum && summoned) return false; // 召喚で出るときは働かない
          if (!qa7ManaMore(m, w.mine ? s.z.mana.length : ((oppSnapRef.current && oppSnapRef.current.mana) || []).length, w.mine ? (((oppSnapRef.current && oppSnapRef.current.mana) || []).length) : s.z.mana.length - (from === "mana" ? 1 : 0))) return false; // 担当 qa7：ガイアハザード（書いた人のマナが多ければ）
          if (m.notHand && (from === "hand" || (from === "use" && s.cards[id].uFrom === "hand"))) return false; // 手札から出るとき（S・トリガーも手札から使う）は働かない
          return entryMetaHit(m, s.cards[id].c, s.z.mana.length - (from === "mana" ? 1 : 0) /* マナゾーンから出るカードは数えない（Q&A 2021.12.17・2023.12.15） */, !!(cip && cip.steps.length)) && !m.may;
        });
        if (hit && hit.after) {
          // 出たあとで山札の下へ（出た時の能力は使える）：変更の終わりに動かす
          s.toBottom = [...(s.toBottom || []), { id, by: w.n }];
          break;
        }
        if (hit) {
          s.exlMsg = [...(s.exlMsg || []), `《${w.n}》の効果で、《${s.cards[id].n}》は出る時、かわりに${hit.to === "grave" ? "墓地" : hit.to === "hand" ? "手札" : hit.to === "hyper" ? "超次元ゾーン" : "マナゾーン"}に${hit.to === "hand" ? "戻る" : "置かれる"}（出ていないので「出た時」の能力は使えない${hit.to === "hyper" ? "。次の自分のターンのはじめにバトルゾーンに出る" : ""}）`];
          if (hit.to === "hyper") s.zoroBack = [...(s.zoroBack || []).filter((y) => y !== id), id]; // 担当 qa3：ゾロ・ア・スタート（公式Q&A 2026.6.12）
          to = hit.to;
          noEnterRef.current.add(id);
          break;
        }
      }
    }
    // 担当 s4：相手の「相手のクリーチャーが出て、その能力がトリガーする時、かわりにその能力はトリガーしない」（キーナリー・ブラキオ龍樹など）：出た時の能力を使えない
    if (to === "battle" && from !== "battle" && s.cards[id].c) {
      let lockBy = null;
      if (vs && isCreature(s.cards[id].c) && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle)) {
        const myTurn0 = vsTurn !== "opp";
        for (const b of oppSnapRef.current.battle) {
          const lc = b && b.n && oppCard(b.n) && s4CipLock(oppCard(b.n));
          if (!lc || (lc.turn && (lc.turn === "me" ? myTurn0 : !myTurn0)) || lc.cond) continue;
          if (lc.f && lc.f.pmax != null ? (parseInt(s.cards[id].c.p, 10) || 0) > lc.f.pmax : lc.f && !matchFilter(lc.f, s.cards[id].c, "battle")) continue;
          lockBy = b.n;
          break;
        }
      }
      if (lockBy) {
        s.cards[id] = { ...s.cards[id], noCip: lockBy };
        s.exlMsg = [...(s.exlMsg || []), `相手の《${lockBy}》の効果で、《${s.cards[id].n}》が出た時の能力はトリガーしない`];
      } else if (s.cards[id].noCip) s.cards[id] = { ...s.cards[id], noCip: null };
    }
    if (to === "battle") noEnterRef.current.delete(id); // 本当に出た（前に置換で出なかった印を消す）
    if (to === "battle" && from !== "battle" && dreamBlocked(s, id)) {
      s.exlMsg = [...(s.exlMsg || []), `同じ名前のドリーム・クリーチャーがすでにいるので、《${s.cards[id].n}》は出せません`];
      return;
    }
    { const exw = to === "battle" && from !== "battle" && from !== "under" ? exileBlocked(s, id) : ""; if (exw) { s.exlMsg = [...(s.exlMsg || []), `${exw}ので、《${s.cards[id].n}》は出せません`]; return; } } // 担当 a20：エグザイルの名前の制限
    // G城：実行したら、バトルゾーンではなく表向きでシールドになる。表向きでシールドゾーンを離れる時は、かわりに墓地に置く
    if (to === "battle" && from !== "battle" && s.cards[id].c && /G城/.test(s.cards[id].c.t || "")) {
      to = "shield";
      o = { ...o, faceUp: true };
    } else if (from === "shield" && to !== "grave" && to !== "shield" && s.cards[id].up && s.cards[id].c && /G城/.test(s.cards[id].c.t || "")) {
      s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は表向きでシールドゾーンを離れるので、かわりに墓地へ`];
      to = "grave";
    }
    // 「次の自分のターンのはじめまで、このクリーチャーは離れない」など、効果で得た「離れない」
    if (from === "battle" && to !== "battle" && !o.force && (s.tmp || []).some((t) => t.id === id && /離れない/.test(t.text || ""))) {
      s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は効果で「離れない」ので、バトルゾーンに残ります`];
      return;
    }
    // 担当 zeron：零龍はパワーが0以下の間離れない・零無があれば零龍カードは離れない（破壊しようとしても、バトルゾーンに残る。公式Q&A 34338・38629）
    if (from === "battle" && to !== "battle" && !o.force && opt.auto && s.cards[id].c) {
      const zr = zeronStay(s.cards[id].c, 0, true) ? cantLeave(s, id) : "";
      if (zr) {
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は${zr}ので、バトルゾーンに残ります`];
        return;
      }
    }
    // ダークマテリアルコンプレックスなど：下のカードが少ないうちは、離れない
    if (from === "battle" && to !== "battle" && !o.force && s.cards[id].c) {
      const lk = underLock(s.cards[id].c);
      if (lk && (s.cards[id].under || []).length <= lk.max) {
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は下のカードが${lk.max}枚以下なので、離れません`];
        return;
      }
    }
    // 担当 s4：「（このクリーチャー／自分の X）が離れる（破壊される）時、かわりに〜してもよい」（アビスガルド・ジャブラッドなど）：
    // 動かす前に止める（バトルゾーンに残ったまま・タップや下のカードもそのまま）。持ち主が払うか選ぶ（change の終わりに待機へ：s4Pend）
    if (from === "battle" && S4_LEAVE_TO.has(to) && !o.force && !o.noRepl && !o.noRedir && !o.b7r && !o.s7 && s7Stay(s, id, to)) return; // 担当 s7：「離れる時、パワーが0より大きければ、かわりにとどまる」・オラクルの払って残る置換など
    if (from && from !== to && !o.s7) { const ev = s7EvOf(from, to, o); if (ev) { s7Remind(s, ev, { id, mine: true }); if (ev === "destroy") s7Remind(s, "leave", { id, mine: true }); } } // 担当 s7：自動で処理しない置換を「手で処理」で知らせる
    if (from === "battle" && to !== "battle") s4PlacedRef.current.add(id); // 離れた後の leaveCheck で、もう一度聞かない
    if (from === "battle" && S4_LEAVE_TO.has(to) && !o.force && !o.noRepl && !o.noExl && !o.noRedir && !o.b7r && opt.auto) {
      const av = s4Avail(s, id, to);
      if (av.length) {
        s.s4Pend = [...(s.s4Pend || []), { id, to, o: { bottom: !!o.bottom, tap: !!o.tap, faceUp: !!o.faceUp }, av }];
        return;
      }
    }
    // EXライフ：バトルゾーンを離れる時、かわりにそのクリーチャーの「EXライフ」シールドを1つ墓地に置く（クリーチャーは残る）
    if (from === "battle" && to !== "battle" && !o.noExl) {
      const ex = qa5ExlOf(s, id); // 担当 qa5：進化元の「EXライフ」シールドも（公式Q&A 2023.2.17・2026.11.6）
      if (ex.length && exLife(s.cards[id].c)) {
        place(s, ex[0], "grave", { noExl: true });
        qa5ExlDrop(s, id, ex[0]); // 担当 qa5
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》はEXライフで残り、かわりにシールドを1つ墓地へ`];
        return;
      }
      const under0 = s.cards[id].under || [];
      const t = (s.cards[id].c && s.cards[id].c.t) || "";
      // G-NEO進化：下にカードがあれば、かわりに下のカードすべてが離れる（このクリーチャーは残る）
      if (under0.length && /G-NEO/.test(t)) {
        s.cards[id] = { ...s.cards[id], under: [] };
        under0.forEach((u) => place(s, u, to, { bottom: o.bottom, noExl: true }));
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》はG-NEO進化で残り、かわりに下のカード${under0.length}枚が${ZN[to] || to}へ`];
        return;
      }
      // スター進化：かわりに一番上のカード（このカード）だけが離れ、すぐ下のカードがバトルゾーンに残る
      if (under0.length && /スター進化/.test(t)) {
        const [next, ...rest] = under0;
        const at = s.z.battle.indexOf(id);
        s.cards[id] = { ...s.cards[id], under: [] };
        s.z.battle.splice(at, 1, next);
        s.cards[next] = { ...s.cards[next], under: rest, tap: !!s.cards[id].tap, bt: s.cards[id].bt, up: true };
        s.z.battle.push(id);
        if (s.atk && s.atk.id === id) s.atk = { ...s.atk, id: next };
        s.z.battle.forEach((g) => s.cards[g].cross === id && (s.cards[g] = { ...s.cards[g], cross: next })); // 残るクリーチャーは同じクリーチャー：装備・クロスはそのまま
        s.z.battle.forEach((g) => s.cards[g].aura === id && (s.cards[g] = { ...s.cards[g], aura: next })); // オーラも付いたまま
        place(s, id, to, { ...o, noExl: true });
        s.exlMsg = [...(s.exlMsg || []), `スター進化：一番上の《${s.cards[id].n}》だけが離れ、《${s.cards[next].n}》が残る`];
        return;
      }
    }
    // 終焉の禁断 ドルマゲドンX：離れる時、かわりに禁断コアを2枚このカードの下に置き、自分のシールドを1つ墓地に置く（禁断コアは4枚：2回まで）（仮）
    if (from === "battle" && to !== "battle" && !o.noRedir && s.cards[id].n === "終焉の禁断 ドルマゲドンX") {
      const core = s.cards[id].xcore == null ? 4 : s.cards[id].xcore;
      if (core >= 2) {
        s.cards[id] = { ...s.cards[id], xcore: core - 2 };
        const sh = s.z.shield[s.z.shield.length - 1];
        if (sh != null) place(s, sh, "grave", { noExl: true });
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は離れるかわりに禁断コアを2枚下に置いた（残り${core - 2}枚）${sh != null ? "・シールドを1つ墓地へ" : ""}`];
        return;
      }
      s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》がバトルゾーンを離れたので、クリーチャーをすべて破壊し、自分はゲームに負けます（手で処理）`];
    }
    // 担当b（6回目）：このターンの間の置換（不死身の果実・生命と霊力の変換・フラッシュ・アーマーなど：src/fx/b7.js）
    if (s.b7R && s.b7R.length && !o.b7r) {
      const r = b7Repl(s, b7Key(s), id, from, to, o, !!(s.cards[id].c && isCreature(s.cards[id].c)));
      if (r) {
        s.exlMsg = [...(s.exlMsg || []), r.msg];
        if (r.stay) return;
        return place(s, id, r.to, { ...o, b7r: true, tap: r.tap || o.tap });
      }
    }
    // 「破壊される時、墓地に置くかわりに手札に戻す」などの置き場所の置換（置き換わったので「破壊された時」は誘発しない）
    if (from === "battle" && to !== "battle" && !o.noRedir) {
      const r = leaveRedirect(s.cards[id].c, to) || (to !== "hand" && retHandA13(s, id) ? { to: "hand", may: false, text: "一時的な置換" } : null); // 担当 a（13回目）：「次の自分のターンのはじめまで、離れる時、かわりに手札に戻す」（アクア・ウタッテミタ）
      if (r) {
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は${to === "grave" ? "墓地" : ZN[to] || to}に置くかわりに${ZN[r.to] || r.to}へ（置換効果${r.may ? "・使用" : ""}）`];
        { const th = thenA15(s.cards[id].c, r.text); if (th) s.a15Q = [...(s.a15Q || []), { w: id, n: s.cards[id].n, steps: th.steps }]; } // 担当 a15：「そうしたら〜」の続き
        return place(s, id, r.to, { ...o, noRedir: true, noExl: true });
      }
    }
    // 担当 s4：「自分の（他の）X／相手の X が破壊される（離れる・どこからでも墓地に置かれる）時、かわりに手札・マナ・シールド・山札へ」（src/fx/s4.js）
    if (from && to !== from && !o.noRedir && s.cards[id].c) {
      const r = s4DestHit(s, id, from, to);
      if (r) {
        s.exlMsg = [...(s.exlMsg || []), r.msg];
        if (r.a15) { const th = thenA15(r.a15.c, r.a15.text); if (th) s.a15Q = [...(s.a15Q || []), { w: r.a15.w, n: r.a15.n, steps: th.steps }]; } // 担当 a15：置換のあとの「そうした場合〜」
        place(s, id, r.dest.to, { ...o, noRedir: true, noExl: true, bottom: !!r.dest.bottom, tap: !!r.dest.tap || (o.tap && r.dest.to === "mana") });
        if (r.dest.shuffle && s.z.deck) for (let i = s.z.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.z.deck[i], s.z.deck[j]] = [s.z.deck[j], s.z.deck[i]]; }
        return;
      }
    }
    // オーラ：付いていたクリーチャーが行くゾーン（GRクリーチャーが超GRに戻る前のゾーン：310.8a）
    if (from === "battle" && to !== "battle") auraTo = { to, o: { faceUp: o.faceUp, bottom: to === "deck" ? o.bottom : false, tap: to === "mana" ? o.tap : undefined } };
    // サイキック・ドラグハートは、バトルゾーンを離れたら超次元ゾーンへ（GRクリーチャーは超GRの下へ）
    if (from === "battle" && to !== "battle" && to !== "hyper" && to !== "gr" && to !== "abyss" && s.cards[id].c) {
      const z0 = cardZone((s.cards[id].flipFrom && s.cards[id].flipFrom.c) || s.cards[id].c);
      if (z0 === "hyper" || z0 === "gr") {
        s.exlMsg = [...(s.exlMsg || []), `《${s.cards[id].n}》は${z0 === "hyper" ? "超次元ゾーン" : "超GRの下"}へ`];
        if (to === "grave" && isCreature(s.cards[id].c)) s.desGo = [...(s.desGo || []), id]; // 担当 zeron：墓地に置かれてすぐ戻る＝破壊されたことになる（破壊の儀・破壊された時。総合ルール 809.2b）
        to = z0;
        if (z0 === "gr") o = { ...o, bottom: true };
      }
    }
    if (!s.z[to]) s.z[to] = []; // 深淵ゾーンなど、前の盤面にないゾーン
    if (from) b7Track(s, b7Key(s), id, from, to, o, !!(s.cards[id].c && isCreature(s.cards[id].c))); // 担当b（6回目）：このターンの出来事の記録
    const par = from ? null : parentOf(s, id);
    if (from) s.z[from] = s.z[from].filter((x) => x !== id);
    else if (par) s.cards[par] = { ...s.cards[par], under: s.cards[par].under.filter((x) => x !== id) };
    // 効果の途中で一瞬でも山札が0枚になったら、山札が0枚になったとみなす（104.2b）。山札の中での移動・見ているだけのときは除く
    if (to !== "deck" && to !== "look" && (from === "deck" || (from === "look" && (s.lookFrom || "deck") === "deck")) && !deckN(s)) s.deck0 = (s.deck0 || 0) + 1;
    // 多色のカードは、マナゾーンに置く時タップして置く（重なっていたカードも1枚ずつ見る）
    if (from === "battle" && to !== "battle") s.lkTap = { ...(s.lkTap || {}), [id]: !!s.cards[id].tap }; // 担当 qa7：離れる直前にタップしていたか（「これがタップされていれば」）
    const c = { ...s.cards[id], tap: !!o.tap || (to === "battle" && from !== "battle" && (entersTapped(s.cards[id].c) || tapInHit(s, id) || s7TapOwn(s, id))) || (to === "mana" && from !== "mana" && !o.untap && (civsOf(s.cards[id].c).length > 1 || !!(vs && oppSnapRef.current && oppSnapRef.current.mt))) };
    // 担当 d（6回目）：どこから出たか（「自分の手札から出た時」：handOnly。使うゾーンを通ったら、その前のゾーン）
    if (to === "use" && from !== "use") c.uFrom = from;
    if (to === "battle" && from !== "battle") c.ent = from === "use" ? c.uFrom : from;
    // 超GR・超次元ゾーンへ戻ったカードの本来の行き先（墓地なら「破壊された」：オーラの「これを付けたクリーチャーが破壊された時」で使う）
    if (auraTo && auraTo.to !== to) c.gto = auraTo.to;
    else delete c.gto;
    if (to === "battle" && from !== "battle") c.bt = s.turn; // バトルゾーンに出たターン（召喚酔い）
    if (to === "battle" && from !== "battle") s.entT = [...(s.entT || []), id]; // このターンに出たカード（「そのターンに出た最初のドラゴンでなければ」「そのターン、ドラゴンが出ていれば」）
    // ジャストダイバー：出た時から次の自分のターンのはじめまで、相手に選ばれず、攻撃されない
    if (to === "battle" && from !== "battle" && c.c && keywordsOf(c.c).has("ジャストダイバー")) c.jd = true;
    if (to !== "battle") delete c.jd;
    // EXライフ：出す時に山札の上からシールド化して、そのシールドを覚えておく
    if (to === "battle" && from !== "battle" && !o.noExl) {
      const k = exLife(c.c);
      if (k) {
        const top = s.z.deck.slice(0, k);
        top.forEach((t) => place(s, t, "shield", { noExl: true }));
        c.exl = top;
        if (top.length) s.exlMsg = [...(s.exlMsg || []), `《${c.n}》のEXライフ：山札の上から${top.length}枚をシールド化`];
      }
    }
    if (from === "battle" && to !== "battle" && s.tmp && s.tmp.length) s.tmp = s.tmp.filter((t) => t.id !== id);
    // 下の面で唱えたツインパクトは、手札・山札・シールドに行ったら元の向きに戻す
    if (c.c && c.c._sw && ["hand", "deck", "shield", "gr", "hyper"].includes(to)) c.c = c.c._sw;
    if (to !== "shield") delete c.sh0;
    if (to !== "battle") {
      delete c.exl;
      // 装備・クロスしていたクリーチャーが離れたら、クロスギアはバトルゾーンに残る（クロスは外れる：303.5）
      // ウエポンは単独でバトルゾーンにいられないので、墓地を経て超次元ゾーンへ戻る（305.3・703.4m・807.4b）
      if (from === "battle") wpn = s.z.battle.filter((g) => s.cards[g].cross === id && /ウエポン/.test((s.cards[g].c && s.cards[g].c.t) || ""));
      s.z.battle.forEach((g) => s.cards[g].cross === id && (s.cards[g] = { ...s.cards[g], cross: null }));
      delete c.cross;
      delete c.aura; // オーラ：バトルゾーンを離れたら外れる
      delete c.auraQ;
      // 龍解・覚醒した面は、バトルゾーンを離れたら元の面に戻る
      if (c.flipFrom && c.flipFrom.c) {
        c.n = c.flipFrom.n;
        c.c = c.flipFrom.c;
      }
      delete c.flipFrom;
      // 封印：つけていたクリーチャーがバトルゾーンを離れたら、封印は墓地へ
      if ((c.seal || []).length) {
        c.seal.forEach((x) => {
          s.z.grave.push(x);
          s.cards[x] = { ...s.cards[x], up: true };
        });
        s.exlMsg = [...(s.exlMsg || []), `《${c.n}》がバトルゾーンを離れたので、封印${c.seal.length}つを墓地へ`];
      }
      delete c.seal;
      // J・O・E・B・A・D・ニンジャ・ストライクで出た印は、バトルゾーンを離れたら消す
      delete c.joe;
      delete c.bad;
      delete c.ninja;
      // バトルゾーンを離れたら別のクリーチャーになるので、「各ターンに1度」の使用済みの記録は消す（出し直せばまた使える）
      onceRef.current.forEach((k) => k.startsWith(`${id}:`) && onceRef.current.delete(k));
      if (c.hy) {
        c.c = c.hp.off;
        c.hy = 0;
      }
    }
    const under = c.under || [];
    c.under = [];
    // 担当 a（10回目）：バトルゾーンを離れた時に下にあったカード（「下にあったカードをすべて〜」で使う。src/fx/a10.js の wasU）
    if (from === "battle" && to !== "battle") c.wasU = under.slice();
    if (o.bottom) s.z[to].push(id);
    else if (to === "deck" || to === "gr") s.z[to].unshift(id);
    else s.z[to].push(id);
    // 山札・超GRは裏向き。シールドは指定がなければ裏向き。見ているカードはめくり方しだい。それ以外は表向き
    c.up = o.faceDown ? false : to === "deck" || to === "gr" ? false : to === "shield" ? !!o.faceUp : to === "look" ? s.lookUp : true;
    s.cards[id] = c;
    // 重なっていたカード（進化元など）も一緒に動く（バトルゾーン内ならそのまま重ねておく）
    if (under.length) {
      if (to === "battle") c.under = under;
      // 進化クリーチャーなど複数枚のクリーチャーは、1枚ずつ別のカードとして置く
      else under.forEach((u) => place(s, u, to === "look" ? "grave" : to, { bottom: o.bottom, tap: to === "mana" ? o.tap : undefined }));
    }
    // オーラ：付いていたクリーチャーがバトルゾーンを離れたら、付いていたオーラも同じゾーンへ（310.8。GRクリーチャーはその後で超GRへ：310.8a）
    if (auraTo) {
      const au = s.z.battle.filter((g) => s.cards[g].aura === id);
      if (au.length) {
        s.exlMsg = [...(s.exlMsg || []), `付いていたオーラ${au.map((g) => `《${s.cards[g].n}》`).join("")}も${ZN[auraTo.to] || auraTo.to}へ`];
        au.forEach((g) => {
          place(s, g, auraTo.to, { ...auraTo.o, noRedir: true, noExl: true });
          s.cards[g] = { ...s.cards[g], was: id }; // 「そのクリーチャーに付いていたオーラ」（破壊された時）
        });
      }
    }
    wpn.forEach((g) => {
      if (!s.z.battle.includes(g)) return;
      s.exlMsg = [...(s.exlMsg || []), `装備していた《${s.cards[id].n}》が離れたので、《${s.cards[g].n}》は超次元ゾーンへ（ウエポンは単独でバトルゾーンにいられない）`];
      place(s, g, "hyper", { noRedir: true, noExl: true });
    });
  };
  const destName = (to, o = {}) => (to === "deck" ? (o.bottom ? "山札の下" : "山札の上") : to === "shield" ? `シールド（${o.faceUp ? "表" : "裏"}）` : ZN[to]);
  const move = (id, to, o = {}) => {
    const from = zoneOf(st, id);
    // 超次元ゾーンのドラグハート・サイキック（両面）を手で出すときは、どちらの面で出すか選ぶ
    if (to === "battle" && from === "hyper" && !o.back && !cpuMode && hyperBack(st.cards[id].c)) return setFaceAsk({ ids: [id], back: [], go: (back) => move(id, to, { ...o, back }) });
    // 進化クリーチャーをバトルゾーンに出すときは、進化元を選んでから
    if (to === "battle" && from !== "battle" && !o.evo && evoAsk({ id, kind: "move", to, o })) return;
    const ev = o.evo && o.evo.length ? o.evo : null;
    const nm = ["battle", "grave", "mana"].includes(to) ? `《${st.cards[id].n}》` : nameFor(st, id);
    // スター進化・G-NEO進化は上（下）のカードだけが離れるので、重なっていたカードの説明は出さない
    const und = from === "battle" && to !== "battle" && !/スター進化|G-NEO/.test((st.cards[id].c && st.cards[id].c.t) || "") ? st.cards[id].under || [] : [];
    const undT = und.length && ["grave", "mana", "hand"].includes(to) ? `（重なっていた${und.map((u) => `《${st.cards[u].n}》`).join("")}も1枚ずつ${destName(to, o)}へ）` : "";
    change(`${nm}を${from ? ZN[from] : "重なりの下"}から${destName(to, o)}へ${evoText(ev)}${undT}`, (s) => {
      place(s, id, to, o);
      if (ev) stackEvo(s, id, ev);
    });
    if (!o.noFx) cipFor([id], from, to);
    if (to === "battle") queue(manaBonusEffs(id, from));
  };
  // 進化元を選ぶ画面を出す（進化クリーチャーで、進化元にできるカードがあるとき）。出したら true
  // e = { id, kind: "use" | "move" | "fx", ... }。選んだら evoGo で続きを処理する
  const evoAsk = (e, always) => {
    const s0 = live.current;
    const info = evoInfo(s0.cards[e.id].c);
    if (!info) return false;
    const pool = (info.top ? s0.z.deck.slice(0, info.top) : s0.z[info.from]).filter((x) => x !== e.id && (info.from !== "battle" || evoHost(s0.cards[x].c))); // 担当 a14：info.top（山札の上からN枚だけ）
    if (!pool.length && !always) return false;
    setEvo({ ...e, info, chosen: [] });
    return true;
  };
  const evoText = (ev) => (ev && ev.length ? `（${ev.map((x) => `《${live.current.cards[x].n}》`).join("")}から進化）` : "");
  // 進化：選んだカード（とその下のカード）を下に重ねる。バトルゾーンから進化したら、その場所・タップの状態を引き継ぐ
  const stackEvo = (s, id, ev) => {
    // シンカパワー：進化元にされたカードの「進化する時」の能力を、あとで待機に入れる
    ev.forEach((x) => {
      const pw = s.cards[x] && s.cards[x].c ? evoPowers(s.cards[x].c) : [];
      pw.forEach((w) => evoPendRef.current.push({ k: `${id}:${x}:${s.turn}`, id, name: s.cards[x].n, w }));
    });
    const at = zoneOf(s, ev[0]) === "battle" ? s.z.battle.indexOf(ev[0]) : -1;
    // バトルゾーンの進化元にタップしているものが1つでもあれば、タップして出る（801.2・801.2b）
    const tap0 = at >= 0 ? ev.some((x) => zoneOf(s, x) === "battle" && !!s.cards[x].tap) : false;
    const under = [];
    ev.forEach((x) => {
      const z = zoneOf(s, x);
      if (z) s.z[z] = s.z[z].filter((y) => y !== x);
      under.push(x, ...(s.cards[x].under || []));
      s.cards[x] = { ...s.cards[x], under: [], tap: false };
    });
    if (at >= 0 && zoneOf(s, id) === "battle") {
      s.z.battle = s.z.battle.filter((y) => y !== id);
      s.z.battle.splice(Math.min(at, s.z.battle.length), 0, id);
    }
    s.cards[id] = { ...s.cards[id], under, tap: tap0 || entersTapped(s.cards[id].c), bt: -1 };
    // 攻撃中のクリーチャーが進化しても、攻撃はそのまま続ける（進化したクリーチャーが攻撃しているものとして扱う）
    if (s.atk && ev.includes(s.atk.id) && zoneOf(s, id) === "battle") s.atk = { ...s.atk, id };
    s.z.battle.forEach((g) => ev.includes(s.cards[g].aura) && (s.cards[g] = { ...s.cards[g], aura: id })); // オーラが付いているGRクリーチャーが進化しても、オーラは付いたまま（310.7）
    if (vsWaitRef.current && ev.includes(vsWaitRef.current.id)) vsWaitRef.current = { ...vsWaitRef.current, id };
  };
  // 手札以外（墓地・山札など）からバトルゾーンに出したときも「出た時」を処理する
  const cipFor = (ids, from, to) => {
    if (!opt.auto) return;
    if (from === "hand" && to === "grave") return queue(discardTrig(ids, vs ? false : "ask")); // 担当 a（13回目）：一人回しで手で捨てたときは、相手のカードで捨てたことにして「捨てられた時」を使うか選べる
    if (to !== "battle" || from === "battle") return;
    queue(ids.filter((id) => !isSpell(live.current.cards[id].c)).map((id) => effFor(id, "creature")));
  };
  // 手札から捨てたとき：バトルゾーンのジョット・ガン・ジョラゴンなどで、捨てたカードの「出た時」の能力を使える
  const discardTrig = (ids, opp) => {
    const s0 = live.current;
    return selfDiscEffs(ids, opp).concat(s0.z.battle
      .map((b) => {
        const d = discardBorrow(s0.cards[b].c);
        if (!d) return null;
        const hit = ids.filter((id) => matchFilter(d.f, s0.cards[id].c) && usableCip(s0.cards[id].c).length);
        return hit.length ? mkEff(b, s0.cards[b].n, [{ k: "borrow", ref: "list", ids: hit, may: true, f: {}, cond: d.cond, src: b }], "discard") : null;
      })
      .filter(Boolean)
      .concat(
        // 「各ターン、はじめて自分の手札からコストN以下の呪文を捨てた時、その呪文をコストを支払わずに唱えてもよい」（龍装艦 チェンジザ）
        s0.z.battle
          .map((b) => {
            if (!s0.cards[b].up) return null;
            const m = cleanText(String((s0.cards[b].c || {}).e || "")).replace(/\s+/g, "").match(/各ターン、?はじめて自分の手札からコスト(\d+)以下の呪文を捨てた時、その呪文をコストを支払わずに唱えてもよい/);
            if (!m) return null;
            const hit = ids.filter((id) => s0.z.grave.includes(id) && matchFilter({ type: "呪文", max: +m[1] }, s0.cards[id].c));
            if (!hit.length) return null;
            const key = `${b}:${s0.turn}:${vsTurn === "opp" ? "o" : "m"}:discast`;
            if (onceRef.current.has(key)) return null;
            onceRef.current.add(key);
            return mkEff(b, s0.cards[b].n, [{ k: "pick", from: "grave", n: 1, may: true, to: "cast", only: hit.slice(0, 1), f: {}, cond: `捨てたコスト${m[1]}以下の呪文をコストを支払わずに唱える`, src: b }], "discard");
          })
          .filter(Boolean),
      ));
  };
  // 担当 a（13回目）：捨てたカード自身の「手札から捨てられた時」（src/fx/a13.js の A13_TRIG）
  //   opp：true＝相手の効果で捨てた（「相手の〜によって」のものも使う）。"ask"＝一人回しで手で捨てた（相手のカードで捨てたことにするか選ぶ）
  const selfDiscEffs = (ids, opp) => {
    if (!opt.auto) return [];
    const s0 = live.current;
    return ids
      .filter((id) => s0.cards[id] && s0.z.grave.includes(id))
      .flatMap((id) => {
        const out = [effFor(id, "selfdisc")];
        const eo = opp ? effFor(id, "selfdisco") : null;
        if (eo && opp === "ask") out.push(mkEff(id, s0.cards[id].n, [{ k: "modes", n: 1, text: "相手のカードによって手札から捨てた時の能力を使うか", options: [{ text: "相手のカードで捨てた（能力を使う）", steps: eo.steps }, { text: "自分で捨てた（使わない）", steps: [] }] }], "selfdisco"));
        else if (eo) out.push(eo);
        return out.filter(Boolean);
      });
  };
  const moveMany = (ids, to, o = {}) => {
    if (!ids.length) return;
    if (ids.length === 1 && to === "battle") return move(ids[0], to, o);
    const from = zoneOf(st, ids[0]);
    if (to === "battle" && !o.back && !cpuMode && ids.some((id) => zoneOf(st, id) === "hyper" && hyperBack(st.cards[id].c))) return setFaceAsk({ ids: ids.filter((id) => zoneOf(st, id) === "hyper" && hyperBack(st.cards[id].c)), back: [], go: (back) => moveMany(ids, to, { ...o, back }) });
    const what = ids.length === 1 ? (["battle", "grave", "mana"].includes(to) ? `《${st.cards[ids[0]].n}》` : nameFor(st, ids[0])) : `${ids.length}枚`;
    change(`${what}を${from ? `${ZN[from]}から` : ""}${destName(to, o)}へ`, (s) => {
      // 山札の上に置くときは、選んだ順の1枚目がいちばん上になるように逆から置く
      (to === "deck" && !o.bottom ? [...ids].reverse() : ids).forEach((id) => place(s, id, to, o));
    });
    cipFor(ids, from, to);
  };
  const draw = (n = 1) => {
    if (!st.z.deck.length) return flash("山札がありません");
    change(`${n}枚ドロー`, (s) => {
      for (let i = 0; i < n && s.z.deck.length; i++) place(s, s.z.deck[0], "hand");
    });
  };
  zmDrawRef.current = () => {
    if (!live.current.z.deck.length) return;
    change("相手の《滅亡の起源 零無》の効果：ゲーム開始時、もう1枚カードを引く", (s) => {
      if (s.z.deck.length) place(s, s.z.deck[0], "hand");
    });
    flash("相手の《滅亡の起源 零無》の効果で、カードをもう1枚引きました", 4000);
  };
  const untapAll = () =>
    change("全アンタップ", (s) => {
      [...s.z.mana, ...s.z.battle].forEach((id) => (s.cards[id] = { ...s.cards[id], tap: false }));
    });
  // バトルゾーンのカードの「自分のターンのはじめに」「自分のターンの終わりに」を待機に入れる
  // バトルゾーンのほか、「このクリーチャーが自分の墓地にあれば」などは墓地・マナ・超次元・手札のカードも
  const WHEN = { start: /自分のターンのはじめ/, end: /(?:自分の|各)ターンの終わり/, oppend: /(?:相手の|各)ターンの終わり/ };
  const trigEffs = (kind) => {
    const s0 = live.current;
    return ["battle", "grave", "mana", "hyper", "hand", "shield"].flatMap((z) =>
      s0.z[z]
        // 零龍星雲の儀は、条件を盤面で確かめて別に聞く（ritEff）ので、ここには入れない
        .filter((id) => !/零龍星雲/.test((s0.cards[id].c && s0.cards[id].c.t) || ""))
        .filter((id) => (trigZone(s0.cards[id].c, kind) === z || (z === "battle" && (soulFor(id, kind).length || svFor(id, kind).length))) && (z !== "shield" || s0.cards[id].up) && !(z === "battle" && (s0.cards[id].seal || []).length && isCreature(s0.cards[id].c))) // 封印の付いたクリーチャーは能力がない（116.2a）
        .map((id) => {
          const e = effFor(id, kind);
          if (e && z !== "battle" && e.steps.some((x) => x.k === "if" && x.c && x.c.a12 && !ifOk(x.c, s0, { src: id }))) return null; // 担当 a（12回目）：条件を満たさないときは誘発させない（ラクリマ・クロウラー）
          // 富士山ッピングなど「手札にあれば、〜を手札に戻してもよい。そうしたら、このクリーチャーを出す」は代わりのコストの選び方で
          if (z !== "battle" && e && e.steps.some((x) => x.k === "manual")) {
            const a = altCosts(s0.cards[id].c).find((y) => WHEN[kind] && WHEN[kind].test(y.when));
            if (a) return altFeasible({ id, a }, s0) ? mkEff(id, s0.cards[id].n, [{ k: "altuse", a, src: id, may: true }], kind) : null;
          }
          return e;
        })
    );
  };
  // ---- 無月の門：手札・墓地のカードを、バトルゾーンと墓地の指定のカードの上に召喚する ----
  // 選べるカード：バトルゾーン（表向き）と墓地の、条件に合うもの（このカード自身は除く）
  const mgPool = (s0, info, src) => ({
    bat: s0.z.battle.filter((id) => s0.cards[id].up && matchFilter(info.f, s0.cards[id].c, "battle")),
    gr: s0.z.grave.filter((id) => id !== src && matchFilter(info.f, s0.cards[id].c, "grave")),
  });
  const mgOk = (pool, info) => (info.per ? pool.bat.length >= info.per && pool.gr.length >= info.per : pool.bat.length + pool.gr.length >= info.n);
  // kind："end"（自分のターンの終わり）"oppend"（相手のターンの終わり）"enter"（カード id がバトルゾーンに出た時）"spell"（呪文 id を唱えた時）
  const mgEffs = (s0, kind, cid) => {
    if (!opt.auto) return [];
    const eff = [];
    ["hand", "grave"].forEach((z) =>
      s0.z[z].forEach((id) => {
        if (id === cid) return;
        const info = mugetsuInfo(s0.cards[id].c);
        if (!info) return;
        const hit =
          kind === "end" ? info.when.some((w) => w === "each" || w === "mine") : kind === "oppend" ? info.when.includes("each") : kind === "enter" ? info.when.includes("enter") && matchFilter(info.enterF || {}, s0.cards[cid].c, "battle") : info.when.includes("spell") && matchFilter(info.spellF || {}, s0.cards[cid].c);
        if (hit && mgOk(mgPool(s0, info, id), info)) eff.push(mkEff(id, s0.cards[id].n, [{ k: "mugetsu", src: id, info, may: true }], "mugetsu"));
      })
    );
    return eff;
  };
  // 召喚する：選んだカードの上に重ねて出す。出たあとに「無月の門」を使った時の能力（カニ★ニカなど）と、出た時の能力を待機に
  const mugetsuGo = (x, sel) => {
    const s0 = live.current;
    const id = x.src;
    const from = zoneOf(s0, id);
    if (!from) return fxNext([], true);
    const pool = mgPool(s0, x.info, id);
    const ev = [...sel.filter((y) => pool.bat.includes(y)), ...sel.filter((y) => pool.gr.includes(y))];
    change(`${x.info.name}：《${s0.cards[id].n}》を${ZN[from]}から、${ev.map((y) => `《${s0.cards[y].n}》`).join("")}の上に召喚`, (s) => {
      place(s, id, "battle");
      stackEvo(s, id, ev);
    });
    const s1 = live.current;
    const follow = [];
    ["hand", "grave"].forEach((z) =>
      s1.z[z].forEach((y) => {
        const f = y !== id && mugetsuFollow(s1.cards[y].c);
        if (f && f.from.includes(z)) follow.push(mkEff(y, s1.cards[y].n, [{ k: "self", to: "battle", tap: f.tap, may: true, src: y }], "mfollow"));
      })
    );
    fxNext([], false, [effFor(id, "creature"), ...follow].filter(Boolean));
  };
  const turnTriggers = (kind) => {
    if (!opt.auto) return;
    queue(trigEffs(kind));
  };
  // ターンのはじめ：アンタップ →「自分のターンのはじめに」の効果（2つ以上なら順番を選ぶ）→ ドロー
  const nextTurn = () => {
    // 担当 hunt4：対戦で、ターンを終えて相手に渡す前（ターンの終わりの効果を処理中）・相手のターン中は、次の自分のターンを始めない（「ターン終了」の2度押しで両方のターンになるのを防ぐ）
    if (vs && (passAfterRef.current || vsTurnRef.current !== "me")) return;
    const noDraw = st.turn === 0 && st.first;
    const effs = st.turn > 0 && opt.auto ? null : [];
    // サイレントスキル：タップしている SS 持ちは、アンタップするかわりに SS 能力を使ってもよい（使うなら、タップしたままにする）
    const ssEffs = st.turn > 0 && opt.auto ? st.z.battle.filter((id) => st.cards[id].tap && ssAbility(st.cards[id].c).length).map((id) => {
      const g = 9000 + id;
      return mkEff(id, st.cards[id].n, [{ k: "ask", neg: false, text: "サイレントスキル：アンタップするかわりに、SS能力を使いますか？（使うとタップしたまま）", g, src: id }, ...ssAbility(st.cards[id].c).map((x) => ({ ...x, ig: g, src: id })), { k: "tapself", tap: true, ig: g, src: id }], "start");
    }) : [];
    // 効果を処理しているあいだはドローを待つ
    const later = ssEffs.length > 0 || (effs === null && (() => {
      const s1 = live.current;
      return ["battle", "grave", "mana", "hyper", "hand", "shield"].some((z) => s1.z[z].some((id) => trigZone(s1.cards[id].c, "start") === z && (z !== "shield" || s1.cards[id].up) && !(z === "battle" && (s1.cards[id].seal || []).length && isCreature(s1.cards[id].c))));
    })());
    // 対戦：相手の「相手のターンのはじめに」の効果（テレスコ＝テレスなど）があれば、それが終わるまでドローを待つ
    // （相手はアンタップのあとに送る osgo を受けてから効果を処理し、終わったら osdone を返す）
    const oppStartFx = !noDraw && !!vs && !!oppSnap && Array.isArray(oppSnap.battle) && oppSnap.battle.some((b) => b && b.n && !b.sl && trigZone(oppCard(b.n), "oppstart") === "battle");
    osWaitRef.current = false;
    if (oppStartFx) {
      const tok = Date.now();
      osWaitRef.current = tok;
      setTimeout(() => {
        // 返事がなければ（古い版の相手など）20秒でドローする
        if (osWaitRef.current === tok) {
          osWaitRef.current = false;
          if (!fxRef.current) turnDraw();
        }
      }, 20000);
    }
    const later2 = later || oppStartFx;
    const gyakuNow = st.gyaku && st.gyaku.length ? st.gyaku : null;
    if (gyakuNow) setGyakuPay(gyakuNow);
    change(`${st.turn + 1}ターン目へ（マナとバトルを全アンタップ${noDraw ? "・先攻なのでドローなし" : later2 ? "・ドローはターンのはじめの効果のあと" : "・1枚ドロー"}）`, (s) => {
      s.turn += 1;
      s.atkN = 0;
      s.atkL = []; // このターンに攻撃したクリーチャー（攻撃した順。龍解の「そのターンN度目の〜による攻撃」）
      s.brk = [];
      s.brokenMe = 0;
      s.discT = 0;
      s.drawT = 0;
      s.entT = [];
      s.lastBrk = null;
      s.gyaku = [];
      s.tmp = expireTmp(s.tmp, "start");
      s.ended = false;
      s.atk = null;
      s.z.battle.forEach((id) => {
        if (s.cards[id].jd) s.cards[id] = { ...s.cards[id], jd: false }; // ジャストダイバーの守りはここまで
      });
      const manaLock = s.z.battle.some((id) => s.cards[id].up !== false && manaLockA12(s.cards[id].c)); // 担当 a（12回目）：緑神龍クスダルフ
      [...s.z.mana, ...s.z.battle].forEach((id) => {
        if (manaLock && s.cards[id].tap && s.z.mana.includes(id)) return;
        if (s.cards[id].frz) {
          // フリーズ：相手の効果でタップされ、次の自分のターンのはじめにアンタップされない（1回だけ）
          s.cards[id] = { ...s.cards[id], frz: false };
          return;
        }
        if (s.cards[id].tap && noStartUntap(s.cards[id].c)) return; // 「自分のターンのはじめにアンタップしない」
        if (s.cards[id].tap && (s.cards[id].seal || []).length && isCreature(s.cards[id].c)) return; // 封印の付いたクリーチャーは無視され、アンタップもしない（116.2a）
        const lk = s.cards[id].tap && underLock(s.cards[id].c);
        if (lk && (s.cards[id].under || []).length <= lk.max) return; // 下のカードが少ないうちは、アンタップしない
        s.cards[id] = { ...s.cards[id], tap: false };
      });
      s.z.battle.forEach((id) => hyperOff(s, id));
      if (!noDraw && !later2 && s.z.deck.length) place(s, s.z.deck[0], "hand");
    });
    // 担当 qa3：相手の《「業流」の頂 ゾロ・ア・スタート》の効果で超次元ゾーンに置いたクリーチャーを出す（遅延誘発なので、とこしえの超人などの置換は受ける。公式Q&A 2026.6.12）
    {
      const zb = qa5ZoroSort((live.current.zoroBack || []).filter((id) => zoneOf(live.current, id) === "hyper"), zoroOrdRef.current, (id) => live.current.cards[id].n); // 担当 qa5：相手が決めた順番
      zoroOrdRef.current = null; // 担当 qa5
      if ((live.current.zoroBack || []).length) change(zb.length ? `ターンのはじめ：《「業流」の頂 ゾロ・ア・スタート》の効果で超次元ゾーンに置いた${zb.map((id) => `《${live.current.cards[id].n}》`).join("")}を出す` : "ターンのはじめ：超次元ゾーンから出すクリーチャーはない", (s) => { s.zoroBack = []; });
      zb.forEach((id) => move(id, "battle", { zoro: true }));
    }
    // アンタップが済んだので、相手に「相手のターンのはじめに」の効果を処理してもらう
    if (vs) vsSend({ t: "osgo" });
    { const e5 = s5TurnEffs("start"); if (e5.length) queue(e5); } // 担当 s5：「自分のターンのはじめに」（墓地・表向きのシールドにある時・ドローの時も）
    if (later2) {
      drawRef.current = true;
      if (later) turnTriggers("start");
      if (ssEffs.length) queue(ssEffs);
      if (!fxRef.current) turnDraw();
    }
  };
  // ターンのはじめの効果がすべて終わったら、ターンのはじめのドロー
  const turnDraw = () => {
    if (!drawRef.current || osWaitRef.current) return;
    drawRef.current = false;
    if (!live.current.z.deck.length) return flash("山札がないのでドローできません");
    change("ターンのはじめのドロー（1枚）", (s) => place(s, s.z.deck[0], "hand"));
  };
  // ターン終了の宣言：履歴に区切りを残し、「自分のターンの終わりに」の効果・J・O・E・B・A・D を待機に入れる
  // （2つ以上あれば、処理する順番を待機の一覧から選べる）
  // 対戦：相手にターンを渡す（送れなかったときは何度かやり直す）
  const passAfterRef = useRef(false); // ターンの終わりの処理が済んだら相手にターンを渡す
  const skipRestRef = useRef(false); // 担当b（3回目）：「ターンの残りをとばす」を待っている（下の useEffect）
  const osWaitRef = useRef(false); // 相手の「相手のターンのはじめに」の効果が終わるのを待っている（そのあとドロー）
  const osDoneRef = useRef(false); // 自分の「相手のターンのはじめに」の効果が終わったら、相手に知らせる
  const passTurn = () => {
    if (!vs) return;
    if ((live.current.xturn || 0) > 0) {
      // 追加ターン：相手にターンを渡さず、もう一度自分のターン（ターンの終わりの効果が済んでから始まる）
      change("追加ターン：相手にターンを渡さず、もう一度自分のターンを行う", (s) => ((s.xturn = (s.xturn || 0) - 1), (s.inXT = (s.turn || 0) + 1))); // 担当 qa7：inXT＝追加ターンのターン番号
      flash("追加ターン：もう一度自分のターンです", 3000);
      autoRef.current = true;
      showMyTurn();
      return;
    }
    const send = (n) => vsSendMsg(vs.room, vs.seat, { t: "turn" }).catch(() => (n > 0 ? setTimeout(() => send(n - 1), 1500) : flash("ターンを相手に送れませんでした。通信を確かめてください", 4000)));
    send(4);
    setVsTurn("opp");
    vsTurnRef.current = "opp"; // 担当 hunt4：次の描画を待たずに（すぐの2度押しで自分の次のターンを始めないように）
    // 「相手のターンのはじめに」の効果は、相手がアンタップしたあと（osgo を受けてから）処理する
  };
  // 相手のターンのはじめに（担当 c）：相手のアンタップのあとに処理し、終わったら相手に知らせる（相手はそれからドローする）
  const oppStartGo = () => {
    if (!opt.auto) return vsSend({ t: "osdone" });
    { const l5 = s5TurnEffs("oppstart"); if (l5.length) queue(l5); } // 担当 s5
    const l = trigEffs("oppstart");
    if (!l.length) return vsSend({ t: "osdone" });
    osDoneRef.current = true;
    queue(l);
  };
  // 「このクリーチャーは、可能なら毎ターン攻撃する」（ヒッピ＝コッピなど）：攻撃できるのに攻撃していなければ、ターン終了の前に知らせる（もう一度押すと終了）
  const mustAtkRef = useRef("");
  // 担当 s2：可能なら攻撃するクリーチャーか（自分の「可能であれば毎ターン攻撃する」・どちらかの場の「すべてのクリーチャーは、可能なら攻撃する」）→ "self" / "selfCr" / null
  const mustOf = (id) => {
    const c = st.cards[id];
    if (!c || !c.c || (c.seal || []).length) return null;
    const m = mustAtkS2(c.c);
    if (m && m !== "all") return m;
    const all = st.z.battle.some((b) => st.cards[b].up && st.cards[b].c && !(st.cards[b].seal || []).length && mustAtkS2(st.cards[b].c) === "all") || ((vs && oppSnap && oppSnap.battle) || []).some((o) => o && o.n && oppCard(o.n) && mustAtkS2(oppCard(o.n)) === "all");
    return all ? "self" : null;
  };
  const endTurn = () => {
    const must = st.z.battle.filter((id) => canAttack(id) && mustOf(id));
    const mk = `${st.turn}|${must.join(",")}`;
    if (must.length && mustAtkRef.current !== mk) {
      mustAtkRef.current = mk;
      return flash(`${must.map((id) => `《${st.cards[id].n}》`).join("")}は可能なら毎ターン攻撃します。攻撃してから終了してください（攻撃しないなら、もう一度「ターン終了」）`, 4000);
    }
    mustAtkRef.current = "";
    // 担当 hunt4：対戦で相手が攻撃の答え（ブロック・ブレイク）を選んでいる間にターンを終えると、相手の画面で攻撃と相手のターンが重なるので、一度止める（もう一度押せば終える）
    if (vs && vsWait && !cpuMode && waitEndRef.current !== st.turn) {
      waitEndRef.current = st.turn;
      return flash("相手が攻撃の答えを選んでいます。終わるまで待ってからターンを終了してください（もう一度押すと、待たずに終了します）", 5000);
    }
    waitEndRef.current = null;
    // CPUの質問：攻撃できるクリーチャーがいるのに、このターン攻撃しなかった理由（1ゲームに1回）
    if (cpuRoom() && st.turn >= 3 && oppSnap && Array.isArray(oppSnap.shield) && oppSnap.shield.length) {
      const can = st.z.battle.filter((id) => canAttack(id) && (!sickOf(id) || plHaste(id)));
      const did = hist.entries.slice(1, hist.idx + 1).some((e) => e.turn === st.turn && /》で相手(?:プレイヤーを攻撃|プレイヤーにとどめ|のクリーチャーを攻撃)/.test(e.label || ""));
      if (can.length && !did)
        askQ({ kind: "noatk", qk: `noatk:${meSeenRef.current.gid}:${st.turn}`, keys: [myKey(), ALL_ME], sit: { turn: st.turn, oshield: oppSnap.shield.length }, q: `${st.turn}ターン目、${can.map((id) => `《${st.cards[id].n}》`).join("")}で攻撃できたのに攻撃しなかったね。どうして？`, t: `相手のシールド${oppSnap.shield.length}つ` });
    }
    const joe = st.z.battle.filter((id) => st.cards[id].joe);
    const bad = st.z.battle.filter((id) => st.cards[id].bad);
    // アビスラッシュで出したクリーチャーは、このターンの終わりに山札の下へ
    const abyss = st.z.battle.filter((id) => st.cards[id].abyss === st.turn);
    // 無月の大罪：このターンの終わりに、自分のクリーチャーを1体破壊する（使った回数ぶん）
    const taizai = st.taizai && st.taizai.turn === st.turn ? st.taizai.n : 0;
    // 効果で「このターンの終わりに〜」と予約したカード（アリス・ルピア、メラベンチャー・ザ・ジョニーなど）
    const eot = st.z.battle.filter((id) => st.cards[id].eot && st.cards[id].eot.t === st.turn);
    const later = fxaLater(st); // 効果で予約した「このターンの終わりに〜」（src/fx/a_run.js）
    if (!opt.auto) {
      // 効果自動処理が切ってあるときは、これまでどおりすぐ処理する
      const extra = [joe.length ? `J・O・E${joe.length}体を山札の下へ・${joe.length}枚ドロー` : "", bad.length ? `B・A・D${bad.length}体を破壊` : ""].filter(Boolean).join("・");
      passTurn();
      return change(`${st.turn}ターン目を終了${extra ? `（${extra}）` : ""}`, (s) => {
        s.ended = true;
        s.drawT = 0; // 「このターン引いた枚数」は相手のターンで数え直す
        s.later = (s.later || []).filter((r) => r.t > s.turn);
        s.tmp = expireTmp(s.tmp, "end");
        s.atk = null;
        s.kiri = null;
        if (later.length) s.exlMsg = [...(s.exlMsg || []), ...later.map((r) => `《${r.name}》：ターンの終わりの効果を手で処理してください`)];
        joe.forEach((id) => {
          if (!s.z.battle.includes(id)) return;
          place(s, id, "deck", { bottom: true });
          if (s.z.deck.length > 1) place(s, s.z.deck[0], "hand");
        });
        bad.forEach((id) => s.z.battle.includes(id) && place(s, id, "grave"));
        abyss.forEach((id) => s.z.battle.includes(id) && place(s, id, "deck", { bottom: true }));
        eot.forEach((id) => {
          const e = s.cards[id].eot;
          if (!s.z.battle.includes(id)) return;
          place(s, id, e.to, { bottom: e.bottom });
          for (let k = 0; k < (e.draw || 0) && s.z.deck.length; k++) place(s, s.z.deck[0], "hand");
        });
        if (taizai) s.exlMsg = [...(s.exlMsg || []), `無月の大罪：自分のクリーチャーを${taizai}体破壊してください`];
      });
    }
    change(`${st.turn}ターン目を終了`, (s) => {
      s.ended = true;
      s.drawT = 0; // 「このターン引いた枚数」は相手のターンで数え直す
      s.later = (s.later || []).filter((r) => r.t > s.turn);
      s.tmp = expireTmp(s.tmp, "end");
      s.atk = null;
      s.kiri = null;
    });
    // ターンの終わりの効果をすべて処理してから、相手にターンを渡す（下の useEffect）
    passAfterRef.current = true;
    const s0 = live.current;
    // 手札の儀（仮）：自分のターンの終わりに、手札が1枚もないプレイヤーがいれば
    const teRit = s0.z.battle.some((id) => s0.cards[id].zm) && (!s0.z.hand.length || (vs && oppSnap && oppSnap.hand === 0)) ? s0.z.battle.find((id) => s0.cards[id].up && s0.cards[id].n === "手札の儀") : null;
    queue([
      ...(teRit && opt.auto ? [ritEff(teRit)] : []),
      ...trigEffs("end"),
      ...s5TurnEffs("end"), // 担当 s5：「自分のターンの終わりに」（アンタップ・このターンの記録・予約した「そのターンの終わりに」）
      ...mgEffs(s0, "end"),
      ...joe.map((id) => mkEff(id, s0.cards[id].n, [{ k: "joe", src: id }], "joe")),
      ...bad.map((id) => mkEff(id, s0.cards[id].n, [{ k: "bad", src: id }], "bad")),
      ...abyss.map((id) => mkEff(id, s0.cards[id].n, [{ k: "self", to: "deck", bottom: true, auto: true, src: id, onlyCre: true }], "abyss")),
      ...eot.map((id) => mkEff(id, s0.cards[id].n, [{ k: "self", to: s0.cards[id].eot.to, bottom: !!s0.cards[id].eot.bottom, auto: true, src: id }, ...(s0.cards[id].eot.draw ? [{ k: "draw", n: s0.cards[id].eot.draw, ifPrev: true }] : [])], "eot")),
      ...later.map((r) => ({ ...mkEff(r.src, r.name, r.steps, "eot"), moved: r.moved })),
      ...Array.from({ length: taizai }, () => mkEff(null, "無月の大罪", [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: { type: "クリーチャー" }, cond: "無月の大罪：破壊する自分のクリーチャー" }], "taizai")),
    ]);
  };
  // マナチャージは自分のターンに1枚だけ（503.1・503.2）。効果で増えることもあるので止めずに知らせる
  const chargeNote = () => {
    if (vs && vsTurn === "opp") return flash("相手のターンです。マナチャージは自分のターンだけです（効果で置くときはそのままで大丈夫です）", 3500);
    const done = hist.entries.slice(1, hist.idx + 1).filter((e) => e.turn === st.turn && /^《[^》]*》を(?:手札|墓地)からマナゾーンへ/.test(e.label || "")).length;
    if (done >= 1) flash(`このターン${done + 1}枚目のマナチャージです（ふつうは1ターンに1枚。効果で増えるときはそのままで大丈夫です）`, 3500);
  };
  const reset = (first = st.first) => {
    autoRef.current = true;
    passAfterRef.current = false;
    setSel(null);
    setPile(null);
    setHist({ entries: [{ label: `ゲーム開始（${first ? "先攻" : "後攻"}）`, turn: 0, st: setup(rows, first) }], idx: 0 });
  };
  const shuffleZone = (k) => change(`${ZN[k]}をシャッフル`, (s) => (s.z[k] = shuffle(s.z[k])));
  // 山札・超GRの上（下）からN枚を見る
  const look = (src, dir, n, up) => {
    if (!st.z[src].length) return flash(`${ZN[src]}にカードがありません`);
    change(`${ZN[src]}の${dir === "top" ? "上" : "下"}から${n}枚を${up ? "表向きで" : "裏向きのまま"}見る`, (s) => {
      s.lookFrom = src;
      s.lookUp = up;
      const ids = dir === "top" ? s.z[src].slice(0, n) : s.z[src].slice(-n).reverse();
      ids.forEach((id) => place(s, id, "look"));
    });
    setPile(null);
  };
  // 見ているカードの残りを戻す
  const lookReturn = (where) => {
    if (where !== "shuffle") return returnOrdered(lookOrd, where === "bottom", "見ているカード");
    setLookOrd([]);
    const src = st.lookFrom || "deck";
    change(where === "top" ? `見ているカード${st.z.look.length}枚を${ZN[src]}の上へ（この順）` : where === "bottom" ? `見ているカード${st.z.look.length}枚を${ZN[src]}の下へ（この順）` : `見ているカード${st.z.look.length}枚をシャッフルして山札の下へ`, (s) => {
      const ids = s.z.look.slice();
      s.z.look = [];
      const back = where === "shuffle" ? shuffle(ids) : ids;
      back.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
      s.z[src] = where === "top" ? [...back, ...s.z[src]] : [...s.z[src], ...back];
      s.lookFrom = null;
    });
  };
  const grSummon = () => {
    if (!st.z.gr.length) return flash("超GRにカードがありません");
    change(`GR召喚：《${st.cards[st.z.gr[0]].n}》`, (s) => place(s, s.z.gr[0], "battle"));
  };
  const stackOnto = (id, target) =>
    change(`《${st.cards[id].n}》を《${st.cards[target].n}》の上に重ねる`, (s) => {
      const from = zoneOf(s, id);
      if (from) s.z[from] = s.z[from].filter((x) => x !== id);
      const t = s.cards[target];
      const i = s.z.battle.indexOf(target);
      s.z.battle[i] = id;
      s.cards[target] = { ...t, under: [] };
      s.cards[id] = { ...s.cards[id], up: true, tap: t.tap, under: [target, ...(t.under || [])], bt: -1 }; // 進化は召喚酔いしない
    });
  const stackOntoFx = (id, target) => {
    stackOnto(id, target);
    if (opt.auto) startFx(id, "creature");
  };
  const toggleTap = (id) => change(`《${st.cards[id].n}》を${st.cards[id].tap ? "アンタップ" : "タップ"}`, (s) => (s.cards[id] = { ...s.cards[id], tap: !s.cards[id].tap }));
  // ---------- 別の方法で使う（手札） ----------
  // シンパシー：条件に合う自分のカードの数だけコストが少なくなる（「自分の墓地にある」「マナゾーンにある」ならそのゾーンを数える）
  // 数を数えて下げる軽減（countSpec）：自分のゾーンは盤面から、相手のゾーンは対戦の相手の盤面から数える。
  // → { n, unknown（一人回しで相手の数が分からない） }
  const countFor = (spec, s0 = live.current) => {
    const fit = (c, tap, zone) => !!c && matchCond(spec.f, c, zone) && (!spec.f.cre || isCreature(c)) && (!spec.f.colorless || !(zone === "battle" ? bzCivs : civsOf)(c).length) /* 担当 twin */ && (!spec.tap || tap);
    const items = [];
    let unknown = false;
    for (const { side, zone } of spec.zones) {
      if (side === "me") {
        if (zone === "shieldUp") items.push(...Array(shieldUpCount(s0)).fill({ c: { t: "カード" }, any: true }));
        else (s0.z[zone] || []).forEach((x) => (zone !== "battle" || s0.cards[x].up !== false) && items.push({ c: s0.cards[x].c, tap: !!s0.cards[x].tap, any: zone === "shield", zone }));
        continue;
      }
      const os = vs ? oppSnapRef.current : null;
      if (!os) {
        unknown = true;
        continue;
      }
      const arr = zone === "shieldUp" ? [] : os[zone] || [];
      arr.forEach((o) => {
        const nm = o && typeof o === "object" ? o.n : o;
        const c = nm && cardDb ? findCard(cardDb, nm) : null;
        // 裏向きのシールドなど、名前の分からないカードは「カード」を数えるときだけ数える
        if (c) items.push({ c, tap: !!(o && o.tap), zone });
        else if (zone === "shield" || (spec.f.words || []).every((w) => w === "カード")) items.push({ c: { t: "カード" }, tap: !!(o && o.tap), any: true });
      });
    }
    const hit = items.filter((x) => (x.any ? (spec.f.words || []).every((w) => w === "カード") && !spec.f.civ && spec.f.cmin == null && spec.f.cmax == null : fit(x.c, x.tap, x.zone)));
    const n = spec.civs ? new Set(hit.flatMap((x) => (x.zone === "battle" ? bzCivs : civsOf)(x.c))).size /* 担当 twin：ツインパクトは両方の面の文明 */ : spec.distinct ? new Set(hit.map((x) => costOf(x.c))).size : hit.length;
    return { n, unknown };
  };
  const sympathyCost = (id, a) => {
    const c = st.cards[id].c;
    if (a.spec) {
      const { n, unknown } = countFor(a.spec);
      const k = costOf(c) || 0;
      return { cost: Math.max(Math.min(a.min, k), k - Math.floor(n / a.per) * a.red), n, zone: a.spec.zones[0].zone, unknown };
    }
    const zone = /^自分の墓地にある/.test(a.cond) ? "grave" : /^自分のマナゾーンにある/.test(a.cond) ? "mana" : /^自分のシールドゾーンにある表向きのカード/.test(a.cond) ? "shield" : "battle";
    const f = parseCond(a.cond.replace(/^自分の(?:墓地|マナゾーン)にある/, ""));
    const n = zone === "shield" ? shieldUpCount(st) : st.z[zone].filter((x) => f.loose || matchCond(f, st.cards[x].c, zone)).length;
    const k = costOf(c) || 0;
    return { cost: Math.max(Math.min(a.min, k), k - Math.floor(n / a.per) * a.red), n, zone };
  };
  // 手札から別の方法で使う選択肢：[{ key, title, note, free, run }]
  const altOptions = (id) => {
    const card = st.cards[id];
    const c = card.c;
    const k = costOf(c) || 0;
    const sp = isSpell(c);
    const out = [];
    for (const a of altAbilities(c)) {
      let alt, title, note;
      let spell = sp;
      const zNow = zoneOf(st, id);
      if (a.k === "mugen") {
        // ムゲンクライム：自分のクリーチャーをN体タップし、コストを支払って、手札または墓地から召喚する
        if (zNow !== "hand" && zNow !== "grave") continue;
        if (st.z.battle.filter((x) => x !== id && !st.cards[x].tap && isCreature(st.cards[x].c)).length < a.n) continue;
        out.push({ key: "mugen", title: `ムゲンクライム${a.n}（コスト${a.cost}）`, note: `クリーチャーを${a.n}体タップして${zNow === "grave" ? "墓地から" : ""}召喚`, free: false, run: () => startAlt(id, { act: "tap", from: "battle", n: a.n, untapped: true, f: { type: "クリーチャー" }, what: "クリーチャー", spell: false, payCost: a.cost, payLabel: "ムゲンクライム" }) });
        continue;
      }
      if (a.k === "fushigi") {
        // フシギバース：自分のクリーチャーを1体タップしてマナゾーンに置き、コストからそのコストを引いた数を支払って、墓地から召喚する
        if (zNow !== "grave") continue;
        if (!st.z.battle.some((x) => !st.cards[x].tap && isCreature(st.cards[x].c))) continue;
        out.push({ key: "fushigi", title: `フシギバース（コスト${a.cost}−マナに置くクリーチャーのコスト）`, note: `クリーチャーを1体タップしてマナゾーンに置く（最低コスト${a.min}）`, free: false, run: () => startAlt(id, { act: "manaTap", from: "battle", n: 1, untapped: true, f: { type: "クリーチャー" }, what: "クリーチャー", spell: false, fushigi: { cost: a.cost, min: a.min }, payLabel: "フシギバース" }) });
        continue;
      }
      if (a.k === "galaxy") {
        if (zNow !== "hand") continue;
        out.push({ key: "galaxy", title: `ギャラクシールド（コスト${a.cost}）`, note: "コストを支払い、表向きのシールドとして置く（次の自分のターンのはじめに召喚）", free: false, run: () => useCard(id, "battle", "creature", { label: "ギャラクシールド", cost: a.cost, galaxy: true }) });
        continue;
      }
      if (a.k === "od") {
        // O・ドライブ：召喚する・唱える時に、書かれた文明のマナをさらにタップすると、その OD 能力を得る
        if (zNow !== "hand") continue;
        const base = costFor(c, sp ? "spell" : "creature") || 0;
        const have = new Set(st.z.mana.flatMap((m) => mCivs(st, m)));
        const sets = a.parts.length > 1 ? [...a.parts.map((p) => [p]), a.parts] : [a.parts];
        sets.forEach((ps, i) => {
          if (!ps.every((p) => have.has(p.civ))) return;
          const add = ps.reduce((n, p) => n + p.n, 0);
          const lbl = ps.map((p) => `${p.civ}×${p.n}`).join("・");
          out.push({ key: `od${i}`, title: `O・ドライブ ${lbl}（コスト${base + add}）`, note: `${lbl}をさらにタップして OD 能力を得る`, free: false, run: () => useCard(id, sp ? "grave" : "battle", sp ? "spell" : "creature", { label: "O・ドライブ", cost: base + add, od: ps.map((p) => p.civ).concat(a.parts.length === 1 ? [""] : []) }) });
        });
        continue;
      }
      if (a.k === "bakutan") {
        // マナ爆誕X：マナゾーンから、コストXを支払って召喚する
        if (zNow !== "mana") continue;
        out.push({ key: "bakutan", title: `マナ爆誕（コスト${a.cost}）`, note: "マナゾーンから召喚（アンタップで出る）", free: false, run: () => useCard(id, "battle", "creature", { label: "マナ爆誕", cost: a.cost }) });
        continue;
      }
      if (a.k === "buzz") {
        // バズレンダ：追加でコストを好きな回数支払うと、BR能力をその回数ぶん多く使う
        if (zNow !== "hand") continue;
        const base = costFor(c, sp ? "spell" : "creature") || 0;
        [1, 2, 3].forEach((n) => out.push({ key: `buzz${n}`, title: `バズレンダ ${n}回追加（コスト${base + a.n * n}）`, note: `BR能力を${n + 1}回使う`, free: false, run: () => useCard(id, sp ? "grave" : "battle", sp ? "spell" : "creature", { label: `バズレンダ${n}回`, cost: base + a.n * n, buzz: n }) }));
        continue;
      }
      if (a.k === "joe") {
        alt = { label: "J・O・E", cost: Math.max(0, k - a.n), mark: "joe" };
        title = `J・O・E（コスト${alt.cost}）`;
        note = "ターンの終わりに山札の下へ置いて1枚引く";
      } else if (a.k === "bad") {
        alt = { label: "B・A・D", cost: Math.max(0, k - a.n), mark: "bad" };
        title = `B・A・D（コスト${alt.cost}）`;
        note = "ターンの終わりに破壊";
      } else if (a.k === "gzero") {
        alt = { label: "G・ゼロ", cost: 0 };
        title = `G・ゼロ：コストを支払わずに${sp ? "唱える" : "召喚"}`;
        const ok = gzEval((t) => condEval(t, id), a.cond); // 担当 a20：読めなかった書き方も確かめる
        if (ok === false) continue;
        note = `条件：${a.cond}${ok ? "（満たしています）" : "（手で確認）"}`;
      } else if (a.k === "free") {
        spell = a.spell || sp;
        alt = { label: a.name || "踏み倒し", cost: 0 };
        title = `${a.name ? `${a.name}：` : ""}コストを支払わずに${spell ? "唱える" : "召喚"}`;
        const ok = condEval(a.cond, id);
        if (ok === false) continue;
        note = `条件：${a.cond}${ok ? "（満たしています）" : /手札/.test(a.cond) ? `（いま手札${st.z.hand.length}枚）` : "（手で確認）"}`;
      } else if (a.k === "condcost") {
        const have = new Set(st.z.mana.flatMap((m) => mCivs(st, m)));
        if (!a.civs.every((v) => have.has(v))) continue;
        spell = a.spell || sp;
        alt = { label: `${a.civs.join("")}があれば`, cost: a.n, anyCiv: true };
        title = `${a.civs.join("・")}がマナにあるので、コスト${a.n}で${spell ? "唱える" : "召喚"}`;
        note = "マナゾーンの文明の条件を満たしています";
      } else if (a.k === "sympathy") {
        const r = sympathyCost(id, a);
        alt = { label: "シンパシー", cost: r.cost };
        title = `シンパシー（コスト${r.cost}）`;
        note = `${a.cond}が${r.n}${r.zone === "battle" ? "体" : "枚"}${r.unknown ? "（一人回しでは相手のカードは数えません。手で軽減して）" : ""}`;
      } else continue;
      out.push({ key: a.k, title, note, free: alt.cost === 0, run: () => useCard(id, spell ? "grave" : "battle", spell ? "spell" : "creature", alt) });
    }
    {
      const zNow = zoneOf(st, id);
      const ce = String(c.e || "").normalize("NFKC");
      // アビスラッシュ：墓地から召喚する。このターン、プレイヤーを攻撃でき、ターンの終わりに山札の下へ
      const abyssGrant = st.z.battle.some((b) => st.cards[b].up && /自分の墓地にある(.*?)に「アビスラッシュ」を与える/.test(String(st.cards[b].c.e || "").normalize("NFKC")) && (() => {
        const w = String(st.cards[b].c.e).normalize("NFKC").match(/自分の墓地にある(.*?)に「アビスラッシュ」を与える/)[1];
        const f = parseFilter(w);
        return f.loose || matchFilter(f, c);
      })());
      if (zNow === "grave" && isCreature(c) && (/(?:^|\n)\s*アビスラッシュ/.test(ce) || abyssGrant)) out.push({ key: "abyss", zone: true, spell: false, cost: k, title: `アビスラッシュ（墓地から召喚・コスト${k}）`, note: "このターンはプレイヤーを攻撃でき、ターンの終わりに山札の下へ", free: false, run: () => useCard(id, "battle", "creature", { label: "アビスラッシュ", cost: k, mark: "abyss", markVal: st.turn }) });
      // ナイトラッシュ[文明(N)]：墓地からコストNで召喚する。このターン、プレイヤーを攻撃でき、ターンの終わりに山札の下へ（アビスラッシュと同じ扱い）
      const nr = ce.match(/(?:^|\n)\s*ナイトラッシュ\s*\[([^\]]*?)\((\d+)\)\]/);
      if (zNow === "grave" && isCreature(c) && nr) out.push({ key: "night", zone: true, spell: false, cost: +nr[2], title: `ナイトラッシュ（墓地から召喚・コスト${nr[2]}）`, note: "このターンはプレイヤーを攻撃でき、ターンの終わりに山札の下へ", free: false, run: () => useCard(id, "battle", "creature", { label: "ナイトラッシュ", cost: +nr[2], mark: "abyss", markVal: st.turn }) });
      // リサイクル[文明(N)]：墓地からコストNで唱え、唱えた後は山札の下へ
      const rc = ce.match(/(?:^|\n)\s*リサイクル\s*\[([^\]]*?)\((\d+)\)\]/);
      if (zNow === "grave" && sp && rc) out.push({ key: "recycle", zone: true, spell: true, cost: +rc[2], title: `リサイクル（墓地から唱える・コスト${rc[2]}）`, note: "唱えた後は山札の下へ", free: false, run: () => useCard(id, "deckbottom", "spell", { label: "リサイクル", cost: +rc[2] }) });
      // 「この呪文を自分の墓地から唱えてもよい。そうしたら、唱えた後、墓地のかわりに山札の下に置く」（絶望と反魂と滅殺の決断など）
      const gc = ce.match(/(?:^|\n)\s*この呪文を自分の墓地から唱えてもよい。(?:そうしたら、唱えた後、墓地のかわりに(山札の下|山札の一番下)に置く。)?/);
      if (zNow === "grave" && sp && gc && !rc) out.push({ key: "gcast", zone: true, spell: true, cost: k, title: `墓地から唱える（コスト${k}）`, note: gc[1] ? "唱えた後は山札の下へ" : "", free: false, run: () => useCard(id, gc[1] ? "deckbottom" : "grave", "spell", { label: "墓地から", cost: k }) });
      // 自分の効果で、マナゾーン・墓地・シールドゾーンから使う（「このクリーチャーを自分のマナゾーンから召喚してもよい」など）。コストは支払う
      selfZoneUse(c).forEach((u, ui) => {
        if (!u.zones.includes(zNow) || (zNow === "shield" && card.up === false && vs)) return;
        if (zNow === "grave" && u.spell && (gc || rc)) return;
        const ok = u.cond ? condEval(u.cond, id) : true;
        if (ok === false) return;
        const kk = u.free ? 0 : u.cost != null ? u.cost : costFor(u.spell && !sp ? spellFaceOf(c) || c : c, u.spell ? "spell" : "creature") ?? k;
        const zl = { mana: "マナゾーン", grave: "墓地", shield: "シールドゾーン", hyper: "超次元ゾーン" }[zNow];
        out.push({ key: "zone" + ui, zone: true, spell: u.spell, cost: kk, title: `${zl}から${u.spell ? "唱える" : "召喚"}（${kk ? `コスト${kk}` : "コストなし"}）`, note: [u.cond ? `条件：${u.cond}${ok ? "（満たしています）" : "（手で確認）"}` : "", u.after ? "唱えた後は山札の下へ" : ""].filter(Boolean).join("・") || "カードの能力で使う", free: !kk, run: () => useCard(id, u.spell ? u.after || "grave" : "battle", u.spell ? "spell" : "creature", { label: `${zl}から`, cost: kk, fromZone: true }) });
      });
      // 「各ターンに1度、クリーチャーを自分のマナゾーン（墓地）から召喚してもよい」（ゴルフ＝ゴルファンタジスタ・シキガミ＝コブラ）。コストは支払う
      if ((zNow === "mana" || zNow === "grave") && isCreature(c))
        st.z.battle.forEach((b) => {
          const bc = st.cards[b];
          if (!bc.up || !bc.c || b === id || (bc.seal || []).length) return;
          const zm = String(bc.c.e || "").normalize("NFKC").match(/(?:^|\n)\s*(各ターンに1度、)?クリーチャーを自分の(マナゾーン|墓地)から召喚してもよい/);
          if (!zm || { マナゾーン: "mana", 墓地: "grave" }[zm[2]] !== zNow) return;
          const key = `zs:${b}`;
          if (zm[1] && (st.zsOnce || {})[key] === st.turn) return;
          const kk = costFor(c, "creature") ?? k;
          out.push({ key: "zsg" + b, zone: true, spell: false, cost: kk, title: `《${bc.n}》の能力：${zm[2]}から召喚（コスト${kk}）`, note: zm[1] ? "各ターンに1度" : "カードの能力で使う", free: !kk, run: () => useCard(id, "battle", "creature", { label: `${zm[2]}から`, cost: kk, fromZone: true, onceKey: zm[1] ? key : null }) });
        });
      // 担当 s1：ほかのカードの「自分のターン中、〜を自分のマナゾーン（墓地）から召喚してもよい（唱えてもよい）」（src/fx/s1.js の zoneUseS1）
      if (zNow === "mana" || zNow === "grave")
        st.z.battle.forEach((b) => {
          const bc = st.cards[b];
          if (!bc.up || !bc.c || b === id || (bc.seal || []).length) return;
          zoneUseS1(bc.c).forEach((u, ui) => {
            if (!u.zones.includes(zNow)) return;
            const asSpell = u.spell || (u.any && sp && !isCreature(c));
            if (asSpell ? !sp : !isCreature(c)) return;
            if (!matchFilter(u.f, asSpell ? spellFaceOf(c) || c : c)) return;
            if (u.myTurn && vs && vsTurn === "opp") return;
            if (u.entryTurn && bc.bt !== st.turn) return;
            const key = `s1zu:${b}:${ui}`;
            if (u.once && (st.zsOnce || {})[key] === st.turn) return;
            const ok = u.cond ? condEval(u.cond, b) : true;
            if (ok === false) return;
            const kk = costFor(asSpell && !sp ? spellFaceOf(c) || c : c, asSpell ? "spell" : "creature") ?? k;
            const zl = zNow === "mana" ? "マナゾーン" : "墓地";
            out.push({ key: "s1zu" + b + "_" + ui, zone: true, spell: asSpell, cost: kk, title: `《${bc.n}》の能力：${zl}から${asSpell ? "唱える" : "召喚"}（コスト${kk}）`, note: [u.once ? (u.once === "each" ? "各ターンに1度" : "自分のターンに1度") : "", u.cond ? `条件：${u.cond}${ok ? "（満たしています）" : "（手で確認）"}` : "", u.after ? "唱えた後は山札の下へ" : ""].filter(Boolean).join("・") || "カードの能力で使う", free: !kk, run: () => { useCard(id, asSpell ? u.after || "grave" : "battle", asSpell ? "spell" : "creature", { label: `${zl}から`, cost: kk, fromZone: true, onceKey: u.once ? key : null }); const th = !u.after && thenA15(bc.c, u.text.split("。")[0]); if (th) setTimeout(() => queueRef.current && queueRef.current([mkEff(b, bc.n, th.steps.map((y) => ({ ...y, src: b })), "manabonus")]), 0); } }); // 担当 a15：「そうしたら、〜」の続き
          });
        });
      // 無月の大罪N：コストをN少なく（罪・無月の大罪は墓地のオーラ1枚につき1）。そうしたら、ターンの終わりに自分のクリーチャーを1体破壊
      const tz = ce.match(/(?:^|\n)\s*(罪・)?無月の大罪\s*(\d*)/);
      if (zNow === "hand" && tz) {
        const base = costFor(c, sp ? "spell" : "creature") || k;
        const red = tz[1] ? st.z.grave.filter((g) => /オーラ/.test(st.cards[g].c.t || "")).length : +tz[2] || 0;
        const cost = Math.max(tz[1] ? 1 : 0, base - red);
        if (red > 0) out.push({ key: "taizai", title: `無月の大罪（コスト${cost}）`, note: "ターンの終わりに自分のクリーチャーを1体破壊する", free: cost === 0, run: () => useCard(id, sp ? "grave" : "battle", sp ? "spell" : "creature", { label: "無月の大罪", cost, taizai: true }) });
      }
      const baseK = costFor(c, sp ? "spell" : "creature") || k;
      // 罪・無月の影罪：墓地のマフィ・ギャング1体につき召喚コストを1少なく。そうしたら、ターンの終わりに自分のクリーチャーを1体破壊（コストは0以下にならない）
      if (zNow === "hand" && /(?:^|\n)\s*罪・無月の影罪/.test(ce)) {
        const red = st.z.grave.filter((g) => matchFilter({ word: "マフィ・ギャング" }, st.cards[g].c, "grave")).length;
        const cost = Math.max(1, baseK - red);
        if (red > 0) out.push({ key: "kagezai", title: `罪・無月の影罪（コスト${cost}）`, note: "ターンの終わりに自分のクリーチャーを1体破壊する", free: false, run: () => useCard(id, "battle", "creature", { label: "罪・無月の影罪", cost, taizai: true }) });
      }
      // マスターB・A・D：コストを2少なく、このターンに召喚した自分の他の火のクリーチャー1体につきさらに2少なく。ターンの終わりに自分のクリーチャーを1体破壊（コストは0以下にならない）
      if (zNow === "hand" && /(?:^|\n)\s*マスターB・A・D/.test(ce)) {
        const fires = st.z.battle.filter((b) => b !== id && st.cards[b].bt === st.turn && isCreature(st.cards[b].c) && bzCivs(st.cards[b].c).includes("火")).length;
        const cost = Math.max(1, baseK - 2 - 2 * fires);
        out.push({ key: "mbad", title: `マスターB・A・D（コスト${cost}）`, note: "ターンの終わりに自分のクリーチャーを1体破壊する", free: false, run: () => useCard(id, "battle", "creature", { label: "マスターB・A・D", cost, taizai: true }) });
      }
      // マスターG・O・D・S：手札を1枚捨てて唱えてもよい。そうしたら、このターンに捨てた手札1枚につきコストを2少なく（0以下にならない）
      if (zNow === "hand" && /(?:^|\n)\s*マスターG・O・D・S/.test(ce) && st.z.hand.length > 1)
        out.push({ key: "mgods", title: `マスターG・O・D・S（手札を1枚捨てる→コスト${Math.max(1, baseK - 2 * ((st.discT || 0) + 1))}）`, note: "このターンに捨てた手札1枚につきコスト-2", free: false, run: () => queue([mkEff(id, c.n || st.cards[id].n, [{ k: "pick", from: "hand", n: 1, may: true, to: "grave", only: st.z.hand.filter((h) => h !== id), f: {}, cond: "捨てるカード（マスターG・O・D・S）" }, { k: "usecard", src: id, to: "grave", mode: "spell", label: "マスターG・O・D・S", base: baseK, ifPrev: true }], "alt")]) });
      // ワンダブル：両方のコストを支払って、両方の呪文を使う
      if (zNow === "hand" && /(?:^|\n)\s*ワンダブル/.test(ce) && c.b && c.b[0]) {
        const cost = (parseInt(c.k, 10) || 0) + (parseInt(c.b[0].k, 10) || 0);
        out.push({ key: "wonder", title: `ワンダブル（コスト${cost}）`, note: "両方の呪文を唱える", free: false, run: () => useCard(id, "grave", "spell", { label: "ワンダブル", cost, both: true }) });
      }
    }
    // 担当 e：代わりのコスト（暗黒鎧 ダースシスK・黎悪銃と邪煉哀の決断）
    {
      const ae = zoneOf(st, id) === "hand" ? altCostE(c) : null;
      const nm = c.n || st.cards[id].n;
      if (ae && ae.kind === "darth" && st.z.battle.some((b) => isCreature(st.cards[b].c) && !cantLeave(st, b)) && st.z.hand.length > 1 && st.z.deck.length)
        out.push({ key: "darth", title: "代わりのコストで召喚（マナを使わない）", note: ae.text, free: true, run: () => queue([mkEff(id, nm, [
          { k: "pick", from: "battle", n: 1, may: false, to: "grave", only: st.z.battle.filter((b) => !cantLeave(st, b)), f: { type: "クリーチャー" }, cond: "破壊する自分のクリーチャー（代わりのコスト）" }, // 担当 zeron：離れないクリーチャーは選べない
          { k: "top", n: 1, up: true, tap: false, to: "grave", may: false },
          { k: "pick", from: "hand", n: 1, may: false, to: "grave", only: st.z.hand.filter((h) => h !== id), f: {}, cond: "捨てる手札（代わりのコスト）" },
          { k: "usecard", src: id, to: "battle", mode: "creature", label: "代わりのコスト", fixed: 0 },
        ], "alt")]) });
      if (ae && ae.kind === "destroy") {
        // 担当 zeron：「離れない」クリーチャー（零龍など）は代わりのコストとして破壊できない（公式Q&A 40503）
        const myCr = st.z.battle.filter((b) => isCreature(st.cards[b].c) && (!ae.civ || bzCivs(st.cards[b].c).includes(ae.civ)) && !cantLeave(st, b));
        const disc = st.z.hand.filter((h) => h !== id && (!ae.discCiv || civsOf(st.cards[h].c).includes(ae.discCiv)));
        if (myCr.length >= ae.n && disc.length >= ae.disc)
          out.push({ key: "destroyalt", title: `代わりのコストで${ae.spell ? "唱える" : "召喚"}（マナを使わない）`, note: ae.text, free: true, run: () => queue([mkEff(id, nm, [
            ...(ae.disc ? [{ k: "pick", from: "hand", n: ae.disc, may: false, to: "grave", only: disc, f: {}, cond: `捨てる手札（代わりのコスト・${ae.disc}枚）` }] : []),
            { k: "pick", from: "battle", n: ae.n, may: false, to: "grave", only: myCr, f: { type: "クリーチャー" }, cond: `破壊する自分のクリーチャー（代わりのコスト・${ae.n}体）` },
            { k: "usecard", src: id, to: ae.spell ? "grave" : "battle", mode: ae.spell ? "spell" : "creature", label: "代わりのコスト", fixed: 0 },
          ], "alt")]) });
      }
      const elOk = ae && ae.kind === "elem" ? st.z.battle.filter((b) => !cantLeave(st, b)) : []; // 担当 zeron：離れないものは選べない
      if (ae && ae.kind === "elem" && elOk.length >= ae.n)
        out.push({ key: "elemalt", title: `エレメントを${ae.n}つ破壊して唱える（コスト${ae.pay}）`, note: ae.text, free: false, run: () => queue([mkEff(id, nm, [
          { k: "pick", from: "battle", n: ae.n, may: false, to: "grave", only: elOk, f: {}, cond: `破壊する自分のエレメント（${ae.n}つ）` },
          { k: "usecard", src: id, to: "grave", mode: "spell", label: "代わりのコスト", fixed: ae.pay },
        ], "alt")]) });
    }
    for (const [i, a] of altCosts(c).entries())
      out.push({ key: "ac" + i, title: `代わりのコストで${a.spell ? "唱える" : "出す"}（マナを使わない）`, note: altSummary(a), free: true, run: () => startAlt(id, a) });
    // 担当 s6：「このクリーチャーを[水(5)]支払って召喚してもよい」・《プリン＆リュウセイ》の「自分のクリーチャーを[光/水/闇/火/自然(5)]支払って」（src/fx/s6.js）
    try {
      s6AltOptions({ id, c, zone: zoneOf(st, id), battle: st.z.battle.filter((b) => st.cards[b].up && st.cards[b].c && !(st.cards[b].seal || []).length).map((b) => ({ id: b, c: st.cards[b].c })), condEval: (t) => condEval(t, id) }).forEach(({ alt, ...o }) => out.push({ ...o, run: () => useCard(id, "battle", "creature", alt) }));
    } catch (e) {
      /* 読めなければ出さない */
    }
    // 担当 jsabyss：墓地から使うときは「自分の墓地にある〜のコストを2少なくする」（アビス記号jS・アビスベル＝ジャシン帝）を入れたコストを出す
    if (zoneOf(st, id) === "grave")
      return out.map((o) => {
        if (!o.zone || !(o.cost > 0)) return o;
        const k2 = graveCost(id, o.spell ? "spell" : "creature", o.cost);
        return k2 === o.cost ? o : { ...o, cost: k2, title: String(o.title).replace(`コスト${o.cost}`, `コスト${k2}・軽減${o.cost - k2}`) };
      });
    return out;
  };
  // 担当 zonemark：手札以外のゾーンから使える方法の名前（カードの印と、ボタンの見出しに使う）
  const ZM_ZONE = { mana: "マナ", grave: "墓地", shield: "シールド", hyper: "超次元" };
  const zmInfo = (o, from) => {
    const zl = ZM_ZONE[from] || "";
    const named = { fushigi: "フシギバース", mugen: "ムゲンクライム", bakutan: "マナ爆誕", abyss: "アビスラッシュ", night: "ナイトラッシュ", recycle: "リサイクル" }[o.key];
    if (named) return { badge: named, head: `${named}で${o.spell ? "唱える" : "出す"}` };
    return { badge: o.spell ? "唱える" : "出せる", head: `${zl}から${o.spell ? "唱える" : "出す"}` };
  };
  // 担当 zonemark：手札以外から使う方法（フシギバース・ムゲンクライム・マナ爆誕は zone の印がないので、ここで足す）
  const zoneOpts = (id, from) => (["mana", "grave", "shield", "hyper"].includes(from) ? altOptions(id).filter((o) => o.zone || ["fushigi", "mugen", "bakutan"].includes(o.key)) : []);
  // 担当 zonemark：いま押せないわけ（相手のターン・攻撃中・マナ不足）。空なら押せる
  const zoneNg = (o) => {
    if (vs && vsTurn === "opp") return "相手のターン中は使えません";
    if (st.atk || st.oppAtk) return "攻撃中は使えません";
    const freeMana = st.z.mana.filter((m) => !st.cards[m].tap).length;
    return opt.payMana && (o.cost || 0) > freeMana ? `マナが足りません（コスト${o.cost}・アンタップ${freeMana}）` : "";
  };
  // 手札以外のゾーン（墓地・マナ・シールド・超次元）から、カードの能力で使える（唱える・召喚する）ボタン。自分のメインステップ以外・マナが足りないときは押せない
  // 担当 zonemark：大きく目立つボタンにして、「フシギバースで出す」「墓地から唱える」のように方法の名前を出す
  const zoneUseButtons = (id, from, done) => {
    if (!id || !st.cards[id]) return null;
    const zo = zoneOpts(id, from);
    if (!zo.length) return null;
    return (
      <div data-zonemark-box style={{ marginTop: 12, padding: 8, borderRadius: 12, background: "linear-gradient(135deg, rgba(47,211,160,.16), rgba(255,200,60,.14))", border: "1.5px solid #2fbf8f" }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#1f8f68", marginBottom: 6 }}>✨ このカードは{ZM_ZONE[from]}から使えます</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 6 }}>
          {zo.map((o) => {
            const ng = zoneNg(o);
            const zi = zmInfo(o, from);
            return (
              <button
                key={o.key}
                data-zoneuse={o.key}
                disabled={!!ng}
                onClick={() => {
                  done();
                  o.run();
                }}
                style={{ padding: "11px 10px", minHeight: 54, borderRadius: 10, border: ng ? `1px solid ${P.line}` : "2px solid #fff", background: ng ? P.card : "linear-gradient(135deg, #1fae7e, #e0a21a)", color: ng ? P.text : "#fff", boxShadow: ng ? "none" : "0 2px 10px rgba(31,174,126,.45)", fontFamily: "inherit", cursor: ng ? "default" : "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, ...(ng ? { opacity: 0.5 } : {}) }}
              >
                <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: 0.5 }}>{zi.head}</span>
                <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.95 }}>{o.title}</span>
                <span style={{ fontSize: 10.5, fontWeight: 400, opacity: 0.9 }}>{ng || o.note}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };
  const altButtons = (id) =>
    altOptions(id).map((o) => (
      <button
        key={o.key}
        onClick={() => {
          o.run();
          setSel(null);
        }}
        style={{ ...gridBtn(false), display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}
      >
        {o.title}
        <span style={{ fontSize: 10, fontWeight: 400, color: P.sub }}>{o.note}</span>
      </button>
    ));
  // Jチェンジ（マナ）・Jクライム（墓地）：攻撃中のクリーチャーと入れ替えられるカード
  const jSwaps = (s0) => {
    const at = s0.atk && s0.cards[s0.atk.id];
    if (!at || !jSwapOpenH5(s0.atk)) return []; // 担当 hunt5：入れ替えて出たクリーチャーは「攻撃する時」をもう一度使えない（同じ攻撃で何度も入れ替えられて止まらなかった）
    return altAbilities(at.c)
      .filter((a) => a.k === "jchange" || a.k === "jclimb")
      .flatMap((a) => {
        const zone = a.k === "jchange" ? "mana" : "grave";
        return s0.z[zone]
          .filter((x, i, arr) => arr.findIndex((y) => s0.cards[y].n === s0.cards[x].n) === i)
          .filter((x) => {
            const c = s0.cards[x].c;
            return /クリーチャー/.test(c.t || "") && (costOf(c) || 0) <= a.n && (c.r || []).some((r) => r.includes(a.word));
          })
          .map((x) => ({ a, x, zone }));
      });
  };
  const jSwap = (x, zone) => {
    const s0 = live.current;
    const at = s0.atk.id;
    change(`${zone === "mana" ? "Jチェンジ" : "Jクライム"}：《${s0.cards[at].n}》と${ZN[zone]}の《${s0.cards[x].n}》を入れ替える`, (s) => {
      place(s, at, zone);
      place(s, x, "battle", { tap: true });
      s.cards[x] = { ...s.cards[x], bt: -1 };
      s.atk = { ...s.atk, id: x, jsw: 1 }; // 担当 hunt5
    });
    if (opt.auto) startFx(x, "creature");
  };
  // キリフダッシュ：攻撃でシールドをブレイクしたあと、手札から指定のコストで召喚
  const kiriCards = (s0) => s0.z.hand.filter((h, i) => s0.z.hand.findIndex((y) => s0.cards[y].n === s0.cards[h].n) === i && altAbilities(s0.cards[h].c).some((a) => a.k === "kirifuda"));
  // S・バック：ブレイクで手札に来たカードを捨てて、手札のS・バックを持つカードをコストなしで使う
  // シールドゾーンから手札に加えたカードで使えるストライク・バック（S・バック）の効果
  // 待機中の効果には混ぜず、手札に加えたその場で使うか宣言する（trigDecl）。ここでは何も待機に入れない
  const sbackEffs = (ids) => (trigDecl(ids, false, true), []);
  const sbEff = (id) => mkEff(id, live.current.cards[id].n, [{ k: "sback", src: id }], "sback");
  // 同時にシールドから手札に加わったカード（S・バックを持つカードが一緒に加わったときは、そのS・バックは使えない。サバキZは使える：112.3b・112.3d）
  const sbGrpRef = useRef(new Map());
  const sbackCards = (s0, broken) => {
    const grp = sbGrpRef.current.get(broken) || [];
    return s0.z.hand.filter((h) => h !== broken && altAbilities(s0.cards[h].c).some((a) => a.k === "sback" && (a.sabaki || !grp.includes(h)) && (a.f.loose || matchCond(a.f, s0.cards[broken].c, "shield"))));
  };

  // ---------- 攻撃・ブロック ----------
  const isCreature = (c) => [c, ...(c.b || [])].some((f) => /クリーチャー/.test(f.t || ""));
  // シンカライズ：このタマシードをクリーチャーとみなして、この上に進化クリーチャーを重ねられる
  const evoHost = (c) => isCreature(c) || [c, ...(c.b || [])].some((f) => (f.a || []).includes("シンカライズ") || /シンカライズ/.test(f.e || ""));
  // 盤面の常在効果（G・G・G・マナ武装など）を集めて、クリーチャーごとのパワー・キーワード・ブレイク数を出す
  // { id: { base, power, kws: Set, breaks, fx: [{ src, from, b, on（true/false/null＝条件を読めない）, self }], give: [{ b, on, n }] } }
  // 「すべてのクリーチャーは、シールドをさらに1つブレイクする」（暴命天 バラギアラ）：対戦では相手のバトルゾーンのものも数える
  const oppGbN = () => (vs && oppSnapRef.current && cardDb ? (oppSnapRef.current.battle || []).reduce((a, b) => a + (b.n ? globalBreakPlus(findCard(cardDb, b.n)) : 0), 0) : 0);
  // 担当 s3：「〜1枚（1体）につき」の数。owner は効果の持ち主（"me"＝自分・"opp"＝相手）。per.side はその持ち主から見た自分・相手
  const s3Count = (per, owner, src, s0 = live.current) => {
    const side = per.side === "me" ? owner : owner === "me" ? "opp" : "me";
    if (side === "me") {
      const ids = (s0.z[per.zone] || []).filter((x) => x !== src || !per.other);
      if (per.zone === "shield" || per.zone === "hand") return per.f.all || !per.f.parts ? ids.length : ids.filter((x) => per.f.test(s0.cards[x].c)).length;
      return ids.filter((x) => s0.cards[x] && s0.cards[x].c && (!per.down || s0.cards[x].up === false) && (per.zone !== "battle" || s0.cards[x].up !== false) && per.f.test(s0.cards[x].c)).length;
    }
    const os = vs ? oppSnapRef.current : null;
    if (!os) return 0;
    if (per.zone === "hand") return per.f.all ? os.hand || 0 : 0;
    const arr = os[per.zone] || [];
    if (!Array.isArray(arr)) return 0;
    const n = arr.length - (per.other && per.zone === "battle" && src == null ? 1 : 0);
    if (per.f.all) return Math.max(0, n);
    return Math.max(0, arr.filter((o) => { const nm = o && typeof o === "object" ? o.n : o; const c = nm && cardDb ? findCard(cardDb, nm) : null; return c && per.f.test(c); }).length - (per.other && per.zone === "battle" && src == null ? 1 : 0));
  };
  // 担当 s6：「〜1体につき」「〜の文明ひとつにつき」の数（src/fx/s6.js の s6Count）。相手のゾーンは対戦の相手の盤面から
  const s6CountIn = (per, s0, src) => {
    const me = { hand: s0.z.hand.map((id) => ({ id, c: s0.cards[id].c })), hyper: (s0.z.hyper || []).map((id) => ({ id, c: s0.cards[id].c })), ...Object.fromEntries(["battle", "mana", "grave", "shield"].map((z) => [z, (s0.z[z] || []).filter((id) => z !== "battle" || s0.cards[id].up !== false).map((id) => ({ id, c: z === "shield" && !s0.cards[id].up ? null : s0.cards[id].c, tap: !!s0.cards[id].tap }))])) };
    const os = vs ? qa4TapView(oppSnapRef.current) : null; // 担当 qa4
    const oc = (n) => (n && cardDb ? findCard(cardDb, n) : null);
    const opp = os ? { battle: (os.battle || []).filter((o) => o && o.n).map((o) => ({ c: oc(o.n), tap: !!o.tap })), mana: (os.mana || []).map((o) => ({ c: oc(o && o.n), tap: !!(o && o.tap) })), grave: (os.grave || []).map((n) => ({ c: oc(n) })), shield: (os.shield || []).map((n) => ({ c: oc(n) })), hand: new Array(os.hand || 0).fill({ c: null }) } : null;
    return s6Count(per, { me, opp, drawT: s0.drawT || 0 }, src);
  };
  // 担当 s3：相手のカードがこちらのクリーチャーに与える常在の強化・弱体（対戦）、サバイバーの SV−キーワード、「ブレイカー」能力の無視
  const s3Board = (s0, res, bat) => {
    const svk = bat.flatMap((id) => svKeywords(s0.cards[id].c));
    if (svk.length) bat.forEach((id) => res[id] && matchFilter({ word: "サバイバー" }, s0.cards[id].c, "battle") && svk.forEach((k) => res[id].kws.add(k)));
    let noBrk = s0.z.battle.some((b) => s0.cards[b].up && s0.cards[b].c && ignoreBreaker(s0.cards[b].c) === "all");
    const os = vs ? oppSnapRef.current : null;
    if (os && cardDb)
      (os.battle || []).forEach((ob) => {
        const oc = ob && ob.n ? findCard(cardDb, ob.n) : null;
        if (!oc) return;
        if (ignoreBreaker(oc)) noBrk = true;
        s3OppBuffs(oc).forEach((b) => {
          if (b.target !== "all" && b.target !== "others") return;
          // 条件は持ち主（相手）から見たもの。ターンの条件だけ見る（ほかは読めないので効かせない）
          const c = b.cond || {};
          const turnOnly = !b.unknown && (c.myTurn || c.oppTurn) && Object.keys(c).every((k) => ["myTurn", "oppTurn", "turnOnly"].includes(k));
          const on = !b.cond ? true : turnOnly ? (c.myTurn ? vsTurn === "opp" : vsTurn !== "opp") : null;
          const k = b.per ? s3Count(b.per.s3, "opp", null, s0) : 1;
          bat.forEach((t) => {
            const r = res[t];
            if (!r || !(b.f && b.f.s3f ? b.f.s3f.test(s0.cards[t].c) : true) || (b.tapOnly && !s0.cards[t].tap)) return;
            r.fx.push({ src: null, from: ob.n, opp: true, b, on, self: false });
            if (on) {
              r.power += b.power * k;
              b.kws.forEach((x) => r.kws.add(x));
              if (b.bplus) r.bplus = (r.bplus || 0) + b.bplus;
            }
          });
        });
      });
    if (noBrk) bat.forEach((id) => res[id] && (res[id].noBreaker = true));
  };
  const boardStats = (s0 = st) => {
    const ogb = `${oppGbN()}|${vs ? vsTurn : ""}|${vs && oppSnapRef.current ? (oppSnapRef.current.battle || []).map((b) => (b && b.n) || "").join(",") + "/" + (oppSnapRef.current.grave || []).length + "/" + (oppSnapRef.current.hand || 0) : ""}`; // 「自分のターン中」の強化：ターンが変わったら計算し直す
    if (STAT_CACHE.has(s0) && STAT_CACHE.get(s0)._ogb === ogb) return STAT_CACHE.get(s0);
    const res = {};
    Object.defineProperty(res, "_ogb", { value: ogb, enumerable: false });
    const bat = s0.z.battle.filter((id) => s0.cards[id].up && s0.cards[id].c && isCreature(s0.cards[id].c));
    bat.forEach((id) => {
      const c = s0.cards[id].c;
      const base = basePowerH5(c); // 担当 hunt5：パワー∞（帝王坂∞・ゲンムエンペラーなど）を0と読んでいた
      res[id] = { base, power: base, kws: new Set(keywordsOf(c)), fx: [], give: [] };
    });
    // 「〜1枚（1体・1人）につき」の数（下のカード・ゾーンのカード・手札がないプレイヤー）
    const buffPer = (per, s0, sc, src) => {
      if (per && per.s3) return s3Count(per.s3, "me", src, s0); // 担当 s3：「自分の墓地の呪文1枚につき」など
      if (per && per.s6) return s6CountIn(per.s6, s0, src); // 担当 s6：「相手のタップされているクリーチャー1体につき」など
      if (per === "under") return (sc.under || []).length;
      if (per === "nohand") return (s0.z.hand.length ? 0 : 1) + (vs && oppSnapRef.current && oppSnapRef.current.hand === 0 ? 1 : 0);
      if (per && per.zone) return (s0.z[per.zone] || []).filter((id) => id !== src && s0.cards[id].c && (!per.f || per.f.loose || matchFilter(per.f, s0.cards[id].c, per.zone))).length;
      return 1;
    };
    [...s0.z.battle, ...castleUps(s0)].forEach((src) => {
      const sc = s0.cards[src];
      if (!sc.up || !sc.c || (sc.seal || []).length) return;
      staticBuffs(sc.c).forEach((b) => {
        const on = b.unknown ? null : b.cond ? ifOk({ ...b.cond, neg: b.neg }, s0, { src }) : true;
        const hasF = b.f && Object.keys(b.f).length && !b.f.loose;
        const fOk = (t) => (b.f && b.f.s3f ? b.f.s3f.test(s0.cards[t].c) : !hasF || matchFilter(b.f, s0.cards[t].c, "battle"));
        const targets = b.target === "self" ? [src] : b.target === "equip" ? (sc.cross != null && bat.includes(sc.cross) ? [sc.cross] : []) : bat.filter((t) => (b.target === "all" || t !== src) && fOk(t));
        targets.forEach((t) => {
          const r = res[t];
          if (!r) return;
          r.fx.push({ src, from: sc.n, b, on, self: t === src });
          if (on) {
            const k = buffPer(b.per, s0, sc, src);
            r.power += b.power * k;
            b.kws.forEach((k) => r.kws.add(k));
            if (b.bplus) r.bplus = (r.bplus || 0) + b.bplus * (b.per ? k : 1); // 担当 s3：「シールドをさらに1つブレイクする」
          }
        });
        if (b.target !== "self" && res[src]) res[src].give.push({ b, on, n: targets.length });
      });
      // オーラ：付いているクリーチャーのパワーを左下の数だけ増やし（310.4）、「これを付けたクリーチャーに「〜」を与える」を足す
      if (sc.aura != null && res[sc.aura] && isAura(sc.c)) {
        const r = res[sc.aura];
        const pw = auraPower(sc.c);
        if (pw) {
          r.fx.push({ src, from: sc.n, b: { label: "オーラ", condText: "", neg: false, power: pw, kws: [], text: `付いているオーラ：パワー+${pw}` }, on: true, self: false, until: "付いている間" });
          r.power += pw;
        }
        auraBuffs(sc.c).forEach((b) => {
          r.fx.push({ src, from: sc.n, b, on: true, self: false, until: "付いている間" });
          b.kws.forEach((k) => r.kws.add(k));
        });
      }
      // 下に置かれたカードの超魂X：そのクリーチャーに能力を与える
      if (res[src])
        (sc.under || []).forEach((u) => {
          const uc = s0.cards[u];
          if (!uc || !uc.c) return;
          soulX(uc.c).forEach((b) => {
            res[src].fx.push({ src, from: `${uc.n}（超魂X）`, b, on: true, self: false, until: "そのカードが下にある間" });
            res[src].power += b.power;
            b.kws.forEach((k) => res[src].kws.add(k));
          });
        });
    });
    s3Board(s0, res, bat); // 担当 s3：相手のカードの常在の強化・弱体（対戦）・SV−キーワード（サバイバー）
    // 効果で付いた一時的な効果（このターン・次のターンのはじめまで…）
    (s0.tmp || []).forEach((t) => {
      const r = res[t.id];
      if (!r) return;
      r.fx.push({ src: t.ref, from: t.srcName, b: { label: "", condText: "", neg: false, power: t.power, kws: t.kws, text: t.text }, on: true, self: false, until: UNTIL_LABEL[t.until], tmpText: t.text.replace(/^[^、]*、/, "") });
      r.power += t.power;
      if (isNegInfH6(t.power)) r.negInf = true; // 担当 hunt6：「パワーを-∞する」を受けた（∞のクリーチャーも0になる：総合ルール 108.1c）
      t.kws.forEach((k) => r.kws.add(k));
      r.bplus = (r.bplus || 0) + (t.bplus || 0);
    });
    Object.values(res).forEach((r) => (r.power = powerAfterNegInfH6(r.power, r.negInf))); // 担当 hunt6
    // クルー・ブレイカー:X：バトルゾーンにある自分の他の X 1体につき、シールドをさらに1つブレイクする
    Object.keys(res).forEach((id) => {
      const lines = [String(s0.cards[id].c.e || "").normalize("NFKC"), ...[...res[id].kws]].join("\n");
      for (const m of lines.matchAll(/(?:^|\n|「)\s*クルー・ブレイカー\s*[:：]\s*([^\n（(」]+)/g)) {
        const w = m[1].trim();
        const f = parseFilter(w);
        res[id].bplus = (res[id].bplus || 0) + bat.filter((o) => o !== id && (w === "ブロッカー" ? res[o].kws.has("ブロッカー") : !f.loose && matchFilter(f, s0.cards[o].c, "battle"))).length;
      }
    });
    s6PowGate(res); // 担当 s6：「パワーが6000以上の時、「W・ブレイカー」を得る」
    const gbN = oppGbN() + s0.z.battle.reduce((a, b) => a + (s0.cards[b].up && s0.cards[b].c ? globalBreakPlus(s0.cards[b].c) : 0), 0);
    if (gbN) Object.keys(res).forEach((id) => (res[id].bplus = (res[id].bplus || 0) + gbN));
    const bctx = { civs: new Set(s0.z.mana.flatMap((m) => mCivs(s0, m))).size, costs: new Set(bat.map((b) => costOf(s0.cards[b].c))).size }; // costs：バラエティ・ブレイカー（担当 s3）
    Object.entries(res).forEach(([id, r]) => {
      // マスター・マッハファイター：出たターンの間はマッハファイター
      if (r.kws.has("マスター・マッハファイター") && s0.cards[id] && s0.cards[id].bt === s0.turn) r.kws.add("マッハファイター");
      r.breaks = Math.min(99, breaksFrom(r.kws, r.power, bctx) + (r.bplus || 0));
      r.bopts = breakOpts(r.kws, r.power, bctx).map((o) => ({ ...o, n: Math.min(99, o.n + (r.bplus || 0)) }));
      // 担当 s3：相手の「相手のクリーチャーの「ブレイカー」能力を無視する」（邪打 スクナ＝クラブ）：ブレイクは1つ
      if (r.noBreaker) (r.breaks = 1 + (r.bplus || 0)), (r.bopts = [{ k: "", n: 1 + (r.bplus || 0) }]);
    });
        // G・リンク：リンクしたゴッドは1体のクリーチャーとして、パワーを合計する（暫定：どちらにも合計を出す）
    const linkSeen = new Set();
    Object.keys(res).forEach((id) => {
      const l = s0.cards[id].link;
      if (l != null && res[l] && s0.z.battle.includes(l) && !linkSeen.has(String(l))) {
        linkSeen.add(String(id));
        const sum = res[id].power + res[l].power;
        res[id].power = sum;
        res[l].power = sum;
      }
    });
    STAT_CACHE.set(s0, res);
    return res;
  };
  const kwsOf = (id, s0 = st) => (boardStats(s0)[id] || {}).kws || keywordsOf(s0.cards[id].c);
  const breaksOf = (id, s0 = st) => (boardStats(s0)[id] ? boardStats(s0)[id].breaks : breakCount(s0.cards[id].c));
  // ブレイカー能力が2つ以上（数が違う）なら、どれを使うか選べる。攻撃中に選んだ数（atk.brk）を優先する
  const bOptsOf = (id, s0 = st) => (boardStats(s0)[id] ? boardStats(s0)[id].bopts : [{ k: "", n: breakCount(s0.cards[id].c) }]);
  const atkBreaks = (s0) => (s0.atk && s0.atk.brk != null ? s0.atk.brk : breaksOf(s0.atk.id, s0));
  // ブレイクするシールド（左から0,1,…の番号）：攻撃する側が選んだもの（s.atk.pick）。足りない分・選ばなかったときは左から（おまかせ）
  const brkPickOf = (pick, left, n) => {
    const m = Math.min(n, left);
    const out = (pick || []).filter((i, k, a) => i >= 0 && i < left && a.indexOf(i) === k).slice(0, m);
    for (let i = 0; out.length < m && i < left; i++) if (!out.includes(i)) out.push(i);
    return out.sort((a, b) => a - b);
  };
  const pickText = (ids) => `（左から${ids.map((i) => i + 1).join("・")}つ目）`;
  const sickOf = (id) => {
    const c = st.cards[id];
    if (c.bt !== st.turn || /進化/.test(c.c.t || "")) return false;
    // リンクしたゴッド（804.5）・覚醒したサイキック・クリーチャー（覚醒リンクを含む：805.6）は召喚酔いしない
    if (c.link != null && st.z.battle.includes(c.link)) return false;
    if ((c.cells || []).length) return false;
    if (c.flipFrom && c.flipFrom.c && /サイキック/.test(c.c.t || "") && (parseInt(c.c.k, 10) || 0) > (parseInt(c.flipFrom.c.k, 10) || 0)) return false;
    const k = kwsOf(id);
    return !k.has("スピードアタッカー");
  };
  // ⚔ボタンを出す：アンタップしていて召喚酔いでないクリーチャー（攻撃中・効果の処理中・複数選択中は出さない）
  // 自分にかかっている行動の制限（相手のカードのものを含む）。読み取れる「できない」を、実際の行動で止める
  const myRules = () => groupRestrictions(restrictionsOf(live.current), vs && oppSnapRef.current ? oppSnapRef.current.rs : []).filter((r) => r.side === "me" && !r.cond).flatMap((r) => restrictRules(r.text).map((x) => ({ ...x, text: r.text })));
  // 担当 s2：相手のクリーチャー c（相手の盤面 list の o）を、いまの効果 f では選べないか
  const selBanOpp = (c, f, list, o) => {
    const sc = f && f.src != null && live.current.cards[f.src] ? live.current.cards[f.src].c : null;
    const how = { spell: !!f && (f.kind === "spell" || (!!sc && isSpell(sc))), cost: sc ? parseInt(sc.k, 10) || 0 : null, civs: sc ? civsOf(sc) : [] };
    if (selBanS2(c, how)) return true;
    if (s7SelBan(c, how, list, o)) return true; // 担当 s7：「呪文の効果によって相手がクリーチャーを選ぶ時、このクリーチャーは選べない」など
    return (list || []).some((b) => b && typeof b === "object" && b.n && oppCard(b.n) && teamSelBanS2(oppCard(b.n), c, { ...how, self: b === o }));
  };
  // 「その数字と同じコストの相手のクリーチャーは攻撃もブロックもできない」（奇天烈 シャッフなど）：効果を解決した時にバトルゾーンにいたクリーチャーだけ（公式Q&A 2022.9.9・2024.6.17）。はじめてその制限を見た時のバトルゾーンを覚える
  const declSeenRef = useRef({});
  const declFresh = (rules, id) => {
    const seen = declSeenRef.current;
    const keys = rules.filter((r) => /宣言した数字|選んだ数字/.test(r.text)).map((r) => r.text);
    Object.keys(seen).forEach((k) => !keys.includes(k) && delete seen[k]);
    // 担当 qa3：解決した時にクリーチャーだったものだけ（タマシードのジャシンは入れない）。一度クリーチャーでなくなっても効果は残る（公式Q&A 2024.6.17）が、バトルゾーンを離れたら別のカード
    Object.keys(seen).forEach((k) => (seen[k] = seen[k].filter((y) => live.current.z.battle.includes(y))));
    keys.forEach((k) => !seen[k] && (seen[k] = live.current.z.battle.filter((y) => live.current.cards[y] && live.current.cards[y].c && isCreature(live.current.cards[y].c))));
    return (r) => id == null || !/宣言した数字|選んだ数字/.test(r.text) || !seen[r.text] || seen[r.text].includes(id);
  };
  useEffect(() => { if (vs) declFresh(myRules(), null); }); // 担当 qa2：制限が届いたらすぐ、その時のバトルゾーンを覚える
  const blockedBy = (card, kind, id) => {
    const s0 = live.current;
    // 担当 c（7回目）：「この呪文を唱えられなくする効果を無視する」（DREAMの逆転撃・ウルザの激怒）
    if (kind === "spell" && card && /この呪文を唱えられなくする効果を無視する/.test(String(card.e || "").normalize("NFKC"))) return null;
    // 回数の制限（各ターン1回しか呪文を唱えられない・1体しか出せない）：このターンに使った数で調べる
    const used = kind === "spell" ? (s0.castT && s0.castT.t === s0.turn ? s0.castT.n : 0) : kind === "creature" ? (s0.putT && s0.putT.t === s0.turn ? s0.putT.n : 0) : 0;
    const rs = myRules();
    const pre = kind === "attack" || kind === "block" ? declFresh(rs, id) : () => true; // 担当 qa2：宣言した数字の制限は解決した時にいたクリーチャーだけ
    const hit = rs.find((r) => restrictHits(r, card, kind) && (r.limit == null || used >= r.limit) && pre(r));
    return hit ? hit.text : null;
  };
  // 呪文側（ツインパクト）は下面のコスト・文明で調べる
  const faceOf = (c, mode) => (mode === "spell" && !isSpell(c) && spellFaceOf(c) ? { ...c, k: spellFaceOf(c).k, c: spellFaceOf(c).c } : c);
  // マッハファイター：出たターンの間、クリーチャーを攻撃できる（タップしていてもいなくても）
  const mfNow = (id, s0 = st) => !!s0.cards[id] && s0.cards[id].bt === s0.turn && kwsOf(id, s0).has("マッハファイター");
  // 攻撃できる相手のクリーチャーか：タップしている、またはマッハファイター（出たターン）・アンタップキラー。ジャストダイバーなど「攻撃されない」は除く
  // 出たターンでも相手プレイヤーだけ攻撃できる（超特Q ダンガンオー・「このターン相手プレイヤーを攻撃できる」）
  // このターンにエレメントが破壊されたか：自分のは盤面の印（destT）、相手のは対戦で相手の盤面の動き（oppDestRef）から。一人回しで相手のぶんはわからない
  // 担当 s2：条件つきの「〜なければ、このクリーチャーは攻撃できない」の条件（ok）・このターンに攻撃した他のクリーチャー（atkd）・リンク・進化・「攻撃できない能力を無効にする」（ign）
  const banCtx = (id) => {
    const c = id != null && st.cards[id];
    const own = st.z.battle.filter((b) => st.cards[b].up && st.cards[b].c && !(st.cards[b].seal || []).length);
    return {
      dT: st.destT === st.turn || (vs && oppDestRef.current === `${st.turn}:${vsTurn}`) ? true : vs ? false : undefined,
      ...(c
        ? {
            ok: (cond, neg) => {
              try {
                const q = parseIf(cond);
                return q ? ifOk({ ...q, neg }, live.current, { src: id }) : null;
              } catch {
                return null;
              }
            },
            atkd: (st.atkL || []).filter((x) => x !== id && st.cards[x]).map((x) => st.cards[x].c),
            link: c.link != null && st.z.battle.includes(c.link),
            evo: (c.under || []).length > 0 || /進化/.test((c.c && c.c.t) || ""),
            ign: own.some((b) => atkIgnoreS2(st.cards[b].c, c.c)),
          }
        : {}),
    };
  };
  // 担当 s2：「このクリーチャーは、出たターンに相手プレイヤーを攻撃できる」・場の「自分のクリーチャーは、出たターンに相手プレイヤーを攻撃できる」
  const plHaste = (id, s0 = st) => !!s0.cards[id] && s0.cards[id].bt === s0.turn && (s0.cards[id].shuu === s0.turn || s0.cards[id].abyss === s0.turn || plHasteOf(s0.cards[id].c) || plHasteS2(s0.cards[id].c) || s0.z.battle.some((b) => s0.cards[b].up && s0.cards[b].c && !(s0.cards[b].seal || []).length && teamHasteS2(s0.cards[b].c, s0.cards[id].c)));
  // 担当 s2：「ドラゴンではないクリーチャーは、出たターンに攻撃できない」（どちらの場のカードでも、どちらのクリーチャーにも効く）
  const newBanOf = (id) => {
    const c = st.cards[id];
    if (!c || c.bt !== st.turn) return null;
    const k = kwsOf(id);
    for (const b of st.z.battle) if (st.cards[b].up && st.cards[b].c && !(st.cards[b].seal || []).length) { const r = newBanS2(st.cards[b].c, c.c, k); if (r) return `《${st.cards[b].n}》：${r}`; }
    for (const b of (vs && oppSnap && oppSnap.battle) || []) { const oc = b && b.n ? oppCard(b.n) : null; const r = oc && newBanS2(oc, c.c, k); if (r) return `相手の《${b.n}》：${r}`; }
    return null;
  };
  // いま相手のクリーチャーを攻撃できるか（召喚酔い・「クリーチャーを攻撃できない」）
  const canHitCr = (id) => {
    const c = st.cards[id];
    if (!c || (sickOf(id) && !mfNow(id))) return false;
    const ban = c.abyss !== st.turn && c.shuu !== st.turn ? atkBan(c.c, banCtx(id)) : null;
    return !(ban && ban.creature);
  };
  // 攻撃誘導（ドンジャングルS7など。相手の盤面の lu）：このクリーチャーが攻撃するなら攻撃先はそれに限られる（位置の一覧）。
  // クリーチャーを攻撃できないとき（出たターンにプレイヤーだけ攻撃できるダンガンオーなど）は働かない
  // アンタップしている相手のクリーチャーを攻撃できるか（マッハファイター・アンタップキラーなど）
  const untapHit = (id, b, oc) => {
    if (oc && s7UntapOk(id, b, oc)) return true; // 担当 s7：「タップされていないクリーチャーを攻撃できる」（自分・自分の X・バトルゾーンの X）
    const k = kwsOf(id);
    return mfNow(id) || k.has("アンタップキラー") || /アンタップしている(?:相手の)?クリーチャーを攻撃できる/.test(String(st.cards[id].c.e || "").normalize("NFKC")) || untapAtkS2(st.cards[id].c);
  };
  const lureOk = (id, b, target) => {
    if (!b || !b.lu || b.na || (b.n && oppCard(b.n) && unattackable(oppCard(b.n))) || !canHitCr(id)) return false;
    // アンタップしている誘導のクリーチャーは、攻撃できないので攻撃先は限られない（公式Q&A 2019.9.30 ドンジャングルS7）
    if (!b.tap && !untapHit(id, b, b.n ? oppCard(b.n) : null)) return false;
    if (b.lu.pm && ((boardStats(st)[id] || {}).power || 0) < b.lu.pm) return false;
    if (b.lu.fs && (st.atkN || 0) > 0) return false; // 担当 qa2：「各ターン、相手のクリーチャーがはじめて攻撃するなら」は、そのターンの1回目の攻撃だけ（公式Q&A 2023.10.11）
    return !b.lu.cr || target === "creature";
  };
  const lureIdx = (id, target) => (vs && oppSnap && Array.isArray(oppSnap.battle) ? oppSnap.battle.map((b, i) => (lureOk(id, b, target) ? i : -1)).filter((i) => i >= 0) : []);
  const atkTargetOk = (id, b, oc) => {
    // クリーチャーではないカード（フィールド・フォートレス・禁断の鼓動など）は攻撃できない
    if (!b || b.na || b.nc || (oc && !isCreature(oc)) || (oc && unattackable(oc))) return false;
    // 担当 s2：「このクリーチャーは、これよりコストが小さいクリーチャーに攻撃されない」・相手の場の「自分の火のコマンドは攻撃されない」
    if (oc && (unattackS2(oc, st.cards[id].c) || (vs && oppSnap && (oppSnap.battle || []).some((o) => o && o.n && o !== b && oppCard(o.n) && teamUnattackS2(oppCard(o.n), oc)) || teamUnattackS2(oc, oc, { self: 1 })))) return false;
    if (oc && s7AtkBan(id, b, oc)) return false; // 担当 s7：「火のクリーチャーから攻撃されない」「ドラゴンだけが、このクリーチャーを攻撃できる」など
    if (b.tap) return true; // 攻撃誘導のクリーチャーも、アンタップしていればふつうは攻撃できない（Q&A 2019.9.30）
    return untapHit(id, b, oc);
  };
  const canAttack = (id) => {
    const c = st.cards[id];
    if (c.noAtkT === st.turn || st.noAtkAll === st.turn) return false; // 相手のカルマ コットンなど
    if (newBanOf(id)) return false; // 担当 s2
    return !multi && !st.atk && !st.oppAtk && !fx && !st.ended && c.up && !c.tap && !(c.seal || []).length && isCreature(c.c) && (!sickOf(id) || plHaste(id) || (mfNow(id) && (!vs || (oppSnap && oppSnap.battle.length > 0)))) && !blockedBy(c.c, "attack", id) && (c.abyss === st.turn || c.shuu === st.turn || !((atkBan(c.c, banCtx(id)) || {}).player && (atkBan(c.c, banCtx(id)) || {}).creature));
  };
  // 攻撃の宣言。手札に侵略・革命チェンジ・アタック・チャンスがあれば、使うか選んでから攻撃を通す（ブレイクはそのあと）
  // 条件に合う（または条件を読み取れない）カードがあるときだけ、攻撃を止めて選べるようにする
  const atkCards = (s0) => {
    const at = s0.atk && s0.cards[s0.atk.id];
    // 攻撃中のクリーチャーが離れたら侵略はできない。革命チェンジは自分の能力で離れたときだけできる
    const gone = s0.atk && s0.atk.gone;
    const okK = (k) => !((gone && k === "invade") || (gone === "other" && k === "change"));
    return [...sInvade(s0, gone), ...s0.z.hand.filter((h) => attackAbilities(s0.cards[h].c).some((a) => a.k === "ddd" || (a.k !== "ninja" && okK(a.k) && a.f && (a.f.loose || !at || matchCond(a.f, atC(at), "battle"))))), ...jSwaps(s0), ...bioT(s0)];
  };
  // S級侵略：手札以外（バトルゾーン・墓地・マナゾーン・超次元ゾーン）から重ねられるカード
  // S革命チェンジ（表向きのシールドから）・P革命チェンジ（超次元ゾーンから）も、ここで手札以外から入れ替えられるカードとして出す
  const zoneAtkOk = (s0, x, z, a, gone) =>
    a.k === "invade" ? !gone && (a.zones || []).includes(z) : a.k === "change" ? gone !== "other" && (a.zones || []).includes(z) && z !== "hand" && (z !== "shield" || !!s0.cards[x].up) : false;
  const sInvade = (s0, gone = s0.atk && s0.atk.gone) => {
    const at = s0.atk && s0.cards[s0.atk.id];
    return ["battle", "grave", "mana", "hyper", "shield"].flatMap((z) =>
      (s0.z[z] || []).filter((x) => x !== (s0.atk && s0.atk.id) && s0.cards[x].c && attackAbilities(s0.cards[x].c).some((a) => zoneAtkOk(s0, x, z, a, gone) && a.f && (a.f.loose || !at || matchCond(a.f, atC(at), "battle"))))
    );
  };
  // バイオ・T：自分のドリームメイトが攻撃してバトルが始まった時、手札から捨ててもよい。そうしたら攻撃中のクリーチャーは「パワーアタッカー+4000」
  const bioT = (s0) => {
    const at = s0.atk && s0.cards[s0.atk.id];
    if (!at || s0.atk.target === "player" || !matchFilter({ word: "ドリームメイト" }, at.c, "battle")) return [];
    return s0.z.hand.filter((h) => /(?:^|\n)\s*バイオ・T/.test(String(s0.cards[h].c.e || "").normalize("NFKC")));
  };
  // 「自分の（〜）クリーチャーが攻撃する時」：バトルゾーンのカードと表向きのG城が持つ能力
  const allyOnceRef = useRef({});
  // 「攻撃する時」の効果の最初に「先に侵略・革命チェンジなどを宣言するか」の手順を入れる
  const atkWaitEff = (e, aid) => {
    const w = { k: "atkwait", src: e.src, aid };
    if (e.split) return { ...e, steps: [w, ...e.steps], split: e.split.map((p, i) => (i === 0 ? { ...p, steps: [w, ...p.steps] } : p)) };
    return { ...e, steps: [w, ...e.steps] };
  };
  const allyAtk = (aid, declNow) => {
    const s0 = live.current;
    const ac = s0.cards[aid];
    if (!ac) return;
    const ws = [...s0.z.battle, ...s0.z.shield.filter((g) => s0.cards[g].up && /G城/.test((s0.cards[g].c && s0.cards[g].c.t) || ""))];
    const effs = [];
    ws.forEach((w) => {
      const wc = s0.cards[w];
      allyAtkWatchers(wc.c).forEach((d, i) => {
        if (d.other && w === aid) return;
        if (d.f && !d.f.loose && Object.keys(d.f).length && !matchFilter(d.f, ac.c, "battle")) return;
        if (d.first && (s0.atkN || 0) !== 1) return;
        if (d.once) {
          if (!d.cond && (s0.atkN || 0) !== 1) return;
          const key = `${w}:${i}:${s0.turn}`;
          if (allyOnceRef.current[key]) return;
          allyOnceRef.current[key] = 1;
        }
        effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: y.atk ? aid : w })), "attack", { id: aid }));
      });
    });
    // 担当 a（2回目）：攻撃するクリーチャーにクロス（装備）しているクロスギア・ウエポンの「これをクロスした（装備した）クリーチャーが攻撃する時」
    s0.z.battle.forEach((w) => {
      const wc = s0.cards[w];
      if (!wc || !wc.c || wc.cross !== aid) return;
      eqAtkWatchers(wc.c).forEach((d) => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: y.atk ? aid : w })), "attack", { id: aid })));
    });
    // オーラ：攻撃するクリーチャーに付いているオーラの「これを付けたクリーチャーが攻撃する時」
    effs.push(...auraEffs(aid, "attack", s0));
    // オーラ：「オーラが2枚以上付いた自分のGRクリーチャーが攻撃する時、これを自分の手札からそのクリーチャーに付けてもよい」
    s0.z.hand.forEach((h) => {
      const ha = s0.cards[h].c && auraHandAtk(s0.cards[h].c);
      if (!ha || aurasOn(s0, aid).length < ha.n || (ha.gr && !/GR/.test(ac.c.t || ""))) return;
      effs.push(mkEff(h, s0.cards[h].n, [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "auraon", f: {}, only: [h], cond: `《${s0.cards[h].n}》（攻撃している《${ac.n}》に付ける）`, src: aid }], "attack", { id: aid }));
    });
    // 担当 a（2回目）：表向きのシールドの「このカードが自分のシールドゾーンに表向きであれば、自分のクリーチャーが攻撃する時」
    s0.z.shield.forEach((w) => {
      const wc = s0.cards[w];
      if (!wc || !wc.up || !wc.c || /G城/.test(wc.c.t || "")) return;
      shAtkWatchers(wc.c).forEach((d) => {
        if (d.f && !d.f.loose && Object.keys(d.f).length && !matchFilter(d.f, ac.c, "battle")) return;
        if (d.first && (s0.atkN || 0) !== 1) return;
        effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: y.atk ? aid : w })), "attack", { id: aid }));
      });
    });
    // 担当 a（3回目）：効果で予約した「このターン、そのクリーチャー（自分のクリーチャー）が攻撃する時」（src/fx/a4.js）
    twA4(s0, "attack", aid, vs ? vsTurnRef.current === "opp" : null).forEach((d) => effs.push(mkEff(d.src, d.name, d.steps, "attack", { id: aid })));
    // 担当 c（3回目）：「自分の（〜の）クリーチャーが相手（プレイヤー）を攻撃する時」「自分の《X》が攻撃する時」（fx/c4.js の allyAtkC4）
    s0.z.battle.forEach((w) => {
      const wc = s0.cards[w];
      if (!wc || !wc.up || !wc.c || (wc.seal || []).length) return;
      allyAtkC4(wc.c).forEach((d) => {
        if ((d.other && w === aid) || (d.notName && ac.n === d.notName)) return;
        if (d.player && !(s0.atk && s0.atk.target === "player")) return;
        if (Object.keys(d.f).length && !matchFilter(d.f, ac.c, "battle")) return;
        effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: y.atk ? aid : w })), "attack", { id: aid }));
      });
    });
    effs.push(...s5AtkEffs("atk", { id: aid, target: s0.atk && s0.atk.target === "player" ? "player" : "creature" })); // 担当 s5：「自分の〜がクリーチャーを攻撃する時」など
    if (effs.length) queue(declNow ? effs.map((e, i) => (i === 0 ? atkWaitEff(e, aid) : e)) : effs);
  };
  // バトルに勝った時：このクリーチャーの能力と、「自分の（〜）クリーチャーがバトルに勝った時」の能力を待機に入れる
  const bwinFx = (id) => {
    const s0 = live.current;
    if (!opt.auto || !s0.cards[id] || zoneOf(s0, id) !== "battle") return;
    const effs = [effFor(id, "bwin")];
    s0.z.battle.forEach((w) => {
      const wc = s0.cards[w];
      if (!wc.up || !wc.c) return;
      bwinWatchers(wc.c).forEach((d) => {
        if (d.other && w === id) return;
        if (d.f && !d.f.loose && Object.keys(d.f).length && !matchFilter(d.f, s0.cards[id].c, "battle")) return;
        effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w, that: id })), "bwin"));
      });
    });
    // 担当 a（2回目）：クロスギア・ウエポンの「これをクロスした（装備した）クリーチャーがバトルに勝った時」
    s0.z.battle.forEach((g) => {
      const gc = s0.cards[g];
      if (!gc || !gc.c || gc.cross !== id) return;
      eqBwinWatchers(gc.c).forEach((d) => effs.push(mkEff(g, gc.n, d.steps.map((y) => ({ ...y, src: d.eqSelf ? id : g, that: id })), "bwin")));
    });
    effs.push(...auraEffs(id, "bwin", s0)); // オーラ：「これを付けたクリーチャーがバトルに勝った時」
    twA4(s0, "bwin", id, vs ? vsTurnRef.current === "opp" : null).forEach((d) => effs.push(mkEff(d.src, d.name, d.steps, "bwin", { id }))); // 担当 a（3回目）：効果で予約した「このターン、そのクリーチャーがバトルに勝った時」
    queue(effs.filter(Boolean));
  };
  const hasBwin = (id, s0 = live.current) => !!s0.cards[id] && (s0.z.battle.some((g) => s0.cards[g].cross === id && eqBwinWatchers(s0.cards[g].c).length > 0) || aurasOn(s0, id).some((g) => auraTrig(s0.cards[g].c, "bwin").length > 0) || ((effectsOf(s0.cards[id].c, "bwin") || {}).steps || []).length > 0 || s0.z.battle.some((w) => s0.cards[w].up && s0.cards[w].c && bwinWatchers(s0.cards[w].c).some((d) => !(d.other && w === id) && (!d.f || d.f.loose || !Object.keys(d.f).length || matchFilter(d.f, s0.cards[id].c, "battle")))));
  // 相手のクリーチャーが出た時の能力：「そのクリーチャー（のコスト）以下」は、出たクリーチャーのコストにする。そのクリーチャーへの効果は相手に頼む
  const oppEnterSteps = (steps, nm, cost) =>
    steps.map((y) => {
      if (y.cond && /^そのクリーチャー(?:以下のコストを持つ|のコスト以下の、?)/.test(y.cond) && cost != null) {
        const w = y.cond.replace(/^そのクリーチャー(?:以下のコストを持つ|のコスト以下の、?)/, "");
        const f0 = parseFilter(w);
        return { ...y, f: { ...(f0.loose ? { type: "クリーチャー" } : f0), ...(y.f && y.f.noEvo ? { noEvo: true } : {}), max: cost }, cond: `コスト${cost}以下の${w}（《${nm}》のコスト以下）` };
      }
      if (vs && isNoAtkStep(y)) return null; // 相手の画面で、出る時に自動で決める
      if (vs && y.k === "grant" && y.target === "last") return { k: "opp", text: y.text.replace(/そのクリーチャー/g, `《${nm}》`), ...(y.ig ? { ig: y.ig } : {}), ...(y.og ? { og: y.og } : {}) };
      return y;
    }).filter(Boolean);
  const oppEnterFx = (names) => {
    const s0 = live.current;
    if (!opt.auto) return;
    const effs = [];
    names.forEach((nm) => {
      const oc = cardDb ? findCard(cardDb, nm) : null;
      const cost = oc ? costOf(oc) : null;
      s0.z.battle.forEach((w) => {
        const wc = s0.cards[w];
        if (!wc.up || !wc.c) return;
        const r = effectsOf(wc.c, "oppenter");
        const st1 = r && r.steps.length ? oppEnterSteps(r.steps, nm, cost) : [];
        if (st1.length) effs.push(mkEff(w, wc.n, st1.map((y) => ({ ...y, src: w })), "oppenter", { name: nm, opp: true }));
      });
    });
    if (effs.length) queue(effs);
  };
  oppEnterRef.current = oppEnterFx;
  // 担当 c（3回目）：「相手のクリーチャーが召喚以外の方法で（コストを支払わずに・手札以外から・マナゾーンのカードをタップせずに）出た時」など（fx/c4.js）
  oppEnterC4Ref.current = (ent, prev, snap) => {
    const s0 = live.current;
    if (!opt.auto) return;
    const mine = s0.z.battle.filter((w) => s0.cards[w].up && s0.cards[w].c && !(s0.cards[w].seal || []).length).map((w) => ({ w, n: s0.cards[w].n, c: s0.cards[w].c }));
    const effs = oppEnterC4Run(ent, prev, snap, { mine, findCard: (n) => (cardDb ? findCard(cardDb, n) : null), oppTurn: vsTurn === "opp", myMana: s0.z.mana.length }).map((d) => mkEff(d.w, d.n, d.steps.map((y) => ({ ...y, src: d.w })), "oppenter", { name: d.name, opp: true }));
    if (effs.length) queue(effs);
  };
  // 担当 zeron：相手のクリーチャーが d 体破壊された（d が負なら、相手が「戻す」で取り消した）。自分の破壊の儀の条件を満たしたら、リンクするか聞く
  oppDesFxRef.current = (d) => {
    const s0 = live.current;
    const key = desKey(s0.turn, vs, vsTurn);
    oppDesRef.current = addDes(oppDesRef.current, key, d);
    if (!(d > 0) || !opt.auto || !s0.z.battle.some((id) => s0.cards[id].zm)) return;
    const g = s0.z.battle.find((id) => s0.cards[id].up && s0.cards[id].n === "破壊の儀" && /零龍星雲/.test((s0.cards[id].c && s0.cards[id].c.t) || ""));
    if (g && desCount(s0.desV, oppDesRef.current, key) >= 3 && ritEffRef.current) {
      const e = ritEffRef.current(g);
      if (e) queue([e]);
    }
  };
  // lost：[{ n, from: "battle" }]（相手のバトルゾーンから墓地へ行ったカード）
  const oppLossFx = (lost) => {
    const s0 = live.current;
    if (lost.some((x) => x.from === "battle")) oppDestRef.current = `${s0.turn}:${vsTurn}`;
    if (!opt.auto) return;
    const effs = [];
    lost.forEach((x) => {
      const oc = cardDb ? findCard(cardDb, x.n) : null;
      s0.z.battle.forEach((w) => {
        const wc = s0.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length) return;
        oppLossWatchers(wc.c).forEach((d) => {
          const hit = d.destroy === "エレメント" || (d.destroy === "クリーチャー" && (!oc || isCreature(oc)));
          if (hit) effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppdestroy", { name: x.n, opp: true }));
        });
        // 担当b3：「（他の）クリーチャーが破壊された時」「各ターン、はじめて（相手の）クリーチャーが破壊された時」（相手のクリーチャーが破壊された分）
        if (x.from === "battle" && (!oc || isCreature(oc)))
          destroyWatchersB3(wc.c).forEach((d, i) => {
            if (d.once) {
              const key = `b3d:${w}:${i}:${s0.turn}:${vsTurn === "opp" ? "o" : "m"}`;
              if (allyOnceRef.current[key]) return;
              allyOnceRef.current[key] = 1;
            }
            effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppdestroy", { name: x.n, opp: true }));
          });
        // 担当 c（2回目）：相手の（〜の）クリーチャーが破壊された時・龍解・自分（相手）のターン中（fx/c3.js の oppLossC3）
        if (!(x.from === "battle" && (!oc || isCreature(oc)) && destroyWatchersB3(wc.c).length)) oppLossC3(wc.c).forEach((d) => {
          if (!oc ? Object.keys(d.f).length > 1 : !isCreature(oc) || !matchFilter(d.f, oc, "battle")) return;
          if (d.turn && (vsTurn === "opp" ? "opp" : "me") !== d.turn) return;
          effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppdestroy", { name: x.n, opp: true }));
        });
      });
    });
    if (effs.length) queue(effs);
  };
  oppLossRef.current = oppLossFx;
  oppS1Ref.current = (a, b, mv) => {
    if (!opt.auto || !a) return;
    const effs = s1OppHits(live.current, a, b, mv, s1Ctx()).map((h) => mkEff(h.w, h.name, h.steps, "s1", h.oppName ? { name: h.oppName, opp: true } : null));
    effs.push(...s5Mk(s5OppHits(live.current, a, b, mv, s5Ctx()), "oppfx")); // 担当 s5：相手がマナに置いた・S・トリガーを使った・召喚以外で出した時など
    if (effs.length) queue(effs);
  };
  // 担当 s1：バトルする時（結果を決めたあと。「バトルの後、このクリーチャーを破壊する」も）
  const s1BattleFx = (id) => {
    if (!opt.auto || id == null) return;
    const r = s1Battle(live.current, id, s1Ctx());
    if (r.after && live.current.z.battle.includes(id)) change(`《${live.current.cards[id].n}》：バトルの後、${r.after === "deck" ? "山札に加えてシャッフル" : "破壊する"}`, (s) => (r.after === "deck" ? (place(s, id, "deck"), (s.z.deck = shuffle(s.z.deck.slice()))) : place(s, id, "grave")));
    if (r.effs.length) queue(r.effs.map((h) => mkEff(h.w, h.name, h.steps, "s1", { id })));
  };
  // 相手がカードを使った時の能力を待機に入れる（used: [{ n: カード名, spell: 唱えたか }]）
  const oppUseFx = (used) => {
    const s0 = live.current;
    if (!opt.auto) return;
    const effs = [];
    // 担当 s1：「各ターンに1度、相手が呪文を唱えた時」など（src/fx/s1.js の s1OppUse）
    effs.push(...s1OppUse(s0, used.map((u) => ({ ...u, oc: cardDb ? findCard(cardDb, u.n) : null })), s1Ctx()).map((h) => mkEff(h.w, h.name, h.steps, "oppuse", { name: h.oppName, opp: true })));
    used.forEach((u) => effs.push(...s5Mk(s5Use(s0, { who: "opp", c: cardDb ? findCard(cardDb, u.n) : null, spell: u.spell }, s5Ctx()), "oppuse"))); // 担当 s5：「プレイヤーが呪文を唱えた時」など
    used.forEach((u) => {
      const oc = cardDb ? findCard(cardDb, u.n) : null;
      const sp = u.spell || (oc && isSpell(oc));
      const k = oc ? (sp && !isSpell(oc) && spellFaceOf(oc) ? costOf(spellFaceOf(oc)) : costOf(oc)) : null;
      const civs = oc ? civsOf(oc) : [];
      s0.z.battle.forEach((w) => {
        const wc = s0.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length) return;
        oppUseWatchers(wc.c).forEach((d, i) => {
          if (sp ? !d.spell : !d.creature) return;
          if (d.oppTurn && vsTurn !== "opp") return;
          if (d.max != null && (k == null || k > d.max)) return;
          if (d.civs && !d.civs.some((v) => civs.includes(v))) return;
          if (d.once) {
            const key = `ou:${w}:${i}:${s0.turn}`;
            if (allyOnceRef.current[key]) return;
            allyOnceRef.current[key] = 1;
          }
          effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppuse", { name: u.n, opp: true }));
        });
      });
    });
    if (effs.length) queue(effs);
  };
  oppUseRef.current = oppUseFx;
  // 相手が自身の手札を捨てた時の能力を待機に入れる（n 枚捨てたら、1枚ずつ n 回）
  const oppDiscFx = (n) => {
    const s0 = live.current;
    if (!opt.auto) return;
    const effs = [];
    for (let j = 0; j < n; j++)
      s0.z.battle.forEach((w) => {
        const wc = s0.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length) return;
        oppDiscardWatchers(wc.c).forEach((d, i) => {
          if (d.oppTurn && vsTurn !== "opp") return;
          if (d.myTurn && vsTurn === "opp") return;
          if (d.once) {
            const key = `od:${w}:${i}:${s0.turn}:${vsTurn === "opp" ? "o" : "m"}`;
            if (allyOnceRef.current[key]) return;
            allyOnceRef.current[key] = 1;
          }
          effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppdisc", { opp: true }));
        });
      });
    if (effs.length) queue(effs);
  };
  oppDiscRef.current = oppDiscFx;
  // 担当 seikimatsu：相手が手札から呪文を捨てた時、その呪文を相手の墓地からコストを支払わず唱えてもよい（～世紀末の善悪～）。呪文1枚ごと・このカード1体ごとに待機に入れる
  const oppDiscSpFx = (names) => {
    const s0 = live.current;
    if (!opt.auto || !vs) return;
    const effs = [];
    names.forEach((n) => {
      if (!isSpellCard(oppCard(n))) return;
      s0.z.battle.forEach((w) => {
        const wc = s0.cards[w];
        if (!wc.up || !wc.c || (wc.seal || []).length || !oppSpellDiscWatch(wc.c)) return;
        effs.push(mkEff(w, wc.n, [{ ...ocastStep(n, wc.n), src: w }], "oppdiscsp", { opp: true }));
      });
    });
    if (effs.length) queue(effs);
  };
  oppDiscSpRef.current = oppDiscSpFx;
  // 輪廻∞：このカードの呪文側を、バトルゾーンに置いたまま唱える（コストは支払う）。そうした時の能力（バラギアラの数だけマナを増やす）が続く
  const rinneCast = (id) => {
    const s0 = live.current;
    const c = s0.cards[id];
    const r = c && rinneOf(c.c);
    if (!r) return;
    const bl = blockedBy(faceOf(c.c, "spell"), "spell");
    if (bl) return flash(`行動の制限：${bl}。呪文側は唱えられません`, 4000);
    const free = s0.z.mana.filter((m) => !s0.cards[m].tap).length;
    if (opt.payMana && free < r.cost) return flash(`輪廻∞：アンタップしているマナが足りません（コスト${r.cost}）`, 3500);
    const steps = [];
    if (opt.payMana && r.cost > 0) steps.push({ k: "pick", from: "mana", n: r.cost, upTo: false, may: false, to: "tap", f: {}, tapf: "untapped", cond: `支払うマナ（輪廻∞・コスト${r.cost}）` });
    steps.push({ k: "self", to: "cast", spellSide: true, stay: true, src: id });
    steps.push(...r.after.map((y) => ({ ...y, src: id })));
    change(`輪廻∞：《${c.n}》の呪文側を、バトルゾーンに置いたまま唱える（コスト${r.cost}）`, (s) => (s.castT = { t: s.turn, n: (s.castT && s.castT.t === s.turn ? s.castT.n : 0) + 1 }));
    setSel(null);
    queue([mkEff(id, c.n, steps, "rinne")]);
  };
  const guardHit = (id, s0 = live.current) => {
    const c = s0.cards[id];
    const p = (boardStats(s0)[id] || {}).power || 0;
    return ((oppSnapRef.current && oppSnapRef.current.pg) || []).find((g) => (g.mp == null || p <= g.mp) && (g.lt == null || p < g.lt) && (!g.nw || c.bt === s0.turn) && (!g.cv || civsOf(c.c).includes(g.cv))) || null;
  };
  const attack = (id, target, tidx) => {
    const c = st.cards[id];
    // 「このクリーチャーは相手プレイヤーを攻撃できない」など（担当 c）。終極宣言・アビスラッシュで出たターンは除く
    const ban = c && c.abyss !== st.turn && c.shuu !== st.turn ? atkBan(c.c, banCtx(id)) : null;
    if (ban && ban[target === "player" ? "player" : "creature"]) return flash(`《${c.n}》は${ban.why ? `「${ban.why}」ので、` : atkBan(c.c, {}) ? "" : "このターンにエレメントが破壊されていないので、"}${target === "player" ? "相手プレイヤー" : "クリーチャー"}を攻撃できません`, 3500);
    // 担当 s2：条件が読めない「〜なければ、このクリーチャーは攻撃できない」は止めずに知らせる
    if (c && c.abyss !== st.turn && c.shuu !== st.turn) {
      const u = (atkBan(c.c, banCtx(id)) || {}).unk || [];
      if (u.length) flash(`《${c.n}》：「${u[0]}」（条件は自分で確かめてください）`, 4000);
    }
    // 出たターンにプレイヤーだけ攻撃できるクリーチャー（ダンガンオーなど）は、クリーチャーを攻撃できない
    if (target === "creature" && plHaste(id) && sickOf(id) && !mfNow(id)) return flash(`《${c.n}》は出たターンなので、相手プレイヤーだけ攻撃できます`, 3500);
    // 対戦：相手に攻撃誘導（可能ならこのクリーチャーを攻撃する）があれば、攻撃先はそれに限られる（1体ならそれを攻撃。CPUは先頭）
    {
      const lr = lureIdx(id, target);
      if (lr.length && !(target === "creature" && tidx != null && lr.includes(tidx))) {
        const nm = lr.map((i) => `《${oppSnap.battle[i].n || "クリーチャー"}》`).join("");
        if (lr.length === 1 || cpuMode) {
          flash(`相手の${nm}は「可能ならこのクリーチャーを攻撃する」ので、そちらを攻撃します`, 4000);
          return attack(id, "creature", lr[0]);
        }
        flash(`相手の${nm}は「可能ならこのクリーチャーを攻撃する」ので、その中から選んでください`, 4000);
        return setVsPick({ id, only: lr });
      }
    }
    {
      const tc = vs && target === "creature" && tidx != null && oppSnap ? oppSnap.battle[tidx] : null;
      const oc = tc && tc.n ? oppCard(tc.n) : null;
      if ((oc && unattackable(oc)) || (tc && tc.na)) return flash(`相手の《${tc.n || "クリーチャー"}》は攻撃されません${tc && tc.na ? "（ジャストダイバー）" : ""}`, 3500);
      if (tc && !atkTargetOk(id, tc, oc)) return flash(`アンタップしているクリーチャーは攻撃できません（マッハファイターは出たターンなら攻撃できます）`, 4000);
    }
    // 担当b3：相手に「可能ならクリーチャーを攻撃する」（mc）があれば、攻撃できるクリーチャーがいる間はプレイヤーを攻撃できない
    if (vs && target === "player" && oppSnap && oppSnap.mc && Array.isArray(oppSnap.battle) && canHitCr(id)) {
      const ok = oppSnap.battle.map((b, i) => (b && atkTargetOk(id, b, b.n ? oppCard(b.n) : null) && !(b.n && oppCard(b.n) && unattackable(oppCard(b.n))) ? i : -1)).filter((i) => i >= 0);
      if (ok.length) {
        flash(`相手の効果で、《${c.n}》は可能ならクリーチャーを攻撃します。攻撃するクリーチャーを選んでください`, 4000);
        if (cpuMode) return attack(id, "creature", ok[0]);
        return setVsPick({ id, only: ok });
      }
    }
    // 担当 a20：一人回しでも、出たターンのマッハファイターでプレイヤーを攻撃するときは、条件外の手動の操作として聞く
    if (!vs && target === "player" && sickOf(id) && !plHaste(id) && mfNow(id) && c.abyss !== st.turn && c.shuu !== st.turn) {
      const why = `《${c.n}》は出たターンなので、プレイヤーは攻撃できない（マッハファイターはクリーチャーだけ）`;
      if (!askOverride(why)) return;
      change(`《${c.n}》で条件外の攻撃（${why}）`, () => {});
    }
    // 対戦中：召喚酔いのクリーチャーはプレイヤーを攻撃できない（マッハファイターはクリーチャーだけ）
    if (vs && target === "player" && sickOf(id) && !plHaste(id)) return flash(`《${c.n}》は出たターンなので、プレイヤーは攻撃できません${mfNow(id) ? "（マッハファイターはクリーチャーを攻撃できます）" : ""}`, 4000);
    // 対戦中：攻撃する相手のクリーチャーを選ぶ
    if (vs && target === "creature" && tidx == null && oppSnap && oppSnap.battle.length) return setVsPick({ id });
    // 相手の「自分は攻撃されない」効果（バラギアラなど）：このクリーチャーでは相手プレイヤーを攻撃できない
    if (vs && target === "player" && oppSnap) {
      const g = guardHit(id);
      if (g) return flash(`相手の${g.s ? `《${g.s}》の` : ""}効果で、《${c.n}》は相手プレイヤーを攻撃できません`, 4000);
    }
    // 担当 e：鬼エンド（クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいれば、手札から唱えられる）
    if (opt.auto) setTimeout(() => {
      const oe = oniEndEffs(live.current);
      if (oe.length) queue(oe);
    }, 0);
    const k = kwsOf(id);
    const sick = sickOf(id) && !(target === "creature" && k.has("マッハファイター"));
    if (learnOn()) recordMyAttack(oppKeyRef.current.k);
    change(`《${c.n}》で${target === "player" ? (st.opp > 0 ? "相手プレイヤー" : "相手プレイヤーにとどめ") : "相手のクリーチャー"}を攻撃${sick ? "（召喚酔い中）" : ""}`, (s) => {
      s.cards[id] = { ...s.cards[id], tap: true };
      s.atk = { id, target, tidx };
      s.atkN = (s.atkN || 0) + 1;
      s.atkL = [...(s.atkL || []), id];
    });
    atkBxRef.current = ""; // 担当 atkorder：新しい攻撃（ブレイクの前の能力はまだ）
    // 侵略・革命チェンジなどを宣言できるときは、「攻撃する時」の効果を処理する前に、先に宣言するか選べるようにする
    const declNow = opt.auto && atkCards(live.current).length > 0;
    if (opt.auto) {
      const e = effFor(id, "attack");
      if (e) queue([declNow ? atkWaitEff(e, id) : e]);
    }
    if (opt.auto) allyAtk(id, declNow);
    if (opt.auto) startFx(id, "tapped"); // このクリーチャーがタップした時（担当 c）
    const shieldsLeft = vs ? (oppSnap ? oppSnap.shield.length : 0) : live.current.opp;
    // ブレイカー能力が選べる・シールドがブレイクの数より多い（どのシールドをブレイクするか選べる）ときは、攻撃の画面で止まる
    // 一人回しの相手のシールドは枚数だけ（中身がない）なので、どのシールドをブレイクするかでは止めない
    const choose = target === "player" && shieldsLeft > 0 && (bOptsOf(id, live.current).length > 1 || (!!vs && shieldsLeft > atkBreaks(live.current)));
    if (!atkCards(live.current).length && !choose) resolveAttack();
  };
  // 攻撃を通す：プレイヤーへの攻撃なら、いま攻撃しているクリーチャーのブレイカーの数だけシールドを減らす
  // ブレイクの前後に働くブレイカー能力：ドラゴン・ブレイカー（山札の上をシールド化）・マスター（相手のクリーチャーを破壊）・G・ブレイカー（攻撃の後、自分のシールドをすべてブレイク）
  const breakerExtras = (s0) => {
    const { id, target } = s0.atk;
    const c = s0.cards[id];
    const left = vs ? (oppSnap ? oppSnap.shield.length : 0) : s0.opp;
    if (target !== "player" || !c || zoneOf(s0, id) !== "battle" || left <= 0) return;
    const kws = kwsOf(id, s0);
    const k = s0.atk.brkK != null ? s0.atk.brkK : (bOptsOf(id, s0)[0] || {}).k || "";
    const n = Math.min(atkBreaks(s0), left);
    const steps = [];
    if (/^ドラゴン・[WT]・ブレイカー$/.test(k) && n > 0) steps.push({ k: "top", n, to: "shield", text: `${k}：ブレイクの前に、山札の上から1枚ずつシールド化する` });
    if (/^マスター・/.test(k) && c.bt === s0.turn && n > 0) steps.push({ k: "oact", who: "me", zone: "battle", n, upTo: true, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `${k}：各ブレイクの前に、相手のクリーチャーを1体ずつ破壊する（${n}体）` });
    // 担当 s4：「このクリーチャーの各ブレイクの前に、〜」：ブレイクする数だけくり返す（攻撃を通す時にまとめて）
    const pb = n > 0 && n < 99 ? s4PreBreak(c.c) : null;
    if (pb) {
      const body = parseBody(/。$/.test(pb) ? pb : pb + "。");
      if (body.length && !body.every((x) => x.k === "manual" || x.k === "look")) for (let i = 0; i < n; i++) steps.push(...body.map((x) => ({ ...x, src: id })));
    }
    if (steps.length && opt.auto) queue([mkEff(id, c.n, steps, "attack")]);
    if (/G・ブレイカー$/.test(k) && kws.has(k)) afterAtkRef.current = [...afterAtkRef.current, { id, gself: true }];
  };
  const resolveAttack0 = () => {
    const s0 = live.current;
    if (!s0.atk) return;
    if (atkBxRef.current !== atkKeyOf(s0)) breakerExtras(s0); // 担当 atkorder：ふつうは resolveAttack が先に入れている
    const { id, target } = s0.atk;
    const c = s0.cards[id];
    if (vs && c && zoneOf(s0, id) === "battle") return vsAttack(s0, c);
    if (!vs && target !== "player" && c && zoneOf(s0, id) === "battle" && hasBwin(id, s0)) flash(`《${c.n}》がバトルに勝ったら、カードのメニューの「バトルに勝った時の能力を使う」で能力を使えます`, 5000);
    if (target !== "player" || !c || zoneOf(s0, id) !== "battle") return change("攻撃の終わり", (s) => (s.atk = null));
    const n = atkBreaks(s0);
    // 担当 e：「〜あれば、ゲームに勝つ。そうでなければ、その攻撃を中止する」（お目覚めメイ様）：条件を満たさなければブレイクしない
    {
      const ac = atkCancelOf(c.c);
      const pc = ac ? parseIf(ac) : null;
      if (pc && ifOk(pc, s0, { src: id }) === false) {
        flash(`《${c.n}》：条件（${ac}）を満たしていないので、その攻撃は中止しました`, 4000);
        return change("攻撃の中止", (s) => (s.atk = null));
      }
    }
    // 攻撃してブロックされなかった時（一人回しの相手はブロックしない）
    if (opt.auto) startFx(id, "unblk");
    s5AtkFx("unblk", { id }); // 担当 s5：「自分の〜が攻撃してブロックされなかった時」
    if (s0.opp > 0 && opt.auto) setTimeout(() => startFx(id, "brk"), 0); // シールドをブレイクした時（担当 c）
    if (s0.opp > 0 && opt.auto) setTimeout(() => queue(allyBrkC5(live.current).map((d) => mkEff(d.src, d.name, d.steps, "allybrk"))), 0); // 担当 c（4回目）：自分のクリーチャーがシールドをブレイクした時（src/fx/c5.js）
    const pk = s0.atk.pick && s0.atk.pick.length && n < s0.opp ? brkPickOf(s0.atk.pick, s0.opp, n) : null;
    if (s0.opp > 0)
      change(`《${c.n}》の攻撃：シールドを${Math.min(n, s0.opp)}枚ブレイク${n >= 99 ? "（ワールド・ブレイカー）" : ""}${pk ? pickText(pk) : ""}`, (s) => {
        s.opp = Math.max(0, s.opp - n);
        s.atk = null;
        s.brk = [...(s.brk || []), id];
        s.lastBrk = { id, n: Math.min(n, s0.opp) };
        b7Brk(s, b7Key(s), Math.min(n, s0.opp)); // 担当b（6回目）：このターンに自分のクリーチャーがブレイクした数
        if (kiriCards(s).length) s.kiri = c.n;
      });
    else {
      change(`《${c.n}》でダイレクトアタック`, (s) => {
        if (!s.win) s.win = s.turn || 1;
        s.atk = null;
      });
      flash(`ダイレクトアタック！ ${s0.turn || 1}ターン目で勝ちです`, 5000);
    }
  };
  // 攻撃の終わりに誘発する能力（ダグラジャパニカンなど）
  const afterAtkRef = useRef([]); // 「攻撃の後、このクリーチャーを破壊する」などの予約
  const atkEnd = (id) => {
    // G・ブレイカー：その攻撃の後、自分のシールドをすべてブレイクする（S・トリガーは使える）
    if (afterAtkRef.current.some((a) => a.id === id && a.gself)) {
      afterAtkRef.current = afterAtkRef.current.filter((a) => !(a.id === id && a.gself));
      const ids = live.current.z.shield.slice();
      if (ids.length) {
        const got = ids.flatMap((x) => [x, ...(live.current.cards[x].under || [])]);
        markGrant(got);
        change(`G・ブレイカー：自分のシールドを${ids.length}枚すべてブレイク`, (s) => ids.forEach((x) => place(s, x, "hand")));
        if (opt.auto) queue(brokenEffs(got));
      }
    }
    let due = afterAtkRef.current.filter((a) => a.id === id);
    // 担当 a（12回目）：その攻撃の終わりに、自分のドラグハートをすべてクリーチャー側に裏返し、アンタップする（爆炎龍覇 モルトSAGA。このクリーチャーが離れていても）
    if (due.some((a) => a.to === "dhflip")) {
      afterAtkRef.current = afterAtkRef.current.filter((a) => !(a.id === id && a.to === "dhflip"));
      due = due.filter((a) => a.to !== "dhflip");
      const s0 = live.current;
      const ids = s0.z.battle.filter((b) => s0.cards[b].up !== false && /ドラグハート/.test((s0.cards[b].c && s0.cards[b].c.t) || ""));
      const plan = ids.map((b) => {
        let c = s0.cards[b].c;
        for (let k = 0; k < 3 && !/クリーチャー/.test(c.t || ""); k++) {
          const o = flipName(c, "up") && oppCard(flipName(c, "up"));
          if (!o) break;
          c = o;
        }
        return [b, c];
      });
      const fl = plan.filter(([b, c]) => c !== s0.cards[b].c);
      change(ids.length ? `攻撃の終わり：自分のドラグハートをクリーチャー側に裏返し、アンタップ（${fl.length ? fl.map(([b, c]) => `《${s0.cards[b].n}》→《${c.n}》`).join("") : "裏返せるものなし"}）` : "攻撃の終わり：自分のドラグハートがありません", (s) =>
        plan.forEach(([b, c]) => {
          const fc = s.cards[b];
          s.cards[b] = { ...fc, tap: false, ...(c !== fc.c ? { n: c.n, c, flipFrom: { n: fc.n, c: fc.c }, cross: null } : {}) };
        })
      );
    }
    if (due.length) {
      afterAtkRef.current = afterAtkRef.current.filter((a) => a.id !== id);
      // 担当 a（13回目）：予約が2つ以上でも全部行う（同じものは1回。アンタップ・裏返し → 破壊してもよい → 破壊・手札に戻す の順。離れたらそこまで）
      const rk = (a) => (a.to === "grave" || a.to === "hand" ? 2 : a.to === "killMay" ? 1 : 0);
      const seen = new Set();
      due
        .filter((a) => !seen.has(a.to) && seen.add(a.to))
        .sort((a, b) => rk(a) - rk(b))
        .forEach((a) => {
          if (zoneOf(live.current, id) !== "battle") return;
          const nm = live.current.cards[id].n;
          if (a.to === "flip") runStep({ k: "flipself", src: id }); // 担当b（2回目）：その攻撃の後、コストの大きいほうに裏返す（覚醒）
          else if (a.to === "killMay") a.t === live.current.turn && queue([mkEff(id, nm, [{ k: "self", to: "grave", may: true, src: id, text: "攻撃の後、このクリーチャーを破壊する" }], "atkend")]); // 担当 a（12回目）：EX秘伝カツトンファー
          else if (a.to === "untap") change(`攻撃の後：《${nm}》をアンタップ`, (s) => (s.cards[id] = { ...s.cards[id], tap: false }));
          else change(`攻撃の後：《${nm}》を${a.to === "grave" ? "破壊" : "手札に戻す"}`, (s) => place(s, id, a.to));
        });
    }
    if (opt.auto) { const ae = s1AtkEnd(live.current, id, s1Ctx()).map((h) => mkEff(h.w, h.name, h.steps, "s1", { id })); if (ae.length) queue(ae); } // 担当 s1：自分のクリーチャーの攻撃の終わりに（src/fx/s1.js）
    if (!opt.auto || !live.current.cards[id] || zoneOf(live.current, id) !== "battle") return;
    startFx(id, "atkend");
  };
  // 担当 atkorder：「攻撃する時」に誘発した効果（相手が自分の画面で処理するもの＝「相手は自身の手札を2枚選び、捨てる」なども）を
  // すべて解決してから、ブロック・ブレイク・バトルへ進む（総合ルール：攻撃の宣言 → 攻撃時の能力の解決 → ブロック → バトル・ブレイク）。
  // 前は攻撃の宣言のすぐあとに相手へ攻撃（atk）を送っていたので、ゴツンマ＝ダンマで相手が手札を捨てる前にシールドがブレイクされていた
  const atkAckRef = useRef({ n: 0, pend: {} }); // 攻撃中に相手へ送った効果（aq）：相手の処理が終わると actack が来る
  const atkHoldRef = useRef(null); // { key, at, manual, t }：攻撃を通すのを待っている
  const resolveAtkRef = useRef(null);
  const mustAutoRef = useRef(null); // 担当 atkorder：選ぶ余地のない決まった選択（候補が選ぶ数以下）
  const mustDoneRef = useRef(new Set());
  const atkBxRef = useRef(""); // ブレイクの前の能力（ドラゴン・ブレイカーなど）を入れた攻撃
  const [atkHold, setAtkHold] = useState(false);
  const [atkHoldLong, setAtkHoldLong] = useState(false); // 相手の処理を15秒以上待っている（「待たずに進める」を出す）
  const atkKeyOf = (s0) => (s0 && s0.atk ? `${s0.turn || 0}:${s0.atkN || 0}` : "");
  // 自分の攻撃中に相手へ送る効果には番号を付けて、相手の処理が終わるのを待つ
  const atkAckTag = (msg) => {
    if (!vs || !msg || msg.t !== "act" || !live.current.atk || (vs && vsTurnRef.current === "opp")) return msg;
    const aq = `${vs.seat || ""}${Date.now().toString(36)}${++atkAckRef.current.n}`;
    atkAckRef.current.pend = { ...atkAckRef.current.pend, [aq]: Date.now() };
    return { ...msg, aq };
  };
  const atkAckDone = (aq) => {
    if (!aq || !atkAckRef.current.pend[aq]) return;
    const { [aq]: _d, ...rest } = atkAckRef.current.pend;
    atkAckRef.current.pend = rest;
  };
  // 受けた側：効果の処理（S・トリガーの宣言・待機の効果も）が落ち着いたら actack を返す（処理中は返さない。30分で見張りをやめる）
  const ackWhenCalm = (aq) => {
    let calm = 0;
    let n = 0;
    const t = setInterval(() => {
      n++;
      const busy = fxRef.current || trigAskRef.current || pendRef.current.length || busyRef.current;
      calm = busy ? 0 : calm + 1;
      if (calm >= 3 || n > 7200 || vsResultRef.current) {
        clearInterval(t);
        if (!vsResultRef.current && calm >= 3) vsSend({ t: "actack", aq });
      }
    }, 250);
  };
  const atkLocalBusy = () => !!(fxRef.current || pendRef.current.length || trigAskRef.current || busyRef.current);
  const atkOppBusy = () => oppAckBusy(atkAckRef.current.pend);
  const atkHoldStop = () => {
    const h = atkHoldRef.current;
    if (h) clearInterval(h.t);
    atkHoldRef.current = null;
    setAtkHold(false);
    setAtkHoldLong(false);
  };
  // 人が自分で「待たずに進める」を押したとき（相手が落ちた・返事が来ないとき用）
  const atkSkipWait = () => {
    if (!live.current.atk || atkLocalBusy()) return;
    atkAckRef.current.pend = {};
    atkHoldStop();
    change("相手の処理を待たずに攻撃を進めた", () => {});
    resolveAttack();
  };
  // 待つ：落ち着いたら自動で攻撃を通す。相手が処理中なら、人が「攻撃を通す」を押しても進めない（15秒たったら別の「待たずに進める」ボタンを出す）
  const holdAttack = (manual) => {
    const s0 = live.current;
    const key = atkKeyOf(s0);
    const h = atkHoldRef.current;
    if (h && h.key === key) {
      const g = atkGate({ local: atkLocalBusy(), opp: atkOppBusy(), cpu: cpuMode, waited: Date.now() - h.at });
      if (manual && g.msg) flash(g.msg, 4000);
      return !g.go;
    }
    if (h) atkHoldStop();
    let calm = 0;
    const t = setInterval(() => {
      const s1 = live.current;
      if (!s1.atk || atkKeyOf(s1) !== key || s1.atk.goneAsk || (vs && vsResultRef.current)) {
        if (!s1.atk) atkAckRef.current.pend = {}; // 攻撃が中断された
        return atkHoldStop();
      }
      calm = atkLocalBusy() || atkOppBusy() ? 0 : calm + 1;
      const hh = atkHoldRef.current;
      if (hh && !hh.long && atkGate({ local: atkLocalBusy(), opp: atkOppBusy(), cpu: cpuMode, waited: Date.now() - hh.at }).canSkip) {
        hh.long = true;
        setAtkHoldLong(true);
      }
      if (calm >= 2) {
        atkHoldStop();
        if (resolveAtkRef.current) resolveAtkRef.current(); // いまの画面の関数で（相手の盤面などが新しいもの）
      }
    }, 250);
    atkHoldRef.current = { key, at: Date.now(), manual: !!manual, t };
    setAtkHold(true);
    if (manual) flash("「攻撃する時」の効果の処理が終わってから、攻撃を通します", 3500);
    return true;
  };
  const resolveAttack = (ev) => {
    const s0 = live.current;
    if (!s0.atk) return;
    const manual = !!(ev && typeof ev === "object" && "type" in ev);
    // 担当 atkorder：攻撃時の効果（自分の画面・相手の画面）が終わるまで待つ
    if ((atkLocalBusy() || (vs && atkOppBusy())) && holdAttack(manual)) return;
    if (atkHoldRef.current) atkHoldStop();
    // ブレイクの前の能力（ドラゴン・ブレイカー・マスター・「各ブレイクの前に」）も、ブレイクより先に解決する
    const key = atkKeyOf(s0);
    if (atkBxRef.current !== key) {
      atkBxRef.current = key;
      breakerExtras(s0);
      if (atkLocalBusy() && holdAttack(false)) return;
    }
    atkAckRef.current.pend = {};
    const id = s0.atk && s0.atk.id;
    resolveAttack0();
    // 対戦で相手に送った攻撃は、相手の返事（atkres）が来てから攻撃の終わり
    if (id && !(vs && s0.cards[id] && zoneOf(s0, id) === "battle")) setTimeout(() => atkEnd(id), 0);
  };
  resolveAtkRef.current = resolveAttack;
  // 手札のカードを攻撃時の能力で使う
  const useAtk = (h, kind, why) => {
    const s0 = live.current;
    if (why) change(`《${s0.cards[h].n}》を条件外で使う（${why}）`, () => {}); // 担当 a20
    const at = s0.atk && s0.atk.id;
    const hn = s0.cards[h].n;
    if (kind === "chance") {
      const sp = [s0.cards[h].c, ...(s0.cards[h].c.b || [])].some((f) => /呪文/.test(f.t || ""));
      change(`アタック・チャンス：《${hn}》`, () => {});
      return doUse(h, sp ? spellTo(s0.cards[h].c) : "battle", sp ? "spell" : "creature", []);
    }
    // 攻撃中のクリーチャーが自分の能力で離れたときは、革命チェンジだけ使える（手札のクリーチャーが出て攻撃を続ける）
    const selfGone = !!at && zoneOf(s0, at) !== "battle" && s0.atk.gone === "self" && kind === "change";
    if (!at || (zoneOf(s0, at) !== "battle" && !selfGone)) return flash(s0.atk && s0.atk.gone === "other" ? "攻撃しているクリーチャーがほかの効果でバトルゾーンを離れたので、使えません" : "攻撃しているクリーチャーがバトルゾーンにいません");
    if (dreamBlocked(s0, h)) return flash("同じ名前のドリーム・クリーチャーがすでにバトルゾーンにいるので、《" + hn + "》は出せません", 3500);
    if (exileBlocked(s0, h)) return flash(`${exileBlocked(s0, h)}ので、《${hn}》は出せません`, 4000); // 担当 a20
    const an = s0.cards[at].n;
    if (kind === "invade") {
      const hz = zoneOf(s0, h);
      change(`${hz !== "hand" ? `S級侵略（${ZN[hz]}から）` : "侵略"}：《${hn}》を《${an}》の上に重ねる`, (s) => {
        const t = s.cards[at];
        s.z[hz] = s.z[hz].filter((x) => x !== h);
        s.z.battle[s.z.battle.indexOf(at)] = h;
        s.cards[at] = { ...t, under: [] };
        s.cards[h] = { ...s.cards[h], up: true, tap: true, under: [at, ...(t.under || []), ...(s.cards[h].under || [])], bt: -1 };
        s.atk = { ...s.atk, id: h };
      });
    } else {
      // S革命チェンジ（表向きのシールドから）は、攻撃していたクリーチャーを表向きでシールドへ。P革命チェンジ（超次元ゾーンから）は手札へ（仮）
      const hz = zoneOf(s0, h);
      const from = hz === "shield" ? "表向きのシールドの" : hz === "hyper" ? "超次元ゾーンの" : "手札の";
      change(selfGone ? `革命チェンジ：${from}《${hn}》を出す（《${an}》は自分の能力でバトルゾーンを離れている）` : `革命チェンジ：《${an}》と${from}《${hn}》を入れ替える`, (s) => {
        // 担当 qa4：出るカードが置換効果（相手のゾロ・ア・スタートなど）でバトルゾーンに出られないときは、入れ替えは失敗して何も起きない（公式Q&A 2026.6.12・総合ルール 701.26b）
        if (!selfGone && qa4RevFails(s, h)) return false;
        if (!selfGone) {
          if (hz === "shield") {
            place(s, at, "shield");
            s.cards[at] = { ...s.cards[at], up: true };
          } else place(s, at, "hand");
        }
        place(s, h, "battle", { tap: true });
        s.cards[h] = { ...s.cards[h], bt: -1 };
        s.atk = { ...s.atk, id: h };
      });
    }
    if (kind === "change" && !selfGone && zoneOf(live.current, h) !== "battle") return flash(`置換効果で《${hn}》がバトルゾーンに出られないので、革命チェンジは失敗しました（《${an}》がそのまま攻撃します）`, 4500); // 担当 qa4
    if (opt.auto) {
      startFx(h, "creature");
      if (kind === "change") {
        const rv = effFor(h, "rev");
        if (rv) queue([rv]);
        const fr = frSteps(h, true);
        if (fr.length) queue([mkEff(h, s0.cards[h].n, fr, "frev")]);
      }
    }
  };
  // 担当 qa4：革命チェンジで出るカードが、出る時の置換効果でバトルゾーン以外に行くか（写しで試す。noEnterRef の印は元にもどす）
  const qa4RevFails = (s, h) => {
    const t = clone(s);
    const had = noEnterRef.current.has(h);
    place(t, h, "battle", { tap: true });
    if (!had) noEnterRef.current.delete(h);
    return zoneOf(t, h) !== "battle";
  };
  // 相手の攻撃（ニンジャ・ストライクを使う場面）
  // 手札の同じ名前のカードは1つにまとめる
  const uniqHand = () => st.z.hand.filter((h, i) => st.z.hand.findIndex((x) => st.cards[x].n === st.cards[h].n) === i);
  const handCount = (n) => st.z.hand.filter((x) => st.cards[x].n === n).length;
  // 相手のクリーチャーが攻撃する時に誘発する能力（手札の「龍断ノ裁キ」「煌世主 サッヴァーク」、バトルゾーンのものなど）
  const oppAtkTrig = () => {
    if (!opt.auto) return;
    setTimeout(() => {
      const s0 = live.current;
      const list = ["hand", "battle"].flatMap((z) => s0.z[z].filter((id) => (z !== "battle" || s0.cards[id].up) && trigZone(s0.cards[id].c, "oppatk") === z).map((id) => effFor(id, "oppatk"))).filter(Boolean);
      // 担当 c（3回目）：「相手の（〜の）クリーチャーが（自分を）攻撃する時」（fx/c4.js の oppAtkC4。対戦で攻撃するクリーチャーと攻撃先がわかるときだけ）
      const oaC4 = s0.oppAtk;
      if (oaC4 && typeof oaC4 === "object" && oaC4.vs)
        s0.z.battle.forEach((w) => {
          const wc = s0.cards[w];
          if (!wc.up || !wc.c || (wc.seal || []).length) return;
          oppAtkC4(wc.c).forEach((d) => {
            if (d.target && (d.target === "player") !== (oaC4.target === "player")) return;
            const ac = Object.keys(d.f).length ? oppCard(oaC4.by) : null;
            if (Object.keys(d.f).length && (!ac || !matchFilter(d.f, ac, "battle"))) return;
            list.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "oppatk"));
          });
        });
      // 革命0トリガー：クリーチャーが自分を攻撃する時、自分のシールドが1つもなければ、手札から使える
      const oa = s0.oppAtk;
      if (!s0.z.shield.length && !(oa && typeof oa === "object" && oa.target != null && oa.target !== "player"))
        s0.z.hand.forEach((h) => {
          const r0 = rev0Of(s0.cards[h].c);
          if (!r0 || r0.manual) return;
          list.push(mkEff(h, s0.cards[h].n, [{ k: "rev0", src: h, may: true, spell: !!r0.spell, civs: r0.civs, name: s0.cards[h].n, text: r0.text }], "rev0"));
        });
      list.push(...oniEndEffs(s0));
      list.push(...s5AtkEffs("oatk", s5OppAtkInfo(s0))); // 担当 s5：「相手のクリーチャーが攻撃した時」「自分のクリーチャーが攻撃された時」
      queue(list);
    }, 0);
  };
  // 鬼エンド：シールドが1つもないプレイヤーがいて、マナゾーンに指定の文明があれば、手札から唱えられる（攻撃するのはどちらのクリーチャーでもよい）
  const oniEndEffs = (s0) => {
    const os = oppSnapRef.current;
    const oppNone = vs ? !!os && Array.isArray(os.shield) && os.shield.length === 0 : s0.opp === 0;
    if (s0.z.shield.length && !oppNone) return [];
    const have = new Set(s0.z.mana.flatMap((m) => mCivs(s0, m)));
    return s0.z.hand
      .filter((h, i) => s0.z.hand.findIndex((y) => s0.cards[y].n === s0.cards[h].n) === i)
      .map((h) => ({ h, o: oniEndOf(s0.cards[h].c) }))
      .filter(({ o }) => o && o.civs.every((v) => have.has(v)))
      .map(({ h, o }) => mkEff(h, s0.cards[h].n, [{ k: "rev0", src: h, may: true, spell: true, name: s0.cards[h].n, text: o.text, label: "鬼エンド" }], "onien"));
  };
  const oppAttack = () => {
    change("相手のクリーチャーが攻撃", (s) => (s.oppAtk = true));
    oppAtkTrig();
  };
  // ニンジャ・ストライクが使えるか：マナがN枚以上で、書かれた文明がマナゾーンにあること
  const ninjaWhyOf = (s0, a) => ninjaWhy(a, { mana: s0.z.mana.length, manaCivs: new Set(s0.z.mana.flatMap((m) => mCivs(s0, m))), swapN: a.k === "ninja" ? 0 : nSwapIds(s0, a.n).length, used: s0.oppAtk && typeof s0.oppAtk === "object" ? s0.oppAtk.nj : undefined }); // 担当 a20：使えない理由（なければ ""）
  const ninjaOk = (s0, a) => {
    if (ninjaWhyOf(s0, a)) return false; // 担当 a20
    if (s0.z.mana.length < a.n) return false;
    if (!a.civs) return true;
    const have = new Set(s0.z.mana.flatMap((m) => mCivs(s0, m)));
    return a.anyCiv ? a.civs.some((v) => have.has(v)) : a.civs.every((v) => have.has(v));
  };
  // ニンジャ・チェンジ／ニンジャ・K：入れ替える（手札に戻す）自分のコストN以上のメカかシノビ
  const nSwapIds = (s0, n) => s0.z.battle.filter((id) => s0.cards[id].up !== false && isCreature(s0.cards[id].c) && (costOf(s0.cards[id].c) || 0) >= n && (matchFilter({ word: "メカ" }, s0.cards[id].c, "battle") || matchFilter({ word: "シノビ" }, s0.cards[id].c, "battle")));
  const nSwap = (h, a, why) => {
    const nm = live.current.cards[h].n;
    change(`${a.k === "nchange" ? "ニンジャ・チェンジ" : "ニンジャ・K"}：《${nm}》を使う${why ? "（条件外）" : ""}`, (s) => void (s.oppAtk = { ...(s.oppAtk && typeof s.oppAtk === "object" ? s.oppAtk : {}), nj: (s.oppAtk && s.oppAtk.nj) || "swap" })); // 担当 a20：この攻撃中に使ったニンジャ能力
    const pick = { k: "pick", from: "battle", n: 1, may: true, to: "hand", only: nSwapIds(live.current, a.n), f: {}, cond: `自分のコスト${a.n}以上のメカまたはシノビ` };
    if (a.k === "nchange") queue([mkEff(h, nm, [pick, { k: "self", to: "battle", etb: true, ifPrev: true, src: h }], "ninja")]);
    else queue([mkEff(h, nm, [pick, { k: "self", to: "cast", ifPrev: true, src: h }], "ninja")]);
  };
  const ninja = (h, why) => {
    change(`ニンジャ・ストライク：《${live.current.cards[h].n}》をコストを支払わずに召喚${why ? "（条件外）" : ""}`, (s) => {
      s.oppAtk = { ...(s.oppAtk && typeof s.oppAtk === "object" ? s.oppAtk : {}), nj: "ninja" }; // 担当 a20：1回の攻撃に1回まで
      place(s, h, "battle");
      s.cards[h] = { ...s.cards[h], ninja: true };
    });
    if (opt.auto) startFx(h, "creature");
    { const hc = live.current.cards[h] && live.current.cards[h].c; if (opt.auto && hc && [hc, ...(hc.b || [])].some((f) => (f.r || []).includes("シノビ"))) queue(live.current.z.battle.filter((b) => live.current.cards[b].up !== false && live.current.cards[b].c && !(live.current.cards[b].seal || []).length).flatMap((b) => ninjaA18(live.current.cards[b].c).map((a) => mkEff(b, live.current.cards[b].n, a.steps.map((y) => ({ ...y, src: b })), "a18ninja")))); } // 担当 a18：「自分のシノビの「ニンジャ・ストライク」を使った時」
  };
  const oppAttackEnd = (turnEnd) => {
    oppAttackEnd0(turnEnd);
    // 一人回し：自分のターンを終えたあとの「相手のターンの終わり」は、そのまま次の自分のターンへ（「Nターン目へ」を押さなくてよい）
    if (turnEnd && !vs && live.current.ended) autoRef.current = true;
    if (turnEnd && opt.auto) {
      // 相手のターン中に予約した「そのターンの終わりに〜」
      const lo = fxaLater(live.current, true);
      if (lo.length) change("相手のターンの終わりの予約を処理する", (s) => (s.later = (s.later || []).filter((r) => !r.opp)));
      queue([...trigEffs("oppend"), ...mgEffs(live.current, "oppend"), ...lo.map((r) => ({ ...mkEff(r.src, r.name, r.steps, "eot"), moved: r.moved }))]);
      queue(s5TurnEffs("oppend")); // 担当 s5
    }
  };
  const oppAttackEnd0 = (turnEnd) =>
    change(turnEnd ? (live.current.z.battle.some((id) => live.current.cards[id].ninja) ? "相手のターンの終わり（ニンジャ・ストライクで出たシノビを山札の下へ）" : "相手のターンの終わり") : "相手の攻撃の終わり", (s) => {
      s.oppAtk = false;
      if (turnEnd)
        s.z.battle.filter((id) => s.cards[id].ninja).forEach((id) => {
          place(s, id, "deck", { bottom: true });
          s.cards[id] = { ...s.cards[id], ninja: false };
        });
    });
  // ブロックできる：相手の攻撃中で、まだブロックしていないとき、アンタップしているブロッカー
  const canBlock = (id) => {
    const c = st.cards[id];
    if (!(!!st.oppAtk && !(st.oppAtk && st.oppAtk.blocked) && !multi && !fx && c.up && !c.tap && !(c.seal || []).length && isCreature(c.c) && !blockedBy(c.c, "block", id))) return false;
    const k = kwsOf(id);
    const a = typeof st.oppAtk === "object" ? st.oppAtk : {};
    // 攻撃されているクリーチャー自身は、ブロッカーを使うクリーチャーとして選べない（507.1a）
    if (a.vs && a.target !== "player" && a.target != null) {
      const tid = st.z.battle[a.target] && (!a.tname || st.cards[st.z.battle[a.target]].n === a.tname) ? st.z.battle[a.target] : st.z.battle.find((x) => st.cards[x].n === a.tname);
      if (tid === id) return false;
    }
    const ac = a.by && typeof oppCard === "function" ? oppCard(a.by) : null;
    // ○ステルス：自分（ブロックする側）のマナゾーンにその文明があれば、攻撃しているクリーチャーはブロックされない
    const myCivs = new Set(st.z.mana.flatMap((m) => mCivs(st, m)));
    if ((a.ak || []).some((x) => { const q = x.match(/^((?:[光水闇火]|自然)(?:・(?:[光水闇火]|自然))*)ステルス$/); return q && q[1].split("・").some((v) => myCivs.has(v)); })) return false;
    // 「このクリーチャーはブロックされない」など（担当 c）
    if (ac && noBlock(ac, c.c, { bp: (boardStats(st)[id] || {}).power, ap: a.ap })) return false;
    // 担当 s2：攻撃する側の場の「自分の水のコマンドはブロックされない」など（相手の盤面のカードを見る）
    {
      const os = vs ? oppSnapRef.current : null;
      if (ac && os && (os.battle || []).some((o) => o && o.n && oppCard(o.n) && teamNoBlockS2(oppCard(o.n), ac, { bp: (boardStats(st)[id] || {}).power, ap: a.ap, self: o.n === a.by }))) return false;
    }
    if (ac && s7BlkBan(ac, id, a)) return false; // 担当 s7：「パワー5000以下のクリーチャーにブロックされない」「自分の水のコマンドはブロックされない」「攻撃またはブロックされない」など
    if ((a.ak || []).includes("ブロックされない")) return false; // 付いているオーラなどで「ブロックされない」
    if (k.has("ブロッカー")) return true;
    // ドラゴン・ブロッカー／火・自然ブロッカーなど：攻撃しているのがドラゴン（その文明）のときだけブロックできる（攻撃しているカードがわからなければブロックできるものとする）
    return [...k].some((x) => {
      if (x === "ドラゴン・ブロッカー") return !ac || matchFilter({ word: "ドラゴン" }, ac, "battle");
      const q = x.match(/^((?:[光水闇火]|自然)(?:・(?:[光水闇火]|自然))*)ブロッカー$/);
      return q && (!ac || bzCivs(ac).some((v) => q[1].split("・").includes(v)));
    });
  };
  const block = (id) => {
    change(`《${st.cards[id].n}》でブロック`, (s) => {
      s.cards[id] = { ...s.cards[id], tap: true };
      if (s.oppAtk) s.oppAtk = { ...(typeof s.oppAtk === "object" ? s.oppAtk : {}), blocked: id };
    });
    if (vs && st.oppAtk && st.oppAtk.vs) {
      const a = st.oppAtk;
      // ブロックしたクリーチャーとのバトルも自動で決める
      const r = a.ap != null ? vsBattle(id, { ...a, blocked: id }) : null;
      vsSend({ t: "atkres", blocked: st.cards[id].n, ...(r ? { battle: true, ...r } : {}) });
    }
    if (opt.auto) startFx(id, "block");
    s5AtkFx("block", { id }); // 担当 s5：「自分の〜がブロックした時」
    if (opt.auto) startFx(id, "tapped");
  };
  // ---------- 対戦 ----------
  const vsSend = (msg) => vs && vsSendMsg(vs.room, vs.seat, atkAckTag(msg), () => flash("通信が不安定です。相手に送れるまで送り直しています", 3000)).catch(() => flash("相手に送れませんでした。通信を確かめてください", 4000)); // 担当 hunt4：送り直す
  const vsBegin = (first, seat) => {
    // 待合画面で「対戦開始」を押していないときの開始（部屋に2人そろった合図など）は無視する
    if (!readyRef.current) return;
    readyRef.current = false;
    setVsReady(false);
    startingRef.current = false;
    oppKeyRef.current = { k: "", seen: new Set(), buf: new Map() }; // 相手のデッキは毎ゲーム見分けなおす
    if (cpuSeenRef.current.size > 3000) cpuSeenRef.current = new Set(); // 担当 a21：続けて対戦しても大きくなり続けないように（見分けに対戦の番号が入っているので消してよい）
    zmDrewRef.current = false;
    setVsPhase("game");
    setGameNo((g) => g + 1);
    setSplash(null);
    reset(first === seat);
    setVsTurn(first === seat ? "me" : "opp");
    setVsReqs([]);
    setVsWait(null);
    setOppSnap(null);
    setOppLog([]);
    vsSnapRef.current.last = "";
    setVsResult(null);
    vsResultRef.current = null; // 担当 a21：前の対戦の勝ち負けを消す（残っていると、同じ部屋の2戦目から効果を処理せず・とどめでも終わらなかった）
    setCoin({ first: first === seat, key: Date.now() });
  };
  // 勝ち負けが決まった（reason：direct＝とどめの攻撃／deckout＝山札切れ／resign＝投了）
  const vsFinish = (win, reason) => {
    if (vsResultRef.current) return;
    // 担当 お手本：1試合のまとめ（勝ち方・序盤の動きなど）を残して、ゲームの考え方を学ぶ（cpuPrinciples.js）。自分の画面とCPUの画面の両方
    if (vs && labOn()) {
      try {
        const an = analyzeDeck(rows);
        const fin = Object.keys(an.roles).filter((n) => an.roles[n] === "fin");
        let opp = "";
        if (cpuMode) opp = (cpuRef.current.pred && cpuRef.current.pred.type) || "";
        else {
          const j = JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null");
          if (cpuRoom() && j && Array.isArray(j.cards)) opp = analyzeDeck(j.cards.map((x) => ({ n: x.n, q: x.q, c: cardDb ? findCard(cardDb, x.n) : null }))).type;
        }
        const es = [...(hist.old || []), ...hist.entries.slice(1, hist.idx + 1)].map((e) => ({ l: e.label, t: e.turn })); // 担当 a21：消した古い操作も入れる
        recordGameSummary(summarizeGame(es, { won: win, reason, me: an.type, opp, fin, tags: (n) => { const x = rows.find((y) => y.n === n); return x && x.c ? cardTags(x.c) : {}; } }));
      } catch (err) {
        console.error("game summary", err);
      }
      // CPUがコンボを始めたのに、ゴールまで行けずに負けた：何が悪かったか1つだけ聞く（質問の数の決まりは askCpu が守る）
      const ct = cpuMode && cpuRef.current.comboTry;
      if (ct && !ct.done && !win) askCpu({ kind: "cpufb", qk: `combo:${ct.goal}:${Date.now().toString(36).slice(0, 6)}`, keys: [(cpu && cpu.name) || ALL_ME], q: "コンボがうまくいかなかったよ。何が悪かったと思う？", t: ct.text });
      if (cpuMode) cpuRef.current.comboTry = null;
    }
    if (learnOn()) {
      // 短いゲームで見分けがつかないまま終わったときも、見えたカードで記録を決めて、ためていたログを入れる
      const ok = oppKeyRef.current;
      if (!ok.k && ok.seen.size) {
        ok.k = resolveOppKey([...ok.seen], null);
        if (ok.k) {
          recordOppLog(ok.k, [...ok.buf.values()], cpuSeenRef.current);
          recordSeen(ok.k, [...ok.seen]);
        }
        ok.buf.clear();
      }
      recordGame(ok.k);
    }
    if (cpuRoom()) {
      // 対戦後のCPUの質問：あなたのデッキのタイプ（デッキごとに1回）・CPUの動きで変だったところ
      const mk = myKey();
      const pm = loadProfiles()[mk];
      if (!(pm && pm.notes && pm.notes.arch)) askQ({ kind: "deck", qk: `deck:${mk}`, keys: [mk], q: `${win ? "負けちゃった！" : "勝ったよ！"}ところで、あなたのデッキ（${mk.replace(/^自分：/, "")}）は何デッキ？` });
      const cp = cpuJobProf();
      if (cp) askQ({ kind: "cpufb", qk: `cpufb:${meSeenRef.current.gid}`, keys: [cp], q: "今の対戦で、CPUの動きに変なところはあった？" });
    }
    const r = { win, reason, turn: live.current.turn || 1, saved: false };
    vsResultRef.current = r;
    setVsResult(r);
    setTurnBanner(null);
    // 勝負がついたら、処理中・待機中の効果や宣言・返事待ちをすべて片づける（画面に残って対戦が終わらないことがないように）
    pendRef.current = [];
    setF(null);
    setTrigAsk(null);
    setPay(null);
    setEvo(null);
    clearInterval(trigWaitRef.current);
    trigWaitRef.current = null;
    atkEndWaitRef.current = [];
    vsWaitRef.current = null;
    setVsWait(null);
    // この部屋の戦績に入れる（相手のデッキは相手が使っているデッキの名前。待合画面で直せる）
    setRoomRec((l) => [...l, { k: Date.now(), win, reason, turn: r.turn, first: !!(vs && vs.first === vs.seat), myDeck: deckName, deckId, oppDeck: oppDeckRef.current || "", saved: false }]);
    setSplash({ win, key: Date.now() });
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(win ? [80, 60, 80] : 200);
  };
  // カードの効果で勝つ：相手に知らせて、相手が「負けない／勝てない」効果を使わなければ勝ち（返事がなければ8秒で勝ち）
  const vsWinPendRef = useRef(null);
  const winBlockRef = useRef(new Set());
  const vsDeclareWin = (nm) => {
    if (vsWinPendRef.current || vsResultRef.current) return;
    vsWinPendRef.current = nm;
    vsSend({ t: "won", by: nm });
    setTimeout(() => {
      if (vsWinPendRef.current !== nm) return;
      vsWinPendRef.current = null;
      vsFinish(true, "effect");
    }, 8000);
  };
  const vsResign = () => {
    if (!window.confirm("投了しますか？（負けになります）")) return;
    vsSend({ t: "end", reason: "resign" });
    vsFinish(false, "resign");
  };
  const vsEnter = async (passArg) => {
    const pass = (typeof passArg === "string" ? passArg : vsPass).trim();
    if (pass.length < 4) return setVsErr("合言葉は4文字以上にしてください");
    setVsBusy("部屋に入っています…");
    setVsErr("");
    try {
      const room = await roomKey(pass);
      const r = await vsJoin(room);
      // 担当 hunt4：同じ部屋の対戦の途中で画面を再読み込みしていたら、覚えていた盤面から続ける（相手がまだ同じ対戦をしているときだけ）
      {
        let sv = null;
        try { sv = JSON.parse(localStorage.getItem(VS_RESUME) || "null"); } catch { sv = null; }
        if (sv && sv.room === room && sv.seat === r.seat && sv.e && sv.e.st && Date.now() - (sv.at || 0) < 12 * 3600 * 1000) {
          const pl = await vsPoll(room, r.seat, r.len).catch(() => null);
          const o = pl && pl.opp;
          if (o && o.ph === "game" && o.g === sv.g) {
            vsSince.current = Math.min(sv.since || 0, r.len);
            setVs({ room, seat: r.seat, first: sv.first || r.first });
            setVsOpen(false);
            setVsReady(false);
            readyRef.current = false;
            setGameNo(sv.g);
            setVsPhase("game");
            setVsTurn(sv.turn || null);
            setVsResult(null);
            vsResultRef.current = null;
            setOppLog(Array.isArray(sv.ol) ? sv.ol : []);
            setHist({ entries: [{ ...sv.e, label: `${sv.e.label}（再読み込みのあと、続きから）` }], idx: 0 });
            setVsBusy("");
            flash("対戦の続きから再開しました", 4000);
            return;
          }
        }
        try { localStorage.removeItem(VS_RESUME); } catch { /* 入らなくてもよい */ }
      }
      vsSince.current = r.len;
      setVs({ room, seat: r.seat, first: r.first });
      setVsPhase("lobby");
      setVsReady(false);
      setGameNo(0);
      setRoomRec([]);
      setVsOpen(false);
    } catch (e) {
      setVsErr(VS_ERR[e.code] || VS_ERR[e.message] || `部屋に入れませんでした（${e.message}）`);
    }
    setVsBusy("");
  };
  // デッキタブの「対戦」から来たときは、入れてもらった合言葉の部屋にすぐ入る
  const vsAutoDone = useRef(false);
  useEffect(() => {
    if (!vsAuto || vsAutoDone.current) return;
    vsAutoDone.current = true;
    setVsPass(vsAuto);
    setVsOpen(true);
    vsEnter(vsAuto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vsAuto]);
  // デッキタブの「CPUと対戦」から来たときは、CPUと対戦の画面をすぐ開く
  useEffect(() => {
    if (cpuStart && labOn() && !cpu) setVsOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuStart]);
  // CPUと対戦：いま選んでいる記録（cpuProf）とCPUのデッキ（cpuDeck）。準備画面と待合画面の「CPUのデッキを変える」で使う
  const cpuSel = () => {
    const profs = loadProfiles();
    const cur = profs[cpuProf] || null;
    const useOpp = cpuDeck === "opp" && cur && Array.isArray(cur.dl) && cur.dl.length;
    // 保存しているデッキ（デッキ一覧）からも選べる
    let saved = [];
    try {
      saved = (JSON.parse(localStorage.getItem("deck_lists") || "[]") || []).filter((d) => d && Array.isArray(d.cards) && d.cards.length);
    } catch {
      saved = [];
    }
    const pickSaved = cpuDeck.startsWith("list:") ? saved.find((d) => "list:" + d.id === cpuDeck) : null;
    const useCustom = cpuDeck === "custom" && cpuCustom;
    const deckCardsSel = useCustom ? cpuCustom.cards.map((x) => ({ n: x.n, q: x.q })) : useOpp ? cur.dl.filter((x) => Array.isArray(x)).map((x) => ({ n: x[0], q: x[1] })) : pickSaved ? pickSaved.cards.map((x) => ({ n: x.n, q: x.q })) : rows.map((x) => ({ n: x.n, q: x.q }));
    const dName = useCustom ? cpuCustom.name || "デッキ" : useOpp ? cpuProf.replace(/^(自分|相手)：/, "") : pickSaved ? pickSaved.name || "デッキ" : deckName || "デッキ";
    return { profs, cur, useOpp, saved, pickSaved, useCustom, deckCardsSel, dName };
  };
  // CPUの部屋を作って入る（このあと待合画面で自分のデッキを選んで「対戦開始」）
  const cpuGo = () => {
    const { cur, deckCardsSel, dName } = cpuSel();
    const id = Math.random().toString(36).slice(2, 10);
    // 担当 a21：いっぱいなら一時データを消してもう一度試す
    if (!lsSet("dmlog_cpu_job", JSON.stringify({ pass: "cpu:" + id, cards: deckCardsSel, prof: cur ? cpuProf : "", deckName: `CPU：${dName}` }), "CPUの準備")) return setVsErr("CPUの準備ができませんでした（端末の保存容量がいっぱいかもしれません）");
    setCpuJob(id);
    vsEnter("cpu:" + id);
  };
  const [cpuDeckPick, setCpuDeckPick] = useState(false); // 待合画面：CPUのデッキを選ぶ
  const vsLeave = () => {
    try { localStorage.removeItem(VS_RESUME); } catch { /* 入らなくてもよい */ } // 担当 hunt4
    setCpuJob(null);
    setVs(null);
    setVsPhase("lobby");
    setVsReady(false);
    setRoomRec([]);
    setSplash(null);
    setVsResult(null);
    vsResultRef.current = null;
    setOppSnap(null);
    setVsReqs([]);
    setVsWait(null);
    setVsTurn(null);
    setVsOpen(false);
  };
  // 無操作：end=false で警告を相手にも知らせる／true でルームを解散する
  idleEndRef.current = (end) => {
    if (!vs) return;
    if (end) {
      vsSend({ t: "idleend" });
      vsLeave();
      setTimeout(() => flash("無操作が続いたため、ルームを解散しました", 5000), 100);
    } else vsSend({ t: "idlew" });
  };
  const idleContinue = () => {
    idleDlRef.current = null;
    setIdleLeft(null);
    ownActRef.current = oppActRef.current = Date.now();
    vsSend({ t: "idleok" });
  };
  // 届いたメッセージ（自分が送ったものは無視）
  vsRecv.current = (m) => {
    if (!vs) return;
    if (m.t === "start") {
      setVs((v) => v && { ...v, first: m.first });
      return vsBegin(m.first, vs.seat);
    }
    if (m.from === vs.seat) return;
    if (m.t === "rewind") {
      // 相手が過去のターンまで巻き戻した：こちらも、そのときの盤面に戻る
      const es = hist.entries;
      const T = m.turn;
      let idx = 0;
      if (T) {
        // 相手（先攻なら T ターン目のはじめ）の直前にこちらが終えたターンの終了時の盤面
        const endTurn = m.first ? T - 1 : T;
        for (let i = es.length - 1; i >= 0; i--) if (es[i].turn === endTurn && /ターン目を終了/.test(es[i].label)) (idx = i), (i = -1);
      }
      rewindApply(idx, T ? "opp" : vs.first === vs.seat ? "me" : "opp");
      flash(`相手が${T ? `${T}ターン目` : "ゲーム開始"}のはじめまで巻き戻したので、こちらも巻き戻しました（「進む」で元に戻せます）`, 6000);
      return;
    }
    if (m.t === "idlew") {
      // 相手の画面で無操作の警告が出た：こちらも警告を出す
      if (!idleDlRef.current) {
        idleDlRef.current = Date.now() + IDLE_WARN * 1000;
        setIdleLeft(IDLE_WARN);
      }
      return;
    }
    if (m.t === "idleok") {
      idleDlRef.current = null;
      setIdleLeft(null);
      ownActRef.current = oppActRef.current = Date.now();
      return;
    }
    if (m.t === "idleend") {
      idleDlRef.current = null;
      setIdleLeft(null);
      vsLeave();
      setTimeout(() => flash("無操作が続いたため、ルームが解散されました", 5000), 100);
      return;
    }
    oppActRef.current = Date.now();
    if (m.t === "turn") {
      autoRef.current = true;
      setVsTurn("me");
      oppAttackEnd(true);
      showMyTurn();
    } else if (m.t === "atk") {
      change(`相手の《${m.by}》が${m.target === "player" ? (m.direct ? "とどめの攻撃" : "攻撃") : `《${m.tname}》を攻撃`}`, (s) => (s.oppAtk = { vs: true, by: m.by, target: m.target, tname: m.tname, breaks: m.breaks, pick: Array.isArray(m.pick) ? m.pick : null, direct: m.direct, ap: m.ap, ak: m.ak, am: m.am, next: !!m.next, bto: m.bto && ["grave", "mana", "deck"].includes(m.bto.to) ? m.bto : null }));
      oppAtkTrig();
      // このクリーチャーが攻撃された時（担当 c）
      if (m.target !== "player" && opt.auto) {
        const s1 = live.current;
        const tid = (s1.z.battle[m.target] && (!m.tname || s1.cards[s1.z.battle[m.target]].n === m.tname) ? s1.z.battle[m.target] : s1.z.battle.find((x) => s1.cards[x].n === m.tname)) || null;
        if (tid) startFx(tid, "attacked");
      }
    } else if (m.t === "skipturn") {
      // 担当b（3回目）：相手の《終末の時計 ザ・クロック》などで、このターンの残りをとばす（攻撃の結果などを待ってからターンを終える）
      skipRestRef.current = true;
      change(`相手の《${m.by || "カード"}》の効果：このターンの残りをとばす`, () => {});
      flash(`相手の《${m.by || "カード"}》の効果で、このターンの残りをとばします（ターンの終わりの効果は起きません）`, 5000);
    } else if (m.t === "atkcancel") {
      if (live.current.oppAtk) change(`相手の《${m.by}》の攻撃が中断された（バトルゾーンを離れた）`, (s) => void (s.oppAtk = false));
      flash(`相手の《${m.by}》がバトルゾーンを離れたので、攻撃は中断されました`, 4000);
    } else if (m.t === "atkres") {
      const wid0 = vsWaitRef.current ? vsWaitRef.current.id : null;
      vsWaitRef.current = null;
      setVsWait(null);
      if (m.lose) {
        change("とどめの攻撃が通った", (s) => (s.win = s.win || s.turn || 1));
        vsFinish(true, "direct");
      } else if (m.battle && m.myDies != null) {
        // 相手の画面で決まったバトルの結果を反映する
        const wid = wid0;
        if (m.atkDies && wid && live.current.z.battle.includes(wid)) change(`バトル：《${live.current.cards[wid].n}》は破壊された（相手の《${m.mine}》${m.mp}）`, (s) => place(s, wid, "grave"));
        if (!m.atkDies && m.foeT > 0 && wid && live.current.z.battle.includes(wid)) change(`《${live.current.cards[wid].n}》のパワーはこのターン-${m.foeT}（相手の《${m.mine}》）`, (s) => (s.tmp = [...(s.tmp || []), qa6TurnMinusTmp(wid, +m.foeT, `相手の《${m.mine}》`, "turn")])); // 担当 qa6：ジャリ
        // マスター・マッハファイター：出たターンにバトルに勝った時、アンタップし、相手のシールドを1つブレイクする
        if (m.myDies && !m.atkDies && wid && live.current.z.battle.includes(wid) && live.current.cards[wid].bt === live.current.turn && kwsOf(wid).has("マスター・マッハファイター")) {
          change(`マスター・マッハファイター：《${live.current.cards[wid].n}》をアンタップし、相手のシールドを1つブレイク`, (s) => (s.cards[wid] = { ...s.cards[wid], tap: false }));
          if (oppSnap && oppSnap.shield.length) vsSend({ t: "act", by: live.current.cards[wid].n, text: "マスター・マッハファイター：シールドを1つブレイクする", who: "rand", zone: "shield", n: 1, to: "hand", brk: true });
        }
        // バトルに勝った時（バラギアラ-MAX など）
        if (m.myDies && !m.atkDies && wid) bwinFx(wid);
        if (wid) setTimeout(() => s1BattleFx(wid), 0); // 担当 s1：バトルする時
        flash(`${m.blocked ? `相手は《${m.blocked}》でブロック。` : ""}バトル：${m.myDies && m.atkDies ? "相打ち" : m.atkDies ? "あなたのクリーチャーが破壊されました" : m.myDies ? `相手の《${m.mine}》が破壊されました` : "どちらも残りました"}`, 5000);
      } else {
        if (m.broke && wid0) change(`相手のシールドを${m.broke}枚ブレイク`, (s) => ((s.lastBrk = { id: wid0, n: m.broke }), b7Brk(s, b7Key(s), m.broke)));
        if (m.broke > 0) zrushOpp();
        if (m.broke > 0 && opt.auto) { const ol = oppShieldLeftC5(live.current, m.broke).map((d) => mkEff(d.src, d.name, d.steps, "oppshleave")); if (ol.length) queue(ol); } // 担当 c（4回目）：相手のシールドが離れた時（src/fx/c5.js）
        flash(m.saved ? `相手は《${m.saved}》の効果で、負けるかわりに効果を使いました` : m.blocked ? `相手は《${m.blocked}》でブロックしました（バトルの結果はお互いに手で処理）` : m.broke != null ? `相手のシールドを${m.broke}枚ブレイクしました` : "相手が攻撃を受けました（バトルの結果はお互いに手で処理）", 5000);
      }
      // ブロックされた時・バトルに勝った時／負けた時・シールドをブレイクした時（担当 c）
      if (wid0 && opt.auto && live.current.cards[wid0]) {
        if (m.blocked) startFx(wid0, "blocked");
        if (m.blocked) s5AtkFx("blocked", { id: wid0 }); // 担当 s5
        if (m.battle && m.myDies != null && m.atkDies && !m.myDies) startFx(wid0, "blose");
        if (m.broke > 0 && live.current.z.battle.includes(wid0)) startFx(wid0, "brk");
        if (m.broke > 0) queue(allyBrkC5(live.current).map((d) => mkEff(d.src, d.name, d.steps, "allybrk"))); // 担当 c（4回目）：自分のクリーチャーがシールドをブレイクした時（src/fx/c5.js）
      }
      // 攻撃してブロックされなかった時（シールドをブレイクした・とどめの攻撃）
      if (!m.blocked && !m.battle && wid0 && opt.auto && live.current.z.battle.includes(wid0)) startFx(wid0, "unblk");
      if (!m.blocked && !m.battle && wid0 && live.current.z.battle.includes(wid0)) s5AtkFx("unblk", { id: wid0 }); // 担当 s5
      // 攻撃の終わりの能力（攻撃したクリーチャーがまだバトルゾーンにいるとき）
      // 相手がS・トリガーなどを処理しているときは、それが終わってから（trigdone）
      if (!m.lose && wid0) {
        if (m.trig && m.broke > 0) atkEndWaitRef.current = [...atkEndWaitRef.current, wid0];
        else setTimeout(() => atkEnd(wid0), 100);
      }
    } else if (m.t === "trigdone") {
      const ids = atkEndWaitRef.current;
      atkEndWaitRef.current = [];
      ids.forEach((id, k) => setTimeout(() => atkEnd(id), 100 + k * 50));
    } else if (m.t === "won") {
      // 相手がカードの効果で勝つ：「相手が勝つ時、かわりに」「相手は勝てない」があれば使う
      if (vsResultRef.current) return;
      const saved = loseSave("oppwin");
      if (saved) {
        vsSend({ t: "wonno", by: saved });
        flash(`相手の《${m.by || "カード"}》の効果で勝たれるところを、《${saved}》の効果で防ぎました`, 5000);
        return;
      }
      vsSend({ t: "wonok" });
      flash(`相手の《${m.by || "カード"}》の効果で、ゲームに負けました`, 5000);
      vsFinish(false, "oppeffect");
    } else if (m.t === "wonok") {
      if (vsWinPendRef.current) {
        vsWinPendRef.current = null;
        vsFinish(true, "effect");
      }
    } else if (m.t === "wonno") {
      const nm = vsWinPendRef.current;
      vsWinPendRef.current = null;
      if (nm) winBlockRef.current.add(`${nm}:${live.current.turn}`);
      change(`相手の《${m.by || "カード"}》の効果で、ゲームに勝てなかった`, (s) => void delete s.win);
      flash(`相手の《${m.by || "カード"}》の効果で、ゲームに勝てませんでした`, 5000);
    } else if (m.t === "lost") {
      flash(`相手が《${m.by || "カード"}》の効果でゲームに負けました`, 5000);
      vsFinish(true, "oppefflose");
    } else if (m.t === "end") {
      // 相手が負けた（投了・山札切れ）
      vsFinish(true, m.reason === "deckout" ? "oppdeckout" : "oppresign");
    } else if (m.t === "peek") {
      // 相手の効果であなたの手札が見られる（見せるのはこの時だけ）
      const names = live.current.z.hand.map((id) => live.current.cards[id].n);
      vsSend({ t: "peeka", names });
      flash(`相手の《${m.by || "カード"}》の効果で、あなたの手札が相手に見られました`, 4500);
    } else if (m.t === "osdone") {
      // 相手の「相手のターンのはじめに」の効果が終わった：ターンのはじめのドロー
      if (osWaitRef.current) {
        osWaitRef.current = false;
        if (!fxRef.current && !pendRef.current.length) turnDraw();
      }
    } else if (m.t === "zoroOrd") {
      // 担当 qa5：相手（ゾロ・ア・スタートの持ち主）が決めた、超次元ゾーンから出す順番
      zoroOrdRef.current = Array.isArray(m.names) ? m.names : null;
      flash(`相手が、次のターンのはじめに出す順番を決めました：${(m.names || []).map((n) => `《${n}》`).join("→")}`, 4000);
    } else if (m.t === "osgo") {
      // 相手のターンが始まった（アンタップが済んだ）：自分の「相手のターンのはじめに」の効果
      setTimeout(oppStartGo, 0);
    } else if (m.t === "seal") {
      // 相手の効果で、自分のクリーチャーすべてに封印をつける（山札の上から1枚ずつ裏向きで）
      const n0 = Math.max(1, Math.min(10, m.n || 1));
      if (m.low) { // 担当 qa5：パワーが一番小さいクリーチャーすべてに（禁断の轟速 ブラックゾーン）
        const bsL = boardStats(live.current);
        const tg = qa5SealTargets(live.current, (id) => (bsL[id] ? bsL[id].power : null), isCreature);
        if (!tg.length) return void flash(`相手の《${m.by || "カード"}》の効果：封印を付けるクリーチャーがいません`, 3500);
        change(`相手の《${m.by || "カード"}》の効果で、パワーが一番小さい${tg.map((id) => `《${live.current.cards[id].n}》`).join("")}に封印を${n0}つ付ける`, (s) => { const keep = s.z.battle; s.z.battle = tg; sealAll(s, n0); s.z.battle = keep; });
        return void flash(`相手の《${m.by || "カード"}》の効果で、${tg.map((id) => `《${live.current.cards[id].n}》`).join("")}に封印が付きました`, 4500);
      }
      change(`相手の《${m.by || "カード"}》の効果で、自分のクリーチャーすべてに封印を${n0}つ付ける`, (s) => sealAll(s, n0));
      flash(`相手の《${m.by || "カード"}》の効果で、自分のクリーチャーに封印が${n0}つ付きました`, 4500);
    } else if (m.t === "loop") {
      // 担当 loop2：相手への効果は1つの通信にまとめて届く（acts × n）。相手のカードは有限なので ACT_CAP 回まで、何も変わらなくなったら止める
      const head = m.shown && m.name ? `相手がループ「${m.name}」を1周見せたので、${m.times}回くり返したことにします` : m.kind === "do" ? `相手がループ「${m.name}」を${m.times}回行いました` : `相手がループを宣言：合計${m.times}回くり返す`;
      change(`${head}（1周ごとに${m.res || "盤面は変わらない"}）：「${m.text}」`, () => {});
      const acts = Array.isArray(m.acts) ? m.acts : [];
      const rounds = Math.min(+m.n || 0, ACT_CAP);
      let done = 0;
      for (let r = 0; r < rounds && acts.length; r++) {
        const before = JSON.stringify([live.current.z, waitCount(stockNow())]);
        acts.forEach((a) => vsRecv.current && vsRecv.current(a));
        done++;
        if (r > 0 && JSON.stringify([live.current.z, waitCount(stockNow())]) === before) break; // 何も変わらない（もうカードがない）
      }
      flash(`${head}（1周ごとに${m.res || "盤面は変わらない"}${done ? `。相手への効果を${done}回分受けました` : ""}）`, 6000);
    } else if (m.t === "shpeek") {
      // 相手の効果で、自分のシールドを1つ見られる（見せるのはその1つだけ）
      // 番号は sh（i はメッセージの通し番号に使われる）
      const id = live.current.z.shield[m.sh];
      vsSend({ t: "shpeeka", sh: m.sh, n: id != null ? live.current.cards[id].n : null });
      flash(`相手の《${m.by || "カード"}》の効果で、あなたのシールドを1つ（左から${(m.sh || 0) + 1}つ目）見られました`, 4500);
    } else if (m.t === "shpeeka") {
      setOshv((o) => (o && o.i === m.sh ? { ...o, n: m.n } : o));
    } else if (m.t === "gtop") {
      // 相手のガチンコ・ジャッジ：山札の上のカードを見せて、山札の一番下へ
      const s0 = live.current;
      const t = s0.z.deck[0];
      vsSend({ t: "gtopa", n: t ? s0.cards[t].n : null });
      if (t) change(`ガチンコ・ジャッジ（相手の《${m.by || "カード"}》）：山札の上の《${s0.cards[t].n}》を見せて、山札の一番下へ`, (s) => (s.z.deck = [...s.z.deck.slice(1), t]));
    } else if (m.t === "s7top") {
      // 相手の 7777777：山札の上から3枚を表向きにして見せる（相手が1枚選ぶまで見ているカードに置く）
      const s0 = live.current;
      const ids = s0.z.deck.slice(0, m.n || 3);
      change(`相手の《${m.by || "7777777"}》：山札の上から${ids.length}枚を表向きにする`, (s) => {
        s.lookFrom = "deck";
        s.lookUp = true;
        ids.forEach((id) => place(s, id, "look"));
        markReveal(s, ids, m.by);
        s.s7Ids = ids; // 相手が選ぶまで持っておく（戻してしまっても s7do で山札の下へ）
      });
      vsSend({ t: "s7topa", names: ids.map((id) => s0.cards[id].n) });
    } else if (m.t === "s7topa") {
      setVsS7({ names: m.names || [] });
    } else if (m.t === "s7do") {
      // 相手が選んだコストの自分のクリーチャーすべてと、表向きにしたカードを山札の下へ
      const s0 = live.current;
      const ks = Array.isArray(m.costs) && m.costs.length ? m.costs : [m.cost];
      const cs = s0.z.battle.filter((id) => s0.cards[id].up !== false && isCreature(s0.cards[id].c) && ks.includes(costOf(s0.cards[id].c)));
      const lk = (s0.s7Ids || []).filter((id) => s0.z.look.includes(id) || s0.z.deck.includes(id));
      if (!s0.s7Ids && s0.lookFrom === "deck") lk.push(...s0.z.look);
      // 好きな順序で山札の下に置く（セプトンはランダム）：ここでは混ぜて置く
      const ord = [...cs, ...lk].map((id) => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      change(`相手の《${m.by || "7777777"}》：コスト${ks.join("・")}のクリーチャー${cs.length}体と、表向きにした${lk.length}枚を山札の下へ`, (s) => {
        ord.forEach((id) => place(s, id, "deck", { bottom: true }));
        if (!s.z.look.length) s.lookFrom = null;
        delete s.s7Ids;
      });
      flash(`相手の《${m.by || "7777777"}》：コスト${ks.join("・")}のクリーチャー${cs.length}体と表向きの${lk.length}枚が山札の下へ`, 4500);
    } else if (m.t === "gtopa") {
      setVsGtop({ n: m.n || null });
    } else if (m.t === "peeka") {
      vsPeekRef.current = m.names || [];
      setVsPeek(m.names || []);
    } else if (m.t === "actlog") {
      change(`相手の処理：相手の${m.l || ""}`, () => {}); // 担当 hunt3：相手が選んだカード（相手の画面で動いたカード）
    } else if (m.t === "req") {
      setVsReqs((r) => [...r, { key: m.i, by: m.by, text: m.text }]);
    } else if (m.t === "act") {
      // 相手の呪文・クリーチャーの能力で動いている間（ケンゲキオージャの特殊勝利用）
      oppFxRef.current = true;
      h3WhoRef.current = m.who || null; // 担当 hunt3
      try {
        vsApply(m);
      } finally {
        oppFxRef.current = false;
        h3WhoRef.current = null; // 担当 hunt3
      }
      if (m.aq) ackWhenCalm(m.aq); // 担当 atkorder：相手の「攻撃する時」の効果を処理し終えたら知らせる（相手はそれまでブレイク・バトルに進まない）
    } else if (m.t === "actack") {
      atkAckDone(m.aq); // 担当 atkorder
    }
  };
  // 自分のカードの効果で、相手のカードを動かす（相手の画面で動く）
  // 担当 qa6：効果によるバトルのあと、「このターン、バトルしている相手クリーチャーのパワーを-N」（ジャリ）を残す
  const qa6AfterFight = (me, meLose, oppLose, oc, oIdx, by) => {
    const myT = !(vs && vsTurn === "opp");
    const mine = meLose ? 0 : qa5CardMinus(oc, true) + qa6OppTeamMinus(oppSnapRef.current, oppCard, oIdx, true);
    if (mine > 0 && live.current.z.battle.includes(me)) change(`《${live.current.cards[me].n}》のパワーはこのターン-${mine}`, (s) => (s.tmp = [...(s.tmp || []), qa6TurnMinusTmp(me, mine, "相手のクリーチャー", myT ? "turn" : "mystart")]));
    const theirs = oppLose || !live.current.cards[me] ? 0 : qa5BattleMinus(live.current, me, true);
    if (theirs > 0 && oIdx != null && oIdx >= 0) vsOact({ k: "oact", zone: "battle", to: "tmp", power: -theirs, until: myT ? "turn" : "mystart", text: `このターン、パワーを-${theirs}する` }, by || live.current.cards[me].n, [oIdx]);
  };
  const vsOact = (x, by, idx) => {
    const { k, text, ...a } = x;
    if (x.to === "none" && !x.special) return; // 担当 c（6回目）：選ぶだけ（コストを数えるなど）。相手には送らない
    const srcList = x.look && vsPeekRef.current ? vsPeekRef.current : oppSnap && Array.isArray(oppSnap[x.zone]) ? oppSnap[x.zone] : [];
    const qa6U = qa6SplitUnd(idx, srcList); // 担当 qa6：相手のクリーチャーの下のカード（"u:i:j"）は und で送る
    if (qa6U) (idx = qa6U.idx), (a.und = qa6U.und);
    const msg = { t: "act", by, text, ...a, idx: idx || null, names: idx ? idx.map((i) => srcList[i]).map((o) => (o && typeof o === "object" ? o.n : o) || null) : null };
    vsSend(msg);
    qa4NoteTap(oppSnapRef.current, x, idx); // 担当 qa4：タップした相手のクリーチャーは、相手の盤面が届くまでタップしているものとして数える
    if (!idx && x.special !== "c7" && x.special !== "c8") loopRef.current.acts.push({ h: loopRef.current.h.length, q: ++loopRef.current.q, m: msg }); // ループの宣言でくり返す（決まったカードを指さない効果だけ）
    if (x.who !== "me") flash(`相手への効果を送りました：${text}`, 3000);
  };
  const ACT_TO = { hyper: "超次元ゾーン", abyss: "深淵ゾーン", seal: "封印", grave: "墓地", hand: "手札", mana: "マナゾーン", deck: "山札", shield: "シールドゾーン", tap: "タップ", untap: "アンタップ" };
  // 「パワーが一番小さい（大きい）」：候補の中で一番のものだけ残す
  const pextKeep = (s0, ids, f) => {
    if (!f || !(f.pext || f.cext) || !ids.length) return ids;
    const bs = f.pext ? boardStats(s0) : {};
    const val = (id) => (f.pext ? (bs[id] ? bs[id].power : parseInt(String(s0.cards[id].c.p || "").replace(/[^\d]/g, ""), 10) || 0) : costOf(s0.cards[id].c) || 0);
    const best = ((f.pext || f.cext) === "min" ? Math.min : Math.max)(...ids.map(val));
    return ids.filter((id) => val(id) === best);
  };
  const tapOk = (s0, id, tapf) => !tapf || (tapf === "untapped" ? !s0.cards[id].tap : !!s0.cards[id].tap);
  // 相手のカードの効果で、自分のカードが動く
  const vsApply = (m) => {
    const s0 = live.current;
    const zone = s0.z[m.zone] || [];
    const by = m.by ? `相手の《${m.by}》` : "相手の効果";
    // 担当 c（6回目）：選ばれた側（持ち主）の画面で処理する効果（src/fx/c7.js）
    if (m.special === "c7") return fxc7Recv(m, { s0, change, place, flash, queue, mkEff, effFor, isCreature, matchFilter, live: () => live.current });
    if (m.special === "h3") return h3Recv(m, { flash, queue, mkEff }); // 担当 hunt3：「相手は自身の〜」を自分の効果として処理する（src/fx/h3.js）
    if (m.special === "c8") return fxc8Recv(m, { s0, change, place, flash, queue, mkEff, effFor, isCreature, matchFilter, live: () => live.current }); // 担当 c（7回目）（src/fx/c8.js）
    // 担当 c（5回目）：nameIn（この名前のカードだけ）・crossed（クロスギアをクロスしているクリーチャーだけ）
    const fits = (id) => matchFilter(m.f || {}, s0.cards[id].c, zoneOf(s0, id)) && tapOk(s0, id, m.tapf) && (!m.nameIn || m.nameIn.includes(s0.cards[id].n)) && (!m.crossed || s0.z.battle.some((g) => s0.cards[g].cross === id));
    if (m.special === "uncross") {
      // 担当 c（5回目）：クロスギアをすべてクリーチャーから外す（魔后メイガス）
      const gs = s0.z.battle.filter((g) => s0.cards[g].cross != null);
      if (!gs.length) return flash(`${by}の効果：${m.text}（対象がありませんでした）`, 4000);
      change(`${by}の効果：${gs.map((g) => `《${s0.cards[g].n}》`).join("")}をクリーチャーから外す`, (s) => gs.forEach((g) => (s.cards[g] = { ...s.cards[g], cross: null })));
      return flash(`${by}の効果：クロスギアが外れました`, 4000);
    }
    if (m.who === "opp") {
      // 自分（効果を受ける側）が選ぶ
      return queue([mkEff(null, m.by || "相手のカード", [{ k: "pick", from: m.zone, n: m.n, upTo: !!m.upTo, may: !!m.may, to: m.to === "tap" || m.to === "untap" ? m.to : m.to, bottom: !!m.bottom, f: m.f || {}, tapf: m.tapf, cond: m.cond || "", forOpp: true, brk: m.brk }], "oppfx")]);
    }
    if (m.special === "swapmh") {
      change(`${by}の効果：マナゾーンのカードと手札を入れ替える${m.tap ? "（マナはすべてタップ）" : ""}`, (s) => {
        const mana = s.z.mana.slice();
        const hand = s.z.hand.slice();
        mana.forEach((id) => place(s, id, "hand"));
        hand.forEach((id) => place(s, id, "mana", { tap: !!m.tap }));
        if (m.tap) s.z.mana.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true }));
      });
      return flash(`${by}の効果：マナゾーンのカードと手札が入れ替わりました`, 4000);
    }
    let ids = [];
    if (m.who === "top") ids = (s0.z.deck || []).slice(0, m.n || 1);
    else if (m.who === "me") ids = (m.idx || []).map((i, j) => (m.names && m.names[j] && s0.cards[zone[i]] && s0.cards[zone[i]].n !== m.names[j] ? zone.find((id) => s0.cards[id].n === m.names[j]) : zone[i])).filter(Boolean);
    if (m.who === "me" && Array.isArray(m.und)) ids = [...ids, ...qa6UndIds(s0, m.und)]; // 担当 qa6：クリーチャーの下のカード（堕呪 エアヴォ）
    else if (m.who === "all") ids = pextKeep(s0, zone.filter(fits), m.f);
    else if (m.who === "rand") ids = shuffle(zone.slice()).slice(0, m.n || 1);
    // keep：選ばれたカード以外が対象（「それ以外のシールドをすべてブレイク」「残りのクリーチャーをマナゾーンへ」）
    if (m.keep) ids = zone.filter((id) => !ids.includes(id) && (m.zone !== "battle" || s0.cards[id].up !== false) && fits(id));
    // クリーチャーを対象にする効果は、クリーチャーではないカード（フィールド・フォートレス・禁断の鼓動・零龍星雲など）には働かない
    if (m.zone === "battle" && /クリーチャー/.test(`${m.cond || ""}${m.text || ""}${(m.f && m.f.type) || ""}`)) ids = ids.filter((id) => !s0.cards[id].c || isCreature(s0.cards[id].c));
    // 「相手はそれを山札に加えてシャッフルし、カードを1枚引く」（アルカディア・スパーク）：対象がなくても引く（公式Q&A 2024.6.17） 担当 qa2
    if (!ids.length && m.draw && m.to === "deck") change(`${by}の効果：${m.text}（対象がないので、カードを${m.draw}枚引く）`, (s) => { for (let k = 0; k < m.draw && s.z.deck.length; k++) place(s, s.z.deck[0], "hand"); });
    if (!ids.length) return flash(`${by}の効果：${m.text}（対象がありませんでした）`, 4000);
    // 担当 s1：相手が自分のクリーチャーを選んだ時（「相手がこのクリーチャーを選んだ時」）
    if (m.who === "me" && m.zone === "battle" && opt.auto) {
      const ch = s1Chosen(s0, ids, s1Ctx()).map((h) => mkEff(h.w, h.name, h.steps, "s1"));
      if (ch.length) setTimeout(() => queue(ch), 0);
    }
    applyAct(ids, m.zone, m, by);
  };
  const applyAct = (ids, from, m, by) => {
    if (m.to === "tmp") {
      // このターンだけの効果（パワー・能力の無視など）：相手のターンが終わるまで（＝次の自分のターンのはじめまで）
      const names = ids.map((id) => `《${live.current.cards[id].n}》`).join("");
      const until = m.until === "turn" ? "mystart" : m.until === "mystart" ? "oppstart" : m.until === "oppstart" ? "mystart" : m.until || "mystart";
      change(`${by}の効果：${names}${m.power ? `のパワーを${powDeltaTextH6(m.power)}` /* 担当 hunt6：-∞は「-∞」と出す */ : `に「${m.note || m.text}」`}`, (s) => {
        s.tmp = [...(s.tmp || []), ...ids.map((id) => ({ id, text: m.text || "", until, power: m.power || 0, kws: [], bplus: 0, ref: null, srcName: m.by || "", n: 1 }))];
      });
      // パワーが0以下になったクリーチャーは破壊される
      const bs = boardStats(live.current);
      const dead = ids.filter((id) => live.current.z.battle.includes(id) && bs[id] && bs[id].power <= 0 && isCreature(live.current.cards[id].c));
      if (dead.length) change(`パワーが0以下になったので${dead.map((id) => `《${live.current.cards[id].n}》`).join("")}を破壊`, (s) => dead.forEach((id) => place(s, id, "grave")));
      return flash(`${by}の効果：${names}${m.power ? `のパワー${powDeltaTextH6(m.power)}` : `：${m.note || m.text}`}`, 4000);
    }
    if (m.to === "seal") {
      // 相手の効果で、選ばれた自分のクリーチャーに封印をつける
      const sn = Math.max(1, Math.min(10, m.sl || 1));
      const tg = ids.filter((id) => live.current.z.battle.includes(id));
      if (!tg.length) return;
      change(`${by}の効果：${tg.map((id) => `《${live.current.cards[id].n}》`).join("")}に封印を${sn}つ付ける`, (s) => {
        const keep = s.z.battle;
        s.z.battle = tg;
        sealAll(s, sn);
        s.z.battle = keep;
      });
      return flash(`${by}の効果：${tg.map((id) => `《${live.current.cards[id].n}》`).join("")}に封印が付きました`, 4000);
    }
    if (m.shtop && !live.current.z.shield.length) return flash(`${by}の効果：シールドがないので、シールドの上に置けません（何も起きません）`, 4000); // 担当 qa6：煌龍 サッヴァーク
    const names0 = ids.map((id) => (live.current.cards[id].up || (from !== "shield" && m.to !== "shield") ? `《${live.current.cards[id].n}》` : null)); // 裏向きのシールドになるカードの名前は出さない
    const hid0 = names0.filter((x) => !x).length; // 担当 hunt4：名前を出さないカードは「シールド2つ」のようにまとめる（「シールドシールド」にしない）
    const names = names0.filter(Boolean).join("") + (hid0 ? `${names0.some(Boolean) ? "と" : ""}${from === "deck" ? "山札の上のカード" : "シールド"}${hid0 > 1 ? `${hid0}${from === "deck" ? "枚" : "つ"}` : ""}` : "");
    const fromT = ["hand", "deck", "look", "gr"].includes(from) && m.to !== "tap" && m.to !== "untap" ? `${ZN[from]}から` : ""; // 担当 hunt4：見えないところからの動きは元の場所も書く（相手に送るときに名前を伏せるため）
    if (m.brk || (from === "shield" && m.to === "hand")) markGrant(ids);
    change(`${by}の効果：${names}を${fromT}${m.to === "tap" || m.to === "untap" ? ACT_TO[m.to] : `${ACT_TO[m.to]}${m.bottom ? "の下" : ""}へ`}`, (s) => {
      ids.forEach((id) => {
        if (m.to === "tap" || m.to === "untap") s.cards[id] = { ...s.cards[id], tap: m.to === "tap", ...(m.frz ? { frz: true } : {}) };
        else if (m.to === "abyss") place(s, id, "abyss", { force: true, noRedir: true, noExl: true }); // 深淵送りは妨げられない
        else place(s, id, m.to, { bottom: m.bottom, ...(m.faceUp ? { faceUp: true } : {}), ...(m.faceDown ? { faceDown: true } : {}) });
        if (m.shtop && m.to === "shield" && s.z.shield.includes(id)) { const tg = s.z.shield.find((x) => x !== id); if (tg != null) stackOnShield(s, id, tg, "top", true); } // 担当 qa6：表向きでシールド1つの上に（煌龍 サッヴァーク）
      });
      if (m.shuf && m.to === "deck") s.z.deck = shuffle(s.z.deck);
      for (let k = 0; k < (m.draw || 0) && s.z.deck.length; k++) place(s, s.z.deck[0], "hand");
    });
    flash(`${by}の効果：${names}が動きました`, 4000);
    // シールドをブレイクされたときは、S・トリガーを確かめる
    if (m.brk && opt.auto) queue(brokenEffs(ids));
    if (from === "shield" && m.to === "hand" && opt.auto) queue(m.brk ? sbackEffs(ids) : shHandEffs(ids, /S・トリガー.{0,3}使えない/.test(m.text || ""))); // ストライク・バック（ブレイクでなければS・トリガーも：113.6）
    if (from === "hand" && m.to === "grave" && opt.auto) queue(discardTrig(ids, true)); // 担当 a（13回目）：相手の効果で手札から捨てた時（グレンリベット・パウアーなど）
  };
  // 自分の攻撃を相手に送る（シールドのブレイク・ブロックは相手の画面で決める）
  const vsAttack = (s0, c) => {
    const { target, tidx } = s0.atk;
    const opS = oppSnap ? oppSnap.shield.length : 0;
    const n = atkBreaks(s0);
    const pk = target === "player" && opS > n && s0.atk.pick && s0.atk.pick.length ? brkPickOf(s0.atk.pick, opS, n) : null;
    const t = target === "player" ? "player" : tidx;
    const tc = t !== "player" && oppSnap && oppSnap.battle[t];
    const tname = tc ? tc.n || "裏向きのカード" : "クリーチャー";
    change(target === "player" ? (opS > 0 ? `《${c.n}》の攻撃：相手のシールドを${n >= 99 ? "すべて" : `${Math.min(n, opS)}枚`}ブレイク${pk ? pickText(pk) : ""}` : `《${c.n}》でとどめの攻撃`) : `《${c.n}》で相手の《${tname}》を攻撃`, (s) => {
      s.atk = null;
      if (target === "player" && opS > 0) s.brk = [...(s.brk || []), s0.atk.id];
      if (target === "player" && opS > 0 && kiriCards(s).length) s.kiri = c.n;
    });
    const bsA = boardStats(s0)[s0.atk.id];
    // 担当 s4：「このクリーチャーがシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに墓地に置く」（ボルメテウス・ホワイト・ドラゴンなど）
    const bto0 = target === "player" && opS > 0 ? s4BreakTo(c.c) : null;
    const bto = bto0 && (!bto0.cond || condEval(bto0.cond, s0.atk.id, s0) === true) ? { to: bto0.to, bottom: !!bto0.bottom } : null;
    vsSend({ t: "atk", by: c.n, target: t, tname, breaks: n, ...(bto ? { bto } : {}), ...(pk ? { pick: pk } : {}), direct: target === "player" && opS === 0, ap: bsA ? (bsA.power === Infinity ? 0 : bsA.power) : null, ak: bsA ? [...bsA.kws, ...(s0.cards[s0.atk.id] && s0.cards[s0.atk.id].bt === s0.turn && newNoBlockS2(s0.cards[s0.atk.id].c) ? ["ブロックされない"] : [])] : [], /* 担当 s2：「出たターンの間、ブロックされない」 */ am: { ...battleMods(s0, s0.atk.id, true, "attack", tname && cardDb ? findCard(cardDb, tname) : null), ...(bsA && bsA.power === Infinity ? { inf: true } : {}) }, /* 担当 hunt5：パワー∞はJSONで送れないので inf で送る */ next: (s0.atk.brkK != null ? s0.atk.brkK : (bOptsOf(s0.atk.id, s0)[0] || {}).k) === "ネクスト・ブレイカー" });
    setVsWait({ by: c.n, id: s0.atk.id });
    vsWaitRef.current = { by: c.n, id: s0.atk.id };
  };
  // バトル中だけ効く効果をカードの文（と、このターンだけ与えられた効果）から読む：{ bonus（バトル中のパワー加算）, win（すべてのバトルに勝つ）, immune（破壊されない） }
  const battleMods = (s0, id, attacker, role = attacker ? "attack" : "", foe = null) => {
    const c = s0.cards[id] && s0.cards[id].c;
    const out = { bonus: 0, win: false, immune: false };
    if (!c) return out;
    // 担当 s3：「バトル中・ブロック中・攻撃中・攻撃されている間・〜とのバトル中」だけ効くパワー（このクリーチャーと、自分の他のカードが与えるもの）
    {
      const myTurn = !(vs && vsTurn === "opp");
      const p0 = (boardStats(s0)[id] || {}).power || 0;
      s0.z.battle.forEach((src) => {
        const sc = s0.cards[src];
        if (!sc || sc.up === false || !sc.c || (sc.seal || []).length) return;
        [...s3BattleBuffs(sc.c), ...s6BattleBuffs(sc.c)].forEach((b) => { // 担当 s6：s6BattleBuffs も同じ形
          if (b.target === "self" ? src !== id : b.target === "equip" ? sc.cross !== id : (b.target === "others" && src === id) || !(b.f ? b.f.test(c) : true)) return;
          if (b.role === "attack" ? role !== "attack" : b.role === "block" ? role !== "block" : b.role === "attacked" ? role !== "attacked" : false) return;
          if (b.turn && (b.turn === "own") !== myTurn) return;
          if (b.foe && !(foe && b.foe.test(foe))) return;
          if (b.cond || b.unknown) {
            if (b.unknown) return;
            let ok = null;
            try {
              ok = ifOk({ ...b.cond, neg: b.neg }, s0, { src });
            } catch (e) {
              ok = null;
            }
            if (!ok) return;
          }
          if (b.inf) return void (out.inf = true);
          if (b.mult) return void (out.bonus += p0 * (b.mult - 1));
          out.bonus += b.power * (b.per6 ? s6CountIn(b.per6, s0, src) : b.per ? s3Count(b.per, "me", src, s0) : 1); // 担当 s6：per6
        });
      });
    }
    const lines = [c, ...(c.b || [])].flatMap((f) => cleanText(f.e || "").split("\n").map((l) => l.trim().replace(/^[■●]\s*/, "")));
    const texts = [...lines, ...((s0.tmp || []).filter((t) => t.id === id && t.text).map((t) => t.text))];
    texts.forEach((l) => {
      let m = l.match(/^(?:「)?バトル中、このクリーチャーのパワーを\+(\d+)/);
      if (m) out.bonus += +m[1];
      if (attacker && (m = l.match(/^パワーアタッカー\s*\+(\d+)/))) out.bonus += +m[1];
      // ∞パワーアタッカー：攻撃中、パワーは無限大（大きな数で表す）
      if (attacker && /^∞パワーアタッカー/.test(l)) out.inf = true;
      // ハンティング：バトル中、自分のハンター1体につき+1000
      if (/^ハンティング$/.test(l)) out.bonus += 1000 * s0.z.battle.filter((x) => s0.cards[x].up !== false && matchFilter({ word: "ハンター" }, s0.cards[x].c, "battle")).length;
      if (/^このクリーチャーはすべてのバトルに勝つ|すべてのバトルに勝つ/.test(l) && !/^(?:.*?)(?:なら|時|場合)、/.test(l)) out.win = true;
      if (/^このクリーチャーは(?:バトル中|バトルで(?:は)?)?破壊されない/.test(l)) out.immune = true;
      if (/破壊されない/.test(l) && !lines.includes(l) && /このクリーチャー/.test(l)) out.immune = true;
    });
    // 担当 s2：「バトル中、このクリーチャーは破壊されない」「攻撃中、破壊されない」「ブロック中、破壊されない」・自分の場の「バトル中、自分のクリーチャーは破壊されない」
    {
      const o = { atk: !!attacker, blk: !attacker && !!s0.oppAtk && s0.oppAtk.blocked === id };
      if (battleSafeS2(c, o) || s0.z.battle.some((b) => s0.cards[b].up && s0.cards[b].c && !(s0.cards[b].seal || []).length && teamBattleSafeS2(s0.cards[b].c, c, o))) out.immune = true;
    }
    out.foe = qa5BattleMinus(s0, id); // 担当 qa5：「このクリーチャーがバトルする時、バトルしている相手クリーチャーのパワーを-4000」（死神術士デスマーチなど）
    out.foeT = qa5BattleMinus(s0, id, true); // 担当 qa6：そのうち「このターン」の分（ジャリ）
    return out;
  };
  // 相手のクリーチャーの攻撃と、こちらのクリーチャーのバトルを自動で決める（パワー・スレイヤーだけ見る。特別な効果は手で直す）
  const vsBattle = (myId, a) => {
    myId = s7Guard(myId, a); // 担当 s7：「自分の他のクリーチャーが相手のクリーチャーとバトルする時、かわりにこのクリーチャーがバトルする」
    const s0 = live.current;
    if (!a || a.ap == null || !s0.cards[myId] || !s0.z.battle.includes(myId)) return null;
    if (s0.cards[myId].c && !isCreature(s0.cards[myId].c)) return null; // クリーチャーではないカードはバトルしない
    const bs = boardStats(s0)[myId];
    const myP = bs ? bs.power : 0;
    const mine = new Set(bs ? [...bs.kws] : []);
    const theirs = new Set(a.ak || []);
    const am = a.am || { bonus: 0, win: false, immune: false };
    const mm = battleMods(s0, myId, false, a.blocked === myId ? "block" : "attacked", typeof oppCard === "function" ? oppCard(a.by) : null);
    const ap2 = a.ap + (am.bonus || 0) - (mm.foe || 0); // 担当 qa5：バトルする時の相手のパワー-N
    const mp2 = myP + mm.bonus - (am.foe || 0);
    // パワード・ブロッカー+N：ブロック中はパワー+N。∞パワーアタッカー：攻撃中は無限大
    const pbk = a.blocked === myId ? [...mine].reduce((t, k) => { const q = k.match(/^パワード・ブロッカー\+(\d+)/); return t + (q ? +q[1] : 0); }, 0) : 0;
    const apX = am.inf ? Infinity : ap2;
    const mpX = mm.inf ? Infinity : mp2 + pbk;
    // 文明スレイヤー（自然・光スレイヤーなど）：バトルした相手がその文明なら破壊。ゴッドスレイヤー：相手がゴッドなら破壊
    const atkCard = typeof oppCard === "function" ? oppCard(a.by) : null;
    const myCard = s0.cards[myId].c;
    const slays = (kws, c) => !!c && [...kws].some((k) => { const q = k.match(/^((?:[光水闇火]|自然)(?:・(?:[光水闇火]|自然))*)スレイヤー$/); return (q && bzCivs(c).some((v) => q[1].split("・").includes(v))) || (k === "ゴッドスレイヤー" && matchFilter({ word: "ゴッド" }, c, "battle")); });
    let myDies = apX >= mpX || theirs.has("スレイヤー") || slays(theirs, myCard);
    let atkDies = mpX >= apX || mine.has("スレイヤー") || slays(mine, atkCard);
    if (am.win && !mm.win) (myDies = true), (atkDies = false);
    else if (mm.win && !am.win) (atkDies = true), (myDies = false);
    else if (mm.win && am.win) (atkDies = false), (myDies = false);
    if (am.immune) atkDies = false;
    if (mm.immune) myDies = false;
    if ((am.foe || mm.foe) && (apX <= 0 || mpX <= 0)) (atkDies = apX <= 0), (myDies = mpX <= 0); // 担当 qa5：パワーが0以下になったクリーチャーはバトルの前に破壊される（公式Q&A 2021.12.17 デスマーチ）
    const txt = `バトル：相手の《${a.by}》（${am.inf ? "∞" : ap2}）と《${s0.cards[myId].n}》（${powerTextH5(mpX)}）→ ${myDies && atkDies ? "相打ち" : myDies ? `《${s0.cards[myId].n}》が破壊` : atkDies ? `相手の《${a.by}》が破壊` : "どちらも残る"}`;
    change(txt, (s) => {
      if (myDies && s.z.battle.includes(myId)) place(s, myId, "grave");
      if (!myDies && am.foeT > 0 && s.z.battle.includes(myId)) s.tmp = [...(s.tmp || []), qa6TurnMinusTmp(myId, am.foeT, `《${a.by}》`, "mystart")]; // 担当 qa6：「このターン」の-N はバトルのあとも残る（ジャリ）
      s.oppAtk = false;
    });
    // バトルに勝った時／負けた時
    if (atkDies && !myDies) setTimeout(() => bwinFx(myId), 0);
    if (opt.auto && myDies && !atkDies) startFx(myId, "blose");
    setTimeout(() => s1BattleFx(myId), 0); // 担当 s1：バトルする時
    return { myDies, atkDies, mine: s0.cards[myId].n, mp: powerTextH5(mpX), /* 担当 hunt5：∞は JSON で null になる */ ...(mm.foeT > 0 && !atkDies ? { foeT: mm.foeT } : {}) }; // 担当 qa6：foeT
  };
  // S-MAX進化：自分がゲームに負ける時、かわりにそのクリーチャーを破壊するか、手札から同じ名前のカードを1枚捨てる。負けを防いだら true
  // 敗北回避：kind は "direct"（とどめの攻撃）・"deckout"（山札切れ）・"effect"（自分の効果で負ける）・"oppwin"（相手がカードの効果で勝つ）
  // 負けないなら、助けたカードの名前を返す（かわりの効果は待機に入れる）。負けるなら false
  const loseFnRef = useRef({});
  const loseSave = (kind) => {
    const s0 = live.current;
    const myTurn = !(vs && vsTurn === "opp");
    const ups = s0.z.battle.filter((b) => s0.cards[b].up && s0.cards[b].c);
    const linesOf2 = (b) => cleanText(String(s0.cards[b].c.e || "")).split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim().normalize("NFKC"));
    const condOk = (t, b) => {
      if (!t) return true;
      const tm = t.match(/^(自分|相手)のターン中、?(.*)$/);
      if (tm) return (tm[1] === "自分" ? myTurn : !myTurn) && (!tm[2] || !/(?:ば|なら)$/.test(tm[2]) || condOk(tm[2], b));
      if (/^相手のターン中$/.test(t)) return !myTurn;
      if (/^自分のターン中$/.test(t)) return myTurn;
      if (/このクリーチャーが(?:タップしていれば|タップしている間|タップされている間)/.test(t)) return !!s0.cards[b].tap;
      if (/^これが進化クリーチャーなら$/.test(t)) return !!(s0.cards[b].under || []).length;
      const c0 = t.replace(/なければ$/, "ない").replace(/(?:あれば|れば)$/, "る").replace(/なら$/, "").replace(/^[^:：]{1,12}[:：]\s*/, "");
      const c = parseIf(c0) || parseIf(t.replace(/(?:なら|あれば|れば|ければ)$/, ""));
      if (!c) return true; // 読めない条件は満たすものとして扱う（暫定）
      const r = ifOk(c, s0);
      return r == null ? true : !!r;
    };
    // 1. 「自分はゲームに負けない」「相手はゲームに勝てない」（常にはたらく能力・覚えておいた効果）
    const tmp = (s0.noLose || []).find((f) => (f.until === "game" || (f.until === "next" ? f.t === s0.turn : f.t === s0.turn && f.side === (myTurn ? "m" : "o"))) && (!f.deck || kind === "deckout") && (kind !== "oppwin" || f.opp));
    if (tmp) {
      if (tmp.once) change(`《${tmp.by}》の効果で、負けるかわりに負けない（このターン一度）`, (s) => (s.noLose = (s.noLose || []).filter((f) => f !== (s.noLose || []).find((g) => g.by === tmp.by && g.once && g.t === tmp.t))));
      flash(`《${tmp.by}》の効果で、${kind === "oppwin" ? "相手はゲームに勝てません" : "ゲームに負けません"}`, 5000);
      return tmp.by;
    }
    for (const b of ups) {
      for (const l of linesOf2(b)) {
        if (/時、|時に、/.test(l)) continue; // 「〜した時、負けない」は効果で覚えておく
        if (/^すべてのプレイヤーは、?クリーチャーで攻撃する以外の方法でゲームに勝たず、負けない/.test(l) && kind !== "direct") {
          flash(`《${s0.cards[b].n}》の効果で、${kind === "oppwin" ? "相手はゲームに勝てません" : "ゲームに負けません"}`, 5000);
          return s0.cards[b].n;
        }
        const m = l.match(/^(?:[^:：、]{1,12}[:：]\s*)?(?:(.+?)、)?(?:自分は|誰も)((?:クリーチャーで)?攻撃される以外の方法で)?ゲームに負け(?:ない|ず)(、相手は(?:ゲームに)?勝(?:てない|たない))?/);
        if (!m) continue;
        if (kind === "oppwin" && !m[3]) continue;
        if (m[2] && kind === "direct") continue;
        let pre = m[1] || "";
        if (/まで|そうしたら|場合|はじめに|終わりに|時/.test(pre)) continue;
        const deckOnly = /山札(?:に|の)カードが(?:なくなって|なくて|1枚もなくて)も/.test(pre);
        if (deckOnly && kind !== "deckout") continue;
        pre = pre.replace(/、?自分の山札(?:に|の)カードが(?:なくなって|なくて|1枚もなくて)も$/, "");
        if (!condOk(pre, b)) continue;
        flash(`《${s0.cards[b].n}》の効果で、${kind === "oppwin" ? "相手はゲームに勝てません" : "ゲームに負けません"}`, 5000);
        return s0.cards[b].n;
      }
    }
    // 2. 「自分がゲームに負ける時（または相手が勝つ時）、かわりに〜」
    const opts = [];
    let dice = null;
    for (const b of ups) {
      const nm = s0.cards[b].n;
      const under = s0.cards[b].under || [];
      for (const l of linesOf2(b)) {
        if (/S-MAX進化/.test(l)) continue;
        let m = l.match(/^(?:[^:：、]{1,12}[:：]\s*)?(?:(各ターンに[1一]度)、)?(?:[<＜]鬼タイム[>＞])?(?:(相手のターン中に))?(?:このクリーチャーが離れる時または)?自分がゲームに負ける時(、?または相手が(?:ゲームに)?勝つ時)?、(?:(.+?)、)?かわりに(.+)$/);
        let atkOnly = false;
        if (!m) {
          const g = l.match(/^相手の(?:クリーチャーの)?攻撃(?:クリーチャー)?によって、?相手がゲームに勝つ時、(?:(.+?)、)?かわりに(?:自分は)?(.+)$/);
          if (!g) continue;
          m = [l, null, null, "または相手が勝つ時", g[1], g[2]];
          atkOnly = true;
        }
        const [, once, oppT, orWin, cond, act0] = m;
        if (atkOnly && kind !== "direct") continue;
        if (kind === "oppwin" && !orWin) continue;
        if (oppT && myTurn) continue;
        if (!condOk(cond, b)) continue;
        const key = once ? `${b}:${s0.turn}:${myTurn ? "m" : "o"}:lose` : null;
        if (key && onceRef.current.has(key)) continue;
        const act = act0.replace(/。.*$/, "").replace(/(?:てもよい|てよい)$/, "る").replace(/するる$/, "する").replace(/置くる$/, "置く");
        const fnKey = (f) => {
          const k = `lf${Date.now()}${Math.random()}`;
          loseFnRef.current[k] = f;
          return { k: "losefx", key: k };
        };
        let steps = null;
        let x;
        if (/^このクリーチャーを破壊/.test(act)) steps = [{ k: "self", to: "grave", src: b }];
        else if (/^このクリーチャーをマナゾーンに置/.test(act)) steps = [{ k: "self", to: "mana", src: b }];
        else if (/^このクリーチャーを(?:自分の)?山札に加えてシャッフル/.test(act))
          steps = [fnKey(() => change(`《${nm}》を山札に加えてシャッフル（このターン、負けない）`, (s) => {
            place(s, b, "deck");
            s.z.deck = shuffle(s.z.deck);
            s.noLose = [...(s.noLose || []), { until: "turn", t: s.turn, side: myTurn ? "m" : "o", opp: true, by: nm }];
          }))];
        else if ((x = act.match(/^自分の、?(.+?)を(\d+)(?:体|つ)破壊/))) {
          const f = parseFilter(x[1]);
          const cand = s0.z.battle.filter((w) => s0.cards[w].up !== false && (f.loose || matchFilter(f, s0.cards[w].c, "battle")));
          if (cand.length >= +x[2]) steps = [{ k: "pick", from: "battle", n: +x[2], may: false, to: "grave", only: cand, f: {}, cond: `負けるかわりに破壊する${x[1]}`, src: b }];
        } else if ((x = act.match(/^カードを(\d+)枚、自分の墓地から/))) {
          if (s0.z.grave.length >= +x[1]) steps = [{ k: "pick", from: "grave", n: +x[1], may: false, to: "deck", bottom: true, f: {}, cond: "負けるかわりに山札の下に置く墓地のカード", src: b }];
        } else if ((x = act.match(/^このクリーチャーの下に重ねたカードを(\d+)枚/))) {
          const n0 = +x[1];
          if (under.length >= n0) steps = [fnKey(() => change(`《${nm}》の下のカードを${n0}枚、山札の下へ（負けるかわりに）`, (s) => {
            const u = [...(s.cards[b].under || [])];
            const mv = u.slice(0, n0);
            s.cards[b] = { ...s.cards[b], under: u.slice(n0) };
            mv.forEach((id) => { s.z.deck.push(id); s.cards[id] = { ...s.cards[id], tap: false, up: false }; });
          }))];
        } else if (/^このクリーチャーの下にあるカードをすべて墓地に置/.test(act)) {
          if (under.length) steps = [fnKey(() => change(`《${nm}》の下のカードをすべて墓地へ（負けるかわりに）`, (s) => {
            const u = [...(s.cards[b].under || [])];
            s.cards[b] = { ...s.cards[b], under: [] };
            u.forEach((id) => { s.z.grave.push(id); s.cards[id] = { ...s.cards[id], tap: false, up: true }; });
          }))];
        } else if ((x = act.match(/^自分のマナゾーンにあるカードを(\d+)枚/))) {
          if (s0.z.mana.length >= +x[1]) steps = [{ k: "pick", from: "mana", n: +x[1], may: false, to: "deck", bottom: true, shuf: true, f: {}, cond: `${/無敵虹帝/.test(l) ? "無敵虹帝：" : ""}山札の一番下に置くマナゾーンのカード（シャッフルしてから置く）`, src: b }];
        } else if ((x = act.match(/^自分の山札の上から(\d+)枚を墓地に置/))) {
          const n0 = +x[1];
          steps = [fnKey(() => change(`山札の上から${n0}枚を墓地へ（相手はゲームに勝たない）`, (s) => s.z.deck.slice(0, n0).forEach((id) => place(s, id, "grave"))))];
        } else if (/^自分の山札の上から1枚目を表向きにする/.test(act) && /奇数なら、カードを5枚引く/.test(l)) {
          dice = { b, nm };
          continue;
        }
        if (!steps) continue;
        if (atkOnly && /ターンをもう一回|次の自分のターンの終わりに自分はゲームに負ける/.test(l)) steps.push({ k: "note", text: "このターン、クリーチャーは攻撃できない。次の自分のターンの終わりに自分はゲームに負ける（手で処理）" });
        opts.push({ b, nm, key, text: `《${nm}》：${act.replace(/。$/, "")}`, steps });
      }
      // クリスターナル・Κ：負けるかわりに、マナゾーンの裏向きのカードを3枚表向きにしてもよい
      if (kind !== "oppwin" && hasKwLine(s0.cards[b].c, "クリスターナル・Κ") && s0.z.mana.filter((m2) => s0.cards[m2].up === false).length >= 3)
        opts.push({ b, nm, text: `《${nm}》：クリスターナル・Κ（裏向きのマナを3枚表向きにする）`, steps: [{ k: "pick", from: "mana", n: 3, may: false, to: "flipup", downOnly: true, f: {}, cond: "クリスターナル・Κ：負けるかわりに、裏向きのマナを3枚表向きにする", src: b }] });
    }
    if (opts.length) {
      opts.forEach((o) => o.key && onceRef.current.add(o.key));
      const o0 = opts[0];
      flash(opts.length === 1 ? `${o0.text}（ゲームに負けるかわりに）` : "ゲームに負けるかわりに使う効果を選んでください", 5000);
      queue([mkEff(o0.b, o0.nm, opts.length === 1 ? o0.steps : [{ k: "modes", n: 1, text: "ゲームに負けるかわりに、どれを使うか選ぶ", options: opts.map((o) => ({ text: o.text, steps: o.steps })) }], "smax")]);
      return o0.nm;
    }
    // S-MAX進化（相手が勝つ時には使えない）
    if (kind !== "oppwin") {
      const sm = smaxSave0();
      if (sm) return sm;
    }
    // 奇天烈X グランドダイス：山札の上を表向きにして、奇数なら5枚引いて負けない。偶数なら負ける
    if (dice && s0.z.deck.length) {
      const t = s0.z.deck[0];
      const k = parseInt(s0.cards[t].c.k, 10) || 0;
      const odd = k % 2 === 1;
      change(`《${dice.nm}》：山札の上の《${s0.cards[t].n}》（コスト${k}）を表向きに。${odd ? "奇数なのでカードを5枚引く" : "偶数なので負ける"}`, (s) => {
        if (!odd) return;
        for (let i = 0; i < 5 && s.z.deck.length; i++) place(s, s.z.deck[0], "hand");
      });
      flash(`《${dice.nm}》：コスト${k}（${odd ? "奇数：5枚引いて負けない" : "偶数：負け"}）`, 5000);
      if (odd) return dice.nm;
    }
    return false;
  };
  const smaxSave0 = () => {
    const s0 = live.current;
    const id = s0.z.battle.find((b) => s0.cards[b].up && s0.cards[b].c && smaxOf(s0.cards[b].c));
    if (!id) return false;
    const nm = s0.cards[id].n;
    const sm = smaxOf(s0.cards[id].c);
    // 鬼S-MAX進化・CRY-S-MAX進化：負けるかわりに、自分の表向きのカードを3枚破壊する（か、シールドを1つ墓地に置く）。できなければ負ける
    if (sm.up) {
      const ups = s0.z.battle.filter((b) => s0.cards[b].up !== false && !cantLeave(s0, b)); // 担当 zeron：置換では離れないカードを破壊できない（公式Q&A 41459）
      const opts = [];
      if (ups.length >= sm.up) opts.push({ text: `表向きのカードを${sm.up}枚破壊する`, steps: [{ k: "pick", from: "battle", n: sm.up, may: false, to: "grave", only: ups, f: {}, cond: "破壊する自分の表向きのカード（負けるかわりに）", src: id }] });
      if (sm.shield && s0.z.shield.length >= sm.shield) opts.push({ text: `シールドを${sm.shield}つ墓地に置く`, steps: [{ k: "pick", from: "shield", n: sm.shield, may: false, to: "grave", f: {}, cond: "墓地に置くシールド（負けるかわりに）", src: id }] });
      if (!opts.length) return false;
      flash(`《${nm}》の効果で、ゲームに負けるかわりに${opts.map((o) => o.text).join("か、")}`, 5000);
      queue([mkEff(id, nm, opts.length === 1 ? opts[0].steps : [{ k: "modes", n: 1, text: "負けるかわりにどうするか選ぶ", options: opts }], "smax")]);
      return nm;
    }
    const hasCopy = sm.discard && s0.z.hand.some((h) => s0.cards[h].n === sm.discard);
    if (!hasCopy) {
      change(`S-MAX進化：ゲームに負けるかわりに《${nm}》を破壊`, (s) => void place(s, id, "grave"));
      flash(`S-MAX進化：負けるかわりに《${nm}》を破壊しました`, 5000);
    } else
      queue([
        // 手札の同じ名前のカードを捨てる（選ばなければ、かわりにこのクリーチャーを破壊する）
        mkEff(id, nm, [
          { k: "pick", from: "hand", n: 1, may: true, to: "grave", f: { name: sm.discard }, cond: `捨てる《${sm.discard}》（捨てなければ《${nm}》を破壊）` },
          { k: "self", to: "grave", src: id, elsePrev: true },
        ], "smax"),
      ]);
    return nm;
  };
  const vsTakeRef = useRef(null);
  // ブレイクされたあと、S・トリガーなどの宣言・効果の処理がすべて終わったら（少しの間なにも処理していなければ）相手に知らせる
  const waitTrigDone = () => {
    clearInterval(trigWaitRef.current);
    let calm = 0;
    let n = 0;
    trigWaitRef.current = setInterval(() => {
      n++;
      const busy = fxRef.current || trigAskRef.current || pendRef.current.length || busyRef.current;
      calm = busy ? 0 : calm + 1;
      if (calm >= 3 || n > 1200) {
        clearInterval(trigWaitRef.current);
        trigWaitRef.current = null;
        vsSend({ t: "trigdone" });
      }
    }, 250);
  };
  // 相手の攻撃を受ける：ブレイカーの数だけシールドを手札へ（相手が選んだシールド。選んでいなければ左から。S・トリガーを確かめる）
  const vsTake = () => {
    const a = st.oppAtk;
    // 担当 atkorder：自分の画面で処理中の効果（相手のクリーチャーが攻撃する時の能力など）が終わってから攻撃を受ける
    if (fxRef.current || pendRef.current.length) return flash("処理中の効果が終わってから、攻撃を受けてください", 3500);
    if (cpuMode && demoOn && a && !a.blocked && st.z.battle.some((x) => canBlock(x))) addDemo({ act: "noblk", n: "", t: st.turn, sit: demoSit(st, st.turn) }); // 担当 お手本
    { const mb = !cpuMode && a && !a.blocked ? s7MustBlk(st, st.z.battle.filter((x) => canBlock(x))) : []; const k = `${st.turn}:${a && a.by}`; if (mb.length && s7BlkAsk.current !== k) { s7BlkAsk.current = k; return flash(`《${st.cards[mb[0]].n}》は「可能ならブロックする」ので、ブロックしてください（もう一度押すとブロックせずに受けます）`, 5000); } } // 担当 s7
    s5AtkFx("ounblk", { by: a.by, target: a.target === "player" ? "player" : null }); // 担当 s5：「相手のクリーチャーが攻撃してブロックされなかった時」
    if (a.target === "player") {
      if (!st.z.shield.length) { // ダイレクトアタックかどうかは、ブレイクする時点でシールドがあるかで決める（509.1）
        const saved = loseSave("direct");
        if (saved) {
          change(`相手の《${a.by}》のとどめの攻撃：《${saved}》の効果で負けなかった`, (s) => {
            s.oppAtk = false;
          });
          return vsSend({ t: "atkres", broke: 0, saved });
        }
        change(`相手の《${a.by}》のとどめの攻撃を受けた（負け）`, (s) => {
          s.oppAtk = false;
          s.lose = true;
        });
        vsSend({ t: "atkres", lose: true });
        return vsFinish(false, "direct");
      }
      // 攻撃する側が選んだシールド（a.pick：左からの番号）。選んでいなければ左から
      const bn = a.breaks == null ? 1 : a.breaks;
      s7Note("break", a); // 担当 s7：ブレイクの置換（自動で処理しないもの）を知らせる
      const ids = a.pick && a.pick.length && bn < st.z.shield.length ? brkPickOf(a.pick, st.z.shield.length, bn).map((i) => st.z.shield[i]) : st.z.shield.slice(0, Math.min(bn, st.z.shield.length));
      // ネクスト・ブレイカー：表向きのカードを含まないシールドは、ブレイクするかわりに表向きにする
      const flipIds = a.next ? ids.filter((x) => !st.cards[x].up && !(st.cards[x].under || []).some((u) => st.cards[u] && st.cards[u].up)) : [];
      if (flipIds.length) {
        const rest = ids.filter((x) => !flipIds.includes(x));
        markGrant(rest);
        change(`相手の《${a.by}》のネクスト・ブレイカー：シールドを${flipIds.length}枚表向きにした`, (s) => {
          flipIds.forEach((x) => (s.cards[x] = { ...s.cards[x], up: true }));
          rest.forEach((x) => place(s, x, "hand"));
          s.oppAtk = false;
        });
        if (opt.auto && rest.length) queue(brokenEffs(rest));
        vsSend({ t: "atkres", broke: rest.length, trig: !!opt.auto });
        return opt.auto && waitTrigDone();
      }
      // 担当 s4：相手のクリーチャーの「そのシールドを手札に加えるかわりに墓地（マナ・山札の下）に置く」：S・トリガーは使えない
      if (a.bto) {
        const ZB = { grave: "墓地", mana: "マナゾーン", deck: "山札の下" };
        change(`相手の《${a.by}》の攻撃：シールドを${ids.length}枚ブレイクされ、手札に加えるかわりに${ZB[a.bto.to]}へ`, (s) => {
          ids.forEach((id) => [...(s.cards[id].under || []), id].forEach((x) => place(s, x, a.bto.to, { bottom: !!a.bto.bottom })));
          s.oppAtk = false;
        });
        vsSend({ t: "atkres", broke: ids.length, trig: false });
        return;
      }
      // 束になったシールドは、束のカードがすべて手札に加わる（暫定）
      const got = ids.flatMap((id) => [id, ...(st.cards[id].under || [])]);
      markGrant(got);
      change(`相手の《${a.by}》の攻撃：シールドを${ids.length}枚ブレイクされた${a.pick && a.pick.length && bn < st.z.shield.length ? pickText(brkPickOf(a.pick, st.z.shield.length, bn)) : ""}${got.length > ids.length ? `（束のカード${got.length - ids.length}枚も手札へ）` : ""}`, (s) => {
        ids.forEach((id) => place(s, id, "hand"));
        s.oppAtk = false;
      });
      if (opt.auto) {
        trigDecl(got, true, true);
      }
      vsSend({ t: "atkres", broke: ids.length, trig: !!opt.auto });
      if (opt.auto) waitTrigDone();
    } else {
      const myId = (st.z.battle[a.target] && (!a.tname || st.cards[st.z.battle[a.target]].n === a.tname) ? st.z.battle[a.target] : st.z.battle.find((id) => st.cards[id].n === a.tname)) || null;
      // クリーチャーではないカード（フィールド・フォートレス・禁断の鼓動など）は攻撃されない：バトルせず、攻撃はそこで終わる
      if (myId && st.cards[myId].c && !isCreature(st.cards[myId].c)) {
        change(`相手の《${a.by}》の攻撃：《${st.cards[myId].n}》はクリーチャーではないので、バトルしない`, (s) => void (s.oppAtk = false));
        return vsSend({ t: "atkres", battle: true });
      }
      const r = myId ? vsBattle(myId, a) : null;
      if (r) return vsSend({ t: "atkres", battle: true, ...r });
      change(`相手の《${a.by}》の攻撃を受けた（バトルは手で処理）`, (s) => void (s.oppAtk = false));
      vsSend({ t: "atkres", battle: true });
    }
  };
  const oppShield = (d) => change(`相手のシールドを${d > 0 ? "1枚増やす" : "1枚減らす"}`, (s) => (s.opp = Math.max(0, s.opp + d)));
  const flip = (id) => change(st.cards[id].up ? "カードを裏向きにする" : `《${st.cards[id].n}》を表向きにする`, (s) => (s.cards[id] = { ...s.cards[id], up: !s.cards[id].up }));

  // 使う（マナを選んで払う）
  // mode: "spell" は呪文として唱える（ツインパクトの呪文側も）
  const spellTo = (c) => (shieldTopSpell(c) ? "shieldtop" : (effectsOf(c, "spell") || {}).charger ? "mana" : "grave");
  // alt：別の方法で使う { label, cost, mark }（J・O・E・B・A・D・G・ゼロ・シンパシー・キリフダッシュなど）
  // 使えるコストの軽減：盤面のカードが与えるもの（Re：奪取・GQ・ササゲールなど）と、カード自身のもの（ハイパーエナジー・条件つきなど）
  // [{ key, type: "toggle"|"act", red, label, note, on, src, sasage, a }]
  const redsFor = (id, mode) => {
    const s0 = live.current;
    const card = s0.cards[id];
    const out = [];
    // バトルゾーンのほか、表向きのG城（シールドゾーン）も軽減を与える
    [...s0.z.battle, ...s0.z.shield.filter((g) => s0.cards[g].up && /G城/.test(s0.cards[g].c.t || ""))].forEach((b) => {
      if (b === id) return;
      reducersOf(s0.cards[b].c).forEach((r, i) => {
        if (!(r.kind === "any" || r.kind === mode)) return;
        if (r.zone && zoneOf(s0, id) !== r.zone) return; // 担当 jsabyss：「自分の墓地にある〜の召喚コストを2少なくする」は墓地から使うときだけ
        // ツインパクトの呪文側を唱えるときは、呪文側で条件を見る
        if (!(r.f.loose || matchFilter(r.f, mode === "spell" && !isSpell(card.c) ? spellFaceOf(card.c) || card.c : card.c))) return;
        // 「各ターンに1度」で、このターンにもう使った（シールドを墓地に置いて軽減：邪具 ガンマ＝ガンマ）
        if (r.shCost && (s0.redOnce || {})[`b${b}_${i}`] === s0.turn) return;
        if (r.shCost && s0.z.shield.length < r.shCost) return;
        // 「呪文をコストを支払わずに唱えてもよい」（アカシック3）：コストを0に（ふだんは使う）
        if (r.free) {
          const b0 = costFor(card.c, mode) || 0;
          return out.push({ key: `b${b}_${i}`, type: "toggle", red: b0, floor: 0, label: `《${s0.cards[b].n}》：コストを支払わずに唱える`, note: "使うか選べる（マナも文明もいらない）", on: true, src: b, free: true });
        }
        out.push({
          key: `b${b}_${i}`,
          type: "toggle",
          red: r.n,
          label: `《${s0.cards[b].n}》${r.sasage && !r.lbl ? "のササゲール" : ""}${r.shCost ? `：シールドを${r.shCost}つ墓地に置いて、` : "："}コストを${r.upTo ? "最大" : ""}${r.n}少なく`,
          note: [!r.opt && !r.cond ? "強制" : "使うか選べる", r.once && (r.shCost ? "各ターン1回まで" : "各ターン1回まで（手で確認）"), r.cond && `条件：${r.cond}${condEval(r.cond, b, s0) === true ? "（満たしています）" : condEval(r.cond, b, s0) === false ? "（満たしていません）" : ""}`, r.sasage && `使うと《${s0.cards[b].n}》を破壊`, r.shCost && `使うとシールドを${r.shCost}つ墓地へ（最後のシールドから）`].filter(Boolean).join("・"),
          on: (!r.opt && !r.cond) || (!!r.cond && !r.opt && condEval(r.cond, b, s0) === true),
          src: b,
          sasage: r.sasage,
          shCost: r.shCost || 0,
          ...(r.zone ? { zone: r.zone } : {}),
        });
      });
    });
    // 「このターン、次に召喚するクリーチャー1体のコストをN少なくする」（フェアリー・ギフト・鬼寄せの術）
    if (mode === "creature")
      (s0.nextRed || []).forEach((r, i) => {
        if (r.t !== s0.turn || !matchFilter(r.f || {}, card.c)) return;
        out.push({ key: `nx${i}`, type: "toggle", red: r.n, label: `《${r.by}》：コストを${r.n}少なく`, note: "強制・このターン次に召喚するクリーチャー1体", on: true, src: null });
      });
    // 担当 e：「召喚する時、自分のシールドを2つまで選ぶ。選んだシールド1つにつきコストを1少なく」（選んだシールドは手札へ。S・トリガーは使えない）
    {
      const sd = mode === "creature" ? shieldDiscountOf(card.c) : null;
      if (sd && s0.z.shield.length) out.push({ key: "shd", type: "act", a: { k: "act", act: "hand", from: "shield", f: {}, n: sd.max, perSel: true, per: 1, red: sd.per, what: "シールド" }, red: sd.per, label: "シールドを選んで軽減", note: `選んだシールド1つにつきコスト-${sd.per}（${sd.max}つまで。選んだシールドは手札へ、S・トリガーは使えない）` });
    }
    selfReductions(card.c).forEach((r, i) => {
      if (r.k === "drawT") {
        const d = s0.drawT || 0;
        const b0 = costFor(card.c, mode) || 0;
        out.push({ key: `s${i}`, type: "toggle", red: Math.max(0, Math.min(d * r.red, b0 - (r.min || 1))), label: `このターン引いた${d}枚につきコストを${r.red}少なく`, note: `強制・コストは${r.min || 1}より少なくならない（このターン引いたカード：${d}枚）`, on: true });
      } else if (r.k === "count") {
        // 「自分の墓地にあるクリーチャー1体につき、コストを1少なくする（コストはN以下にならない）」など
        const { n, unknown } = countFor(r.spec, s0);
        const b0 = costFor(card.c, mode) || 0;
        const red = Math.max(0, Math.min(Math.floor(n / (r.per || 1)) * r.red, b0 - r.min));
        out.push({ key: `s${i}`, type: "toggle", red, floor: r.min, label: `${r.what}${r.per}${r.unit}につきコストを${r.red}少なく`, note: `${r.opt ? "使うか選べる" : "強制"}・いま${n}${unknown ? "（一人回しでは相手のカードは数えません。手で軽減して）" : ""}・コストは${r.min}より少なくならない`, on: red > 0 });
      } else if (r.k === "cond") {
        const ok = condEval(r.cond, id, s0);
        out.push({ key: `s${i}`, type: "toggle", red: r.red, label: `コストを${r.red}少なく`, note: `条件：${r.cond}${ok === true ? "（満たしています）" : ok === false ? "（満たしていません）" : "（手で確認）"}`, on: ok === true });
      }
      else if (!out.some((x) => x.type === "act")) out.push({ key: `s${i}`, type: "act", a: r, red: r.red, label: r.text === "ハイパーエナジー" ? "ハイパーエナジー" : `${altSummary({ ...r, sum: 0, n: r.any ? "好きな数" : r.n })}と軽減`, note: r.any ? `${r.per > 1 ? `${r.per}${ALT_UNIT(r)}` : ALT_UNIT(r) === "体" ? "1体" : "1枚"}につき${r.red}少なく${r.text === "ハイパーエナジー" ? "（コストが異なるクリーチャー）" : ""}` : `${r.red}少なく` });
    });
    // 担当 s3：常在のコストの増減（自分・相手のバトルゾーンのカード、カード自身の「コストを3多くする」）。相手の「軽減は無効」（ダイヤモン星）
    {
      const { rows, stop } = s3CostInfo(id, mode, s0);
      out.push(...rows);
      if (stop) out.forEach((r) => r.type === "toggle" && r.red > 0 && !r.free && ((r.on = false), (r.note = `相手の《${stop}》の効果で使えない・${r.note}`)));
    }
    if (s0.cards[id] && s0.cards[id].c) out.push(...qa4CostRows(s0.cards[id].c, mode)); // 担当 qa4：「召喚コストを2少なくしてもよい。そうしたら、このクリーチャーが出た時、〜」
    out.push(...s6Rows(id, mode, s0, out)); // 担当 s6：「各ターンに一度」「初めて召喚する」の軽減・コストの下限・マナをすべての文明として使う
    return out;
  };
  // 担当 s3：コストの増減の行（redsFor・CPU の払えるかの見積もり）
  const s3CostInfo = (id, mode, s0 = live.current) => {
    const card = s0.cards[id];
    if (!card || !card.c) return { rows: [], stop: "" };
    const face = mode === "spell" && !isSpell(card.c) ? spellFaceOf(card.c) || card.c : card.c;
    const mine = s0.z.battle.filter((b) => b !== id && s0.cards[b].up !== false && s0.cards[b].c && !(s0.cards[b].seal || []).length).map((b) => ({ id: b, c: s0.cards[b].c, cross: s0.cards[b].cross }));
    const opp = vs && oppSnapRef.current && cardDb ? (oppSnapRef.current.battle || []).map((o) => ({ c: o && o.n ? findCard(cardDb, o.n) : null, tap: !!(o && o.tap) })) : null;
    try {
      return s3CostRows({ card: face, mode, id, s0, mine, opp, oppTurn: !!vs && vsTurn === "opp", countPer: (per, owner, src) => s3Count(per, owner, src, s0), condEval, zone: zoneOf(s0, id), castN: s0.castT && s0.castT.t === s0.turn ? s0.castT.n : 0 });
    } catch (e) {
      return { rows: [], stop: "" };
    }
  };
  // 担当 s6：支払いの行を足す（src/fx/s6.js の s6CostRows・s6ManaAny）
  const s6Rows = (id, mode, s0, rows) => {
    const card = s0.cards[id];
    if (!card || !card.c) return [];
    try {
      const face = mode === "spell" && !isSpell(card.c) ? spellFaceOf(card.c) || card.c : card.c;
      const mine = s0.z.battle.filter((b) => b !== id && s0.cards[b].up !== false && s0.cards[b].c && !(s0.cards[b].seal || []).length).map((b) => ({ id: b, c: s0.cards[b].c, cross: s0.cards[b].cross }));
      const out = s6CostRows({ card: face, mode, id, s0, mine, opp: null, oppTurn: !!vs && vsTurn === "opp", countPer: (per, owner, src) => s3Count(per, owner, src, s0), condEval, zone: zoneOf(s0, id), castN: s0.castT && s0.castT.t === s0.turn ? s0.castT.n : 0 }, rows);
      mine.forEach((b) => {
        const ma = s6ManaAny(b.c);
        if (ma && (ma.kind === "any" || mode === "creature") && ma.f.test(face)) out.push({ key: `s6civ${b.id}`, type: "toggle", red: 0, anyCiv: true, s6: true, label: `《${b.c.n || ""}》：マナをすべての文明として使う`, note: "使うか選べる（文明が足りなくても払える）", on: true, src: b.id });
      });
      return out;
    } catch (e) {
      return [];
    }
  };
  // 担当 jsabyss：墓地から使うカードの軽減の行（「自分の墓地にあるカードの実行コストを2少なくする」など。zone: "grave" の行だけ）
  const graveReds = (id, mode, s0 = live.current) => {
    try {
      return zoneOf(s0, id) === "grave" ? redsFor(id, mode).filter((r) => r.zone === "grave" && r.type === "toggle" && r.red > 0) : [];
    } catch (e) {
      return [];
    }
  };
  // 担当 jsabyss：墓地から使うときの、強制の軽減を入れたコスト（コストは1より少なくならない。もとが0ならそのまま）
  const graveCost = (id, mode, base) => {
    if (!(base > 0)) return base;
    const red = graveReds(id, mode).filter((r) => r.on).reduce((a, r) => a + r.red, 0);
    return red ? Math.max(1, base - red) : base;
  };
  // 担当 s3：強制で増えるコストの合計（CPU が払えるかを見る）
  const s3IncOf = (id, mode, s0 = live.current) => s3CostInfo(id, mode, s0).rows.filter((r) => r.inc && r.on).reduce((a, r) => a - r.red, 0);
  const payInfo = (pay) => {
    const c = st.cards[pay.id];
    const base = (pay.alt && pay.alt.cost != null ? pay.alt.cost : costFor(c.c, pay.mode)) || 0;
    const reds = pay.reds || [];
    let red = pay.manual || 0;
    let inc = 0; // 担当 s3：増えるコスト（red が負の行）
    for (const r of reds) {
      if (r.type === "toggle" && pay.on[r.key]) r.red < 0 ? (inc -= r.red) : (red += r.red);
      if (r.type === "act") red += r.a.any || r.a.perSel ? Math.floor(pay.sel.length / (r.a.per || 1)) * r.red : pay.sel.length >= r.a.n ? r.red : 0;
    }
    // 「コストは0より少なくならない」など：使っている軽減の下限（ふつうは1）
    let floor = Math.min(1, ...reds.filter((r) => r.floor != null && (r.type !== "toggle" || pay.on[r.key])).map((r) => r.floor));
    floor = Math.max(floor, Math.min(base + inc, Math.max(0, ...reds.filter((r) => r.floorUp && pay.on[r.key]).map((r) => r.floorUp)))); // 担当 s6：「文明の数より少なくならない」
    const cost = inc ? s3PayCost(base, red, inc, floor) : base > 0 ? Math.max(floor, base - red) : 0;
    return { base, red: base - cost, cost };
  };
  // alt：別の方法で使う { label, cost, mark }（J・O・E・B・A・D・G・ゼロ・シンパシー・キリフダッシュなど）
  // 担当 s4：「コスト5以下の、クリーチャーの能力と呪文の効果を無視する」（ゲンムエンペラー・モモムゲン）：無視させるカードの名前（なければ null）
  const s4IgnoreBy = (id, mode) => {
    const s0 = live.current;
    const cd = s0.cards[id];
    if (!cd || !cd.c) return null;
    const c = mode === "spell" && !isSpell(cd.c) ? spellFaceOf(cd.c) || cd.c : cd.c;
    if (mode !== "spell" && !isCreature(c)) return null;
    const ws = [...s0.z.battle.filter((b) => b !== id && s0.cards[b].up && s0.cards[b].c && !(s0.cards[b].seal || []).length).map((b) => ({ n: s0.cards[b].n, c: s0.cards[b].c })), ...(vs && oppSnapRef.current && Array.isArray(oppSnapRef.current.battle) ? oppSnapRef.current.battle.filter((b) => b && b.n && oppCard(b.n)).map((b) => ({ n: b.n, c: oppCard(b.n), opp: true })) : [])];
    for (const w of ws) if (s4Ignored(s4Ignore(w.c), c, civsOf(c).length)) return (w.opp ? "相手の" : "") + `《${w.n}》`;
    return null;
  };
  const useCard = (id, to, mode, alt) => {
    mode = mode || (to === "battle" ? "creature" : "spell");
    // 進化元に含まれるカードの枚数でコストが下がる（ゴルギーオージャー）：先に進化元を選んでもらう
    // ソウルシフト：進化元のコストだけ少なく（∞ソウルシフトは進化元すべてのコストの合計）。コストは1より少なくならない
    const ssm = String(live.current.cards[id].c.e || "").normalize("NFKC").match(/(?:^|\n)\s*(∞)?ソウルシフト/);
    const er = mode === "creature" && !(alt && alt.evoDone) ? evoCountReduce(live.current.cards[id].c) || (ssm ? { soul: ssm[1] ? "sum" : "max", min: 1 } : null) : null;
    if (er && zoneOf(live.current, id) === "hand" && evoAsk({ id, kind: "usecost", to, mode, alt, er }, false)) return;
    if (!er && mode === "creature" && !(alt && (alt.evoDone || alt.cost != null)) && zoneOf(live.current, id) === "hand" && (hasEvoCostA14(live.current.cards[id].c) || live.current.z.battle.some((b) => b !== id && hostEvoCostA14(live.current.cards[b].c))) && evoAsk({ id, kind: "usecost", to, mode, alt, er: { a14: true } }, false)) return; // 担当 a14：進化元で軽くなるときは、先に進化元を選ぶ
    const cardC = alt && alt.side ? swapC(live.current.cards[id].c) : live.current.cards[id].c;
    if (mode === "spell" && to !== "deckbottom") to = spellTo(cardC);
    const cost = alt && alt.cost != null ? alt.cost : costFor(cardC, mode);
    const fromHand = zoneOf(live.current, id) === "hand";
    // 担当 jsabyss：墓地から使うときは「自分の墓地にある〜のコストを2少なくする」（アビス記号jS・アビスベル＝ジャシン帝）の軽減だけ
    const fromGrave = zoneOf(live.current, id) === "grave";
    const reds = fromHand && cost != null && (cost > 0 || s3IncOf(id, mode) > 0) ? redsFor(id, mode) : fromGrave && cost > 0 ? graveReds(id, mode) : [];
    // マナを払う設定のとき、または軽減に手札を捨てる・破壊するなどの操作があるときは、支払いの画面を出す
    const side = reds.some((r) => r.type === "act" || r.sasage || r.shCost || r.qa4cip); // qa4cip：軽減を使うかで「出た時」が変わる（担当 qa4）
    if ((fromHand || (alt && alt.fromZone) || (fromGrave && reds.length)) && cost != null && (cost > 0 || reds.some((r) => r.inc)) && (opt.payMana || side)) {
      const on = {};
      reds.forEach((r) => r.type === "toggle" && (on[r.key] = r.on));
      return setPay({ id, to, mode, chosen: [], alt, reds, on, sel: [], manual: 0, noMana: !opt.payMana });
    }
    doUse(id, to, mode, [], alt);
  };
  const payExec = (withMana) => {
    const { id, to, mode, chosen, alt, reds = [], on = {}, sel = [] } = pay;
    const info = payInfo(pay);
    const s0 = live.current;
    const sas = reds.filter((r) => r.sasage && on[r.key]);
    const act = reds.find((r) => r.type === "act");
    // 鬼黒皇グレイテスト・ジャオウガ：選んだシールドは見ないで覚えておき、出た時に手札へ（中身はログにも出さない）
    const shd = act && act.key === "shd";
    // 「自分のシールドを1つ墓地に置いてもよい。そうしたら、コストを2少なくする」（邪具 ガンマ＝ガンマ）：最後のシールドから墓地へ
    const shc = reds.filter((r) => r.shCost && on[r.key]);
    if (shc.length)
      change(`軽減：${shc.map((r) => `《${s0.cards[r.src].n}》の能力でシールドを${r.shCost}つ墓地に置く`).join("、")}`, (s) => {
        shc.forEach((r) => {
          for (let k = 0; k < r.shCost && s.z.shield.length; k++) place(s, s.z.shield[s.z.shield.length - 1], "grave");
          s.redOnce = { ...(s.redOnce || {}), [r.key]: s.turn };
        });
      });
    if (shd && sas.length) change(`軽減：${sas.map((r) => `ササゲールで《${s0.cards[r.src].n}》を破壊`).join("、")}`, (s) => sas.forEach((r) => place(s, r.src, "grave")));
    else if (shd) {
      /* 選んだシールドは、使ったときにカードに覚える（doUse） */
    } else if (sas.length || (act && sel.length)) {
      const parts = [];
      if (act && sel.length) parts.push(`${sel.map((m) => `《${s0.cards[m].n}》`).join("")}を${altActName(act.a)}`);
      sas.forEach((r) => parts.push(`ササゲールで《${s0.cards[r.src].n}》を破壊`));
      change(`軽減：${parts.join("、")}`, (s) => {
        if (act)
          sel.forEach((m) => {
            if (act.a.act === "tap") s.cards[m] = { ...s.cards[m], tap: true };
            else place(s, m, act.a.act === "bottom" ? "deck" : act.a.act, { bottom: act.a.act === "bottom" });
          });
        sas.forEach((r) => place(s, r.src, "grave"));
      });
    }
    let alt2 = info.red > 0 ? { ...(alt || {}), label: `${alt && alt.label ? `${alt.label}・` : ""}軽減${info.red}`, cost: info.cost } : info.red < 0 ? { ...(alt || {}), label: `${alt && alt.label ? `${alt.label}・` : ""}コスト+${-info.red}`, cost: info.cost } : alt;
    if (act && !shd && act.a.act === "grave" && act.a.from === "battle" && mode === "creature") alt2 = { ...(alt2 || {}), sumKill: sel.length }; // 担当 a（12回目）：召喚する時に破壊したクリーチャーの数（BAKUOOON・ミッツァイル）
    // 担当 s3：「召喚コストを2少なくしてもよい。そうしたら、このターンの終わりにこのクリーチャーを破壊する（手札に戻す）」
    {
      const e3 = reds.find((r) => r.eot && on[r.key]);
      if (e3 && mode === "creature") alt2 = { ...(alt2 || {}), mark: "eot", markVal: { t: s0.turn, to: e3.eot.to, bottom: false, draw: e3.eot.draw || 0 } };
    }
    if (mode === "creature" && reds.some((r) => r.qa4cip && on[r.key])) alt2 = { ...(alt2 || {}), mark: "qa4cip", markVal: s0.turn }; // 担当 qa4：軽減して召喚した印（出た時の条件）
    // 担当 s6：「各ターンに一度」の軽減を使った印・「そうしたら、このクリーチャーを破壊する」（タンクリオ）・「タップして出る」（泥名）
    {
      const r6 = reds.filter((r) => r.s6 && on[r.key] && (r.once || r.killSrc));
      if (r6.length)
        change(`軽減：${r6.map((r) => `《${(s0.cards[r.src] && s0.cards[r.src].n) || ""}》${r.killSrc ? "を破壊" : "（各ターンに一度）"}`).join("、")}`, (s) =>
          r6.forEach((r) => {
            if (r.once) s.redOnce = { ...(s.redOnce || {}), [r.key]: s.turn };
            if (r.killSrc && s.z.battle.includes(r.src)) place(s, r.src, "grave");
          }),
        );
      if (mode === "creature" && reds.some((r) => r.tapIn && on[r.key])) alt2 = { ...(alt2 || {}), mark: "tap", markVal: true };
    }
    if (shd) alt2 = { ...(alt2 || {}), shPick: [...sel], label: sel.length ? `${(alt2 && alt2.label) || ""}（シールド${sel.length}つを選ぶ・中身は見ない）` : alt2 && alt2.label };
    doUse(id, to, mode, withMana ? chosen : [], alt2);
    setPay(null);
  };
  // 使う：クリーチャーなどはバトルゾーンへ。呪文は効果を処理しているあいだ「使う」ゾーンに置き、終わったら墓地（チャージャーはマナ）へ
  // 創世竜 Drache der'Zen：自分のターン中にマナゾーンからタマシードを実行したら、山札の上をマナに置いてもよい
  const manaBonusEffs = (id, fromZone) => {
    if (!opt.auto || fromZone !== "mana" || (vs && vsTurn !== "me")) return [];
    const s1 = live.current;
    if (!/タマシード/.test(s1.cards[id].c.t || "")) return [];
    const mb = [];
    s1.z.battle.forEach((b) => {
      if (!s1.cards[b].up || !s1.cards[b].c) return;
      manaUseBonus(s1.cards[b].c).forEach((w) => {
        if (w.f && Object.keys(w.f).length && !matchFilter(w.f, s1.cards[id].c)) return;
        mb.push(mkEff(b, s1.cards[b].n, w.steps.map((x) => ({ ...x, src: b })), "manabonus", { id }));
      });
    });
    return mb;
  };
  const doUse = (id, to, mode, mana, alt) => {
    // 両面とも呪文のツインパクト：下の面を選んだら、下の面として唱える
    if (alt && alt.side && live.current.cards[id] && !live.current.cards[id].c._sw) {
      const nm2 = faceNames(live.current.cards[id].c)[1];
      change(`《${live.current.cards[id].n}》の《${nm2}》側を唱える`, (s) => (s.cards[id] = { ...s.cards[id], c: swapC(s.cards[id].c) }));
    }
    // ギャラクシールド：コストを支払って、表向きのシールドとして置く
    if (alt && alt.galaxy) {
      const nm = live.current.cards[id].n;
      return change(`《${nm}》をギャラクシールド（コスト${alt.cost}）で表向きのシールドに置く${mana.length ? `（マナ${mana.length}枚をタップ）` : ""}`, (s) => {
        mana.forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true }));
        place(s, id, "shield");
        s.cards[id] = { ...s.cards[id], up: true };
      });
    }
    // 担当 a14：デッキ進化（クリーチャーでなければ手札に戻る）・Mデッキ進化（上から3枚の中のクリーチャー）・OMGデッキ進化（src/fx/a14.js の deckEvoA14）
    {
      const de = mode === "creature" && to === "battle" && !(alt && (alt.evo || alt.evoDone)) && live.current.z.deck.length ? deckEvoA14(live.current.cards[id].c) : null;
      const s0 = live.current;
      const nm = s0.cards[id].n;
      const tapM = (s) => (mana || []).forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true }));
      if (de && de.kind === "omg") {
        change(`OMGデッキ進化：山札をシャッフルし、1枚目を裏向きのまま《${nm}》の下に重ねる`, (s) => (s.z.deck = shuffle(s.z.deck)));
        alt = { ...(alt || {}), evo: [live.current.z.deck[0]], evoDone: true };
      } else if (de && de.kind === "top") {
        const top = s0.z.deck[de.n - 1];
        if (top && isCreature(s0.cards[top].c)) alt = { ...(alt || {}), evo: [top], evoDone: true };
        else {
          change(`デッキ進化：山札の上は《${top ? s0.cards[top].n : "なし"}》（クリーチャーではない）ので、《${nm}》は手札に戻る`, tapM);
          return flash(`デッキ進化：山札の上がクリーチャーではないので、《${nm}》は出せません（手札に戻ります）`, 4000);
        }
      } else if (de && de.kind === "pick") {
        const top = s0.z.deck.slice(0, de.n);
        if (!top.some((x) => isCreature(s0.cards[x].c))) {
          change(`Mデッキ進化：表向きにした${top.map((x) => `《${s0.cards[x].n}》`).join("")}にクリーチャーがないので、すべて墓地へ。《${nm}》は手札に戻る`, (s) => (tapM(s), top.forEach((x) => place(s, x, "grave"))));
          return flash(`Mデッキ進化：クリーチャーがなかったので、《${nm}》は手札に戻ります`, 4000);
        }
        setEvo({ id, kind: "use", to, mode, mana, alt: { ...(alt || {}), a14rest: top }, info: { name: "Mデッキ進化", from: "deck", top: de.n, opt: false, n: de.pick, many: false, cond: "クリーチャー", alts: [{ type: "クリーチャー" }] }, chosen: [] });
        return;
      }
    }
    // デッキ進化：山札の上から N 枚の上に置きつつ出す（山札のカードは裏向きのまま下に重ねる）
    {
      const dk = String(live.current.cards[id].c.e || "").normalize("NFKC").match(/(?:^|\n)\s*デッキ進化(GV|V)?\s*[:：][^\n]*?山札の上から(\d+)枚/);
      if (mode === "creature" && to === "battle" && dk && !(alt && alt.evo) && live.current.z.deck.length) alt = { ...(alt || {}), evo: live.current.z.deck.slice(0, +dk[2]), evoDone: true };
    }
    // 進化・NEO：進化元を選んでから出す
    if (mode === "creature" && to === "battle" && !(alt && alt.evoDone) && evoAsk({ id, kind: "use", to, mode, mana, alt }, true)) return;
    if (mode === "creature" && to === "battle" && dreamBlocked(live.current, id)) return flash("同じ名前のドリーム・クリーチャーがすでにバトルゾーンにいるので、新しくは出せません", 3500);
    if (mode === "creature" && to === "battle" && exileBlocked(live.current, id)) return flash(`${exileBlocked(live.current, id)}ので、《${live.current.cards[id].n}》は出せません`, 4000); // 担当 a20
    {
      const bl = blockedBy(faceOf(live.current.cards[id].c, mode), mode === "spell" ? "spell" : "creature");
      if (bl && zoneOf(live.current, id) === "hand") return flash(`行動の制限：${bl.replace(/^(?:次の[^、]*まで|このターン)、/, "")}。《${live.current.cards[id].n}》は${mode === "spell" ? "唱えられ" : "出せ"}ません`, 4500);
    }
    // 裁きの紋章：手札から唱えた後、墓地のかわりにシールド1つの上へ（手札からでなければ、またはシールドがなければ墓地へ）
    if (to === "shieldtop" && (zoneOf(live.current, id) !== "hand" || !live.current.z.shield.length)) to = "grave";
    const emblem = mode === "spell" && to === "shieldtop";
    const evoNow = !!(alt && alt.evo && alt.evo.length);
    odPaidRef.current[id] = (alt && alt.od) || null;
    viaRef.current[id] = (alt && alt.label) || null;
    feRef.current[id] = mode === "creature" ? mana.slice() : [];
    // バズレンダ：BR能力を、追加で支払った回数ぶん多く使う
    const bz = (alt && alt.buzz) || 0;
    const rep = (arr) => (!bz ? arr : mode === "spell" ? Array(bz + 1).fill(arr).flat() : arr.flatMap((x) => (x.br ? Array(bz + 1).fill(x) : [x])));
    // 手札などから召喚する（革命チェンジ・効果で出すときは doUse を通らない）：「召喚によって出た時」を使う
    sumRef.current = mode === "creature" && to === "battle" ? id : null;
    const steps = opt.auto ? rep(stepsFor(id, mode, evoNow)) : [];
    // ワンダブル：もう片方の呪文の効果も続けて使う
    if (opt.auto && alt && alt.both) {
      const bf = (live.current.cards[id].c.b || [])[0];
      if (bf && bf.e) steps.push(...parseFace(bf.e, "spell").steps.map((x) => ({ ...x, src: id })));
    }
    const viaUse = mode === "spell" && (steps.length > 0 || emblem);
    const abParts = opt.auto && mode !== "spell" ? abilParts(id, mode, evoNow).map(rep) : [];
    sumRef.current = null;
    const name = live.current.cards[id].n;
    const fromZone = zoneOf(live.current, id);
    const how = alt && alt.label ? `${alt.label}${alt.cost != null ? `・コスト${alt.cost}` : ""}で` : "";
    const evoTxt = evoText(alt && alt.evo);
    change(`《${name}》を${how}${mode === "spell" ? "唱える" : "使う"}${evoTxt}${mana.length ? `（マナ${mana.length}枚をタップ）` : ""}${mode === "spell" && !viaUse && to === "mana" ? "（チャージャーでマナへ）" : ""}`, (s) => {
      mana.forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true }));
      place(s, id, viaUse ? "use" : to, { evo: alt && alt.evo, summon: mode === "creature" && to === "battle", cast: mode === "spell" });
      // 鬼黒皇グレイテスト・ジャオウガ：召喚する時に選んだシールド（出た時に手札へ）
      if (mode === "creature") s.cards[id] = { ...s.cards[id], shPick: (alt && alt.shPick) || [], sumKill: (alt && alt.sumKill) || 0 };
      if (alt && alt.mark) s.cards[id] = { ...s.cards[id], [alt.mark]: alt.markVal != null ? alt.markVal : true };
      if (alt && alt.onceKey) s.zsOnce = { ...(s.zsOnce || {}), [alt.onceKey]: s.turn }; // 「各ターンに1度」使った
      if (alt && alt.taizai) s.taizai = { turn: s.turn, n: (s.taizai && s.taizai.turn === s.turn ? s.taizai.n : 0) + 1 };
      if (mode === "spell") s.castT = { t: s.turn, n: (s.castT && s.castT.t === s.turn ? s.castT.n : 0) + 1 }; // 「そのターン自分が呪文を唱えていれば」
      {
        // 担当 a（12回目）：このターンにコスト5以上の呪文・タマシードを使った（ラクリマ・クロウラー）
        const uc = s.cards[id].c;
        const sf = mode === "spell" && !isSpell(uc) && spellFaceOf(uc) ? spellFaceOf(uc) : uc;
        if ((mode === "spell" || /タマシード/.test(uc.t || "")) && (costOf(sf) || 0) >= 5) s.big5 = a12Stamp(s);
      }
      if (alt && alt.evo && alt.evo.length) stackEvo(s, id, alt.evo);
      if (alt && alt.gyaku) {
        // 逆転撃：この攻撃中はもう使えない。次の自分のターンのはじめにコストを払う
        s.gyaku = [...(s.gyaku || []), { name, n: alt.gyaku.n, civs: alt.gyaku.civs }];
        s.oppAtk = { ...(s.oppAtk && typeof s.oppAtk === "object" ? s.oppAtk : {}), gyaku: true };
      }
    });
    if (alt && alt.gyaku && vs) vsSend({ t: "req", by: name, text: `《${name}》の逆転撃を使いました` });
    const mg = mode === "spell" ? mgEffs(live.current, "spell", id) : [];
    const mb = manaBonusEffs(id, fromZone);
    const mainEffs = abParts.length > 1 ? abParts.map((p) => mkEff(id, name, p, mode)) : steps.length || emblem ? [mkEff(id, name, viaUse ? [...steps, emblem ? { k: "shieldstack", what: "src", src: id, up: true, pos: "top", must: true } : { k: "finish", src: id, to }] : steps, mode)] : [];
    // 置換効果（キャディ・ビートルなど）でバトルゾーンに出なかった：「出た時」の能力は誘発しない
    const noEnter = mode === "creature" && ((noEnterRef.current.has(id) && !live.current.z.battle.includes(id)) || !!(live.current.cards[id] && live.current.cards[id].noCip && live.current.cards[id].bt === live.current.turn && live.current.z.battle.includes(id))); // 担当 s4：noCip
    const extra = opt.auto && mode === "creature" && to === "battle" && !noEnter ? entryExtra(id).map((p) => mkEff(id, name, p, "creature")) : [];
    if (noEnter) mainEffs.length = 0;
    if (alt && alt.s6then && alt.s6then.length && mode === "creature" && !noEnter) extra.push(mkEff(id, name, alt.s6then.map((x) => ({ ...x, src: id })), "creature")); // 担当 s6：代わりの支払いの「そうしたら、〜」
    // 担当 s4：能力・効果を無視するカード（ゲンムエンペラーなど）があれば、出た時の能力・呪文の効果は使わない（呪文は墓地へ置くだけ）
    const igBy = opt.auto && (mode === "creature" || mode === "spell") ? s4IgnoreBy(id, mode) : null;
    if (igBy) {
      flash(`${igBy}の効果で、《${name}》の${mode === "spell" ? "呪文の効果" : "能力"}は無視されます`, 4000);
      if (mode === "creature") mainEffs.length = 0;
      else mainEffs.forEach((e, i) => (mainEffs[i] = { ...e, steps: (e.steps || []).filter((x) => x.k === "finish" || x.k === "shieldstack") }));
    }
    if (((steps.length || emblem) && !noEnter) || mg.length || mb.length || extra.length) queue([...extra, ...mainEffs, ...mg, ...mb]);
    if (mode === "spell") castWatch(id);
    strigUsed(id);
  };
  // 「使う」ゾーンに置いたカード：種類を見て、召喚か詠唱か（ツインパクトは選ぶ）
  // 手札（墓地など）から使うとき、踏み倒し・代わりのコストなどがあれば、ふつうに使うか選ぶ
  // 担当 kernel：デッキに《青寂の精霊龍 カーネル》など、同じ名前のツインパクト版があるふつうのカードが入っていたら、開いたときに1回だけ知らせる
  const twinNoteRef = useRef("");
  useEffect(() => {
    const tw = (rows || []).filter((x) => x && x.c && (x.c._tw || []).length);
    const key = tw.map((x) => x.n).join("|");
    if (!tw.length || twinNoteRef.current === key) return;
    twinNoteRef.current = key;
    setTimeout(() => flash(`${tw.slice(0, 2).map((x) => `《${x.n}》`).join("")}${tw.length > 2 ? `ほか${tw.length - 2}種類` : ""}はツインパクトではないカードです（ツインパクト版はデッキ編集で入れ替えられます）`, 6000), 1200);
  }, [rows]);
  const useAny = (id, skipAlt, battle) => {
    const c = st.cards[id].c;
    if (!skipAlt && altOptions(id).length) return setAltPick({ id, battle });
    const faces = [c, ...(c.b || [])];
    const sp = faces.some((f) => /呪文/.test(f.t || ""));
    const other = faces.some((f) => !/呪文/.test(f.t || ""));
    if ((sp && other) || bothSpells(c)) return setUseChoice(id);
    if (battle && !sp) return useCard(id, "battle"); // 呪文はバトルゾーンへ動かしても唱える（CPUも同じ）
    useCard(id, sp ? "grave" : "battle", sp ? "spell" : "creature");
  };

  // ---------- 代わりのコストで使う（富士山ッピング・シンクロ・〇〇など） ----------
  // カードを「使う」ゾーンに置き、条件に合うカードを選んで手札に戻す・破壊・タップなどをしたら、マナをタップせずに出す（唱える）
  const ALT_UNIT = (a) => (a.from === "battle" ? "体" : a.from === "shield" ? "つ" : "枚");
  const altActName = (a) => ({ hand: "手札に戻す", grave: a.from === "hand" ? "捨てる" : a.from === "battle" ? "破壊する" : "墓地に置く", tap: "タップする", manaTap: "タップしてマナゾーンに置く", bottom: "山札の下に置く", hyper: "超次元ゾーンに置く" })[a.act];
  // 「手札に戻す」→「手札に戻して」
  const teForm = (t) => t.replace(/する$/, "して").replace(/戻す$/, "戻して").replace(/置く$/, "置いて").replace(/捨てる$/, "捨てて");
  const altSummary = (a) => (a.from2 ? `${ZN[a.from]}と${ZN[a.from2]}から${a.what}を${a.n}つずつ${altActName(a)}` : `${a.from === "grave" ? "墓地の" : a.from === "hand" ? "手札の" : a.from === "mana" ? "マナの" : ""}${a.other ? "他の" : ""}${a.tapped ? "タップしている" : ""}${a.what}を${a.sum ? `コストの合計${a.sum}以上` : `${a.n}${ALT_UNIT(a)}`}${altActName(a)}`);
  const startAlt = (id, a, resume) => {
    const from = zoneOf(live.current, id);
    if (from !== "use") change(`《${live.current.cards[id].n}》を使うゾーンへ（代わりのコストで${a.spell ? "唱える" : "出す"}）`, (s) => place(s, id, "use"));
    setAltUse({ id, a, from: from === "use" ? "hand" : from, chosen: [], resume: !!resume });
  };
  const altCands = (au, s0 = st) => {
    const { id, a } = au;
    return [...s0.z[a.from], ...(a.from2 ? s0.z[a.from2] : [])].filter((x) => { // from2：2つ目のゾーン（卍夜の降凰祭：バトルゾーンと墓地から2つずつ。担当 a 12回目）
      if (x === id) return false;
      const c = s0.cards[x];
      if (a.tapped && !c.tap) return false;
      if (a.untapped && c.tap) return false;
      if (a.from === "shield") return true;
      return !a.f || a.f.loose || matchFilter(a.f, c.c);
    });
  };
  // 代わりのコストを払えるか（戻す・捨てる対象が足りているか）。足りなければ、誘発してもすぐに取り消す
  const altFeasible = (au, s0 = live.current) => {
    const pool = altCands(au, s0);
    if (au.a.sum) return pool.reduce((n, m) => n + (costOf(s0.cards[m].c) || 0), 0) >= au.a.sum;
    if (au.a.from2) return pool.filter((m) => s0.z[au.a.from].includes(m)).length >= au.a.n && pool.filter((m) => s0.z[au.a.from2].includes(m)).length >= au.a.n2;
    return pool.length >= (au.a.n || 1);
  };
  const altProgress = (au) => {
    const { a, chosen } = au;
    if (a.sum) {
      const t = chosen.reduce((n, m) => n + (costOf(st.cards[m].c) || 0), 0);
      return { ok: t >= a.sum, text: `選んだカードのコストの合計 ${t}／${a.sum}以上` };
    }
    if (a.from2) {
      const k1 = chosen.filter((m) => st.z[a.from].includes(m)).length;
      const k2 = chosen.length - k1;
      return { ok: k1 === a.n && k2 === a.n2, text: `選んだ ${ZN[a.from]} ${k1}／${a.n}・${ZN[a.from2]} ${k2}／${a.n2}` };
    }
    return { ok: chosen.length === a.n, text: `選んだ ${chosen.length}／${a.n}${ALT_UNIT(a)}` };
  };
  const altExec = () => {
    const { id, a, chosen } = altUse;
    const s0 = live.current;
    const names = chosen.map((m) => (s0.cards[m].up || a.from !== "shield" ? `《${s0.cards[m].n}》` : "シールド")).join("");
    change(`代わりのコスト：${names}を${altActName(a)}`, (s) =>
      chosen.forEach((m) => {
        if (a.act === "tap") s.cards[m] = { ...s.cards[m], tap: true };
        else if (a.act === "manaTap") place(s, m, "mana", { tap: true });
        else place(s, m, a.act === "bottom" ? "deck" : a.act, { bottom: a.act === "bottom" });
      })
    );
    setAltUse(null);
    // ムゲンクライム・フシギバース：マナのコストも払って召喚する
    const pc = a.fushigi ? Math.max(a.fushigi.min, a.fushigi.cost - (costOf(s0.cards[chosen[0]].c) || 0)) : a.payCost;
    if (pc != null) {
      const alt = { label: a.payLabel, cost: pc };
      if (opt.payMana && pc > 0) setPay({ id, to: "battle", mode: "creature", chosen: [], alt, reds: [], on: {}, sel: [], manual: 0, noMana: false });
      else doUse(id, "battle", "creature", [], alt);
    } else doUse(id, a.spell ? spellTo(s0.cards[id].c) : "battle", a.spell ? "spell" : "creature", [], { label: "代わりのコスト" });
    if (altUse.resume && fxRef.current) fxNext();
  };
  const altCancel = () => {
    const { id, from, resume } = altUse;
    setAltUse(null);
    if (zoneOf(live.current, id) === "use") change(`《${live.current.cards[id].n}》を${ZN[from] || "手札"}に戻す（使うのをやめる）`, (s) => place(s, id, from || "hand"));
    if (resume && fxRef.current) fxNext();
  };

  // ---------- 効果の処理 ----------
  // 効果1つ = { key, name, src, steps, opt }（opt: 強制でない＝「〜してもよい」だけの効果）
  // fx = { ...処理中の効果, i, sel, all, wait: [待機中の効果] }。処理中の効果がなく待機だけのときは steps が空
  const AUTO = { nolose: 1, losefx: 1, xturn: 1, eot: 1, swapmh: 1, awlink: 1, unlink: 1, jokyo: 1, afteratk: 1, plall: 1, win: 1, hyperon: 1, grant: 1, restrict: 1, count: 1, rest: 1, shuffle: 1, opp: 1, note: 1, finish: 1, joe: 1, bad: 1, flipto: 1, usecard: 1, fxa: 1, reshuffle: 1, useetb: 1, movedto: 1, shieldpick: 1, shkeep: 1, unhold: 1 };
  AUTO.strigall = AUTO.shfill = AUTO.noatk = 1; // 担当 c：手札に加えるシールドカードに「S・トリガー」を与える（一時的な効果を覚えるだけ）
  Object.assign(AUTO, { sealself: 1, sealmine: 1 }); // 担当b（2回目）：このクリーチャー／自分のクリーチャーすべてに封印を付ける
  AUTO.auramove = 1; // オーラ：付いていたオーラを動かす
  AUTO.fxc5 = 1; // 担当 c（4回目）：城で要塞化など（src/fx/c5.js）
  AUTO.fxd7 = 1; // 担当 d（6回目）：超GRを見る・墓地から見ないで選ぶ・オールサンライズなど（src/fx/d7.js）
  AUTO.fxd8 = 1; // 担当 d（7回目）：封印を1つ外す・EXライフを墓地へ・ゴッドのリンクを外す・ガチンコ・ジャッジで見せたカードを出すなど（src/fx/d8.js）
  AUTO.fxd6 = 1; // 担当 d（5回目）：墓地とマナの入れ替えなど（src/fx/d6.js）

  AUTO.fxc6 = 1; // 担当 c（5回目）：同じ名前を墓地へ・シールドの数をくらべるなど（src/fx/c6.js）
  AUTO.fxc8 = 1; // 担当 c（7回目）：攻撃の中止・持ち主がシールド化・同じコストを手札へなど（src/fx/c8.js）
  AUTO.fxc7 = 1; // 担当 c（6回目）：ゲーム外のカード・ツインパクトの呪文側・持ち主が山札をめくるなど（src/fx/c7.js）
  AUTO.fxb5 = 1; // 担当b（4回目）（src/fx/b5.js）
  AUTO.fxb6 = 1; // 担当b（5回目）：同じ名前のクリーチャーを手札に戻す など（src/fx/b6.js）
  AUTO.fxb7 = 1; // 担当b（6回目）：このターンの間の置換・このターンに出したカードを戻す など（src/fx/b7.js）
  AUTO.fxb4 = 1; // 担当b（3回目）：ターンの残りをとばす など（src/fx/b4.js）
  // 担当 a の手順（src/fx/a_run.js）に渡す盤面と操作
  // 担当 a（12回目）：いまのターンの印（対戦では相手のターンも分ける）
  const a12Stamp = (s0) => `${s0.turn}:${vs && vsTurnRef.current === "opp" ? "o" : "m"}`;
  const fxaApi = (src) => ({ s0: live.current, cur: fxRef.current, src, oppNow: vs ? vsTurnRef.current === "opp" : !!src && viaRef.current[src] === "S・トリガー", change, place, flash, perCount, boardStats, oppSnap: vs ? oppSnap : null, vsOact, oppCard, isCreature, setMoved: (ids) => (fxRef.current = { ...fxRef.current, moved: ids }), setMemo: (k, v) => (fxRef.current = { ...fxRef.current, memo: { ...(fxRef.current && fxRef.current.memo), [k]: v } }), zoneOf, effFor, recastEff, matchFilter, stackOnShield, live: () => live.current, mkEff, costOf, spellFaceOf, afterAtk: (id, to) => (afterAtkRef.current = [...afterAtkRef.current, { id, to, t: live.current.turn }]), qa6AfterFight /* 担当 qa6 */ });
  // 担当 a：「この呪文を手札から唱えた後、墓地からもう一度唱える」：この呪文の手順をもう一度（墓地から唱えたものとして）処理する効果
  //   もう一度唱える手順そのもの・手札から唱えた時だけの手順（recastDrop）と、それだけのための条件は除く。may なら唱えるかを先に聞く
  const recastEff = (id, may) => {
    const c = live.current.cards[id];
    if (!c) return null;
    let st = stepsFor(id, "spell").filter((y) => !(y.k === "fxa" && y.op === "recast") && !y.recastDrop);
    st = st.filter((y) => !(y.k === "if" && y.g != null && !st.some((z) => z !== y && (z.ig === y.g || z.og === y.g))));
    if (!st.length) return null;
    const G = 9e8 + (keyRef.current % 1e6);
    const head = may ? [{ k: "ask", neg: false, text: "この呪文を墓地からコストを支払わずにもう一度唱える", g: G, src: id }] : [];
    return mkEff(id, c.n, [...head, ...st.map((y) => (may && y.ig == null && y.og == null ? { ...y, ig: G } : y))], "spell");
  };
  // 「残りを好きな順序で山札の上/下に置く」は、2枚以上あれば順番をタップで選ぶ
  // 相手のカードを動かす効果は、対戦中で自分が選ぶものだけ止まって選ぶ（一人回しでは省略）
  // 公開した山札のカードを戻す前に、確認の画面を出す（相手の画面にも見えている）
  // 表向きにしたカードの確認。残りを並べて戻す手順（カードが見える）が続くときは、確認を省いてその画面で見てもらう（押す回数を減らす）
  const revealGate = (x) => ((x.k === "rest" && (!x.to || x.to === "deck") && !(x.to === "deck" && !x.shuffle && live.current.z.look.length > 1)) || x.k === "shuffle") && !x.seen && !!live.current.reveal && live.current.z.look.length > 0;
  const isAuto = (x) =>
    x.k === "oseal" || x.k === "unseal" || x.k === "nextred" ? true : x.k === "oshv" ? cpuMode : x.k === "strig" && x.decl ? true : x.k === "atkwait" ? cpuMode || !atkCards(live.current).length : x.k === "strigdecl" ? cpuMode : x.k === "zlink" ? cpuMode : revealGate(x) ? false : x.k === "altuse" && !altFeasible({ id: x.src, a: x.a }) ? true : x.k === "shieldstack" && x.target === "self" && !x.may ? true : x.k === "self" && (x.noEtb || x.auto || (x.ifPrev && !x.may && x.to === "grave")) /* 担当 marshal：「〜してもよい。そうしたら、このクリーチャーを破壊する」（絶望神サガ）は聞かずに破壊する */ ? true : x.k === "flipself" ? !x.may : x.k === "rest" ? !(x.to === "deck" && !x.shuffle && live.current.z.look.length > 1) : x.k === "oact" ? !(vs && oppSnap && x.who === "me") : AUTO[x.k] || (["draw", "top", "look", "gr", "tapself", "tapall", "all", "topunder"].includes(x.k) && !x.may);
  const isOpt = (steps) => steps.every((x) => x.may || x.upTo || x.ifPrev || x.k === "opp" || x.k === "gstrike" || (x.k === "oact" && !vs) || x.k === "note" || x.k === "if" || x.k === "strig" || x.k === "finish" || x.k === "sback");
  const setF = (v) => {
    fxRef.current = v;
    setFx(v);
  };
  // kind：誘発のきっかけ（一覧の見出しに出す）
  // by：何に対して誘発したか（{ id } 盤面のカード／{ name } 相手のカード名）
  const mkEff = (id, name, steps, kind, by) => ({ key: ++keyRef.current, name, src: id, steps, opt: isOpt(steps), kind, by: by || (steps[0] && steps[0].that != null ? { id: steps[0].that } : null) });
  const KIND = { untapw: "アンタップした時", creature: "出た時", spell: "唱えた時", attack: "攻撃する時", block: "ブロックした時", start: "ターンのはじめ", end: "ターンの終わり", strig: "S・トリガー", sback: "S・バック", discard: "捨てた時", leave: "離れた時", destroy: "破壊された時", escape: "エスケープ", jokyo: "解除", dynamo: "ダイナモ", cross: "クロス", sfpick: "シールド・フォース", glink: "G・リンク", entero: "他のカードが出た時", manain: "マナゾーンに置いた時", mugetsu: "無月の門", mfollow: "「無月の門」を使った時", gstrike: "G・ストライク", leaveo: "他のクリーチャーが離れた時", destroyo: "クリーチャーが破壊された時", oppend: "相手のターンの終わり", oppfx: "相手の効果", evopower: "シンカパワー（進化する時）", frev: "ファイナル革命", sc: "スペース・チャージ", tt: "TT能力", tapped: "タップした時", castme: "呪文を唱えた時", bwin: "バトルに勝った時", blose: "バトルに負けた時", attacked: "攻撃された時", blocked: "ブロックされた時", brk: "シールドをブレイクした時", allybwin: "クリーチャーがバトルに勝った時", oppstart: "相手のターンのはじめ", rev: "革命チェンジで出た時", shieldput: "シールドに置かれた時", manabonus: "マナから実行した時", joe: "J・O・E（ターンの終わり）", abyss: "アビスラッシュ（ターンの終わりに山札の下へ）", taizai: "無月の大罪（ターンの終わり）", shuukyoku: "終極宣言", bad: "B・A・D（ターンの終わり）", unblk: "ブロックされなかった時", jingi: "仁義", stay: "ステイ・バースト", ninja: "ニンジャ", kensei: "真・エスケープ", eot: "効果で予約（ターンの終わり）", rev0: "革命0トリガー", rinne: "輪廻∞", smax: "S-MAX進化", oppenter: "相手のクリーチャーが出た時", oppuse: "相手がカードを使った時", unseal: "コマンドが出た時（封印）", shieldleave: "シールドゾーンを離れた時", exlleave: "「EXライフ」シールドが離れた時", onien: "鬼エンド", kaihou: "禁断解放・零龍卍誕した時", tograve: "墓地に置かれた時", tograveb: "バトルゾーンから墓地に置かれた時", tograved: "山札から墓地に置かれた時", fromgrave: "墓地から出た時", zlink: "零龍星雲の儀", oppdisc: "相手が手札を捨てた時", oppdiscsp: "相手が手札から呪文を捨てた時", /* 担当 seikimatsu */ strigused: "「S・トリガー」を持つカードを実行した時", oppdestroy: "相手のカードが破壊された時", drawn: "カードを引いた時", milled: "山札の上から墓地に置いた時", aura: "オーラを付ける", auraon: "クリーチャーに付けた時", s4repl: "離れる時の置換（かわりに）" };
  Object.assign(KIND, { selfdisc: "手札から捨てられた時", selfdisco: "相手の効果で手札から捨てられた時" }); // 担当 a（13回目）
  KIND.gleaveb3 = "墓地からカードが離れた時"; // 担当b3
  Object.assign(KIND, { a16draw: "1枚目のカードを引く時", a16god: "ゴッドとリンクした時" }); // 担当 a16
  Object.assign(KIND, { a18: "能力", a18ninja: "ニンジャ・ストライクを使った時" }); // 担当 a18
  KIND.tograveu = "進化クリーチャーの下から墓地に置かれた時"; // 担当 a（3回目）
  KIND.togravee = "進化クリーチャーとして墓地に置かれた時"; // 担当 a（3回目）
  // O・ドライブで追加のマナを払った文明（カードごと）・どの方法で使ったか（D・D・D など）
  const odPaidRef = useRef({});
  const viaRef = useRef({});
  const feRef = useRef({}); // フォートE：召喚するときにタップしたマナ
  const odOk = (id, x) => x.od == null || (odPaidRef.current[id] || []).includes(x.od) || (x.od === "" && (odPaidRef.current[id] || []).length > 0);
  const sumRef = useRef(null); // 召喚して出しているカード（「召喚によって出た時」を使う）
  // 担当 d（6回目）：手札から出る（出た）カードか（「このクリーチャーが自分の手札から出た時」）。使うときは出す前に手順を作るので、まだ手札・使うゾーンにあることもある
  const fromHandNow = (id) => {
    const s0 = live.current;
    const c = s0.cards[id];
    if (!c) return false;
    const z = zoneOf(s0, id);
    return z === "hand" || (z === "use" && c.uFrom === "hand") || (z === "battle" && c.ent === "hand");
  };
  const stepsFor = (id, mode, evoNow) => {
    const c = live.current.cards[id];
    const r = c && effectsOf(c.c, mode);
    const evolved = !!evoNow || !!(c && (c.under || []).length);
    return r && r.steps.length ? r.steps.filter((x) => (!x.evoOnly || evolved) && (!x.sumOnly || sumRef.current === id) && (!x.noSum || sumRef.current !== id) && (!x.handOnly || fromHandNow(id)) && (!x.viaOnly || viaRef.current[id] === x.viaOnly) && odOk(id, x)).map((x) => ({ ...x, src: id })) : [];
  };
  // ファイナル革命：同じターン（極限はゲーム中）に他のファイナル革命を使っていなければ、効果の手順を返す
  const frRef = useRef({ turn: -1, game: null });
  const frSteps = (id, via) => {
    const s0 = live.current;
    const c = s0.cards[id];
    const r = c && effectsOf(c.c, "frev");
    if (!r || !r.steps.length) return [];
    if (via ? r.ext : !r.ext) return [];
    const used = r.ext ? frRef.current.game === hist.entries[0] : frRef.current.turn === s0.turn && frRef.current.game === hist.entries[0];
    const gameAny = frRef.current.game === hist.entries[0];
    if (r.ext ? gameAny : used) return flash(`《${c.n}》：他のファイナル革命を使っているので、ファイナル革命は使えません`, 3500), [];
    frRef.current = { turn: s0.turn, game: hist.entries[0] };
    return r.steps.map((x) => ({ ...x, src: id }));
  };
  // 超魂X：下に置かれたカードの、きっかけのある能力（攻撃する時・ターンの終わりなど）も、上のクリーチャーが持つ
  const SOUL_KINDS = ["attack", "atkend", "block", "start", "end", "oppend", "leave", "oppatk"];
  const soulFor = (id, mode) => {
    if (!SOUL_KINDS.includes(mode)) return [];
    const c = live.current.cards[id];
    if (!c || zoneOf(live.current, id) !== "battle") return [];
    return (c.under || []).flatMap((u) => (live.current.cards[u] && live.current.cards[u].c ? soulSteps(live.current.cards[u].c, mode) : [])).map((x) => ({ ...x, src: id }));
  };
  // サバイバー：自分の他のサバイバーの SV 能力（きっかけのあるもの）も、このサバイバーが持つ
  const svFor = (id, mode) => {
    const s0 = live.current;
    const c = s0.cards[id];
    if (!c || zoneOf(s0, id) !== "battle" || !matchFilter({ word: "サバイバー" }, c.c, "battle")) return [];
    return s0.z.battle
      .filter((w) => w !== id && s0.cards[w].up !== false)
      .map((w) => svSteps(s0.cards[w].c, mode).map((x) => ({ ...x, src: id })))
      .filter((p) => p.length);
  };
  // 同時に誘発した複数の能力は、能力ごとに別の効果にして、好きな順番で処理できるようにする（split に入れる）
  const flatEffs = (effs) => effs.flatMap((e) => (e && e.split ? e.split : [e]));
  // 能力ごとの手順（複数の能力があるときは別々に）
  const abilParts = (id, mode, evoNow) => {
    const c = live.current.cards[id];
    const r = c && effectsOf(c.c, mode);
    const evolved = !!evoNow || !!(c && (c.under || []).length);
    const parts = [];
    if (r && mode !== "spell" && r.abil && r.abil.length > 1 && r.abil.every((a) => a.steps.length)) {
      r.abil.forEach((a) => {
        const st2 = a.steps.filter((x) => (!x.evoOnly || evolved) && (!x.sumOnly || sumRef.current === id) && (!x.noSum || sumRef.current !== id) && (!x.handOnly || fromHandNow(id)) && (!x.viaOnly || viaRef.current[id] === x.viaOnly) && odOk(id, x)).map((x) => ({ ...x, src: id }));
        if (st2.length) parts.push(st2);
      });
    } else {
      const st1 = stepsFor(id, mode, evoNow);
      if (st1.length) parts.push(st1);
    }
    return parts;
  };
  // 出る時に選ぶもの：G・リンク（リンクできるゴッドがいれば）・シールド・フォース（シールドを1つ選ぶ）
  const entryExtra = (id) => {
    const s0 = live.current;
    const c = s0.cards[id];
    if (!c) return [];
    const out = [];
    const gl = glinkOf(c.c);
    if (gl && s0.z.battle.some((g) => g !== id && s0.cards[g].link == null && (gl.names.includes(s0.cards[g].n) || (gl.kws || []).some((k) => hasKwLine(s0.cards[g].c, k))))) out.push([{ k: "glink", src: id, may: true }]);
    if (hasKwLine(c.c, "シールド・フォース") && s0.z.shield.length) out.push([{ k: "sfpick", src: id, may: true }]);
    return out;
  };
  const effFor = (id, mode) => {
    // 置換効果でバトルゾーンに出なかったクリーチャーは「出た時」を使えない
    if (mode === "creature" && noEnterRef.current.has(id) && !live.current.z.battle.includes(id)) return null;
    if (mode !== "spell" && s4IgnoreBy(id, mode)) return null; // 担当 s4：ゲンムエンペラーなどで能力が無視されている
    if (mode === "creature" && live.current.cards[id] && live.current.cards[id].noCip && live.current.cards[id].bt === live.current.turn && live.current.z.battle.includes(id)) return null; // 担当 s4：出た時の能力はトリガーしない
    const c = live.current.cards[id];
    const name = c ? c.n : "";
    const parts = abilParts(id, mode);
    const soul = soulFor(id, mode);
    if (soul.length) parts.push(soul);
    svFor(id, mode).forEach((p) => parts.push(p));
    if (mode === "creature") entryExtra(id).reverse().forEach((p) => parts.unshift(p));
    if (mode === "creature") {
      const fr = frSteps(id, false);
      if (fr.length) parts.push(fr);
    }
    if (!parts.length) return null;
    const effs = parts.map((p) => mkEff(id, name, p, mode));
    if (effs.length === 1) return effs[0];
    const all = mkEff(id, name, parts.flat(), mode);
    return { ...all, split: effs };
  };
  const waitOnly = (wait) => ({ name: null, src: null, steps: [], i: 0, sel: [], all: false, wait });
  // 効果を待機に入れる。処理中のものがなく1つだけならすぐ処理し、同時に2つ以上ならどれから処理するか選ぶ
  // 効果を待機に入れる。処理中の効果がないときは、同じ操作で誘発した効果（出た時・他のカードの誘発など）を少し待ってまとめ、
  // 2つ以上なら処理する順番を選べるようにする（ドロー・ブーストなどの自動の効果も、すぐには処理しない）
  const queue = (effs) => {
    if (vs && vsResultRef.current) return; // 勝負がついたあとは効果を処理しない
    effs = flatEffs(effs.filter(Boolean));
    if (!effs.length) return;
    const cur = fxRef.current;
    // 封印を外す（状況起因処理）は、待機中のほかの効果より前に入れる。処理中の効果がなく待機の一覧だけなら、すぐ処理する
    const sba = effs.filter((e) => e.sba);
    if (cur && sba.length) {
      const wait = [...sba, ...cur.wait, ...effs.filter((e) => !e.sba)];
      if (!cur.steps.length) return nextWait(wait);
      return setF({ ...cur, wait });
    }
    if (cur) return setF({ ...cur, wait: [...cur.wait, ...effs] });
    const first = !pendRef.current.length;
    pendRef.current.push(...effs);
    if (first) setTimeout(flushQueue, 0);
  };
  const flushQueue = () => {
    const q = pendRef.current;
    pendRef.current = [];
    if (!q.length) return;
    const cur = fxRef.current;
    if (cur) setF({ ...cur, wait: [...cur.wait, ...q] });
    // 担当 marshal：S・トリガーなどの宣言を待っている間は、1つだけでも勝手に始めない（ペテンズ・ゲートで「EXライフ」シールドをブレイクした時のバウMの能力が、
    // 宣言したS・トリガーより先に始まっていた。総合ルール 101.4：S・トリガーを先に処理する）。nextWait が待機の一覧にして、宣言のあとで並べ直す
    else if (q.length === 1 && !trigAskRef.current && stockN(q[0]) === 1) advance({ ...q[0], i: 0, wait: [] }); // 担当 loop2：まとめた効果（×n）は nextWait で1つずつ
    else nextWait(q);
  };
  queueRef.current = queue;
  // TT（タップ・トリガー）：攻撃するかわりに、このクリーチャー（と指定の枚数のマナ）をタップして TT 能力を使う（担当 c）
  const useTT = (id) => {
    const s0 = live.current;
    const c = s0.cards[id];
    const tt = c && ttAbility(c.c);
    if (!tt || c.tap) return;
    if (sickOf(id)) return flash("このターンに出たので、TT能力は使えません（召喚酔い）", 3000);
    const ms = s0.z.mana.filter((m) => !s0.cards[m].tap).slice(0, tt.mana);
    if (ms.length < tt.mana) return flash(`タップできるマナが${tt.mana}枚ありません`, 3000);
    change(`《${c.n}》をタップしてTT能力を使う${ms.length ? `（マナ${ms.length}枚をタップ）` : ""}`, (s) => {
      s.cards[id] = { ...s.cards[id], tap: true };
      ms.forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true }));
    });
    if (!opt.auto) return flash(`TT：${tt.text}`, 5000);
    const e = effFor(id, "tt");
    if (!e) flash(`TT：${tt.text}（手で処理）`, 5000);
    queue([e, effFor(id, "tapped")].filter(Boolean));
  };
  // 自分が呪文を唱えた時（担当 c）：バトルゾーンの自分のカードの「自分が呪文を唱えた時」を待機に入れる
  const lastCastRef = useRef(null);
  const cOnceRef = useRef({});
  const castWatch = (sid) => {
    lastCastRef.current = sid;
    if (!opt.auto) return;
    const s0 = live.current;
    queue(s0.z.battle.filter((b) => b !== sid && s0.cards[b].up !== false).map((b) => effFor(b, "castme")).filter(Boolean));
    if (s0.cards[sid]) s5Q(s5Mk(s5Use(s0, { who: "me", id: sid, c: s0.cards[sid].c, spell: true, fromHand: s0.cards[sid].uFrom ? s0.cards[sid].uFrom === "hand" : undefined }, s5Ctx()), "castme")); // 担当 s5：「自分が光の呪文を唱えた時」など
  };
  const startFx = (id, mode, force) => {
    if (!opt.auto && !force) return;
    const e = effFor(id, mode);
    const ae = AURA_FX.includes(mode) ? auraEffs(id, mode) : []; // 付いているオーラの「これを付けたクリーチャーの攻撃の終わりに」など
    if (!e && !ae.length) return force && flash("自動で処理できる効果が見つかりませんでした");
    queue([e, ...ae]);
  };
  // ---------- オーラ（総合ルール 310。読み取りは src/fx/aura.js） ----------
  // オーラはバトルゾーンに置き、カードの aura に付いているクリーチャーのidを持つ。付ける前は auraQ に使ったゾーン（付けられなければそこへ戻す：310.2a）
  const AURA_FX = ["atkend", "unblk", "tapped", "block"];
  const aurasOn = (s0, host) => s0.z.battle.filter((g) => s0.cards[g].aura === host && s0.cards[g].c);
  const auraMk = (g, host, d, kind, s0) => mkEff(g, s0.cards[g].n, d.steps.map((y) => ({ ...y, src: d.self ? host : g, that: host })), kind, { id: host });
  // 付いているオーラの「これを付けたクリーチャーが〜時」（host に付いているオーラすべて）
  const auraEffs = (host, kind, s0 = live.current) => {
    if (!opt.auto || !s0.cards[host]) return [];
    const on = aurasOn(s0, host);
    return on.flatMap((g) => auraTrig(s0.cards[g].c, kind, { n: on.length }).map((d) => auraMk(g, host, d, kind, s0)));
  };
  // 付けた時：付けたオーラの「これをクリーチャーに付けた時」・「オーラを自分のクリーチャーに付けた時」・「そのクリーチャーに他のオーラを付けた時」
  const auraAttachFx = (ids, host) => {
    const s1 = live.current;
    if (!opt.auto || !s1.cards[host]) return [];
    const n = aurasOn(s1, host).length;
    const effs = [];
    ids.forEach((g) => s1.cards[g] && auraTrig(s1.cards[g].c, "attach", { n }).forEach((d) => effs.push(auraMk(g, host, d, "auraon", s1))));
    s1.z.battle.forEach((w) => {
      const wc = s1.cards[w];
      if (!wc.up || !wc.c || (wc.seal || []).length) return;
      auraAttachWatchers(wc.c).forEach((d) => {
        if (d.scope === "any") ids.forEach(() => effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: w })), "auraon", { id: host })));
        else if (wc.aura === host && !ids.includes(w)) effs.push(mkEff(w, wc.n, d.steps.map((y) => ({ ...y, src: host })), "auraon", { id: host }));
      });
    });
    return effs;
  };
  // オーラを付ける（バトルゾーン以外のオーラはバトルゾーンに出して付ける）。返り値は付けた時の効果
  const auraAttach = (ids, host, label) => {
    const s0 = live.current;
    if (!ids.length || !s0.z.battle.includes(host)) return [];
    change(label || `${ids.map((g) => `《${s0.cards[g].n}》`).join("")}を《${s0.cards[host].n}》に付ける`, (s) =>
      ids.forEach((g) => {
        if (zoneOf(s, g) !== "battle") place(s, g, "battle");
        s.cards[g] = { ...s.cards[g], aura: host, auraQ: undefined, was: undefined, tap: false };
      })
    );
    return auraAttachFx(ids, host);
  };
  // 付けられるクリーチャー：自分のGRクリーチャー（x.any なら自分のクリーチャー。x.only があればその中から）
  const auraHosts = (s0, x) => s0.z.battle.filter((b) => b !== x.src && s0.cards[b].up && s0.cards[b].c && isCreature(s0.cards[b].c) && (x.any || /GR/.test(s0.cards[b].c.t || "")) && (!x.only || x.only.includes(b)));
  const auraGr = () => {
    const g = live.current.z.gr[0];
    if (g == null) return null;
    change(`GR召喚：《${live.current.cards[g].n}》`, (s) => place(s, g, "battle"));
    return g;
  };
  // オーラを使った後の手順：act は "on"（host に付ける）・"on+gr"（ギガ：付けてからGR召喚）・"gr"（GR召喚して付ける）・"gr2"（ギガ：GR召喚を2回して1体に付ける）・"cancel"
  const auraStep = (x, act, host) => {
    const s0 = live.current;
    const ac = s0.cards[x.src];
    const cre = (g) => (opt.auto ? effFor(g, "creature") : null);
    if (act === "cancel" || !ac || zoneOf(s0, x.src) !== "battle" || ac.aura != null) {
      if (ac && zoneOf(s0, x.src) === "battle" && ac.aura == null) {
        const back = ac.auraQ || "hand";
        change(`《${ac.n}》を付けずに${ZN[back] || back}に戻す（付けるクリーチャーがいない：310.2a）`, (s) => place(s, x.src, back));
      }
      return fxNext([], true);
    }
    const effs = [];
    if (act === "gr" || act === "gr2") {
      const g1 = auraGr();
      if (g1 == null) return flash("超GRにカードがありません");
      effs.push(cre(g1));
      if (act === "gr2") {
        const g2 = auraGr();
        if (g2 != null) return fxNext([{ k: "aura", src: x.src, kind: x.kind, only: [g1, g2], pick: true }], false, effs);
      }
      host = g1;
    }
    effs.push(...auraAttach([x.src], host));
    if (act === "on+gr") {
      const g = auraGr();
      if (g != null) effs.push(cre(g));
    }
    fxNext([], false, effs);
  };
  const toLabel = (x) => (x.to === "cast" ? "コストを支払わずに使う" : x.to === "under" ? "このクリーチャーの下" : x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZN[x.to]);
  // 「〜1体につき」の数（per）：表向きのシールド・このクリーチャーに含まれるカード・下のカード・マナの文明の数・こうして動かしたカード・ゾーンの条件に合うカード
  const perCount = (p, s0, src) => {
    if (!p) return 1;
    const sc = src && s0.cards[src];
    if (p === "shieldup") return shieldUpCount(s0);
    if (p === "cards") return 1 + ((sc && sc.under) || []).length;
    if (p === "under") return ((sc && sc.under) || []).length;
    if (p === "civ") return new Set(s0.z.mana.flatMap((id) => mCivs(s0, id))).size;
    // 担当 a：このターンに捨てた手札の枚数・このターンに攻撃した自分のクリーチャーの数・このカード（クリーチャー）のコスト
    if (p === "discT") return s0.discT || 0;
    if (p === "movedCards") {
      const mid = ((fxRef.current && fxRef.current.moved) || []).find((id) => s0.cards[id]);
      return mid != null ? 1 + (s0.cards[mid].under || []).length : 0;
    }
    if (p === "atkT") return new Set(s0.atkL || []).size;
    if (p === "srcCost") return (sc && costOf(sc.c)) || 0;
    if (p.qa4) return perQa4(p, fxRef.current, { oppCard, costOf }); // 担当 qa4：選んだ相手のクリーチャーのコスト（src/fx/qa4.js）
    if (p.s6) return s6CountIn(p.s6, s0, src); // 担当 qa4：「相手のタップしているクリーチャー1体につき、カードを引く」（src/fx/s6.js の s6Count）
    if (p.b7) return perB7(p, s0, { key: b7Key(s0) }); // 担当b（6回目）：このターンに自分のクリーチャーがブレイクした相手のシールドの数（src/fx/b7.js）
    if (p.a12) return perA12(p, s0, src, fxRef.current); // 担当 a（12回目）：召喚する時に破壊した数など（src/fx/a12.js）
    if (p.a13) return perA13(p, s0, src, fxRef.current); // 担当 a（13回目）：捨てたクリーチャーのパワーなど（src/fx/a13.js）
    if (p.a11) return perA11(p, s0, fxRef.current); // 担当 a（11回目）：裏向きのマナ・選んだカードのパワー（src/fx/a11.js）
    if (p.a4) return perA4(p, s0, src, fxRef.current); // 担当 a（3回目）：選んだカードの文明の数（src/fx/a4.js）
    if (p.d8) return perD8(p, s0, src, { isCreature }); // 担当 d（7回目）：自分のクリーチャーが持つ文明の数（src/fx/d8.js）
    if (p.d7) return perD7(p, s0, src, { vs: !!vs, oppSnap, oppCard, matchFilter }); // 担当 d（6回目）：すべての墓地の同じ名前・相手の墓地・5からシールドを引いた数（src/fx/d7.js）
    if (p.b5) return perB5(p, s0, fxRef.current, { vs: !!vs, oppSnap, isCreature, costOf }); // 担当b（4回目）：コストが異なる自分のクリーチャー・相手のシールドの数・ガチンコ・ジャッジで勝った数（src/fx/b5.js）
    // 担当b：「そのカードのコストと同じ枚数」＝直前に動かした（見せた）カードのコスト
    if (p.drawn) return Math.max(0, ((fxRef.current && fxRef.current.drawn) || 0) + (p.d || 0));
    if (p === "movedCost") return ((fxRef.current && fxRef.current.moved) || []).reduce((a, id) => a + ((s0.cards[id] && costOf(s0.cards[id].c)) || 0), 0);
    if (p.moved) {
      const f = p.w ? parseFilter(p.w) : null;
      return ((fxRef.current && fxRef.current.moved) || []).filter((id) => s0.cards[id] && (!f || f.loose || matchFilter(f, s0.cards[id].c))).length;
    }
    // 担当b3：両方のバトルゾーンのクリーチャー（相手のぶんは対戦の相手の盤面から）・自分のクリーチャーの種族の数（ex の種族は除く）
    if (p.b3 === "bothCr") return s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c && isCreature(s0.cards[id].c)).length + (vs && oppSnap && Array.isArray(oppSnap.battle) ? oppSnap.battle.filter((b) => b && b.n && !b.nc).length : 0);
    if (p.b3 === "races") return new Set(s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c && isCreature(s0.cards[id].c)).flatMap((id) => s0.cards[id].c.r || []).filter((r) => r && r !== p.ex)).size;
    if (p.b3 === "both") {
      const f = parseFilter(p.w || "クリーチャー");
      return s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c && matchFilter(f, s0.cards[id].c, "battle")).length + (vs && oppSnap && Array.isArray(oppSnap.battle) ? oppSnap.battle.filter((b) => b && b.n && oppCard(b.n) && matchFilter(f, oppCard(b.n), "battle")).length : 0);
    }
    if (p.b3 === "civB") return new Set(s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c).flatMap((id) => bzCivs(s0.cards[id].c))).size;
    if (p.zone) return (s0.z[p.zone] || []).filter((id) => (p.zone !== "battle" || s0.cards[id].up !== false) && (!p.other || id !== src) && tapOk(s0, id, p.tapf) && (!p.f || p.f.loose || matchFilter(p.f, s0.cards[id].c, p.zone))).length;
    return 1;
  };
  // 盤面で決まる値を手順に書き込む（null ならこの手順は飛ばす）
  const modeAltOk = (cond, src, s0) => {
    const c = String(cond || "").normalize("NFKC");
    const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c);
    let m = c.match(/^自分の(クリーチャー|タマシード|クリーチャーまたはタマシード)の中に(.+?)があれば$/);
    if (m) {
      const ty = m[1] === "クリーチャー" ? /クリーチャー/ : m[1] === "タマシード" ? /タマシード/ : /クリーチャー|タマシード/;
      const have = new Set(mine.filter((id) => ty.test(s0.cards[id].c.t || "")).flatMap((id) => bzCivs(s0.cards[id].c)));
      return m[2].split("と").every((v) => have.has(v.trim()));
    }
    m = c.match(/^バトルゾーンに自分の(.+?)のクリーチャーと(.+?)のクリーチャーがそれぞれ(\d+)体以上あれば$/);
    if (m) {
      const n = (v) => mine.filter((id) => isCreature(s0.cards[id].c) && bzCivs(s0.cards[id].c).includes(v)).length;
      return n(m[1]) >= +m[3] && n(m[2]) >= +m[3];
    }
    return condEval(c, src, s0);
  };
  const resolveDyn = (x, f) => {
    const s0 = live.current;
    const cur = fxRef.current || f;
    const moved = (cur && cur.moved) || [];
    const movedN = cur && cur.movedN != null ? cur.movedN : moved.length;
    let y = { ...x };
    if (x.k === "plpick") {
      // プレイヤーを選んだあと：自分なら自分の墓地から選ぶ。相手なら対戦では相手の墓地から選ぶ（一人回しは省略）
      const who = (cur && cur.pl) || "me";
      if (who === "opp") {
        if (vs && oppSnap) return { k: "oact", who: "me", zone: x.from, n: x.n, upTo: true, may: true, to: x.to, bottom: !!x.bottom, f: {}, tapf: null, cond: "カード", text: `相手の${ZN[x.from]}のカードを好きな数選び、${x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZN[x.to]}へ` };
        flash("相手のプレイヤーが選ばれました（一人回しでは省略）", 3000);
        fxRef.current = { ...(fxRef.current || {}), movedN: 0 };
        return null;
      }
      return { k: "pick", from: x.from, n: x.n, upTo: true, may: true, to: x.to, bottom: !!x.bottom, tap: false, f: {}, cond: "" };
    }
    if (x.f && x.f.dynMax) {
      const mx = x.f.dynMax === "hand" ? s0.z.hand.length : x.f.dynMax === "mana" ? s0.z.mana.length : x.f.dynMax === "grave" ? s0.z.grave.length : movedN;
      const { dynMax, ...rest } = x.f;
      y.f = { ...rest, max: rest.max != null ? Math.min(rest.max, mx) : mx };
      y.cond = `${x.cond || ""}（コスト${mx}以下）`;
    }
    if (x.dynN) {
      const k = perCount(x.dynN, s0, (f && f.src) || x.src) * (x.n || 1);
      delete y.dynN;
      if (k <= 0) {
        flash(`${x.text || x.cond || "効果"}：数えた数が0なので飛ばします`, 3000);
        return null;
      }
      y.n = k;
    }
    if (x.dynSum && typeof x.dynSum === "object") {
      // 担当 a（11回目）：コストの合計の上限を盤面で数える（爆炎龍覇 モルトSAGA：マナゾーンのドラゴンの枚数）
      delete y.dynSum;
      y.sumMax = perCount(x.dynSum, s0, (f && f.src) || x.src);
      y.cond = `${x.cond || ""}（コストの合計${y.sumMax}以下）`;
    }
    if (x.dynSum === "movedCost") {
      delete y.dynSum;
      y.sumMax = moved.reduce((a, id) => a + (s0.cards[id] ? costOf(s0.cards[id].c) || 0 : 0), 0);
      y.text = `${x.text}（コストの合計${y.sumMax}以下）`;
    }
    // 「（条件）があれば、両方選んでもよい」（ブレイン・スラッシュ・〜MAX など）：満たしていれば選べる数を増やす
    if (x.k === "modes" && x.alt) {
      delete y.alt;
      const ok = modeAltOk(x.alt.cond, x.src || (f && f.src), s0);
      if (ok !== false) {
        y.n = x.alt.n;
        y.rep = x.alt.rep;
        y.text = `${x.text}（${ok ? "条件を満たしているので" : "条件は手で確認："}${x.alt.rep ? `${x.alt.n}回` : "両方"}選べます）`;
      }
    }
    if (x.onlyMoved) {
      delete y.onlyMoved;
      y.only = moved.slice();
    }
    // 担当 a（10回目）：このクリーチャーの下にあったカードだけ（wasU）・このクリーチャーと同じ文明（f.srcCiv）
    if (x.wasU) {
      delete y.wasU;
      const sc = s0.cards[(f && f.src) || x.src];
      y.only = ((sc && sc.wasU) || []).filter((id) => s0.cards[id]);
    }
    // 担当 a（12回目）：「バトルゾーンにある自分のカードと同じ名前のカードは出せない」（神聖貴 ニューゲイズ）
    if (x.exBattleName) {
      delete y.exBattleName;
      const names = new Set(s0.z.battle.filter((id) => s0.cards[id].up !== false).map((id) => s0.cards[id].n));
      y.only = [...(s0.z[x.from] || []), ...(x.from2 ? s0.z[x.from2] || [] : [])].filter((id) => !names.has(s0.cards[id].n) && (!y.only || y.only.includes(id)));
    }
    if (x.f && x.f.srcCiv) {
      const sc = s0.cards[(f && f.src) || x.src];
      const { srcCiv, ...rest } = x.f;
      y.f = { ...rest, civ: sc ? civsOf(sc.c) : [] };
    }
    if (x.f && x.f.qa7Atk) { y = qa7AtkDyn(y, s0, f, costOf); if (!y) return flash(`${x.cond || "効果"}：攻撃しているクリーチャーがわからないので飛ばします`, 3000), null; } // 担当 qa7：攻撃しているクリーチャーよりコストが小さい
    if ((x.f && x.f.dyn) || x.dynPow) return fxaDyn(y, fxaApi((f && f.src) || x.src));
    return y;
  };
  // 「唱えた後、墓地に置くかわりに〜」：この呪文なら、あとの「唱えた呪文を墓地へ」の行き先を変える（S・トリガーなどで、もう墓地にあればいま動かす）。
  // こうして唱えた呪文（それ・その呪文）なら、唱え終わって墓地にあるそのカードを動かす
  const spellToApply = (x, steps, i, f) => {
    const s0 = live.current;
    const dest = { to: x.to, bottom: !!x.bottom, shuffle: !!x.shuffle, tap: !!x.tap, up: !!x.up, ...(x.host ? { host: x.host } : {}) };
    const label = x.to === "deck" ? (x.shuffle ? "山札に加えてシャッフル" : x.bottom ? "山札の下" : "山札の上") : ZN[x.to] || x.to;
    const moveNow = (ids, now) => {
      const here = ids.filter((id) => s0.cards[id] && ["grave", "use"].includes(zoneOf(s0, id)));
      if (!here.length) return;
      change(now ? `効果：${here.map((id) => `《${s0.cards[id].n}》`).join("")}を${label}` : `効果：${here.map((id) => `《${s0.cards[id].n}》`).join("")}を唱えた後、墓地のかわりに${label}へ`, (s) => {
        here.forEach((id) => {
          const h = dest.to === "under" ? s.z.battle.find((b) => s.cards[b].up !== false && s.cards[b].n === dest.host) : null;
          if (dest.to === "under") return h ? tuckInto(s, id, h) : place(s, id, "grave");
          place(s, id, dest.to, { bottom: dest.bottom, tap: dest.tap, faceUp: dest.up });
        });
        if (dest.shuffle) s.z.deck = shuffle(s.z.deck);
      });
      // バトルゾーンに出たクリーチャーは「出た時」を使う（担当 a 12回目：天上天下双極∞ のツインパクトなど）
      if (dest.to === "battle") {
        const ins = here.filter((id) => live.current.z.battle.includes(id));
        if (ins.length) setTimeout(() => cipFor(ins, "grave", "battle"), 0);
      }
    };
    if (x.target === "now") return moveNow([x.src], true), steps; // 唱えている呪文をすぐ動かす（レイド・エントリー：山札に加えてシャッフルしてからメクレイド。Q&A 2023.4.14）
    if (x.target === "it") {
      const mv = x.ids || (f && f.moved) || (fxRef.current && fxRef.current.moved) || [];
      moveNow(mv.filter((id) => s0.cards[id] && (isSpell(s0.cards[id].c) || spellFaceOf(s0.cards[id].c)))); // 担当 a（11回目）：唱えたツインパクトの呪文側も（天上天下双極∞。目的不明の作戦などで墓地から唱えたツインパクトも山札の下へ：Q&A。バトルゾーンに出たものは動かさない）
      return steps;
    }
    const j = steps.findIndex((y, k) => k > i && y.k === "finish" && y.src === x.src);
    if (j >= 0) return steps.map((y, k) => (k === j ? { ...y, ...dest } : y));
    moveNow([x.src]);
    return steps;
  };
  // 自動で進められる手順を実行する。返り値は、新しく誘発した効果（GR召喚したクリーチャーの「出た時」など）
  // 「〜が出るまで山札の上から表向きにする」：条件に合うカードが n 枚出るまで見ているカードへ。合ったカードは moved に（続く「それを出す」「それを下に置く」で使う）
  // 公開した（表向きにした）山札のカードを覚える：相手の画面にも見せる（rv）。戻すまで reveal
  const markReveal = (s, ids, by) => {
    s.reveal = true;
    s.rv = { k: ((s.rv && s.rv.k) || 0) + 1, names: ids.map((id) => s.cards[id].n), by: by || "" };
  };
  const untilLook = (x, s0) => {
        const need = x.n || 1;
        const ids = [];
        const hits = [];
        for (const id of s0.z.deck) {
          ids.push(id);
          if (matchFilter(x.f || {}, s0.cards[id].c, "deck") && !(x.difName && hits.some((h) => s0.cards[h].n === s0.cards[id].n))) hits.push(id); // difName：名前の異なるカードだけ数える（担当 a 10回目）
          if (hits.length >= need) break;
        }
        if (!ids.length) return flash("山札がありません"), [];
        change(`効果：「${x.cond || "カード"}」が${need}枚出るまで山札の上から表向きにする（${ids.length}枚）`, (s) => {
          s.lookFrom = "deck";
          s.lookUp = true;
          ids.forEach((id) => place(s, id, "look"));
          markReveal(s, ids, s0.cards[x.src] && s0.cards[x.src].n);
        });
        if (hits.length < need) flash(`「${x.cond || "カード"}」は${hits.length}枚しか出ませんでした（山札をすべて表向きにしました）`, 3500);
        fxRef.current = { ...fxRef.current, moved: hits };
        return [];
        };
  const runStep = (x) => {
    const s0 = live.current;
    const n = x.per && !(x.per === "cards" && x.upTo) ? perCount(x.per, s0, x.src) * (x.n || 1) : x.n || 1;
    switch (x.k) {
      case "draw":
        if (!s0.z.deck.length) return flash("山札がありません"), [];
        if (!n) return flash("数えるカードがないので、引きません"), [];
        change(`効果：カードを${n}枚引く`, (s) => {
          for (let i = 0; i < n && s.z.deck.length; i++) place(s, s.z.deck[0], "hand");
        });
        if (fxRef.current) fxRef.current = { ...fxRef.current, drawn: Math.min(n, s0.z.deck.length) }; // 担当b：「引いた枚数と同じ数」で使う
        return [];
      case "hyperon": {
        const f0 = fxRef.current;
        const ids = (x.target === "self" ? [x.src] : x.target === "last" ? (f0 && f0.moved) || [] : s0.z.battle.filter((id) => s0.cards[id].up && isCreature(s0.cards[id].c) && (!x.hp || s0.cards[id].hp))).filter((id) => s0.cards[id] && s0.z.battle.includes(id) && s0.cards[id].hp);
        if (!ids.length) return flash("ハイパーモードを解放できるクリーチャーがいません"), [];
        const srcName = s0.cards[x.src] ? s0.cards[x.src].n : "";
        change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}のハイパーモードを解放`, (s) => {
          ids.forEach((id) => hyperOn(s, id));
          if (x.blocker) ids.forEach((id) => (s.tmp = [...(s.tmp || []), { id, text: "「ブロッカー」を与える", until: "mystart", power: 0, kws: ["ブロッカー"], bplus: 0, ref: x.src, srcName, n: 1 }]));
        });
        return [];
      }
      case "shieldstack": {
        // 「山札の上から2枚をこのシールドの下に置く」：置き先はこのカード（シールド）だけなので自動
        const tgt = x.src && s0.z.shield.includes(x.src) ? x.src : null;
        const cnt = Math.min(x.n || 1, s0.z.deck.length);
        if (!tgt || !cnt) return [];
        change(`効果：山札の上から${cnt}枚を${x.up ? "表向き" : "裏向き"}のまま《${s0.cards[tgt].n}》の${x.pos === "top" ? "上" : "下"}に置く（束）`, (s) => s.z.deck.slice(0, cnt).forEach((d) => stackOnShield(s, d, tgt, x.pos, x.up)));
        return [];
      }
      case "grant": {
        let ids;
        if (x.target === "self") ids = [x.src];
        else if (x.target === "last") ids = (fxRef.current && fxRef.current.moved) || [];
        else ids = s0.z.battle.filter((id) => (x.target === "all" || id !== x.src) && s0.cards[id].up && isCreature(s0.cards[id].c) && matchFilter(x.f || {}, s0.cards[id].c, "battle"));
        ids = ids.filter((id) => s0.z.battle.includes(id) && s0.cards[id].up && isCreature(s0.cards[id].c));
        if (!ids.length) return flash(`覚えておく効果：${x.text}`, 4000), [];
        const srcName = s0.cards[x.src] ? s0.cards[x.src].n : "";
        change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}に「${x.text.replace(/^[^、]*、/, "")}」（${UNTIL_LABEL[x.until]}）`, (s) => {
          s.tmp = [...(s.tmp || []), ...ids.map((id) => ({ id, text: x.text, until: x.until, power: x.power || 0, kws: x.kws || [], bplus: x.bplus || 0, ref: x.src, srcName, n: x.until === "myend" ? 2 : 1 }))];
        });
        return [];
      }
      case "win": {
        const sc = x.src && s0.cards[x.src];
        const have = sc ? 1 + (sc.under || []).length : 0;
        if (x.min && have < x.min) return flash(`《${sc ? sc.n : ""}》に含まれるカードは${have}枚（${x.min}枚以上必要）なので、ゲームには勝てません`, 4500), [];
        const nm = sc ? sc.n : "カード";
        if (x.win) {
          change(`《${nm}》の効果でゲームに勝つ`, (s) => (s.win = s.win || s.turn || 1));
          if (vs) {
            vsDeclareWin(nm);
          } else flash(`《${nm}》の効果でゲームに勝ちました！`, 6000);
        } else {
          if (loseSave("effect")) return [];
          change(`《${nm}》の効果でゲームに負ける`, () => {});
          if (vs) {
            vsSend({ t: "lost", by: nm });
            vsFinish(false, "efflose");
          } else flash(`《${nm}》の効果でゲームに負けました`, 6000);
        }
        return [];
      }
      case "deckunder": {
        const id = x.src;
        if (!id || !s0.z.battle.includes(id)) return flash("このクリーチャーがバトルゾーンにいないので、何もしません"), [];
        if (!s0.z.deck.length) return flash("山札がありません"), [];
        const t = s0.z.deck[0];
        const lk = underLock(s0.cards[id].c);
        const will = (s0.cards[id].under || []).length + 1;
        change(`効果：山札の上の《${s0.cards[t].n}》を表向きにして、《${s0.cards[id].n}》の下に置く（下${will}枚）`, (s) => {
          s.z.deck = s.z.deck.filter((y) => y !== t);
          s.cards[t] = { ...s.cards[t], up: true, tap: false, under: [] };
          const h = s.cards[id];
          s.cards[id] = { ...h, under: [t, ...(h.under || [])], ...(lk && will === lk.untapAt ? { tap: false } : {}) };
        });
        if (lk && will === lk.untapAt) flash(`下に${will}枚目が置かれたので、《${s0.cards[id].n}》をアンタップしました`, 3500);
        return [];
      }
      case "restrict": {
        const srcName = s0.cards[x.src] ? s0.cards[x.src].n : "";
        change(`効果：行動の制限「${x.text.replace(/^[^、]*、/, "")}」（${UNTIL_LABEL[x.until]}）`, (s) => {
          s.tmp = [...(s.tmp || []), { player: x.who, text: x.text, until: x.until, ref: x.src, srcName, n: x.until === "myend" ? 2 : 1, ...(x.pg ? { pg: x.pg.ltSrc ? { ltPow: (boardStats(s0)[x.src] || {}).power || 0 } : x.pg } : {}) }];
        });
        return [];
      }
      case "count": {
        // 「自分の墓地にあるカードを数える」：数えたカードを覚えて、続く「それと同じ枚数」で使う
        const ids = (s0.z[x.zone] || []).slice();
        flash(`${x.text || "数える"}：${ids.length}枚`, 3000);
        if (fxRef.current) fxRef.current = { ...fxRef.current, moved: ids };
        return [];
      }
      case "until": {
        // ヨビニオン：山札の上から、これよりコストが小さいクリーチャーが出るまで表向きにして、そのクリーチャーを出す。残りはシャッフルして山札の下へ
        // それ以外の「〜が出るまで表向きにする」は、下の untilLook（見ているカードへ）
        if (x.to !== "battle") return untilLook(x, s0);
        const lim = s0.cards[x.src] ? costOf(s0.cards[x.src].c) || 0 : 99;
        const deck = s0.z.deck;
        const hit = deck.findIndex((d) => isCreature(s0.cards[d].c) && !isSpell(s0.cards[d].c) && (!x.f || !x.f.ltSrc || (costOf(s0.cards[d].c) || 0) < lim));
        const shown = hit >= 0 ? deck.slice(0, hit) : deck.slice();
        const got = hit >= 0 ? deck[hit] : null;
        const canPut = got && !(/進化/.test(s0.cards[got].c.t || "") && !/NEO/.test(s0.cards[got].c.t || ""));
        change(`効果：山札の上から${shown.length + (got ? 1 : 0)}枚を表向きにした${got ? (canPut ? `。《${s0.cards[got].n}》を出す` : `。《${s0.cards[got].n}》は進化クリーチャーなので出せない`) : "（出せるクリーチャーはなかった）"}。残り${shown.length + (got && !canPut ? 1 : 0)}枚は確認してからシャッフルして山札の下へ`, (s) => {
          const rest = [...shown, ...(got && !canPut ? [got] : [])];
          markReveal(s, got ? [...shown, got] : shown, s0.cards[x.src] && s0.cards[x.src].n);
          if (canPut) place(s, got, "battle");
          s.lookFrom = "deck";
          s.lookUp = true;
          rest.forEach((d) => place(s, d, "look"));
        });
        if (canPut && fxRef.current) fxRef.current = { ...fxRef.current, moved: [got] };
        return canPut ? [effFor(got, "creature")].filter(Boolean) : [];
      }
      case "rev0": {
        // 革命0トリガー：山札の上から1枚目を表向きにし、条件に合う進化ではないクリーチャーなら出して、手札のこのクリーチャーをその上に置く
        const id = x.src;
        if (x.spell) {
          // 呪文：コストを支払わずに唱える
          if (zoneOf(s0, id) === "hand") doUse(id, spellTo(s0.cards[id].c) === "shieldtop" ? "grave" : spellTo(s0.cards[id].c), "spell", [], { label: x.label || "革命0トリガー", cost: 0 });
          return [];
        }
        const top = s0.z.deck[0];
        if (!top || zoneOf(s0, id) !== "hand") return flash("革命0トリガー：山札がないか、手札にこのクリーチャーがありません"), [];
        const tc = s0.cards[top].c;
        const ok = isCreature(tc) && !isSpell(tc) && !/進化/.test(tc.t || "") && (!x.civs || !x.civs.length || civsOf(tc).some((v) => x.civs.includes(v)));
        if (!ok) {
          change(`革命0トリガー：山札の上の《${s0.cards[top].n}》を表向きにした（条件に合わないので、そのまま山札の上へ）`, (s) => (s.cards[top] = { ...s.cards[top], up: false }));
          flash(`革命0トリガー：山札の上は《${s0.cards[top].n}》でした。出せません`, 4000);
          return [];
        }
        change(`革命0トリガー：山札の上の《${s0.cards[top].n}》を出し、その上に《${s0.cards[id].n}》を重ねる`, (s) => {
          place(s, top, "battle");
          place(s, id, "battle", { evo: [top] });
          stackEvo(s, id, [top]);
        });
        return [effFor(top, "creature"), effFor(id, "creature")].filter(Boolean);
      }
      case "altuse":
        if (!altFeasible({ id: x.src, a: x.a })) flash(`《${s0.cards[x.src] ? s0.cards[x.src].n : ""}》：${teForm(altSummary(x.a))}出せますが、対象がいないので使えません`, 3500);
        return [];
      case "joe": {
        // J・O・E：ターンの終わりに山札の一番下へ置き、そうしたら1枚引く（もうバトルゾーンにいなければ何もしない）
        const id = x.src;
        if (!s0.z.battle.includes(id)) return flash(`《${s0.cards[id].n}》はもうバトルゾーンにいないので、J・O・Eは何もしません`), [];
        change(`J・O・E：《${s0.cards[id].n}》を山札の下へ置いて1枚引く`, (s) => {
          place(s, id, "deck", { bottom: true });
          if (s.z.deck.length > 1) place(s, s.z.deck[0], "hand");
        });
        return [];
      }
      case "bad": {
        const id = x.src;
        if (!s0.z.battle.includes(id)) return flash(`《${s0.cards[id].n}》はもうバトルゾーンにいないので、B・A・Dは何もしません`), [];
        change(`B・A・D：《${s0.cards[id].n}》を破壊`, (s) => place(s, id, "grave"));
        return [];
      }
      case "top":
        if (!s0.z.deck.length) return [];
        change(`効果：山札の上から${n}枚を${x.tap ? "タップして" : ""}${ZN[x.to]}へ`, (s) => {
          for (let i = 0; i < n && s.z.deck.length; i++) place(s, s.z.deck[0], x.to, { tap: x.tap, faceUp: x.up, faceDown: x.down });
        });
        if (fxRef.current) fxRef.current = { ...fxRef.current, moved: s0.z.deck.slice(0, n) }; // 「そのシールドの上に」「それと同じ枚数」「それが多色なら」で使う
        return [];
      case "look":
        if (!s0.z.deck.length) return [];
        change(`効果：山札の上から${n}枚を${x.open ? "表向きにする（公開）" : "見る"}`, (s) => {
          s.lookFrom = "deck";
          s.lookUp = true;
          const ids = s.z.deck.slice(0, n);
          ids.forEach((id) => place(s, id, "look"));
          if (x.open) markReveal(s, ids, s0.cards[x.src] && s0.cards[x.src].n);
          else s.reveal = false;
        });
        return [];
      case "rest": {
        const ids = s0.z.look.slice();
        if (!ids.length) return [];
        // 「こうして墓地に置いたカード以下のコスト」で使う（覚悟の決闘）
        if (x.markCost) fxRef.current = { ...fxRef.current, lastCost: Math.max(...ids.map((id) => parseInt(s0.cards[id].c.k, 10) || 0)) };
        change(`効果：残り${ids.length}枚を${x.shuffle ? "シャッフルして" : ""}${s0.lookFrom === "gr" && x.to === "deck" ? (x.bottom ? "超GRの下" : "超GRの上") : toLabel(x)}へ`, (s) => {
          const back = x.shuffle ? shuffle(ids) : ids;
          if (x.to === "deck") {
            s.z.look = [];
            back.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
            const dz = s0.lookFrom === "gr" ? "gr" : "deck"; // 担当 d（6回目）：超GRから見たカードは超GRへ戻す
            s.z[dz] = x.bottom ? [...s.z[dz], ...back] : [...back, ...s.z[dz]];
          } else back.forEach((id) => (place(s, id, x.to), x.tap && x.to === "mana" && (s.cards[id] = { ...s.cards[id], tap: true }))); // tap：担当b「タップしてマナゾーンに置く」
          s.lookFrom = null;
        });
        return [];
      }
      case "shkeep":
        return [];
      case "unhold":
        // メクレイドなど：使ったカードの処理が終わったので、置いておいた見ているカードの残りを戻す（続く「残りを山札の下に置く」で動かす）
        if ((s0.lookHold || []).length) change(`効果：使ったカードの処理が終わったので、見ているカードの残りを動かす`, (s) => unholdLook(s));
        return [];
      case "losefx": {
        const f = loseFnRef.current[x.key];
        delete loseFnRef.current[x.key];
        if (f) f();
        return [];
      }
      case "nolose": {
        const sc = x.src && s0.cards[x.src];
        const myT = !(vs && vsTurn === "opp");
        change(`《${sc ? sc.n : "カード"}》の効果：${x.text}`, (s) => (s.noLose = [...(s.noLose || []), { until: x.until, deck: !!x.deck, opp: !!x.opp, once: !!x.once, t: s.turn, side: myT ? "m" : "o", by: sc ? sc.n : "カード" }]));
        return [];
      }
      case "topunder": {
        // 山札の上から表向きにして、このクリーチャーの下に置く（するかは先に決めてある）
        const host = x.src;
        const ids = s0.z.deck.slice(0, n);
        if (!ids.length || !s0.cards[host] || !s0.z.battle.includes(host)) return flash("山札がないか、このクリーチャーがバトルゾーンにいません"), [];
        change(`効果：山札の上の${ids.map((id) => `《${s0.cards[id].n}》`).join("")}を表向きにして《${s0.cards[host].n}》の下へ`, (s) => {
          markReveal(s, ids, s0.cards[host].n);
          ids.forEach((id) => tuckInto(s, id, host));
        });
        if (fxRef.current) fxRef.current = { ...fxRef.current, moved: ids };
        return [];
      }
      case "shuffle":
        {
          // keepTop（担当b）：選んで山札の上に置いたカードはそのままに、その下だけシャッフル
          const kt = x.keepTop === "moved" ? ((fxRef.current && fxRef.current.moved) || []).length : x.keepTop || 0;
          // 山札の上から表向きにしたカード（見ているカード）が残っていれば、山札に戻してからシャッフル
          const back = s0.lookFrom === "deck" ? s0.z.look.slice() : [];
          change(`効果：${back.length ? `表向きにした残り${back.length}枚を山札に戻し、` : ""}山札をシャッフル`, (s) => {
            back.forEach((id) => place(s, id, "deck", { bottom: true }));
            s.z.deck = [...s.z.deck.slice(0, kt), ...shuffle(s.z.deck.slice(kt))];
          });
        }
        return [];
      case "tapself": {
        const id = x.src;
        if (!s0.cards[id]) return [];
        change(`効果：《${s0.cards[id].n}》を${x.tap ? "タップ" : "アンタップ"}`, (s) => (s.cards[id] = { ...s.cards[id], tap: !!x.tap }));
        return [];
      }
      case "tapall": {
        const ids = s0.z[x.zone].filter((id) => matchFilter(x.f, s0.cards[id].c, x.zone) && !!s0.cards[id].tap !== !!x.tap && tapOk(s0, id, x.tapf));
        if (!ids.length) return [];
        change(`効果：${x.zone === "mana" ? "マナ" : "バトルゾーン"}の${ids.length}枚を${x.tap ? "タップ" : "アンタップ"}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: !!x.tap })));
        return [];
      }
      case "all": {
        // 担当 e：「このクリーチャーと同じ名前のクリーチャーをすべて」
        if (x.f && x.f.sameName) x = { ...x, f: { ...x.f, sameName: undefined, name: (s0.cards[x.src] && s0.cards[x.src].n) || "\u0000" } };
        // バトルゾーンのパワーの条件は、いまのパワー（パワーアップを含む）で調べる
        const pwF = x.from === "battle" && x.f && (x.f.pmax != null || x.f.pmin != null);
        const bsA = pwF ? boardStats(s0) : null;
        const fA = pwF ? (({ pmax, pmin, ...r }) => r)(x.f) : x.f;
        const pwOk = (id) => !pwF || !bsA[id] || ((x.f.pmax == null || bsA[id].power <= x.f.pmax) && (x.f.pmin == null || bsA[id].power >= x.f.pmin));
        const crOnly = x.from === "battle" && /クリーチャー/.test(`${x.cond || ""}${x.text || ""}${(x.f && x.f.type) || ""}`); // クリーチャーではないカード（フィールド・禁断の鼓動など）は対象外
        let ids = pextKeep(s0, s0.z[x.from].filter((id) => matchFilter(fA, s0.cards[id].c, x.from) && (!crOnly || isCreature(s0.cards[id].c)) && pwOk(id) && !(x.f && x.f.other && id === x.src) && tapOk(s0, id, x.tapf) && (!x.only || x.only.includes(id))), x.f);
        // 「相手は自分のシールドを2つ選ぶ」：相手が見ないで選ぶので、ランダムに選ぶ（ゴルド＝ゴルドラン）
        if (x.rnd) ids = [...ids].sort(() => Math.random() - 0.5).slice(0, x.rnd);
        if (!ids.length) {
          if (fxRef.current && x.rnd) fxRef.current = { ...fxRef.current, moved: [] };
          return [];
        }
        if (x.from === "shield" && (x.brk || x.to === "hand")) markGrant(ids); // 場の能力で与えられるS・トリガーは、ブレイクする（手札に加える）前に調べる
        change(x.h3 && !x.brk && fxRef.current && fxRef.current.kind === "oppfx" ? qa8AllLabel(s0, ids, x.from2 ? zoneOf(s0, ids[0]) || x.from : x.from /* 担当 onikiri：シールドから動かしたときはシールド */, x.to, (z) => (z === x.to ? toLabel(x) : ZN[z] || z), fxRef.current.name) /* 担当 qa8 */ : `効果：${ZN[x.from2 ? zoneOf(s0, ids[0]) || x.from : x.from]}の${ids.length}枚を${toLabel(x)}${x.brk ? "（ブレイク）" : ""}へ`, (s) => ids.forEach((id) => place(s, id, x.to, { tap: x.tap, bottom: x.bottom })));
        if (fxRef.current) fxRef.current = { ...fxRef.current, moved: ids }; // 「それと同じ枚数」で使う
        if (x.brk && opt.auto) return brokenEffs(ids);
        // こうして出したクリーチャーの「出た時」
        if (x.etb && x.to === "battle" && opt.auto) return ids.map((id) => effFor(id, isSpell(s0.cards[id].c) ? "spell" : "creature")).filter(Boolean);
        if (x.from === "shield" && x.to === "hand" && opt.auto) return shHandEffs(ids, noTrigNext(fxRef.current)); // ブレイクでなくてもS・トリガーなど（113.6）
        return x.from === "hand" && x.to === "grave" && opt.auto ? discardTrig(ids) : [];
      }
      case "self": {
        const sc = s0.cards[x.src];
        // ツインパクトの選んだ面でS・トリガーを使う（面を選んだあとはすぐ使う）
        if (x.to === "cast" && x.auto && sc) {
          const st1 = useTrigger(x.src, x.spellSide, x.side, x.byFx);
          return st1.length ? [mkEff(x.src, sc.n, st1, x.spellSide ? "spell" : "creature")] : [];
        }
        // エスケープ：墓地へ行かずにバトルゾーンに残る（「出た時」は使わない）
        if (x.to !== "battle") {
          // アビスラッシュ（ターンの終わりに山札の下へ）・L・ゲート（山札の一番下へ）
          // アビスラッシュ：そのときクリーチャーでなければ（条件を満たさないタマシード/クリーチャー）山札の下に置かない（公式Q&A 2023.6.23）
          if (x.onlyCre && sc && zoneOf(s0, x.src) === "battle" && !isCreature(sc.c)) return flash(`《${sc.n}》はいまクリーチャーではないので、山札の下に置きません`, 3500), [];
          if (sc && zoneOf(s0, x.src)) change(`効果：《${sc.n}》を${toLabel(x)}へ`, (s) => place(s, x.src, x.to, { bottom: x.bottom, tap: x.tap }));
          return [];
        }
        if (sc && zoneOf(s0, x.src) && zoneOf(s0, x.src) !== "battle") change(x.etb ? (x.sum ? `効果：《${sc.n}》をコストを支払わずに召喚` : `効果：《${sc.n}》をバトルゾーンに出す`) : `効果：《${sc.n}》はバトルゾーンに残る`, (s) => place(s, x.src, "battle", { ...(x.tap ? { tap: true } : {}), ...(x.sum ? { summon: true } : {}) })); // 担当 twin：sum＝召喚
        // ニンジャ・チェンジなどで出たときは「出た時」の能力も使う
        if (x.etb && opt.auto && sc) return [effFor(x.src, "creature")].filter(Boolean);
        return [];
      }
      case "usecard": {
        // 代わりの方法で使う（マスターG・O・D・S：このターンに捨てた手札1枚につきコスト-2）
        if (!zoneOf(s0, x.src)) return [];
        const cost = x.fixed != null ? x.fixed : Math.max(1, (x.base || 0) - 2 * (s0.discT || 0));
        setTimeout(() => useCard(x.src, x.to, x.mode, { label: x.label, cost }), 0);
        return [];
      }
      case "nextred": {
        // このターン、次に召喚する自分のクリーチャー1体のコストを少なくする（召喚したら消える）
        const by = (s0.cards[x.src] && s0.cards[x.src].n) || "";
        change(`《${by}》の効果：このターン、次に召喚する${x.f && x.f.civ ? x.f.civ.join("または") + "の" : ""}クリーチャー1体のコストを${x.n}少なくする`, (s) => {
          s.nextRed = [...(s.nextRed || []).filter((r) => r.t === s.turn), { t: s.turn, n: x.n, f: x.f || {}, by }];
        });
        return [];
      }
      case "oseal": {
        // 相手のクリーチャーすべてに封印をつける（相手の盤面で処理する）
        const nm = x.n || 1;
        const by = (s0.cards[x.src] && s0.cards[x.src].n) || "";
        if (vs) {
          vsSend({ t: "seal", n: nm, by, ...(x.low ? { low: 1 } : {}) }); // 担当 qa5：low＝パワーが一番小さいクリーチャーだけ
          change(`《${by}》の効果：相手の${x.low ? "パワーが一番小さい" : ""}クリーチャーすべてに封印を${nm}つ付ける`, () => {});
        } else flash("一人回しでは相手のクリーチャーがいないので、封印は省略します", 3000);
        return [];
      }
      case "unseal": {
        const t = s0.cards[x.id];
        if (!t || !(t.seal || []).length || !s0.z.battle.includes(x.id)) return [];
        return unsealOne(x.id, x.cor, "コマンドが出たので、");
      }
      case "zlink":
        // 零龍星雲の儀：CPU はリンクする（人は画面で選ぶ）。もうリンクした儀（同じ条件で2回待機に入ったもの）は何もしない
        zlinkDo(x.src);
        return [];
      case "flipto": {
        // パラレル解除：選んだ面に裏返す
        const fc = s0.cards[x.src];
        const other = oppCard(x.name);
        if (!fc || !other) return [];
        change(`パラレル解除：《${fc.n}》を《${other.n}》に裏返す`, (s) => {
          s.cards[x.src] = { ...s.cards[x.src], n: other.n, c: other, flipFrom: { n: fc.n, c: fc.c } };
        });
        return [];
      }
      case "flipself": {
        // 覚醒・龍解：このクリーチャー（ドラグハート）を裏返す
        const fc = s0.cards[x.src];
        const nm = fc && (x.name || flipName(fc.c, "up")); // x.name：「《X》の方に裏返す」（担当b 5回目）
        const other = nm ? oppCard(nm) : null;
        if (!fc || zoneOf(s0, x.src) !== "battle") return [];
        if (!other) return flash(`《${fc.n}》の裏返した面（${nm || "不明"}）が見つからないので、手で裏返してください`, 4000), [];
        change(`《${fc.n}》を《${other.n}》に裏返す${x.untap ? "（アンタップ）" : ""}`, (s) => {
          s.cards[x.src] = { ...s.cards[x.src], n: other.n, c: other, flipFrom: { n: fc.n, c: fc.c }, cross: null, ...(x.untap ? { tap: false } : {}) }; // 龍解したウエポンは装備から外れる
        });
        return [];
      }
      case "awlink": {
        // 覚醒リンク：指定のクリーチャーがそろっていれば、裏返してリンク（1体のクリーチャーになる。リンクしたカードは下に重ねる）
        const ac = s0.cards[x.src];
        if (!ac || zoneOf(s0, x.src) !== "battle") return [];
        const partners = [];
        for (const nm of x.names) {
          const p = s0.z.battle.find((b) => b !== x.src && !partners.includes(b) && s0.cards[b].up && s0.cards[b].n === nm);
          if (!p) return flash(`覚醒リンク：《${nm}》がバトルゾーンにないので、リンクしません`, 3500), [];
          partners.push(p);
        }
        const nm = flipName(ac.c, "up");
        const other = nm ? oppCard(nm) : null;
        if (!other) return flash(`覚醒リンク後の面（${nm || "不明"}）が見つからないので、手で処理してください`, 4000), [];
        change(`覚醒リンク：《${ac.n}》と${partners.map((p) => `《${s0.cards[p].n}》`).join("")}を裏返し《${other.n}》にリンク`, (s) => {
          s.z.battle = s.z.battle.filter((b) => !partners.includes(b));
          s.cards[x.src] = { ...s.cards[x.src], n: other.n, c: other, flipFrom: { n: ac.n, c: ac.c }, cells: partners, under: [...(s.cards[x.src].under || []), ...partners] };
        });
        return [];
      }
      case "unlink": {
        const uc = s0.cards[x.src];
        if (!uc) return [];
        change(`リンク解除：《${uc.n}》のリンクを解き、サイキック・セルをバトルゾーンに戻す`, (s) => {
          x.cells.forEach((c) => {
            if (zoneOf(s, c) !== "battle") place(s, c, "battle");
          });
          s.cards[x.src] = { ...s.cards[x.src], ...(uc.flipFrom ? { n: uc.flipFrom.n, c: uc.flipFrom.c } : {}), flipFrom: null, cells: null, under: (s.cards[x.src].under || []).filter((u) => !x.cells.includes(u)) };
          x.cells.forEach((c) => (s.cards[c] = { ...s.cards[c], under: [] }));
        });
        return [];
      }
      case "dsw": {
        // Dスイッチ：このD2フィールドを上下逆さまにする（ゲーム中で一度）
        if (s0.cards[x.src]) change(`Dスイッチ：《${s0.cards[x.src].n}》を上下逆さまにする`, (s) => (s.cards[x.src] = { ...s.cards[x.src], dsw: true }));
        return [];
      }
      case "jokyo": {
        // 解除：離れるかわりに、コストの小さいほうの面に裏返してバトルゾーンに残る
        const jc = s0.cards[x.src];
        // 龍回避：フォートレス側（x.to）。超次元ゾーンに戻ってすでにフォートレス側ならそのまま
        const jn = jc && (x.to || (jc.flipFrom ? jc.flipFrom.n : flipName(jc.c, "down")));
        const other = jn ? (jc.c && jc.c.n === jn ? jc.c : jc.flipFrom && jc.flipFrom.n === jn ? jc.flipFrom.c : oppCard(jn)) : null;
        if (other && zoneOf(s0, x.src) && zoneOf(s0, x.src) !== "battle")
          change(`${x.label || "解除"}：《${jc.n}》はバトルゾーンを離れるかわりに《${other.n}》に裏返る`, (s) => {
            place(s, x.src, "battle");
            s.cards[x.src] = { ...s.cards[x.src], n: other.n, c: other, flipFrom: null };
          });
        return [];
      }
      case "oshv":
        return [];
      case "atkwait":
        return [];
      case "strig":
        // 宣言したS・トリガー：聞かずに使う（担当 strig：呪文は唱え、クリーチャーなどはこの時に出す）。クリーチャーの「出た時」は、ほかのS・トリガーを使い終えるまで待機に入れる
        if (!x.decl || !live.current.z.hand.includes(x.src)) return [];
        {
          const c = live.current.cards[x.src];
          const sp = strigSpell(x.src);
          const st = useTrigger(x.src);
          return st && st.length ? [mkEff(x.src, c.n, st, sp ? "spell" : "creature")] : [];
        }
      case "strigdecl": {
        // CPU：すべて使う
        const effs = declEffs(x.ids.filter((id) => live.current.z.hand.includes(id)));
        change(`S・トリガーを宣言：${effs.map((e) => `《${e.name}》`).join("")}`, () => {});
        return effs;
      } // CPU は相手のシールドを見ない（画面で処理するのは人のときだけ）
      case "spellto": {
        const cur = fxRef.current;
        if (cur && cur.steps) fxRef.current = { ...cur, steps: spellToApply(x, cur.steps, cur.i, cur) };
        return [];
      }
      case "fxb5":
        // 担当b（4回目）：見たシールドと山札の上を入れ替える など（src/fx/b5.js）
        return fxb5Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { s0, cur: fxRef.current, vs: !!vs, change, flash, stackOnShield, mkEff });
      case "fxb7": {
        // 担当b（6回目）：このターンの間の置換・このターンに出したカードを戻す・このターンに離れたカードを選ぶ・見たカードをシールドに（src/fx/b7.js）
        const src7 = x.src != null ? x.src : fxRef.current && fxRef.current.src;
        return fxb7Run({ ...x, src: src7 }, { s0, cur: fxRef.current, key: b7Key(s0), change, place, flash, matchFilter, isCreature, setMoved: (ids) => (fxRef.current = { ...fxRef.current, moved: ids }) });
      }
      case "fxb6":
        // 担当b（5回目）：同じ名前のクリーチャーを手札に戻す・表向きにした呪文以外を山札へ・選んだカードだけ山札に残す（src/fx/b6.js）
        return fxb6Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { s0, cur: fxRef.current, vs: !!vs, oppSnap: vs ? oppSnap : null, change, flash, place, shuffle, vsOact, isCreature });
      case "fxb4":
        // 担当b（3回目）：ターンの残りをとばす・このクリーチャーだけなら墓地へ（src/fx/b4.js）
        return fxb4Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { s0, src: x.src, cur: fxRef.current, vs: !!vs, oppTurn: vs ? vsTurnRef.current === "opp" : !!(s0.oppAtk || s0.ended), change, place, flash, isCreature, costOf, civsOf, oppCard, mkEff, send: vsSend, skipRest: () => (skipRestRef.current = true) });
      case "fxc6": {
        // 担当 c（5回目）（src/fx/c6.js）。insert：続く手順をいまの効果に差しこむ
        const src6 = x.src != null ? x.src : fxRef.current && fxRef.current.src;
        return fxc6Run({ ...x, src: src6, srcName: (fxRef.current && fxRef.current.name) || "" }, { ...fxaApi(src6), vs: !!vs, insert: (st) => { if (fxRef.current && st.length) fxRef.current = { ...fxRef.current, ins6: st }; return []; } });
      }
      case "fxc8": {
        // 担当 c（7回目）（src/fx/c8.js）。insert：続く手順をいまの効果に差しこむ（fxc7 と同じしくみ）
        const src8 = x.src != null ? x.src : fxRef.current && fxRef.current.src;
        const withSrc = (st) => st.map((y) => ({ ...y, src: y.src != null ? y.src : src8, ...(y.options ? { options: y.options.map((o) => ({ ...o, steps: withSrc(o.steps || []) })) } : {}) }));
        return fxc8Run({ ...x, src: src8, srcName: (fxRef.current && fxRef.current.name) || "" }, { ...fxaApi(src8), vs: !!vs, insert: (st) => { if (fxRef.current && st.length) fxRef.current = { ...fxRef.current, ins6: withSrc(st) }; return []; } });
      }
      case "fxc7": {
        // 担当 c（6回目）（src/fx/c7.js）。insert：続く手順をいまの効果に差しこむ（fxc6 と同じしくみ）
        const src7 = x.src != null ? x.src : fxRef.current && fxRef.current.src;
        return fxc7Run({ ...x, src: src7, srcName: (fxRef.current && fxRef.current.name) || "" }, { ...fxaApi(src7), vs: !!vs, live: () => live.current, cardsNow, findCard, mkEff, stepsFor, castWatch, discardTrig, boardStats, insert: (st) => { if (fxRef.current && st.length) fxRef.current = { ...fxRef.current, ins6: st }; return []; } });
      }
      case "fxc5": // 担当 c（4回目）（src/fx/c5.js）
        return fxc5Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { ...fxaApi(x.src != null ? x.src : fxRef.current && fxRef.current.src), vs: !!vs, mkEff, queue: (l) => queueRef.current && queueRef.current(l), lastCast: lastCastRef.current, setCur: (c) => (fxRef.current = c) });
      case "fxd8m": // 担当 d（7回目）：してもよい（する・しないを聞いてから）
      case "fxd8": // 担当 d（7回目）（src/fx/d8.js）
        return fxd8Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { ...fxaApi(x.src != null ? x.src : fxRef.current && fxRef.current.src), unsealOne });
      case "fxd7": // 担当 d（6回目）（src/fx/d7.js）
        return fxd7Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, fxaApi(x.src != null ? x.src : fxRef.current && fxRef.current.src));
      case "fxd6": // 担当 d（5回目）（src/fx/d6.js）
        return fxd6Run({ ...x, src: x.src != null ? x.src : fxRef.current && fxRef.current.src }, { ...fxaApi(x.src != null ? x.src : fxRef.current && fxRef.current.src), stackOnShield });
      case "fxa":
        return fxaRun(x, fxaApi(x.src));
      // 担当b（2回目）：「このクリーチャーに封印をN つ付ける」「（自分の）クリーチャーすべてに封印を付ける」
      case "sealself":
      case "sealmine": {
        const nm = x.n || 1;
        const tg = x.k === "sealself" ? (s0.z.battle.includes(x.src) ? [x.src] : []) : s0.z.battle.filter((id) => s0.cards[id].up && s0.cards[id].c && isCreature(s0.cards[id].c));
        if (!tg.length || !s0.z.deck.length) return [];
        change(`効果：${x.k === "sealself" ? `《${s0.cards[x.src].n}》` : "自分のクリーチャーすべて"}に封印を${nm}つ付ける`, (s) =>
          tg.forEach((id) => {
            for (let k = 0; k < nm && s.z.deck.length; k++) {
              const top = s.z.deck.shift();
              s.cards[top] = { ...s.cards[top], up: false };
              s.cards[id] = { ...s.cards[id], seal: [...(s.cards[id].seal || []), top] };
            }
          })
        );
        return [];
      }
      case "afteratk":
        afterAtkRef.current = [...afterAtkRef.current, { id: x.src, to: x.to }];
        return [];
      case "xturn":
        change("効果：このターンの後に自分のターンを追加する", (s) => (s.xturn = (s.xturn || 0) + 1));
        if (!vs) flash("追加ターン：このターンのあと、もう一度自分のターンです（一人回しではそのまま次のターンへ）", 3500);
        return [];
      case "eot": {
        // 「このターンの終わりに、それらを〜」：動かしたカードに印を付けて、ターンの終わりに処理する
        const ids = ((fxRef.current && fxRef.current.moved) || []).filter((id) => s0.z.battle.includes(id));
        if (!ids.length) return [];
        change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}はこのターンの終わりに${x.to === "grave" ? "破壊" : x.to === "hand" ? "手札へ" : "山札の下へ"}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], eot: { t: s.turn, to: x.to, bottom: !!x.bottom, draw: x.draw || 0 } })));
        return [];
      }
      case "noatk": {
        // 担当 c：「自分の他のクリーチャーはこのターン中、攻撃できない」（封魔ラウームなど）：いまバトルゾーンにいる他のクリーチャー
        const ids = s0.z.battle.filter((id) => id !== x.src && isCreature(s0.cards[id].c));
        if (ids.length) change(`効果：このターン、自分の他のクリーチャー（${ids.length}体）は攻撃できない`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], noAtkT: s.turn })));
        return [];
      }
      case "shfill": {
        // 担当 c：「合計5つになるよう、山札の上からシールド化する」
        const cnt = Math.min(Math.max(0, (x.total || 5) - s0.z.shield.length), s0.z.deck.length);
        if (!cnt) return flash(`シールドはすでに${s0.z.shield.length}つあるので、シールド化しません`), [];
        change(`効果：シールドが合計${x.total || 5}つになるよう、山札の上から${cnt}枚をシールド化`, (s) => {
          for (let i = 0; i < cnt && s.z.deck.length; i++) place(s, s.z.deck[0], "shield");
        });
        return [];
      }
      case "strigall": {
        // 担当 c：「次の自分のターンのはじめまで、自分の手札に加える（光の）シールドカードすべてに「S・トリガー」を与える」を覚える（strigGrant で読む）
        const srcName = s0.cards[x.src] ? s0.cards[x.src].n : "";
        change(`効果：${x.text}`, (s) => {
          s.tmp = [...(s.tmp || []), { strigAll: true, w: x.w || "", text: x.text, until: x.until, ref: x.src, srcName, n: x.until === "myend" ? 2 : 1, power: 0, kws: [] }];
        });
        return [];
      }
      case "swapmh": {
        change(`効果：マナゾーンのカード${s0.z.mana.length}枚と手札${s0.z.hand.length}枚を入れ替える${x.tap ? "（マナはすべてタップ）" : ""}`, (s) => {
          const mana = s.z.mana.slice();
          const hand = s.z.hand.slice();
          mana.forEach((id) => place(s, id, "hand"));
          hand.forEach((id) => place(s, id, "mana", { tap: !!x.tap }));
          if (x.tap) s.z.mana.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true }));
        });
        return [];
      }
      case "reshuffle": {
        // 担当 e：選んだプレイヤーは、バトルゾーン・手札・墓地のカードをすべて山札に加えてシャッフル（LOVE＆ABYSS）
        const who = (fxRef.current && fxRef.current.pl) || "me";
        if (who === "opp") {
          if (vs) vsSend({ t: "req", by: (fxRef.current && fxRef.current.name) || "", text: `相手のプレイヤーとして：${x.text}` });
          else flash("相手のプレイヤーが選ばれました（一人回しでは省略）", 3000);
          return [];
        }
        change("効果：バトルゾーン・手札・墓地のカードをすべて山札に加えてシャッフル", (s) => {
          ["battle", "hand", "grave"].forEach((z) => s.z[z].slice().forEach((id) => place(s, id, "deck", { force: true, noRedir: true, noExl: true })));
          s.z.deck = shuffle(s.z.deck);
        });
        return [];
      }
      case "useetb": {
        // 担当 e：選んだカードの「出た時」の能力を自分が使う（自分の手元にあるカードのとき。相手のカードは手で処理）
        const mv = ((fxRef.current && fxRef.current.moved) || []).filter((id) => s0.cards[id]);
        if (!mv.length) {
          flash("選んだカードの「出た時」の能力は、手で処理してください", 4000);
          return [];
        }
        const e = effFor(mv[0], "creature");
        return e ? [e] : [];
      }
      case "movedto": {
        const mv = ((fxRef.current && fxRef.current.moved) || []).filter((id) => s0.cards[id] && zoneOf(s0, id));
        if (!mv.length) return [];
        change(`効果：${mv.map((id) => `《${s0.cards[id].n}》`).join("")}を${toLabel(x)}へ`, (s) => mv.forEach((id) => place(s, id, x.to, { bottom: x.bottom })));
        return [];
      }
      case "shieldpick": {
        // 担当 e：召喚する時に選んだシールドを手札に加える（その「S・トリガー」は使えない）
        const sc = s0.cards[x.src];
        const ids = ((sc && sc.shPick) || []).filter((id) => s0.z.shield.includes(id));
        if (!ids.length) return [];
        change(`効果：選んだシールド${ids.length}つを手札に加える（S・トリガーは使えない）`, (s) => {
          ids.forEach((id) => place(s, id, "hand"));
          s.cards[x.src] = { ...s.cards[x.src], shPick: [] };
        });
        // ストライク・バック：シールドゾーンから手札に加えられた時に使える
        return opt.auto ? sbackEffs(ids) : [];
      }
      case "plall": {
        const who = (fxRef.current && fxRef.current.pl) || "me";
        if (who === "opp") {
          if (vs) vsSend({ t: "req", by: (fxRef.current && fxRef.current.name) || "", text: `相手のプレイヤーとして：${x.text}` });
          else flash("相手のプレイヤーが選ばれました（一人回しでは省略）", 3000);
          return [];
        }
        const ids = s0.z[x.from].slice();
        if (!ids.length) return [];
        const order = x.shuf ? shuffle(ids) : ids;
        change(`効果：${ZN[x.from]}の${ids.length}枚を${x.shuf ? "シャッフルして" : ""}${toLabel(x)}へ`, (s) => order.forEach((id) => place(s, id, x.to, { bottom: x.bottom })));
        return [];
      }
      case "finish":
        // 唱え終わった呪文を墓地（チャージャーはマナ）へ
        // 水晶チャージャー：裏向きにしてマナゾーンへ
        // 「唱えた後、墓地のかわりに自分の《X》1つの下に置く」（担当 c）：その名前のカードがバトルゾーンになければ墓地へ
        if (s0.z.use.includes(x.src) && x.to === "under") {
          const h = s0.z.battle.find((b) => s0.cards[b].up !== false && s0.cards[b].n === x.host);
          change(h ? `《${s0.cards[x.src].n}》を唱えた後、墓地のかわりに《${s0.cards[h].n}》の下に置く` : `《${s0.cards[x.src].n}》の効果を解決（《${x.host}》がいないので墓地へ）`, (s) => (h ? tuckInto(s, x.src, h) : place(s, x.src, "grave")));
          return [];
        }
        if (s0.z.use.includes(x.src)) {
          const cc = x.to === "mana" && (effectsOf(s0.cards[x.src].c, "spell") || {}).ccharger;
          change(`《${s0.cards[x.src].n}》の効果を解決（${cc ? "裏向きで" : ""}${x.to === "deck" ? (x.shuffle ? "山札に加えてシャッフル" : x.bottom ? "山札の下" : "山札の上") : ZN[x.to]}へ）`, (s) => {
            place(s, x.src, x.to, cc ? { faceDown: true } : { bottom: x.bottom, tap: x.tap, faceUp: x.up });
            if (x.shuffle) s.z.deck = shuffle(s.z.deck);
          });
          // 墓地のかわりにバトルゾーンに出たクリーチャー（ツインパクトなど）は「出た時」を使う（担当 a 12回目）
          if (x.to === "battle" && live.current.z.battle.includes(x.src) && !isSpell(live.current.cards[x.src].c)) {
            const e = effFor(x.src, "creature");
            return e ? [e] : [];
          }
        }
        return [];
      // ---- 担当 b（src/fx/b.js）で増やした手順 ----
      case "drawto": {
        // 「手札がN枚になるまでカードを引く」
        const k = Math.max(0, (x.n || 0) - s0.z.hand.length);
        if (!k) return flash(`手札がすでに${s0.z.hand.length}枚なので、引きません`, 3000), [];
        change(`効果：手札が${x.n}枚になるまでカードを引く（${k}枚）`, (s) => {
          for (let i = 0; i < k && s.z.deck.length; i++) place(s, s.z.deck[0], "hand");
        });
        return [];
      }
      case "deckbot": {
        // 「山札の一番下から N 枚を〈ゾーン〉へ」
        const ids = s0.z.deck.slice(-n).reverse();
        if (!ids.length) return flash("山札がありません"), [];
        change(`効果：山札の一番下から${ids.length}枚を${ZN[x.to]}へ`, (s) => ids.forEach((id) => place(s, id, x.to)));
        fxRef.current = { ...fxRef.current, moved: ids };
        return [];
      }
      case "auramove": {
        // 「そのクリーチャーに付いていたオーラをすべて、自分のマナゾーン（手札）に」：いっしょに墓地へ行ったオーラ
        const ids = s0.z.grave.filter((g) => s0.cards[g].was === x.that && s0.cards[g].c && isAura(s0.cards[g].c));
        if (!ids.length) return [];
        change(`効果：付いていたオーラ${ids.map((g) => `《${s0.cards[g].n}》`).join("")}を${ZN[x.to]}へ`, (s) => ids.forEach((g) => place(s, g, x.to)));
        fxRef.current = { ...fxRef.current, moved: ids };
        return [];
      }
      case "gr": {
        const out = [];
        for (let i = 0; i < n; i++) {
          const id = live.current.z.gr[0];
          if (!id) break;
          change(`効果：GR召喚《${live.current.cards[id].n}》${x.tap ? "（タップして出る）" : ""}`, (s) => place(s, id, "battle", { tap: !!x.tap }));
          out.push(effFor(id, "creature"));
          fxRef.current = { ...fxRef.current, moved: [...(i ? fxRef.current.moved || [] : []), id] }; // 「そのGRクリーチャーに〜を与える」で使う
        }
        return out.filter(Boolean);
      }
      default:
        return [];
    }
  };
  // いま使える「出た時」の能力（マナドライブの条件を満たさないものは除く）
  const usableCip = (c) => cipAbilities(c).filter((ab) => ab.steps.every((y) => y.k !== "md" || mdOk(y)) && condOk(ab.text) !== false);
  // 効果の文の頭にある条件（「自分のシールドが1つもなければ、」「バトルゾーンに自分のジョーカーズが5体以上あれば、」など）を
  // いまの盤面で確かめる。満たす true・満たさない false・読めない null
  // 「それ」「これ」が条件に合うか（クリーチャーか、進化クリーチャーか、ドラゴンか など）
  const refMatch = (w, card) => {
    const t = card.t || "";
    if (/(?:以外|ではない)$/.test(w)) return !refMatch(w.replace(/(?:以外|ではない)$/, ""), card);
    if (w === "クリーチャー") return isCreature(card);
    if (/^NEO進化クリーチャー$/.test(w)) return /NEO/.test(t) && /進化|NEO/.test(t);
    if (/^NEOクリーチャー$/.test(w)) return /NEO/.test(t);
    if (/^進化クリーチャー$/.test(w)) return /進化/.test(t);
    let m;
    if ((m = w.match(/^パワー(\d+)以上のクリーチャー$/))) return isCreature(card) && parseInt(card.p, 10) >= +m[1];
    if (/^コストが奇数$/.test(w)) return (parseInt(card.k, 10) || 0) % 2 === 1;
    if (/^コストが偶数$/.test(w)) return (parseInt(card.k, 10) || 0) % 2 === 0;
    const f = parseFilter(w);
    return !!f.loose || matchFilter(f, card);
  };
  // 条件の文（「〜があれば」「〜なら」など）を盤面で確かめる：true／false。読み取れなければ null
  const condEval = (text, id, s0 = live.current) => {
    const m = String(text || "").normalize("NFKC").trim().replace(/[、。]$/, "").match(/^(.*?)(であれば|があれば|あれば|なければ|ならば|なら|いれば|れば)?$/);
    if (!m || !m[1]) return null;
    let c = null;
    try {
      c = parseIf(m[1] + (m[2] === "があれば" ? "が" : ""));
      if (!c && m[2]) c = parseIf(m[1]);
    } catch (e) {
      c = null;
    }
    if (!c) return null;
    try {
      return !!ifOk({ ...c, neg: m[2] === "なければ" }, s0, { src: id });
    } catch (e) {
      return null;
    }
  };
  const ifOk = (c, s0 = live.current, ctx = fxRef.current) => {
    const neg = (r) => (c.neg ? !r : r);
    const src = ctx && ctx.src;
    if (c.qa7) return neg(ifQa7(c, s0, src, vs ? vsTurnRef.current !== "opp" : true)); // 担当 qa7：これがタップされていれば・追加ターン中でなければ
    if (c.qa4) return neg(ifQa4(c, s0, src)); // 担当 qa4：コストを少なくして召喚していれば（src/fx/qa4.js）
    if (c.a12) return neg(ifA12(c, s0, src, { stamp: a12Stamp(s0) })); // 担当 a（12回目）（src/fx/a12.js）
    // 担当 c：「各ターン、はじめて〜した時」（そのターン1度だけ）・「自分が〇〇の呪文を唱えた時」
    if (c.cx) {
      if (c.cx.spf) {
        const lc = lastCastRef.current && s0.cards[lastCastRef.current];
        const pf = parseFilter(c.cx.spf);
        if (lc && !pf.loose && !matchFilter(pf, lc.c)) return neg(false);
      }
      if (c.cx.myt && vs && vsTurn === "opp") return neg(false); // 「自分のターン中」（担当 c・2回目）
      if (c.cx.once) {
        const key = `${src}:${c.cx.once}:${s0.turn}`;
        if (cOnceRef.current[key]) return neg(false);
        cOnceRef.current[key] = 1;
      }
      return neg(true);
    }
    if (typeof c.atkNth === "number") {
      const n = s0.atkN || 0;
      return neg(c.ge ? n >= c.atkNth : n === c.atkNth);
    }
    // シールドが1つもないプレイヤーがいる
    if (c.noShAny) {
      const os = oppSnapRef.current;
      return neg(s0.z.shield.length === 0 || (vs ? !!os && Array.isArray(os.shield) && os.shield.length === 0 : (s0.opp || 0) === 0));
    }
    if (c.brkOther) return neg((s0.brk || []).some((x) => x !== src));
    // 担当 a（2回目）：このクリーチャーが相手プレイヤー／クリーチャーを攻撃している・このクリーチャーが出たターン
    if (c.atkTgt) return neg(!!src && !!s0.atk && s0.atk.id === src && (c.atkTgt === "player" ? s0.atk.target === "player" : s0.atk.target !== "player"));
    if (c.selfNew) return neg(!!src && !!s0.cards[src] && s0.cards[src].bt === s0.turn);
    if (c.b7) return neg(condB7Ok(c.b7, s0, { key: b7Key(s0), oppKey: b7OppKey(), srcZone: src != null ? zoneOf(s0, src) : null, vs: !!vs, oppSnap: oppSnapRef.current, castT: !!s0.castT && s0.castT.t === s0.turn && !(vs && vsTurnRef.current === "opp"), matchFilter })); // 担当b（6回目）：このターン、〜していれば（src/fx/b7.js）
    if (c.a4) return neg(condA4Ok(c.a4, s0, src)); // 担当 a（3回目）：攻撃中・このターン1つ目の呪文（src/fx/a4.js）
    // 担当 a：このターン、このクリーチャーがシールドをブレイクした／攻撃した・このカードが〈ゾーン〉にある
    if (c.brkSelf) return neg(!!src && (s0.brk || []).includes(src));
    if (c.atkSelf) return neg(!!src && (s0.atkL || []).includes(src));
    if (c.selfIn) return neg(!!src && zoneOf(s0, src) === c.selfIn);
    // 光臨：このクリーチャーがタップしている
    if (c.selfTap) return neg(!!src && !!s0.cards[src] && !!s0.cards[src].tap !== !!c.inv);
    // 相手のターン中（一人回しでは S・トリガーで使ったときを相手のターンとみなす）
    if (c.oppTurn) return neg(vs ? vsTurn !== "me" : !c.turnOnly && !!src && viaRef.current[src] === "S・トリガー");
    if (c.brokenMe) return neg((s0.brokenMe || 0) >= c.brokenMe);
    if (c.castTurn) return neg(!!s0.castT && s0.castT.t === s0.turn && s0.castT.n >= c.castTurn);
    // ホーリー・フィールド：自分のシールドの数が相手以上（一人回しは相手のシールドの残り数で比べる）
    if (c.shGe) {
      const os = oppSnapRef.current;
      const theirs = vs && os ? (os.shield || []).length : s0.opp || 0;
      return neg(c.gt ? s0.z.shield.length > theirs : s0.z.shield.length >= theirs);
    }
    // フォートE：指定のカードをマナゾーンでタップして召喚した
    if (c.fe) {
      const f = parseFilter(c.fe);
      return neg((feRef.current[src] || []).some((m) => s0.cards[m] && (f.loose || matchFilter(f, s0.cards[m].c))));
    }
    // S・トリガー・プラス：相手のターンに、このターン自分のシールドが2つ以上ブレイクされていて、S・トリガーで使った
    if (c.stp) return neg(viaRef.current[src] === "S・トリガー" && (vs ? vsTurn === "opp" : true) && (s0.brokenMe || 0) >= 2);
    // スーパー・S・トリガー：S・トリガーで使った時、自分のシールドが1つもない
    if (c.sst) return neg(viaRef.current[src] === "S・トリガー" && s0.z.shield.length === 0);
    if (c.linked) return neg(!!src && s0.cards[src] && s0.cards[src].link != null && s0.z.battle.includes(s0.cards[src].link));
    if (c.crossed) return neg(!!src && s0.z.battle.some((g) => s0.cards[g].cross === src));
    if (c.sf) return neg(!!src && s0.cards[src] && s0.cards[src].sf != null && s0.z.shield.includes(s0.cards[src].sf));
    if (c.via) return neg(!!src && viaRef.current[src] === c.via);
    if (c.who && c.zone === "hand") {
      const os = oppSnapRef.current;
      if (!vs || !os) return true; // 一人回しでは相手の手札がないので、満たすものとして扱う（暫定）
      const v = os.hand || 0;
      return neg(c.op === "以下" ? v <= c.n : v >= c.n);
    }
    if (c.cmpSh) return neg(s0.z.battle.filter((id) => isCreature(s0.cards[id].c)).length >= s0.z.shield.length);
    if (c.selfZone) return neg(!!src && zoneOf(s0, src) === c.selfZone);
    // このターンに出た〜（クリーチャー）の数が min 以上（「それがそのターンに出た最初のドラゴンでなければ」）
    if (c.entT) {
      const f = parseFilter(c.entT);
      return neg((s0.entT || []).filter((id) => s0.cards[id] && !(c.other && id === src) && (f.loose || matchFilter(f, s0.cards[id].c, "battle"))).length >= (c.min || 1));
    }
    // このクリーチャーにウエポンが装備されている（「1枚も装備されていなければ」は neg）
    if (c.selfEq) return neg(src != null && s0.z.battle.some((id) => s0.cards[id].cross === src && /ウエポン/.test((s0.cards[id].c && s0.cards[id].c.t) || "")));
    // 龍解の条件：これ（ウエポン）を装備したクリーチャーがタップしている／このターンN度攻撃した
    if (c.eqTap || c.eqAtk) {
      const h = src != null && s0.cards[src] ? s0.cards[src].cross : null;
      if (h == null || !s0.z.battle.includes(h)) return neg(false);
      return neg(c.eqTap ? !!s0.cards[h].tap : (s0.atkL || []).filter((x) => x === h).length >= c.eqAtk);
    }
    // バトルゾーンにある自分のクリーチャーのコストの合計
    if (c.costSum) return neg(s0.z.battle.filter((id) => s0.cards[id].up !== false && isCreature(s0.cards[id].c)).reduce((a, id) => a + (costOf(s0.cards[id].c) || 0), 0) >= c.costSum);
    // バトルゾーンの〜（どちらのプレイヤーのものも）
    if (c.bzAll) {
      const f = parseFilter(c.bzAll);
      const ok = (cd) => cd && (f.loose || matchFilter(f, cd));
      const os = vs ? oppSnapRef.current : null;
      const theirs = os && Array.isArray(os.battle) ? os.battle.filter((b) => b && b.n && ok(oppCard(b.n))).length : 0;
      return neg(s0.z.battle.filter((id) => s0.cards[id].up !== false && ok(s0.cards[id].c)).length + theirs >= c.n);
    }
    // バトルゾーンと自分の墓地の自分の〜の合計
    if (c.bgSum) {
      const f = parseFilter(c.bgSum);
      return neg([...s0.z.battle, ...s0.z.grave].filter((id) => s0.cards[id].up !== false && (f.loose || matchFilter(f, s0.cards[id].c, s0.z.battle.includes(id) ? "battle" : "grave"))).length >= c.n);
    }
    // このターンN度目の〜による攻撃（いまの攻撃を含めて数える）。ge：N度目以降
    if (c.atkNth) {
      const f = parseFilter(c.atkNth);
      const k = (s0.atkL || []).filter((id) => s0.cards[id] && (f.loose || matchFilter(f, s0.cards[id].c, "battle"))).length;
      return neg(c.ge ? k >= c.n : k === c.n);
    }
    if (c.under) return neg(!!src && s0.cards[src] && (s0.cards[src].under || []).length >= c.under);
    if (c.ref) {
      const rid = c.ref === "self" ? src : ((ctx && ctx.moved) || [])[0] || s0.z.look[0];
      const rc = rid && s0.cards[rid];
      if (!rc) return true; // 対象が見つからないときは満たすものとして扱う（暫定）
      return neg(refMatch(c.w, rc.c));
    }
    if (c.cmp) {
      const os = oppSnapRef.current;
      if (!vs || !os) return true; // 一人回しでは相手の盤面がないので、満たすものとして扱う（暫定）
      const mine = s0.z.battle.filter((id) => isCreature(s0.cards[id].c)).length;
      const theirs = os.battle.length;
      return c.cmp === "more" ? mine > theirs : mine < theirs;
    }
    if (c.who) {
      const os = oppSnapRef.current;
      if (!vs || !os) return true; // 一人回しでは相手の盤面がないので、満たすものとして扱う（暫定）
      const mine = s0.z.shield.length;
      const theirs = (os.shield || []).length;
      const v = c.who === "opp" ? theirs : mine + theirs;
      const r = c.op === "以下" ? v <= c.n : v >= c.n;
      return c.neg ? !r : r;
    }
    // 自分と相手の数をくらべる（一人回しでは相手のシールドの残り数だけわかる。ほかは満たすものとして扱う）
    if (c.cmpZ) {
      const os = oppSnapRef.current;
      const mineN = c.cmpZ === "battle" ? s0.z.battle.filter((id) => s0.cards[id].up !== false && isCreature(s0.cards[id].c)).length : (s0.z[c.cmpZ] || []).length;
      let oppN = null;
      if (vs && os) oppN = Array.isArray(os[c.cmpZ]) ? os[c.cmpZ].length : typeof os[c.cmpZ] === "number" ? os[c.cmpZ] : null;
      else if (c.cmpZ === "shield" && s0.opp != null) oppN = s0.opp;
      if (oppN == null) return true;
      const a = c.mine ? mineN : oppN;
      const b = c.mine ? oppN : mineN;
      return neg(c.op === "more" ? a > b : a < b);
    }
    // 相手の盤面の条件（対戦のみ。一人回しでは満たすものとして扱う）
    if (c.oppZ) {
      const os = oppSnapRef.current;
      if (!vs || !os) return true;
      const list = os[c.oppZ] || [];
      const f2 = c.w ? parseFilter(c.w) : null;
      const cnt = list.filter((o) => {
        const nm = o && typeof o === "object" ? o.n : o;
        if (c.tapf && o && typeof o === "object" && (c.tapf === "untapped" ? o.tap : !o.tap)) return false;
        if (!f2 || f2.loose) return true;
        const cd = nm ? oppCard(nm) : null;
        return !!cd && (CIVS5.includes(c.w.replace(/文明$/, "")) ? (c.oppZ === "battle" ? bzCivs : civsOf)(cd).includes(c.w.replace(/文明$/, "")) : matchFilter(f2, cd, c.oppZ));
      }).length;
      return neg(c.op === "以下" ? cnt <= c.n : cnt >= c.n);
    }
    // 担当 e：マナゾーンのカードがすべて〜・エレメントの数（お互い）・このターンにシールドが置かれた
    if (c.manaAllW) return neg(s0.z.mana.length > 0 && s0.z.mana.every((id) => matchFilter({ word: c.manaAllW }, s0.cards[id].c, "mana")));
    if (c.elemN) {
      const os = oppSnapRef.current;
      const oppN = vs && os && Array.isArray(os.battle) ? os.battle.length : 0;
      return neg(s0.z.battle.filter((id) => s0.cards[id].up !== false).length + oppN >= c.elemN);
    }
    if (c.shieldPutTurn) return neg(s0.shPutT === s0.turn);
    if (c.allCivs) return neg(CIVS5.every((v) => s0.z.mana.some((id) => mCivs(s0, id).includes(v))));
    if (c.manaAll) return neg(s0.z.mana.length > 0 && s0.z.mana.every((id) => civsOf(s0.cards[id].c).every((v) => v === c.manaAll)));
    if (c.cardsIn) return neg(!!src && !!s0.cards[src] && 1 + (s0.cards[src].under || []).length >= c.cardsIn);
    if (c.evoFrom) {
      const f2 = parseFilter(c.evoFrom);
      return neg(!!src && !!s0.cards[src] && (s0.cards[src].under || []).some((u) => s0.cards[u] && (f2.loose || matchFilter(f2, s0.cards[u].c, "under") || refMatch(c.evoFrom, s0.cards[u].c))));
    }
    if (c.movedW) {
      // 「こうして〜をマナゾーンに置いたら」：そのゾーンへ置いたカード（movedTo）があれば、そちらで調べる（もう1枚を山札の下に置いた後でも）
      const mv = (ctx && c.movedZ && ctx.movedTo && ctx.movedTo[c.movedZ]) || (ctx && ctx.moved) || [];
      return neg(mv.some((id) => s0.cards[id] && refMatch(c.movedW, s0.cards[id].c)));
    }
    if (c.lookHas) return neg(s0.z.look.some((id) => refMatch(c.lookHas, s0.cards[id].c)));
    // 担当 qa3：「それがすべて異なる名前なら」（ボルメテウス・ホワイト・ドラゴン・ネクサス）：墓地に置いたカード（見ているカードがなければ動かしたカード）で調べる。ツインパクトはどちらかの面の名前として数える（公式Q&A 2026.11.20）
    if (c.lookAll && /^異なる名前$/.test(c.lookAll)) {
      const L = (s0.z.look.length ? s0.z.look : (ctx && ctx.moved) || []).filter((id) => s0.cards[id]);
      return neg(L.length > 0 && namesDistinct(L.map((id) => s0.cards[id].c)));
    }
    // 担当 qa3：「山札の上から3枚を墓地に置いてもよい。それがすべてアビス・カードなら」（禁忌の昇淵 アビスベル）：見ているカードがなければ、いま動かしたカードで調べる
    if (c.lookAll && c.mv && !s0.z.look.length && !/^(?:コストが同じクリーチャー|同じコストのクリーチャー)$/.test(c.lookAll)) {
      const L = ((ctx && ctx.moved) || []).filter((id) => s0.cards[id]);
      return neg(L.length > 0 && L.every((id) => refMatch(c.lookAll, s0.cards[id].c)));
    }
    if (c.lookAll && /^(?:コストが同じクリーチャー|同じコストのクリーチャー)$/.test(c.lookAll)) return neg(s0.z.look.length > 0 && s0.z.look.every((id) => isCreature(s0.cards[id].c) && costOf(s0.cards[id].c) === costOf(s0.cards[s0.z.look[0]].c))); // 担当 b（3回目）：コストがそろっているか
    if (c.lookAll) return neg(s0.z.look.length > 0 && s0.z.look.every((id) => refMatch(c.lookAll, s0.cards[id].c)));
    if (c.myTurn) return neg(!vs || vsTurn !== "opp");
    const f = c.w ? parseFilter(c.w.replace(/^他の/, "")) : null;
    const zs = c.zone === "bm" ? ["battle", "mana"] : [c.zone];
    const ids = zs.flatMap((z) => s0.z[z]);
    if (c.distinct) {
      const r0 = new Set(ids.map((id) => parseInt(s0.cards[id].c.k, 10) || 0)).size >= c.n;
      return c.neg ? !r0 : r0;
    }
    const fits = (id) => (!f || f.loose || matchFilter(f, s0.cards[id].c, s0.z.battle.includes(id) ? "battle" : c.zone === "bm" ? "mana" : c.zone)) && tapOk(s0, id, c.tapf) && (!/^他の/.test(c.w || "") || id !== src);
    const n = c.up && c.zone === "shield" ? shieldUpCount(s0) : c.down ? ids.filter((id) => s0.cards[id].up === false).length : c.sumCost ? ids.filter(fits).reduce((a, id) => a + (costOf(s0.cards[id].c) || 0), 0) : ids.filter(fits).length;
    let r = c.op === "以下" ? n <= c.n : n >= c.n;
    if (r && c.w2) {
      const w2 = c.w2.replace(/文明$/, "");
      const f2 = ["光", "水", "闇", "火", "自然"].includes(w2) ? null : parseFilter(w2);
      r = ids.some((id) => (f2 ? !!f2.loose || matchFilter(f2, s0.cards[id].c, s0.z.battle.includes(id) ? "battle" : c.zone === "bm" ? "mana" : c.zone) : (s0.z.battle.includes(id) ? bzCivs : civsOf)(s0.cards[id].c).includes(w2)));
    }
    return c.neg ? !r : r;
  };
  const condOk = (text, s0 = live.current) => {
    const m = String(text || "").normalize("NFKC").match(/^(.{2,40}?)(であれば|あれば|なければ|なら)、/);
    const c = m && parseIf(m[1]);
    return c ? ifOk({ ...c, neg: m[2] === "なければ" }, s0) : null;
  };
  const onceWaiting = (key) => {
    const has = (e) => e && e.steps && e.steps.some((y) => y.once === key && !y.skipped);
    const cur = fxRef.current;
    return pendRef.current.some(has) || (cur && (has(cur) || cur.wait.some(has)));
  };
  const mdOk = (x) => {
    const s0 = live.current;
    const m = s0.z.mana;
    if (m.length < x.n) return false;
    const w = x.what.replace(/文明$/, "");
    if (["光", "水", "闇", "火", "自然"].includes(w)) return m.some((id) => mCivs(s0, id).includes(w));
    const f = parseFilter(w);
    return !!f.loose || m.some((id) => matchFilter(f, s0.cards[id].c, "mana"));
  };
  // 次の、選ぶ必要がある手順まで進める。終わったら待機中の効果へ
  const advance = (f, skipIf) => {
    fxRef.current = { ...f }; // 自動で進める手順（GR召喚・山札の上から など）が「動かしたカード」をこの効果に書けるように
    const steps = f.steps.slice();
    const wait = f.wait.slice();
    let i = f.i;
    while (i < steps.length) {
      // 担当 loop2：効果の途中でシールドをブレイクして、S・トリガーなどの宣言を待っている間は、この効果の続きを止める（宣言のあと trigDecide が続ける）。
      // 《真気楼と誠偽感の決断》で「実行」を2回選び、1回目の《ペテンズ・ゲート》でブレイクした時：宣言がすべて終わってから、ゲートを山札の下に置き、2回目を選ぶ
      if (trigAskRef.current && !cpuMode) return setF({ ...f, moved: fxRef.current.moved, movedN: fxRef.current.movedN, movedTo: fxRef.current.movedTo, memo: fxRef.current.memo, steps, i, sel: [], all: false, wait, hold: { skipIf: !!skipIf } });
      const x = steps[i];
      // 先に飛ばすと決まった手順（ガチンコ・ジャッジに負けた時の「勝ったら」など）
      if (x.skipped) {
        // 担当 marshal：条件を満たさず飛ばした「〜してもよい」（絶望神サガの「墓地にクリーチャーが3体以上あれば、〜出してもよい」）のあとの「そうしたら、」も飛ばす
        // （前は飛ばさず、サガが墓地から何も出さないのに自分を破壊していた）
        if (x.ig != null && (x.may || x.upTo)) skipIf = true;
        i++;
        continue;
      }
      // 「唱えた後、墓地のかわりに〜」（強制）：唱え終わったときの置き場所を変える
      if (x.k === "spellto" && !x.may && !(x.elsePrev && !skipIf)) { // 「そうしなければ、〜」（elsePrev）で、直前をしたときは下で飛ばす（担当 d 7回目）
        steps.splice(0, steps.length, ...spellToApply(x, steps, i, f));
        i++;
        continue;
      }
      // 「それ以外なら」：直前の「してもよい」をしなかったときだけ
      if (x.elsePrev && !skipIf) {
        steps[i] = { ...x, skipped: true };
        i++;
        continue;
      }
      // 「〜してもよい」をしなかったときは、続く「そうしたら、」を飛ばす
      if (x.ifPrev && skipIf) {
        steps[i] = { ...x, skipped: true };
        i++;
        continue;
      }
      skipIf = false;
      // マナドライブ：条件を満たさなければ、この能力の残りを飛ばす
      if (x.k === "md") {
        const ok = mdOk(x);
        flash(`マナドライブ：マナ${live.current.z.mana.length}枚${ok ? "で条件を満たしています" : `・マナ${x.n}枚以上で${x.what}がないので使えません`}`, 3000);
        steps[i] = { ...x, ok };
        i++;
        if (!ok) while (i < steps.length && steps[i].mdg) (steps[i] = { ...steps[i], skipped: true }), i++;
        continue;
      }
      // 零龍星雲の儀：もうリンクした儀（同じ条件で2回待機に入ったもの）・零無がないときは、儀の効果ごと飛ばす
      if (x.k === "zlink" && (!live.current.z.battle.includes(x.src) || !live.current.z.battle.some((id) => live.current.cards[id].zm))) {
        steps[i] = { ...x, skipped: true };
        i++;
        while (i < steps.length && steps[i].ifPrev) (steps[i] = { ...steps[i], skipped: true }), i++;
        continue;
      }
      // Dスイッチ：ゲーム中にもう使っていたら、この能力は使えない
      if (x.k === "dsw" && live.current.cards[x.src] && live.current.cards[x.src].dsw) {
        flash("Dスイッチはこのゲームでもう使ったので、使えません", 3000);
        steps[i] = { ...x, skipped: true };
        i++;
        while (i < steps.length && steps[i].ifPrev) (steps[i] = { ...steps[i], skipped: true }), i++;
        continue;
      }
      // 「〜1つにつき、次の能力を1回」：回数を数えて、続く手順をその回数くり返す（0回なら飛ばす）
      if (x.k === "rep" && !x.done) {
        const s0 = live.current;
        let cnt = 0;
        if (x.by === "thrill") {
          // スリリング・スリー：山札の上から3枚を表向きにして、指定のカードを数える
          runStep({ k: "look", n: 3, src: x.src });
          const s1 = live.current;
          cnt = s1.z.look.filter((id) => matchFilter(x.f || {}, s1.cards[id].c, "look")).length;
        } else if (x.by === "atkbrk") cnt = s0.lastBrk && s0.lastBrk.id === x.src ? s0.lastBrk.n : 0;
        else if (x.by === "knight") cnt = s0.z.battle.filter((b) => s0.cards[b].up !== false && matchFilter({ word: "ナイト" }, s0.cards[b].c, "battle")).length;
        else if (x.by === "knightone") cnt = s0.z.battle.some((b) => s0.cards[b].up !== false && isCreature(s0.cards[b].c) && matchFilter({ word: "ナイト" }, s0.cards[b].c, "battle")) ? 1 : 0; // ナイト・マジック（担当b 6回目）
        else if (x.by === "a16") cnt = repCntA16(x, s0, countFor); // 担当 a16：「自分のクリーチャー1体につき」「下に重ねたカード1枚につき」
        else if (x.by === "moved") cnt = Math.floor(((f.moved || (fxRef.current && fxRef.current.moved) || []).length) / (+x.arg || 1));
        const body = [];
        let j = i + 1;
        while (j < steps.length && steps[j].rg === x.g) body.push(steps[j++]);
        const reps = Array.from({ length: cnt }, (_, r) => body.map((y) => ({ ...y, rg: undefined, may: true, repN: r + 1 }))).flat();
        flash(`${x.text || "くり返す能力"}：${cnt}回`, 3000);
        steps.splice(i, j - i, { ...x, done: true, cnt }, ...reps);
        i++;
        continue;
      }
      // お互いにシールドをN個ずつ残し、残りを墓地へ（CRYMAX ジャオウガ）：相手のぶんはここで、自分のぶんは残すシールドを選ぶ
      if (x.k === "shkeep" && !x.done) {
        const s0 = live.current;
        const os = oppSnapRef.current;
        const oppN = vs ? (os && Array.isArray(os.shield) ? os.shield.length : 0) : s0.opp;
        if (oppN > x.n) {
          if (vs) vsOact({ k: "oact", who: "opp", zone: "shield", n: oppN - x.n, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: `墓地に置くシールド（${x.n}つ残す）`, text: `シールドを${x.n}つ残し、残り${oppN - x.n}つを墓地に置く` }, f.name || "");
          else change(`効果：相手のシールドを${x.n}つ残し、残り${oppN - x.n}つを墓地へ`, (s) => (s.opp = x.n));
        }
        const mine = s0.z.shield.length > x.n ? [{ k: "pick", from: "shield", n: x.n, upTo: false, may: false, to: "keep", rest: "grave", f: {}, cond: `残すシールド${x.n}つ（中身は見ない・残りは墓地へ）`, src: x.src }] : [];
        steps.splice(i, 1, { ...x, done: true }, ...mine);
        i++;
        continue;
      }
      // 「〜があれば、」：盤面で確かめて、満たさなければこの文の残りを飛ばす
      if (x.k === "if") {
        // 「それ」は、この処理の中でいま動かした（見せた）カード（自動で進めた手順が fxRef に書いたもの）
        const ok = ifOk(x.c, live.current, x.ids ? { ...f, moved: x.ids } : { ...f, moved: (fxRef.current && fxRef.current.moved) || f.moved, movedTo: (fxRef.current && fxRef.current.movedTo) || f.movedTo });
        if (!ok) flash(`条件「${x.text}」を満たしていないので、その続きは飛ばします`, 3000);
        steps[i] = { ...x, ok };
        i++;
        if (!ok) while (i < steps.length && (steps[i].ig === x.g || steps[i].og === x.g)) (steps[i] = { ...steps[i], skipped: true }), i++;
        if (!ok && i > 0 && (steps[i - 1].may || steps[i - 1].upTo) && steps[i - 1].ig === x.g) skipIf = true; // 担当 marshal：飛ばした「〜してもよい」のあとの「そうしたら、」も飛ばす（絶望神サガ）
        continue;
      }
      // 担当 onikiri：刃鬼（相手のシールドの数だけガチンコ・ジャッジ・勝った数だけハンターを1体ずつ）・鬼丸「V」（勝った数だけ相手がクリーチャーかシールドをマナへ）（src/fx/onikiri.js）
      if (x.oniN || x.oniRep) {
        const r = oniExpand(x, perCount(x.oniN || x.oniRep, live.current, f.src != null ? f.src : x.src), { vs: !!vs, oppSh: live.current.opp || 0 });
        if (r.soloOppDec) change(`効果：${r.msg}`, (s) => (s.opp = Math.max(0, (s.opp || 0) - r.soloOppDec)));
        else if (r.msg) change(`効果：${r.msg}`, () => {});
        if (r.flash) flash(r.flash, 3500);
        steps.splice(i, 1, ...r.steps);
        continue;
      }
      // 担当 viva：「ガチンコ・ジャッジで勝った数だけ、相手の〜を1体選ぶ」：勝った数だけ同じ手順に分ける（1回ずつ選ぶ。同じものをまた選べる。src/fx/viva.js）
      if (x.vivaRep) {
        const r = vivaRepSteps(x, perCount(x.vivaRep, live.current, f.src != null ? f.src : x.src), { vs: !!vs, opp: oppSnapRef.current });
        if (r.msg) change(`効果：${r.msg}`, () => {});
        if (r.flash) flash(r.flash, 3500);
        steps.splice(i, 1, ...r.steps);
        continue;
      }
      // 盤面で決まる数・条件（手札の枚数以下のコスト、こうして捨てたカード1枚につき など）をいま決める
      if ((x.f && x.f.qa7Atk) /* 担当 qa7 */ || (x.f && x.f.dynMax) || x.dynN || x.dynSum || x.onlyMoved || x.wasU || x.exBattleName || (x.f && x.f.srcCiv) || (x.k === "modes" && x.alt) || x.k === "plpick" || (x.f && x.f.dyn) || x.dynPow) {
        const y = resolveDyn(x, f);
        if (!y) {
          steps[i] = { ...x, skipped: true };
          i++;
          continue;
        }
        steps[i] = y;
        continue;
      }
      // 相手の「相手がクリーチャーを選ぶ時、かわりに自分が選ぶ」（表向きのG城 ジ・オリジナル：oc）：相手のクリーチャーを選ぶ効果は、相手の画面で相手が選ぶ
      if (x.k === "oact" && x.who === "me" && x.zone === "battle" && vs && oppSnapRef.current && oppSnapRef.current.oc && !x.look && !x.fighter && !x.keep && x.to !== "battle" && !x.special && x.to !== "none") {
        const lc = f.lastCost != null && !isNaN(f.lastCost) ? f.lastCost : null;
        const f2 = x.sameCost && lc != null ? { ...x.f, min: lc, max: lc } : x.maxLast && lc != null ? { ...x.f, max: lc } : x.f;
        steps[i] = { ...x, who: "opp", f: f2, text: `${x.text}（相手の効果で、かわりに相手が選ぶ）` };
        flash("相手の「相手がクリーチャーを選ぶ時、かわりに自分が選ぶ」で、相手が選びます", 3500);
        continue;
      }
      // 効果の中で選んだツインパクトの面を使う（メクレイドなどで両方の面が条件に合うとき）：呪文の面・進化元を選ぶ手順は、この効果の中で続けて処理する
      // （そのあとで見ているカードの残りを動かす）。クリーチャーの面の「出た時」は待機に入れる（残りを動かしたあとで処理）
      if (x.k === "self" && x.to === "cast" && x.auto && x.byFx && live.current.cards[x.src]) {
        const r = useTrigger(x.src, x.spellSide, x.side, true).map((y) => ({ ...y, src: y.src != null ? y.src : x.src }));
        if (x.spellSide || (r[0] && (r[0].k === "modes" || (r[0].k === "self" && r[0].to === "battle")))) steps.splice(i + 1, 0, ...r);
        else if (live.current.z.battle.includes(x.src)) wait.push(...flatEffs([effFor(x.src, "creature")].filter(Boolean)));
        i++;
        continue;
      }
      // 担当 murdan：選んだ相手のカード（墓地・バトルゾーン）の「出た時」の能力を使う／そのカードを相手の山札の下へ（マーダン＝ロウ・アイングダン）
      if ((x.k === "useetb" || x.k === "movedto") && x.opp) {
        const r = murdanStep(x, fxRef.current, { oppCard, usableCip, by: f.name || "" });
        if (r.kind === "borrow") {
          steps[i] = { ...r.step, src: f.src };
          break;
        }
        if (r.kind === "send") {
          vsOact(r.msg, f.name || "", r.idx);
          change(`効果：${r.msg.text}`, () => {});
        } else if (r.why) flash(r.why, 3500);
        steps[i] = { ...x, skipped: true };
        i++;
        continue;
      }
      if (!isAuto(x)) break;
      if (x.k === "note" && x.memo) {
        change(`メモ：${x.text}`, () => {});
        flash(x.text, 4000);
      }
      if (x.k === "opp" && vs) vsSend({ t: "req", by: f.name || "", text: x.text });
      if ((x.k === "opp" || (x.k === "oact" && x.who !== "me")) && !cpuMode) loopRef.current.oe = (loopRef.current.oe || 0) + 1; // 担当 loop2：対戦でも数える（保存したループと比べる） // 担当 marshal：一人回しで省いた相手への効果を数える（ループの「1周ごとに相手への効果」）
      if (x.k === "oact" && vs) vsOact(x, f.name || "");
      wait.push(...flatEffs(runStep(x).filter(Boolean)));
      if ((x.k === "fxc6" || x.k === "fxc7" || x.k === "fxc8") && fxRef.current && fxRef.current.ins6) (steps.splice(i + 1, 0, ...fxRef.current.ins6), (fxRef.current = { ...fxRef.current, ins6: null })); // 担当 c（5回目）：盤面で決まる続きの手順
      i++;
    }
    if (i < steps.length) return setF({ ...f, moved: fxRef.current.moved, movedN: fxRef.current.movedN, movedTo: fxRef.current.movedTo, memo: fxRef.current.memo, steps, i, sel: [], all: false, wait }); // memo：手順のあいだで覚えておく値（担当 a 12回目：卍夜の降凰祭のドルスザク）
    if (qa7LookLeft(steps, live.current)) change(`見ているカード${live.current.z.look.length}枚を山札の上に戻す（効果の終わり）`, qa7LookBack); // 担当 qa7：総合ルール401.5（キング・マニフェストの公式Q&A 2020.6.26）
    const mdNg = steps.find((y) => y.k === "md" && y.ok === false);
    const ifNg = steps.find((y) => y.k === "if" && y.ok === false);
    if (f.name && ifNg && !mdNg) flash(`《${f.name}》：条件「${ifNg.text}」を満たしていないので、その部分は飛ばしました`, 4000);
    else if (f.name && mdNg) flash(`《${f.name}》：マナドライブ（マナ${mdNg.n}枚以上で${mdNg.what}）の条件を満たしていないので、使えませんでした`, 4000);
    else if (f.name) flash(`《${f.name}》の効果を処理しました${live.current.z.look.length ? "（見ているカードの残りは手で戻してください）" : ""}`, 3500);
    nextWait(wait);
  };
  // マナドライブの条件を満たしていない効果（条件を満たさないと何もしないもの）
  const mdDead = (e) => {
    const m = e && e.steps && e.steps.find((y) => y.k === "md");
    return !!m && !mdOk(m) && e.steps.every((y) => y.k === "md" || y.mdg || y.k === "finish");
  };
  // 待機中の効果が、条件を満たしていないマナドライブだけになったら破棄する
  // （ほかの効果が残っている間は、それを先に処理すればマナが増えて使えるかもしれないので残す）
  const pruneMd = (wait) => {
    if (!wait.length || !wait.every(mdDead)) return wait;
    change(`効果を破棄：${wait.map((e) => `《${e.name}》`).join("")}（マナドライブの条件を満たしていない）`, () => {});
    flash(`${wait.map((e) => `《${e.name}》`).join("")}：マナドライブの条件を満たしていないので破棄しました`, 4000);
    return [];
  };
  const nextWait = (wait0) => {
    if (!trigAskRef.current) loopSnap(wait0); // 担当 loop：効果と効果のあいだの盤面とストックを覚える（長いループを見つける。S・トリガーの宣言待ちは区切りにしない）
    const wait = pruneMd(wait0);
    // 担当 loop：S・トリガーなどの宣言を待っている間は、待機中の効果（ストック）を勝手に始めない。宣言した S・トリガーを先に使う（宣言のあと trigQueue がまとめて並べ直す）
    if (wait.length && trigAskRef.current) return setF(waitOnly(wait));
    if (!wait.length) {
      setF(null);
      atkCheck();
      return turnDraw();
    }
    const take1 = (e) => { const [one, rest] = takeW(wait, e, ++keyRef.current); return advance({ ...one, i: 0, wait: rest }); }; // 担当 loop2：まとめた効果（×n）は1つ取り出して、残りは待機に
    if (wait.length === 1) return take1(wait[0]);
    // ルール：宣言したS・トリガーと、唱えている呪文の効果を先に処理してから、ほかの誘発した効果を処理する
    // 担当 strig：宣言したS・トリガー・G・ストライク・S・バックは、呪文もクリーチャーなども同じ組で「好きな順番で処理」（公式Q&A 45078・42951・47076）。
    // 前は呪文を先にすべて唱えてからクリーチャーを出していた。クリーチャーの「出た時」はこれまでどおり、宣言したものをすべて使ってから（Q&A 43801・45557）
    // 封印を外す（コマンドが出た時の状況起因処理：703.1「状況起因処理より前にその他の効果を処理することはできません」）は、それよりも先
    const pri = waitPri; // 担当 strig（src/strigOrder.js）
    const top = Math.max(...wait.map(pri));
    if (top > 0) {
      const grp = wait.filter((w) => pri(w) === top);
      // 呪文（宣言したS・トリガーを含む）が2つ以上あるときは、その中で処理する順を選ぶ。ほかの効果はそのあと
      if (grp.length > 1 && !sameFx(grp)) return setF({ ...waitOnly(wait), only: grp.map((w) => w.key), onlyDecl: top === 3 }); // 担当 strig：onlyDecl＝宣言したものから使う順を選ぶ
      return take1(grp[0]);
    }
    // 待機中の効果がすべて同じ（同じカードの同じ能力）なら、順番を選ぶ意味がないので、そのまま1つ目から処理する
    if (sameFx(wait)) return take1(wait[0]);
    setF(waitOnly(wait));
  };
  const sameFx = (l) => l.length > 1 && l.every((w) => stockKey(w) === stockKey(l[0]));
  // 待機中の効果を選んで処理する／破棄する
  const fxResolve = (key) => {
    const cur = fxRef.current;
    const e = cur.wait.find((w) => w.key === key);
    if (learnMe() && e && cur.wait.length > 1) recordFxOrder(myKey(), e.name, cur.wait.filter((w) => w !== e).map((w) => w.name));
    const [one, rest] = takeW(cur.wait, e, ++keyRef.current); // 担当 loop2
    advance({ ...one, i: 0, wait: rest });
  };
  const fxDiscard = (key) => {
    const cur = fxRef.current;
    const e = cur.wait.find((w) => w.key === key);
    const wait = takeW(cur.wait, e)[1]; // 担当 loop2：まとめた効果（×n）は1つだけ破棄
    change(`効果を破棄：《${e.name}》${stockN(e) > 1 ? `（残り×${stockN(e) - 1}）` : ""}`, () => {});
    if (cur.steps.length) setF({ ...cur, wait });
    else nextWait(wait);
  };
  // ins: いまの効果に差し込む手順（選んだモードなど）、effs: 新しく誘発した効果
  const fxNext = (ins = [], skip = false, effs = []) => {
    const cur = fxRef.current;
    const steps = cur.steps.slice();
    steps.splice(cur.i + 1, 0, ...ins);
    if (skip) steps[cur.i] = { ...steps[cur.i], skipped: true };
    advance({ ...cur, steps, i: cur.i + 1, opt: ins.length ? isOpt(steps.slice(cur.i + 1)) : cur.opt, wait: [...cur.wait, ...flatEffs(effs.filter(Boolean))] }, skip);
  };
  // ガチンコ・ジャッジの結果：見せたカードを山札の一番下へ。勝ったら「負けたら」の手順を、負けたら「勝ったら」の手順を飛ばす
  const gachiDone = (x, win, myId) => {
    const cur = fxRef.current;
    const s0 = live.current;
    const steps = cur.steps.map((y, j) => (j > cur.i && y.gg === (win ? x.gl : x.g) ? { ...y, skipped: true } : y));
    if (myId != null && s0.z.deck[0] === myId) change(`ガチンコ・ジャッジ：《${s0.cards[myId].n}》を見せて山札の一番下へ（${win ? "勝ち" : "負け"}）`, (s) => (s.z.deck = [...s.z.deck.slice(1), myId]));
    else change(`ガチンコ・ジャッジ：${win ? "勝ち" : "負け"}`, () => {});
    flash(`ガチンコ・ジャッジ：${win ? "勝ちました" : "負けました"}`, 2500);
    fxRef.current = { ...cur, steps, gmy: null };
    setVsGtop(null);
    if (win && opt.auto) { const gw = gachiWinC5(live.current, myId, allyOnceRef.current).map((d) => mkEff(d.src, d.name, d.steps, "gachiwin")); if (gw.length) queue(gw); } // 担当 c（4回目）：自分がガチンコ・ジャッジに勝った時（src/fx/c5.js）
    // 担当b（4回目）：「負けるか中止するまでガチンコ・ジャッジする」：勝ったら勝った数を足して、もう一度（src/fx/b5.js）
    if (x.oniW) fxRef.current = { ...fxRef.current, b5w: (fxRef.current.b5w || 0) + (win ? 1 : 0) }; // 担当 onikiri：刃鬼の決まった回数のガチンコ・ジャッジ（勝った数を数える）
    if (x.b5loop) {
      const r = gachiLoopB5(x, win, fxRef.current);
      if (r.again) flash(`ガチンコ・ジャッジ：${r.wins}回勝ちました。続けるか「ここで中止する」でやめてください`, 3000); // 担当 hunt6：ボタン名に合わせる
      if (r.again) return setF(r.cur);
      fxRef.current = r.cur;
    }
    fxNext();
  };
  // 効果で超次元ゾーンから出すドラグハート・サイキック：どちらの面で出すか（fx.faces[id]：選んだ面。なければ表。表が条件に合わず裏だけ合うなら裏）
  // 「コストN以下のドラグハート」などの条件は、出す面で見る（仮）
  const hyperFaceFits = (x, id, face, s0 = live.current) => {
    const c = s0.cards[id] && s0.cards[id].c;
    const f = face === "back" ? hyperBack(c) : c;
    return !!f && (!x.f || matchFilter(x.f, f));
  };
  const hyperFaceOf = (x, fx, id, s0 = live.current) => {
    if (zoneOf(s0, id) !== "hyper" || !hyperBack(s0.cards[id].c)) return null;
    if (fx && fx.faces && fx.faces[id]) return fx.faces[id];
    return !hyperFaceFits(x, id, "front", s0) && hyperFaceFits(x, id, "back", s0) ? "back" : "front";
  };
  // いまの手順を「する」で実行する（任意の手順・選ぶ手順）
  // 担当 atkorder：決まった選択で候補が選ぶ数以下なら、全部を自動で選んで進める（画面を描いたあとで）
  useEffect(() => {
    const m = mustAutoRef.current;
    mustAutoRef.current = null;
    if (!fx) return void mustDoneRef.current.clear();
    if (!m || mustDoneRef.current.has(m.key)) return;
    mustDoneRef.current.add(m.key);
    const t = setTimeout(() => {
      const f1 = fxRef.current;
      if (f1 && `${f1.key || f1.name}:${f1.i}` === m.key.split(":").slice(0, -1).join(":") && m.ids.every((id) => live.current.cards[id])) {
        flash(`選ぶ数より候補が少ないので、${m.ids.length}枚すべてを選びました`, 3000);
        fxDoRef.current && fxDoRef.current(m.ids);
      }
    }, 400);
    void t;
  });
  const fxDo = (ids, cnt, f0) => {
    const fx = f0 || fxRef.current;
    let x = fx.steps[fx.i];
    if (Array.isArray(ids) && fxRef.current) fxRef.current = { ...fxRef.current, movedN: ids.length }; // 「選ばれたカードの枚数以下のコスト」で使う
    if (x && x.k === "pick" && x.elseIfNone && Array.isArray(ids) && !ids.length) return fxNext([], true); // 担当b（2回目）：1枚も選ばなかった（条件に合わなかった）ら、続く「そうでなければ」を使う
    if (qa8Short(x, ids, fx.steps[fx.i + 1])) return flash(`${x.n}${/battle/.test(x.from) ? "体" : "枚"}そろわないので、この効果は使えません（「そうしたら」の続きも行いません）`, 3500), fxNext([], true); // 担当 qa8：「N体〜してもよい。そうしたら」は全部できる時だけ（ウェルカム・ヘルの公式Q&A）
    if (learnMe() && Array.isArray(ids) && ids.length && x && x.k === "pick") recordPick(myKey(), ids.map((id) => live.current.cards[id] && live.current.cards[id].n).filter(Boolean));
    if (x.k === "oact" && x.fighter && fxaOact(x, { ...fx, moved: (fxRef.current && fxRef.current.moved) || fx.moved }, ids, fxaApi(fx.src))) return fxNext(); // 選んだ自分のクリーチャー／相手のクリーチャー同士のバトル
    if (x.k === "pick" && (x.to === "sel" || x.to === "fight") && fxaPick(x, ids, fxaApi(fx.src))) return fxNext();
    if (x.k === "oact" && x.to === "battle" && ids && ids.length) {
      // 選んだ相手のクリーチャーとこのクリーチャーをバトルさせる：パワーの大きいほうが勝ち、負けたほうを破壊（同じなら両方）
      const s0 = live.current;
      const o = oppSnap && oppSnap.battle[ids[0]];
      const oc = o && o.n ? oppCard(o.n) : null;
      let op = o && o.p != null ? o.p : oc ? parseInt(String(oc.p || "0").replace(/[^\d]/g, ""), 10) || 0 : 0; // 担当 qa5：let
      const bs = boardStats(s0)[fx.src];
      const mp0 = bs ? bs.power : 0;
      const mp = mp0 - qa5CardMinus(oc) - qa6OppTeamMinus(oppSnap, oppCard, ids[0]); // 担当 qa5：バトルする時の相手のパワー-N／担当 qa6：相手の場のローズ・キャッスルなど
      op = op - qa5BattleMinus(s0, fx.src); // 担当 qa5
      if (!s0.z.battle.includes(fx.src)) {
        flash("このクリーチャーがバトルゾーンにないので、バトルしません", 3000);
        return fxNext();
      }
      const oppLose = mp >= op;
      const meLose = op >= mp;
      change(`バトル：《${s0.cards[fx.src].n}》（${mp}）と相手の《${(o && o.n) || "クリーチャー"}》（${op}）${oppLose && meLose ? "→ 相打ち" : oppLose ? "→ 勝ち" : "→ 負け"}`, (s) => {
        if (meLose) place(s, fx.src, "grave");
      });
      if (oppLose) vsOact({ ...x, to: "grave", text: `バトルに負けた《${(o && o.n) || "クリーチャー"}》を破壊` }, fx.name || "", ids);
      qa6AfterFight(fx.src, meLose, oppLose, oc, ids[0], fx.name || ""); // 担当 qa6：「このターン」の-N を残す（ジャリ）
      return fxNext();
    }
    if (x.k === "pick" && x.forOpp) {
      if (x.keep) { const z0 = live.current.z[x.from] || []; ids = z0.filter((id) => !ids.includes(id) && (x.from !== "battle" || live.current.cards[id].up !== false) && matchFilter(x.f || {}, live.current.cards[id].c, x.from)); } // 担当 hunt3：選んだものを残し、ほかを動かす
      applyAct(ids, x.from, x, `相手の《${fx.name || "カード"}》`);
      return fxNext();
    }
    if (x.k === "oact") {
      if (vs && oppSnap && Array.isArray(ids) && fxRef.current) fxRef.current = { ...fxRef.current, oNames: ids.map((i) => (oppSnap[x.zone] || [])[i]).map((o) => (o && typeof o === "object" ? o.n : o) || null) };
      if (vs && oppSnap && Array.isArray(ids) && ids.length && fxRef.current && !x.look && (x.murdan || (fx.steps[fx.i + 1] && fx.steps[fx.i + 1].k === "useetb" && fx.steps[fx.i + 1].opp))) fxRef.current = murdanRemember(fxRef.current, x, ids, fxRef.current.oNames || []); // 担当 murdan：選んだ相手のカードを覚える（続く「出た時の能力を使う」「山札の下に置く」で使う） // 担当b（3回目）：選んだ相手のカードの名前（「選んだクリーチャーのコストと同じ枚数」で使う）
      vsOact(x, fx.name || "", ids);
      // 捨てさせたカードのコストを覚えておく（「同じコストの相手のクリーチャー」用）
      if (x.look && vsPeekRef.current && ids.length) {
        const nm = vsPeekRef.current[ids[0]];
        const cd = nm && oppCard(nm);
        if (cd) fxRef.current = { ...fxRef.current, lastCost: parseInt(cd.k, 10) };
      }
      return fxNext();
    }
    if (x.k === "pick" && (x.to === "tap" || x.to === "untap")) {
      change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}を${x.to === "tap" ? "タップ" : "アンタップ"}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: x.to === "tap", ...(x.frz ? { frz: true } : {}) })));
      fxRef.current = { ...fxRef.current, moved: ids }; // ランチャーE：タップした数を続く文で使う
      return fxNext();
    }
    if (x.k === "pick" && x.to === "cast") {
      // 選んだカードをコストを支払わずに使う（呪文は唱えて効果を処理、クリーチャーなどは出して「出た時」を処理）
      // 「呪文を唱える」で選んだツインパクトは、どちらの面かを聞かずに呪文側を唱える（担当 a 11回目）
      const spPick = !!(x.f && x.f.type === "呪文");
      const ins = ids.flatMap((id) => {
        // メクレイドなど（f.face）：ツインパクトは条件に合う面だけ使える。両方合えば選ぶ、片方だけならその面を使う
        const c1 = live.current.cards[id].c;
        const hits = x.f && x.f.face && !spPick && ((c1._sw || c1).b || []).length ? faceHits(x.f, c1) : null;
        // 各文明1枚ずつ（輪廻虹災）：ツインパクトは実行する面の文明だけを見る。ほかのカードと文明が重ならない面だけ使える（公式Q&A 2026.9.18）
        if (hits && x.difCiv) {
          const L = ids.map((y) => difCivFaces(live.current.cards[y].c, civsOf, (i) => faceHits(x.f, live.current.cards[y].c).includes(i)));
          const okF = difCivFaceOf(L, ids.indexOf(id));
          if (okF.length) hits.splice(0, hits.length, ...hits.filter((i) => okF.includes(i)));
          const asg = qa5DifCivAssign(L.map((l, k) => l.filter((f) => difCivFaceOf(L, k).includes(f.i)))); // 担当 qa5：面の選び方で文明が重なりうるときは、重ならないように面を決める（仮）
          if (asg && hits.includes(asg[ids.indexOf(id)])) hits.splice(0, hits.length, asg[ids.indexOf(id)]);
        }
        let spS = spPick || undefined;
        let sd;
        if (hits && hits.length === 1) {
          const base = c1._sw || c1;
          if (bothSpells(base)) sd = hits[0];
          else spS = /呪文/.test((hits[0] ? base.b[0] : base).t || "");
        }
        const r = useTrigger(id, spS, sd, true).map((y) => ({ ...y, src: id }));
        // 呪文は唱えた手順を、ツインパクトは面を選ぶ手順を、進化クリーチャーは進化元を選んで出す手順を残す（ほかのクリーチャーの「出た時」は下の effs で待機に入れる）
        return spS || isSpell(live.current.cards[id].c) || (r[0] && (r[0].k === "modes" || (r[0].k === "self" && r[0].to === "battle"))) ? r : [];
      });
      {
        // 「それを唱えた後、墓地のかわりに〜」で使う：すぐ後の spellto に、唱えたカードを書いておく（唱えた呪文の中でまた唱えても混ざらない）
        const cur = fxRef.current;
        const j = cur.steps.findIndex((y, k) => k > cur.i && y.k === "spellto" && y.target === "it" && !y.ids);
        // 「こうして呪文を唱えたなら」も、唱えた呪文の効果で動いたカードではなく、唱えたカードで調べる
        const ji = cur.steps.findIndex((y, k) => k > cur.i && (j < 0 || k < j) && y.k === "if" && y.c && y.c.movedW && !y.ids);
        fxRef.current = { ...cur, moved: ids, steps: cur.steps.map((y, k) => (k === j || k === ji ? { ...y, ids } : y)) };
      }
      const effs = ids.filter((id) => !isSpell(live.current.cards[id].c) && live.current.z.battle.includes(id)).map((id) => effFor(id, "creature")).filter(Boolean);
      // 見ているカードから使ったとき（メクレイド・ガチャンコなど）：残りのカードは、使ったカードの処理（呪文の効果・面の選択・進化）が終わるまで置いておく
      // （その間の山札を見る・引く効果で混ざらないように、見ているカードから外す。処理のあとの unhold で戻し、続く「残りを〜」で動かす）
      const holdIds = x.from === "look" && ins.length ? live.current.z.look.filter((id) => !ids.includes(id)) : [];
      if (holdIds.length) {
        change(`効果：見ているカードの残り${holdIds.length}枚は、使ったカードの処理が終わるまで置いておく`, (s) => {
          s.lookHold = [...(s.lookHold || []), { ids: holdIds, from: s.lookFrom || "deck", rv: s.reveal || null, up: s.lookUp }];
          s.z.look = s.z.look.filter((id) => !holdIds.includes(id));
          if (!s.z.look.length) s.lookFrom = null;
        });
        return fxNext([...ins, { k: "unhold", src: fx.src }], false, spPick ? [] : effs);
      }
      return fxNext(ins, false, spPick ? [] : effs);
    }
    if (x.k === "pick" && x.to === "keep" && (x.from === "hand" || x.from === "mana")) {
      // 担当 c（2回目）：選んだ手札（マナ）を残し、残りをすべて rest（墓地）へ（暴走機 “F-亞”・エクス・リボルバー・ドラゴン など）
      const s0 = live.current;
      const rest = s0.z[x.from].filter((id) => !ids.includes(id));
      const hd = x.from === "hand";
      if (rest.length) change(`効果：${hd ? "手札" : "マナゾーンのカード"}を${ids.length}枚残し、残り${rest.length}枚を${hd && x.rest === "grave" ? "捨てる" : ZN[x.rest || "grave"] + "へ"}`, (s) => rest.forEach((id) => place(s, id, x.rest || "grave")));
      fxRef.current = { ...fxRef.current, moved: rest };
      return fxNext([], false, hd && x.rest === "grave" && opt.auto && rest.length ? discardTrig(rest) : []);
    }
    if (x.k === "pick" && x.to === "keep") {
      // 選んだクリーチャーを残し、残りの自分のクリーチャーを rest（マナゾーン）へ
      const s0 = live.current;
      const rest = (x.from === "shield" ? s0.z.shield : s0.z.battle).filter((id) => !ids.includes(id) && (x.from === "shield" || s0.cards[id].up !== false) && (!x.only || x.only.includes(id)) && matchFilter(x.f || {}, s0.cards[id].c, x.from === "shield" ? "shield" : "battle"));
      if (rest.length && x.from === "shield") change(`効果：シールドを${ids.length}つ残し、残り${rest.length}つを${ZN[x.rest || "mana"]}へ`, (s) => rest.forEach((id) => place(s, id, x.rest || "mana")));
      else if (rest.length) change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}を残し、${rest.map((id) => `《${s0.cards[id].n}》`).join("")}を${ZN[x.rest || "mana"]}へ`, (s) => rest.forEach((id) => place(s, id, x.rest || "mana")));
      fxRef.current = { ...fxRef.current, moved: rest };
      return fxNext();
    }
    if (x.k === "pick" && x.to === "mark") {
      change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}はこのターン、相手プレイヤーを攻撃できる`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], [x.mark || "shuu"]: s.turn })));
      fxRef.current = { ...fxRef.current, moved: ids };
      return fxNext();
    }
    if (x.k === "pick" && x.to === "crossme") {
      // 担当b（2回目）：選んだ自分のクロスギア（ウエポン）を、このクリーチャーにクロスする（装備する）
      if (ids.length && st.z.battle.includes(fx.src)) {
        change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}を《${st.cards[fx.src].n}》にクロスする`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], cross: fx.src })));
        fxRef.current = { ...fxRef.current, moved: ids };
      }
      return fxNext();
    }
    if (x.k === "pick" && x.to === "auraon") {
      // オーラ：選んだオーラを、このクリーチャー（x.src：オーラが付いているクリーチャー）に付ける
      const host = x.src;
      if (ids.length && live.current.z.battle.includes(host)) {
        const effs = auraAttach(ids, host, `効果：${ids.map((id) => `《${live.current.cards[id].n}》`).join("")}を《${live.current.cards[host].n}》に付ける`);
        fxRef.current = { ...fxRef.current, moved: ids };
        return fxNext([], false, effs);
      }
      return fxNext();
    }
    if (x.k === "pick" && x.to === "hyperon") {
      change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}のハイパーモードを解放`, (s) => ids.forEach((id) => hyperOn(s, id)));
      return fxNext();
    }
    if (x.k === "pick" && x.to === "reveal") {
      // 担当b：手札のカードを見せる（動かさない。続く「見せたカード1枚につき」で使う）
      change(`効果：手札の${ids.map((id) => `《${st.cards[id].n}》`).join("")}を見せた`, () => {});
      fxRef.current = { ...fxRef.current, moved: ids };
      return fxNext();
    }
    if (x.k === "pick" && x.to === "view") {
      change(`効果：シールド${ids.length}つを見た`, () => {});
      fxRef.current = { ...fxRef.current, moved: ids }; // 続く「そのシールドに含まれるカードを〜」で使う
      if (cpuMode) return fxNext();
      return setSeeView({ ids });
    }
    if (x.k === "pick" && x.to === "flipup") {
      change(`効果：裏向きの${x.from === "shield" ? "シールド" : "マナ"}${ids.length}枚を表向きにする${x.from === "shield" ? `（${ids.map((id) => `《${st.cards[id].n}》`).join("")}）` : ""}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], up: true })));
      fxRef.current = { ...fxRef.current, moved: ids };
      return fxNext();
    }
    if (x.k === "pick" && x.to === "fliptoggle") {
      change(`効果：シールドの${ids.map((id) => `《${st.cards[id].n}》`).join("")}を${ids.every((id) => st.cards[id].up) ? "裏向き" : "表向き"}にする`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], up: !s.cards[id].up })));
      return fxNext();
    }
    if (x.k === "pick" && x.to === "flip") {
      change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}を裏向きにする`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false })));
      fxRef.current = { ...fxRef.current, moved: ids };
      return fxNext();
    }
    if (x.k === "pick" && x.to === "under") {
      const host = x.hostMoved ? (((fxRef.current && fxRef.current.moved) || fx.moved || []).find((y) => st.z.battle.includes(y)) ?? null) : x.host === "self" ? fx.src : null; // 担当 a（11回目）：hostMoved＝選んだクリーチャーの下
      if (host && st.cards[host]) {
        change(`効果：${ids.map((id) => `《${st.cards[id].n}》`).join("")}を${ZN[x.from]}から《${st.cards[host].n}》の下へ`, (s) => ids.forEach((id) => tuckInto(s, id, host)));
        fxRef.current = { ...fxRef.current, moved: ids };
      }
      return fxNext();
    }
    if (x.k === "pick") {
      if (x.alt && fx.dest && fx.dest !== x.to) x = { ...x, to: fx.dest, tap: fx.dest === "mana" ? x.tap : false };
      // 何枚かまとめて出すうちに進化クリーチャーがあれば（メラベンチャー・ザ・ジョニーで手札のジョニーを出すなど）、1枚ずつ進化元を選んで出す
      if (x.to === "battle" && ids.length > 1 && !fx.evoDone && !x.evoOnSrc) {
        const ev1 = ids.find((id) => evoInfo(st.cards[id].c));
        if (ev1 != null) {
          fxRef.current = { ...fxRef.current, mAll: (fxRef.current && fxRef.current.mAll) || ids, mRest: ids.filter((i) => i !== ev1) };
          if (evoAsk({ id: ev1, kind: "fx" })) return;
          fxRef.current = { ...fxRef.current, mRest: null };
        }
      }
      if (x.to === "battle" && ids.length === 1 && !fx.evoDone && !x.evoOnSrc && evoAsk({ id: ids[0], kind: "fx" })) return;
      // 担当 e：このタマシードの上に置く（ウルの天宝）
      const ev = x.evoOnSrc && ids.length === 1 && st.z.battle.includes(fx.src) ? [fx.src] : x.to === "battle" && fx.evo && fx.evo.length ? fx.evo : null;
      if (fx.evo) fxRef.current = { ...fxRef.current, evo: null, evoDone: false };
      if (x.from === "shield" && (x.brk || x.to === "hand")) markGrant(ids); // ～そして覚醒へ…～などで与えられるS・トリガーは、ブレイクする（手札に加える）前に調べる
      const backIds = x.to === "battle" ? ids.filter((id) => hyperFaceOf(x, fx, id) === "back") : [];
      const fzO = (x.from2 || x.from3) && ids.length && ids.every((id) => zoneOf(st, id) === zoneOf(st, ids[0])) ? zoneOf(st, ids[0]) || x.from : x.from; // 担当 onikiri：いくつかのゾーンから選ぶときは、選んだカードのゾーン
      change(`効果：${ids.length === 1 ? `《${st.cards[ids[0]].n}》` : `${ids.length}枚`}を${ZN[fzO]}から${toLabel(x)}へ${backIds.length ? `（${backIds.map((id) => `《${(hyperBack(st.cards[id].c) || {}).n}》`).join("")}の面で）` : ""}`, (s) => {
        (x.shuf ? [...ids].sort(() => Math.random() - 0.5) : x.to === "deck" && !x.bottom ? [...ids].reverse() : ids).forEach((id) => place(s, id, x.to, { tap: x.tap, bottom: x.bottom, faceUp: x.up, back: backIds, ...(x.upOnly && x.from === "shield" ? { upTop: true } : {}) /* 担当 qa7 */ }));
        if (ev) stackEvo(s, ids[0], ev);
        // 終極宣言：このターン、相手プレイヤーを攻撃できる
        if (x.mark) ids.forEach((id) => s.z.battle.includes(id) && (s.cards[id] = { ...s.cards[id], [x.mark]: s.turn }));
      });
      // 残りのカード（まとめて出すうちの、進化クリーチャーのあと）を続けて出す
      const mRest = fxRef.current && fxRef.current.mRest;
      if (mRest && mRest.length) {
        fxRef.current = { ...fxRef.current, mRest: null, evo: null, evoDone: false };
        setTimeout(() => fxDoRef.current && fxDoRef.current(mRest.filter((i) => live.current.cards[i] && zoneOf(live.current, i) === x.from), undefined, { ...fxRef.current, evoDone: false }), 60);
        return;
      }
      const allIds = (fxRef.current && fxRef.current.mAll) || ids;
      if (fxRef.current && fxRef.current.mAll) fxRef.current = { ...fxRef.current, mAll: null };
      ids = allIds.filter((i) => live.current.cards[i]);
      // 動かしたカードを覚えておく（続く「そのカードの『出た時』の能力を使う」で使う）。置いた先ごとにも覚える（「こうして火のカードをマナゾーンに置いたら」で使う）
      fxRef.current = { ...fxRef.current, moved: ids, movedTo: { ...((fxRef.current && fxRef.current.movedTo) || {}), [x.to]: ids } };
      // バトルゾーンに出したクリーチャーの「出た時」は待機に入れる。手札から捨てたときは「捨てた時」も
      return fxNext([], false, x.to === "battle" && !x.noEtb ? ids.map((id) => effFor(id, isSpell(st.cards[id].c) ? "spell" : "creature")).filter(Boolean) : x.from === "hand" && x.to === "grave" && opt.auto ? discardTrig(ids) : x.brk && x.from === "shield" && opt.auto ? [...brokenEffs(ids), ...(x.to === "hand" ? sbackEffs(ids) : [])] : x.from === "shield" && x.to === "hand" && opt.auto ? shHandEffs(ids, noTrigNext(fx)) : []);
    }
    if (x.k === "self") {
      const id = x.src;
      if (x.to === "cast" && x.sb) {
        // ステイ・バースト：呪文側を唱えたことを記録に残し（相手の「呪文を唱えた時」にも見える）、唱えた数に数え、「呪文を唱えた時」を待機に入れる
        const sf = spellFaceOf(st.cards[id].c);
        change(`《${(sf && sf.n) || st.cards[id].n}》をステイ・バーストで唱える（バトルゾーンに置いたまま）`, (s) => (s.castT = { t: s.turn, n: (s.castT && s.castT.t === s.turn ? s.castT.n : 0) + 1 }));
        setTimeout(() => castWatch(id), 0);
      }
      if (x.to === "cast") return fxNext(x.stay ? stepsFor(id, "spell") : useTrigger(id, x.spellSide, x.side, x.byFx));
      const from = zoneOf(st, id);
      if (x.to === "battle" && from !== "battle" && !x.noEtb && !fx.evoDone && evoAsk({ id, kind: "fx" })) return;
      const ev = x.to === "battle" && fx.evo && fx.evo.length ? fx.evo : null;
      if (fx.evo) fxRef.current = { ...fxRef.current, evo: null, evoDone: false };
      if (from || parentOf(st, id))
        change(x.sum && x.to === "battle" ? `効果：《${st.cards[id].n}》をコストを支払わずに召喚${evoText(ev)}` /* 担当 twin */ : `効果：《${st.cards[id].n}》を${toLabel(x)}へ${evoText(ev)}`, (s) => {
          place(s, id, x.to, { bottom: x.bottom, tap: x.tap, ...(x.sum && x.to === "battle" ? { summon: true } : {}), ...(x.upOnly && x.from === "shield" ? { upTop: true } : {}) /* 担当 qa7 */ });
          if (ev) stackEvo(s, id, ev);
        });
      return fxNext([], false, x.to === "battle" && from !== "battle" && !x.noEtb ? [effFor(id, "creature")].filter(Boolean) : []);
    }
    fxNext([], false, runStep({ ...x, may: false, n: cnt || x.n }));
  };
  fxDoRef.current = fxDo;
  // 相手の攻撃に宣言できること（ブロック・ニンジャ・ストライク・効果の処理）が何もなければ、自動で攻撃を受ける（バトルも自動）
  vsTakeRef.current = vsTake;
  // 置いておいた見ているカードの残りが、効果の中止などで戻されないまま効果が終わったら、見ているカードに戻す（手で戻せるように）
  const holdLeft = !fx && (st.lookHold || []).length ? 1 : 0;
  useEffect(() => {
    if (!holdLeft) return;
    const t = setTimeout(() => {
      if (fxRef.current || pendRef.current.length || !(live.current.lookHold || []).length) return;
      change("見ているカードの残りを戻す（効果の処理が途中で終わったため）", (s) => {
        while ((s.lookHold || []).length) unholdLook(s);
      });
    }, 300);
    return () => clearTimeout(t);
  }, [holdLeft]);
  const takeKey = vs && st.oppAtk && st.oppAtk.vs && !st.oppAtk.blocked && !fx ? 1 : 0;
  useEffect(() => {
    if (!takeKey) return;
    const a = live.current.oppAtk;
    const t = setTimeout(() => {
      const s0 = live.current;
      if (s0.oppAtk !== a || !a || a.blocked || fxRef.current || pendRef.current.length) return;
      const canBlk = s0.z.battle.some((id) => s0.cards[id].up && !s0.cards[id].tap && isCreature(s0.cards[id].c) && kwsOf(id, s0).has("ブロッカー"));
      const canNinja = s0.z.hand.some((h) => attackAbilities(s0.cards[h].c).some((x) => (x.k === "ninja" && ninjaOk(s0, x)) || ((x.k === "nchange" || x.k === "ninjaK") && nSwapIds(s0, x.n).length && !ninjaWhyOf(s0, x)))); // 担当 a20
      if (canBlk || canNinja) return;
      flash("宣言できるものがないので、自動で攻撃を受けました", 3000);
      if (vsTakeRef.current) vsTakeRef.current();
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [takeKey, st.oppAtk]);
  // 効果で相手の手札を見るとき：相手に手札の一覧を送ってもらう
  const peekKey = fx && fx.steps && fx.steps[fx.i] && fx.steps[fx.i].k === "oact" && fx.steps[fx.i].look && vs ? `${fx.key || fx.name}:${fx.i}` : "";
  useEffect(() => {
    vsPeekRef.current = null;
    setVsPeek(null);
    if (peekKey) vsSend({ t: "peek", by: (fx && fx.name) || "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peekKey]);
  // 「相手のターンのはじめに」の効果がすべて終わったら、相手に知らせる（相手のドローはそのあと）
  useEffect(() => {
    if (!osDoneRef.current || fxRef.current || pendRef.current.length || trigAskRef.current) return;
    osDoneRef.current = false;
    vsSend({ t: "osdone" });
  });
  // 担当b（3回目）：「ターンの残りをとばす」（自分の効果・相手の効果）。処理中・待機中の効果と攻撃の結果待ちが終わったら、
  // ターンの終わりの効果を使わずにターンを終える（対戦では相手にターンを渡す）
  useEffect(() => {
    if (!skipRestRef.current) return;
    const s0 = live.current;
    if (vs && vsTurnRef.current !== "me") return;
    if (fxRef.current || pendRef.current.length || trigAskRef.current || vsWaitRef.current || s0.z.look.length || coin) return;
    skipRestRef.current = false;
    if (s0.ended) return;
    change(`${s0.turn}ターン目の残りをとばす（ターンの終わりの効果は起きない）`, (s) => {
      s.ended = true;
      s.drawT = 0;
      s.later = (s.later || []).filter((r) => r.t > s.turn);
      s.tmp = expireTmp(s.tmp, "end");
      s.atk = null;
      s.kiri = null;
    });
    flash("ターンの残りをとばしました（ターンの終わりの効果は起きません）", 4000);
    passTurn();
  });
  // ターンの終わりの効果（処理待ちを含む）がすべて終わったら、相手にターンを渡す
  useEffect(() => {
    if (!passAfterRef.current) return;
    const s0 = live.current;
    if (!s0.ended) return void (passAfterRef.current = false); // 巻き戻した
    if (fxRef.current || pendRef.current.length || trigAskRef.current || s0.z.look.length || coin) return;
    passAfterRef.current = false;
    passTurn();
  });
  // ターンの自動開始：処理中の効果・攻撃・コインなどがなくなったら、次のターンへ進む
  useEffect(() => {
    if (!autoRef.current) return;
    const s0 = live.current;
    if (vs && (vsTurn !== "me" || vsPhase !== "game")) return;
    if (fxRef.current || pendRef.current.length || trigAskRef.current || s0.atk || s0.oppAtk || s0.z.look.length || coin || vsResult) return;
    if (!(s0.turn === 0 || s0.ended)) {
      autoRef.current = false;
      return;
    }
    autoRef.current = false;
    nextTurn();
  });
  // 見ているカードを、選んだ順（index 0 がいちばん上）で山札の上／下へ
  const returnOrdered = (ids, bottom, label) => {
    const look = live.current.z.look;
    const order = [...ids.filter((id) => look.includes(id)), ...look.filter((id) => !ids.includes(id))];
    const src = live.current.lookFrom || "deck";
    change(`${label}${order.length}枚を${ZN[src]}の${bottom ? "下" : "上"}へ${ids.length ? "（選んだ順）" : ""}`, (s) => {
      s.z.look = [];
      order.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
      s.z[src] = bottom ? [...s.z[src], ...order] : [...order, ...s.z[src]];
      s.lookFrom = null;
    });
    setLookOrd([]);
  };
  const fxOrder = (x, ids) => {
    returnOrdered(ids, x.bottom, "効果：残り");
    fxNext();
  };
  // 処理中の効果をやめる（残りは手で処理する）。待機中の効果は残す
  const fxStop = () => {
    const cur = fxRef.current;
    const fin = cur.steps.slice(cur.i).find((y) => y.k === "finish");
    if (fin) runStep(fin);
    if (cur.opt && cur.name) change(`効果を破棄：《${cur.name}》`, () => {});
    nextWait(cur.wait);
  };
  // 盤面のカードに「処理中」「待機n」の印を付ける
  const fxTag = (id) => {
    if (!fx) return null;
    if (fx.steps.length && fx.src === id) return "処理中";
    const i = fx.wait.findIndex((e) => e.src === id);
    return i >= 0 ? `待機${i + 1}` : null;
  };
  // 禁断解放・禁断爆発・零龍卍誕した時の効果
  const kaihouEff = (id) => effFor(id, "kaihou");
  kaihouEffRef.current = kaihouEff;
  // 零龍星雲の儀：《滅亡の起源 零無》にリンクしてもよい。そうしたら、儀の効果（「そうしたら、」の続き）
  const ritEff = (g) => {
    const c = live.current.cards[g];
    if (!c || !live.current.z.battle.includes(g)) return null;
    const l = cleanText(c.c.e || "").split("\n").find((x) => /零無》?にリンクしてもよい/.test(x)) || "";
    const m = l.match(/リンクしてもよい。そうしたら、(.*)$/);
    const after = m ? parseBody(m[1]) : [];
    return mkEff(g, c.n, [{ k: "zlink", src: g, may: true }, ...after.map((x) => ({ ...x, ifPrev: true }))], "zlink");
  };
  ritEffRef.current = ritEff;
  // 儀を零無にリンクする（零無の下に重ねる）。4枚目をリンクしたら零龍卍誕：零無を《零龍》に裏返す
  const zlinkDo = (g) => {
    const s0 = live.current;
    const zm = s0.z.battle.find((id) => s0.cards[id].zm);
    if (!zm || !s0.z.battle.includes(g)) return flash("リンクする《滅亡の起源 零無》がバトルゾーンにありません", 3000), false;
    const zc = s0.cards[zm];
    const linked = (zc.under || []).filter((u) => s0.cards[u] && /零龍星雲/.test(s0.cards[u].c.t || "")).length + 1;
    const bk = linked >= 4 ? backFace(zc.c) : null;
    change(`《${s0.cards[g].n}》を《${zc.n}》にリンク（${linked}／4）${bk ? `・零龍卍誕：《${bk.n}》` : ""}`, (s) => {
      s.z.battle = s.z.battle.filter((b) => b !== g);
      s.cards[g] = { ...s.cards[g], tap: false };
      s.cards[zm] = { ...s.cards[zm], under: [...(s.cards[zm].under || []), g], ...(bk ? { n: bk.n, c: bk, flipFrom: { n: zc.n, c: zc.c }, zm: 0 } : {}) };
    });
    if (linked >= 4 && !bk) flash("4枚リンクしました。《零龍》の面が見つからないので、手で裏返してください", 4000);
    if (bk) {
      flash(`零龍卍誕！《${bk.n}》`, 3500);
      if (opt.auto) setTimeout(() => queue([kaihouEff(zm)].filter(Boolean)), 0);
    }
    return true;
  };
  const trigEff = (id) => mkEff(id, live.current.cards[id].n, [{ k: "strig", src: id, name: live.current.cards[id].n }], "strig");
  // シールドから手札に来たカードのG・ストライク
  const gsEff = (id) => mkEff(id, live.current.cards[id].n, [{ k: "gstrike", src: id }, ...(opt.auto ? [...gsA18(live.current.cards[id].c, true).flatMap((a) => a.steps.map((y) => ({ ...y, src: id }))), ...live.current.z.battle.filter((b) => live.current.cards[b].up !== false && live.current.cards[b].c && !(live.current.cards[b].seal || []).length).flatMap((b) => gsA18(live.current.cards[b].c, false).flatMap((a) => a.steps.map((y) => ({ ...y, src: b })))) ] : [])], "gstrike"); // 担当 a18：「G・ストライク」を使った時（src/fx/a18.js）
  // 「自分のシールドゾーンから手札に加える裁きの紋章すべてに「S・トリガー」を与える」など、場の能力で与えられるS・トリガー（ブレイクする前の盤面で調べる）
  const grantRef = useRef(new Set());
  const strigGrant = (s0, id) => {
    const c = s0.cards[id];
    if (!c || hasStrig(c.c)) return false;
    // 担当 e：自分にだけ「S・トリガー」を与える条件（宝魂剣と獄門盾の決断・理想と平和の決断）
    // 担当b（6回目）：「バトルゾーンに自分のドラゴンがあれば、このカードは「S・トリガー」を得る」・すべての墓地のカードの数（src/fx/b7.js）
    const sb7 = strigCondB7(c.c, parseIf);
    if (sb7) return ifOk(sb7.c, s0, { src: id }) !== false;
    const sc0 = selfStrigCond(c.c) || selfStrigCondC(c.c);
    if (sc0) {
      const pc = parseIf(sc0);
      return pc ? ifOk(pc, s0, { src: id }) !== false : true;
    }
    // 龍マナ武装N：マナゾーンにドラゴン・クリーチャーがN体以上あれば、シールドゾーンにあるこのクリーチャーに「S・トリガー」
    const rm = String(c.c.e || "").normalize("NFKC").match(/龍マナ武装(\d+)\s*[:：]\s*自分のマナゾーンに(.*?)ドラゴン・クリーチャーが\d+体以上あれば、自分のシールドゾーンにあるこのクリーチャーに「S・トリガー」を与える/);
    if (rm) return s0.z.mana.filter((m) => matchFilter(parseFilter(`${rm[2]}ドラゴン・クリーチャー`), s0.cards[m].c, "mana")).length >= +rm[1];
    // 担当 c：効果で一時的に与えられた「手札に加えるシールドカードすべてに「S・トリガー」」（光のシールドカード・コスト8以下など）
    if ((s0.tmp || []).some((t) => t.strigAll && (!t.sid || t.sid === id) && (!t.w || matchCond(parseCond(t.w), c.c)))) return true;
    const up = !!c.up;
    return s0.z.battle.some((b) => {
      const bc = s0.cards[b];
      if (!bc.up || !bc.c.e) return false;
      return cleanText(bc.c.e).split("\n").some((l) => {
        l = l.replace(/^[^:：]{1,12}[:：]/, "");
        let m = l.match(/自分のシールドゾーンから手札に加える(.+?)すべてに「S・トリガー」を与える/);
        if (m) return matchCond(parseCond(m[1]), c.c);
        // 「自分のシールドゾーンにあるコスト9以下の、呪文またはナイト・カードすべてに「S・トリガー」を与える」（～そして覚醒へ…～）
        m = l.match(/自分のシールドゾーンにある(.+?)すべてに「S・トリガー」を与える/);
        if (m && !/表向き|このカード|この呪文|このクリーチャー/.test(m[1])) return matchCond(parseCond(m[1]), c.c);
        if (/手札に加える自分の表向きのシールドカードすべてに「S・トリガー」を与える/.test(l)) {
          if (/^レインボーナス/.test(bc.c.e.split("\n").find((x) => x.includes("S・トリガー」を与える")) || "")) return up && s0.z.battle.some((o) => s0.cards[o].up && (s0.cards[o].c.c || []).length > 1 && isCreature(s0.cards[o].c));
          return up;
        }
        return false;
      });
    });
  };
  const markGrant = (ids) => {
    grantRef.current = new Set(ids.filter((id) => strigGrant(live.current, id)));
  };
  // シールドがブレイクされた：S・トリガー・G・ストライクは待機中の効果に混ぜず、その場で使うか宣言する（trigDecl）。ここでは何も待機に入れない
  const brokenEffs = (ids) => (trigDecl(ids, true, false), []);
  // ブレイクでなくても、効果でシールドを手札に加える時は S・トリガー・G・ストライク・S・バックを宣言できる（113.6・112.3a）。
  // 「その「S・トリガー」は使えない」と続く効果（noTrig）のときは S・バックだけ
  const shHandEffs = (ids, noTrig) => (trigDecl(ids, !noTrig, true), []);
  const noTrigNext = (f) => !!f && Array.isArray(f.steps) && f.steps.slice(f.i + 1, f.i + 3).some((y) => y && y.k === "note" && /S・トリガー.{0,3}使えない/.test(y.text || ""));
  // ブレイク（brk）・シールドから手札に加えた（sb：S・バック）カードの宣言。いくつかのブレイクが続いたら、まとめて1つの画面で選ぶ
  // 宣言したものは「宣言したS・トリガー」として、ほかの待機中の効果より先に使う（使って出た・唱えた結果の誘発は、ふつうに待機に入る）
  const setTrigAsk = (v) => {
    trigAskRef.current = v;
    setTrigAsk0(v);
  };
  const trigDecl = (ids, brk, sb) => {
    if (!opt.auto || !ids.length) return;
    const s0 = live.current;
    const inHand = (id) => s0.z.hand.includes(id) && s0.cards[id];
    const st1 = brk ? ids.filter((id) => inHand(id) && (hasStrig(s0.cards[id].c) || grantRef.current.has(id))) : [];
    const gs1 = brk ? ids.filter((id) => inHand(id) && hasGStrike(s0.cards[id].c)) : [];
    if (sb) ids.forEach((id) => sbGrpRef.current.set(id, ids));
    const sb1 = sb ? ids.filter((id) => inHand(id) && sbackCards(s0, id).length) : [];
    if (!st1.length && !gs1.length && !sb1.length) return;
    // CPU：S・トリガー・G・ストライクはすべて使う。S・バックは使える時だけ（使うカードは効果の画面で選ぶ）
    if (cpuMode) {
      if (st1.length) change(`S・トリガーを宣言：${st1.map((id) => `《${s0.cards[id].n}》`).join("")}`, () => {});
      return trigQueue([...declEffs(st1), ...gs1.map((id) => ({ ...gsEff(id), decl: true })), ...sb1.map((id) => ({ ...sbEff(id), decl: true }))]);
    }
    const cur = trigAskRef.current || { st: [], gs: [], sb: [], off: [] };
    const add = (a, b) => [...a, ...b.filter((id) => !a.includes(id))];
    setTrigAsk({ ...cur, st: add(cur.st, st1), gs: add(cur.gs, gs1), sb: add(cur.sb, sb1), off: [...cur.off, ...sb1.map((id) => "sb:" + id)] });
  };
  // 宣言したものを、待機中の効果より先に使う（待機の一覧だけが出ているときは、優先の順で始める）
  const trigQueue = (effs) => {
    const cur = fxRef.current;
    if (!effs.length) return void (cur && !cur.steps.length && cur.wait.length && !trigAskRef.current && nextWait(cur.wait)); // 担当 loop：何も宣言しなかったら、宣言を待って止めていたストックを続ける
    if (cur && !cur.steps.length) return nextWait([...cur.wait, ...effs]);
    queue(effs);
  };
  const trigDecide = () => {
    const a = trigAskRef.current;
    if (!a) return;
    setTrigAsk(null);
    const s0 = live.current;
    const on = (k, id) => !a.off.includes(k + ":" + id) && s0.z.hand.includes(id);
    const st1 = a.st.filter((id) => on("st", id));
    const gs1 = a.gs.filter((id) => on("gs", id));
    const sb1 = a.sb.filter((id) => on("sb", id));
    const nm = (l) => l.map((id) => `《${s0.cards[id].n}》`).join("");
    const parts = [st1.length && `S・トリガー${nm(st1)}`, gs1.length && `G・ストライク${nm(gs1)}`, sb1.length && `S・バック${nm(sb1)}`].filter(Boolean);
    change(parts.length ? `宣言：${parts.join("・")}` : "S・トリガーなどを使わない", () => {});
    trigQueue([...declEffs(st1), ...gs1.map((id) => ({ ...gsEff(id), decl: true })), ...sb1.map((id) => ({ ...sbEff(id), decl: true }))]);
    // 担当 loop2：宣言を待って止めていた効果の続き（宣言したものは、ふつうどおり待機に入っている）
    const h = fxRef.current;
    if (h && h.hold && !trigAskRef.current) { const { hold, ...f2 } = h; advance(f2, hold.skipIf); }
  };
  // 「自分が「S・トリガー」を持つカードを実行した時」（邪富 ヨンク＝ドラン）：バトルゾーンの自分のクリーチャーの能力を待機に入れる
  const strigUsed = (id) => {
    const s1 = live.current;
    if (!opt.auto || !s1.cards[id] || !s1.cards[id].c || !hasKwLine(s1.cards[id].c, "S・トリガー(?:・プラス)?")) return;
    const effs = s1.z.battle.filter((b) => b !== id && s1.cards[b].up && s1.cards[b].c).flatMap((b) => strigUseWatchers(s1.cards[b].c).map((w) => mkEff(b, s1.cards[b].n, w.steps.map((y) => ({ ...y, src: b })), "strigused", { id })));
    if (effs.length) setTimeout(() => queueRef.current && queueRef.current(effs), 0);
  };
  // 担当 strig：CPU が宣言したS・トリガーなどを使う順。①自分のクリーチャーもまきこむ「すべて」の除去呪文（パワー3000以下をすべて破壊など）を先に
  // （あとに出す自分のクリーチャーをまきこまない）②クリーチャー・タマシードなどを出す・G・ストライク・S・バック ③ほかの呪文（出したクリーチャーを数える・選べる呪文が効くように）
  const cpuDeclRank = (e) => cpuDeclRank0(e, e && e.decl && e.declSpell && live.current.cards[e.src] && live.current.cards[e.src].c && live.current.cards[e.src].c.e); // 担当 strig（src/strigOrder.js）
  // S・トリガーで使うと呪文として唱えるか
  const strigSpell = (id) => {
    const c = live.current.cards[id] && live.current.cards[id].c;
    if (!c) return false;
    return isSpell(c) || [c, ...(c.b || [])].some((f) => f.e && /呪文/.test(f.t || c.t || "") && parseFace(f.e, "spell").strig);
  };
  // 宣言したS・トリガーを、待機中の効果にする（担当 strig：呪文もクリーチャーなども、宣言したものの中で使う順を選ぶ。declSpell は表示と CPU の順番用）
  const declEffs = (ids) => ids.map((id) => ({ ...mkEff(id, live.current.cards[id].n, [{ k: "strig", src: id, name: live.current.cards[id].n, decl: true }], "strig"), decl: true, declSpell: strigSpell(id) }));
  // S・トリガーを使う：その面の種類で、唱えるか出すかを決める
  const isSpellIds = (ids) => ids.length > 0 && ids.every((id) => isSpell(live.current.cards[id].c));
  const useTrigger = (id, spellSide, side, byFx) => {
    // 両面とも呪文のツインパクト：先にどちら側を唱えるか選ぶ
    {
      const c0 = live.current.cards[id].c;
      if (bothSpells(c0._sw || c0) && side == null) {
        const [a, b] = faceNames(c0._sw || c0);
        return [{ k: "modes", n: 1, text: `《${live.current.cards[id].n}》のどちら側を唱えるか選んでください`, options: [0, 1].map((sd) => ({ text: `《${sd ? b : a}》を唱える`, steps: [{ k: "self", to: "cast", side: sd, spellSide, byFx, src: id }] })), src: id }];
      }
      // クリーチャーと呪文のツインパクト：どちらの面で使うか選ぶ（S・トリガーが書かれた面を先に。もう一方は、効果でS・トリガーを与えられている時など）
      if (spellSide == null && side == null && !c0._sw && (c0.b || []).length) {
        const fs = [c0, ...(c0.b || [])];
        const crF = fs.find((f) => /クリーチャー/.test(f.t || ""));
        const spF = fs.find((f) => /呪文/.test(f.t || ""));
        if (crF && spF) {
          const crS = !!(crF.e && parseFace(crF.e, "creature").strig);
          const spS = !!(spF.e && parseFace(spF.e, "spell").strig);
          const note = (has) => (has || crS === spS || byFx ? "" : "（S・トリガーを与えられている時だけ）");
          const oc = { text: `《${(crF === c0 ? faceNames(c0)[0] : crF.n) || faceNames(c0)[0]}》（クリーチャー）を出す${note(crS)}` /* 担当 twin：面の名前 */, steps: [{ k: "self", to: "cast", spellSide: false, side: -1, byFx, src: id, auto: true }] };
          const os = { text: `《${spF.n || faceNames(c0)[1]}》（呪文）を唱える${note(spS)}`, steps: [{ k: "self", to: "cast", spellSide: true, side: -1, byFx, src: id, auto: true }] };
          // 「呪文を唱えられない」「クリーチャーを出せない」などで使えない面は出さない（チャクラ・デル・フィンなど）
          const blC = blockedBy(faceOf(c0, "creature"), "creature");
          const blS = blockedBy(faceOf(c0, "spell"), "spell");
          // S・トリガーを与えられていなければ、S・トリガーが書かれていない面はS・トリガーでは使えない
          const granted = !!byFx || grantRef.current.has(id);
          // （S・トリガーが書かれた面が使えない時に、もう一方の面をかわりに使うことはできない）
          const sBlocked = (spS && blS) || (crS && blC);
          const noS = (has) => sBlocked && !granted && crS !== spS && !has && "S・トリガーが書かれていない面";
          const ops = (spS && !crS ? [[os, blS || noS(spS)], [oc, blC || noS(crS)]] : [[oc, blC || noS(crS)], [os, blS || noS(spS)]]).filter(([, b]) => !b).map(([o]) => o);
          if (!ops.length) {
            const why = blC || blS;
            return flash(`《${live.current.cards[id].n}》は使えません：${why}`, 4000), [];
          }
          if (blC || blS) flash(`${blC ? "クリーチャー" : "呪文"}の面は使えません：${blC || blS}`, 3500);
          return [{ k: "modes", n: 1, text: `《${live.current.cards[id].n}》をどちらの面で使うか選んでください`, options: ops, src: id }];
        }
      }
      if (side === 1 && !c0._sw) change(`《${live.current.cards[id].n}》の《${faceNames(c0)[1]}》側を唱える`, (s) => (s.cards[id] = { ...s.cards[id], c: swapC(s.cards[id].c) }));
      else if (side === 0 && c0._sw) change(`《${live.current.cards[id].n}》の《${faceNames(c0._sw)[0]}》側を唱える`, (s) => (s.cards[id] = { ...s.cards[id], c: c0._sw }));
    }
    const c = live.current.cards[id].c;
    const spellStrig = [c, ...(c.b || [])].some((f) => f.e && /呪文/.test(f.t || c.t || "") && parseFace(f.e, "spell").strig);
    const mode = spellSide === false ? "creature" : spellSide || spellStrig || isSpell(c) ? "spell" : "creature";
    const to = mode === "spell" ? (spellTo(c) === "shieldtop" ? "grave" : spellTo(c)) : "battle"; // 裁きの紋章のシールド行きは手札から唱えたときだけ
    // 「呪文を唱えられない」「クリーチャーを出せない」：S・トリガーや効果で使うときも止める
    {
      const bl = blockedBy(faceOf(c, mode), mode === "spell" ? "spell" : "creature");
      if (bl) {
        flash(`《${live.current.cards[id].n}》は${mode === "spell" ? "唱えられません" : "出せません"}：${bl}`, 4000);
        change(`《${live.current.cards[id].n}》は${mode === "spell" ? "唱えられない" : "出せない"}（${bl}）`, () => {});
        return [];
      }
    }
    // 進化・NEOクリーチャー：重ねられるクリーチャーがいれば、進化するか（どれに重ねるか）を聞いてから出す
    {
      const info = mode === "creature" ? evoInfo(c) : null;
      const s0 = live.current;
      if (info && s0.z[info.from] && s0.z[info.from].some((x) => x !== id && (info.from !== "battle" || evoHost(s0.cards[x].c)))) {
        if (byFx) delete viaRef.current[id];
        else viaRef.current[id] = "S・トリガー";
        if (!byFx) strigUsed(id);
        return [{ k: "self", to: "battle", src: id, sum: true /* 担当 twin：召喚して出す */, text: `《${s0.cards[id].n}》をバトルゾーンに出す（${info.opt ? "進化するか選ぶ" : "進化元を選ぶ"}）` }];
      }
    }
    // 担当 twin：コストを支払わずに「実行・使う・召喚」したクリーチャー（メクレイド・S・トリガーなど）は召喚して出る（「召喚以外の方法で出る時」に当たらない）。相手の画面は記録の「コストを支払わずに召喚」で見分ける
    change(`${byFx ? "効果" : "S・トリガー"}：《${live.current.cards[id].n}》を${mode === "spell" ? "唱える" : isCreature(c) ? "コストを支払わずに召喚" : "出す"}`, (s) => {
      place(s, id, to, { cast: mode === "spell", summon: mode === "creature" && to === "battle" && isCreature(c) });
      // 担当 a（13回目）：効果・S・トリガーで唱えたコスト5以上の呪文も「このターンにコスト5以上の呪文を使った」に数える（ラクリマ・クロウラー）
      if (mode === "spell" && (costOf(isSpell(c) ? c : spellFaceOf(c) || c) || 0) >= 5) s.big5 = a12Stamp(s);
    });
    // S・トリガー・プラス／スーパー・S・トリガーの条件で使う（効果で唱えたときは S・トリガーではない）
    if (byFx) delete viaRef.current[id];
    else viaRef.current[id] = "S・トリガー";
    if (!byFx) strigUsed(id);
    if (mode === "spell") setTimeout(() => castWatch(id), 0);
    // S・トリガーX：クロスギアはジェネレートして、自分のクリーチャーにクロスする（クリーチャーがいれば必ず）
    if (/クロスギア/.test(c.t || "") && hasKwLine(c, "S・トリガーX") && live.current.z.battle.some((b) => b !== id && isCreature(live.current.cards[b].c))) return [{ k: "crossto", src: id }, ...stepsFor(id, mode)];
    return stepsFor(id, mode);
  };

  // ---------- CPU対戦（実験）：cpuMode のとき、この画面をCPUが動かす ----------
  // 1回に1つだけ動かす（0.7秒ごと）。効果の処理・支払い・ブロックなどは画面のボタンを押して進める
  const cpuRef = useRef({ turn: -1, charged: false, tried: new Set(), atkN: 0, last: "", same: 0, wait: 0 });
  // CPUの判断に使う今の盤面（教えてもらった方針の条件を見る）
  // 担当 お手本：ログの1行 e（label・turn）と、その前の盤面 prev から、お手本の判断を覚える（cpu.js の recordDemo）
  const demoKeys = () => [(cpu && cpu.name) || ALL_ME];
  const demoOpts = () => ({ keys: demoKeys(), cards: [...new Set(rows.map((x) => x.n))], attr: (n) => { const x = rows.find((y) => y.n === n); return x && x.c ? cardAttrs(x.c, n) : null; }, deck: { names: rows.map((x) => x.n) } });
  const demoAttr = (s0, id) => {
    const c = s0.cards[id];
    const cv = civsOf(c.c);
    return { ...(cardAttrs(c.c, c.n) || { n: c.n }), ...(cv.some((x) => !s0.z.mana.some((m) => mCivs(s0, m).includes(x))) ? { newCiv: 1 } : {}), dup: s0.z.hand.filter((h) => s0.cards[h].n === c.n).length - 1 };
  };
  const demoSee = (e, prev) => {
    const k = classifyDemo(e.label);
    if (!k) return;
    const R = demoRef.current;
    const t = e.turn || prev.turn || 0;
    const mine = vsTurn === "me";
    if (k.act === "end") {
      if (!mine) return;
      if (!R.atk && R.ready > 0) addDemo({ act: "noatk", n: "", t, sit: demoSit(prev, t) });
      recordDemoSeq(demoKeys(), R.used, t);
      if (R.pend.length) setDemoSum(R.pend.slice());
      Object.assign(R, { turn: -1, ready: 0, atk: 0, used: [], charged: false, asked: 0, pend: [] });
      return;
    }
    if (R.turn !== t && k.act !== "blk") Object.assign(R, { turn: t, used: [], asked: 0, atk: 0, ready: 0, pend: [], charged: false });
    const id = prev.z.hand.find((h) => prev.cards[h].n === k.n);
    if (k.act === "charge" && mine && !R.charged && id != null) {
      R.charged = true;
      addDemo({ act: "charge", n: k.n, t, card: demoAttr(prev, id), others: prev.z.hand.filter((h) => h !== id).map((h) => demoAttr(prev, h)).slice(0, 8), sit: demoSit(prev, t) });
    } else if (k.act === "use" && mine) {
      addDemo({ act: "use", n: k.n, t, card: id != null ? demoAttr(prev, id) : { n: k.n }, seq: R.used.length ? R.used[R.used.length - 1] : "", sit: demoSit(prev, t) });
      R.used.push(k.n);
    } else if (k.act === "atk" && mine) {
      addDemo({ act: "atk", n: k.n, t, tgt: k.tgt, tn: k.tn, first: R.atk === 0, sit: demoSit(prev, t) });
      R.atk++;
    } else if (k.act === "blk") addDemo({ act: "blk", n: k.n, t, sit: demoSit(prev, t) });
  };
  const demoSit = (prev, t) => {
    const c0 = cpuCtx();
    return { ...cpuSitOf({ ...c0, turn: t, hand: prev.z.hand.length, mana: prev.z.mana.length, shield: prev.z.shield.length }), board: c0.board, oboard: c0.oboard, lethal: c0.lethal ? 1 : 0, ready: c0.ready, free: prev.z.mana.filter((m) => !prev.cards[m].tap).length };
  };
  const addDemo = (d0) => {
    const R = demoRef.current;
    const d = { ...d0, at: Date.now() };
    d.id = recordDemo(demoKeys(), d);
    if (isKeyDecision(d) && R.asked < 2 && !demoQ) {
      R.asked++;
      setDemoQ(d);
    } else R.pend.push(d.id);
  };
  const demoStop = () => {
    setDemoFlag(false);
    setDemoQ(null);
    setDemoSum(null);
  };
  // CPU：このクリーチャーで相手プレイヤーを攻撃できるか（「プレイヤーを攻撃できない」・相手の「攻撃されない」効果）
  const cpuPlOk = (id) => {
    const s0 = live.current;
    const c = s0.cards[id];
    if (!c) return false;
    try {
      const ban = c.abyss !== s0.turn && c.shuu !== s0.turn ? atkBan(c.c, banCtx(id)) : null;
      if (ban && ban.player) return false;
      if (vs && oppSnap && guardHit(id)) return false;
    } catch {
      return true;
    }
    return true;
  };
  const cpuCtx = () => {
    const r = cpuRef.current;
    const s0 = live.current;
    if (!r.pol) r.pol = loadPolicies((cpu && cpu.name) || ALL_ME);
    if (!r.ex) r.ex = loadExamples((cpu && cpu.name) || ALL_ME); // 覚えた例（似たカード・似た場面にも効く）
    const ob = (oppSnap && oppSnap.battle) || [];
    const opS = oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : 5;
    // 相手プレイヤーを攻撃できるクリーチャーだけ（「プレイヤーを攻撃できない」ギガゲドーなどは、とどめ・数で押すに数えない）
    const readyIds = s0.z.battle.filter((id) => s0.cards[id].c && isCreature(s0.cards[id].c) && !s0.cards[id].tap && canAttack(id) && (!sickOf(id) || plHaste(id)) && cpuPlOk(id));
    const ready = readyIds.length;
    // ダブル・ブレイカーなども数える：ブレイクの多いクリーチャーでシールドを割って、残りの1体でとどめ
    const brks = readyIds.map((id) => { try { return Math.max(1, +breaksOf(id, s0) || 1); } catch { return 1; } }).sort((a, b) => b - a);
    // 相手のタップしていないブロッカーは、ブレイクの多いクリーチャーから止めると考える（その分を引く）
    const blkUp = ob.filter((x) => x.n && !x.tap && cardTags(oppCard(x.n)).blocker);
    const brkLeft = brks.slice(blkUp.length);
    const brkSum = brkLeft.slice(0, Math.max(0, brkLeft.length - 1)).reduce((a, b) => a + b, 0);
    const pol = r.pol;
    // 担当 お手本：デッキの理解（cpuDeck.js）・ゲームの考え方（cpuPrinciples.js）。デッキの理解はターンごとに読み直す（チャットで直した分）
    if (!r.du || r.duT !== s0.turn) {
      try {
        r.du = understandDeck(rows);
        r.dctx = deckCtx(r.du);
      } catch {
        r.du = null;
        r.dctx = null;
      }
      r.duT = s0.turn;
    }
    const otype0 = r.pred ? `${r.pred.type}${r.predArch ? " " + r.predArch : ""}` : "";
    if (!r.princ || r.princT !== s0.turn) {
      try {
        r.princ = princCtx(otype0);
      } catch {
        r.princ = null;
      }
      r.princT = s0.turn;
    }
    const extra = Math.max(pol.length ? policyNow(null, { pol, turn: s0.turn, oshield: opS }).extra : 0, princFx(r.princ, "extra", null, { oshield: opS }));
    return {
      deck: r.dctx,
      princ: r.princ,
      pol,
      ex: r.ex,
      otype: r.pred ? `${r.pred.type}${r.predArch ? " " + r.predArch : ""}` : "", // 相手のデッキのタイプ（CPUの読み）
      turn: s0.turn,
      hand: s0.z.hand.length,
      mana: s0.z.mana.length,
      shield: s0.z.shield.length,
      oshield: opS,
      deckN: s0.z.deck.length, // 山札の枚数（少ないときはドローの呪文を使わない）
      ohand: oppSnap && typeof oppSnap.hand === "number" ? oppSnap.hand : null,
      board: s0.z.battle.filter((id) => s0.cards[id].c && isCreature(s0.cards[id].c)).length,
      oboard: ob.filter((x) => !x.nc).length,
      oblk: blkUp.length,
      oblkP: blkUp.reduce((m, x) => Math.max(m, x.p || 0), 0), // 相手のブロッカーのいちばん大きいパワー
      omax: ob.filter((x) => !x.nc).reduce((m, x) => Math.max(m, x.p || 0), 0), // 相手のクリーチャーのいちばん大きいパワー
      ready,
      obig: ob.some((x) => x.n && ((x.p || 0) >= 6000 || (oppCard(x.n) && +oppCard(x.n).k >= 6))),
      // 打点が足りる：攻撃できるクリーチャーが相手のシールドより多い（「打点を多めに」なら、その分も）
      lethal: brkLeft.length > 0 && brkSum >= opS + extra,
    };
  };
  const cpuTick = () => {
    const r = cpuRef.current;
    const s0 = live.current;
    const prof = cpu && cpu.atk ? cpu : null; // 記録がなければふつうのCPU
    const now = Date.now();
    if (now < r.wait) return;
    const pause = (ms) => (r.wait = now + ms);
    // 担当 お手本：人が操作しているあいだ（CPUの番・ブロックの判断・理由の質問）は何もしない。止まりの見張り（同じ画面が続く・90秒）も数えない
    // （数えると、人が支払い・効果の選択で考えているうちに「キャンセル」「破棄」を押したり、効果を中止したりしてしまう）
    if (demoOn && vs && vsPhase === "game" && (vsTurn === "me" || s0.oppAtk || demoQ || demoSum)) {
      r.same = 0;
      r.since = now;
      r.last = "";
      return;
    }
    const btns = () =>
      [...document.querySelectorAll("button")].filter((b) => b.offsetParent !== null && !b.disabled).map((b) => ({ b, t: (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, "") }));
    const press = (re) => {
      const x = btns().find((y) => re.test(y.t));
      if (!x) return false;
      x.b.click();
      pause(500);
      return true;
    };
    // 同じ画面のまま動けないときは、やめる・閉じるで抜ける
    const sig = JSON.stringify([!!fx && fx.key, fx && fx.i, !!pay, !!evo, s0.turn, s0.z.hand.length, s0.z.battle.length, !!s0.atk, !!s0.oppAtk, (fx && fx.sel) || []]);
    r.same = sig === r.last ? r.same + 1 : 0;
    if (sig !== r.last || !r.since) r.since = now;
    r.last = sig;
    // 見張り：処理中の効果が90秒進まなければ、その効果をここで中止して先へ進む（CPUのターンが止まったままにならないように）。
    // 「自動の処理を中止する」は2回押しが要るが、上の抜け方では間があいて1回目の押しが切れてしまうので、ここで直接やめる
    if (fx && fx.steps.length && now - r.since > 90000) {
      r.since = now;
      r.same = 0;
      change(`CPU：《${fx.name || "効果"}》の処理を進められないので、ここで中止しました（残りは省略）`, () => {});
      fxStop();
      return pause(800);
    }
    // ループを見つけた（同じ手順で同じ盤面に戻るのを2回くり返した）：CPUは宣言せず、その効果の処理をここでやめる（同じ選び方を続けて止まらないように）
    if (loopHit) {
      setLoopHit(null);
      if (loopRef.current) loopSkip(loopHit);
      if (fx && fx.steps.length) {
        change(`CPU：《${fx.name || "効果"}》が同じことのくり返しになるので、ここでやめました`, () => {});
        fxStop();
      }
      return pause(800);
    }
    // 見張り2：同じ効果が3分たっても終わらない（呪文が呪文を唱え続けるなど、画面は動いている）ときも中止して先へ進む
    if (fx && fx.steps.length) {
      if (r.fxK !== fx.key) (r.fxK = fx.key), (r.fxAt = now);
      else if (now - r.fxAt > 180000) {
        r.fxAt = now;
        change(`CPU：《${fx.name || "効果"}》の処理が終わらないので、ここで中止しました（残りは省略）`, () => {});
        fxStop();
        return pause(800);
      }
    }
    if (r.same > 14) {
      r.same = 0;
      // 確かめる用：止まって抜けた場面（効果の手順の種類）を残す
      const rec = (b) => { try { window.__dmlogCpuEsc = [...(window.__dmlogCpuEsc || []).slice(-30), `${fx ? `${fx.name || ""}:${(fx.steps[fx.i] || {}).k || "wait"}` : pay ? "pay" : evo ? "evo" : "other"}:${b}`]; } catch { /* ignore */ } };
      if (pay) return rec("支払い"), setPay(null);
      const esc = btns().find((y) => /^(破棄|この効果を使わない（破棄）|キャンセル|閉じる|やめる|自動の処理を中止する|もう一度押すと中止.*)$/.test(y.t));
      if (esc) return rec(esc.t), esc.b.click(), pause(500);
    }
    // 確かめる用：CPUの判断を盤面ごと window.__dmlogCpuTrace に残す（テストの「おかしな手」の見つけ方に使う。画面には出ない）
    const trace = (a, n, x = {}) => {
      try {
        const T = window.__dmlogCpuTrace || (window.__dmlogCpuTrace = []);
        const bs = boardStats(s0);
        const ob = (oppSnap && oppSnap.battle) || [];
        T.push({ a, n, t: s0.turn, at: Date.now(), ...x, hand: s0.z.hand.map((id) => ({ n: s0.cards[id].n, k: costOf(s0.cards[id].c) })), mana: s0.z.mana.length, free: s0.z.mana.filter((m) => !s0.cards[m].tap).length, bz: s0.z.battle.filter((id) => s0.cards[id].c && isCreature(s0.cards[id].c)).map((id) => ({ n: s0.cards[id].n, p: (bs[id] || {}).power || 0, tap: !!s0.cards[id].tap, sick: !!sickOf(id), blk: !!cardTags(s0.cards[id].c).blocker })), ob: ob.filter((o) => o && o.n && !o.nc).map((o) => ({ n: o.n, p: o.p || 0, tap: !!o.tap, blk: !!cardTags(oppCard(o.n)).blocker, b: o.b || 1, u: o.u || 0 })), sh: s0.z.shield.length, osh: oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : 5 });
        if (T.length > 800) T.splice(0, T.length - 800);
      } catch {
        // ignore
      }
    };
    // 対戦の待合：対戦開始を押す
    if (vs && vsPhase === "lobby") {
      if (!vsReady) press(/^(対戦開始|次の対戦をはじめる)$/);
      return;
    }
    // 支払い：足りる文明・枚数のマナを選んで払う
    if (pay) {
      const c = s0.cards[pay.id];
      const { cost } = payInfo(pay);
      const free = s0.z.mana.filter((m) => !s0.cards[m].tap);
      if (!pay.noMana && pay.chosen.length < Math.min(cost, free.length)) {
        const need = cost > 0 ? civsOf(c.c) : [];
        // 文明ごとに別のマナを1枚ずつ（112.2a）。残りは、このあと手札のカードに要らない文明のマナから（cpu.js の payPick）
        const later = s0.z.hand.filter((h) => h !== pay.id && s0.cards[h].c && costOf(s0.cards[h].c) != null && costOf(s0.cards[h].c) <= free.length - cost).map((h) => civsOf(s0.cards[h].c));
        const chosen = payPick(free.map((m) => ({ id: m, civ: mCivs(s0, m) })), need, cost, later);
        setPay({ ...pay, chosen: chosen.slice(0, Math.max(cost, need.length)) });
        return pause(300);
      }
      payExec(!pay.noMana);
      return pause(600);
    }
    if (evo) {
      // 進化元を選ぶ：条件に合うカードを選んでから「進化して出す」。選べなければ重ねずに出す・やめる
      if (press(/^進化して出す$/)) return;
      const c1 = document.querySelector('[data-evocand="1"]');
      if (c1) return void (c1.click(), pause(400));
      if (press(/^(重ねずに出す.*|進化元なしで出す)$/)) return;
      return void press(/^キャンセル$/);
    }
    // 山札の上を見ている（並べ替え）：今の並びで戻す
    if (!fx && s0.z.look && s0.z.look.length && !s0.s7Ids && press(/^(この並びで上に戻す|今の並びで上に戻す|今の並びで戻す|この並びで下に戻す|今の並びで下に戻す)$/)) return;
    // 相手の効果で、自分のカードを手で処理する依頼：できるだけ受けて「処理した」
    if (press(/^処理した$/)) return;
    // 代わりのコストを使うか：ふつうに使う
    if (altPick) {
      const { id, battle } = altPick;
      setAltPick(null);
      useAny(id, true, battle);
      return pause(600);
    }
    // ツインパクト：払えるほうで使う（両方払えるならクリーチャー）
    if (useChoice) {
      const id = useChoice;
      const c = s0.cards[id];
      const freeN = s0.z.mana.filter((m) => !s0.cards[m].tap).length;
      const sf = spellFaceOf(c.c);
      const cc = costOf(c.c);
      const sc = sf ? costOf(sf) : null;
      setUseChoice(null);
      // 両面とも呪文：払えるほうのうち、コストが大きいほうを唱える
      if (bothSpells(c.c._sw || c.c)) {
        const base = c.c._sw || c.c;
        const k0 = costOf(base);
        const k1 = costOf(base.b[0]);
        const s1 = k1 != null && k1 <= freeN && (k0 == null || k0 > freeN || k1 > k0);
        if (s1 || (k0 != null && k0 <= freeN)) useCard(id, "grave", "spell", s1 ? { side: 1 } : undefined);
        return pause(600);
      }
      // 表の面が呪文のカードは、払えれば呪文として唱える（バトルゾーンには出さない）
      const frontSpell = /呪文/.test(c.c.t || "");
      if (frontSpell) {
        if (cc != null && cc <= freeN) useCard(id, "grave", "spell");
      } else if (cc != null && cc <= freeN) useCard(id, "battle", "creature");
      else if (sc != null && sc <= freeN) useCard(id, "grave", "spell");
      return pause(600);
    }
    if (press(/^確認した$/)) return; // 相手が公開したカード
    // 効果の処理
    // 複数の効果が待機：覚えた順番（先に処理しがちなカード）で選ぶ
    if (fx && !fx.steps.length && fx.wait.length) {
      const best = fx.wait.filter((e) => !fx.only || fx.only.includes(e.key)).sort((a, b) => (b.sba ? 1 : 0) - (a.sba ? 1 : 0) || cpuDeclRank(a) - cpuDeclRank(b) /* 担当 strig */ || fxScore(prof, b.name) - fxScore(prof, a.name))[0]; // 封印を外す（状況起因処理）がいちばん先
      setWaitSel(null);
      fxResolve(best.key);
      return pause(600);
    }
    if (fx) {
      // オーラを付ける：GR召喚できればGR召喚して付ける（ギガは2回）。できなければオーラの多いGRクリーチャーに付ける
      const ax = fx.steps[fx.i];
      // プレイヤーを1人選ぶ（コッコ・武・ルピアなど）：あとの手順で使うゾーン（ふつうは墓地）にカードがあるほうを選ぶ。
      // 相手にカードがあれば相手（墓地を減らす・除去につながる）、相手になく自分にあれば自分、どちらにもなければ選ばない（できなければ相手）
      if (ax && ax.k === "plsel") {
        const nx = fx.steps.slice(fx.i + 1).find((y) => y.k === "plpick" || y.k === "plall");
        const zone = (nx && nx.from) || "grave";
        const oz = oppSnap ? oppSnap[zone] : null;
        const oN = Array.isArray(oz) ? oz.length : typeof oz === "number" ? oz : 0;
        const mN = (s0.z[zone] || []).length;
        const who = oN > 0 ? "opp" : mN > 0 ? "me" : ax.may ? null : "opp";
        if (who ? press(who === "opp" ? /^相手$/ : /^自分$/) : press(/^選ばない$/)) return;
      }
      if (ax && ax.k === "aura") {
        const ac = s0.cards[ax.src];
        const on = ac && zoneOf(s0, ax.src) === "battle" && ac.aura == null;
        const hs = on ? auraHosts(s0, ax).sort((a, b) => aurasOn(s0, b).length - aurasOn(s0, a).length) : [];
        if (on && !ax.pick && s0.z.gr.length) auraStep(ax, ax.kind === "giga" ? "gr2" : "gr");
        else if (hs.length) auraStep(ax, ax.kind === "giga" && !ax.pick ? "on+gr" : "on", hs[0]);
        else auraStep(ax, "cancel");
        return pause(600);
      }
      // 自分のカードを選ぶとき（覚えた好みがなければ）：手に入る・出す・使う側なら強いカード、失う側（墓地・山札の下・マナなど）なら弱いカードから
      const ownPickVal = (x, d) => {
        const id = d && d.dataset ? d.dataset.pcand : null;
        const cc = id != null && s0.cards[id];
        if (!x || x.k !== "pick" || !cc) return 0;
        if (x.oniCS) { const bs = s0.z.shield.includes(id) ? null : boardStats(s0)[id]; return -oniCpuVal({ zone: s0.z.shield.includes(id) ? "shield" : "battle", cost: costOf(cc.c) || 0, power: bs ? bs.power : gachiValOni(cc.c, true, costOf), under: (cc.under || []).length, shields: s0.z.shield.length }); } // 担当 onikiri：相手の鬼丸「V」でマナへ置くもの（いちばん困らないもの。src/fx/onikiri.js）
        const v = (costOf(cc.c) || 0) + (+String(cc.c.p || 0).replace(/[^0-9]/g, "") || 0) / 2000 + (s0.z.hand.filter((h) => s0.cards[h].n === cc.n).length > 1 && x.from === "hand" ? -1 : 0);
        const to = (fx.dest || x.to || "") + "";
        const gain = ["hand", "battle", "cast", "keep", "untap"].includes(to) && !(x.from === "battle" && to === "hand");
        // 手札を捨てる・山札に戻すとき：このターンに使う予定（計画）でまだ使っていないカードは残す（《マジシャン・ルピア》で次に使うカードを捨てていた）
        const planNow = !gain && x.from === "hand" && r.plan && (r.plan.now || []).includes(cc.n) && !(r.used || []).slice(r.planUsed || 0).includes(cc.n);
        return gain ? v : -v - (planNow ? 5 : 0);
      };
      // 相手のカードを選ぶ（除去・バウンスなど）：いちばん強いもの（パワー・コストが大きい・ブロッカー）から選んで決定する。
      // 前は「決定（N）」の形が合わず、選ばずに「選ばない」で進めていた（除去が空振りしていた）
      // バトルさせる（相手のクリーチャーとこのクリーチャー）ときは、勝てる相手のうちいちばん強いもの。勝てる相手がいなければ、選ばなくてよいなら選ばない（なければいちばん弱いもの）
      if (ax && ax.k === "oact" && !ax.view && !ax.look && oppSnap) {
        const list = oppSnap[ax.zone] || [];
        const fight = ax.to === "battle" && ax.zone === "battle" && !ax.fighter && fx.src != null;
        const cand = [...document.querySelectorAll("[data-ocand]")].filter((d) => d.offsetParent !== null);
        const selN = document.querySelectorAll("[data-osel]").length;
        const lim = ax.n >= 99 ? cand.length : ax.n || 1;
        // 危なさ（cpu.js の targetVal）：パワー・コスト・ブレイク数・進化（下のカードごと）・ブロッカー（とどめが近いときは大きく）・まだ攻撃できるか
        const cx0 = vsTurn === "me" ? cpuCtx() : null;
        const tvx = { to: ax.to || "", oppTurn: vsTurn !== "me", near: !!cx0 && (cx0.lethal || cx0.ready > cx0.oshield) };
        const val = (i) => {
          const o = list[i];
          if (!o || typeof o !== "object") return 0;
          const c = o.n ? oppCard(o.n) : null;
          return targetVal({ p: o.p || 0, cost: costOf(c || {}) || 0, b: o.b || 1, u: o.u || 0, blk: !!(c && cardTags(c).blocker), tap: !!o.tap }, tvx);
        };
        let left = (vivaCpuCand(ax, cand, list) /* 担当 viva：勝った数だけ -4000 は、倒せる大きいものから */ || cand).filter((d) => !d.hasAttribute("data-osel")).sort((a, b) => val(+b.dataset.ocand) - val(+a.dataset.ocand));
        if (fight) {
          const pw = (d) => +d.dataset.opick || 0; // 画面の data-opick と同じ強さ（パワー、なければコスト×1000）
          const mp = (boardStats(s0)[fx.src] || {}).power || 0;
          const byP = left.slice().sort((a, b) => pw(b) - pw(a));
          const win = byP.filter((d) => pw(d) < mp);
          left = win.length ? win : ax.may || ax.upTo ? [] : byP.reverse();
          if (!left.length && !selN && press(/^(選ばない|しない|使わない|次へ)$/)) return;
        }
        if (selN < Math.min(lim, cand.length) && left.length && r.same < 6) {
          trace("tgt", fx.name || "", { zone: ax.zone, ops: ax.op || ax.to || "", opp: vsTurn !== "me", c: cand.map((d) => { const o = list[+d.dataset.ocand] || {}; return [o.n || "?", o.p || 0, o.n && cardTags(oppCard(o.n) || {}).blocker ? 1 : 0, o.u || 0, o.b || 1, o.tap ? 1 : 0, Math.round(val(+d.dataset.ocand) * 10) / 10]; }), pick: (list[+left[0].dataset.ocand] || {}).n });
          left[0].click();
          return pause(300);
        }
        if (selN && press(/^決定（\d+）$/)) return pause(500);
      }
      // 数字・名前の宣言
      const inp = document.querySelector('input[placeholder="数字"], input[placeholder*="名前"], input[placeholder*="カード名"]');
      if (inp && inp.offsetParent !== null && !inp.value) {
        const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        set.call(inp, /数字/.test(inp.placeholder) ? "3" : "ボルシャック・ドラゴン");
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        return pause(300);
      }
      if (press(/^(宣言する|これにする)$/)) return;
      // 「決定（1）」のように単位のないもの（相手のカードを選ぶ画面）も同じに扱う
      const dec = btns().find((y) => /^決定（\d+(枚|つ|体|回)?）/.test(y.t));
      const decAll = [...document.querySelectorAll("button")].find((b) => b.offsetParent !== null && /^決定（\d+(枚|つ|体|回)?）/.test((b.innerText || "").replace(/\s+/g, "")));
      if (decAll && (!dec || /（0(枚|つ|体|回)?）/.test(decAll.innerText))) {
        // まだ選んでいない：候補を1つ選ぶ（カード・選択肢の札）
        // 相手のカードを選ぶ画面（data-opick）：強そうなもの（パワー・コストの大きいもの）から選ぶ
        const opk = [...document.querySelectorAll("[data-opick]")].filter((d) => d.offsetParent !== null).sort((a, b) => +b.dataset.opick - +a.dataset.opick);
        let cands = opk.length ? opk : [...document.querySelectorAll('div[style*="max-height: 260px"] div[style*="cursor: pointer"]')].filter((d) => d.offsetParent !== null);
        // 相手の効果で自分のカードを手放す（破壊・捨てる・マナへなど）：コストの小さいものから
        if (!opk.length && ax && ax.forOpp && ax.to !== "battle") cands = cands.slice().sort((a, b) => +(a.dataset.cpuval || 0) - +(b.dataset.cpuval || 0));
        if (!opk.length && ax && ax.h3 && !ax.forOpp && /^(?:grave|deck|mana|shield|hyper)$/.test(ax.to || "")) cands = cands.slice().sort((a, b) => +(a.dataset.cpuval || 0) - +(b.dataset.cpuval || 0)); // 担当 hunt3：相手の効果で自分のカードを手放す（自分で選ぶ）
        if (!opk.length && ax && ax.keep && ax.forOpp) cands = cands.slice().sort((a, b) => +(b.dataset.cpuval || 0) - +(a.dataset.cpuval || 0)); // 担当 hunt3：残すものを選ぶ時は強いものから
        // （相手のクリーチャーとバトルさせるときの選び方は、上の data-ocand のほうで決める）
        const panels = [...document.querySelectorAll("button")].filter((b) => b.offsetParent !== null && /^(効果\s*\d|《)/.test((b.innerText || "").trim()) && b.style.borderRadius === "10px");
        const nameOf = (d) => ((d.parentElement && d.parentElement.innerText) || d.innerText || "").replace(/[《》⤢\s]/g, "");
        const pool = (cands.length ? cands : panels)
          .filter((d) => !/solid/.test(d.style.outline || "") && !/0px 0px 0px 3px/.test(d.style.boxShadow || ""))
          .map((d) => ({ d, sc: prof ? Object.keys(prof.pickPref || {}).reduce((m, n) => (nameOf(d).includes(n.replace(/\s/g, "")) ? Math.max(m, pickScore(prof, n)) : m), 0) : 0, v: ownPickVal(ax, d) }))
          .sort((a, b) => b.sc - a.sc || b.v - a.v)
          .map((x) => x.d);
        const pick = pool[0];
        if (pick && r.same < 6) {
          pick.click();
          return pause(300);
        }
        if (press(/^(選ばない|しない|使わない|次へ)$/)) return;
      } else if (dec) {
        dec.b.click();
        return pause(500);
      }
      if (press(/^確認した（.*）$/)) return;
      if (press(/^相手の山札の上から\d+枚を表向きにしてもらう$/)) return;
      if (fx.steps[fx.i] && fx.steps[fx.i].k === "s7" && vsS7 && vsS7.names) {
        // 7777777：相手のクリーチャーが一番多いコストを選ぶ
        const ocnt = (k) => ((oppSnap && oppSnap.battle) || []).filter((b) => b && b.n && oppCard(b.n) && costOf(oppCard(b.n)) === k).length;
        // セプトン：コストのボタンから、相手のクリーチャーが一番多いコストを選ぶ
        const kb = btns().filter((y) => /^コスト\d+を選ぶ$/.test(y.t)).sort((a, b) => ocnt(+b.t.match(/\d+/)[0]) - ocnt(+a.t.match(/\d+/)[0]))[0];
        if (kb) return kb.b.click(), pause(600);
        const cnt = (n) => { const c = oppCard(n); return c ? [c, ...(c.b || [])].map(costOf).filter((k) => k != null).filter((k, i, a) => a.indexOf(k) === i).reduce((m, k) => m + ocnt(k), 0) : 0; };
        const best = vsS7.names.slice().sort((a, b) => cnt(b) - cnt(a))[0];
        const el = [...document.querySelectorAll("div")].find((d) => d.style.cursor === "pointer" && d.innerText && /^コスト/.test(d.innerText.trim().split("\n").pop()) && d.querySelector(`img[alt="${best}"]`));
        if (el) return el.click(), pause(600);
      }
      // 山札が少ない（引くと山札切れで負けそう）ときは、引くかどうか選べるドローはしない
      // 「手札と同じ枚数引いてもよい」「山札の上からマナと同じ枚数マナに置いてもよい」のように枚数が決まるものも、その枚数で考える（《超重竜 ゴルファンタジスタ》で山札切れになっていた）
      if (ax && (ax.may || ax.upTo) && (ax.k === "draw" || (ax.k === "top" && ["mana", "grave", "shield"].includes(ax.to)))) {
        const dn = ax.per && !(ax.per === "cards" && ax.upTo) ? perCount(ax.per, s0, ax.src != null ? ax.src : fx.src) * (ax.n || 1) : ax.n || 1;
        // 山札の上からマナに置く：マナがもう8枚以上あれば置かない（それ以上のマナは使い道が少なく、山札だけ減る）。山札は多めに残す
        const toMana = ax.k === "top" && ax.to === "mana";
        if ((s0.z.deck.length - dn < (toMana ? 8 : 3) || (toMana && s0.z.mana.length >= 8)) && press(/^(しない|引かない|ここでやめる|使わない|選ばない|いいえ)$/)) return;
      }
      // 「N枚まで引く」：手札が少ないうちは引く（7枚以上・山札が少ないならやめる）
      if (s0.z.hand.length < 7 && s0.z.deck.length > 3 && press(/^1枚引く（\d+枚目）$/)) return;
      if (press(/^(ここでやめる|引かない)$/)) return;
      if (press(/^(リンクする|各シールドに置く（\d+枚）|次へ（山札がありませんでした）)$/)) return; // 効果の手順の決まったボタン（押さないと90秒止まる）
      if (btns().some((y) => y.t === "S・トリガーで使う")) trace("strig", fx.name || "");
      // ほかに押せるボタンのない手順（押さないと90秒止まる）：G・リンク・クロス・ダイナモは先頭の候補、文明・種族を選ぶ、相手のシールドを見る、シールドの束
      if (ax && /^(glink|crossto|dynamo)$/.test(ax.k) && press(/^《.+》$/)) return;
      if (ax && ax.k === "choosew") {
        const oc = {};
        ((oppSnap && oppSnap.battle) || []).forEach((b) => b && b.n && oppCard(b.n) && civsOf(oppCard(b.n)).forEach((v) => (oc[v] = (oc[v] || 0) + 1)));
        const cv = btns().filter((y) => /^(光|水|闇|火|自然)$/.test(y.t)).sort((a, b) => (oc[b.t] || 0) - (oc[a.t] || 0))[0];
        if (cv) return cv.b.click(), pause(500);
        if (ax.what === "種族" && !fx.word) {
          const rb = btns().find((y) => y.b.style.padding === "4px 10px" && y.t && !/[（）]/.test(y.t));
          if (rb) return rb.b.click(), pause(500);
          setFx({ ...fx, word: "ドラゴン" });
          return pause(300);
        }
      }
      if (ax && ax.k === "oshv" && press(/^1つ目/)) return;
      if (ax && ax.k === "oshv" && press(/^墓地に置く/)) return;
      { const cp = document.querySelector("[data-cpupick]"); if (cp && cp.offsetParent !== null) return cp.click(), pause(500); }
      // 担当 hunt6：「負けるか中止するまでガチンコ・ジャッジする」：勝って得るものがもうない・何回も勝った・山札が少ない時は中止する（前は勝つかぎり何度でも続けていた）
      if (ax && ax.k === "gachi" && ax.b5loop && fx.gmy == null && (fx.b5w || 0) > 0) {
        const src = cardDb ? findCard(cardDb, fx.name || "") : null;
        const tg = gachiTargetsH6(String((src && src.e) || ""), { oppCre: ((oppSnap && oppSnap.battle) || []).filter(Boolean).length, oppSh: oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : 5, hand: live.current.z.hand.length, vs: !!vs });
        if (!cpuGachiMoreH6({ wins: fx.b5w || 0, targets: tg, deck: live.current.z.deck.length }) && press(/^(ここで中止する.*|しない)$/)) return;
      }
      if (press(/^(S・トリガーで使う|S・バックで使う.*|ガチンコ・ジャッジする|はい|使う|する|唱える|出す|召喚する|処理する|次へ|OK|決定|入れ替える|実行する|送る|相手に送る|今の並びで下に戻す|今の並びで上に戻す|今の並びで戻す|処理した（次へ）)$/)) return;
      if (press(/^(そのままにする（次へ）|確認した（次へ）|リンクしない|墓地へ|置かない|やめる|使わない（手で処理）)$/)) return;
      if (press(/^(選ばない|しない|使わない|いいえ|使わない（手札に残す）)$/)) return;
      return;
    }
    if (!vs || vsPhase !== "game") return;
    // 相手の攻撃を受けている：ブロックするか、攻撃を受ける
    if (s0.oppAtk) {
      const bl = s0.z.battle.filter((id) => canBlock(id));
      { const mb = s7MustBlk(s0, bl); if (mb.length && !r.blkTried) { r.blkTried = true; block(mb[0]); return pause(800); } } // 担当 s7：「可能ならブロックする」
      // 担当 お手本：ブロックの判断（cpu.js の blockEdge）。とどめは必ず止める・生き残るブロッカーで止める・負けるだけのブロックはしない
      if (bl.length && !r.blkTried) {
        r.blkTried = true;
        const bs = boardStats(s0);
        const oa = s0.oppAtk || {};
        const ap = +oa.ap || 0;
        const pw = (x) => (bs[x] || {}).power || 0;
        // 生き残るブロッカーの中でいちばん小さいもの。いなければ相打ち、それもなければいちばん小さいもの（とどめを止める用）
        const live2 = bl.filter((x) => pw(x) > ap).sort((a, b) => pw(a) - pw(b));
        const tie = bl.filter((x) => pw(x) === ap);
        const pick = live2[0] != null ? live2[0] : tie[0] != null ? tie[0] : bl.slice().sort((a, b) => pw(a) - pw(b))[0];
        // more：まだ攻撃できる相手のクリーチャー（タップしていない。攻撃中のものは除く）。シールドが0枚になるなら、次の攻撃がとどめ
        const more = ((oppSnap && oppSnap.battle) || []).filter((x) => x && x.n && !x.nc && !x.tap && !x.ns).length;
        const e0 = blockEdge(prof, cpuCtx(), { ap, bp: pw(pick), target: oa.target, breaks: oa.breaks, direct: oa.direct, more });
        const e = e0 >= 1 ? 1 : e0 * ((r.stance && r.stance.blk) || 1);
        const bk = e >= 0.8 || (e > 0.2 && Math.random() < e);
        trace(bk ? "blk" : "noblk", s0.cards[pick].n, { ap, bp: pw(pick), tgt: oa.target === "player" ? "player" : "cr", br: oa.breaks || 1, e, bl: bl.map((x) => ({ n: s0.cards[x].n, p: pw(x) })) });
        if (bk) {
          block(pick);
          return pause(800);
        }
      }
      if (press(/^(攻撃を受ける.*|とどめを受ける.*)$/)) return;
      return void press(/^(OK|次へ|処理した（次へ）)$/);
    }
    r.blkTried = false;
    // 自分の攻撃中（侵略・革命チェンジなどを選べる画面）：そのまま攻撃を通す
    if (vsTurn === "me" && s0.atk && !vsWait) {
      if (press(/^(攻撃を通す.*|ダイレクトアタック|攻撃を終える)$/)) return pause(1200);
      return;
    }
    if (vsTurn !== "me" || !s0.turn || s0.ended || s0.atk || vsWait) return;
    if (r.turn !== s0.turn) {
      r.turn = s0.turn;
      r.charged = false;
      r.tried = new Set();
      r.lethRetry = new Set(); // とどめをさせるようになったときに、攻撃をやめていたクリーチャーをもう一度考えた印（1回だけ）
      r.dec = {};
      r.atkN = 0;
      r.atkMax = null;
      r.used = [];
      r.ex = loadExamples((cpu && cpu.name) || ALL_ME);
      r.pol = loadPolicies((cpu && cpu.name) || ALL_ME); // チャットで教えてもらった方針（対戦中に教えてもらったものも、次のターンから効く）
      // 相手のデッキタイプを、見えているカード（マナ・墓地・バトルゾーン・表向きのシールド）から予測する
      if (oppSnap) {
        const seen = [...(oppSnap.mana || []).map((x) => x && x.n), ...(oppSnap.grave || []), ...(oppSnap.battle || []).map((x) => x && x.n), ...(oppSnap.shield || [])].filter(Boolean);
        const pr = predictType(seen);
        const arch = pr && pr.prof ? ((loadProfiles()[pr.prof] || {}).notes || {}).arch : "";
        if (pr && pr.conf >= 0.3 && (!r.pred || r.pred.type !== pr.type)) change(`CPUの読み：相手は「${pr.type}」${arch ? `（${arch}）` : ""}のデッキ（見えたカード${pr.hits}枚が一致・確からしさ${Math.round(pr.conf * 100)}%）`, () => {});
        r.pred = pr && pr.conf >= 0.3 ? pr : r.pred;
        r.predArch = r.pred && r.pred.prof ? ((loadProfiles()[r.pred.prof] || {}).notes || {}).arch || "" : "";
        window.__dmlogCpuPred = r.pred || null; // 確かめる用
        r.stance = stanceVs(r.pred && r.pred.prof ? loadProfiles()[r.pred.prof] : null);
      }
      return pause(900);
    }
    const free = s0.z.mana.filter((m) => !s0.cards[m].tap);
    const ctx = cpuCtx();
    ctx.free = free.length; // いま使えるマナ（多色をマナに置くとタップされるので、計画のカードが使えなくならないかを見る）
    ctx.charged = !!r.charged; // マナに置く前なら、計画のカードはマナに置いてから使う（pickUse）
    const pf = policyNow(prof, ctx);
    const civOk = (id, pool) => !civShort(civsOf(s0.cards[id].c), pool.map((m) => mCivs(s0, m))).length; // 文明ごとに別のマナ（112.2a）
    const info = (id) => {
      const c = s0.cards[id];
      const sf = spellFaceOf(c.c);
      // 担当 s3：相手の「呪文を唱えるコストを2多くする」などで増える分も足す
      const cs = [costOf(c.c) != null && !isSpell(c.c) ? costOf(c.c) + s3IncOf(id, "creature") : costOf(c.c) != null ? costOf(c.c) + s3IncOf(id, "spell") : null, sf ? costOf(sf) + s3IncOf(id, "spell") : null].filter((x) => x != null);
      const cost = cs.length ? Math.min(...cs) : null;
      // 「呪文をコストを支払わずに唱えてもよい」（アカシック3）があれば、呪文はマナがなくても使える
      const freeSp = (isSpell(c.c) || !!sf) && s0.z.battle.some((b) => b !== id && reducersOf(s0.cards[b].c).some((x) => x.free && (x.f.loose || matchFilter(x.f, isSpell(c.c) ? c.c : sf))));
      const cv = civsOf(c.c);
      // マナにまだない文明のカード（「色が必要」の教えに使う）
      const newCiv = cv.length > 0 && cv.some((x) => !s0.z.mana.some((m) => mCivs(s0, m).includes(x)));
      // 同じ名前のドリーム・クリーチャーがもうバトルゾーンにいる：出せない（使おうとしても手札に残るだけ）
      const dead = !sf && (dreamBlocked(s0, id) || !!exileBlocked(s0, id)); // 担当 a20：エグザイルの名前の制限
      return { id, n: c.n, tags: cardTags(c.c), dr: deckDrain(c.c), civ: cv, races: (cardAttrs(c.c) || {}).races || [], newCiv, multi: cv.length > 1, cost: cost || 0, dup: s0.z.hand.filter((h) => s0.cards[h].n === c.n).length - 1, ...(dead ? { dead: 1 } : {}), playable: !dead && cost != null && ((cost <= free.length && civOk(id, free)) || freeSp) };
    };
    // 担当 お手本：コンボ（cpuCombo.js）。ゴールとルート（役わりの手順）から、今の手札・マナ・バトルゾーン・墓地でいちばんよいルートを選ぶ。
    // パーツはマナに置かず、決まりの順番で使い、そろうまでゴールのカードは出さない。選んだルートが変わったらログに出す
    try {
      if (r.du && (r.bookT !== s0.turn || !r.book)) {
        r.book = comboBook(r.du, (prof && prof.seq) || (cpu && cpu.seq) || {});
        r.bookT = s0.turn;
      }
      const deckLeft = {};
      s0.z.deck.forEach((id) => s0.cards[id] && (deckLeft[s0.cards[id].n] = (deckLeft[s0.cards[id].n] || 0) + 1));
      const handI = s0.z.hand.filter((id) => s0.cards[id].c && cardZone(s0.cards[id].c) === "main").map((id) => ({ n: s0.cards[id].n, cost: costOf(s0.cards[id].c) || 0, civ: civsOf(s0.cards[id].c) }));
      const f = r.book && r.book.length ? pickRoute(r.book, { hand: handI, board: s0.z.battle.map((id) => s0.cards[id].n), grave: s0.z.grave.map((id) => s0.cards[id].n), used: r.used || [], mana: s0.z.mana.length, free: free.length + (r.charged ? 0 : 1), turn: s0.turn, deckLeft }, r.du) : null;
      ctx.combo = f;
      const sig2 = f ? routeKey(f.route.steps) + "|" + f.fill.map((x) => x.n || "-").join(",") : "";
      const ct = f ? comboText(f, r.du) : "";
      if (f && ct && sig2 !== r.comboSig && (f.have >= 0.5 || f.fill.some((x) => x.done && !x.skip))) change(ct, () => {});
      r.comboSig = sig2;
      r.combo = f;
    } catch (err) {
      ctx.combo = null;
    }
    // 先読みの計画（cpuPlan.js）：手札・マナ（数と文明）から2〜3ターン先まで、どのターンに何を使うかを考える。
    // ふだんは中くらいの強さ。「先を考えて」「計画的に」と教えてもらうと強く守る（方針 plan）。
    // 引いた・捨てたカードがあれば立て直し、ターンをまたいでも前の計画に近いものを選ぶ（makePlan の prev）
    {
      const planW = Math.max(0, Math.min(3, 1 + (pf.plan || 0)));
      const hand = s0.z.hand.filter((id) => s0.cards[id].c && cardZone(s0.cards[id].c) === "main");
      if (planW && (r.planT !== s0.turn || planStale(hand, r.planKnown))) {
        const prev = r.plan;
        const mid = r.planT === s0.turn;
        let pl = null;
        try {
          // 担当 お手本：デッキの理解の役わり・使う予定のターン・組み合わせと、コンボのパーツ（マナに置かない）も計画に
          const cf = ctx.combo;
          const cmb = { ...((prof && prof.combo) || {}), ...((r.dctx && r.dctx.combo) || {}) };
          if (cf) cf.fill.forEach((x, i) => i && x.n && cf.fill[i - 1].n && (cmb[cf.fill[i - 1].n + "→" + x.n] = 4));
          pl = makePlan(hand.map(info), s0.z.mana.map((m) => mCivs(s0, m)), r.charged, { turn: s0.turn, role: (n) => (cf && cf.pieces.includes(n) ? "fin" : cpuRoleOf(prof, n) || (r.dctx && r.dctx.roles[n]) || ""), combo: cmb, prev, free: free.length, want: (r.dctx && r.dctx.want) || null, dq: (r.dctx && r.dctx.dq) || null, ocr: ((oppSnap && oppSnap.battle) || []).filter((x) => x && !x.nc).length });
        } catch {
          pl = null;
        }
        r.plan = pl;
        r.planT = s0.turn;
        r.planUsed = (r.used || []).length; // 計画を立てたあとで使ったカード（pickUse が計画から引く）
        r.planKnown = new Set(hand);
        // ログは計画が変わったときだけ（同じ文は出さない。同じターンの立て直しは、次のターンからの予定が同じで、
        // このターンに使うカードが前の計画にあったもの（使い終わって減っただけ）なら出さない）
        const fut = (p) => (p ? p.steps.filter((x) => x.turn > s0.turn && x.cards.length).map((x) => x.turn + ":" + x.cards.join("+")).join("|") : "");
        const nowOf = (p) => (p && p.steps[0] && p.steps[0].turn === s0.turn ? p.steps[0].cards : []);
        const left = [...nowOf(prev)];
        const sameNow = nowOf(pl).every((n) => left.includes(n) && left.splice(left.indexOf(n), 1));
        if (pl && pl.text !== r.planText && !(mid && prev && fut(pl) === fut(prev) && sameNow)) {
          r.planText = pl.text;
          change(`CPUの${mid ? "計画を変えた。" : ""}${pl.text}${planW > 1 ? "（先読みを強めに）" : ""}`, () => {});
        }
        try {
          if (pl) localStorage.setItem("dmlog_cpu_plan", JSON.stringify({ at: Date.now(), turn: s0.turn, text: pl.text, steps: pl.steps, w: planW }));
        } catch {
          // ignore
        }
      }
      ctx.plan = planW && r.plan ? { ...r.plan, w: planW, done: (r.used || []).slice(r.planUsed || 0) } : null;
    }
    // 覚えた順番で動く：チャージ→召喚→攻撃（「召喚のあとでチャージ」「召喚より先に攻撃」も覚えていれば、その順）
    const chargeStep = () => {
      // 担当 お手本：このターンにお手本で人がマナに置いていたら、お手本をやめたあとでもう1枚置かない
      if (r.charged || (demoRef.current.charged && demoRef.current.turn === s0.turn)) return false;
      r.charged = true;
      const hand = s0.z.hand.filter((id) => s0.cards[id].c);
      if (!hand.length || pf.charge === "stop" || (pf.charge !== "more" && s0.z.mana.length >= 7 && hand.length <= 2)) return false;
      const rk = rankCharge(hand.map(info), prof, s0.turn, ctx);
      const c = rk.length ? rk[0].c : null;
      if (!c) return false;
      // 考えた候補（点の高い順）を残す。相手の画面（自分）が「この中から選んだよ。どれが正しかった？」と質問するのに使う
      try {
        const seen = new Set();
        const cands = rk.filter((x) => !seen.has(x.c.n) && seen.add(x.c.n)).slice(0, 4).map((x) => ({ n: x.c.n, s: x.s, a: { civ: x.c.civ, cost: x.c.cost, tags: Object.keys(x.c.tags || {}), races: x.c.races, ...(x.c.newCiv ? { newCiv: 1 } : {}), ...(x.c.dup > 0 ? { dup: x.c.dup } : {}) } }));
        const old = JSON.parse(localStorage.getItem("dmlog_cpu_cand") || "[]");
        const sit = { turn: ctx.turn, mana: ctx.mana, hand: ctx.hand, shield: ctx.shield, oshield: ctx.oshield, ...(ctx.otype ? { otype: ctx.otype } : {}) };
        localStorage.setItem("dmlog_cpu_cand", JSON.stringify([...(Array.isArray(old) ? old : []), { at: Date.now(), t: s0.turn, n: c.n, cands, sit }].slice(-20)));
      } catch {
        // ignore
      }
      trace("charge", c.n, { hi: hand.map(info).map((x) => ({ n: x.n, k: x.cost, pl: x.playable, civ: x.civ, tg: Object.keys(x.tags || {}).filter((k) => x.tags[k]), nc: x.newCiv })), mciv: s0.z.mana.map((m) => mCivs(s0, m)), rk: rk.slice(0, 4).map((x) => [x.c.n, x.s]), plan: r.plan && r.plan.text });
      if (r.planKnown) r.planKnown.delete(c.id); // 自分で動かしたカードは、計画の立て直しに数えない
      move(c.id, "mana", { tap: civsOf(s0.cards[c.id].c).length > 1 });
      pause(900);
      return true;
    };
    const useStep = () => {
      const can = s0.z.hand.filter((id) => !r.tried.has(id) && s0.cards[id].c && cardZone(s0.cards[id].c) === "main").map(info).filter((x) => x.playable && x.cost > 0);
      const u = pickUse(can, prof, s0.turn, r.used || [], ctx);
      if (!u) {
        if (can.length && r.nouseT !== s0.turn + ":" + free.length) {
          r.nouseT = s0.turn + ":" + free.length;
          trace("nouse", "", { can: can.map((x) => [x.n, x.cost]) });
        }
        return false;
      }
      trace("use", u.n, { can: can.map((x) => [x.n, x.cost, Object.keys(x.tags || {}).filter((k) => x.tags[k]).join(" ")]), k: u.cost, tg: Object.keys(u.tags || {}).filter((k) => u.tags[k]), plan: r.plan && r.plan.text });
      r.tried.add(u.id);
      (r.used || (r.used = [])).push(u.n);
      if (r.combo && r.combo.pieces.includes(u.n)) r.comboTry = { goal: r.combo.goal && r.combo.goal.goal, text: comboText(r.combo, r.du), done: r.combo.payoff === u.n || (r.comboTry && r.comboTry.done) }; // 担当 お手本
      if (r.planKnown) r.planKnown.delete(u.id);
      useAny(u.id, false, true);
      pause(1000);
      return true;
    };
    const atkStep = () => {
      const opS = oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : 5;
      const lethal = ctx.lethal;
      // 方針：ブロッカーは攻撃に使わず残す（とどめのときは使う）
      const atk = s0.z.battle.filter((id) => isCreature(s0.cards[id].c) && !s0.cards[id].tap && canAttack(id) && !r.tried.has("a" + id) && (lethal || !pf.keepBlk || !cardTags(s0.cards[id].c).blocker));
      // 担当 s2：「可能なら攻撃する」クリーチャーは先に攻撃する（ルールなので方針より先）
      {
        const mid = s0.z.battle.find((id) => isCreature(s0.cards[id].c) && !s0.cards[id].tap && canAttack(id) && !r.tried.has("a" + id) && mustOf(id));
        if (mid != null) {
          r.tried.add("a" + mid);
          r.atkN++;
          const ob0 = (oppSnap && oppSnap.battle) || [];
          const t0 = canHitCr(mid) ? ob0.map((x, i) => ({ ...x, i })).filter((x) => x.n && !x.ns && atkTargetOk(mid, x, oppCard(x.n)))[0] : null;
          trace("atk", s0.cards[mid].n, { tgt: "must", lethal: ctx.lethal });
          if (mustOf(mid) !== "selfCr" && (!sickOf(mid) || plHaste(mid))) attack(mid, "player");
          else if (t0) attack(mid, "creature", t0.i);
          pause(1500);
          return true;
        }
      }
      // 有利な場面（相手の盤面が空・シールドが少ない・こちらが強い・失うものがない）は、くせの回数をこえても攻撃する
      const bs = boardStats(s0);
      const edgeOf = (x) => attackEdge(prof, ctx, { p: (bs[x] || {}).power || 0, blocker: !!cardTags(s0.cards[x].c).blocker });
      // くせで攻撃しなかったクリーチャーも、そのあと場面がはっきり良くなった（相手のブロッカーがいなくなった など）なら、もう一度考える。
      // ほかに攻撃できるクリーチャーがいなくても考える（前は先に「攻撃できるものがない」で終わり、相手のブロッカーがタップしてとどめをさせるのにターンを終えていた）
      Object.keys(r.dec || {}).forEach((x) => {
        const id0 = x;
        if (atk.includes(id0) || !s0.z.battle.includes(id0) || s0.cards[id0].tap || !canAttack(id0) || !retryAtk(prof, ctx, { p: (bs[id0] || {}).power || 0, blocker: !!cardTags(s0.cards[id0].c).blocker }, r.dec[x])) return;
        delete r.dec[x];
        atk.push(id0);
      });
      // とどめをさせるようになった（相手のシールドが0枚になった・ブロッカーがタップした など）：攻撃をやめていたクリーチャー（ブロッカーを残す・くせ・負けるだけ）も1回だけもう一度考える
      if (lethal)
        s0.z.battle
          .filter((id) => r.tried.has("a" + id) && !atk.includes(id) && !(r.lethRetry || (r.lethRetry = new Set())).has(id) && isCreature(s0.cards[id].c) && !s0.cards[id].tap && canAttack(id))
          .forEach((id) => (r.lethRetry.add(id), atk.push(id)));
      if (!atk.length || r.atkN >= atkCap(s0.z.battle.length)) return false; // 攻撃の回数の上限（同じ手順のくり返しで止まらないように）。クリーチャーが多いときは多め
      // 方針：攻撃しない（とどめをさせるときは攻撃する）
      if (pf.no && !lethal) return false;
      // このターンに攻撃する回数：覚えていればその回数（小数は確率で）まで
      if (r.atkMax == null) {
        const st0 = r.stance || { atk: 1, blk: 1 };
        const at0 = attacksAt(prof, s0.turn, r.pred && r.pred.type);
        const at = at0 == null ? null : at0 * st0.atk;
        r.atkMax = at == null || pf.all ? 99 : Math.floor(at) + (Math.random() < at - Math.floor(at) ? 1 : 0);
      }
      atk.sort((a, b) => edgeOf(b) - edgeOf(a));
      // 相手の次のターンにとどめを受けるようになるなら、ブロッカーは攻撃に使わず残す（cpu.js の holdBlocker）
      {
        const myBlk = s0.z.battle.filter((x) => isCreature(s0.cards[x].c) && !s0.cards[x].tap && cardTags(s0.cards[x].c).blocker).length;
        const obB = ((oppSnap && oppSnap.battle) || []).filter((x) => x && x.n && !x.nc).map((x) => x.b || 1);
        const keep = !lethal && !pf.all && holdBlocker(obB, s0.z.shield.length, myBlk);
        if (keep) {
          const nb = atk.filter((x) => !cardTags(s0.cards[x].c).blocker);
          atk.filter((x) => cardTags(s0.cards[x].c).blocker).forEach((x) => (r.tried.add("a" + x), trace("noatk", s0.cards[x].n, { why: "holdblk", lethal })));
          if (!nb.length) return pause(200), true;
          atk.splice(0, atk.length, ...nb);
        }
      }
      const id = atk[0];
      const edge = edgeOf(id);
      if (!lethal && r.atkN >= r.atkMax && edge < 0.5) return false;
      // 攻撃する時に山札が必ず減る（引くかどうか選べない）：山札がなくなる（次のターンに引けず負ける）なら、とどめのとき以外は攻撃しない
      { const dk = deckDrain(s0.cards[id].c, "atk");
        if (dk > 0 && !lethal && dk >= s0.z.deck.length) {
          r.tried.add("a" + id);
          trace("noatk", s0.cards[id].n, { why: "deck", lethal });
          pause(200);
          return true;
        } }
      r.tried.add("a" + id);
      const myP = (bs[id] || {}).power || 0;
      const ob = (oppSnap && oppSnap.battle) || [];
      // 担当 お手本：倒せるクリーチャーは、ブロッカー・大きいものから狙う
      const tgt = canHitCr(id) ? ob.map((x, i) => ({ ...x, i })).filter((x) => x.n && (x.p || 0) < myP && !x.ns && atkTargetOk(id, x, oppCard(x.n)) && (pf.aim === "cr" || worthHit(ctx, { p: x.p, blk: !!cardTags(oppCard(x.n)).blocker, cost: costOf(oppCard(x.n) || {}) }))).sort((a, b) => (cardTags(oppCard(b.n)).blocker ? 1 : 0) - (cardTags(oppCard(a.n)).blocker ? 1 : 0) || (b.p || 0) - (a.p || 0)) : [];
      // 担当 お手本：自分より大きいブロッカーに止められて負けるだけの攻撃はしない（とどめ・全員で攻撃の方針のときは別。クリーチャーを倒しにいくのは別）
      if (!pf.all && !tgt.length && suicideAtk(ctx, myP)) {
        (r.dec || (r.dec = {}))[id] = 0; // 相手のブロッカーがいなくなったら、もう一度考える
        trace("noatk", s0.cards[id].n, { why: "suicide", myP, lethal });
        pause(200);
        return true;
      }
      // プレイヤーを攻撃できないクリーチャー：倒せるクリーチャーがいれば攻撃する（どれでも）。いなければ攻撃しない
      if (!cpuPlOk(id)) {
        const t2 = canHitCr(id) ? ob.map((x, i) => ({ ...x, i })).filter((x) => x.n && (x.p || 0) < myP && !x.ns && atkTargetOk(id, x, oppCard(x.n))).sort((a, b) => (b.p || 0) - (a.p || 0)) : [];
        if (t2.length) {
          r.atkN++;
          trace("atk", s0.cards[id].n, { tgt: t2[0].n, tp: t2[0].p, myP, lethal, noPl: 1 });
          attack(id, "creature", t2[0].i);
          pause(1500);
          return true;
        }
        pause(200);
        return true;
      }
      if (!lethal && tgt.length && pf.aim !== "pl" && !pf.all && Math.random() < Math.max(0.5, creatureRate(prof, ctx))) {
        r.atkN++;
        trace("atk", s0.cards[id].n, { tgt: tgt[0].n, tp: tgt[0].p, myP, lethal });
        attack(id, "creature", tgt[0].i);
        pause(1500);
        return true;
      }
      // プレイヤーを攻撃すると、大きいブロッカーに止められて負けるだけ：倒せるクリーチャーがいればそちらを攻撃し、いなければ攻撃しない
      // （前は倒せるクリーチャーがいると上の確かめを飛ばし、クリーチャーを攻撃しなかったときにプレイヤーへ攻撃していた）
      if (!pf.all && !lethal && suicideAtk(ctx, myP)) {
        if (tgt.length) {
          r.atkN++;
          trace("atk", s0.cards[id].n, { tgt: tgt[0].n, tp: tgt[0].p, myP, lethal });
          attack(id, "creature", tgt[0].i);
          pause(1500);
          return true;
        }
        (r.dec || (r.dec = {}))[id] = 0; // 相手のブロッカーがいなくなったら、もう一度考える
        trace("noatk", s0.cards[id].n, { why: "suicide", myP, lethal });
        pause(200);
        return true;
      }
      // くせ（攻撃の強さ・記録した回数）は強さを変えるだけ。有利な場面ならくせに関係なく攻撃する
      const habit = r.atkN < r.atkMax && r.atkMax < 99 ? 1 : aggression(prof, ctx) * ((r.stance && r.stance.atk) || 1);
      if ((lethal || pf.all || edge >= 0.7 || Math.random() < Math.max(edge, habit)) && (!sickOf(id) || plHaste(id))) {
        r.atkN++;
        trace("atk", s0.cards[id].n, { tgt: "player", myP, lethal, edge });
        attack(id, "player");
        pause(1500);
        return true;
      }
      if (!(sickOf(id) && !plHaste(id))) (r.dec || (r.dec = {}))[id] = edge;
      trace("noatk", s0.cards[id].n, { why: sickOf(id) && !plHaste(id) ? "sick" : "habit", myP, lethal, edge });
      pause(200);
      return true;
    };
    const plan = [...(chargeLater(prof, ctx) ? [useStep, chargeStep] : [chargeStep, useStep])];
    const af = attackFirst(prof, ctx);
    if (af) plan.unshift(atkStep);
    else plan.push(atkStep);
    if (plan.some((f) => f())) return;
    // 召喚より先に攻撃したあとでも、出したクリーチャーなどで攻撃できるなら攻撃する
    if (af && atkStep()) return;
    // 4. ターン終了
    trace("end", "", { lethal: ctx.lethal, ready: ctx.ready, rdy: s0.z.battle.filter((id) => s0.cards[id].c && isCreature(s0.cards[id].c) && !s0.cards[id].tap && canAttack(id) && (!sickOf(id) || plHaste(id))).map((id) => s0.cards[id].n), can: s0.z.hand.filter((id) => s0.cards[id].c && cardZone(s0.cards[id].c) === "main").map(info).filter((x) => x.playable && x.cost > 0).map((x) => [x.n, x.cost]) });
    endTurn();
    pause(1500);
  };
  const cpuTickRef = useRef(null);
  cpuTickRef.current = cpuTick;
  useEffect(() => {
    if (!cpuMode) return;
    const t = setInterval(() => {
      try {
        if (cpuTickRef.current) cpuTickRef.current();
      } catch (e) {
        console.error("cpu", e);
      }
    }, 700);
    return () => clearInterval(t);
  }, [cpuMode]);

  // ---------- 指で動かす ----------
  const c0 = (id) => st.cards[id].c;
  const zoneAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const zz = el && el.closest("[data-zone]");
    return zz ? zz.getAttribute("data-zone") : null;
  };
  // 対戦：ドラッグしているカードの下にある相手のクリーチャー（番号）
  const oppCreatureAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const c = el && el.closest("[data-oppc]");
    return c ? +c.getAttribute("data-oppc") : null;
  };
  // 効果でカードを選んでいるとき、盤面で光らせる候補（表示のときに入れる）：{ from: Set, cands: Set, sel: Set, toggle(id) }
  let pickHi = null;
  const startDrag = (id) => (e) => {
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    let from0 = null;
    let atk0 = false;
    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
      if (!moved) {
        // 動かしはじめに、どこから動かしているか・攻撃できるクリーチャーかを決めておく（落とせる場所を光らせる用）
        from0 = zoneOf(st, id);
        atk0 = from0 === "battle" && isCreature(st.cards[id].c) && !st.cards[id].tap && canAttack(id);
      }
      moved = true;
      setDrag({ id, x: ev.clientX, y: ev.clientY, over: zoneAt(ev.clientX, ev.clientY), oppc: oppCreatureAt(ev.clientX, ev.clientY), from: from0, atk: atk0 });
    };
    const onUp = (ev) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (ev.type === "pointercancel") return;
      if (!moved && ev.pointerType && ev.pointerType !== "mouse") {
        // 指でタップしたとき、あとから来る click が、いま開くメニューのボタン（使う・墓地など）を押してしまわないように、すぐ後の click を1回だけ捨てる
        const eat = (ce) => {
          ce.stopPropagation();
          ce.preventDefault();
        };
        window.addEventListener("click", eat, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", eat, true), 400);
      }
      if (!moved) {
        if (multi) return setMulti((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
        if (zoneOf(st, id) === "look") return setLookOrd((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
        // 効果で選んでいる最中は、光っている候補をタップすると選ぶ（下の一覧で選ぶのと同じ）
        if (pickHi && pickHi.cands.has(id)) return pickHi.toggle(id);
        return setSel(id);
      }
      const to = zoneAt(ev.clientX, ev.clientY);
      const from = zoneOf(st, id);
      // 相手のクリーチャーの上で離したら、そのクリーチャーを直接攻撃する
      const oc = vs && oppSnap ? oppCreatureAt(ev.clientX, ev.clientY) : null;
      if (oc != null) {
        if (from !== "battle" || !isCreature(st.cards[id].c)) return flash("相手のクリーチャーを攻撃できるのは、バトルゾーンのクリーチャーです");
        if (st.cards[id].tap) return flash("タップしているクリーチャーは攻撃できません");
        if (!canAttack(id)) return flash("いまは攻撃できません");
        return attack(id, "creature", oc);
      }
      if (!to || to === from || to === "look") return;
      // 選んでいるカードを動かしたときは、選んだカードをまとめて動かす
      if (multi && multi.includes(id) && multi.length > 1) {
        if (to === "hyper" || to === "gr") return flash("まとめて動かせるのは、山札・手札・マナ・バトル・シールド・墓地です");
        moveMany(multi, to);
        return setMulti([]);
      }
      const c = st.cards[id];
      if (to === "hyper" && cardZone(c.c) !== "hyper") return flash("超次元には超次元のカードだけ置けます");
      if (to === "gr" && cardZone(c.c) !== "gr") return flash("超GRにはGRのカードだけ置けます");
      if (to === "use") return useAny(id);
      if (to === "opp") {
        if (from !== "battle" || !isCreature(c0(id))) return flash("相手を攻撃できるのは、バトルゾーンのクリーチャーです");
        if (st.cards[id].tap) return flash("タップしているクリーチャーは攻撃できません");
        return attack(id, "player");
      }
      // バトルゾーンへ動かすと「使う」と同じ（召喚・詠唱。手札・マナ・墓地・シールドから）
      if (to === "battle" && ["hand", "mana", "grave", "shield"].includes(from)) return useAny(id);
      // 手札から多色カードをマナに置くときはタップして置く
      if (to === "mana" && from === "hand") chargeNote();
      move(id, to, { tap: to === "mana" && from === "hand" && civsOf(c.c).length > 1 });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };
  const zoneBox = (k) => (drag && drag.over === k ? { outline: `3px solid ${P.accent}`, outlineOffset: 1 } : {});
  // 新しい盤面：動かしている間は、落とせるゾーンを点線で光らせ、上にあるゾーンははっきり光らせる
  const dropOk = (k) => {
    if (!drag || !drag.from || k === drag.from) return false;
    if (k === "opp") return !!drag.atk;
    if (k === "hyper" || k === "gr") return cardZone(st.cards[drag.id].c) === k;
    if (k === "use") return drag.from === "hand" || drag.from === "mana" || drag.from === "grave" || drag.from === "shield";
    return true;
  };
  const zoneGlow = (k, pick) => {
    if (drag && drag.over === k && drag.from && k !== drag.from) return { boxShadow: `0 0 0 3px ${P.accent}, 0 0 16px rgba(181,67,46,.55)` };
    if (dropOk(k)) return { boxShadow: `0 0 0 2px rgba(181,67,46,.55)`, outline: "none" };
    if (pick) return { boxShadow: "0 0 0 2px #ffd34d, 0 0 10px rgba(255,200,60,.7)" };
    return {};
  };
  // 動かしているカードを離すと何が起きるか（動かしているカードの下に出す）
  const dragAction = (d) => {
    if (!d || !d.from) return null;
    if (d.oppc != null && vs && oppSnap) return d.atk ? "このクリーチャーを攻撃" : null;
    const k = d.over;
    if (!k || k === d.from || k === "look") return null;
    if (k === "opp") return d.atk ? "相手プレイヤーを攻撃" : null;
    if (k === "use") return "使う";
    if (k === "battle" && ["hand", "mana", "grave", "shield"].includes(d.from)) return "使う（召喚・詠唱）";
    if (d.from === "hand" && k === "mana") return "マナに置く";
    return `${ZN[k] || k}へ`;
  };

  // ---------- 表示 ----------
  const manaCivs = {};
  st.z.mana.forEach((id) => mCivs(st, id).forEach((v) => (manaCivs[v] = (manaCivs[v] || 0) + 1)));
  const untappedMana = st.z.mana.filter((id) => !st.cards[id].tap).length;
  const label = { fontSize: 11.5, color: P.sub, display: "flex", alignItems: "center", gap: 6, margin: "8px 0 3px" };
  const row = { display: "flex", gap: 5, flexWrap: "wrap", padding: "2px 0 4px", minHeight: 44, alignItems: "flex-end" };
  const sbtn = (on, extra) => ({ padding: "7px 10px", borderRadius: 16, border: on ? "none" : `1px solid ${P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, ...extra });
  const mini = { padding: "1px 8px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.sub, fontSize: 11, fontFamily: "inherit", cursor: "pointer" };
  const mvBtn = { padding: "7px 2px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 11.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  const gridBtn = (on) => ({ padding: "10px 4px", borderRadius: 8, border: on ? "none" : `1px solid ${P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  const openList = (k) => {
    // 対戦中は、カードの効果を処理している間だけ山札の中を見られる（それ以外は見られない）。見たことは相手に知らせる
    if (vs && k === "deck") {
      if (!fx) {
        setPicked([]);
        return setPile("deckblind"); // 中身は見ずに、枚数を決めて動かすだけ
      }
      vsSend({ t: "req", by: fx.name || "", text: `《${fx.name || "カード"}》の効果で山札の中を確認します` });
    }
    setPicked([]);
    setPile(k);
  };
  // 盤面の山札：タップで1枚引く（自分のターン・効果の処理中でないとき）。長押しで一覧（これまでの操作）
  const deckQuick = () => !fx && !multi && st.turn > 0 && !(vs && vsTurn !== "me") && !(vs && vsResult);
  const pileProps = (k) => {
    if (k !== "deck") return { onClick: () => openList(k) };
    const r = deckPressRef.current;
    const clear = () => r.t && (clearTimeout(r.t), (r.t = null));
    return {
      onPointerDown: () => {
        clear();
        r.long = false;
        r.t = setTimeout(() => {
          r.t = null;
          r.long = true;
          if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(30);
          openList("deck");
        }, 480);
      },
      onPointerUp: clear,
      onPointerLeave: clear,
      onPointerCancel: clear,
      onContextMenu: (e) => e.preventDefault(),
      onClick: () => {
        clear();
        if (r.long) return void (r.long = false);
        if (!deckQuick() || !st.z.deck.length) return openList("deck");
        draw(1);
        try {
          const n = +(localStorage.getItem("dmlog_deck_tap_hint") || 0);
          if (n < 3) {
            localStorage.setItem("dmlog_deck_tap_hint", String(n + 1));
            flash("山札をタップで1枚引きました（長押しで山札の一覧）", 2500);
          }
        } catch {
          /* 保存できなくても引くのはそのまま */
        }
      },
      title: "タップで1枚引く・長押しで一覧",
    };
  };
  // 山札の中を見ないで、上（下）から決めた枚数を別のゾーンへ動かす
  const blindMove = (to) => {
    const n = Math.min(blindOp.n, st.z.deck.length);
    if (!n) return flash("山札がありません");
    const ids = blindOp.dir === "top" ? st.z.deck.slice(0, n) : st.z.deck.slice(-n).reverse();
    const closeAfter = !fxRef.current;
    change(`山札の${blindOp.dir === "top" ? "上" : "下"}から${n}枚を${to === "hand" ? "手札に加える" : `${destName(to)}へ`}（中は見ない）`, (s) => ids.forEach((id) => place(s, id, to)));
    if (closeAfter) pileDone();
  };
  // 一覧から動かしたら、一覧を閉じて盤面に戻る（効果の処理中に開いた一覧は、続けて選べるように開いたまま）
  const pileDone = () => {
    setPile(null);
    setPicked([]);
  };
  const blindPanel = () => (
    <div style={{ padding: 8, borderRadius: 8, background: P.card, marginBottom: 8 }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>中身を見ずに動かす（残り{st.z.deck.length}枚）</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 12.5 }}>
        <select value={blindOp.dir} onChange={(e) => setBlindOp({ ...blindOp, dir: e.target.value })} style={{ padding: "5px 6px", borderRadius: 6, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontFamily: "inherit" }}>
          <option value="top">上から</option>
          <option value="bottom">下から</option>
        </select>
        <select value={blindOp.n} onChange={(e) => setBlindOp({ ...blindOp, n: +e.target.value })} style={{ padding: "5px 6px", borderRadius: 6, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontFamily: "inherit" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n}枚
            </option>
          ))}
        </select>
        <span>を</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
        {[
          ["hand", "手札へ"],
          ["mana", "マナへ"],
          ["grave", "墓地へ"],
          ["shield", "シールドへ（裏）"],
        ].map(([to, l]) => (
          <button key={to} onClick={() => blindMove(to)} style={sbtn(false)}>
            {l}
          </button>
        ))}
        <button onClick={() => shuffleZone("deck")} style={sbtn(false)}>
          <Shuffle size={14} />
          シャッフル
        </button>
      </div>
    </div>
  );
  const zoneWrap = (k, title, children) => (
    <div data-zone={k} style={{ borderRadius: 8, padding: "0 4px", margin: "0 -4px", ...zoneBox(k) }}>
      <div style={label}>
        {title}
        <span style={{ flex: 1 }} />
        {st.z[k].length > 0 && (
          <button onClick={() => openList(k)} style={mini}>
            一覧
          </button>
        )}
      </div>
      {children}
    </div>
  );
  // 担当 zonemark：自分の手札以外のゾーン（マナ・墓地・表向きのシールド・超次元）で、いま使えるカード（id → 印の文字）。盤面が変わった時だけ計算する
  const zoneMarks = useMemo(() => {
    const m = new Map();
    if (vs && vsTurn === "opp") return m;
    if (st.atk || st.oppAtk) return m;
    ["mana", "grave", "shield", "hyper"].forEach((z) =>
      (st.z[z] || []).forEach((id) => {
        const cd = st.cards[id];
        if (!cd || !cd.c || (z === "shield" && !cd.up)) return;
        try {
          const ok = zoneOpts(id, z).filter((o) => !zoneNg(o));
          if (!ok.length) return;
          const names = [...new Set(ok.map((o) => zmInfo(o, z).badge))];
          m.set(id, names.length > 1 && names.includes("唱える") && names.includes("出せる") ? "使える" : names[0]);
        } catch (e) {
          /* 読めないカードは印を付けない */
        }
      })
    );
    return m;
  }, [st, vs, vsTurn, opt.payMana]); // eslint-disable-line react-hooks/exhaustive-deps
  // 担当 zonemark：ゾーンの束（マナ・墓地）にまとめて出す印（1枚ならその名前、何枚もなら「使える○」）
  const zoneMarkOf = (k) => {
    const ids = (st.z[k] || []).filter((id) => zoneMarks.has(id));
    if (!ids.length) return null;
    const names = [...new Set(ids.map((id) => zoneMarks.get(id)))];
    return names.length === 1 && ids.length === 1 ? names[0] : names.length === 1 ? `${names[0]}${ids.length}` : `使える${ids.length}`;
  };
  const pileBox = (k) => {
    const n = st.z[k].length;
    const face = k === "grave" ? st.z[k][n - 1] : k === "hyper" ? st.z[k][0] : null;
    return (
      <div key={k} data-zone={k} {...pileProps(k)} style={{ position: "relative", textAlign: "center", cursor: "pointer", borderRadius: 6, padding: 2, userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", ...zoneBox(k) }}>
        {zoneMarkOf(k) && <ZmRing r={6} />}
        {zoneMarkOf(k) && <ZmBadge label={zoneMarkOf(k)} /> /* 担当 zonemark */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          {n === 0 ? <div style={{ width: 40, height: 56, borderRadius: 4, border: `1.5px dashed ${P.line}` }} /> : face ? <CardImage card={st.cards[face].c} name={st.cards[face].n} width={40} /> : <CardBack w={40} />}
        </div>
        <div style={{ fontSize: 10.5, color: P.sub, lineHeight: 1.3, marginTop: 1 }}>
          {SHORT[k]} <b style={{ color: P.text }}>{n}</b>
        </div>
      </div>
    );
  };
  const hasHyper = rows.some((x) => cardZone(x.c) === "hyper") || !!(st.z.hyper || []).length; // 担当 qa3：ゾロ・ア・スタートで置かれたカードも見えるように
  const hasGr = rows.some((x) => cardZone(x.c) === "gr");

  const selCard = sel && st.cards[sel];
  const selFrom = sel && (zoneOf(st, sel) || (parentOf(st, sel) ? "under" : null));
  const selHidden = selCard && !selCard.up && (selFrom === "shield" || selFrom === "deck" || selFrom === "gr" || selFrom === "look");
  const dests = selCard
    ? ["hand", "battle", "mana", "grave"]
        .concat(cardZone(selCard.c) === "hyper" ? ["hyper"] : [])
        .concat(cardZone(selCard.c) === "gr" ? ["gr"] : [])
        .filter((k) => k !== selFrom)
    : [];

  // 非公開のカード（山札と裏向きのシールド）と、引く確率
  const hidden = (() => {
    const by = {};
    const add = (id, k) => {
      const c = st.cards[id];
      (by[c.n] = by[c.n] || { n: c.n, deck: 0, shield: 0 })[k]++;
    };
    st.z.deck.forEach((id) => add(id, "deck"));
    st.z.shield.filter((id) => !st.cards[id].up).forEach((id) => add(id, "shield"));
    const list = Object.values(by).sort((a, b) => b.deck - a.deck || a.n.localeCompare(b.n, "ja"));
    return { total: list.reduce((s, x) => s + x.deck + x.shield, 0), list };
  })();

  const pileIds = pile === "under" ? (selCard ? selCard.under : []) : pile && st.z[pile] ? st.z[pile] : [];
  const pileTitle = pile && (pile === "under" ? `重なっているカード（${pileIds.length}枚）` : `${ZN[pile]}（${pileIds.length}枚）`);

  // 高さが変わるたびに state に入れる（ref コールバックで ResizeObserver を付ける）
  const watchH = (set) => (el) => {
    if (!el || el._ro || typeof ResizeObserver === "undefined") return;
    el._ro = new ResizeObserver(() => set(el.offsetHeight));
    el._ro.observe(el);
  };
  const oppCard = (n) => (n && cardDb ? findCard(cardDb, n) : null);
  const dockAny = !!(fx || st.z.look.length || st.atk || st.oppAtk || st.kiri || vsWait || vsReqs.length);
  // シールド1枚：表向きは前の表向きに少し重ねて詰める。あとから増えた裏向きのシールドは色の枠と「追」の印
  const exo = exOwners(st);
  // カードに出す常在効果の表示：パワー・ブレイク数・与えられたキーワード・効果を出している側の枠
  const bstats = boardStats(st);
  const statFor = (id) => {
    const r = bstats[id];
    if (!r) return null;
    const baseBreaks = breakCount(st.cards[id].c);
    const granted = [];
    r.fx.forEach((x) => x.on && x.b.kws.forEach((k) => !keywordsOf(st.cards[id].c).has(k) && kwAbbr(k) && !granted.includes(kwAbbr(k)) && granted.push(kwAbbr(k))));
    const gs = [...r.give, ...r.fx.filter((x) => x.self).map((x) => ({ b: x.b, on: x.on }))];
    const srcState = gs.length ? (gs.some((g) => g.on) ? "on" : gs.some((g) => g.on === null) ? "unk" : "off") : null;
    return { power: r.power, base: r.base, breaks: r.breaks, breaksUp: r.breaks > baseBreaks, granted, srcState };
  };
  // バトルゾーンのクリーチャー：EXライフのシールドを持っていれば、同じ色の「EX×数」を付ける
  // ハイパーモード解放中の印
  const hyTag = (id) =>
    st.cards[id].hy ? (
      <span style={{ position: "absolute", right: -4, top: -6, zIndex: 4, padding: "0 5px", borderRadius: 8, background: "linear-gradient(135deg,#e0457b,#f2a33a)", color: "#fff", fontSize: 9.5, fontWeight: 800, lineHeight: "16px", border: "1.5px solid #fff", pointerEvents: "none" }}>ハイパー</span>
    ) : null;
  // 封印：ついている数（封印されたクリーチャーは能力がなく、攻撃・ブロックできず、選ばれない）
  const slTag = (id) =>
    (st.cards[id].seal || []).length ? (
      <span title="封印：コマンドが出ると1つ外れる" style={{ position: "absolute", left: "50%", bottom: -6, transform: "translateX(-50%)", zIndex: 4, padding: "0 5px", borderRadius: 8, background: "#4a4a5a", color: "#fff", fontSize: 9.5, fontWeight: 800, lineHeight: "16px", border: "1.5px solid #fff", pointerEvents: "none", whiteSpace: "nowrap" }}>封印{st.cards[id].seal.length}</span>
    ) : null;
  // 装備・クロス：ウエポン・クロスギアに、付けているクリーチャーを出す
  const eqTag = (id) => {
    const t = st.cards[id].cross;
    if (t == null || !st.cards[t] || !st.z.battle.includes(t)) return null;
    const w = /ドラグハート/.test((st.cards[id].c && st.cards[id].c.t) || "") ? "装備" : "クロス";
    return <span title={`《${st.cards[t].n}》に${w}`} style={{ position: "absolute", left: "50%", top: -7, transform: "translateX(-50%)", zIndex: 4, maxWidth: "110%", overflow: "hidden", textOverflow: "ellipsis", padding: "0 4px", borderRadius: 8, background: "#7a5a12", color: "#fff", fontSize: 9, fontWeight: 800, lineHeight: "15px", border: "1.5px solid #fff", pointerEvents: "none", whiteSpace: "nowrap" }}>{w}→{st.cards[t].n.slice(0, 6)}</span>;
  };
  // オーラ：付いているオーラは、付いているクリーチャーの右に小さく重ねて出す（上から付けた順。押す・動かすとそのオーラだけ）
  const auraList = (h) => st.z.battle.filter((g) => st.cards[g].aura === h && st.cards[g].c);
  const auraHidden = new Set(st.z.battle.filter((g) => st.cards[g].aura != null && st.z.battle.includes(st.cards[g].aura)));
  const auraW = (bw) => Math.max(26, Math.round(bw * 0.5));
  const auraStack = (h, bw) => {
    const au = auraList(h);
    if (!au.length) return null;
    const w = auraW(bw);
    const hh = Math.round(w * 1.4);
    const step = au.length <= 2 ? hh + 2 : Math.max(10, Math.round((bw * 1.4 - hh) / (au.length - 1)));
    return (
      <div key={h + "aura"} data-aura-of={h} title={`付いているオーラ：${au.map((g) => `《${st.cards[g].n}》`).join("")}`} style={{ position: "relative", width: w, height: hh + step * (au.length - 1), marginLeft: -4, alignSelf: "center", flexShrink: 0 }}>
        {au.map((g, i) => (
          <div key={g} style={{ position: "absolute", left: 0, top: i * step, zIndex: 1 + i, borderRadius: 3, boxShadow: "0 0 0 1.5px #8a4fd1" }}>
            <PlayCard card={{ ...st.cards[g], tap: false }} w={w} cid={g} onPointerDown={startDrag(g)} dragging={drag && drag.id === g} tag={fxTag(g)} mark={multi ? multi.indexOf(g) + 1 : 0} glow={hiOf(g, "battle")} />
          </div>
        ))}
        <span style={{ position: "absolute", left: "50%", top: -7, transform: "translateX(-50%)", zIndex: 9, padding: "0 4px", borderRadius: 7, background: "#8a4fd1", color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "14px", border: "1.5px solid #fff", whiteSpace: "nowrap", pointerEvents: "none" }}>オーラ{au.length}</span>
      </div>
    );
  };
  const exTag = (id) => {
    const e = exo.of[id];
    if (!e) return null;
    return <span style={{ position: "absolute", left: -4, top: -6, zIndex: 4, padding: "0 5px", borderRadius: 8, background: EX_COLORS[e.k % EX_COLORS.length], color: "#fff", fontSize: 9.5, fontWeight: 800, lineHeight: "16px", border: "1.5px solid #fff", pointerEvents: "none", whiteSpace: "nowrap" }}>EX×{e.n}</span>;
  };
  const shieldCard = (id, i, w, glow) => {
    const c = st.cards[id];
    const prev = i > 0 ? st.cards[st.z.shield[i - 1]] : null;
    const packed = c.up && prev && prev.up;
    const ex = exo.own[id];
    const added = !c.up && !c.sh0 && !ex;
    const exC = ex ? EX_COLORS[ex.k % EX_COLORS.length] : null;
    return (
      <div key={id} title={ex ? `《${st.cards[ex.owner].n}》のEXライフ` : undefined} style={{ position: "relative", flexShrink: 0, marginLeft: packed ? -Math.round(w * 0.45) : 0, borderRadius: Math.max(3, w / 14), outline: exC ? `2px solid ${exC}` : added ? `2px solid ${SH_ADD}` : "none", outlineOffset: 1 }}>
        <PlayCard card={c} w={w} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} glow={glow || (zoneMarks.has(id) ? "zone" : undefined) /* 担当 zonemark */} />
        {!glow && zoneMarks.has(id) && <ZmBadge label={zoneMarks.get(id)} /> /* 担当 zonemark */}
        {ex && (
          <span style={{ position: "absolute", left: "50%", bottom: 2, transform: "translateX(-50%)", zIndex: 3, display: "flex", alignItems: "center", gap: 1, padding: "0 2px", borderRadius: 7, background: exC, pointerEvents: "none" }}>
            <span style={{ display: "block", width: 14, height: 14, borderRadius: 7, overflow: "hidden", flexShrink: 0 }}>
              <CardImage card={st.cards[ex.owner].c} name={st.cards[ex.owner].n} width={14} />
            </span>
            <span style={{ color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "14px" }}>EX</span>
          </span>
        )}
        {added && <span style={{ position: "absolute", right: -3, top: -5, zIndex: 3, minWidth: 14, height: 14, padding: "0 2px", borderRadius: 7, background: SH_ADD, color: "#fff", fontSize: 9, fontWeight: 800, lineHeight: "14px", textAlign: "center", pointerEvents: "none" }}>追</span>}
        {(c.under || []).length > 0 && (
          <span title={`シールドの束（${c.under.length + 1}枚で1つ）`} style={{ position: "absolute", left: 1, top: -5, zIndex: 3, minWidth: 14, height: 14, padding: "0 3px", borderRadius: 7, background: "#6a4fb3", color: "#fff", fontSize: 9, fontWeight: 800, lineHeight: "14px", textAlign: "center", pointerEvents: "none" }}>
            束{c.under.length + 1}
          </span>
        )}
      </div>
    );
  };
  // プレイマット：上に白い（暗い画面では黒い）幕をかけて、カードや文字を読みやすくする
  const matDef = MATS.find((m) => m.id === opt.mat);
  const matBg = matDef && matDef.id !== "none" ? (matDef.id === "img" ? (matImg ? `url("${matImg}") center / cover no-repeat` : null) : matDef.bg) : null;
  const veil = Math.max(0, Math.min(90, opt.matVeil ?? 45)) / 100;
  const veilC = P.bg && /^#[0-3]/.test(P.bg) ? "0,0,0" : "255,255,255";

  // ---------- 盤面（シンプル表示）：向かい合わせ。上に相手、真ん中に区切り、下に自分（バトルゾーン → シールド → マナ・墓地・山札 → 手札） ----------
  // 横長の画面（スマホの横向き・タブレット・パソコン）は、左に盤面、右にマナ・墓地・山札と手札を並べる
  const wide = vp.w > vp.h && vp.w >= 640;
  const shortH = vp.h < 560;
  const boardW = wide ? vp.w - 24 : Math.min(vp.w, 704) - 24;
  const sideW = wide ? Math.max(270, Math.min(440, Math.round(boardW * 0.4))) : boardW;
  const fieldW = wide ? boardW - sideW - 10 : boardW;
  // 効果で選んでいるときの光らせ方（複数選択の間は出さない）
  const hiOf = (id, zone) => (multi || !pickHi || !pickHi.from.has(zone) ? undefined : pickHi.sel.has(id) ? "on" : pickHi.cands.has(id) ? "cand" : "dim");
  const pickZone = (k) => !!(pickHi && !multi && pickHi.from.has(k));
  const backS = (k, w, extra) => <span key={k} style={{ width: w, height: Math.round(w * 1.4), borderRadius: 2, background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "1px solid #c9a64a", flexShrink: 0, boxSizing: "border-box", ...extra }} />;
  const OPP_TINT = "42,63,122";
  const ME_TINT = "181,67,46";
  const oppBoard = () => {
    const atkDrop = !!(drag && drag.atk);
    const over = atkDrop && drag.over === "opp" && drag.oppc == null;
    const box = {
      position: "relative",
      borderRadius: 14,
      padding: wide && shortH ? "4px 8px" : "6px 8px",
      background: `linear-gradient(180deg, rgba(${OPP_TINT},.18), rgba(${OPP_TINT},.05))`,
      border: `1.5px solid ${over ? "#e0533d" : atkDrop ? "rgba(224,83,61,.7)" : `rgba(${OPP_TINT},.28)`}`,
      boxShadow: over ? "0 0 0 3px rgba(224,83,61,.35), 0 0 18px rgba(224,83,61,.5)" : atkDrop ? "0 0 10px rgba(224,83,61,.3)" : "none",
      transition: "box-shadow .15s, border-color .15s",
    };
    const hint = atkDrop && <span style={{ position: "absolute", right: 8, bottom: -9, zIndex: 2, padding: "0 8px", borderRadius: 8, background: "#e0533d", color: "#fff", fontSize: 10, fontWeight: 800, lineHeight: "17px", pointerEvents: "none", whiteSpace: "nowrap" }}>ここで離すと攻撃</span>;
    if (!vs)
      return (
        <div data-zone="opp" style={{ ...box, display: "flex", alignItems: "center", gap: 6 }}>
          <b style={{ fontSize: 12, whiteSpace: "nowrap" }}>相手</b>
          <span style={{ display: "flex", gap: 2 }}>{Array.from({ length: Math.min(st.opp, 10) }, (_, i) => backS(i, 13))}</span>
          <b style={{ fontSize: 13 }}>{st.opp}</b>
          <button onClick={() => oppShield(-1)} style={{ ...mini, padding: "0 7px", minWidth: 32, minHeight: 28, fontSize: 14 }} aria-label="相手のシールドを減らす">
            −
          </button>
          <button onClick={() => oppShield(1)} style={{ ...mini, padding: "0 7px", minWidth: 32, minHeight: 28, fontSize: 14 }} aria-label="相手のシールドを増やす">
            ＋
          </button>
          <span style={{ flex: 1 }} />
          {st.win > 0 && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, whiteSpace: "nowrap" }}>{st.win}ターン目に勝ち</span>}
          {!st.oppAtk && (
            <button onClick={oppAttack} style={{ ...mini, whiteSpace: "nowrap", minHeight: 28, padding: "1px 10px" }}>
              相手の攻撃
            </button>
          )}
          {hint}
        </div>
      );
    const o = oppSnap;
    if (!o)
      return (
        <div data-zone="opp" style={{ ...box, fontSize: 12.5, color: P.sub, display: "flex", alignItems: "center", gap: 8 }}>
          <span className="dmSpin" />
          <span>
            <b style={{ color: P.text }}>相手</b>：{vs.first ? "相手の画面を読み込んでいます…" : "相手を待っています。同じ合言葉を入れてもらってください"}
          </span>
        </div>
      );
    const civ = {};
    o.mana.forEach((m) => {
      const c = oppCard(m.n);
      (c ? civsOf(c) : []).forEach((x) => (civ[x] = (civ[x] || 0) + 1));
    });
    const chip = (label, val, onClick, extra) => (
      <button onClick={onClick} disabled={!onClick} style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "1px 6px", borderRadius: 10, border: `1px solid rgba(${OPP_TINT},.3)`, background: P.card, color: P.text, fontSize: 11, fontFamily: "inherit", cursor: onClick ? "pointer" : "default", whiteSpace: "nowrap", ...extra }}>
        <span style={{ color: P.sub, fontSize: 9.5 }}>{label}</span>
        <b>{val}</b>
      </button>
    );
    const ow = wide && shortH ? 32 : vp.h >= 780 || wide ? 42 : 38;
    const thinking = vsTurn === "opp";
    const inline = wide && shortH;
    // 相手の状態：相手のターンは「考え中」の点が動く。自分の攻撃に相手が答えるのを待っている間は黄色で点滅
    const status = (thinking || vsWait) && (
      <>
        {thinking && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: 10.5, padding: "0 7px", borderRadius: 8, background: `rgb(${OPP_TINT})`, color: "#fff", fontWeight: 700, whiteSpace: "nowrap" }}>
            {`相手のターン${o.turn ? `（${o.turn}）` : ""}`}
            <span className="dmDots" aria-hidden="true" />
          </span>
        )}
        {vsWait && (
          <span className="dmPulse" style={{ fontSize: 10.5, padding: "0 7px", borderRadius: 8, background: "#d9a400", color: "#fff", fontWeight: 700, whiteSpace: "nowrap" }}>
            相手が選んでいます
          </span>
        )}
      </>
    );
    const shields = (
      <div style={{ display: "flex", alignItems: "center", gap: 3, justifyContent: "center" }}>
        {o.shield.map((n, i) => {
          const sxv = Array.isArray(o.sx) ? o.sx[i] : 0;
          const added = sxv === 1;
          const exC = sxv >= 2 ? EX_COLORS[(sxv - 2) % EX_COLORS.length] : null;
          const packed = n && i > 0 && o.shield[i - 1];
          const sbn = Array.isArray(o.sb) ? o.sb[i] || 0 : 0;
          const c = n ? oppCard(n) : null;
          return (
            <span key={"s" + i} title={sbn ? `シールドの束（${sbn + 1}枚で1つ）` : undefined} className="dmCard" style={{ position: "relative", display: "inline-flex", marginLeft: packed ? -9 : 0, borderRadius: 3, outline: exC ? `2px solid ${exC}` : added && !n ? `2px solid ${SH_ADD}` : "none", outlineOffset: 1 }}>
              {n ? c ? <CardImage card={c} name={n} width={20} onClick={() => onZoom({ c, n })} /> : <CardBack w={20} /> : backS("b", 20)}
              {sbn > 0 && <span style={{ position: "absolute", left: -2, top: -4, padding: "0 3px", borderRadius: 6, background: "#6a4fb3", color: "#fff", fontSize: 8, fontWeight: 800, lineHeight: "11px" }}>束{sbn + 1}</span>}
            </span>
          );
        })}
        <span style={{ fontSize: 10.5, color: P.sub, marginLeft: 4 }}>シールド</span>
        <b style={{ fontSize: 13 }}>{o.shield.length}</b>
        {st.win > 0 && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, marginLeft: 6 }}>勝ち（{st.win}ターン目）</span>}
        {st.lose && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, marginLeft: 6 }}>負け</span>}
      </div>
    );
    return (
      <div data-zone="opp" style={box}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          <b style={{ fontSize: 12.5 }}>相手</b>
          {inline && status}
          {inline && shields}
          <span style={{ flex: 1 }} />
          {chip(
            "マナ",
            <>
              {o.mana.filter((m) => !m.tap).length}/{o.mana.length}
              {Object.entries(civ).map(([k, v]) => (
                <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 1, marginLeft: 2, fontWeight: 400, fontSize: 9.5, color: P.sub }}>
                  <CivDots civs={[k]} size={6} />
                  {v}
                </span>
              ))}
            </>,
            () => setOppList("mana"),
            { gap: 2 }
          )}
          {chip("墓地", o.grave.length, o.grave.length ? () => setOppList("grave") : null)}
          {chip("手札", o.hand)}
          {chip("山札", o.deck)}
        </div>
        {!inline && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap", justifyContent: "center" }}>
            {status}
            {shields}
          </div>
        )}
        <div style={{ display: "flex", gap: 5, marginTop: 4, minHeight: Math.round(ow * 1.4) + 4, alignItems: "center", justifyContent: "center", flexWrap: "wrap", padding: "3px 0", borderRadius: 10, background: `rgba(${OPP_TINT},.07)` }}>
          {o.battle.map((b, i) => {
            const c = oppCard(b.n);
            const tgt = atkDrop;
            const on = tgt && drag.oppc === i;
            // 零龍星雲（儀）は《滅亡の起源 零無》の横に小さくまとめる
            const isRit = (x) => { const xc = x && x.n && oppCard(x.n); return !!xc && /零龍星雲/.test(xc.t || ""); };
            const zmI = o.battle.findIndex((x) => x.n === "滅亡の起源 零無");
            if (zmI >= 0 && isRit(b)) return null;
            if (typeof b.au === "number" && o.battle[b.au]) return null; // オーラは付いているクリーチャーの横に出す
            const oau = o.battle.map((x, j) => (x && x.au === i ? j : -1)).filter((j) => j >= 0);
            const aw = Math.max(22, Math.round(ow * 0.5));
            const astep = oau.length <= 2 ? Math.round(aw * 1.4) + 2 : Math.max(9, Math.round((ow * 1.4 - aw * 1.4) / (oau.length - 1)));
            const auraEl = oau.length > 0 && (
              <div key={"au" + i} title={`付いているオーラ：${oau.map((j) => `《${o.battle[j].n}》`).join("")}`} style={{ position: "relative", width: aw, height: Math.round(aw * 1.4) + astep * (oau.length - 1), marginLeft: -3, alignSelf: "center", flexShrink: 0 }}>
                {oau.map((j, k) => {
                  const xc = o.battle[j].n && oppCard(o.battle[j].n);
                  return (
                    <div key={j} data-oppc={j} style={{ position: "absolute", left: 0, top: k * astep, zIndex: 1 + k, borderRadius: 3, boxShadow: "0 0 0 1.5px #8a4fd1" }}>
                      {xc ? <CardImage card={xc} name={o.battle[j].n} width={aw} onClick={() => onZoom({ c: xc, n: o.battle[j].n })} /> : <CardBack w={aw} />}
                    </div>
                  );
                })}
                <span style={{ position: "absolute", left: "50%", top: -7, transform: "translateX(-50%)", zIndex: 9, padding: "0 4px", borderRadius: 7, background: "#8a4fd1", color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "14px", border: "1.5px solid #fff", whiteSpace: "nowrap", pointerEvents: "none" }}>オーラ{oau.length}</span>
              </div>
            );
            const ritEl = i === zmI && o.battle.some(isRit) && (
              <div key={"rit" + i} title="零龍星雲（儀）" style={{ display: "grid", gridTemplateColumns: `repeat(2, ${Math.round(ow * 0.45)}px)`, gap: 3, alignSelf: "center" }}>
                {o.battle.map((x, j) => (isRit(x) ? <div key={j} data-oppc={j}><WideCard card={oppCard(x.n)} name={x.n} width={Math.round(ow * 0.45)} onClick={() => onZoom({ c: oppCard(x.n), n: x.n })} /></div> : null))}
              </div>
            );
            return [
              <div key={"b" + i} data-oppc={i} className="dmCard" style={{ position: "relative", borderRadius: 4, boxShadow: on ? "0 0 0 3px #e0533d, 0 0 14px rgba(224,83,61,.8)" : tgt ? "0 0 0 2px rgba(224,83,61,.55)" : "none", transition: "box-shadow .15s" }}>
                <div style={{ transform: b.tap ? "rotate(90deg)" : "none", margin: b.tap ? `0 ${(ow * 0.2) | 0}px` : 0, flexShrink: 0, transition: "transform .25s ease" }}>{c ? <WideCard card={c} name={b.n} width={ow} onClick={() => onZoom({ c, n: b.n })} /> : <CardBack w={ow} />}</div>
                {c && c.p && !b.nc && <span style={{ position: "absolute", left: "50%", bottom: 3, transform: "translateX(-50%)", padding: "0 3px", borderRadius: 5, background: typeof b.p === "number" && b.p > (parseInt(String(c.p).replace(/[^\d]/g, ""), 10) || 0) ? "rgba(30,120,60,.92)" : "rgba(20,20,30,.82)", color: "#fff", fontSize: 9, fontWeight: 800, pointerEvents: "none" }}>{typeof b.p === "number" ? b.p : c.p}</span>}
                {typeof b.b === "number" && b.b >= 2 && <span style={{ position: "absolute", left: -4, top: "38%", padding: "0 3px", borderRadius: 6, background: "#2b2a33", color: "#fff", border: "1px solid #fff", fontSize: 8.5, fontWeight: 800, pointerEvents: "none" }}>{b.b >= 99 ? "全" : `×${b.b}`}</span>}
                {b.hy ? <span style={{ position: "absolute", bottom: -4, right: -4, zIndex: 3, padding: "0 3px", borderRadius: 6, background: "linear-gradient(135deg,#e0457b,#f2a33a)", color: "#fff", fontSize: 8, fontWeight: 800, border: "1px solid #fff" }}>ハイパー</span> : null}
                {b.u > 0 && (
                  <span onClick={() => b.un && setOppUnder({ n: b.n, un: b.un })} style={{ position: "absolute", top: -4, right: -4, fontSize: 9, background: P.text, color: P.bg, borderRadius: 6, padding: "0 4px", cursor: b.un ? "pointer" : "default" }}>
                    +{b.u}
                  </span>
                )}
                {typeof b.ex === "number" && <span style={{ position: "absolute", top: -5, left: -4, fontSize: 8.5, fontWeight: 800, color: "#fff", background: EX_COLORS[b.ex % EX_COLORS.length], border: "1px solid #fff", borderRadius: 6, padding: "0 3px", pointerEvents: "none" }}>EX</span>}
{b.sl > 0 && <span style={{ position: "absolute", bottom: -5, left: "50%", transform: "translateX(-50%)", fontSize: 8.5, fontWeight: 800, color: "#fff", background: "#4a4a5a", border: "1px solid #fff", borderRadius: 6, padding: "0 3px", pointerEvents: "none", whiteSpace: "nowrap" }}>封印{b.sl}</span>}
              </div>,
              auraEl,
              ritEl,
            ];
          })}
          {!o.battle.length && <span style={{ fontSize: 11, color: P.sub }}>相手のバトルゾーン（なし）</span>}
        </div>
        {hint}
      </div>
    );
  };
  // 真ん中の区切り：いまどちらのターンか
  const centerLine = () => {
    const opp = vs && vsTurn === "opp";
    const t = vs ? (vsTurn === "me" ? "あなたのターン" : vsTurn === "opp" ? "相手のターン" : "待っています") : st.turn ? `あなたのターン・${st.turn}ターン目${st.ended ? "（終了）" : ""}` : "ゲーム開始前";
    const col = opp ? `rgb(${OPP_TINT})` : P.accent;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 4px", pointerEvents: "none" }}>
        <span style={{ flex: 1, height: 2, borderRadius: 1, background: `linear-gradient(90deg, transparent, ${col})`, opacity: 0.55 }} />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10.5, fontWeight: 800, letterSpacing: ".06em", color: col, whiteSpace: "nowrap" }}>
          <span style={{ width: 7, height: 7, borderRadius: 4, background: col, transform: opp ? "translateY(-3px)" : "translateY(3px)", transition: "transform .3s" }} />
          {t}
        </span>
        <span style={{ flex: 1, height: 2, borderRadius: 1, background: `linear-gradient(270deg, transparent, ${col})`, opacity: 0.55 }} />
      </div>
    );
  };
  const myBattle = () => {
    // 零龍星雲（儀）は《滅亡の起源 零無》の横に小さく重ねて表示する（盤面を見やすく）
    const zmId = st.z.battle.find((id) => st.cards[id].zm);
    const rits = zmId != null ? st.z.battle.filter((id) => st.cards[id].up && /零龍星雲/.test((st.cards[id].c && st.cards[id].c.t) || "")) : [];
    const ids = st.z.battle.filter((id) => !rits.includes(id) && !auraHidden.has(id));
    const avail = fieldW - 16;
    const base = wide ? (shortH ? 44 : Math.round(Math.min(96, Math.max(56, vp.h * 0.1)))) : Math.round(Math.min(84, Math.max(52, vp.h * 0.078)));
    const per = (w) => ids.reduce((a, id) => a + (st.cards[id].tap ? Math.round(w * 1.4) : w) + 6 + (auraList(id).length ? auraW(w) + 2 : 0), 0) + (rits.length ? Math.round(w * 0.9) + 8 : 0);
    let bw = base;
    while (bw > 38 && per(bw) > avail) bw -= 2;
    const ritW = Math.round(bw * 0.45);
    return (
      <div data-zone="battle" style={{ position: "relative", flex: 1, minHeight: Math.round(bw * 1.4) + 26, borderRadius: 14, padding: "17px 6px 7px", background: `radial-gradient(ellipse at 50% 55%, rgba(${ME_TINT},.02), rgba(${ME_TINT},.08))`, border: `1px solid rgba(${ME_TINT},.2)`, display: "flex", flexDirection: "column", justifyContent: "center", boxSizing: "border-box", transition: "box-shadow .15s", ...zoneGlow("battle") }}>
        <span style={{ position: "absolute", left: 10, top: 2, fontSize: 10, color: P.sub, pointerEvents: "none" }}>バトルゾーン {ids.length}</span>
        {ids.length > 0 && (
          <button onClick={() => openList("battle")} style={{ ...mini, position: "absolute", right: 6, top: 2, fontSize: 10, padding: "0 7px", lineHeight: "15px" }}>
            一覧
          </button>
        )}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", alignItems: "center", rowGap: 8 }}>
          {ids.map((id) => [
            <div key={id} style={{ position: "relative" }}>
              <PlayCard field card={st.cards[id]} w={bw} power stat={statFor(id)} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} onAttack={canAttack(id) ? () => attack(id, sickOf(id) && !plHaste(id) ? "creature" : "player") : null} onBlock={canBlock(id) ? () => block(id) : null} glow={hiOf(id, "battle")} />
              {exTag(id)}
              {hyTag(id)}
              {slTag(id)}
              {eqTag(id)}
            </div>,
            auraStack(id, bw),
            id === zmId && rits.length > 0 && (
              <div key={id + "rit"} title="零龍星雲（儀）" style={{ display: "grid", gridTemplateColumns: `repeat(2, ${ritW}px)`, gap: 3, marginLeft: -2, alignSelf: "center" }}>
                {rits.map((r) => (
                  <PlayCard key={r} field card={st.cards[r]} w={ritW} cid={r} onPointerDown={startDrag(r)} dragging={drag && drag.id === r} tag={fxTag(r)} glow={hiOf(r, "battle")} />
                ))}
              </div>
            ),
          ])}
          {!ids.length && <span style={{ fontSize: 11.5, color: P.sub, alignSelf: "center" }}>手札のカードをここへ動かすと出せます</span>}
        </div>
      </div>
    );
  };
  const myShields = () => {
    const sw = wide && shortH ? 24 : Math.round(Math.min(46, Math.max(28, vp.h * (wide ? 0.05 : 0.04))));
    return (
      <div data-zone="shield" style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 12, background: `rgba(${OPP_TINT},.06)`, transition: "box-shadow .15s", ...zoneGlow("shield") }}>
        <span style={{ fontSize: 10.5, color: P.sub, whiteSpace: "nowrap" }}>シールド</span>
        <b style={{ fontSize: 13, marginRight: 4 }}>{st.z.shield.length}</b>
        <div style={{ display: "flex", flex: 1, minWidth: 0, overflowX: "auto", minHeight: Math.round(sw * 1.4) + 8, alignItems: "center" }}>
          <div style={{ display: "flex", gap: 4, alignItems: "center", margin: "0 auto", padding: "4px 2px" }}>{st.z.shield.map((id, i) => shieldCard(id, i, sw, hiOf(id, "shield")))}</div>
        </div>
      </div>
    );
  };
  const resRow = () => (
    <div style={{ display: "flex", gap: 6, alignItems: "stretch" }}>
      <div data-zone="mana" onClick={() => openList("mana")} style={{ position: "relative", flexShrink: 0, width: 74, borderRadius: 37, padding: "5px 0", textAlign: "center", cursor: "pointer", background: P.card, border: `2px solid ${P.accent}`, transition: "box-shadow .15s", ...zoneGlow("mana", pickZone("mana")) }}>
        <div style={{ fontSize: 9.5, color: P.sub, lineHeight: 1 }}>マナ</div>
        <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.15 }}>
          {untappedMana}
          <span style={{ fontSize: 11, color: P.sub }}>/{st.z.mana.length}</span>
        </div>
        <div style={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap", padding: "0 4px" }}>
          {Object.entries(manaCivs).map(([v, n]) => (
            <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 1, fontSize: 9.5 }}>
              <CivDots civs={[v]} size={7} />
              {n}
            </span>
          ))}
        </div>
        {zoneMarkOf("mana") && <ZmRing r={37} />}
        {zoneMarkOf("mana") && <ZmBadge label={zoneMarkOf("mana")} /> /* 担当 zonemark */}
      </div>
      {[
        ["grave", "墓地"],
        ["deck", "山札"],
        ...(hasHyper ? [["hyper", "超次元"]] : []),
        ...(hasGr ? [["gr", "超GR"]] : []),
      ].map(([k, l]) => {
        const n = st.z[k].length;
        const face = k === "grave" ? st.z[k][n - 1] : null;
        return (
          <div key={k} data-zone={k} {...pileProps(k)} style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 5, padding: "4px 6px", borderRadius: 10, cursor: "pointer", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", background: P.card, border: `1px solid ${P.line}`, transition: "box-shadow .15s", ...zoneGlow(k, pickZone(k)) }}>
            {face ? <CardImage card={st.cards[face].c} name={st.cards[face].n} width={24} /> : n ? <CardBack w={24} /> : <div style={{ width: 24, height: 34, borderRadius: 3, border: `1.5px dashed ${P.line}`, flexShrink: 0 }} />}
            <div style={{ lineHeight: 1.15, minWidth: 0 }}>
              <div style={{ fontSize: 9.5, color: P.sub, whiteSpace: "nowrap" }}>{l}</div>
              <b style={{ fontSize: 14 }}>{n}</b>
            </div>
            {zoneMarkOf(k) && <ZmRing r={10} />}
            {zoneMarkOf(k) && <ZmBadge label={zoneMarkOf(k)} /> /* 担当 zonemark */}
          </div>
        );
      })}
      {st.z.use.length > 0 && <div data-zone="use" style={{ flexShrink: 0, width: 52, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: 10, border: `1.5px dashed ${drag && drag.over === "use" ? P.accent : P.line}`, background: drag && drag.over === "use" ? P.tray : "transparent", transition: "box-shadow .15s", ...zoneGlow("use") }}>
        {st.z.use.length ? (
          st.z.use.map((id) => <PlayCard key={id} card={st.cards[id]} w={26} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} />)
        ) : (
          <>
            <Play size={14} color={P.accent} />
            <span style={{ fontSize: 9.5, color: P.sub }}>使う</span>
          </>
        )}
      </div>}
    </div>
  );
  // 手札：画面の下のふちに扇形に重ねて並べる（タップで大きく見て操作、動かしてバトルゾーンやマナへ）
  const myHand = () => {
    const ids = st.z.hand;
    const n = ids.length;
    const w = wide ? (shortH ? 52 : Math.round(Math.min(104, Math.max(64, vp.h * 0.11)))) : Math.round(Math.min(92, Math.max(58, vp.h * 0.086)));
    const h = Math.round(w * 1.4);
    const avail = (wide ? sideW : boardW) - 20;
    // 枚数が多くて重なりすぎるときは、1枚ごとに最低この幅は見えるようにして、横にスクロールできるようにする
    // （横になぞるとスクロール、上や横以外へ動かすとカードを動かせる：カードの touchAction を pan-x にする）
    const minVis = Math.round(w * 0.5);
    const scroll = n > 1 && w + (n - 1) * (minVis + 4) > avail;
    const step = n > 1 ? (scroll ? minVis : Math.min(w + 4, Math.max(minVis, (avail - w) / (n - 1) - 4))) : 0;
    return (
      <div data-zone="hand" style={{ position: "relative", borderRadius: 14, padding: "2px 4px 0", background: `linear-gradient(0deg, rgba(0,0,0,.07), rgba(0,0,0,0))`, transition: "box-shadow .15s", ...zoneGlow("hand") }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 10.5, color: P.sub, padding: "0 4px" }}>
          手札 {n}
          {scroll && <span style={{ marginLeft: 6, fontSize: 9.5, opacity: 0.85 }}>← 横にスクロール →</span>}
          <span style={{ flex: 1 }} />
          {n > 0 && (
            <button onClick={() => openList("hand")} style={{ ...mini, fontSize: 10, padding: "0 7px", lineHeight: "15px" }}>
              一覧
            </button>
          )}
        </div>
        <div className="dmHand" style={{ display: "flex", justifyContent: scroll ? "flex-start" : "center", alignItems: "flex-end", minHeight: h + 12, padding: "14px 0 2px" /* 担当 ui6：padding（まとめ書き）にそろえる。横スクロールから戻った時に上の余白が消えていた */, isolation: "isolate", ...(scroll ? { overflowX: "auto", overflowY: "hidden", overscrollBehaviorX: "contain", scrollbarWidth: "thin", padding: "14px 6px 4px" } : { overflow: "hidden" }) }}>
          {ids.map((id, i) => {
            const ov = i > 0 ? Math.round(step - w) : 0;
            const mid = (n - 1) / 2;
            const d = i - mid;
            // スクロールするときは扇形にせず、まっすぐ並べる（端のカードが下に沈まないように）
            const rot = scroll ? 0 : n > 1 ? Math.max(-12, Math.min(12, d * (n > 6 ? 2.5 : 4.5))) : 0;
            const ty = scroll ? 0 : Math.abs(d) * Math.abs(d) * (n > 6 ? 0.7 : 1.4);
            return <PlayCard key={id} card={st.cards[id]} w={w} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} glow={hiOf(id, "hand")} style={{ marginLeft: ov, transform: `translateY(${ty}px) rotate(${rot}deg)`, transformOrigin: "50% 100%", zIndex: i, ...(scroll ? { touchAction: "pan-x" } : {}) }} />;
          })}
          {!n && <span style={{ fontSize: 11.5, color: P.sub, alignSelf: "center" }}>手札はありません</span>}
        </div>
      </div>
    );
  };
  // 上：ターンと履歴・設定（横長の盤面では右の列のいちばん上に出す）
  // 上の段が狭い（幅320〜375pxの縦向き・横向きの右の列）ときは、ボタンの余白を少し詰めて「ログ」「選択」の字を省く。スマホの幅では（終了）も省く（中央の帯でわかる）
  const tbTight = (wide ? sideW : boardW) < 360;
  // 横向きの対戦（CPU対戦など）の右の列はさらに狭いので、ボタンを1行に収める（ターンの表示はその上の行。「対戦」は絵と色の点だけ）
  const tbSide = wide && !!vs && sideW < 340;
  const tbPad = tbSide ? { padding: "6px 5px" } : opt.simple ? { padding: "6px 9px" } : tbTight ? { padding: "7px 7px" } : {};
  const topBar = () => (
    <>
      {/* ターンの表示は「1…」と切らない。ボタンが1行に入らないとき（CPU対戦の幅320pxなど）は、ボタンを右寄せで2行にする */}
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: opt.simple ? 4 : 6, rowGap: 4 }}>
        <b style={{ fontSize: opt.simple ? 14 : 15, whiteSpace: "nowrap", flexShrink: 0 }}>{st.turn ? `${st.turn}ターン目${st.ended && !vs && (wide ? sideW : boardW) >= 420 ? "（終了）" : ""}` : "ゲーム開始"}</b>
        {!vs && <span style={{ fontSize: 11.5, color: P.sub, whiteSpace: "nowrap" }}>{st.first ? "先攻" : "後攻"}</span>}
        <div style={{ flex: tbSide ? "1 1 auto" : "1 1 0", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: tbSide ? 2 : opt.simple ? 4 : tbTight ? 3 : 6 }}>
        <button onClick={() => setVsOpen(true)} style={sbtn(!!vs, { whiteSpace: "nowrap", ...tbPad })} aria-label="対戦">
          <Swords size={14} />
          {tbSide ? null : "対戦"}
          {vs && <span style={{ width: 7, height: 7, borderRadius: 4, background: oppSnap && !vsErr ? "#3a9a4a" : "#d9a400" }} />}
        </button>
        <button onClick={() => setMulti(multi ? null : [])} style={sbtn(!!multi, { whiteSpace: "nowrap", ...tbPad })} aria-label="複数選択">
          <CheckSquare size={14} />
          {vs || tbTight ? null : "選択"}
        </button>
        {cpuRoom() && <CpuChatButton compact onOpen={() => setChatOpen(true)} style={{ ...sbtn(false, { whiteSpace: "nowrap", ...tbPad }), position: "relative" }} />}
        {cpuRoom() && vsPhase === "game" && (
          <button onClick={() => { if (!demoOn) flash("お手本モード：CPUの番になると、CPUのかわりに操作します（もう一度押すとやめる）", 4500); setDemoFlag(!demoOn); }} aria-label={demoOn ? "お手本をやめる" : "お手本を見せる"} style={sbtn(demoOn, { whiteSpace: "nowrap", ...tbPad, ...(demoOn ? { background: "#c25b00", borderColor: "#c25b00", color: "#fff" } : {}) })}>
            {demoOn ? "お手本中" : "お手本"}
          </button>
        )}
        {/* 対戦中はボタンが多く、ターンの表示が「5ター…」と切れていたので、ターンの（終了）を省き（下のボタンと中央の帯でわかる）、チャットも出るCPU対戦ではログを数字だけにする */}
        <button onClick={() => setShowHist(true)} style={sbtn(false, { whiteSpace: "nowrap", ...tbPad })} aria-label={`ログ ${hist.idx + (hist.off || 0) + (vs ? oppLog.length : 0)}`}>
          <History size={14} />
          {cpuRoom() || tbTight ? "" : "ログ "}{hist.idx + (hist.off || 0) + (vs ? oppLog.length : 0)}
        </button>
        <button onClick={() => setShowSet(true)} style={sbtn(false, tbPad)} aria-label="設定">
          <Settings2 size={14} />
        </button>
        </div>
      </div>
      {msg && <div style={{ fontSize: 12, color: P.accent, marginTop: 4, ...(opt.simple && wide ? { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : {}) }}>{msg}</div>}
    </>
  );
  const simpleBoard = () =>
    wide ? (
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: `minmax(0, 1fr) ${sideW}px`, gap: 10, marginTop: 6, minHeight: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
          {oppBoard()}
          {centerLine()}
          {myBattle()}
          {myShields()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          <div ref={topEl}>{topBar()}</div>
          {resRow()}
          <span style={{ flex: 1 }} />
          {myHand()}
        </div>
      </div>
    ) : (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5, width: "100%", maxWidth: 680, margin: "6px auto 0" }}>
        {oppBoard()}
        {centerLine()}
        {myBattle()}
        {myShields()}
        {resRow()}
        {myHand()}
      </div>
    );
  // 盤面の動き（出てくる・光る・考え中の点など）
  const boardCss =
    "@keyframes dmIn{from{opacity:0;scale:.86}to{opacity:1;scale:1}}.dmCard{animation:dmIn .22s ease-out}" +
    // カードを指で動かしているあいだ・盤面の置き場では、文字が選ばれて青くならないようにする（入力欄・チャットはそのまま）
    "[data-zone],[data-zone] *:not(input):not(textarea):not(select):not([contenteditable]),.dmNoSel *:not(input):not(textarea):not(select):not([contenteditable]){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
    "@keyframes dmGlow{0%,100%{opacity:1}50%{opacity:.5}}" +
    ".dmHand>.dmCard:hover{translate:0 -12px}" +
    "@keyframes dmDot{0%,20%{content:'・'}40%{content:'・・'}60%,100%{content:'・・・'}}.dmDots::after{content:'・';display:inline-block;width:2.6em;text-align:left;animation:dmDot 1.2s steps(1) infinite}" +
    "@keyframes dmPulseK{0%,100%{opacity:1}50%{opacity:.45}}.dmPulse{animation:dmPulseK 1.1s ease-in-out infinite}" +
    "@keyframes dmSpinK{to{transform:rotate(360deg)}}.dmSpin{display:inline-block;width:12px;height:12px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:dmSpinK .8s linear infinite;flex-shrink:0}" +
    "@keyframes dmBandK{0%{opacity:0;transform:scaleY(.1)}9%{opacity:1;transform:scaleY(1.06)}14%{transform:scaleY(1)}84%{opacity:1;transform:scaleY(1)}100%{opacity:0;transform:scaleY(.7)}}" +
    "@keyframes dmSlideK{0%{opacity:0;transform:translateX(60px)}12%{opacity:1;transform:translateX(0)}84%{opacity:1;transform:translateX(-6px)}100%{opacity:0;transform:translateX(-50px)}}" +
    "@keyframes dmCardInK{0%{opacity:0;transform:translateX(-50px) rotate(-8deg) scale(.8)}14%{opacity:1;transform:translateX(0) rotate(-4deg) scale(1)}100%{opacity:1;transform:rotate(-4deg)}}" +
    "@keyframes dmShineK{0%{transform:translateX(-120%)}40%,100%{transform:translateX(320%)}}" +
    "@keyframes dmRevealK{from{opacity:0;transform:translateY(-14px)}to{opacity:1;transform:none}}";
  // カードの移動の演出：前の位置から新しい位置へ弧を描いて飛び、行き先の色で光り、着いたところに波紋が広がる。
  // 表裏が変わるとき（シールド・山札へ／から）は途中で裏返る。元に戻す・まとめて大量に動くときは出さない
  useLayoutEffect(() => {
    const F = flyRef.current;
    // 傾いたカード（手札の扇）は、外枠ではなく本当の大きさと傾きを使う（外枠の中心＝カードの中心）
    const rectOfEl = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (!(r.width > 0)) return null;
      const w = el.offsetWidth || r.width;
      const h = el.offsetHeight || r.height;
      let a = 0;
      const tf = el.getAttribute("data-cid") ? getComputedStyle(el).transform : "none";
      const mm = tf && tf !== "none" && tf.match(/^matrix\(([^,]+),\s*([^,]+)/);
      if (mm) a = Math.round((Math.atan2(+mm[2], +mm[1]) * 180) / Math.PI * 10) / 10;
      return { x: r.left + r.width / 2 - w / 2, y: r.top + r.height / 2 - h / 2, w, h, r: a };
    };
    const cardRect = (id) => rectOfEl(document.querySelector(`[data-cid="${id}"]`));
    const zoneRect = (k) => rectOfEl(document.querySelector(`[data-zone="${k}"]`));
    if (F.st !== st) {
      const zonesNow = new Map();
      Object.keys(st.z).forEach((k) => st.z[k].forEach((id) => zonesNow.set(id, k)));
      const prevZ = F.zones;
      const back = F.idx != null && hist.idx < F.idx; // 元に戻した
      F.zones = zonesNow;
      F.st = st;
      F.idx = hist.idx;
      if (prevZ && !back && !opt.noAnim && !cpuMode) {
        const moved = [];
        zonesNow.forEach((z, id) => {
          const pz = prevZ.get(id);
          if (pz && pz !== z) moved.push([id, pz, z]);
        });
        if (moved.length && moved.length <= 8) {
          const add = [];
          moved.forEach(([id, pz, z], i) => {
            const from = F.rects.get(id) || F.zr[pz];
            // 出てくる時の小さな拡大（dmIn）の途中で測ると着く位置がずれるので、先に終わらせてから測る
            const dEl = document.querySelector(`[data-cid="${id}"]`);
            if (dEl && dEl.getAnimations) dEl.getAnimations().forEach((an) => an.animationName === "dmIn" && an.finish());
            const toEl = cardRect(id);
            const to = toEl || zoneRect(z);
            if (!from || !to) return;
            // 着く大きさ：カードがあればその大きさ、なければ飛び立ったカードの大きさ
            const w = toEl ? toEl.w : Math.min(from.w, 64);
            const h = toEl ? toEl.h : Math.round(w * 1.4);
            const tx = to.x + to.w / 2 - w / 2;
            const ty = to.y + to.h / 2 - h / 2;
            const fw = F.rects.get(id) ? from.w : w;
            add.push({ key: ++F.key, id, z, pz, i, r0: (F.rects.get(id) && F.rects.get(id).r) || 0, r1: (toEl && toEl.r) || 0, fx: from.x + from.w / 2 - w / 2, fy: from.y + from.h / 2 - h / 2, fs: fw / w, x: tx, y: ty, w, h, c: st.cards[id], up0: F.up.get(id) !== false, up1: st.cards[id].up !== false });
          });
          if (add.length) setFlights((f) => [...f.slice(-12), ...add]);
          // 同じ手札に残ったカードも、詰め直す位置へすっと動かす（ガクッと飛ばない）
          if (moved.some(([, pz, z]) => pz === "hand" || z === "hand")) {
            st.z.hand.forEach((id) => {
              if (prevZ.get(id) !== "hand") return;
              const was = F.rects.get(id);
              const el = document.querySelector(`[data-cid="${id}"]`);
              const now = rectOfEl(el);
              if (!was || !now || !el.animate) return;
              const dx = was.x - now.x;
              const dy = was.y - now.y;
              if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(was.r - now.r) < 0.5) return;
              const base = el.style.transform || "";
              el.animate([{ transform: `translate(${dx}px,${dy}px) ${base.replace(/rotate\([^)]*\)/, `rotate(${was.r}deg)`)}` }, { transform: base }], { duration: 260, easing: "cubic-bezier(.3,.7,.4,1)" });
            });
          }
        }
      }
    }
    // 次の移動のために、いまの位置を覚えておく
    const m = new Map();
    document.querySelectorAll("[data-cid]").forEach((el) => {
      const r = rectOfEl(el);
      if (r) m.set(el.getAttribute("data-cid"), r);
    });
    F.rects = m;
    F.zr = {};
    ["deck", "grave", "mana", "hand", "shield", "battle", "hyper", "gr", "look"].forEach((k) => (F.zr[k] = zoneRect(k)));
    F.up = new Map(Object.keys(st.cards).map((id) => [id, st.cards[id].up !== false]));
  });
  const flyLayer = flights.length ? (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, pointerEvents: "none" }}>
      <style>{flights.map((f) => `[data-cid="${f.id}"]{visibility:hidden}`).join("")}</style>
      {flights.map((f) => (
        <Flight key={f.key} f={f} onDone={() => setFlights((a) => a.filter((x) => x.key !== f.key))} />
      ))}
    </div>
  ) : null;
  return (
    <div style={{ minHeight: "100%", boxSizing: "border-box", color: P.text, ...(matBg ? { background: `linear-gradient(rgba(${veilC},${veil}), rgba(${veilC},${veil})), ${matBg}`, backgroundSize: "cover", backgroundPosition: "center" } : {}), "--dmTopB": `${topB}px`, "--dmFootH": `${footH}px`, "--dmSafeB": "0px", padding: `calc(var(--dmDemoH, 0px) + 6px) 12px ${multi ? 170 : footH + (dockMin && dockAny ? 26 : dockH) + (opt.simple ? 8 : 16)}px`, ...(opt.simple ? { display: "flex", flexDirection: "column" } : {}) }}>
      <style>{boardCss}</style>
      {flyLayer}
      {/* 上：ターンと履歴・設定 */}
      {!(opt.simple && wide) && <div ref={topEl}>{topBar()}</div>}

      {/* 対戦中：相手の見えている盤面（上に数のバー、その下に相手のシールドとバトルゾーン）。シンプル表示では下の盤面の中に出す */}
      {vs && !opt.simple && (
        <div data-zone="opp" style={{ marginTop: 8, borderRadius: 12, padding: "6px 8px", border: `1.5px solid ${drag && drag.over === "opp" ? P.accent : P.line}`, background: drag && drag.over === "opp" ? P.tray : P.card }}>
          {(() => {
            const o = oppSnap;
            const small = (n, w, k, tap, extra) => {
              const c = oppCard(n);
              return (
                <div key={k} style={{ transform: tap ? "rotate(90deg)" : "none", margin: tap ? `0 ${(w * 0.2) | 0}px` : 0, flexShrink: 0, ...extra }}>
                  {c ? <CardImage card={c} name={n} width={w} onClick={() => onZoom({ c, n })} /> : <CardBack w={w} />}
                </div>
              );
            };
            if (!o)
              return (
                <div style={{ fontSize: 12.5, color: P.sub }}>
                  <b style={{ color: P.text }}>相手</b>：{vs.first ? "相手の画面を読み込んでいます…" : "相手を待っています。同じ合言葉を入れてもらってください"}
                </div>
              );
            const civ = {};
            o.mana.forEach((m) => {
              const c = oppCard(m.n);
              (c ? civsOf(c) : []).forEach((x) => (civ[x] = (civ[x] || 0) + 1));
            });
            const chip = (label, val, onClick, extra) => (
              <button onClick={onClick} disabled={!onClick} style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 7px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 11, fontFamily: "inherit", cursor: onClick ? "pointer" : "default", whiteSpace: "nowrap", ...extra }}>
                <span style={{ color: P.sub, fontSize: 10 }}>{label}</span>
                <b>{val}</b>
              </button>
            );
            return (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                  <b style={{ fontSize: 12.5 }}>相手</b>
                  <span style={{ fontSize: 10.5, padding: "0 6px", borderRadius: 8, background: vsTurn === "opp" ? P.accent : P.tray, color: vsTurn === "opp" ? "#fff" : P.sub, fontWeight: 700 }}>{vsTurn === "opp" ? `相手のターン${o.turn ? `（${o.turn}）` : ""}` : "あなたのターン"}</span>
                  <span style={{ flex: 1 }} />
                  {chip("マナ", `${o.mana.filter((m) => !m.tap).length}/${o.mana.length}`, () => setOppList("mana"), { gap: 2 })}
                  {chip("墓地", o.grave.length, o.grave.length ? () => setOppList("grave") : null)}
                  {chip("手札", o.hand)}
                  {chip("山札", o.deck)}
                </div>
                {Object.keys(civ).length > 0 && (
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", fontSize: 10, color: P.sub, marginTop: 2 }}>
                    {Object.entries(civ).map(([k, v]) => (
                      <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                        <CivDots civs={[k]} size={7} />
                        {v}
                      </span>
                    ))}
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 4, justifyContent: "center" }}>
                  {o.shield.map((n, i) => {
                    const sxv = Array.isArray(o.sx) ? o.sx[i] : 0;
                    const added = sxv === 1;
                    const exC = sxv >= 2 ? EX_COLORS[(sxv - 2) % EX_COLORS.length] : null;
                    const packed = n && i > 0 && o.shield[i - 1];
                    const sbn = Array.isArray(o.sb) ? o.sb[i] || 0 : 0;
                    return (
                      <span key={"s" + i} title={sbn ? `シールドの束（${sbn + 1}枚で1つ）` : undefined} style={{ position: "relative", display: "inline-flex", marginLeft: packed ? -9 : 0, borderRadius: 3, outline: exC ? `2px solid ${exC}` : added && !n ? `2px solid ${SH_ADD}` : "none", outlineOffset: 1 }}>
                        {n ? small(n, 20, "s" + i) : <span style={{ width: 20, height: 28, borderRadius: 2, background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "1px solid #c9a64a" }} />}
                        {sbn > 0 && <span style={{ position: "absolute", left: -2, top: -4, padding: "0 3px", borderRadius: 6, background: "#6a4fb3", color: "#fff", fontSize: 8, fontWeight: 800, lineHeight: "11px" }}>束{sbn + 1}</span>}
                      </span>
                    );
                  })}
                  <span style={{ fontSize: 10.5, color: P.sub, marginLeft: 4 }}>シールド</span>
                  <b style={{ fontSize: 13 }}>{o.shield.length}</b>
                  {st.win > 0 && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, marginLeft: 6 }}>勝ち（{st.win}ターン目）</span>}
                  {st.lose && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, marginLeft: 6 }}>負け</span>}
                </div>
                <div style={{ display: "flex", gap: 5, marginTop: 6, minHeight: 58, alignItems: "center", justifyContent: "center", flexWrap: "wrap", padding: "4px 0", borderRadius: 8, background: P.bg }}>
                  {o.battle.map((b, i) => {
                    const c = oppCard(b.n);
                    if (typeof b.au === "number" && o.battle[b.au]) return null; // オーラは付いているクリーチャーのところに出す
                    const oau = o.battle.filter((x) => x && x.au === i && x.n);
                    return (
                      <div key={"b" + i} data-oppc={i} style={{ position: "relative", borderRadius: 4, outline: drag && drag.oppc === i ? `3px solid ${P.accent}` : "none" }}>
                        {small(b.n, 40, "b" + i, b.tap)}
                        {oau.length > 0 && <span title={oau.map((x) => `《${x.n}》`).join("")} style={{ position: "absolute", left: "50%", top: -6, transform: "translateX(-50%)", zIndex: 3, padding: "0 3px", borderRadius: 6, background: "#8a4fd1", color: "#fff", fontSize: 8, fontWeight: 800, border: "1px solid #fff", whiteSpace: "nowrap", pointerEvents: "none" }}>オーラ{oau.length}</span>}
                        {c && c.p && !b.nc && <span style={{ position: "absolute", left: "50%", bottom: 3, transform: "translateX(-50%)", padding: "0 3px", borderRadius: 5, background: typeof b.p === "number" && b.p > (parseInt(String(c.p).replace(/[^\d]/g, ""), 10) || 0) ? "rgba(30,120,60,.92)" : "rgba(20,20,30,.82)", color: "#fff", fontSize: 9, fontWeight: 800, pointerEvents: "none" }}>{typeof b.p === "number" ? b.p : c.p}</span>}
                        {typeof b.b === "number" && b.b >= 2 && <span style={{ position: "absolute", left: -4, top: "38%", padding: "0 3px", borderRadius: 6, background: "#2b2a33", color: "#fff", border: "1px solid #fff", fontSize: 8.5, fontWeight: 800, pointerEvents: "none" }}>{b.b >= 99 ? "全" : `×${b.b}`}</span>}
                        {b.hy ? <span style={{ position: "absolute", bottom: -4, right: -4, zIndex: 3, padding: "0 3px", borderRadius: 6, background: "linear-gradient(135deg,#e0457b,#f2a33a)", color: "#fff", fontSize: 8, fontWeight: 800, border: "1px solid #fff" }}>ハイパー</span> : null}
                        {b.u > 0 && (
                          <span onClick={() => b.un && setOppUnder({ n: b.n, un: b.un })} style={{ position: "absolute", top: -4, right: -4, fontSize: 9, background: P.text, color: P.bg, borderRadius: 6, padding: "0 4px", cursor: b.un ? "pointer" : "default" }}>
                            +{b.u}
                          </span>
                        )}
                        {typeof b.ex === "number" && <span style={{ position: "absolute", top: -5, left: -4, fontSize: 8.5, fontWeight: 800, color: "#fff", background: EX_COLORS[b.ex % EX_COLORS.length], border: "1px solid #fff", borderRadius: 6, padding: "0 3px", pointerEvents: "none" }}>EX</span>}
{b.sl > 0 && <span style={{ position: "absolute", bottom: -5, left: "50%", transform: "translateX(-50%)", fontSize: 8.5, fontWeight: 800, color: "#fff", background: "#4a4a5a", border: "1px solid #fff", borderRadius: 6, padding: "0 3px", pointerEvents: "none", whiteSpace: "nowrap" }}>封印{b.sl}</span>}
                      </div>
                    );
                  })}
                  {!o.battle.length && <span style={{ fontSize: 11, color: P.sub }}>相手のバトルゾーン（なし）</span>}
                </div>
              </>
            );
          })()}
        </div>
      )}
      {vsErr && vs && <div style={{ fontSize: 11.5, color: P.accent, marginTop: 4 }}>{vsErr}</div>}

      {/* 行動の制限：プレイヤーにかかっている制限を、同じ内容はまとめて見せる */}
      {(() => {
        const rows = groupRestrictions(restrictionsOf(st), vs && oppSnap ? oppSnap.rs : []);
        if (!rows.length) return null;
        const nMe = rows.filter((r) => r.side === "me").length;
        const nOp = rows.filter((r) => r.side === "opp").length;
        return (
          <div onClick={() => setRsOpen(true)} style={{ marginTop: 6, padding: "4px 10px", borderRadius: 8, background: "rgba(176,58,46,.10)", border: `1px solid rgba(176,58,46,.35)`, fontSize: 12, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
            <b style={{ color: P.accent }}>⛔ 行動の制限</b>
            <span>あなた {nMe}</span>
            <span>相手 {nOp}</span>
            <span style={{ flex: 1 }} />
            <span style={{ color: P.sub }}>詳しく ›</span>
          </div>
        );
      })()}
      {rsOpen && (() => {
        const rows = groupRestrictions(restrictionsOf(st), vs && oppSnap ? oppSnap.rs : []);
        const sec = (side, title) => {
          const l = rows.filter((r) => r.side === side);
          return (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{title}（{l.length}）</div>
              {!l.length && <div style={{ fontSize: 12, color: P.sub, marginTop: 3 }}>制限はありません</div>}
              {l.map((r) => (
                <div key={r.key} style={{ padding: "6px 0", borderTop: `1px solid ${P.line}`, fontSize: 12.5, lineHeight: 1.5 }}>
                  <div>
                    {r.text}
                    {r.n > 1 && <b style={{ marginLeft: 6, padding: "0 6px", borderRadius: 8, background: P.accent, color: "#fff", fontSize: 11 }}>×{r.n}</b>}
                  </div>
                  <div style={{ fontSize: 11, color: P.sub }}>
                    {r.until ? `いつまで：${UNTIL_LABEL[r.until]}` : "いつまで：常に（出どころがバトルゾーンにいる間）"}
                    {r.srcs.length ? `　出どころ：${r.srcs.map((x) => `《${x}》`).join("")}` : ""}
                    {r.cond === "自動では処理しません" ? "　自動では処理しません：手で確かめてください" : r.cond ? `　条件つき（${r.cond}）：条件を確かめてください` : ""}
                  </div>
                </div>
              ))}
            </div>
          );
        };
        return (
          <Sheet P={P} onClose={() => setRsOpen(false)} z={30}>
            <b>行動の制限</b>
            <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>同じ内容の制限は1つにまとめています（×の数は重なっている数）</div>
            {sec("me", "あなたにかかっている制限")}
            {sec("opp", "相手にかかっている制限")}
            <button onClick={() => setRsOpen(false)} style={{ ...sbtn(false), marginTop: 10 }}>閉じる</button>
          </Sheet>
        );
      })()}

      {/* 相手：ここにクリーチャーを動かすと相手プレイヤーを攻撃 */}
      {!vs && !opt.simple && <div data-zone="opp" style={{ marginTop: 8, borderRadius: 8, padding: "5px 8px", border: `1.5px solid ${drag && drag.over === "opp" ? P.accent : P.line}`, background: drag && drag.over === "opp" ? P.tray : P.card, display: "flex", alignItems: "center", gap: 6 }}>
        <b style={{ fontSize: 12, whiteSpace: "nowrap" }}>相手</b>
        <span style={{ display: "flex", gap: 2 }}>
          {Array.from({ length: Math.min(st.opp, 10) }, (_, i) => (
            <span key={i} style={{ width: 11, height: 15, borderRadius: 2, background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "1px solid #c9a64a" }} />
          ))}
        </span>
        <b style={{ fontSize: 12.5 }}>{st.opp}</b>
        <button onClick={() => oppShield(-1)} style={{ ...mini, padding: "0 7px", minWidth: 32, minHeight: 28, fontSize: 14 }} aria-label="相手のシールドを減らす">
          −
        </button>
        <button onClick={() => oppShield(1)} style={{ ...mini, padding: "0 7px", minWidth: 32, minHeight: 28, fontSize: 14 }} aria-label="相手のシールドを増やす">
          ＋
        </button>
        <span style={{ flex: 1 }} />
        {st.win > 0 && <span style={{ fontSize: 11, color: P.accent, fontWeight: 700, whiteSpace: "nowrap" }}>{st.win}ターン目に勝ち</span>}
        {!st.oppAtk && (
          <button onClick={oppAttack} style={{ ...mini, whiteSpace: "nowrap", minHeight: 28, padding: "1px 10px" }}>
            相手の攻撃
          </button>
        )}
      </div>}


      {/* 処理中の効果・見ているカード・攻撃やブロックなど：盤面が動かないように、下の操作ボタンの上に固定して出す */}
      <div
        style={{ position: "fixed", left: 0, right: 0, bottom: footH, zIndex: 4, maxHeight: dockMin ? "none" : "45vh", overflowY: "auto", padding: "0 10px", background: P.bg, boxShadow: dockH > 0 || (dockMin && dockAny) ? "0 -6px 14px rgba(0,0,0,.18)" : "none", borderTop: dockH > 0 || (dockMin && dockAny) ? `2px solid ${P.accent}` : "none" }}
      >
        {(dockH > 0 || (dockMin && dockAny)) && (
          <button
            onClick={() => setDockMin(!dockMin)}
            style={{ position: "sticky", top: 0, zIndex: 1, display: "block", width: "100%", margin: 0, padding: "5px 0 4px", border: "none", background: P.bg, color: P.accent, fontWeight: 700, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}
          >
            {dockMin ? `▲ 処理中の操作をひらく${fx ? `（${fx.name ? `《${fx.name}》の効果` : `待機中の効果${fx.wait.length}件`}）` : ""}` : "▼ たたんで盤面を見る"}
          </button>
        )}
        <div ref={watchH((h) => setDockH(h > 8 ? h + 22 : 0))} style={{ display: dockMin ? "none" : "block", paddingBottom: 8 }}>
          {/* 対戦：相手の対応待ち・相手から届いた効果 */}
          {vsWait && (
            <div style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px dashed ${P.accent}`, fontSize: 12.5, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ flex: 1 }}>《{vsWait.by}》の攻撃：相手がブロック・シールドのブレイクを選んでいます…</span>
              <button onClick={() => setVsWait(null)} style={{ ...mini }}>
                閉じる
              </button>
            </div>
          )}
          {vsReqs.length > 0 && (
            <div style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>相手のカードの効果（あなたのカードを手で処理してください）</div>
              {vsReqs.map((r) => (
                <div key={r.key} style={{ display: "flex", gap: 6, alignItems: "center", padding: "4px 0", borderTop: `1px solid ${P.line}`, fontSize: 12 }}>
                  <span style={{ flex: 1 }}>
                    {r.by ? <b>《{r.by}》：</b> : null}
                    {r.text}
                  </span>
                  <button onClick={() => setVsReqs((l) => l.filter((y) => y !== r))} style={sbtn(true, { padding: "4px 10px" })}>
                    処理した
                  </button>
                </div>
              ))}
            </div>
          )}
          {/* 処理中の効果 */}
          {fx && !(altUse && altUse.resume) &&
            (() => {
              const box = { marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` };
              const effSummary = (e) =>
                e.steps
                  .filter((y) => y.k !== "opp" && y.k !== "note")
                  .slice(0, 2)
                  .map((y) => (y.k === "strig" ? "S・トリガーを使うか選ぶ" : stepLabel(y)))
                  .join("／") || "相手への効果のみ";
              const badge = (e) => (
                <>
                  <span style={{ fontSize: 10.5, padding: "0 6px", borderRadius: 8, border: `1px solid ${e.opt ? P.line : P.accent}`, color: e.opt ? P.sub : P.accent, whiteSpace: "nowrap" }}>{e.opt ? "任意" : "強制"}</span>
                  {mdDead(e) && <span style={{ fontSize: 10.5, padding: "0 6px", borderRadius: 8, background: P.tray, color: P.sub, whiteSpace: "nowrap" }}>マナドライブ：いまは条件未達</span>}
                </>
              );
              // 待機中の効果の一覧
              // 選ぶ画面の見出し（「〜を選んでください」を大きく中央に）
              const askHead = (t) => <div style={{ textAlign: "center", fontSize: 15, fontWeight: 800, color: P.text, padding: "2px 0 8px", marginBottom: 8, borderBottom: `2px solid ${P.accent}` }}>{t}</div>;
              // 選択肢を大きな札にする：見出し（名前）・効果の文・右にカードの絵。押すと選択、決定で実行
              const optPanel = ({ key, on, onClick, title, text, card, mark }) => (
                <button
                  key={key}
                  onClick={onClick}
                  style={{ display: "flex", flexShrink: 0, gap: 8, alignItems: "stretch", width: "100%", textAlign: "left", padding: 0, borderRadius: 10, overflow: "hidden", border: `2px solid ${on ? P.accent : P.line}`, background: on ? P.tray : P.card, boxShadow: on ? `0 0 0 3px ${P.accent}33` : "0 1px 2px rgba(0,0,0,.08)", color: P.text, fontFamily: "inherit", cursor: "pointer" }}
                >
                  <span style={{ width: 6, flexShrink: 0, background: on ? P.accent : P.line }} />
                  <span style={{ flex: 1, minWidth: 0, padding: "8px 4px 9px 2px" }}>
                    {title && (
                      <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 800, paddingBottom: 4, marginBottom: 4, borderBottom: `1px solid ${P.line}` }}>
                        <span style={{ flex: 1, minWidth: 0 }}>{title}</span>
                        {mark}
                      </span>
                    )}
                    <span style={{ display: "block", fontSize: 12.5, lineHeight: 1.5 }}>{text}</span>
                  </span>
                  {card && card.c ? (
                    <span style={{ flexShrink: 0, padding: 6, display: "flex", alignItems: "center" }}>
                      <CardImage card={card.c} name={card.n} width={46} />
                    </span>
                  ) : (
                    <span style={{ flexShrink: 0, width: 34, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, color: on ? P.accent : P.line }}>{on ? "●" : "○"}</span>
                  )}
                </button>
              );
              // 何に対して誘発したか：「きっかけ」の1行（カードの絵つき）
              // 「《〜》＋この言葉」で、何が起きたから誘発したかを書く
              const BYV = { oppuse: "を相手が使った", manain: "がマナゾーンに置かれた", entero: "がバトルゾーンに出た", leaveo: "がバトルゾーンを離れた", destroyo: "が破壊された", oppenter: "がバトルゾーンに出た", sc: "がマナゾーンに置かれた", shieldput: "がシールドゾーンに置かれた", attack: "が攻撃した", jingi: "がバトルゾーンを離れた", manabonus: "をマナゾーンから使った", bwin: "がバトルに勝った", creature: "がバトルゾーンに出た", spell: "を唱えた", destroy: "が破壊された", leave: "がバトルゾーンを離れた", block: "がブロックした", discard: "が手札から捨てられた", blose: "がバトルに負けた", attacked: "が攻撃された", blocked: "がブロックされた", brk: "がシールドをブレイクした", unblk: "がブロックされなかった", tapped: "がタップされた", rev: "が革命チェンジで出た", castme: "を唱えた" };
              const causeOf = (e, big) => {
                if (!e.kind || !KIND[e.kind]) return null;
                // きっかけのカード：記録があればそれ、なければ自分自身の能力（出た時・破壊された時など）は自分
                const byId = e.by && e.by.id != null ? e.by.id : e.by && e.by.name ? null : BYV[e.kind] && e.src != null ? e.src : null;
                const bc = byId != null ? st.cards[byId] : null;
                const bn = bc ? bc.n : e.by && e.by.name;
                const self = !bn || !BYV[e.kind];
                return (
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: big ? 12.5 : 11, color: P.text, lineHeight: 1.4, minWidth: 0 }}>
                    <span style={{ flexShrink: 0, fontSize: big ? 11 : 10, padding: "1px 6px", borderRadius: 6, background: P.accent, color: "#fff", fontWeight: 700 }}>きっかけ</span>
                    {bc && bc.c && big && (
                      <span style={{ flexShrink: 0, cursor: "pointer" }} onClick={() => onZoom({ c: bc.c, n: bc.n })}>
                        <CardImage card={bc.c} name={bc.n} width={26} />
                      </span>
                    )}
                    <span style={{ minWidth: 0 }}>
                      {bn && !self ? (
                        <>
                          {e.by && e.by.opp ? "相手の" : ""}
                          <b>《{bn}》</b>
                          {BYV[e.kind]}ので誘発
                        </>
                      ) : (
                        <>このカードの「{KIND[e.kind]}」の能力</>
                      )}
                    </span>
                  </div>
                );
              };
              // 待機中の効果：カードの絵・きっかけ・任意/強制・処理の中身を1件ずつカードにして並べる
              const waitList = (choose) =>
                fx.wait.length > 0 && (
                  <div style={choose ? {} : { marginTop: 10, paddingTop: 8, borderTop: `2px dashed ${P.line}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                      <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 10, background: P.accent, color: "#fff", fontSize: 12, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{fx.wait.length}</span>
                      <b style={{ fontSize: 13, flex: 1 }}>{choose ? "待機中の効果：処理する順に選んでください" : "待機中の効果（この効果のあとで処理）"}</b>
                      <button
                        onClick={() => saveOpt({ ...opt, fxDetail: !opt.fxDetail })}
                        title="誘発している能力の詳細（カードの絵・処理の中身）を表示する／しない"
                        style={{ ...sbtn(false), padding: "2px 8px", fontSize: 11, whiteSpace: "nowrap" }}
                      >
                        詳細：{opt.fxDetail ? "オン" : "オフ"}
                      </button>
                      {!cpuMode && !loopMarked && (
                        <button onClick={loopMarkStart} title="自動で見つからないループを手で区切る：ここを始めにして、1周したら「1周終わり」" style={{ ...sbtn(false), padding: "2px 8px", fontSize: 11, whiteSpace: "nowrap" }}>
                          ループ開始
                        </button>
                      )}
                      {loopSavedBtn()}
                    </div>
                    {loopDoRow()}
                    {(fx.wait.length > 1 || waitCount(fx.wait) > 1) && (
                      <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>
                        ストック：{stockText(fx.wait.map((e) => ({ e, n: stockN(e) })), true)}
                      </div>
                    )}
                    {fx.wait.map((e, wi) => {
                      const card = st.cards[e.src];
                      const sk = stockKey(e);
                      const firstI = fx.wait.findIndex((w) => stockKey(w) === sk);
                      if (firstI !== wi) return null; // 同じ効果は1つにまとめて「×N」
                      const dup = waitCount(fx.wait.filter((w) => stockKey(w) === sk)); // 担当 loop2
                      if (!opt.fxDetail)
                        return (
                          <div key={e.key} style={{ display: "flex", gap: 6, alignItems: "center", padding: "5px 7px", marginBottom: 4, borderRadius: 8, background: P.card, border: `1px solid ${e.opt ? P.line : P.accent}` }}>
                            <span style={{ width: 18, height: 18, flexShrink: 0, borderRadius: 9, background: P.text, color: P.bg, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{wi + 1}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <b
                                onClick={() => card && onZoom({ c: card.c, n: card.n })}
                                style={{ display: "block", fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: card ? "pointer" : "default" }}
                              >
                                《{e.name}》{dup > 1 ? ` ×${dup}` : ""}
                              </b>
                              {causeOf(e, false)}
                            </div>
                            {badge(e)}
                            {choose && (
                              <button onClick={() => fxResolve(e.key)} style={{ ...sbtn(true), padding: "3px 8px" }}>
                                処理
                              </button>
                            )}
                            {e.opt && (
                              <button onClick={() => fxDiscard(e.key)} style={{ ...sbtn(false), padding: "3px 8px" }}>
                                破棄
                              </button>
                            )}
                          </div>
                        );
                      const lines = e.steps.filter((y) => y.k !== "finish").map((y) => (y.k === "strig" ? (y.decl ? (e.declSpell ? "宣言したS・トリガー：唱える" : "宣言したS・トリガー：バトルゾーンに出す") /* 担当 strig */ : "S・トリガーで使うか選ぶ") : y.k === "strigdecl" ? "使うS・トリガーを宣言する" : y.k === "sback" ? "S・バックで使うか選ぶ" : stepLabel(y)));
                      return (
                        <div key={e.key} style={{ display: "flex", gap: 8, padding: 7, marginBottom: 6, borderRadius: 8, background: P.card, border: `1px solid ${e.opt ? P.line : P.accent}` }}>
                          <div style={{ position: "relative", flexShrink: 0 }}>
                            {card ? <CardImage card={card.c} name={card.n} width={44} onClick={() => onZoom({ c: card.c, n: card.n })} /> : null}
                            <span style={{ position: "absolute", left: -4, top: -4, width: 18, height: 18, borderRadius: 9, background: P.text, color: P.bg, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{wi + 1}</span>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
                              <b style={{ fontSize: 12.5 }}>
                                《{e.name}》{dup > 1 ? ` ×${dup}` : ""}
                              </b>
                              {badge(e)}
                            </div>
                            <div style={{ marginTop: 3 }}>{causeOf(e, true)}</div>
                            <div style={{ fontSize: 11, color: P.sub, marginTop: 3, lineHeight: 1.45 }}>
                              {lines.slice(0, 4).map((l, i) => (
                                <div key={i}>・{l}</div>
                              ))}
                              {lines.length > 4 && <div>ほか{lines.length - 4}件</div>}
                            </div>
                            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                              {choose && (
                                <button onClick={() => fxResolve(e.key)} style={sbtn(true)}>
                                  処理する
                                </button>
                              )}
                              {e.opt ? (
                                <button onClick={() => fxDiscard(e.key)} style={sbtn(false)}>
                                  破棄
                                </button>
                              ) : (
                                <span style={{ fontSize: 10.5, color: P.sub, alignSelf: "center" }}>強制なので破棄できません</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              // 担当 loop2：S・トリガーなどの宣言を待って、効果の続きを止めている
              if (fx.hold && fx.steps.length)
                return (
                  <div style={box} data-fxhold="1">
                    {askHead("S・トリガーなどの宣言を待っています")}
                    <div style={{ fontSize: 12, color: P.sub }}>ブレイクしたシールドのS・トリガーなどを宣言してください。宣言が終わってから《{fx.name}》の続きを処理します。</div>
                    {trigAsk ? null : (
                      <button onClick={() => { const { hold, ...f2 } = fx; advance(f2, hold.skipIf); }} style={{ ...sbtn(true), marginTop: 8 }}>
                        続きを処理する
                      </button>
                    )}
                    {waitList(false)}
                  </div>
                );
              if (!fx.steps.length)
                return (
                  <div style={box}>
                    {askHead("処理する効果を選んでください")}
                    {(() => {
                      const canPick = (e) => !fx.only || fx.only.includes(e.key);
                      const cur = fx.wait.find((e) => e.key === waitSel && canPick(e)) || fx.wait.find(canPick);
                      return (
                        <>
                          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>
                            {fx.only && fx.onlyDecl /* 担当 strig */
                              ? `宣言したS・トリガーなどが${fx.only.length}つあります。先に使うものを1つ選んで「OK」を押してください（呪文は唱え、クリーチャーなどはバトルゾーンに出します。出た時の効果は、宣言したものをすべて使ってから処理します）。`
                              : fx.only
                              ? `呪文の効果が${fx.only.length}つあります。先に処理する呪文を1つ選んで「OK」を押してください（呪文をすべて処理してから、ほかの効果${fx.wait.length - fx.only.length ? `${fx.wait.length - fx.only.length}つ` : ""}を処理します）。`
                              : `${waitCount(fx.wait)}つの効果が待機しています。1つ選んで「OK」を押すと、その効果から処理します（残りはそのあと順に選べます）。`}
                          </div>
                          {/* 担当 loop：ストック（同じ効果は×N）と、手でループを区切るボタン */}
                          {(waitCount(fx.wait) > 1 || (!cpuMode && !loopMarked)) && (
                            <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11.5, color: P.sub, marginBottom: 6 }}>
                              <span style={{ flex: 1 }}>{waitCount(fx.wait) > 1 ? <>ストック：{stockText(fx.wait.map((e) => ({ e, n: stockN(e) })), true)}</> : null}</span>
                              {!cpuMode && !loopMarked && (
                                <button onClick={loopMarkStart} title="自動で見つからないループを手で区切る：ここを始めにして、1周したら「1周終わり」" style={{ ...sbtn(false), padding: "2px 8px", fontSize: 11, whiteSpace: "nowrap" }}>
                                  ループ開始
                                </button>
                              )}
                              {loopSavedBtn()}
                            </div>
                          )}
                          {loopDoRow()}
                          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "28vh", overflowY: "auto", padding: 2 }}>
                            {fx.wait.map((e, wi) => {
                              if (!canPick(e)) return null; // 呪文（宣言したS・トリガーなど）を先に処理するので、ほかの効果はまだ選べない
                              const sk = stockKey(e);
                              if (fx.wait.findIndex((w) => stockKey(w) === sk) !== wi) return null; // 同じ効果は1つにまとめる
                              const dup = waitCount(fx.wait.filter((w) => stockKey(w) === sk)); // 担当 loop2
                              const lines = e.steps.filter((y) => y.k !== "finish").map((y) => (y.k === "strig" ? (y.decl ? (e.declSpell ? "宣言したS・トリガー：唱える" : "宣言したS・トリガー：バトルゾーンに出す") /* 担当 strig */ : "S・トリガーで使うか選ぶ") : y.k === "strigdecl" ? "使うS・トリガーを宣言する" : y.k === "sback" ? "S・バックで使うか選ぶ" : stepLabel(y)));
                              return optPanel({
                                key: e.key,
                                on: cur === e,
                                onClick: () => setWaitSel(e.key),
                                title: `《${e.name}》${dup > 1 ? ` ×${dup}` : ""}`,
                                mark: badge(e),
                                card: st.cards[e.src],
                                text: (
                                  <>
                                    <span style={{ display: "block", marginBottom: 4 }}>{causeOf(e, false)}</span>
                                    {lines.slice(0, 3).map((l, i) => (
                                      <span key={i} style={{ display: "block" }}>
                                        ◆{l}
                                      </span>
                                    ))}
                                    {lines.length > 3 && <span style={{ display: "block", color: P.sub }}>ほか{lines.length - 3}件</span>}
                                  </>
                                ),
                              });
                            })}
                          </div>
                          <div style={{ position: "sticky", bottom: 0, display: "flex", gap: 8, justifyContent: "center", alignItems: "center", marginTop: 8, padding: "8px 0", background: P.tray, zIndex: 1 }}>
                            {cur && cur.opt && (
                              <button onClick={() => fxDiscard(cur.key)} style={sbtn(false)}>
                                破棄
                              </button>
                            )}
                            <button onClick={() => cur && (setWaitSel(null), fxResolve(cur.key))} disabled={!cur} style={sbtn(true, { minWidth: 140, padding: "9px 18px", fontSize: 14 })}>
                              OK
                            </button>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                );
              const x = fx.steps[fx.i];
              const srcName = x.k === "strig" ? x.name : fx.name || "";
              const yesNo = (yes, no = "しない") => (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  {yes}
                  <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                    {no}
                  </button>
                </div>
              );
              let body = null;
              if (x.k === "atkwait") {
                const s0 = st;
                const at = s0.atk && s0.cards[s0.atk.id];
                const list = at
                  ? [...uniqHand(), ...sInvade(s0)].flatMap((h) =>
                      attackAbilities(s0.cards[h].c)
                        .filter((a) => ["invade", "change"].includes(a.k) && a.f && !((s0.atk.gone && a.k === "invade") || (s0.atk.gone === "other" && a.k === "change")) && (zoneOf(s0, h) === "hand" ? !(a.zones && !a.zones.includes("hand")) : zoneAtkOk(s0, h, zoneOf(s0, h), a, s0.atk.gone)))
                        .map((a) => ({ h, a, ok: !a.f.loose && matchCond(a.f, atC(at), "battle") }))
                    )
                  : [];
                body = (
                  <>
                    {askHead("先に宣言しますか？")}
                    <div style={{ fontSize: 12, color: P.sub, marginBottom: 6 }}>
                      「攻撃する時」の効果（山札の上を見るなど）を処理する前に、侵略・革命チェンジを宣言できます。宣言してから「処理する」を押すと、そのあとで効果を処理します（攻撃する時の効果は、出したクリーチャーが入れ替わっても処理します）。
                    </div>
                    {list.map(({ h, a, ok }) => (
                      <div key={h + a.k} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}`, opacity: ok ? 1 : 0.5 }}>
                        <CardImage card={s0.cards[h].c} name={s0.cards[h].n} width={38} onClick={() => onZoom({ c: s0.cards[h].c, n: s0.cards[h].n })} />
                        <div style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 700 }}>
                          {s0.cards[h].n}
                          <div style={{ fontSize: 10.5, color: P.sub, fontWeight: 400 }}>
                            {kwName(a.k)}
                            {ok ? "" : a.f.loose ? "（条件は手で確認）" : "（条件に合わない）"}
                          </div>
                        </div>
                        <button onClick={() => useAtk(h, a.k)} style={sbtn(ok)}>
                          {a.k === "invade" ? "侵略する" : "革命チェンジ"}
                        </button>
                      </div>
                    ))}
                    <button onClick={() => fxNext()} style={{ ...sbtn(true), width: "100%", marginTop: 8 }}>
                      処理する
                    </button>
                  </>
                );
              } else if (x.k === "zlink") {
                // 零龍星雲の儀：零無にリンクするか（しなければ、儀の効果も使わない）
                const zm = st.z.battle.find((id) => st.cards[id].zm);
                const nLinked = zm ? (st.cards[zm].under || []).filter((u) => st.cards[u] && /零龍星雲/.test(st.cards[u].c.t || "")).length : 0;
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      《{(st.cards[x.src] || {}).n}》の条件を満たしました。《{zm ? st.cards[zm].n : "滅亡の起源 零無"}》にリンクしますか？（リンク済み {nLinked}／4。4枚で零龍卍誕）
                    </div>
                    {yesNo(
                      <button onClick={() => (zlinkDo(x.src) ? fxNext() : fxNext([], true))} style={sbtn(true)}>
                        リンクする
                      </button>,
                      "リンクしない"
                    )}
                  </>
                );
              } else if (x.k === "strigdecl") {
                const cand = x.ids.filter((id) => st.z.hand.includes(id));
                const off = fx.sel || [];
                const on = cand.filter((id) => !off.includes(id));
                body = (
                  <>
                    {askHead("使うS・トリガーを宣言してください")}
                    <div style={{ fontSize: 12, color: P.sub, marginBottom: 6 }}>使うものを選んで決定すると、使う順を選んで、1枚ずつ唱える・出すをします（担当 strig：呪文もクリーチャーも同じ順の中で選べます。出た時の効果は、S・トリガーをすべて使ったあとに処理します）。タップで使う／使わないを切り替え。</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                      {cand.map((id) => (
                        <div key={id} onClick={() => setFx({ ...fx, sel: off.includes(id) ? off.filter((y) => y !== id) : [...off, id] })} style={{ textAlign: "center", fontSize: 11, cursor: "pointer", opacity: off.includes(id) ? 0.4 : 1 }}>
                          <CardImage card={st.cards[id].c} name={st.cards[id].n} width={72} />
                          <div style={{ fontWeight: 700, color: off.includes(id) ? P.sub : P.accent }}>{off.includes(id) ? "使わない" : "使う"}</div>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        const effs = declEffs(on);
                        change(on.length ? `S・トリガーを宣言：${on.map((id) => `《${st.cards[id].n}》`).join("")}` : "S・トリガーを使わない", () => {});
                        fxNext([], false, effs);
                      }}
                      style={{ ...sbtn(true), width: "100%", marginTop: 8 }}
                    >
                      決定
                    </button>
                  </>
                );
              } else if (x.k === "strig")
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>《{x.name}》はS・トリガーを持っています。コストを支払わずに使いますか？</div>
                    {yesNo(
                      <button onClick={() => fxNext(useTrigger(x.src))} style={sbtn(true)}>
                        S・トリガーで使う
                      </button>,
                      "使わない（手札に残す）"
                    )}
                  </>
                );
              else if (x.k === "sback") {
                const cands = sbackCards(st, x.src);
                const sabaki = (h) => altAbilities(st.cards[h].c).some((a) => a.k === "sback" && a.sabaki);
                const kindOf = (h) => (sabaki(h) ? "サバキZ" : "S・バック");
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {cands.length && cands.every(sabaki) ? "サバキZ" : "S・バック"}：シールドから手札に加わった《{st.cards[x.src].n}》を捨てて、次のカードをコストを支払わずに使えます
                    </div>
                    {cands.map((h) => (
                      <div key={h} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                        <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} />
                        <div style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 700 }}>{st.cards[h].n}</div>
                        <button
                          onClick={() => {
                            const sp = isSpell(st.cards[h].c);
                            change(`${kindOf(h)}：《${st.cards[x.src].n}》を捨てる`, (s) => place(s, x.src, "grave"));
                            doUse(h, sp ? spellTo(st.cards[h].c) : "battle", sp ? "spell" : "creature", [], { label: kindOf(h), cost: 0 });
                            fxNext();
                          }}
                          style={sbtn(true)}
                        >
                          使う
                        </button>
                      </div>
                    ))}
                    {yesNo(null, "使わない")}
                  </>
                );
              } else if (x.k === "rest" && !revealGate(x)) {
                const ids = st.z.look;
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>残り{ids.length}枚を{st.lookFrom === "gr" ? "超GR" : "山札"}の{x.bottom ? "下" : "上"}へ戻す順番を、タップして選んでください</div>
                    {st.reveal && <div style={{ fontSize: 11, color: P.sub }}>表向きにしたカードです（相手の画面にも見えています）。</div>}
                    <div style={{ fontSize: 11, color: P.sub }}>番号が小さいほど上になります（{x.bottom ? `1番が先に${st.lookFrom === "gr" ? "超GR" : "山札"}の下に入り、そのあとのカードがその下へ` : `1番が${st.lookFrom === "gr" ? "超GR" : "山札"}の一番上`}）。選ばなかったカードは、選んだカードの下に今の並びで続きます。</div>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
                      {ids.map((id) => {
                        const k = fx.sel.indexOf(id) + 1;
                        return (
                          <div key={id} onClick={() => setFx({ ...fx, sel: k ? fx.sel.filter((y) => y !== id) : [...fx.sel, id] })} style={{ cursor: "pointer" }}>
                            <PlayCard card={st.cards[id]} w={52} mark={k} />
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      <button onClick={() => fxOrder(x, fx.sel)} style={sbtn(true)}>
                        {fx.sel.length ? `この順で${x.bottom ? "下" : "上"}に戻す` : `今の並びで${x.bottom ? "下" : "上"}に戻す`}
                      </button>
                      {fx.sel.length > 0 && (
                        <button onClick={() => setFx({ ...fx, sel: [] })} style={sbtn(false)}>
                          選び直す
                        </button>
                      )}
                    </div>
                  </>
                );
              } else if (x.k === "pick") {
                const zoneIds = (x.from === "under" ? (st.cards[fx.src] && st.cards[fx.src].under) || [] : [...(st.z[x.from] || []), ...qa5UnderIds(x, st) /* 担当 qa5：クリーチャーの下のカードも選べる（堕呪 エアヴォ） */, ...(x.from2 ? st.z[x.from2] || [] : []), ...(x.from3 ? st.z[x.from3] || [] : [])]).filter((id) => !((x.other || (x.f && x.f.other)) && id === fx.src) && !(x.to === "cast" && (id === fx.src || id === x.src))); // 担当 c（7回目）：f.other（「他の」）も自分を除く。唱えている途中の呪文は、墓地にあっても選べない（目的不明の作戦が自分を何度も唱えて止まっていた）
                const selCost = fx.sel.reduce((n, id) => n + (costOf(st.cards[id].c) || 0), 0);
                // 担当 a（10回目）：「名前の異なる」：選んだカードと同じ名前のカードは選べない
                const difHit = (id) => (!!x.difName && fx.sel.some((y) => y !== id && st.cards[y] && st.cards[id] && st.cards[y].n === st.cards[id].n)) || (!!x.difCiv && !fx.sel.includes(id) && !difCivFaceOk([...fx.sel, id].filter((y) => st.cards[y]).map((y) => difCivFaces(st.cards[y].c, civsOf, x.f && x.f.face ? (i) => faceHits(x.f, st.cards[y].c).includes(i) : null)))); // 担当 a（11回目）：difCiv＝各文明1枚ずつ
                const evoInf = x.f && x.f.evoSrc && st.cards[fx.src] ? evoInfo(st.cards[fx.src].c) : null;
                // 「それがすべて〜なら」：見ているカードが1枚でも条件に合わなければ選べない
                const allNg = !!x.allOf && (!zoneIds.length || zoneIds.some((id) => !matchFilter(x.allOf, st.cards[id].c)));
                const ok = allNg ? [] : pextKeep(st, zoneIds.filter((id) => (!x.only || x.only.includes(id)) && (!x.downOnly || st.cards[id].up === false) && (!x.upOnly || st.cards[id].up) && (!x.needHp || (st.cards[id].hp && st.cards[id].up)) && (x.f && x.f.evoSrc ? evoMatch(evoInf, st.cards[id].c) : matchFilter(x.to === "battle" && x.f && x.f.type === "クリーチャー" && !x.f.face ? { ...x.f, face: true } : x.f, st.cards[id].c, zoneOf(st, id) || x.from) /* 担当 qa3：ツインパクトを出すときはクリーチャーの面だけで条件を見る（公式Q&A 2021.9.24 ドラゴンズ・サイン×メヂカラ） */ || (x.to === "battle" && zoneOf(st, id) === "hyper" && hyperFaceFits(x, id, "back", st))) && (!(x.f && x.f.manaLt) || (costOf(st.cards[id].c) || 0) < st.z.mana.length) && (!(x.f && x.f.ltSrc) || !st.cards[x.src] || (costOf(st.cards[id].c) || 0) < (costOf(st.cards[x.src].c) || 0)) && (!(x.f && x.f.ltThat) || x.that == null || !st.cards[x.that] || (costOf(st.cards[id].c) || 0) < (costOf(st.cards[x.that].c) || 0)) && (!(x.f && x.f.civMana) || civsOf(st.cards[id].c).every((v) => st.z.mana.some((mm) => mCivs(st, mm).includes(v)))) && (!(x.f && x.f.civManaAny) || civsOf(st.cards[id].c).some((v) => st.z.mana.some((mm) => mCivs(st, mm).includes(v)))) && tapOk(st, id, x.tapf)), x.f);
                const cands = fx.all ? zoneIds : ok;
                const lim = x.n >= 99 ? cands.length : x.n;
                const need = Math.min(lim, x.difName ? new Set(cands.map((id) => st.cards[id].n)).size : cands.length);
                const canGo = (x.upTo || x.may ? fx.sel.length <= lim : fx.sel.length === need) && (!x.sumMin || selCost >= x.sumMin);
                // 担当 atkorder：相手の効果で「（相手は）自身の手札を2枚選び、捨てる」など、選ぶのが決まっている（してもよい・まで ではない）ときは「選ばない」を出さない。
                // 候補が選ぶ数以下なら、選ぶ余地がないので全部を自動で選ぶ
                const mustPick = !!(x.h3 || x.forOpp) && !x.may && !x.upTo && !x.sumMin && !x.difName && !x.difCiv && cands.length > 0 && fx.kind === "oppfx";
                if (mustPick && !fx.all && cands.length <= lim) mustAutoRef.current = { key: `${fx.key || fx.name}:${fx.i}:${cands.join(",")}`, ids: cands.slice() };
                const showFace = (id) => x.from === "deck" || x.from === "look" || x.from === "under" || st.cards[id].up;
                // 盤面でも候補を光らせ、タップで選べるようにする（下の一覧と同じ選び方）
                {
                  const fk = fx.key;
                  const fi = fx.i;
                  pickHi = {
                    from: new Set([x.from, x.from2, x.from3].filter(Boolean)),
                    cands: new Set(cands.filter((id) => fx.sel.includes(id) || ((!x.sumMax || selCost + (costOf(st.cards[id].c) || 0) <= x.sumMax) && !difHit(id)))),
                    sel: new Set(fx.sel),
                    toggle: (id) => setFx((f) => (f && f.key === fk && f.i === fi ? { ...f, sel: f.sel.includes(id) ? f.sel.filter((y) => y !== id) : lim === 1 ? [id] : f.sel.length >= lim ? f.sel : [...f.sel, id] } : f)),
                  };
                }
                body = (
                  <>
                    {askHead(`${x.n >= 99 ? "カードを好きな数" : x.upTo ? `カードを${x.n}枚まで` : `カードを${x.n}枚`}選んでください`)}
                    <div style={{ fontSize: 13 }}>
                      {ZN[x.from]}{x.from2 ? `${x.from3 ? "、" : "または"}${ZN[x.from2]}` : ""}{x.from3 ? `または${ZN[x.from3]}` : ""}から{x.cond ? `「${x.cond}」を` : ""}
                      {x.n >= 99 ? "好きな数" : `${x.n}枚`}
                      {x.upTo ? "まで" : ""}選んで{x.to === "tap" || x.to === "untap" ? (x.to === "tap" ? "タップする" : "アンタップする") : x.to === "cast" ? "コストを支払わずに使う" : x.to === "keep" ? `残す（残りは${ZN[x.rest || "mana"]}へ）` : x.to === "mark" ? "このターン相手プレイヤーを攻撃できるようにする" : x.to === "reveal" ? "相手に見せる" : x.to === "sel" ? "効果の対象にする" : x.to === "fight" ? "その2体をバトルさせる" : x.to === "view" ? "見る" : x.to === "fliptoggle" ? "表向き／裏向きを入れかえる" : x.to === "flipup" ? "表向きにする" : x.to === "flip" ? "裏向きにする" : x.to === "crossme" ? "このクリーチャーにクロスする" : x.to === "auraon" ? "このクリーチャーに付ける" : `${toLabel(x)}へ`}
                      {x.sumMin ? `（コストの合計${x.sumMin}以上・いま${selCost}）` : ""}
                      {x.may ? "（任意）" : ""}
                    </div>
                    {x.alt && (
                      <div style={{ display: "flex", gap: 6, marginTop: 6, alignItems: "center", fontSize: 12 }}>
                        行き先：
                        {[x.to, x.alt].map((d) => (
                          <button key={d} onClick={() => setFx({ ...fx, dest: d })} style={sbtn((fx.dest || x.to) === d, { padding: "5px 10px" })}>
                            {ZN[d]}
                          </button>
                        ))}
                      </div>
                    )}
                    {x.either &&
                      (vs && oppSnap ? (
                        <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          どちらのクリーチャーでも選べます。
                          <button
                            onClick={() => {
                              const steps = fx.steps.slice();
                              steps[fx.i] = { k: "oact", who: "me", zone: "battle", n: x.n, upTo: x.upTo, may: x.may, to: x.to, bottom: x.bottom, f: x.f, cond: x.cond, text: `相手の${x.cond}を${x.n}体選び、${toLabel(x)}へ${x.odraw ? `（持ち主はカードを${x.odraw}枚引く）` : ""}`, ...(x.odraw ? { draw: x.odraw } : {}), ...(qa5UnderOk(x) ? { und: 1 } : {}) }; // 担当 c（5回目）：odraw／担当 qa6：und＝相手のクリーチャーの下のカードも選べる
                              setF({ ...fx, steps, sel: [] });
                            }}
                            style={sbtn(false, { padding: "4px 10px" })}
                          >
                            相手のクリーチャーから選ぶ
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>どちらのクリーチャーでも選べる効果です。相手のクリーチャーを選ぶときは「選ばない」で進めてください。</div>
                      ))}
                    {x.allOf && <div style={{ fontSize: 11.5, color: allNg ? P.accent : P.sub, marginTop: 2 }}>{allNg ? `すべてが「${x.allCond}」ではないので、出せません（「次へ」で進めてください）` : `すべて「${x.allCond}」なので使えます`}</div>}
                    {x.f && x.f.loose && <div style={{ fontSize: 11, color: P.sub }}>条件は読み取れなかったので、すべてのカードから選べます。</div>}
                    {ok.length < zoneIds.length && !fx.all && <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>条件に合うカード {ok.length}枚（暗いカードは対象外）</div>}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, maxHeight: 260, overflowY: "auto" }}>
                      {zoneIds.map((id) => {
                        const on = fx.sel.includes(id);
                        const can = cands.includes(id) && (on || ((!x.sumMax || selCost + (costOf(st.cards[id].c) || 0) <= x.sumMax) && !difHit(id)));
                        return (
                          <div key={id} style={{ width: 64, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, opacity: !can ? 0.35 : 1 }}>
                            <div
                              data-pcand={id /* CPUが自分のカードを選ぶ目印 */}
                              data-cpuval={costOf(st.cards[id].c) || 0}
                              onClick={() => can && setFx({ ...fx, sel: on ? fx.sel.filter((y) => y !== id) : lim === 1 ? [id] : fx.sel.length >= lim ? fx.sel : [...fx.sel, id] })}
                              style={{ position: "relative", cursor: can ? "pointer" : "default", outline: on ? `3px solid ${P.accent}` : "none", outlineOffset: 1, borderRadius: 4, opacity: on || !fx.sel.length || !can ? 1 : 0.75, filter: can ? "none" : "grayscale(1)" }}
                            >
                              {showFace(id) ? <CardImage card={st.cards[id].c} name={st.cards[id].n} width={64} /> : <CardBack w={64} />}
                              {on && <span style={{ position: "absolute", left: 3, top: 3, minWidth: 18, height: 18, borderRadius: 9, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{lim === 1 ? "✓" : fx.sel.indexOf(id) + 1}</span>}
                              {showFace(id) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onZoom({ c: st.cards[id].c, n: st.cards[id].n });
                                  }}
                                  aria-label="大きく見る"
                                  style={{ position: "absolute", right: 2, top: 2, width: 20, height: 20, padding: 0, borderRadius: 10, border: "none", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11, lineHeight: "20px", cursor: "pointer" }}
                                >
                                  ⤢
                                </button>
                              )}
                            </div>
                            <span style={{ width: "100%", fontSize: 9.5, lineHeight: 1.2, color: P.sub, textAlign: "center", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", wordBreak: "break-all" }}>{x.from === "battle" && !st.z.battle.includes(id) && !(x.from2 === "shield" && st.z.shield.includes(id)) ? "（下のカード）" : "" /* 担当 qa5 */}{showFace(id) ? st.cards[id].n : st.z.shield.includes(id) ? "シールド（裏向き）" /* 担当 onikiri */ : "裏向き"}</span>
                          </div>
                        );
                      })}
                      {!zoneIds.length && <div style={{ fontSize: 12, color: P.sub }}>{ZN[x.from]}にカードがありません</div>}
                      {zoneIds.length > 0 && !cands.length && <div style={{ fontSize: 12, color: P.sub, width: "100%" }}>条件に合うカードがありません</div>}
                    </div>
                    {x.to === "battle" &&
                      fx.sel
                        .filter((id) => st.cards[id] && zoneOf(st, id) === "hyper" && hyperBack(st.cards[id].c))
                        .map((id) => {
                          const bk = hyperBack(st.cards[id].c);
                          const cur = hyperFaceOf(x, fx, id, st);
                          return (
                            <div key={`face${id}`} style={{ marginTop: 6, padding: 6, borderRadius: 8, background: P.card }}>
                              <div style={{ fontSize: 12, fontWeight: 700 }}>《{st.cards[id].n}》をどちらの面で出しますか</div>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                                {[
                                  ["front", "表の面で出す"],
                                  ["back", `《${bk.n}》で出す`],
                                ].map(([fc, lb]) => {
                                  const fits = hyperFaceFits(x, id, fc, st);
                                  return (
                                    <button key={fc} onClick={() => setFx({ ...fx, faces: { ...(fx.faces || {}), [id]: fc } })} style={sbtn(cur === fc, { padding: "5px 10px", fontSize: 12 })}>
                                      {lb}
                                      {fc === "front" ? "（通常）" : ""}
                                      {!fits ? "（条件に合わない面・直すとき用）" : ""}
                                    </button>
                                  );
                                })}
                              </div>
                              <div style={{ fontSize: 10.5, color: P.sub, marginTop: 3 }}>ふつうは表の面（ウエポン・フォートレス・覚醒前）で出し、ウエポンはこのクリーチャーに装備します。裏の面で出すと装備しません。「コスト〜以下」などの条件は、出す面で見ます（仮）。</div>
                            </div>
                          );
                        })}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                      <button onClick={() => fxDo(fx.sel)} disabled={!canGo || !fx.sel.length} style={sbtn(true, { opacity: canGo && fx.sel.length ? 1 : 0.4 })}>
                        決定（{fx.sel.length}枚）
                      </button>
                      {cands.length > 0 && lim > 1 && <span style={{ fontSize: 11, color: P.sub }}>{fx.sel.length}/{lim}枚 選択中</span>}
                      {!mustPick && (
                        <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                          {cands.length ? "選ばない" : "次へ"}
                        </button>
                      )}
                      {ok.length < zoneIds.length && (
                        <label style={{ fontSize: 11.5, color: P.sub, display: "flex", alignItems: "center", gap: 4 }}>
                          <input type="checkbox" checked={fx.all} onChange={(e) => setFx({ ...fx, all: e.target.checked, sel: [] })} />
                          条件に合わないカードも選べるようにする
                        </label>
                      )}
                    </div>
                  </>
                );
              } else if (x.k === "oshv") {
                // 相手のシールドを1つ見る：対戦では相手に見せてもらう。墓地に置いたら、相手は山札の上から1枚をシールド化
                const osh = vs && oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield : null;
                const done = () => (setOshv(null), fxNext());
                body = (
                  <>
                    {askHead("相手のシールドを1つ見る")}
                    {!osh ? (
                      <div style={{ fontSize: 12.5, color: P.sub }}>一人回しでは相手のシールドの中身がないので、手で処理してください。</div>
                    ) : !oshv ? (
                      <>
                        <div style={{ fontSize: 12.5, marginBottom: 6 }}>見るシールドを選んでください（左から）</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {osh.map((nm, i) => (
                            <button key={i} onClick={() => (setOshv({ i }), vsSend({ t: "shpeek", sh: i, by: srcName }))} style={gridBtn(false)}>
                              {i + 1}つ目{nm ? `（表向き：${nm}）` : ""}
                            </button>
                          ))}
                        </div>
                      </>
                    ) : oshv.n === undefined ? (
                      <div style={{ fontSize: 12.5, color: P.sub }}>相手のシールド（{oshv.i + 1}つ目）を見せてもらっています…</div>
                    ) : (
                      <div style={{ textAlign: "center" }}>
                        {oshv.n && oppCard(oshv.n) ? <CardImage card={oppCard(oshv.n)} name={oshv.n} width={120} /> : null}
                        <div style={{ fontWeight: 700, margin: "4px 0 8px" }}>{oshv.n ? `《${oshv.n}》` : "（シールドがありませんでした）"}</div>
                        {x.grave && oshv.n && (
                          <button
                            onClick={() => {
                              vsOact({ k: "oact", who: "me", zone: "shield", n: 1, to: "grave", f: {}, text: "見たシールドを墓地に置く" }, srcName, [oshv.i]);
                              if (x.refill) vsOact({ k: "oact", who: "top", zone: "deck", n: 1, to: "shield", f: {}, text: "山札の上から1枚をシールド化する" }, srcName);
                              done();
                            }}
                            style={{ ...sbtn(true), width: "100%", marginBottom: 6 }}
                          >
                            墓地に置く{x.refill ? "（相手は山札の上から1枚をシールド化）" : ""}
                          </button>
                        )}
                      </div>
                    )}
                    {(!osh || (oshv && oshv.n !== undefined)) && (
                      <button onClick={done} style={{ ...sbtn(!osh || !x.grave), width: "100%", marginTop: 6 }}>
                        {!osh ? "処理した（次へ）" : x.grave ? "そのままにする（次へ）" : "確認した（次へ）"}
                      </button>
                    )}
                  </>
                );
              } else if (x.k === "modes")
                body = (
                  <>
                    {askHead(x.rep ? `使用する効果を${x.n}回選んでください` : (x.n || 1) > 1 ? `使用する効果を${x.n}つまで選んでください` : "使用する効果を選んでください")}
                    <div style={{ fontSize: 11.5, color: P.sub }}>{x.text}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 8 }}>
                      {x.options.map((o, oi) => {
                        const cnt = fx.sel.filter((y) => y === oi).length;
                        const on = cnt > 0;
                        // 「N回選ぶ」は同じものを何度でも選べる（押すたびに1回足す）。それ以外は押すたびにオン・オフ
                        const tap = () => setFx({ ...fx, sel: x.rep ? (fx.sel.length >= x.n ? fx.sel : [...fx.sel, oi]) : on ? fx.sel.filter((y) => y !== oi) : [...fx.sel, oi] });
                        return optPanel({
                          key: oi,
                          on,
                          onClick: tap,
                          title: `効果 ${oi + 1}`,
                          text: o.text,
                          mark: x.rep && cnt > 0 ? <b style={{ color: P.accent, whiteSpace: "nowrap" }}>×{cnt}</b> : null,
                        });
                      })}
                    </div>
                    {x.rep && (
                      <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6, fontSize: 11.5, color: P.sub }}>
                        <span style={{ flex: 1 }}>
                          同じものを何回でも選べます（{fx.sel.length}/{x.n}回）。選んだ順ではなく、上の選択肢から順に処理します。
                        </span>
                        {fx.sel.length > 0 && (
                          <button onClick={() => setFx({ ...fx, sel: fx.sel.slice(0, -1) })} style={mini}>
                            1つ取り消す
                          </button>
                        )}
                      </div>
                    )}
                    {yesNo(
                      <button onClick={() => fxNext(fx.sel.slice().sort((a, b) => a - b).flatMap((oi) => x.options[oi].steps.map((y) => ({ ...y, src: y.src != null ? y.src : fx.src }))))} disabled={!fx.sel.length} style={sbtn(true, { opacity: fx.sel.length ? 1 : 0.4 })}>
                        決定（{fx.sel.length}{x.rep ? "回" : "つ"}）
                      </button>,
                      "選ばない"
                    )}
                  </>
                );
              else if (x.k === "altuse")
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {ZN[zoneOf(st, x.src)] || ""}の《{st.cards[x.src].n}》：{teForm(altSummary(x.a))}出せます（任意）
                    </div>
                    {yesNo(
                      <button
                        onClick={() => {
                          const id = x.src;
                          // 対象を選び終わる（やめる）まで、ほかの待機中の効果（J・O・Eなど）は進めない
                          if (zoneOf(live.current, id) === x.a.zone || zoneOf(live.current, id) === "hand" || zoneOf(live.current, id) === "grave") startAlt(id, x.a, true);
                          else fxNext();
                        }}
                        style={sbtn(true)}
                      >
                        使う（カードを選ぶ）
                      </button>,
                      "使わない"
                    )}
                  </>
                );
              else if (x.k === "kz") {
                // キズナ：KZ能力を持つ自分のクリーチャーから選ぶ（キズナコンプは好きな数）
                const cands = st.z.battle.filter((id) => !(x.other && id === fx.src) && kzOf(st.cards[id].c));
                const many = x.pick >= 99;
                const useKz = (ids) => {
                  change(`KZ能力を使う：${ids.map((id) => `《${st.cards[id].n}》`).join("")}`, () => {});
                  fxNext(ids.flatMap((id) => kzOf(st.cards[id].c).steps.map((y) => ({ ...y, src: id }))));
                };
                body = (
                  <>
                    {askHead(many ? "使用するKZ能力を好きな数選んでください" : "使用するKZ能力を選んでください")}
                    <div style={{ fontSize: 11.5, color: P.sub }}>{many ? "選んだ順に処理します" : `${x.other ? "他の" : ""}クリーチャー1体のKZ能力を使います`}</div>
                    {!cands.length && <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>KZ能力を持つクリーチャーがバトルゾーンにいません。</div>}
                    <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 8 }}>
                      {cands.map((id) => {
                        const on = fx.sel.includes(id);
                        return optPanel({
                          key: id,
                          on,
                          onClick: () => setFx({ ...fx, sel: many ? (on ? fx.sel.filter((y) => y !== id) : [...fx.sel, id]) : on ? [] : [id] }),
                          title: `《${st.cards[id].n}》`,
                          text: `KZ－${kzOf(st.cards[id].c).text}`,
                          card: st.cards[id],
                          mark: many && on ? <b style={{ color: P.accent, whiteSpace: "nowrap" }}>{fx.sel.indexOf(id) + 1}番目</b> : null,
                        });
                      })}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      {cands.length > 0 && (
                        <button onClick={() => useKz(fx.sel)} disabled={!fx.sel.length} style={sbtn(true, { opacity: fx.sel.length ? 1 : 0.4 })}>
                          決定（{fx.sel.length}体）
                        </button>
                      )}
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        {cands.length ? "使わない" : "次へ"}
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "mugetsu") {
                // 無月の門：重ねる先（バトルゾーンと墓地のカード）を選んで、このカードを手札・墓地から召喚する
                const info = x.info;
                const pool = mgPool(st, info, x.src);
                const selB = fx.sel.filter((y) => pool.bat.includes(y));
                const selG = fx.sel.filter((y) => pool.gr.includes(y));
                const done = info.per ? selB.length === info.per && selG.length === info.per : fx.sel.length === info.n;
                const tog = (y, isBat) => {
                  if (fx.sel.includes(y)) return setFx({ ...fx, sel: fx.sel.filter((z) => z !== y) });
                  if (info.per ? (isBat ? selB.length : selG.length) >= info.per : fx.sel.length >= info.n) return;
                  setFx({ ...fx, sel: [...fx.sel, y] });
                };
                const row = (label, ids, isBat) => (
                  <div style={{ marginTop: 6 }}>
                    <div style={{ fontSize: 11.5, color: P.sub }}>
                      {label}（{ids.length}枚{info.per ? `・${info.per}枚選ぶ` : ""}）
                    </div>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 3, maxHeight: 150, overflowY: "auto" }}>
                      {ids.map((y) => (
                        <div key={y} onClick={() => tog(y, isBat)} style={{ cursor: "pointer", borderRadius: 4, outline: fx.sel.includes(y) ? `3px solid ${P.accent}` : "none", opacity: fx.sel.length && !fx.sel.includes(y) ? 0.7 : 1 }}>
                          <CardImage card={st.cards[y].c} name={st.cards[y].n} width={46} />
                        </div>
                      ))}
                      {!ids.length && <div style={{ fontSize: 12, color: P.sub }}>ありません</div>}
                    </div>
                  </div>
                );
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {info.name}：「{info.fCond}」を合計{info.n}枚{info.per ? `（バトルゾーンと墓地から${info.per}枚ずつ）` : ""}選び、その上に《{srcName}》を{ZN[zoneOf(st, x.src)] || "手札"}から召喚しますか？（コストは支払わない・任意）
                    </div>
                    {row("バトルゾーン", pool.bat, true)}
                    {row("墓地", pool.gr, false)}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                      <button onClick={() => mugetsuGo(x, fx.sel)} disabled={!done} style={sbtn(true, { opacity: done ? 1 : 0.4 })}>
                        召喚する（{fx.sel.length}/{info.n}枚）
                      </button>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        しない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "gstrike") {
                // G・ストライク：相手のクリーチャーを1体選ぶと、そのターンは攻撃できない
                const opps = vs && oppSnap ? oppSnap.battle.map((b, i) => ({ i, n: b.n, nc: b.nc })).filter((b) => b.n && !b.nc) : [];
                const done = (txt, send) => {
                  if (send) vsSend({ t: "req", by: srcName, text: send });
                  change(txt, () => {});
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>《{srcName}》のG・ストライク：相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーは攻撃できない（任意）</div>
                    {vs && opps.length > 0 ? (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        {opps.map((o) => {
                          const oc = oppCard(o.n);
                          return (
                            <div key={o.i} onClick={() => done(`G・ストライク：相手の《${o.n}》はこのターン攻撃できない`, `G・ストライク：《${o.n}》（左から${o.i + 1}番目）はこのターン攻撃できません`)} style={{ cursor: "pointer", border: `2px solid ${P.line}`, borderRadius: 4, padding: 1, textAlign: "center", fontSize: 10, width: 56 }}>
                              {oc ? <CardImage card={oc} name={o.n} width={52} /> : <CardBack w={52} />}
                              選ぶ
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <button onClick={() => done("G・ストライク：相手のクリーチャー1体はこのターン攻撃できない")} style={sbtn(true)}>選んだ（攻撃できない）</button>
                      </div>
                    )}
                    {yesNo(null, vs && !opps.length ? "対象がいない" : "選ばない")}
                  </>
                );
              } else if (x.k === "shieldstack") {
                // シールドの束：置くカード（山札の上・見ているカード・この呪文）を、自分のシールド1つの上／下に重ねる
                const cid = x.what === "deck" ? st.z.deck[0] : x.what === "look" ? st.z.look[0] : x.src;
                const cc = cid && st.cards[cid];
                const fixed = x.target === "moved" ? (fx.moved || []).find((m) => st.z.shield.includes(m)) : x.target === "self" ? (st.z.shield.includes(x.src || fx.src) ? x.src || fx.src : null) : null;
                const cnt = Math.min(x.upTo && fx.cnt ? fx.cnt : x.n || 1, st.z.deck.length);
                const go = (t) => {
                  if (x.each) {
                    // シールド1つにつき1枚（各シールド・すべてのシールド）：山札の上から順に、いまのシールドそれぞれに重ねる
                    change(`効果：山札の上から${Math.min(st.z.shield.length, st.z.deck.length)}枚を、${x.up ? "表向き" : "裏向き"}のまま各シールドの${x.pos === "top" ? "上" : "下"}に置く（束）`, (s) => {
                      const deck = s.z.deck.slice();
                      s.z.shield.slice().forEach((sh, i) => deck[i] && stackOnShield(s, deck[i], sh, x.pos, x.up));
                    });
                    return fxNext();
                  }
                  change(`効果：${x.what === "deck" ? `山札の上から${cnt}枚` : `《${cc.n}》`}を${x.up ? "表向き" : "裏向き"}のまま、シールド1つの${x.pos === "top" ? "上" : "下"}に置く（束）`, (s) => {
                    if (x.what === "deck") s.z.deck.slice(0, cnt).forEach((d) => stackOnShield(s, d, t, x.pos, x.up));
                    else stackOnShield(s, cid, t, x.pos, x.up);
                  });
                  fxNext();
                };
                body = !cc ? (
                  <div style={{ fontSize: 12, color: P.sub }}>置くカードがありません{yesNo(null, "次へ")}</div>
                ) : !st.z.shield.length ? (
                  <div style={{ fontSize: 12, color: P.sub }}>
                    置き先のシールドがありません
                    {x.what === "src" && (
                      <div style={{ marginTop: 6 }}>
                        <button
                          onClick={() => {
                            change(`《${cc.n}》の効果を解決（墓地へ）`, (s) => place(s, cid, "grave"));
                            fxNext();
                          }}
                          style={sbtn(true)}
                        >
                          墓地へ
                        </button>
                      </div>
                    )}
                    {x.what !== "src" && yesNo(null, "次へ")}
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {x.what === "deck" ? "山札の上から1枚目" : `《${cc.n}》`}を、{x.up ? "表向き" : "裏向き"}のまま自分のシールド1つの{x.pos === "top" ? "上" : "下"}に置きます{x.must ? "" : "（任意）"}（束は1つと数えます）
                    </div>
                    {x.upTo && x.n > 1 && (
                      <div style={{ display: "flex", gap: 5, alignItems: "center", marginTop: 6, fontSize: 12 }}>
                        枚数：
                        {Array.from({ length: x.n }, (_, i) => i + 1).map((k) => (
                          <button key={k} onClick={() => setFx({ ...fx, cnt: k })} style={sbtn(cnt === k, { padding: "3px 9px" })}>{k}</button>
                        ))}
                      </div>
                    )}
                    {x.each ? (
                      <div style={{ marginTop: 6 }}>
                        <button onClick={() => go(null)} style={sbtn(true)}>各シールドに置く（{Math.min(st.z.shield.length, st.z.deck.length)}枚）</button>
                      </div>
                    ) : (
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
                      {(fixed ? [fixed] : st.z.shield).map((t, i) => (
                        <div key={t} data-cpupick="1" onClick={() => go(t)} style={{ position: "relative", cursor: "pointer", border: `2px solid ${P.line}`, borderRadius: 4 }}>
                          {st.cards[t].up ? <CardImage card={st.cards[t].c} name={st.cards[t].n} width={42} /> : <CardBack w={42} />}
                          {(st.cards[t].under || []).length > 0 && <span style={{ position: "absolute", right: 0, top: 0, padding: "0 4px", borderRadius: 7, background: SH_ADD, color: "#fff", fontSize: 9, fontWeight: 800 }}>束{st.cards[t].under.length + 1}</span>}
                          <div style={{ fontSize: 9.5, textAlign: "center", color: P.accent, fontWeight: 700 }}>{fixed ? "その上へ" : `${i + 1}枚目`}</div>
                        </div>
                      ))}
                    </div>
                    )}
                    {!x.must && yesNo(null, "置かない")}
                  </>
                );
              } else if (x.k === "tuck") {
                // 下に置く：置くカード（このカード／それ）を、下に置く先のクリーチャーを選んで置く
                const tid = x.what === "self" ? fx.src : x.that;
                const hosts = x.hostSelf ? [fx.src].filter((h) => zoneOf(st, h) === "battle") : tuckHosts(st, x, tid);
                const tc = st.cards[tid];
                const go = (h) => {
                  change(`効果：《${tc.n}》を《${st.cards[h].n}》の下に置く`, (s) => tuckInto(s, tid, h));
                  fxNext();
                };
                body = !tc || !(zoneOf(st, tid) || parentOf(st, tid)) ? (
                  <div style={{ fontSize: 12, color: P.sub }}>置くカードがもう場にありません（「次へ」で進めてください）{yesNo(null, "次へ")}</div>
                ) : (
                  <>
                    <div style={{ fontSize: 13 }}>
                      《{tc.n}》を{x.hostSelf ? `《${st.cards[fx.src].n}》` : x.hostF === "evo" ? "NEOクリーチャーか進化クリーチャー1体" : "クリーチャー1体"}の下に置きますか？（任意）
                    </div>
                    {hosts.length > 0 ? (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        {hosts.map((h) => (
                          <div key={h} onClick={() => go(h)} style={{ cursor: "pointer", borderRadius: 4, border: `2px solid ${P.line}`, padding: 1 }}>
                            <CardImage card={st.cards[h].c} name={st.cards[h].n} width={54} />
                            <div style={{ fontSize: 10, textAlign: "center", color: P.accent, fontWeight: 700 }}>ここに置く</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4 }}>置ける先のクリーチャーがいません</div>
                    )}
                    {yesNo(null, "置かない")}
                  </>
                );
              } else if (x.k === "kzplus") {
                // キズナプラス：このクリーチャーの下のカードを1枚墓地に置いたら、このクリーチャーと他のクリーチャー1体のKZ能力
                const src = fx.src;
                const unders = (st.cards[src] && st.cards[src].under) || [];
                const own = st.cards[src] && kzOf(st.cards[src].c);
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>キズナプラス：下のカードを1枚墓地に置いて、《{srcName}》と他のクリーチャー1体のKZ能力を使いますか？</div>
                    {unders.length ? (
                      <>
                        <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>墓地に置くカードをタップ</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                          {unders.map((u) => (
                            <div
                              key={u}
                              onClick={() => {
                                change(`キズナプラス：《${st.cards[u].n}》を墓地へ`, (s) => place(s, u, "grave"));
                                fxNext([...(own ? own.steps.map((y) => ({ ...y, src })) : []), { k: "kz", pick: 1, other: true, src }]);
                              }}
                              style={{ cursor: "pointer" }}
                            >
                              <CardImage card={st.cards[u].c} name={st.cards[u].n} width={50} />
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>下にカードがないので使えません。</div>
                    )}
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        {unders.length ? "使わない" : "次へ"}
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "ocast") {
                // 担当 seikimatsu：相手が捨てた呪文を、相手の墓地からコストを支払わずに唱える（任意）
                const oc = (x.names || []).map((n) => ({ n, c: oppCard(n) })).filter((o) => o.c);
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>相手が手札から捨てた{(x.names || []).map((n) => `《${n}》`).join("")}を、相手の墓地からコストを支払わずに唱えますか？（任意）</div>
                    <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>自分の効果として唱えます。カードは相手のもののまま（唱えた後は相手の墓地に残ります）。</div>
                    <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                      {oc.map((o, j) => (
                        <div key={j} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: 6, borderRadius: 8, background: P.card, border: `1px solid ${P.line}` }}>
                          <div onClick={() => onZoom({ c: o.c, n: o.n })} style={{ cursor: "zoom-in", flexShrink: 0 }}>
                            <CardImage card={o.c} name={o.n} width={44} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700 }}>《{o.n}》（相手のカード）</div>
                            <button
                              data-cpupick={j === 0 ? 1 : undefined}
                              onClick={() => {
                                change(`効果：《${o.n}》を、相手の墓地からコストを支払わないで唱える（《${x.by || fx.name || ""}》の効果）`, () => {}); // 「効果：《X》を〜で唱える」の形：相手の「相手が呪文を唱えた時」にも伝わる
                                fxNext(ocastSteps(o.c, o.n, effectsOf, stepLabel).map((y) => ({ ...y, src: fx.src })));
                              }}
                              style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4, padding: "6px 8px", borderRadius: 8, border: `1.5px solid ${P.accent}`, background: P.tray, color: P.text, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", lineHeight: 1.45 }}
                            >
                              <b style={{ color: P.accent }}>唱える（コストなし）</b>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        唱えない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "borrow" && x.ref === "oppn") {
                // 担当 murdan：選んだ相手のカードの「出た時」の能力を、自分が1つ使う
                const oc = (x.names || []).map((n) => ({ n, c: oppCard(n) })).filter((o) => o.c);
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{(x.names || []).map((n) => `《${n}》`).join("")}の「出た時」の能力を、自分が1つ使う{x.may ? "（任意）" : ""}</div>
                    <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>相手のカードの能力を、自分の効果として使います（カードは相手のもののまま）。</div>
                    <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                      {oc.map((o, j) => (
                        <div key={j} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: 6, borderRadius: 8, background: P.card, border: `1px solid ${P.line}` }}>
                          <div onClick={() => onZoom({ c: o.c, n: o.n })} style={{ cursor: "zoom-in", flexShrink: 0 }}>
                            <CardImage card={o.c} name={o.n} width={44} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700 }}>《{o.n}》（相手のカード）</div>
                            {usableCip(o.c).map((ab, k) => (
                              <button
                                key={k}
                                data-cpupick={j === 0 && k === 0 ? 1 : undefined}
                                onClick={() => {
                                  change(`相手の《${o.n}》の「出た時」の能力を使う`, () => {});
                                  fxNext(ab.steps.map((y) => ({ ...y, src: fx.src })));
                                }}
                                style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4, padding: "6px 8px", borderRadius: 8, border: `1.5px solid ${P.accent}`, background: P.tray, color: P.text, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", lineHeight: 1.45 }}
                              >
                                <b style={{ color: P.accent }}>この能力を使う：</b>
                                {ab.text.length > 90 ? ab.text.slice(0, 90) + "…" : ab.text}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        使わない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "borrow") {
                // 使える「出た時」の能力：直前に動かしたカード（なければ手札・墓地・バトル・マナから選ぶ）
                const prev = x.ref === "list" ? x.ids : x.ref === "prev" && fx.moved && fx.moved.length ? fx.moved : null;
                const pool = prev || (x.ref === "battle" ? st.z.battle : [...st.z.hand, ...st.z.grave, ...st.z.battle, ...st.z.mana]).filter((id) => id !== fx.src);
                const cands = pool.filter((id) => st.cards[id] && matchFilter(x.f, st.cards[id].c) && usableCip(st.cards[id].c).length);
                const miss = prev && !cands.length;
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {prev ? `${prev.map((id) => `《${st.cards[id].n}》`).join("")}の` : x.cond ? `「${x.cond}」の` : ""}「出た時」の能力を1つ使う{x.may ? "（任意）" : ""}
                    </div>
                    {!prev && <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>どのカードか分からないので、{x.ref === "battle" ? "バトルゾーン" : "手札・墓地・バトル・マナ"}の「出た時」の能力を持つカードから選んでください。</div>}
                    {miss && <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>{x.cond && !prev.some((id) => matchFilter(x.f, st.cards[id].c)) ? `「${x.cond}」ではないので` : "いま使える「出た時」の能力がないので"}使えません。</div>}
                    <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                      {cands.map((id) => (
                        <div key={id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: 6, borderRadius: 8, background: P.card, border: `1px solid ${P.line}` }}>
                          <div onClick={() => onZoom({ c: st.cards[id].c, n: st.cards[id].n })} style={{ cursor: "zoom-in", flexShrink: 0 }}>
                            <CardImage card={st.cards[id].c} name={st.cards[id].n} width={44} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700 }}>《{st.cards[id].n}》</div>
                            {usableCip(st.cards[id].c).map((ab, k) => (
                              <button
                                key={k}
                                onClick={() => {
                                  if (x.once) onceRef.current.add(x.once);
                                  change(`《${st.cards[id].n}》の「出た時」の能力を使う`, () => {});
                                  fxNext(ab.steps.map((y) => ({ ...y, src: id })));
                                }}
                                style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4, padding: "6px 8px", borderRadius: 8, border: `1.5px solid ${P.accent}`, background: P.tray, color: P.text, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", lineHeight: 1.45 }}
                              >
                                <b style={{ color: P.accent }}>この能力を使う：</b>
                                {ab.text.length > 90 ? ab.text.slice(0, 90) + "…" : ab.text}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        {miss || !cands.length ? "次へ" : x.may ? "使わない" : "使わない（手で処理）"}
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "oact" && oppSnap) {
                const list = x.look ? vsPeek || [] : oppSnap[x.zone] || [];
                const ocard = (o) => (o && typeof o === "object" ? (o.n ? oppCard(o.n) : null) : o ? oppCard(o) : null);
                const fits = (o) => {
                  const c = ocard(o);
                  if (x.tapf && o && typeof o === "object" && (x.tapf === "untapped" ? o.tap : !o.tap)) return false;
                  if (o && typeof o === "object" && o.ns && x.zone === "battle") return false; // ラビリンスで選ばれない
                  // 効果で与えた「選ばれない」（nx）・「呪文によって選ばれない」（nxs：効果のもとが呪文のとき）
                  if (o && typeof o === "object" && x.zone === "battle" && !x.look && (o.nx || (o.nxs && (fx.kind === "spell" || (fx.src != null && st.cards[fx.src] && isSpell(st.cards[fx.src].c)))))) return false;
                  // 担当 s2：「このクリーチャーは、呪文によって相手に選ばれない」・相手の場の「自分のドラゴンは、呪文によって相手に選ばれない」（効果のもとのカードが呪文か・コスト・文明で）
                  if (c && x.zone === "battle" && !x.look && !fx.all && selBanOpp(c, fx, list, o)) return false;
                  // クリーチャーを選ぶ効果では、クリーチャーではないカード（フィールド・フォートレス・禁断の鼓動など）は選べない
                  if (x.zone === "battle" && ((o && typeof o === "object" && o.nc) || (c && !isCreature(c))) && (/クリーチャー/.test(x.cond || "") || /クリーチャー/.test((x.f && x.f.type) || ""))) return false;
                  let f = x.sameCost && fx.lastCost != null && !isNaN(fx.lastCost) ? { ...x.f, min: fx.lastCost, max: fx.lastCost } : x.maxLast && fx.lastCost != null && !isNaN(fx.lastCost) ? { ...x.f, max: fx.lastCost } : x.f;
                  // パワーの条件は、相手の画面で計算した今のパワーで（届いていれば）
                  if (f && (f.pmax != null || f.pmin != null) && o && typeof o === "object" && o.p != null) {
                    if ((f.pmax != null && o.p > f.pmax) || (f.pmin != null && o.p < f.pmin)) return false;
                    const { pmax, pmin, ...rest } = f;
                    f = rest;
                  }
                  return !c || !f || f.loose || matchFilter(f, c);
                };
                const idxs = list.map((o, i) => i);
                const undC = qa6UndCands(x, list, oppCard, (c) => fx.all || !x.f || x.f.loose || matchFilter(x.f, c)); // 担当 qa6：相手のクリーチャーの下のカード
                const cands = [...(fx.all ? idxs : idxs.filter((i) => fits(list[i]))), ...undC.map((u) => u.key)];
                const lim = x.n >= 99 ? cands.length : x.n;
                // 同期の妖精など「相手がクリーチャーを選ぶなら、可能ならこのクリーチャーを選ぶ」（pr）：それを選び切るまで他は選べない
                const prI = x.zone === "battle" && !x.look && !fx.all ? cands.filter((i) => list[i] && typeof list[i] === "object" && list[i].pr) : [];
                const prOk = !prI.length || fx.sel.every((i) => prI.includes(i)) || prI.every((i) => fx.sel.includes(i));
                const canGo = prOk && (x.upTo || x.may ? fx.sel.length <= lim : fx.sel.length === Math.min(lim, cands.length));
                const oCost = (i) => costOf(ocard(list[i]) || {}) || 0;
                const oSum = fx.sel.reduce((a, i) => a + oCost(i), 0);
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{x.text}</div>
                    <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>
                      {x.look ? (vsPeek ? (x.view ? "相手の手札です。" : `相手の手札を見て、${x.n}枚${x.upTo ? "まで" : ""}選んでください（相手の画面で${x.to === "deck" ? (x.bottom ? "山札の下に置かれます" : "山札に置かれます") : x.to === "hand" ? "手札に残ります" : "捨てられます"}）。`) : "相手の手札を確認しています…") : `相手の${x.zone === "shield" ? "シールド" : ZN[x.zone] || "バトルゾーン"}から${x.n >= 99 ? "好きな数" : `${x.n}つ`}${x.upTo ? "まで" : ""}選んでください。${x.murdan ? "選んだカードの「出た時」の能力を使えます（そのあと相手の山札の下へ）。" /* 担当 murdan */ : "選んだカードは相手の画面で動きます。"}`}
                      {prI.length > 0 && `（${prI.map((i) => `《${list[i].n}》`).join("")}は「可能ならこのクリーチャーを選ぶ」ので、先に選びます）`}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {list.map((o, i) => {
                        const c = ocard(o);
                        const on = fx.sel.includes(i);
                        const can = cands.includes(i) && (!x.sumMax || on || oSum + oCost(i) <= x.sumMax) && (on || !prI.length || prI.includes(i) || prI.every((j) => fx.sel.includes(j)));
                        const tap = o && typeof o === "object" && o.tap;
                        return (
                          <div
                            key={i}
                            data-ocand={can ? i : undefined /* CPUが相手のカードを選ぶ目印 */}
                            data-osel={on ? 1 : undefined}
                            data-opick={can && !on ? Math.max(1, (o && typeof o === "object" && +o.p) || (c ? (costOf(c) || 0) * 1000 : 1)) : undefined} // CPU・自動プレイが選ぶ候補（数字が大きいほど強そう）
                            onClick={() => can && setFx({ ...fx, sel: on ? fx.sel.filter((y) => y !== i && !(prI.includes(i) && !prI.includes(y))) : lim === 1 ? [i] : fx.sel.length >= lim ? fx.sel : [...fx.sel, i] })}
                            style={{ cursor: can ? "pointer" : "default", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: can ? 1 : 0.3, transform: tap ? "rotate(90deg)" : "none", margin: tap ? "0 8px" : 0 }}
                          >
                            {c ? <CardImage card={c} name={c.n} width={48} /> : <CardBack w={48} />}
                          </div>
                        );
                      })}
                      {undC.map((u) => { /* 担当 qa6：相手のクリーチャーの下のカード */
                        const on = fx.sel.includes(u.key);
                        return (
                          <div key={u.key} data-ound={u.key} onClick={() => setFx({ ...fx, sel: on ? fx.sel.filter((y) => y !== u.key) : lim === 1 ? [u.key] : fx.sel.length >= lim ? fx.sel : [...fx.sel, u.key] })} style={{ cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, display: "flex", flexDirection: "column", alignItems: "center", width: 52 }}>
                            <CardImage card={u.c} name={u.n} width={48} />
                            <span style={{ fontSize: 9, color: P.sub, textAlign: "center", lineHeight: 1.2 }}>（下のカード）</span>
                          </div>
                        );
                      })}
                      {!list.length && <div style={{ fontSize: 12, color: P.sub }}>相手の{x.zone === "shield" ? "シールド" : x.zone === "grave" ? "墓地にカード" /* 担当 murdan */ : "クリーチャー"}がありません</div>}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                      {x.view ? (
                        <button onClick={() => fxNext()} disabled={!vsPeek} style={sbtn(true, { opacity: vsPeek ? 1 : 0.4 })}>
                          確認した（次へ）
                        </button>
                      ) : (
                        <>
                          <button onClick={() => fxDo(fx.sel)} disabled={!canGo || !fx.sel.length} style={sbtn(true, { opacity: canGo && fx.sel.length ? 1 : 0.4 })}>
                            決定（{fx.sel.length}）
                          </button>
                          <button onClick={() => (!cands.length && x.draw && x.to === "deck" ? fxDo([]) : fxNext([], true))} style={sbtn(false)} /* 担当 qa2：対象がなくても相手は引く（アルカディア・スパーク） */>
                            {cands.length ? "選ばない" : "次へ"}
                          </button>
                        </>
                      )}
                      {!x.view && cands.length < list.length && (
                        <label style={{ fontSize: 11.5, color: P.sub, display: "flex", alignItems: "center", gap: 4 }}>
                          <input type="checkbox" checked={fx.all} onChange={(e) => setFx({ ...fx, all: e.target.checked, sel: [] })} />
                          条件に合わないカードも選べるようにする
                        </label>
                      )}
                    </div>
                  </>
                );
              } else if (x.k === "glink") {
                const gl = glinkOf(st.cards[x.src].c);
                const cands = st.z.battle.filter((g) => g !== x.src && st.cards[g].link == null && gl && (gl.names.includes(st.cards[g].n) || (gl.kws || []).some((k) => hasKwLine(st.cards[g].c, k))));
                const doLink = (g) => {
                  change(`G・リンク：《${st.cards[x.src].n}》を《${st.cards[g].n}》の${gl.side === "left" ? "左" : "右"}横にリンク`, (s) => {
                    s.cards[x.src] = { ...s.cards[x.src], link: g };
                    s.cards[g] = { ...s.cards[g], link: x.src };
                  });
                  if (opt.auto) setTimeout(() => queueRef.current && queueRef.current([x.src, g].flatMap((w) => (live.current.cards[w] ? godLinkA16(live.current.cards[w].c).map((a) => mkEff(w, live.current.cards[w].n, a.steps.map((y) => ({ ...y, src: w })), "a16god")) : []))), 0); // 担当 a16：「このクリーチャーがゴッドとリンクした時、〜」
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>G・リンク：リンクするゴッドを選んでください（パワーは合計・1体のクリーチャーとして扱う）</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {cands.map((g) => (
                        <button key={g} onClick={() => doLink(g)} style={sbtn(true)}>
                          《{st.cards[g].n}》
                        </button>
                      ))}
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        リンクしない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "sfpick") {
                const pickSf = (sid) => {
                  change(sid == null ? "シールド・フォース：シールドを選ばない" : `シールド・フォース：《${st.cards[x.src].n}》のためにシールド${st.z.shield.indexOf(sid) + 1}枚目を選ぶ`, (s) => (s.cards[x.src] = { ...s.cards[x.src], sf: sid }));
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>シールド・フォース：シールドを1つ選んでください（そのシールドがある間、SF能力を得る）</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {st.z.shield.map((sid, i) => (
                        <button key={sid} onClick={() => pickSf(sid)} style={sbtn(true)}>
                          {i + 1}枚目
                        </button>
                      ))}
                      <button onClick={() => pickSf(null)} style={sbtn(false)}>
                        選ばない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "aura") {
                // オーラを付ける（310.2）。ギガ・オレガ・オーラは「付けてからGR召喚」か「GR召喚を2回して1体に付ける」
                const on = zoneOf(st, x.src) === "battle" && st.cards[x.src].aura == null;
                const hosts = on ? auraHosts(st, x) : [];
                const giga = x.kind === "giga" && !x.pick;
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{!on ? "このオーラはもう付けるところがありません" : x.pick ? "GR召喚したクリーチャーのうち、オーラを付ける1体を選んでください" : giga ? "ギガ・オレガ・オーラ：自分のGRクリーチャーに付けてからGR召喚するか、GR召喚を2回してそのうちの1体に付けます" : "オーラを付ける自分のGRクリーチャーを選ぶか、GR召喚してそれに付けます"}</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {hosts.map((t) => (
                        <button key={t} data-aurahost="1" onClick={() => auraStep(x, giga ? "on+gr" : "on", t)} style={sbtn(true)}>
                          《{st.cards[t].n}》に付ける{giga ? "（その後GR召喚）" : ""}{aurasOn(st, t).length ? `（オーラ${aurasOn(st, t).length}枚）` : ""}
                        </button>
                      ))}
                      {on && !x.pick && st.z.gr.length > 0 && (
                        <button data-auragr="1" onClick={() => auraStep(x, giga ? "gr2" : "gr")} style={sbtn(true)}>
                          {giga ? "GR召喚を2回して1体に付ける" : "GR召喚して付ける"}
                        </button>
                      )}
                      <button onClick={() => auraStep(x, "cancel")} style={sbtn(false)}>
                        {on ? `付けずに${ZN[st.cards[x.src].auraQ || "hand"] || "手札"}に戻す` : "次へ"}
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "crossto") {
                const cands = st.z.battle.filter((id) => id !== x.src && isCreature(st.cards[id].c));
                const wpn = /ドラグハート/.test((st.cards[x.src].c && st.cards[x.src].c.t) || "");
                const doCross = (t) => {
                  change(wpn ? `装備：《${st.cards[x.src].n}》を《${st.cards[t].n}》に装備する` : `クロス：《${st.cards[x.src].n}》を《${st.cards[t].n}》にクロスする`, (s) => (s.cards[x.src] = { ...s.cards[x.src], cross: t }));
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{wpn ? "装備するクリーチャーを選んでください" : "クロスするクリーチャーを選んでください"}</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {cands.map((t) => (
                        <button key={t} onClick={() => doCross(t)} style={sbtn(true)}>
                          《{st.cards[t].n}》
                        </button>
                      ))}
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        やめる
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "dynamo") {
                const cands = st.z.battle.filter((id) => id !== x.src && isCreature(st.cards[id].c) && hasKwLine(st.cards[id].c, "ダイナモ"));
                const give = (t) => {
                  const bs = boardStats(live.current)[x.src];
                  const kws = bs ? [...bs.kws].filter((k) => k !== "ダイナモ") : [];
                  const pw = bs ? bs.power : parseInt(st.cards[x.src].c.p, 10) || 0;
                  change(`ダイナモ：《${st.cards[x.src].n}》をタップして、パワー${pw}と能力を《${st.cards[t].n}》に加える（ターンの終わりまで）`, (s) => {
                    s.cards[x.src] = { ...s.cards[x.src], tap: true };
                    s.tmp = [...(s.tmp || []), { id: t, text: "ダイナモ", until: "turn", power: pw, kws, bplus: 0, ref: x.src, srcName: st.cards[x.src].n, n: 1 }];
                  });
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>ダイナモ：パワーと能力を渡す先を選んでください</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {cands.map((t) => (
                        <button key={t} onClick={() => give(t)} style={sbtn(true)}>
                          《{st.cards[t].n}》
                        </button>
                      ))}
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        やめる
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "choosew") {
                const val = fx.word == null ? "" : String(fx.word);
                const go = (w) => {
                  w = String(w || "").trim();
                  if (!w) return flash(`${x.what}を入力してください`);
                  const cur = fxRef.current;
                  const steps = cur.steps.flatMap((y, i) => (i > cur.i && y.k === "cdefer" ? parseDeferred(y.text, w).map((z) => ({ ...z, src: cur.src })) : [y]));
                  change(`${x.what}を選ぶ：${w}`, () => {});
                  setF({ ...cur, steps, word: null });
                  fxNext();
                };
                const CIVS = ["光", "水", "闇", "火", "自然"];
                const races = x.what === "種族" ? [...new Set([...st.z.battle, ...st.z.hand].flatMap((id) => (st.cards[id].c && st.cards[id].c.r) || []))].slice(0, 12) : [];
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{x.what}を1つ選んでください</div>
                    {x.what === "文明" ? (
                      <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                        {CIVS.map((cv) => (
                          <button key={cv} onClick={() => go(cv)} style={sbtn(true)}>
                            {cv}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                          {races.map((r2) => (
                            <button key={r2} onClick={() => go(r2)} style={sbtn(false, { padding: "4px 10px" })}>
                              {r2}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                          <input value={val} placeholder="種族名" onChange={(e) => setFx({ ...fx, word: e.target.value })} onKeyDown={(e) => e.key === "Enter" && go(val)} style={{ flex: 1, padding: "8px 10px", fontSize: 16, borderRadius: 8, border: `1.5px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit" }} />
                          <button onClick={() => go(val)} style={sbtn(true)}>
                            決定
                          </button>
                        </div>
                      </>
                    )}
                  </>
                );
              } else if (x.k === "plsel") {
                const choose = (who) => {
                  change(`プレイヤーを選ぶ：${who === "me" ? "自分" : "相手"}`, () => {});
                  fxRef.current = { ...fxRef.current, pl: who };
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>プレイヤーを1人選んでください</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => choose("me")} style={sbtn(true)}>
                        自分
                      </button>
                      <button onClick={() => choose("opp")} style={sbtn(false)}>
                        相手
                      </button>
                      {x.may && (
                        <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                          選ばない
                        </button>
                      )}
                    </div>
                  </>
                );
              } else if (x.k === "gachi") {
                // ガチンコ・ジャッジ：お互いに山札の上を見せ、自分のコスト（パワー）が相手以上なら勝ち。見せたカードは山札の一番下へ
                const myId = fx.gmy != null ? fx.gmy : null;
                const val = (c) => gachiValOni(c, !!x.power, costOf); // 担当 onikiri：パワーの∞・パワーのないカードは0・ツインパクトは大きいほうのコスト（src/fx/onikiri.js）
                const myC = myId != null && st.cards[myId] ? st.cards[myId].c : null;
                const oppC = vs && vsGtop && vsGtop.n ? oppCard(vsGtop.n) : null;
                const unit = x.power ? "パワー" : "コスト";
                const start = () => {
                  const t = live.current.z.deck[0];
                  if (t == null) {
                    flash("山札がないので、ガチンコ・ジャッジに負けます", 3000);
                    return gachiDone(x, false, null);
                  }
                  setVsGtop(null);
                  if (vs) vsSend({ t: "gtop", by: fx.name || "" });
                  setFx({ ...fx, gmy: t });
                };
                const auto = vs && myC && vsGtop ? (vsGtop.n ? val(myC) >= val(oppC) : true) : null;
                body =
                  myId == null ? (
                    <>
                      <div style={{ fontSize: 13 }}>{x.text}（お互いに山札の上から1枚目を見せ、自分の{unit}が相手以上なら勝ち）</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        <button onClick={start} style={sbtn(true)}>
                          ガチンコ・ジャッジする
                        </button>
                        <button
                          onClick={() => {
                            // しない：勝ったら・負けたらの手順をどちらも飛ばす
                            const cur = fxRef.current;
                            fxRef.current = { ...cur, steps: cur.steps.map((y, j) => (j > cur.i && (y.gg === x.g || y.gg === x.gl) ? { ...y, skipped: true } : y)) };
                            fxNext([], true);
                          }}
                          style={sbtn(false)}
                        >
                          {x.b5loop && (fx.b5w || 0) > 0 ? `ここで中止する（${fx.b5w}回勝ち）` : x.may ? "しない" : "飛ばす" /* 担当 hunt6：くり返すガチンコ・ジャッジは「中止」とわかるように */}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: 13 }}>ガチンコ・ジャッジ</div>
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginTop: 6, flexWrap: "wrap" }}>
                        <div style={{ textAlign: "center", fontSize: 11.5 }}>
                          {myC ? <CardImage card={myC} name={st.cards[myId].n} width={56} /> : null}
                          <div>
                            自分：{unit}
                            {gachiValText(val(myC))}
                          </div>
                        </div>
                        {vs && (
                          <div style={{ textAlign: "center", fontSize: 11.5 }}>
                            {!vsGtop ? "相手の山札の上を確認しています…" : oppC ? <CardImage card={oppC} name={oppC.n} width={56} /> : "相手の山札がありません"}
                            {vsGtop && (
                              <div>
                                相手：{unit}
                                {gachiValText(val(oppC))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {vs ? (
                        <div style={{ display: "flex", gap: 6, marginTop: 6, alignItems: "center", flexWrap: "wrap" }}>
                          {auto != null && <b style={{ fontSize: 13 }}>{auto ? "自分の勝ち" : "自分の負け"}</b>}
                          <button onClick={() => gachiDone(x, auto, myId)} disabled={auto == null} style={sbtn(true, { opacity: auto == null ? 0.4 : 1 })}>
                            次へ
                          </button>
                        </div>
                      ) : (
                        <>
                          <div style={{ fontSize: 11, color: P.sub, marginTop: 4 }}>一人回しでは相手の山札がないので、勝ったかどうかを選んでください（相手のカードの{unit}が{gachiValText(val(myC))}以下なら勝ち）。</div>
                          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                            <button onClick={() => gachiDone(x, true, myId)} style={sbtn(true)}>
                              勝った
                            </button>
                            <button onClick={() => gachiDone(x, false, myId)} style={sbtn(false)}>
                              負けた
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  );
              } else if (x.k === "ask") {
                // 盤面から確かめられない条件：満たしているかをこちらで答える。満たしていなければ続きを飛ばす
                const answer = (yes) => {
                  const cur = fxRef.current;
                  const steps = cur.steps.slice();
                  const ok = yes;
                  let j = cur.i + 1;
                  if (!ok) while (j < steps.length && steps[j].ig === x.g) (steps[j] = { ...steps[j], skipped: true }), j++;
                  change(`条件「${x.text}」：${yes ? "はい" : "いいえ"}`, () => {});
                  fxRef.current = { ...cur, steps, i: j - 1 };
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>
                      次の条件を満たしていますか？<br />
                      <b>「{x.text}」</b>
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => answer(true)} style={sbtn(true)}>
                        はい
                      </button>
                      <button onClick={() => answer(false)} style={sbtn(false)}>
                        いいえ
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "declare") {
                const val = fx.num == null ? "" : String(fx.num);
                const go = () => {
                  const k = parseInt(val, 10);
                  if (isNaN(k) || k < 0) return flash("0以上の数字を入力してください");
                  const cur = fxRef.current;
                  const steps = cur.steps.map((y, i) => {
                    if (i <= cur.i || !y.text) return y;
                    const text = y.text.replace(/(?:その|選んだ)数字/g, `宣言した数字（${k}）`);
                    // 「その数字と同じコストの相手のエレメントをすべて破壊する」は、コストが合うものを自動で破壊する
                    if (y.k === "opp" && /^宣言した数字（\d+）と同じコストの相手の(?:エレメント|クリーチャー)をすべて破壊する/.test(text)) return { k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f: { min: k, max: k }, cond: `コスト${k}`, tapf: null, text: `コスト${k}の相手のエレメントをすべて破壊する` };
                    return { ...y, text };
                  });
                  change(`宣言：数字「${k}」`, () => {});
                  setF({ ...cur, steps, num: null });
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>数字を1つ選んで宣言してください（コストの数字）</div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={val}
                        placeholder="数字"
                        onChange={(e) => setFx({ ...fx, num: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && go()}
                        style={{ width: 90, padding: "8px 10px", fontSize: 16, borderRadius: 8, border: `1.5px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit" }}
                      />
                      <button onClick={go} disabled={val === ""} style={sbtn(true, { opacity: val === "" ? 0.4 : 1 })}>
                        宣言する
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "stack2") {
                const mine = st.z.battle.filter((id) => st.cards[id].up);
                const sel2 = fx.sel.slice(0, 2);
                const put = (a, b) => {
                  change(`効果：《${st.cards[a].n}》を《${st.cards[b].n}》の下に置く`, (s) => {
                    s.z.battle = s.z.battle.filter((y) => y !== a);
                    s.cards[b] = { ...s.cards[b], under: [a, ...(s.cards[a].under || []), ...(s.cards[b].under || [])] };
                    s.cards[a] = { ...s.cards[a], under: [], tap: false };
                  });
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>自分のクリーチャーを2体選び、そのうち1体をもう1体の下に置きます</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {mine.map((id) => (
                        <div key={id} onClick={() => setFx({ ...fx, sel: sel2.includes(id) ? sel2.filter((y) => y !== id) : sel2.length >= 2 ? [sel2[1], id] : [...sel2, id] })} style={{ outline: sel2.includes(id) ? `3px solid ${P.accent}` : "none", borderRadius: 6 }}>
                          <CardImage card={st.cards[id].c} name={st.cards[id].n} width={52} />
                        </div>
                      ))}
                      {!mine.length && <span style={{ fontSize: 12, color: P.sub }}>バトルゾーンにクリーチャーがいません</span>}
                    </div>
                    {sel2.length === 2 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        <button onClick={() => put(sel2[0], sel2[1])} style={sbtn(true)}>
                          《{st.cards[sel2[0]].n}》を《{st.cards[sel2[1]].n}》の下へ
                        </button>
                        <button onClick={() => put(sel2[1], sel2[0])} style={sbtn(true)}>
                          《{st.cards[sel2[1]].n}》を《{st.cards[sel2[0]].n}》の下へ
                        </button>
                      </div>
                    )}
                    <div style={{ marginTop: 6 }}>
                      <button onClick={() => fxNext([], true)} style={sbtn(false)}>
                        しない
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "manual")
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{x.text}</div>
                    <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>自動では処理できない文です。下の候補からカードを選んで動かし、処理してから次へ進んでください。</div>
                    {(() => {
                      const g = manualGuess(x.text) || {};
                      const mz = fx.mz || g.from || "hand";
                      const mto = fx.mto || g.to || "grave";
                      const sel = (fx.msel || []).filter((id) => st.z[mz].includes(id));
                      const ZS = [["hand", "手札"], ["battle", "バトル"], ["mana", "マナ"], ["grave", "墓地"], ["shield", "シールド"], ["deck", "山札"], ["hyper", "超次元"]];
                      const DS = [["grave", "墓地"], ["hand", "手札"], ["mana", "マナ"], ["battle", "バトル"], ["shield", "シールド"], ["deckTop", "山札の上"], ["deckBottom", "山札の下"], ["tap", "タップ"], ["untap", "アンタップ"]];
                      const go = () => {
                        if (!sel.length) return;
                        if (mto === "tap" || mto === "untap") change(`効果：${sel.map((id) => `《${st.cards[id].n}》`).join("")}を${mto === "tap" ? "タップ" : "アンタップ"}`, (s2) => sel.forEach((id) => (s2.cards[id] = { ...s2.cards[id], tap: mto === "tap" })));
                        else sel.forEach((id) => move(id, mto === "deckTop" || mto === "deckBottom" ? "deck" : mto, mto === "deckBottom" ? { bottom: true } : mto === "shield" ? {} : {}));
                        setFx({ ...(fxRef.current || fx), msel: [] });
                      };
                      return (
                        <div style={{ marginTop: 6 }}>
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", fontSize: 11.5, alignItems: "center" }}>
                            どこから：
                            {ZS.map(([z, l]) => (
                              <button key={z} onClick={() => setFx({ ...fx, mz: z, msel: [] })} style={sbtn(mz === z, { padding: "3px 8px" })}>
                                {l}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 5, maxHeight: 200, overflowY: "auto" }}>
                            {st.z[mz].map((id) => {
                              const on = sel.includes(id);
                              const face = mz !== "deck" && (mz !== "shield" || st.cards[id].up);
                              return (
                                <div key={id} onClick={() => setFx({ ...fx, msel: on ? sel.filter((y) => y !== id) : [...sel, id] })} style={{ cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: on || !sel.length ? 1 : 0.7 }}>
                                  {face ? <CardImage card={st.cards[id].c} name={st.cards[id].n} width={46} /> : <CardBack w={46} />}
                                </div>
                              );
                            })}
                            {!st.z[mz].length && <div style={{ fontSize: 12, color: P.sub }}>カードがありません</div>}
                          </div>
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", fontSize: 11.5, alignItems: "center", marginTop: 6 }}>
                            動かし先：
                            {DS.map(([z, l]) => (
                              <button key={z} onClick={() => setFx({ ...fx, mto: z })} style={sbtn(mto === z, { padding: "3px 8px" })}>
                                {l}
                              </button>
                            ))}
                          </div>
                          <button onClick={go} disabled={!sel.length} style={sbtn(true, { marginTop: 6, opacity: sel.length ? 1 : 0.4 })}>
                            選んだ{sel.length}枚を動かす
                          </button>
                        </div>
                      );
                    })()}
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <button onClick={() => fxNext()} style={sbtn(true)}>
                        処理した（次へ）
                      </button>
                    </div>
                  </>
                );
              else if (x.k === "s7") {
                // 7777777（スロットン：表向きの1枚を選ぶ。ツインパクトはどちらかのコストを選ぶ）／セプトン（表向きのカードの持つコストから1つ選ぶ）
                const sept = /セプトン/.test(fx.name || (fx.src != null && st.cards[fx.src] ? st.cards[fx.src].n : "") || "");
                const costsOf = (c) => (c ? [...new Set([c, ...(c.b || [])].map(costOf).filter((k) => k != null))] : []);
                const doS7 = (costs, what) => {
                  vsSend({ t: "s7do", cost: costs[0], costs, by: fx.name || "" });
                  change(`効果：${what}を選ぶ（コスト${costs.join("・")}の相手のクリーチャーすべてと表向きの3枚を相手の山札の下へ）`, () => {});
                  setVsS7(null);
                  fxNext();
                };
                const pickS7 = (n) => {
                  const ks = costsOf(oppCard(n));
                  if (!ks.length) return flash("このカードのコストが読み取れません。下の数字からコストを選んでください", 3500);
                  doS7(ks, `相手の《${n}》`);
                };
                const numRow = (onPick, note) => (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: 11.5, color: P.sub }}>{note}</div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                      {Array.from({ length: 13 }, (_, k) => (
                        <button key={k} onClick={() => onPick(k)} style={sbtn(false, { minWidth: 34, padding: "4px 6px" })}>
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>
                );
                const soloDone = (k) => {
                  change(`効果：コスト${k}を選ぶ（一人回し：コスト${k}の相手のクリーチャーすべてと表向きの3枚を相手の山札の下へ。相手の盤面は手で）`, () => {});
                  fxNext();
                };
                const vsNames = (vsS7 && vsS7.names) || [];
                const allK = [...new Set(vsNames.flatMap((n) => costsOf(oppCard(n))))].sort((a, b) => a - b);
                const unread = vsNames.some((n) => !costsOf(oppCard(n)).length);
                body = !vs ? (
                  <>
                    <div style={{ fontSize: 13 }}>{x.text}</div>
                    <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>一人回しには相手の山札とクリーチャーがないので、カードは動きません。相手の山札の上3枚から選ぶつもりのコストを記録できます（相手の盤面は手で処理してください）。</div>
                    {numRow(soloDone, "選ぶコスト")}
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => fxNext()} style={sbtn(true)}>
                        処理した（次へ）
                      </button>
                    </div>
                  </>
                ) : !vsS7 ? (
                  <>
                    <div style={{ fontSize: 13 }}>{x.text}</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <button onClick={() => (vsSend({ t: "s7top", n: x.n || 3, by: fx.name || "" }), setVsS7({ wait: true }))} style={sbtn(true)}>
                        相手の山札の上から{x.n || 3}枚を表向きにしてもらう
                      </button>
                    </div>
                  </>
                ) : vsS7.wait ? (
                  <>
                    <div style={{ fontSize: 13 }}>相手の山札の上を待っています…</div>
                    <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>相手から返事が来ないとき（相手のアプリが古いなど）は、相手に3枚を表向きにしてもらい、コストを選んで送れます。</div>
                    {numRow((k) => doS7([k], `コスト${k}`), "選ぶコスト（手で）")}
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 13 }}>
                      {sept
                        ? `相手が表向きにしたカードの持つコストから1つ選んでください（そのコストの相手のクリーチャーすべてと、この${vsNames.length}枚が相手の山札の下へ）`
                        : `相手が表向きにしたカードから1枚選んでください（そのコストの相手のクリーチャーすべてと、この${vsNames.length}枚が相手の山札の下へ）`}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      {vsNames.map((n, i) => {
                        const c = oppCard(n);
                        const ks = costsOf(c);
                        return (
                          <div key={i} onClick={sept || ks.length > 1 ? () => onZoom({ c, n }) : () => pickS7(n)} style={{ cursor: "pointer", textAlign: "center", fontSize: 10.5, width: 60 }}>
                            {c ? <CardImage card={c} name={n} width={52} /> : <CardBack w={52} />}
                            <div>コスト{ks.length ? ks.join("/") : "?"}</div>
                            {/* ツインパクトはどちらか1つのコストを選ぶ（公式Q&A 2019.7.2 7777777） */}
                            {!sept && ks.length > 1 && ks.map((k) => (
                              <button key={k} onClick={(e) => (e.stopPropagation(), doS7([k], `相手の《${n}》（コスト${k}）`))} style={sbtn(true, { padding: "2px 4px", fontSize: 10.5, marginTop: 2, width: "100%" })}>
                                コスト{k}を選ぶ
                              </button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                    {sept && allK.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        {allK.map((k) => (
                          <button key={k} onClick={() => doS7([k], `コスト${k}`)} style={sbtn(true)}>
                            コスト{k}を選ぶ
                          </button>
                        ))}
                      </div>
                    )}
                    {vsNames.length > 0 && unread && numRow((k) => doS7([k], `コスト${k}`), "コストが読み取れないカードがあります。数字でも選べます")}
                    {!vsNames.length && (
                      <button onClick={() => (setVsS7(null), fxNext())} style={sbtn(true)}>
                        次へ（山札がありませんでした）
                      </button>
                    )}
                  </>
                );
              } else if (revealGate(x)) {
                const ids = st.z.look;
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>表向きにしたカード（{ids.length}枚）を確認してください。相手の画面にも見えています。</div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6, maxHeight: 200, overflowY: "auto" }}>
                      {ids.map((id) => (
                        <CardImage key={id} card={st.cards[id].c} name={st.cards[id].n} width={46} onClick={() => onZoom({ c: st.cards[id].c, n: st.cards[id].n })} />
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      <button
                        onClick={() => {
                          const cur = fxRef.current;
                          const steps = cur.steps.slice();
                          steps[cur.i] = { ...x, seen: true };
                          advance({ ...cur, steps });
                        }}
                        style={sbtn(true)}
                      >
                        確認した（{x.k === "shuffle" ? "山札に戻してシャッフル" : "戻す"}）
                      </button>
                    </div>
                  </>
                );
              } else if (x.k === "draw" && x.upTo && x.per !== "cards") {
                // 「N枚まで引く」：1枚ずつ引いて、引いたカードを見てから続けるか決める
                const dn = fx.dn || 0;
                const last = fx.lastDrawn != null && st.cards[fx.lastDrawn] ? st.cards[fx.lastDrawn] : null;
                // 引き終わったら「いま引いた枚数」（dn）を戻す（同じ効果の中で「N枚まで引く」がもう一度ある時：ナイト・マジックなど）
                const stop = () => {
                  fxRef.current = { ...fxRef.current, drawn: dn, dn: 0, lastDrawn: null };
                  fxNext([], dn === 0);
                };
                const draw1 = () => {
                  const s0 = live.current;
                  if (!s0.z.deck.length) return flash("山札がありません"), stop();
                  const top = s0.z.deck[0];
                  change(`効果：カードを1枚引く（${dn + 1}枚目・${x.n}枚まで）`, (s) => void place(s, s.z.deck[0], "hand"));
                  const n2 = dn + 1;
                  if (n2 >= x.n || !live.current.z.deck.length) {
                    fxRef.current = { ...fxRef.current, drawn: n2, dn: 0, lastDrawn: null };
                    return fxNext();
                  }
                  setF({ ...fxRef.current, dn: n2, lastDrawn: top });
                };
                // 残りを1回で引く（途中で見て止める必要がないとき、押す回数を減らす）
                const drawRest = () => {
                  const s0 = live.current;
                  const k = Math.min(x.n - dn, s0.z.deck.length);
                  if (!k) return flash("山札がありません"), stop();
                  change(`効果：カードを${k}枚引く（${dn ? `${dn + 1}〜${dn + k}枚目・` : ""}${x.n}枚まで）`, (s) => {
                    for (let j = 0; j < k && s.z.deck.length; j++) place(s, s.z.deck[0], "hand");
                  });
                  fxRef.current = { ...fxRef.current, drawn: dn + k, dn: 0, lastDrawn: null };
                  fxNext();
                };
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>カードを{x.n}枚まで、1枚ずつ引く（いま{dn}枚引きました）</div>
                    {last && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                        <CardImage card={last.c} name={last.n} width={44} onClick={() => onZoom({ c: last.c, n: last.n })} />
                        <span style={{ fontSize: 11.5, color: P.sub }}>引いたカード：《{last.n}》</span>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      <button onClick={draw1} style={sbtn(true)}>
                        1枚引く（{dn + 1}枚目）
                      </button>
                      {x.n - dn >= 2 && st.z.deck.length >= 2 && (
                        <button onClick={drawRest} style={sbtn(false)}>
                          {dn ? `残り${x.n - dn}枚` : `${x.n}枚`}まとめて引く
                        </button>
                      )}
                      <button onClick={stop} style={sbtn(false)}>
                        {dn ? "ここでやめる" : "引かない"}
                      </button>
                    </div>
                  </>
                );
              } else
                body = (
                  <>
                    <div style={{ fontSize: 13 }}>{x.k === "self" ? stepLabel(x).replace("このクリーチャー", `《${(x.src && st.cards[x.src] && st.cards[x.src].n) || srcName}》`) : stepLabel(x)}</div>
                    {yesNo(
                      (x.k === "draw" || x.k === "top") && x.upTo ? (
                        Array.from({ length: x.per === "cards" ? 1 + ((st.cards[fx.src] && st.cards[fx.src].under) || []).length : x.n }, (_, k) => k + 1).map((k) => (
                          <button key={k} onClick={() => fxDo(null, k)} style={sbtn(true)}>
                            {k}枚{x.k === "draw" ? "引く" : "置く"}
                          </button>
                        ))
                      ) : (
                        <button onClick={() => fxDo()} style={sbtn(true)}>
                          する
                        </button>
                      )
                    )}
                  </>
                );
              // 手順の進み具合（S・トリガーを使うかの確認・終わりの印は数えない）
              const shown = fx.steps.filter((y) => y.k !== "strig" && y.k !== "finish");
              const curN = shown.filter((y) => fx.steps.indexOf(y) <= fx.i).length;
              const nextStep = shown.find((y) => fx.steps.indexOf(y) > fx.i && !y.skipped);
              const srcCard = st.cards[x.k === "strig" ? x.src : fx.src];
              return (
                <div style={box}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                    {srcCard && srcCard.c ? (
                      <div style={{ flexShrink: 0, cursor: "pointer" }} title="カードを大きく見る">
                        <CardImage card={srcCard.c} name={srcCard.n} width={40} onClick={() => onZoom({ c: srcCard.c, n: srcCard.n })} />
                      </div>
                    ) : (
                      <Zap size={16} color={P.accent} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10.5, padding: "0 6px", borderRadius: 8, border: `1px solid ${P.accent}`, color: P.accent, whiteSpace: "nowrap" }}>処理中</span>
                        {badge(fx)}
                        {shown.length > 1 && (
                          <span style={{ fontSize: 10.5, color: P.sub, whiteSpace: "nowrap" }}>
                            手順 {Math.max(1, curN)}/{shown.length}
                          </span>
                        )}
                      </div>
                      <b style={{ display: "block", fontSize: 14, marginTop: 2, lineHeight: 1.35 }}>{srcName ? `《${srcName}》の効果` : "効果"}</b>
                      <div style={{ marginTop: 3 }}>{causeOf(fx, true)}</div>
                    </div>
                  </div>
                  {shown.length > 1 && (
                    <div style={{ fontSize: 11, color: P.sub, marginBottom: 6 }}>
                      {opt.fxSteps ? (
                        shown.map((y, j) => {
                          const idx = fx.steps.indexOf(y);
                          return (
                            <div key={j} style={{ color: idx === fx.i ? P.text : undefined, fontWeight: idx === fx.i ? 700 : 400, textDecoration: y.skipped ? "line-through" : "none", opacity: idx < fx.i ? 0.6 : 1 }}>
                              {idx < fx.i ? "✓ " : idx === fx.i ? "▶ " : "・"}
                              {stepLabel(y)}
                            </div>
                          );
                        })
                      ) : nextStep ? (
                        <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>このあと：{stepLabel(nextStep)}</div>
                      ) : null}
                      <button onClick={() => saveOpt({ ...opt, fxSteps: !opt.fxSteps })} style={{ border: "none", background: "none", padding: 0, marginTop: 2, color: P.accent, fontSize: 11, fontFamily: "inherit", cursor: "pointer" }}>
                        {opt.fxSteps ? "▲ 手順の一覧をたたむ" : "▼ すべての手順を見る"}
                      </button>
                    </div>
                  )}
                  <div style={{ padding: "8px 9px", borderRadius: 8, background: P.card, border: `1px solid ${P.line}` }}>{body}</div>
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
                    {fx.opt ? (
                      <button onClick={fxStop} style={{ ...mini }}>
                        この効果を使わない（破棄）
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          // 強制の効果は、押し間違えないように2回押したときだけ中止する
                          if (stopArm !== fx.key) {
                            setStopArm(fx.key);
                            setTimeout(() => setStopArm((k) => (k === fx.key ? null : k)), 3000);
                            return;
                          }
                          setStopArm(null);
                          fxStop();
                        }}
                        style={{ border: "none", background: "none", padding: "2px 4px", color: stopArm === fx.key ? P.accent : P.sub, fontSize: 11, fontWeight: stopArm === fx.key ? 700 : 400, fontFamily: "inherit", cursor: "pointer", textDecoration: "underline" }}
                      >
                        {stopArm === fx.key ? "もう一度押すと中止（残りは手で処理）" : "自動の処理を中止する"}
                      </button>
                    )}
                  </div>
                  {waitList(false)}
                </div>
              );
            })()}

          {/* 山札などから見ているカード */}
          {st.z.look.length > 0 && !(fx && fx.steps.length && ((fx.steps[fx.i].k === "pick" && fx.steps[fx.i].from === "look") || fx.steps[fx.i].k === "rest")) && (
            <div data-zone="look" style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                {ZN[st.lookFrom || "deck"]}から見ているカード {st.z.look.length}枚（左が上）
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {st.z.look.map((id) => (
                  <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                    <PlayCard card={st.cards[id]} w={52} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : lookOrd.indexOf(id) + 1} />
                    <button onClick={() => setSel(id)} style={{ ...mini, padding: "0 6px" }}>
                      操作
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11, color: P.sub, margin: "6px 0" }}>
                {lookOrd.length ? `戻す順番：番号が小さいほど上になります（選ばなかったカードは、その下に今の並びで続きます）。` : "戻す順番はカードをタップして選びます（番号が小さいほど上）。ほかのゾーンへは指で動かすか「操作」から。"}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(st.lookFrom || "deck") === "deck" && st.z.deck.length > 0 && (
                  <button onClick={() => change("もう1枚めくる", (s) => place(s, s.z.deck[0], "look"))} style={sbtn(false)}>
                    もう1枚めくる
                  </button>
                )}
                <button onClick={() => lookReturn("top")} style={sbtn(true)}>
                  {lookOrd.length ? "選んだ順で上に戻す" : "この並びで上に戻す"}
                </button>
                <button onClick={() => lookReturn("bottom")} style={sbtn(false)}>
                  {lookOrd.length ? "選んだ順で下に戻す" : "この並びで下に戻す"}
                </button>
                {lookOrd.length > 0 && (
                  <button onClick={() => setLookOrd([])} style={sbtn(false)}>
                    選び直す
                  </button>
                )}
                {(st.lookFrom || "deck") === "deck" && (
                  <button onClick={() => lookReturn("shuffle")} style={sbtn(false)}>
                    シャッフルして下へ
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 攻撃中：手札から侵略・革命チェンジ・アタック・チャンス */}
          {st.atk &&
            st.cards[st.atk.id] &&
            (() => {
              const at = st.cards[st.atk.id];
              const gone = st.atk.gone;
              const list = [...uniqHand(), ...sInvade(st, gone)].flatMap((h) =>
                attackAbilities(st.cards[h].c)
                  .filter((a) => a.k !== "ninja" && !((gone && a.k === "invade") || (gone === "other" && a.k === "change")) && a.f && (zoneOf(st, h) === "hand" ? !(a.zones && !a.zones.includes("hand")) : zoneAtkOk(st, h, zoneOf(st, h), a, gone)))
                  .map((a) => ({ h, a, ok: !a.f.loose && matchCond(a.f, atC(at), "battle") }))
              );
              const n = atkBreaks(st);
              const bo = st.atk.target === "player" ? bOptsOf(st.atk.id) : [];
              return (
                <div style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                    ⚔ 攻撃中：《{at.n}》→ {st.atk.target === "player" ? "相手プレイヤー" : "相手のクリーチャー"}
                  </div>
                  <div style={{ fontSize: 11, color: P.sub, margin: "2px 0 6px" }}>手札から侵略・革命チェンジ・アタック・チャンスを使えます。条件に合わない（または読み取れない）カードは暗く表示しています。</div>
                  {list.map(({ h, a, ok }) => (
                    <div key={h + a.k} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}`, opacity: ok ? 1 : 0.5 }}>
                      <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {st.cards[h].n}
                          {handCount(st.cards[h].n) > 1 ? ` ×${handCount(st.cards[h].n)}` : ""}
                        </div>
                        <div style={{ fontSize: 10.5, color: P.sub }}>
                          {kwName(a.k)}
                          {a.cond ? `：${a.cond}` : ""}
                          {ok ? "" : a.f.loose ? "（条件は手で確認）" : "（条件に合わない）"}
                        </div>
                      </div>
                      {/* 担当 a20：条件に合わないときは、それでも使うかを聞く（CPU は押さない） */}
                      <button onClick={() => { const why = atkWhy(a, ok, at.n); if (!askOverride(why)) return; useAtk(h, a.k, why); }} style={sbtn(ok)}>
                        {atkWhy(a, ok, at.n) ? "条件外で使う" : a.k === "invade" ? "侵略する" : a.k === "change" ? "革命チェンジ" : "唱える"}
                      </button>
                    </div>
                  ))}
                  {(() => {
                    const red = st.z.battle.reduce((n, b) => n + dddReduce(st.cards[b].c), 0);
                    return uniqHand()
                      .flatMap((h) => attackAbilities(st.cards[h].c).filter((a) => a.k === "ddd").map((a) => ({ h, a })))
                      .filter(({ a }) => !a.manaCivs || a.manaCivs.every((v) => st.z.mana.some((m) => mCivs(st, m).includes(v))))
                      .map(({ h, a }) => {
                        const atkCost = a.redAtk && st.atk && st.cards[st.atk.id] ? costOf(st.cards[st.atk.id].c) || 0 : 0;
                        const cost = Math.max(0, a.n - red - atkCost);
                        const sp = isSpell(st.cards[h].c);
                        // 同じ名前のドリーム・クリーチャーがいるときは出せない（ボタンを押せなくする）
                        const dOk = sp || !dreamBlocked(st, h);
                        return (
                          <div key={"d" + h} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                            <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.cards[h].n}</div>
                              <div style={{ fontSize: 10.5, color: P.sub }}>
                                D・D・D：{a.civs.join("")}({cost})を支払って実行{red || atkCost ? `（コスト${a.n}→${cost}）` : ""}
                              </div>
                            </div>
                            <button onClick={() => useCard(h, sp ? "grave" : "battle", sp ? "spell" : "creature", { label: "D・D・D", cost, anyCiv: a.civs.includes("無色") })} disabled={!dOk} style={sbtn(dOk)}>
                              {sp ? "唱える" : "召喚する"}
                            </button>
                          </div>
                        );
                      });
                  })()}
                  {jSwaps(st).map(({ a, x, zone }) => (
                    <div key={"j" + x} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                      <CardImage card={st.cards[x].c} name={st.cards[x].n} width={38} onClick={() => onZoom({ c: st.cards[x].c, n: st.cards[x].n })} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.cards[x].n}</div>
                        <div style={{ fontSize: 10.5, color: P.sub }}>
                          {a.k === "jchange" ? "Jチェンジ" : "Jクライム"}
                          {a.n}：{ZN[zone]}のコスト{a.n}以下の{a.word}
                        </div>
                      </div>
                      <button onClick={() => jSwap(x, zone)} style={sbtn(true)}>
                        入れ替える
                      </button>
                    </div>
                  ))}
                  {bioT(st).map((h) => (
                    <div key={"bio" + h} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                      <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5 }}>
                        <b>{st.cards[h].n}</b>
                        <div style={{ color: P.sub }}>バイオ・T：手札から捨てて、攻撃中のクリーチャーに「パワーアタッカー+4000」</div>
                      </div>
                      <button onClick={() => change(`バイオ・T：《${st.cards[h].n}》を捨てて、《${at.n}》に「パワーアタッカー+4000」`, (s) => {
                        place(s, h, "grave");
                        s.tmp = [...(s.tmp || []), { id: st.atk.id, text: "パワーアタッカー+4000", until: "turn", power: 0, kws: [], bplus: 0, ref: h, srcName: st.cards[h].n, n: 1 }];
                      })} style={sbtn(true)}>
                        捨てる
                      </button>
                    </div>
                  ))}
                  {!list.length && !jSwaps(st).length && !bioT(st).length && !uniqHand().some((h) => attackAbilities(st.cards[h].c).some((a) => a.k === "ddd")) && <div style={{ fontSize: 12, color: P.sub }}>攻撃時に使えるカードはありません</div>}
                  {bo.length > 1 && (vs ? oppSnap && oppSnap.shield.length > 0 : st.opp > 0) && (
                    <div style={{ marginTop: 8, paddingTop: 6, borderTop: `1px solid ${P.line}` }}>
                      <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 4 }}>使うブレイカー能力を選ぶ（使えるのは1つだけ）</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {bo.map((o) => (
                          <button key={o.k + o.n} onClick={() => change(`ブレイカー能力：${o.k || "なし"}（${o.n >= 99 ? "すべて" : `${o.n}つ`}）`, (s) => (s.atk = { ...s.atk, brk: o.n, brkK: o.k }))} style={sbtn(n === o.n)}>
                            {o.k ? o.k.replace("・ブレイカー", "") : "なし"}：{o.n >= 99 ? "すべて" : `${o.n}つ`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(() => {
                    // どのシールドをブレイクするか選ぶ（ブレイクの数がシールドの数以上なら、選ばずにすべて）
                    const left = vs ? (oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield.length : 0) : st.opp;
                    if (st.atk.target !== "player" || left <= n) return null;
                    const osh = vs && oppSnap && Array.isArray(oppSnap.shield) ? oppSnap.shield : [];
                    const pick = (st.atk.pick || []).filter((i) => i < left);
                    const tog = (i) => {
                      const p = pick.includes(i) ? pick.filter((x) => x !== i) : [...pick, i].slice(-n);
                      change(`ブレイクするシールド：${p.length ? pickText([...p].sort((x, y) => x - y)).slice(1, -1) : "おまかせ（左から）"}`, (s) => void (s.atk = { ...s.atk, pick: p }));
                    };
                    return (
                      <div style={{ marginTop: 8, paddingTop: 6, borderTop: `1px solid ${P.line}` }}>
                        <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 4 }}>ブレイクするシールドを{n}つ選ぶ（選ばない分は左から）</div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "flex-end" }}>
                          {Array.from({ length: left }, (_, i) => {
                            const on = pick.includes(i);
                            return (
                              <button key={i} data-shpick={i} onClick={() => tog(i)} aria-label={`左から${i + 1}つ目のシールド`} style={{ width: 40, padding: "4px 0 3px", borderRadius: 6, cursor: "pointer", border: `2px solid ${on ? P.accent : P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 11, fontWeight: 700, fontFamily: "inherit", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                                {backS(i, 18, on ? { outline: "2px solid #fff" } : null)}
                                {i + 1}
                                {osh[i] ? <span style={{ fontSize: 8.5, fontWeight: 400, maxWidth: 38, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{osh[i]}</span> : null}
                              </button>
                            );
                          })}
                          <button onClick={() => change("ブレイクするシールド：おまかせ（左から）", (s) => (s.atk = { ...s.atk, pick: [] }))} style={sbtn(!pick.length)}>
                            おまかせ（左から）
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <button onClick={resolveAttack} disabled={atkHold && !!fx} style={sbtn(true, atkHold && fx ? { opacity: 0.5 } : null)}>{/* 担当 atkorder：自分の「攻撃する時」の効果を処理している間は押せない（終わったら自動で攻撃を通す） */}
                      {st.atk.target === "player" ? (st.opp > 0 ? `攻撃を通す（シールドを${n >= 99 ? "すべて" : `${Math.min(n, st.opp)}枚`}ブレイク）` : "ダイレクトアタック") : "攻撃を終える"}
                      {atkHold ? "（「攻撃する時」の効果が終わるのを待っています）" : ""}
                    </button>
                    {atkHold && atkHoldLong && !fx && vs && !cpuMode && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 11, color: P.sub }}>相手がまだ処理中です</span>
                        <button onClick={atkSkipWait} style={sbtn(false, { padding: "4px 8px", fontSize: 11.5 })}>
                          待たずに進める
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

          {/* キリフダッシュ：シールドをブレイクした攻撃の終わりに */}
          {st.kiri && kiriCards(st).length > 0 && (
            <div style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>キリフダッシュ：《{st.kiri}》がシールドをブレイクしました</div>
              <div style={{ fontSize: 11, color: P.sub, margin: "2px 0 6px" }}>手札のキリフダッシュを持つカードを、指定のコストで召喚できます。</div>
              {kiriCards(st).map((h) => {
                const a = altAbilities(st.cards[h].c).find((y) => y.k === "kirifuda");
                return (
                  <div key={h} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                    <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                    <div style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.cards[h].n}</div>
                    <button
                      onClick={() => {
                        change("キリフダッシュを使う", (s) => (s.kiri = null));
                        useCard(h, "battle", "creature", { label: "キリフダッシュ", cost: a.n });
                      }}
                      style={sbtn(true)}
                    >
                      召喚（{a.civs.join("/")}
                      {a.n}）
                    </button>
                  </div>
                );
              })}
              <button onClick={() => change("キリフダッシュを使わない", (s) => (s.kiri = null))} style={{ ...sbtn(false), marginTop: 6 }}>
                使わない
              </button>
            </div>
          )}

          {/* 相手の攻撃：ニンジャ・ストライク */}
          {st.oppAtk &&
            (() => {
              const manaN = st.z.mana.length;
              const list = uniqHand().flatMap((h) =>
                attackAbilities(st.cards[h].c)
                  .filter((a) => a.k === "ninja" || a.k === "nchange" || a.k === "ninjaK")
                  .map((a) => ({ h, a, why: ninjaWhyOf(st, a), ok: a.k === "ninja" ? ninjaOk(st, a) : nSwapIds(st, a.n).length > 0 && !ninjaWhyOf(st, a) })) // 担当 a20：使えない理由
              );
              const out = st.z.battle.filter((id) => st.cards[id].ninja);
              const blocked = st.oppAtk.blocked && st.cards[st.oppAtk.blocked];
              const blockers = st.z.battle.filter(canBlock);
              return (
                <div style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                    {st.oppAtk.vs ? `相手の《${st.oppAtk.by}》が${st.oppAtk.target === "player" ? (!st.z.shield.length ? "とどめの攻撃をしています" : `攻撃中（シールドを${st.oppAtk.breaks >= 99 ? "すべて" : `${Math.min(st.oppAtk.breaks, st.z.shield.length)}枚`}ブレイク${st.oppAtk.pick && st.oppAtk.pick.length && st.oppAtk.breaks < st.z.shield.length ? `・${pickText(brkPickOf(st.oppAtk.pick, st.z.shield.length, st.oppAtk.breaks)).slice(1, -1)}` : ""}）`) : `あなたの《${st.oppAtk.tname}》を攻撃中`}` : "相手のクリーチャーが攻撃中"}
                  </div>
                  <div style={{ fontSize: 11, color: P.sub, margin: "2px 0 6px" }}>ニンジャ・ストライクN：マナゾーンにN枚以上あれば、コストを支払わずに召喚できます（いまマナ{manaN}枚）。シールドのブレイクはシールドをタップして。</div>
                  {!st.oppAtk.vs && (() => {
                    // 一人回し：自分の攻撃誘導（ドンジャングルS7など）。相手のクリーチャーは可能ならこれを攻撃する（攻撃を受けるクリーチャーは手で）
                    const lu = st.z.battle.filter((id) => st.cards[id].up && !(st.cards[id].seal || []).length && lureOf(st.cards[id].c) && (!lureOf(st.cards[id].c).tap || st.cards[id].tap));
                    return lu.length ? <div style={{ fontSize: 11.5, fontWeight: 700, color: P.accent, margin: "0 0 6px" }}>攻撃誘導：相手のクリーチャーは可能なら{lu.map((id) => `《${st.cards[id].n}》`).join("か")}を攻撃します（プレイヤーだけ攻撃できるクリーチャーなどは除く）</div> : null;
                  })()}
                  {blocked ? (
                    <div style={{ fontSize: 12.5, fontWeight: 700, padding: "6px 8px", borderRadius: 8, background: P.card, border: "1.5px solid #2f6fd6", marginBottom: 6 }}>🛡 《{blocked.n}》でブロックしました（バトルの結果は手で処理）</div>
                  ) : blockers.length ? (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>ブロック：</span>
                      {blockers.map((id) => (
                        <button key={id} onClick={() => block(id)} style={sbtn(false, { borderColor: "#2f6fd6", color: "#2f6fd6" })}>
                          🛡 《{st.cards[id].n}》
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>ブロックできるクリーチャー（アンタップしているブロッカー）はいません</div>
                  )}
                  {list.map(({ h, a, ok, why }) => (
                    <div key={h} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}`, opacity: ok ? 1 : 0.5 }}>
                      <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {st.cards[h].n}
                          {handCount(st.cards[h].n) > 1 ? ` ×${handCount(st.cards[h].n)}` : ""}
                        </div>
                        <div style={{ fontSize: 10.5, color: P.sub }}>
                          {a.k === "nchange" ? `ニンジャ・チェンジ ${a.n}（コスト${a.n}以上のメカかシノビと入れ替える）` : a.k === "ninjaK" ? `ニンジャ・K ${a.n}（コスト${a.n}以上のメカかシノビを手札に戻して唱える）` : `${a.ura ? "ウラ・" : ""}ニンジャ・ストライク ${a.n}${a.civs ? `（${a.civs.join(a.anyCiv ? "または" : "と")}文明が必要）` : ""}`}
                          {ok ? "" : why ? "" : "（条件を満たしていない）"}
                        </div>
                        {why && <div style={{ fontSize: 10.5, fontWeight: 700, color: "#c0392b" }}>使えません：{why}</div>}
                      </div>
                      <button onClick={() => { if (!askOverride(why)) return; a.k === "ninja" ? ninja(h, why) : nSwap(h, a, why); }} style={sbtn(ok)}>
                        {why ? "条件外で使う" : a.k === "nchange" ? "入れ替える" : a.k === "ninjaK" ? "唱える" : "召喚する"}
                      </button>
                    </div>
                  ))}
                  {!list.length && <div style={{ fontSize: 12, color: P.sub }}>手札にニンジャ・ストライクを持つカードはありません</div>}
                  {uniqHand().flatMap((h) => attackAbilities(st.cards[h].c).filter((a) => a.k === "gyaku").map((a) => ({ h, a }))).map(({ h, a }) => {
                    const used = !!st.oppAtk.gyaku;
                    return (
                      <div key={`g${h}`} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}`, opacity: used ? 0.5 : 1 }}>
                        <CardImage card={st.cards[h].c} name={st.cards[h].n} width={38} onClick={() => onZoom({ c: st.cards[h].c, n: st.cards[h].n })} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.cards[h].n}</div>
                          <div style={{ fontSize: 10.5, color: P.sub }}>
                            逆転撃 {a.civs.join("/")}({a.n}){used ? "（この攻撃中は使用済み）" : "：コストなしで唱え、次の自分のターンのはじめに支払う"}
                          </div>
                        </div>
                        <button onClick={() => !used && useCard(h, "grave", "spell", { label: "逆転撃", cost: 0, gyaku: a })} disabled={used} style={sbtn(!used)}>
                          唱える
                        </button>
                      </div>
                    );
                  })}
                  {st.oppAtk.vs && !blocked && st.oppAtk.target === "player" && (st.oppAtk.breaks == null ? 1 : st.oppAtk.breaks) > 0 && st.z.shield.length > 0 && st.z.battle.filter((id) => st.cards[id].up && (hasSaver(st.cards[id].c) || (isCreature(st.cards[id].c) && st.z.shield.some((sh) => st.cards[sh].up && grantsSaverFromShield(st.cards[sh].c))))).map((id) => (
                    <div key={`ss${id}`} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                      <CardImage card={st.cards[id].c} name={st.cards[id].n} width={38} onClick={() => onZoom({ c: st.cards[id].c, n: st.cards[id].n })} />
                      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5 }}>
                        <b>{st.cards[id].n}</b>
                        <div style={{ color: P.sub }}>シールド・セイバー：シールド1枚のブレイクのかわりに、これを破壊する</div>
                      </div>
                      <button
                        onClick={() => {
                          change(`シールド・セイバー：《${st.cards[id].n}》を破壊して、シールド1枚のブレイクを防ぐ`, (s) => {
                            place(s, id, "grave");
                            s.oppAtk = { ...s.oppAtk, breaks: Math.max(0, (s.oppAtk.breaks == null ? 1 : s.oppAtk.breaks) - 1), saved: (s.oppAtk.saved || 0) + 1 };
                          });
                        }}
                        style={sbtn(true)}
                      >
                        破壊して防ぐ
                      </button>
                    </div>
                  ))}
                  {st.oppAtk.vs && !blocked && st.oppAtk.target !== "player" && st.z.battle.filter((id, i) => i !== st.oppAtk.target && st.cards[id].up && !st.cards[id].tap && hasKwLine(st.cards[id].c, "スーパーガードマン")).map((id) => (
                    <div key={`sg${id}`} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                      <CardImage card={st.cards[id].c} name={st.cards[id].n} width={38} onClick={() => onZoom({ c: st.cards[id].c, n: st.cards[id].n })} />
                      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5 }}>
                        <b>{st.cards[id].n}</b>
                        <div style={{ color: P.sub }}>スーパーガードマン：かわりにこのクリーチャーをタップしてバトルさせる</div>
                      </div>
                      <button onClick={() => change(`スーパーガードマン：《${st.cards[id].n}》をタップして、かわりにバトルさせる`, (s) => {
                        s.cards[id] = { ...s.cards[id], tap: true };
                        s.oppAtk = { ...s.oppAtk, target: s.z.battle.indexOf(id), tname: s.cards[id].n };
                      })} style={sbtn(true)}>
                        かわりにバトル
                      </button>
                    </div>
                  ))}
                  {/* 担当 s2：「このクリーチャーをアンタップして、相手クリーチャーの攻撃先をこのクリーチャーまたは自分のタップしているクリーチャーに変更してもよい」（粛清者オットマー・大審絆官 イマムーグなど） */}
                  {st.oppAtk.vs && !blocked && !st.oppAtk.rd && (() => {
                    const curT = st.oppAtk.target === "player" ? null : st.z.battle[st.oppAtk.target];
                    const myN = st.z.battle.filter((b) => isCreature(st.cards[b].c)).length;
                    const oN = oppSnap && Array.isArray(oppSnap.battle) ? oppSnap.battle.length : 0;
                    const rows = [];
                    st.z.battle.forEach((id) => {
                      const c = st.cards[id];
                      const r = c.up && c.c && !(c.seal || []).length ? redirS2(c.c) : null;
                      if (!r || (r.more && !(myN > oN))) return;
                      const tapped = st.z.battle.filter((b) => st.cards[b].tap && isCreature(st.cards[b].c) && b !== curT);
                      // 何をアンタップして、どこへ変えるか：[アンタップする, 攻撃先]
                      const opts = r.any ? tapped.map((b) => [b, b]) : c.tap ? [id, ...tapped.filter((b) => b !== id)].filter((b) => b !== curT).map((b) => [id, b]) : [];
                      opts.forEach(([u, t]) => rows.push({ key: `rd${id}-${u}-${t}`, by: id, u, t }));
                    });
                    if (!rows.length) return null;
                    return rows.slice(0, 6).map((x) => (
                      <div key={x.key} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: `1px solid ${P.line}` }}>
                        <CardImage card={st.cards[x.by].c} name={st.cards[x.by].n} width={38} onClick={() => onZoom({ c: st.cards[x.by].c, n: st.cards[x.by].n })} />
                        <div style={{ flex: 1, minWidth: 0, fontSize: 11.5 }}>
                          <b>{st.cards[x.by].n}</b>
                          <div style={{ color: P.sub }}>《{st.cards[x.u].n}》をアンタップして、攻撃先を《{st.cards[x.t].n}》に変える（してもよい）</div>
                        </div>
                        <button onClick={() => change(`《${st.cards[x.by].n}》の効果：《${st.cards[x.u].n}》をアンタップして、相手の《${st.oppAtk.by}》の攻撃先を《${st.cards[x.t].n}》に変更`, (s) => {
                          s.cards[x.u] = { ...s.cards[x.u], tap: false };
                          s.oppAtk = { ...s.oppAtk, target: s.z.battle.indexOf(x.t), tname: s.cards[x.t].n, rd: 1 };
                        })} style={sbtn(true)}>
                          攻撃先を変える
                        </button>
                      </div>
                    ));
                  })()}
                  <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {st.oppAtk.vs && !blocked && (
                      <button onClick={vsTake} style={sbtn(true)}>
                        {st.oppAtk.target === "player" ? (!st.z.shield.length ? "とどめを受ける（負け）" : "攻撃を受ける（シールドをブレイク）") : "攻撃を受ける（バトルは手で処理）"}
                      </button>
                    )}
                    <button onClick={() => oppAttackEnd(false)} style={sbtn(false)}>
                      攻撃の終わり
                    </button>
                    {!vs && <button onClick={() => oppAttackEnd(true)} style={sbtn(true)}>
                      相手のターンの終わり{out.length ? `（シノビ${out.length}体を山札の下へ）` : ""}
                    </button>}
                  </div>
                </div>
              );
            })()}

        </div>
      </div>

      {opt.simple ? (
        simpleBoard()
      ) : (
        <>
      {zoneWrap(
        "battle",
        <>バトルゾーン {st.z.battle.length}</>,
        <div style={{ ...row, minHeight: 70, padding: 6, borderRadius: 8, background: P.card }}>
          {st.z.battle.filter((id) => !auraHidden.has(id)).map((id) => [
            <div key={id} style={{ position: "relative" }}>
              <PlayCard field card={st.cards[id]} w={56} power stat={statFor(id)} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} onAttack={canAttack(id) ? () => attack(id, sickOf(id) && !plHaste(id) ? "creature" : "player") : null} onBlock={canBlock(id) ? () => block(id) : null} />
              {exTag(id)}
              {hyTag(id)}
              {slTag(id)}
              {eqTag(id)}
            </div>,
            auraStack(id, 56),
          ])}
          {!st.z.battle.length && <span style={{ fontSize: 11.5, color: P.sub }}>手札のカードをここへ動かすと出せます</span>}
        </div>
      )}

      {/* シールドと、山札・墓地などの束 */}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {zoneWrap(
            "shield",
            <>シールド {st.z.shield.length}</>,
            <div style={row}>
              {st.z.shield.map((id, i) => shieldCard(id, i, 42))}
            </div>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 46px)", gap: 4, marginTop: 8 }}>
          {pileBox("deck")}
          {pileBox("grave")}
          {hasHyper && pileBox("hyper")}
          {hasGr && pileBox("gr")}
        </div>
      </div>

      {zoneWrap(
        "mana",
        <>
          マナ {st.z.mana.length}（使える {untappedMana}）
          {Object.entries(manaCivs).map(([v, n]) => (
            <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
              <CivDots civs={[v]} size={8} />
              {n}
            </span>
          ))}
        </>,
        <div style={row}>
          {st.z.mana.map((id) => (
            <div key={id} style={{ position: "relative" }}>
              <PlayCard card={st.cards[id]} w={40} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} glow={zoneMarks.has(id) ? "zone" : undefined /* 担当 zonemark */} />
              {zoneMarks.has(id) && <ZmBadge label={zoneMarks.get(id)} />}
            </div>
          ))}
        </div>
      )}

      {zoneWrap(
        "hand",
        <>手札 {st.z.hand.length}</>,
        <div style={opt.overlap ? { ...row, flexWrap: "nowrap", overflow: "hidden" } : row}>
          {st.z.hand.map((id, i) => {
            // 重ねて表示：画面の幅に収まるように左のカードの上に重ねる
            const avail = (typeof window !== "undefined" ? Math.min(window.innerWidth, 560) : 360) - 40;
            const n = st.z.hand.length;
            const ov = opt.overlap && i > 0 && n * 65 > avail ? -Math.min(44, 65 - (avail - 60) / Math.max(1, n - 1)) : 0;
            return <PlayCard key={id} card={st.cards[id]} w={60} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} style={ov ? { marginLeft: ov } : undefined} />;
          })}
        </div>
      )}
        </>
      )}
      {/* 代わりのコストで使う：条件に合うカードを選ぶ */}
      {altUse && st.cards[altUse.id] && zoneOf(st, altUse.id) === "use" &&
        (() => {
          const { id, a, chosen } = altUse;
          const cands = altCands(altUse);
          const pr = altProgress(altUse);
          const full = !a.sum && !a.from2 && chosen.length >= a.n;
          const zFull = (m) => !!a.from2 && (st.z[a.from].includes(m) ? chosen.filter((y) => st.z[a.from].includes(y)).length >= a.n : chosen.filter((y) => !st.z[a.from].includes(y)).length >= a.n2);
          return (
            <div style={{ marginTop: 8, padding: 8, borderRadius: 10, border: `1.5px solid ${P.accent}`, background: P.tray }}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <CardImage card={st.cards[id].c} name={st.cards[id].n} width={48} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    《{st.cards[id].n}》を代わりのコストで{a.spell ? "唱える" : "出す"}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>条件：{altSummary(a)}</div>
                  {a.when && <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>本来は「{a.when}」使える能力です（タイミングは手で確認）</div>}
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: P.sub, margin: "6px 0 4px" }}>
                {ZN[a.from]}{a.from2 ? `と${ZN[a.from2]}` : ""}から{a.what}を選んでください（タップで選択）
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {cands.map((m) => {
                  const on = chosen.includes(m);
                  const dis = !on && (full || zFull(m));
                  return (
                    <div
                      key={m}
                      onClick={() => !dis && setAltUse({ ...altUse, chosen: on ? chosen.filter((x) => x !== m) : [...chosen, m] })}
                      style={{ position: "relative", cursor: dis ? "default" : "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: on ? 1 : dis ? 0.35 : 0.8 }}
                    >
                      {a.from === "shield" && !st.cards[m].up ? <CardBack w={50} /> : <CardImage card={st.cards[m].c} name={st.cards[m].n} width={50} />}
                      {a.sum && (
                        <span style={{ position: "absolute", top: 2, left: 2, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 8, padding: "0 5px" }}>{costOf(st.cards[m].c) || 0}</span>
                      )}
                      {on && (
                        <span style={{ position: "absolute", bottom: 2, right: 2, background: P.accent, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 8, padding: "0 5px" }}>{chosen.indexOf(m) + 1}</span>
                      )}
                    </div>
                  );
                })}
                {!cands.length && <div style={{ fontSize: 12, color: P.sub }}>{ZN[a.from]}に条件に合うカードがありません</div>}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 6, color: pr.ok ? P.text : P.accent }}>
                {pr.text}
                {pr.ok ? "　条件を満たしました" : ""}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                <button onClick={altExec} disabled={!pr.ok} style={sbtn(pr.ok, pr.ok ? {} : { opacity: 0.45, cursor: "default" })}>
                  {teForm(altActName(a))}{a.spell ? "唱える" : "出す"}（マナはタップしない）
                </button>
                <button onClick={altCancel} style={sbtn(false)}>
                  やめる
                </button>
              </div>
            </div>
          );
        })()}

      {/* 使用中のカード（代わりのコストで使っている途中など）。使うときはバトルゾーンへ動かす */}
      {!opt.simple && st.z.use.length > 0 && <div data-zone="use" style={{ marginTop: 8, borderRadius: 8, padding: 6, border: `1.5px dashed ${drag && drag.over === "use" ? P.accent : P.line}`, background: drag && drag.over === "use" ? P.tray : "transparent", display: "flex", alignItems: "center", gap: 6, minHeight: 34 }}>
        <Play size={14} color={P.accent} />
        {st.z.use.length ? (
          <>
            <span style={{ fontSize: 11.5, color: P.sub }}>使用中</span>
            {st.z.use.map((id) => (
              <PlayCard key={id} card={st.cards[id]} w={44} cid={id} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} tag={fxTag(id)} mark={multi ? multi.indexOf(id) + 1 : 0} />
            ))}
          </>
        ) : (
          <span style={{ fontSize: 11.5, color: P.sub }}>使う：ここへ動かすと召喚・詠唱</span>
        )}
      </div>}

      {/* 指で動かしているカード */}
      {drag && (
        <div style={{ position: "fixed", left: drag.x - 34, top: drag.y - 48, zIndex: 50, pointerEvents: "none", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ transform: `rotate(${drag.atk ? -8 : 4}deg) scale(1.06)`, filter: "drop-shadow(0 10px 14px rgba(0,0,0,.45))", opacity: 0.95 }}>{st.cards[drag.id].up ? <CardImage card={st.cards[drag.id].c} name={st.cards[drag.id].n} width={68} /> : <CardBack w={68} />}</div>
          {(() => {
            const a = opt.simple ? dragAction(drag) : drag.over ? ZN[drag.over] : null;
            return a ? <div style={{ marginTop: 6, padding: "2px 9px", borderRadius: 10, background: /攻撃/.test(a) ? "#e0533d" : P.accent, color: "#fff", fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap", textAlign: "center", boxShadow: "0 2px 6px rgba(0,0,0,.3)" }}>{a}</div> : null;
          })()}
        </div>
      )}

      {/* 複数選択の操作 */}
      {multi && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 6, padding: "8px 8px calc(env(safe-area-inset-bottom, 0px) + 8px)", background: P.card, borderTop: `2px solid ${P.accent}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, fontSize: 12.5 }}>
            <b style={{ flex: 1 }}>{multi.length ? `${multi.length}枚を選択中（選んだ順）` : "動かすカードをタップして選んでください"}</b>
            {multi.length > 0 && (
              <button onClick={() => setMulti([])} style={mini}>
                選び直す
              </button>
            )}
            <button onClick={() => setMulti(null)} style={mini}>
              終わる
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5, opacity: multi.length ? 1 : 0.4, pointerEvents: multi.length ? "auto" : "none" }}>
            {[
              ["deck", { bottom: true }, "山札の下"],
              ["deck", {}, "山札の上"],
              ["grave", {}, "墓地"],
              ["hand", {}, "手札"],
              ["mana", {}, "マナ"],
              ["battle", {}, "バトル"],
              ["shield", {}, "シールド"],
            ].map(([k, o, l]) => (
              <button
                key={l}
                onClick={() => {
                  moveMany(multi, k, o);
                  setMulti([]);
                }}
                style={gridBtn(k === "deck" && o.bottom)}
              >
                {l}
              </button>
            ))}
            <button
              onClick={() => {
                const ids = multi;
                change(`${ids.length}枚を山札に入れてシャッフル`, (s) => {
                  ids.forEach((id) => place(s, id, "deck"));
                  s.z.deck = shuffle(s.z.deck);
                });
                setMulti([]);
              }}
              style={gridBtn(false)}
            >
              山札に入れてシャッフル
            </button>
          </div>
          <div style={{ fontSize: 10.5, color: P.sub, marginTop: 5 }}>山札の上・下へは、先に選んだカードほど上になります。選んだカードを指で動かしても、まとめて移ります。</div>
        </div>
      )}

      {/* 下の操作ボタン */}
      <div ref={watchH(setFootH)} style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 5, display: "flex", gap: 5, alignItems: "center", justifyContent: "center", flexWrap: "wrap", padding: "7px 8px calc(env(safe-area-inset-bottom, 0px) + 7px)", background: P.card, borderTop: `1px solid ${P.line}`, boxShadow: "0 -2px 10px rgba(0,0,0,.08)" }}>
        {/* 左：小さな操作（戻す・進む・ドロー・全アンタップ・GR召喚）、右：ターンの区切り（大きく） */}
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", flex: "1 1 auto", maxWidth: 560 }}>
          <button onClick={undo} disabled={hist.idx <= (hist.off ? 1 : 0)} style={sbtn(false, { padding: "7px 9px", opacity: hist.idx <= (hist.off ? 1 : 0) ? 0.4 : 1 })} aria-label="戻す">
            <Undo2 size={14} />
          </button>
          <button onClick={redo} disabled={hist.idx >= hist.entries.length - 1} style={sbtn(false, { padding: "7px 9px", opacity: hist.idx >= hist.entries.length - 1 ? 0.4 : 1 })} aria-label="進む">
            <Redo2 size={14} />
          </button>
          {!(vs && vsTurn !== "me") && (
            <>
              <button onClick={() => draw(1)} style={sbtn(false, { padding: "7px 9px" })}>
                ドロー
              </button>
              <button onClick={untapAll} style={sbtn(false, { padding: "7px 9px" })}>
                全アンタップ
              </button>
            </>
          )}
          {st.z.gr.length > 0 && (
            <button onClick={grSummon} style={sbtn(false, { padding: "7px 9px" })}>
              GR召喚
            </button>
          )}
        </div>
        {vs && vsTurn !== "me" ? (
          <button disabled style={sbtn(false, { opacity: 0.75, cursor: "default", padding: "8px 14px" })}>
            {!vsResult && <span className="dmSpin" style={{ width: 10, height: 10, color: P.sub }} />}
            {vsResult ? "対戦終了" : vsTurn === "opp" ? "相手のターン" : "相手を待っています"}
          </button>
        ) : st.turn > 0 && !st.ended ? (
          <button onClick={endTurn} style={sbtn(true, { padding: "9px 16px", fontSize: 14, borderRadius: 20, boxShadow: "0 3px 10px rgba(181,67,46,.4)" })}>
            <Flag size={15} />
            ターン終了
          </button>
        ) : st.turn === 0 && autoRef.current ? null : (
          <button onClick={nextTurn} style={sbtn(true, { padding: "9px 16px", fontSize: 14, borderRadius: 20, boxShadow: "0 3px 10px rgba(181,67,46,.4)" })}>
            <Play size={15} />
            {st.turn ? `${st.turn + 1}ターン目へ` : "1ターン目へ"}
          </button>
        )}
      </div>

      {/* ゾーンの一覧（複数選択・まとめて移動・山札の操作・確率） */}
      {pile === "deckblind" && (
        <Sheet P={P} onClose={() => setPile(null)} z={20}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <b style={{ flex: 1 }}>山札（{st.z.deck.length}枚）</b>
            <button onClick={() => setPile(null)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>対戦中は山札の中は見られません。枚数を決めて動かせます。</div>
          {blindPanel()}
        </Sheet>
      )}
      {pile && pile !== "deckblind" && (
        <Sheet P={P} onClose={() => setPile(null)} z={20}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <b style={{ flex: 1 }}>{pileTitle}</b>
            <button onClick={() => setPile(null)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          {(pile === "deck" || pile === "gr") && (
            <div style={{ padding: 8, borderRadius: 8, background: P.card, marginBottom: 8 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 12.5 }}>
                {[
                  ["dir", [["top", "上から"], ["bottom", "下から"]]],
                  ["n", [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => [n, `${n}枚`])],
                  ["up", [[true, "表向きで見る"], [false, "裏向きのまま"]]],
                ].map(([k, opts]) => (
                  <select
                    key={k}
                    value={String(deckOp[k])}
                    onChange={(e) => setDeckOp({ ...deckOp, [k]: k === "n" ? +e.target.value : k === "up" ? e.target.value === "true" : e.target.value })}
                    style={{ padding: "5px 6px", borderRadius: 6, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontFamily: "inherit" }}
                  >
                    {opts.map(([v, l]) => (
                      <option key={String(v)} value={String(v)}>
                        {l}
                      </option>
                    ))}
                  </select>
                ))}
                <button onClick={() => look(pile, deckOp.dir, deckOp.n, deckOp.up)} style={sbtn(true)}>
                  めくる
                </button>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                <button onClick={() => shuffleZone(pile)} style={sbtn(false)}>
                  <Shuffle size={14} />
                  シャッフル
                </button>
                {pile === "gr" && (
                  <button
                    onClick={() => {
                      grSummon();
                      setPile(null);
                    }}
                    style={sbtn(false)}
                  >
                    GR召喚（上から1枚）
                  </button>
                )}
                {pile === "deck" &&
                  [
                    ["hand", "1枚ドロー"],
                    ["shield", "上から1枚をシールドへ"],
                    ["mana", "上から1枚をマナへ"],
                    ["grave", "上から1枚を墓地へ"],
                  ].map(([to, l]) => (
                    <button
                      key={to}
                      onClick={() => {
                        if (!st.z.deck.length) return flash("山札がありません");
                        const closeAfter = !fxRef.current;
                        change(to === "hand" ? "1枚ドロー" : `山札の上から1枚を${destName(to)}へ`, (s) => place(s, s.z.deck[0], to));
                        if (closeAfter) pileDone();
                      }}
                      style={sbtn(false)}
                    >
                      {l}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {pile === "deck" && blindPanel()}
          {pile === "deck" && (
            <details style={{ marginBottom: 8 }}>
              <summary style={{ fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>確率計算（見えていないカード {hidden.total}枚）</summary>
              <div style={{ fontSize: 11, color: P.sub, margin: "4px 0" }}>山札{st.z.deck.length}枚から引くとき、そのカードを1枚以上引く確率。「盾」は裏向きのシールドに入っている枚数です。</div>
              <table style={{ width: "100%", fontSize: 11.5, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ color: P.sub }}>
                    <th style={{ textAlign: "left", fontWeight: 400 }}>カード</th>
                    <th style={{ fontWeight: 400 }}>山札</th>
                    <th style={{ fontWeight: 400 }}>盾</th>
                    <th style={{ fontWeight: 400 }}>次の1枚</th>
                    <th style={{ fontWeight: 400 }}>2枚</th>
                    <th style={{ fontWeight: 400 }}>3枚</th>
                  </tr>
                </thead>
                <tbody>
                  {hidden.list.map((x) => (
                    <tr key={x.n} style={{ borderTop: `1px solid ${P.line}` }}>
                      <td style={{ padding: "3px 0", maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.n}</td>
                      <td style={{ textAlign: "center" }}>{x.deck}</td>
                      <td style={{ textAlign: "center" }}>{x.shield || ""}</td>
                      {[1, 2, 3].map((k) => (
                        <td key={k} style={{ textAlign: "center" }}>
                          {x.deck ? `${firstMoveOdds(st.z.deck.length, x.deck, k).p.toFixed(0)}%` : "-"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          {/* 複数選択 */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: 11.5, color: P.sub, flex: 1 }}>{pile === "deck" ? "左上が山札の上。" : ""}カードをタップして選び、まとめて移動できます</span>
            <button onClick={() => setPicked(picked.length === pileIds.length ? [] : pileIds.slice())} style={mini}>
              {picked.length === pileIds.length && pileIds.length ? "全選択解除" : "全て選択"}
            </button>
            <button
              onClick={() => {
                const left = pileIds.filter((x) => !picked.includes(x));
                if (left.length) setPicked([...picked, left[Math.floor(Math.random() * left.length)]]);
              }}
              style={mini}
            >
              ランダムに1枚
            </button>
          </div>
          {pile === "under" && pileIds.length > 0 && selCard && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 4 }}>
                《{selCard.n}》の下のカード（上から順。1番が直接下の進化元）。画像をタップで拡大
              </div>
              {pileIds.map((id, i) => {
                const c = st.cards[id];
                const cc = c.c || {};
                const sx = soulX(cc);
                const txt = cleanText(cc.e || "").split("\n").map((l) => l.trim()).filter(Boolean);
                return (
                  <div key={id} style={{ display: "flex", gap: 8, padding: "7px 0", borderTop: i ? `1px solid ${P.line}` : "none" }}>
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      <CardImage card={cc} name={c.n} width={64} onClick={() => onZoom({ c: cc, n: c.n })} />
                      <span style={{ position: "absolute", left: 2, top: 2, minWidth: 16, height: 16, borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10, fontWeight: 800, lineHeight: "16px", textAlign: "center" }}>{i + 1}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{c.n}</div>
                      <div style={{ color: P.sub, fontSize: 11, marginTop: 1 }}>
                        {[cc.t, (cc.c || []).join("/"), cc.k != null ? `コスト${cc.k}` : "", cc.p ? `パワー${cc.p}` : "", (cc.r || []).join("・")].filter(Boolean).join("　")}
                      </div>
                      {sx.length > 0 && (
                        <div style={{ marginTop: 3, padding: "2px 6px", borderRadius: 6, background: "rgba(42,157,143,.14)", color: SH_ADD, fontSize: 11, fontWeight: 700 }}>
                          超魂X：{selCard.n}に与える → {sx.map((b) => [...b.kws, b.power ? `パワー+${b.power}` : ""].filter(Boolean).join("・")).filter(Boolean).join("／")}
                        </div>
                      )}
                      {txt.length > 0 && <div style={{ marginTop: 3, color: P.text, lineHeight: 1.45, whiteSpace: "pre-wrap", maxHeight: 120, overflowY: "auto" }}>{txt.join("\n")}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {pile !== "under" && pileIds.some((id) => zoneMarks.has(id)) && (
            <div data-zonemark-hint style={{ margin: "0 0 8px", padding: "6px 8px", borderRadius: 8, background: "rgba(47,211,160,.14)", border: "1px solid #2fbf8f", color: "#1f8f68", fontSize: 12, fontWeight: 700 }}>
              ✨ 光っているカードは、いまこのゾーンから使えます（タップして選ぶと使うボタンが出ます）
            </div>
          ) /* 担当 zonemark */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: 8, paddingTop: 6 }}>
            {pileIds.map((id, i) => {
              const on = picked.includes(id);
              const c = st.cards[id];
              // 山札・超GRの一覧はサーチ用に表を見せる。裏向きのシールドは裏のまま
              const showFace = pile === "deck" || pile === "gr" || c.up;
              return (
                <div key={id} data-zm={zoneMarks.has(id) ? "1" : undefined} onClick={() => setPicked(on ? picked.filter((x) => x !== id) : [...picked, id])} style={{ position: "relative", cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 5, opacity: c.tap && !zoneMarks.has(id) ? 0.55 : 1 }}>
                  {zoneMarks.has(id) && <ZmRing r={5} />}
                  {zoneMarks.has(id) && <ZmBadge label={zoneMarks.get(id)} style={{ top: -6, fontSize: 9.5, lineHeight: "15px" }} /> /* 担当 zonemark */}
                  {c.tap && <span style={{ position: "absolute", left: 2, bottom: 2, zIndex: 1, fontSize: 9, background: "rgba(0,0,0,.75)", color: "#fff", borderRadius: 6, padding: "0 4px" }}>タップ</span>}
                  {showFace ? <CardImage card={c.c} name={c.n} width={58} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} /> : <CardBack w={58} label={i + 1} />}
                  {on && (
                    <span style={{ position: "absolute", right: 2, top: 2, width: 18, height: 18, borderRadius: 9, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {picked.indexOf(id) + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {!pileIds.length && <div style={{ fontSize: 12.5, color: P.sub }}>カードがありません</div>}
          {picked.length > 0 && (
            <div style={{ position: "sticky", bottom: -12, background: P.bg, padding: "8px 0", marginTop: 8, borderTop: `1px solid ${P.line}` }}>
              {picked.length === 1 && st.cards[picked[0]] && (pile === "shield" ? st.cards[picked[0]].up : true) && zoneUseButtons(picked[0], zoneOf(st, picked[0]), () => {
                setPile(null);
                setPicked([]);
              })}
              <div style={{ fontSize: 12, margin: "6px 0" }}>選んだ{picked.length}枚を移動（選んだ順）</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
                {[
                  ["hand", {}, "手札"],
                  ["battle", {}, "バトル"],
                  ["mana", {}, "マナ"],
                  ["grave", {}, "墓地"],
                  ["shield", {}, "シールド"],
                  ["deck", {}, "山札の上"],
                  ["deck", { bottom: true }, "山札の下"],
                ]
                  .filter(([k]) => k !== pile)
                  .map(([k, o, l]) => (
                    <button
                      key={l}
                      onClick={() => {
                        const closeAfter = !fxRef.current;
                        moveMany(picked, k, o);
                        setPicked([]);
                        if (closeAfter) pileDone();
                      }}
                      style={gridBtn(false)}
                    >
                      {l}
                    </button>
                  ))}
                {(pile === "mana" || pile === "battle") && (
                  <button
                    onClick={() => {
                      const ids = picked.slice();
                      const toTap = ids.some((x) => !st.cards[x].tap);
                      change(`${ids.length === 1 ? `《${st.cards[ids[0]].n}》` : `${ids.length}枚`}を${toTap ? "タップ" : "アンタップ"}`, (s2) => ids.forEach((x) => (s2.cards[x] = { ...s2.cards[x], tap: toTap })));
                      setPicked([]);
                    }}
                    style={gridBtn(true)}
                  >
                    {picked.some((x) => !st.cards[x].tap) ? "タップ" : "アンタップ"}
                  </button>
                )}
                {picked.length === 1 && (
                  <button
                    onClick={() => {
                      setPile(null);
                      setSel(picked[0]);
                      setPicked([]);
                    }}
                    style={gridBtn(false)}
                  >
                    ほかの操作
                  </button>
                )}
              </div>
            </div>
          )}
        </Sheet>
      )}

      {/* 効果で見たシールド：確認したら次の手順へ */}
      {/* 担当 loop：「ループ開始」したあと、1周したら押す */}
      {loopMarked && !loopHit && (
        <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", top: 6, zIndex: 43, whiteSpace: "nowrap", display: "flex", gap: 6, alignItems: "center", padding: "6px 8px", borderRadius: 20, background: P.card || "#fff", border: `2px solid ${P.accent}`, boxShadow: "0 3px 10px rgba(0,0,0,.2)", fontSize: 12 }}>
          <span style={{ color: P.sub }}>ループの1周目</span>
          <button onClick={loopMarkEnd} style={sbtn(true, { padding: "5px 10px" })}>
            1周終わり
          </button>
          <button onClick={() => ((loopRef.current.mark = null), setLoopMarked(false))} style={sbtn(false, { padding: "5px 8px" })} aria-label="ループの区切りをやめる">
            ×
          </button>
        </div>
      )}
      {/* 担当 loop2：待機中の効果がないときの「このループを行う」 */}
      {loopReady && !cpuMode && !fx && !loopHit && !loopAsk && (
        <div style={{ position: "fixed", left: 8, right: 8, top: 6, zIndex: 43 }}>{loopDoRow()}</div>
      )}
      {/* 担当 loop2：対戦で、保存したループの始めの盤面になった：1周を相手に見せてから、残りを省略できる */}
      {savedOffer && !loopAsk && (
        <div data-loopoffer="1" style={{ position: "fixed", left: 8, right: 8, top: 6, zIndex: 43, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "6px 8px", borderRadius: 12, background: P.card || "#fff", border: `2px solid ${P.accent}`, boxShadow: "0 3px 10px rgba(0,0,0,.2)", fontSize: 12 }}>
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <b>保存したループ「{savedOffer.name}」ができます</b>
            <div style={{ fontSize: 11, color: P.sub }}>1周ごとに：{cycleText(savedOffer)}。まず1周を相手に見せてください（そのあと、くり返す回数を選べます）</div>
          </div>
          <button onClick={() => ((loopRef.current.savedTry = savedOffer), loopMarkStart())} style={sbtn(true, { padding: "5px 10px" })}>
            1周を見せる
          </button>
          <button onClick={() => setLoopList(true)} style={sbtn(false, { padding: "5px 8px" })}>
            一覧
          </button>
          <button onClick={() => setLoopOfferOff((l) => [...l, savedOffer.id])} style={sbtn(false, { padding: "5px 8px" })} aria-label="この対戦では出さない">
            ×
          </button>
        </div>
      )}
      {/* 担当 loop2：「このループを行う」の回数 */}
      {loopAsk && loopDone && (
        <div data-loopask="1" style={{ position: "fixed", left: 8, right: 8, top: 8, zIndex: 44, background: P.card || "#fff", border: `2px solid ${P.accent}`, borderRadius: 12, padding: 10, boxShadow: "0 4px 16px rgba(0,0,0,.25)", fontSize: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>このループを行う「{loopDone.name}」</div>
          <div style={{ color: P.sub, marginBottom: 6 }}>1周ごとに：{cycleText(loopDone)}。何回行いますか？（手順はくり返さずに、結果だけをまとめて行います）</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {[1, 10, 100, 1000].map((t) => (
              <button key={t} onClick={() => loopDoRun(t)} style={sbtn(false)}>
                {t}回
              </button>
            ))}
            <input value={loopAsk.n} onChange={(e) => setLoopAsk({ n: e.target.value.replace(/[^0-9]/g, "").slice(0, 5) })} inputMode="numeric" pattern="[0-9]*" placeholder={`回数（${LOOP_MAX}まで）`} aria-label="行う回数" style={{ width: 96, padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.line}`, fontSize: 13 }} />
            <button onClick={() => +loopAsk.n >= 1 && loopDoRun(+loopAsk.n)} disabled={!(+loopAsk.n >= 1)} style={sbtn(true, { opacity: +loopAsk.n >= 1 ? 1 : 0.5 })}>
              この回数で行う
            </button>
            <button onClick={() => setLoopAsk(null)} style={sbtn(false)}>
              やめる
            </button>
          </div>
        </div>
      )}
      {/* 担当 loop2：保存したループの一覧（見る・消す） */}
      {loopList && (
        <Sheet peek P={P} onClose={() => setLoopList(false)} z={57}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>保存したループ</div>
          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>一人回し・CPU対戦などで宣言したループです。対戦で同じ盤面になると「保存したループができます」と出て、1周を相手に見せたあと、残りの回数を省略できます。</div>
          {!savedLoops.length && <div style={{ fontSize: 12, color: P.sub }}>まだありません</div>}
          {savedLoops.map((sv) => (
            <div key={sv.id} data-savedloop={sv.id} style={{ display: "flex", gap: 6, alignItems: "center", padding: "6px 8px", marginBottom: 6, borderRadius: 8, background: P.card, border: `1px solid ${P.line}` }}>
              <div style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                <b>「{sv.name}」</b>（{sv.k}手）
                <div style={{ fontSize: 11, color: P.sub }}>1周ごとに：{cycleText(sv)}</div>
                <div style={{ fontSize: 10.5, color: P.sub }}>始めの盤面：{(sv.z.battle || []).map((x) => `《${String(x).split("|")[0]}》`).join("")}{sv.at ? `・${new Date(sv.at).toLocaleDateString()}` : ""}</div>
              </div>
              <button onClick={() => window.confirm(`「${sv.name}」を消しますか？`) && setSavedLoops((l) => { const nl = l.filter((x) => x.id !== sv.id); saveLoops(nl); return nl; })} style={sbtn(false, { padding: "3px 8px" })}>
                消す
              </button>
            </div>
          ))}
        </Sheet>
      )}
      {loopHit && (
        <div style={{ position: "fixed", left: 8, right: 8, top: 8, zIndex: 44, background: P.card || "#fff", border: `2px solid ${P.accent}`, borderRadius: 12, padding: 10, boxShadow: "0 4px 16px rgba(0,0,0,.25)", fontSize: 12 }}>
          {/* 担当 loop：見つけ方ごとの見出し（前の見つけ方＝2周、新しい見つけ方＝同じ盤面に1周で戻った、手で区切った1周） */}
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {loopHit.manual ? `ループとして宣言する（手で区切った1周・${loopHit.k}手）` : loopHit.auto1 ? `ループを見つけました（${loopHit.k}手で同じ盤面に戻りました）` : `ループを見つけました（${loopHit.k}手で同じ盤面に戻る操作を2回くり返しました）`}
          </div>
          <div style={{ color: P.sub, maxHeight: 64, overflow: "auto", marginBottom: 6 }}>{loopHit.labels.join(" → ")}</div>
          {vs && savedFor(loopHit) && <div data-loopsaved="1" style={{ color: P.accent, fontWeight: 700, marginBottom: 6 }}>保存したループ「{savedFor(loopHit).name}」と同じ1周を相手に見せました。回数を選ぶと、残りはくり返さずに省略します（相手の画面にも出ます）。</div>}
          {loopHit.manual && loopHit.diff && <div style={{ color: P.accent, marginBottom: 6 }}>始めと盤面が少し違います（{loopHit.diff}）。それでもループとして宣言できます。</div>}
          <div style={{ color: P.sub, marginBottom: 6 }}>
            ループとして宣言すると、合計の回数（いまの{loopHit.done || 2}周を含む）だけくり返したことにします
            {!vs && loopHit.oppD ? `（相手のシールドが1周で${loopHit.oppD}枚変わります）` : !vs && loopHit.oppE ? `（1周ごとに相手への効果が${loopHit.oppE}つあります。一人回しでは相手がいないので省きます）` : vs && loopHit.acts.length ? `（相手への効果${loopHit.acts.length}つを残りの回数分送ります）` : loopHit.gain && loopHit.gain.length ? "" : "（盤面は変わりません）"}。
            {loopHit.gain && loopHit.gain.length > 0 && <>1周ごとに待機中の効果（ストック）が増えます：<b data-loopgain="1">{stockText(loopHit.gain.map((g) => ({ e: g.e, n: g.n })), true)}</b>。残りの回数分を待機に入れます。</>}
            {loopHit.lost && loopHit.lost.length > 0 && <>（1周で減った待機中の効果：{stockText(loopHit.lost.map((g) => ({ e: g.e, n: g.n })), true)}。この分は減らしません）</>}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {[3, 10, 100, 1000].map((t) => (
              <button key={t} onClick={() => loopDeclare(t)} style={sbtn(t === 10)}>
                ループとして{t}回
              </button>
            ))}
            <input value={loopTimes} onChange={(e) => setLoopTimes(e.target.value.replace(/[^0-9]/g, "").slice(0, 5))} inputMode="numeric" pattern="[0-9]*" placeholder={`回数（${LOOP_MAX}まで）`} aria-label="ループの回数" style={{ width: 96, padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.line}`, fontSize: 13 }} />
            <button onClick={() => +loopTimes >= 1 && (loopDeclare(+loopTimes), setLoopTimes(""))} disabled={!(+loopTimes >= 1)} style={sbtn(false, { opacity: +loopTimes >= 1 ? 1 : 0.5 })}>
              この回数で
            </button>
            <button onClick={() => (loopSkip(loopHit), setLoopHit(null))} style={sbtn(false)}>
              ループにしない
            </button>
          </div>
        </div>
      )}
      {/* S・トリガー・G・ストライク・S・バックの宣言：ブレイクされたその場で（待機中の効果とは別） */}
      {trigAsk && (
        <Sheet peek P={P} onClose={() => {}} z={56}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>使うものを宣言</div>
          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>手札に来たカードです。タップで使う／使わないを切り替えて「決定」。2枚以上なら、決定のあとで使う順（呪文を唱える・クリーチャーなどを出す）を選べます。{/* 担当 strig */}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {[...trigAsk.st.map((id) => ["st", id, "S・トリガー"]), ...trigAsk.gs.map((id) => ["gs", id, "G・ストライク"]), ...trigAsk.sb.map((id) => ["sb", id, "S・バック"])]
              .filter(([, id]) => st.cards[id] && st.z.hand.includes(id))
              .map(([k, id, lb]) => {
                const key = k + ":" + id;
                const off = trigAsk.off.includes(key);
                return (
                  <div key={key} data-trig={key} onClick={() => setTrigAsk({ ...trigAsk, off: off ? trigAsk.off.filter((y) => y !== key) : [...trigAsk.off, key] })} style={{ width: 84, textAlign: "center", fontSize: 11, cursor: "pointer", opacity: off ? 0.45 : 1 }}>
                    <CardImage card={st.cards[id].c} name={st.cards[id].n} width={72} />
                    <div style={{ fontSize: 10, color: P.sub }}>{lb}</div>
                    <div style={{ fontWeight: 700, color: off ? P.sub : P.accent }}>{off ? "使わない" : "使う"}</div>
                  </div>
                );
              })}
          </div>
          {/* 横向きなど高さが低い画面でも「決定」が見えるように、下にとめておく */}
          <button onClick={trigDecide} style={{ ...sbtn(true), width: "100%", justifyContent: "center", marginTop: 10, position: "sticky", bottom: 0, zIndex: 1, boxShadow: `0 -6px 8px ${P.bg}` }}>
            決定
          </button>
        </Sheet>
      )}
      {seeView && (
        <Sheet peek P={P} onClose={() => (setSeeView(null), (fxRef.current = { ...fxRef.current, moved: seeView.ids }), fxNext())} z={45}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>見たシールド（自分だけに見えています）</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {seeView.ids.filter((id) => st.cards[id]).map((id) => (
              <div key={id} style={{ textAlign: "center", fontSize: 12 }}>
                <CardImage card={st.cards[id].c} name={st.cards[id].n} width={130} onClick={() => onZoom({ c: st.cards[id].c, n: st.cards[id].n })} />
                <div style={{ marginTop: 4 }}>《{st.cards[id].n}》</div>
              </div>
            ))}
          </div>
          <button onClick={() => (setSeeView(null), (fxRef.current = { ...fxRef.current, moved: seeView.ids }), fxNext())} style={{ ...sbtn(true), marginTop: 12, width: "100%" }}>
            確認した（次へ）
          </button>
        </Sheet>
      )}

      {/* カードの操作 */}
      {hyPick && st.cards[hyPick.id] && (
        <Sheet peek P={P} onClose={() => setHyPick(null)}>
          {(() => {
            const hc = st.cards[hyPick.id];
            const cands = st.z.battle.filter((x) => x !== hyPick.id && st.cards[x].up && !st.cards[x].tap && isCreature(st.cards[x].c));
            const ok = hyPick.sel.length === hyPick.n;
            return (
              <>
                <div style={{ fontWeight: 700, fontSize: 14 }}>《{hc.n}》をハイパー化</div>
                <div style={{ fontSize: 12, color: P.sub, marginTop: 2 }}>コスト：自分の他のクリーチャーを{hyPick.n}体タップする（パワー{hc.hp.power}になります）</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {cands.map((x) => {
                    const on = hyPick.sel.includes(x);
                    return (
                      <div key={x} onClick={() => setHyPick({ ...hyPick, sel: on ? hyPick.sel.filter((y) => y !== x) : hyPick.sel.length >= hyPick.n ? [...hyPick.sel.slice(1), x] : [...hyPick.sel, x] })} style={{ cursor: "pointer", borderRadius: 4, outline: on ? `3px solid ${P.accent}` : "none" }}>
                        <CardImage card={st.cards[x].c} name={st.cards[x].n} width={54} />
                      </div>
                    );
                  })}
                  {!cands.length && <div style={{ fontSize: 12, color: P.sub }}>タップできるクリーチャーがいません</div>}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                  <button
                    disabled={!ok}
                    onClick={() => {
                      const { id, sel: tg } = hyPick;
                      change(`《${hc.n}》をハイパー化（${tg.map((x) => `《${st.cards[x].n}》`).join("")}をタップ）`, (s) => {
                        tg.forEach((x) => (s.cards[x] = { ...s.cards[x], tap: true }));
                        hyperOn(s, id);
                      });
                      setHyPick(null);
                    }}
                    style={sbtn(true, { opacity: ok ? 1 : 0.4 })}
                  >
                    タップしてハイパー化（{hyPick.sel.length}/{hyPick.n}）
                  </button>
                  <button
                    onClick={() => {
                      change(`《${hc.n}》のハイパーモードを解放（コストは手で処理）`, (s) => hyperOn(s, hyPick.id));
                      setHyPick(null);
                    }}
                    style={sbtn(false)}
                  >
                    コストは手で払った
                  </button>
                  <button onClick={() => setHyPick(null)} style={sbtn(false)}>
                    やめる
                  </button>
                </div>
              </>
            );
          })()}
        </Sheet>
      )}
      {selCard && !pay && !stackFor && pile !== "under" && (
        <Sheet P={P} onClose={() => setSel(null)}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            {selHidden ? <CardBack w={84} label="?" /> : <CardImage card={selCard.c} name={selCard.n} width={84} onClick={() => onZoom({ c: selCard.c, n: selCard.n })} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{selHidden ? "裏向きのカード" : selCard.n}</div>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>
                いまの場所：{selFrom === "under" ? "ほかのカードの下" : ZN[selFrom]}
                {selCard.tap ? "（タップ中）" : ""}
                {(selCard.under || []).length > 0 && (
                  <div style={{ marginTop: 2 }}>下：{selCard.under.map((u) => `《${st.cards[u].n}》`).join("")}</div>
                )}
                {!selHidden && costOf(selCard.c) != null ? `　コスト${costOf(selCard.c)}` : ""}
              </div>
              {selFrom === "battle" && bstats[sel] && (() => {
                const r = bstats[sel];
                const mine = r.fx.filter((x) => !x.self);
                const own = [...r.fx.filter((x) => x.self).map((x) => ({ b: x.b, on: x.on, n: 1, self: true })), ...r.give];
                const st3 = (on) => (on ? { t: "発動中", c: "#2f9e5a" } : on === null ? { t: "条件を確かめて", c: "#c08a1e" } : { t: "条件を満たしていない", c: "#8a8a8a" });
                const perW = (b) => (b.per === "under" ? "下のカード1枚につき" : b.per === "nohand" ? "手札がないプレイヤー1人につき" : b.per && b.per.s3 ? `${b.per.s3.text || ""}につき` : b.per && b.per.s6 ? `${b.per.s6.text || ""}につき` : b.per && b.per.zone ? `${ZN[b.per.zone] || ""}の${b.per.w || "カード"}1枚につき` : "");
                const what = (b) => [b.power ? `${perW(b)}パワー${b.power > 0 ? "+" : ""}${b.power}` : "", ...b.kws.map((k) => `「${k}」`), b.bplus ? `シールドをさらに${b.bplus}つブレイク` : "", ...(b.race || []).map((x) => `種族に${x}を追加（表示だけ・手で）`), b.allCiv ? "すべての文明を持つ（表示だけ・手で）" : ""].filter(Boolean).join("・"); // race・allCiv：担当 s6
                return (
                  <div style={{ marginTop: 6, fontSize: 11.5, lineHeight: 1.6 }}>
                    <div>
                      パワー <b>{r.power}</b>
                      {r.power !== r.base ? `（元は${r.base}）` : ""}・ブレイク <b>{r.breaks >= 99 ? "すべて" : `${r.breaks}つ`}</b>
                      {[...r.kws].filter((k) => !/ブレイカー$/.test(k)).length ? `・${[...r.kws].filter((k) => !/ブレイカー$/.test(k)).join("・")}` : ""}
                    </div>
                    {own.map((g, i) => {
                      const x = st3(g.on);
                      return (
                        <div key={"o" + i} style={{ color: P.sub }}>
                          <span style={{ color: x.c, fontWeight: 700 }}>●{x.t}</span> {g.b.label ? `${g.b.label}：` : ""}
                          {g.b.condText ? `${g.b.condText}${g.b.neg ? "なければ" : "なら"}、` : ""}
                          {g.self ? "このクリーチャー" : `${g.b.target === "others" ? "他の" : ""}クリーチャー${g.n}体`}に{what(g.b)}
                        </div>
                      );
                    })}
                    {(() => {
                      const ow = [...leaveWatchers(selCard.c), ...enterWatchers(selCard.c)].filter((d) => d.once);
                      if (!ow.length) return null;
                      const used = [...onceRef.current].some((k) => k.startsWith(`${sel}:${st.turn}:`));
                      return (
                        <div style={{ color: P.sub }}>
                          <span style={{ color: used ? "#c0392b" : "#2f9e5a", fontWeight: 700 }}>●各ターンに1度</span>{" "}
                          {used ? "このターンは使用済み（次のターンまで誘発しない）" : "このターンはまだ使っていない"}
                        </div>
                      );
                    })()}
                    {mine.map((x, i) => {
                      const y = st3(x.on);
                      return (
                        <div key={"m" + i} style={{ color: P.sub }}>
                          <span style={{ color: y.c, fontWeight: 700 }}>●{y.t}</span> {x.opp ? "相手の" : ""}《{x.from}》から：{what(x.b) || x.tmpText}
                          {x.b.condText ? `（${x.b.condText}${x.b.neg ? "なければ" : "なら"}）` : ""}
                          <span style={{ color: P.text }}>　［{x.until ? `${x.until}` : `《${x.from}》が${castleUps(st).includes(x.src) ? "シールドゾーンに表向きである" : "バトルゾーンにいる"}間`}］</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {selFrom === "battle" && selCard.hp && (
                  <button
                    onClick={() => {
                      if (selCard.hy) {
                        change(`《${selCard.n}》のハイパーモードを終える`, (s) => hyperOff(s, sel));
                        return setSel(null);
                      }
                      const hp = selCard.hp;
                      if (hp.tap > 0) setHyPick({ id: sel, n: hp.tap, sel: [] });
                      else change(`《${selCard.n}》のハイパーモードを解放${hp.manual ? `（コスト：${hp.manual}は手で処理）` : ""}`, (s) => hyperOn(s, sel));
                      setSel(null);
                    }}
                    style={sbtn(!!selCard.hy)}
                  >
                    {selCard.hy
                      ? `ハイパーモードを終える（${selCard.hp.power}→元のパワー）`
                      : selCard.hp.tap > 0
                        ? `ハイパー化（他のクリーチャー${selCard.hp.tap}体をタップ・パワー${selCard.hp.power}）`
                        : selCard.hp.hasCost
                          ? `ハイパー化（${selCard.hp.manual || "コストなし"}・パワー${selCard.hp.power}）`
                          : `ハイパーモードを解放（Zラッシュ・パワー${selCard.hp.power}）`}
                  </button>
                )}
                {selFrom === "battle" && (selCard.seal || []).length > 0 && (selCard.cor && selCard.cor.length > 1 ? selCard.cor : [null]).map((k) => (
                  <button
                    key={"us" + k}
                    onClick={() => {
                      const id = sel;
                      setSel(null);
                      const e = unsealOne(id, k);
                      if (e.length) queue(e);
                    }}
                    style={sbtn(false)}
                  >
                    {k ? `${k}の封印を外す` : `封印を1つ外す（残り${selCard.seal.length}）`}
                  </button>
                ))}
                {selFrom === "battle" && /零龍星雲/.test(selCard.c.t || "") && st.z.battle.some((id) => st.cards[id].zm) && (
                  <button
                    onClick={() => {
                      const g = sel;
                      setSel(null);
                      const e = ritEff(g);
                      if (e) queue([e]);
                    }}
                    style={sbtn(false)}
                  >
                    零無にリンクする（儀）
                  </button>
                )}
                {selFrom === "battle" && (flipName(selCard.c, "up") || (selCard.flipFrom && selCard.flipFrom.c)) && (() => {
                  const upN = flipName(selCard.c, "up");
                  const up = upN && !(selCard.flipFrom && selCard.flipFrom.n === upN) ? oppCard(upN) : null;
                  const back = selCard.flipFrom && selCard.flipFrom.c ? selCard.flipFrom : null;
                  const word = /ドラグハート/.test((selCard.c.t || "") + ((back && back.c.t) || "")) ? "龍解" : "覚醒";
                  return (
                    <>
                      {up && (
                        <button
                          onClick={() => {
                            const fc = selCard;
                            change(`${word}：《${fc.n}》を《${up.n}》に裏返す`, (s) => {
                              // 装備していたウエポンが裏返ってクリーチャーになったら、装備は外れる
                              s.cards[sel] = { ...s.cards[sel], n: up.n, c: up, flipFrom: { n: fc.n, c: fc.c }, cross: null };
                            });
                            setSel(null);
                          }}
                          style={sbtn(true)}
                        >
                          {word}（《{up.n}》に裏返す）
                        </button>
                      )}
                      {back && !up && (
                        <button
                          onClick={() => {
                            change(`《${selCard.n}》を《${back.n}》に裏返す（元に戻す）`, (s) => {
                              s.cards[sel] = { ...s.cards[sel], n: back.n, c: back.c, flipFrom: null };
                            });
                            setSel(null);
                          }}
                          style={sbtn(false)}
                        >
                          《{back.n}》に裏返す（元に戻す）
                        </button>
                      )}
                    </>
                  );
                })()}
                {selFrom === "battle" && selCard.c && isAura(selCard.c) && (
                  // オーラ：手で付け替える・外す（外したオーラは単独でいられないので墓地へ：310.5）
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 11.5, color: P.sub, width: "100%" }}>
                      オーラ：{selCard.aura != null && st.cards[selCard.aura] && st.z.battle.includes(selCard.aura) ? `いま《${st.cards[selCard.aura].n}》に付いています` : "まだどのクリーチャーにも付いていません"}
                    </span>
                    {st.z.battle.filter((x) => x !== sel && x !== selCard.aura && st.cards[x].up && st.cards[x].c && isCreature(st.cards[x].c)).map((x) => (
                      <button
                        key={x}
                        onClick={() => {
                          change(`《${selCard.n}》を《${st.cards[x].n}》に付け替える（手で）`, (s) => (s.cards[sel] = { ...s.cards[sel], aura: x, auraQ: undefined }));
                          setSel(null);
                        }}
                        style={sbtn(false)}
                      >
                        《{st.cards[x].n}》に{selCard.aura != null ? "付け替える" : "付ける"}
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        change(`《${selCard.n}》を外す（単独ではバトルゾーンにいられないので墓地へ：310.5）`, (s) => place(s, sel, "grave"));
                        setSel(null);
                      }}
                      style={sbtn(false)}
                    >
                      外す（墓地へ）
                    </button>
                  </div>
                )}
                {selFrom === "battle" && /クロスギア|ドラグハート・ウエポン/.test(selCard.c.t || "") && st.z.battle.some((x) => x !== sel && isCreature(st.cards[x].c)) && (
                  <button
                    onClick={() => {
                      queue([mkEff(sel, selCard.n, [{ k: "crossto", src: sel }], "cross")]);
                      setSel(null);
                    }}
                    style={sbtn(false)}
                  >
                    {/ドラグハート/.test(selCard.c.t || "") ? "装備する" : "クロスする"}{selCard.cross != null && st.cards[selCard.cross] ? `（いま《${st.cards[selCard.cross].n}》）` : ""}
                  </button>
                )}
                {selFrom === "battle" && rinneOf(selCard.c) && !st.oppAtk && !st.atk && !fx && (!vs || vsTurn === "me") && (
                  <button onClick={() => rinneCast(sel)} style={sbtn(false)}>
                    輪廻∞：呪文側をバトルゾーンに置いたまま唱える（コスト{rinneOf(selCard.c).cost}）
                  </button>
                )}
                {selFrom === "battle" && !vs && !fx && (hasBwin(sel) || ((effectsOf(selCard.c, "oppenter") || {}).steps || []).length > 0) && (
                  <>
                    {hasBwin(sel) && (
                      <button onClick={() => (bwinFx(sel), setSel(null))} style={sbtn(false)}>
                        バトルに勝った時の能力を使う
                      </button>
                    )}
                    {((effectsOf(selCard.c, "oppenter") || {}).steps || []).length > 0 && (
                      <button onClick={() => (startFx(sel, "oppenter", true), setSel(null))} style={sbtn(false)}>
                        相手のクリーチャーが出た時の能力を使う
                      </button>
                    )}
                  </>
                )}
                {selFrom === "battle" && isCreature(selCard.c) && !selCard.tap && hasKwLine(selCard.c, "ステイ・バースト") && st.z.hand.length > 0 && !st.oppAtk && !st.atk && !(vs && vsTurn === "opp") && (
                  <button
                    onClick={() => {
                      // ステイ・バースト：メインステップ中、タップして手札を1枚捨て、呪文側をバトルゾーンに置いたまま唱える
                      const id = sel;
                      const bl = blockedBy(faceOf(selCard.c, "spell"), "spell");
                      if (bl) return flash(`行動の制限：${bl}。呪文側は唱えられません`, 4000);
                      change(`ステイ・バースト：《${selCard.n}》をタップ`, (s) => (s.cards[id] = { ...s.cards[id], tap: true }));
                      queue([mkEff(id, selCard.n, [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {}, cond: "捨てるカード（ステイ・バースト）" }, { k: "self", to: "cast", spellSide: true, stay: true, sb: true, src: id }], "stay")]);
                      setSel(null);
                    }}
                    style={sbtn(false)}
                  >
                    ステイ・バースト：タップして手札を1枚捨て、呪文側を唱える
                  </button>
                )}
                {selFrom === "battle" && isCreature(selCard.c) && !selCard.tap && ttAbility(selCard.c) && (
                  <button
                    onClick={() => {
                      useTT(sel);
                      setSel(null);
                    }}
                    style={sbtn(false)}
                  >
                    TT能力：攻撃するかわりにタップして使う{ttAbility(selCard.c).mana ? `（マナ${ttAbility(selCard.c).mana}枚もタップ）` : ""}
                  </button>
                )}
                {selFrom === "battle" && isCreature(selCard.c) && !selCard.tap && hasKwLine(selCard.c, "ダイナモ") && st.z.battle.some((x) => x !== sel && isCreature(st.cards[x].c) && hasKwLine(st.cards[x].c, "ダイナモ")) && (
                  <button
                    onClick={() => {
                      // ダイナモ：バトルが始まる時か攻撃できる時に、タップして、パワーと能力を他のダイナモ1体に加える
                      queue([mkEff(sel, selCard.n, [{ k: "dynamo", src: sel }], "dynamo")]);
                      setSel(null);
                    }}
                    style={sbtn(false)}
                  >
                    ダイナモ：タップして他のダイナモに力を渡す
                  </button>
                )}
                {selFrom === "battle" && isCreature(selCard.c) && !selCard.tap && (
                  <>
                    <button
                      onClick={() => {
                        attack(sel, "player");
                        setSel(null);
                      }}
                      style={sbtn(true)}
                    >
                      ⚔ プレイヤーを攻撃{st.opp > 0 ? bOptsOf(sel).length > 1 ? `（${bOptsOf(sel).map((o) => (o.n >= 99 ? "全" : o.n)).join("・")}枚から選んでブレイク）` : `（${Math.min(breaksOf(sel), st.opp) >= 99 ? "全" : Math.min(breaksOf(sel), st.opp)}枚ブレイク）` : "（とどめ）"}
                    </button>
                    <button
                      onClick={() => {
                        attack(sel, "creature");
                        setSel(null);
                      }}
                      style={sbtn(false)}
                    >
                      ⚔ クリーチャーを攻撃
                    </button>
                    {kwsOf(sel).has("ブロッカー") && (
                      <button
                        onClick={() => {
                          block(sel);
                          setSel(null);
                        }}
                        style={sbtn(false)}
                      >
                        🛡 ブロック
                      </button>
                    )}
                  </>
                )}
                {selFrom === "battle" && selCard.c && selCard.c._tcOrg && <div style={{ width: "100%", fontSize: 11, color: P.accent }}>タマシード/クリーチャー：{(r => (r && r.grave ? `自分の墓地にカードが${r.grave}枚以上` : r ? `自分の${r.civ}のクリーチャー・タマシードが合計${r.n}つ以上` : "条件"))(tamaCreRule(selCard.c._tcOrg))}ないので、いまはクリーチャーではなくタマシードとして扱います（攻撃・ブロックできません）</div>}
                {selFrom === "battle" && isCreature(selCard.c) && !selCard.tap && sickOf(sel) && <div style={{ width: "100%", fontSize: 11, color: P.accent }}>このターンに出たので召喚酔い中です（攻撃はそのまま記録できます）{keywordsOf(selCard.c).has("マッハファイター") ? "。マッハファイターなのでクリーチャーは攻撃できます" : ""}{plHaste(sel) ? "。このターンはプレイヤーを攻撃できます" : ""}</div>}
                {(selFrom === "battle" || selFrom === "mana") && (
                  <button
                    onClick={() => {
                      toggleTap(sel);
                      setSel(null);
                    }}
                    style={sbtn(true)}
                  >
                    {selCard.tap ? "アンタップ" : "タップ"}
                  </button>
                )}
                {selFrom === "shield" && (
                  <button
                    onClick={() => {
                      const got = [sel, ...(selCard.under || [])]; // 束になったシールドは束のカードがすべて手札へ
                      markGrant(got);
                      change(`シールドをブレイク${selCard.up ? `：《${selCard.n}》` : ""}${got.length > 1 ? `（束${got.length}枚）` : ""}`, (s) => place(s, sel, "hand"));
                      trigDecl(got, true, true);
                      setSel(null);
                    }}
                    style={sbtn(true)}
                  >
                    ブレイク（手札へ）
                  </button>
                )}
                {(selFrom === "shield" || selFrom === "mana" || selFrom === "look") && (
                  <button onClick={() => flip(sel)} style={sbtn(false)}>
                    {selCard.up ? "裏向きにする" : "表向きにする"}
                  </button>
                )}
                {(selCard.under || []).length > 0 && (
                  <button onClick={() => openList("under")} style={sbtn(false)}>
                    <Layers size={13} />
                    下のカード{selCard.under.length}枚
                  </button>
                )}
                {!selHidden && (
                  <button onClick={() => onZoom({ c: selCard.c, n: selCard.n })} style={sbtn(false)}>
                    詳細
                  </button>
                )}
              </div>
            </div>
          </div>
          {/* 手札以外のゾーンから使えるカード（絶望と反魂と滅殺の決断など）：メニューの一番上に「唱える」「召喚する」をすぐ出す */}
          {!selHidden && zoneUseButtons(sel, selFrom, () => setSel(null))}
          {selFrom === "hand" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 12 }}>
              <button
                onClick={() => {
                  chargeNote();
                  move(sel, "mana", { tap: civsOf(selCard.c).length > 1 });
                  setSel(null);
                }}
                style={gridBtn(true)}
              >
                マナチャージ{civsOf(selCard.c).length > 1 ? "（タップ）" : ""}
              </button>
              <button
                onClick={() => {
                  useCard(sel, isSpell(selCard.c) ? "grave" : "battle");
                  setSel(null);
                }}
                style={gridBtn(true)}
              >
                {isSpell(selCard.c) ? `唱える（${spellTo(selCard.c) === "mana" ? "マナ" : spellTo(selCard.c) === "shieldtop" ? "シールドの上" : "墓地"}へ）` : "使う（バトルへ）"}
              </button>
              {!isSpell(selCard.c) && (selCard.c.b || []).some((f) => /呪文/.test(f.t || "")) && (
                <button
                  onClick={() => {
                    useCard(sel, "grave", "spell");
                    setSel(null);
                  }}
                  style={gridBtn(true)}
                >
                  呪文側を唱える
                </button>
              )}
              {altButtons(sel)}
              {hasStrig(selCard.c) && (
                <button
                  onClick={() => {
                    const ins = useTrigger(sel);
                    setSel(null);
                    if (ins.length) queue([mkEff(sel, selCard.n, ins, isSpell(selCard.c) ? "spell" : "creature")]);
                  }}
                  style={gridBtn(false)}
                >
                  S・トリガーで使う（コストなし）
                </button>
              )}
            </div>
          )}
          {/* 「自分は、マナチャージステップのマナチャージを墓地から行ってもよい」（マタン＝スイセン＆ガ：ナテハ） */}
          {selFrom === "grave" && selCard.c && !(vs && vsTurn === "opp") && st.z.battle.some((b) => st.cards[b].up && st.cards[b].c && /マナチャージを墓地から行ってもよい/.test(String(st.cards[b].c.e || "").normalize("NFKC"))) && (
            <button
              onClick={() => {
                chargeNote();
                move(sel, "mana", { tap: civsOf(selCard.c).length > 1 });
                setSel(null);
              }}
              style={{ ...sbtn(true), marginTop: 10 }}
            >
              墓地からマナチャージ{civsOf(selCard.c).length > 1 ? "（タップ）" : ""}
            </button>
          )}
          {!selHidden && (selFrom === "mana" || selFrom === "grave" || (selFrom === "shield" && altOptions(sel).some((o) => /^zone/.test(o.key)))) && (
            <button
              onClick={() => {
                useAny(sel, false, false);
                setSel(null);
              }}
              style={{ ...sbtn(true), marginTop: 10 }}
            >
              <Play size={13} />
              {selFrom === "mana" ? "マナゾーンから使う（召喚・実行・唱える）" : selFrom === "shield" ? "シールドゾーンから使う（召喚・唱える）" : "墓地から使う（召喚・実行・唱える）"}
            </button>
          )}
          {!selHidden && (selFrom === "battle" || selFrom === "grave" || selFrom === "mana") && text.ready && (effectsOf(selCard.c, isSpell(selCard.c) ? "spell" : "creature") || { steps: [] }).steps.length > 0 && (
            <button
              onClick={() => {
                startFx(sel, isSpell(selCard.c) ? "spell" : "creature", true);
                setSel(null);
              }}
              style={{ ...sbtn(false), marginTop: 10 }}
            >
              <Zap size={13} />
              {isSpell(selCard.c) ? "呪文の効果をもう一度処理" : "「出た時」の効果を処理"}
            </button>
          )}
          <div style={{ fontSize: 11.5, color: P.sub, margin: "12px 0 6px" }}>移動する</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {dests.map((k) => (
              <button
                key={k}
                onClick={() => {
                  move(sel, k);
                  setSel(null);
                }}
                style={mvBtn}
              >
                {ZN[k]}
              </button>
            ))}
            {selFrom !== "shield" &&
              [false, true].map((up) => (
                <button
                  key={String(up)}
                  onClick={() => {
                    move(sel, "shield", { faceUp: up });
                    setSel(null);
                  }}
                  style={mvBtn}
                >
                  シールド（{up ? "表" : "裏"}）
                </button>
              ))}
            {selFrom !== "deck" &&
              [false, true].map((bottom) => (
                <button
                  key={String(bottom)}
                  onClick={() => {
                    move(sel, "deck", { bottom });
                    setSel(null);
                  }}
                  style={mvBtn}
                >
                  {bottom ? "山札の下" : "山札の上"}
                </button>
              ))}
            <button
              onClick={() => {
                change(`${nameFor(st, sel)}を山札に入れてシャッフル`, (s) => {
                  place(s, sel, "deck");
                  s.z.deck = shuffle(s.z.deck);
                });
                setSel(null);
              }}
              style={mvBtn}
            >
              山札に混ぜる
            </button>
            {st.z.battle.some((x) => x !== sel) && !selHidden && (
              <button onClick={() => setStackFor(sel)} style={mvBtn}>
                バトル（重ねる）
              </button>
            )}
          </div>
        </Sheet>
      )}

      {/* 重ねる先のカードを選ぶ */}
      {stackFor && (
        <Sheet peek P={P} onClose={() => setStackFor(null)} z={40}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>《{st.cards[stackFor].n}》を重ねるカードを選ぶ</div>
          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>進化・侵略など。選んだカードの上に重ね、下のカードは一緒に動きます（重なりは左上の数字）。</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {st.z.battle
              .filter((x) => x !== stackFor)
              .map((id) => (
                <div
                  key={id}
                  onClick={() => {
                    stackOntoFx(stackFor, id);
                    setStackFor(null);
                    setSel(null);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <CardImage card={st.cards[id].c} name={st.cards[id].n} width={64} />
                </div>
              ))}
          </div>
          <button onClick={() => setStackFor(null)} style={{ ...sbtn(false), width: "100%", marginTop: 8, justifyContent: "center" }}>
            やめる（重ねない）
          </button>
        </Sheet>
      )}

      {/* マナを選んで使う（軽減も選ぶ） */}
      {pay &&
        st.cards[pay.id] &&
        (() => {
          const c = st.cards[pay.id];
          const { base, red, cost } = payInfo(pay);
          const usable = st.z.mana.filter((m) => !st.cards[m].tap); // マナゾーンから使うカード自身も、そのコストの支払いに使える
          // コストを支払わずに唱える（アカシック3）ときは、文明もいらない
          const payFree = (pay.reds || []).some((r) => (r.free || r.anyCiv) && pay.on[r.key]); // anyCiv：担当 s6（マナをすべての文明として使う）
          // 文明ごとに別々のマナが要る（多色のマナ1枚は1つの文明としてだけ数える：総合ルール112.2a）
          const need = (pay.alt && pay.alt.anyCiv) || payFree ? [] : civShort(pay.alt && pay.alt.civs ? pay.alt.civs : civsOf(pay.mode === "spell" && !isSpell(c.c) && spellFaceOf(c.c) ? spellFaceOf(c.c) : c.c), pay.chosen.map((m) => mCivs(st, m)));
          // 水晶ソウルN：裏向きのマナはマナの数字が N になる
          const crys = parseInt((String(c.c.e || "").normalize("NFKC").match(/水晶ソウル\s*(\d+)/) || [])[1], 10) || 0;
          const paid = pay.chosen.reduce((n, m) => n + (crys && !st.cards[m].up ? crys : 1), 0);
          const short = cost - paid;
          const reds = pay.reds || [];
          const act = reds.find((r) => r.type === "act");
          return (
            <Sheet peek P={P} onClose={() => setPay(null)} z={40}>
              <div style={{ fontWeight: 700 }}>
                《{c.n}》を使う{pay.noMana ? "" : "：タップするマナを選ぶ"}
              </div>
              <div style={{ fontSize: 12.5, marginTop: 4, fontWeight: 700 }}>
                コスト {red > 0 ? <><s style={{ color: P.sub, fontWeight: 400 }}>{base}</s> → {cost}（{red}軽減）</> : red < 0 ? <><s style={{ color: P.sub, fontWeight: 400 }}>{base}</s> → {cost}（{-red}増えた）</> : cost}
                {!pay.noMana && <span style={{ fontWeight: 400 }}>　選んだマナ {paid}/{cost}{crys ? `（水晶ソウル${crys}：裏向きのマナは${crys}）` : ""}</span>}
              </div>
              {reds.length > 0 && (
                <div style={{ marginTop: 8, padding: 8, borderRadius: 8, background: P.tray }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{reds.some((r) => r.inc) ? "コストの増減" : "軽減"}（タップで使う・使わないを切り替え）</div>
                  {reds
                    .filter((r) => r.type === "toggle")
                    .map((r) => {
                      const v = !!pay.on[r.key];
                      return (
                        <div key={r.key} onClick={() => setPay({ ...pay, on: { ...pay.on, [r.key]: !v } })} style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 6px", marginBottom: 4, borderRadius: 8, cursor: "pointer", border: `1.5px solid ${v ? P.accent : P.line}`, background: v ? P.card : "transparent" }}>
                          <span style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: v ? P.accent : P.card, border: `1.5px solid ${v ? P.accent : P.line}`, color: "#fff", fontSize: 12, fontWeight: 700 }}>{v ? "✓" : ""}</span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: 12, fontWeight: 700 }}>{r.label}</span>
                            <span style={{ display: "block", fontSize: 10.5, color: P.sub }}>{r.note}</span>
                          </span>
                        </div>
                      );
                    })}
                  {act &&
                    (() => {
                      const cands = altCands({ id: pay.id, a: act.a });
                      const full = !act.a.any && pay.sel.length >= act.a.n;
                      return (
                        <div style={{ marginTop: 4 }}>
                          <div style={{ fontSize: 12, fontWeight: 700 }}>{act.label}</div>
                          <div style={{ fontSize: 10.5, color: P.sub, marginBottom: 4 }}>
                            {act.note}。{ZN[act.a.from]}から選ぶ（選ばなければ使わない）
                          </div>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {cands.map((m) => {
                              const v = pay.sel.includes(m);
                              const dis = !v && full;
                              return (
                                <div key={m} onClick={() => !dis && setPay({ ...pay, sel: v ? pay.sel.filter((x) => x !== m) : [...pay.sel, m] })} style={{ position: "relative", cursor: dis ? "default" : "pointer", outline: v ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: v ? 1 : dis ? 0.35 : 0.8 }}>
                                  {/* 裏向きのシールドは中身を見せない（カンゴク入道などと同じ） */}
                                  {act.a.from === "shield" && !st.cards[m].up ? <CardBack w={46} /> : <CardImage card={st.cards[m].c} name={st.cards[m].n} width={46} />}
                                  {act.a.from === "shield" && !st.cards[m].up && <span style={{ position: "absolute", top: 2, left: 2, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 9.5, borderRadius: 6, padding: "0 4px" }}>{st.z.shield.indexOf(m) + 1}つ目</span>}
                                  {v && <span style={{ position: "absolute", bottom: 2, right: 2, background: P.accent, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 8, padding: "0 5px" }}>{pay.sel.indexOf(m) + 1}</span>}
                                </div>
                              );
                            })}
                            {!cands.length && <div style={{ fontSize: 11.5, color: P.sub }}>選べるカードがありません</div>}
                          </div>
                        </div>
                      );
                    })()}
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12 }}>
                <span style={{ color: P.sub }}>その他の軽減（手で）</span>
                <button onClick={() => setPay({ ...pay, manual: Math.max(0, (pay.manual || 0) - 1) })} style={{ ...mini, padding: "0 9px" }} aria-label="軽減を減らす">
                  −
                </button>
                <b style={{ minWidth: 14, textAlign: "center" }}>{pay.manual || 0}</b>
                <button onClick={() => setPay({ ...pay, manual: (pay.manual || 0) + 1 })} style={{ ...mini, padding: "0 9px" }} aria-label="軽減を増やす">
                  ＋
                </button>
              </div>
              {!pay.noMana && (
                <>
                  {short > 0 && <div style={{ fontSize: 11.5, color: P.accent, marginTop: 6 }}>マナがあと{short}枚足りません</div>}
                  {need.length > 0 && <div style={{ fontSize: 11.5, color: P.accent }}>{need.join("・")}のカードが入っていません</div>}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                    {usable.map((m) => {
                      const on = pay.chosen.includes(m);
                      return (
                        <div key={m} onClick={() => setPay({ ...pay, chosen: on ? pay.chosen.filter((x) => x !== m) : [...pay.chosen, m] })} style={{ cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: on ? 1 : 0.75 }}>
                          <CardImage card={st.cards[m].c} name={st.cards[m].n} width={50} />
                        </div>
                      );
                    })}
                    {!usable.length && <div style={{ fontSize: 12, color: P.sub }}>使えるマナがありません</div>}
                  </div>
                </>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                <button onClick={() => payExec(!pay.noMana)} style={sbtn(true)}>
                  {pay.noMana ? "使う" : "実行"}
                </button>
                {!pay.noMana && (
                  <button onClick={() => payExec(false)} style={sbtn(false)}>
                    マナを使わずに出す
                  </button>
                )}
                <button onClick={() => setPay(null)} style={sbtn(false)}>
                  キャンセル
                </button>
              </div>
            </Sheet>
          );
        })()}

      {/* 対戦：先攻・後攻を決めるコイン */}
      {coin && (
        <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(20,16,12,.88)", color: "#fff" }}>
          <style>{`@keyframes dmCoin{0%{transform:translateY(0) rotateY(0)}45%{transform:translateY(-90px) rotateY(${coin.first ? 1440 : 1620}deg)}100%{transform:translateY(0) rotateY(${coin.first ? 1800 : 1980}deg)}}@keyframes dmPop{0%,70%{opacity:0;transform:scale(.7)}100%{opacity:1;transform:scale(1)}}`}</style>
          <div style={{ fontSize: 15, opacity: 0.9, marginBottom: 120, letterSpacing: ".1em" }}>先攻・後攻を決めます</div>
          <div style={{ width: 120, height: 120, position: "relative", transformStyle: "preserve-3d", animation: "dmCoin 1.8s cubic-bezier(.3,.6,.4,1) forwards" }}>
            {[
              ["先攻", "#d9a441", "rotateY(0deg)"],
              ["後攻", "#9aa3ad", "rotateY(180deg)"],
            ].map(([t, bg, tr]) => (
              <div key={t} style={{ position: "absolute", inset: 0, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #fff8, ${bg} 60%)`, border: "4px solid #fff6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900, color: "#3a2a10", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: tr }}>
                {t}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 26, fontSize: 24, fontWeight: 800, animation: "dmPop 2.1s ease forwards" }}>あなたは{coin.first ? "先攻" : "後攻"}です</div>
        </div>
      )}

      {/* ターンの切り替わりを帯で大きく知らせる（対戦：自分のターン・相手のターン、一人回し：自分のターンのはじめ） */}
      {/* 勝負がついた後・待合画面では「あなたのターン」の帯を出さない（終わった直後に始まったターンの帯が待合画面にかぶっていた） */}
      {turnBanner && !coin && !(cpuStart && !vs) && !(vs && (vsPhase !== "game" || vsResult)) && (() => {
        const ms = turnBanner.ms || 2200;
        const opp = turnBanner.tone === "opp";
        const c1 = opp ? "34,52,104" : "160,52,34";
        return (
          <div key={turnBanner.key} style={{ position: "fixed", left: 0, right: 0, top: "40%", zIndex: 55, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <style>{boardCss}</style>
            <div style={{ position: "relative", width: "100%", padding: "12px 0 11px", overflow: "hidden", textAlign: "center", color: "#fff", background: `linear-gradient(90deg, rgba(${c1},0) 0%, rgba(${c1},.94) 16%, rgba(${c1},.94) 84%, rgba(${c1},0) 100%)`, animation: `dmBandK ${ms}ms ease forwards` }}>
              <span style={{ position: "absolute", left: 0, right: 0, top: 3, height: 2, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.8), transparent)" }} />
              <span style={{ position: "absolute", left: 0, right: 0, bottom: 3, height: 2, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.8), transparent)" }} />
              <span style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,.28), transparent)", animation: `dmShineK ${ms}ms ease-out forwards` }} />
              <div style={{ animation: `dmSlideK ${ms}ms ease forwards` }}>
                <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: ".16em", fontStyle: "italic", textShadow: "0 2px 6px rgba(0,0,0,.35)" }}>{turnBanner.text}</div>
                {turnBanner.sub && <div style={{ fontSize: 12.5, marginTop: 2, opacity: 0.92, letterSpacing: ".08em" }}>{turnBanner.sub}</div>}
              </div>
            </div>
          </div>
        );
      })()}

      {/* カットイン：S・トリガー・G・ストライク（使うかどうかは下の欄で選ぶ。帯は触っても邪魔にならない） */}
      {cutin && (
        <div key={cutin.key} style={{ position: "fixed", left: 0, right: 0, top: "24%", zIndex: 56, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
          <style>{boardCss}</style>
          <div style={{ position: "relative", width: "100%", height: 132, overflow: "hidden", animation: `dmBandK ${cutin.ms || 1800}ms ease forwards`, background: "linear-gradient(100deg, rgba(18,14,30,0) 0%, rgba(18,14,30,.9) 10%, rgba(18,14,30,.9) 90%, rgba(18,14,30,0) 100%)" }}>
            <span style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(115deg, rgba(255,211,77,0) 0 16px, rgba(255,211,77,.10) 16px 20px)" }} />
            <span style={{ position: "absolute", left: 0, right: 0, top: 4, height: 3, background: "linear-gradient(90deg, transparent, #ffd34d, transparent)" }} />
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 3, background: "linear-gradient(90deg, transparent, #ffd34d, transparent)" }} />
            <span style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "28%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,.25), transparent)", animation: `dmShineK ${cutin.ms || 1800}ms ease-out forwards` }} />
            <div style={{ position: "relative", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 16, padding: "0 16px" }}>
              {cutin.card && (
                <div style={{ flexShrink: 0, animation: `dmCardInK ${cutin.ms || 1800}ms ease forwards`, filter: "drop-shadow(0 6px 12px rgba(0,0,0,.6))" }}>
                  <CardImage card={cutin.card.c} name={cutin.card.n} width={78} />
                </div>
              )}
              <div style={{ minWidth: 0, animation: `dmSlideK ${cutin.ms || 1800}ms ease forwards` }}>
                <div style={{ fontSize: 30, fontWeight: 900, fontStyle: "italic", letterSpacing: ".08em", color: "#ffd34d", textShadow: "0 0 12px rgba(255,190,40,.7), 0 2px 4px rgba(0,0,0,.6)", whiteSpace: "nowrap" }}>{cutin.title}</div>
                {cutin.sub && <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "62vw" }}>{cutin.sub}</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 対戦：勝ち負けを大きく出す（このあと待合画面へ） */}
      {vs && splash && (
        <div key={splash.key} style={{ position: "fixed", inset: 0, zIndex: 58, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(20,16,12,.8)", pointerEvents: "none" }}>
          <style>{"@keyframes dmWin{0%{opacity:0;transform:scale(.6)}15%{opacity:1;transform:scale(1.08)}25%{transform:scale(1)}100%{opacity:1}}"}</style>
          <div style={{ textAlign: "center", color: "#fff", animation: "dmWin 2.4s ease forwards" }}>
            <div style={{ fontSize: 56, fontWeight: 900, letterSpacing: ".2em", color: splash.win ? "#f0c35a" : "#c9ccd1" }}>{splash.win ? "勝ち" : "負け"}</div>
            <div style={{ fontSize: 13, opacity: 0.85, marginTop: 6 }}>待合画面に戻ります</div>
          </div>
        </div>
      )}

      {/* CPU対戦：CPUの質問（上のバー・待合画面の「質問」ボタン → チャット） */}
      {chatOpen &&
        (() => {
          // 教えるときに文の中のカードを見つける候補：CPUのデッキと自分のデッキ
          let job = null;
          try {
            job = JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null");
          } catch {
            job = null;
          }
          const cards = [...new Set([...((job && job.cards) || []).map((x) => x.n), ...rows.map((x) => x.n)])];
          const cardAttr = (n) => (cardDb ? cardAttrs(findCard(cardDb, n), n) : null);
          // 担当 お手本：CPUのデッキ（デッキの理解・コンボの画面）と、CPUの記録のカードの並び（コンボを見つける）
          const cpuRows = cardDb ? ((job && job.cards) || []).map((x) => ({ n: x.n, q: x.q, c: findCard(cardDb, x.n) })) : [];
          let seqs = {};
          try {
            const pa = loadProfiles();
            seqs = ((pa[(job && job.prof) || ALL_ME] || pa[ALL_ME] || {}).seq) || {};
          } catch {
            seqs = {};
          }
          return <CpuChat onClose={() => setChatOpen(false)} cards={cards} keys={[(job && job.prof) || ALL_ME]} meKeys={[myKey()]} cardAttr={cardAttr} cpuRows={cpuRows} seqs={seqs} />;
        })()}
      {/* 対戦：待合画面（部屋の合言葉・お互いのデッキ・この部屋の戦績・デッキ選び・対戦開始） */}
      {vs && vsPhase === "lobby" && !splash && (() => {
        const oppHere = !!oppSnap;
        const oppReady = !!(oppSnap && oppSnap.rd && (oppSnap.g || 0) === gameNo);
        const wins = roomRec.filter((r) => r.win).length;
        const loses = roomRec.length - wins;
        const myRows = rows || [];
        const myTotal = myRows.filter((x) => cardZone(x.c) === "main").reduce((n, x) => n + x.q, 0);
        const myPrev = [...myRows].sort((a, b) => b.q - a.q).slice(0, 4);
        const panel = (mine) => ({ flex: 1, minWidth: 0, padding: "12px 10px", borderRadius: 14, background: P.card, border: `2px solid ${mine ? P.accent : P.line}`, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center" });
        const badge = (on, t) => <span style={{ padding: "2px 10px", borderRadius: 10, fontSize: 11.5, fontWeight: 700, background: on ? "#3f8f55" : P.line, color: on ? "#fff" : P.sub }}>{t}</span>;
        const REASON = { direct: "とどめ", deckout: "山札切れ", oppdeckout: "相手の山札切れ", resign: "投了", oppresign: "相手の投了", effect: "カードの効果で勝利", oppeffect: "相手のカードの効果", efflose: "カードの効果で敗北", oppefflose: "相手のカードの効果で敗北" };
        return (
          <div style={{ position: "fixed", inset: 0, zIndex: 50, background: P.bg, overflowY: "auto", overscrollBehavior: "contain", padding: "calc(env(safe-area-inset-top, 0px) + 12px) 14px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <button
                onClick={() => {
                  if (!window.confirm("部屋を出ますか？")) return;
                  vsLeave();
                  if (onExit) onExit();
                }}
                style={sbtn(false)}
              >
                部屋を出る
              </button>
              <b style={{ flex: 1, textAlign: "center", fontSize: 17, letterSpacing: ".1em" }}>対戦ルーム</b>
              {cpuRoom() ? <span style={{ width: 80, display: "flex", justifyContent: "flex-end" }}><CpuChatButton compact onOpen={() => setChatOpen(true)} style={sbtn(false)} /></span> : <span style={{ width: 80 }} />}
            </div>

            {/* 合言葉（CPU対戦では出さない） */}
            {cpuRoom() ? (
              <div style={{ fontSize: 12, color: P.sub, textAlign: "center", lineHeight: 1.6, margin: "2px 0 12px" }}>
                CPUと対戦します。「対戦開始」を押すと始まります（先攻・後攻はコインで決めます）。
                <br />
                対戦中も上の「チャット」でCPUに動き方を教えられます。
              </div>
            ) : (<>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 12, background: P.card, border: `1px solid ${P.line}`, marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: P.sub, whiteSpace: "nowrap" }}>合言葉</span>
              <b style={{ flex: 1, fontSize: 18, letterSpacing: ".08em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{vsPass}</b>
              <button
                onClick={() => {
                  try {
                    navigator.clipboard.writeText(vsPass);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    // ignore
                  }
                }}
                style={sbtn(false)}
              >
                {copied ? "コピーしました" : "コピー"}
              </button>
            </div>
            <div style={{ fontSize: 11.5, color: P.sub, textAlign: "center", marginBottom: 12 }}>先攻・後攻はコインで決めます</div>
            </>)}

            {/* 自分と相手 */}
            <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
              <div style={panel(true)}>
                <span style={{ fontSize: 11, fontWeight: 800, color: P.accent, letterSpacing: ".15em" }}>あなた</span>
                {/* 狭い画面では枠からはみ出さないように、カードを少し小さくする */}
                <div style={{ display: "flex", gap: 2, justifyContent: "center", minHeight: 50, maxWidth: "100%" }}>
                  {myPrev.map((x) => (
                    <div key={x.n} style={{ flex: "0 1 34px", minWidth: 0 }}>
                      <CardImage card={x.c} name={x.n} width={34} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
                    </div>
                  ))}
                </div>
                <b style={{ fontSize: 14, lineHeight: 1.3, wordBreak: "break-all" }}>{deckName || "デッキ"}</b>
                <span style={{ fontSize: 11, color: P.sub }}>{myTotal}枚</span>
                {deckChoices && onPickDeck && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
                    <button onClick={() => setDeckPick(true)} disabled={vsReady} aria-label="デッキを変える" style={sbtn(false, { opacity: vsReady ? 0.4 : 1, padding: "6px 9px", wordBreak: "keep-all" })}>
                      デッキを<wbr />変える
                    </button>
                    {onEditDeck && (
                      <button onClick={() => onEditDeck(deckId)} disabled={vsReady} aria-label="リストを編集" style={sbtn(false, { opacity: vsReady ? 0.4 : 1, padding: "6px 9px", wordBreak: "keep-all" })}>
                        リストを<wbr />編集
                      </button>
                    )}
                  </div>
                )}
                {badge(vsReady, vsReady ? "準備OK" : "準備中")}
              </div>
              <div style={{ display: "flex", alignItems: "center", fontWeight: 900, fontSize: 18, color: P.sub }}>VS</div>
              <div style={panel(false)}>
                <span style={{ fontSize: 11, fontWeight: 800, color: P.sub, letterSpacing: ".15em" }}>相手</span>
                {oppHere ? (
                  <>
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 50 }}>
                      <Swords size={30} color={P.sub} />
                    </div>
                    <b style={{ fontSize: 14, lineHeight: 1.3, color: cpuJob ? P.text : P.sub, wordBreak: "break-all" }}>{cpuJob ? "CPU" : "入室しています"}</b>
                    <span style={{ fontSize: 11, color: P.sub, wordBreak: "break-all" }}>
                      {(() => {
                        if (!cpuJob) return "\u00a0";
                        try {
                          const j = JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null") || {};
                          const n = (j.cards || []).reduce((a, x) => a + (+x.q || 0), 0);
                          return `${String(j.deckName || "").replace(/^CPU：/, "") || "デッキ"}（${n}枚）`;
                        } catch {
                          return "\u00a0";
                        }
                      })()}
                    </span>
                    {cpuJob && (() => {
                      try {
                        const j = JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null") || {};
                        return <span style={{ fontSize: 10.5, color: P.sub, wordBreak: "break-all" }}>まねする記録：{j.prof || "なし（ふつうのCPU）"}</span>;
                      } catch {
                        return null;
                      }
                    })()}
                    {badge(oppReady, oppReady ? "準備OK" : "準備中")}
                    {cpuJob && (
                      <button
                        onClick={() => setCpuDeckPick(true)}
                        disabled={vsReady}
                        aria-label="デッキを変える"
                        style={sbtn(false, { opacity: vsReady ? 0.4 : 1, padding: "6px 9px", wordBreak: "keep-all" })}
                      >
                        デッキを<wbr />変える
                      </button>
                    )}
                  </>
                ) : (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", fontSize: 12.5, color: P.sub, lineHeight: 1.7 }}>
                    相手がまだいません。
                    <br />
                    同じ合言葉を教えてください
                  </div>
                )}
              </div>
            </div>

            {/* 対戦開始 */}
            <button
              onClick={() => setVsReady(!vsReady)}
              disabled={!oppHere || (main < 10 && !vsReady)}
              style={{ width: "100%", marginTop: 14, padding: "16px 0", border: "none", borderRadius: 14, background: vsReady ? P.card : P.accent, color: vsReady ? P.text : "#fff", outline: vsReady ? `2px solid ${P.accent}` : "none", fontSize: 18, fontWeight: 900, letterSpacing: ".12em", fontFamily: "inherit", cursor: oppHere ? "pointer" : "default", opacity: oppHere ? 1 : 0.45, boxShadow: vsReady ? "none" : "0 4px 14px rgba(0,0,0,.18)" }}
            >
              {vsReady ? (oppReady ? "まもなく開始…" : "相手の準備を待っています") : roomRec.length ? "次の対戦をはじめる" : "対戦開始"}
              {vsReady && !oppReady && <span style={{ display: "block", fontSize: 11, fontWeight: 400, letterSpacing: 0, marginTop: 3, color: P.sub }}>もう一度押すと取り消し</span>}
            </button>

            {main < 10 && <div style={{ fontSize: 12, color: P.accent, textAlign: "center", marginTop: 6 }}>メインデッキが10枚未満なので始められません。リストを編集するか、デッキを変えてください</div>}
            {/* この部屋の戦績 */}
            <div style={{ marginTop: 18 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
                <b style={{ fontSize: 14 }}>この部屋の戦績</b>
                <span style={{ fontSize: 14, fontWeight: 800, color: P.accent }}>
                  {wins}勝{loses}敗
                </span>
              </div>
              {roomRec.length === 0 ? (
                <div style={{ fontSize: 12, color: P.sub }}>まだ対戦していません</div>
              ) : (
                <>
                  {onRecord && <input value={recOpp} onChange={(e) => setRecOpp(e.target.value)} placeholder="相手の名前（記録用・なくてもよい）" style={{ width: "100%", boxSizing: "border-box", padding: "7px 10px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 13.5, fontFamily: "inherit", marginBottom: 6 }} />}
                  {[...roomRec].reverse().map((r, j) => {
                    const no = roomRec.length - j;
                    return (
                      <div key={r.k} style={{ padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, marginBottom: 6 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                          <span style={{ color: P.sub }}>{no}戦目</span>
                          <b style={{ color: r.win ? P.accent : P.sub, fontSize: 14 }}>{r.win ? "勝ち" : "負け"}</b>
                          <span style={{ color: P.sub, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {r.first ? "先攻" : "後攻"}・{r.turn}ターン目・{REASON[r.reason]}・{r.myDeck}
                          </span>
                        </div>
                        {onRecord &&
                          (r.saved ? (
                            <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4 }}>対戦記録に追加しました（相手：{r.oppDeck || "なし"}）</div>
                          ) : (
                            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                              <input
                                value={r.oppDeck}
                                onChange={(e) => setRoomRec((l) => l.map((x) => (x.k === r.k ? { ...x, oppDeck: e.target.value } : x)))}
                                placeholder="相手のデッキ"
                                aria-label="相手のデッキ"
                                style={{ flex: 1, minWidth: 0, padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 13, fontFamily: "inherit" }}
                              />
                              <button
                                onClick={() => {
                                  onRecord({ result: r.win ? "win" : "lose", turnOrder: r.first ? "first" : "second", opponent: recOpp.trim(), opponentDeck: r.oppDeck.trim(), note: `アプリで対戦（${r.turn}ターン目・${REASON[r.reason]}）`, deckId: r.deckId });
                                  setRoomRec((l) => l.map((x) => (x.k === r.k ? { ...x, saved: true } : x)));
                                }}
                                style={sbtn(true)}
                              >
                                記録に追加
                              </button>
                            </div>
                          ))}
                      </div>
                    );
                  })}
                  <button onClick={() => setListView(true)} style={sbtn(false, { marginTop: 4 })}>
                    お互いのデッキリストを見る
                  </button>
                </>
              )}
            </div>

            {/* CPUのデッキを選ぶ（変えたら、CPUの部屋を作り直す） */}
            {cpuDeckPick && cpuJob && (() => {
              const { cur, useOpp, saved, pickSaved, useCustom, deckCardsSel } = cpuSel();
              const lab = { width: 72, flexShrink: 0, fontSize: 12.5, fontWeight: 700, color: P.sub };
              return (
                <Sheet P={P} onClose={() => setCpuDeckPick(false)} z={52}>
                  <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                    <b style={{ flex: 1 }}>CPUのデッキを選ぶ</b>
                    <button onClick={() => setCpuDeckPick(false)} style={sbtn(false)}>
                      閉じる
                    </button>
                  </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span style={lab}>CPU</span>
                          <select
                          value={useCustom ? "custom" : useOpp ? "opp" : pickSaved ? cpuDeck : "mine"}
                          onChange={(e) => setCpuDeck(e.target.value)}
                          aria-label="CPUのデッキ"
                          style={{ flex: 1, minWidth: 0, padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 13, fontFamily: "inherit" }}
                        >
                          {cpuCustom && <option value="custom">CPU用に直したデッキ（{cpuCustom.name || "デッキ"}）</option>}
                          {cur && cur.dl && <option value="opp">記録したデッキ（{cur.name.replace(/^(自分|相手)：/, "")}）</option>}
                          <option value="mine">いまのデッキ（{deckName || "このデッキ"}）</option>
                          {saved.map((d) => (
                            <option key={d.id} value={"list:" + d.id}>
                              {d.name || "名前のないデッキ"}
                            </option>
                          ))}
                        </select>
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
                          <span style={{ flex: 1, minWidth: 0, fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>
                            CPUのデッキ {deckCardsSel.reduce((a, x) => a + (+x.q || 0), 0)}枚：{[...deckCardsSel].sort((a, b) => b.q - a.q).slice(0, 3).map((x) => `《${String(x.n).split("／")[0]}》×${x.q}`).join("")}
                            {deckCardsSel.length > 3 ? "…" : ""}
                          </span>
                          <button
                          onClick={() =>
                            setCpuEdit({
                              name: useCustom ? cpuCustom.name : useOpp ? cpuProf.replace(/^(自分|相手)：/, "") : pickSaved ? pickSaved.name || "デッキ" : deckName || "デッキ",
                              cards: deckCardsSel.map((x) => ({ n: x.n, q: +x.q || 1 })),
                            })
                          }
                          style={sbtn(false, { padding: "5px 10px" })}
                        >
                          中を見る・編集
                        </button>
                        </div>
                  <div style={{ fontSize: 11, color: P.sub, marginTop: 8, lineHeight: 1.5 }}>「このデッキにする」を押すと、CPUがこのデッキで入りなおします（この部屋の戦績は消えます）。</div>
                  <button
                    onClick={() => {
                      setCpuDeckPick(false);
                      vsLeave();
                      setTimeout(cpuGo, 0);
                    }}
                    style={sbtn(true, { width: "100%", marginTop: 8, padding: "11px 0", justifyContent: "center", fontSize: 14 })}
                  >
                    このデッキにする
                  </button>
                </Sheet>
              );
            })()}
            {/* デッキを選び直す */}
            {deckPick && deckChoices && (
              <Sheet P={P} onClose={() => setDeckPick(false)} z={52}>
                <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                  <b style={{ flex: 1 }}>使うデッキを選ぶ</b>
                  <button onClick={() => setDeckPick(false)} style={sbtn(false)}>
                    閉じる
                  </button>
                </div>
                {deckChoices.map((d) => {
                  const ok = d.main >= 10;
                  return (
                    <div key={d.id} style={{ display: "flex", gap: 6, alignItems: "stretch", marginBottom: 6 }}>
                    <button
                      disabled={!ok}
                      onClick={() => {
                        onPickDeck(d.id);
                        setDeckPick(false);
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: `${d.id === deckId ? 2 : 1}px solid ${d.id === deckId ? P.accent : P.line}`, background: P.card, color: P.text, textAlign: "left", fontFamily: "inherit", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.45 }}
                    >
                      <div style={{ display: "flex", gap: 2 }}>
                        {d.preview.map((x) => (
                          <CardImage key={x.n} card={cardDb ? findCard(cardDb, x.n) : null} name={x.n} width={28} />
                        ))}
                      </div>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ display: "block", fontSize: 13.5 }}>{d.name}</b>
                        <span style={{ fontSize: 11, color: P.sub }}>
                          {d.total}枚{ok ? "" : "（メインデッキが10枚未満なので使えません）"}
                          {d.id === deckId ? "・使用中" : ""}
                        </span>
                      </span>
                    </button>
                    {onEditDeck && (
                      <button
                        onClick={() => {
                          setDeckPick(false);
                          onEditDeck(d.id);
                        }}
                        style={sbtn(false, { borderRadius: 10 })}
                      >
                        編集
                      </button>
                    )}
                    </div>
                  );
                })}
              </Sheet>
            )}
          </div>
        );
      })()}
      {/* CPU対戦（実験）：CPUのデッキの中を見る・直す（直したデッキは「CPU用に直したデッキ」として覚える。元のデッキは変えない） */}
      {cpuEdit && (
        <DeckEditorScreen
          styles={deckStyles || {}}
          z={300}
          title="CPUのデッキ"
          initial={{ name: cpuEdit.name, cards: cpuEdit.cards, format: "advance" }}
          isNew={false}
          onClose={() => setCpuEdit(null)}
          onSave={({ name, cards }) => {
            const v = { name: (name || "").trim() || "CPUのデッキ", cards: (cards || []).map((x) => ({ n: x.n, q: x.q })) };
            if (v.cards.length) {
              setCpuCustom(v);
              setCpuDeck("custom");
              try {
                localStorage.setItem("dmlog_cpu_deck", JSON.stringify(v));
              } catch {
                /* 覚えられなくても今回は使える */
              }
            }
            setCpuEdit(null);
          }}
        />
      )}
      {/* 担当 お手本：CPUの画面（お手本中）の帯・「どうして？」・ターンの終わりのまとめ（自分の画面は、上のバーの「お手本中」と、はじめた時の知らせ） */}
      {cpuMode && demoShow && <DemoBanner onStop={demoStop} />}
      {cpuMode && demoQ && <DemoAsk key={demoQ.id} d={demoQ} opts={demoOpts()} onDone={(how) => { if (how === "later") demoRef.current.pend.push(demoQ.id); setDemoQ(null); }} />}
      {cpuMode && !demoQ && demoSum && <DemoSummary ids={demoSum} opts={demoOpts()} onClose={() => setDemoSum(null)} onStop={() => { setDemoSum(null); demoStop(); }} />}
      {/* CPU対戦（実験）：CPUの画面を見えないところで開く */}
      {cpuJob && vs && String(vs.room).startsWith("cpu-") && (
        <iframe title="CPU" aria-hidden={!(demoOn && demoShowP)} tabIndex={-1} src={`/?cpu=1&cpupid=cpu${cpuJob}`} style={demoOn && demoShowP ? { position: "fixed", left: 0, top: 0, width: "100vw", height: "100dvh", border: 0, opacity: 1, zIndex: 5000, background: "#fff" } : { position: "fixed", left: -5000, top: 0, width: 390, height: 844, border: 0, opacity: 0, pointerEvents: "none" }} />
      )}
      {/* CPUと対戦（はじめる前）：うしろに一人回しの盤面を見せず、無地の背景にする（閉じても盤面は出さない） */}
      {cpuStart && !vs && !cpuMode && labOn() && (
        <div style={{ position: "fixed", inset: 0, zIndex: 39, background: `radial-gradient(ellipse at 50% 18%, ${P.card} 0%, ${P.bg} 70%)`, color: P.text, display: "flex", flexDirection: "column", alignItems: "center", padding: "calc(env(safe-area-inset-top, 0px) + 12px) 16px 24px", boxSizing: "border-box" }}>
          <div style={{ width: "100%", maxWidth: 520, display: "flex", alignItems: "center", gap: 8 }}>
            {onExit ? (
              <button onClick={onExit} style={sbtn(false)}>
                もどる
              </button>
            ) : (
              <span style={{ width: 60 }} />
            )}
            <b style={{ flex: 1, textAlign: "center", fontSize: 17, letterSpacing: ".1em" }}>CPUと対戦</b>
            <span style={{ width: 80, display: "flex", justifyContent: "flex-end" }}>
              <CpuChatButton compact onOpen={() => setChatOpen(true)} style={sbtn(false)} />
            </span>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, textAlign: "center", maxWidth: 340 }}>
            <div style={{ fontSize: 13, color: P.sub, lineHeight: 1.7 }}>CPU（まねする記録）を選ぶと、対戦の待合画面に進みます。使うデッキは待合画面で選べます。</div>
            {!vsOpen && (
              <button onClick={() => setVsOpen(true)} style={sbtn(true, { padding: "12px 22px", fontSize: 15, borderRadius: 12 })}>
                対戦の準備をする
              </button>
            )}
          </div>
        </div>
      )}
      {/* 対戦：合言葉を入れて部屋に入る */}
      {vsOpen && (
        <Sheet P={P} onClose={() => setVsOpen(false)} z={40} max="80vh" full={!!(cpuStart && !vs)}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 6, gap: 8 }}>
            {cpuStart && !vs && (
              <button onClick={onExit || (() => setVsOpen(false))} style={sbtn(false)}>
                もどる
              </button>
            )}
            <b style={{ flex: 1, ...(cpuStart && !vs ? { textAlign: "center", fontSize: 17 } : {}) }}>{cpuStart && !vs ? "CPUと対戦" : "対戦"}</b>
            {cpuStart && !vs ? (
              <CpuChatButton compact onOpen={() => setChatOpen(true)} style={sbtn(false)} />
            ) : (
              <button onClick={() => setVsOpen(false)} style={sbtn(false)}>
                閉じる
              </button>
            )}
          </div>
          {!vs ? (
            <>
              {!cpuStart && (<>
              <div style={{ fontSize: 12.5, lineHeight: 1.6 }}>相手と同じ合言葉を入れると、同じ部屋に入って対戦できます。2人そろうと先攻・後攻をランダムに決めて始まります。</div>
              <input
                value={vsPass}
                onChange={(e) => setVsPass(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !vsBusy && vsEnter()}
                placeholder="合言葉（4文字以上）"
                aria-label="合言葉"
                style={{ width: "100%", boxSizing: "border-box", marginTop: 8, padding: "9px 10px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 15, fontFamily: "inherit" }}
              />
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                <button onClick={vsEnter} disabled={!!vsBusy} style={sbtn(true, vsBusy ? { opacity: 0.5 } : {})}>
                  {vsBusy || "部屋に入る"}
                </button>
              </div>
              </>)}
              {vsErr && <div style={{ fontSize: 12, color: P.accent, marginTop: 6 }}>{vsErr}</div>}
              {labOn() &&
                !cpuMode &&
                (() => {
                  // CPU対戦（実験・自分だけ）：対戦で覚えた相手のプレーをまねするCPUと戦う
                  void cpuRev;
                  const { profs, cur, deckCardsSel } = cpuSel();
                  const keys = Object.keys(profs).sort((a, b) => (b === ALL_ME) - (a === ALL_ME) || (profs[b].at || 0) - (profs[a].at || 0));
                  const start = cpuGo;
                  const sec = { marginTop: 10, padding: "10px 12px", borderRadius: 12, border: `1px solid ${P.line}`, background: P.card };
                  const head = (n, t) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ width: 22, height: 22, borderRadius: 11, background: P.accent, color: "#fff", fontSize: 12, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
                      <b style={{ fontSize: 14 }}>{t}</b>
                    </div>
                  );
                  const lab = { width: 72, flexShrink: 0, fontSize: 12.5, fontWeight: 700, color: P.sub };
                  return (
                    <div>
                      <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6 }}>
                        この端末だけの実験機能です。CPUは、記録したあなたのプレーをまねして動きます。
                      </div>
                      <details style={{ marginTop: 4, fontSize: 11.5, color: P.sub }}>
                        <summary style={{ cursor: "pointer", color: P.accent, fontWeight: 700 }}>CPUのしくみ</summary>
                        <div style={{ lineHeight: 1.6, marginTop: 4 }}>CPUは、覚えたプレー（マナに置くカード・使うカードとターン・1ターンの動きの順番・攻撃のタイミング・効果の処理順や選び方）をまねして動きます。デッキは名前ではなく採用しているカードで見分けます（自分は「自分：《よく入っているカード》型」、相手は見えたカードから「相手：〜型」。似たデッキは同じ記録にまとめます）。対戦中は上の「チャット」から、CPUの質問に答えたり、動き方を教えたりできます。</div>
                      </details>

                      <div style={sec}>
                        {head(1, "CPUを選ぶ（まねする記録）")}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 230, overflowY: "auto" }}>
                          {[{ k: "", p: null }, ...keys.map((k) => ({ k, p: profs[k] }))].map(({ k, p }) => {
                          const on = cpuProf === k;
                          const L = levelOf(p);
                          return (
                            <button
                              key={k || "-"}
                              onClick={() => setCpuProf(k)}
                              style={{ textAlign: "left", padding: "8px 10px", borderRadius: 10, border: `2px solid ${on ? P.accent : P.line}`, background: on ? P.card : P.bg, color: P.text, fontFamily: "inherit", cursor: "pointer" }}
                            >
                              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ flexShrink: 0, minWidth: 46, padding: "2px 6px", borderRadius: 8, background: p ? P.accent : P.line, color: p ? "#fff" : P.sub, fontSize: 12, fontWeight: 800, textAlign: "center" }}>{p ? `Lv.${L.lv}` : "—"}</span>
                                <span style={{ flex: 1, minWidth: 0 }}>
                                  <b style={{ display: "block", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p ? k : "まねしない（ふつうのCPU）"}</b>
                                  {p && (
                                    <span style={{ display: "block", fontSize: 10.5, color: P.sub }}>
                                      {L.title}・{p.games}戦・経験値 {L.xp}
                                      {p.dn ? `・デッキ名「${p.dn}」` : ""}
                                    </span>
                                  )}
                                </span>
                              </span>
                              {p && (
                                <span style={{ display: "block", height: 5, marginTop: 5, borderRadius: 3, background: P.line, overflow: "hidden" }}>
                                  <span style={{ display: "block", height: "100%", width: `${Math.min(100, Math.round((100 * L.cur) / Math.max(1, L.next)))}%`, background: P.accent }} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                        </div>
                        {/* 育てているCPUだけを書き出す・読み込む（ほかの端末に移す・保存しておく） */}
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                          <button
                            onClick={async () => {
                              const one = !!cur && window.confirm(`「${cpuProf}」の記録だけを書き出しますか？\n（キャンセルを押すと、すべての記録・CPU用のデッキ・チャットを書き出します）`);
                              const data = exportCpuData(one ? [cpuProf] : null);
                              const n = Object.keys(data.prof).length;
                              if (!n) return flash("書き出すCPUの記録がありません");
                              const d = new Date().toISOString().slice(0, 10);
                              const name = `dmlog-cpu-${d}.json`;
                              const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
                              const file = new File([blob], name, { type: "application/json" });
                              if (navigator.canShare && navigator.canShare({ files: [file] })) {
                                try {
                                  await navigator.share({ files: [file], title: "DmLog CPUのデータ" });
                                  return flash(`CPUの記録${n}件を書き出しました`, 3500);
                                } catch (e) {
                                  if (e && e.name === "AbortError") return;
                                }
                              }
                              const a = document.createElement("a");
                              a.href = URL.createObjectURL(blob);
                              a.download = name;
                              a.click();
                              setTimeout(() => URL.revokeObjectURL(a.href), 10000);
                              flash(`CPUの記録${n}件を書き出しました（${name}）`, 3500);
                            }}
                            style={sbtn(false, { padding: "6px 10px" })}
                          >
                            CPUを書き出す
                          </button>
                          <label style={{ ...sbtn(false, { padding: "6px 10px" }), cursor: "pointer", display: "inline-flex", alignItems: "center" }}>
                            CPUを読み込む
                            <input
                              type="file"
                              accept=".json,application/json"
                              aria-label="CPUのデータを読み込む"
                              style={{ display: "none" }}
                              onChange={async (e) => {
                                const f = e.target.files && e.target.files[0];
                                e.target.value = "";
                                if (!f) return;
                                let r = null;
                                try {
                                  r = importCpuData(JSON.parse(await f.text()));
                                } catch {
                                  r = null;
                                }
                                if (!r) return flash("CPUのデータとして読めませんでした（DmLogで書き出したファイルを選んでください）", 4500);
                                if (r.deck) {
                                  try {
                                    const v = JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null");
                                    if (v) setCpuCustom(v);
                                  } catch {
                                    // ignore
                                  }
                                }
                                setCpuRev((n) => n + 1);
                                flash(`CPUをまとめました（どちらも残す）：新しい記録${r.added}件・プレーを足した記録${r.merged}件${r.games ? `（+${r.games}戦）` : ""}${r.same ? `・もう入っていた記録${r.same}件` : ""}${r.deck ? "・CPU用のデッキ" : ""}${r.deckKept ? "・CPU用のデッキはこの端末のまま" : ""}${r.chat ? `・チャット${r.chat}件` : ""}`, 6000);
                              }}
                            />
                          </label>
                        </div>
                        {cur && (
                          <details style={{ marginTop: 8 }}>
                            <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 700, color: P.accent }}>
                              成長度を見る（Lv.{levelOf(cur).lv}・次のレベルまで {Math.max(0, levelOf(cur).next - levelOf(cur).cur)}）
                            </summary>
                            <div style={{ marginTop: 6 }}>
                          {cpuSkills(cur).map((sk) => (
                            <div key={sk.k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, marginTop: 3 }}>
                              <span style={{ width: 128, flexShrink: 0, color: P.sub }}>{sk.label}</span>
                              <span style={{ flex: 1, height: 6, borderRadius: 3, background: P.line, overflow: "hidden" }}>
                                <span style={{ display: "block", height: "100%", width: `${sk.v}%`, background: sk.v >= 80 ? "#3f8f55" : P.accent }} />
                              </span>
                              <span style={{ width: 30, textAlign: "right" }}>{sk.v}%</span>
                            </div>
                          ))}
                          <div style={{ fontSize: 10.5, color: P.sub, marginTop: 6, lineHeight: 1.5 }}>{cpuSummary(cur)}</div>
                          {(() => {
                            const deckCards = deckCardsSel.map((x) => [x.n, x.q]);
                            const mx = ((buildCpuProfile(cpuProf, deckCards) || {}).mixed || []).sort((a, b) => b.w - a.w);
                            const all = mx.some((m) => m.name === ALL_ME);
                            const sim = mx.filter((m) => m.name !== ALL_ME);
                            return (
                              <>
                                {(all || cpuProf === ALL_ME) && <div style={{ fontSize: 10.5, color: P.sub, marginTop: 4, lineHeight: 1.5 }}>動きのくせ（攻撃のタイミング・順番・ブロック・効果の処理順）は、すべての対戦の自分のプレー（{(profs[ALL_ME] || {}).games || 0}戦）から覚えています。</div>}
                                {sim.length > 0 && <div style={{ fontSize: 10.5, color: P.sub, marginTop: 4, lineHeight: 1.5 }}>カードの選び方は、似ているデッキの記録も使います：{sim.slice(0, 4).map((m) => `${m.name}（${m.w}%）`).join("・")}</div>}
                              </>
                            );
                          })()}
                          {cur.vs && Object.keys(cur.vs).length > 0 && <div style={{ fontSize: 10.5, color: P.sub, marginTop: 4, lineHeight: 1.5 }}>相手のデッキ別の動き：{Object.keys(cur.vs).slice(0, 5).join("・")}</div>}
                            </div>
                            {cur && !cur.dl && <div style={{ fontSize: 11, color: P.sub, marginTop: 6 }}>デッキリストはまだ記録がありません（自分のデッキは3ターン以上回すと、相手のデッキは対戦の記録画面で見せ合うと覚えます）。</div>}
                            <div style={{ marginTop: 8 }}>
                              {cur && (
                          <button
                            onClick={() => {
                              if (!window.confirm(`「${cpuProf}」の記録を消しますか？`)) return;
                              deleteProfile(cpuProf);
                              setCpuProf("");
                              setCpuRev((n) => n + 1);
                            }}
                            style={sbtn(false)}
                          >
                            この記録を消す
                          </button>
                        )}
                            </div>
                          </details>
                        )}
                      </div>

                      <div style={{ position: "sticky", bottom: -1, marginTop: 10, paddingTop: 8, paddingBottom: 6, background: P.bg }}>
                        <button onClick={start} disabled={!!vsBusy} style={sbtn(true, { width: "100%", padding: "13px 0", fontSize: 16, borderRadius: 12, justifyContent: "center", textAlign: "center" })}>
                          このCPUと対戦する
                        </button>
                      </div>
                    </div>
                  );
                })()}
              {!cpuStart && <div style={{ fontSize: 11, color: P.sub, marginTop: 10, lineHeight: 1.6 }}>
                相手に見えるのは、バトルゾーン・マナ・墓地・シールドの枚数・手札と山札の枚数・最近の操作だけです（手札の中身や山札の並びは送りません）。合言葉はそのまま送らず、暗号化した値を部屋の番号にします。部屋は12時間で消えます。
              </div>}
            </>
          ) : (
            <>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                {oppSnap ? "相手とつながっています。" : vs.first ? "相手の画面を読み込んでいます…" : "相手を待っています。同じ合言葉を入れてもらってください。"}
                {vs.first && <div>あなたは{vs.first === vs.seat ? "先攻" : "後攻"}です。</div>}
              </div>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6, lineHeight: 1.6 }}>
                ・自分のターンが終わったら「ターン終了」。相手に自分のターンが来たことが届きます。
                <br />・クリーチャーで攻撃すると、相手の画面でブロックするか、攻撃を受けるか（シールドのブレイク）を選びます。
                <br />・相手のカードへの効果（破壊・手札に戻すなど）は、相手の画面に依頼として届きます。相手が手で処理します。
                <br />・バトルの勝ち負けは自動では決めません。お互いに確かめてカードを動かしてください。
                <br />・とどめの攻撃が通る・山札がなくなる・投了で勝ち負けが決まり、結果を対戦記録に追加できます。
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                {vsPhase === "game" && !vsResult && (
                  <button
                    onClick={() => {
                      setVsOpen(false);
                      vsResign();
                    }}
                    style={sbtn(false)}
                  >
                    投了する
                  </button>
                )}
                <button onClick={vsLeave} style={sbtn(false)}>
                  部屋を出る
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}

      {/* 対戦：攻撃する相手のクリーチャーを選ぶ */}
      {/* 対戦：相手が山札から公開した（表向きにした）カードを確認する */}
      {/* 下の処理パネル（処理中の効果・攻撃・ブロック・相手からの依頼など）があるあいだは出さない：知らせるだけの画面が上にかぶさって、 */}
      {/* 効果の「する／しない」などが押せず止まらないように（相手のターンに《アリス・ルピア》で公開したとき、《アドミラル・アレグル》の任意のドローが押せなかった）。パネルが空いたら出す */}
      {vs && oppSnap && oppSnap.rv && oppSnap.rv.k !== rvSeen && !dockAny && (oppSnap.lk || oppSnap.rv.names || []).length > 0 && (
        <Sheet peek P={P} onClose={() => setRvSeen(oppSnap.rv.k)} z={45}>
          <b>相手{oppSnap.rv.by ? `の《${oppSnap.rv.by}》` : ""}が山札から公開したカード</b>
          <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>{oppSnap.lk ? "相手はまだ戻していません。" : "相手はもう山札に戻しました。"}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8, maxHeight: 280, overflowY: "auto" }}>
            {(oppSnap.lk || oppSnap.rv.names).map((n, i) => {
              const c = n && cardDb ? findCard(cardDb, n) : null;
              return <div key={i}>{c ? <CardImage card={c} name={n} width={52} onClick={() => onZoom({ c, n })} /> : <CardBack w={52} />}</div>;
            })}
          </div>
          <button onClick={() => setRvSeen(oppSnap.rv.k)} style={{ ...sbtn(true), marginTop: 10 }}>
            確認した
          </button>
        </Sheet>
      )}
      {/* 担当 qa5：ゾロ・ア・スタートで相手の超次元ゾーンに置いたクリーチャーを出す順番（公式Q&A 2026.6.12：持ち主ではなく、ゾロ・ア・スタートの持ち主が決める） */}
      {vs && oppSnap && Array.isArray(oppSnap.zb) && oppSnap.zb.length > 1 && zoroPick.k !== `done:${oppSnap.zb.join("|")}` && !dockAny && (
        <div data-qa5zoro style={{ position: "fixed", left: 8, right: 8, bottom: 84, zIndex: 35, background: P.card || "#fff", border: `1px solid ${P.accent}`, borderRadius: 10, padding: "8px 10px", fontSize: 12, boxShadow: "0 2px 10px rgba(0,0,0,.2)" }}>
          <div>
            相手が次のターンのはじめに出すクリーチャーの順番を決められます（《「業流」の頂 ゾロ・ア・スタート》）。出す順にタップ：
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {oppSnap.zb.map((n, i) => {
              const k = oppSnap.zb.join("|");
              const ord = zoroPick.k === k ? zoroPick.ord : [];
              const at = ord.indexOf(i);
              return (
                <button
                  key={i}
                  disabled={at >= 0}
                  onClick={() => {
                    const nx = [...ord, i];
                    if (nx.length >= oppSnap.zb.length) {
                      vsSend({ t: "zoroOrd", names: nx.map((j) => oppSnap.zb[j]) });
                      change(`《「業流」の頂 ゾロ・ア・スタート》：相手が出す順番を${nx.map((j) => `《${oppSnap.zb[j]}》`).join("→")}に決めた`, () => {});
                      setZoroPick({ k: `done:${k}`, ord: [] });
                    } else setZoroPick({ k, ord: nx });
                  }}
                  style={sbtn(at >= 0, { padding: "4px 8px" })}
                >
                  {at >= 0 ? `${at + 1}. ` : ""}
                  {n}
                </button>
              );
            })}
            <button onClick={() => setZoroPick({ k: `done:${oppSnap.zb.join("|")}`, ord: [] })} style={sbtn(false, { padding: "4px 8px" })}>
              置いた順でいい
            </button>
          </div>
        </div>
      )}
      {vsPick && oppSnap && st.cards[vsPick.id] && (
        <Sheet peek P={P} onClose={() => setVsPick(null)} z={40}>
          <b>《{st.cards[vsPick.id].n}》で攻撃する相手のクリーチャー</b>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            {oppSnap.battle.map((b, i) => {
              const c = b.n && cardDb ? findCard(cardDb, b.n) : null;
              const ok = atkTargetOk(vsPick.id, b, b.n ? oppCard(b.n) : null) && (!vsPick.only || vsPick.only.includes(i));
              return (
                <div
                  key={i}
                  onClick={() => {
                    if (!ok) return flash(b.nc || (c && !isCreature(c)) ? "クリーチャーではないので攻撃できません" : b.na ? "ジャストダイバーなので攻撃されません" : vsPick.only ? "攻撃誘導のクリーチャーを攻撃します" : "このクリーチャーは攻撃できません（アンタップしています）", 3000);
                    const id = vsPick.id;
                    setVsPick(null);
                    attack(id, "creature", i);
                  }}
                  style={{ cursor: ok ? "pointer" : "default", textAlign: "center", fontSize: 10.5, width: 60, opacity: ok ? 1 : 0.4 }}
                >
                  <div style={{ transform: b.tap ? "rotate(90deg)" : "none" }}>{c ? <WideCard card={c} name={b.n} width={52} /> : <CardBack w={52} />}</div>
                  <div style={{ marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.na ? "（JD・攻撃されない）" : b.tap ? "（タップ）" : "（アンタップ）"}</div>
                </div>
              );
            })}
          </div>
          <button onClick={() => setVsPick(null)} style={{ ...sbtn(false), marginTop: 10 }}>
            キャンセル
          </button>
        </Sheet>
      )}

      {/* 対戦：相手のクリーチャーの下のカード（公開情報） */}
      {listView && (
        <Sheet P={P} onClose={() => setListView(false)} z={60}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
            <b style={{ flex: 1 }}>デッキリスト（お互い）</b>
            <button onClick={() => setListView(false)} style={sbtn(false)}>閉じる</button>
          </div>
          {[
            { who: "あなた", name: deckName || "デッキ", list: (rows || []).map((x) => [x.n, x.q, cardZone(x.c) === "main" ? 1 : 0]), mine: true },
            { who: "相手", name: (oppSnap && oppSnap.dn) || "デッキ", list: oppSnap && Array.isArray(oppSnap.dl) ? oppSnap.dl : null },
          ].map((d) => (
            <div key={d.who} style={{ marginTop: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: d.mine ? P.accent : P.sub }}>
                {d.who}：{d.name}
                {d.list ? `（メイン${d.list.filter((x) => x[2]).reduce((n, x) => n + x[1], 0)}枚）` : ""}
              </div>
              {!d.list ? (
                <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>相手のリストはまだ届いていません</div>
              ) : (
                [[1, "メインデッキ"], [0, "超次元・GR・その他"]].map(([m, lab]) => {
                  const items = d.list.filter((x) => !!x[2] === !!m);
                  if (!items.length) return null;
                  return (
                    <div key={m}>
                      <div style={{ fontSize: 11, color: P.sub, margin: "6px 0 2px" }}>{lab}</div>
                      {items.map(([n, q]) => {
                        const cd = d.mine ? (rows.find((x) => x.n === n) || {}).c : oppCard(n);
                        return (
                          <div key={n} style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 0", fontSize: 12.5 }}>
                            {cd ? <CardImage card={cd} name={n} width={26} /> : <span style={{ width: 26 }} />}
                            <span style={{ flex: 1, minWidth: 0 }}>{n}</span>
                            <b>×{q}</b>
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </Sheet>
      )}

      {oppUnder && (
        <Sheet P={P} onClose={() => setOppUnder(null)} z={30}>
          <b>相手の《{oppUnder.n}》の下のカード（{oppUnder.un.length}枚）</b>
          {oppUnder.un.map((n, i) => {
            const c = oppCard(n);
            const txt = c ? cleanText(c.e || "").split("\n").map((l) => l.trim()).filter(Boolean) : [];
            return (
              <div key={i} style={{ display: "flex", gap: 8, padding: "7px 0", borderTop: i ? `1px solid ${P.line}` : "none", marginTop: i ? 0 : 8 }}>
                {c ? <CardImage card={c} name={n} width={64} onClick={() => onZoom({ c, n })} /> : <CardBack w={64} />}
                <div style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{i + 1}. {n || "裏向きのカード"}</div>
                  {c && <div style={{ color: P.sub, fontSize: 11 }}>{[c.t, (c.c || []).join("/"), c.k != null ? `コスト${c.k}` : "", c.p ? `パワー${c.p}` : ""].filter(Boolean).join("　")}</div>}
                  {txt.length > 0 && <div style={{ marginTop: 3, lineHeight: 1.45, whiteSpace: "pre-wrap", maxHeight: 120, overflowY: "auto" }}>{txt.join("\n")}</div>}
                </div>
              </div>
            );
          })}
          <button onClick={() => setOppUnder(null)} style={{ ...sbtn(false), marginTop: 10 }}>閉じる</button>
        </Sheet>
      )}

      {/* 無操作の警告 */}
      {vs && idleLeft != null && (
        <Sheet P={P} onClose={() => {}} z={60}>
          <div style={{ fontWeight: 700 }}>しばらく操作がありません</div>
          <div style={{ fontSize: 12.5, margin: "6px 0" }}>
            このままだと、あと <b>{idleLeft}</b> 秒でこの対戦を終了し、ルームを解散します。
          </div>
          <button onClick={idleContinue} style={sbtn(true)}>
            続ける
          </button>
        </Sheet>
      )}
      {/* 逆転撃のコストを払う（次の自分のターンのはじめ） */}
      {gyakuPay && (
        <Sheet peek P={P} onClose={() => {}} z={45}>
          <div style={{ fontWeight: 700 }}>逆転撃のコストを支払います</div>
          <div style={{ fontSize: 12, margin: "4px 0" }}>
            {gyakuPay.map((g, i) => (
              <div key={i}>
                《{g.name}》：{g.civs.join("/")}({g.n})
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: P.sub }}>アンタップしているマナを、文明ごとに1枚以上含めて自動でタップします。払えないと、ゲームに負けます。</div>
          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
            <button
              onClick={() => {
                const s0 = live.current;
                const used = new Set();
                for (const g of gyakuPay) {
                  const free = s0.z.mana.filter((m) => !s0.cards[m].tap && !used.has(m));
                  const chosen = [];
                  for (const v of g.civs) {
                    const c = free.find((m) => !chosen.includes(m) && mCivs(s0, m).includes(v));
                    if (c) chosen.push(c);
                  }
                  if (chosen.length < g.civs.length || free.length < g.n) return flash("マナが足りないので、払えません", 4000);
                  free.filter((m) => !chosen.includes(m)).slice(0, g.n - chosen.length).forEach((m) => chosen.push(m));
                  chosen.slice(0, Math.max(g.n, chosen.length)).forEach((m) => used.add(m));
                }
                change(`逆転撃のコストを支払う（マナ${used.size}枚をタップ）`, (s) => used.forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true })));
                setGyakuPay(null);
              }}
              style={sbtn(true)}
            >
              支払う
            </button>
            <button
              onClick={() => {
                change("逆転撃のコストを支払えなかった（ゲームに負ける）", (s) => (s.lose = true));
                setGyakuPay(null);
                if (vs) {
                  vsSend({ t: "end", reason: "resign" });
                  vsFinish(false, "resign");
                }
              }}
              style={sbtn(false)}
            >
              払えない（負け）
            </button>
          </div>
        </Sheet>
      )}
      {/* 超次元ゾーンのドラグハート・サイキックを、どちらの面で出すか（手で動かすとき） */}
      {faceAsk &&
        (() => {
          const ids = faceAsk.ids.filter((id) => st.cards[id] && zoneOf(st, id) === "hyper");
          const go = (back) => {
            const f = faceAsk;
            setFaceAsk(null);
            f.go(back);
          };
          if (!ids.length) return null;
          return (
            <Sheet peek P={P} onClose={() => setFaceAsk(null)} z={40}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>どちらの面で出しますか</div>
              <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>ふつうは表の面（ウエポン・フォートレス・覚醒前）で出します。効果に「龍解した状態で」などとあるときや、盤面を直すときは裏の面で出せます（裏の面で出したウエポンは装備しません）。</div>
              {ids.map((id) => {
                const fc = st.cards[id];
                const bk = hyperBack(fc.c);
                const isB = faceAsk.back.includes(id);
                const pickF = (b) => (ids.length === 1 ? go(b ? [id] : []) : setFaceAsk({ ...faceAsk, back: b ? [...faceAsk.back.filter((y) => y !== id), id] : faceAsk.back.filter((y) => y !== id) }));
                return (
                  <div key={id} style={{ display: "flex", gap: 10, marginBottom: 10, justifyContent: "center" }}>
                    {[
                      [false, fc.c, fc.n, "表の面で出す"],
                      [true, bk, bk.n, `《${bk.n}》で出す`],
                    ].map(([b, c, n, lb]) => (
                      <div key={lb} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 130 }}>
                        <div onClick={() => pickF(b)} style={{ cursor: "pointer", outline: ids.length > 1 && isB === b ? `3px solid ${P.accent}` : "none", outlineOffset: 1, borderRadius: 4 }}>
                          <CardImage card={c} name={n} width={96} />
                        </div>
                        <div style={{ fontSize: 10.5, color: P.sub, textAlign: "center" }}>{(c && c.t) || ""}{c && c.k != null ? `・コスト${c.k}` : ""}</div>
                        <button onClick={() => pickF(b)} style={sbtn(ids.length === 1 ? !b : isB === b, { fontSize: 11.5, padding: "6px 8px" })}>
                          {lb}
                        </button>
                        {!b && <span style={{ fontSize: 10, color: P.sub }}>（通常）</span>}
                      </div>
                    ))}
                  </div>
                );
              })}
              {ids.length > 1 && (
                <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                  <button onClick={() => go(faceAsk.back)} style={sbtn(true)}>
                    決定
                  </button>
                </div>
              )}
            </Sheet>
          );
        })()}
      {/* 進化元を選ぶ */}
      {evo &&
        st.cards[evo.id] &&
        (() => {
          const { id, info, chosen } = evo;
          const pool = (info.top ? st.z.deck.slice(0, info.top) : st.z[info.from]).filter((x) => x !== id && (info.from !== "battle" || evoHost(st.cards[x].c))); // 担当 a14：info.top（Mデッキ進化）
          const okIds = pool.filter((x) => evoMatch(info, st.cards[x].c));
          const list = [...okIds, ...pool.filter((x) => !okIds.includes(x))];
          const enough = info.many ? chosen.length >= 1 : chosen.length === info.n;
          const go = (ids) => {
            const e = evo;
            setEvo(null);
            if (e.kind === "move") return move(e.id, e.to, { ...e.o, evo: ids });
            if (e.kind === "fx") {
              // 効果で出すとき：選んだ進化元を覚えて、同じ手順をもう一度実行する
              const cur = fxRef.current;
              const f2 = { ...cur, evo: ids, evoDone: true };
              fxRef.current = f2;
              setFx(f2);
              return fxDoRef.current && fxDoRef.current(f2.steps[f2.i].k === "pick" ? [e.id] : [], undefined, f2);
            }
            if (e.kind === "usecost" && e.er.a14) {
              // 担当 a14：進化して出すときだけ軽くなる（NEO進化として召喚する場合・このクリーチャーから進化する）（src/fx/a14.js の evoCostA14）
              const base = costOf(live.current.cards[e.id].c) || 0;
              const red = ids.length ? evoCostA14(live.current.cards[e.id].c, ids.map((x) => live.current.cards[x].c)) : 0;
              return useCard(e.id, e.to, e.mode, { ...(e.alt || {}), evoDone: true, evo: ids, ...(red ? { cost: Math.max(Math.min(1, base), base - red), label: e.alt && e.alt.label ? e.alt.label : "進化して軽減" } : {}) });
            }
            if (e.kind === "usecost") {
              // 進化元（とその下のカード）の枚数ぶん、コストを下げてから使う
              const base = costOf(live.current.cards[e.id].c) || 0;
              if (e.er.soul) {
                const cs = ids.map((x) => costOf(live.current.cards[x].c) || 0);
                const red = e.er.soul === "sum" ? cs.reduce((a, b) => a + b, 0) : Math.max(0, ...cs);
                return useCard(e.id, e.to, e.mode, { ...(e.alt || {}), evoDone: true, evo: ids, cost: Math.max(1, base - red), label: e.alt && e.alt.label ? e.alt.label : "ソウルシフト" });
              }
              const cnt = ids.reduce((n, x) => n + 1 + (live.current.cards[x].under || []).length, 0);
              return useCard(e.id, e.to, e.mode, { ...(e.alt || {}), evoDone: true, evo: ids, cost: Math.max(Math.min(e.er.min, base), base - e.er.per * cnt), label: e.alt && e.alt.label ? e.alt.label : "進化元の数で軽減" });
            }
            doUse(e.id, e.to, e.mode, e.mana, { ...(e.alt || {}), evoDone: true, evo: ids });
            // 担当 a14：Mデッキ進化で表向きにした残りは墓地へ
            const rest = e.alt && e.alt.a14rest ? e.alt.a14rest.filter((x) => !ids.includes(x)) : [];
            if (rest.length) change(`Mデッキ進化：表向きにした残り${rest.map((x) => `《${live.current.cards[x].n}》`).join("")}を墓地へ`, (s) => rest.forEach((x) => s.z.deck.includes(x) && place(s, x, "grave")));
          };
          return (
            <Sheet peek P={P} onClose={() => setEvo(null)} z={40}>
              <div style={{ fontWeight: 700 }}>
                《{st.cards[id].n}》：{info.name}
              </div>
              <div style={{ fontSize: 12, marginTop: 2 }}>
                {ZN[info.from]}の{info.cond || "クリーチャー"}を{info.many ? "1体以上" : `${info.n}体`}選んで、その上に重ねて出す{info.opt ? "（重ねなくても出せる）" : ""}
              </div>
              {evoLineA14(st.cards[id].c) && <div style={{ fontSize: 10.5, color: P.sub, marginTop: 2 }}>カードの書き方：{evoLineA14(st.cards[id].c)}</div>}
              <div style={{ fontSize: 11, color: P.sub, margin: "2px 0 6px" }}>条件に合うカードを先に、合わないカードは暗く表示しています。{info.alts.some((f) => f.loose) ? "条件を一部読み取れないので、手で確認してください。" : ""}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {list.map((x) => {
                  const on = chosen.includes(x);
                  const ok = okIds.includes(x);
                  const full = !info.many && chosen.length >= info.n && !on;
                  return (
                    <div key={x} data-evocand={ok && !on ? 1 : 0} onClick={() => !full && setEvo({ ...evo, chosen: on ? chosen.filter((y) => y !== x) : [...chosen, x] })} style={{ position: "relative", cursor: full ? "default" : "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: on ? 1 : ok ? (full ? 0.5 : 0.9) : 0.35 }}>
                      <CardImage card={st.cards[x].c} name={st.cards[x].n} width={52} />
                      {on && <span style={{ position: "absolute", bottom: 2, right: 2, background: P.accent, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 8, padding: "0 5px" }}>{chosen.indexOf(x) + 1}</span>}
                    </div>
                  );
                })}
                {!list.length && <div style={{ fontSize: 12, color: P.sub }}>{ZN[info.from]}に進化元にできるカードがありません</div>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                <button onClick={() => go(chosen)} disabled={!enough} style={sbtn(enough, enough ? {} : { opacity: 0.45, cursor: "default" })}>
                  進化して出す
                </button>
                {(info.opt || !list.length || evo.kind !== "use") && (
                  <button onClick={() => go([])} style={sbtn(!enough && info.opt)}>
                    {info.opt ? "重ねずに出す（NEOクリーチャーとして）" : "進化元なしで出す"}
                  </button>
                )}
                <button onClick={() => setEvo(null)} style={sbtn(false)}>
                  キャンセル
                </button>
              </div>
            </Sheet>
          );
        })()}

      {/* 代わりのコストで使うか、ふつうに使うか */}
      {altPick && st.cards[altPick.id] && (
        <Sheet peek P={P} onClose={() => setAltPick(null)} z={40}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>《{st.cards[altPick.id].n}》をどう使いますか？</div>
          <div style={{ display: "grid", gap: 6 }}>
            <button
              onClick={() => {
                const { id, battle } = altPick;
                setAltPick(null);
                useAny(id, true, battle);
              }}
              style={{ ...gridBtn(false), display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
            >
              ふつうに使う
              <span style={{ fontSize: 10.5, fontWeight: 400, color: P.sub }}>{zoneOf(st, altPick.id) === "hand" ? `コスト${costOf(st.cards[altPick.id].c) ?? "?"}を支払う` : "コストを支払わずに出す・唱える（効果で使うとき）"}</span>
            </button>
            {altOptions(altPick.id).map((o) => (
              <button
                key={o.key}
                onClick={() => {
                  setAltPick(null);
                  o.run();
                }}
                style={{ ...gridBtn(o.free), display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
              >
                {o.title}
                <span style={{ fontSize: 10.5, fontWeight: 400, color: o.free ? "#fff" : P.sub, opacity: o.free ? 0.9 : 1 }}>{o.note}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setAltPick(null)} style={{ ...sbtn(false), width: "100%", marginTop: 8, justifyContent: "center" }}>
            やめる（使わない）
          </button>
        </Sheet>
      )}

      {/* ツインパクトをどちらで使うか */}
      {useChoice && st.cards[useChoice] && (
        <Sheet peek P={P} onClose={() => setUseChoice(null)} z={40}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>《{st.cards[useChoice].n}》を{bothSpells(st.cards[useChoice].c._sw || st.cards[useChoice].c) ? "どちら側で唱えますか？" : "どちらで使いますか？"}</div>
          {bothSpells(st.cards[useChoice].c._sw || st.cards[useChoice].c) ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {faceNames(st.cards[useChoice].c._sw || st.cards[useChoice].c).map((fn, sd) => (
                <button
                  key={sd}
                  onClick={() => {
                    const id = useChoice;
                    setUseChoice(null);
                    const cur = st.cards[id].c;
                    // 前に下の面で唱えて向きが変わっているときは、元に戻してから選ぶ
                    if (cur._sw) change(`《${st.cards[id].n}》を元の向きに戻す`, (s) => (s.cards[id] = { ...s.cards[id], c: cur._sw }));
                    setTimeout(() => useCard(id, "grave", "spell", sd ? { side: 1 } : undefined), 0);
                  }}
                  style={gridBtn(true)}
                >
                  《{fn}》を唱える
                  <span style={{ display: "block", fontSize: 11, fontWeight: 400, opacity: 0.85 }}>コスト{sd ? ((st.cards[useChoice].c._sw || st.cards[useChoice].c).b[0] || {}).k : (st.cards[useChoice].c._sw || st.cards[useChoice].c).k}</span>
                </button>
              ))}
            </div>
          ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <button
              onClick={() => {
                const id = useChoice;
                setUseChoice(null);
                useCard(id, "battle", "creature");
              }}
              style={gridBtn(true)}
            >
              {(st.cards[useChoice].c.t || "").includes("呪文") ? "上の面を使う" : !/クリーチャー/.test(st.cards[useChoice].c.t || "") && /タマシード/.test(st.cards[useChoice].c.t || "") ? "タマシードとして出す" : "クリーチャーとして召喚" /* 担当 a18：表がタマシードのツインパクト */}
            </button>
            <button
              onClick={() => {
                const id = useChoice;
                setUseChoice(null);
                useCard(id, "grave", "spell");
              }}
              style={gridBtn(true)}
            >
              呪文側を唱える
            </button>
          </div>
          )}
          {/* まちがえて動かした時のために、使わずに閉じるボタンも出す */}
          <button onClick={() => setUseChoice(null)} style={{ ...sbtn(false), width: "100%", marginTop: 8, justifyContent: "center" }}>
            やめる（使わない）
          </button>
        </Sheet>
      )}

      {/* ログ：自分の操作（ここまで戻せる）と、対戦中は相手の操作も時間順に */}
      {showHist && (
        <Sheet P={P} onClose={() => setShowHist(false)} z={trigAsk ? 57 : 40}>{/* S・トリガーの宣言中に開いたログは、宣言パネルより前に出す */}
          {/* ログを開いているあいだのお知らせ（「画像をダウンロードしました」など）は、うしろの画面ではなくここに出す */}
          {msg && (
            <div role="status" style={{ marginBottom: 6, padding: "6px 10px", borderRadius: 8, background: P.accent, color: "#fff", fontSize: 12, fontWeight: 700 }}>
              {msg}
            </div>
          )}
          {/* 狭い画面（CPU対戦・対戦の幅320px）でボタンの字が「すべ／て」と折れないように、入らないボタンは次の行へ */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <b style={{ flex: 1 }}>ログ</b>
            {!cpuMode && !loopMarked && !(vs && vsTurn !== "me") && st.turn > 0 && (
              <button onClick={() => (setShowHist(false), loopMarkStart())} title="自動で見つからないループを手で区切る" style={sbtn(false, { padding: "4px 10px", whiteSpace: "nowrap" })}>
                ここからループ開始
              </button>
            )}
            {vs &&
              [
                ["all", "すべて"],
                ["me", "自分"],
                ["opp", "相手"],
              ].map(([k, l]) => (
                <button key={k} onClick={() => setLogTab(k)} style={sbtn(logTab === k, { padding: "4px 10px", whiteSpace: "nowrap" })}>
                  {l}
                </button>
              ))}
            <button
              onClick={async () => {
                const mine = hist.entries.map((e) => ({ who: vs ? "me" : "", t: e.turn, l: e.label, at: e.at || 0, i: e.i })).filter((e) => !(vs && /^相手の処理：/.test(e.l))); // 担当 hunt4：相手が自分で動かしたカードの行は相手の行と重なるので、合わせたログでは出さない
                if (hist.old && hist.old.length) mine.splice(1, 0, ...hist.old.map((e) => ({ who: vs ? "me" : "", t: e.turn, l: e.label, at: e.at || 0 })).filter((e) => !(vs && /^相手の処理：/.test(e.l)))); // 担当 a21：消した古い操作のログも
                const theirs = vs ? oppLog.filter((e) => !/^相手の処理：/.test(String(e.l))).map((e) => ({ who: "opp", t: e.t, l: String(e.l).replace(/相手/g, "あなた"), at: e.at || 0 })) : [];
                const lines = [...mine.map((e, i) => ({ ...e, i })), ...theirs].sort((x, y) => x.at - y.at || (x.who === y.who ? (x.i || 0) - (y.i || 0) : 0));
                if (!lines.length) return flash("ログがありません");
                let imgs;
                try {
                  imgs = renderLogImages(lines);
                } catch (e) {
                  return flash(`画像を作れませんでした：${e.message}`, 3500);
                }
                const r = await saveImages(imgs);
                const many = imgs.length > 1 ? `（長いので${imgs.length}枚に分けました）` : "";
                if (r === "shared") flash(`共有シートから「画像を保存」を選ぶと写真に入ります${many}`, 4000);
                else if (r === "download") flash(`画像をダウンロードしました${many}`, 4000);
              }}
              style={sbtn(false, { padding: "4px 10px", whiteSpace: "nowrap" })}
            >
              画像で保存
            </button>
            <button onClick={() => setShowHist(false)} style={sbtn(false, { whiteSpace: "nowrap" })}>
              閉じる
            </button>
          </div>
          <div style={{ fontSize: 11, color: P.sub, marginBottom: 6 }}>自分の操作の「ここまで戻す」で、その操作をした直後の盤面に戻ります。戻したあとの操作は「進む」でやり直せます（新しく操作すると消えます）。</div>
          {(() => {
            const mine = hist.entries.map((e, i) => ({ who: "me", i, l: e.label, at: e.at || 0, t: e.turn }));
            if (hist.old && hist.old.length) mine.splice(1, 0, ...hist.old.map((e) => ({ who: "me", i: 0.5, old: 1, l: e.label, at: e.at || 0, t: e.turn }))); // 担当 a21：消した古い操作（戻せない）のログも出す
            // 相手の画面の「相手」はこちらのことなので「あなた」に言いかえる
            const theirs = vs ? oppLog.filter((e) => !/^相手の処理：/.test(String(e.l))).map((e) => ({ who: "opp", i: e.i, l: String(e.l).replace(/相手/g, "あなた"), at: e.at || 0, t: e.t })) : []; // 担当 hunt4：「相手の処理：」はこちらが動かしたカードの写しなので、相手の行には出さない
            const tab = vs ? logTab : "me";
            const list = (tab === "me" ? mine : tab === "opp" ? theirs : [...mine.filter((e) => !/^相手の処理：/.test(e.l)), ...theirs].sort((x, y) => x.at - y.at || (x.who === y.who ? x.i - y.i : 0)));
            let prevHead = null;
            return list.map((e, k) => {
              const headKey = `${e.who}:${e.t}`;
              const head = headKey !== prevHead;
              prevHead = headKey;
              const me = e.who === "me";
              return (
                <React.Fragment key={k}>
                  {head && (
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: me ? P.sub : P.accent, margin: "8px 0 2px" }}>
                      {vs ? (me ? "自分：" : "相手：") : ""}
                      {e.t ? `${e.t}ターン目` : "ゲーム開始"}
                    </div>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 6, borderLeft: vs ? `3px solid ${me ? "#2f6fd6" : P.accent}` : "none", background: me && e.i === hist.idx ? P.tray : "transparent", opacity: me && e.i > hist.idx ? 0.45 : 1, fontSize: 12.5 }}>
                    <span style={{ flex: 1, minWidth: 0 }}>{e.l}</span>
                    {me && !e.old && e.i !== hist.idx && (
                      <button onClick={() => logRewind(e)} style={mini}>
                        ここまで戻す
                      </button>
                    )}
                  </div>
                </React.Fragment>
              );
            });
          })()}
        </Sheet>
      )}

      {/* 相手が使ったカード・相手のカードの動き（公開ゾーンへ入った・公開ゾーンから出た）：上のほうに帯で大きく出す。帯は触っても下の操作の邪魔にならず、×で閉じる */}
      {((oppPlay && oppCard(oppPlay.n)) || oppMove) && (() => {
        const ZL = { battle: "バトルゾーン", mana: "マナ", grave: "墓地", shield: "シールド（表）", hand: "手札", deck: "山札", hshield: "シールド" };
        const band = (key, tone, children, onClose) => (
          <div key={key} style={{ position: "relative", pointerEvents: "none", overflow: "hidden", borderRadius: wide ? 14 : 0, background: tone === "play" ? "linear-gradient(100deg, rgba(34,52,104,.0) 0%, rgba(34,52,104,.93) 8%, rgba(34,52,104,.93) 92%, rgba(34,52,104,0) 100%)" : "linear-gradient(100deg, rgba(30,28,40,0) 0%, rgba(30,28,40,.88) 8%, rgba(30,28,40,.88) 92%, rgba(30,28,40,0) 100%)", color: "#fff", animation: "dmRevealK .25s ease-out", padding: "8px 28px" }}>
            <span style={{ position: "absolute", left: 0, right: 0, top: 2, height: 2, background: "linear-gradient(90deg, transparent, rgba(160,190,255,.9), transparent)" }} />
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 2, height: 2, background: "linear-gradient(90deg, transparent, rgba(160,190,255,.9), transparent)" }} />
            {children}
            <button onClick={onClose} aria-label="知らせを閉じる" style={{ position: "absolute", right: 6, top: 6, pointerEvents: "auto", width: 24, height: 24, borderRadius: 12, border: "1px solid rgba(255,255,255,.5)", background: "rgba(0,0,0,.35)", color: "#fff", fontSize: 13, lineHeight: 1, padding: 0, cursor: "pointer" }}>
              ×
            </button>
          </div>
        );
        return (
          <div style={{ position: "fixed", left: wide ? "auto" : 0, right: wide ? 10 : 0, width: wide ? Math.min(460, vp.w * 0.5) : "auto", top: `max(${wide ? 54 : 88}px, calc(var(--dmTopB, 0px) + 4px))`, zIndex: 30, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none" }}>
            <style>{boardCss}</style>
            {oppPlay && oppCard(oppPlay.n) &&
              band(
                oppPlay.key,
                "play",
                <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "center" }}>
                  <div style={{ flexShrink: 0, transform: "rotate(-3deg)", filter: "drop-shadow(0 6px 10px rgba(0,0,0,.55))" }}>
                    <CardImage card={oppCard(oppPlay.n)} name={oppPlay.n} width={wide && shortH ? 60 : 84} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#a9c2ff", letterSpacing: ".08em" }}>{oppPlay.how ? `相手の${oppPlay.how}` : "相手が使用"}</div>
                    <div style={{ fontSize: oppPlay.how ? 22 : 17, fontWeight: 900, fontStyle: "italic", letterSpacing: ".04em", textShadow: "0 2px 6px rgba(0,0,0,.5)", color: oppPlay.how ? "#ffd34d" : "#fff" }}>{oppPlay.how ? `${oppPlay.how}！` : `《${oppPlay.n}》`}</div>
                    {oppPlay.how && <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>《{oppPlay.n}》</div>}
                  </div>
                </div>,
                () => setOppPlay(null)
              )}
            {oppMove &&
              band(
                oppMove.key,
                "move",
                <>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#a9c2ff", letterSpacing: ".08em", marginBottom: 4, textAlign: "center" }}>相手のカードが移動</div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                    {oppMove.items.slice(0, 6).map((x, i) => {
                      const oc = oppCard(x.n);
                      const w = oppMove.items.length > 3 || (wide && shortH) ? 46 : 58;
                      return (
                        <div key={i} style={{ width: Math.max(w, 76), display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                          {oc ? <CardImage card={oc} name={x.n} width={w} /> : null}
                          <div style={{ fontSize: 10, fontWeight: 700, marginTop: 2, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>《{x.n}》</div>
                          <div style={{ fontSize: 9.5, color: "#cfd8f0", whiteSpace: "nowrap" }}>
                            {ZL[x.from] || "？"} → {ZL[x.to] || "？"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {oppMove.items.length > 6 && <div style={{ fontSize: 10, color: "#cfd8f0", marginTop: 4, textAlign: "center" }}>ほか{oppMove.items.length - 6}枚</div>}
                </>,
                () => setOppMove(null)
              )}
          </div>
        );
      })()}

      {/* 相手の墓地・マナの一覧 */}
      {oppList && oppSnap && (
        <Sheet P={P} onClose={() => setOppList(null)} z={40}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <b style={{ flex: 1 }}>
              相手の{oppList === "grave" ? "墓地" : "マナ"} {oppSnap[oppList].length}枚
            </b>
            <button onClick={() => setOppList(null)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: 6 }}>
            {oppSnap[oppList].map((x, i) => {
              const n = typeof x === "string" ? x : x.n;
              const c = oppCard(n);
              const tap = typeof x === "object" && x.tap;
              return (
                <div key={i} style={{ position: "relative", opacity: tap ? 0.55 : 1 }}>
                  {c ? <CardImage card={c} name={n} width={58} onClick={() => onZoom({ c, n })} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} /> : <CardBack w={58} />}
                  {tap && <span style={{ position: "absolute", left: 2, top: 2, fontSize: 9, background: "rgba(0,0,0,.7)", color: "#fff", borderRadius: 6, padding: "0 4px" }}>タップ</span>}
                </div>
              );
            })}
          </div>
        </Sheet>
      )}

      {/* 設定 */}
      {showSet && (
        <Sheet P={P} onClose={() => setShowSet(false)} z={40}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <b style={{ flex: 1 }}>一人回しの設定</b>
            <button onClick={() => setShowSet(false)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          <div style={{ padding: "4px 0 10px", borderBottom: `1px solid ${P.line}`, marginBottom: 4 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>プレイマット（一人回し・対戦の画面だけ）</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {MATS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => saveOpt({ ...opt, mat: m.id })}
                  aria-label={`プレイマット：${m.label}`}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: 3, width: 64, border: `2px solid ${opt.mat === m.id ? P.accent : "transparent"}`, borderRadius: 10, background: "none", color: P.text, fontSize: 10.5, fontFamily: "inherit", cursor: "pointer" }}
                >
                  <span style={{ width: 54, height: 36, borderRadius: 6, border: `1px solid ${P.line}`, background: m.id === "img" ? (matImg ? `url("${matImg}") center / cover` : P.card) : m.bg || P.card, display: "flex", alignItems: "center", justifyContent: "center", color: P.sub, fontSize: 16 }}>{m.id === "none" ? "－" : m.id === "img" && !matImg ? "＋" : ""}</span>
                  {m.label}
                </button>
              ))}
            </div>
            {opt.mat === "img" && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
                <label style={sbtn(true, { cursor: "pointer" })}>
                  {matImg ? "画像を変える" : "画像を選ぶ"}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const f = e.target.files && e.target.files[0];
                      e.target.value = "";
                      if (!f) return;
                      setMatErr("");
                      try {
                        const d = await matShrink(f);
                        await matSave(d);
                        setMatImg(d);
                      } catch (err) {
                        setMatErr(err.message || "保存できませんでした");
                      }
                    }}
                  />
                </label>
                {matImg && (
                  <button
                    onClick={() => {
                      matSave(null).catch(() => {});
                      setMatImg(null);
                    }}
                    style={sbtn(false)}
                  >
                    画像を消す
                  </button>
                )}
                <span style={{ fontSize: 11, color: P.sub, flexBasis: "100%" }}>画像はこの端末の中にだけ保存します（相手には送りません）。</span>
                {matErr && <span style={{ fontSize: 11.5, color: P.accent }}>{matErr}</span>}
              </div>
            )}
            {opt.mat !== "none" && (
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, marginTop: 8 }}>
                <span style={{ whiteSpace: "nowrap" }}>マットを薄く</span>
                <input type="range" min={0} max={90} step={5} value={opt.matVeil ?? 45} onChange={(e) => saveOpt({ ...opt, matVeil: +e.target.value })} style={{ flex: 1 }} />
                <span style={{ width: 34, textAlign: "right", color: P.sub }}>{opt.matVeil ?? 45}%</span>
              </label>
            )}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.auto} onChange={(e) => saveOpt({ ...opt, auto: e.target.checked })} />
            効果自動処理（試験中）：出た時・唱えた時・S・トリガーの効果を、よくある書き方のものだけ自動で処理する（ドロー・マナ加速・サーチ・墓地回収など。相手への効果は省略）
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.payMana} onChange={(e) => saveOpt({ ...opt, payMana: e.target.checked })} />
            手札のカードを使うときに、タップするマナを選ぶ（足りないマナ・文明を知らせる）
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.simple} onChange={(e) => saveOpt({ ...opt, simple: e.target.checked })} />
            シンプル表示：バトルゾーンと手札を大きく、マナ・墓地・山札は数だけにする（タップで中身を見る）
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.overlap} onChange={(e) => saveOpt({ ...opt, overlap: e.target.checked })} />
            手札を重ねて1列で表示する
          </label>
          <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6, padding: "6px 0", borderTop: `1px solid ${P.line}` }}>
            使い方：カードを指で動かして、置きたいゾーン（山札・墓地の束にも）で離すと移ります。タップすると移動先や詳細を選べます。山札はタップで1枚引き、長押しで中身の一覧と山札の操作が出ます。墓地の束はタップで中身の一覧が出ます。効果の処理や攻撃・ブロックの操作は画面の下に出ます（「たたむ」で隠せます）。
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.fxDetail} onChange={(e) => saveOpt({ ...opt, fxDetail: e.target.checked })} />
            誘発している能力の詳細を表示する（オフにすると、待機中の効果をカード名だけの1行で並べる）
          </label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <button
              onClick={() => {
                reset(!st.first);
                setShowSet(false);
              }}
              style={sbtn(false)}
            >
              {st.first ? "後攻で始め直す" : "先攻で始め直す"}
            </button>
            <button
              onClick={() => {
                if (window.confirm("最初からやり直しますか？")) {
                  reset();
                  setShowSet(false);
                }
              }}
              style={sbtn(false)}
            >
              <RotateCcw size={14} />
              最初から
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
