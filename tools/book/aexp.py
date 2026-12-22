import fitz,re,sys,json
d=fitz.open('book.pdf')
exec(open('ext.py').read().split("def line_text")[0].split("SUP = ")[0])
rng={u[0]:(u[2],u[3]) for u in UN}
for k in sys.argv[1:]:
    rom,n=k.split('-'); a,b=rng[rom]
    t=''.join(d[i].get_text() for i in range(a,b))
    m=re.search(r'\t\s*%s\.?\t'%n,t)
    if not m: print(k,'NOT FOUND'); continue
    e=re.search(r'\t\s*%d\.?\t'%(int(n)+1),t[m.end():])
    s=t[m.start(): m.end()+(e.start() if e else 900)]
    print(k, re.sub(r'\s+',' ',s)[:900]); print('---')
