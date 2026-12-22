# 建立斷字字典 vocab.json（book_dehy.py 用）：python3 book_vocab.py book.pdf
import fitz, re, collections, json, sys
d = fitz.open(sys.argv[1] if len(sys.argv) > 1 else 'book.pdf')
txt = '\n'.join(p.get_text() for p in d).replace('\xad', '')
txt = re.sub(r'\S+-\s*\n\s*\S+', ' ', txt)   # 行尾斷字的詞不算
c = collections.Counter()
for t in re.findall(r"[A-Za-z0-9α-ω]+(?:[-–][A-Za-z0-9α-ω]+)*", txt):
    c[t.lower()] += 1
json.dump(c, open('vocab.json', 'w')); print(len(c), 'words')
