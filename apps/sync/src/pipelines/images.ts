import type { SkinAssets } from "@azurbuilder/core";
import {
  type AzurBuilderDb,
  assetRegistry,
  eq,
  equipments,
  shipSkins,
  ships,
  skills,
  sql,
} from "@azurbuilder/db";
import type { R2Storage } from "@azurbuilder/storage";

const FERNANDO_BASE = "https://raw.githubusercontent.com/Fernando2603/AzurLane/main";

interface FernandoSkinEntry {
  painting?: string | null;
  banner?: string | null;
  chibi?: string | null;
  icon?: string | null;
  qicon?: string | null;
  shipyard?: string | null;
}

interface FernandoShipGroupEntry {
  gid: number;
  skins: Record<string, FernandoSkinEntry>;
}

type SkinImageField = Exclude<keyof SkinAssets, "live2d">;

const SKIN_ASSET_FIELDS: readonly SkinImageField[] = [
  "icon",
  "qicon",
  "chibi",
  "banner",
  "shipyard",
  "painting",
];

export interface ImagesSyncSummary {
  totalChecked: number;
  uploaded: number;
  skipped: number;
  missing: number;
  failed: number;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`無法取得上游 JSON (${res.status}): ${url}`);
  }
  return (await res.json()) as T;
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      if (current !== undefined) {
        await worker(current);
      }
    }
  });
  await Promise.all(runners);
}

export async function runImagesSync(options: {
  db: AzurBuilderDb | null;
  r2: R2Storage | null;
  dryRun: boolean;
  force: boolean;
  defaultOnly?: boolean;
  equipOnly?: boolean;
  skinsCore?: boolean;
}): Promise<ImagesSyncSummary> {
  const {
    db,
    r2,
    dryRun,
    force,
    defaultOnly = false,
    equipOnly = false,
    skinsCore = false,
  } = options;
  const summary: ImagesSyncSummary = {
    totalChecked: 0,
    uploaded: 0,
    skipped: 0,
    missing: 0,
    failed: 0,
  };

  if (!db) {
    console.log("[images] 未設定資料庫連線，略過圖片同步。");
    return summary;
  }

  console.log("[images] 下載 Fernando2603/AzurLane 圖片索引 JSON...");
  const [fernandoSkins, fernandoFlatSkins, fernandoSkillIcons, fernandoEquipIcons] =
    await Promise.all([
      equipOnly
        ? Promise.resolve<Record<string, FernandoShipGroupEntry>>({})
        : fetchJson<Record<string, FernandoShipGroupEntry>>(`${FERNANDO_BASE}/ship_skin.json`),
      equipOnly
        ? Promise.resolve<Record<string, FernandoSkinEntry>>({})
        : fetchJson<Record<string, FernandoSkinEntry>>(`${FERNANDO_BASE}/skin.json`).catch(
            (): Record<string, FernandoSkinEntry> => ({}),
          ),
      equipOnly || skinsCore
        ? Promise.resolve<Record<string, string>>({})
        : fetchJson<Record<string, string>>(`${FERNANDO_BASE}/skill_icon.json`),
      skinsCore
        ? Promise.resolve<Record<string, string>>({})
        : fetchJson<Record<string, string>>(`${FERNANDO_BASE}/equipment_icon.json`),
    ]);

  const skinIndex = new Map<number, FernandoSkinEntry>();
  for (const [skinIdStr, skin] of Object.entries(fernandoFlatSkins)) {
    skinIndex.set(Number(skinIdStr), skin);
  }
  for (const group of Object.values(fernandoSkins)) {
    for (const [skinIdStr, skin] of Object.entries(group.skins ?? {})) {
      skinIndex.set(Number(skinIdStr), { ...skinIndex.get(Number(skinIdStr)), ...skin });
    }
  }

  const [dbShips, dbSkins, dbSkills, dbEquips, existingAssets] = await Promise.all([
    equipOnly ? Promise.resolve([]) : db.select({ defaultSkinId: ships.defaultSkinId }).from(ships),
    equipOnly ? Promise.resolve([]) : db.select().from(shipSkins),
    equipOnly || skinsCore ? Promise.resolve([]) : db.select().from(skills),
    skinsCore ? Promise.resolve([]) : db.select().from(equipments),
    db.select().from(assetRegistry),
  ]);

  const defaultSkinIds = new Set(dbShips.map((s) => s.defaultSkinId));
  const targetSkins = defaultOnly ? dbSkins.filter((s) => defaultSkinIds.has(s.skinId)) : dbSkins;
  const targetFields: readonly SkinImageField[] =
    defaultOnly || skinsCore ? ["icon", "painting", "banner"] : SKIN_ASSET_FIELDS;

  const assetMap = new Map(existingAssets.map((a) => [a.assetKey, a]));

  interface SyncTask {
    assetKey: string;
    category: "skin" | "skill" | "equipment";
    sourceUrl: string | null;
    relativePath: string;
    quality: number;
    maxWidth?: number;
    onSynced: (relativePath: string) => void;
  }

  const skinAssetsUpdates = new Map<number, SkinAssets>();
  const skillIconUpdates = new Map<number, string>();
  const equipIconUpdates = new Map<number, string>();
  const tasks: SyncTask[] = [];

  for (const skin of targetSkins) {
    const upstream = skinIndex.get(skin.skinId);
    const nextAssets: SkinAssets = { ...skin.assets };
    skinAssetsUpdates.set(skin.skinId, nextAssets);

    for (const field of targetFields) {
      const assetKey = `skin:${skin.skinId}:${field}`;
      const relativePath = `skins/${skin.skinId}/${field}.webp`;
      const sourceUrl =
        upstream?.[field] ?? `${FERNANDO_BASE}/images/skin/${skin.skinId}/${field}.png`;

      tasks.push({
        assetKey,
        category: "skin",
        sourceUrl,
        relativePath,
        quality: field === "painting" ? 85 : 88,
        maxWidth: field === "painting" ? 1600 : undefined,
        onSynced: (path) => {
          nextAssets[field] = path;
        },
      });
    }
  }

  const skillIdsByAssetKey = new Map<string, number[]>();
  for (const skill of dbSkills) {
    const sourceUrl =
      fernandoSkillIcons[String(skill.skillId)] ??
      (skill.iconKey ? `${FERNANDO_BASE}/images/skill/${skill.iconKey}.png` : null);
    const iconName = skill.iconKey ?? String(skill.skillId);
    const assetKey = `skill:${iconName}`;
    const relativePath = `skills/${iconName}.webp`;

    const existingList = skillIdsByAssetKey.get(assetKey);
    if (existingList) {
      existingList.push(skill.skillId);
      continue;
    }

    const idList = [skill.skillId];
    skillIdsByAssetKey.set(assetKey, idList);

    tasks.push({
      assetKey,
      category: "skill",
      sourceUrl,
      relativePath,
      quality: 88,
      onSynced: (path) => {
        for (const sid of idList) {
          skillIconUpdates.set(sid, path);
        }
      },
    });
  }

  const equipIdsByAssetKey = new Map<string, number[]>();
  for (const eqItem of dbEquips) {
    const iconName = eqItem.iconKey || String(eqItem.groupId);
    const sourceUrl =
      fernandoEquipIcons[iconName] ??
      fernandoEquipIcons[String(eqItem.groupId)] ??
      `${FERNANDO_BASE}/images/equipment/${iconName}.png`;
    const assetKey = `equip:${iconName}`;
    const relativePath = `equipment/${iconName}.webp`;

    const existingList = equipIdsByAssetKey.get(assetKey);
    if (existingList) {
      existingList.push(eqItem.groupId);
      continue;
    }

    const idList = [eqItem.groupId];
    equipIdsByAssetKey.set(assetKey, idList);

    tasks.push({
      assetKey,
      category: "equipment",
      sourceUrl,
      relativePath,
      quality: 88,
      onSynced: (path) => {
        for (const gid of idList) {
          equipIconUpdates.set(gid, path);
        }
      },
    });
  }

  console.log(`[images] 待檢查不重複素材總數：${tasks.length}`);

  await runWithConcurrency(tasks, 24, async (task) => {
    summary.totalChecked++;
    if (summary.totalChecked % 250 === 0) {
      console.log(
        `[images] 進度 ${summary.totalChecked}/${tasks.length} (上傳:${summary.uploaded} 略過:${summary.skipped} 缺圖:${summary.missing} 失敗:${summary.failed})`,
      );
    }

    const existing = assetMap.get(task.assetKey);

    if (existing?.status === "manual_override") {
      task.onSynced(existing.relativePath);
      summary.skipped++;
      return;
    }

    if (!task.sourceUrl) {
      summary.missing++;
      if (!dryRun) {
        await db
          .insert(assetRegistry)
          .values({
            assetKey: task.assetKey,
            category: task.category,
            sourceUrl: "",
            r2Key: r2 ? r2.buildKey(task.relativePath) : task.relativePath,
            relativePath: task.relativePath,
            status: "missing",
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: assetRegistry.assetKey,
            set: { status: "missing", updatedAt: new Date() },
          });
      }
      return;
    }

    if (!force && existing?.status === "synced" && existing.sourceUrl === task.sourceUrl) {
      task.onSynced(existing.relativePath);
      summary.skipped++;
      return;
    }

    if (dryRun || !r2) {
      summary.uploaded++;
      return;
    }

    try {
      const res = await fetch(task.sourceUrl);
      if (res.status === 404) {
        summary.missing++;
        await db
          .insert(assetRegistry)
          .values({
            assetKey: task.assetKey,
            category: task.category,
            sourceUrl: task.sourceUrl,
            r2Key: r2.buildKey(task.relativePath),
            relativePath: task.relativePath,
            status: "missing",
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: assetRegistry.assetKey,
            set: { status: "missing", updatedAt: new Date() },
          });
        return;
      }

      if (!res.ok) {
        summary.failed++;
        return;
      }

      const rawBuffer = Buffer.from(await res.arrayBuffer());
      const etag = res.headers.get("etag");
      const uploaded = await r2.uploadWebp(task.relativePath, rawBuffer, {
        quality: task.quality,
        maxWidth: task.maxWidth,
      });

      const finalPath = uploaded.r2Key;
      task.onSynced(finalPath);

      await db
        .insert(assetRegistry)
        .values({
          assetKey: task.assetKey,
          category: task.category,
          sourceUrl: task.sourceUrl,
          r2Key: uploaded.r2Key,
          relativePath: finalPath,
          sourceEtag: etag,
          status: "synced",
          sizeBytes: uploaded.sizeBytes,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: assetRegistry.assetKey,
          set: {
            sourceUrl: sql`excluded.source_url`,
            r2Key: sql`excluded.r2_key`,
            relativePath: sql`excluded.relative_path`,
            sourceEtag: sql`excluded.source_etag`,
            status: "synced",
            sizeBytes: sql`excluded.size_bytes`,
            updatedAt: sql`excluded.updated_at`,
          },
        });

      summary.uploaded++;
    } catch (error) {
      summary.failed++;
      console.warn(`[images] 上傳失敗 ${task.assetKey}:`, error);
    }
  });

  if (!dryRun) {
    console.log(
      `[images] 正在回寫 DB 素材路徑 (skins: ${skinAssetsUpdates.size}, skills: ${skillIconUpdates.size}, equips: ${equipIconUpdates.size})...`,
    );
    await runWithConcurrency(
      Array.from(skinAssetsUpdates.entries()),
      12,
      async ([skinId, assets]) => {
        await db
          .update(shipSkins)
          .set({ assets, updatedAt: new Date() })
          .where(eq(shipSkins.skinId, skinId));
      },
    );

    await runWithConcurrency(
      Array.from(skillIconUpdates.entries()),
      12,
      async ([skillId, iconPath]) => {
        await db
          .update(skills)
          .set({ iconPath, updatedAt: new Date() })
          .where(eq(skills.skillId, skillId));
      },
    );

    await runWithConcurrency(
      Array.from(equipIconUpdates.entries()),
      12,
      async ([groupId, iconPath]) => {
        await db
          .update(equipments)
          .set({ iconPath, updatedAt: new Date() })
          .where(eq(equipments.groupId, groupId));
      },
    );
  }

  console.log("[images] 圖片同步摘要：", summary);
  return summary;
}
