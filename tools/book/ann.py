import json,fitz,collections,sys,os
from PIL import Image
d=fitz.open('book.pdf'); Q=json.load(open('gq.json'))
os.makedirs('ann2',exist_ok=True)
by=collections.defaultdict(lambda: collections.defaultdict(list))
for q in Q:
    for f in q['figs']: by[f['page']][tuple(f['bbox'])].append(q['key'])
pages=sorted(by) if len(sys.argv)<2 else [int(x) for x in sys.argv[1].split(',')]
fs=[]
for p in pages:
    pg=d[p]
    for bb,keys in by[p].items():
        r=fitz.Rect(bb); pg.draw_rect(r,color=(1,0,0),width=1.5)
        pg.insert_text((r.x0+2,r.y0+12), ','.join(keys) if len(keys)<5 else keys[0]+'..'+keys[-1], fontsize=13, color=(1,0,0))
    fn=f'ann2/p{p:03d}.png'; pg.get_pixmap(dpi=60).save(fn); fs.append(fn)
for i in range(0,len(fs),8):
    ims=[Image.open(f) for f in fs[i:i+8]]; w,h=ims[0].size
    M=Image.new('RGB',(w*4,h*2),'white')
    for j,im in enumerate(ims): M.paste(im,((j%4)*w,(j//4)*h))
    M.save(f'ann2/sheet{i//8}.png')
print(pages, len(fs))
