# QuC — 100% 本機離線圖片轉檔與 PDF 工具

零上傳、免建置、純瀏覽器本機運算的圖片轉檔與 PDF 編排／壓縮工具，提供雙入口共用同一套核心引擎：

- **`index.html`（Pro 完整版）**：多語系（繁中／EN／ES）、深淺主題、液態玻璃介面。
- **`lite.html`（超輕量自用版）**：純原生 HTML 元件、零動畫、零閒置耗電，保留全部核心功能。

## 核心功能
1. **圖片轉檔與壓縮**：HEIC / HEIF / PNG / JPG / WEBP / BMP → JPG / PNG / WEBP，支援品質調整、尺寸縮放、自訂寬高鎖定比例、目標容量（% / KB / MB）二分逼近壓縮、前後畫質對比、單張下載、**逐檔下載全部**、**直接存入本機資料夾（Chrome/Edge）**、ZIP 打包與合併為 PDF。
2. **PDF 頁面編排**：多檔合併、懶載入縮圖與 LRU 記憶體回收、拖曳排序、分頁跳頁、區間批次旋轉／刪除／僅匯出、高解析點擊預覽、匯出 PDF 與匯出為 JPG（逐檔／存入資料夾／ZIP）。
3. **PDF 瘦身壓縮**：72 / 120 / 150 DPI 三段本機重採樣壓縮。

## 目錄架構
```text
├── index.html          # Pro 完整版入口
├── lite.html           # 超輕量自用版入口
├── core/               # 雙入口共用核心（零 DOM 耦合、支援瀏覽器與 Node 單元測試）
│   ├── utils.js
│   ├── io.js
│   ├── image-engine.js
│   └── pdf-engine.js
├── ui/                 # 各入口介面層（pro.css、pro.js、lite.js）
├── vendor/             # 離線第三方函式庫（附 VERSIONS.md）
├── scripts/            # 本機靜態伺服器與 Windows 無黑窗桌面捷徑工具
└── tests/              # node:test 單元測試與 Playwright E2E 瀏覽器測試
```

## 本機使用（Windows）
1. 執行一次桌面捷徑建立腳本（預設直開 Chrome 到 `lite.html`，無黑窗）：
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/create-desktop-shortcut.ps1
   ```
   若想建立開啟 Pro 版的捷徑，可加上 `-Page index.html -ShortcutName "QuC Pro"`。
2. 或直接手動啟動本機伺服器：
   ```bash
   node scripts/server.mjs
   # 或 python scripts/server.py
   ```
   開啟 `http://localhost:8899/lite.html` 或 `http://localhost:8899/`。

## 開發與測試（僅開發期需要 Node.js）
```bash
npm install
npm run lint        # ESLint 靜態檢查
npm run test:unit   # Node 內建單元測試 (core/utils.js)
npm run test:e2e    # Playwright 真實瀏覽器回歸測試 (index.html + lite.html)
npm test            # 執行全部檢查
```
