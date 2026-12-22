# usage: python3 validate.py pack.json tags.json --id '<regex>' --src '<出處前綴>'
import json, re, sys
args = sys.argv[1:]; sys.argv = sys.argv[:1]
def opt(k, d=None): return args[args.index(k) + 1] if k in args else d
PACK = args[0] if args and not args[0].startswith('--') else 'gpack.json'
TAGS = args[1] if len(args) > 1 and not args[1].startswith('--') else 'tags.json'
IDRE = opt('--id', r'[a-z0-9]+-[a-z0-9-]+'); SRCP = opt('--src', '')
from validate_pack import SUPSUB
P = json.load(open(PACK)); order = json.load(open(TAGS)); order = set(order['order'] if isinstance(order, dict) else order)
E, W = [], []
ids = set()
TROW = re.compile(r'^\s*\|.*\|\s*$'); TSEP = re.compile(r'^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$')
MENT = re.compile(r'\b(figure|graph|diagram|curves?|tracing|recordings? (shown|below|above)|shown (above|below)|above (ECG|table)|following (table|ECG|figure))\b', re.I)
for q in P:
    i = q['id']
    if i in ids: E.append((i, 'dup id'))
    ids.add(i)
    if not re.fullmatch(IDRE, i): E.append((i, 'id format'))
    st, op = q['stem'], q['options']
    if not st.strip(): E.append((i, 'empty stem'))
    if len(op) < 2 or any(not o.strip() for o in op): E.append((i, 'options'))
    for o in op:
        if re.match(r'^\s*[\(（]?[A-L][\)）]\s', o): E.append((i, 'option code: ' + o[:20]))
    a = q['answer']
    if not a or a != sorted(set(a)) or any(x >= len(op) or x < 0 for x in a): E.append((i, 'answer'))
    if q['anyOf'] != (len(a) > 1): E.append((i, 'anyOf'))
    if '備註:答案更正' in q['tags'] and not q['answerText']: E.append((i, 'correction w/o note'))
    src = [t for t in q['tags'] if t.startswith('出處:')]
    if len(src) != 1 or not src[0].startswith('出處:' + SRCP): E.append((i, 'src tag'))
    sub = [t for t in q['tags'] if t.startswith('科目:')]
    if not sub or any(t not in order for t in sub): E.append((i, 'subject tag'))
    for im in q['images']:
        if not re.fullmatch(r'(?:(?:pub|lock)/)?[A-Za-z0-9_\-.]+\.(?:png|jpe?g|gif|webp|svg)', im): E.append((i, 'image id'))
    allt = st + '\n' + '\n'.join(op)
    if re.search(r'[\t\x07⁣-\xad]', allt): E.append((i, 'control/PUA char'))
    if re.search(r'[^\n ]  +[^\n ]', allt): W.append((i, 'double space'))
    for m in SUPSUB.finditer(allt): E.append((i, 'sup/sub: ' + m.group(0)))
    lines = st.split('\n')
    for k, l in enumerate(lines):
        if TROW.match(l) and not (TSEP.match(l) or (k + 1 < len(lines) and TSEP.match(lines[k + 1])) or (k > 0 and TROW.match(lines[k - 1]))):
            E.append((i, 'bad table row'))
    if re.search(r'(^|\s)[A-L]\)(\s|$)', st): W.append((i, 'stray option letter in stem'))
    if re.search(r'Questions? \d+(–\d+| and \d+)?\s*$', st.split('\n')[0]): W.append((i, 'group header remnant'))
    if MENT.search(st) and not q['images'] and '|---' not in st: W.append((i, 'mentions figure, no image'))
    if re.search(r'\b(\w+) \1\b', allt) and not re.search(r'\b(No|Yes|Normal|Increased|Decreased|Same|None|Increase|Decrease|Contract|Relax|Shared|Strengthen|Weaken|Inward|Outward|High|Low|Higher|Lower|Highest|Lowest|Reduced|that|had)\b \1', allt): W.append((i, 'repeated word'))
print('questions', len(P), 'ERRORS', len(E), 'WARNINGS', len(W))
for e in E[:60]: print('E', *e)
for w in W[:80]: print('W', *w)
