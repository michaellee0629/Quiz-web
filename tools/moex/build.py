import re,json,sys
from ext import run
LET=str.maketrans({'a':'ₐ','e':'ₑ','o':'ₒ','x':'ₓ','h':'ₕ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','p':'ₚ','s':'ₛ','t':'ₜ','v':'ᵥ','r':'ᵣ','i':'ᵢ','u':'ᵤ','j':'ⱼ'})
def join(lines):
    out=''
    for t in lines:
        t=t.replace('\xa0',' ').strip()
        if not t: continue
        if out and re.search(r'[A-Za-z0-9,.;:)\]）]$',out) and re.match(r'[A-Za-z0-9(\[（]',t) and not re.search(r'[一-鿿）]$',out):
            out+=' '+t
        else: out+=t
    return out
TEXTMODE=False
def build(f,total):
    global TEXTMODE
    try:
        import cfg; TEXTMODE=f in cfg.TEXTMODE
    except (ImportError,AttributeError): TEXTMODE=(f!='s1.pdf')
    L,M=run(f)
    qs=[];cur=None;exp=1;skip_header=True
    for (pg,t,x,y,lab,x2) in L:
        if TEXTMODE:
            mm=re.match(r'\s*(\d{1,3}\.|[A-D]\.)',t); lab=mm.group(1) if mm else ''
        if skip_header:
            if re.match(r'\s*1\.$',lab): skip_header=False
            else: continue
        m=re.match(r'\s*(\d{1,3})\.$',lab)
        if m and int(m.group(1))==exp:
            cur={'n':exp,'page':pg,'stem':[],'opts':[],'y':y}; qs.append(cur); exp+=1
            t=t.strip()[len(lab.strip()):]; cur['stem'].append(t); continue
        mo=re.match(r'\s*([A-D])\.$',lab)
        if mo and cur and 'ABCD'.index(mo.group(1))==len(cur['opts']):
            cur['opts'].append([t.strip()[2:]]); continue
        if cur is None: continue
        (cur['opts'][-1] if cur['opts'] else cur['stem']).append(t)
    for q in qs:
        q['stem_raw']=q['stem']; q['stem']=join(q['stem']); q['options']=[join(o) for o in q['opts']]; del q['opts']
        if len(q['options'])!=4:
            full=q['stem']+''.join('ABCD'[i]+'.'+o for i,o in enumerate(q['options']))
            pos=[];start=0
            for c in 'ABCD':
                k=full.find(c+'.',start)
                if k<0: break
                pos.append(k); start=k+2
            if len(pos)==4:
                q['stem']=full[:pos[0]].strip()
                q['options']=[full[pos[i]+2:(pos[i+1] if i<3 else len(full))].strip() for i in range(4)]
                q['fallback']=True
    return qs
if __name__=='__main__':
    tot={'1':100,'2':100,'3':80,'4':80,'5':80,'6':80}
    allq={}
    for s in '123456':
        qs=build(f's{s}.pdf',tot[s]); allq[s]=qs
        bad=[q['n'] for q in qs if len(q['options'])!=4]
        sus=[q['n'] for q in qs if not q['stem'].strip() or any((not o.strip()) or re.search(r'[？?]$|下列.{0,15}何',o) for o in q['options'])]
        print(s,len(qs),'bad opts',bad,'suspect',sus)
    json.dump(allq,open('raw.json','w'),ensure_ascii=False,indent=0)
