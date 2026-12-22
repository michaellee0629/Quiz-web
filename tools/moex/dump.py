import json,sys
A=json.load(open('raw.json'))
s=sys.argv[1]; a,b=int(sys.argv[2]),int(sys.argv[3])
for q in A[s][a-1:b]:
    print(f"#{q['n']} p{q['page']}{' FB' if q.get('fallback') else ''}| {q['stem']}")
    for i,o in enumerate(q['options']): print(f"  {'ABCD'[i]}| {o}")
