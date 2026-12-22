# gq.json -> 裁圖 (gimg/) + gpack.json
import json, re, os, sys, hashlib, fitz
sys.argv = sys.argv[:1]
from validate_pack import sup_fix
from tags import tags
from dehyphen import fix as dehy
Q = json.load(open('gq.json'))
order = json.load(open('tags.json'))['order']
ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV']
L = 'ABCDEFGHIJKLMNOP'
BASE = 1801000000000
UN = json.load(open('unitnames.json'))
SRC = 'Guyton & Hall Physiology Review 3e'
ANSFIX = {  # key: (new answer letters, note)
 'I-1': ('AB', '原書答案 A；A、B 皆可接受（miRNA 先在細胞核轉錄、經 Drosha 處理，再於細胞質由 Dicer 切成成熟 miRNA）。'),
 'II-2': ('C', '原書答案 E；依原書詳解（20＋10＋30＝60 mOsm/L）改為 C。'),
 'II-26': ('B', '原書答案 C；依原書詳解（傳導速度不受刺激強度影響）改為 B。'),
 'IV-65': ('D', '原書答案 A；依原書詳解（patent ductus 使 pulse pressure 增加）改為 D。'),
 'V-23': ('C', '原書答案 D；原書第 23、24 題詳解對調，依詳解改為 C。'),
 'V-24': ('D', '原書答案 C；原書第 23、24 題詳解對調，依詳解改為 D。'),
 'VII-5': ('D', '原書答案 E；依原書詳解（呼氣力量主要來自 rectus abdominis）改為 D。'),
 'VII-83': ('B', '原書答案 C；原書第 83、87 題詳解對調，依詳解改為 B。'),
 'VII-87': ('C', '原書答案 B；原書第 83、87 題詳解對調，依詳解改為 C。'),
 'X-75': ('B', '原書答案 A；依原書詳解（foliate papillae 位於舌側緣皺褶）改為 B。'),
 'XI-28': ('A', '原書答案 E；原書第 28、32 題詳解對調，依詳解（切斷 dorsal root）改為 A。'),
 'XI-32': ('E', '原書答案 A；原書第 28、32 題詳解對調，依詳解（Broca aphasia）改為 E。'),
 'XI-30': ('C', '原書答案 E；依原書詳解（意識中斷妨礙記憶鞏固）改為 C。'),
 'XI-116': ('E', '原書答案 A；原書第 116、122 題詳解對調，依詳解（phenylephrine）改為 E。'),
 'XI-122': ('A', '原書答案 E；原書第 116、122 題詳解對調，依詳解（globus pallidus）改為 A。'),
 'XI-119': ('B', '原書答案 D；依原書詳解（Golgi tendon organ）改為 B。'),
 'XII-58': ('E', '原書答案 C；原書第 58、60 題詳解對調，依詳解（proton pump inhibitor）改為 E。'),
 'XII-60': ('C', '原書答案 E；原書第 58、60 題詳解對調，依詳解（gastrin、ACh、histamine 直接作用）改為 C。'),
 'XIV-21': ('A', '原書答案 B；依原書詳解（排卵前必有 LH surge）改為 A。'),
 'XIV-70': ('A', '原書答案 D；依原書詳解（DHEAS 來自胎兒腎上腺）改為 A。'),
 'XIV-83': ('D', '原書答案 B；依原書詳解（出生後 aortic pressure 上升、右心房壓下降）改為 D。'),
}
NOTE = {
 'XIV-125': '原書答案 A；此題有爭議：出生後的 PDA 多為主動脈→肺動脈的左向右分流，動脈血氧通常正常。',
 'II-19': '原書選項 F 與 G 相同（原書如此）。',
}
STEMFIX = {
 'IV-13': ('maintained at 100 mm Hg', 'maintained at 50 mm Hg'),
 'V-31': ('described in Question 5', 'described in Question 22'),
}
OPTFIX = {
 'XII-19': ['Cyclic adenosine monophosphate (cAMP)', 'Cyclic guanosine monophosphate (cGMP)', 'Chloride absorption', 'Sodium absorption'],
 'XIII-41': ['Leptin', 'α-Melanocyte-stimulating hormone', 'PYY', 'Melanocortin-4 receptor antagonist', 'Ghrelin antagonist', 'Neuropeptide YY antagonist'],
 'VII-48': ['Oxygenated blood: %Hb-O₂ 100, Po₂ 104, O₂ content 15；Reduced blood: %Hb-O₂ 80, Po₂ 42, O₂ content 16',
            'Oxygenated blood: %Hb-O₂ 100, Po₂ 104, O₂ content 20；Reduced blood: %Hb-O₂ 30, Po₂ 20, O₂ content 6',
            'Oxygenated blood: %Hb-O₂ 100, Po₂ 104, O₂ content 20；Reduced blood: %Hb-O₂ 75, Po₂ 40, O₂ content 15',
            'Oxygenated blood: %Hb-O₂ 90, Po₂ 100, O₂ content 16；Reduced blood: %Hb-O₂ 60, Po₂ 30, O₂ content 12',
            'Oxygenated blood: %Hb-O₂ 98, Po₂ 140, O₂ content 20；Reduced blood: %Hb-O₂ 75, Po₂ 40, O₂ content 15'],
}
d = fitz.open('book.pdf'); os.makedirs('gimg', exist_ok=True)
assets = json.load(open('gassets.json')) if os.path.exists('gassets.json') else {}
imgcache = {}
def crop(figs):
    key = json.dumps(figs)
    if key in imgcache: return imgcache[key]
    from PIL import Image
    ims = []
    for f in figs:
        p = d[f['page']]; r = fitz.Rect(f['bbox']); r = fitz.Rect(r.x0 - 4, r.y0 - 4, r.x1 + 4, r.y1 + 4) & p.rect
        pix = p.get_pixmap(dpi=250, clip=r); ims.append(Image.frombytes('RGB', (pix.width, pix.height), pix.samples))
    W = max(i.width for i in ims); H = sum(i.height for i in ims) + 20 * (len(ims) - 1)
    c = Image.new('RGB', (W, H), 'white'); y = 0
    for i in ims: c.paste(i, (0, y)); y += i.height + 20
    if c.width > 1400: c = c.resize((1400, round(c.height * 1400 / c.width)), Image.LANCZOS)
    tmp = 'gimg/_t.png'; c.save(tmp, optimize=True)
    h = hashlib.sha256(open(tmp, 'rb').read()).hexdigest()[:12]
    fn = f'gimg/{h}.png'; os.replace(tmp, fn); imgcache[key] = fn
    return fn
MD = {
 'XIV-65': ('pH level:\n', 'pH level:\n\n| Measure | Value |\n|---|---|\n| Sodium | 137 mmol/L |\n| Bicarbonate | 14 mmol/L |\n| Free calcium | 2.8 mmol/L |\n| Potassium | 4.8 mmol/L |\n| pH | 7.16 |\n\n',
            'following values:\n', 'following values:\n\n| Measure | Value |\n|---|---|\n| Sodium | 138 mmol/L |\n| Bicarbonate | 22 mmol/L |\n| Free calcium | 2.3 mmol/L |\n| Potassium | 4.5 mmol/L |\n| pH | 7.34 |\n\n'),
}
TBL_ION = '\n\n| Intracellular (mM) | Extracellular (mM) |\n|---|---|\n| 140 K⁺ | 5 K⁺ |\n| 12 Na⁺ | 145 Na⁺ |\n| 5 Cl⁻ | 125 Cl⁻ |\n| 0.0001 Ca⁺⁺ | 5 Ca⁺⁺ |\n\n'
TBL_RAT = '\n\n| | Control | Hormone 1 | Hormone 2 |\n|---|---|---|---|\n| Pituitary | 12.9 | 8.0 | 14.5 |\n| Thyroid | 250 | 500 | 245 |\n| Adrenal glands | 40 | 37 | 85 |\n| Body weight | 300 | 152 | 175 |\n\n'
pack = []; log = []
for i, q in enumerate(Q):
    k = q['key']; u, n = q['unit'], q['n']
    stem = q['stem']; opts = list(q['opts'])
    if k in STEMFIX: a, b = STEMFIX[k]; assert a in stem, k; stem = stem.replace(a, b)
    stem = dehy(stem); opts = [dehy(o) for o in opts]
    if k in OPTFIX: opts = OPTFIX[k]
    if k in ('VII-6', 'VII-18'): opts = [re.sub(r'(?<=[A-Za-z]) − (?=[A-Za-z])', ' = ', o) for o in opts]
    if k == 'V-39': opts = [o.replace('NH⁺ Excretion', 'NH₄⁺ Excretion') for o in opts]
    nofig = False
    if k in MD:
        m = MD[k]
        for j in range(0, len(m), 2): assert m[j] in stem, k; stem = stem.replace(m[j], m[j+1], 1)
        nofig = True
    if k in ('II-3', 'II-4', 'II-5', 'II-6'):
        stem = stem.replace('The table above shows', 'The table below shows').replace('Questions 3–6.\n\n', 'Questions 3–6.' + TBL_ION, 1); nofig = True
    if k in ('XIV-151', 'XIV-152'):
        stem = stem.replace('Questions 151 and 152.\n\n', 'Questions 151 and 152.' + TBL_RAT, 1); nofig = True
    if nofig: q = dict(q, figs=[])
    stem = re.sub(r'\n{3,}', '\n\n', stem)
    stem = stem.replace('\xad', ''); opts = [o.replace('\xad', '').replace('；', '；') for o in opts]
    lg = []; stem = sup_fix(stem, lg); opts = [sup_fix(o, lg) for o in opts]
    if lg: log.append((k, lg))
    ans = [q['ans']]; at = ''
    if k in ANSFIX:
        ans = sorted(L.index(c) for c in ANSFIX[k][0]); at = ANSFIX[k][1]
    elif k in NOTE: at = NOTE[k]
    imgs = []
    if q['figs']:
        fn = crop(q['figs']); imgs = [assets.get(os.path.basename(fn), os.path.basename(fn))]  # 圖片填檔名，mkzip.py 打包
    tg = ['出處:' + SRC + f'/Unit {ROMAN.index(u)+1:02d} ' + UN[u]] + tags(u, n)
    for t in tg[1:]: assert t in order, (k, t)
    if k in ANSFIX: tg.append('備註:答案更正')
    pack.append({'id': f'ghpr3e-u{ROMAN.index(u)+1:02d}-{n:03d}', 'type': 'single', 'src': f'{SRC} Unit {u} 第{n}題',
                 'stem': stem, 'options': opts, 'answer': ans, 'anyOf': len(ans) > 1, 'answerText': at,
                 'explanation': '', 'images': imgs, 'tags': tg, 'createdAt': BASE + i})
json.dump(pack, open('gpack.json', 'w'), ensure_ascii=False)
print(len(pack), 'questions,', sum(1 for p in pack if p['images']), 'with images,', len(set(imgcache.values())), 'unique images')
for k, lg in log[:30]: print('FIX', k, lg)
print('fix count', len(log))
