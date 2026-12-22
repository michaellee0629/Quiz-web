# 教科書題目匯入工具

共用的讀取、打包、匯入步驟在 `tools/README.md` 第 4 節。這裡只寫教科書流程的工具。

## 下載與放置

從 `git clone` 下來的 repo 複製以下檔案，全部放在同一個工作資料夾的同一層：

- `tools/book/` 的所有 `.py`
- `tools/common/validate_pack.py`（提供 `sup_fix`、`SUPSUB`）、`tools/common/mkzip.py`（打包）
- `tags.json`
- 一份最接近新書排版的範例（`tools/book/examples/`），改寫後存成下表的本機檔名

| 本機檔名 | 用途 | 通用？ |
|---|---|---|
| `ext.py` | 抽題（從範例改寫）→ graw.json / gans.json | 依新書改 |
| `lx.py` | 用 get_texttrace 組行、找欄界、分帶排序（Jawetz、Levinson 的抽題用） | 通用 |
| `build.py` | graw + gans → gq.json：題組情境、共用選項、圖合併、提到圖卻沒圖的檢查；讀 gfix.json 手動修正 | 大致通用 |
| `ann.py` | 把每題的圖框和題號畫在頁面上，拼成 sheet 一次檢查圖有沒有掛錯題 | 通用 |
| `rev.py` | 精簡列印題目＋選項＋答案（逐題審答案用）：`python3 rev.py I,II` | 通用 |
| `aexp.py` | 印出某題原書詳解：`python3 aexp.py V-23`（從 ext.py 讀單元頁碼範圍） | 依新書改 |
| `vocab.py` + `dehyphen.py` | 行尾斷字還原（double-stranded 保留、accumulation 接回） | 通用 |
| `tags.py` | 科目標籤（從範例改寫） | 依新書寫 |
| `mk.py` | 套答案更正、題幹與選項修正、Markdown 表格、裁圖、產生題目包（從範例改寫設定區；images 會直接填裁圖檔名） | 依新書改 |
| `validate.py` | 驗證題目包：`python3 validate.py pack.json tags.json --id '<regex>' --src '<出處前綴>'` | 通用 |

範例對照：

| 範例 | 書 | 用到 |
|---|---|---|
| `guyton_ext.py`、`guyton_tags.py`、`guyton_mk.py` | Guyton & Hall Physiology Review 3e | build、dehyphen |
| `jawetz_ext.py`、`levinson_ext.py`、`micro_tags.py`、`micro_mk.py` | Jawetz 28e、Levinson 18e | lx |

## 踩過的坑

Guyton：表格選項（列首單獨「A)」）、全寬題幹打亂雙欄順序、題號漏句點（「98\t」）、「=」被抽成「−」、兩層表頭、原書答案字母與詳解不符或兩題詳解對調、題目互相引用的題號錯誤。

Jawetz 28e／Levinson 18e：
- get_text 會漏掉整行文字（Levinson Part XIII），改用 page.get_texttrace() 組行；欄界用每頁覆蓋率找溝槽，右欄題號懸掛在溝槽裡要歸右欄。
- 段落標題（MyriadPro-Black）把頁面切成水平帶：帶內先左欄再右欄（Part XIII 一節結束、下一節開始在同頁）。
- 章末摘要用 Myriad、內文 9.7pt、題目 9pt：用字型＋字級過濾，否則摘要／內文會黏進選項。
- Part XIII 配合題（Questions X–Y、EMQ 無標頭）、CASE 情境（8.7pt 的中途補充敘述要併進後續題的情境）、答案表散落各欄。
- 跨章題號互引錯誤（Levinson Ch37 Q11、Ch52 Q10）、頁碼殘留（733、775）、H₁N₁ 誤判下標。
- 選項開頭是學名縮寫（E. coli、B. fragilis）時，不要當成選項代號去掉。
