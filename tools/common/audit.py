#!/usr/bin/env python3
"""全庫稽核：檢查資料庫裡每一題的格式問題（只產生報告，不改任何東西）。

取代舊版網頁裡的「全庫稽核」「上下標掃描」。

用法
  1. 請使用者在做題系統「帳號 → 下載題庫資料」，把 qbank-export-*.json 交給你。
  2. tags.json 在 GitHub repo 裡（git clone 後就有）。
  3. python3 audit.py tags.json qbank-export-*.json
     加 --sup 只列「疑似上下標遺失」的明細（每筆附前後文）。

輸出：每一類問題的題數與前 30 個題目 id；國考每科缺哪些題號。
"""
import json, re, sys, collections

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SUP_ONLY = '--sup' in sys.argv
if len(args) < 2: sys.exit(__doc__)
tags = json.load(open(args[0], encoding='utf-8'))
ORDER = set(tags['order'] if isinstance(tags, dict) else tags)

Q = {}
for f in args[1:]:
    txt = open(f, encoding='utf-8').read()
    try: J = json.loads(txt)
    except Exception: J = None
    if isinstance(J, dict) and isinstance(J.get('questions'), list): J = J['questions']
    if isinstance(J, list):
        for d in J: Q[d['id']] = d
        continue
    for line in txt.splitlines():
        line = line.strip()
        if not line: continue
        d = json.loads(line)
        Q[d['id']] = d['data']

CODES = {'1301': ('醫學(一)', '一階', 100), '2301': ('醫學(二)', '一階', 100), '1302': ('醫學(三)', '二階', 80),
         '2302': ('醫學(四)', '二階', 80), '3302': ('醫學(五)', '二階', 80), '4302': ('醫學(六)', '二階', 80)}
CN = {'1': '一', '2': '二'}
IMGW = re.compile(r'如圖|下圖|附圖|(?<!電)圖中|圖示|圖[一二三四1-4ABab]|箭頭|影像如|照片|顯微鏡下所見|心電圖如|X光如|下列圖')
SUP = re.compile(r'(?<![A-Za-z])(?:HCO3|NH4|PO4|SO4|HPO4|H2PO4|Na|K|Ca|Mg|Cl|H|Fe|Zn|Cu|Li|OH)\s?\d?\s?[+\-](?![\w>])'
                 r'|\b(?:PaCO2|PaO2|PCO2|PO2|PvO2|SpO2|SaO2|SvO2|ScvO2|FiO2|EtCO2|PACO2|PAO2|CO2|O2|H2O2|H2O|N2O|NO2|NH3|H2S|CH4|CaCO3|NaHCO3|H2CO3|HCO3|MgSO4)\b'
                 r'|\d\s?o\s?C\b|\b(?:m2|cm2|mm2|m3|cm3|kg/m2)\b')
JUNK = re.compile(r'代號|頁次|類科|科目：|座號|背面尚有試題|請接背面|第\s*\d+\s*頁')

R = collections.defaultdict(list)
per = {}
sup_hits = []
for i, q in sorted(Q.items()):
    st = str(q.get('stem') or ''); op = q.get('options') or []; a = q.get('answer') or []
    tg = q.get('tags') or []; im = q.get('images') or []
    allt = st + '\n' + '\n'.join(map(str, op))
    ok = '(已確認)' if q.get('checkOK') else ''
    for k, v in [('stem', st)] + [(f'opt{j}', o) for j, o in enumerate(op)] + [('answerText', q.get('answerText') or ''), ('explanation', q.get('explanation') or '')]:
        for m in SUP.finditer(str(v)):
            sup_hits.append(f'{i}|{k}|{m.group(0)}|' + str(v)[max(0, m.start() - 14):m.end() + 14].replace('\n', '⏎'))
    if SUP_ONLY: continue
    if q.get('type', 'single') != 'short' and (len(op) < 2 or any(not str(o).strip() for o in op)): R['選項少於 2 個或有空白'].append(i)
    if any(re.match(r'^\s*[\(（]?[A-DＡ-Ｄ][\)）\.．、](?!\s?[a-z])', str(o)) for o in op): R['選項代號殘留'].append(i)
    if not a or any(not isinstance(x, int) or x < 0 or x >= max(len(op), 1) for x in a): R['答案空白或無效'].append(i + ok)
    elif bool(q.get('anyOf')) != (len(a) > 1) and q.get('type') != 'multi': R['anyOf 與答案數不符'].append(i)
    for t in tg:
        if t.startswith('科目:') and t not in ORDER: R['科目標籤不在 tags.json 的 order'].append(f'{i} {t}')
    if not any(t.startswith('科目:') for t in tg): R['沒有科目標籤'].append(i)
    if not im and IMGW.search(allt): R['提到圖但沒附圖'].append(i + ok)
    if re.search(r'承上題|承前題', st) and not st.startswith('【前題】'): R['承上題缺前題'].append(i)
    if JUNK.search(allt): R['殘留頁首頁尾'].append(i)
    if '#' in allt + str(q.get('answerText') or ''): R['殘留 #'].append(i)
    m = re.match(r'^moex-(\d{3})-([12])-(\d{4})-(\d{3})$', i)
    if m and m.group(3) in CODES:
        yy, ss, code, nn = m.groups(); subj, stage, total = CODES[code]
        per.setdefault((yy, ss, code), set()).add(int(nn))
        if q.get('src') != f'{yy}-{ss} {subj} 第{int(nn)}題': R['國考 src 不符'].append(i)
        if f'出處:醫師國考{stage}/{yy}年第{CN[ss]}次' not in tg: R['國考出處標籤不符'].append(i)

print(f'題目總數 {len(Q)}')
if SUP_ONLY:
    print(f'疑似上下標遺失 {len(sup_hits)} 處'); [print('  ' + h) for h in sup_hits]; sys.exit()
for k, v in sorted(R.items(), key=lambda x: -len(x[1])):
    print(f'\n## {k}（{len(v)}）'); [print('  ' + x) for x in v[:30]]
    if len(v) > 30: print(f'  …另外 {len(v) - 30} 筆')
print(f'\n## 疑似上下標遺失（{len(sup_hits)} 處，--sup 看明細）')
miss = {f'{k[0]}-{k[1]} {CODES[k[2]][0]}': sorted(set(range(1, CODES[k[2]][2] + 1)) - v) for k, v in sorted(per.items())}
miss = {k: v for k, v in miss.items() if v}
print(f'\n## 國考缺題號（{len(miss)} 科）'); [print(f'  {k}: {v}') for k, v in miss.items()]
