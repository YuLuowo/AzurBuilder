import { describe, expect, it } from "vitest";
import {
  buildNameCodeMap,
  executeLuaTableScript,
  expandNameCodes,
  resolveBaseInheritance,
} from "./lua-loader.js";

describe("LuaTableLoader (wasmoon)", () => {
  it("merges sharecfg index + sharecfgdata entries via wasmoon", async () => {
    const sharecfg = `
      pg = pg or {}
      pg.ship_data_statistics = rawget(pg, "ship_data_statistics") or setmetatable({ __name = "ship_data_statistics" }, confNEO)
      pg.ship_data_statistics.__stream__ = true
      pg.ship_data_statistics.all = { 100001 }
    `;
    const sharecfgdata = `
      _G.pg.base.ship_data_statistics[100001] = {
        id = 100001,
        name = "泛用型布里",
        nationality = 98,
        type = 1,
        rarity = 4,
        attrs = { 100, 10, 10, 10, 10, 50, 0, 50, 50, 35, 100, 20 }
      }
    `;

    const table = await executeLuaTableScript("ship_data_statistics", [sharecfg, sharecfgdata]);
    expect(table["100001"]?.name).toBe("泛用型布里");
    expect(table["100001"]?.nationality).toBe(98);
    expect(table["100001"]?.attrs).toEqual([100, 10, 10, 10, 10, 50, 0, 50, 50, 35, 100, 20]);
  });

  it("expands confNEO base prototype inheritance recursively", () => {
    const resolved = resolveBaseInheritance({
      "500": { id: 500, name: "海狸中隊隊徽", rarity: 5, level: 1, dodge: 14 },
      "501": { id: 501, base: 500, level: 2, dodge: 16 },
      "502": { id: 502, base: 501, level: 3, dodge: 18 },
    });

    expect(resolved["502"]?.name).toBe("海狸中隊隊徽");
    expect(resolved["502"]?.rarity).toBe(5);
    expect(resolved["502"]?.dodge).toBe(18);
  });

  it("expands {namecode:xx} placeholders recursively", () => {
    const map = buildNameCodeMap({
      "1": { id: 1, name: "綾波" },
      "91": { id: 91, name: "赤城" },
    });

    const input = {
      name: "{namecode:1}",
      desc: "與{namecode:91}同時出擊時提升炮擊",
      nested: ["{namecode:1}改"],
    };

    expect(expandNameCodes(input, map)).toEqual({
      name: "綾波",
      desc: "與赤城同時出擊時提升炮擊",
      nested: ["綾波改"],
    });
  });

  it("handles consecutive decompiled LuaJIT IIFE blocks without semicolons", async () => {
    const script = `
      pg = pg or {}
      pg.base = pg.base or {}
      pg.base.name_code = {}

      (function ()
        pg.base.name_code[1] = { id = 1, name = "峰風" }
      end)()

      (function ()
        pg.base.name_code[2] = { id = 2, name = "綾波" }
      end)()
    `;

    const table = await executeLuaTableScript("name_code", [script]);
    expect(table["1"]?.name).toBe("峰風");
    expect(table["2"]?.name).toBe("綾波");
  });
});
