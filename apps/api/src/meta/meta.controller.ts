import {
  ARMOR_TYPE_MAP,
  HANDBOOK_TYPE_MAP,
  HULL_TYPE_FALLBACK_MAP,
  NATIONALITY_FALLBACK_MAP,
  RARITY_MAP,
} from "@azurbuilder/core";
import {
  and,
  chapters,
  count,
  desc,
  eq,
  equipments,
  gameEnums,
  inArray,
  items,
  ne,
  shipRetrofits,
  shipSkins,
  ships,
  skills,
  spweapons,
  sql,
  syncRuns,
} from "@azurbuilder/db";
import { Controller, Get, Header, Inject } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { DatabaseService } from "../db/database.service";

@ApiTags("Meta & Health")
@Controller()
export class MetaController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get("health")
  @ApiOperation({ summary: "服務與資料庫健康檢查" })
  @ApiOkResponse({ description: "回傳 API 狀態、Neon 連線狀態與最新台服同步版本" })
  async getHealth() {
    if (!this.database.isConfigured) {
      return {
        status: "degraded",
        database: "unconfigured",
        twVersion: null,
        timestamp: new Date().toISOString(),
      };
    }

    try {
      await this.database.db.execute(sql`select 1`);
      const [latestSync] = await this.database.db
        .select({
          twVersion: syncRuns.twVersion,
          finishedAt: syncRuns.finishedAt,
        })
        .from(syncRuns)
        .where(and(eq(syncRuns.status, "success"), ne(syncRuns.twVersion, "unknown")))
        .orderBy(desc(syncRuns.id))
        .limit(1);

      return {
        status: "ok",
        database: "connected",
        twVersion: latestSync?.twVersion ?? null,
        lastSyncedAt: latestSync?.finishedAt ?? null,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: "error",
        database: "unreachable",
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get("meta/enums")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "取得台服遊戲常數對照表（陣營、艦種、稀有度、裝甲、圖鑑分類）" })
  @ApiOkResponse({ description: "回傳分類後的常數陣列與最新台服版本號" })
  async getEnums() {
    const fallback = {
      nationality: Object.values(NATIONALITY_FALLBACK_MAP),
      hull_type: Object.values(HULL_TYPE_FALLBACK_MAP),
      rarity: Object.values(RARITY_MAP),
      armor_type: Object.values(ARMOR_TYPE_MAP),
      handbook_type: Object.values(HANDBOOK_TYPE_MAP),
    };

    if (!this.database.isConfigured) {
      return { twVersion: null, enums: fallback };
    }

    const [rows, latestRuns] = await Promise.all([
      this.database.db.select().from(gameEnums),
      this.database.db
        .select({ twVersion: syncRuns.twVersion })
        .from(syncRuns)
        .where(and(eq(syncRuns.status, "success"), ne(syncRuns.twVersion, "unknown")))
        .orderBy(desc(syncRuns.id))
        .limit(1),
    ]);

    if (rows.length === 0) {
      return { twVersion: latestRuns[0]?.twVersion ?? null, enums: fallback };
    }

    const grouped: Record<
      string,
      Array<{ code: number; nameTw: string; shortCode: string | null; meta: unknown }>
    > = {};
    for (const row of rows) {
      const list = grouped[row.category] ?? [];
      list.push({
        code: row.code,
        nameTw: row.nameTw,
        shortCode: row.shortCode,
        meta: row.meta,
      });
      grouped[row.category] = list;
    }

    return {
      twVersion: latestRuns[0]?.twVersion ?? null,
      enums: {
        ...fallback,
        ...grouped,
      },
    };
  }

  @Get("meta/stats")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "取得首頁與 SEO 用之台服即時統計與精選艦船" })
  @ApiOkResponse({ description: "回傳艦船/換裝/技能/改造總數、最新台服版本與精選高稀有度艦船" })
  async getStats() {
    if (!this.database.isConfigured) {
      return {
        twVersion: null,
        lastSyncedAt: null,
        counts: {
          ships: 0,
          skins: 0,
          skills: 0,
          retrofits: 0,
          equipments: 0,
          spweapons: 0,
          chapters: 0,
          items: 0,
        },
        featuredShips: [],
      };
    }

    const [
      [shipCountRow],
      [skinCountRow],
      [skillCountRow],
      [retrofitCountRow],
      [equipCountRow],
      [spweaponCountRow],
      [chapterCountRow],
      [itemCountRow],
      [latestSync],
      urShips,
    ] = await Promise.all([
      this.database.db.select({ total: count() }).from(ships),
      this.database.db.select({ total: count() }).from(shipSkins),
      this.database.db.select({ total: count() }).from(skills),
      this.database.db.select({ total: count() }).from(shipRetrofits),
      this.database.db.select({ total: count() }).from(equipments),
      this.database.db.select({ total: count() }).from(spweapons),
      this.database.db.select({ total: count() }).from(chapters),
      this.database.db.select({ total: count() }).from(items),
      this.database.db
        .select({ twVersion: syncRuns.twVersion, finishedAt: syncRuns.finishedAt })
        .from(syncRuns)
        .where(and(eq(syncRuns.status, "success"), ne(syncRuns.twVersion, "unknown")))
        .orderBy(desc(syncRuns.id))
        .limit(1),
      this.database.db
        .select()
        .from(ships)
        .where(eq(ships.rarity, 6))
        .orderBy(desc(ships.indexId))
        .limit(12),
    ]);

    const defaultSkinIds = urShips.map((s) => s.defaultSkinId);
    const skinRows =
      defaultSkinIds.length > 0
        ? await this.database.db
            .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
            .from(shipSkins)
            .where(inArray(shipSkins.skinId, defaultSkinIds))
        : [];
    const skinMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));

    return {
      twVersion: latestSync?.twVersion ?? null,
      lastSyncedAt: latestSync?.finishedAt ?? null,
      counts: {
        ships: shipCountRow?.total ?? 0,
        skins: skinCountRow?.total ?? 0,
        skills: skillCountRow?.total ?? 0,
        retrofits: retrofitCountRow?.total ?? 0,
        equipments: equipCountRow?.total ?? 0,
        spweapons: spweaponCountRow?.total ?? 0,
        chapters: chapterCountRow?.total ?? 0,
        items: itemCountRow?.total ?? 0,
      },
      featuredShips: urShips.map((ship) => ({
        groupId: ship.groupId,
        indexId: ship.indexId,
        code: ship.code,
        name: ship.name,
        englishName: ship.englishName,
        nationality: ship.nationality,
        hullType: ship.hullType,
        rarity: ship.rarity,
        armorType: ship.armorType,
        handbookType: ship.handbookType,
        hasRetrofit: ship.hasRetrofit,
        defaultSkinId: ship.defaultSkinId,
        iconPath: skinMap.get(ship.defaultSkinId)?.icon ?? null,
        bannerPath: skinMap.get(ship.defaultSkinId)?.banner ?? null,
      })),
    };
  }
}
