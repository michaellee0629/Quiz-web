# graw.json + gans.json -> gq.json（每題完整資料，圖仍是頁面區塊）
import json, re, fitz
R = json.load(open('graw.json')); A = json.load(open('gans.json'))
FIX = json.load(open('gfix.json')) if __import__('os').path.exists('gfix.json') else {}
ORDER = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV']
MENT = re.compile(r'figure|graph|diagram|shown|above|below|curve|tracing|recording|ECG|electrocardiogram|table', re.I)
out = []; flags = []
def union(figs):
    res = []
    for f in sorted(figs, key=lambda f: (f['page'], f['bbox'][1])):
        r = fitz.Rect(f['bbox'])
        if res and res[-1]['page'] == f['page'] and r.y0 - res[-1]['r'].y1 < 30:
            res[-1]['r'] |= r
        else: res.append(dict(page=f['page'], r=r))
    return [dict(page=x['page'], bbox=[round(v, 1) for v in x['r']]) for x in res]
for rom in ORDER:
    U = R[rom]
    for q in U['qs']:
        n = q['n']; key = f'{rom}-{n}'
        g = next((g for g in U['groups'] if g['range'] and g['range'][0] <= n <= g['range'][1]), None)
        stem = q['stem']; opts = q['opts']; figs = list(q['figs'])
        pre = ''
        if g:
            if g['text']: pre = '【題組】' + g['text'] + '\n\n'
            if not opts: opts = g['opts']
            figs = g['figs'] + figs
        fx = FIX.get(key, {})
        if 'opts' in fx: opts = fx['opts']
        if 'stem' in fx: stem = fx['stem']
        if 'pre' in fx: pre = fx['pre']
        if 'figs' in fx: figs = fx['figs']
        if rom == 'VI':
            figs = [f for f in figs if f not in FIX['_VI_TABLE']]
            if re.search(r'\d', stem) and re.search(r'count|hematocrit|Hct|hemoglobin|\bHb\b|MCV|platelet|reticulocyte|bleeding time|prothrombin|\bPTT?\b|INR|WBC|RBC|neutrophil|lymphocyte|eosinophil|CBC', pre + stem):
                figs = FIX['_VI_TABLE'] + figs; rec_vi = True
        ans = A[rom][str(n)]
        rec = dict(key=key, unit=rom, n=n, stem=pre + stem, opts=opts, ans='ABCDEFGHIJKLMNOP'.index(ans), figs=union(figs), table=bool(q.get('table')))
        if not opts: flags.append((key, 'no options'))
        elif rec['ans'] >= len(opts): flags.append((key, f'answer {ans} beyond {len(opts)} options'))
        if MENT.search(pre + stem) and not rec['figs'] and not rec['table']: flags.append((key, 'mentions figure, none attached'))
        if rec['figs'] and not MENT.search(pre + stem + ' '.join(opts)): flags.append((key, 'figure attached, not mentioned'))
        for o in opts:
            if not o.strip(): flags.append((key, 'empty option'))
        out.append(rec)
json.dump(out, open('gq.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'questions;', sum(1 for q in out if q['figs']), 'with figures;', sum(1 for q in out if q['table']), 'table-option')
for f in flags: print(*f)
