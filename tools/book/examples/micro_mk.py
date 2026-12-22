# allq.json -> 裁圖 (img/) + jpack.json / lpack.json
import json, re, os, sys, hashlib, fitz
sys.argv = sys.argv[:1]
from validate_pack import sup_fix
from tags import tags_for
from PIL import Image
L = 'ABCDEFGHIJKL'
Q = json.load(open('allq.json'))
assets = json.load(open('assets.json')) if os.path.exists('assets.json') else {}
DOC = {'J': fitz.open('jaw.pdf'), 'L': fitz.open('lev.pdf')}
JSRC = 'Jawetz, Melnick & Adelberg’s Medical Microbiology 28e'
LSRC = "Levinson's Review of Medical Microbiology & Immunology, A Guide to Clinical Infectious Diseases 18e"
def tagsafe(s): return re.sub(r'\s+', ' ', s.replace(',', '').replace(':', ' -')).strip()
# 章名
jt = [t for t in DOC['J'].get_toc() if t[0] == 2 and re.match(r'\d+\.', t[1])]
JCH = {int(t[1].split('.')[0]): re.sub(r'Gram- Positive', 'Gram-Positive', t[1].split('.', 1)[1].strip()) for t in jt}
lt = [t for t in DOC['L'].get_toc() if t[0] == 2 and re.match(r'\d+ ', t[1])]
LCH = {int(t[1].split()[0]): re.sub(r'\s+', ' ', t[1].split(' ', 1)[1].replace('48Mycoses', 'Mycoses')).strip() for t in lt}
BASE = {'J': 1802000000000, 'L': 1803000000000}
FIG = {
 'J04-7': [('J', 70, (398.7, 426.2, 471.5, 481.3))],
 'J28-1': [('J', 415, (79.3, 366.2, 272.2, 425.5))],
 'L03-1': [('L', 24, (325.4, 567.3, 568.8, 697.8))],
 'XIII-5': [('L', 743, (389.5, 591.6, 540.8, 741.0))],
 'XIII-35': [('L', 746, (71.6, 309.5, 294.4, 361.7))],
 'XIII-495': [('L', 773, (385, 513, 545, 654))],
}
FIG['J28-2'] = FIG['J28-3'] = FIG['J28-1']
for k in ('XIII-496', 'XIII-497', 'XIII-498'): FIG[k] = FIG['XIII-495']
EXPL = ' (An explanation of the answer to this question is given on page 765.)'
STEMFIX = {
 'XIII-5': ('diagram? 733', 'diagram?'),
 'L37-11': ('patient in Question 9', 'patient in Question 10'),
 'L52-10': ('patient in Question 10', 'patient in Question 9'),
 'J32-12': ('57 known sero types', '57 known serotypes'),
 'J07-7': ('⁵^′^CATTAG³^′^', '5′CATTAG3′'),
}
OPTFIX = {
 'XIV1-5': (4, 'Coccidioides immitis 775', 'Coccidioides immitis'),
 'J27-5': (2, 'There is nochlamydial vaccine', 'There is no chlamydial vaccine'),
}
MDT = {
 'L62-4': '\n\n| Genotype of Donor | Genotype of Recipient | Outcome of Transplant |\n|---|---|---|\n| AA | AA | Accepted |\n| BB | BB | Accepted |\n| AA | BB | Rejected |\n| BB | AA | Rejected |\n| AB | AA | X |\n| AA | AB | Y |',
 'L64-6': '\n\n| Red Blood Cells Used | Agglutination Seen With Victim’s Serum |\n|---|---|\n| O | No |\n| A | Yes |\n| B | Yes |\n| AB | Yes |',
}
ANSFIX = {
 'J19-9': ('AC', '原書答案 C；依 Jawetz 本文，人類 Y. enterocolitica 感染多為 O:3、O:8、O:9 血清型，選項 A（多為 O:1）同樣是錯誤敘述，故 A、C 皆可。'),
}
NOTE = {
 'J04-1': '原書選項 A 為 2056；依題意計算應為 10×2⁸＝2560（3 小時扣除 20 分鐘 lag 共 8 代），A 為最接近者，疑為原書數字誤植。',
 'J07-7': '原書答案 B；此題有爭議：若 coding strand 指與 mRNA 同序列的 sense strand，mRNA 應為 5′CAUUAG3′（不在選項中）；原書答案是把 CATTAG 視為模板股。',
 'J25-8': '原書答案 E；此題有爭議：A–D（L. pneumophila、C. pneumoniae、S. pneumoniae、M. pneumoniae）都是社區型肺炎常見病原，原書答案 E（K. pneumoniae）較像是「何者不是常見病原」的答案，題幹疑漏 not。',
 'J35-16': '原書選項 A 與 B 完全相同（原書如此）。',
 'L38-2': '原書選項 F 為誤植（內容與第 39 章第 1 題選項 E 相同，談 measles），保留原書。',
}
os.makedirs('img', exist_ok=True)
cache = {}
def crop(figs):
    key = json.dumps(figs)
    if key in cache: return cache[key]
    ims = []
    for b, pg, bb in figs:
        p = DOC[b][pg]; r = fitz.Rect(bb); r = fitz.Rect(r.x0 - 5, r.y0 - 5, r.x1 + 5, r.y1 + 5) & p.rect
        pix = p.get_pixmap(dpi=250, clip=r); ims.append(Image.frombytes('RGB', (pix.width, pix.height), pix.samples))
    c = ims[0]
    if c.width > 1400: c = c.resize((1400, round(c.height * 1400 / c.width)), Image.LANCZOS)
    tmp = 'img/_t.png'; c.save(tmp, optimize=True)
    h = hashlib.sha256(open(tmp, 'rb').read()).hexdigest()[:12]
    fn = f'img/{h}.png'; os.replace(tmp, fn); cache[key] = fn
    return fn
DL = re.compile(r'(?<![A-Za-z0-9-])([dl])-(?=(Ala|Alanine|alanine|Lac|Glutamate|Glutamic|glutamic|Lysine|lysine|amino|isomer)\b)')
packs = {'J': [], 'L': []}; log = []
for q in Q:
    k = q['key']; b = q['book']
    stem = q['stem']; opts = list(q['opts'])
    if k in STEMFIX:
        a, c = STEMFIX[k]; assert a in stem, k; stem = stem.replace(a, c)
    if k == 'J07-7': opts = [o.replace('⁵^′^', '5′').replace('³^′^', '3′') for o in opts]
    if k in OPTFIX:
        i, a, c = OPTFIX[k]; assert opts[i] == a or a in opts[i], k; opts[i] = opts[i].replace(a, c)
    stem = stem.replace(EXPL, '')
    if k in MDT: stem = stem + MDT[k]
    def fx(s):
        s = s.replace('H₁N₁', 'H1N1').replace('H₃N₂', 'H3N2')
        if b == 'J': s = DL.sub(lambda m: m.group(1).upper() + '-', s)
        return s
    stem = fx(stem); opts = [fx(o) for o in opts]
    lg = []; stem = sup_fix(stem, lg); opts = [sup_fix(o, lg) for o in opts]
    if lg: log.append((k, lg))
    ans = [L.index(q['ans'])]; at = ''
    if k in ANSFIX: ans = sorted(L.index(c) for c in ANSFIX[k][0]); at = ANSFIX[k][1]
    elif k in NOTE: at = NOTE[k]
    imgs = []
    if k in FIG:
        fn = crop(FIG[k]); imgs = [assets.get(os.path.basename(fn), os.path.basename(fn))]  # 圖片填檔名，mkzip.py 打包
    s = q['set']
    if b == 'J':
        src = JSRC; tag = f'出處:{tagsafe(JSRC)}/Chapter {s:02d} {tagsafe(JCH[s])}'
        id_ = f'jmm28e-c{s:02d}-{q["n"]:03d}'; srcl = f'{JSRC} Chapter {s} 第{q["n"]}題'
    elif isinstance(s, int):
        src = LSRC; tag = f'出處:{tagsafe(LSRC)}/Chapter {s:02d} {tagsafe(LCH[s])}'
        id_ = f'lev18e-c{s:02d}-{q["n"]:03d}'; srcl = f'{LSRC} Chapter {s} 第{q["n"]}題'
    elif s == 'XIII':
        tag = f'出處:{tagsafe(LSRC)}/Part 13 USMLE (National Board) Practice Questions'
        id_ = f'lev18e-p13-{q["n"]:03d}'; srcl = f'{LSRC} Part XIII 第{q["n"]}題'
    else:
        blk = s[-1]
        tag = f'出處:{tagsafe(LSRC)}/Part 14 USMLE (National Board) Practice Examination'
        id_ = f'lev18e-p14b{blk}-{q["n"]:02d}'; srcl = f'{LSRC} Part XIV Block {"One" if blk == "1" else "Two"} 第{q["n"]}題'
    tg = [tag] + tags_for(dict(q, stem=stem, opts=opts))
    if k in ANSFIX: tg.append('備註:答案更正')
    packs[b].append({'id': id_, 'type': 'single', 'src': srcl, 'stem': stem, 'options': opts, 'answer': ans, 'anyOf': len(ans) > 1,
                     'answerText': at, 'explanation': '', 'images': imgs, 'tags': tg, 'createdAt': BASE[b] + len(packs[b]), '_key': k})
for b, fn in (('J', 'jpack.json'), ('L', 'lpack.json')):
    P = packs[b]
    json.dump([{k: v for k, v in p.items() if k != '_key'} for p in P], open(fn, 'w'), ensure_ascii=False)
    print(fn, len(P), 'questions,', sum(1 for p in P if p['images']), 'with images,', sum(1 for p in P if '|---' in p['stem']), 'tables')
json.dump({p['_key']: p['tags'] for b in packs for p in packs[b]}, open('tagmap.json', 'w'), ensure_ascii=False)
print('images', sorted(set(cache.values())))
for k, lg in log[:40]: print('FIX', k, lg)
print('fix count', len(log))
