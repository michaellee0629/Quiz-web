#!/usr/bin/env python3
"""把題目包打包成可以在做題系統「帳號 → 從檔案匯入」選的 zip。

用法
  python3 mkzip.py pack <題目包.json> <圖片資料夾>... -o <輸出.zip>
      檢查 images 用到的每個檔名都找得到，打包成
        questions.json   題目包（原樣）
        images/<檔名>     用到的圖片
      網頁匯入時會依內容雜湊重新命名，並依題目公開或鎖定放到 pub/ 或 lock/，
      所以不同次匯入的檔名重複也沒關係。

題目包裡可以有 pub:true/false 指定公開或鎖定；沒寫就依出處自動決定
（醫師國考或沒有出處 → 公開；其他出處 → 鎖定）。
"""
import json, os, sys, zipfile

IMG_EXT = ('.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg')

def scan(dirs):
    m = {}
    for d in dirs:
        for f in sorted(os.listdir(d)):
            if f.lower().endswith(IMG_EXT):
                if f in m and os.path.getsize(m[f]) != os.path.getsize(os.path.join(d, f)):
                    sys.exit(f'檔名重複但內容不同：{m[f]} 和 {os.path.join(d, f)}')
                m[f] = os.path.join(d, f)
    return m

def main(a):
    if len(a) >= 2 and a[0] == 'assets':
        m = scan(a[1:])
        json.dump({f: f for f in m}, open('assets.json', 'w'), ensure_ascii=False, indent=0)
        print(f'assets.json：{len(m)} 張圖片')
        return
    if len(a) >= 4 and a[0] == 'pack' and '-o' in a:
        i = a.index('-o'); out = a[i + 1]; pack = a[1]; dirs = a[2:i]
        items = json.load(open(pack, encoding='utf-8'))
        if not isinstance(items, list): sys.exit('題目包必須是 JSON 陣列')
        m = scan(dirs); used, miss = set(), []
        for q in items:
            for im in q.get('images') or []:
                if not isinstance(im, str) or im.startswith(('data:', 'pub/', 'lock/')): continue
                if im in m: used.add(im)
                else: miss.append(f"{q.get('id')}:{im}")
        if miss: sys.exit(f'找不到 {len(miss)} 張圖片：' + ' '.join(miss[:20]))
        with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('questions.json', json.dumps(items, ensure_ascii=False))
            for f in sorted(used): z.write(m[f], 'images/' + f, compress_type=zipfile.ZIP_STORED)
        n_set = sum(1 for q in items if not q.get('op'))
        print(f'{out}：{len(items)} 筆（題目 {n_set}、其他操作 {len(items) - n_set}），圖片 {len(used)} 張，'
              f'{os.path.getsize(out) / 1e6:.1f} MB')
        return
    sys.exit(__doc__)

if __name__ == '__main__':
    main(sys.argv[1:])
