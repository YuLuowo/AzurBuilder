---
trigger: always_on
description: AzurBuilder 碧藍航線台服圖鑑平台（Turborepo + Next.js + NestJS/Swagger + Drizzle/Neon + Cloudflare R2 + GitHub Actions）核心架構與開發規則
---

# AzurBuilder — 專案開發規則檔

## 1. 語言與專案命名
- 所有面向使用者的 UI 文案、遊戲術語、文件與註解統一使用**繁體中文（對齊碧藍航線台服官方翻譯）**。
- 專案名稱：`AzurBuilder`；Workspace Scope：`@azurbuilder/*`。
- 正式網域：
  - 前端（Vercel）：`https://azurbuilder.com`
  - 後端 API（Railway）：`https://api.azurbuilder.com`（Swagger 文件：`/docs`）
  - 圖片 CDN（Cloudflare R2）：`https://cdn.azurbuilder.com`（或透過 `CDN_BASE_URL` 與 `R2_KEY_PREFIX` 切換）

---

## 2. 技術棧與 Monorepo 邊界（禁止隨意更換）
- **Monorepo**：Turborepo + `pnpm@11` workspace（Node.js `>= 22`）。
- **Lint / Format**：統一使用 **Biome**（2 spaces、double quotes、semicolons、lineWidth 100、`unsafeParameterDecoratorsEnabled: true`）；禁止混用 ESLint / Prettier。
- **前端（`apps/web`）**：Next.js 15（App Router）+ TypeScript + Tailwind CSS v4，部署於 **Vercel**。
- **後端（`apps/api`）**：NestJS 11 + `@nestjs/platform-fastify` + `@nestjs/swagger`，部署於 **Railway（Hobby Plan）**。
  - **Swagger 強制要求**：每個 Controller 與 DTO 皆須補齊 `@ApiTags`、`@ApiOperation`、`@ApiQuery` / `@ApiParam` / `@ApiOkResponse` 裝飾器，確保 `/docs`（與 `/docs-json`）可完整瀏覽與試打。
  - **記憶體紀律**：Railway 與 `mnst` 共用 \$5.00 Hobby 額度；API 與未來 Bot 必須保持輕量（使用 Fastify、不引入重型 headless browser、避免常駐大物件記憶體快取膨脹）。
- **資料同步（`apps/sync`）**：純 TypeScript CLI（`tsx` + `vitest` + `wasmoon` + `sharp`），透過 **GitHub Actions** 每週自動執行；禁止改用 Google Colab。
- **機器人（`apps/bot`，Phase 3）**：Discord.js v14，部署於 **Railway**。
- **共用套件**：
  - `packages/core`：共用型別、Zod Schema、遊戲枚舉常數與**官方數值／CD 計算純函式**（單一事實來源，禁止在 web/api/bot 重寫公式）。
  - `packages/db`：**Drizzle ORM** + `postgres` 驅動，連接 **Neon PostgreSQL**（`DATABASE_URL` 用 Pooled 連線給 API/Bot，`DIRECT_URL` 用 Direct 連線給 Migration 與 Sync）。
  - `packages/storage`：Cloudflare R2 S3 Client + `sharp` WebP 轉檔與增量上傳工具。

---

## 3. 碧藍航線台服 Lua 解析器規則（`apps/sync`）
1. **唯一文字／數值事實來源**：
   - 一律以 `AzurLaneTools/AzurLaneLuaScripts` 的 **`TW/`** 目錄為準（嚴禁使用停更的 `AzurLaneData` 或直接混入美服/陸服文本）。
   - 拉取上游時必須使用 `git sparse-checkout`（僅拉取 `TW/sharecfg`、`TW/sharecfgdata`、`TW/model/const`、`versions/TW.txt`），禁止整包 clone 全部伺服器。
2. **Lua 解析不變量**：
   - 必須使用真實 Lua Runtime（`wasmoon`），**禁止使用正規表達式解析 Lua table**。
   - 必須合併處理 **`TW/sharecfg/` 與 `TW/sharecfgdata/` 分流結構**（`__stream__ = true`）。
   - 必須遞迴展開 **`base` 原型繼承（`confNEO`）**，避免子條目缺欄位。
   - 必須透過 `TW/sharecfg/name_code.lua` 展開所有 `{namecode:xx}` 佔位符，並對照 `TW/sharecfgdata/gametip.lua` 處理 `<[...]>` 標籤。
   - 枚舉表（陣營、艦種、裝備類型、裝甲、稀有度）必須由 `TW/model/const/*` 與 `TW/sharecfg/*_by_type.lua` 同步。
3. **冪等寫入與 Safety Guard**：
   - 所有資料庫寫入以官方整數 ID 做冪等 Upsert（`onConflictDoUpdate`），並將每次同步紀錄寫入 `sync_runs`。
   - 實作 **Safety Guard**：若單次同步解析出的艦船數量較 DB 現有量驟降超過 5%，預設中止寫入並發送 `DISCORD_WEBHOOK_URL` 告警（僅 `--force` 時放行）。
   - CLI 必須支援 `--dry-run`、`--force`、以及指定管線執行（`ships`、`images`、`all`）。

---

## 4. 圖片資源與 Cloudflare R2 規範
- 圖片上游優先對照 `Fernando2603/AzurLane`（以官方 `skin_id`、`equipment.icon`、`skill.icon` 1 對 1 對應）。
- 所有圖片上傳至 R2 前必須經 `sharp` 轉為 **WebP**（立繪 `quality: 85`，頭像／圖示 `quality: 88`），附帶 `Cache-Control: public, max-age=31536000, immutable`。
- 透過 `asset_registry` 執行增量同步；已同步且 `source_etag` 未變者跳過；`status = 'manual_override'` 的手動補圖**禁止自動覆蓋**。
- 資料庫只存相對路徑（如 `skins/100000/painting.webp`），R2 實體 Key 自動加上 `${R2_KEY_PREFIX}/` 前綴，前端／API 再拼接 `CDN_BASE_URL`。
- 缺圖標記 `status = 'missing'` 並彙整回報，不可中斷整體同步流程。

---

## 5. Neon PostgreSQL 與 API 效能規範
- 靜態圖鑑查詢 API（`/api/v1/meta/enums`、`/api/v1/ships`、`/api/v1/ships/:groupId`）需回傳適當 `Cache-Control`（如 `public, s-maxage=3600, stale-while-revalidate=86400`），減少喚醒 Neon Compute。
- `ship_skin_voices`（台服語音台詞）獨立分表，避免艦船列表查詢攜帶大型 JSON。
- `apps/api` 與 `apps/bot` 使用 Pooled `DATABASE_URL`（`max: 5`）；`apps/sync` 與 `drizzle-kit` 使用 `DIRECT_URL`。

---

## 6. 品質門檻與交付紀律
- 分階段推進：`Phase 0（骨架）→ Phase 1（艦船圖鑑）→ Phase 2（裝備與兵裝）→ Phase 3（輔助工具與 Discord Bot）→ Phase 4（擴充）`。
- 每次提交前必須通過：
  1. `pnpm lint`
  2. `pnpm check-types`
  3. `pnpm test`
  4. `pnpm build`
- 嚴禁將任何真實 `.env`、資料庫連線字串、R2 金鑰或 Discord Token 提交至 Git。
