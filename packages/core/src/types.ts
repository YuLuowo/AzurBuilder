import { z } from "zod";
import type { ShipAttrMap } from "./enums.js";

export interface EquipSlotInfo {
  slot: number;
  equipTypes: number[];
  efficiency: number;
  baseCount: number;
  preloadCount: number;
}

export interface FleetTechInfo {
  ptGet: number;
  ptLevel: number;
  ptUpgrade: number;
  addGetAttr?: string;
  addGetValue?: number;
  addGetShipTypes?: number[];
  addLevelAttr?: string;
  addLevelValue?: number;
  addLevelShipTypes?: number[];
}

export interface SkinAssets {
  icon: string | null;
  qicon: string | null;
  chibi: string | null;
  painting: string | null;
  banner: string | null;
  shipyard: string | null;
  live2d?: string | null;
}

export interface ShipListItem {
  groupId: number;
  indexId: number;
  code: number;
  name: string;
  englishName: string | null;
  nationality: number;
  hullType: number;
  rarity: number;
  armorType: number;
  handbookType: number;
  hasRetrofit: boolean;
  defaultSkinId: number;
  iconPath: string | null;
  bannerPath: string | null;
}

export interface ShipVariantDto {
  shipId: number;
  star: number;
  starMax: number;
  maxLevel: number;
  rarity: number;
  oilAtStart: number;
  oilAtEnd: number;
  baseAttrs: ShipAttrMap;
  growthAttrs: ShipAttrMap;
  growthExtraAttrs: ShipAttrMap;
  strengthenAttrs: Partial<ShipAttrMap>;
  equipSlots: EquipSlotInfo[];
  skillIds: number[];
  breakoutDesc: string | null;
}

export interface ShipSkinDto {
  skinId: number;
  groupIndex: number;
  name: string;
  desc: string | null;
  skinType: number;
  paintingKey: string;
  prefabKey: string;
  illustratorId: number | null;
  voiceActorId: number | null;
  tags: number[];
  assets: SkinAssets;
}

export interface SkillDto {
  skillId: number;
  name: string;
  descTemplate: string;
  descParams: [string, string?][];
  skillType: number;
  iconKey: string | null;
  iconPath: string | null;
}

export interface ShipRetrofitDto {
  groupId: number;
  transSkinId: number | null;
  transRadar: string[];
  transSkillIds: number[];
  nodes: unknown[];
}

export interface ShipDetailDto extends ShipListItem {
  hexagon: string[];
  obtainMethods: string[];
  fleetTech: FleetTechInfo | null;
  variants: ShipVariantDto[];
  skins: ShipSkinDto[];
  skills: SkillDto[];
  retrofit: ShipRetrofitDto | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const shipQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  nationality: z.coerce.number().int().optional(),
  hullType: z.coerce.number().int().optional(),
  rarity: z.coerce.number().int().min(2).max(6).optional(),
  handbookType: z.coerce.number().int().min(0).max(3).optional(),
  hasRetrofit: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "boolean" ? v : v === "true"))
    .optional(),
  sort: z.enum(["index", "rarity", "name", "groupId"]).default("index"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(48),
});

export type ShipQueryInput = z.infer<typeof shipQuerySchema>;

// ============================================================================
// Equipment & Augment Modules (Phase 2)
// ============================================================================

export interface EquipmentListItem {
  groupId: number;
  name: string;
  desc: string | null;
  type: number;
  rarity: number;
  nationality: number;
  tech: number;
  iconKey: string;
  iconPath: string | null;
  speciality: string | null;
  labels: string[];
  partMain: number[];
  partSub: number[];
  shipTypeForbidden: number[];
  maxLevel: number;
  maxEnhanceLabel: string;
  baseReloadSec: number | null;
  maxAttrs: Record<string, number>;
  maxDamageText: string | null;
}

export interface EquipmentLevelDto {
  equipId: number;
  level: number;
  enhanceLabel: string;
  attrs: Record<string, number>;
  damageText: string | null;
  reloadSec: number | null;
  weaponIds: number[];
  antiSiren: number;
}

export interface EquipmentDetailDto extends EquipmentListItem {
  levels: EquipmentLevelDto[];
  skills: SkillDto[];
}

export interface SpweaponDto {
  groupId: number;
  name: string;
  desc: string | null;
  type: number;
  rarity: number;
  iconKey: string;
  iconPath: string | null;
  uniqueShipGroupId: number;
  uniqueShipName?: string | null;
  usability: number[];
  attr1: string | null;
  val1: number;
  val1Random: number;
  attr2: string | null;
  val2: number;
  val2Random: number;
  effectSkillId: number | null;
  effectSkill?: SkillDto | null;
  maxLevel: number;
}

export const equipmentQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.coerce.number().int().optional(),
  types: z.string().trim().optional(),
  rarity: z.coerce.number().int().min(1).max(6).optional(),
  nationality: z.coerce.number().int().optional(),
  hullType: z.coerce.number().int().optional(),
  sort: z.enum(["rarity", "name", "reload", "groupId"]).default("rarity"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(48),
});

export type EquipmentQueryInput = z.infer<typeof equipmentQuerySchema>;

export const spweaponQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.coerce.number().int().optional(),
  rarity: z.coerce.number().int().min(1).max(6).optional(),
  uniqueOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "boolean" ? v : v === "true"))
    .optional(),
  generalOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "boolean" ? v : v === "true"))
    .optional(),
  hullType: z.coerce.number().int().optional(),
  shipGroupId: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(48),
});

export type SpweaponQueryInput = z.infer<typeof spweaponQuerySchema>;

// ============================================================================
// Fleet Builder & Shareable Links (Phase 3)
// ============================================================================

export const fleetSlotSchema = z.object({
  groupId: z.number().int().positive(),
  level: z.number().int().min(1).max(125).default(125),
  intimacy: z.string().default("love"),
  equips: z
    .array(z.number().int().positive().nullable())
    .max(5)
    .default([null, null, null, null, null]),
  spweaponGroupId: z.number().int().positive().nullable().default(null),
});

export type FleetSlotConfig = z.infer<typeof fleetSlotSchema>;

export const fleetPayloadSchema = z.object({
  main: z.array(fleetSlotSchema.nullable()).length(3),
  vanguard: z.array(fleetSlotSchema.nullable()).length(3),
  submarine: z.array(fleetSlotSchema.nullable()).length(3).optional(),
});

export type FleetPayload = z.infer<typeof fleetPayloadSchema>;

export const createFleetShareSchema = z.object({
  title: z.string().trim().min(1).max(80).default("未命名艦隊配置"),
  description: z.string().trim().max(500).optional().default(""),
  payload: fleetPayloadSchema,
});

export type CreateFleetShareInput = z.infer<typeof createFleetShareSchema>;

export interface FleetShareDto {
  slug: string;
  title: string;
  description: string;
  payload: FleetPayload;
  viewCount: number;
  createdAt: string;
}

// ============================================================================
// Chapters (Stage Drops), Items, Rankings, Skins Gallery & Voice Search
// ============================================================================

export interface ItemDto {
  itemId: number;
  name: string;
  desc: string | null;
  type: number;
  rarity: number;
  iconKey: string;
  iconPath: string | null;
  usage: string | null;
}

export interface ChapterDropShip {
  groupId: number;
  name: string;
  rarity: number;
  hullType: number;
  iconPath: string | null;
}

export interface ChapterDropItem {
  itemId: number;
  name: string;
  rarity: number;
  type: number;
  iconPath: string | null;
}

export interface ChapterDto {
  chapterId: number;
  chapterCode: string;
  name: string;
  profiles: string | null;
  mapId: number;
  actId: number;
  category: "normal" | "hard" | "event";
  unlockLevel: number;
  entryOil: number;
  oilLimitMob: number;
  oilLimitBoss: number;
  oilLimitSub: number;
  airDominance: number;
  bestAirDominance: number;
  bossLevel: number;
  mobLevelMin: number;
  mobLevelMax: number;
  bossExp: number;
  dropShips: ChapterDropShip[];
  dropItems: ChapterDropItem[];
}

export const itemQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.coerce.number().int().optional(),
  rarity: z.coerce.number().int().min(1).max(6).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(48),
});

export type ItemQueryInput = z.infer<typeof itemQuerySchema>;

export const chapterQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(["normal", "hard", "event"]).optional(),
  mapId: z.coerce.number().int().optional(),
  shipGroupId: z.coerce.number().int().optional(),
  itemId: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(40),
});

export type ChapterQueryInput = z.infer<typeof chapterQuerySchema>;

export interface ShipRankingItem {
  groupId: number;
  indexId: number;
  name: string;
  nationality: number;
  hullType: number;
  rarity: number;
  armorType: number;
  hasRetrofit: boolean;
  iconPath: string | null;
  oilAtEnd: number;
  stats: ShipAttrMap;
  ehp: number;
  evasionRatePct: number;
}

export interface SkinGalleryItem {
  skinId: number;
  groupId: number;
  shipName: string;
  shipRarity: number;
  nationality: number;
  hullType: number;
  name: string;
  desc: string | null;
  skinType: number;
  illustratorId: number | null;
  voiceActorId: number | null;
  tags: number[];
  iconPath: string | null;
  paintingPath: string | null;
  bannerPath: string | null;
  live2dUrl?: string | null;
}

export interface VoiceSearchHit {
  skinId: number;
  groupId: number;
  shipName: string;
  skinName: string;
  iconPath: string | null;
  lineKey: string;
  text: string;
}
