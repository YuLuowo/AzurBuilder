import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { LuaFactory } from "wasmoon";

export type LuaRecord = Record<string, unknown>;
export type LuaTableMap = Record<string, LuaRecord>;

const factory = new LuaFactory();

/**
 * 在獨立 wasmoon Lua 5.4 沙盒中執行 Lua 腳本並取出 pg.base[tableName]
 */
export async function executeLuaTableScript(
  tableName: string,
  scripts: string[],
): Promise<LuaTableMap> {
  const lua = await factory.createEngine({ openStandardLibs: true });
  try {
    await lua.doString(`
      pg = pg or {}
      pg.base = pg.base or {}
      pg.base["${tableName}"] = pg.base["${tableName}"] or {}
      confNEO = confNEO or {}
    `);

    for (const script of scripts) {
      if (script.trim().length > 0) {
        // LuaJIT 反編譯檔在 `= {}` 或 `end)()` 後接換行 `(function ()` 時不含分號，
        // 在 Lua 5.4 中會被解析為把前一個運算式當函式呼叫；補上分號即可安全執行。
        const normalizedScript = script.replace(/\r?\n([ \t]*)\(function\b/g, ";\n$1(function");
        await lua.doString(normalizedScript);
      }
    }

    const result = await lua.doString(`
      local t = pg.base["${tableName}"]
      if t == nil or next(t) == nil then
        t = pg["${tableName}"] or {}
      end
      local out = {}
      for k, v in pairs(t) do
        local ks = tostring(k)
        if type(v) == "table" and ks ~= "all" and string.sub(ks, 1, 15) ~= "get_id_list_by_" then
          out["k:" .. ks] = v
        end
      end
      return out
    `);

    if (!result || typeof result !== "object") {
      return {};
    }

    const raw = result as Record<string, unknown>;
    const normalized: LuaTableMap = {};
    for (const [rawKey, value] of Object.entries(raw)) {
      const key = rawKey.startsWith("k:") ? rawKey.slice(2) : rawKey;
      if (
        key === "all" ||
        key === "__name" ||
        key === "__stream__" ||
        key === "__namecode__" ||
        key.startsWith("get_id_list_by_")
      ) {
        continue;
      }
      if (value && typeof value === "object" && !Array.isArray(value)) {
        normalized[key] = value as LuaRecord;
      }
    }
    return normalized;
  } finally {
    lua.global.close();
  }
}

/**
 * 合併載入 TW/sharecfg/<name>.lua 與 TW/sharecfgdata/<name>.lua，
 * 並自動展開 confNEO 的 `base` 原型繼承。
 */
export async function loadTwLuaTable(twDir: string, tableName: string): Promise<LuaTableMap> {
  const sharecfgPath = resolve(twDir, "sharecfg", `${tableName}.lua`);
  const sharecfgdataPath = resolve(twDir, "sharecfgdata", `${tableName}.lua`);

  const scripts: string[] = [];
  if (existsSync(sharecfgPath)) {
    scripts.push(await readFile(sharecfgPath, "utf8"));
  }
  if (existsSync(sharecfgdataPath)) {
    scripts.push(await readFile(sharecfgdataPath, "utf8"));
  }

  if (scripts.length === 0) {
    throw new Error(`找不到台服 Lua 表：${tableName}（已檢查 sharecfg 與 sharecfgdata）`);
  }

  const rawTable = await executeLuaTableScript(tableName, scripts);
  return resolveBaseInheritance(rawTable);
}

/**
 * 遞迴展開碧藍航線 confNEO 的 `base` 繼承欄位（例如裝備 +1 繼承 +0）
 */
export function resolveBaseInheritance(table: LuaTableMap): LuaTableMap {
  const resolved: LuaTableMap = {};
  const resolving = new Set<string>();

  const resolveKey = (key: string): LuaRecord => {
    if (resolved[key]) {
      return resolved[key];
    }
    const entry = table[key];
    if (!entry) {
      return {};
    }
    if (resolving.has(key)) {
      return { ...entry };
    }

    resolving.add(key);
    const baseRef = entry.base;
    let merged: LuaRecord;
    if (baseRef !== undefined && baseRef !== null && table[String(baseRef)]) {
      const parent = resolveKey(String(baseRef));
      merged = { ...parent, ...entry };
    } else {
      merged = { ...entry };
    }
    resolving.delete(key);
    resolved[key] = merged;
    return merged;
  };

  for (const key of Object.keys(table)) {
    resolveKey(key);
  }

  return resolved;
}

/**
 * 將字串或巢狀物件中的所有 {namecode:xx} 佔位符展開為台服繁中名稱
 */
export function expandNameCodes<T>(value: T, nameCodeMap: ReadonlyMap<number, string>): T {
  if (typeof value === "string") {
    if (!value.includes("{namecode:")) {
      return value;
    }
    return value.replace(/\{namecode:(\d+)\}/g, (match, idStr: string) => {
      return nameCodeMap.get(Number(idStr)) ?? match;
    }) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => expandNameCodes(item, nameCodeMap)) as T;
  }

  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = expandNameCodes(v, nameCodeMap);
    }
    return out as T;
  }

  return value;
}

export function buildNameCodeMap(rawTable: LuaTableMap): Map<number, string> {
  const map = new Map<number, string>();
  for (const [key, entry] of Object.entries(rawTable)) {
    const id = Number(entry.id ?? key);
    const name = typeof entry.name === "string" ? entry.name : "";
    if (Number.isFinite(id) && name) {
      map.set(id, name);
    }
  }
  return map;
}
