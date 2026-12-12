import { describe, expect, it } from "vitest";
import {
  calculateAirstrikeCooldown,
  calculateWeaponCooldown,
  weaponReloadMaxToBaseSec,
} from "./cd.js";

describe("cooldown formulas", () => {
  it("converts weapon reload_max to base seconds at 100 reload", () => {
    expect(weaponReloadMaxToBaseSec(4990)).toBeCloseTo(31.83, 1);
    expect(weaponReloadMaxToBaseSec(240)).toBeCloseTo(1.53, 1);
  });

  it("calculates main gun cooldown with reload and buffs", () => {
    // At RLD=100, baseReloadSec=24.02 -> 24.02s
    expect(calculateWeaponCooldown({ baseReloadSec: 24.02, shipReload: 100 })).toBe(24.02);
    // At RLD=180, faster than base
    const fast = calculateWeaponCooldown({ baseReloadSec: 24.02, shipReload: 180 });
    expect(fast).toBeGreaterThan(20.0);
    expect(fast).toBeLessThan(21.0);
  });

  it("calculates carrier airstrike cooldown and 65s strike timeline", () => {
    const result = calculateAirstrikeCooldown({
      planes: [
        { baseReloadSec: 10.9, count: 3 },
        { baseReloadSec: 11.88, count: 3 },
        { baseReloadSec: 11.37, count: 2 },
      ],
      shipReload: 135,
      cdReductionPct: 4, // Homing Beacon
    });

    expect(result.loopCdSec).toBeGreaterThan(20);
    expect(result.loopCdSec).toBeLessThan(25);
    expect(result.strikeTimes.length).toBeGreaterThanOrEqual(2);
  });
});
