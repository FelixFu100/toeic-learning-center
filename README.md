# TOEIC Learning Center — 個人化多益學習中心（PWA）

專為 **TOEIC 600 → 800+（長期 900）** 打造的個人化跨平台學習 PWA，一套程式碼即可安裝於 **Lenovo Idea Tab Pro（Android）**、**iPhone（iOS）** 與 **MacBook（macOS）**，支援離線學習、FSRS 智慧間隔複習、App 內英文發音，並支援 **Google 雲端硬碟資料庫同步**（以及選配 Supabase 雲端同步）。

- **線上 HTTPS PWA 網址**：https://felixfu100.github.io/toeic-learning-center/
- **Google 雲端硬碟資料庫資料夾**：`TOEIC Learning Center/toeic-learning-db.json`

## Google 雲端硬碟跨裝置同步（60 秒啟用）

1. 在您的 Google 雲端硬碟已自動建立 `TOEIC Learning Center` 資料夾，內含 `toeic-learning-db.json` 與 `Code.gs`。
2. 前往 https://script.google.com 點擊「新專案」，貼上 [google-drive/Code.gs](google-drive/Code.gs)（也可在 App「設定」頁一鍵複製）。
3. 點擊右上角「部署」→「新增部署作業」→ 選「網頁應用程式」（執行身分：`我`、誰可以存取：`所有人`；建議在程式碼內設定 `SYNC_TOKEN` 密碼保護）。
4. 複製產生的網址（`https://script.google.com/macros/s/.../exec`），貼到 Android 平板、iPhone、MacBook 的 App「設定 → Google 雲端硬碟資料庫同步」並點「立即同步」，三台裝置即可透過 Google 雲端硬碟雙向無損同步所有單字與 FSRS 進度！

---

## 核心功能（Phase 1 已實作）

1. **極簡跨平台 PWA 介面**：深色／淺色／跟隨系統模式；桌面版側邊導覽列、手機版底部導覽列，支援觸控滑動與鍵盤快捷鍵。
2. **首頁 Dashboard**：TOEIC 考試倒數（預設 `2027-02-21`）、今日新單字進度（預設 `20` 個）、到期複習數、不熟悉弱點數、連續學習天數、7 天學習趨勢與優先任務引導（到期複習 → 20 新單字 → 弱點驗收 → 實戰測驗）。
3. **每日 20 個新單字排程**：
   - 依 `Asia/Taipei` 時區運作，預設配置 **8 核心高頻 + 5 中階商務 + 4 中高階 + 3 固定搭配與片語**。
   - 內建 120 個原創校驗 TOEIC 600–900 單字（涵蓋商務、財務、HR、採購物流、製造品管與硬體研發工程英文）。
   - 嚴格去重與冪等機制（同一天重複觸發不重複產生），未完成的新單字自動保留至後續學習。
4. **互動式 FSRS 記憶卡**：
   - 正面隱藏答案；背面呈現詞性、繁體中文解釋、詞性變化、2–3 組固定搭配（皆可點擊發音）、TOEIC 例句與翻譯、近義詞、易混淆字與用法提醒。
   - 採用開源 **`ts-fsrs`** 演算法（忘記 / 困難 / 記得 / 熟悉），自動計算下次複習日、標記弱點、連續答錯 2 次以上提高優先權，並提供「今日弱點驗收」防無限循環機制、暫停／恢復與撤銷上次評分。
   - 鍵盤快捷鍵：`Space` 翻面、`P` 單字發音、`E` 例句朗讀、`1–4` 評分、`Z` 撤銷、`← / →` 切換卡片。
5. **真正 App 內英文語音播放（Web Speech API）**：
   - 支援美式 (`en-US`) / 英式 (`en-GB`)、語速 `0.65x–1.25x`（預設 `0.85x`）、裝置英文語音選取、自動播放開關（預設關閉），絕不跳轉 Google 翻譯或外部字典網站。
   - 內建 Safari / iOS / Android / Chrome 語音載入與手勢限制處理，並預留選用 TTS 備援端點。
6. **單字庫管理與批次匯入匯出**：
   - 英文／中文搜尋，依主題、詞性、難度、熟悉度、首次學習日期、收藏／弱點／到期篩選。
   - 支援 **TXT（UTF-8，含 ChatGPT 每日教材格式）、CSV、XLSX、JSON** 匯入與匯出，匯入前提供欄位對應、預覽、重複檢查與錯誤提示，並保留既有 FSRS 學習紀錄。
7. **離線學習與雲端同步**：
   - 採用 **IndexedDB（Dexie.js）** 作為離線優先儲存層，重開 App 或更新版本絕不清除進度；恢復網路自動同步離線佇列至 Supabase。
8. **實戰測驗預覽（Phase 2 架構就緒）與學習分析**：
   - 內建 8 題原創 TOEIC Part 5 預覽題（含完整詳解、文法公式、詞性分析與錯題本記錄），並預留完整資料庫 Schema。

---

## 本機開發啟動

環境需求：Node.js 20+、npm 10+。

```bash
# 1. 安裝相依套件
npm install

# 2. 複製環境變數範例（若僅在本機離線模式使用，可略過此步直接啟動）
cp .env.example .env

# 3. 啟動開發伺服器
npm run dev

# 4. 執行自動化測試
npm test

# 5. 建置正式版 PWA（含 Service Worker 與 Web App Manifest）
npm run build
npm run preview
```

---

## 雲端資料庫與跨裝置同步部署（Supabase + Vercel）

> **費用與條件說明**：以下服務均可在免費額度內啟動（每月 NT\$0）：
> - **Supabase Free Tier**：500MB PostgreSQL、50,000 MAU、Edge Functions 免費額度（注意：Free 專案若連續 7 天完全無請求會自動暫停，只要每天 08:00 排程有執行即保持活躍）。
> - **Vercel Hobby Plan**：個人非商業免費 HTTPS 託管與自動 CI/CD。
> - **GitHub Actions**：公開或私人 Repo 免費排程額度，用來於台灣時間 `08:00` 與 `20:30` 觸發 Supabase Edge Function。
> - 本階段 **不需任何付費 AI API**。

### 步驟 1：建立 Supabase 資料庫

1. 前往 [Supabase](https://supabase.com) 建立新專案（建議區域選 `Northeast Asia (Tokyo)` 或 `Singapore`）。
2. 在 **SQL Editor** 執行 [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql)，一次建立 14 張資料表、RLS 安全策略與 `assign_daily_vocabulary` 冪等 RPC。
3. 前往 **Project Settings → API** 複製 `Project URL` 與 `anon public key`，填入 `.env`（與 Vercel 環境變數）：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - 切勿將 `service_role` 金鑰暴露於前端。

### 步驟 2：設定 Web Push 與每日 08:00 / 20:30 背景推播

1. 產生 VAPID 金鑰組：
   ```bash
   npx web-push generate-vapid-keys
   ```
2. 將 **Public Key** 填入 `.env` 的 `VITE_VAPID_PUBLIC_KEY`。
3. 部署 [supabase/functions/daily-scheduler/index.ts](supabase/functions/daily-scheduler/index.ts) 至 Supabase Edge Functions，並在 Supabase Secrets 設定：
   - `VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT`（例如 `mailto:your@email.com`）
   - `CRON_SECRET`（自訂隨機密鑰）
4. 在 GitHub Repo Settings → Secrets 設定 `SUPABASE_FUNCTION_URL` 與 `CRON_SECRET`，啟用 [.github/workflows/daily-scheduler.yml](.github/workflows/daily-scheduler.yml)：
   - 每日台灣時間 **08:00**（`00:00 UTC`）：自動為帳號準備今日 20 個新單字並發送早安推播。
   - 每日台灣時間 **20:30**（`12:30 UTC`）：檢查當日新單字與到期複習是否已完成；未完成才發送提醒，已完成則自動取消。

### 步驟 3：部署至 Vercel（HTTPS）

1. 將專案推送至 GitHub。
2. 於 Vercel 匯入此 Repository（Framework Preset 選 `Vite`），設定上述前端 `VITE_*` 環境變數即可自動部署。

---

## 三裝置 PWA 安裝教學

### 1. Lenovo Idea Tab Pro（Android）
1. 使用 **Chrome** 開啟已部署的 HTTPS 網址。
2. 點擊網址列右側的「安裝應用程式」圖示，或點右上角選單 `⋮` → **「安裝應用程式 / 加到主畫面」**。
3. 橫向與直向畫面皆自動適應，登入同一組 Supabase 帳號即可同步。

### 2. Apple iPhone（iOS）
1. 務必使用 **Safari** 開啟 HTTPS 網址。
2. 點擊底部「分享」按鈕 → 選擇 **「加入主畫面」** → 點擊「新增」。
3. **重要（iOS 推播條件）**：請務必從主畫面圖示開啟此 App（iOS 16.4+ 僅允許主畫面 Standalone PWA 申請 Web Push 通知），再至「設定」頁面點選「授權並訂閱每日背景推播」。

### 3. MacBook（macOS）
- **Chrome**：開啟網址後點擊網址列右側的安裝圖示（電腦與箭頭），即可安裝為獨立視窗 App。
- **Safari（macOS Sonoma+）**：點擊上方選單「檔案」→ **「加入 Dock」**。

---

## 測試資料與自動化測試

- 範例匯入檔案位於 `sample-data/`：
  - `sample-data/sample-chatgpt-words.txt`（ChatGPT 多行教材格式）
  - `sample-data/sample-words.csv`（標準 CSV 格式）
- 執行 `npm test` 會自動驗證：
  - `src/test/fsrsEngine.test.ts`：FSRS 間隔計算、弱點標記、連續答錯優先權提升。
  - `src/test/dailyScheduler.test.ts`：每日 20 字 8/5/4/3 配額、同日冪等不重複、跨日不重複、未完成單字保留、台北時區與考試倒數計算。
  - `src/test/importExport.test.ts`：TXT / CSV / XLSX / JSON 解析、重複偵測、錯誤過濾與既有 FSRS 學習進度保留。

---

## Phase 2 & Phase 3 擴充路線圖

### Phase 2：實戰測驗中心（資料庫與路由已就緒）
- 啟用完整每日 20 題混合測驗（8 題單字與詞性 + 4 題固定搭配 + 8 題 TOEIC Part 5）。
- 補齊 10 種測驗模式（英選中、中選英、聽音辨字、拼寫、詞性、搭配、克漏字、Part 5/6/7）。
- 依錯題本自動產出 3–5 題同考點精準補強測驗與歷史正確率曲線。

### Phase 3：進階智慧學習
- TOEIC Part 1–4 聽力訓練與完整模擬考計時系統。
- 工程與硬體研發專業英文專區（Schematic / Validation / DVT / PVT / EMI / Thermal）。
- 選配 AI 個人化出題（含 Schema 驗證、去重、每月預算上限與錯誤處理）。
