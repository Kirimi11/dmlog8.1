import sys, json, time, io, os, urllib.request, threading
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fphash import features
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
BASE = "https://dm.takaratomy.co.jp/wp-content/card/cardimage/%s.jpg"
# 「p/」で始まるものは商品ページの先行公開画像（previews.py）
PREV = "https://dm.takaratomy.co.jp/wp-content/themes/dm2019/img/product/%s.jpg"
def url(img): return PREV % img[2:] if img.startswith('p/') else BASE % img
lock = threading.Lock()
done = set()
if os.path.exists(OUT):
    for l in open(OUT):
        try: done.add(json.loads(l)['img'])
        except Exception: pass
def work(img):
    for a in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url(img), headers={'User-Agent': UA}), timeout=30).read()
            im = Image.open(io.BytesIO(b)).convert('RGB')
            rec = {'img': img, 'w': im.width, 'ht': im.height}
            if im.width > im.height:
                rec['h'], rec['c'] = features(im.rotate(90, expand=True))
                rec['h2'], rec['c2'] = features(im.rotate(-90, expand=True))
            else:
                rec['h'], rec['c'] = features(im)
            with lock:
                with open(OUT, 'a') as f: f.write(json.dumps(rec) + '\n')
            time.sleep(0.25); return
        except Exception as e:
            err = e; time.sleep(3 * (a + 1))
    with lock:
        with open(OUT + '.err', 'a') as f: f.write(img + '\t' + str(err) + '\n')
last_growth = time.time(); last_n = -1
while True:
    imgs = []
    for l in open(SRC):
        try:
            d = json.loads(l); i = d.get('img') or d.get('id')
            if i and i not in done: imgs.append(i); done.add(i)
        except Exception: pass
    if imgs:
        last_growth = time.time()
        with ThreadPoolExecutor(3) as ex: list(ex.map(work, imgs))
        print(time.strftime('%X'), 'hashed', len(imgs), flush=True)
    elif os.environ.get('ONCE') or time.time() - last_growth > 3600: break
    else: time.sleep(120)
