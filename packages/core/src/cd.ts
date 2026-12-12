/**
 * 碧藍航線武器射速與航母空襲 CD 計算公式
 * 公式對齊遊戲客戶端與官方 Wiki (Damage Calculations)
 */

/** 在裝填 = 100 時，weapon_property.reload_max 換算為秒數的基準常數 */
export const RELOAD_MAX_TO_SEC_AT_100 = 156.78;

export function weaponReloadMaxToBaseSec(reloadMax: number): number {
  if (!Number.isFinite(reloadMax) || reloadMax <= 0) return 0;
  return Number((reloadMax / RELOAD_MAX_TO_SEC_AT_100).toFixed(2));
}

export interface WeaponCooldownInput {
  /** 武器於 100 裝填下的基準射速（秒） */
  baseReloadSec: number;
  /** 艦船最終裝填值（含等級、好感、強化、艦隊科技、指揮喵） */
  shipReload: number;
  /** 技能裝填百分比加成（例：15 代表 +15%） */
  reloadBuffPct?: number;
  /** 冷卻縮短百分比（例：10 代表縮短 10%） */
  cdReductionPct?: number;
  /** 額外後搖 / 抬手秒數（主炮預設 0） */
  extraDelaySec?: number;
}

/** 計算主炮 / 魚雷 / 防空炮等單武器冷卻時間（秒） */
export function calculateWeaponCooldown(input: WeaponCooldownInput): number {
  if (input.baseReloadSec <= 0) return 0;
  const effectiveReload = Math.max(0, input.shipReload) * (1 + (input.reloadBuffPct ?? 0) / 100);
  const cdFactor = Math.sqrt(200 / (effectiveReload + 100));
  const reductionFactor = Math.max(0.1, 1 - (input.cdReductionPct ?? 0) / 100);
  const cd = input.baseReloadSec * cdFactor * reductionFactor + (input.extraDelaySec ?? 0);
  return Number(cd.toFixed(2));
}

export interface PlaneSlotLoadout {
  /** 艦載機於 100 裝填下的基準射速（秒） */
  baseReloadSec: number;
  /** 該槽位編隊機數（武器底座數） */
  count: number;
}

export interface AirstrikeCooldownInput {
  planes: readonly PlaneSlotLoadout[];
  /** 航母最終裝填值（含等級、好感、艦隊科技、指揮喵） */
  shipReload: number;
  /** 技能裝填百分比加成（例：15 代表 +15%） */
  reloadBuffPct?: number;
  /** 設備/技能縮短空襲冷卻百分比（例：歸航信標 4%） */
  cdReductionPct?: number;
  /** 首輪起飛縮短百分比（例：天鷹/英仙座/技能加成） */
  firstStrikeReductionPct?: number;
}

export interface AirstrikeCooldownResult {
  /** 一般循環空襲 CD（秒） */
  loopCdSec: number;
  /** 首輪空襲 CD（秒） */
  firstCdSec: number;
  /** 65 秒內各波起飛時間點（秒） */
  strikeTimes: number[];
}

/**
 * 計算航母空襲冷卻時間（對齊 Traneptora / 官方 Wiki 公式）
 * CD = (Σ(planeReload * count) / Σ(count)) * 2.2 * sqrt(200 / (RLD * (1 + buff%) + 100)) * (1 - red%) + 0.1
 */
export function calculateAirstrikeCooldown(input: AirstrikeCooldownInput): AirstrikeCooldownResult {
  const validPlanes = input.planes.filter((p) => p.baseReloadSec > 0 && p.count > 0);
  const totalCount = validPlanes.reduce((sum, p) => sum + p.count, 0);
  if (totalCount === 0) {
    return { loopCdSec: 0, firstCdSec: 0, strikeTimes: [] };
  }

  const weightedReload =
    validPlanes.reduce((sum, p) => sum + p.baseReloadSec * p.count, 0) / totalCount;

  const effectiveReload = Math.max(0, input.shipReload) * (1 + (input.reloadBuffPct ?? 0) / 100);
  const cdFactor = Math.sqrt(200 / (effectiveReload + 100));
  const reductionFactor = Math.max(0.1, 1 - (input.cdReductionPct ?? 0) / 100);

  const rawLoop = weightedReload * 2.2 * cdFactor * reductionFactor + 0.1;
  const firstFactor = Math.max(0, 1 - (input.firstStrikeReductionPct ?? 0) / 100);
  const rawFirst = weightedReload * 2.2 * cdFactor * reductionFactor * firstFactor + 0.1;

  const loopCdSec = Number(rawLoop.toFixed(2));
  const firstCdSec = Number(rawFirst.toFixed(2));

  const strikeTimes: number[] = [];
  if (firstCdSec > 0 && loopCdSec > 0) {
    let t = firstCdSec;
    while (t <= 65 && strikeTimes.length < 6) {
      strikeTimes.push(Number(t.toFixed(2)));
      t += loopCdSec;
    }
  }

  return { loopCdSec, firstCdSec, strikeTimes };
}

/** 艦隊科技 add_get_attr / add_level_attr 數字代碼對照繁中屬性名 */
export const FLEET_TECH_ATTR_MAP: Record<number, { key: string; labelTw: string }> = {
  1: { key: "durability", labelTw: "耐久" },
  2: { key: "cannon", labelTw: "炮擊" },
  3: { key: "torpedo", labelTw: "雷擊" },
  4: { key: "antiaircraft", labelTw: "防空" },
  5: { key: "air", labelTw: "航空" },
  6: { key: "reload", labelTw: "裝填" },
  8: { key: "hit", labelTw: "命中" },
  9: { key: "dodge", labelTw: "機動" },
  12: { key: "antisub", labelTw: "反潛" },
};

export const EQUIP_TYPE_FALLBACK_MAP: Record<
  number,
  { code: number; nameTw: string; category: string }
> = {
  1: { code: 1, nameTw: "驅逐主炮", category: "gun" },
  2: { code: 2, nameTw: "輕巡主炮", category: "gun" },
  3: { code: 3, nameTw: "重巡主炮", category: "gun" },
  4: { code: 4, nameTw: "戰列主炮", category: "gun" },
  5: { code: 5, nameTw: "水面魚雷", category: "torpedo" },
  6: { code: 6, nameTw: "防空炮", category: "aa" },
  7: { code: 7, nameTw: "戰鬥機", category: "plane" },
  8: { code: 8, nameTw: "魚雷機", category: "plane" },
  9: { code: 9, nameTw: "轟炸機", category: "plane" },
  10: { code: 10, nameTw: "設備", category: "aux" },
  11: { code: 11, nameTw: "超巡主炮", category: "gun" },
  12: { code: 12, nameTw: "水上機", category: "plane" },
  13: { code: 13, nameTw: "潛艇魚雷", category: "torpedo" },
  14: { code: 14, nameTw: "反潛設備", category: "aux" },
  15: { code: 15, nameTw: "反潛機", category: "plane" },
  17: { code: 17, nameTw: "直升機", category: "aux" },
  18: { code: 18, nameTw: "貨物", category: "aux" },
  20: { code: 20, nameTw: "導彈", category: "gun" },
  21: { code: 21, nameTw: "防空導彈", category: "aa" },
};

export const SPWEAPON_TYPE_MAP: Record<number, string> = {
  1: "雙劍（驅逐）",
  2: "戰錘（輕巡）",
  3: "劍（輕巡/維修）",
  4: "大劍（重巡/超巡）",
  5: "長槍（重巡/超巡）",
  6: "弓弩（戰列/戰巡）",
  7: "權杖 / 狩獵劍（航母）",
  8: "苦無（潛艇）",
  9: "輕巡 / 重巡兵裝",
  10: "風帆專屬兵裝",
};
