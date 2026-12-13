import { resolve } from "node:path";
import { createDb, eq, syncRuns } from "@azurbuilder/db";
import { createR2StorageFromEnv } from "@azurbuilder/storage";
import { config } from "dotenv";
import { runChaptersSync } from "./pipelines/chapters.js";
import { runEquipmentsSync } from "./pipelines/equipments.js";
import { runImagesSync } from "./pipelines/images.js";
import { runLive2dSync } from "./pipelines/live2d.js";
import { runShipsSync } from "./pipelines/ships.js";
import { syncUpstreamLuaRepo } from "./upstream.js";
import { sendDiscordWebhook } from "./webhook.js";

config({ path: resolve(process.cwd(), "../../.env") });
config();

type PipelineTarget = "all" | "ships" | "equipments" | "chapters" | "live2d" | "images";

function parseArgs(argv: string[]) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const positional = argv.filter((a) => !a.startsWith("--"));
  const target = (positional[0] ?? "all") as PipelineTarget;

  return {
    target,
    dryRun: flags.has("--dry-run"),
    force: flags.has("--force"),
    skipFetch: flags.has("--skip-fetch"),
    defaultOnly: flags.has("--default-only"),
    equipOnly: flags.has("--equip-only"),
    skinsCore: flags.has("--skins-core"),
  };
}

async function main() {
  const { target, dryRun, force, skipFetch, defaultOnly, equipOnly, skinsCore } = parseArgs(
    process.argv.slice(2),
  );
  const cacheDir = resolve(
    process.cwd(),
    "../../",
    process.env.SYNC_CACHE_DIR ?? ".cache/azurlane-lua",
  );
  const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

  const dbConn = !dryRun && dbUrl ? createDb(dbUrl, { max: 3, prepare: true }) : null;
  const r2 = !dryRun ? createR2StorageFromEnv() : null;

  let runId: number | null = null;
  const summary: Record<string, unknown> = { target, dryRun, force };

  try {
    let twDir = "";
    let twVersion = "unknown";
    let commitSha = "";

    if (
      target === "all" ||
      target === "ships" ||
      target === "equipments" ||
      target === "chapters"
    ) {
      const snapshot = await syncUpstreamLuaRepo({ cacheDir, skipFetch });
      twDir = snapshot.twDir;
      twVersion = snapshot.twVersion;
      commitSha = snapshot.commitSha;
    }

    if (dbConn) {
      const [inserted] = await dbConn.db
        .insert(syncRuns)
        .values({
          pipeline: target,
          twVersion,
          commitSha,
          status: "running",
        })
        .returning({ id: syncRuns.id });
      runId = inserted?.id ?? null;
    }

    if (target === "all" || target === "ships") {
      summary.ships = await runShipsSync({
        twDir,
        twVersion,
        db: dbConn?.db ?? null,
        dryRun,
        force,
      });
    }

    if (target === "all" || target === "equipments") {
      summary.equipments = await runEquipmentsSync({
        twDir,
        twVersion,
        db: dbConn?.db ?? null,
        dryRun,
      });
    }

    if (target === "all" || target === "chapters") {
      summary.chapters = await runChaptersSync({
        twDir,
        twVersion,
        db: dbConn?.db ?? null,
        dryRun,
      });
    }

    if (target === "all" || target === "live2d") {
      summary.live2d = await runLive2dSync({
        db: dbConn?.db ?? null,
        dryRun,
      });
    }

    if (target === "all" || target === "images") {
      summary.images = await runImagesSync({
        db: dbConn?.db ?? null,
        r2,
        dryRun,
        force,
        defaultOnly,
        equipOnly,
        skinsCore,
      });
    }

    if (dbConn && runId !== null) {
      await dbConn.db
        .update(syncRuns)
        .set({ status: "success", summary, finishedAt: new Date() })
        .where(eq(syncRuns.id, runId));
    }

    if (!dryRun) {
      await sendDiscordWebhook({
        title: `✅ AzurBuilder 台服同步完成 (${twVersion})`,
        description: `Pipeline: \`${target}\``,
        color: 0x22c55e,
        fields: [
          {
            name: "摘要",
            value: `\`\`\`json\n${JSON.stringify(summary, null, 2).slice(0, 950)}\n\`\`\``,
          },
        ],
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[sync] 執行失敗：", message);

    if (dbConn && runId !== null) {
      await dbConn.db
        .update(syncRuns)
        .set({ status: "failed", errorMessage: message, finishedAt: new Date() })
        .where(eq(syncRuns.id, runId));
    }

    await sendDiscordWebhook({
      title: "❌ AzurBuilder 台服同步失敗",
      description: `Pipeline: \`${target}\`\n\`\`\`\n${message.slice(0, 1500)}\n\`\`\``,
      color: 0xef4444,
    });

    process.exitCode = 1;
  } finally {
    await dbConn?.sqlClient.end();
  }
}

void main();
