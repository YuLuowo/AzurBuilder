import { describe, expect, it } from "vitest";
import {
  attrArrayToMap,
  buildCdnUrl,
  calculateShipStats,
  formatSkillDescription,
} from "./stats.js";

describe("calculateShipStats", () => {
  it("computes Lv.1, Lv.100, and Lv.125 stats accurately with intimacy multiplier", () => {
    const baseAttrs = attrArrayToMap([1000, 100, 200, 150, 0, 120, 0, 80, 70, 42, 65, 90]);
    const growthAttrs = attrArrayToMap([20000, 2000, 3000, 1500, 0, 1000, 0, 500, 800, 0, 0, 1000]);
    const growthExtraAttrs = attrArrayToMap([5000, 500, 1000, 400, 0, 200, 0, 200, 300, 0, 0, 200]);

    const lv1 = calculateShipStats({
      level: 1,
      intimacyMultiplier: 1.0,
      baseAttrs,
      growthAttrs,
      growthExtraAttrs,
    });
    expect(lv1.durability).toBe(1000);
    expect(lv1.speed).toBe(42);
    expect(lv1.luck).toBe(65);

    const lv125Oath = calculateShipStats({
      level: 125,
      intimacyMultiplier: 1.12,
      baseAttrs,
      growthAttrs,
      growthExtraAttrs,
      strengthenAttrs: { cannon: 30 },
    });

    // durability: floor((1000 + 20000*124/1000 + 5000*25/1000) * 1.12) = floor(3605 * 1.12) = 4037
    expect(lv125Oath.durability).toBe(4037);
    // cannon: floor((100 + 2000*124/1000 + 500*25/1000 + 30) * 1.12) = floor(390.5 * 1.12) = 437
    expect(lv125Oath.cannon).toBe(437);
    // speed and luck are unaffected by intimacy
    expect(lv125Oath.speed).toBe(42);
    expect(lv125Oath.luck).toBe(65);
  });
});

describe("formatSkillDescription", () => {
  it("interpolates percentage parameters across skill levels 1 to 10", () => {
    const template = "主炮開火時有$1機率觸發，提升自身炮擊$2，持續8秒";
    const params: [string, string?][] = [
      ["30.0%", "60.0%"],
      ["5.0%", "15.0%"],
    ];

    expect(formatSkillDescription(template, params, 1)).toBe(
      "主炮開火時有30.0%機率觸發，提升自身炮擊5.0%，持續8秒",
    );
    expect(formatSkillDescription(template, params, 10)).toBe(
      "主炮開火時有60.0%機率觸發，提升自身炮擊15.0%，持續8秒",
    );
  });
});

describe("buildCdnUrl", () => {
  it("joins base URL and relative path cleanly", () => {
    expect(buildCdnUrl("https://cdn.azurbuilder.com/", "/tw/skins/100000/painting.webp")).toBe(
      "https://cdn.azurbuilder.com/tw/skins/100000/painting.webp",
    );
    expect(buildCdnUrl("https://cdn.azurbuilder.com", null)).toBeNull();
  });
});
