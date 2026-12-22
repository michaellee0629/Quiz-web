import fitz, re, json, collections
from lx import *
d = fitz.open('jaw.pdf')
toc = [t for t in d.get_toc() if t[0] == 2 and re.match(r'\d+\.', t[1])]
chap = {int(t[1].split('.')[0]): (t[1].split('.', 1)[1].strip(), t[2] - 1) for t in toc}
starts = sorted(v[1] for v in chap.values()) + [len(d)]
R = {}; issues = []
for c in range(1, 48):
    name, s = chap[c]; e = min(x for x in starts if x > s)
    # find REVIEW QUESTIONS page
    rq = next(i for i in range(s, e) if 'REVIEW QUESTIONS' in d[i].get_text())
    S = stream(d, range(rq, e))
    k0 = next(k for k, x in enumerate(S) if re.sub(r'^\W+','',x['t']).strip() == 'REVIEW QUESTIONS')
    ka = next((k for k, x in enumerate(S) if k > k0 and re.sub(r'^\W+','',x['t']).strip() in ('Answers','ANSWERS')), None)
    if ka is None:
        print('NOANS', c, [x['t'] for x in S if 'Myriad' in x['font']][:40]); continue
    ke = next((k for k, x in enumerate(S) if k > ka and x['t'].strip() in ('REFERENCES', 'REFERENCE')), len(S))
    QL = [x for x in S[k0 + 1:ka]]
    AL = [x for x in S[ka + 1:ke]]
    R[c] = dict(name=name, q=[dict(t=x['t'], page=x['page'], col=x['col'], r=list(x['r']), fonts=x['fonts'], size=x['size']) for x in QL],
                a=[x['t'] for x in AL if is_body(x)], pages=[rq, S[ke - 1]['page'] if ke <= len(S) else e])
json.dump(R, open('jraw.json', 'w'), ensure_ascii=False)
print('ok')
import json, re
R = json.load(open('jraw.json'))
Q = []; A = {}; bad = []
def clean(t): return t.replace('\xad\n', '').rstrip()
for c, v in R.items():
    c = int(c)
    ans = dict((int(a), b) for a, b in re.findall(r'(\d+)\.\s*([A-J](?:\s*(?:,|and|&)\s*[A-J])*)\b', ' '.join(v['a'])))
    cur = None; extra = []
    for x in v['q']:
        t = x['t']; body = all(f.startswith(('Minion', 'Symbol')) for f in x['fonts'])
        if not body: extra.append((c, x['page'], t)); continue
        m = re.match(r'^\s*(\d+)\.\s+(.*)$', t)
        if m and (cur is None or int(m.group(1)) == cur['n'] + 1):
            cur = dict(ch=c, n=int(m.group(1)), stem=[m.group(2)], opts=[], lines=[x]); Q.append(cur); continue
        m = re.match(r'^\s*\(([A-J])\)\s*(.*)$', t)
        if m and cur is not None:
            exp = 'ABCDEFGHIJ'[len(cur['opts'])]
            if m.group(1) != exp: bad.append((c, cur['n'], 'opt order', t))
            cur['opts'].append(m.group(2)); cur['lines'].append(x); continue
        if cur is None: bad.append((c, 'pre', t)); continue
        if cur['opts']: cur['opts'][-1] += '\n' + t
        else: cur['stem'].append(t)
        cur['lines'].append(x)
    nq = [q for q in Q if q['ch'] == c]
    if len(nq) != len(ans): bad.append((c, 'count', len(nq), len(ans)))
    for q in nq: q['ans'] = ans.get(q['n'])
for q in Q:
    q['pages'] = sorted(set(x['page'] for x in q['lines']))
    del q['lines']
json.dump(Q, open('jq0.json', 'w'), ensure_ascii=False, indent=0)
print(len(Q)); import collections
print(collections.Counter(len(q['opts']) for q in Q))
print(collections.Counter(q['ans'] for q in Q))
for b in bad: print(b)
