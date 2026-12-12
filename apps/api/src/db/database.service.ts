import { type AzurBuilderDb, createDb } from "@azurbuilder/db";
import { Injectable, type OnModuleDestroy } from "@nestjs/common";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly connection: ReturnType<typeof createDb> | null;

  constructor() {
    const url = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
    this.connection = url ? createDb(url, { max: 5 }) : null;
  }

  get isConfigured(): boolean {
    return this.connection !== null;
  }

  get db(): AzurBuilderDb {
    if (!this.connection) {
      throw new Error("DATABASE_URL 未設定，無法存取 Neon PostgreSQL。");
    }
    return this.connection.db;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connection) {
      await this.connection.sqlClient.end();
    }
  }
}
