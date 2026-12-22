import fitz, re, json
from lx import *
d = fitz.open('lev.pdf')
toc = [t for t in d.get_toc() if t[0] == 2 and re.match(r'\d+ ', t[1])]
chap = {int(t[1].split()[0]): (re.sub(r'\s+', ' ', t[1].split(' ', 1)[1]).strip(), t[2] - 1) for t in toc}
starts = sorted(v[1] for v in chap.values()) + [743]
R = {}
def nm(t): return re.sub(r'^\W+', '', t).strip()
for c in sorted(chap):
    name, s = chap[c]; e = min(x for x in starts if x > s)
    pg = [i for i in range(s, e + 1) if 'SELF-ASSESSMENT QUESTIONS' in d[i].get_text()]
    if not pg: print('noQ', c, name); continue
    S = stream(d, range(pg[0], min(e + 1, len(d))), ytop=62)
    k0 = next((k for k, x in enumerate(S) if nm(x['t']) == 'SELF-ASSESSMENT QUESTIONS'), None)
    if k0 is None: print('nohead', c); continue
    ka = next((k for k, x in enumerate(S) if k > k0 and nm(x['t']) == 'ANSWERS'), None)
    ke = next((k for k, x in enumerate(S) if ka and k > ka and (nm(x['t']).startswith('PRACTICE QUESTIONS') or not re.search(r'\(\d+\)\s*\([A-J]\)|^\s*\(?\d+\)?\s*$', x['t']) and nm(x['t']))), len(S))
    if ka is None: print('noans', c); continue
    R[c] = dict(name=name, q=[dict(t=x['t'], page=x['page'], col=x['col'], r=list(x['r']), fonts=x['fonts'], size=x['size']) for x in S[k0 + 1:ka]],
                a=[x['t'] for x in S[ka + 1:ke]], stop=S[ke]['t'] if ke < len(S) else None)
json.dump(R, open('lraw.json', 'w'), ensure_ascii=False)
print(len(R))
import json, re, collections
R = json.load(open('lraw.json'))
Q = []; bad = []; nonbody = collections.defaultdict(list)
for c, v in R.items():
    c = int(c)
    ans = dict((int(a), b) for a, b in re.findall(r'\((\d+)\)\s*\(([A-L])\)', ' '.join(v['a'])))
    cur = None
    for x in v['q']:
        t = x['t']; body = all(f.startswith(('Minion', 'Symbol')) for f in x['fonts']) and x['size'] < 9.3
        if not body:
            nonbody[c].append((cur['n'] if cur else None, x['page'], t)); continue
        m = re.match(r'^\s*(\d+)\.\s+(.*)$', t)
        if m and (cur is None or int(m.group(1)) == cur['n'] + 1):
            cur = dict(ch=c, n=int(m.group(1)), stem=[m.group(2)], opts=[], pages=[x['page']]); Q.append(cur); continue
        m = re.match(r'^\s*\(([A-L])\)\s*(.*)$', t)
        if m and cur is not None:
            if m.group(1) != 'ABCDEFGHIJKL'[len(cur['opts'])]: bad.append((c, cur['n'], 'opt order', t))
            cur['opts'].append(m.group(2)); continue
        if cur is None: bad.append((c, 'pre', t)); continue
        if cur['opts']: cur['opts'][-1] += '\n' + t
        else: cur['stem'].append(t)
    for q in [q for q in Q if q['ch'] == c]: q['ans'] = ans.get(q['n'])
json.dump(Q, open('lq0.json', 'w'), ensure_ascii=False, indent=0)
print(len(Q), collections.Counter(len(q['opts']) for q in Q), collections.Counter(q['ans'] for q in Q))
for b in bad: print(b)
for c, v in nonbody.items():
    qs = collections.Counter(n for n, p, t in v)
    print(c, dict(qs))
import fitz, re, json
from lx import *
d = fitz.open('lev.pdf')
S = stream(d, range(742, 785), ytop=62, bands=lambda x: x['font'].startswith('MyriadPro-Black')) + stream(d, range(785, 795), ytop=62)
json.dump([dict(t=x['t'], page=x['page'], col=x['col'], r=list(x['r']), fonts=x['fonts'], size=x['size'], full=bool(x['full'])) for x in S], open('l13raw.json', 'w'), ensure_ascii=False)
import json, re, collections
S = json.load(open('l13raw.json'))
ANS = re.compile(r'(\d+)\.\s*\(([A-L])\)')
def isans(t): return bool(ANS.search(t)) and not ANS.sub('', t).strip()
def body(x): return all(f.startswith(('Minion', 'Symbol')) for f in x['fonts'])
Q = []; A = {'XIII': {}, 'XIV1': {}, 'XIV2': {}}
part = None; sec = None; mode = 'q'; matching = False
cur = None; grp = None; case = None; skip = False; log = []
for x in S:
    t = x['t'].strip(); f0 = x['fonts'][0] if x['fonts'] else ''
    if x['page'] == 743 and t.startswith('PART XIII'): part = 'XIII'
    if t.startswith('PART XIV'): part = 'XIV'; cur = None; grp = None; case = None; skip = True; continue
    if part is None: continue
    if part == 'XIV' and t == 'BLOCK ONE': sec = 'XIV1'; continue
    if part == 'XIV' and t == 'BLOCK TWO': sec = 'XIV2'; continue
    if isans(t):
        key = 'XIII' if part == 'XIII' else sec
        for n, a in ANS.findall(t): A[key][int(n)] = a
        continue
    if f0.startswith('MyriadPro-Black') and part == 'XIII':
        sec = t; cur = None; grp = None; case = None; skip = False; continue
    m = re.match(r'^Questions (\d+)[–-](\d+)$', t)
    if m and f0.startswith('Myriad'):
        grp = dict(rng=(int(m.group(1)), int(m.group(2))), text=[], opts=[], hdr=True); cur = None; case = None; skip = False; continue
    if not body(x): continue
    if t.startswith(('DIRECTIONS', 'Directions')):
        matching = bool(re.search(r'associated|matching', t + ' '))
        skip = True; grp = None; cur = None; case = None
        dirtext = t; continue
    if t.startswith('Explanation of question'): skip = True; continue
    if t.startswith(('PART XIII', 'PART XIV', 'PRACTICE QUESTIONS', 'EXAMINATION')): continue
    m = re.match(r'^CASE (\d+)\.\s*(.*)$', t)
    if m: case = dict(n=int(m.group(1)), text=[t]); cur = None; skip = False; continue
    m = re.match(r'^(\d+)\.\s+(.*)$', t)
    if m:
        n = int(m.group(1))
        skip = False
        cur = dict(part=part, sec=sec, n=n, stem=[m.group(2)], opts=[], grp=None, case=list(case['text']) if case else None, page=x['page'])
        if grp is not None and (matching or grp.get('hdr')): cur['grp'] = grp
        Q.append(cur); continue
    m = re.match(r'^\(([A-L])\)\s*(.*)$', t)
    if m:
        skip = False
        if matching or (grp is not None and grp.get('hdr') and cur is None):
            if m.group(1) == 'A' and (grp is None or cur is not None or grp['opts'] and not grp.get('hdr')):
                grp = dict(rng=None, text=[], opts=[], hdr=False); cur = None
            if m.group(1) == 'A' and grp is not None and grp.get('hdr') and grp['opts'] and cur is not None:
                grp = dict(rng=None, text=[], opts=[], hdr=False); cur = None
            exp = 'ABCDEFGHIJKL'[len(grp['opts'])]
            if m.group(1) != exp: log.append(('grp opt order', x['page'], t))
            grp['opts'].append(m.group(2)); continue
        if cur is None: log.append(('orphan opt', x['page'], t)); continue
        exp = 'ABCDEFGHIJKL'[len(cur['opts'])]
        if m.group(1) != exp: log.append(('opt order', cur['n'], t))
        cur['opts'].append(m.group(2)); continue
    if skip: continue
    if sec == 'CLINICAL CASE QUESTIONS' and case is not None and cur is not None and cur['opts'] and x['size'] < 8.9:
        case['text'].append(t); cur = None; continue
    if case is not None and cur is None: case['text'].append(t); continue
    if grp is not None and cur is None:
        if grp['opts']: grp['opts'][-1] += '\n' + t
        else: grp['text'].append(t)
        continue
    if cur is None: log.append(('orphan', x['page'], t)); continue
    if cur['opts']: cur['opts'][-1] += '\n' + t
    elif cur['grp'] is not None and cur['grp']['opts'] and not cur['opts'] and False: pass
    else: cur['stem'].append(t)
for q in Q:
    key = 'XIII' if q['part'] == 'XIII' else q['sec']
    q['key'] = key
    q['ans'] = A[key].get(q['n'])
    g = q.pop('grp')
    if g is not None and not q['opts']:
        q['opts'] = list(g['opts']); q['gtext'] = g['text']; q['grng'] = g['rng']
json.dump(Q, open('l13q0.json', 'w'), ensure_ascii=False, indent=0)
c = collections.Counter(q['key'] for q in Q); print(c, {k: len(v) for k, v in A.items()})
for k in A:
    nums = [q['n'] for q in Q if q['key'] == k]
    print(k, 'dups', [n for n, v in collections.Counter(nums).items() if v > 1], 'missing', sorted(set(range(1, max(nums) + 1)) - set(nums)), 'noans', [q['n'] for q in Q if q['key'] == k and not q['ans']], 'ans-noq', sorted(set(A[k]) - set(nums)))
print(collections.Counter(len(q['opts']) for q in Q))
for q in Q:
    if not q['opts'] or q['ans'] and 'ABCDEFGHIJKL'.index(q['ans']) >= len(q['opts']): print('BADOPT', q['key'], q['n'], len(q['opts']), q['ans'])
for l in log: print(l)
