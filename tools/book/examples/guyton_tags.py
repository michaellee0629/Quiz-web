# 每題科目標籤（依單元與題目內容）
P = '科目:生理學/'
def rng(*a):
    s = set()
    for x in a:
        if isinstance(x, tuple): s |= set(range(x[0], x[1] + 1))
        else: s.add(x)
    return s

MOLBIO = '科目:生物化學/訊息大分子的結構、功能與複製'
CYTO = '科目:組織學/細胞學'
IMMU = '科目:免疫學'

def tags(unit, n):
    t = []
    if unit == 'I':
        t = [P + ('其他' if n in (7, 20, 21) else '細胞生理學')]
        if n in (1, 3, 4, 16, 18, 19, 23, 24): t.append(MOLBIO)
        if n in rng(6, (8, 15), 17, 22): t.append(CYTO)
    elif unit == 'II': t = [P + '細胞生理學']
    elif unit in ('III', 'IV'): t = [P + '心血管生理學']
    elif unit == 'V': t = [P + '腎臟生理學']
    elif unit == 'VI':
        t = [P + '其他']
        if n in rng(13, (17, 46), 48, 49, 51): t.append(IMMU)
    elif unit == 'VII': t = [P + '呼吸生理學']
    elif unit == 'VIII': t = [P + ('其他' if n == 2 else '呼吸生理學')]
    elif unit in ('IX', 'X', 'XI'): t = [P + '神經生理學']
    elif unit == 'XII': t = [P + '腸胃生理學']
    elif unit == 'XIII':
        if n in (3, 11, 12, 14, 18, 27, 29, 30): t = [P + '腸胃生理學']
        else: t = [P + '其他']
        bio = {8: '醣類代謝', 9: '醣類代謝', 10: '醣類代謝', 16: '生物能量學', 28: '醣類代謝',
               1: '脂質代謝', 42: '脂質代謝', 15: '蛋白質和胺基酸代謝', 17: '蛋白質和胺基酸代謝',
               26: '蛋白質和胺基酸代謝', 43: '蛋白質和胺基酸代謝', 32: '蛋白質和胺基酸代謝',
               22: '生物能量學', 25: '生物能量學', 33: '生物能量學', 27: '蛋白質和胺基酸代謝',
               35: '其他', 38: '其他', 39: '其他'}
        if n in bio: t.append('科目:生物化學/' + bio[n])
    elif unit == 'XIV':
        REPRO = rng(1, 5, 6, 10, 11, 12, 14, 16, 19, 20, 21, 22, 23, 26, 27, 28, 32, 33, 37, 40, 43, 45, 49, 50,
                    51, 54, 56, 57, 61, 63, 67, 69, 70, 71, 74, 76, 77, 78, 82, 83, 85, 86, 89, 92, 93, 96, 98,
                    100, 105, 108, 109, 113, 117, 118, 120, 123, 124, 125, 131, 135, 136, 139, 141, 145, 150)
        t = [P + ('生殖生理學' if n in REPRO else '內分泌生理學')]
        if n in (67, 85, 61): t.append(P + '內分泌生理學')
    elif unit == 'XV': t = [P + '其他']
    return t
