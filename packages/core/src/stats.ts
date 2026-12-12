import { ATTR_KEYS, type AttrKey, INTIMACY_AFFECTED_ATTRS, type ShipAttrMap } from "./enums.js";

export interface StatCalculationInput {
  /** 艦船等級 1 ~ 125 */
  level: number;
  /** 好感度倍率（1.0 ~ 1.12，對應陌生 ~ 誓約 200） */
  intimacyMultiplier: number;
  /** 基礎數值（attrs[1..12]） */
  baseAttrs: ShipAttrMap;
  /** 1~100 等級每級成長千分比（attrs_growth[1..12]） */
  growthAttrs: ShipAttrMap;
  /** 100~125 等級額外成長千分比（attrs_growth_extra[1..12]） */
  growthExtraAttrs: ShipAttrMap;
  /** 強化滿值（炮擊/雷擊/航空/裝填，選配） */
  strengthenAttrs?: Partial<ShipAttrMap>;
  /** 改造加成（選配） */
  retrofitAttrs?: Partial<ShipAttrMap>;
}

/** 將 12 元素數字陣列轉成具名屬性物件 */
export function attrArrayToMap(values: readonly number[] | undefined): ShipAttrMap {
  const result = {} as ShipAttrMap;
  for (let i = 0; i < ATTR_KEYS.length; i++) {
    const key = ATTR_KEYS[i]!;
    result[key] = Number(values?.[i] ?? 0);
  }
  return result;
}

/**
 * 計算艦船在指定等級、好感度與強化狀態下的實戰面板數值
 * 公式對齊 AzurLaneLuaScripts/TW/model/vo/ship.lua
 */
export function calculateShipStats(input: StatCalculationInput): ShipAttrMap {
  const level = Math.max(1, Math.min(125, Math.floor(input.level)));
  const extraLevel = Math.max(0, level - 100);
  const result = {} as ShipAttrMap;

  for (const key of ATTR_KEYS) {
    const base = input.baseAttrs[key] ?? 0;
    const growth = input.growthAttrs[key] ?? 0;
    const growthExtra = input.growthExtraAttrs[key] ?? 0;
    const strengthen = input.strengthenAttrs?.[key] ?? 0;
    const retrofit = input.retrofitAttrs?.[key] ?? 0;

    const rawValue =
      base + (growth * (level - 1)) / 1000 + (growthExtra * extraLevel) / 1000 + strengthen;
    const multiplier = INTIMACY_AFFECTED_ATTRS.has(key) ? input.intimacyMultiplier : 1;

    result[key] = Math.floor(rawValue * multiplier + retrofit);
  }

  return result;
}

/**
 * 展開技能描述中的 $1, $2 ... 佔位符為指定技能等級（1~10）的數值
 * 對應 skill_data_template.desc 與 desc_get_add
 */
export function formatSkillDescription(
  template: string,
  descParams: readonly (readonly [string, string?])[] | undefined,
  level: number,
  maxLevel = 10,
): string {
  if (!template) return "";
  if (!descParams || descParams.length === 0) return template;

  const clampedLevel = Math.max(1, Math.min(maxLevel, Math.floor(level)));
  const ratio = maxLevel > 1 ? (clampedLevel - 1) / (maxLevel - 1) : 1;

  return template.replace(/\$(\d+)/g, (match, indexStr: string) => {
    const idx = Number(indexStr) - 1;
    const pair = descParams[idx];
    if (!pair) return match;

    const [minStr, maxStr] = pair;
    if (!maxStr || minStr === maxStr) {
      return minStr;
    }

    if (clampedLevel === 1) return minStr;
    if (clampedLevel === maxLevel) return maxStr;

    const minMatch = minStr.match(/^(-?\d+(?:\.\d+)?)(.*)$/);
    const maxMatch = maxStr.match(/^(-?\d+(?:\.\d+)?)(.*)$/);
    if (minMatch && maxMatch && minMatch[2] === maxMatch[2]) {
      const minVal = Number(minMatch[1]);
      const maxVal = Number(maxMatch[1]);
      const suffix = minMatch[2] ?? "";
      const interpolated = minVal + (maxVal - minVal) * ratio;
      const decimals = Math.max(
        minMatch[1]?.split(".")[1]?.length ?? 0,
        maxMatch[1]?.split(".")[1]?.length ?? 0,
      );
      return `${Number(interpolated.toFixed(Math.min(decimals, 2)))}${suffix}`;
    }

    return `${minStr} → ${maxStr}`;
  });
}

export function buildCdnUrl(
  cdnBaseUrl: string | undefined,
  relativePath: string | null | undefined,
): string | null {
  if (!relativePath) return null;
  if (relativePath.startsWith("http://") || relativePath.startsWith("https://")) {
    return relativePath;
  }
  const base = (cdnBaseUrl ?? "").replace(/\/+$/, "");
  const cleanPath = relativePath.replace(/^\/+/, "");
  return base ? `${base}/${cleanPath}` : `/${cleanPath}`;
}

export interface EhpCalculationInput {
  durability: number;
  dodge: number;
  luck: number;
  /** 敵方命中值基準（預設 75，約等於 14 圖高壓環境） */
  enemyHit?: number;
  /** 敵方幸運基準（預設 50） */
  enemyLuck?: number;
  /** 額外減傷百分比（例：15 代表減傷 15%） */
  damageReductionPct?: number;
}

/**
 * 依據碧藍航線官方命中/閃避公式估算有效耐久（eHP）
 */
export function calculateShipEhp(input: EhpCalculationInput): {
  ehp: number;
  evasionRatePct: number;
  hitRatePct: number;
} {
  const enemyHit = input.enemyHit ?? 75;
  const enemyLuck = input.enemyLuck ?? 50;
  const rawHitRate =
    0.1 + enemyHit / (enemyHit + Math.max(0, input.dodge) + 2) + (enemyLuck - input.luck) / 1000;
  const hitRate = Math.max(0.1, Math.min(1.0, rawHitRate));
  const drFactor = Math.max(0.1, 1 - (input.damageReductionPct ?? 0) / 100);
  const ehp = Math.floor(Math.max(0, input.durability) / (hitRate * drFactor));

  return {
    ehp,
    hitRatePct: Number((hitRate * 100).toFixed(1)),
    evasionRatePct: Number(((1 - hitRate) * 100).toFixed(1)),
  };
}

export type { AttrKey };
