/**
 * 碧藍航線台服官方常數與對照表
 * 來源：AzurLaneLuaScripts/TW/model/const/* 與 TW/sharecfg/*
 */

export const ATTR_KEYS = [
  "durability",
  "cannon",
  "torpedo",
  "antiaircraft",
  "air",
  "reload",
  "armor",
  "hit",
  "dodge",
  "speed",
  "luck",
  "antisub",
] as const;

export type AttrKey = (typeof ATTR_KEYS)[number];

export type ShipAttrMap = Record<AttrKey, number>;

export const ATTR_LABELS_TW: Record<AttrKey, string> = {
  durability: "耐久",
  cannon: "炮擊",
  torpedo: "雷擊",
  antiaircraft: "防空",
  air: "航空",
  reload: "裝填",
  armor: "裝甲",
  hit: "命中",
  dodge: "機動",
  speed: "航速",
  luck: "幸運",
  antisub: "反潛",
};

/** 受到好感度倍率加成的屬性（航速、幸運、裝甲不受好感度影響） */
export const INTIMACY_AFFECTED_ATTRS: ReadonlySet<AttrKey> = new Set([
  "durability",
  "cannon",
  "torpedo",
  "antiaircraft",
  "air",
  "reload",
  "hit",
  "dodge",
  "antisub",
]);

export interface IntimacyPreset {
  key: string;
  label: string;
  multiplier: number;
}

export const INTIMACY_PRESETS: readonly IntimacyPreset[] = [
  { key: "stranger", label: "陌生 (0%)", multiplier: 1.0 },
  { key: "friendly", label: "友好 (+1%)", multiplier: 1.01 },
  { key: "crush", label: "喜歡 (+3%)", multiplier: 1.03 },
  { key: "love", label: "愛 (+6%)", multiplier: 1.06 },
  { key: "oath", label: "誓約 100 (+9%)", multiplier: 1.09 },
  { key: "oath200", label: "誓約 200 (+12%)", multiplier: 1.12 },
];

export interface EnumMeta {
  code: number;
  nameTw: string;
  shortCode: string;
  color?: string;
}

export const RARITY_MAP: Record<number, EnumMeta> = {
  2: { code: 2, nameTw: "普通", shortCode: "N", color: "#94a3b8" },
  3: { code: 3, nameTw: "稀有", shortCode: "R", color: "#38bdf8" },
  4: { code: 4, nameTw: "精銳", shortCode: "SR", color: "#c084fc" },
  5: { code: 5, nameTw: "超稀有", shortCode: "SSR", color: "#facc15" },
  6: { code: 6, nameTw: "海上傳奇", shortCode: "UR", color: "#fb7185" },
};

export const ARMOR_TYPE_MAP: Record<number, EnumMeta> = {
  1: { code: 1, nameTw: "輕型裝甲", shortCode: "輕甲" },
  2: { code: 2, nameTw: "中型裝甲", shortCode: "中甲" },
  3: { code: 3, nameTw: "重型裝甲", shortCode: "重甲" },
};

export const HANDBOOK_TYPE_MAP: Record<number, EnumMeta> = {
  0: { code: 0, nameTw: "一般艦船", shortCode: "一般" },
  1: { code: 1, nameTw: "聯動艦船", shortCode: "聯動" },
  2: { code: 2, nameTw: "科研方案", shortCode: "科研" },
  3: { code: 3, nameTw: "META", shortCode: "META" },
};

export const NATIONALITY_FALLBACK_MAP: Record<number, EnumMeta> = {
  0: { code: 0, nameTw: "通用", shortCode: "CM" },
  1: { code: 1, nameTw: "白鷹", shortCode: "USS" },
  2: { code: 2, nameTw: "皇家", shortCode: "HMS" },
  3: { code: 3, nameTw: "重櫻", shortCode: "IJN" },
  4: { code: 4, nameTw: "鐵血", shortCode: "KMS" },
  5: { code: 5, nameTw: "東煌", shortCode: "ROC" },
  6: { code: 6, nameTw: "薩丁帝國", shortCode: "RN" },
  7: { code: 7, nameTw: "北方聯合", shortCode: "SN" },
  8: { code: 8, nameTw: "自由鳶尾", shortCode: "FFNF" },
  9: { code: 9, nameTw: "維希教廷", shortCode: "MNF" },
  10: { code: 10, nameTw: "鳶尾教國", shortCode: "IRIS" },
  11: { code: 11, nameTw: "鬱金王國", shortCode: "NL" },
  12: { code: 12, nameTw: "晶環聯盟", shortCode: "CR" },
  96: { code: 96, nameTw: "颶風", shortCode: "MOT" },
  97: { code: 97, nameTw: "META", shortCode: "META" },
  98: { code: 98, nameTw: "布里", shortCode: "UNIV" },
  99: { code: 99, nameTw: "塞壬", shortCode: "SIREN" },
};

export const HULL_TYPE_FALLBACK_MAP: Record<number, EnumMeta & { teamType: string }> = {
  1: { code: 1, nameTw: "驅逐", shortCode: "DD", teamType: "vanguard" },
  2: { code: 2, nameTw: "輕巡", shortCode: "CL", teamType: "vanguard" },
  3: { code: 3, nameTw: "重巡", shortCode: "CA", teamType: "vanguard" },
  4: { code: 4, nameTw: "戰巡", shortCode: "BC", teamType: "main" },
  5: { code: 5, nameTw: "戰列", shortCode: "BB", teamType: "main" },
  6: { code: 6, nameTw: "輕航", shortCode: "CVL", teamType: "main" },
  7: { code: 7, nameTw: "航母", shortCode: "CV", teamType: "main" },
  8: { code: 8, nameTw: "潛艇", shortCode: "SS", teamType: "submarine" },
  10: { code: 10, nameTw: "航戰", shortCode: "BBV", teamType: "main" },
  12: { code: 12, nameTw: "維修", shortCode: "AR", teamType: "main" },
  13: { code: 13, nameTw: "重炮", shortCode: "BM", teamType: "main" },
  17: { code: 17, nameTw: "潛母", shortCode: "SSV", teamType: "submarine" },
  18: { code: 18, nameTw: "超巡", shortCode: "CB", teamType: "vanguard" },
  19: { code: 19, nameTw: "運輸", shortCode: "AE", teamType: "vanguard" },
  20: { code: 20, nameTw: "導驅（前鋒）", shortCode: "DDG", teamType: "vanguard" },
  21: { code: 21, nameTw: "導驅（主力）", shortCode: "DDG", teamType: "main" },
  22: { code: 22, nameTw: "風帆（潛艇）", shortCode: "IXs", teamType: "submarine" },
  23: { code: 23, nameTw: "風帆（先鋒）", shortCode: "IXv", teamType: "vanguard" },
  24: { code: 24, nameTw: "風帆（主力）", shortCode: "IXm", teamType: "main" },
};

export function getNationalityName(code: number): string {
  if (code >= 100) {
    return "聯動勢力";
  }
  return NATIONALITY_FALLBACK_MAP[code]?.nameTw ?? `未知勢力 (${code})`;
}

/** 換裝標籤對照（對應 ship_skin_template.tag） */
export const SKIN_TAG_MAP: Record<number, string> = {
  1: "Live2D",
  2: "背景特效",
  4: "動態立繪",
  5: "雙人 / 互動",
  6: "專屬背景",
  7: "誓約",
  8: "專屬動作",
  9: "L2D+",
  10: "雙重形態",
  11: "特別演出",
};

/** 道具分類繁中名稱（對應台服 item_data_statistics.type 實測分布） */
export const ITEM_TYPE_MAP: Record<number, string> = {
  0: "活動 / 特殊物資",
  1: "紀念與禮物",
  2: "裝備研發圖紙",
  3: "後宅食物",
  4: "強化與突破部件",
  5: "科技箱",
  7: "改造圖紙",
  9: "裝備設計圖",
  10: "技能教材",
  11: "外觀裝備箱",
  12: "科研艦船藍圖",
  13: "定向藍圖 / 研發素材",
  17: "禮包 / 隨機箱",
  18: "科研測試數據",
  21: "邀請函",
  26: "換裝兌換券",
  98: "體驗券 / 擴充",
};
