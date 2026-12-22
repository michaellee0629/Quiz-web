#!/usr/bin/env python3
"""Validate a 做題系統 question pack before upload.
usage: python3 validate_pack.py pack.json tags.json [--partial] [--fix]
--fix: 先把遺失的上下標自動改成 Unicode 並寫回 pack.json（會列出每個改動）。
--partial: 只修正部分題目時用，略過「每科題號要完整」的檢查。
allow.json（可選）：對照原卷確認是誤判的 ERROR 放這裡，會改列在 CONFIRMED。
exit 0 = no errors (warnings may remain, each must be reviewed by hand)."""
import json, re, sys, collections

CODES = {'1301': ('醫學(一)', '一階', 100), '2301': ('醫學(二)', '一階', 100),
         '1302': ('醫學(三)', '二階', 80), '2302': ('醫學(四)', '二階', 80),
         '3302': ('醫學(五)', '二階', 80), '4302': ('醫學(六)', '二階', 80)}
CN = {'1': '一', '2': '二'}
ID_RE = re.compile(r'^moex-(\d{3})-([12])-(1301|2301|1302|2302|3302|4302)-(\d{3})$')
# 圖片：題目包 zip 裡 images/ 的檔名，或已在 Supabase Storage 的路徑（pub/… lock/…）
ASSET_RE = re.compile(r'^(?:(?:pub|lock)/)?(?!0{32})[A-Za-z0-9_\-.]+\.(?:png|jpe?g|gif|webp|svg)$')
CJK = '一-鿿㐀-䶿'
IMG_WORDS = re.compile(r'如圖|下圖|附圖|(?<!電)圖中|圖示|圖[一二三四1-4ABab]|箭頭|影像如|照片|顯微鏡下所見|心電圖如|X光如|下列圖')
TROW = re.compile(r'^\s*\|.*\|\s*$')
TSEP = re.compile(r'^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$')
# 上下標：文字抽取常把 Na⁺ 變成 Na+、PaCO₂ 變成 PaCO2、10³ 變成 103、32℃ 變成 32oC。
# --fix 會依下列規則自動改成 Unicode；改完若仍抓到可疑寫法就是 ERROR，要對照原卷處理。
SUPW = [('PaCO2','PaCO₂'),('PvCO2','PvCO₂'),('PACO2','PACO₂'),('PCO2','PCO₂'),('EtCO2','EtCO₂'),('PaO2','PaO₂'),('PvO2','PvO₂'),
        ('PAO2','PAO₂'),('SpO2','SpO₂'),('SaO2','SaO₂'),('SvO2','SvO₂'),('ScvO2','ScvO₂'),('FiO2','FiO₂'),('NaHCO3','NaHCO₃'),
        ('H2CO3','H₂CO₃'),('CaCO3','CaCO₃'),('MgSO4','MgSO₄'),('CaCl2','CaCl₂'),('FADH2','FADH₂'),('H2O2','H₂O₂'),('H2O','H₂O'),
        ('N2O','N₂O'),('NO2','NO₂'),('SO2','SO₂'),('CO2','CO₂'),('NH3','NH₃'),('O3','O₃'),('O2','O₂')]
def sup_fix(s, log):
    if not isinstance(s, str) or not s: return s
    def R(pat, rep):
        nonlocal s
        def f(m):
            b = rep(m) if callable(rep) else rep
            if m.group(0) != b: log.append(m.group(0) + '→' + b)
            return b
        s = re.sub(pat, f, s)
    R(r'NH4\s?\+', 'NH₄⁺'); R(r'HCO3\s?[-–−]', 'HCO₃⁻')
    for a, b in SUPW: R(r'(?<![A-Za-z0-9])' + a + r'(?![A-Za-z0-9])', b)
    R(r'(?<![A-Za-z0-9])HCO3(?![A-Za-z0-9])', 'HCO₃'); R(r'(?<![A-Za-z0-9])NH4(?![A-Za-z0-9])', 'NH₄')
    R(r'(?<![A-Za-z])(Ca|Mg|Fe|Zn|Cu|Mn)\s?2\s?\+', lambda m: m.group(1) + '²⁺'); R(r'(?<![A-Za-z])Fe\s?3\s?\+', 'Fe³⁺')
    R(r'(?<![A-Za-z])(Na|K|H|Li)\s?\+(?!\+)', lambda m: m.group(1) + '⁺')
    R(r'(?<![A-Za-z])(Cl|OH)\s?[-–−](?![A-Za-z])', lambda m: m.group(1) + '⁻')
    R(r'(?<=[\d\s/])(μm|mm|cm|m)2(?![\d.A-Za-z])', lambda m: m.group(1) + '²')
    R(r'(?<=[\d\s/])(μm|mm|cm|m)3(?![\d.A-Za-z])', lambda m: m.group(1) + '³')
    R(r'(\d)\s?o\s?C(?![A-Za-z])', lambda m: m.group(1) + '℃')
    return s
# 修正後仍不該出現的寫法（例外：N2 睡眠分期、H-型、H-反射、HbA1c、CD4+、PM2.5 不算）
SUPSUB = re.compile(r'(?<![A-Za-z])(?:Na|K|H|Li|Ca|Mg|Fe|Zn|Cu|NH4|HCO3|Cl|OH)\s?\d?\s?[+\-–−](?![A-Za-z型反波])|'
                    r'(?<![A-Za-z0-9])(?:PaCO2|PaO2|PCO2|PvCO2|SpO2|SaO2|FiO2|CO2|O2|H2O|N2O|NO2|SO2|O3|NH3|HCO3|NH4|FADH2)(?![A-Za-z0-9])|'
                    r'\d\s?o\s?C(?![A-Za-z])|(?<=[\d\s/])(?:μm|mm|cm|m)[23](?![\d.A-Za-z])|'
                    r'[×xX]\s?10\s?[1-9]\d?(?![\d,.])|(?<![\d,.])10\s?[1-9]\d?\s?/\s?(?:L|μL|uL|mL|mm³|mm3)\b')
JUNK = re.compile(r'代號|頁次|類科|科目：|座號|背面尚有試題|請接背面|第\s*\d+\s*頁')

def main():
    pack = json.load(open(sys.argv[1], encoding='utf-8'))
    if '--fix' in sys.argv:
        n = 0
        for q in pack:
            tgt = q.get('data') if q.get('op') == 'patch' else q
            if not isinstance(tgt, dict): continue
            for k in ('stem', 'answerText', 'explanation'):
                lg = []; v = sup_fix(tgt.get(k), lg)
                if lg: tgt[k] = v; n += 1; print(f'FIX {q.get("id")} {k}: ' + ', '.join(lg))
            if isinstance(tgt.get('options'), list):
                for j, o in enumerate(tgt['options']):
                    lg = []; v = sup_fix(o, lg)
                    if lg: tgt['options'][j] = v; n += 1; print(f'FIX {q.get("id")} opt{j}: ' + ', '.join(lg))
        json.dump(pack, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False)
        print(f'已修正 {n} 個欄位並寫回 {sys.argv[1]}；請逐條檢查上面的 FIX 是否正確，再不加 --fix 重跑驗證。\n')
    tg = json.load(open(sys.argv[2], encoding='utf-8'))   # tags.json（取 order）或舊式標籤清單
    tags_ok = set(tg['order'] if isinstance(tg, dict) else tg)
    errs, warns = [], []
    E = lambda i, m: errs.append(f'{i}: {m}')
    W = lambda i, m: warns.append(f'{i}: {m}')
    if not isinstance(pack, list) or not pack:
        print('ERROR: pack must be a non-empty JSON array'); sys.exit(1)
    seen, per = set(), collections.defaultdict(list)
    for q in pack:
        i = q.get('id', '?')
        if i in seen: E(i, '重複的 id')
        seen.add(i)
        if q.get('op'):
            if q['op'] != 'patch' or not isinstance(q.get('data'), dict): E(i, 'op 只允許 patch 且要有 data')
            continue
        m = ID_RE.match(i)
        if not m: E(i, 'id 格式錯誤'); continue
        yy, ss, code, nn = m.groups()
        subj, stage, total = CODES[code]
        per[(yy, ss, code)].append(int(nn))
        exp_src = f'{yy}-{ss} {subj} 第{int(nn)}題'
        if q.get('src') != exp_src: E(i, f'src 應為「{exp_src}」，現在是「{q.get("src")}」')
        if q.get('type') != 'single': E(i, 'type 必須是 single')
        st = q.get('stem')
        if not isinstance(st, str) or not st.strip(): E(i, '題幹空白'); st = ''
        op = q.get('options')
        if not (isinstance(op, list) and len(op) == 4 and all(isinstance(o, str) and o.strip() for o in op)):
            E(i, '選項必須剛好 4 個且都有內容'); op = op if isinstance(op, list) else []
        for k, o in enumerate(op):
            if isinstance(o, str) and re.match(r'^\s*[\(（]?[A-DＡ-Ｄ][\)）\.．、]', o): E(i, f'選項{"ABCD"[k]}開頭殘留選項代號')
        a = q.get('answer')
        if not (isinstance(a, list) and a and all(isinstance(x, int) and 0 <= x < 4 for x in a) and a == sorted(set(a))):
            E(i, '答案必須是非空、由小到大、不重複的 0–3 整數陣列')
            a = []
        if bool(q.get('anyOf')) != (len(a) > 1): E(i, '多個答案時 anyOf 必須為 true，單一答案時必須為 false')
        at = q.get('answerText', '')
        if len(a) > 1:
            if not re.match(r'^原公布答案 [A-D]；更正後(一律給分|答 [A-D](、[A-D])+ 皆給分)。$', at or ''):
                E(i, f'更正題的 answerText 格式錯誤：「{at}」')
            if len(a) == 4 and '一律給分' not in at: E(i, '四個答案都給分時 answerText 要寫「一律給分」')
            if '備註:答案更正' not in q.get('tags', []): E(i, '更正題要加標籤「備註:答案更正」')
        elif at: W(i, f'單一答案卻有 answerText：「{at}」')
        if '#' in st + ''.join(op) + (at or ''): E(i, '內容殘留 # 符號（答案有 # 要讀備註說明）')
        tg = q.get('tags')
        if not isinstance(tg, list): E(i, 'tags 必須是陣列'); tg = []
        exp_src_tag = f'出處:醫師國考{stage}/{yy}年第{CN[ss]}次'
        if tg.count(exp_src_tag) != 1 or len([t for t in tg if t.startswith('出處:')]) != 1:
            E(i, f'要有且只有一個出處標籤「{exp_src_tag}」')
        subs = [t for t in tg if t.startswith('科目:')]
        if not subs: E(i, '至少要一個科目標籤')
        for t in subs:
            if t not in tags_ok: E(i, f'科目標籤不在現有分類中：{t}')
        for t in tg:
            if not (t.startswith('出處:') or t.startswith('科目:') or t == '備註:答案更正'): E(i, f'不允許的標籤：{t}')
        im = q.get('images', [])
        if not isinstance(im, list) or not all(isinstance(x, str) and ASSET_RE.match(x) for x in im): E(i, 'images 必須是圖片檔名（例如 q1_005.png）或 pub/…、lock/… 路徑')
        if not isinstance(q.get('createdAt'), int): E(i, 'createdAt 必須是整數')
        for f in ('explanation',):
            if f in q and not isinstance(q[f], str): E(i, f'{f} 必須是字串')
        allt = st + '\n' + '\n'.join(o for o in op if isinstance(o, str))
        # images
        if not im and IMG_WORDS.search(allt): E(i, '提到圖片但沒有附圖')
        seeimg = sum(1 for o in op if isinstance(o, str) and re.fullmatch(r'（?見圖\s*[A-D]）?', o.strip()))
        if seeimg and len(im) < seeimg: W(i, f'選項是圖 A–D 但只附 {len(im)} 張圖：確認是合併成一張還是缺圖')
        n_fig = len(set(re.findall(r'圖\s*([一二三四五①②③④1-5])', allt)))
        if n_fig >= 2 and len(im) < n_fig: W(i, f'題目提到 {n_fig} 張圖但只附 {len(im)} 張：確認原題是不是一張合併圖')
        # group questions
        if re.search(r'承上題|承前題', st) and not st.startswith('【前題】'): E(i, '承上題卻沒有【前題】')
        if re.search(r'回答下列\s*\d+\s*題|請依前述|根據上述|此病人|該病人|王先生|李先生|陳先生', st) and not re.search(r'【前題】|【題組】', st):
            W(i, '可能是題組的後續題，確認是否需要補【題組】共同情境')
        # tables
        lines = st.split('\n')
        has_tbl = any(TROW.match(l) and k + 1 < len(lines) and TSEP.match(lines[k + 1]) for k, l in enumerate(lines))
        if any(TROW.match(l) for l in lines) and not has_tbl: E(i, '有 | 開頭的列但不是完整表格（缺分隔列）')
        if not has_tbl:
            sp = len(re.findall(f'[{CJK}] +[{CJK}]', st))
            if sp >= 2: W(i, f'題幹有 {sp} 處中文字之間的空格：可能是被壓平的表格')
            if re.search(r'學生\s+量表|項目\s+數值|檢驗\s+結果|組別\s+', st): W(i, '題幹像表格標題列：確認原題是否有表格')
        if '|' in st and not has_tbl: W(i, '題幹有 | 但沒有形成表格')
        # text hygiene
        for mm_ in SUPSUB.finditer(allt): E(i, f'上下標遺失：「{mm_.group(0)}」（先跑 --fix；仍存在就對照原卷手動改成 Unicode，例如 10³、Na⁺、PaCO₂、℃、m²）')
        if JUNK.search(allt): E(i, f'殘留試卷頁首頁尾文字：{JUNK.search(allt).group(0)}')
        if re.search(r'\n\s*\n\s*\n', st): W(i, '題幹有多餘空行')
        if re.search(r'\s{2,}', re.sub(r'\n', '', st)) and not has_tbl: W(i, '題幹有連續空白')
        if re.search(r'[A-Za-z][一-鿿]{1}[A-Za-z]', allt): pass
    # completeness per subject
    for (yy, ss, code), nums in ([] if '--partial' in sys.argv else sorted(per.items())):
        subj, stage, total = CODES[code]
        miss = sorted(set(range(1, total + 1)) - set(nums))
        extra = sorted(set(nums) - set(range(1, total + 1)))
        if miss: errs.append(f'{yy}-{ss} {subj}: 缺題號 {miss}（若該科題數不是 {total}，要在報告中寫明原因）')
        if extra: errs.append(f'{yy}-{ss} {subj}: 超出範圍的題號 {extra}')
    print(f'題目數：{sum(len(v) for v in per.values())}　patch：{sum(1 for q in pack if q.get("op"))}')
    for k, v in sorted(per.items()): print(f'  {k[0]}-{k[1]} {CODES[k[2]][0]}：{len(v)} 題')
    # allow.json：{"題目id":["錯誤訊息片段",...]}，只放對照原卷確認「原卷就是這樣」的誤判
    try: AL = json.load(open('allow.json'))
    except FileNotFoundError: AL = {}
    ok = [e for e in errs if any(e.startswith(k + ':') and any(f in e for f in v) for k, v in AL.items())]
    errs = [e for e in errs if e not in ok]
    if ok: print(f'\nCONFIRMED（allow.json，已對照原卷）({len(ok)})'); [print('  ' + e) for e in ok]
    print(f'\nERRORS ({len(errs)})'); [print('  ' + e) for e in errs]
    print(f'\nWARNINGS ({len(warns)})'); [print('  ' + w) for w in warns]
    sys.exit(1 if errs else 0)

if __name__ == '__main__':
    main()
