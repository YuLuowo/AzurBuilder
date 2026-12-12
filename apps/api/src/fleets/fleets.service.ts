import { randomBytes } from "node:crypto";
import type { CreateFleetShareInput, FleetShareDto } from "@azurbuilder/core";
import { eq, fleetShares, sql } from "@azurbuilder/db";
import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../db/database.service";

@Injectable()
export class FleetsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  private generateSlug(): string {
    return randomBytes(6)
      .toString("base64url")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 8)
      .toLowerCase();
  }

  async createShare(input: CreateFleetShareInput): Promise<FleetShareDto> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const slug = this.generateSlug() || randomBytes(4).toString("hex");
    const [inserted] = await this.database.db
      .insert(fleetShares)
      .values({
        slug,
        title: input.title,
        description: input.description ?? "",
        payload: input.payload,
      })
      .returning();

    if (!inserted) {
      throw new Error("建立配隊分享連結失敗");
    }

    return {
      slug: inserted.slug,
      title: inserted.title,
      description: inserted.description,
      payload: inserted.payload,
      viewCount: inserted.viewCount,
      createdAt: inserted.createdAt.toISOString(),
    };
  }

  async getShare(slug: string): Promise<FleetShareDto> {
    if (!this.database.isConfigured) {
      throw new ServiceUnavailableException("資料庫尚未連線設定（DATABASE_URL）。");
    }

    const [row] = await this.database.db
      .select()
      .from(fleetShares)
      .where(eq(fleetShares.slug, slug))
      .limit(1);

    if (!row) {
      throw new NotFoundException(`找不到配隊分享 slug=${slug}`);
    }

    // 非同步累加瀏覽數
    void this.database.db
      .update(fleetShares)
      .set({ viewCount: sql`${fleetShares.viewCount} + 1` })
      .where(eq(fleetShares.slug, slug))
      .catch(() => {});

    return {
      slug: row.slug,
      title: row.title,
      description: row.description,
      payload: row.payload,
      viewCount: row.viewCount + 1,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
