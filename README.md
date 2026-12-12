# AzurBuilder — 碧藍航線台服圖鑑與輔助平台

基於 **Turborepo + pnpm + Biome** 打造的碧藍航線台服（TW）資料庫、艦船圖鑑與遊戲輔助工具平台。

- **前端圖鑑**：`https://azurbuilder.com`（Next.js 15 + Tailwind CSS v4 → Vercel）
- **後端 API & Swagger**：`https://api.azurbuilder.com`（`/docs`）（NestJS 11 + Fastify → Railway）
- **主資料庫**：Neon PostgreSQL（Drizzle ORM）
- **圖片 CDN**：Cloudflare R2（WebP 增量同步）
- **資料排程**：GitHub Actions 每週自動解析 [`AzurLaneTools/AzurLaneLuaScripts`](https://github.com/AzurLaneTools/AzurLaneLuaScripts) 台服 `TW/` Lua 與對接 [`Fernando2603/AzurLane`](https://github.com/Fernando2603/AzurLane) 圖片資源

## Monorepo 結構

| 路徑 | 說明 |
| :--- | :--- |
| `apps/web` | Next.js 15 繁體中文艦船圖鑑、換裝瀏覽與 Lv.1–125 互動數值計算機 |
| `apps/api` | NestJS 11 + Fastify REST API（附完整 OpenAPI / Swagger `/docs`） |
| `apps/sync` | TW Lua 解析器（`wasmoon`）+ Neon DB 冪等 Upsert + Cloudflare R2 WebP 增量圖片同步 |
| `packages/core` | 共用型別、枚舉常數、Zod Schema 與官方屬性計算公式 |
| `packages/db` | Drizzle ORM Schema、Migrations 與 Neon Pooled/Direct 連線工具 |
| `packages/storage` | Cloudflare R2 S3 Client 與 `sharp` WebP 轉檔工具 |
| `.agents/rules/azurbuilder.md` | 專案開發與 AI 協作規則檔 |

## 快速開始

```bash
# 1. 安裝依賴
pnpm install

# 2. 複製並填寫環境變數（Neon PostgreSQL + Cloudflare R2）
cp .env.example .env

# 3. 推送 Drizzle Schema 至 Neon
pnpm db:push

# 4. 試跑台服 Lua 解析（不寫入 DB / R2）
pnpm sync:ships -- --dry-run

# 5. 正式同步艦船資料與圖片
pnpm sync -- all

# 6. 啟動開發伺服器（Web :3000 / API :3001 / Swagger :3001/docs）
pnpm dev
```

## 常用指令

- `pnpm lint` / `pnpm lint:fix` — Biome 檢查與修正
- `pnpm check-types` — 全專案 TypeScript 型別檢查
- `pnpm test` — 執行單元測試（Vitest）
- `pnpm build` — 全專案建置
- `pnpm db:generate` / `pnpm db:push` / `pnpm db:studio` — Drizzle 資料庫工具
