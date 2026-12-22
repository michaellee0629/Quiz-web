# 做題系統：結構與共用流程（給 Claude）

這份是做題系統的總說明。匯入國考題、匯入教科書題、重新分類這三個 skill 的共用步驟都寫在這裡，skill 裡只寫各自特有的部分。

- 網站：https://michaellee0629.github.io/Quiz-web/ （GitHub Pages）
- 程式：GitHub repo `michaellee0629/Quiz-web`（**公開**），網站檔案在根目錄，工具在 `tools/`
- 資料：Supabase（題目、成員、個人資料、圖片）。**Claude 的工作環境連不到 Supabase**，所以：
  - 讀題庫：請使用者在網站「帳號 → 下載題庫資料」，把 `qbank-export-日期.json` 交給你。
  - 寫題庫：做成 zip 或 json 交給使用者，他在網站「帳號 → 從檔案匯入」選檔。網頁會寫入並逐題讀回比對，顯示結果。
- 舊的 claude.ai artifact「做題系統」已經不用，不要再寫進去。

**repo 是公開的**：題目、題目包、題庫資料、備份都不能放進 repo。只有網站程式、`tags.json`、`tools/` 的腳本可以。

---

## 1. 檔案結構

```
index.html            頁面骨架（只有 HTML 和載入順序）
css/app.css           全部樣式
js/lib/               第三方程式庫：supabase-js、marked、DOMPurify
js/config.js          Supabase 網址與 publishable key（可公開；secret key 絕對不能放）
js/supa.js            Supabase 連線、登入身分、資料存取（db.doc 包裝）、圖片（signed URL、上傳）
js/core.js            小工具、狀態 S、標籤處理、題目資料模型（normQ、qData）、篩選、個人資料存取
js/practice.js        頁首、外觀設定、整頁 render()、使用說明、做題首頁
js/picker.js          選題目做（依範圍／依出處）
js/notes.js           Markdown 顯示、筆記編輯器與表格工具、「我的筆記」頁
js/session.js         作答中、結果、作答紀錄、錯題本
js/bank.js            題庫管理、題目編輯器、手動匯入（貼文字／JSON）、匯出、完整備份
js/events.js          全頁事件處理（點擊、輸入、鍵盤）
js/qload.js           題目下載與瀏覽器快取（IndexedDB）
js/account.js         帳號（登入、登出）、成員管理、下載題庫資料、從檔案匯入
js/sync.js            題目包操作（applyOp、checkOp）、啟動 boot()（最後載入）
tags.json             標籤設定（見第 5 節）
katex/                公式顯示，需要時才載入
tools/                Claude 用的工具（本資料夾）
```

js 檔都是一般 script，共用同一個全域範圍，載入順序寫在 index.html。每個 view 是一個回傳 HTML 字串的函式（例如 `viewPractice()`）；按鈕用 `data-act`，處理在 `events.js`（帳號相關在 `account.js`）。

### 改程式的流程

1. `git clone --depth 1 https://github.com/michaellee0629/Quiz-web` 拿最新版。
2. 改好後用 Playwright 測（repo 裡沒有測試；把 `js/lib/supabase.js` 換成假的 createClient 模擬資料庫，至少測沒登入、成員、管理員三種身分，console 不能有錯誤）。
3. 交付：
   - session 裡有這個 repo 的推送權限（add_repo 的 push）：commit 後**先問使用者**再 push。
   - 沒有：把改過的檔案照原路徑打包成 zip，請使用者到 repo 按 Add file → Upload files 拖進去（同名檔案會被取代），Commit changes。
4. GitHub Pages 1～2 分鐘後更新；請使用者 ⌘+Shift+R 強制重新整理。

## 2. 資料庫（Supabase）

| 表／位置 | 內容 | 誰能讀／寫 |
|---|---|---|
| `questions` | 每題一列：`id`、`data`（題目 JSON）、`is_public`、`grp`（書名＝出處標籤第一段，資料庫自動算）、`updated_at` | 公開題所有人讀；鎖定題：全部成員、管理員、被開放這本書的部分成員讀；管理員寫 |
| `members` | `email`、`role`（`reader`＝成員（全部）、`partial`＝成員（部分）、`admin`＝管理員） | 本人讀自己那列；管理員讀寫全部 |
| `member_books` | `email`、`grp`：部分成員可以看哪幾本書 | 本人讀自己的；管理員讀寫全部 |
| `user_data` | `user_id`、`key`（題目 id＝筆記收藏錯題本；`_h/s/<id>`＝作答紀錄）、`data` | 只有本人 |
| Storage `qimg`（私有） | `pub/<雜湊>.<副檔名>` 公開題圖片；`lock/…` 鎖定題圖片 | pub 所有人讀；lock：看得到引用它的題目才讀得到；管理員寫 |

規則（RLS）和建表 SQL 在根目錄 `README.md`。免費方案上限：資料庫 500 MB、Storage 1 GB。

## 3. 題目格式

```json
{"id":"moex-116-1-2302-005","type":"single","src":"116-1 醫學(四) 第5題",
 "stem":"題幹","options":["A選項","B選項","C選項","D選項"],
 "answer":[2],"anyOf":false,"answerText":"","explanation":"","images":["q4_005.png"],
 "tags":["出處:醫師國考二階/116年第一次","科目:小兒神經科"],"createdAt":1791000000284}
```

- `answer`：選項索引（A=0），由小到大，不可為空。多個答案皆給分時 `anyOf:true`。
- `images`：題目包裡填 zip 的 `images/` 底下的**檔名**；匯入時網頁會換成 Storage 路徑（`pub/…`、`lock/…`）。已經在 Storage 的圖片就直接填路徑。
- `pub`（選填）：`true` 公開、`false` 鎖定。沒寫就依出處自動決定：醫師國考或沒有出處 → 公開；其他出處（教科書、題庫書）→ 鎖定。
- `tags`：`分類:名稱`，用 `/` 分層。名稱不能有 `、` `,` `，` `;`（會被拆成多個標籤）。科目標籤一律要在 tags.json 的 `order` 裡。
- `createdAt`：決定「題庫管理」的排序。新題目用題庫資料檔裡最大的 createdAt，進位到下一個 10⁹ 的整數倍當 BASE，再加序號。
- 題幹、選項、詳解只支援純文字（換行保留）、`**粗體**` 和 Markdown 表格（表頭、`|---|`、資料列，前後各空一行，儲存格內不換行）。**不支援**上下標語法和 LaTeX，上下標一律用 Unicode（Na⁺、HCO₃⁻、Ca²⁺、PaCO₂、10⁹/L）；沒有 Unicode 的字母下標用 `_`（I_Kr、V_max）。完整 Markdown 和 LaTeX 只在「我的筆記」裡有效。

## 4. 共用流程：讀取、打包、匯入

### 4.1 題目包格式

一個 JSON 陣列，每個元素一題：

| 元素 | 作用 |
|---|---|
| `{id, ...題目欄位}` | 新增，或整題覆蓋（同一個 id 不會重複，只會覆蓋） |
| `{id, op:"patch", data:{欄位:值}}` | 只改部分欄位（例如 `data:{pub:false}` 把題目鎖起來） |
| `{id, op:"retag", removePrefix:"科目:XX學", add:[...]}` | 刪掉這個前綴底下所有標籤（含子層），再加上 add |
| `{id, op:"rename", map:{舊標籤:新標籤}}` | 標籤改名，子層一起改 |
| `{id, op:"delete", withNote:false}` | 刪除題目（withNote:true 一併刪掉匯入者自己的筆記） |
| `{id, op:"note", note:"…", force:false}` | 寫入匯入者自己的筆記（已有筆記時要 force 才覆蓋） |

### 4.2 步驟

1. **拿題庫資料**：請使用者在網站「帳號 → 下載題庫資料」，交給你 `qbank-export-日期.json`（`{exportedAt, count, questions:[{id, ...題目欄位, pub}]}`）。用它確認 id 沒用過、算 createdAt 的 BASE、撈要重新分類的題目。**這個檔有鎖定題，不能放進 repo。**
2. **驗證**：國考用 `common/validate_pack.py`，教科書用 `book/validate.py`，ERRORS 必須是 0，WARNINGS 逐條確認。兩者都吃 `tags.json`。
3. **打包**：
   - 有圖片的題目包：mkpack／mk 會把裁好的圖的**檔名**填進 images（不要留著舊流程的 assets.json）。驗證過後 `python3 mkzip.py pack pack.json <裁圖資料夾> -o <名稱>.zip`，它會確認每張圖都找得到。
   - 沒有圖片的（retag、patch）：直接交 `.json`。
   - 檔名用英數，例如 `moex-110-1.zip`、`retag-physio-1.json`。
4. **交給使用者**：用 SendUserFile 傳檔，請他到網站「帳號 → 從檔案匯入」選這個檔，頁面開著直到顯示「完成 ✓」，再把匯入記錄最後幾行（尤其是 ⚠ 那幾行）貼回來。重匯同一個檔是安全的。
5. **確認結果**：匯入記錄會寫「題目寫入並讀回確認 N／N 題」和「其他操作：成功、目標不存在略過、讀回確認」。
   - 有對不上的、圖片沒上傳成功的：查原因，修好後重新打包（可以只包那幾題）。
   - 要再核對內容：請他重新下載題庫資料給你比對。

只改一兩題時，也可以請使用者直接在網站的題目編輯器改。

## 5. 標籤設定 tags.json

```json
{"groups":[{"name":"基礎醫學","groups":[{"name":"","subjects":["解剖學",…]}]}, …],
 "order":["科目:生物化學","科目:生物化學/蛋白質和酵素的結構與功能",…],
 "names":{"基礎醫學":"Basic medical sciences",…}}
```

- `groups`：做題首頁的科目頁籤怎麼分組（科目名稱是 `科目:` 後面的第一段）。
- `order`：所有標籤的排列順序，也是「合法的科目標籤」清單。新的葉要加進來，放在同一層兄弟的後面。
- `names`：英文名稱。key 可以是完整標籤，也可以只是最後一段名稱；頁面先找完整標籤，再找最後一段。

tags.json 是 repo 裡的檔案，改法和改程式一樣（第 1 節「改程式的流程」）。用 Python 讀寫（`ensure_ascii=False, indent=1`），不要把整份內容貼進對話。**和它配套的題目包，要在 tags.json 上線後再請使用者匯入**，不然新標籤會暫時排在最後。

## 6. 備份

「題庫管理 → 完整備份」（管理員）會在瀏覽器裡把全部題目（`questions.json`，題目包格式，含 id 與 pub）、圖片（`images/`）、`image-map.json`、`tags.json`、自己的筆記和作答紀錄打包成一個 zip 下載。還原：「帳號 → 從檔案匯入」選這個 zip。

## 7. 全庫稽核

`common/audit.py`：只產生報告、不改資料。用法寫在檔案開頭（吃「下載題庫資料」的檔案）。檢查選項、答案、科目標籤是否在 order 裡、提到圖卻沒附圖、承上題、頁首頁尾殘留、國考缺題號、疑似上下標遺失（`--sup`）。

## 8. 工具一覽

下載方式：`git clone --depth 1 https://github.com/michaellee0629/Quiz-web`（公開 repo，不用登入），把需要的腳本和 `tags.json` 複製到工作資料夾的同一層（不要保留子資料夾），因為腳本彼此用檔名 import。

| 資料夾 | 內容 |
|---|---|
| `common/` | `validate_pack.py`（國考題目包驗證，也提供 `sup_fix`／`SUPSUB` 給教科書流程用）、`mkzip.py`（打包成匯入用的 zip）、`audit.py`（全庫稽核） |
| `moex/` | 國考匯入：`prep.sh` 改名 → `ans.py` 答案 → `build.py`（用 `ext.py`）抽題 → `scan.py` 掃描問題 → `titles.py`／`dump.py` 看題目 → 寫 `cfg.py`、`tags.py`（照 `tags_example.py`）→ `crop.py`／`optimg.py` 裁圖 → `mkpack.py` 產生題目包 |
| `book/` | 教科書匯入：見 `book/README.md` |
| `book/examples/` | 已匯入過的書的專用腳本（Guyton、Jawetz、Levinson），寫新書時參考 |
