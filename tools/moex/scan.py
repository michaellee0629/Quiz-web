# 抽題後一次掃完：怪字元、空括號、提到圖的題目、每張嵌入圖落在哪題、承上題/題組。只印有問題的行。
import json,re,unicodedata,fitz
R=json.load(open('raw.json'))
print('## 怪字元/空括號/三連字（科 題 欄位0=題幹）')
for s in '123456':
    for q in R[s]:
        for i,t in enumerate([q['stem']]+q['options']):
            fl=[f'{c}U+{ord(c):04X}' for c in set(t) if 0xE000<=ord(c)<=0xF8FF or 0x400<=ord(c)<=0x4FF or ord(c)>0x20000
                or unicodedata.category(c) in('Co','Cn') or (unicodedata.category(c)=='Cc' and c!='\n')]
            if re.search(r'（\s*）|\(\s*\)',t): fl.append('空括號')
            if re.search(r'(.)\1\1',re.sub(r'[.…\-_=]','',t)): fl.append('三連字')
            if fl: print(s,q['n'],i,fl,t[:60])
print('## 提到圖的題目（科 題 頁）')
for s in '123456':
    for q in R[s]:
        if re.search(r'如圖|下圖|圖[一二三①②甲乙A-D]|附圖|照片|影像如|圖示|所示|圖中',q['stem']+'|'.join(q['options'])): print(s,q['n'],q['page'],q['stem'][:40])
print('## 嵌入圖（科 頁 xref 位置 尺寸 → 推定題號；頁頂的圖常屬上一頁的題目）')
for s in '123456':
    d=fitz.open(f's{s}.pdf'); qs=R[s]
    for pi,p in enumerate(d):
        for im in p.get_images(full=True):
            for r in p.get_image_rects(im[0]):
                c=[q['n'] for q in qs if q['page']<pi+1 or (q['page']==pi+1 and q['y']<=r.y0+30)]
                print(s,pi+1,im[0],[round(v) for v in r],f'{im[2]}x{im[3]}','q',c[-1] if c else None)
print('## 承上題/題組')
for s in '123456':
    for q in R[s]:
        if re.search(r'承上|前題|以下\s*\d\s*題|下列\s*\d\s*題|回答.{0,3}題',q['stem']): print(s,q['n'],q['stem'][:50])
