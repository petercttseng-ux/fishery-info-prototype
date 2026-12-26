# 農業部水產試驗所 漁場資訊服務系統（試辦版）

> 展示與測試用，非正式服務，請勿用於航行。試辦期間只使用測試船名與測試資料。

| 網頁 | 用途 |
|---|---|
| [index.html](https://petercttseng-ux.github.io/fishery-info-prototype/) | 功能展示。漁船與漁獲為模擬，資料只存在瀏覽器 |
| [pilot.html](https://petercttseng-ux.github.io/fishery-info-prototype/pilot.html) | 雲端試辦版。漁船端回傳真實 GPS 與漁獲，管理端約 5 秒更新一次 |

漁船端可直接開啟 `pilot.html#ship`，管理端開啟 `pilot.html#admin`。

## 啟用雲端（Supabase）

1. 在 [Supabase](https://supabase.com/dashboard) 建立專案，區域選東京或新加坡。資料庫密碼請自行保管。
2. 開啟 **SQL Editor**，貼上 [`supabase/schema.sql`](supabase/schema.sql) 全文並執行。
3. 在 **Authentication > Users** 新增一個管理帳號（電子郵件與密碼）。
4. 開啟 [`supabase/add_staff.sql`](supabase/add_staff.sql)，把電子郵件換成該帳號，在 SQL Editor 執行。請勿把改過的檔案上傳回這裡。
5. 建議在 Authentication 的登入設定中關閉開放註冊。即使未關閉，未列入管理者名單的帳號也讀不到資料。
6. 把專案網址與 **publishable key** 填入 [`config.js`](config.js)。這把金鑰可以公開。**絕不可填入 secret key 或 service_role key。**

## 新增漁船

1. 管理端登入後，在「漁船管理」新增漁船，取得 10 碼啟用碼（7 天有效，使用一次後失效）。
2. 船上的手機或平板開啟漁船端，輸入啟用碼，並允許使用位置。
3. 船位依設定間隔上傳。斷線時先存在裝置，連線後補傳。

## 自動更新

由 [GitHub Actions](https://github.com/petercttseng-ux/fishery-info-prototype/actions/workflows/update.yml) 執行，不需要開啟任何電腦。

- 每天約 05:37、11:22、17:22、23:22（臺灣時間）執行。每次更新氣象海象；水溫、水色與海流超過 18 小時未更新時一併更新。
- 水溫、水色與海流需要 Copernicus Marine 帳號。請在儲存庫的 Settings > Secrets and variables > Actions 新增 `COPERNICUSMARINE_SERVICE_USERNAME` 與 `COPERNICUSMARINE_SERVICE_PASSWORD`。未設定時只更新氣象海象。
- 某項下載失敗時，網站沿用上次的資料，該次執行會標示為失敗。
- 儲存庫 60 天沒有變動時，GitHub 會停用排程，須到上面的頁面重新啟用。

## 限制

- 網頁定位時須保持頁面開啟。鎖定螢幕或切換程式後可能停止回報，正式版應改為 Android 程式。
- 管制區派送與速報只在展示版，試辦版尚未接上雲端。
- 所有管理帳號權限相同，可看到全部船位與漁獲。
- 海流預報只到更新後約 3 天，超過時畫面會提示。
- Supabase 免費專案閒置一週會暫停。

## 資料來源

- 水溫與水色：Generated using E.U. Copernicus Marine Service Information（OSTIA、ODYSSEA、Ocean Colour）。圖面經重新取樣與鋒面計算。
- 海流：Generated using E.U. Copernicus Marine Service Information（Global Ocean Physics Analysis and Forecast，1/12°）。為數值模式結果，近岸誤差較大。
- 氣象與海象：中央氣象署氣象資料開放平臺，依政府資料開放授權條款使用。
- 海岸線：Natural Earth。
