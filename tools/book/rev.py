import json,sys,re
L='ABCDEFGHIJKLMNOP'
units=sys.argv[1].split(',')
lastg=None
for q in json.load(open('gq.json')):
    if q['unit'] not in units: continue
    s=q['stem']; g=None
    m=re.match(r'【題組】(.*?)\n\n(.*)',s,re.S)
    if m: g,s=m.group(1),m.group(2)
    if g and g!=lastg: print('  [G]',g.replace('\n',' / '))
    lastg=g
    opts=q['opts']; hdr=''
    if opts and all('；' in o or ': ' in o for o in opts) and q['table'] or (opts and all(re.match(r'^[^：:]{1,60}: ',o) for o in opts) and '；' in opts[0]):
        cols=[p.split(': ')[0] for p in opts[0].split('；')]
        if all([p.split(': ')[0] for p in o.split('；')]==cols for o in opts):
            hdr='['+'|'.join(cols)+'] '
            opts=['|'.join(p.split(': ',1)[1] if ': ' in p else p for p in o.split('；')) for o in opts]
    s=s.replace('\n',' / ')
    print(f"{q['key'].split('-')[1]}{'[圖]' if q['figs'] else ''} {s} || {hdr}"+'; '.join(f'{L[i]}){o}' for i,o in enumerate(opts))+f" ||{L[q['ans']]}")
