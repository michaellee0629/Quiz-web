import pymupdf,re,json
M={'Ａ':0,'Ｂ':1,'Ｃ':2,'Ｄ':3,'＃':'#'}
def parse(f):
    t=pymupdf.open(f)[0].get_text()
    body=t[min(i for i in (t.find('題號'),t.find('題序')) if i>=0):]
    seq=[M[c] for c in re.findall('[ＡＢＣＤ＃]',body)]
    note=t.split('99 100',1)[-1] if '99 100' in t else t.split('\n80\n')[-1]
    return seq,note.strip()
out={}
for k in '123456':
    a,_=parse(f'a{k}.pdf'); out[k]={'ans':a}
    try: m,n=parse(f'm{k}.pdf'); out[k]['mod']=m; out[k]['note']=n
    except Exception as e: pass
    print(k,len(a),len(out[k].get('mod',[])),out[k].get('note',''))
json.dump(out,open('answers.json','w'),ensure_ascii=False)
