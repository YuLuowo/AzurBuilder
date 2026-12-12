import type {
  PaginatedResponse,
  ShipDetailDto,
  ShipListItem,
  ShipQueryInput,
} from "@azurbuilder/core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  shipRetrofits,
  shipSkinVoices,
  shipSkins,
  shipVariants,
  ships,
  skills,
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
}
