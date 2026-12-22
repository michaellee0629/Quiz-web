# 選項是圖的題目：每個選項單獨裁切，加上 A–D 標籤，排成 2×2。crop.py 之後執行。
# cfg.OPTIMG={'6-22':[(頁,xref)×4 依 A–D]}；選項文字用 FIX_OPT 填「圖A」…「圖D」
import fitz,json,cfg
from PIL import Image,ImageDraw,ImageFont
OPT=getattr(cfg,'OPTIMG',{}); m=json.load(open('imgmap.json'))
try: F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',44)
except Exception: F=None
for k,lst in OPT.items():
    d=fitz.open(f"s{k.split('-')[0]}.pdf"); ims=[]
    for pg,x in lst:
        p=d[pg-1]; r=p.get_image_rects(x)[0]
        fn='/tmp/o.png'; p.get_pixmap(dpi=200,clip=r).save(fn); ims.append(Image.open(fn).convert('RGB'))
    w=max(i.width for i in ims); h=max(i.height for i in ims); pad=60
    C=Image.new('RGB',(2*(w+pad)+20,2*h+40),'white'); D=ImageDraw.Draw(C)
    for j,im in enumerate(ims):
        x=(j%2)*(w+pad+20); y=(j//2)*(h+40)
        D.text((x+5,y+5),'ABCD'[j]+'.',fill='black',font=F); C.paste(im,(x+pad,y))
    if C.width>1400: C=C.resize((1400,round(C.height*1400/C.width)),Image.LANCZOS)
    s,n=k.split('-'); fn=f'img/q{s}_{int(n):03d}.png'; C.save(fn); m[k]=fn.split('/')[1]
json.dump(m,open('imgmap.json','w')); print(m.get('6-22'),m.get('6-29'))
