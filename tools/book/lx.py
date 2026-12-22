# 通用行抽取：雙欄、上下標、缺字行（文字層缺、畫面有墨）OCR 補回、圖區塊
import fitz, re, subprocess, os, numpy as np
from PIL import Image
SUPD = str.maketrans('0123456789+-−=()', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾')
SUBD = str.maketrans('0123456789+-−=()', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎')

def conv(t, kind):
    t0 = t.strip()
    if not t0: return t
    if re.fullmatch(r'[0-9+\-−=()]+', t0):
        return t.translate(SUPD if kind == 'sup' else SUBD)
    if kind == 'sub': return '_' + t0 if len(t0) == 1 else '_{' + t0 + '}'
    return '^' + t0 + '^'

def line_text(l, body):
    out = ''
    base = None
    sp = [s for s in l['spans']]
    # baseline of body-size spans
    bs = [s['origin'][1] for s in sp if s['size'] >= body * 0.85 and s['text'].strip()]
    base = max(set(bs), key=bs.count) if bs else None
    for s in sp:
        t = s['text']
        if base is not None and s['size'] < body * 0.8 and t.strip():
            dy = s['origin'][1] - base
            if dy < -1: t = conv(t, 'sup')
            elif dy > 1: t = conv(t, 'sub')
        out += t
    return out

def ocr_strip(p, r, dpi=300):
    pix = p.get_pixmap(dpi=dpi, clip=r)
    fn = '/tmp/_ocr.png'; pix.save(fn)
    o = subprocess.run(['tesseract', fn, '-', '--psm', '7'], capture_output=True, text=True).stdout
    return o.strip()

def page_lines(d, i, body=9.5, ocr=True, ytop=0, ybot=None, mid=None, debug=False):
    """回傳 [(col, y0, y1, x0, text, bold_start)]，col 0/1，已依欄位與 y 排序。"""
    p = d[i]; W, H = p.rect.width, p.rect.height
    if ybot is None: ybot = H
    D = p.get_text('dict')
    imgs = [fitz.Rect(b['bbox']) for b in D['blocks'] if b['type'] == 1]
    spans = []
    for t in p.get_texttrace():
        if t['type'] == 3 or t.get('opacity', 1) == 0: continue
        if abs(t['dir'][1]) > 0.01: continue
        ch = t['chars']
        if not ch: continue
        txt = ''.join(chr(c[0]) for c in ch)
        x0 = ch[0][3][0]; x1 = ch[-1][3][2]; oy = ch[0][2][1]
        bb = t['bbox']
        if bb[3] < ytop or bb[1] > ybot: continue
        spans.append(dict(t=txt, x0=x0, x1=x1, oy=oy, size=t['size'], font=t['font'], bb=bb))
    big = sorted([s_ for s_ in spans if s_['size'] >= body * 0.8], key=lambda s_: (s_['oy'], s_['x0']))
    small = [s_ for s_ in spans if s_['size'] < body * 0.8]
    rows = []
    for s_ in big:
        if rows and abs(s_['oy'] - rows[-1]['oy']) < 1.6: rows[-1]['sp'].append(s_)
        else: rows.append(dict(oy=s_['oy'], sp=[s_]))
    cov = np.zeros(int(W) + 2)
    for s_ in big:
        if s_['bb'][1] < 62 or s_['bb'][3] > H - 40 or s_['x1'] - s_['x0'] > 0.6 * W: continue
        cov[max(0, int(s_['x0'])):int(s_['x1']) + 1] += 1
    lo, hi = int(0.35 * W), int(0.65 * W)
    m = cov[lo:hi].min()
    idx = np.where(cov[lo:hi] <= m)[0] + lo
    # longest run of minimal coverage
    runs = []; st = idx[0]; pv = idx[0]
    for v in idx[1:]:
        if v != pv + 1: runs.append((st, pv)); st = v
        pv = v
    runs.append((st, pv))
    g0, g1 = max(runs, key=lambda r: r[1] - r[0])
    g = (g0 + g1) / 2 if mid is None else mid
    segs = []
    for rw in rows:
        sp = sorted(rw['sp'], key=lambda s_: s_['x0'])
        if any(s_['x0'] < g - 3 and s_['x1'] > g + 3 for s_ in sp):
            segs.append(dict(oy=rw['oy'], sp=sp)); continue
        a_ = []; b_ = []
        for j_, s_ in enumerate(sp):
            if s_['x0'] >= g: b_.append(s_)
            elif s_['x0'] >= g - 25 and re.fullmatch(r'\s*\d+\.\s*', s_['t']) and (not a_ or s_['x0'] - a_[-1]['x1'] > 5): b_.append(s_)
            else: a_.append(s_)
        if a_: segs.append(dict(oy=rw['oy'], sp=a_))
        if b_: segs.append(dict(oy=rw['oy'], sp=b_))
    for sg in segs:
        x0 = min(x['x0'] for x in sg['sp']); x1 = max(x['x1'] for x in sg['sp'])
        sg['x0'], sg['x1'] = x0, x1
        sg['full'] = x0 < g - 3 and x1 > g + 3
        sg['col'] = 0 if x0 < g else 1
    for s_ in small:
        cand = [sg for sg in segs if abs(sg['oy'] - s_['oy']) < 5 and sg['x0'] - 5 <= s_['x0'] <= sg['x1'] + 8]
        if cand:
            best = min(cand, key=lambda sg: abs(sg['oy'] - s_['oy']))
            s_['k'] = 'sup' if s_['oy'] < best['oy'] - 1 else ('sub' if s_['oy'] > best['oy'] + 1 else '')
            best['sp'].append(s_)
        else:
            s_['k'] = ''; segs.append(dict(oy=s_['oy'], sp=[s_], x0=s_['x0'], x1=s_['x1'], full=False, col=0 if s_['x0'] < g else 1))
    L = []
    for l in segs:
            sp = sorted(l['sp'], key=lambda s_: s_['x0'])
            out = ''; prev = None
            for s_ in sp:
                t = s_['t']
                if s_.get('k'): t = conv(t, s_['k'])
                if prev is not None and s_['x0'] - prev['x1'] > 1.2 and not out.endswith((' ', '\t')) and not t.startswith(' ') and not s_.get('k'):
                    out += ' '
                out += t; prev = s_
            if not out.strip(): continue
            r = fitz.Rect(min(s_['bb'][0] for s_ in sp), min(s_['bb'][1] for s_ in sp), max(s_['bb'][2] for s_ in sp), max(s_['bb'][3] for s_ in sp))
            main = [s_ for s_ in sp if s_['t'].strip()]
            L.append(dict(r=r, t=out, font=main[0]['font'] if main else '', fonts=[s_['font'] for s_ in main], size=max(s_['size'] for s_ in sp), ocr=False, oy=l['oy'], col=l['col'], full=l['full']))
    if ocr:
        # ink rows not covered by text
        z = 2.0
        pix = p.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY)
        a = np.frombuffer(pix.samples, np.uint8).reshape(pix.h, pix.w).copy()
        ink = a < 140
        for x in L:
            r = x['r']; ink[max(0, int((r.y0 - 1.5) * z)):int((r.y1 + 1.5) * z), max(0, int((r.x0 - 3) * z)):int((r.x1 + 3) * z)] = False
        for r in imgs:
            ink[max(0, int(r.y0 * z)):int(r.y1 * z), max(0, int(r.x0 * z)):int(r.x1 * z)] = False
        for dr in p.get_drawings():
            r = dr['rect']
            if r.width > 30 or r.height > 30:  # 圖形/表格線
                if r.width * r.height > 2000:
                    ink[max(0, int(r.y0 * z)):int(r.y1 * z), max(0, int(r.x0 * z)):int(r.x1 * z)] = False
                elif r.height < 2 or r.width < 2:
                    ink[max(0, int((r.y0 - 1) * z)):int((r.y1 + 1) * z), max(0, int(r.x0 * z)):int(r.x1 * z)] = False
        for col, (xa, xb) in enumerate([(0, mid), (mid, W)]):
            sub = ink[int(max(ytop, 30) * z):int(min(ybot, H - 30) * z), int(xa * z):int(xb * z)]
            rows = sub.sum(1) > 2
            y = 0; n = len(rows)
            while y < n:
                if rows[y]:
                    y2 = y
                    while y2 < n and (rows[y2] or (y2 + 1 < n and rows[y2 + 1]) or (y2 + 2 < n and rows[y2 + 2])): y2 += 1
                    h = (y2 - y) / z
                    if 4 <= h <= 40:
                        Y0 = max(ytop, 30) + y / z; Y1 = max(ytop, 30) + y2 / z
                        cols = np.where(sub[y:y2].sum(0) > 0)[0]
                        X0 = xa + cols.min() / z; X1 = xa + cols.max() / z
                        if X1 - X0 > 15:
                            r = fitz.Rect(X0 - 2, Y0 - 1.5, X1 + 2, Y1 + 1.5)
                            t = ocr_strip(p, r)
                            if t:
                                L.append(dict(r=r, t=t, font='OCR', size=body, ocr=True))
                                if debug: print('OCR', i, col, [round(v) for v in r], t)
                    y = y2 + 1
                else: y += 1
    return L, imgs

def stream(d, pages, body=9.0, ytop=40, ybot=None, mid=None, bands=None):
    out = []
    for i in pages:
        L, imgs = page_lines(d, i, body=body, ocr=False, mid=mid)
        H = d[i].rect.height
        cuts = sorted(x['r'].y0 for x in L if bands and x['r'].y0 > ytop + 20 and (x['full'] or (x['col'] == 0 and bands(x))))
        def band(x):
            return sum(1 for c_ in cuts if x['r'].y0 >= c_ - 0.5)
        for x in sorted(L, key=lambda x: (band(x), x['col'], x['oy'], x['r'].x0)):
            if x['r'].y1 < ytop or x['r'].y0 > (ybot or H - 30): continue
            x['page'] = i
            out.append(x)
    return out

def is_body(x):
    return all(f.startswith(('Minion', 'Symbol', 'Times', 'Math', 'Universal', 'Zapf', 'Wingding')) or f == 'OCR' for f in x['fonts'])
