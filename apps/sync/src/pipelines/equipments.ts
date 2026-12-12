import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { weaponReloadMaxToBaseSec } from "@azurbuilder/core";
import {
  type AzurBuilderDb,
  equipmentLevels,
  equipments,
  gameEnums,
  skills,
  spweapons,
  sql,
} from "@azurbuilder/db";
import {
  type LuaRecord,
  buildNameCodeMap,
  expandNameCodes,
  loadTwLuaTable,
} from "../lua-loader.js";

export interface EquipmentsSyncSummary {
  twVersion: string;
  equipTypesCount: number;
  equipmentsCount: number;
  levelsCount: number;
  spweaponsCount: number;
  equipSkillsCount: number;
}

const SPECIALITY_MAP: Record<string, string> = {
  "<[LOCK]>": "鎖定",
  "<[SCA]>": "散射",
  "<[VOL]>": "投射",
  "<[NOR]>": "通常",
  "<[TOR]>": "魚雷",
  "<[AIR]>": "航空",
  "<[ANTI]>": "防空",
  "<[NA]>": "無",
};

function cleanUnityRichText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/<color=[^>]+>/gi, "")
    .replace(/<\/color>/gi, "")
    .trim();
  if (!cleaned || cleaned === "說明未填寫") return null;
  return cleaned;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => Number(v)).filter((n) => Number.isFinite(n));
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.length > 0);
}

function extractSkillIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const ids: number[] = [];
  for (const item of raw) {
    if (typeof item === "number" && Number.isFinite(item) && item > 0) {
      ids.push(item);
    } else if (Array.isArray(item) && typeof item[0] === "number" && item[0] > 0) {
      ids.push(item[0]);
    }
  }
  return Array.from(new Set(ids));
}

function extractEquipAttrs(stat: LuaRecord): Record<string, number> {
  const attrs: Record<string, number> = {};
  for (let i = 1; i <= 3; i++) {
    const attrName = stat[`attribute_${i}`];
    const attrVal = Number(stat[`value_${i}`]);
    if (
      typeof attrName === "string" &&
      attrName.length > 0 &&
      Number.isFinite(attrVal) &&
      attrVal !== 0
    ) {
      attrs[attrName] = (attrs[attrName] ?? 0) + attrVal;
    }
  }
  return attrs;
}

function extractSkillParams(raw: unknown): [string, string?][] {
  if (!Array.isArray(raw)) return [];
  const params: [string, string?][] = [];
  for (const pair of raw) {
    if (Array.isArray(pair) && pair.length > 0) {
      const minVal = String(pair[0] ?? "");
      const maxVal = pair[1] !== undefined && pair[1] !== null ? String(pair[1]) : undefined;
      params.push(maxVal !== undefined ? [minVal, maxVal] : [minVal]);
    }
  }
  return params;
}

/**
 * 快速單趟解析大型 weapon_property.lua（>120萬行），僅提取 reload_max 與 base 繼承，
 * 避免 WASM 記憶體暴漲並能於 1 秒內算出全部武器的基準射速秒數。
 */
async function loadWeaponReloadMap(twDir: string): Promise<Map<number, number>> {
  const rawEntries = new Map<number, { base?: number; reloadMax?: number }>();
  const files = ["weapon_property.lua", "weapon_property_2.lua", "weapon_property_3.lua"];

  for (const filename of files) {
    const filePath = resolve(twDir, "sharecfgdata", filename);
    if (!existsSync(filePath)) continue;

    const text = await readFile(filePath, "utf8");
    const lines = text.split("\n");
    let currentId: number | null = null;
    let current: { base?: number; reloadMax?: number } = {};

    for (const line of lines) {
      const headerMatch = line.match(/weapon_property(?:_\d+)?\[(\d+)\]\s*=\s*\{/);
      if (headerMatch) {
        if (currentId !== null) {
          rawEntries.set(currentId, current);
        }
        currentId = Number(headerMatch[1]);
        current = {};
        continue;
      }

      if (currentId === null) continue;

      if (line.includes("reload_max =")) {
        const m = line.match(/reload_max\s*=\s*(\d+(?:\.\d+)?)/);
        if (m) current.reloadMax = Number(m[1]);
      } else if (line.includes("base =")) {
        const m = line.match(/\bbase\s*=\s*(\d+)/);
        if (m) current.base = Number(m[1]);
      } else if (line.startsWith("}")) {
        rawEntries.set(currentId, current);
        currentId = null;
        current = {};
      }
    }

    if (currentId !== null) {
      rawEntries.set(currentId, current);
    }
  }

  // 解析 base 繼承鏈
  const resolved = new Map<number, number>();
  const resolveReload = (id: number, depth = 0): number | undefined => {
    if (resolved.has(id)) return resolved.get(id);
    if (depth > 20) return undefined;
    const entry = rawEntries.get(id);
    if (!entry) return undefined;
    if (entry.reloadMax !== undefined) {
      resolved.set(id, entry.reloadMax);
      return entry.reloadMax;
    }
    if (entry.base !== undefined) {
      const parentVal = resolveReload(entry.base, depth + 1);
      if (parentVal !== undefined) {
        resolved.set(id, parentVal);
        return parentVal;
      }
    }
    return undefined;
  };

  for (const id of rawEntries.keys()) {
    resolveReload(id);
  }

  return resolved;
}

async function upsertChunks<T>(
  items: T[],
  chunkSize: number,
  handler: (chunk: T[]) => Promise<void>,
): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    await handler(items.slice(i, i + chunkSize));
  }
}

export async function runEquipmentsSync(options: {
  twDir: string;
  twVersion: string;
  db: AzurBuilderDb | null;
  dryRun: boolean;
}): Promise<EquipmentsSyncSummary> {
  const { twDir, twVersion, db, dryRun } = options;

  console.log(`[equipments] 正在載入台服裝備、武器射速與特殊兵裝 Lua (版本 ${twVersion})...`);
  const [
    rawNameCodes,
    rawEquipTypes,
    rawEquipTemplates,
    rawEquipStats,
    rawSpweapons,
    rawSpweaponTypes,
    rawSkills,
    weaponReloadMap,
  ] = await Promise.all([
    loadTwLuaTable(twDir, "name_code"),
    loadTwLuaTable(twDir, "equip_data_by_type"),
    loadTwLuaTable(twDir, "equip_data_template"),
    loadTwLuaTable(twDir, "equip_data_statistics"),
    loadTwLuaTable(twDir, "spweapon_data_statistics"),
    loadTwLuaTable(twDir, "spweapon_type"),
    loadTwLuaTable(twDir, "skill_data_template"),
    loadWeaponReloadMap(twDir),
  ]);

  const spweaponTypeHulls = new Map<number, number[]>();
  for (const [k, entry] of Object.entries(rawSpweaponTypes)) {
    const typeId = asNumber(entry.spweapon_type ?? k, -1);
    if (typeId > 0) {
      spweaponTypeHulls.set(typeId, asNumberArray(entry.ship_type));
    }
  }

  const nameCodeMap = buildNameCodeMap(rawNameCodes);
  console.log(`[equipments] 已解析武器射速條目：${weaponReloadMap.size}`);

  // 1. 裝備類型常數
  const equipTypeEnums: (typeof gameEnums.$inferInsert)[] = [];
  for (const [key, entry] of Object.entries(rawEquipTypes)) {
    const code = asNumber(entry.equip_type ?? key, -1);
    if (code <= 0) continue;
    equipTypeEnums.push({
      category: "equip_type",
      code,
      nameTw: String(entry.type_name2 ?? entry.type_name ?? `裝備類型 ${code}`),
      shortCode: String(entry.type_name ?? ""),
      meta: { compareGroup: asNumber(entry.compare_group, 0) },
    });
  }

  // 2. 依 group 分組 equip_data_template（只保留玩家可取得之正式裝備）
  const templatesByGroup = new Map<number, LuaRecord[]>();
  for (const tpl of Object.values(rawEquipTemplates)) {
    const groupId = asNumber(tpl.group ?? tpl.id, -1);
    if (groupId <= 0) continue;
    const list = templatesByGroup.get(groupId) ?? [];
    list.push(tpl);
    templatesByGroup.set(groupId, list);
  }

  const equipRows: (typeof equipments.$inferInsert)[] = [];
  const levelRows: (typeof equipmentLevels.$inferInsert)[] = [];
  const referencedSkillIds = new Set<number>();

  for (const [groupId, groupTemplates] of templatesByGroup.entries()) {
    const sorted = groupTemplates.sort((a, b) => asNumber(a.level, 1) - asNumber(b.level, 1));
    const baseTpl = sorted[0]!;
    const baseStatRaw = rawEquipStats[String(baseTpl.id)];
    if (!baseStatRaw) continue;

    const baseStat = expandNameCodes(baseStatRaw, nameCodeMap);
    const name = String(baseStat.name ?? "").trim();
    const iconKey = String(baseStat.icon ?? "").trim();
    const rarity = asNumber(baseStat.rarity, 1);
    // 排除序章、敵人或無名測試裝備
    if (!name || !iconKey || iconKey === "1" || name.startsWith("序章") || rarity < 2) continue;

    const maxTpl = sorted[sorted.length - 1]!;
    const maxStatRaw = rawEquipStats[String(maxTpl.id)] ?? baseStatRaw;
    const maxStat = expandNameCodes(maxStatRaw, nameCodeMap);

    const skillIds = Array.from(
      new Set([...extractSkillIds(baseStat.skill_id), ...extractSkillIds(maxStat.skill_id)]),
    );
    for (const sid of skillIds) referencedSkillIds.add(sid);

    const levelItems: (typeof equipmentLevels.$inferInsert)[] = [];
    let maxReloadSec: number | null = null;

    for (const tpl of sorted) {
      const equipId = asNumber(tpl.id, -1);
      const statRaw = rawEquipStats[String(equipId)];
      if (equipId <= 0 || !statRaw) continue;
      const stat = expandNameCodes(statRaw, nameCodeMap);
      const level = asNumber(tpl.level, 1);
      const weaponIds = asNumberArray(stat.weapon_id);

      let reloadSec: number | null = null;
      for (const wid of weaponIds) {
        const rm = weaponReloadMap.get(wid);
        if (rm !== undefined && rm > 0) {
          reloadSec = weaponReloadMaxToBaseSec(rm);
          break;
        }
      }
      if (reloadSec !== null) {
        maxReloadSec = reloadSec;
      }

      levelItems.push({
        equipId,
        groupId,
        level,
        enhanceLabel: `+${Math.max(0, level - 1)}`,
        attrs: extractEquipAttrs(stat),
        damageText:
          typeof stat.damage === "string" && stat.damage.trim() ? stat.damage.trim() : null,
        reloadSec,
        weaponIds,
        antiSiren: asNumber(stat.anti_siren, 0),
      });
    }

    if (levelItems.length === 0) continue;
    const lastLevel = levelItems[levelItems.length - 1]!;
    const labels = asStringArray(baseStat.label);
    const rawSpec = typeof baseStat.speciality === "string" ? baseStat.speciality : "";
    const speciality =
      SPECIALITY_MAP[rawSpec] ?? (rawSpec.startsWith("<[") ? null : rawSpec || null);

    equipRows.push({
      groupId,
      name,
      desc: cleanUnityRichText(baseStat.descrip),
      type: asNumber(baseStat.type ?? baseTpl.type, 10),
      rarity,
      nationality: asNumber(baseStat.nationality, 0),
      tech: asNumber(baseStat.tech, 0),
      iconKey,
      speciality,
      labels,
      partMain: asNumberArray(baseStat.part_main),
      partSub: asNumberArray(baseStat.part_sub),
      shipTypeForbidden: asNumberArray(baseTpl.ship_type_forbidden),
      skillIds,
      maxLevel: lastLevel.level,
      maxEnhanceLabel: lastLevel.enhanceLabel,
      baseReloadSec: maxReloadSec,
      maxAttrs: lastLevel.attrs,
      maxDamageText: lastLevel.damageText,
      searchText:
        `${name} ${labels.join(" ")} ${groupId} T${asNumber(baseStat.tech, 0)}`.toLowerCase(),
      updatedAt: new Date(),
    });

    levelRows.push(...levelItems);
  }

  // 3. 特殊兵裝（專武與通用兵裝，取滿強化最終等級）
  const spGroups = new Map<number, LuaRecord[]>();
  for (const rawEntry of Object.values(rawSpweapons)) {
    const entry = expandNameCodes(rawEntry, nameCodeMap);
    const id = asNumber(entry.id, -1);
    if (id <= 0) continue;
    // base 欄位若存在，代表它是升級版；主群組 ID 為 base 或自身 id
    const rootId = asNumber(entry.base, id);
    const list = spGroups.get(rootId) ?? [];
    list.push(entry);
    spGroups.set(rootId, list);
  }

  const spweaponRows: (typeof spweapons.$inferInsert)[] = [];
  for (const [rootId, entries] of spGroups.entries()) {
    const sorted = entries.sort((a, b) => asNumber(a.level, 1) - asNumber(b.level, 1));
    const maxEntry = sorted[sorted.length - 1]!;
    const name = String(maxEntry.name ?? "").trim();
    if (!name) continue;

    const effectSkillId = asNumber(maxEntry.effect_id_display ?? maxEntry.effect_id, 0);
    if (effectSkillId > 0) referencedSkillIds.add(effectSkillId);

    const skillUpgrade: number[][] = [];
    if (Array.isArray(maxEntry.skill_upgrade)) {
      for (const pair of maxEntry.skill_upgrade) {
        if (Array.isArray(pair)) {
          const nums = pair.map((v) => Number(v)).filter((n) => Number.isFinite(n));
          if (nums.length >= 2) {
            skillUpgrade.push(nums);
            referencedSkillIds.add(nums[1]!);
          }
        }
      }
    }

    const spType = asNumber(maxEntry.type, 10);
    const rawUsability = asNumberArray(maxEntry.usability);
    const usability =
      rawUsability.length > 0 ? rawUsability : (spweaponTypeHulls.get(spType) ?? []);

    spweaponRows.push({
      groupId: rootId,
      name,
      desc: cleanUnityRichText(maxEntry.descrip),
      type: spType,
      rarity: asNumber(maxEntry.rarity, 2),
      iconKey: String(maxEntry.icon ?? rootId),
      uniqueShipGroupId: asNumber(maxEntry.unique, 0),
      usability,
      attr1: typeof maxEntry.attribute_1 === "string" ? maxEntry.attribute_1 : null,
      val1: asNumber(maxEntry.value_1, 0),
      val1Random: asNumber(maxEntry.value_1_random, 0),
      attr2: typeof maxEntry.attribute_2 === "string" ? maxEntry.attribute_2 : null,
      val2: asNumber(maxEntry.value_2, 0),
      val2Random: asNumber(maxEntry.value_2_random, 0),
      effectSkillId: effectSkillId > 0 ? effectSkillId : null,
      skillUpgrade,
      maxLevel: asNumber(maxEntry.level, 1),
      searchText: `${name} ${rootId} ${asNumber(maxEntry.unique, 0)}`.toLowerCase(),
      updatedAt: new Date(),
    });
  }

  // 4. 裝備與兵裝引用到的技能
  const equipSkillRows: (typeof skills.$inferInsert)[] = [];
  for (const sid of referencedSkillIds) {
    const rawSkill = rawSkills[String(sid)];
    if (!rawSkill) continue;
    const skill = expandNameCodes(rawSkill, nameCodeMap);
    equipSkillRows.push({
      skillId: sid,
      name: String(skill.name ?? `Skill #${sid}`),
      descTemplate: cleanUnityRichText(skill.desc) ?? "",
      descParams: extractSkillParams(skill.desc_get_add),
      skillType: asNumber(skill.type, 1),
      iconKey: skill.icon !== undefined && skill.icon !== null ? String(skill.icon) : null,
      updatedAt: new Date(),
    });
  }

  const summary: EquipmentsSyncSummary = {
    twVersion,
    equipTypesCount: equipTypeEnums.length,
    equipmentsCount: equipRows.length,
    levelsCount: levelRows.length,
    spweaponsCount: spweaponRows.length,
    equipSkillsCount: equipSkillRows.length,
  };

  console.log("[equipments] 解析結果摘要：", summary);

  if (dryRun || !db) {
    console.log("[equipments] --dry-run 模式：略過資料庫寫入。");
    return summary;
  }

  console.log("[equipments] 開始寫入 Neon PostgreSQL...");

  await upsertChunks(equipTypeEnums, 100, async (chunk) => {
    await db
      .insert(gameEnums)
      .values(chunk)
      .onConflictDoUpdate({
        target: [gameEnums.category, gameEnums.code],
        set: {
          nameTw: sql`excluded.name_tw`,
          shortCode: sql`excluded.short_code`,
          meta: sql`excluded.meta`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(equipRows, 200, async (chunk) => {
    await db
      .insert(equipments)
      .values(chunk)
      .onConflictDoUpdate({
        target: equipments.groupId,
        set: {
          name: sql`excluded.name`,
          desc: sql`excluded.desc`,
          type: sql`excluded.type`,
          rarity: sql`excluded.rarity`,
          nationality: sql`excluded.nationality`,
          tech: sql`excluded.tech`,
          iconKey: sql`excluded.icon_key`,
          speciality: sql`excluded.speciality`,
          labels: sql`excluded.labels`,
          partMain: sql`excluded.part_main`,
          partSub: sql`excluded.part_sub`,
          shipTypeForbidden: sql`excluded.ship_type_forbidden`,
          skillIds: sql`excluded.skill_ids`,
          maxLevel: sql`excluded.max_level`,
          maxEnhanceLabel: sql`excluded.max_enhance_label`,
          baseReloadSec: sql`excluded.base_reload_sec`,
          maxAttrs: sql`excluded.max_attrs`,
          maxDamageText: sql`excluded.max_damage_text`,
          searchText: sql`excluded.search_text`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(levelRows, 300, async (chunk) => {
    await db
      .insert(equipmentLevels)
      .values(chunk)
      .onConflictDoUpdate({
        target: equipmentLevels.equipId,
        set: {
          groupId: sql`excluded.group_id`,
          level: sql`excluded.level`,
          enhanceLabel: sql`excluded.enhance_label`,
          attrs: sql`excluded.attrs`,
          damageText: sql`excluded.damage_text`,
          reloadSec: sql`excluded.reload_sec`,
          weaponIds: sql`excluded.weapon_ids`,
          antiSiren: sql`excluded.anti_siren`,
        },
      });
  });

  await upsertChunks(spweaponRows, 200, async (chunk) => {
    await db
      .insert(spweapons)
      .values(chunk)
      .onConflictDoUpdate({
        target: spweapons.groupId,
        set: {
          name: sql`excluded.name`,
          desc: sql`excluded.desc`,
          type: sql`excluded.type`,
          rarity: sql`excluded.rarity`,
          iconKey: sql`excluded.icon_key`,
          uniqueShipGroupId: sql`excluded.unique_ship_group_id`,
          usability: sql`excluded.usability`,
          attr1: sql`excluded.attr_1`,
          val1: sql`excluded.val_1`,
          val1Random: sql`excluded.val_1_random`,
          attr2: sql`excluded.attr_2`,
          val2: sql`excluded.val_2`,
          val2Random: sql`excluded.val_2_random`,
          effectSkillId: sql`excluded.effect_skill_id`,
          skillUpgrade: sql`excluded.skill_upgrade`,
          maxLevel: sql`excluded.max_level`,
          searchText: sql`excluded.search_text`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(equipSkillRows, 200, async (chunk) => {
    await db
      .insert(skills)
      .values(chunk)
      .onConflictDoUpdate({
        target: skills.skillId,
        set: {
          name: sql`excluded.name`,
          descTemplate: sql`excluded.desc_template`,
          descParams: sql`excluded.desc_params`,
          skillType: sql`excluded.skill_type`,
          iconKey: sql`excluded.icon_key`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  console.log("[equipments] Neon PostgreSQL 同步完成！");
  return summary;
}
