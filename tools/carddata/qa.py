# 公式サイトの「よくある質問」（https://dm.takaratomy.co.jp/rule/qa/）を集める。続きから取れる
#   python qa.py out.jsonl [workers]
# 一覧のページを新しい順にめくり、まだ持っていない質問だけ詳細ページから問いと答えを取る。
# 1ページ分がすべて取得済みなら、それより古いページは見ない（毎日の更新は新しい分だけ）。ALL=1 で全ページを見る
# 1行 = { id, date, q, a, cards: [カード名], ids: [カードの画像id] }
import html, json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
PATH = os.environ.get("QA_PATH", "qa")  # 過去の質問は QA_PATH=qa_old
BASE = f"https://dm.takaratomy.co.jp/rule/{PATH}/"
out = sys.argv[1]
workers = int(sys.argv[2]) if len(sys.argv) > 2 else 3
DELAY = 0.6
ALL = os.environ.get("ALL") == "1"


def get(url):
    err = None
    for a in range(4):
        try:
            t = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30).read().decode("utf-8", "replace")
            time.sleep(DELAY)
            return t
        except Exception as e:
            err = e
            time.sleep(5 * (a + 1))
    raise err


def text(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    h = re.sub(r"<[^>]+>", "", h)
    return re.sub(r"[ \t]+", " ", html.unescape(h)).strip()


done = set()
if os.path.exists(out):
    for l in open(out, encoding="utf-8"):
        try:
            done.add(json.loads(l)["id"])
        except Exception:
            pass

# 1. 一覧から質問の id と日付
first = get(BASE)
last = max([int(x) for x in re.findall(rf"/rule/{PATH}/page/(\d+)/", first)] or [1])
todo = []
for p in range(1, last + 1):
    t = first if p == 1 else get(f"{BASE}page/{p}/")
    items = []
    for li in t.split("<li>")[1:]:
        m = re.search(rf'<p class="tit01"><a href="https://dm\.takaratomy\.co\.jp/rule/{PATH}/(\d+)/">', li)
        if m:
            d = re.search(r'<p class="day01">([\d.]+)</p>', li)
            items.append((m.group(1), d.group(1) if d else ""))
    new = [(int(i), d) for i, d in items if int(i) not in done]
    todo += new
    if items and not new and not ALL:
        break
    if p % 50 == 0:
        print("一覧", p, "/", last, "新しい質問", len(todo), flush=True)
seen = set()
todo = [x for x in todo if not (x[0] in seen or seen.add(x[0]))]
print("取る質問", len(todo), flush=True)

# 2. 詳細ページから問いと答え
lock = threading.Lock()
f = open(out, "a", encoding="utf-8")
n = [0]


def work(item):
    qid, date = item
    try:
        t = get(f"{BASE}{qid}/")
        qm = re.search(r'<div class="question">(.*?)</div>', t, re.S)
        am = re.search(r'<div class="answer">(.*?)</div>', t, re.S)
        if not qm or not am:
            return
        q = text(re.sub(r'<span class="qabox01_hl01">Q</span>', "", qm.group(1)))
        a = text(re.sub(r'<span class="qabox01_hl01">A</span>', "", am.group(1)))
        both = qm.group(1) + am.group(1)
        ids = list(dict.fromkeys(re.findall(r"/card/detail/\?id=([A-Za-z0-9_\-]+)", both)))
        cards = list(dict.fromkeys(re.findall(r"《([^》]+)》", q + "\n" + a)))
        rec = {"id": qid, "old": PATH == "qa_old", "date": date, "q": q, "a": a, "cards": cards, "ids": ids}
        with lock:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            f.flush()
            n[0] += 1
            if n[0] % 200 == 0:
                print(time.strftime("%H:%M:%S"), "取得", n[0], flush=True)
    except Exception as e:
        print("error", qid, e, flush=True)


with ThreadPoolExecutor(workers) as ex:
    list(ex.map(work, todo))
print("done", n[0], flush=True)
