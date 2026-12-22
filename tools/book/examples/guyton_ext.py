# Guyton Review 抽題：產生 graw.json（題目）、gans.json（答案）、figs.json（圖區塊）
import fitz, re, json, sys
d = fitz.open('book.pdf')
toc = [t for t in d.get_toc() if t[0] == 2 or t[1] == 'ANSWERS']
UN = []  # (unit roman, q_start_idx, ans_start_idx, end_idx)  0-based, end exclusive
units = [t for t in toc if t[1].startswith('Unit')]
ends = [t[2] for t in toc if t[1].startswith('Normal')]
for i, u in enumerate(units):
    rom = u[1].split()[1]
    a = [t for t in toc if t[1] == 'ANSWERS' and t[2] > u[2]][0][2]
    nxt = units[i + 1][2] if i + 1 < len(units) else ends[0]
    UN.append((rom, u[2] - 1, a - 1, nxt - 1))

SUP = str.maketrans('0123456789+−-=()n', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿ')
SUB = str.maketrans('0123456789+−-=()', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎')

def body(span):
    return span['font'].startswith('WarnockPro')

def line_text(l, main=None):
    sp = [s for s in l['spans'] if s['text']]
    if main is None:
        main = max((s['size'] for s in sp if s['text'].strip()), default=10)
    base = None
    for s in sp:
        if abs(s['size'] - main) < 0.6 and s['text'].strip():
            base = s['origin'][1]; break
    out = ''
    for s in sp:
        t = s['text']
        if s['size'] < main * 0.85 and base is not None and t.strip():
            dy = s['origin'][1] - base; ts = t.strip()
            if dy < -1 and all(c in '0123456789+−-=()n' for c in ts):
                t = ts.translate(SUP)
            elif dy > 0.5 and all(c in '0123456789+−-=()' for c in ts):
                t = ts.translate(SUB)
            elif dy > 0.5 and re.fullmatch(r'[A-Za-z0-9]+', ts):
                t = '_' + ts
            elif dy > 0.5 and re.fullmatch(r'[A-Za-z0-9 ,.]+', ts):
                t = '_{' + ts + '}'
            elif dy < -1 and re.fullmatch(r'[A-Za-z0-9+−-]+', ts):
                t = '^' + ts + '^'
        out += t
    return out

def page_items(pi):
    p = d[pi]; W = p.rect.width; mid = W / 2
    lines = []; rects = []
    for b in p.get_text('dict')['blocks']:
        if b['type'] == 1:
            rects.append(fitz.Rect(b['bbox'])); continue
        for l in b['lines']:
            bb = fitz.Rect(l['bbox'])
            if bb.y0 < 30 or bb.y0 > 740: continue
            sp = [s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            f = sp[0]['font']; sz = sp[0]['size']
            if f.startswith('WarnockPro-BoldDisp') or 'ExtraBold' in f: continue
            txt = ''.join(s['text'] for s in sp)
            isbody = f.startswith('WarnockPro') and abs(sz - 10) < 0.6
            isgrp = f.startswith('Bliss-Bold') and abs(sz - 10) < 0.6 and re.match(r'Questions? \d', txt)
            lines.append(dict(bb=bb, text=line_text(l), body=bool(isbody or isgrp), grp=bool(isgrp), font=f, used=False, spans=sp))
    for dr in p.get_drawings():
        r = dr['rect']
        if r.y0 < 30 or r.y1 > 742: continue
        if r.width < 1 and r.height < 1: continue
        rects.append(fitz.Rect(r))
    def colof(bb): return 0 if bb.x0 < mid - 10 else 1
    # ---- tables: rows are body lines that are exactly "X)"
    rows = [l for l in lines if (l['font'].startswith('WarnockPro') or min(abs(l['bb'].x0 - m) for m in (48, 60, 312, 324)) < 3) and '\t' not in l['text'] and re.fullmatch(r'\s*[A-Z]\)\s*', l['spans'][0]['text'])]
    rows.sort(key=lambda l: (colof(l['bb']), l['bb'].y0))
    tables = []
    for r in rows:
        L = r['text'].strip()[0]
        t = tables[-1] if tables else None
        if t and colof(t['rows'][-1]['bb']) == colof(r['bb']) and ord(L) == ord(t['rows'][-1]['text'].strip()[0]) + 1 and r['bb'].y0 - t['rows'][-1]['bb'].y0 < 40:
            t['rows'].append(r)
        elif L == 'A': tables.append(dict(rows=[r]))
    items = []
    for t in tables:
        R = t['rows']; x0 = R[0]['bb'].x0; y0 = R[0]['bb'].y0; y1 = R[-1]['bb'].y1
        c = colof(R[0]['bb'])
        hdr = [l for l in lines if not l['body'] and not l['used'] and l['bb'].y1 <= y0 + 2 and l['bb'].y0 >= y0 - 48 and l['bb'].x0 > x0 + 5]
        if c == 0:
            fullstem = any(l['body'] and l['bb'].x0 < mid - 10 and l['bb'].x1 > mid + 25 and y0 - 80 < l['bb'].y0 < y0 for l in lines)
            xr = W if fullstem else mid - 4
        else: xr = W
        hdr = [l for l in hdr if l['bb'].x0 < xr]
        # drop header lines not adjacent (keep the block just above the first row)
        if hdr:
            hdr.sort(key=lambda l: -l['bb'].y1)
            keep = [hdr[0]]; ytop = hdr[0]['bb'].y0
            for l in hdr[1:]:
                if l['bb'].y1 >= ytop - 4: keep.append(l); ytop = min(ytop, l['bb'].y0)
            hdr = keep
        cells = [l for l in lines if l is not None and not l['used'] and l not in R and l['bb'].x0 > x0 + 5 and l['bb'].x0 < xr and y0 - 3 <= l['bb'].y0 <= y1 + 14 and l not in hdr and not l['grp']
                 and not (l['bb'].y0 > y1 - 2 and not l['body'])
                 and not re.fullmatch(r'\s*[A-Z]\)\s*', l['spans'][0]['text'])]
        # stop cells at next question/option start
        cells = [l for l in cells if not re.match(r'^\t?\s*\d{1,3}\.?\t|^[A-Z][\).]\t', l['text'])]
        for l in R + hdr + cells: l['used'] = True
        frs = []
        for l in R[:] + cells:
            sp = l['spans'][1:] if l in R else l['spans']
            cur_ = None
            for x in sp:
                if not x['text'].strip(): continue
                b_ = fitz.Rect(x['bbox'])
                if cur_ and b_.x0 - cur_['bb'].x1 < 3.5: cur_['bb'] |= b_; cur_['sp'].append(x)
                else:
                    cur_ = dict(bb=b_, sp=[x]); frs.append(cur_)
        for f_ in frs: f_['text'] = line_text({'spans': f_['sp']}, max(x['size'] for x in l['spans'] if x['text'].strip()) if False else None)
        cells = frs
        # header columns
        cols = []
        for h in sorted(hdr, key=lambda l: l['bb'].x0):
            for col in cols:
                if h['bb'].x0 < col['x1'] + 3 and h['bb'].x1 > col['x0'] - 3:
                    col['parts'].append(h); col['x0'] = min(col['x0'], h['bb'].x0); col['x1'] = max(col['x1'], h['bb'].x1); break
            else: cols.append(dict(x0=h['bb'].x0, x1=h['bb'].x1, parts=[h]))
        for col in cols:
            col['name'] = re.sub(r'\s+', ' ', ' '.join(clean_join([p['text'] for p in sorted(col['parts'], key=lambda p: p['bb'].y0)]))).strip()
        if not cols:
            xs = sorted({round((l['bb'].x0 + l['bb'].x1) / 2) for l in cells})
            for x in xs:
                if cols and x - cols[-1]['xc'] < 14: continue
                cols.append(dict(xc=x, name=''))
            for col in cols: col['x0'] = col['xc'] - 6; col['x1'] = col['xc'] + 6
        cols.sort(key=lambda c: c['x0'])
        def ci(l):
            xc = (l['bb'].x0 + l['bb'].x1) / 2
            best = None
            for i, col in enumerate(cols):
                ov = min(l['bb'].x1, col['x1']) - max(l['bb'].x0, col['x0'])
                dist = abs(xc - (col['x0'] + col['x1']) / 2)
                sc = (ov, -dist)
                if best is None or sc > best[0]: best = (sc, i)
            return best[1]
        grid = [[[] for _ in cols] for _ in R]
        for l in sorted(cells, key=lambda l: l['bb'].y0):
            k = max([i for i, r in enumerate(R) if r['bb'].y0 <= l['bb'].y0 + 4] or [0])
            grid[k][ci(l)].append(l['text'])
        opts = []
        for i, r in enumerate(R):
            vals = [' '.join(clean_join(g)).strip() for g in grid[i]]
            if any(c['name'] for c in cols): opts.append('；'.join(f"{c['name']}: {v}" for c, v in zip(cols, vals)))
            else: opts.append(' / '.join(vals))
        bb = fitz.Rect(R[0]['bb'])
        for l in R + hdr + cells: bb |= l['bb']
        items.append(dict(kind='tab', bbox=list(bb), tbb=list(bb), opts=opts, cols=[c['name'] for c in cols]))
    tabbbs = [fitz.Rect(t['tbb']) for t in items]
    for l in lines:
        if l['used']: continue
        if l['body']: items.append(dict(kind='t', bbox=list(l['bb']), text=l['text'], font=l['font']))
        else: rects.append(l['bb'])
    rects = [r for r in rects if not any(fitz.Rect(t.x0 - 6, t.y0 - 6, t.x1 + 6, t.y1 + 6).contains(r) for t in tabbbs)]
    cl = []
    for r in rects:
        r = fitz.Rect(r); merged = True
        while merged:
            merged = False
            for c in cl:
                if fitz.Rect(c.x0 - 20, c.y0 - 21, c.x1 + 20, c.y1 + 21).intersects(r):
                    r |= c; cl.remove(c); merged = True; break
        cl.append(r)
    for c in cl:
        if c.width > 15 and c.height > 15: items.append(dict(kind='f', bbox=list(c)))
    def full(it):
        b = it['bbox']; return b[0] < mid - 10 and b[2] > mid + 25
    fw = sorted({round(it['bbox'][1]) for it in items if full(it)})
    def band(y): return sum(1 for f in fw if y >= f - 1)
    def key(it):
        b = it['bbox']
        if full(it): return (band(b[1]), -1, b[1])
        return (band(b[1]), 0 if b[0] < mid - 10 else 1, b[1])
    items.sort(key=key)
    for it in items: it['page'] = pi; it['col'] = 0 if it['bbox'][0] < mid - 10 else 1
    return items

def clean_join(parts):
    out = []
    for t in parts:
        t = t.replace('\xad', '\u00ad')
        if out and out[-1].endswith('\u00ad'): out[-1] = out[-1][:-1] + t.strip()
        elif out and out[-1].endswith('-') and t[:1].islower(): out[-1] = out[-1][:-1] + '\u2063' + t.strip()
        else: out.append(t.strip())
    return out

QRE = re.compile(r'^\t?\s*(\d{1,3})\.?\t\s*\x07?(.*)$')
ORE = re.compile(r'^([A-Z])[\).]\t\s*\x07?(.*)$')
BELOW = re.compile(r'(figure|graph|diagram|tracing|curve|recording|drawing|illustration)s? (shown )?below|below (figure|graph|diagram)|following (figure|graph|diagram|tracing|curve)', re.I)
GRE = re.compile(r'^Questions? (\d+)(?:[–-](\d+)| and (\d+))?\s*$')

PREVX1 = [0, 0]
def join(a, b, nl=False):
    if not a: return b
    if nl and not a.endswith('-') and not a.endswith('\xad'): return a.rstrip() + '\n' + b
    if a.endswith('-') and not a.endswith(' -') and b[:1].islower(): return a[:-1] + '\u2063' + b
    if a.endswith('-') and not a.endswith(' -') and b[:1] and not b[:1].isspace(): return a + b
    if a.endswith('­'): return a[:-1] + b
    return a + ' ' + b

def clean(s):
    s = s.replace('\x07', '').replace('\t', ' ').replace('\xad', '')
    s = re.sub(r' {2,}', ' ', s).strip()
    s = re.sub(r' *\n *', '\n', s)
    return s

out = {}; figs = {}; log = []
for rom, qs, an, en in UN:
    stream = []
    for pi in range(qs, an): stream += page_items(pi)
    Q = {}; cur = None; field = None; grp = None; pend = []; pendf = []; prevx1 = None; prevfull = False
    groups = []
    for it in stream:
        if it['kind'] == 'tab':
            if cur is not None and not cur['opts']: cur['opts'] = list(it['opts']); cur['table'] = it['cols']; field = 'o'
            elif cur is None and grp is not None: grp['opts'] = list(it['opts']); field = 'go'
            else: log.append(('table unplaced', rom, it['page'], it['opts'][:2]))
            continue
        if it['kind'] == 'f':
            fg = dict(page=it['page'], bbox=it['bbox'])
            if field == 's' and cur is not None: cur.setdefault('figs', []).append(fg)
            elif field in ('g', 'go') and grp is not None: grp.setdefault('figs', []).append(fg)
            else: pendf.append(fg)
            continue
        t = it['text']
        cright = 554 if it['col'] == 1 else 290
        short = prevx1 is not None and prevx1 < cright - 30 and prevfull == False
        prevx1 = it['bbox'][2]; prevfull = it['bbox'][0] < 290 and it['bbox'][2] > 330
        m = GRE.match(t.strip()) if it['font'].startswith('Bliss') else None
        if m:
            a = int(m.group(1)); b = int(m.group(2) or m.group(3) or a)
            grp = dict(range=(a, b), text='', opts=[], first=True, figs=pendf); pendf = []; groups.append(grp); cur = None; field = 'g'; continue
        m = QRE.match(t)
        if m and (not Q or int(m.group(1)) == max(Q) + 1):
            n = int(m.group(1))
            if pendf and cur is not None and not cur.get('figs') and BELOW.search(cur['stem']):
                cur['figs'] = pendf; pendf = []
            cur = dict(n=n, stem=m.group(2), opts=[], grp=None, figs=pendf); pendf = []
            if grp and grp['range'] is None:
                mm = re.search(r'Questions? (\d+)(?:[–-](\d+)| and (\d+))', grp['text'])
                grp['range'] = (int(mm.group(1)), int(mm.group(2) or mm.group(3))) if mm else (n, n)
                if not mm: log.append(('rangeless group', rom, n, grp['text'][:80]))
            if grp and grp['range'][0] <= n <= grp['range'][1]: cur['grp'] = grp
            elif grp and n > grp['range'][1]: grp = None
            Q[n] = cur; field = 's'; continue
        m = ORE.match(t.strip())
        if m:
            if cur is None and grp is not None: grp['opts'].append(m.group(2)); field = 'go'
            elif cur is not None: cur['opts'].append(m.group(2)); field = 'o'
            else: log.append(('orphan opt', rom, t))
            continue
        # continuation
        if field == 's': cur['stem'] = join(cur['stem'], t, short)
        elif field == 'o':
            # text after options at body indent = group intro for later questions
            if it['bbox'][0] < (77 if it['col'] == 0 else 341) - 8 and not t.startswith('\t'):
                if grp is None or grp['range'][1] < cur['n'] + 1:
                    grp = dict(range=None, text='', opts=[], first=True, figs=pendf); pendf = []; groups.append(grp)
                grp['text'] = join(grp['text'], t); field = 'g'; cur = None
            else:
                cur['opts'][-1] = join(cur['opts'][-1], t)
        elif field == 'go':
            if it['bbox'][0] < (65 if it['col'] == 0 else 329) - 8:
                grp['text'] = join(grp['text'], t, short); field = 'g'
            else: grp['opts'][-1] = join(grp['opts'][-1], t)
        elif field == 'g': grp['text'] = join(grp['text'], t, short)
        else: log.append(('orphan text', rom, t))
    # resolve groups with no range: find "Questions X–Y" in text, else next question only
    res = []
    for n in sorted(Q):
        q = Q[n]
        res.append(dict(n=n, stem=clean(q['stem']), opts=[clean(o) for o in q['opts']], figs=q.get('figs', []), table=q.get('table')))
    for g in groups:
        g['text'] = clean(g['text']); g['opts'] = [clean(o) for o in g['opts']]
        if g['range'] is None:
            m = re.search(r'Questions? (\d+)(?:[–-](\d+)| and (\d+))', g['text'])
            g['range'] = (int(m.group(1)), int(m.group(2) or m.group(3))) if m else None
    out[rom] = dict(qs=res, groups=[dict(range=g['range'], text=g['text'], opts=g['opts'], figs=g.get('figs', [])) for g in groups])
    if pendf: log.append(('pending figs at end', rom, pendf))
    print(rom, 'Q', len(res), 'max', max(Q), 'missing', sorted(set(range(1, max(Q) + 1)) - set(Q)), 'groups', len(groups), 'figs', len(figs.get(rom, [])), 'noopt', [q['n'] for q in res if not q['opts']])

# answers
ANS = {}
ARE = re.compile(r'^\t?\s*(\d{1,3})\.\t\s*\x07?([A-L])\)')
for rom, qs, an, en in UN:
    a = {}
    for pi in range(an, en):
        for it in page_items(pi):
            if it['kind'] != 't': continue
            m = ARE.match(it['text'])
            if m and int(m.group(1)) not in a: a[int(m.group(1))] = m.group(2)
    ANS[rom] = a
    print(rom, 'ans', len(a), 'missing', sorted(set(range(1, max(a) + 1)) - set(a)))
json.dump(out, open('graw.json', 'w'), ensure_ascii=False, indent=0)
json.dump(ANS, open('gans.json', 'w'))
json.dump(figs, open('figs.json', 'w'))
for l in log[:40]: print(l)
print('log', len(log))
