import {
  type AttrKey,
  INTIMACY_PRESETS,
  type PaginatedResponse,
  type ShipDetailDto,
  type ShipListItem,
  type ShipQueryInput,
  type ShipRankingItem,
  type SkinGalleryItem,
  type VoiceSearchHit,
  calculateShipEhp,
  calculateShipStats,
} from "@azurbuilder/core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  shipRetrofits,
  shipSkinVoices,
  shipSkins,
  shipVariants,
  ships,
  skills,
  sql,
} from "@azurbuilder/db";
import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../db/database.service";

@Injectable()
export class ShipsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listShips(query: ShipQueryInput): Promise<PaginatedResponse<ShipListItem>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (query.q) {
      conditions.push(ilike(ships.searchText, `%${query.q.toLowerCase()}%`));
    }
    if (query.nationality !== undefined) {
      conditions.push(eq(ships.nationality, query.nationality));
    }
    if (query.hullType !== undefined) {
      conditions.push(eq(ships.hullType, query.hullType));
    }
    if (query.rarity !== undefined) {
      conditions.push(eq(ships.rarity, query.rarity));
    }
    if (query.handbookType !== undefined) {
      conditions.push(eq(ships.handbookType, query.handbookType));
    }
    if (query.hasRetrofit !== undefined) {
      conditions.push(eq(ships.hasRetrofit, query.hasRetrofit));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const orderDirection = query.order === "desc" ? desc : asc;

    const orderColumn =
      query.sort === "rarity"
        ? ships.rarity
        : query.sort === "name"
          ? ships.name
          : query.sort === "groupId"
            ? ships.groupId
            : ships.indexId;

    const offset = (query.page - 1) * query.pageSize;

    const [totalRow, shipRows] = await Promise.all([
      this.database.db.select({ total: count() }).from(ships).where(whereClause),
      this.database.db
        .select()
        .from(ships)
        .where(whereClause)
        .orderBy(orderDirection(orderColumn), asc(ships.groupId))
        .limit(query.pageSize)
        .offset(offset),
    ]);

    const total = totalRow[0]?.total ?? 0;
    const defaultSkinIds = shipRows.map((s) => s.defaultSkinId);

    const skinRows =
      defaultSkinIds.length > 0
        ? await this.database.db
            .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
            .from(shipSkins)
            .where(inArray(shipSkins.skinId, defaultSkinIds))
        : [];
    const skinAssetMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));

    const items: ShipListItem[] = shipRows.map((ship) => {
      const assets = skinAssetMap.get(ship.defaultSkinId);
      return {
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
        iconPath: assets?.icon ?? null,
        bannerPath: assets?.banner ?? null,
      };
    });

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getShipDetail(groupId: number): Promise<ShipDetailDto> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const [ship] = await this.database.db
      .select()
      .from(ships)
      .where(eq(ships.groupId, groupId))
      .limit(1);

    if (!ship) {
      throw new NotFoundException(`找不到艦船 groupId=${groupId}`);
    }

    const [variants, skins, retrofitRows] = await Promise.all([
      this.database.db
        .select()
        .from(shipVariants)
        .where(eq(shipVariants.groupId, groupId))
        .orderBy(asc(shipVariants.shipId)),
      this.database.db
        .select()
        .from(shipSkins)
        .where(eq(shipSkins.groupId, groupId))
        .orderBy(asc(shipSkins.groupIndex), asc(shipSkins.skinId)),
      this.database.db
        .select()
        .from(shipRetrofits)
        .where(eq(shipRetrofits.groupId, groupId))
        .limit(1),
    ]);

    const playableVariants = variants.filter(
      (v) => Math.floor(v.shipId / 10) === groupId && v.shipId % 10 >= 1 && v.shipId % 10 <= 4,
    );
    const finalVariants = playableVariants.length > 0 ? playableVariants : variants;

    const retrofit = retrofitRows[0] ?? null;
    const skillIds = Array.from(
      new Set([...finalVariants.flatMap((v) => v.skillIds), ...(retrofit?.transSkillIds ?? [])]),
    );

    const skillRows =
      skillIds.length > 0
        ? await this.database.db.select().from(skills).where(inArray(skills.skillId, skillIds))
        : [];

    const defaultSkin = skins.find((s) => s.skinId === ship.defaultSkinId) ?? skins[0];

    return {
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
      iconPath: defaultSkin?.assets.icon ?? null,
      bannerPath: defaultSkin?.assets.banner ?? null,
      hexagon: ship.hexagon,
      obtainMethods: ship.obtainMethods,
      fleetTech: ship.fleetTech,
      variants: finalVariants.map((v) => ({
        shipId: v.shipId,
        star: v.star,
        starMax: v.starMax,
        maxLevel: v.maxLevel,
        rarity: v.rarity,
        oilAtStart: v.oilAtStart,
        oilAtEnd: v.oilAtEnd,
        baseAttrs: v.baseAttrs,
        growthAttrs: v.growthAttrs,
        growthExtraAttrs: v.growthExtraAttrs,
        strengthenAttrs: v.strengthenAttrs,
        equipSlots: v.equipSlots,
        skillIds: v.skillIds,
        breakoutDesc: v.breakoutDesc,
      })),
      skins: skins.map((s) => ({
        skinId: s.skinId,
        groupIndex: s.groupIndex,
        name: s.name,
        desc: s.desc,
        skinType: s.skinType,
        paintingKey: s.paintingKey,
        prefabKey: s.prefabKey,
        illustratorId: s.illustratorId,
        voiceActorId: s.voiceActorId,
        tags: s.tags,
        assets: s.assets,
      })),
      skills: skillRows.map((sk) => ({
        skillId: sk.skillId,
        name: sk.name,
        descTemplate: sk.descTemplate,
        descParams: sk.descParams,
        skillType: sk.skillType,
        iconKey: sk.iconKey,
        iconPath: sk.iconPath,
      })),
      retrofit: retrofit
        ? {
            groupId: retrofit.groupId,
            transSkinId: retrofit.transSkinId,
            transRadar: retrofit.transRadar,
            transSkillIds: retrofit.transSkillIds,
            nodes: retrofit.nodes,
          }
        : null,
    };
  }

  async listFleetTechShips() {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const allShips = await this.database.db
      .select({
        groupId: ships.groupId,
        indexId: ships.indexId,
        name: ships.name,
        nationality: ships.nationality,
        hullType: ships.hullType,
        rarity: ships.rarity,
        defaultSkinId: ships.defaultSkinId,
        fleetTech: ships.fleetTech,
      })
      .from(ships)
      .orderBy(asc(ships.indexId));

    const techShips = allShips.filter((s) => s.fleetTech !== null);
    const defaultSkinIds = techShips.map((s) => s.defaultSkinId);
    const skinRows =
      defaultSkinIds.length > 0
        ? await this.database.db
            .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
            .from(shipSkins)
            .where(inArray(shipSkins.skinId, defaultSkinIds))
        : [];
    const skinMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));

    return techShips.map((s) => ({
      groupId: s.groupId,
      indexId: s.indexId,
      name: s.name,
      nationality: s.nationality,
      hullType: s.hullType,
      rarity: s.rarity,
      iconPath: skinMap.get(s.defaultSkinId)?.icon ?? null,
      fleetTech: s.fleetTech,
    }));
  }

  async getSkinVoices(skinId: number) {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const [row] = await this.database.db
      .select()
      .from(shipSkinVoices)
      .where(eq(shipSkinVoices.skinId, skinId))
      .limit(1);

    if (!row) {
      throw new NotFoundException(`找不到換裝語音 skinId=${skinId}`);
    }

    return {
      skinId: row.skinId,
      lines: row.lines,
      extraLines: row.extraLines,
    };
  }

  async listAllShipsCompact(): Promise<ShipListItem[]> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const [shipRows, skinRows] = await Promise.all([
      this.database.db.select().from(ships).orderBy(asc(ships.indexId), asc(ships.groupId)),
      this.database.db
        .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
        .from(shipSkins),
    ]);
    const skinMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));

    return shipRows.map((ship) => {
      const assets = skinMap.get(ship.defaultSkinId);
      return {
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
        iconPath: assets?.icon ?? null,
        bannerPath: assets?.banner ?? null,
      };
    });
  }

  async listShipRankings(params: {
    hullType?: number;
    nationality?: number;
    rarity?: number;
    sort?: string;
    level?: number;
    intimacy?: string;
    enemyHit?: number;
    limit?: number;
  }): Promise<ShipRankingItem[]> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (params.hullType !== undefined) {
      conditions.push(eq(ships.hullType, params.hullType));
    }
    if (params.nationality !== undefined) {
      conditions.push(eq(ships.nationality, params.nationality));
    }
    if (params.rarity !== undefined) {
      conditions.push(eq(ships.rarity, params.rarity));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const shipRows = await this.database.db.select().from(ships).where(whereClause);
    if (shipRows.length === 0) return [];

    const groupIds = shipRows.map((s) => s.groupId);
    const defaultSkinIds = shipRows.map((s) => s.defaultSkinId);

    const [variantRows, skinRows] = await Promise.all([
      this.database.db.select().from(shipVariants).where(inArray(shipVariants.groupId, groupIds)),
      this.database.db
        .select({ skinId: shipSkins.skinId, assets: shipSkins.assets })
        .from(shipSkins)
        .where(inArray(shipSkins.skinId, defaultSkinIds)),
    ]);

    const skinMap = new Map(skinRows.map((s) => [s.skinId, s.assets]));
    const maxVariantMap = new Map<number, (typeof variantRows)[number]>();
    for (const v of variantRows) {
      const isPlayable =
        Math.floor(v.shipId / 10) === v.groupId && v.shipId % 10 >= 1 && v.shipId % 10 <= 4;
      const existing = maxVariantMap.get(v.groupId);
      if (!existing) {
        maxVariantMap.set(v.groupId, v);
      } else {
        const existingPlayable =
          Math.floor(existing.shipId / 10) === existing.groupId &&
          existing.shipId % 10 >= 1 &&
          existing.shipId % 10 <= 4;
        if (isPlayable && (!existingPlayable || v.shipId > existing.shipId)) {
          maxVariantMap.set(v.groupId, v);
        } else if (!existingPlayable && v.shipId > existing.shipId) {
          maxVariantMap.set(v.groupId, v);
        }
      }
    }

    const level = Math.max(1, Math.min(125, params.level ?? 125));
    const intimacyEntry =
      INTIMACY_PRESETS.find((item) => item.key === params.intimacy) ?? INTIMACY_PRESETS[3]!;
    const enemyHit = Math.max(1, Math.min(300, params.enemyHit ?? 75));
    const sortKey = params.sort ?? "ehp";
    const limit = Math.max(1, Math.min(100, params.limit ?? 50));

    const ranked: ShipRankingItem[] = [];
    for (const ship of shipRows) {
      const variant = maxVariantMap.get(ship.groupId);
      if (!variant) continue;

      const stats = calculateShipStats({
        level,
        intimacyMultiplier: intimacyEntry.multiplier,
        baseAttrs: variant.baseAttrs,
        growthAttrs: variant.growthAttrs,
        growthExtraAttrs: variant.growthExtraAttrs,
        strengthenAttrs: variant.strengthenAttrs,
      });

      const ehpRes = calculateShipEhp({
        durability: stats.durability,
        dodge: stats.dodge,
        luck: stats.luck,
        enemyHit,
      });

      ranked.push({
        groupId: ship.groupId,
        indexId: ship.indexId,
        name: ship.name,
        nationality: ship.nationality,
        hullType: ship.hullType,
        rarity: ship.rarity,
        armorType: ship.armorType,
        hasRetrofit: ship.hasRetrofit,
        iconPath: skinMap.get(ship.defaultSkinId)?.icon ?? null,
        oilAtEnd: variant.oilAtEnd,
        stats,
        ehp: ehpRes.ehp,
        evasionRatePct: ehpRes.evasionRatePct,
      });
    }

    const validStatKeys = new Set<AttrKey>([
      "durability",
      "cannon",
      "torpedo",
      "antiaircraft",
      "air",
      "reload",
      "hit",
      "dodge",
      "speed",
      "luck",
      "antisub",
    ]);

    ranked.sort((a, b) => {
      if (sortKey === "ehp") {
        return b.ehp - a.ehp || b.stats.durability - a.stats.durability;
      }
      if (validStatKeys.has(sortKey as AttrKey)) {
        const k = sortKey as AttrKey;
        return (b.stats[k] ?? 0) - (a.stats[k] ?? 0) || b.ehp - a.ehp;
      }
      return b.ehp - a.ehp;
    });

    return ranked.slice(0, limit);
  }

  async listSkinsGallery(params: {
    q?: string;
    tag?: number;
    illustratorId?: number;
    voiceActorId?: number;
    nonDefaultOnly?: boolean;
    hasLive2d?: boolean;
    page: number;
    pageSize: number;
  }): Promise<PaginatedResponse<SkinGalleryItem>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (params.nonDefaultOnly && !params.hasLive2d) {
      conditions.push(sql`${shipSkins.groupIndex} > 0`);
    }
    if (params.hasLive2d) {
      conditions.push(sql`COALESCE(${shipSkins.assets}->>'live2d', '') <> ''`);
    }
    if (params.tag !== undefined) {
      conditions.push(sql`${shipSkins.tags} @> ${JSON.stringify([params.tag])}::jsonb`);
    }
    if (params.illustratorId !== undefined) {
      conditions.push(eq(shipSkins.illustratorId, params.illustratorId));
    }
    if (params.voiceActorId !== undefined) {
      conditions.push(eq(shipSkins.voiceActorId, params.voiceActorId));
    }
    if (params.q) {
      const pattern = `%${params.q.toLowerCase()}%`;
      conditions.push(
        or(
          ilike(shipSkins.name, pattern),
          ilike(shipSkins.desc, pattern),
          ilike(ships.searchText, pattern),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (params.page - 1) * params.pageSize;

    const [totalRow, rows] = await Promise.all([
      this.database.db
        .select({ total: count() })
        .from(shipSkins)
        .innerJoin(ships, eq(shipSkins.groupId, ships.groupId))
        .where(whereClause),
      this.database.db
        .select({
          skinId: shipSkins.skinId,
          groupId: shipSkins.groupId,
          name: shipSkins.name,
          desc: shipSkins.desc,
          skinType: shipSkins.skinType,
          illustratorId: shipSkins.illustratorId,
          voiceActorId: shipSkins.voiceActorId,
          tags: shipSkins.tags,
          assets: shipSkins.assets,
          shipName: ships.name,
          shipRarity: ships.rarity,
          nationality: ships.nationality,
          hullType: ships.hullType,
        })
        .from(shipSkins)
        .innerJoin(ships, eq(shipSkins.groupId, ships.groupId))
        .where(whereClause)
        .orderBy(desc(shipSkins.skinId))
        .limit(params.pageSize)
        .offset(offset),
    ]);

    const total = totalRow[0]?.total ?? 0;

    return {
      items: rows.map((r) => ({
        skinId: r.skinId,
        groupId: r.groupId,
        shipName: r.shipName,
        shipRarity: r.shipRarity,
        nationality: r.nationality,
        hullType: r.hullType,
        name: r.name,
        desc: r.desc,
        skinType: r.skinType,
        illustratorId: r.illustratorId,
        voiceActorId: r.voiceActorId,
        tags: r.tags ?? [],
        iconPath: r.assets?.icon ?? null,
        paintingPath: r.assets?.painting ?? null,
        bannerPath: r.assets?.banner ?? null,
        live2dUrl: r.assets?.live2d ?? null,
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
  }

  async searchSkinVoices(params: {
    q: string;
    page: number;
    pageSize: number;
  }): Promise<PaginatedResponse<VoiceSearchHit>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const q = params.q.trim();
    if (!q) {
      return {
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: 1,
      };
    }

    const pattern = `%${q}%`;
    const whereClause = or(
      sql`${shipSkinVoices.lines}::text ILIKE ${pattern}`,
      sql`${shipSkinVoices.extraLines}::text ILIKE ${pattern}`,
    );

    const offset = (params.page - 1) * params.pageSize;
    const [totalRow, rows] = await Promise.all([
      this.database.db
        .select({ total: count() })
        .from(shipSkinVoices)
        .innerJoin(shipSkins, eq(shipSkinVoices.skinId, shipSkins.skinId))
        .innerJoin(ships, eq(shipSkins.groupId, ships.groupId))
        .where(whereClause),
      this.database.db
        .select({
          skinId: shipSkinVoices.skinId,
          lines: shipSkinVoices.lines,
          extraLines: shipSkinVoices.extraLines,
          skinName: shipSkins.name,
          assets: shipSkins.assets,
          groupId: ships.groupId,
          shipName: ships.name,
        })
        .from(shipSkinVoices)
        .innerJoin(shipSkins, eq(shipSkinVoices.skinId, shipSkins.skinId))
        .innerJoin(ships, eq(shipSkins.groupId, ships.groupId))
        .where(whereClause)
        .orderBy(asc(ships.indexId), asc(shipSkinVoices.skinId))
        .limit(params.pageSize)
        .offset(offset),
    ]);

    const lowerQ = q.toLowerCase();
    const hits: VoiceSearchHit[] = [];

    for (const row of rows) {
      let matchedKey = "";
      let matchedText = "";

      const entries = [...Object.entries(row.lines ?? {}), ...Object.entries(row.extraLines ?? {})];
      for (const [k, v] of entries) {
        if (typeof v === "string" && v.toLowerCase().includes(lowerQ)) {
          matchedKey = k;
          matchedText = v;
          break;
        }
      }

      if (matchedText) {
        hits.push({
          skinId: row.skinId,
          groupId: row.groupId,
          shipName: row.shipName,
          skinName: row.skinName,
          iconPath: row.assets?.icon ?? null,
          lineKey: matchedKey,
          text: matchedText,
        });
      }
    }

    const total = totalRow[0]?.total ?? 0;
    return {
      items: hits,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
  }
}
