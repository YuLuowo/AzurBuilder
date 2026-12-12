import type {
  ChapterDropItem,
  ChapterDropShip,
  ChapterDto,
  ChapterQueryInput,
  ItemDto,
  ItemQueryInput,
  PaginatedResponse,
} from "@azurbuilder/core";
import {
  and,
  asc,
  chapters,
  count,
  desc,
  eq,
  ilike,
  inArray,
  items,
  or,
  shipSkins,
  ships,
  sql,
} from "@azurbuilder/db";
import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../db/database.service";

@Injectable()
export class ChaptersService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listChapters(query: ChapterQueryInput): Promise<PaginatedResponse<ChapterDto>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (query.category) {
      conditions.push(eq(chapters.category, query.category));
    }
    if (query.mapId !== undefined) {
      conditions.push(eq(chapters.mapId, query.mapId));
    }
    if (query.shipGroupId !== undefined) {
      conditions.push(sql`${query.shipGroupId} = ANY(${chapters.dropShipGroupIds})`);
    }
    if (query.itemId !== undefined) {
      conditions.push(sql`${query.itemId} = ANY(${chapters.dropItemIds})`);
    }

    if (query.q) {
      const normalizedQ = query.q.replace(/[–—－]/g, "-").toLowerCase();
      // 同時支援用艦船名稱搜尋可打撈關卡（例：搜尋「赤城」直接列出 3-4）
      const matchingShips = await this.database.db
        .select({ groupId: ships.groupId })
        .from(ships)
        .where(ilike(ships.searchText, `%${normalizedQ}%`))
        .limit(40);

      if (matchingShips.length > 0) {
        const groupIdsLiteral = `{${matchingShips.map((s) => s.groupId).join(",")}}`;
        conditions.push(
          or(
            ilike(chapters.searchText, `%${normalizedQ}%`),
            sql`${chapters.dropShipGroupIds} && ${groupIdsLiteral}::integer[]`,
          ),
        );
      } else {
        conditions.push(ilike(chapters.searchText, `%${normalizedQ}%`));
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.pageSize;

    const [totalRow, chapterRows] = await Promise.all([
      this.database.db.select({ total: count() }).from(chapters).where(whereClause),
      this.database.db
        .select()
        .from(chapters)
        .where(whereClause)
        .orderBy(asc(chapters.mapId), asc(chapters.chapterId))
        .limit(query.pageSize)
        .offset(offset),
    ]);

    const total = totalRow[0]?.total ?? 0;

    // 批次補齊掉落艦船與掉落道具詳情
    const allShipGroupIds = Array.from(
      new Set(chapterRows.flatMap((c) => c.dropShipGroupIds ?? [])),
    );
    const allItemIds = Array.from(new Set(chapterRows.flatMap((c) => c.dropItemIds ?? [])));

    const [shipRows, itemRows] = await Promise.all([
      allShipGroupIds.length > 0
        ? this.database.db
            .select({
              groupId: ships.groupId,
              name: ships.name,
              rarity: ships.rarity,
              hullType: ships.hullType,
              defaultSkinId: ships.defaultSkinId,
            })
            .from(ships)
            .where(inArray(ships.groupId, allShipGroupIds))
        : Promise.resolve([]),
      allItemIds.length > 0
        ? this.database.db
            .select({
              itemId: items.itemId,
              name: items.name,
              rarity: items.rarity,
              type: items.type,
              iconPath: items.iconPath,
            })
            .from(items)
            .where(inArray(items.itemId, allItemIds))
        : Promise.resolve([]),
    ]);

    const defaultSkinIds = shipRows.map((s) => s.defaultSkinId);
    const skinRows =
      defaultSkinIds.length > 0
        ? await this.database.db
            .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
            .from(shipSkins)
            .where(inArray(shipSkins.skinId, defaultSkinIds))
        : [];
    const skinMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));

    const shipMap = new Map<number, ChapterDropShip>(
      shipRows.map((s) => [
        s.groupId,
        {
          groupId: s.groupId,
          name: s.name,
          rarity: s.rarity,
          hullType: s.hullType,
          iconPath: skinMap.get(s.defaultSkinId)?.icon ?? null,
        },
      ]),
    );

    const itemMap = new Map<number, ChapterDropItem>(
      itemRows.map((i) => [
        i.itemId,
        {
          itemId: i.itemId,
          name: i.name,
          rarity: i.rarity,
          type: i.type,
          iconPath: i.iconPath,
        },
      ]),
    );

    const list: ChapterDto[] = chapterRows.map((row) => {
      const dropShips = (row.dropShipGroupIds ?? [])
        .map((id) => shipMap.get(id))
        .filter((s): s is ChapterDropShip => Boolean(s))
        .sort((a, b) => b.rarity - a.rarity || a.groupId - b.groupId);

      const dropItems = (row.dropItemIds ?? [])
        .map((id) => itemMap.get(id))
        .filter((it): it is ChapterDropItem => Boolean(it))
        .sort((a, b) => b.rarity - a.rarity || a.itemId - b.itemId);

      return {
        chapterId: row.chapterId,
        chapterCode: row.chapterCode,
        name: row.name,
        profiles: row.profiles,
        mapId: row.mapId,
        actId: row.actId,
        category: row.category as "normal" | "hard" | "event",
        unlockLevel: row.unlockLevel,
        entryOil: row.entryOil,
        oilLimitMob: row.oilLimitMob,
        oilLimitBoss: row.oilLimitBoss,
        oilLimitSub: row.oilLimitSub,
        airDominance: row.airDominance,
        bestAirDominance: row.bestAirDominance,
        bossLevel: row.bossLevel,
        mobLevelMin: row.mobLevelMin,
        mobLevelMax: row.mobLevelMax,
        bossExp: row.bossExp,
        dropShips,
        dropItems,
      };
    });

    return {
      items: list,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async listItems(query: ItemQueryInput): Promise<PaginatedResponse<ItemDto>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (query.q) {
      conditions.push(ilike(items.searchText, `%${query.q.toLowerCase()}%`));
    }
    if (query.type !== undefined) {
      conditions.push(eq(items.type, query.type));
    }
    if (query.rarity !== undefined) {
      conditions.push(eq(items.rarity, query.rarity));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.pageSize;

    const [totalRow, rows] = await Promise.all([
      this.database.db.select({ total: count() }).from(items).where(whereClause),
      this.database.db
        .select()
        .from(items)
        .where(whereClause)
        .orderBy(desc(items.rarity), asc(items.itemId))
        .limit(query.pageSize)
        .offset(offset),
    ]);

    const total = totalRow[0]?.total ?? 0;

    return {
      items: rows.map((r) => ({
        itemId: r.itemId,
        name: r.name,
        desc: r.desc,
        type: r.type,
        rarity: r.rarity,
        iconKey: r.iconKey,
        iconPath: r.iconPath,
        usage: r.usage,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }
}
