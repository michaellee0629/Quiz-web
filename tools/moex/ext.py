import pymupdf,re,json,sys
SUP=str.maketrans('0123456789+-−–','⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻')
LET=str.maketrans({'a':'ₐ','e':'ₑ','o':'ₒ','x':'ₓ','h':'ₕ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','p':'ₚ','s':'ₛ','t':'ₜ','v':'ᵥ','r':'ᵣ','i':'ᵢ','u':'ᵤ','j':'ⱼ'})
SUB=str.maketrans('0123456789+-','₀₁₂₃₄₅₆₇₈₉₊₋')
def page_lines(p, pno):
    spans=[]
    seen=[];seenset=set()
    for b in p.get_text('rawdict')['blocks']:
        for l in b.get('lines',[]):
            for sp in l['spans']:
                cur=None
                for ch in sp['chars']:
                    c=ch['c']; x0,y0,x1,y1=ch['bbox']; oy=ch['origin'][1]
                    dup=False
                    if c.strip():
                        k=(c,round(x0),round(oy))
                        dup=any((c,round(x0)+dx,round(oy)+dy) in seenset for dx in (-1,0,1) for dy in (-1,0,1))
                    if dup: cur=None; continue
                    if c.strip(): seenset.add((c,round(x0),round(oy)))
                    if cur is None or abs(cur['origin'][1]-oy)>0.5 or x0 < cur['bbox'][2]-1.5:
                        cur={'text':'','size':sp['size'],'flags':sp['flags'],'bbox':[x0,y0,x1,y1],'origin':ch['origin']}; spans.append(cur)
                    cur['text']+=c; cur['bbox'][2]=max(cur['bbox'][2],x1); cur['bbox'][1]=min(cur['bbox'][1],y0); cur['bbox'][3]=max(cur['bbox'][3],y1)
    spans=[s for s in spans if s['text']]
    big=[s for s in spans if s['size']>=10]
    small=[s for s in spans if s['size']<10]
    # group big spans by baseline
    rows=[]
    blank=[s for s in big if not s['text'].strip()]; big=[s for s in big if s['text'].strip()]
    for s in sorted(big,key=lambda s:(round(s['origin'][1]),s['bbox'][0])):
        y=s['origin'][1]
        for r in rows:
            if abs(r['y']-y)<5: r['sp'].append(s); break
        else: rows.append({'y':y,'sp':[s],'top':s['bbox'][1]})
    for s in blank:  # 空白 span 不可當列的基準（基線常偏高，會把選項代號擠到另一列）
        if rows:
            r=min(rows,key=lambda r:abs(r['y']-s['origin'][1]))
            if abs(r['y']-s['origin'][1])<6: r['sp'].append(s)
    for r in rows:
        bs=[x['origin'][1] for x in r['sp'] if x['size']<12] or [x['origin'][1] for x in r['sp']]
        r['y']=sorted(bs)[len(bs)//2]
    marks=[]
    for s in small:
        oy=s['origin'][1]
        best=min(rows,key=lambda r:abs(r['y']-oy)) if rows else None
        if best is None or abs(best['y']-oy)>6:
            rows.append({'y':s['origin'][1],'sp':[s],'top':s['bbox'][1]});continue
        kind='sup' if oy < best['y']-1 else 'sub'
        t=s['text']
        conv=t.translate(SUP if kind=='sup' else SUB)
        if kind=='sub' and re.fullmatch('[a-z]+',t): conv=t.translate(LET)
        if kind=='sup' and t=='fMet': conv='ᶠᴹᵉᵗ'
        if kind=='sup' and t in ('rd','th','st','nd'): conv=t
        s=dict(s); s['text']=conv; s['_mark']=(kind,t)
        marks.append((pno,kind,t,conv))
        best['sp'].append(s)
    out=[]
    for r in sorted(rows,key=lambda r:r['y']):
        sp=sorted(r['sp'],key=lambda s:s['bbox'][0])
        lab=sp[0]['text'] if sp[0]['size']>12 else ''
        out.append((''.join(s['text'] for s in sp), sp[0]['bbox'][0], r['y'], lab, sp[-1]['bbox'][2]))
    return out,marks
def run(f):
    d=pymupdf.open(f); L=[];M=[]
    for i,p in enumerate(d):
        ls,mk=page_lines(p,i+1); M+=mk
        for t,x,y,lab,x2 in ls: L.append((i+1,t,x,y,lab,x2))
    return L,M
if __name__=='__main__':
    L,M=run(sys.argv[1])
    for m in M: print('MARK',m)
