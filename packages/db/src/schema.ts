import type {
  EquipSlotInfo,
  FleetPayload,
  FleetTechInfo,
  ShipAttrMap,
  SkinAssets,
} from "@azurbuilder/core";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const syncRuns = pgTable("sync_runs", {
  id: serial("id").primaryKey(),
  pipeline: text("pipeline").notNull(),
  twVersion: text("tw_version"),
  enVersion: text("en_version"),
  commitSha: text("commit_sha"),
  status: text("status").notNull().default("running"),
  summary: jsonb("summary").$type<Record<string, unknown>>().default({}),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const gameEnums = pgTable(
  "game_enums",
  {
    category: text("category").notNull(),
    code: integer("code").notNull(),
    nameTw: text("name_tw").notNull(),
    shortCode: text("short_code"),
    meta: jsonb("meta").$type<Record<string, unknown>>().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.category, table.code] })],
);

export const ships = pgTable(
  "ships",
  {
    groupId: integer("group_id").primaryKey(),
    indexId: integer("index_id").notNull(),
    code: integer("code").notNull(),
    name: text("name").notNull(),
    englishName: text("english_name"),
    nationality: integer("nationality").notNull(),
    hullType: integer("hull_type").notNull(),
    rarity: integer("rarity").notNull(),
    armorType: integer("armor_type").notNull().default(1),
    handbookType: integer("handbook_type").notNull().default(0),
    hasRetrofit: boolean("has_retrofit").notNull().default(false),
    defaultSkinId: integer("default_skin_id").notNull(),
    hexagon: jsonb("hexagon").$type<string[]>().notNull().default([]),
    obtainMethods: jsonb("obtain_methods").$type<string[]>().notNull().default([]),
    fleetTech: jsonb("fleet_tech").$type<FleetTechInfo | null>(),
    searchText: text("search_text").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ships_index_id_idx").on(table.indexId),
    index("ships_nationality_idx").on(table.nationality),
    index("ships_hull_type_idx").on(table.hullType),
    index("ships_rarity_idx").on(table.rarity),
    index("ships_handbook_type_idx").on(table.handbookType),
  ],
);

export const shipVariants = pgTable(
  "ship_variants",
  {
    shipId: integer("ship_id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => ships.groupId, { onDelete: "cascade" }),
    star: integer("star").notNull(),
    starMax: integer("star_max").notNull(),
    maxLevel: integer("max_level").notNull().default(100),
    rarity: integer("rarity").notNull(),
    oilAtStart: integer("oil_at_start").notNull().default(0),
    oilAtEnd: integer("oil_at_end").notNull().default(0),
    baseAttrs: jsonb("base_attrs").$type<ShipAttrMap>().notNull(),
    growthAttrs: jsonb("growth_attrs").$type<ShipAttrMap>().notNull(),
    growthExtraAttrs: jsonb("growth_extra_attrs").$type<ShipAttrMap>().notNull(),
    strengthenAttrs: jsonb("strengthen_attrs").$type<Partial<ShipAttrMap>>().notNull().default({}),
    equipSlots: jsonb("equip_slots").$type<EquipSlotInfo[]>().notNull().default([]),
    skillIds: integer("skill_ids").array().notNull().default([]),
    breakoutDesc: text("breakout_desc"),
  },
  (table) => [index("ship_variants_group_id_idx").on(table.groupId)],
);

export const shipSkins = pgTable(
  "ship_skins",
  {
    skinId: integer("skin_id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => ships.groupId, { onDelete: "cascade" }),
    groupIndex: integer("group_index").notNull().default(0),
    name: text("name").notNull(),
    desc: text("desc"),
    skinType: integer("skin_type").notNull().default(-1),
    paintingKey: text("painting_key").notNull(),
    prefabKey: text("prefab_key").notNull(),
    illustratorId: integer("illustrator_id"),
    voiceActorId: integer("voice_actor_id"),
    tags: jsonb("tags").$type<number[]>().notNull().default([]),
    assets: jsonb("assets").$type<SkinAssets>().notNull().default({
      icon: null,
      qicon: null,
      chibi: null,
      painting: null,
      banner: null,
      shipyard: null,
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ship_skins_group_id_idx").on(table.groupId)],
);

export const shipSkinVoices = pgTable("ship_skin_voices", {
  skinId: integer("skin_id")
    .primaryKey()
    .references(() => shipSkins.skinId, { onDelete: "cascade" }),
  lines: jsonb("lines").$type<Record<string, unknown>>().notNull().default({}),
  extraLines: jsonb("extra_lines").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const skills = pgTable("skills", {
  skillId: integer("skill_id").primaryKey(),
  name: text("name").notNull(),
  descTemplate: text("desc_template").notNull().default(""),
  descParams: jsonb("desc_params").$type<[string, string?][]>().notNull().default([]),
  skillType: integer("skill_type").notNull().default(1),
  iconKey: text("icon_key"),
  iconPath: text("icon_path"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shipRetrofits = pgTable("ship_retrofits", {
  groupId: integer("group_id")
    .primaryKey()
    .references(() => ships.groupId, { onDelete: "cascade" }),
  transSkinId: integer("trans_skin_id"),
  transRadar: jsonb("trans_radar").$type<string[]>().notNull().default([]),
  transSkillIds: integer("trans_skill_ids").array().notNull().default([]),
  nodes: jsonb("nodes").$type<unknown[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const assetRegistry = pgTable(
  "asset_registry",
  {
    assetKey: text("asset_key").primaryKey(),
    category: text("category").notNull(),
    sourceUrl: text("source_url").notNull(),
    r2Key: text("r2_key").notNull(),
    relativePath: text("relative_path").notNull(),
    sourceEtag: text("source_etag"),
    status: text("status").notNull().default("pending"),
    sizeBytes: integer("size_bytes"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("asset_registry_status_idx").on(table.status),
    index("asset_registry_category_idx").on(table.category),
  ],
);

export const equipments = pgTable(
  "equipments",
  {
    groupId: integer("group_id").primaryKey(),
    name: text("name").notNull(),
    desc: text("desc"),
    type: integer("type").notNull(),
    rarity: integer("rarity").notNull(),
    nationality: integer("nationality").notNull().default(0),
    tech: integer("tech").notNull().default(0),
    iconKey: text("icon_key").notNull(),
    iconPath: text("icon_path"),
    speciality: text("speciality"),
    labels: jsonb("labels").$type<string[]>().notNull().default([]),
    partMain: jsonb("part_main").$type<number[]>().notNull().default([]),
    partSub: jsonb("part_sub").$type<number[]>().notNull().default([]),
    shipTypeForbidden: jsonb("ship_type_forbidden").$type<number[]>().notNull().default([]),
    skillIds: integer("skill_ids").array().notNull().default([]),
    maxLevel: integer("max_level").notNull().default(1),
    maxEnhanceLabel: text("max_enhance_label").notNull().default("+0"),
    baseReloadSec: real("base_reload_sec"),
    maxAttrs: jsonb("max_attrs").$type<Record<string, number>>().notNull().default({}),
    maxDamageText: text("max_damage_text"),
    searchText: text("search_text").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("equipments_type_idx").on(table.type),
    index("equipments_rarity_idx").on(table.rarity),
    index("equipments_nationality_idx").on(table.nationality),
  ],
);

export const equipmentLevels = pgTable(
  "equipment_levels",
  {
    equipId: integer("equip_id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => equipments.groupId, { onDelete: "cascade" }),
    level: integer("level").notNull(),
    enhanceLabel: text("enhance_label").notNull(),
    attrs: jsonb("attrs").$type<Record<string, number>>().notNull().default({}),
    damageText: text("damage_text"),
    reloadSec: real("reload_sec"),
    weaponIds: integer("weapon_ids").array().notNull().default([]),
    antiSiren: integer("anti_siren").notNull().default(0),
  },
  (table) => [index("equipment_levels_group_id_idx").on(table.groupId)],
);

export const spweapons = pgTable(
  "spweapons",
  {
    groupId: integer("group_id").primaryKey(),
    name: text("name").notNull(),
    desc: text("desc"),
    type: integer("type").notNull(),
    rarity: integer("rarity").notNull(),
    iconKey: text("icon_key").notNull(),
    iconPath: text("icon_path"),
    uniqueShipGroupId: integer("unique_ship_group_id").notNull().default(0),
    usability: jsonb("usability").$type<number[]>().notNull().default([]),
    attr1: text("attr_1"),
    val1: integer("val_1").notNull().default(0),
    val1Random: integer("val_1_random").notNull().default(0),
    attr2: text("attr_2"),
    val2: integer("val_2").notNull().default(0),
    val2Random: integer("val_2_random").notNull().default(0),
    effectSkillId: integer("effect_skill_id"),
    skillUpgrade: jsonb("skill_upgrade").$type<number[][]>().notNull().default([]),
    maxLevel: integer("max_level").notNull().default(1),
    searchText: text("search_text").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("spweapons_unique_ship_idx").on(table.uniqueShipGroupId),
    index("spweapons_type_idx").on(table.type),
  ],
);

export const fleetShares = pgTable("fleet_shares", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  payload: jsonb("payload").$type<FleetPayload>().notNull(),
  viewCount: integer("view_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const items = pgTable(
  "items",
  {
    itemId: integer("item_id").primaryKey(),
    name: text("name").notNull(),
    desc: text("desc"),
    type: integer("type").notNull().default(0),
    rarity: integer("rarity").notNull().default(1),
    iconKey: text("icon_key").notNull().default(""),
    iconPath: text("icon_path"),
    usage: text("usage"),
    isVirtual: boolean("is_virtual").notNull().default(false),
    searchText: text("search_text").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("items_type_idx").on(table.type), index("items_rarity_idx").on(table.rarity)],
);

export const chapters = pgTable(
  "chapters",
  {
    chapterId: integer("chapter_id").primaryKey(),
    chapterCode: text("chapter_code").notNull(),
    name: text("name").notNull(),
    profiles: text("profiles"),
    mapId: integer("map_id").notNull(),
    actId: integer("act_id").notNull().default(0),
    category: text("category").notNull(),
    unlockLevel: integer("unlock_level").notNull().default(1),
    entryOil: integer("entry_oil").notNull().default(10),
    oilLimitMob: integer("oil_limit_mob").notNull().default(0),
    oilLimitBoss: integer("oil_limit_boss").notNull().default(0),
    oilLimitSub: integer("oil_limit_sub").notNull().default(0),
    airDominance: integer("air_dominance").notNull().default(0),
    bestAirDominance: integer("best_air_dominance").notNull().default(0),
    bossLevel: integer("boss_level").notNull().default(0),
    mobLevelMin: integer("mob_level_min").notNull().default(0),
    mobLevelMax: integer("mob_level_max").notNull().default(0),
    bossExp: integer("boss_exp").notNull().default(0),
    dropShipGroupIds: integer("drop_ship_group_ids").array().notNull().default([]),
    dropItemIds: integer("drop_item_ids").array().notNull().default([]),
    searchText: text("search_text").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chapters_category_idx").on(table.category),
    index("chapters_map_id_idx").on(table.mapId),
  ],
);
