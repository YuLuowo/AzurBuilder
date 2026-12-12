import { type AzurBuilderDb, chapters, equipments, items, ships, sql } from "@azurbuilder/db";
import {
  type LuaRecord,
  buildNameCodeMap,
  expandNameCodes,
  loadTwLuaTable,
} from "../lua-loader.js";

export interface ChaptersSyncSummary {
  twVersion: string;
  itemsCount: number;
  chaptersCount: number;
  normalCount: number;
  hardCount: number;
  eventCount: number;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => Number(v)).filter((n) => Number.isFinite(n));
}

function cleanText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/<color=[^>]+>/gi, "")
    .replace(/<\/color>/gi, "")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

async function upsertChunks<T>(
  list: T[],
  chunkSize: number,
  handler: (chunk: T[]) => Promise<void>,
): Promise<void> {
  for (let i = 0; i < list.length; i += chunkSize) {
    await handler(list.slice(i, i + chunkSize));
  }
}

export async function runChaptersSync(options: {
  twDir: string;
  twVersion: string;
  db: AzurBuilderDb | null;
  dryRun: boolean;
}): Promise<ChaptersSyncSummary> {
  const { twDir, twVersion, db, dryRun } = options;

  console.log(`[chapters] 正在載入台服關卡、掉落與道具 Lua (版本 ${twVersion})...`);
  const [rawNameCodes, rawItems, rawVirtualItems, rawChapters, rawExpeditions] = await Promise.all([
    loadTwLuaTable(twDir, "name_code"),
    loadTwLuaTable(twDir, "item_data_statistics"),
    loadTwLuaTable(twDir, "item_virtual_data_statistics"),
    loadTwLuaTable(twDir, "chapter_template"),
    loadTwLuaTable(twDir, "expedition_data_template"),
  ]);

  const nameCodeMap = buildNameCodeMap(rawNameCodes);

  // 取得 DB 中既有的裝備 iconPath 對照表（讓 Equips/XXXX 設計圖直接復用 R2 WebP 圖示！）
  const equipIconByKey = new Map<string, string>();
  const validShipGroupIds = new Set<number>();
  if (db) {
    const [dbEquips, dbShips] = await Promise.all([
      db.select({ iconKey: equipments.iconKey, iconPath: equipments.iconPath }).from(equipments),
      db.select({ groupId: ships.groupId }).from(ships),
    ]);
    for (const eq of dbEquips) {
      if (eq.iconKey && eq.iconPath) {
        equipIconByKey.set(eq.iconKey, eq.iconPath);
      }
    }
    for (const sh of dbShips) {
      validShipGroupIds.add(sh.groupId);
    }
  }

  // 1. 解析正式道具（item_data_statistics）+ 部分關鍵虛擬資源（如物資/石油）
  const itemRows: (typeof items.$inferInsert)[] = [];
  const validItemIds = new Set<number>();
  const itemNameMap = new Map<number, string>();

  const pushItem = (rawEntry: LuaRecord, isVirtual: boolean) => {
    const entry = expandNameCodes(rawEntry, nameCodeMap);
    const itemId = asNumber(entry.id, -1);
    const name = cleanText(entry.name);
    if (itemId <= 0 || !name) return;

    // 虛擬佔位道具（如 56056 "未知角色" / 55056 "未知設計圖"）只用來展開掉落，不放進道具圖鑑
    if (isVirtual && (asNumber(entry.type, 0) === 99 || name.startsWith("未知"))) {
      return;
    }

    const iconKey = typeof entry.icon === "string" ? entry.icon.trim() : "";
    let iconPath: string | null = null;
    if (iconKey.startsWith("Equips/")) {
      const eqKey = iconKey.slice("Equips/".length);
      iconPath = equipIconByKey.get(eqKey) ?? null;
    }

    validItemIds.add(itemId);
    itemNameMap.set(itemId, name);
    itemRows.push({
      itemId,
      name,
      desc: cleanText(entry.display),
      type: asNumber(entry.type, 0),
      rarity: Math.max(1, Math.min(6, asNumber(entry.rarity, 1))),
      iconKey,
      iconPath,
      usage:
        typeof entry.usage === "string" && entry.usage !== "usage_undefined" ? entry.usage : null,
      isVirtual,
      searchText: `${name} ${itemId} ${cleanText(entry.display) ?? ""}`.toLowerCase(),
      updatedAt: new Date(),
    });
  };

  for (const entry of Object.values(rawItems)) {
    pushItem(entry, false);
  }
  for (const entry of Object.values(rawVirtualItems)) {
    const id = asNumber(entry.id, -1);
    if (!validItemIds.has(id)) {
      pushItem(entry, true);
    }
  }

  // 建立虛擬容器 item_virtual_data_statistics.display_icon 索引
  const virtualMap = new Map<number, LuaRecord>();
  for (const [k, entry] of Object.entries(rawVirtualItems)) {
    virtualMap.set(asNumber(entry.id ?? k, -1), entry);
  }

  // 2. 解析關卡（主線普通 1~15、主線困難 101~115、活動關卡）
  const chapterRows: (typeof chapters.$inferInsert)[] = [];
  let normalCount = 0;
  let hardCount = 0;
  let eventCount = 0;

  for (const rawCh of Object.values(rawChapters)) {
    const ch = expandNameCodes(rawCh, nameCodeMap);
    const chapterId = asNumber(ch.id, -1);
    const rawCode = cleanText(ch.chapter_name);
    const chapterCode = rawCode ? rawCode.replace(/[–—－]/g, "-") : null;
    const name = cleanText(ch.name);
    let mapId = asNumber(ch.map, 0);
    const actId = asNumber(ch.act_id, 0);
    if (chapterId <= 0 || !chapterCode || !name || mapId <= 0) continue;

    // 篩選有意義的關卡（主線 1~15、主線困難 201~220、有標準名稱之活動關卡）
    let category: "normal" | "hard" | "event";
    if (actId === 0 && mapId >= 1 && mapId <= 20) {
      category = "normal";
      normalCount++;
    } else if (actId === 0 && mapId >= 201 && mapId <= 220) {
      category = "hard";
      mapId = mapId - 200;
      hardCount++;
    } else if (actId > 0 && /^(?:[A-Z]{1,2}\d+|SP\d?|EX|T\d+|HT\d+)$/i.test(chapterCode)) {
      category = "event";
      eventCount++;
    } else {
      continue;
    }

    // 展開 awards 與虛擬掉落包（display_icon）
    const dropShipSet = new Set<number>();
    const dropItemSet = new Set<number>();

    const inspectAwardTuple = (tuple: unknown, depth = 0) => {
      if (depth > 3 || !Array.isArray(tuple) || tuple.length < 2) return;
      const dropType = asNumber(tuple[0], 0);
      const dropId = asNumber(tuple[1], 0);
      if (dropId <= 0) return;

      if (dropType === 4) {
        const groupId = dropId >= 100000 ? Math.floor(dropId / 10) : dropId;
        if (validShipGroupIds.size === 0 || validShipGroupIds.has(groupId)) {
          dropShipSet.add(groupId);
        }
      } else if (dropType === 2) {
        const virtualEntry = virtualMap.get(dropId);
        if (
          virtualEntry &&
          Array.isArray(virtualEntry.display_icon) &&
          virtualEntry.display_icon.length > 0
        ) {
          for (const sub of virtualEntry.display_icon) {
            inspectAwardTuple(sub, depth + 1);
          }
        } else if (validItemIds.has(dropId)) {
          dropItemSet.add(dropId);
        }
      }
    };

    if (Array.isArray(ch.awards)) {
      for (const aw of ch.awards) {
        inspectAwardTuple(aw);
      }
    }

    // 解析 Boss / 道中敵人等級與基礎經驗
    const bossExpIds = asNumberArray(ch.boss_expedition_id);
    let bossLevel = 0;
    let bossExp = 0;
    for (const expId of bossExpIds) {
      const expEntry = rawExpeditions[String(expId)];
      if (expEntry) {
        bossLevel = Math.max(bossLevel, asNumber(expEntry.level, 0));
        bossExp = Math.max(bossExp, asNumber(expEntry.exp, 0));
      }
    }

    let mobLevelMin = 999;
    let mobLevelMax = 0;
    if (Array.isArray(ch.expedition_id_weight_list)) {
      for (const row of ch.expedition_id_weight_list) {
        const expId = Array.isArray(row) ? asNumber(row[0], 0) : 0;
        const expEntry = rawExpeditions[String(expId)];
        if (expEntry) {
          const lv = asNumber(expEntry.level, 0);
          if (lv > 0) {
            mobLevelMin = Math.min(mobLevelMin, lv);
            mobLevelMax = Math.max(mobLevelMax, lv);
          }
        }
      }
    }
    if (mobLevelMin === 999) mobLevelMin = bossLevel;

    const oilLimits = asNumberArray(ch.use_oil_limit);
    const dropShipGroupIds = Array.from(dropShipSet);
    const dropItemIds = Array.from(dropItemSet);
    const dropItemNames = dropItemIds.map((id) => itemNameMap.get(id) ?? "").join(" ");

    chapterRows.push({
      chapterId,
      chapterCode,
      name,
      profiles: cleanText(ch.profiles),
      mapId,
      actId,
      category,
      unlockLevel: asNumber(ch.unlocklevel, 1),
      entryOil: asNumber(ch.oil, 10),
      oilLimitMob: oilLimits[0] ?? 0,
      oilLimitBoss: oilLimits[1] ?? 0,
      oilLimitSub: oilLimits[2] ?? 0,
      airDominance: asNumber(ch.air_dominance, 0),
      bestAirDominance: asNumber(ch.best_air_dominance, 0),
      bossLevel,
      mobLevelMin,
      mobLevelMax,
      bossExp,
      dropShipGroupIds,
      dropItemIds,
      searchText: `${chapterCode} ${name} ${dropItemNames}`.toLowerCase(),
      updatedAt: new Date(),
    });
  }

  const summary: ChaptersSyncSummary = {
    twVersion,
    itemsCount: itemRows.length,
    chaptersCount: chapterRows.length,
    normalCount,
    hardCount,
    eventCount,
  };

  console.log("[chapters] 解析結果摘要：", summary);

  if (dryRun || !db) {
    console.log("[chapters] --dry-run 模式：略過資料庫寫入。");
    return summary;
  }

  console.log("[chapters] 開始寫入 Neon PostgreSQL...");

  await upsertChunks(itemRows, 250, async (chunk) => {
    await db
      .insert(items)
      .values(chunk)
      .onConflictDoUpdate({
        target: items.itemId,
        set: {
          name: sql`excluded.name`,
          desc: sql`excluded.desc`,
          type: sql`excluded.type`,
          rarity: sql`excluded.rarity`,
          iconKey: sql`excluded.icon_key`,
          iconPath: sql`excluded.icon_path`,
          usage: sql`excluded.usage`,
          isVirtual: sql`excluded.is_virtual`,
          searchText: sql`excluded.search_text`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(chapterRows, 200, async (chunk) => {
    await db
      .insert(chapters)
      .values(chunk)
      .onConflictDoUpdate({
        target: chapters.chapterId,
        set: {
          chapterCode: sql`excluded.chapter_code`,
          name: sql`excluded.name`,
          profiles: sql`excluded.profiles`,
          mapId: sql`excluded.map_id`,
          actId: sql`excluded.act_id`,
          category: sql`excluded.category`,
          unlockLevel: sql`excluded.unlock_level`,
          entryOil: sql`excluded.entry_oil`,
          oilLimitMob: sql`excluded.oil_limit_mob`,
          oilLimitBoss: sql`excluded.oil_limit_boss`,
          oilLimitSub: sql`excluded.oil_limit_sub`,
          airDominance: sql`excluded.air_dominance`,
          bestAirDominance: sql`excluded.best_air_dominance`,
          bossLevel: sql`excluded.boss_level`,
          mobLevelMin: sql`excluded.mob_level_min`,
          mobLevelMax: sql`excluded.mob_level_max`,
          bossExp: sql`excluded.boss_exp`,
          dropShipGroupIds: sql`excluded.drop_ship_group_ids`,
          dropItemIds: sql`excluded.drop_item_ids`,
          searchText: sql`excluded.search_text`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  console.log("[chapters] Neon PostgreSQL 同步完成！");
  return summary;
}
