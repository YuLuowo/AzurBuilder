import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const UPSTREAM_REPO = "https://github.com/AzurLaneTools/AzurLaneLuaScripts.git";

export interface UpstreamSnapshot {
  repoDir: string;
  twDir: string;
  twVersion: string;
  commitSha: string;
}

async function git(args: string[], cwd?: string): Promise<string> {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout.trim();
}

/**
 * 使用 git sparse-checkout 僅拉取台服 TW/sharecfg、TW/sharecfgdata、TW/model/const 與版本檔
 */
export async function syncUpstreamLuaRepo(options: {
  cacheDir: string;
  skipFetch?: boolean;
}): Promise<UpstreamSnapshot> {
  const repoDir = resolve(options.cacheDir);
  const gitDir = resolve(repoDir, ".git");

  if (!existsSync(gitDir)) {
    await mkdir(repoDir, { recursive: true });
    console.log(`[upstream] 初始化 sparse-checkout 至 ${repoDir} ...`);
    await git([
      "clone",
      "--depth=1",
      "--filter=blob:none",
      "--sparse",
      "--no-checkout",
      UPSTREAM_REPO,
      repoDir,
    ]);
    await git(
      [
        "sparse-checkout",
        "set",
        "--cone",
        "versions",
        "TW/sharecfg",
        "TW/sharecfgdata",
        "TW/model/const",
      ],
      repoDir,
    );
    await git(["checkout", "main"], repoDir);
  } else if (!options.skipFetch) {
    console.log(`[upstream] 更新上游 TW Lua 資料 (${repoDir}) ...`);
    await git(["fetch", "--depth=1", "origin", "main"], repoDir);
    await git(["reset", "--hard", "origin/main"], repoDir);
  }

  const versionFile = resolve(repoDir, "versions/TW.txt");
  const twVersion = existsSync(versionFile)
    ? (await readFile(versionFile, "utf8")).trim()
    : "unknown";
  const commitSha = await git(["rev-parse", "HEAD"], repoDir);

  return {
    repoDir,
    twDir: resolve(repoDir, "TW"),
    twVersion,
    commitSha,
  };
}
