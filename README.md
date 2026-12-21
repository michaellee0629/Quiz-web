# 做題系統（Quiz-web）

醫學考試題庫練習網站：依科目、出處、年份挑題目來做，練習或模擬考，作答後看答案與詳解、寫自己的筆記。

- 網頁放在 **GitHub Pages**：https://michaellee0629.github.io/Quiz-web/
- 題目、筆記、作答紀錄、圖片放在 **Supabase**，這個 repo 裡**沒有任何題目**。
- 題目分「公開」和「鎖定」：公開題所有人都看得到；鎖定題只有白名單上的帳號登入後看得到（題目和圖片都是）。

## 檔案結構

```
index.html        頁面骨架
css/app.css       全部樣式
js/lib/           第三方程式庫（supabase-js、marked、DOMPurify）
js/config.js      Supabase 專案網址與 publishable key
js/supa.js        Supabase 連線、登入身分、資料存取、圖片
js/core.js        小工具、狀態、標籤、題目資料模型、篩選、個人資料存取
js/practice.js    頁首、外觀設定、整頁 render、使用說明、做題首頁
js/picker.js      選題目做
js/notes.js       Markdown 顯示、筆記編輯器、「我的筆記」頁
js/session.js     作答中、結果、作答紀錄、錯題本
js/bank.js        題庫管理、題目編輯器、手動匯入、匯出、完整備份
js/events.js      全頁事件處理
js/qload.js       題目下載與瀏覽器快取
js/account.js     帳號（登入、登出）、管理員從檔案匯入
js/sync.js        題目包、啟動（最後載入）
tags.json         標籤設定：科目頁籤、標籤順序、英文名稱
katex/            公式顯示（需要時才載入）
```

## 安全性重點

- `js/config.js` 裡的 **publishable key**（`sb_publishable_…`）本來就是公開的，安全性靠資料庫的 RLS 規則。
- **secret key**（`sb_secret_…`）絕對不能放進這個 repo。
- 這個 repo 是公開的：不要把題目包、備份 zip 上傳到這裡。

## Supabase 設定（SQL Editor 執行，已做過的不用重做）

### 1. 資料表與權限

```sql
create table public.questions (
  id         text primary key,
  data       jsonb not null,
  is_public  boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.members (
  email text primary key,
  role  text not null default 'reader' check (role in ('reader','admin'))
);
create table public.user_data (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key        text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.questions enable row level security;
alter table public.members   enable row level security;
alter table public.user_data enable row level security;
grant select on public.questions to anon, authenticated;
grant insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.members, public.user_data to authenticated;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.members where email = lower(auth.jwt() ->> 'email')
$$;

create policy "公開題所有人可讀" on public.questions for select to anon, authenticated using (is_public);
create policy "白名單可讀鎖定題" on public.questions for select to authenticated using (public.my_role() is not null);
create policy "管理員可改題目" on public.questions for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "看得到自己的身分" on public.members for select to authenticated using (email = lower(auth.jwt() ->> 'email'));
create policy "管理員管理白名單" on public.members for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "只有本人" on public.user_data for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
```

### 2. 更新時間、圖片

```sql
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger questions_touch before update on public.questions
  for each row execute function public.touch_updated_at();
create trigger user_data_touch before update on public.user_data
  for each row execute function public.touch_updated_at();
create index if not exists questions_updated_at on public.questions (updated_at desc);

insert into storage.buckets (id, name, public) values ('qimg', 'qimg', false)
  on conflict (id) do nothing;
create policy "公開題圖片所有人可讀" on storage.objects for select to anon, authenticated
  using (bucket_id = 'qimg' and (storage.foldername(name))[1] = 'pub');
create policy "鎖定題圖片白名單可讀" on storage.objects for select to authenticated
  using (bucket_id = 'qimg' and (storage.foldername(name))[1] = 'lock' and public.my_role() is not null);
create policy "管理員管理圖片" on storage.objects for all to authenticated
  using (bucket_id = 'qimg' and public.my_role() = 'admin')
  with check (bucket_id = 'qimg' and public.my_role() = 'admin');
```

### 3. 登入

Authentication → URL Configuration：Site URL 填網站網址，Redirect URLs 加 `網站網址**`。

## 日常管理

- **開放某人看鎖定題**：Supabase → Table Editor → `members` → Insert row，email 填小寫，role 填 `reader`。對方重新整理網頁就生效。移除就刪掉那一列。
- **公開／鎖定**：題目編輯器裡的「誰看得到這題」，或在題庫管理勾選多題後按「設為公開／設為鎖定」。沒指定時依出處自動決定：醫師國考或沒有出處 → 公開；其他出處 → 鎖定。
- **匯入題目**：管理員登入 → 右上角帳號 → 從檔案匯入。可以選「完整備份」的 zip，或題目包（`.json`，或含 `questions.json` 與 `images/` 的 `.zip`）。題目包格式見 `js/sync.js` 開頭。
- **備份**：題庫管理 → 完整備份。
