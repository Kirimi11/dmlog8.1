#!/usr/bin/env python3
"""デュエマ オリジナルの Tier1〜2 のデッキリストを取り込み、public/tier-lists.json に書く（週に1回、GitHub Actions から）。

いつ取り込むか（12-28〜。田園補完計画の週間使用率のグラフと同じ時・同じ週にする）：decide()
  - 火・水の夜（--when graph）：枝 meta-data に、いちばん新しい終わった週（月〜日）のグラフが入っていて、サンプルがまだその週でない時だけ。
  - 木の夜（--when fallback）：グラフの記事が出なかった週も、サンプルがまだその週でなければ取り込む。
  - --when force（手動）：いつでも。取り込まない時は DUEL HUB にもつながない。

取り込み元：DUEL HUB の「CS 結果」（https://www.duel-hub.com/cs 。オリジナル・直近2週の CS 入賞〔ベスト4以上〕の集計）。
  - robots.txt は /admin 以外を許可、利用規約もサーバーに過度な負荷をかける行為以外の禁止はない。
  - 取りに行くのは 1 回の実行で「CS 結果」1 ページ ＋ Tier1〜2 のデッキタイプのページだけ（10 前後）。間に数秒あける。
Tier の決め方（DUEL HUB は Tier を出していないので、入賞率から決める）：
  - Tier1：入賞率 10% 以上、Tier2：入賞率 4% 以上（どちらも入賞 3 件以上）。
  入賞率は「CS 結果」の数字（直近2週）のまま。サイトが週を選べないため。リストのほうはその週（月〜日）の大会のものから選ぶ。
デッキの選び方：デッキタイプのページのメイン 40 枚のリストのうち、ほかのリストと共通する枚数がいちばん多いもの（その型の主流の形）。
  その週のリストが少ない（3つ未満）時は、2週ぶんのリストと比べて主流から外れていないものだけ使い、なければ前の週のリストを使う（from.inWeek=false）。
  同点なら順位の高いほう。カード名がすべてアプリのカード名にそろうリストを優先し、そろわないものしかなければその中から選び、
  そろわなかった名前を unresolved に書く。

使い方：python tools/tierlists/update.py [--when graph|fallback|force] [--meta meta-shares.json] [--html-dir DIR] [--now 2026-12-29T20:47+09:00]（DIR に cs.html と <slug>.html があれば、ネットにつながずそれを読む＝テスト用）
中身（デッキと週）が前と同じなら、ファイルは書きかえない（week が変わらないので、アプリも取り込み直さない）。
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from datetime import datetime, timedelta, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "tier-lists.json")
CARDS = os.path.join(ROOT, "public", "cards.json")
BASE = "https://www.duel-hub.com"
UA = "Mozilla/5.0 (compatible; DmLog-tierlists/1.0; weekly)"
TIER1, TIER2, MIN_ENTRIES = 10.0, 4.0, 3
JST = timezone(timedelta(hours=9))


# ---- いつ・どの週を取り込むか ----
def last_week(now):
    """now（日本時間）から見て、いちばん新しい「終わった週」の月曜の日付"""
    d = now.date()
    return d - timedelta(days=d.weekday() + 7)


def newest_meta(meta):
    """枝 meta-data の使用率のうち、いちばん新しい週（"" ＝読めない・ない）"""
    weeks = meta.get("weeks") if isinstance(meta, dict) else None
    ks = [w["weekKey"] for w in weeks or [] if isinstance(w, dict) and w.get("rows") and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(w.get("weekKey")))]
    return max(ks, default="")


def decide(when, now, old, meta):
    """取り込むか：(取り込む, 週の月曜 date, わけ)。old：今の tier-lists.json、meta：meta-shares.json（読めなければ None）"""
    week = last_week(now)
    key = week.isoformat()
    if when == "force":
        return True, week, "手動"
    if ((old or {}).get("statsWeek") or "") >= key:
        return False, week, f"サンプルはもう {key} の週"
    if when == "fallback":
        return True, week, f"{key} の週のグラフを待たずに取り込む（木曜の控え）"
    got = newest_meta(meta)
    if got != key:
        return False, week, f"{key} の週のグラフがまだない（いちばん新しいのは {got or 'なし'}）"
    return True, week, f"{key} の週のグラフが入った"


def week_days(week):
    """その週の7日を、DUEL HUB の日付の形「12/21」で"""
    return {f"{d.month}/{d.day}" for d in (week + timedelta(days=i) for i in range(7))}


def in_week(entry, days):
    m = re.match(r"\s*(?:\d{4}/)?0?(\d{1,2})/0?(\d{1,2})(?!\d)", entry.get("date") or "")
    return bool(m) and f"{int(m.group(1))}/{int(m.group(2))}" in days


def fetch(path, html_dir=None, name=None):
    if html_dir:
        with open(os.path.join(html_dir, name), encoding="utf-8") as f:
            return f.read()
    req = urllib.request.Request(BASE + path, headers={"User-Agent": UA, "Accept-Language": "ja"})
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # 一時的な失敗は少し待ってやり直す
            if i == 2:
                raise
            print(f"  再試行 {path}: {e}", file=sys.stderr)
            time.sleep(10)


def rsc_text(html):
    """Next.js のページに埋め込まれたデータ（self.__next_f.push）をつなげる"""
    out = []
    for p in re.findall(r"self\.__next_f\.push\((\[.*?\])\)</script>", html, flags=re.S):
        try:
            a = json.loads(p)
        except Exception:
            continue
        if len(a) > 1 and isinstance(a[1], str):
            out.append(a[1])
    return "".join(out)


def parse_ranking(html):
    """「CS 結果」の入賞率の順位：[{slug, name, rank, entries, wins, rate}]"""
    body = re.sub(r"<script.*?</script>", "", html, flags=re.S)
    rows, seen = [], set()
    pat = re.compile(
        r'href="/cs/archetypes/([\w-]+)"><span class="font-num[^"]*">(\d+)</span>.*?font-bold">([^<]+)</span>'
        r'.*?入賞<!-- -->(\d+)<!-- -->・優勝<!-- -->(\d+)</span>.*?text-2xl leading-none">([\d.]+)<span',
        re.S,
    )
    for m in pat.finditer(body):
        slug = m.group(1)
        if slug in seen:
            continue
        seen.add(slug)
        rows.append({"slug": slug, "rank": int(m.group(2)), "name": unicodedata.normalize("NFC", m.group(3).strip()),
                     "entries": int(m.group(4)), "wins": int(m.group(5)), "rate": float(m.group(6))})
    rows.sort(key=lambda r: r["rank"])
    period = re.search(r"期間内（\s*(?:<!-- -->)?\s*(\d+/\d+)\s*(?:<!-- -->)?\s*〜\s*(?:<!-- -->)?\s*(\d+/\d+)", re.sub(r"<[^>]+>", "", body))
    return rows, (f"{period.group(1)}〜{period.group(2)}" if period else "")


def tier_of(r):
    if r["entries"] < MIN_ENTRIES:
        return 0
    return 1 if r["rate"] >= TIER1 else 2 if r["rate"] >= TIER2 else 0


def parse_entries(html):
    """デッキタイプのページの入賞リスト：[{place, tournament, date, tid, cards:[{name, zone, q}]}]（ページの順）"""
    s = rsc_text(html)
    dec = json.JSONDecoder()
    out = []
    for m in re.finditer(r'"entryId":"([^"]+)","cards":', s):
        try:
            arr, _ = dec.raw_decode(s, m.end())
        except Exception:
            continue
        cards = []
        for x in arr if isinstance(arr, list) else []:
            if isinstance(x, dict) and isinstance(x.get("card"), dict) and x["card"].get("name"):
                cards.append({"name": x["card"]["name"], "zone": x.get("zone") or "main", "q": int(x.get("quantity") or 0)})
        head = s[max(0, m.start() - 3000): m.start()]
        t = list(re.finditer(r'"href":"/cs/tournaments/([\w-]+)","className":"[^"]*","children":"([^"]*)"\}\],\["\$","span",null,\{"className":"[^"]*","children":"([^"]*)"', head))
        place = re.findall(r'"(優勝|準優勝|3位|4位|ベスト4|ベスト8|ベスト16|\d+位)"', head)
        out.append({
            "id": m.group(1),
            "place": place[-1] if place else "",
            "tid": t[-1].group(1) if t else "",
            "tournament": t[-1].group(2) if t else "",
            "date": t[-1].group(3) if t else "",
            "cards": cards,
        })
    return out


# ---- カード名をアプリのカード名にそろえる ----
def norm(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = s.replace("／", "/").replace("・", "").replace("･", "").replace("‐", "-").replace("−", "-").replace("〜", "~").replace("～", "~").replace("―", "ー").replace("—", "ー")
    s = re.sub(r"[\s　「」『』《》〈〉<>＜＞\"'’”“]", "", s)
    return s.lower()


def build_index(cards):
    full, front = {}, {}
    for c in cards:
        n = c.get("n")
        if not n:
            continue
        full.setdefault(norm(n), n)
        if "／" in n:
            front.setdefault(norm(n.split("／")[0]), []).append(n)
    return full, front


def resolve(name, idx):
    full, front = idx
    k = norm(name)
    if k in full:
        return full[k]
    # ツインパクト：「A / B」を「A／B」に。片方の面だけなら、その面で始まるツインパクトが1つのときだけ
    if "/" in k:
        a = k.split("/")[0]
        if a in full and a not in front:
            return None
        if len(front.get(a, [])) == 1:
            return front[a][0]
    if k in front and len(front[k]) == 1:
        return front[k][0]
    return None


ZONE = {"main": "main", "gr": "gr", "hyperspatial": "hyper", "hyper": "hyper", "psychic": "hyper", "special": "special"}


def convert(entry, idx):
    """1つのリストを、アプリの形 [{n, q}] にする。返り値：(cards, main枚数, extra枚数, unresolved)"""
    agg, order, unresolved, main, extra = {}, [], [], 0, 0
    for c in entry["cards"]:
        n = resolve(c["name"], idx)
        if not n:
            unresolved.append(c["name"])
            n = c["name"]
        if ZONE.get(c["zone"], "special") == "main":
            main += c["q"]
        else:
            extra += c["q"]
        if n not in agg:
            order.append(n)
            agg[n] = 0
        agg[n] += c["q"]
    return [{"n": n, "q": agg[n]} for n in order], main, extra, sorted(set(unresolved))


def overlap(a, b):
    """2つのリスト [{n, q}] で共通する枚数（同じカードは少ないほうの枚数）"""
    qa = {x["n"]: x["q"] for x in a}
    return sum(min(x["q"], qa.get(x["n"], 0)) for x in b)


def pick_deck(entries, idx, days=None):
    """その型でいちばん多い形に近いリストを選ぶ（2026-12-22 ユーザー指摘：レッドゾーン＝バイクで、入賞の大半はリース型なのに
    たまたま1位にいたデアリ型のリストが入っていた）。メイン40枚のリストどうしで共通する枚数を足し、いちばん多いもの。
    同点なら順位の高いほう。名前がすべてそろうリストを優先し、なければそろわないものから選ぶ。
    days（week_days）があれば、その週の大会のリストから選ぶ。3つ以上あればその中での主流、少なければ全部と比べて主流に近いもの（8割以上）だけ"""
    conv = []
    for e in entries:
        cards, main, extra, un = convert(e, idx)
        if main == 40:
            conv.append((e, cards, main, extra, un))
    if not conv:
        return None

    def top(cands, base):
        best, best_sc = None, -1
        for c in [c for c in cands if not c[4]] or cands:
            sc = sum(overlap(c[1], o[1]) for o in base if o is not c)
            if sc > best_sc:
                best, best_sc = c, sc
        return best, best_sc

    best, _ = top(conv, conv)
    wk = [c for c in conv if days and in_week(c[0], days)]
    if len(wk) >= 3:
        return top(wk, wk)[0]
    if wk:
        w, _ = top(wk, conv)
        others = [c for c in conv if c is not w]
        b, b_sc = top(others, others)  # w を除いた中の主流
        if len(others) < 2 or sum(overlap(w[1], o[1]) for o in others) / len(others) >= b_sc / (len(others) - 1) * 0.8:
            return w
    return best


def selftest():
    """名前そろえのテスト（tools/tierlists-test.mjs から呼ぶ）。OK/NG を1行ずつ出す"""
    cards = [{"n": "ジョギラゴン＆ジョニー 〜Jの旅路〜"}, {"n": "青寂の精霊龍 カーネル"}, {"n": "青寂の精霊龍 カーネル／サイレント・ジェラシー"},
             {"n": "ボルシャック・ドギラゴン"}, {"n": "AQreplay／伝説チャンス"}, {"n": "Ｄ２Ｍ　マスター"}]
    idx = build_index(cards)
    cases = [("ジョギラゴン＆ジョニー ～Jの旅路～", "ジョギラゴン＆ジョニー 〜Jの旅路〜"), ("青寂の精霊龍 カーネル / サイレント・ジェラシー", "青寂の精霊龍 カーネル／サイレント・ジェラシー"),
             ("青寂の精霊龍 カーネル", "青寂の精霊龍 カーネル"), ("ボルシャックドギラゴン", "ボルシャック・ドギラゴン"), ("ﾎﾞﾙｼｬｯｸ・ﾄﾞｷﾞﾗｺﾞﾝ", "ボルシャック・ドギラゴン"),
             ("AQreplay", "AQreplay／伝説チャンス"), ("D2M マスター", "Ｄ２Ｍ　マスター"), ("ないカード", None)]
    ng = 0
    for src, want in cases:
        got = resolve(src, idx)
        print(("OK " if got == want else "NG ") + f"名前そろえ {src} → {got}")
        ng += got != want
    e = {"cards": [{"name": "ボルシャックドギラゴン", "zone": "main", "q": 4}, {"name": "ないカード", "zone": "main", "q": 36}, {"name": "X", "zone": "gr", "q": 2}]}
    c, m, x, un = convert(e, idx)
    ok = m == 40 and x == 2 and un == ["X", "ないカード"] and c[0] == {"n": "ボルシャック・ドギラゴン", "q": 4}
    print(("OK " if ok else "NG ") + f"リストの変換 main={m} extra={x} unresolved={un}")
    # 主流の形を選ぶ：1位だけ別の型（A）、2〜4位は同じ型（B）なら、B のうち順位の高い2位を選ぶ
    mk = lambda tid, names: {"tid": tid, "cards": [{"name": n, "zone": "main", "q": 4} for n in names] + [{"name": "ボルシャックドギラゴン", "zone": "main", "q": 40 - 4 * len(names)}]}
    A, B, B2 = ["a1", "a2", "a3"], ["b1", "b2", "b3"], ["b1", "b2", "b4"]
    got = pick_deck([mk("1", A), mk("2", B), mk("3", B), mk("4", B2)], idx)
    ok2 = got is not None and got[0]["tid"] == "2"
    print(("OK " if ok2 else "NG ") + f"主流の形を選ぶ → {got and got[0]['tid']}")
    got = pick_deck([mk("1", A), mk("2", B)], idx)
    ok3 = got is not None and got[0]["tid"] == "1"
    print(("OK " if ok3 else "NG ") + f"同点なら順位の高いほう → {got and got[0]['tid']}")
    bad = ng + (not ok) + (not ok2) + (not ok3)

    def t(c, name):
        nonlocal bad
        print(("OK " if c else "NG ") + name)
        bad += not c

    # その週のリストから選ぶ（12/21〜12/27）
    days = week_days(datetime(2026, 12, 21).date())
    t(days == {"12/21", "12/22", "12/23", "12/24", "12/25", "12/26", "12/27"}, "週の7日")
    t(week_days(datetime(2026, 12, 28).date()) >= {"12/31", "1/1", "1/3"}, "年をまたぐ週の7日")
    t(in_week({"date": "12/27(日)"}, days) and not in_week({"date": "12/20(日)"}, days) and not in_week({"date": "12/2(水)"}, days) and not in_week({"date": ""}, days), "大会の日付が週の中か")
    dt = lambda e, d: {**e, "date": d}
    pk = lambda es: (lambda g: g and g[0]["tid"])(pick_deck(es, idx, days))
    t(pk([dt(mk("1", B), "12/19(土)"), dt(mk("2", B), "12/20(日)"), dt(mk("3", B2), "12/26(土)")]) == "3", "その週のリストが1つでも、主流に近ければそれ")
    t(pk([dt(mk("1", B), "12/19(土)"), dt(mk("2", B), "12/20(日)"), dt(mk("3", A), "12/26(土)")]) == "1", "その週の1つが主流とちがう型なら、前の週のリスト")
    t(pk([dt(mk("1", B), "12/19(土)")] * 5 + [dt(mk("2", A), "12/26(土)"), dt(mk("3", A), "12/27(日)"), dt(mk("4", A), "12/27(日)")]) == "2", "その週に3つ以上あれば、その週の中の主流")
    t(pk([dt(mk("1", B), "12/19(土)")]) == "1", "その週のリストがなければ、前の週のリスト")
    # いつ取り込むか（2026-12-21 の週の記事を待つところ）
    at = lambda d, h=20, mi=45: datetime(2026, 12, d, h, mi, tzinfo=JST)
    mt = lambda *ks: {"weeks": [{"weekKey": k, "rows": [["a", 1]]} for k in ks]}
    now_f, prev_f, new_f = {"week": "2026-12-28"}, {"statsWeek": "2026-12-14"}, {"statsWeek": "2026-12-21"}
    go = lambda *a: decide(*a)[0]
    t([last_week(at(d)).isoformat() for d in (27, 28, 29, 31)] == ["2026-12-14", "2026-12-21", "2026-12-21", "2026-12-21"], "いちばん新しい終わった週（日曜はまだ前の週）")
    t(go("graph", at(29), prev_f, mt("2026-12-21", "2026-12-14")) and decide("graph", at(29), prev_f, mt("2026-12-21"))[1].isoformat() == "2026-12-21", "火曜：新しい週のグラフがあれば取り込む")
    t(go("graph", at(29), now_f, mt("2026-12-21")), "火曜：週の印がない今のファイルでも、グラフがあれば取り込む")
    t(not go("graph", at(29), prev_f, mt("2026-12-14")) and not go("graph", at(29), now_f, mt("2026-12-14")), "火曜：新しい週のグラフがなければ何もしない")
    t(not go("graph", at(29), prev_f, None) and not go("graph", at(29), prev_f, {"weeks": []}), "グラフのファイルが読めなければ何もしない")
    t(go("graph", at(30), prev_f, mt("2026-12-21")), "水曜：火曜になかったグラフが入れば取り込む")
    t(not go("graph", at(30), new_f, mt("2026-12-21")), "水曜：火曜に取り込んでいれば何もしない")
    t(go("graph", at(31, 0, 30), prev_f, mt("2026-12-21")) and not go("graph", at(31, 0, 30), prev_f, mt("2026-12-14")), "水曜の分が遅れて木曜になっても同じ")
    t(go("fallback", at(31), prev_f, mt("2026-12-14")) and go("fallback", at(31), prev_f, None), "木曜：グラフがなくても取り込む")
    t(not go("fallback", at(31), new_f, mt("2026-12-21")), "木曜：もう取り込んでいれば何もしない")
    t(go("force", at(29), new_f, None), "手動はいつでも")
    sys.exit(1 if bad else 0)


def main():
    if "--selftest" in sys.argv:
        return selftest()
    html_dir = None
    if "--html-dir" in sys.argv:
        html_dir = sys.argv[sys.argv.index("--html-dir") + 1]
    arg = lambda k, d="": sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
    when = arg("--when", "force")
    if when not in ("graph", "fallback", "force"):
        sys.exit(f"--when がちがいます：{when}")

    def load(path):
        try:
            with open(path, encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return None

    old = load(OUT)
    now = datetime.fromisoformat(arg("--now")) if arg("--now") else datetime.now(JST)  # --now はテスト用
    run, week, why = decide(when, now, old, load(arg("--meta")) if arg("--meta") else None)
    print(("取り込む：" if run else "今回は取り込まない：") + why)
    if not run:
        return
    days = week_days(week)
    sun = week + timedelta(days=6)
    with open(CARDS, encoding="utf-8") as f:
        idx = build_index(json.load(f))
    print("CS 結果（オリジナル）を読む")
    top = fetch("/cs", html_dir, "cs.html")
    if "オリジナル" not in top:
        sys.exit("オリジナルの CS 結果ではないようです（ページの形が変わった？）")
    rows, period = parse_ranking(top)
    if not rows:
        sys.exit("入賞率の順位が読めませんでした（ページの形が変わった？）")
    decks, all_un = [], set()
    for r in rows:
        tier = tier_of(r)
        if not tier:
            continue
        if not html_dir:
            time.sleep(4)
        path = f"/cs/archetypes/{r['slug']}?sort=rank"
        print(f"Tier{tier} {r['name']}（{r['rate']}%）: {path}")
        page = fetch(path, html_dir, f"{r['slug']}.html")
        if "（オリジナル）" not in page:
            print("  オリジナルのページではないので飛ばす")
            continue
        got = pick_deck(parse_entries(page), idx, days)
        if not got:
            print("  メイン40枚のリストが見つからない")
            continue
        e, cards, main_n, extra_n, un = got
        all_un.update(un)
        decks.append({
            "key": r["slug"], "tier": tier, "archetype": r["name"], "rate": r["rate"], "entries": r["entries"], "wins": r["wins"],
            "cards": cards, "main": main_n, "extra": extra_n,
            "from": {"place": e["place"], "tournament": e["tournament"], "date": e["date"], "inWeek": in_week(e, days),
                     "url": f"{BASE}/cs/tournaments/{e['tid']}" if e["tid"] else f"{BASE}/cs/archetypes/{r['slug']}"},
            "unresolved": un,
        })
        print(f"  {e['place']} {e['tournament']} {e['date']}：メイン{main_n}枚・ほか{extra_n}枚" + (f"・名前がそろわない {un}" if un else ""))
    if not decks:
        sys.exit("Tier1〜2 のデッキが1つも取れませんでした")
    data = {
        "week": now.strftime("%Y-%m-%d"),
        "statsWeek": week.isoformat(),  # どの週（月曜の日付）のサンプルか。使用率のグラフの weekKey と同じ形
        "statsPeriod": f"{week.month}/{week.day}〜{sun.month}/{sun.day}",
        "fetchedAt": now.isoformat(timespec="seconds"),
        "format": "original",
        "source": {"name": "DUEL HUB（CS 結果・オリジナル）", "url": f"{BASE}/cs", "period": period,
                   "note": f"直近2週のCS入賞（ベスト4以上）の入賞率で Tier1＝{TIER1:g}%以上・Tier2＝{TIER2:g}%以上（入賞{MIN_ENTRIES}件以上）。リストは {week.month}/{week.day}〜{sun.month}/{sun.day} の大会から、各タイプの主流の形に近いもの"},
        "decks": decks,
        "unresolved": sorted(all_un),
    }
    same = lambda a, b: json.dumps(a, ensure_ascii=False, sort_keys=True) == json.dumps(b, ensure_ascii=False, sort_keys=True)
    if old and old.get("statsWeek") == data["statsWeek"] and same(old.get("decks"), decks):
        print("週もデッキも前と同じなので書きかえない")
        return
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"書きました：{len(decks)} デッキ（そろわない名前 {len(all_un)}）")


if __name__ == "__main__":
    main()
