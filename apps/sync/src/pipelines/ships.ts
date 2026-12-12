import {
  ARMOR_TYPE_MAP,
  type EquipSlotInfo,
  type FleetTechInfo,
  HANDBOOK_TYPE_MAP,
  NATIONALITY_FALLBACK_MAP,
  RARITY_MAP,
  type ShipAttrMap,
  attrArrayToMap,
} from "@azurbuilder/core";
import {
  type AzurBuilderDb,
  count,
  gameEnums,
  shipRetrofits,
  shipSkinVoices,
  shipSkins,
  shipVariants,
  ships,
  skills,
  sql,
} from "@azurbuilder/db";
import {
  type LuaRecord,
  type LuaTableMap,
  buildNameCodeMap,
  expandNameCodes,
  loadTwLuaTable,
} from "../lua-loader.js";

export interface ShipsSyncSummary {
  twVersion: string;
  enumsCount: number;
  shipsCount: number;
  variantsCount: number;
  skinsCount: number;
  voicesCount: number;
  skillsCount: number;
  retrofitsCount: number;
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

function extractObtainMethods(rawDesc: unknown): string[] {
  if (!Array.isArray(rawDesc)) return [];
  const methods: string[] = [];
  for (const item of rawDesc) {
    if (Array.isArray(item) && typeof item[0] === "string" && item[0].trim()) {
      methods.push(item[0].trim());
    } else if (typeof item === "string" && item.trim()) {
      methods.push(item.trim());
    }
  }
  return Array.from(new Set(methods));
}

function extractStrengthenAttrs(entry: LuaRecord | undefined): Partial<ShipAttrMap> {
  if (!entry) return {};
  const durability = asNumberArray(entry.durability);
  if (durability.length >= 4) {
    return {
      cannon: durability[0] ?? 0,
      torpedo: durability[1] ?? 0,
      air: durability[3] ?? 0,
      reload: durability[4] ?? 0,
    };
  }
  return {};
}

function extractEquipSlots(tpl: LuaRecord, stat: LuaRecord): EquipSlotInfo[] {
  const baseList = asNumberArray(stat.base_list);
  const preloadList = asNumberArray(stat.preload_count);
  const profList = asNumberArray(stat.equipment_proficiency);

  const slots: EquipSlotInfo[] = [];
  for (let slot = 1; slot <= 5; slot++) {
    const equipTypes = asNumberArray(tpl[`equip_${slot}`]);
    if (equipTypes.length === 0) continue;
    slots.push({
      slot,
      equipTypes,
      efficiency: profList[slot - 1] ?? 1,
      baseCount: baseList[slot - 1] ?? 1,
      preloadCount: preloadList[slot - 1] ?? 0,
    });
  }
  return slots;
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

async function upsertChunks<T>(
  items: T[],
  chunkSize: number,
  handler: (chunk: T[]) => Promise<void>,
): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    await handler(items.slice(i, i + chunkSize));
  }
}

export async function runShipsSync(options: {
  twDir: string;
  twVersion: string;
  db: AzurBuilderDb | null;
  dryRun: boolean;
  force: boolean;
}): Promise<ShipsSyncSummary> {
  const { twDir, twVersion, db, dryRun, force } = options;

  console.log(`[ships] 正在載入 TW Lua 資料表 (版本 ${twVersion})...`);
  const [
    rawNameCodes,
    rawHullTypes,
    rawGroups,
    rawTemplates,
    rawStats,
    rawBreakouts,
    rawStrengthen,
    rawTrans,
    rawSkins,
    rawVoices,
    rawVoicesExtra,
    rawSkills,
    rawFleetTech,
  ] = await Promise.all([
    loadTwLuaTable(twDir, "name_code"),
    loadTwLuaTable(twDir, "ship_data_by_type"),
    loadTwLuaTable(twDir, "ship_data_group"),
    loadTwLuaTable(twDir, "ship_data_template"),
    loadTwLuaTable(twDir, "ship_data_statistics"),
    loadTwLuaTable(twDir, "ship_data_breakout"),
    loadTwLuaTable(twDir, "ship_data_strengthen"),
    loadTwLuaTable(twDir, "ship_data_trans"),
    loadTwLuaTable(twDir, "ship_skin_template"),
    loadTwLuaTable(twDir, "ship_skin_words"),
    loadTwLuaTable(twDir, "ship_skin_words_extra").catch((): LuaTableMap => ({})),
    loadTwLuaTable(twDir, "skill_data_template"),
    loadTwLuaTable(twDir, "fleet_tech_ship_template").catch((): LuaTableMap => ({})),
  ]);

  const nameCodeMap = buildNameCodeMap(rawNameCodes);
  console.log(`[ships] 已載入 name_code 條目：${nameCodeMap.size}`);

  // 1. 枚舉表
  const enumRows: (typeof gameEnums.$inferInsert)[] = [];
  for (const [key, entry] of Object.entries(rawHullTypes)) {
    const code = asNumber(entry.ship_type ?? key, -1);
    if (code < 0) continue;
    enumRows.push({
      category: "hull_type",
      code,
      nameTw: String(entry.type_name ?? `艦種 ${code}`),
      shortCode: null,
      meta: {
        teamType: entry.team_type ?? "vanguard",
        teamLimit: asNumber(entry.team_limit, 3),
      },
    });
  }
  for (const meta of Object.values(NATIONALITY_FALLBACK_MAP)) {
    enumRows.push({
      category: "nationality",
      code: meta.code,
      nameTw: meta.nameTw,
      shortCode: meta.shortCode,
      meta: {},
    });
  }
  for (const meta of Object.values(RARITY_MAP)) {
    enumRows.push({
      category: "rarity",
      code: meta.code,
      nameTw: meta.nameTw,
      shortCode: meta.shortCode,
      meta: { color: meta.color },
    });
  }
  for (const meta of Object.values(ARMOR_TYPE_MAP)) {
    enumRows.push({
      category: "armor_type",
      code: meta.code,
      nameTw: meta.nameTw,
      shortCode: meta.shortCode,
      meta: {},
    });
  }
  for (const meta of Object.values(HANDBOOK_TYPE_MAP)) {
    enumRows.push({
      category: "handbook_type",
      code: meta.code,
      nameTw: meta.nameTw,
      shortCode: meta.shortCode,
      meta: {},
    });
  }

  // 建立 group_type -> templates 索引
  const templatesByGroup = new Map<number, LuaRecord[]>();
  for (const tpl of Object.values(rawTemplates)) {
    const groupId = asNumber(tpl.group_type, -1);
    if (groupId <= 0) continue;
    const list = templatesByGroup.get(groupId) ?? [];
    list.push(tpl);
    templatesByGroup.set(groupId, list);
  }

  // 2. 艦船主體 + 突破階段 + 改造
  const shipRows: (typeof ships.$inferInsert)[] = [];
  const variantRows: (typeof shipVariants.$inferInsert)[] = [];
  const retrofitRows: (typeof shipRetrofits.$inferInsert)[] = [];
  const validGroupIds = new Set<number>();
  const referencedSkillIds = new Set<number>();

  for (const rawGroup of Object.values(rawGroups)) {
    const group = expandNameCodes(rawGroup, nameCodeMap);
    const groupId = asNumber(group.group_type, -1);
    if (groupId <= 0) continue;
    if (asNumber(group.hide, 0) === 1) continue;

    const allGroupTemplates = (templatesByGroup.get(groupId) ?? []).sort(
      (a, b) => asNumber(a.id) - asNumber(b.id),
    );
    // 僅保留標準可遊玩突破階段（shipId = groupId * 10 + 1..4），排除序章/劇情 NPC 分身模板
    const playableTemplates = allGroupTemplates.filter(
      (tpl) =>
        Math.floor(asNumber(tpl.id) / 10) === groupId &&
        asNumber(tpl.id) % 10 >= 1 &&
        asNumber(tpl.id) % 10 <= 4,
    );
    const groupTemplates =
      playableTemplates.length > 0 ? playableTemplates : allGroupTemplates.slice(0, 4);
    if (groupTemplates.length === 0) continue;

    const baseTemplate = groupTemplates[0]!;
    const baseStatRaw = rawStats[String(baseTemplate.id)];
    if (!baseStatRaw) continue;
    const baseStat = expandNameCodes(baseStatRaw, nameCodeMap);

    const maxStatRaw =
      rawStats[String(groupTemplates[groupTemplates.length - 1]!.id)] ?? baseStatRaw;
    const maxStat = expandNameCodes(maxStatRaw, nameCodeMap);

    const transEntry = rawTrans[String(groupId)];
    const transSkinId = asNumber(group.trans_skin, 0);
    const hasRetrofit = Boolean(transEntry) || transSkinId > 0 || asNumber(group.trans_type, 0) > 0;

    const techRaw = rawFleetTech[String(groupId)];
    const fleetTech: FleetTechInfo | null = techRaw
      ? {
          ptGet: asNumber(techRaw.pt_get, 0),
          ptLevel: asNumber(techRaw.pt_level, 0),
          ptUpgrade: asNumber(techRaw.pt_upgrage ?? techRaw.pt_upgrade, 0),
          addGetAttr:
            typeof techRaw.add_get_attr === "number" ? String(techRaw.add_get_attr) : undefined,
          addGetValue: asNumber(techRaw.add_get_value, 0) || undefined,
          addGetShipTypes: asNumberArray(techRaw.add_get_shiptype),
          addLevelAttr:
            typeof techRaw.add_level_attr === "number" ? String(techRaw.add_level_attr) : undefined,
          addLevelValue: asNumber(techRaw.add_level_value, 0) || undefined,
          addLevelShipTypes: asNumberArray(techRaw.add_level_shiptype),
        }
      : null;

    const name = String(baseStat.name ?? `Ship #${groupId}`);
    const englishName = typeof baseStat.english_name === "string" ? baseStat.english_name : null;

    validGroupIds.add(groupId);
    shipRows.push({
      groupId,
      indexId: asNumber(group.index_id ?? group.code, groupId),
      code: asNumber(group.code, groupId),
      name,
      englishName,
      nationality: asNumber(group.nationality ?? baseStat.nationality, 0),
      hullType: asNumber(group.type ?? baseStat.type, 1),
      rarity: asNumber(maxStat.rarity ?? baseStat.rarity, 2),
      armorType: asNumber(baseStat.armor_type, 1),
      handbookType: asNumber(group.handbook_type, 0),
      hasRetrofit,
      defaultSkinId: asNumber(baseStat.skin_id, groupId * 10),
      hexagon: asStringArray(group.property_hexagon),
      obtainMethods: extractObtainMethods(group.description),
      fleetTech,
      searchText: `${name} ${englishName ?? ""} ${groupId} ${group.code ?? ""}`.toLowerCase(),
      updatedAt: new Date(),
    });

    for (const tpl of groupTemplates) {
      const shipId = asNumber(tpl.id, -1);
      const statRaw = rawStats[String(shipId)];
      if (shipId <= 0 || !statRaw) continue;
      const stat = expandNameCodes(statRaw, nameCodeMap);
      const breakout = rawBreakouts[String(shipId)]
        ? expandNameCodes(rawBreakouts[String(shipId)]!, nameCodeMap)
        : undefined;
      const strengthen = rawStrengthen[String(tpl.strengthen_id ?? groupId)];

      const displaySkills = asNumberArray(tpl.buff_list_display);
      const skillIds = Array.from(
        new Set(displaySkills.length > 0 ? displaySkills : asNumberArray(tpl.buff_list)),
      );
      for (const sid of skillIds) referencedSkillIds.add(sid);

      variantRows.push({
        shipId,
        groupId,
        star: asNumber(tpl.star ?? stat.star, 1),
        starMax: asNumber(tpl.star_max, 6),
        maxLevel: asNumber(tpl.max_level, 100),
        rarity: asNumber(stat.rarity, 2),
        oilAtStart: asNumber(tpl.oil_at_start, 0),
        oilAtEnd: asNumber(tpl.oil_at_end, 0),
        baseAttrs: attrArrayToMap(asNumberArray(stat.attrs)),
        growthAttrs: attrArrayToMap(asNumberArray(stat.attrs_growth)),
        growthExtraAttrs: attrArrayToMap(asNumberArray(stat.attrs_growth_extra)),
        strengthenAttrs: extractStrengthenAttrs(strengthen),
        equipSlots: extractEquipSlots(tpl, stat),
        skillIds,
        breakoutDesc:
          typeof breakout?.breakout_view === "string" && breakout.breakout_view.trim()
            ? breakout.breakout_view.trim()
            : null,
      });
    }

    if (hasRetrofit) {
      const transSkillIds = asNumberArray(group.trans_skill);
      for (const sid of transSkillIds) referencedSkillIds.add(sid);
      retrofitRows.push({
        groupId,
        transSkinId: transSkinId > 0 ? transSkinId : null,
        transRadar: asStringArray(group.trans_radar_chart),
        transSkillIds,
        nodes: Array.isArray(transEntry?.transform_list)
          ? (transEntry.transform_list as unknown[])
          : [],
        updatedAt: new Date(),
      });
    }
  }

  // 3. 換裝與語音
  const skinRows: (typeof shipSkins.$inferInsert)[] = [];
  const voiceRows: (typeof shipSkinVoices.$inferInsert)[] = [];

  for (const rawSkin of Object.values(rawSkins)) {
    const skin = expandNameCodes(rawSkin, nameCodeMap);
    const skinId = asNumber(skin.id, -1);
    const groupId = asNumber(skin.ship_group, -1);
    if (skinId <= 0 || !validGroupIds.has(groupId)) continue;

    skinRows.push({
      skinId,
      groupId,
      groupIndex: asNumber(skin.group_index, 0),
      name: String(skin.name ?? `Skin #${skinId}`),
      desc: typeof skin.desc === "string" && skin.desc.trim() ? skin.desc.trim() : null,
      skinType: asNumber(skin.skin_type, -1),
      paintingKey: String(skin.painting ?? ""),
      prefabKey: String(skin.prefab ?? ""),
      illustratorId: asNumber(skin.illustrator, -1) > 0 ? asNumber(skin.illustrator) : null,
      voiceActorId: asNumber(skin.voice_actor, -1) > 0 ? asNumber(skin.voice_actor) : null,
      tags: asNumberArray(skin.tag),
      updatedAt: new Date(),
    });

    const rawVoice = rawVoices[String(skinId)];
    const rawVoiceExtra = rawVoicesExtra[String(skinId)];
    if (rawVoice || rawVoiceExtra) {
      voiceRows.push({
        skinId,
        lines: rawVoice ? (expandNameCodes(rawVoice, nameCodeMap) as Record<string, unknown>) : {},
        extraLines: rawVoiceExtra
          ? (expandNameCodes(rawVoiceExtra, nameCodeMap) as Record<string, unknown>)
          : {},
        updatedAt: new Date(),
      });
    }
  }

  // 4. 技能（載入所有被艦船引用的技能 + 完整表）
  const skillRows: (typeof skills.$inferInsert)[] = [];
  for (const [key, rawSkill] of Object.entries(rawSkills)) {
    const skillId = asNumber(rawSkill.id ?? key, -1);
    if (skillId <= 0) continue;
    if (referencedSkillIds.size > 0 && !referencedSkillIds.has(skillId)) continue;

    const skill = expandNameCodes(rawSkill, nameCodeMap);
    skillRows.push({
      skillId,
      name: String(skill.name ?? `Skill #${skillId}`),
      descTemplate: String(skill.desc ?? ""),
      descParams: extractSkillParams(skill.desc_get_add),
      skillType: asNumber(skill.type, 1),
      iconKey: skill.icon !== undefined && skill.icon !== null ? String(skill.icon) : null,
      updatedAt: new Date(),
    });
  }

  const summary: ShipsSyncSummary = {
    twVersion,
    enumsCount: enumRows.length,
    shipsCount: shipRows.length,
    variantsCount: variantRows.length,
    skinsCount: skinRows.length,
    voicesCount: voiceRows.length,
    skillsCount: skillRows.length,
    retrofitsCount: retrofitRows.length,
  };

  console.log("[ships] 解析結果摘要：", summary);

  if (dryRun || !db) {
    console.log("[ships] --dry-run 模式：略過資料庫寫入。");
    return summary;
  }

  // Safety Guard：避免上游檔案異常導致資料庫被清空或資料驟降
  const [existing] = await db.select({ total: count() }).from(ships);
  const existingCount = existing?.total ?? 0;
  if (!force && existingCount > 100 && shipRows.length < existingCount * 0.95) {
    throw new Error(
      `[Safety Guard] 解析艦船數 (${shipRows.length}) 較資料庫現有量 (${existingCount}) 驟降超過 5%，已中止寫入。若確認正常請加上 --force。`,
    );
  }

  console.log("[ships] 開始寫入 Neon PostgreSQL...");

  await upsertChunks(enumRows, 200, async (chunk) => {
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

  await upsertChunks(shipRows, 200, async (chunk) => {
    await db
      .insert(ships)
      .values(chunk)
      .onConflictDoUpdate({
        target: ships.groupId,
        set: {
          indexId: sql`excluded.index_id`,
          code: sql`excluded.code`,
          name: sql`excluded.name`,
          englishName: sql`excluded.english_name`,
          nationality: sql`excluded.nationality`,
          hullType: sql`excluded.hull_type`,
          rarity: sql`excluded.rarity`,
          armorType: sql`excluded.armor_type`,
          handbookType: sql`excluded.handbook_type`,
          hasRetrofit: sql`excluded.has_retrofit`,
          defaultSkinId: sql`excluded.default_skin_id`,
          hexagon: sql`excluded.hexagon`,
          obtainMethods: sql`excluded.obtain_methods`,
          fleetTech: sql`excluded.fleet_tech`,
          searchText: sql`excluded.search_text`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(variantRows, 200, async (chunk) => {
    await db
      .insert(shipVariants)
      .values(chunk)
      .onConflictDoUpdate({
        target: shipVariants.shipId,
        set: {
          star: sql`excluded.star`,
          starMax: sql`excluded.star_max`,
          maxLevel: sql`excluded.max_level`,
          rarity: sql`excluded.rarity`,
          oilAtStart: sql`excluded.oil_at_start`,
          oilAtEnd: sql`excluded.oil_at_end`,
          baseAttrs: sql`excluded.base_attrs`,
          growthAttrs: sql`excluded.growth_attrs`,
          growthExtraAttrs: sql`excluded.growth_extra_attrs`,
          strengthenAttrs: sql`excluded.strengthen_attrs`,
          equipSlots: sql`excluded.equip_slots`,
          skillIds: sql`excluded.skill_ids`,
          breakoutDesc: sql`excluded.breakout_desc`,
        },
      });
  });

  // 注意：ship_skins.assets 不在 ships pipeline 覆寫，保留已同步的 R2 路徑
  await upsertChunks(skinRows, 200, async (chunk) => {
    await db
      .insert(shipSkins)
      .values(chunk)
      .onConflictDoUpdate({
        target: shipSkins.skinId,
        set: {
          groupId: sql`excluded.group_id`,
          groupIndex: sql`excluded.group_index`,
          name: sql`excluded.name`,
          desc: sql`excluded.desc`,
          skinType: sql`excluded.skin_type`,
          paintingKey: sql`excluded.painting_key`,
          prefabKey: sql`excluded.prefab_key`,
          illustratorId: sql`excluded.illustrator_id`,
          voiceActorId: sql`excluded.voice_actor_id`,
          tags: sql`excluded.tags`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(voiceRows, 100, async (chunk) => {
    await db
      .insert(shipSkinVoices)
      .values(chunk)
      .onConflictDoUpdate({
        target: shipSkinVoices.skinId,
        set: {
          lines: sql`excluded.lines`,
          extraLines: sql`excluded.extra_lines`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  await upsertChunks(skillRows, 200, async (chunk) => {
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

  await upsertChunks(retrofitRows, 200, async (chunk) => {
    await db
      .insert(shipRetrofits)
      .values(chunk)
      .onConflictDoUpdate({
        target: shipRetrofits.groupId,
        set: {
          transSkinId: sql`excluded.trans_skin_id`,
          transRadar: sql`excluded.trans_radar`,
          transSkillIds: sql`excluded.trans_skill_ids`,
          nodes: sql`excluded.nodes`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  });

  console.log("[ships] Neon PostgreSQL 同步完成！");
  return summary;
}
