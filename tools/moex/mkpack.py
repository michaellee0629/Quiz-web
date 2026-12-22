import json,re,os
import cfg
from tags import ALL
A=json.load(open('raw.json')); ANS=json.load(open('answers.json'))
imgmap=json.load(open('imgmap.json')) if os.path.exists('imgmap.json') else {}
assets=json.load(open('assets.json')) if os.path.exists('assets.json') else {}
CODE={'1':'1301','2':'2301','3':'1302','4':'2302','5':'3302','6':'4302'}
SUBJ={s:f'醫學({c})' for s,c in zip('123456','一二三四五六')}
OFF={'1':0,'2':100,'3':200,'4':280,'5':360,'6':440}
L='ABCD'; Y,NO=cfg.YEAR,cfg.NO; CN='一二'[NO-1]
CM=str.maketrans(cfg.CHARMAP)
pack=[];rep=[]
for s in '123456':
    N=100 if s in '12' else 80
    ans=ANS[s]['ans'][:N]; mod=ANS[s].get('mod',[])[:N]
    note=ANS[s].get('note','').replace('\n','').replace('除未作答者不給分外，其餘均給分','一律給分')
    corr={}
    for m in re.finditer(r'第(\d+)題，?(一律給分|答([^，。]*?)(?:者均)?給分)',note):
        n=int(m.group(1))
        if m.group(2)=='一律給分': corr[n]=[0,1,2,3]
        else: corr[n]=sorted({'ＡＢＣＤ'.index(c) if c in 'ＡＢＣＤ' else L.index(c) for c in m.group(3) if c in 'ＡＢＣＤABCD'})
    hashes=[i+1 for i,v in enumerate(mod) if v=='#']
    assert sorted(corr)==hashes,('更正備註和#對不上',s,sorted(corr),hashes,note)
    for i,v in enumerate(mod):
        if v!='#': assert v==ans[i],('MOD單一答案更正，需手動處理',s,i+1)
    stage='一階' if s in '12' else '二階'
    qs={q['n']:q for q in A[s]}
    for n in range(1,N+1):
        q=qs[n]; stem=q['stem']; opts=list(q['options'])
        fs=cfg.FIX_STEM.get((s,n),[]); fs=[fs] if isinstance(fs,tuple) else fs
        for a,b in fs: assert a in stem,(s,n,a); stem=stem.replace(a,b)
        for (ss,nn,k),(a,b) in cfg.FIX_OPT.items():
            if ss==s and nn==n: assert a in opts[k],(s,n,k,a); opts[k]=opts[k].replace(a,b)
        stem=re.sub(' {2,}',' ',stem.translate(CM)); opts=[re.sub(' {2,}',' ',o.translate(CM)) for o in opts]
        if (s,n) in cfg.PRE: stem=cfg.PRE[(s,n)]+stem
        key=f'{s}-{n}'
        if (s,n) in cfg.GROUP:
            p=cfg.GROUP[(s,n)]; stem='【前題】'+qs[p]['stem'].translate(CM)+'\n\n'+stem
            if key not in imgmap and f'{s}-{p}' in imgmap: key=f'{s}-{p}'
        imgs=[assets.get(imgmap[key],imgmap[key])] if key in imgmap else []  # 圖片填檔名，mkzip.py 打包
        tags=[f'出處:醫師國考{stage}/{Y}年第{CN}次']+ALL[s][n]
        orig=ans[n-1]
        if n in corr and len(corr[n])==1:   # 更正為另一個單一答案：直接改答案，不加備註
            a=corr[n]; at=''; rep.append(f'{SUBJ[s]} 第{n}題：原公布答案 {L[orig]}；更正為 {L[a[0]]}（直接改答案）')
        elif n in corr:
            a=corr[n]; tags.append('備註:答案更正')
            at=f'原公布答案 {L[orig]}；更正後一律給分。' if len(a)==4 else f'原公布答案 {L[orig]}；更正後答 {"、".join(L[x] for x in a)} 皆給分。'
            rep.append(f'{SUBJ[s]} 第{n}題：{at}')
        else: a=[orig]; at=''
        pack.append({'id':f'moex-{Y}-{NO}-{CODE[s]}-{n:03d}','type':'single','src':f'{Y}-{NO} {SUBJ[s]} 第{n}題','stem':stem,'options':opts,
          'answer':a,'anyOf':len(a)>1,'answerText':at,'explanation':'','images':imgs,'tags':tags,'createdAt':cfg.BASE+OFF[s]+n-1})
json.dump(pack,open('pack.json','w'),ensure_ascii=False)
print(len(pack)); print('\n'.join(rep))
