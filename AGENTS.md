# cron-craft 專案規則

此為獨立的 GitHub Pages 純靜態 Web App「Cron 排程翻譯（Cron Craft）」，目錄、Repo 與 Pages 路徑皆為 `cron-craft`。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

- 開工固定順序：`README.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（必先讀完第一、二層且不擅改真人原話與憲法）→ `docs/RIGHTS.md` → 檢查 Git 工作區與 `../webapp-kit` 收件匣／鎖狀態。
- 本工具為 **(C) 通用型工具（無硬地區限定）**，不標記公開清單 `data-region`。
- 依 `R053` 分享動機二分原則，因屬於帶參數生成／查詢型工具，主頁保留「複製」與「分享連結（僅含 `?expr=...&tz=...`，不含任何個人資訊）」。
- Beta 首版（`v001 · Beta`）提供完整繁中（`zh-TW`）與英文（`en`）操作介面，其餘 16 語系於操作區暫以英文安全回退（「？」說明維持 18 語系，`tools/directory-names.json` 已填齊 18 語簡短在地名稱）；轉正前須補齊全 18 語系操作文案並通過 5 角色黑盒假人驗貨（Persona QA）。
- 預覽、驗收與單檔重建指令：
  - `node tools/prepare-preview.mjs`
  - `node --test tools/verify.mjs`
  - `node tools/preview.mjs`
- 全站許願箱入口保留於「？」說明底部，指向 `https://peterkuo.github.io/webApps/feedback/?app=cron-craft&v=v001&lang=<lang>`（`verify.mjs` 僅放行精確前綴）。
- 版號維持 `const RELEASE = 'v001';`；頁首與「？」歷史版本目前版本區以純文字顯示 `v001 · Beta by TaiOne` / `v001 · Beta`。
- 首發階段依「GH 單線發布解耦原則」，由常駐窗口「GH 發布員」統一建倉、推送、啟用 Pages 與投遞 `directory-queue`。
