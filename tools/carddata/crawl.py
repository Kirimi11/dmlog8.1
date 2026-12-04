# polite crawler: fetch card pages, keep only the leading stat tables
import sys,re,json,time,urllib.parse,urllib.request,os,threading,html
from concurrent.futures import ThreadPoolExecutor
UA="Mozilla/5.0 (compatible; personal-card-list/1.0)"
src,out=sys.argv[1],sys.argv[2]
limit=int(sys.argv[3]) if len(sys.argv)>3 else None
workers=int(sys.argv[4]) if len(sys.argv)>4 else 2
urls=[l.strip() for l in open(src,encoding='utf-8') if l.strip()]
done=set()
if os.path.exists(out):
    for l in open(out,encoding='utf-8'):
        try: done.add(json.loads(l)['url'])
        except: pass
todo=[u for u in urls if u not in done][:limit]
lock=threading.Lock(); f=open(out,'a',encoding='utf-8')
def lead_tables(t):
    i=t.find('<div id="body">')
    if i<0: return None
    j=t.find('<table class="style_table"',i)
    if j<0: return None
    res=[]; k=j
    while True:
        e=t.find('</table>',k)
        if e<0: break
        res.append(t[k:e+8])
        # next table follows immediately (only whitespace / div wrappers / h-tags between)?
        n=t.find('<table class="style_table"',e)
        gap=t[e+8:n] if n>=0 else ''
        if n<0 or re.search(r'<p>|<ul|<li|<h3|<h4',gap) or len(gap)>2000: break
        k=n
    return res
def get(u):
    p=u.split('/',3)[3]
    q='https://dmwiki.net/'+urllib.parse.quote(p,safe='+()')
    for a in range(4):
        try:
            r=urllib.request.urlopen(urllib.request.Request(q,headers={'User-Agent':UA}),timeout=30)
            t=r.read().decode('utf-8','replace'); break
        except Exception as e:
            err=str(e); time.sleep(5*(a+1)); t=None
    rec={'url':u}
    if t is None: rec['error']=err
    else:
        h=re.search(r'<h2[^>]*>(.*?)</h2>',t,re.S)
        rec['h2']=h.group(1) if h else None
        rec['tables']=lead_tables(t)
    with lock: f.write(json.dumps(rec,ensure_ascii=False)+'\n'); f.flush()
    time.sleep(1.0)
with ThreadPoolExecutor(workers) as ex: list(ex.map(get,todo))
print('fetched',len(todo))
