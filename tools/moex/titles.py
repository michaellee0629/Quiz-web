# 印每題前 14 字，用來寫 tags.py。python3 titles.py 12  （只印醫學一、二）
import json,sys
R=json.load(open('raw.json'))
for s in (sys.argv[1] if len(sys.argv)>1 else '123456'):
    print('##',s); print(' '.join(f"{q['n']}{q['stem'][:14]}" for q in R[s]))
