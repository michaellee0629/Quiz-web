# 依 cfg.IMG 裁圖到 img/，寫 imgmap.json，並輸出 montage.png 供一次檢查
import fitz,json,os,cfg
from PIL import Image,ImageDraw
os.makedirs('img',exist_ok=True); m={}
for k,(pg,xs) in cfg.IMG.items():
    s,n=k.rstrip('b').split('-'); p=fitz.open(f's{s}.pdf')[pg-1]
    r=fitz.Rect()
    for x in xs:
        for rr in p.get_image_rects(x): r|=rr
    for b in p.get_text('blocks'):   # 去掉壓到圖上緣的上一行文字
        bb=fitz.Rect(b[:4])
        if bb.y0<r.y0+2 and r.y0-1<bb.y1<r.y0+20 and bb.x1>r.x0 and bb.x0<r.x1: r.y0=bb.y1+0.5
    if k in cfg.IMG_EXTRA: a=cfg.IMG_EXTRA[k]; r=fitz.Rect(r.x0+a[0],r.y0+a[1],r.x1+a[2],r.y1+a[3])
    r=fitz.Rect(r.x0-2,r.y0+1,r.x1+2,r.y1+2)&p.rect
    fn=f'img/q{s}_{int(n):03d}{"b" if k.endswith("b") else ""}.png'; p.get_pixmap(dpi=300,clip=r).save(fn)
    im=Image.open(fn)
    if im.width>1400: im.resize((1400,round(im.height*1400/im.width)),Image.LANCZOS).save(fn)
    if not k.endswith('b'): m[k]=os.path.basename(fn)
for k in [k for k in cfg.IMG if k.endswith('b')]:   # 跨頁圖上下拼接
    s,n=k[:-1].split('-'); f1=f'img/q{s}_{int(n):03d}.png'; f2=f1[:-4]+'b.png'
    a,b=Image.open(f1),Image.open(f2); c=Image.new('RGB',(max(a.width,b.width),a.height+b.height+20),'white')
    c.paste(a,(0,0)); c.paste(b,(0,a.height+20)); c.save(f1); os.remove(f2)
json.dump(m,open('imgmap.json','w'))
th=[];W=330
for f in sorted(m.values()):
    im=Image.open('img/'+f).convert('RGB'); im.thumbnail((W,300)); c=Image.new('RGB',(W,320),'white'); c.paste(im,(0,18)); ImageDraw.Draw(c).text((4,2),f,fill='red'); th.append(c)
M=Image.new('RGB',(6*W,((len(th)+5)//6)*320),'gray')
for i,t in enumerate(th): M.paste(t,((i%6)*W,(i//6)*320))
M.save('montage.png'); print(len(m),'images -> montage.png')
