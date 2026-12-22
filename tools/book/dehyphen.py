"""行尾連字號還原（需要先用 vocab.py 產生 vocab.json）
fix(s)          ：處理抽題時以 U+2063 標記的行尾斷字（book_ext 系列用）
joinlines(lines)：把多行文字接成一段，同時判斷行尾的「-」要不要保留（lx.py 系列用）
"""
import json, re
V = json.load(open('vocab.json'))

KEEP={'and|down','double|stranded','membrane|permeant','year|old'}
def fix(s, log=None):
    def r(m):
        L,R=m.group(1),m.group(2)
        lw=re.findall(r'[A-Za-z0-9α-ω]+$',L); rw=re.findall(r'^[A-Za-z0-9α-ω]+',R)
        lw=lw[0] if lw else ''; rw=rw[0] if rw else ''
        j=(lw+rw).lower(); h=(lw+'-'+rw).lower()
        if lw+'|'+rw in KEEP: out=L+'-'+R
        elif V.get(j,0)>0: out=L+R
        elif V.get(h,0)>0: out=L+'-'+R
        else: out=L+R
        if log is not None and out.find('-',len(L)-1, len(L)+1)>=0: log.append(out)
        return out
    return re.sub(r'(\S*)⁣(\S*)',r,s)

FH = {'histamine|mediated','and|flare','human|to','versus|host','low|budget','avium|complex'}
FJ = {'Sun|day'}
amb = []
def joinlines(lines):
    out = ''
    for l in lines:
        l = l.replace(' ', ' ').replace(' ', ' ').replace('\t', ' ')
        l = re.sub(r'[  ]+', ' ', l).strip()
        if not out: out = l; continue
        if re.search(r'[-\xad]$', out) and re.match(r'[A-Za-z0-9α-ω]', l):
            L = out[:-1]; lw = (re.findall(r'[A-Za-z0-9α-ω]+$', L) or [''])[0]; rw = (re.findall(r'^[A-Za-z0-9α-ω]+', l) or [''])[0]
            j = (lw + rw).lower(); h = (lw + '-' + rw).lower()
            vj, vh = V.get(j, 0), V.get(h, 0)
            if out.endswith('\xad'): out = L + l
            elif lw + '|' + rw in FH: out = L + '-' + l
            elif lw + '|' + rw in FJ: out = L + l
            elif vh > vj: out = L + '-' + l
            elif vj > 0: out = L + l
            elif not lw: out = L + '-' + l
            elif re.search(r'\d', lw + rw) or rw[:1].isupper() or lw[:1].isupper() and len(lw) <= 4: out = L + '-' + l; amb.append(lw + '-' + rw)
            else: out = L + l; amb.append(lw + '|' + rw)
        elif out.endswith(('–', '—', '/')): out = out + l
        else: out = out + ' ' + l
    out = out.replace('\xad', '')
    return re.sub(r' {2,}', ' ', out).strip()
