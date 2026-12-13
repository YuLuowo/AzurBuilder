import { type AzurBuilderDb, eq, shipSkins } from "@azurbuilder/db";

export interface Live2dSyncSummary {
  chaorayModels: number;
  donjuanModels: number;
  matchedSkins: number;
  updatedSkins: number;
}

interface GithubContentItem {
  name: string;
  type: string;
}

async function listGithubDirs(repo: string, path: string): Promise<string[]> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "AzurBuilder-Sync",
  };
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${repo}/${path} 回傳 HTTP ${res.status}`);
  }
  const data = (await res.json()) as GithubContentItem[];
  return data.filter((item) => item.type === "dir").map((item) => item.name);
}

/**
 * 掃描公開的非 LFS Live2D 模型來源，並將可用的 model3.json CDN 網址寫入 ship_skins.assets.live2d
 * - 優先使用 Chaoray/AzurLane-Live2D-Viewer（已補齊 HitAreas 互動點擊熱區）
 * - 次優先使用 donjuanplatinum/AzurLane-Live2D（補齊較新換裝模型）
 */
export async function runLive2dSync(options: {
  db: AzurBuilderDb | null;
  dryRun: boolean;
}): Promise<Live2dSyncSummary> {
  const { db, dryRun } = options;

  console.log("[live2d] 正在查詢公開 Live2D 模型清單...");
  const [chaorayDirs, donjuanDirs] = await Promise.all([
    listGithubDirs("Chaoray/AzurLane-Live2D-Viewer", "live2d"),
    listGithubDirs("donjuanplatinum/AzurLane-Live2D", "live2d"),
  ]);

  // lowerKey -> model3.json URL（Chaoray 優先，因為內含 HitAreas）
  const modelUrlByKey = new Map<string, string>();
  for (const dir of donjuanDirs) {
    modelUrlByKey.set(
      dir.toLowerCase(),
      `https://cdn.jsdelivr.net/gh/donjuanplatinum/AzurLane-Live2D@main/live2d/${encodeURIComponent(dir)}/${encodeURIComponent(dir)}.model3.json`,
    );
  }
  for (const dir of chaorayDirs) {
    modelUrlByKey.set(
      dir.toLowerCase(),
      `https://cdn.jsdelivr.net/gh/Chaoray/AzurLane-Live2D-Viewer@main/live2d/${encodeURIComponent(dir)}/${encodeURIComponent(dir)}.model3.json`,
    );
  }

  if (!db) {
    console.log("[live2d] 無資料庫連線或 --dry-run，跳過寫入。");
    return {
      chaorayModels: chaorayDirs.length,
      donjuanModels: donjuanDirs.length,
      matchedSkins: 0,
      updatedSkins: 0,
    };
  }

  const allSkins = await db
    .select({
      skinId: shipSkins.skinId,
      prefabKey: shipSkins.prefabKey,
      paintingKey: shipSkins.paintingKey,
      assets: shipSkins.assets,
    })
    .from(shipSkins);

  let matchedSkins = 0;
  let updatedSkins = 0;

  for (const skin of allSkins) {
    const k1 = (skin.prefabKey ?? "").trim().toLowerCase();
    const k2 = (skin.paintingKey ?? "").trim().toLowerCase();
    const live2dUrl = modelUrlByKey.get(k1) ?? modelUrlByKey.get(k2) ?? null;

    if (live2dUrl) matchedSkins++;

    const currentUrl = skin.assets?.live2d ?? null;
    if (currentUrl !== live2dUrl) {
      if (!dryRun) {
        await db
          .update(shipSkins)
          .set({
            assets: {
              ...skin.assets,
              live2d: live2dUrl,
            },
            updatedAt: new Date(),
          })
          .where(eq(shipSkins.skinId, skin.skinId));
      }
      updatedSkins++;
    }
  }

  const summary: Live2dSyncSummary = {
    chaorayModels: chaorayDirs.length,
    donjuanModels: donjuanDirs.length,
    matchedSkins,
    updatedSkins,
  };

  console.log("[live2d] Live2D 模型索引同步完成：", summary);
  return summary;
}
