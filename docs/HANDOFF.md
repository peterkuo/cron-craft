# 專案交接（cron-craft）

> 狀態：**`v001 · Beta` 已完成本機交付與完整自動化驗收，工作區乾淨已 commit，待「GH 發布員」統一建倉發布。**

## 目標與使用情境
- 獨立純靜態 Web App「Cron 排程翻譯（Cron Craft）」，slug / 資料夾 / Repo / Pages 路徑皆為 `cron-craft`。
- 防寫錯排程炸帳單的雙向 5 欄 Cron 工具：視覺化積木點選 ↔ 手動輸入雙向同步、即時自然白話翻譯（`zh-TW` / `en`）、高頻帳單風險與 DOM/DOW `OR` 陷阱提醒、DST 安全的接下來 10 次觸發時間（本機時區 / UTC / 17 個常用國際時區）、6 組常見範本、一鍵複製表達式／觸發時間與分享 `?expr=...&tz=...` 連結。
- 分類：**(C) 通用型工具（無硬地區限定）**，公開清單不加 `data-region`。

## 使用者已確認的偏好、專案例外及原因
- 全權授權自主完成 `v001 · Beta` 實作、驗收、乾淨本機 `git commit`、Local 清單登記與釋放鎖。
- **GH 單線解耦**：本對話禁止執行 `gh repo create`、`git push`、Pages 啟用、`publish-app.mjs --publish` 或等待 `gh-throttle.mjs` 冷卻；統一交由常駐窗口「GH 發布員」接手。
- **Beta 語系策略**：完整繁中（`zh-TW`）與英文（`en`）操作介面，其餘 16 語系操作區暫以英文回退（「？」說明維持 18 語系）；`tools/directory-names.json` 已填齊全部 18 語系簡短在地名稱。
- **分享二分（R053）與許願箱**：主頁保留複製與分享連結（僅帶 `expr` 與 `tz`）；「？」說明底部保留低調許願箱連結 `https://peterkuo.github.io/webApps/feedback/?app=cron-craft&v=v001&lang=<lang>`，`verify.mjs` 僅放行精確前綴 `https://peterkuo.github.io/webApps/feedback/`。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：畫面、溫紙精密實體工具樣式（`TASTE.md`、零 emoji、等寬數字、≥ 44px 觸控、RTL 邏輯屬性）與互動邏輯。
- `cron.js`：零依賴純 JS 5 欄 Cron 解析、驗證、別名展開、白話翻譯（`en`/`zh-TW`）、高頻與語意陷阱偵測、DST 安全下 10 次計算引擎。
- `locales.js`：18 語系字典（零缺鍵）。
- `version.js`：`const RELEASE = 'v001';`（頁首與歷史版本區純文字顯示 `v001 · Beta by TaiOne` / `v001 · Beta`）。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `manifest.webmanifest`：瀏覽器自動更新與安裝版手動更新隔離、GoatCounter 固定路徑 `/cron-craft/`（排除查詢參數）、離線單檔下載與歷史版本。
- `localStorage` 僅保存 `cron-craft.language`（語系偏好）與 `cron-craft.state`（`{ expr, tz }`），全部包在 `try/catch` 內具損毀自癒能力。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 由 `node tools/prepare-preview.mjs`（呼叫 `tools/offline.mjs`）產生，內含完整 CSS、JS 與 MIT `LICENSE`，保留許願箱連結、移除更新控制與統計。
- 圖示 `icons/app-{180,192,512}.png` 由 `tools/icons.mjs` 原創繪製；詳細授權紀錄見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 建立自最新 `webapp-kit` 範本（保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 快照）。
- 查核日期：`2026-12-26`；已對齊 `webapp-kit/AGENTS.md`、`publishing.md`、`TASTE.md`、`R053` 與全站許願箱規範。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 測試清單**：預計於本機 commit 後執行 `node C:\projects\webApp\webapp-kit\tools\catalog.mjs --add cron-craft` 登記（見下方狀態）。
- **GitHub 公開 `webApps` 目錄**：**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。`tools/directory-names.json` 18 語已備齊。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
共用庫自動化檢查：
```sh
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs cron-craft
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs cron-craft --wait 120
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`peterkuo/cron-craft`（尚未建立，待 GH 發布員建立並推送 `main`）
- 預期 Pages 來源：`main` 分支根目錄
- 預期正式網址：`https://peterkuo.github.io/cron-craft/`

## 如何查核線上版本與本機待發布內容
- 本機狀態：尚未建立 remote、尚未推送。
- GH 發布員接手後可比對 `git rev-parse HEAD`、`git ls-remote origin refs/heads/main`、Pages 首頁／`version.js`／`offline.html` 及 `directory-queue.mjs`。

## 統計、搜尋驗證及索引狀態
- GoatCounter 端點已內建（`https://taione.goatcounter.com/count`，固定 `/cron-craft/`），僅在 `https://peterkuo.github.io/cron-craft/` 連線開啟時送出一次；本機／離線／參數全排除。
- 尚未部署上線；Google Search Console 與主站 Sitemap 待正式發布後依 R044 處理。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：**21/21 PASS**（含 18 語完整性、許願箱白名單、離線單檔、SW 快取隔離、GoatCounter 隱私隔離、Cron 語法／別名／DOM-DOW OR／高頻警告／跨時區／閏日／DST 跳過與回撥僅跑一次／雙向狀態往返）。
- `stability-lint.mjs cron-craft`：**PASS**（0 error, 0 warn）。
- `stability-smoke.mjs cron-craft --wait 120`：**PASS**（5/5 gates：clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
- 額外深度 E2E（走 `concurrency-gate.mjs`）：**PASS**（桌面 1280×800、手機 390×844、橫向 844×390 全互動控件 Hit-Test 無遮擋／無溢位／手機按鈕 ≥ 40px、`zh-TW` / `de` / `ar` RTL 不爆版、許願箱 URL 動態語系更新、雙向積木與警告、重整保留 `localStorage`、`file://` 實開 `offline.html` 互動正常、0 console/page errors）。
- **實機待測**：iPhone/iPad Safari 加入主畫面、Android Chrome 安裝與區網實機觸控手感、正式站 Pages 上線後 GoatCounter 實際入帳與線上 QR Code 掃描。

## 已知限制與下一步
- **Beta 已知限制**：其餘 16 語系（除 `en` 與 `zh-TW`）的操作區文字目前以英文回退；轉正移除 `Beta` 標記前，需補齊完整 18 語系操作翻譯並通過 5 角色黑盒假人驗貨（Persona QA）。
- **下一步**：由常駐窗口「GH 發布員」接手建立 GitHub Repo、推送 `main`、啟用 Pages、線上驗收並投遞 `directory-queue`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T16:43:06.757Z
- **GitHub 儲存庫**：https://github.com/peterkuo/cron-craft（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/cron-craft/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs cron-craft --sync --queue` 投遞至 `webApps` 待合批收錄。

## Wave 2 修繕紀錄（v002，2026-12-27）
- 修復手機端 `#cronInput` 因 `flex: 1 1 14rem` 切換 `flex-direction: column` 異常撐高至 224px 問題（R152/R166）：於 `@media (max-width: 560px)` 重設為 `flex: 0 0 auto; flex-basis: auto; width: 100%; height: 54px; min-height: 54px;`。
- 將 `#language` 語言選單移入「？」說明彈窗頂端（R100/R127），修正手機端頂列折行至單行。
- 補齊 R105 `[hidden] { display: none !important; }`、`#toast:not(:popover-open) { display: none; }` 與 R110 `#moreApps` 回主頁連結＋18 語系 `viewMoreApps`（同步放行於 `tools/history.mjs` 與 `tools/verify.mjs`）。
- 驗收：`tools/prepare-preview.mjs`（v002＋`offline.html`）、`tools/verify.mjs`（21/21 PASS）、`stability-lint.mjs cron-craft`（0 error / 0 warn）、`stability-smoke.mjs cron-craft`（8/8 gates PASS）。
