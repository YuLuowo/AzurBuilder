import type {
  EquipmentDetailDto,
  EquipmentListItem,
  EquipmentQueryInput,
  PaginatedResponse,
  SpweaponDto,
  SpweaponQueryInput,
} from "@azurbuilder/core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  equipmentLevels,
  equipments,
  ilike,
  inArray,
  ne,
  ships,
  skills,
  spweapons,
  sql,
} from "@azurbuilder/db";
import { Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { Inject } from "@nestjs/common";
import { DatabaseService } from "../db/database.service";

@Injectable()
export class EquipmentsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listEquipments(query: EquipmentQueryInput): Promise<PaginatedResponse<EquipmentListItem>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (query.q) {
      conditions.push(ilike(equipments.searchText, `%${query.q.toLowerCase()}%`));
    }
    if (query.type !== undefined) {
      conditions.push(eq(equipments.type, query.type));
    }
    if (query.types) {
      const parsedTypes = query.types
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (parsedTypes.length > 0) {
        conditions.push(inArray(equipments.type, parsedTypes));
      }
    }
    if (query.rarity !== undefined) {
      conditions.push(eq(equipments.rarity, query.rarity));
    }
    if (query.nationality !== undefined) {
      conditions.push(eq(equipments.nationality, query.nationality));
    }
    if (query.hullType !== undefined) {
      conditions.push(
        sql`NOT (${equipments.shipTypeForbidden} @> jsonb_build_array(${query.hullType}::int))`,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const orderDir = query.order === "asc" ? asc : desc;
    const orderCol =
      query.sort === "name"
        ? equipments.name
        : query.sort === "reload"
          ? equipments.baseReloadSec
          : query.sort === "groupId"
            ? equipments.groupId
            : equipments.rarity;

    const offset = (query.page - 1) * query.pageSize;

    const [totalRow, rows] = await Promise.all([
      this.database.db.select({ total: count() }).from(equipments).where(whereClause),
      this.database.db
        .select()
        .from(equipments)
        .where(whereClause)
        .orderBy(orderDir(orderCol), desc(equipments.rarity), asc(equipments.groupId))
        .limit(query.pageSize)
        .offset(offset),
    ]);

    const total = totalRow[0]?.total ?? 0;

    return {
      items: rows.map((r) => ({
        groupId: r.groupId,
        name: r.name,
        desc: r.desc,
        type: r.type,
        rarity: r.rarity,
        nationality: r.nationality,
        tech: r.tech,
        iconKey: r.iconKey,
        iconPath: r.iconPath,
        speciality: r.speciality,
        labels: r.labels,
        partMain: r.partMain,
        partSub: r.partSub,
        shipTypeForbidden: r.shipTypeForbidden,
        maxLevel: r.maxLevel,
        maxEnhanceLabel: r.maxEnhanceLabel,
        baseReloadSec: r.baseReloadSec,
        maxAttrs: r.maxAttrs,
        maxDamageText: r.maxDamageText,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getEquipmentDetail(groupId: number): Promise<EquipmentDetailDto> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const [item] = await this.database.db
      .select()
      .from(equipments)
      .where(eq(equipments.groupId, groupId))
      .limit(1);

    if (!item) {
      throw new NotFoundException(`找不到裝備 groupId=${groupId}`);
    }

    const [levels, skillRows] = await Promise.all([
      this.database.db
        .select()
        .from(equipmentLevels)
        .where(eq(equipmentLevels.groupId, groupId))
        .orderBy(asc(equipmentLevels.level)),
      item.skillIds.length > 0
        ? this.database.db.select().from(skills).where(inArray(skills.skillId, item.skillIds))
        : Promise.resolve([]),
    ]);

    return {
      groupId: item.groupId,
      name: item.name,
      desc: item.desc,
      type: item.type,
      rarity: item.rarity,
      nationality: item.nationality,
      tech: item.tech,
      iconKey: item.iconKey,
      iconPath: item.iconPath,
      speciality: item.speciality,
      labels: item.labels,
      partMain: item.partMain,
      partSub: item.partSub,
      shipTypeForbidden: item.shipTypeForbidden,
      maxLevel: item.maxLevel,
      maxEnhanceLabel: item.maxEnhanceLabel,
      baseReloadSec: item.baseReloadSec,
      maxAttrs: item.maxAttrs,
      maxDamageText: item.maxDamageText,
      levels: levels.map((lv) => ({
        equipId: lv.equipId,
        level: lv.level,
        enhanceLabel: lv.enhanceLabel,
        attrs: lv.attrs,
        damageText: lv.damageText,
        reloadSec: lv.reloadSec,
        weaponIds: lv.weaponIds,
        antiSiren: lv.antiSiren,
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
    };
  }

  async listSpweapons(query: SpweaponQueryInput): Promise<PaginatedResponse<SpweaponDto>> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const conditions = [];
    if (query.q) {
      conditions.push(ilike(spweapons.searchText, `%${query.q.toLowerCase()}%`));
    }
    if (query.type !== undefined) {
      conditions.push(eq(spweapons.type, query.type));
    }
    if (query.rarity !== undefined) {
      conditions.push(eq(spweapons.rarity, query.rarity));
    }
    if (query.uniqueOnly) {
      conditions.push(ne(spweapons.uniqueShipGroupId, 0));
    }
    if (query.generalOnly) {
      conditions.push(eq(spweapons.uniqueShipGroupId, 0));
    }
    if (query.shipGroupId !== undefined) {
      conditions.push(eq(spweapons.uniqueShipGroupId, query.shipGroupId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.pageSize;

    const allMatching = await this.database.db
      .select()
      .from(spweapons)
      .where(whereClause)
      .orderBy(desc(spweapons.rarity), desc(spweapons.uniqueShipGroupId), asc(spweapons.groupId));

    const filteredByHull =
      query.hullType !== undefined
        ? allMatching.filter(
            (r) => r.usability.length === 0 || r.usability.includes(query.hullType!),
          )
        : allMatching;

    const total = filteredByHull.length;
    const rows = filteredByHull.slice(offset, offset + query.pageSize);

    const shipIds = Array.from(
      new Set(rows.map((r) => r.uniqueShipGroupId).filter((id) => id > 0)),
    );
    const skillIds = Array.from(
      new Set(rows.map((r) => r.effectSkillId).filter((id): id is number => id !== null && id > 0)),
    );

    const [shipRows, skillRows] = await Promise.all([
      shipIds.length > 0
        ? this.database.db
            .select({ groupId: ships.groupId, name: ships.name })
            .from(ships)
            .where(inArray(ships.groupId, shipIds))
        : Promise.resolve([]),
      skillIds.length > 0
        ? this.database.db.select().from(skills).where(inArray(skills.skillId, skillIds))
        : Promise.resolve([]),
    ]);

    const shipNameMap = new Map(shipRows.map((s) => [s.groupId, s.name]));
    const skillMap = new Map(skillRows.map((sk) => [sk.skillId, sk]));

    return {
      items: rows.map((r) => {
        const sk = r.effectSkillId ? skillMap.get(r.effectSkillId) : undefined;
        return {
          groupId: r.groupId,
          name: r.name,
          desc: r.desc,
          type: r.type,
          rarity: r.rarity,
          iconKey: r.iconKey,
          iconPath: r.iconPath,
          uniqueShipGroupId: r.uniqueShipGroupId,
          uniqueShipName:
            r.uniqueShipGroupId > 0 ? (shipNameMap.get(r.uniqueShipGroupId) ?? null) : null,
          usability: r.usability,
          attr1: r.attr1,
          val1: r.val1,
          val1Random: r.val1Random,
          attr2: r.attr2,
          val2: r.val2,
          val2Random: r.val2Random,
          effectSkillId: r.effectSkillId,
          effectSkill: sk
            ? {
                skillId: sk.skillId,
                name: sk.name,
                descTemplate: sk.descTemplate,
                descParams: sk.descParams,
                skillType: sk.skillType,
                iconKey: sk.iconKey,
                iconPath: sk.iconPath,
              }
            : null,
          maxLevel: r.maxLevel,
        };
      }),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }
}
